"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useRef, useState } from "react";
import { expiryLabels } from "@/lib/expiry";
import {
  defaultInventoryFilters,
  filterInventoryLots,
  readInventoryFilters,
} from "@/lib/inventory-filters";
import type { LedgerData } from "@/lib/types";
import { normalizedName } from "@/lib/validation";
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
  return (
    <InventoryLots
      {...props}
      key={parameters.toString()}
      initial={readInventoryFilters(parameters, props.data)}
    />
  );
}

function InventoryLots({
  data,
  today,
  initial,
}: InventoryProps & { initial: ReturnType<typeof readInventoryFilters> }) {
  const [filters, setFilters] = useState(initial);
  const searchInput = useRef<HTMLInputElement>(null);
  const filtered = filterInventoryLots(data, today, filters);
  const hasFilters = Boolean(
    filters.category || filters.location || filters.expiry || normalizedName(filters.search),
  );
  let emptyMessage = "登録済みのロットはありません。「ロットを登録」から追加できます。";
  if (data.lots.length > 0) {
    emptyMessage = hasFilters
      ? "条件に合うロットがありません。品名や絞り込み条件を確認してください。"
      : "残数があるロットはありません。「残数0のロットを含める」で登録済みロットを確認できます。";
  }

  function clearFilters() {
    setFilters(defaultInventoryFilters);
    searchInput.current?.focus();
  }

  return (
    <>
      <section className="panel stack">
        <h2>ロットを絞り込む</h2>
        <div className="form-grid">
          <label className="field">
            <span>品名で検索</span>
            <input
              ref={searchInput}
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
        <div className="form-actions">
          <label className="form-actions">
            <input
              type="checkbox"
              checked={filters.includeEmpty}
              onChange={(event) => setFilters({ ...filters, includeEmpty: event.target.checked })}
            />
            残数0のロットを含める
          </label>
          {(hasFilters || filters.includeEmpty) && (
            <button className="button" type="button" onClick={clearFilters}>
              絞り込みを解除
            </button>
          )}
        </div>
      </section>

      <section className="panel">
        <header className="panel-heading">
          <div>
            <h2>備蓄ロット</h2>
            <p>期限が近い順に表示します。</p>
          </div>
          <span className="numbers muted" role="status">
            {filtered.length} ロット
          </span>
        </header>
        <LotTable data={data} lots={filtered} today={today} empty={emptyMessage} />
      </section>
    </>
  );
}
