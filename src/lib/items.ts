import { isCalendarDate } from "./dates.ts";
import type { Category, HistoryEntry, LedgerData, Lot, Product } from "./types.ts";
import {
  hasSafeStockTotals,
  isCategory,
  isHistoryEntry,
  isLot,
  isProduct,
  isQuantity,
  normalizedName,
  productKey,
} from "./validation.ts";

export type QuantityChange = {
  date: string;
  historyId: string;
  note: string;
};

export function saveCategory(data: LedgerData, category: Category): LedgerData {
  if (!isCategory(category)) {
    throw new Error("分類名を入力してください。");
  }

  const nameKey = normalizedName(category.name);
  if (
    data.categories.some(
      (entry) => entry.id !== category.id && normalizedName(entry.name) === nameKey,
    )
  ) {
    throw new Error("同じ名前の分類があります。");
  }

  const next = { ...category, name: category.name.trim() };
  const alreadyExists = data.categories.some((entry) => entry.id === category.id);
  const categories = alreadyExists
    ? data.categories.map((entry) => (entry.id === category.id ? next : entry))
    : [...data.categories, next];
  return { ...data, categories };
}

export function removeCategory(data: LedgerData, id: string): LedgerData {
  if (data.products.some((product) => product.categoryId === id)) {
    throw new Error("この分類の備蓄品を別の分類に変更してから削除してください。");
  }
  return { ...data, categories: data.categories.filter((category) => category.id !== id) };
}

export function saveProduct(data: LedgerData, product: Product): LedgerData {
  if (!isProduct(product)) {
    throw new Error("品名と単位を入力し、目標数には0以上の整数を指定してください。");
  }
  if (!data.categories.some((category) => category.id === product.categoryId)) {
    throw new Error("分類を選んでください。");
  }

  const availableLocations = new Set(data.locations.map((location) => location.id));
  if (Object.keys(product.locationTargets ?? {}).some((id) => !availableLocations.has(id))) {
    throw new Error("保管場所の目標を確認してください。");
  }

  const key = productKey(product);
  if (data.products.some((entry) => entry.id !== product.id && productKey(entry) === key)) {
    throw new Error(
      "同じ品名・分類・単位の備蓄品があります。既存の備蓄品にロットを追加してください。",
    );
  }

  const next = { ...product, name: product.name.trim(), unit: product.unit.trim() };
  const alreadyExists = data.products.some((entry) => entry.id === product.id);
  const products = alreadyExists
    ? data.products.map((entry) => (entry.id === product.id ? next : entry))
    : [...data.products, next];
  const updated = { ...data, products };
  ensureSafeTotals(updated);
  return updated;
}

function ensureSafeTotals(data: LedgerData): void {
  if (!hasSafeStockTotals(data)) {
    throw new Error("数量または目標の合計が入力可能な上限を超えています。");
  }
}

export function saveLot(data: LedgerData, lot: Lot, change: QuantityChange): LedgerData {
  if (!isLot(lot)) {
    throw new Error("数量は0以上の整数を指定し、登録日と期限を確認してください。");
  }
  if (!isCalendarDate(change.date) || lot.addedOn > change.date) {
    throw new Error("入れた日には今日までの日付を指定してください。");
  }
  if (!data.products.some((product) => product.id === lot.productId)) {
    throw new Error("備蓄品を選んでください。");
  }
  if (!data.locations.some((location) => location.id === lot.locationId)) {
    throw new Error("保管場所を選んでください。");
  }

  const previous = data.lots.find((entry) => entry.id === lot.id);
  if (previous && previous.productId !== lot.productId) {
    throw new Error("登録済みのロットでは備蓄品を変更できません。");
  }
  if (data.history.some((event) => event.lotId === lot.id && event.date < lot.addedOn)) {
    throw new Error("入れた日は数量履歴の最初の日付以前にしてください。");
  }

  const delta = lot.quantity - (previous?.quantity ?? 0);
  const history = delta === 0 ? data.history : appendHistory(data, lot.id, delta, change);
  const lots = previous
    ? data.lots.map((entry) => (entry.id === lot.id ? lot : entry))
    : [...data.lots, lot];
  const updated = { ...data, lots, history };
  ensureSafeTotals(updated);
  return updated;
}

function appendHistory(
  data: LedgerData,
  lotId: string,
  delta: number,
  change: QuantityChange,
): HistoryEntry[] {
  const entry = { id: change.historyId, lotId, date: change.date, delta, note: change.note };
  if (!isHistoryEntry(entry) || data.history.some((event) => event.id === entry.id)) {
    throw new Error("数量変更の履歴を作成できませんでした。");
  }
  return [...data.history, entry];
}

export function adjustQuantity(
  data: LedgerData,
  lotId: string,
  delta: number,
  change: QuantityChange,
): LedgerData {
  if (!Number.isSafeInteger(delta) || delta === 0) {
    throw new Error("増減数には0以外の整数を指定してください。");
  }

  const lot = data.lots.find((entry) => entry.id === lotId);
  if (!lot) {
    throw new Error("備蓄ロットが見つかりません。");
  }
  const quantity = lot.quantity + delta;
  if (!isQuantity(quantity)) {
    throw new Error("変更後の数量が0以上になるように入力してください。");
  }

  return saveLot(data, { ...lot, quantity }, change);
}

export function getLotDetails(data: LedgerData, lotId: string) {
  const lot = data.lots.find((entry) => entry.id === lotId);
  if (!lot) {
    return undefined;
  }

  const product = data.products.find((entry) => entry.id === lot.productId);
  const category = data.categories.find((entry) => entry.id === product?.categoryId);
  const location = data.locations.find((entry) => entry.id === lot.locationId);
  if (!product || !category || !location) {
    return undefined;
  }

  const history = data.history
    .filter((entry) => entry.lotId === lotId)
    .reverse()
    .sort((left, right) => right.date.localeCompare(left.date));
  return { lot, product, category, location, history };
}
