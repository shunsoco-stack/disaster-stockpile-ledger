"use client";

import { useState, type FormEvent } from "react";
import { createId } from "@/lib/id";
import { saveLocation } from "@/lib/locations";
import type { Location } from "@/lib/types";
import { Icon } from "./icon";
import { useLedger } from "./ledger-provider";
import { Feedback, errorMessage, valueOf } from "./ui";

export function LocationForm({ location }: { location?: Location }) {
  const { update } = useLedger();
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    const form = event.currentTarget;
    const values = new FormData(form);

    try {
      const id = location?.id ?? createId("location");
      const name = valueOf(values, "name");
      const note = valueOf(values, "note");
      update((data) => {
        if (location && !data.locations.some((entry) => entry.id === location.id)) {
          throw new Error("保管場所が見つかりません。");
        }
        return saveLocation(data, { id, name, note });
      });
      if (!location) form.reset();
      setMessage(location ? "保管場所を更新しました。" : "保管場所を登録しました。");
    } catch (caught) {
      setError(errorMessage(caught));
    }
  }

  return (
    <form className="report-form" onSubmit={submit}>
      <div className="form-grid">
        <label className="field">
          <span>場所の名前</span>
          <input name="name" defaultValue={location?.name} required />
        </label>
        <label className="field">
          <span>配置メモ</span>
          <textarea name="note" rows={2} defaultValue={location?.note} />
        </label>
      </div>
      <div className="form-actions">
        <button type="submit" className="button button-primary">
          <Icon name={location ? "check" : "plus"} />
          {location ? "変更を保存" : "保管場所を登録"}
        </button>
      </div>
      <Feedback error={error} message={message} />
    </form>
  );
}
