"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { japanToday } from "@/lib/dates";
import { createSeed } from "@/lib/seed";
import { readLedger, replaceLedger, STORAGE_KEY, updateLedger } from "@/lib/storage";
import type { LedgerData } from "@/lib/types";

type LedgerSnapshot = { data: LedgerData; today: string };

type LedgerContextValue = {
  snapshot: LedgerSnapshot | null;
  notice: string;
  dismissNotice: () => void;
  update: (change: (data: LedgerData, today: string) => LedgerData) => void;
  replace: (create: (today: string) => LedgerData) => void;
};

const LedgerContext = createContext<LedgerContextValue | null>(null);

function browserStorage(): Storage {
  try {
    return window.localStorage;
  } catch (cause) {
    throw new Error("ブラウザの保存領域を利用できません。サイトデータの保存を許可してください。", {
      cause,
    });
  }
}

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
        const storage = browserStorage();
        const stored = readLedger(storage, fallback);

        if (stored.recovered) {
          const displayNotice = current.current ? "" : "画面にはデモデータを表示しています。";
          if (!current.current) publish({ data: stored.data, today });
          setNotice(
            `ブラウザに保存された台帳を読み込めませんでした。保存データは保持しています。${displayNotice}ブラウザの設定を確認するか、バックアップから復元してください。`,
          );
          return;
        }

        publish({ data: stored.data, today });
        setNotice("");
        if (storage.getItem(STORAGE_KEY) === null) {
          replaceLedger(storage, () => stored.data);
        }
      } catch {
        if (!current.current) publish({ data: fallback(), today });
        setNotice(
          "ブラウザの保存領域を利用できません。サイトデータの保存設定や空き容量を確認してください。",
        );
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
    if (!current.current) {
      throw new Error("台帳を読み込んでいます。少し待ってから操作してください。");
    }

    const today = japanToday(new Date());
    const data = updateLedger(
      browserStorage(),
      () => createSeed(today),
      (stored) => change(stored, today),
    );
    publish({ data, today });
    setNotice("");
  }

  function replace(create: (today: string) => LedgerData) {
    const today = japanToday(new Date());
    const data = replaceLedger(browserStorage(), () => create(today));
    publish({ data, today });
    setNotice("");
  }

  return (
    <LedgerContext.Provider
      value={{ snapshot, notice, dismissNotice: () => setNotice(""), update, replace }}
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
