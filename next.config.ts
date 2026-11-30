import type { NextConfig } from "next";

const staticExport = process.env.DSL_STATIC_EXPORT === "1";

const nextConfig: NextConfig = {
  ...(staticExport ? { output: "export", trailingSlash: true } : {}),
  env: { NEXT_PUBLIC_DSL_STATIC_EXPORT: staticExport ? "1" : "0" },
  turbopack: {
    // 親フォルダのlockfileをルートと誤認して入れ子の .next を作らないよう、
    // このプロジェクト直下をルートに固定する。
    root: process.cwd(),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
