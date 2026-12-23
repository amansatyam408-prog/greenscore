import { relations, sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { ACTION_TYPES } from "../lib/action-types";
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
export const actionStatusEnum = pgEnum("action_status", ["pending", "approved", "rejected"]);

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
    occurredOn: date("occurred_on", { mode: "string" }).notNull(),
    participants: integer("participants").notNull(),
    status: actionStatusEnum("status").notNull().default("pending"),
    ...timestamps,
  },
  (table) => [
    index("eco_action_user_created_idx").on(table.userId, table.createdAt),
    index("eco_action_status_created_idx").on(table.status, table.createdAt),
    check("eco_action_participants_check", sql`${table.participants} between 1 and 500`),
  ],
);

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

export const ecoActionRelations = relations(ecoAction, ({ one }) => ({
  user: one(user, { fields: [ecoAction.userId], references: [user.id] }),
  pointEntry: one(pointEntry, { fields: [ecoAction.id], references: [pointEntry.actionId] }),
}));
