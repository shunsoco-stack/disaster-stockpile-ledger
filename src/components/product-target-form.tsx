"use client";

import { useState, type FormEvent } from "react";
import { saveProduct } from "@/lib/items";
import type { Location, Product } from "@/lib/types";
import { Icon } from "./icon";
import { useLedger } from "./ledger-provider";
import { Feedback, errorMessage, valueOf } from "./ui";

export function ProductTargetForm({
  product,
  locations,
}: {
  product: Product;
  locations: Location[];
}) {
  const { update } = useLedger();
  const [assignLocations, setAssignLocations] = useState(product.locationTargets !== undefined);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    const values = new FormData(event.currentTarget);
    const target = Number(valueOf(values, "target"));
    const targets = locations.flatMap(({ id }) => {
      const value = valueOf(values, `target-${id}`);
      return value === "" ? [] : [[id, Number(value)] as const];
    });

    try {
      if (assignLocations && targets.reduce((sum, [, value]) => sum + value, 0) !== target) {
        throw new Error("場所ごとの目標数の合計を、品目全体の目標数と同じにしてください。");
      }
      update((data) => {
        const current = data.products.find(({ id }) => id === product.id);
        if (!current) throw new Error("備蓄品が見つかりません。");
        const locationTargets = assignLocations ? Object.fromEntries(targets) : undefined;
        return saveProduct(data, { ...current, target, locationTargets });
      });
      setMessage("品目の目標を更新しました。");
    } catch (caught) {
      setError(errorMessage(caught));
    }
  }

  return (
    <form className="stack" onSubmit={submit}>
      <div className="form-grid">
        <label className="field">
          <span>品目全体の目標数（{product.unit}）</span>
          <input
            type="number"
            name="target"
            defaultValue={product.target}
            min={0}
            step={1}
            required
          />
        </label>
      </div>
      <label className="lot-target-toggle">
        <input
          type="checkbox"
          checked={assignLocations}
          onChange={(event) => setAssignLocations(event.currentTarget.checked)}
        />
        <span>保管場所ごとの目標も設定する</span>
      </label>
      {assignLocations ? (
        <fieldset className="lot-target-fields">
          <legend>保管場所ごとの目標数（{product.unit}）</legend>
          <p className="muted">場所ごとの目標を合計すると、品目全体の目標数になります。</p>
          <div className="form-grid">
            {locations.map(({ id, name }) => (
              <label className="field" key={id}>
                <span>{name}</span>
                <input
                  type="number"
                  name={`target-${id}`}
                  defaultValue={
                    product.locationTargets && Object.hasOwn(product.locationTargets, id)
                      ? product.locationTargets[id]
                      : ""
                  }
                  min={0}
                  step={1}
                />
              </label>
            ))}
          </div>
        </fieldset>
      ) : (
        <p className="muted">ロットを置いている保管場所に目標を均等に配分します。</p>
      )}
      <div className="form-actions">
        <button type="submit" className="button">
          <Icon name="target" />
          品目の目標を保存
        </button>
      </div>
      <Feedback error={error} message={message} />
    </form>
  );
}
