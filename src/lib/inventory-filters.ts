import { expiryLabels, expiryStatus, sortByExpiry } from "./expiry.ts";
import type { LedgerData } from "./types.ts";
import { normalizedName } from "./validation.ts";

export const defaultInventoryFilters = {
  category: "",
  location: "",
  expiry: "",
  search: "",
  includeEmpty: false,
};

type InventoryFilters = typeof defaultInventoryFilters;

export function readInventoryFilters(
  parameters: Pick<URLSearchParams, "get">,
  data: LedgerData,
): InventoryFilters {
  const category = parameters.get("category");
  const location = parameters.get("location");
  const expiry = parameters.get("expiry");
  return {
    ...defaultInventoryFilters,
    category: data.categories.find(({ id }) => id === category)?.id ?? "",
    location: data.locations.find(({ id }) => id === location)?.id ?? "",
    expiry: expiry && Object.hasOwn(expiryLabels, expiry) ? expiry : "",
  };
}

export function filterInventoryLots(data: LedgerData, today: string, filters: InventoryFilters) {
  const products = new Map(data.products.map((product) => [product.id, product]));
  const search = normalizedName(filters.search);
  return sortByExpiry(
    data.lots.filter((lot) => {
      const product = products.get(lot.productId);
      return (
        product &&
        (filters.includeEmpty || lot.quantity > 0) &&
        (!filters.category || product.categoryId === filters.category) &&
        (!filters.location || lot.locationId === filters.location) &&
        (!filters.expiry || expiryStatus(lot.expiresOn, today) === filters.expiry) &&
        (!search || normalizedName(product.name).includes(search))
      );
    }),
  );
}
