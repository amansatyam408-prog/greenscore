import { relations, sql } from "drizzle-orm";
import {
  bigint,
  bit,
  boolean,
  check,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { ACTION_TYPES, type ActionType } from "../lib/action-types";
import { LOCATION_SOURCES, PHOTO_KINDS } from "../lib/evidence";
import { APPEARANCE_BITS, LAYOUT_BITS } from "../lib/photo-checks";
import { ACTION_STATUSES, DECISION_OUTCOMES, REJECTION_REASONS } from "../lib/review";
import { ROLES } from "../lib/roles";

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

export const roleEnum = pgEnum("role", ROLES);
export const actionTypeEnum = pgEnum("action_type", ACTION_TYPES);
export const actionStatusEnum = pgEnum("action_status", ACTION_STATUSES);
export const decisionOutcomeEnum = pgEnum("decision_outcome", DECISION_OUTCOMES);
export const rejectionReasonEnum = pgEnum("rejection_reason", REJECTION_REASONS);

export const photoKindEnum = pgEnum("photo_kind", PHOTO_KINDS);
export const locationSourceEnum = pgEnum("location_source", LOCATION_SOURCES);

/* Authentication. The shape of these tables is defined by Better Auth. */

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  role: roleEnum("role").notNull().default("citizen"),
  city: text("city").notNull().default(""),
  isPublic: boolean("is_public").notNull().default(true),
  ...timestamps,
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    token: text("token").notNull().unique(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    ...timestamps,
  },
  (table) => [index("session_user_id_idx").on(table.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    password: text("password"),
    ...timestamps,
  },
  (table) => [index("account_user_id_idx").on(table.userId)],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ...timestamps,
  },
  (table) => [index("verification_identifier_idx").on(table.identifier)],
);

export const rateLimit = pgTable("rate_limit", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});

/* Application */

export const ecoAction = pgTable(
  "eco_action",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    type: actionTypeEnum("type").notNull(),
    description: text("description").notNull(),
    locationName: text("location_name").notNull(),
    latitude: doublePrecision("latitude"),
    longitude: doublePrecision("longitude"),
    locationAccuracy: integer("location_accuracy"),
    locationSource: locationSourceEnum("location_source"),
    occurredOn: date("occurred_on", { mode: "string" }).notNull(),
    participants: integer("participants").notNull(),
    status: actionStatusEnum("status").notNull().default("pending"),
    ...timestamps,
  },
  (table) => [
    index("eco_action_user_created_idx").on(table.userId, table.createdAt),
    index("eco_action_status_created_idx").on(table.status, table.createdAt),
    check("eco_action_participants_check", sql`${table.participants} between 1 and 500`),
    check(
      "eco_action_coordinates_check",
      sql`(${table.latitude} is null) = (${table.longitude} is null) and coalesce(${table.latitude} between -90 and 90, true) and coalesce(${table.longitude} between -180 and 180, true)`,
    ),
  ],
);

/**
 * `takenAt` and the coordinates come from the photo's own metadata. They can be
 * edited or missing, so they are hints for a moderator and never proof.
 */
export const evidencePhoto = pgTable(
  "evidence_photo",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actionId: uuid("action_id")
      .notNull()
      .references(() => ecoAction.id, { onDelete: "cascade" }),
    kind: photoKindEnum("kind").notNull(),
    storageKey: text("storage_key").notNull().unique(),
    sha256: text("sha256").notNull(),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    takenAt: timestamp("taken_at", { withTimezone: true }),
    latitude: doublePrecision("latitude"),
    longitude: doublePrecision("longitude"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("evidence_photo_action_kind_idx").on(table.actionId, table.kind),
    index("evidence_photo_sha256_idx").on(table.sha256),
  ],
);

/**
 * What the model found in one photo. Results are only comparable between equal model versions.
 * A missing row means the checks haven't run yet, which never blocks a review.
 */
