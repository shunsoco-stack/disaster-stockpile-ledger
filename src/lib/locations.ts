import type { LedgerData, Location, Product } from "./types.ts";
import { isLocation, normalizedName } from "./validation.ts";

export function saveLocation(data: LedgerData, location: Location): LedgerData {
  if (!isLocation(location)) {
    throw new Error("保管場所の名前を入力してください。");
  }

  const nameKey = normalizedName(location.name);
  if (
    data.locations.some(
      (entry) => entry.id !== location.id && normalizedName(entry.name) === nameKey,
    )
  ) {
    throw new Error("同じ名前の保管場所があります。");
  }

  const next = { ...location, name: location.name.trim() };
  const alreadyExists = data.locations.some((entry) => entry.id === location.id);
  const locations = alreadyExists
    ? data.locations.map((entry) => (entry.id === location.id ? next : entry))
    : [...data.locations, next];
  return { ...data, locations };
}

export function removeLocation(data: LedgerData, id: string): LedgerData {
  if (data.lots.some((lot) => lot.locationId === id)) {
    throw new Error("この場所のロットを別の保管場所に移動してから廃止してください。");
  }

  return {
    ...data,
    locations: data.locations.filter((location) => location.id !== id),
    products: data.products.map((product) => removeLocationTarget(product, id)),
  };
}

function removeLocationTarget(product: Product, locationId: string): Product {
  if (!product.locationTargets || !Object.hasOwn(product.locationTargets, locationId)) {
    return product;
  }

  const locationTargets = { ...product.locationTargets };
  const removedTarget = locationTargets[locationId];
  delete locationTargets[locationId];
  return { ...product, locationTargets: removedTarget === 0 ? locationTargets : undefined };
}
