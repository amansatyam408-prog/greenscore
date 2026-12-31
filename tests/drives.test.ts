import { describe, expect, it } from "vitest";
import { createCode, normalizeCode } from "@/lib/codes";
import { formatTimeRange, parseIndiaDateTime, startOfMonthInIndia } from "@/lib/dates";
import { canLogDrive, getDrivePhase, getJoinBlock } from "@/lib/drives";
import { createDriveSchema } from "@/lib/validation";

const times = {
  startsAt: parseIndiaDateTime("2026-12-27", "07:00"),
  endsAt: parseIndiaDateTime("2026-12-27", "09:00"),
};

describe("times in India", () => {
  it("doesn't depend on the server's time zone", () => {
    expect(times.startsAt.toISOString()).toBe("2026-12-27T01:30:00.000Z");
    expect(formatTimeRange(times.startsAt, times.endsAt)).toBe(
      "Sun, 27 Dec 2026, 7:00 am to 9:00 am",
    );
  });

  it("starts the month at midnight in India", () => {
    // 19:00 UTC on 30 November is already December in India.
    expect(startOfMonthInIndia(new Date("2026-11-30T19:00:00Z")).toISOString()).toBe(
      "2026-11-30T18:30:00.000Z",
    );
  });
});

describe("drive rules", () => {
  const drive = { ...times, cancelledAt: null };
  const open = { phase: "upcoming" as const, isLogged: false, capacity: 2, joined: 1 };

  it("moves from upcoming to ongoing to finished", () => {
    const phaseAt = (time: string) => getDrivePhase(drive, parseIndiaDateTime("2026-12-27", time));
    expect(phaseAt("06:59")).toBe("upcoming");
    expect(phaseAt("07:00")).toBe("ongoing");
    expect(phaseAt("09:00")).toBe("finished");
    expect(getDrivePhase({ ...drive, cancelledAt: new Date() })).toBe("cancelled");
  });

  it("closes joining when full, over or cancelled", () => {
    expect(getJoinBlock(open)).toBeNull();
    expect(getJoinBlock({ ...open, joined: 2 })).toBe("This drive is full.");
    expect(getJoinBlock({ ...open, capacity: null, joined: 400 })).toBeNull();
    expect(getJoinBlock({ ...open, isLogged: true })).toBe("This drive is over.");
    expect(getJoinBlock({ ...open, phase: "cancelled" })).toBe("This drive was cancelled.");
  });

  it("can be logged once, from its start until 30 days later", () => {
    const finished = { ...times, phase: "finished" as const, isLogged: false };
    const on = (date: string) => parseIndiaDateTime(date, "12:00");
    expect(canLogDrive(finished, on("2027-01-26"))).toBe(true);
    expect(canLogDrive(finished, on("2027-01-27"))).toBe(false);
    expect(canLogDrive({ ...finished, isLogged: true }, on("2026-12-28"))).toBe(false);
    expect(canLogDrive({ ...finished, phase: "upcoming" }, on("2026-12-26"))).toBe(false);
  });
});

describe("createDriveSchema", () => {
  const input = {
    type: "community_cleanup",
    title: "River cleanup",
    description: "We clear the steps down to the river.",
    locationName: "Gandhi Ghat",
    latitude: "25.62",
    longitude: "85.17",
    city: "Patna",
    startTime: "07:00",
    endTime: "09:00",
    capacity: "",
  };
  const tomorrow = new Date(Date.now() + 36 * 3600_000).toISOString().slice(0, 10);
  const errorsFor = (changes: Record<string, string>) => {
    const result = createDriveSchema.safeParse({ ...input, date: tomorrow, ...changes });
    return result.error?.issues.map((issue) => issue.path[0]) ?? [];
  };

  it("needs a future start, a later end and a sensible limit", () => {
    expect(errorsFor({})).toEqual([]);
    expect(errorsFor({ date: "2026-01-01" })).toEqual(["startTime"]);
    expect(errorsFor({ endTime: "07:00" })).toEqual(["endTime"]);
    expect(errorsFor({ capacity: "0" })).toEqual(["capacity"]);
    expect(errorsFor({ date: "2099-01-01" })).toEqual(["date"]);
  });
});

describe("codes", () => {
  it("survives being typed by hand", () => {
    const code = createCode();
    expect(code).toMatch(/^[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){2}$/);
    expect(normalizeCode(` ${code.toLowerCase().replaceAll("-", " ")} `)).toBe(code);
    expect(normalizeCode("ooil-1111-2222")).toBe("0011-1111-2222");
  });

  it("refuses anything else", () => {
    expect(normalizeCode("7KQ2-M9XA")).toBeNull();
    expect(normalizeCode("7KQ2-M9XA-04T?")).toBeNull();
  });
});