export const photoCheck = pgTable("photo_check", {
  photoId: uuid("photo_id")
    .primaryKey()
    .references(() => evidencePhoto.id, { onDelete: "cascade" }),
  modelVersion: integer("model_version").notNull(),
  appearance: bit("appearance", { dimensions: APPEARANCE_BITS }).notNull(),
  layout: bit("layout", { dimensions: LAYOUT_BITS }).notNull(),
  typeScores: jsonb("type_scores").$type<Record<ActionType, number>>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** How a before and an after photo compare. Replacing either photo removes the result. */
export const photoPairCheck = pgTable(
  "photo_pair_check",
  {
    beforeId: uuid("before_id")
      .notNull()
      .references(() => evidencePhoto.id, { onDelete: "cascade" }),
    afterId: uuid("after_id")
      .notNull()
      .references(() => evidencePhoto.id, { onDelete: "cascade" }),
    modelVersion: integer("model_version").notNull(),
    placeMatch: real("place_match").notNull(),
    isSamePhoto: boolean("is_same_photo").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.beforeId, table.afterId] }),
    index("photo_pair_check_after_idx").on(table.afterId),
  ],
);

/**
 * Append-only record of every decision. An action has at most two: the first review, and the
 * answer to an appeal.
 */
export const reviewDecision = pgTable(
  "review_decision",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actionId: uuid("action_id")
      .notNull()
      .references(() => ecoAction.id, { onDelete: "cascade" }),
    reviewerId: text("reviewer_id").references(() => user.id, { onDelete: "set null" }),
    outcome: decisionOutcomeEnum("outcome").notNull(),
    reason: rejectionReasonEnum("reason"),
    note: text("note").notNull().default(""),
    isAppeal: boolean("is_appeal").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("review_decision_action_stage_idx").on(table.actionId, table.isAppeal),
    index("review_decision_created_idx").on(table.createdAt),
    check(
      "review_decision_reason_check",
      sql`(${table.outcome} = 'rejected') = (${table.reason} is not null)`,
    ),
  ],
);

export const appeal = pgTable("appeal", {
  id: uuid("id").primaryKey().defaultRandom(),
  actionId: uuid("action_id")
    .notNull()
    .unique()
    .references(() => ecoAction.id, { onDelete: "cascade" }),
  message: text("message").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Append-only record of awarded points. A score is always the sum of these rows,
 * so it can be traced back to the action that earned it.
 */
export const pointEntry = pgTable(
  "point_entry",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    actionId: uuid("action_id")
      .notNull()
      .references(() => ecoAction.id, { onDelete: "cascade" }),
    points: integer("points").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("point_entry_user_id_idx").on(table.userId),
    uniqueIndex("point_entry_action_id_idx").on(table.actionId),
  ],
);

export const auditLog = pgTable(
  "audit_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actorId: text("actor_id").references(() => user.id, { onDelete: "set null" }),
    event: text("event").notNull(),
    subjectId: text("subject_id").notNull(),
    details: jsonb("details").$type<Record<string, string>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("audit_log_created_idx").on(table.createdAt)],
);

export const ecoActionRelations = relations(ecoAction, ({ one, many }) => ({
  user: one(user, { fields: [ecoAction.userId], references: [user.id] }),
  pointEntry: one(pointEntry, { fields: [ecoAction.id], references: [pointEntry.actionId] }),
  photos: many(evidencePhoto),
  decisions: many(reviewDecision),
  appeal: one(appeal, { fields: [ecoAction.id], references: [appeal.actionId] }),
}));

export const reviewDecisionRelations = relations(reviewDecision, ({ one }) => ({
  action: one(ecoAction, { fields: [reviewDecision.actionId], references: [ecoAction.id] }),
  reviewer: one(user, { fields: [reviewDecision.reviewerId], references: [user.id] }),
}));

export const evidencePhotoRelations = relations(evidencePhoto, ({ one }) => ({
  action: one(ecoAction, { fields: [evidencePhoto.actionId], references: [ecoAction.id] }),
}));
