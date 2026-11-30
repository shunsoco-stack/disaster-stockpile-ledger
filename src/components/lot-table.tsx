import { expiryStatus } from "@/lib/expiry";
import { getLotDetails } from "@/lib/items";
import type { LedgerData, Lot } from "@/lib/types";
import { Icon } from "./icon";
import { Badge, DetailLink, Empty } from "./ui";

export function LotTable({
  data,
  lots,
  today,
  empty = "該当するロットはありません。",
}: {
  data: LedgerData;
  lots: Lot[];
  today: string;
  empty?: string;
}) {
  if (lots.length === 0) return <Empty>{empty}</Empty>;

  return (
    <div className="table-frame">
      <table className="lot-table" role="table" aria-label="備蓄ロット一覧">
        <thead role="rowgroup">
          <tr role="row">
            <th scope="col" role="columnheader">
              備蓄品
            </th>
            <th scope="col" role="columnheader">
              保管場所
            </th>
            <th scope="col" role="columnheader">
              数量
            </th>
            <th scope="col" role="columnheader">
              賞味・使用期限
            </th>
            <th scope="col" role="columnheader">
              期限区分
            </th>
          </tr>
        </thead>
        <tbody role="rowgroup">
          {lots.map((lot) => {
            const record = getLotDetails(data, lot.id);
            if (!record) return null;
            return (
              <tr key={lot.id} role="row">
                <th scope="row" role="rowheader">
                  <DetailLink section="items" id={lot.id} className="table-link">
                    {record.product.name}
                    <Icon name="arrow" />
                  </DetailLink>
                  <small>{record.category.name}</small>
                </th>
                <td role="cell">
                  <span className="cell-label" aria-hidden="true">
                    保管場所
                  </span>
                  {record.location.name}
                </td>
                <td role="cell" className="numbers">
                  <span className="cell-label" aria-hidden="true">
                    数量
                  </span>
                  {lot.quantity.toLocaleString("ja-JP")} {record.product.unit}
                </td>
                <td role="cell" className="numbers">
                  <span className="cell-label" aria-hidden="true">
                    賞味・使用期限
                  </span>
                  {lot.expiresOn ?? "—"}
                </td>
                <td role="cell">
                  <span className="cell-label" aria-hidden="true">
                    期限区分
                  </span>
                  <Badge status={expiryStatus(lot.expiresOn, today)} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
