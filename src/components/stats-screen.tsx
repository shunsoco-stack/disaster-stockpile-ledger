"use client";

import type { ReactNode } from "react";
import { summarizeCategories, summarizeLocations } from "@/lib/stats";
import { summarizeProducts } from "@/lib/stock";
import type { ProductSummary } from "@/lib/types";
import { categoryIcon, Icon } from "./icon";
import { useLedger } from "./ledger-provider";
import { StockValues, UnitBreakdown } from "./stock-breakdown";
import { DetailLink, Empty, Loading, PageHeading } from "./ui";
import "./report-screens.css";

export function StatsScreen() {
  const { snapshot } = useLedger();
  const products = snapshot ? summarizeProducts(snapshot.data, snapshot.today) : [];
  const categories = snapshot ? summarizeCategories(snapshot.data, snapshot.today) : [];
  const locations = snapshot ? summarizeLocations(snapshot.data, snapshot.today) : [];
  const shortages = products.filter((stock) => stock.shortage > 0);

  return (
    <div className="stack">
      <PageHeading
        title="充足状況"
        description="期限切れを除いた実効数量を、分類・場所・品目ごとの目標と比べます。"
      />
      <section className="panel report-anchor" id="shortages">
        <header className="panel-heading">
          <div>
            <h2>目標に足りない品目</h2>
            <p>すべての保管場所を合わせた品目の不足数です。</p>
          </div>
          {snapshot && <span className="report-tally numbers">{shortages.length} 品目</span>}
        </header>
        {snapshot ? (
          shortages.length ? (
            <ul className="shortage-list report-shortages">
              {shortages.map(({ product, category, effective, target, shortage }) => (
                <li key={product.id}>
                  <span className="category-icon">
                    <Icon name={categoryIcon(category.name)} />
                  </span>
                  <div>
                    <strong>{product.name}</strong>
                    <small className="numbers">
                      実効 {effective.toLocaleString("ja-JP")} / 目標{" "}
                      {target.toLocaleString("ja-JP")} {product.unit}
                    </small>
                  </div>
                  <span className="shortage-tag numbers">
                    不足 {shortage.toLocaleString("ja-JP")} {product.unit}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>
              {products.length
                ? "すべての品目が目標数を満たしています。"
                : "集計対象の品目はありません。"}
            </Empty>
          )
        ) : (
          <Loading />
        )}
      </section>
      {snapshot && (
        <>
          <StatsSection title="分類別" description="単位ごとの合計と、目標を満たした品目数です。">
            {categories.length ? (
              <div className="report-stat-grid">
                {categories.map(({ category, products, metCount, units }) => (
                  <article className="report-stat-card" key={category.id}>
                    <div className="report-group-head">
                      <div className="report-labeled-icon">
                        <span className="category-icon">
                          <Icon name={categoryIcon(category.name)} />
                        </span>
                        <h3>{category.name}</h3>
                      </div>
                      <span className="report-tally numbers">
                        充足 {metCount} / {products.length} 品目
                      </span>
                    </div>
                    <UnitBreakdown units={units} />
                  </article>
                ))}
              </div>
            ) : (
              <Empty>分類が登録されていません。</Empty>
            )}
          </StatsSection>

          <StatsSection title="場所別" description="場所に割り当てた目標に対する充足状況です。">
            {locations.length ? (
              <div className="report-stat-grid">
                {locations.map(({ location, products, metCount, units }) => (
                  <article className="report-stat-card" key={location.id}>
                    <div className="report-group-head">
                      <div className="report-labeled-icon">
                        <span className="category-icon">
                          <Icon name="pin" />
                        </span>
                        <h3>
                          <DetailLink section="locations" id={location.id} className="text-link">
                            {location.name}
                            <Icon name="arrow" />
                          </DetailLink>
                        </h3>
                      </div>
                      <span className="report-tally numbers">
                        充足 {metCount} / {products.length} 品目
                      </span>
                    </div>
                    <UnitBreakdown units={units} />
                  </article>
                ))}
              </div>
            ) : (
              <Empty>保管場所が登録されていません。</Empty>
            )}
          </StatsSection>

          <StatsSection
            title="品目の内訳"
            description="品目名を選ぶと、保管場所ごとの内訳を確認できます。"
          >
            {products.length ? (
              <div className="report-product-list">
                {products.map((stock) => (
                  <ProductBreakdown key={stock.product.id} stock={stock} />
                ))}
              </div>
            ) : (
              <Empty>集計対象の品目はありません。</Empty>
            )}
          </StatsSection>
        </>
      )}
    </div>
  );
}

function StatsSection({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="panel">
      <header className="panel-heading">
        <div>
          <h2>{title}</h2>
          <p>{description}</p>
        </div>
      </header>
      {children}
    </section>
  );
}

function ProductBreakdown({ stock }: { stock: ProductSummary }) {
  const { category, product, locations } = stock;
  return (
    <details className="report-product-detail">
      <summary>
        <span>
          <strong>{product.name}</strong>
          <small>{category.name}</small>
        </span>
      </summary>
      <StockValues stock={stock} unit={product.unit} />
      {locations.length ? (
        <ul className="report-stock-list report-sublocations">
          {locations.map((locationStock) => (
            <li key={locationStock.location.id} className="report-product-row">
              <DetailLink section="locations" id={locationStock.location.id} className="text-link">
                {locationStock.location.name}
                <Icon name="arrow" />
              </DetailLink>
              <StockValues stock={locationStock} unit={product.unit} />
            </li>
          ))}
        </ul>
      ) : (
        <Empty>割り当てられた保管場所はありません。</Empty>
      )}
    </details>
  );
}
