/* Étiquettes CLP — service worker : permet d'installer l'app et de l'ouvrir sans connexion.
   Fichiers de l'app : réseau d'abord (toujours la dernière version), copie locale si hors connexion.
   pdf.js (cdnjs, version figée) : copie locale d'abord. */
const CACHE = 'etiquettes-clp-2';
const PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
const CORE = [
  './', 'index.html', 'style.css', 'js/app.js', 'js/clp.js', 'js/libre.js', 'js/printer.js', 'lib/lzma.js',
  'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png',
  PDFJS + 'pdf.min.js', PDFJS + 'pdf.worker.min.js',
];

self.addEventListener('install', (ev) => {
  ev.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (ev) => {
  ev.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

function keep(req, res) {
  if (res && (res.ok || res.type === 'opaque')) {
    const copy = res.clone();
    caches.open(CACHE).then((c) => c.put(req, copy));
  }
  return res;
}

self.addEventListener('fetch', (ev) => {
  const req = ev.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.href.startsWith(PDFJS)) {
    ev.respondWith(caches.match(req, { ignoreVary: true }).then((hit) => hit || fetch(req).then((res) => keep(req, res))));
    return;
  }
  if (url.origin !== self.location.origin) return;
  ev.respondWith(
    fetch(req)
      .then((res) => keep(req, res))
      .catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || caches.match('./'))),
  );
});
