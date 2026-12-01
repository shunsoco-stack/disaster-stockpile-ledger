"use client";

import { expiryStatus, sortByExpiry } from "@/lib/expiry";
import { getLotDetails } from "@/lib/items";
import { readDetailId } from "@/lib/paths";
import { summarizeProducts } from "@/lib/stock";
import { useLedger } from "./ledger-provider";
import { LotDetailsForm, LotQuantityForm } from "./lot-detail-forms";
import { LotTable } from "./lot-table";
import { ProductTargetForm } from "./product-target-form";
import { StockValues } from "./stock-breakdown";
import { BackLink, Badge, DetailLink, Empty, Loading, PageHeading } from "./ui";
import "./report-screens.css";
import "./lot-detail.css";

export function LotDetailScreen({ id }: { id?: string }) {
  const { snapshot } = useLedger();
  if (!snapshot) return <Loading />;

  const { data, today } = snapshot;
  const lotId = id ?? readDetailId("items");
  const record = lotId ? getLotDetails(data, lotId) : undefined;
  if (!record) {
    return (
      <div className="stack">
        <BackLink href="/items">備蓄一覧に戻る</BackLink>
        <PageHeading
          title="ロットが見つかりません"
          description="この台帳に該当するロットがありません。備蓄一覧から選び直してください。"
        />
      </div>
    );
  }

  const { category, location, lot, product, history } = record;
  const productStock = summarizeProducts(data, today).find(
    (stock) => stock.product.id === product.id,
  );
  const siblingLots = sortByExpiry(
    data.lots.filter((other) => other.productId === product.id && other.id !== lot.id),
  );

  return (
    <div className="stack">
      <BackLink href="/items">備蓄一覧に戻る</BackLink>
      <PageHeading title={product.name} description={`${category.name}の備蓄ロット`} />

      <section className="panel">
        <header className="panel-heading">
          <h2>ロットの情報</h2>
          <Badge status={expiryStatus(lot.expiresOn, today)} />
        </header>
        <dl className="report-stock-values numbers lot-summary-values">
          <div>
            <dt>保管場所</dt>
            <dd>
              <DetailLink section="locations" id={location.id} className="text-link">
                {location.name}
              </DetailLink>
            </dd>
          </div>
          <div>
            <dt>数量</dt>
            <dd>
              {lot.quantity.toLocaleString("ja-JP")} {product.unit}
            </dd>
          </div>
          <div>
            <dt>賞味・使用期限</dt>
            <dd>
              {lot.expiresOn ? <time dateTime={lot.expiresOn}>{lot.expiresOn}</time> : "期限なし"}
            </dd>
          </div>
          <div>
            <dt>入れた日</dt>
            <dd>
              <time dateTime={lot.addedOn}>{lot.addedOn}</time>
            </dd>
          </div>
        </dl>
        {lot.note && <p className="report-note">{lot.note}</p>}
      </section>

      <section className="panel">
        <header className="panel-heading">
          <div>
            <h2>数量を変更</h2>
            <p>消費・廃棄はマイナス、補充はプラスの数を入力します。</p>
          </div>
        </header>
        <LotQuantityForm key={lot.id} lot={lot} today={today} />
      </section>

      <section className="panel">
        <header className="panel-heading">
          <h2>入れ替え履歴</h2>
        </header>
        {history.length ? (
          <ul className="report-stock-list lot-history">
            {history.map(({ id, date, delta, note }) => (
              <li key={id}>
                <time className="numbers muted" dateTime={date}>
                  {date}
                </time>
                <strong className="numbers">
                  {delta > 0 ? "+" : ""}
                  {delta.toLocaleString("ja-JP")} {product.unit}
                </strong>
                <span>{note || "—"}</span>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>このロットの数量変更はまだありません。</Empty>
        )}
      </section>

      <section className="panel">
        <header className="panel-heading">
          <h2>ロットを編集</h2>
        </header>
        <LotDetailsForm key={lot.id} lot={lot} locations={data.locations} today={today} />
      </section>

      <section className="panel">
        <header className="panel-heading">
          <div>
            <h2>品目の目標</h2>
            <p>同じ品目のロットを合わせた目標を設定します。</p>
          </div>
        </header>
        <div className="stack">
          {productStock && <StockValues stock={productStock} unit={product.unit} />}
          <ProductTargetForm key={product.id} product={product} locations={data.locations} />
        </div>
      </section>

      <section className="panel">
        <header className="panel-heading">
          <h2>同じ品目の他のロット</h2>
        </header>
        <LotTable
          data={data}
          today={today}
          lots={siblingLots}
          empty="同じ品目の他のロットはありません。"
        />
      </section>
    </div>
  );
}
