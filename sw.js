/* BUNKER – service worker. A build a VERZIÓ helyére az összeállítás idejét írja, így minden új csomag friss gyorsítótárat kap.
   Saját fájlok: előbb a hálózat (hogy a frissítés azonnal megérkezzen), ha nincs net, a tárolt példány.
   Képek (img/k, img/p, img/map): nincs előre letöltés; amit egyszer megnézett a telefon, az a külön, verziófüggetlen IMG tárba kerül
   (előbb a hálózat, net nélkül a tárolt példány), így egy új összeállítás nem dobja el a már látott képeket.
   Google-betűk: tárolt példány, ha van. Minden más (Firebase, PeerJS, hirdetések) érintetlenül a hálózatra megy. */
const V = "bunker-20261207103536";
const IMG = "bunkerimg-1";
const CORE = ["index.html", "manifest.json", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "apple-touch-icon.png"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith("bunker-") && k !== V).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET") return;
  const u = new URL(r.url);
  /* élő kapcsolatok és API-hívások (socket.io, tartalomszerver) sosem kerülnek a gyorsítótárba */
  if (u.pathname.indexOf("/socket.io/") >= 0 || u.pathname.indexOf("/v1/") >= 0) return;
  if (u.origin === self.location.origin && /\/img\/(?:[kp]|map)\/[^/]+\.jpg$/.test(u.pathname)) {
    e.respondWith(
      fetch(r).then(res => {
        if (res.ok && res.type === "basic") { const cp = res.clone(); caches.open(IMG).then(c => c.put(r, cp)).catch(() => {}); }
        return res;
      }).catch(() => caches.open(IMG).then(c => c.match(r, { ignoreSearch: true })).then(m => m || Response.error()))
    );
    return;
  }
  if (u.origin === self.location.origin) {
    e.respondWith(
      fetch(r).then(res => {
        if (res.ok && res.type === "basic") { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)).catch(() => {}); }
        return res;
      }).catch(() =>
        caches.match(r, { ignoreSearch: true })
          .then(m => m || (r.mode === "navigate" || u.pathname.endsWith("/") ? caches.match("index.html") : null))
          .then(m => m || Response.error()))
    );
    return;
  }
  if (u.hostname === "fonts.googleapis.com" || u.hostname === "fonts.gstatic.com") {
    e.respondWith(caches.open(V + "-fonts").then(c => c.match(r).then(m => m || fetch(r).then(res => {
      if (res.ok || res.type === "opaque") c.put(r, res.clone()).catch(() => {});
      return res;
    }))));
  }
});
