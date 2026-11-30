"use client";

import Link from "next/link";
import { expiryStatus, sortByExpiry } from "@/lib/expiry";
import { summarizeProducts } from "@/lib/stock";
import { categoryIcon, Icon, type IconName } from "./icon";
import { useLedger } from "./ledger-provider";
import { LotTable } from "./lot-table";
import { AddLotLink, Empty, Loading } from "./ui";

const metricCards: {
  icon: IconName;
  tone: string;
  label: string;
  unit: string;
  note: string;
  href: string;
}[] = [
  {
    icon: "alert",
    tone: "red",
    label: "期限切れ",
    unit: "ロット",
    note: "実効数量の集計から除外",
    href: "/items?expiry=expired",
  },
  {
    icon: "clock",
    tone: "amber",
    label: "30日以内",
    unit: "ロット",
    note: "早めに入れ替えを確認",
    href: "/items?expiry=within30",
  },
  {
    icon: "target",
    tone: "green",
    label: "目標不足",
    unit: "品目",
    note: "実効数量が目標数を下回る品目",
    href: "/stats#shortages",
  },
];

export function HomeScreen() {
  const { snapshot } = useLedger();
  const today = snapshot?.today;
  const activeLots = snapshot?.data.lots.filter((lot) => lot.quantity > 0) ?? [];
  const expired = today
    ? activeLots.filter((lot) => expiryStatus(lot.expiresOn, today) === "expired")
    : [];
  const within30 = today
    ? activeLots.filter((lot) => expiryStatus(lot.expiresOn, today) === "within30")
    : [];
  const shortages = snapshot
    ? summarizeProducts(snapshot.data, snapshot.today).filter((row) => row.shortage > 0)
    : [];
  const watchedLots = sortByExpiry([...expired, ...within30]);
  const counts = [expired.length, within30.length, shortages.length];

  return (
    <>
      <header className="hero">
        <div className="hero-content">
          <p className="date-label">
            <Icon name="calendar" />
            <span>
              {today?.replaceAll("-", " / ")}
              {today && " 現在"}
            </span>
          </p>
          <h1>今日の備蓄チェック</h1>
          <p>期限が近い備蓄と、目標に足りない品目を確認できます。</p>
        </div>
        <div className="hero-side">
          <svg className="hero-art" viewBox="0 0 270 146" fill="none" aria-hidden="true">
            <path d="M4 142h262M78 141V14h156v127M69 19h174M79 82h155M79 137h155m-141-55V57h39v25m-43-26h47v-8H89v8Zm62 25V44h37v37m-41-36h45v-9h-45v9Zm52 37V65h22v17m-98 54V98h51v38m-56-37h61v-8h-61v8Zm77 38v-30h28v30m-31-29h34v-8h-34v8ZM103 65h16m44-10h15m-41 57h11m-5-5v11m60-1h10" />
            <path d="M33 142v-25m0 9c-9 0-14-5-15-12 8 0 14 5 15 12Zm0-5c1-8 6-13 14-14-1 9-7 13-14 14ZM246 37h15m-7-7v14M55 48h13m-6.5-6.5v13M21 78h12m-6-6v12" />
          </svg>
          <AddLotLink />
        </div>
      </header>

      <div className="metrics">
        {metricCards.map((card, index) => (
          <Link href={card.href} className="metric-card" key={card.label}>
            <div className="metric-head">
              <span className={`metric-icon tone-${card.tone}`}>
                <Icon name={card.icon} />
              </span>
              <Icon name="arrow" />
            </div>
            <p className="metric-label">{card.label}</p>
            <p className={`metric-count numbers text-${card.tone}`}>
              {snapshot ? counts[index] : "—"} <span>{card.unit}</span>
            </p>
            <p className="metric-note">{card.note}</p>
          </Link>
        ))}
      </div>

      <div className="home-panels">
        <section className="panel">
          <header className="panel-heading">
            <div>
              <h2>期限を確認する</h2>
              <p>期限切れと30日以内のロットを、期限が近い順に表示します。</p>
            </div>
            <Link href="/items" className="text-link">
              備蓄一覧
              <Icon name="arrow" />
            </Link>
          </header>
          {snapshot ? (
            <LotTable
              data={snapshot.data}
              lots={watchedLots}
              today={snapshot.today}
              empty="30日以内に入れ替えが必要なロットはありません。"
            />
          ) : (
            <Loading />
          )}
        </section>
        <section className="panel">
          <header className="panel-heading">
            <div>
              <h2>目標に足りない品目</h2>
              <p>全保管場所の実効数量で比較します。</p>
            </div>
          </header>
          {snapshot ? (
            shortages.length ? (
              <ul className="shortage-list">
                {shortages.map(({ product, category, effective, target, shortage }) => (
                  <li key={product.id}>
                    <span className="category-icon">
                      <Icon name={categoryIcon(category.name)} />
                    </span>
                    <div>
                      <strong>{product.name}</strong>
                      <small className="numbers">
                        実効 {effective} / 目標 {target} {product.unit}
                      </small>
                    </div>
                    <span className="shortage-tag numbers">
                      不足 {shortage}
                      {product.unit}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>すべての品目が目標数を満たしています。</Empty>
            )
          ) : (
            <Loading />
          )}
          <Link href="/stats" className="text-link panel-link">
            充足状況を見る
            <Icon name="arrow" />
          </Link>
        </section>
      </div>
    </>
  );
}
