import type { StockBalance, UnitStock } from "@/lib/types";
import { Empty } from "./ui";

export function StockValues({ stock, unit }: { stock: StockBalance; unit: string }) {
  const { quantity, effective, target, shortage } = stock;

  return (
    <dl className="report-stock-values numbers">
      <div>
        <dt>数量</dt>
        <dd>
          {quantity.toLocaleString("ja-JP")} {unit}
        </dd>
      </div>
      <div>
        <dt>実効</dt>
        <dd>
          {effective.toLocaleString("ja-JP")} {unit}
        </dd>
      </div>
      <div>
        <dt>目標</dt>
        <dd>
          {target.toLocaleString("ja-JP")} {unit}
        </dd>
      </div>
      <div className={shortage > 0 ? "report-stock-shortage" : undefined}>
        <dt>不足</dt>
        <dd>
          {shortage.toLocaleString("ja-JP")} {unit}
        </dd>
      </div>
    </dl>
  );
}

export function UnitBreakdown({ units }: { units: UnitStock[] }) {
  if (!units.length) return <Empty>集計対象の品目はありません。</Empty>;

  return (
    <ul className="report-stock-list">
      {units.map((stock) => (
        <li key={stock.unit}>
          <StockValues stock={stock} unit={stock.unit} />
        </li>
      ))}
    </ul>
  );
}
