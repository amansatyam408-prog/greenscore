const TIME_ZONE = "Asia/Kolkata";

/** Calendar date in India as YYYY-MM-DD, regardless of the server's time zone. */
export function todayInIndia(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(now);
}

export function addDays(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** The moment when it is this date and time (HH:MM) in India, which has no daylight saving. */
export function parseIndiaDateTime(isoDate: string, time: string): Date {
  return new Date(`${isoDate}T${time}:00+05:30`);
}

export function startOfMonthInIndia(now = new Date()): Date {
  return parseIndiaDateTime(`${todayInIndia(now).slice(0, 7)}-01`, "00:00");
}

export function formatDate(value: string | Date): string {
  const isDateOnly = typeof value === "string";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: isDateOnly ? "UTC" : TIME_ZONE,
  }).format(isDateOnly ? new Date(`${value}T00:00:00Z`) : value);
}

export function formatDateTime(value: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: TIME_ZONE,
  }).format(value);
}

const formatTime = (value: Date) =>
  new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: TIME_ZONE,
  }).format(value);

/** For events within one day, for example "Sun, 27 Dec 2026, 7:00 am to 9:00 am". */
export function formatTimeRange(startsAt: Date, endsAt: Date): string {
  const weekday = new Intl.DateTimeFormat("en-IN", { weekday: "short", timeZone: TIME_ZONE });
  return `${weekday.format(startsAt)}, ${formatDate(startsAt)}, ${formatTime(startsAt)} to ${formatTime(endsAt)}`;
}
