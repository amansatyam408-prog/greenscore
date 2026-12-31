import { z } from "zod";
import { ACTION_TYPES } from "./action-types";
import { addDays, parseIndiaDateTime, todayInIndia } from "./dates";
import { MAX_ACTION_AGE_DAYS, MAX_CAPACITY, MAX_DAYS_AHEAD } from "./drives";
import { LOCATION_SOURCES } from "./evidence";
import { DECISION_OUTCOMES, REJECTION_REASONS } from "./review";
import { TIER_IDS } from "./scoring";

export const MAX_PARTICIPANTS = 500;

/** Empty form fields arrive as "", which `Number` would turn into 0. */
const emptyToUndefined = (value: unknown) => (value === "" || value === null ? undefined : value);
const optionalCoordinate = (limit: number) =>
  z.preprocess(emptyToUndefined, z.coerce.number().min(-limit).max(limit).optional());

const PIN_REQUIRED = "Mark the place on the map";

const placeFields = {
  locationName: z
    .string()
    .trim()
    .min(3, "Enter the place, for example a street or park name")
    .max(120, "Keep it under 120 characters"),
  latitude: z.preprocess(
    emptyToUndefined,
    z.coerce.number(PIN_REQUIRED).min(-90, PIN_REQUIRED).max(90, PIN_REQUIRED),
  ),
  longitude: z.preprocess(
    emptyToUndefined,
    z.coerce.number(PIN_REQUIRED).min(-180, PIN_REQUIRED).max(180, PIN_REQUIRED),
  ),
};

export const createActionSchema = z.object({
  type: z.enum(ACTION_TYPES, "Choose what you did"),
  description: z
    .string()
    .trim()
    .min(20, "Write at least 20 characters so a moderator can understand it")
    .max(500, "Keep it under 500 characters"),
  ...placeFields,
  locationSource: z.enum(LOCATION_SOURCES).catch("map"),
  locationAccuracy: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(0).max(1_000_000).optional().catch(undefined),
  ),
  occurredOn: z.iso
    .date("Choose a date")
    .refine((date) => date <= todayInIndia(), "The date can't be in the future")
    .refine(
      (date) => date >= addDays(todayInIndia(), -MAX_ACTION_AGE_DAYS),
      `Actions must be logged within ${MAX_ACTION_AGE_DAYS} days`,
    ),
  participants: z.coerce
    .number("Enter a number")
    .int("Enter a whole number")
    .min(1, "At least 1 person")
    .max(MAX_PARTICIPANTS, `At most ${MAX_PARTICIPANTS} people`),
});

/** Metadata the browser read from the photo. Anything unreadable is dropped, not rejected. */
export const photoMetadataSchema = z
  .object({
    takenAt: z.preprocess(emptyToUndefined, z.coerce.date().optional()).catch(undefined),
    latitude: optionalCoordinate(90).catch(undefined),
    longitude: optionalCoordinate(180).catch(undefined),
  })
  .transform((metadata) =>
    metadata.latitude === undefined || metadata.longitude === undefined
      ? { takenAt: metadata.takenAt }
      : metadata,
  );

export const MAX_NOTE_LENGTH = 500;
const note = z.string().trim().max(MAX_NOTE_LENGTH, `Keep it under ${MAX_NOTE_LENGTH} characters`);

export const decisionSchema = z.discriminatedUnion(
  "outcome",
  [
    z.object({
      outcome: z.literal(DECISION_OUTCOMES[0]),
      actionId: z.uuid(),
      photoIds: z.string(),
      note,
    }),
    z.object({
      outcome: z.literal(DECISION_OUTCOMES[1]),
      actionId: z.uuid(),
      photoIds: z.string(),
      reason: z.enum(REJECTION_REASONS, "Choose a reason"),
      note: note.min(10, "Explain it in at least 10 characters, so the citizen knows what to fix"),
    }),
  ],
  "Choose approve or reject",
);

export const appealSchema = z.object({
  actionId: z.uuid(),
  message: note.min(20, "Write at least 20 characters about what the review missed"),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(60, "Keep it under 60 characters"),
  city: z.string().trim().max(60, "Keep it under 60 characters"),
  isPublic: z.preprocess((value) => value === "on", z.boolean()),
});

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Choose a time");
const optionalLimit = (max: number) =>
  z.preprocess(
    emptyToUndefined,
    z.coerce
      .number("Enter a number")
      .int("Enter a whole number")
      .min(1, "Enter at least 1, or leave it empty")
      .max(max, `At most ${max}`)
      .nullable()
      .default(null),
  );

export const createDriveSchema = z
  .object({
    type: z.enum(ACTION_TYPES, "Choose the kind of work"),
    title: z
      .string()
      .trim()
      .min(5, "Write at least 5 characters")
      .max(80, "Keep it under 80 characters"),
    description: z
      .string()
      .trim()
      .min(20, "Write at least 20 characters, so people know what to expect")
      .max(1000, "Keep it under 1,000 characters"),
    ...placeFields,
    city: z.string().trim().min(2, "Enter the city").max(60, "Keep it under 60 characters"),
    date: z.iso
      .date("Choose a date")
      .refine(
        (date) => date <= addDays(todayInIndia(), MAX_DAYS_AHEAD),
        `Choose a date in the next ${MAX_DAYS_AHEAD} days`,
      ),
    startTime: time,
    endTime: time,
    capacity: optionalLimit(MAX_CAPACITY),
  })
  .transform(({ date, startTime, endTime, ...drive }) => ({
    ...drive,
    startsAt: parseIndiaDateTime(date, startTime),
    endsAt: parseIndiaDateTime(date, endTime),
  }))
  .superRefine(({ startsAt, endsAt }, context) => {
    if (startsAt <= new Date()) {
      context.addIssue({
        code: "custom",
        path: ["startTime"],
        message: "Choose a time that hasn't passed",
      });
    }
    if (endsAt <= startsAt) {
      context.addIssue({
        code: "custom",
        path: ["endTime"],
        message: "The end has to be after the start",
      });
    }
  });

export const removeActionSchema = z.object({
  actionId: z.uuid(),
  reason: z
    .string()
    .trim()
    .min(10, "Write at least 10 characters, so other admins know why")
    .max(300, "Keep it under 300 characters"),
});

export const cancelDriveSchema = z.object({
  driveId: z.uuid(),
  reason: z
    .string()
    .trim()
    .min(10, "Write at least 10 characters, so people know why")
    .max(300, "Keep it under 300 characters"),
});

export const createRewardSchema = z.object({
  title: z.string().trim().min(3, "Enter a title").max(80, "Keep it under 80 characters"),
  partner: z.string().trim().min(2, "Enter who gives it").max(80, "Keep it under 80 characters"),
  description: z
    .string()
    .trim()
    .min(10, "Explain in at least 10 characters what people get and how")
    .max(300, "Keep it under 300 characters"),
  tier: z.enum(TIER_IDS, "Choose a tier"),
  stock: optionalLimit(100_000),
  isSample: z.preprocess((value) => value === "on", z.boolean()),
});
