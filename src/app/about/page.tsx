import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icon";
import { PageHeading } from "@/components/ui";
import { DEMO_SITE_NAME } from "@/lib/seed";

export const metadata: Metadata = {
  title: "このデモについて | 防災備蓄の期限・配置ノート",
};

export default function AboutPage() {
  return (
    <>
      <PageHeading title="このデモについて" description="デモ用の架空データです。" />

      <section className="panel">
        <header className="panel-heading">
          <div>
            <h2>{DEMO_SITE_NAME}</h2>
            <p>事業所の水や食料などを、保管場所・期限ごとに管理する台帳です。</p>
          </div>
          <Link href="/items" className="text-link">
            備蓄一覧
            <Icon name="arrow" />
          </Link>
        </header>
      </section>

      <section className="panel">
        <header className="panel-heading">
          <div>
            <h2>データの保存と引き継ぎ</h2>
            <p>
              台帳はこのブラウザに保存されます。別の端末やブラウザへ移すときは、JSONバックアップを書き出して移行先で読み込んでください。
            </p>
          </div>
          <Link href="/backup" className="text-link">
            バックアップ
            <Icon name="arrow" />
          </Link>
        </header>
      </section>

      <section className="panel">
        <header className="panel-heading">
          <div>
            <h2>ホーム画面に追加</h2>
            <p>対応ブラウザでは、共有メニューやブラウザのメニューからホーム画面に追加できます。</p>
          </div>
        </header>
      </section>

      <section className="panel">
        <header className="panel-heading">
          <div>
            <h2>既定データに戻す</h2>
            <p>現在の台帳を、日本時間の当日を基準にしたデモデータに置き換えます。</p>
          </div>
          <Link href="/backup#reset" className="text-link">
            初期化の設定
            <Icon name="arrow" />
          </Link>
        </header>
      </section>

      <p className="muted">作者　きんじょー</p>
    </>
  );
}
