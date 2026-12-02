// Service worker: guarda os arquivos do app para ele abrir e funcionar sem internet.
// Todos os caminhos são relativos ao próprio sw.js, então o app funciona tanto na raiz
// (localhost) quanto em uma subpasta (https://usuario.github.io/meus-gastos/).

// Trocar a versão ao publicar mudanças grandes faz o navegador descartar o cache antigo.
const CACHE_VERSION = 'meus-gastos-v1';
const FONTS_CACHE = 'meus-gastos-fontes';

const APP_FILES = [
  './',
  'index.html',
  'css/style.css',
  'js/app.js',
  'js/core.js',
  'js/storage.js',
  'js/sample-data.js',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/maskable-512.png',
  'icons/apple-touch-icon.png',
];

const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then((cache) => cache.addAll(APP_FILES))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  const keep = [CACHE_VERSION, FONTS_CACHE];
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => !keep.includes(name)).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

// Arquivos do app: responde na hora com o cache e atualiza em segundo plano
// ("stale-while-revalidate"). Uma versão nova aparece na abertura seguinte.
async function staleWhileRevalidate(event) {
  const cache = await caches.open(CACHE_VERSION);
  const cached = await cache.match(event.request, { ignoreSearch: true });
  const update = fetch(event.request)
    .then((response) => {
      if (response.ok) cache.put(event.request, response.clone());
      return response;
    })
    .catch(() => undefined);
  event.waitUntil(update);
  const response = cached ?? (await update);
  if (response) return response;
  // Sem cache e sem rede: abrir uma página do app cai na página principal; o resto falha.
  return event.request.mode === 'navigate' ? cache.match('index.html') : Response.error();
}

// Fontes não mudam: depois de baixadas uma vez, vêm sempre do cache.
async function cacheFirst(request) {
  const cache = await caches.open(FONTS_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  cache.put(request, response.clone());
  return response;
}

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (FONT_HOSTS.includes(url.hostname)) {
    event.respondWith(cacheFirst(event.request));
  } else if (url.origin === self.location.origin) {
    event.respondWith(staleWhileRevalidate(event));
  }
});
