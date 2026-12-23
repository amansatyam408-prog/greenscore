import { z } from "zod";
import { ACTION_TYPES } from "./action-types";
import { addDays, todayInIndia } from "./dates";

export const MAX_ACTION_AGE_DAYS = 30;
export const MAX_PARTICIPANTS = 500;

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

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(60, "Keep it under 60 characters"),
  city: z.string().trim().max(60, "Keep it under 60 characters"),
  isPublic: z.preprocess((value) => value === "on", z.boolean()),
});
