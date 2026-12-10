// =====================================================================
// sw.js : le "service worker". Il garde une copie de TOUS les fichiers
// de l'app sur l'iPad, pour qu'elle s'ouvre sans internet (mode avion).
//
// VERSION change à chaque publication (publier.ps1 s'en charge tout seul) :
// c'est ce qui dit à l'iPad de télécharger la nouvelle version.
// =====================================================================

const VERSION = '2026-12-10-1858';
const CACHE = 'gymbiblio-' + VERSION;

// Liste complète des fichiers de l'app (chemins relatifs au dossier de l'app).
const FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'js/app.js',
  'js/db.js',
  'js/icons.js',
  'js/figures.js',
  'js/media.js',
  'js/player.js',
  'js/tar.js',
  'data/seed.json',
  'data/fig-ab.json',
  'data/prepa.json',
  'data/trampo.json',
  'data/saut.json',
  'data/souplesse.json',
  'data/poutre.json',
  'data/echauffement.json',
  'data/gymneo.json',
  'data/niveaux.json',
  'data/sections.json',
  'data/sections-v1.json',
  'fonts/Outfit.woff2',
  'fonts/Inter.woff2',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'img/agres/sol.png',
  'img/agres/barres.png',
  'img/agres/poutre.png',
  'img/agres/saut.png',
  'img/agres/trampo.png',
  'img/agres/echauffement.png',
  'img/agres/prepa.png',
  'img/agres/souplesse.png',
  'img/agres/anim/sol-a.png',
  'img/agres/anim/sol-g.png',
  'img/agres/anim/barres-a.png',
  'img/agres/anim/barres-g.png',
  'img/agres/anim/poutre-a.png',
  'img/agres/anim/poutre-g.png',
  'img/agres/anim/saut-a.png',
  'img/agres/anim/saut-g.png',
  'img/agres/anim/trampo-a.png',
  'img/agres/anim/trampo-g.png',
  'img/agres/anim/echauffement-a.png',
  'img/agres/anim/echauffement-g.png',
  'img/agres/anim/prepa-a.png',
  'img/agres/anim/prepa-g.png',
  'img/agres/anim/souplesse-a.png',
  'img/agres/anim/souplesse-g.png',
];

// Installation : on télécharge et on range tous les fichiers, en allant les chercher
// sur internet (jamais une vieille copie du navigateur), puis la nouvelle version
// prend la main tout de suite, sans attendre qu'on ferme l'app.
self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

// Activation : on efface les copies des anciennes versions.
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});

// Le bouton "Nouvelle version prête" envoie ce message pour passer tout de suite à la nouvelle version.
self.addEventListener('message', (event) => {
  if (event.data === 'skipWaiting') self.skipWaiting();
});

// Chaque demande de fichier : d'abord la copie locale, sinon internet.
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try {
      return await fetch(req);
    } catch {
      // Hors ligne et fichier inconnu : pour une page, on renvoie l'app elle-même.
      if (req.mode === 'navigate') return (await cache.match('index.html')) || Response.error();
      return Response.error();
    }
  })());
});
