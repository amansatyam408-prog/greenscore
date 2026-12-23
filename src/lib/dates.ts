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
