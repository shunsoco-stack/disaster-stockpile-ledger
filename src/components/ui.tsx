import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { expiryLabels, type ExpiryStatus } from "@/lib/expiry";
import { detailPath, type DetailSection } from "@/lib/paths";
import { Icon } from "./icon";

export function PageHeading({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <header className="page-heading">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </header>
  );
}

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link className="back-link" href={href}>
      <Icon name="left" />
      {children}
    </Link>
  );
}

export function AddLotLink() {
  return (
    <Link href="/items/new" className="button button-primary">
      <Icon name="plus" />
      ロットを登録
    </Link>
  );
}

export function DetailLink({
  section,
  id,
  ...props
}: Omit<ComponentProps<"a">, "href"> & { section: DetailSection; id: string }) {
  const href = detailPath(section, id);
  if (href.includes("?")) return <a href={href} {...props} />;
  return <Link href={href} {...props} />;
}

export function Badge({ status }: { status: ExpiryStatus }) {
  return (
    <span className={`badge badge-${status}`}>
      <span aria-hidden="true" />
      {expiryLabels[status]}
    </span>
  );
}

export function Loading() {
  return (
    <p className="empty-state" role="status">
      備蓄データを読み込んでいます。
    </p>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="empty-state">{children}</p>;
}

export function Feedback({ error, message }: { error?: string; message?: string }) {
  if (error)
    return (
      <p className="feedback feedback-error" role="alert">
        {error}
      </p>
    );
  if (message)
    return (
      <p className="feedback" role="status">
        {message}
      </p>
    );
  return null;
}

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "操作を完了できませんでした。";
}

export function valueOf(form: FormData, name: string) {
  return String(form.get(name) ?? "").trim();
}
