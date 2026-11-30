import { expiryLabels, expiryStatus, sortByExpiry } from "./expiry.ts";
import { effectiveQuantity } from "./stock.ts";
import type { LedgerData } from "./types.ts";

const csvHeader = [
  "品名",
  "分類",
  "保管場所",
  "数量",
  "単位",
  "実効数量",
  "品目の目標数",
  "賞味・使用期限",
  "期限区分",
  "入れた日",
  "メモ",
];

function csvCell(value: string | number): string {
  if (typeof value === "number") {
    return String(value);
  }

  const formulaStart = /^[=+@-]/.test(value.normalize("NFKC").trimStart());
  const controlStart = /^[\t\r\n]/.test(value);
  const safeValue = formulaStart || controlStart ? `'${value}` : value;
  return /[,"\r\n]/.test(safeValue) ? `"${safeValue.replaceAll('"', '""')}"` : safeValue;
}

export function csvFilename(today: string): string {
  return `防災備蓄_${today}.csv`;
}

export function createCsv(data: LedgerData, today: string): string {
  const categories = new Map(data.categories.map((category) => [category.id, category.name]));
  const products = new Map(data.products.map((product) => [product.id, product]));
  const locations = new Map(data.locations.map((location) => [location.id, location.name]));
  const rows = [csvHeader.join(",")];
  for (const lot of sortByExpiry(data.lots)) {
    const product = products.get(lot.productId);
    const location = locations.get(lot.locationId);
    if (!product || location === undefined) {
      continue;
    }

    const row = [
      product.name,
      categories.get(product.categoryId) ?? "",
      location,
      lot.quantity,
      product.unit,
      effectiveQuantity(lot, today),
      product.target,
      lot.expiresOn ?? "",
      expiryLabels[expiryStatus(lot.expiresOn, today)],
      lot.addedOn,
      lot.note,
    ];
    rows.push(row.map(csvCell).join(","));
  }
  return `\uFEFF${rows.join("\r\n")}\r\n`;
}

export function createRotationMemo(data: LedgerData, today: string): string {
  const products = new Map(data.products.map((product) => [product.id, product]));
  const locations = new Map(data.locations.map((location) => [location.id, location.name]));
  const lines: string[] = [];
  for (const lot of sortByExpiry(data.lots)) {
    const status = expiryStatus(lot.expiresOn, today);
    if (lot.quantity === 0 || status === "later" || status === "none") {
      continue;
    }

    const product = products.get(lot.productId);
    const location = locations.get(lot.locationId);
    if (!product || location === undefined) {
      continue;
    }

    lines.push(
      `・${expiryLabels[status]}｜${product.name} ${lot.quantity}${product.unit}｜${location}｜期限 ${lot.expiresOn}`,
    );
  }

  const heading = `防災備蓄 入れ替えメモ（${today}）`;
  return [
    heading,
    ...lines,
    ...(lines.length === 0 ? ["入れ替え対象のロットはありません。"] : []),
  ].join("\n");
}
