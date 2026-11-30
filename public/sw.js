const CACHE_PREFIX = "dsl-offline-";
const CACHE_NAME = `${CACHE_PREFIX}v3`;
const APP_PAGES = [
  "/",
  "/items",
  "/items/new",
  "/items/lookup",
  "/locations",
  "/locations/lookup",
  "/stats",
  "/backup",
  "/about",
];

async function cacheAppPage(cache, path, assets, signal) {
  const url = new URL(path, self.location.origin);
  const response = await fetch(url, { cache: "reload", signal });
  const contentType = response.headers.get("content-type");
  if (!response.ok || !contentType?.startsWith("text/html")) return;

  const resolved = new URL(response.url);
  if (resolved.origin !== url.origin) return;

  const html = await response.text();
  // Save the final URL after redirects, such as the slash added in static exports.
  await cache.put(resolved.href, new Response(html, { headers: { "Content-Type": contentType } }));

  const paths = [...html.matchAll(/\b(?:href|src)="(\/_next\/static\/[^"]+)"/g)];
  await Promise.allSettled(
    paths.map(([, asset]) => {
      if (!assets.has(asset)) {
        const request = new Request(new URL(asset, url), { cache: "reload", signal });
        assets.set(asset, cache.add(request));
      }
      return assets.get(asset);
    }),
  );
}

async function precache(signal) {
  const cache = await caches.open(CACHE_NAME);
  const assets = new Map();
  await Promise.allSettled(APP_PAGES.map((path) => cacheAppPage(cache, path, assets, signal)));
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const signal = AbortSignal.timeout(5_000);
      const deadline = new Promise((resolve) => signal.addEventListener("abort", resolve, { once: true }));
      await Promise.race([precache(signal).catch(() => undefined), deadline]);
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

async function cachedPage(cache, url, path) {
  if (!cache) return undefined;
  const canonical = new URL(path, url);
  const exact = await cache.match(canonical.href);
  if (exact) return { response: exact, url: canonical };
  if (path !== "/") {
    canonical.pathname += "/";
    const withSlash = await cache.match(canonical.href);
    if (withSlash) return { response: withSlash, url: canonical };
  }
}

async function offlineNavigation(cache, url) {
  const path = url.pathname.replace(/\/$/, "") || "/";
  const isAppPage = APP_PAGES.includes(path);
  if (isAppPage) {
    const cached = await cachedPage(cache, url, path);
    if (cached) return cached.response;
  }

  const detail = path.match(/^\/(items|locations)\/([^/]+)$/);
  if (detail && !isAppPage) {
    const [, section, segment] = detail;
    const lookup = await cachedPage(cache, url, `/${section}/lookup`);
    if (lookup) {
      // The lookup screen reads the ID from its URL and the record from localStorage.
      lookup.url.search = `?id=${segment}`;
      lookup.url.hash = url.hash;
      return Response.redirect(lookup.url.href);
    }
  }

  return new Response(
    `<!doctype html><html lang="ja"><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>オフライン | 防災備蓄ノート</title>
    <style>
      body {
        margin: 2rem;
        font-family: -apple-system, BlinkMacSystemFont, "Hiragino Sans", "Hiragino Kaku Gothic ProN",
          "Noto Sans JP", "Noto Sans CJK JP", "Yu Gothic UI", "Yu Gothic", Meiryo, sans-serif;
        color: #20352e;
        background: #f5f5ef;
      }
      a { color: inherit; }
    </style>
    <main><h1>オフラインです</h1>
    <p>接続後にこの画面を開いてください。</p><a href="/">ホームへ戻る</a></main></html>`,
    { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } },
  );
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  const navigation = request.mode === "navigate";
  const asset = url.pathname.startsWith("/_next/static/");
  const routePayload = request.headers.get("rsc") === "1" || /\.(?:rsc|txt)$/.test(url.pathname);
  if (!navigation && !asset && !routePayload) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME).catch(() => undefined);
      const cached = await cache?.match(request).catch(() => undefined);
      if (asset && cached) return cached;

      try {
        const response = await fetch(request);
        if (response.ok && cache) {
          await cache.put(request, response.clone()).catch(() => undefined);
        }
        return response;
      } catch {
        if (cached) return cached;
        if (navigation) return offlineNavigation(cache, url);
        return Response.error();
      }
    })(),
  );
});
