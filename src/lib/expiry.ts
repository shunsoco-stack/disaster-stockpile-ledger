import { daysBetween } from "./dates.ts";

export type ExpiryStatus = "expired" | "within30" | "within90" | "later" | "none";

export const expiryLabels: Record<ExpiryStatus, string> = {
  expired: "期限切れ",
  within30: "30日以内",
  within90: "90日以内",
  later: "まだ先",
  none: "期限なし",
};

export function expiryStatus(expiresOn: string | null, today: string): ExpiryStatus {
  if (expiresOn === null) {
    return "none";
  }

  const days = daysBetween(today, expiresOn);
  if (days < 0) {
    return "expired";
  }
  if (days <= 30) {
    return "within30";
  }
  if (days <= 90) {
    return "within90";
  }
  return "later";
}

export function sortByExpiry<T extends { expiresOn: string | null }>(lots: readonly T[]): T[] {
  return [...lots].sort((left, right) => {
    if (left.expiresOn === right.expiresOn) {
      return 0;
    }
    if (left.expiresOn === null) {
      return 1;
    }
    if (right.expiresOn === null) {
      return -1;
    }
    return left.expiresOn.localeCompare(right.expiresOn);
  });
}
