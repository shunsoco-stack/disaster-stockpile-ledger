export type Category = {
  id: string;
  name: string;
};

export type Location = {
  id: string;
  name: string;
  note: string;
};

export type Product = {
  id: string;
  name: string;
  categoryId: string;
  unit: string;
  target: number;
  locationTargets?: Record<string, number>;
};

export type Lot = {
  id: string;
  productId: string;
  locationId: string;
  quantity: number;
  expiresOn: string | null;
  addedOn: string;
  note: string;
};

export type HistoryEntry = {
  id: string;
  lotId: string;
  date: string;
  delta: number;
  note: string;
};

export type LedgerData = {
  version: 1;
  locations: Location[];
  categories: Category[];
  products: Product[];
  lots: Lot[];
  history: HistoryEntry[];
};

export type StockBalance = {
  quantity: number;
  effective: number;
  target: number;
  difference: number;
  shortage: number;
};

export type LocationStock = StockBalance & { location: Location };

export type ProductStock = StockBalance & { product: Product; category: Category };

export type ProductSummary = ProductStock & { locations: LocationStock[] };

export type UnitStock = StockBalance & { unit: string };
