// Notificaciones push en iPhone (PWA) con la app cerrada: Firebase las muestra solo.
// Si Firebase no carga (sin internet) la app sigue funcionando igual.
try {
  importScripts("./firebase-config.js");
  const fb = self.ITMA_FIREBASE;
  if (fb && fb.config && fb.config.apiKey && fb.config.apiKey.indexOf("PEGA") !== 0) {
    importScripts(
      "https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js",
      "https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js"
    );
    firebase.initializeApp(fb.config);
    firebase.messaging();
  }
} catch (e) {}

// Al tocar una notificación se abre (o enfoca) la app
self.addEventListener("notificationclick", event => {
  const data = event.notification.data || {};
  if (data.FCM_MSG) return; // Firebase ya maneja las suyas
  event.notification.close();
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(lista => {
    for (const c of lista) if ("focus" in c) return c.focus();
    return self.clients.openWindow("./#senales");
  }));
});

// Caché de la estructura de la app (no guarda respuestas de la API ni de Drive).
// La sincronización cambia este nombre en cada versión para limpiar la caché anterior.
const CACHE_NAME = "itma-academy-shell-0c47e10i";
const APP_SHELL = [
  "./",
  "./index.html",
  "./styles.css",
  "./mobile.css",
  "./mobile-extra.css",
  "./app.js",
  "./comunidad.js",
  "./comunidad.css",
  "./arcade.js",
  "./arcade.css",
  "./idiomas.html",
  "./idiomas.js",
  "./idiomas.css",
  "./mobile-mode.js",
  "./menu-movil.js",
  "./notificaciones.js",
  "./senales.js",
  "./senales.css",
  "./bot-avatar.jpg",
  "./firebase-config.js",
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
