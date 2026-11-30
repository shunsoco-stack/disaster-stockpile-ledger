import { LocationDetailScreen } from "@/components/location-detail-screen";
import { staticExport } from "@/lib/paths";
import { locations } from "@/lib/seed-catalog";

export function generateStaticParams() {
  return staticExport ? locations.map(({ id }) => ({ id })) : [];
}

export default async function LocationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <LocationDetailScreen id={id} />;
}
