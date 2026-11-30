export const staticExport = process.env.NEXT_PUBLIC_DSL_STATIC_EXPORT === "1";

export type DetailSection = "items" | "locations";

export function detailPath(section: DetailSection, id: string) {
  const segment = encodeURIComponent(id);
  if (staticExport) return `/${section}/lookup/?id=${segment}`;
  if (id === "lookup" || (section === "items" && id === "new")) {
    return `/${section}/lookup?id=${segment}`;
  }
  return `/${section}/${segment}`;
}

export function readDetailId(section: DetailSection) {
  const url = new URL(window.location.href);
  const [, pathSection, segment] = url.pathname.split("/");
  if (pathSection === section && segment && segment !== "lookup") {
    try {
      return decodeURIComponent(segment);
    } catch {
      return null;
    }
  }

  return url.searchParams.get("id");
}
