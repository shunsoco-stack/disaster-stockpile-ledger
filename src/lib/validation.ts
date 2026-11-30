import { isCalendarDate } from "./dates.ts";
import type { Category, HistoryEntry, LedgerData, Location, Lot, Product } from "./types.ts";

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isId(value: unknown): value is string {
  return typeof value === "string" && /^[\w-]+$/.test(value);
}

function isName(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export function normalizedName(name: string): string {
  return name.normalize("NFKC").trim().toLowerCase();
}

export function isQuantity(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

export function isCategory(value: unknown): value is Category {
  return isRecord(value) && isId(value.id) && isName(value.name);
}

export function isLocation(value: unknown): value is Location {
  return isRecord(value) && isId(value.id) && isName(value.name) && typeof value.note === "string";
}

export function isProduct(value: unknown): value is Product {
  if (
    !isRecord(value) ||
    !isId(value.id) ||
    !isId(value.categoryId) ||
    !isName(value.name) ||
    !isName(value.unit) ||
    !isQuantity(value.target)
  ) {
    return false;
  }

  if (value.locationTargets === undefined) {
    return true;
  }
  if (!isRecord(value.locationTargets)) {
    return false;
  }

  let total = 0;
  for (const [locationId, target] of Object.entries(value.locationTargets)) {
    if (!isId(locationId) || !isQuantity(target)) {
      return false;
    }
    total += target;
  }
  return total === value.target;
}

export function isLot(value: unknown): value is Lot {
  return (
    isRecord(value) &&
    isId(value.id) &&
    isId(value.productId) &&
    isId(value.locationId) &&
    isQuantity(value.quantity) &&
    (value.expiresOn === null || isCalendarDate(value.expiresOn)) &&
    isCalendarDate(value.addedOn) &&
    typeof value.note === "string"
  );
}

export function isHistoryEntry(value: unknown): value is HistoryEntry {
  return (
    isRecord(value) &&
    isId(value.id) &&
    isId(value.lotId) &&
    isCalendarDate(value.date) &&
    typeof value.delta === "number" &&
    value.delta !== 0 &&
    Number.isSafeInteger(value.delta) &&
    typeof value.note === "string"
  );
}

export function productKey(product: Product): string {
  return JSON.stringify([
    product.categoryId,
    normalizedName(product.name),
    normalizedName(product.unit),
  ]);
}

export function hasSafeStockTotals(data: LedgerData): boolean {
  const productUnits = new Map(data.products.map((product) => [product.id, product.unit]));
  const totalTargetByUnit = new Map<string, number>();
  for (const product of data.products) {
    const total = (totalTargetByUnit.get(product.unit) ?? 0) + product.target;
    if (!isQuantity(total)) {
      return false;
    }
    totalTargetByUnit.set(product.unit, total);
  }

  const totalQuantityByUnit = new Map<string, number>();
  for (const lot of data.lots) {
    const unit = productUnits.get(lot.productId);
    if (unit === undefined) {
      return false;
    }
    const total = (totalQuantityByUnit.get(unit) ?? 0) + lot.quantity;
    if (!isQuantity(total)) {
      return false;
    }
    totalQuantityByUnit.set(unit, total);
  }
  return true;
}
