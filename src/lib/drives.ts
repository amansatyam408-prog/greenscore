import { addDays, todayInIndia } from "./dates";

/** How long after the work people can log it. */
export const MAX_ACTION_AGE_DAYS = 30;
export const MAX_DAYS_AHEAD = 90;
export const MAX_CAPACITY = 499;
export const MAX_OPEN_DRIVES = 5;

export type DrivePhase = "cancelled" | "upcoming" | "ongoing" | "finished";

export function getDrivePhase(
  drive: { startsAt: Date; endsAt: Date; cancelledAt: Date | null },
  now = new Date(),
): DrivePhase {
  if (drive.cancelledAt) return "cancelled";
  if (now < drive.startsAt) return "upcoming";
  return now < drive.endsAt ? "ongoing" : "finished";
}

/** Whether the organiser can log it now, which has the same deadline as any other action. */
export function canLogDrive(
  drive: { startsAt: Date; phase: DrivePhase; isLogged: boolean },
  now = new Date(),
): boolean {
  if (drive.isLogged || drive.phase === "cancelled" || drive.phase === "upcoming") return false;
  return todayInIndia(drive.startsAt) >= addDays(todayInIndia(now), -MAX_ACTION_AGE_DAYS);
}

/** Why nobody can join any more, or null if they can. People may still join on the spot. */
export function getJoinBlock(drive: {
  phase: DrivePhase;
  isLogged: boolean;
  capacity: number | null;
  joined: number;
}): string | null {
  if (drive.phase === "cancelled") return "This drive was cancelled.";
  if (drive.phase === "finished" || drive.isLogged) return "This drive is over.";
  if (drive.capacity !== null && drive.joined >= drive.capacity) return "This drive is full.";
  return null;
}
