"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { japanToday } from "@/lib/dates";
import { createSeed } from "@/lib/seed";
import { readLedger, STORAGE_KEY, writeLedger } from "@/lib/storage";
import type { LedgerData } from "@/lib/types";

type LedgerSnapshot = { data: LedgerData; today: string };

type LedgerContextValue = {
  snapshot: LedgerSnapshot | null;
  notice: string;
  dismissNotice: () => void;
  update: (change: (data: LedgerData, today: string) => LedgerData) => void;
};

const LedgerContext = createContext<LedgerContextValue | null>(null);

export function LedgerProvider({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshot] = useState<LedgerSnapshot | null>(null);
  const [notice, setNotice] = useState("");
  const current = useRef<LedgerSnapshot | null>(null);

  function publish(next: LedgerSnapshot) {
    current.current = next;
    setSnapshot(next);
  }

  useEffect(() => {
    let mounted = true;

    function load() {
      if (!mounted) return;

      const today = japanToday(new Date());
      const fallback = () => createSeed(today);

      try {
        const storage = window.localStorage;
        const stored = readLedger(storage, fallback);
        publish({ data: stored.data, today });

        if (stored.recovered) {
          setNotice("保存データを読み込めなかったため、既定のデモデータに戻しました。");
        }
        if (stored.recovered || storage.getItem(STORAGE_KEY) === null) {
          writeLedger(storage, stored.data);
        }
      } catch {
        if (!current.current) publish({ data: fallback(), today });
        setNotice("ブラウザの保存領域を利用できません。ブラウザの設定をご確認ください。");
      }
    }

    function refreshDate() {
      const today = japanToday(new Date());
      if (current.current && current.current.today !== today) {
        publish({ ...current.current, today });
      }
    }

    function syncStorage(event: StorageEvent) {
      if (event.key === STORAGE_KEY || event.key === null) load();
    }

    queueMicrotask(load);
    window.addEventListener("storage", syncStorage);
    window.addEventListener("focus", refreshDate);
    document.addEventListener("visibilitychange", refreshDate);
    const timer = window.setInterval(refreshDate, 30_000);

    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }

    return () => {
      mounted = false;
      window.removeEventListener("storage", syncStorage);
      window.removeEventListener("focus", refreshDate);
      document.removeEventListener("visibilitychange", refreshDate);
      window.clearInterval(timer);
    };
  }, []);

  function update(change: (data: LedgerData, today: string) => LedgerData) {
    if (!current.current) return;

    const today = japanToday(new Date());
    const storage = window.localStorage;
    const stored = readLedger(storage, () => createSeed(today));
    if (stored.recovered) {
      writeLedger(storage, stored.data);
      publish({ data: stored.data, today });
      throw new Error("保存データを読み込めなかったため、既定データに戻しました。");
    }

    const data = change(stored.data, today);
    writeLedger(storage, data);
    publish({ data, today });
  }

  return (
    <LedgerContext.Provider
      value={{ snapshot, notice, dismissNotice: () => setNotice(""), update }}
    >
      {children}
    </LedgerContext.Provider>
  );
}

export function useLedger() {
  const ledger = useContext(LedgerContext);
  if (!ledger) throw new Error("備蓄データの読み込みに失敗しました。");
  return ledger;
}
