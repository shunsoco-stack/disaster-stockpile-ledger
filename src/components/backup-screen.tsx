"use client";

import { useId, useState, type ChangeEvent } from "react";
import { parseBackup } from "@/lib/backup";
import { createSeed } from "@/lib/seed";
import type { LedgerData } from "@/lib/types";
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
  const { update } = useLedger();
  const inputId = useId();
  const [pending, setPending] = useState<PendingBackup | null>(null);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function readFile(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;

    setPending(null);
    setError("");
    setMessage("");
    setReading(true);

    let contents: string;
    try {
      contents = await file.text();
    } catch {
      setError("ファイルを読み込めませんでした。もう一度選んでください。");
      setReading(false);
      return;
    }

    try {
      const data = parseBackup(contents, today);
      setPending({ contents, filename: file.name, data });
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setReading(false);
    }
  }

  function restore() {
    if (!pending) return;
    setError("");
    try {
      update((_, currentDate) => parseBackup(pending.contents, currentDate));
      setMessage("バックアップから台帳を復元しました。");
      setPending(null);
    } catch (caught) {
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
  const { update } = useLedger();
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  function reset() {
    setError("");
    try {
      update((_, today) => createSeed(today));
      setConfirm(false);
      setMessage("既定のデモデータに戻しました。");
    } catch (caught) {
      setError(errorMessage(caught));
    }
  }

  return (
    <section className="panel report-anchor" id="reset">
      <header className="panel-heading">
        <div>
          <h2>既定データに戻す</h2>
          <p>このブラウザの台帳を、今日を基準に作り直したデモデータで置き換えます。</p>
        </div>
      </header>
      {confirm ? (
        <div className="report-confirm">
          <p>今の台帳を消去し、デモデータに戻しますか？</p>
          <div className="form-actions">
            <button type="button" className="button button-danger" onClick={reset}>
              デモデータに戻す
            </button>
            <button
              type="button"
              className="button button-quiet"
              onClick={() => {
                setConfirm(false);
                setError("");
              }}
            >
              キャンセル
            </button>
          </div>
        </div>
      ) : (
        <div className="form-actions">
          <button
            type="button"
            className="button button-danger"
            disabled={!ready}
            onClick={() => {
              setConfirm(true);
              setMessage("");
            }}
          >
            既定データに戻す
          </button>
        </div>
      )}
      <Feedback error={error} message={message} />
    </section>
  );
}
