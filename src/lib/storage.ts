import { isLedgerData, parseBackup } from "./backup.ts";
import type { LedgerData } from "./types.ts";

export const STORAGE_KEY = "dsl:v1";

type StoredLedger = { data: LedgerData; recovered: boolean };

export function readLedger(
  storage: Pick<Storage, "getItem">,
  fallback: () => LedgerData,
): StoredLedger {
  try {
    const text = storage.getItem(STORAGE_KEY);
    if (text !== null) {
      // A device clock change can make existing entries appear to be from the future.
      return { data: parseBackup(text), recovered: false };
    }
  } catch {
    return { data: fallback(), recovered: true };
  }
  return { data: fallback(), recovered: false };
}

export function writeLedger(storage: Pick<Storage, "setItem">, data: LedgerData): void {
  storage.setItem(STORAGE_KEY, JSON.stringify(data));
}

export function updateLedger(
  storage: Pick<Storage, "getItem" | "setItem">,
  fallback: () => LedgerData,
  change: (data: LedgerData) => LedgerData,
): LedgerData {
  const stored = readLedger(storage, fallback);
  if (stored.recovered) {
    throw new Error(
      "保存済みの台帳を読み込めないため、変更を保存できません。ブラウザの設定を確認するか、バックアップから復元してください。",
    );
  }

  return replaceLedger(storage, () => change(stored.data));
}

export function replaceLedger(
  storage: Pick<Storage, "setItem">,
  create: () => LedgerData,
): LedgerData {
  const data = create();
  if (!isLedgerData(data)) {
    throw new Error("台帳の内容を確認できなかったため、変更を保存できませんでした。");
  }

  try {
    writeLedger(storage, data);
  } catch (cause) {
    throw new Error(
      "変更を保存できませんでした。ブラウザの保存設定や空き容量を確認してください。",
      { cause },
    );
  }
  return data;
}
