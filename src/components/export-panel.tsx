"use client";

import { useState } from "react";
import { serializeBackup } from "@/lib/backup";
import { createCsv, createRotationMemo, csvFilename } from "@/lib/csv";
import { downloadText } from "@/lib/download";
import type { LedgerData } from "@/lib/types";
import { Icon } from "./icon";
import { Feedback } from "./ui";

export function ExportPanel({ data, today }: { data: LedgerData; today: string }) {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const memo = createRotationMemo(data, today);

  async function copyMemo() {
    setError("");
    setMessage("");
    try {
      await navigator.clipboard.writeText(memo);
      setMessage("入れ替えメモをコピーしました。");
    } catch {
      setError("コピーできませんでした。上のテキストを選択してコピーしてください。");
    }
  }

  return (
    <section className="panel">
      <header className="panel-heading">
        <h2>データを書き出す</h2>
      </header>
      <div className="report-export-grid">
        <div className="report-stat-card">
          <h3>台帳全体</h3>
          <p>保管場所、備蓄品、入れ替え履歴をまとめて保存します。</p>
          <button
            type="button"
            className="button button-primary"
            onClick={() =>
              downloadText(
                serializeBackup(data),
                `防災備蓄バックアップ_${today}.json`,
                "application/json;charset=utf-8",
              )
            }
          >
            <Icon name="download" />
            バックアップを書き出す（JSON）
          </button>
        </div>
        <div className="report-stat-card">
          <h3>備蓄一覧</h3>
          <p>表計算ソフトで確認できるUTF-8 BOM付きCSVです。</p>
          <button
            type="button"
            className="button button-quiet"
            onClick={() =>
              downloadText(createCsv(data, today), csvFilename(today), "text/csv;charset=utf-8")
            }
          >
            <Icon name="download" />
            備蓄一覧を保存（CSV）
          </button>
        </div>
      </div>
      <details className="report-memo">
        <summary>入れ替えメモ</summary>
        <label className="field">
          <span>期限切れ・90日以内のロット</span>
          <textarea readOnly value={memo} rows={5} />
        </label>
        <div className="form-actions">
          <button type="button" className="button button-quiet" onClick={copyMemo}>
            <Icon name="copy" />
            入れ替えメモをコピー
          </button>
        </div>
        <Feedback error={error} message={message} />
      </details>
    </section>
  );
}
