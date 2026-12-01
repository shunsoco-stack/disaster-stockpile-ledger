"use client";

import { useState, type FormEvent } from "react";
import { createId } from "@/lib/id";
import { adjustQuantity, saveLot } from "@/lib/items";
import type { Location, Lot } from "@/lib/types";
import { Icon } from "./icon";
import { useLedger } from "./ledger-provider";
import { Feedback, errorMessage, valueOf } from "./ui";

export function LotQuantityForm({ lot, today }: { lot: Lot; today: string }) {
  const { update } = useLedger();
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const clockBeforeRegistration = today < lot.addedOn;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const enteredDelta = valueOf(values, "delta");
    if (!enteredDelta || clockBeforeRegistration) return;

    setError("");
    setMessage("");
    const delta = Number(enteredDelta);
    const date = valueOf(values, "date");
    const note = valueOf(values, "note");

    try {
      update((data, currentDate) => {
        if (date > currentDate) throw new Error("変更日に未来の日付は指定できません。");
        return adjustQuantity(data, lot.id, delta, { date, historyId: createId("history"), note });
      });
      form.reset();
      setMessage("数量を変更し、入れ替え履歴に記録しました。");
    } catch (caught) {
      setError(errorMessage(caught));
    }
  }

  return (
    <form className="stack" onSubmit={submit}>
      <div className="form-grid">
        <label className="field">
          <span>増減数</span>
          <input type="number" name="delta" step={1} required />
        </label>
        <label className="field">
          <span>変更日</span>
          <input
            type="date"
            name="date"
            min={lot.addedOn}
            max={today}
            defaultValue={today}
            required
          />
        </label>
      </div>
      <label className="field">
        <span>変更のメモ</span>
        <textarea name="note" rows={2} />
      </label>
      <div className="form-actions">
        <button type="submit" className="button button-primary" disabled={clockBeforeRegistration}>
          <Icon name="check" />
          数量の変更を記録
        </button>
      </div>
      {clockBeforeRegistration && (
        <p className="muted">
          端末の日付がロットを入れた日より前のため、数量を変更できません。端末の日付設定を確認してください。
        </p>
      )}
      <Feedback error={error} message={message} />
    </form>
  );
}

export function LotDetailsForm({
  lot,
  locations,
  today,
}: {
  lot: Lot;
  locations: Location[];
  today: string;
}) {
  const { update } = useLedger();
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    const values = new FormData(event.currentTarget);
    const locationId = valueOf(values, "location");
    const expiresOn = valueOf(values, "expiresOn") || null;
    const addedOn = valueOf(values, "addedOn");
    const note = valueOf(values, "note");
    try {
      update((data, currentDate) => {
        const current = data.lots.find((entry) => entry.id === lot.id);
        if (!current) throw new Error("備蓄ロットが見つかりません。");
        return saveLot(
          data,
          { ...current, locationId, expiresOn, addedOn, note },
          { date: currentDate, historyId: createId("history"), note: "" },
        );
      });
      setMessage("ロットの情報を更新しました。");
    } catch (caught) {
      setError(errorMessage(caught));
    }
  }

  return (
    <form className="stack" onSubmit={submit}>
      <div className="form-grid">
        <label className="field">
          <span>保管場所</span>
          <select name="location" defaultValue={lot.locationId} required>
            {locations.map(({ id, name }) => (
              <option value={id} key={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>入れた日</span>
          <input type="date" name="addedOn" defaultValue={lot.addedOn} max={today} required />
        </label>
        <label className="field">
          <span>賞味・使用期限</span>
          <input type="date" name="expiresOn" defaultValue={lot.expiresOn ?? ""} />
          <small className="muted">空欄は期限なしとして扱います。</small>
        </label>
      </div>
      <label className="field">
        <span>配置メモ</span>
        <textarea name="note" defaultValue={lot.note} rows={2} />
      </label>
      <div className="form-actions">
        <button type="submit" className="button">
          <Icon name="edit" />
          ロットの情報を保存
        </button>
      </div>
      <Feedback error={error} message={message} />
    </form>
  );
}
