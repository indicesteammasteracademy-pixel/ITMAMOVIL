// Caché de la estructura de la app (no guarda respuestas de la API ni de Drive).
// La sincronización cambia este nombre en cada versión para limpiar la caché anterior.
const CACHE_NAME = "itma-academy-shell-v5";
const APP_SHELL = [
  "./",
  "./index.html",
  "./styles.css",
  "./mobile.css",
  "./mobile-extra.css",
  "./app.js",
  "./mobile-mode.js",
  "./menu-movil.js",
  "./manifest.webmanifest",
  "./fondo-trading.jpg",
  "./fondo-login-movil.jpg",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png"
];

self.addEventListener("install", event => {
  // Si falta un archivo, se guardan los demás en vez de fallar la instalación completa
  event.waitUntil(caches.open(CACHE_NAME).then(cache =>
    Promise.allSettled(APP_SHELL.map(url => cache.add(url)))
  ));
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))))
  );
  self.clients.claim();
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);

  // No intercepta la API, Drive, videos ni peticiones que no sean GET.
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  // Primero la red (siempre la versión más nueva); sin internet, la copia guardada.
  event.respondWith(
    fetch(new Request(request, { cache: "no-store" })).then(response => {
      if (response && response.ok) {
        const copy = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
      }
      return response;
    }).catch(() => caches.match(request, { ignoreSearch: true })
      .then(cached => cached || caches.match("./index.html")))
  );
});
