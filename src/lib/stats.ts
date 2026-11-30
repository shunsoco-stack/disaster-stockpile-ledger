import { stockBalance, summarizeProducts } from "./stock.ts";
import type {
  Category,
  LedgerData,
  Location,
  ProductStock,
  ProductSummary,
  UnitStock,
} from "./types.ts";

type CategorySummary = {
  category: Category;
  products: ProductSummary[];
  units: UnitStock[];
  metCount: number;
};

type LocationSummary = {
  location: Location;
  products: ProductStock[];
  units: UnitStock[];
  metCount: number;
};

function summarizeUnits(products: ProductStock[]): UnitStock[] {
  const units = new Map<string, UnitStock>();
  for (const stock of products) {
    const unit = stock.product.unit;
    const previous = units.get(unit);
    const balance = stockBalance(
      (previous?.quantity ?? 0) + stock.quantity,
      (previous?.effective ?? 0) + stock.effective,
      (previous?.target ?? 0) + stock.target,
    );
    units.set(unit, { unit, ...balance });
  }
  return [...units.values()];
}

export function summarizeCategories(data: LedgerData, today: string): CategorySummary[] {
  const summary = summarizeProducts(data, today);
  return data.categories.map((category) => {
    const products = summary.filter((stock) => stock.category.id === category.id);
    return {
      category,
      products,
      units: summarizeUnits(products),
      metCount: products.filter((stock) => stock.shortage === 0).length,
    };
  });
}

export function summarizeLocations(data: LedgerData, today: string): LocationSummary[] {
  const summary = summarizeProducts(data, today);
  return data.locations.map((location) => {
    const products: ProductStock[] = [];
    for (const { product, category, locations } of summary) {
      const locationStock = locations.find((entry) => entry.location.id === location.id);
      if (locationStock) {
        const { quantity, effective, target, difference, shortage } = locationStock;
        products.push({ product, category, quantity, effective, target, difference, shortage });
      }
    }
    return {
      location,
      products,
      units: summarizeUnits(products),
      metCount: products.filter((stock) => stock.shortage === 0).length,
    };
  });
}
