import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { AppShell } from "@/components/app-shell";
import { LedgerProvider } from "@/components/ledger-provider";
import "./globals.css";
import "./shell.css";
import "./components.css";
import "./home.css";

export const metadata: Metadata = {
  title: "防災備蓄の期限・配置ノート",
  description: "小さな事業所や店舗の防災備蓄を、賞味・使用期限と保管場所ごとに記録するノート。",
};

export const viewport: Viewport = { themeColor: "#20352e", viewportFit: "cover" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ja">
      <body>
        <LedgerProvider>
          <AppShell>{children}</AppShell>
        </LedgerProvider>
      </body>
    </html>
  );
}
