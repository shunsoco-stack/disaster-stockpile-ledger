"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { sortByExpiry } from "@/lib/expiry";
import { removeLocation } from "@/lib/locations";
import { readDetailId } from "@/lib/paths";
import { summarizeLocations } from "@/lib/stats";
import { categoryIcon, Icon } from "./icon";
import { useLedger } from "./ledger-provider";
import { LocationForm } from "./location-form";
import { LotTable } from "./lot-table";
import { StockValues } from "./stock-breakdown";
import { BackLink, Empty, Feedback, Loading, PageHeading, errorMessage } from "./ui";
import "./report-screens.css";

export function LocationDetailScreen({ id }: { id?: string }) {
  const { snapshot } = useLedger();

  if (!snapshot) return <Loading />;

  const { data, today } = snapshot;
  const locationId = id ?? readDetailId("locations");
  const summary = summarizeLocations(data, today).find(
    ({ location }) => location.id === locationId,
  );
  if (!summary) {
    return (
      <div className="stack">
        <BackLink href="/locations">保管場所に戻る</BackLink>
        <PageHeading
          title="保管場所が見つかりません"
          description="現在の台帳から保管場所を選び直してください。"
        />
      </div>
    );
  }

  const { location, products } = summary;
  const lots = sortByExpiry(data.lots.filter((lot) => lot.locationId === location.id));

  return (
    <div className="stack report-location-detail">
      <BackLink href="/locations">保管場所に戻る</BackLink>
      <PageHeading
        title={location.name}
        description={location.note || "この場所の備蓄と配置メモを管理します。"}
      />

      <section className="panel">
        <header className="panel-heading">
          <div>
            <h2>配置されているロット</h2>
            <p>期限が近い順に表示します。</p>
          </div>
        </header>
        <LotTable
          data={data}
          lots={lots}
          today={today}
          empty="この場所に登録されたロットはありません。"
        />
      </section>

      <section className="panel">
        <header className="panel-heading">
          <div>
            <h2>品目ごとの充足</h2>
            <p>この場所の実効数量と目標数を比較します。</p>
          </div>
        </header>
        {products.length ? (
          <ul className="report-stock-list">
            {products.map(({ product, category, ...stock }) => (
              <li key={product.id} className="report-product-row">
                <div className="report-labeled-icon">
                  <span className="category-icon">
                    <Icon name={categoryIcon(category.name)} />
                  </span>
                  <div>
                    <strong>{product.name}</strong>
                    <small>{category.name}</small>
                  </div>
                </div>
                <StockValues stock={stock} unit={product.unit} />
              </li>
            ))}
          </ul>
        ) : (
          <Empty>集計対象の品目はありません。</Empty>
        )}
      </section>

      <section className="panel">
        <header className="panel-heading">
          <h2>保管場所を編集</h2>
        </header>
        <LocationForm key={location.id} location={location} />
      </section>

      <RetireLocation key={location.id} id={location.id} hasLots={lots.length > 0} />
    </div>
  );
}

function RetireLocation({ id, hasLots }: { id: string; hasLots: boolean }) {
  const router = useRouter();
  const { update } = useLedger();
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState("");

  function retire() {
    setError("");
    try {
      update((data) => removeLocation(data, id));
      router.replace("/locations");
    } catch (caught) {
      setError(errorMessage(caught));
    }
  }

  return (
    <section className="panel">
      <header className="panel-heading">
        <div>
          <h2>保管場所の廃止</h2>
          <p>
            {hasLots
              ? "廃止するには、すべてのロットを別の保管場所に移動してください。"
              : "この場所の目標割り当てが解除され、品目によっては残りの場所へ目標が再配分されます。"}
          </p>
        </div>
      </header>
      {!hasLots &&
        (confirm ? (
          <div className="report-confirm">
            <p>この保管場所を廃止しますか？</p>
            <div className="form-actions">
              <button type="button" className="button button-danger" onClick={retire}>
                廃止する
              </button>
              <button
                type="button"
                className="button button-quiet"
                onClick={() => setConfirm(false)}
              >
                キャンセル
              </button>
            </div>
          </div>
        ) : (
          <div className="form-actions">
            <button type="button" className="button button-danger" onClick={() => setConfirm(true)}>
              保管場所を廃止
            </button>
          </div>
        ))}
      <Feedback error={error} />
    </section>
  );
}
