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
import { TIER_IDS } from "../lib/scoring";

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
export const tierEnum = pgEnum("tier", TIER_IDS);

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

/** An event that anyone can join. Its action, once logged, points back to it. */
export const drive = pgTable(
  "drive",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organiserId: text("organiser_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    type: actionTypeEnum("type").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    locationName: text("location_name").notNull(),
    city: text("city").notNull(),
    latitude: doublePrecision("latitude").notNull(),
    longitude: doublePrecision("longitude").notNull(),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    /** How many people can join besides the organiser. Null means no limit. */
    capacity: integer("capacity"),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    cancelReason: text("cancel_reason").notNull().default(""),
    ...timestamps,
  },
  (table) => [
    index("drive_starts_idx").on(table.startsAt),
    index("drive_organiser_idx").on(table.organiserId),
    check("drive_time_check", sql`${table.endsAt} > ${table.startsAt}`),
    check("drive_capacity_check", sql`${table.capacity} > 0`),
  ],
);

/** People who joined, without the organiser. `attended` is set when the drive is logged. */
export const driveParticipant = pgTable(
  "drive_participant",
  {
    driveId: uuid("drive_id")
      .notNull()
      .references(() => drive.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    attended: boolean("attended").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.driveId, table.userId] }),
    index("drive_participant_user_idx").on(table.userId),
  ],
);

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
    /** A drive is logged once, by its organiser, for everyone who came. */
    driveId: uuid("drive_id")
      .unique()
      .references(() => drive.id, { onDelete: "set null" }),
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
 * so it can be traced back to the action that earned it. An action from a drive has one row for
 * each person who came.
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
    uniqueIndex("point_entry_action_user_idx").on(table.actionId, table.userId),
  ],
);

/** A sample reward shows how rewards work, and no partner accepts it. */
export const reward = pgTable(
  "reward",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    partner: text("partner").notNull(),
    tier: tierEnum("tier").notNull(),
    /** How many people can claim it. Null means no limit. */
    stock: integer("stock"),
    isSample: boolean("is_sample").notNull().default(false),
    isHidden: boolean("is_hidden").notNull().default(false),
    ...timestamps,
  },
  (table) => [check("reward_stock_check", sql`${table.stock} > 0`)],
);

export const rewardClaim = pgTable(
  "reward_claim",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    rewardId: uuid("reward_id")
      .notNull()
      .references(() => reward.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    code: text("code").notNull().unique(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("reward_claim_reward_user_idx").on(table.rewardId, table.userId),
    index("reward_claim_user_idx").on(table.userId),
  ],
);

/**
 * Proof of either one approved action or a tier that was reached. The name and totals are kept as
 * they were on the day it was made, so a printed copy always matches the online check.
 */
export const certificate = pgTable(
  "certificate",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    code: text("code").notNull().unique(),
    holderName: text("holder_name").notNull(),
    actionId: uuid("action_id").references(() => ecoAction.id, { onDelete: "cascade" }),
    tier: tierEnum("tier"),
    points: integer("points").notNull(),
    actionCount: integer("action_count").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("certificate_user_action_idx").on(table.userId, table.actionId),
    uniqueIndex("certificate_user_tier_idx").on(table.userId, table.tier),
    check("certificate_subject_check", sql`num_nonnulls(${table.actionId}, ${table.tier}) = 1`),
  ],
);

type AuditEvent =
  | "role_changed"
  | "drive_cancelled"
  | "action_removed"
  | "reward_added"
  | "reward_hidden"
  | "reward_shown"
  | "reward_used";

export const auditLog = pgTable(
  "audit_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actorId: text("actor_id").references(() => user.id, { onDelete: "set null" }),
    event: text("event").$type<AuditEvent>().notNull(),
    subjectId: text("subject_id").notNull(),
    details: jsonb("details").$type<Record<string, string>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("audit_log_created_idx").on(table.createdAt)],
);

export const ecoActionRelations = relations(ecoAction, ({ one, many }) => ({
  user: one(user, { fields: [ecoAction.userId], references: [user.id] }),
  drive: one(drive, { fields: [ecoAction.driveId], references: [drive.id] }),
  photos: many(evidencePhoto),
  decisions: many(reviewDecision),
  appeal: one(appeal, { fields: [ecoAction.id], references: [appeal.actionId] }),
}));

export const driveRelations = relations(drive, ({ one, many }) => ({
  organiser: one(user, { fields: [drive.organiserId], references: [user.id] }),
  participants: many(driveParticipant),
}));

export const driveParticipantRelations = relations(driveParticipant, ({ one }) => ({
  drive: one(drive, { fields: [driveParticipant.driveId], references: [drive.id] }),
  user: one(user, { fields: [driveParticipant.userId], references: [user.id] }),
}));

export const reviewDecisionRelations = relations(reviewDecision, ({ one }) => ({
  action: one(ecoAction, { fields: [reviewDecision.actionId], references: [ecoAction.id] }),
  reviewer: one(user, { fields: [reviewDecision.reviewerId], references: [user.id] }),
}));

export const evidencePhotoRelations = relations(evidencePhoto, ({ one }) => ({
  action: one(ecoAction, { fields: [evidencePhoto.actionId], references: [ecoAction.id] }),
}));
