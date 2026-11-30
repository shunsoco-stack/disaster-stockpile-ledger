const dayMilliseconds = 86_400_000;

const japanDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Tokyo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function japanToday(now: Date): string {
  const parts = japanDateFormatter.formatToParts(now);
  const year = parts.find((part) => part.type === "year")?.value.padStart(4, "0");
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;
  return `${year}-${month}-${day}`;
}

export function isCalendarDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);
  return (
    !value.startsWith("0000-") &&
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function midnight(date: string): number {
  if (!isCalendarDate(date)) {
    throw new Error("日付を YYYY-MM-DD で入力してください。");
  }
  return Date.parse(`${date}T00:00:00.000Z`);
}

export function addDays(date: string, days: number): string {
  if (!Number.isSafeInteger(days)) {
    throw new Error("日数は整数で入力してください。");
  }

  const next = new Date(midnight(date) + days * dayMilliseconds);
  if (!Number.isFinite(next.getTime())) {
    throw new Error("日付が入力可能な範囲を超えています。");
  }

  const result = next.toISOString().split("T")[0];
  if (!isCalendarDate(result)) {
    throw new Error("日付が入力可能な範囲を超えています。");
  }
  return result;
}

export function daysBetween(from: string, to: string): number {
  return (midnight(to) - midnight(from)) / dayMilliseconds;
}
