/* swag.On — service worker: rende l'app installabile e veloce da aprire. */
const V = "swagon-v2";
const SHELL = ["./", "index.html", "config.js", "platform.js", "vendor/supabase.js", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("swagon-") && k !== V && !["swagon-bg", "swagon-fonts", "swagon-foto"].includes(k)).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

async function cacheFirst(req, name) {
  const c = await caches.open(name), hit = await c.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok || res.type === "opaque") c.put(req, res.clone());
  return res;
}
async function networkFirst(req) {
  const c = await caches.open(V);
  try {
    const res = await fetch(req);
    if (res.ok) c.put(req, res.clone());
    return res;
  } catch (e) {
    const hit = await c.match(req, { ignoreSearch: true });
    if (hit) return hit;
    throw e;
  }
}

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const u = new URL(req.url);
  if (u.origin === location.origin) {
    if (u.pathname.includes("/bg/")) { e.respondWith(cacheFirst(req, "swagon-bg")); return }   // modello per togliere lo sfondo
    e.respondWith(networkFirst(req));
    return;
  }
  if (u.hostname === "staticimgly.com") { e.respondWith(cacheFirst(req, "swagon-bg")); return }   // modello per togliere lo sfondo
  if (u.hostname === "fonts.googleapis.com" || u.hostname === "fonts.gstatic.com") { e.respondWith(cacheFirst(req, "swagon-fonts")); return }
  if (/\/storage\/v1\/object\/public\/foto\//.test(u.pathname)) { e.respondWith(cacheFirst(req, "swagon-foto")); return }  // foto dei capi
  // tutto il resto (database, IA, meteo) va sempre in rete
});
