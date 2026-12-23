import { z } from "zod";
import { ACTION_TYPES } from "./action-types";
import { addDays, todayInIndia } from "./dates";
import { LOCATION_SOURCES } from "./evidence";
import { DECISION_OUTCOMES, REJECTION_REASONS } from "./review";

export const MAX_ACTION_AGE_DAYS = 30;
export const MAX_PARTICIPANTS = 500;

/** Empty form fields arrive as "", which `Number` would turn into 0. */
const emptyToUndefined = (value: unknown) => (value === "" || value === null ? undefined : value);
const optionalCoordinate = (limit: number) =>
  z.preprocess(emptyToUndefined, z.coerce.number().min(-limit).max(limit).optional());

const PIN_REQUIRED = "Mark the place on the map";

export const createActionSchema = z.object({
  type: z.enum(ACTION_TYPES, "Choose what you did"),
  description: z
    .string()
    .trim()
    .min(20, "Write at least 20 characters so a moderator can understand it")
    .max(500, "Keep it under 500 characters"),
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
