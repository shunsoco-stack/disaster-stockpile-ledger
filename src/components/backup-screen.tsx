"use client";

import { useId, useRef, useState, type ChangeEvent } from "react";
import { parseBackup } from "@/lib/backup";
import { createSeed } from "@/lib/seed";
import type { LedgerData } from "@/lib/types";
import { ConfirmAction } from "./confirm-action";
import { ExportPanel } from "./export-panel";
import { Icon } from "./icon";
import { useLedger } from "./ledger-provider";
import { Feedback, Loading, PageHeading, errorMessage } from "./ui";
import "./report-screens.css";

export function BackupScreen() {
  const { snapshot } = useLedger();

  return (
    <div className="stack">
      <PageHeading
        title="バックアップ"
        description="台帳を保存したり、別の端末から引き継いだりできます。"
      />
      {snapshot ? (
        <>
          <ExportPanel data={snapshot.data} today={snapshot.today} />
          <ImportPanel today={snapshot.today} />
        </>
      ) : (
        <Loading />
      )}
      <ResetPanel ready={snapshot !== null} />
    </div>
  );
}

type PendingBackup = { contents: string; filename: string; data: LedgerData };

function ImportPanel({ today }: { today: string }) {
  const { replace } = useLedger();
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const busy = useRef(false);
  const restored = useRef(false);
  const [pending, setPending] = useState<PendingBackup | null>(null);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function readFile(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = "";
    if (!file || busy.current) return;

    busy.current = true;
    restored.current = false;
    setPending(null);
    setError("");
    setMessage("");
    setReading(true);

    try {
      let contents: string;
      try {
        contents = await file.text();
      } catch {
        throw new Error("ファイルを開けませんでした。保存したJSONファイルを選び直してください。");
      }

      const data = parseBackup(contents, today);
      setPending({ contents, filename: file.name, data });
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      busy.current = false;
      setReading(false);
    }
  }

  function restore() {
    if (!pending || restored.current) return;
    restored.current = true;
    setError("");
    try {
      replace((currentDate) => parseBackup(pending.contents, currentDate));
      setMessage("バックアップから台帳を復元しました。");
      setPending(null);
      inputRef.current?.focus({ preventScroll: true });
    } catch (caught) {
      restored.current = false;
      setError(errorMessage(caught));
    }
  }

  return (
    <section className="panel">
      <header className="panel-heading">
        <div>
          <h2>バックアップから復元</h2>
          <p>保存したJSONを選ぶと復元前に内容を確認できます。</p>
        </div>
      </header>
      <div className="form-actions">
        <input
          id={inputId}
          ref={inputRef}
          className="report-file-input"
          type="file"
          accept=".json,application/json"
          disabled={reading}
          onChange={readFile}
        />
        <label htmlFor={inputId} className="button button-quiet report-file-label">
          <Icon name="upload" />
          バックアップを読み込む（JSON）
        </label>
      </div>
      {reading && (
        <p role="status" className="muted">
          バックアップを確認しています。
        </p>
      )}
      {pending && (
        <div className="report-confirm">
          <p>
            <strong>{pending.filename}</strong>
          </p>
          <p>
            保管場所 {pending.data.locations.length} 件、備蓄品 {pending.data.products.length}{" "}
            品目、{pending.data.lots.length} ロット
          </p>
          <p>復元すると、このブラウザに保存している台帳が置き換わります。</p>
          <div className="form-actions">
            <button type="button" className="button button-primary" onClick={restore}>
              このバックアップで復元
            </button>
            <button
              type="button"
              className="button button-quiet"
              onClick={() => {
                setPending(null);
                setError("");
                inputRef.current?.focus({ preventScroll: true });
              }}
            >
              キャンセル
            </button>
          </div>
        </div>
      )}
      <Feedback error={error} message={message} />
    </section>
  );
}

function ResetPanel({ ready }: { ready: boolean }) {
  const { replace } = useLedger();
  const [message, setMessage] = useState("");

  function reset() {
    setMessage("");
    replace(createSeed);
    setMessage("既定のデモデータに戻しました。");
  }

  return (
    <section className="panel report-anchor" id="reset">
      <header className="panel-heading">
        <div>
          <h2>既定データに戻す</h2>
          <p>このブラウザの台帳を、今日を基準に作り直したデモデータで置き換えます。</p>
        </div>
      </header>
      <div className="form-actions">
        <ConfirmAction
          label="既定データに戻す"
          title="台帳を初期化しますか？"
          disabled={!ready}
          confirmLabel="デモデータに戻す"
          onConfirm={reset}
        >
          <p>保存したロット、保管場所、入れ替え履歴がデモデータに置き換わります。</p>
          <p>今の台帳を残す場合は、先にJSONバックアップを書き出してください。</p>
        </ConfirmAction>
      </div>
      <Feedback message={message} />
    </section>
  );
}
