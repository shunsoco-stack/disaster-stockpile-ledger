"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { expiryLabels, expiryStatus, sortByExpiry } from "@/lib/expiry";
import type { LedgerData } from "@/lib/types";
import { useLedger } from "./ledger-provider";
import { LotTable } from "./lot-table";
import { AddLotLink, Loading, PageHeading } from "./ui";

export function InventoryListScreen() {
  const { snapshot } = useLedger();

  return (
    <div className="stack">
      <PageHeading
        title="備蓄一覧"
        description="備蓄品をロット単位で確認できます。"
        action={<AddLotLink />}
      />
      {snapshot ? (
        <Suspense fallback={<Loading />}>
          <InventorySearch data={snapshot.data} today={snapshot.today} />
        </Suspense>
      ) : (
        <Loading />
      )}
    </div>
  );
}

type InventoryProps = { data: LedgerData; today: string };

function InventorySearch(props: InventoryProps) {
  const parameters = useSearchParams();
  return <InventoryLots {...props} key={parameters.toString()} initial={readFilters(parameters)} />;
}

function readFilters(parameters: Pick<URLSearchParams, "get">) {
  const expiry = parameters.get("expiry");
  return {
    category: parameters.get("category") ?? "",
    location: parameters.get("location") ?? "",
    expiry: expiry && Object.hasOwn(expiryLabels, expiry) ? expiry : "",
    search: "",
    includeEmpty: false,
  };
}

function InventoryLots({
  data,
  today,
  initial,
}: InventoryProps & { initial: ReturnType<typeof readFilters> }) {
  const [filters, setFilters] = useState(initial);
  const products = new Map(data.products.map((product) => [product.id, product]));
  const search = filters.search.trim().normalize("NFKC").toLowerCase();
  const filtered = sortByExpiry(
    data.lots.filter((lot) => {
      const product = products.get(lot.productId);
      return (
        (filters.includeEmpty || lot.quantity > 0) &&
        (!filters.category || product?.categoryId === filters.category) &&
        (!filters.location || lot.locationId === filters.location) &&
        (!filters.expiry || expiryStatus(lot.expiresOn, today) === filters.expiry) &&
        (!search || product?.name.normalize("NFKC").toLowerCase().includes(search))
      );
    }),
  );

  return (
    <>
      <section className="panel stack">
        <h2>ロットを絞り込む</h2>
        <div className="form-grid">
          <label className="field">
            <span>品名で検索</span>
            <input
              type="search"
              value={filters.search}
              onChange={(event) => setFilters({ ...filters, search: event.target.value })}
            />
          </label>
          <label className="field">
            <span>分類</span>
            <select
              value={filters.category}
              onChange={(event) => setFilters({ ...filters, category: event.target.value })}
            >
              <option value="">すべての分類</option>
              {data.categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>保管場所</span>
            <select
              value={filters.location}
              onChange={(event) => setFilters({ ...filters, location: event.target.value })}
            >
              <option value="">すべての保管場所</option>
              {data.locations.map((location) => (
                <option key={location.id} value={location.id}>
                  {location.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>期限区分</span>
            <select
              value={filters.expiry}
              onChange={(event) => setFilters({ ...filters, expiry: event.target.value })}
            >
              <option value="">すべての期限区分</option>
              {Object.entries(expiryLabels).map(([status, label]) => (
                <option key={status} value={status}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="form-actions">
          <input
            type="checkbox"
            checked={filters.includeEmpty}
            onChange={(event) => setFilters({ ...filters, includeEmpty: event.target.checked })}
          />
          残数0のロットを含める
        </label>
      </section>

      <section className="panel">
        <header className="panel-heading">
          <div>
            <h2>備蓄ロット</h2>
            <p>期限が近い順に表示します。</p>
          </div>
          <span className="numbers muted">{filtered.length} ロット</span>
        </header>
        <LotTable data={data} lots={filtered} today={today} />
      </section>
    </>
  );
}
