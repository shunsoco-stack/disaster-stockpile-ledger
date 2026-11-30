"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { DEMO_SITE_NAME } from "@/lib/seed";
import { Icon, type IconName } from "./icon";
import { useLedger } from "./ledger-provider";

const navigation: { href: string; label: string; short: string; icon: IconName }[] = [
  { href: "/", label: "ダッシュボード", short: "ホーム", icon: "home" },
  { href: "/items", label: "備蓄一覧", short: "備蓄", icon: "box" },
  { href: "/locations", label: "保管場所", short: "保管場所", icon: "pin" },
  { href: "/stats", label: "充足状況", short: "充足", icon: "chart" },
  { href: "/backup", label: "バックアップ", short: "保存", icon: "archive" },
  { href: "/about", label: "このデモについて", short: "デモ", icon: "info" },
];

function activePath(path: string, href: string) {
  return href === "/" ? path === href : path === href || path.startsWith(`${href}/`);
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { notice, dismissNotice } = useLedger();

  return (
    <div className="app-shell">
      <a href="#main" className="skip-link">
        本文へ移動
      </a>
      <aside className="sidebar">
        <Link className="brand" href="/" aria-label="防災備蓄ノート ホーム">
          <span className="brand-mark">
            <Icon name="brand" />
          </span>
          <span>
            防災備蓄ノート<small>期限・配置台帳</small>
          </span>
        </Link>
        <nav aria-label="メインメニュー" className="side-nav">
          <p>備蓄の管理</p>
          {navigation.slice(0, 4).map((entry) => (
            <Link
              key={entry.href}
              href={entry.href}
              aria-current={activePath(pathname, entry.href) ? "page" : undefined}
            >
              <Icon name={entry.icon} />
              {entry.label}
            </Link>
          ))}
          <p>データと設定</p>
          {navigation.slice(4).map((entry) => (
            <Link
              key={entry.href}
              href={entry.href}
              aria-current={activePath(pathname, entry.href) ? "page" : undefined}
            >
              <Icon name={entry.icon} />
              {entry.label}
            </Link>
          ))}
        </nav>
        <div className="sidebar-foot">
          <span className="sidebar-dot" />
          {DEMO_SITE_NAME}
        </div>
      </aside>

      <div className="workspace">
        <header className="topbar">
          <div className="topbar-inner">
            <Link href="/" className="topbar-brand">
              <Icon name="brand" />
              防災備蓄ノート
            </Link>
            <span className="topbar-site">
              <Icon name="pin" />
              {DEMO_SITE_NAME}
            </span>
            <Link href="/about" className="demo-link">
              <span />
              デモ用の架空データです
            </Link>
          </div>
        </header>
        <main id="main" className="workspace-main" tabIndex={-1}>
          {notice && (
            <div className="notice" role="status">
              <span>{notice}</span>
              <button
                type="button"
                className="button button-quiet icon-button"
                onClick={dismissNotice}
                aria-label="通知を閉じる"
              >
                <Icon name="close" />
              </button>
            </div>
          )}
          {children}
        </main>
      </div>

      <nav className="tabbar" aria-label="下部メニュー">
        {navigation.map((entry) => (
          <Link
            key={entry.href}
            href={entry.href}
            aria-current={activePath(pathname, entry.href) ? "page" : undefined}
          >
            <Icon name={entry.icon} />
            <span>{entry.short}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
