"use client";

import { summarizeLocations } from "@/lib/stats";
import { Icon } from "./icon";
import { useLedger } from "./ledger-provider";
import { LocationForm } from "./location-form";
import { DetailLink, Empty, Loading, PageHeading } from "./ui";
import "./report-screens.css";

export function LocationsScreen() {
  const { snapshot } = useLedger();
  const summaries = snapshot ? summarizeLocations(snapshot.data, snapshot.today) : [];
  const lotCounts = new Map<string, number>();
  for (const lot of snapshot?.data.lots ?? []) {
    lotCounts.set(lot.locationId, (lotCounts.get(lot.locationId) ?? 0) + 1);
  }

  return (
    <div className="stack">
      <PageHeading
        title="保管場所"
        description="備蓄の置き場所と、取り出すときの手がかりを記録します。"
      />
      {snapshot ? (
        summaries.length ? (
          <ul className="report-card-grid" aria-label="保管場所一覧">
            {summaries.map(({ location, products, metCount }) => (
              <li key={location.id}>
                <DetailLink section="locations" id={location.id} className="report-place-card">
                  <span className="report-card-head">
                    <span className="category-icon">
                      <Icon name="pin" />
                    </span>
                    <Icon name="arrow" />
                  </span>
                  <strong>{location.name}</strong>
                  {location.note && <span className="report-note">{location.note}</span>}
                  <span className="report-card-foot numbers">
                    <span>{lotCounts.get(location.id) ?? 0} ロット</span>
                    <span>
                      充足 {metCount} / {products.length} 品目
                    </span>
                  </span>
                </DetailLink>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>保管場所はまだ登録されていません。</Empty>
        )
      ) : (
        <Loading />
      )}
      {snapshot && (
        <section className="panel">
          <header className="panel-heading">
            <h2>保管場所を追加</h2>
          </header>
          <LocationForm />
        </section>
      )}
    </div>
  );
}
