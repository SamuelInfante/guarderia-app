// Service worker: permite instalar la app en el celular y abrirla más rápido.
// Estrategia simple: primero internet; si no hay conexión, usa la copia guardada.
// Los datos de Firestore NO pasan por aquí: siempre vienen de internet.
const VERSION = "guarderia-v1";
const ARCHIVOS = [
  "./", "./index.html", "./css/estilos.css",
  "./js/app.js", "./js/config.js", "./js/firebase.js", "./js/datos.js", "./js/logica.js",
  "./icons/icono.svg", "./manifest.webmanifest",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ARCHIVOS)));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((claves) => Promise.all(claves.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  const esPropio = url.origin === self.location.origin;
  const esFirebaseSdk = url.hostname === "www.gstatic.com" && url.pathname.startsWith("/firebasejs/");
  if (e.request.method !== "GET" || !(esPropio || esFirebaseSdk)) return;

  e.respondWith(
    fetch(e.request)
      .then((resp) => {
        const copia = resp.clone();
        caches.open(VERSION).then((c) => c.put(e.request, copia));
        return resp;
      })
      .catch(() => caches.match(e.request))
  );
});
