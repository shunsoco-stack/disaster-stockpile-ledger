import type { LedgerData } from "./types.ts";
import {
  hasSafeStockTotals,
  isCategory,
  isHistoryEntry,
  isLocation,
  isLot,
  isProduct,
  isRecord,
  normalizedName,
  productKey,
} from "./validation.ts";

function isCollection<T extends { id: string }>(
  value: unknown,
  isEntry: (entry: unknown) => entry is T,
): value is T[] {
  if (!Array.isArray(value)) {
    return false;
  }

  const ids = new Set<string>();
  for (const entry of value) {
    if (!isEntry(entry) || ids.has(entry.id)) {
      return false;
    }
    ids.add(entry.id);
  }
  return true;
}

function hasUniqueKeys<T>(entries: T[], key: (entry: T) => string): boolean {
  return new Set(entries.map(key)).size === entries.length;
}

function hasFutureEntries(data: LedgerData, today: string): boolean {
  return (
    data.lots.some((lot) => lot.addedOn > today) || data.history.some((entry) => entry.date > today)
  );
}

export function isLedgerData(value: unknown, today?: string): value is LedgerData {
  if (!isRecord(value) || value.version !== 1) {
    return false;
  }

  const { locations, categories, products, lots, history } = value;
  if (
    !isCollection(locations, isLocation) ||
    !isCollection(categories, isCategory) ||
    !isCollection(products, isProduct) ||
    !isCollection(lots, isLot) ||
    !isCollection(history, isHistoryEntry)
  ) {
    return false;
  }

  const locationIds = new Set(locations.map((location) => location.id));
  const categoryIds = new Set(categories.map((category) => category.id));
  const productIds = new Set(products.map((product) => product.id));
  const lotById = new Map(lots.map((lot) => [lot.id, lot]));
  const ledger: LedgerData = { version: 1, locations, categories, products, lots, history };

  return (
    hasUniqueKeys(locations, (location) => normalizedName(location.name)) &&
    hasUniqueKeys(categories, (category) => normalizedName(category.name)) &&
    hasUniqueKeys(products, productKey) &&
    products.every((product) => {
      const assignedIds = Object.keys(product.locationTargets ?? {});
      return categoryIds.has(product.categoryId) && assignedIds.every((id) => locationIds.has(id));
    }) &&
    lots.every((lot) => productIds.has(lot.productId) && locationIds.has(lot.locationId)) &&
    history.every((entry) => {
      const lot = lotById.get(entry.lotId);
      return lot && entry.date >= lot.addedOn;
    }) &&
    hasSafeStockTotals(ledger) &&
    (today === undefined || !hasFutureEntries(ledger, today))
  );
}

export function serializeBackup(data: LedgerData): string {
  return JSON.stringify(data, null, 2);
}

export function parseBackup(text: string, today?: string): LedgerData {
  if (text.trim() === "") {
    throw new Error("バックアップファイルが空です。このアプリから書き出したJSONを選んでください。");
  }

  let value: unknown;
  try {
    value = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch {
    throw new Error("JSONを読み込めませんでした。書き出したバックアップを選んでください。");
  }

  if (!isLedgerData(value)) {
    throw new Error("バックアップの形式または備蓄データの内容が正しくありません。");
  }
  if (today !== undefined && hasFutureEntries(value, today)) {
    throw new Error("登録日または数量履歴に未来の日付があります。端末の日付を確認してください。");
  }
  return value;
}
