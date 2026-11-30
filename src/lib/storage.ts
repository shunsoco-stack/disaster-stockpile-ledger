import { parseBackup } from "./backup.ts";
import type { LedgerData } from "./types.ts";

export const STORAGE_KEY = "dsl:v1";

type StoredLedger = { data: LedgerData; recovered: boolean };

export function readLedger(
  storage: Pick<Storage, "getItem">,
  fallback: () => LedgerData,
  today?: string,
): StoredLedger {
  try {
    const text = storage.getItem(STORAGE_KEY);
    if (text !== null) {
      return { data: parseBackup(text, today), recovered: false };
    }
  } catch {
    return { data: fallback(), recovered: true };
  }
  return { data: fallback(), recovered: false };
}

export function writeLedger(storage: Pick<Storage, "setItem">, data: LedgerData): void {
  storage.setItem(STORAGE_KEY, JSON.stringify(data));
}
