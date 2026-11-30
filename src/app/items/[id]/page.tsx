import { LotDetailScreen } from "@/components/lot-detail-screen";
import { staticExport } from "@/lib/paths";
import { createSeed } from "@/lib/seed";

export function generateStaticParams() {
  return staticExport ? createSeed("2026-01-01").lots.map(({ id }) => ({ id })) : [];
}

export default async function LotPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <LotDetailScreen id={id} />;
}
