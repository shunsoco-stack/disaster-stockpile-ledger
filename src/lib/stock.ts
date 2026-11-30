import { expiryStatus } from "./expiry.ts";
import type { LedgerData, LocationStock, Lot, ProductSummary, StockBalance } from "./types.ts";

export function effectiveQuantity(lot: Lot, today: string): number {
  return expiryStatus(lot.expiresOn, today) === "expired" ? 0 : lot.quantity;
}

export function stockBalance(quantity: number, effective: number, target: number): StockBalance {
  const difference = effective - target;
  return { quantity, effective, target, difference, shortage: Math.max(0, -difference) };
}

export function summarizeProducts(data: LedgerData, today: string): ProductSummary[] {
  const categories = new Map(data.categories.map((category) => [category.id, category]));
  const lotsByProduct = new Map<string, Lot[]>();
  for (const lot of data.lots) {
    const existingLots = lotsByProduct.get(lot.productId);
    if (existingLots) {
      existingLots.push(lot);
    } else {
      lotsByProduct.set(lot.productId, [lot]);
    }
  }

  const summaries: ProductSummary[] = [];
  for (const product of data.products) {
    const category = categories.get(product.categoryId);
    if (!category) {
      continue;
    }

    const lots = lotsByProduct.get(product.id) ?? [];
    const lotsByLocation = new Map<string, { quantity: number; effective: number }>();
    let quantity = 0;
    let effective = 0;
    for (const lot of lots) {
      const available = effectiveQuantity(lot, today);
      const current = lotsByLocation.get(lot.locationId) ?? { quantity: 0, effective: 0 };
      lotsByLocation.set(lot.locationId, {
        quantity: current.quantity + lot.quantity,
        effective: current.effective + available,
      });
      quantity += lot.quantity;
      effective += available;
    }

    const assigned = product.locationTargets;
    const participatingLocations = data.locations.filter(
      (location) =>
        lotsByLocation.has(location.id) || (assigned && Object.hasOwn(assigned, location.id)),
    );
    const count = participatingLocations.length;
    const baseTarget = count === 0 ? 0 : Math.floor(product.target / count);
    const remainder = count === 0 ? 0 : product.target % count;
    const locations: LocationStock[] = participatingLocations.map((location, index) => {
      const target = assigned
        ? Object.hasOwn(assigned, location.id)
          ? assigned[location.id]
          : 0
        : baseTarget + (index < remainder ? 1 : 0);
      const stock = lotsByLocation.get(location.id) ?? { quantity: 0, effective: 0 };
      return { location, ...stockBalance(stock.quantity, stock.effective, target) };
    });

    summaries.push({
      product,
      category,
      ...stockBalance(quantity, effective, product.target),
      locations,
    });
  }
  return summaries;
}
