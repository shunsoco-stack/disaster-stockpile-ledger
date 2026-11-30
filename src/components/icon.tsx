import type { SVGProps } from "react";

const shapes = {
  brand: "M3 9h18v11H3zM2 5h20v4H2zM12 11v6m-3-3h6",
  home: "m3 10 9-7 9 7v10h-6v-6H9v6H3z",
  box: "m12 3 9 4.5v9L12 21 3 16.5v-9L12 3Zm0 9 9-4.5M12 12 3 7.5M12 12v9m-4.5-15.75 9 4.5",
  pin: "M19 10c0 5-7 10-7 10s-7-5-7-10a7 7 0 1 1 14 0Zm-4.5 0a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z",
  chart: "M3 3v17h18M7 15v-4m5 4V6m5 9V9",
  archive: "M4 8v12h16V8M3 4h18v4H3zm6 8h6",
  info: "M12 11v5m0-8h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z",
  plus: "M12 5v14M5 12h14",
  arrow: "M4 12h15m-6-6 6 6-6 6",
  left: "M20 12H5m6-6-6 6 6 6",
  alert:
    "M10.3 4.1 2.7 18a1.3 1.3 0 0 0 1.1 2h16.4a1.3 1.3 0 0 0 1.1-2L13.7 4.1a2 2 0 0 0-3.4 0ZM12 9v4m0 3h.01",
  clock: "M12 6v6l4 2m6-2a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z",
  target:
    "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Zm-4 0a6 6 0 1 1-12 0 6 6 0 0 1 12 0Zm-4 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z",
  calendar: "M5 5h14a2 2 0 0 1 2 2v13H3V7a2 2 0 0 1 2-2Zm2-2v4m10-4v4M3 10h18",
  copy: "M8 8h12v13H8zM16 5V3H4v14h2",
  download: "M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
  upload: "M12 16V4m-5 5 5-5 5 5M4 16v4h16v-4",
  check: "m5 12 4 4L19 6",
  close: "m6 6 12 12M18 6 6 18",
  edit: "m4 16-1 5 5-1L20 8l-4-4L4 16ZM14 6l4 4",
  search: "m16 16 4 4M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z",
  water: "M12 2c2 4 7 8 7 13a7 7 0 0 1-14 0c0-5 5-9 7-13Z",
  food: "M4 4v5a3 3 0 0 0 3 3h1a3 3 0 0 0 3-3V4M7.5 4v16M19 4c-2 1-4 4-4 8h4m0-8v16",
  light: "m13 2-8 12h6l-1 8 9-12h-6l1-8z",
  firstAid: "M4 7h16v13H4zM8 7V4h8v3m-4 3v7m-3-3.5h6",
  hygiene: "M8 7h8m-4-4v4m0-4h5m-8 4v3l-3 3v8h12v-8l-3-3V7",
  cold: "M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9 5l3 3 3-3M9 19l3-3 3 3",
} as const;

export type IconName = keyof typeof shapes;

export function Icon({ name, ...props }: SVGProps<SVGSVGElement> & { name: IconName }) {
  return (
    <svg
      aria-hidden="true"
      className="icon"
      width="1em"
      height="1em"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d={shapes[name]} />
    </svg>
  );
}

export function categoryIcon(name: string): IconName {
  if (name === "水") return "water";
  if (name === "食料") return "food";
  if (name.includes("電池")) return "light";
  if (name === "救急") return "firstAid";
  if (name === "衛生") return "hygiene";
  if (name === "防寒") return "cold";
  return "box";
}
