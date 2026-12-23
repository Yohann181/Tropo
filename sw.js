/* Service worker de Tropo.
   v7.0.2 : notifications des alertes (l'iPhone l'exige pour une appli installée sur l'écran d'accueil).
   Nuit du 23 nov. : ouverture hors ligne. L'appli elle-même (index.html, manifeste, icônes) est toujours demandée au réseau
   d'abord : en ligne, c'est toujours la dernière version déposée sur GitHub ; la copie gardée ne sert que si le réseau ne
   répond pas en 4 s ou est coupé. Leaflet (adresse à numéro de version fixe, contrôlée par son empreinte) vient de la copie gardée.
   Les données météo et les fonds de carte ne passent jamais par ici. */
const CACHE = "tropo-appli-2";   /* 16 déc. : Leaflet en version contrôlée (leaflet.js), plus de polices Google */
const COQUILLE = ["./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-180.png"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(COQUILLE.map(u => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("tropo-appli-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
function reseauDabord(req) {
  return new Promise(resolve => {
    let fini = false;
    const copie = () => caches.match(req, { ignoreSearch: true }).then(r => r || (req.mode === "navigate" ? caches.match("./index.html") : null));
    const t = setTimeout(() => copie().then(r => { if (r && !fini) { fini = true; resolve(r); } }), 4000);
    fetch(req).then(r => {
      if (r && r.ok) { const c = r.clone(); caches.open(CACHE).then(k => k.put(req, c)).catch(() => {}); }
      clearTimeout(t); if (!fini) { fini = true; resolve(r); }
    }).catch(() => { clearTimeout(t); copie().then(r => { if (!fini) { fini = true; resolve(r || Response.error()); } }); });
  });
}
function copieDabord(req) {
  return caches.match(req).then(r => r || fetch(req).then(n => { if (n && (n.ok || n.type === "opaque")) { const c = n.clone(); caches.open(CACHE).then(k => k.put(req, c)).catch(() => {}); } return n; }));
}
self.addEventListener("fetch", e => {
  const req = e.request; if (req.method !== "GET") return;
  const u = new URL(req.url);
  if (u.origin === self.location.origin) { if (!u.pathname.endsWith("sw.js")) e.respondWith(reseauDabord(req)); return; }
  if (u.hostname === "cdnjs.cloudflare.com" && u.pathname.includes("/leaflet/1.9.4/")) { e.respondWith(copieDabord(req)); return; }
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(cs => cs.length ? cs[0].focus() : self.clients.openWindow("./")));
});
