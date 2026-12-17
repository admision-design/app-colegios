// Service worker de la app del colegio: recibe las notificaciones y abre el chat al tocarlas.
const CACHE = "app-colegio-v1";
const BASICOS = ["./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(BASICOS)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

// Solo la "cáscara" de la app sale del caché si no hay internet; el sistema siempre viene en vivo.
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== self.location.origin) return;
  e.respondWith(fetch(e.request).then((r) => {
    const copia = r.clone();
    caches.open(CACHE).then((c) => c.put(e.request, copia)).catch(() => {});
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match("./index.html"))));
});

self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { titulo: "Magister College", cuerpo: e.data ? e.data.text() : "" }; }
  const titulo = d.titulo || "Magister College";
  e.waitUntil(self.registration.showNotification(titulo, {
    body: d.cuerpo || "Tienes un mensaje nuevo",
    icon: "icon-192.png",
    badge: "icon-192.png",
    tag: d.etiqueta || "mensaje",
    renotify: true,
    vibrate: [200, 100, 200],
    data: d.datos || {}
  }));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const datos = e.notification.data || {};
  const destino = new URL("./" + (datos.con ? "?con=" + encodeURIComponent(datos.con) : ""), self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((lista) => {
    for (const c of lista) {
      if (c.url.startsWith(self.registration.scope)) {
        if (datos.con) c.postMessage({ tipo: "abrir-chat", con: datos.con });
        return c.focus();
      }
    }
    return self.clients.openWindow(destino);
  }));
});
