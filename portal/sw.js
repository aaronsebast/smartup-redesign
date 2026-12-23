/* Smart Up portal — network-first service worker: always fresh online, still opens offline.
   Only the app shell is cached: same-origin GET requests for the portal's own files and the shared
   site assets. Portal data lives in localStorage/IndexedDB and is never stored here. */
const CACHE = "smartup-portal-v6";
const SCOPE = new URL("./", self.registration.scope).pathname; // …/portal/
const ASSETS = new URL("../assets/", self.registration.scope).pathname; // …/assets/
const SHELL = /\.(html|js|css|webmanifest|png|webp|svg|ico|woff2?)$/i;
function cacheable(req, u) {
  if (req.method !== "GET" || u.origin !== location.origin || (u.protocol !== "https:" && u.hostname !== "localhost")) return false;
  if (req.headers.has("range") || req.cache === "no-store") return false;
  if (req.mode === "navigate") return u.pathname === SCOPE || u.pathname === SCOPE + "index.html";
  return (u.pathname.startsWith(SCOPE) || u.pathname.startsWith(ASSETS)) && SHELL.test(u.pathname) && !u.pathname.endsWith("/sw.js");
}
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith("smartup-portal-") && x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (!cacheable(e.request, u)) return;
  const key = e.request.mode === "navigate" ? SCOPE : e.request; // one cached shell, whatever ?role= was used
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok && r.type === "basic" && !/no-store/i.test(r.headers.get("cache-control") || "")) { const c = r.clone(); caches.open(CACHE).then(x => x.put(key, c)); }
    return r;
  }).catch(() => caches.match(key)));
});
