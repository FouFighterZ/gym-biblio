// =====================================================================
// db.js : tout le stockage local de l'app, dans IndexedDB (sur l'iPad).
//
// "Magasins" (tables) :
//   elements : les fiches          { id, nom, agres, niveau, ordre, description,
//                                    criteres[], progression[], erreurs[], securite,
//                                    media: [id de média, dans l'ordre], createdAt, updatedAt }
//   media    : les vidéos / photos { id, elementId, kind: 'video'|'image', type, name,
//                                    size, blob, width, height, duration, createdAt }
//   thumbs   : les miniatures      clé = id du média, valeur = { blob, kind }
//   links    : ressources entraîneur { id, titre, url }
//   settings : réglages divers     clé = nom ('pin', 'seeded', ...), valeur libre
// =====================================================================

const DB_NAME = 'gymbiblio';
const DB_VERSION = 1;
let dbPromise = null;

export function openDB() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const r = indexedDB.open(DB_NAME, DB_VERSION);
      // Appelé seulement à la toute première ouverture (ou si DB_VERSION augmente).
      r.onupgradeneeded = () => {
        const db = r.result;
        if (!db.objectStoreNames.contains('elements')) db.createObjectStore('elements', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('media')) db.createObjectStore('media', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('thumbs')) db.createObjectStore('thumbs');
        if (!db.objectStoreNames.contains('links')) db.createObjectStore('links', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('settings')) db.createObjectStore('settings');
      };
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
  }
  return dbPromise;
}

// Petites aides pour transformer les "requêtes" IndexedDB en promesses.
function req(r) {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
function done(t) {
  return new Promise((resolve, reject) => {
    t.oncomplete = () => resolve();
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error || new Error('Transaction annulée'));
  });
}

export async function get(store, key) {
  const db = await openDB();
  return req(db.transaction(store).objectStore(store).get(key));
}
export async function getAll(store) {
  const db = await openDB();
  return req(db.transaction(store).objectStore(store).getAll());
}
export async function getAllKeys(store) {
  const db = await openDB();
  return req(db.transaction(store).objectStore(store).getAllKeys());
}
export async function put(store, value, key) {
  const db = await openDB();
  const t = db.transaction(store, 'readwrite');
  if (key === undefined) t.objectStore(store).put(value);
  else t.objectStore(store).put(value, key);
  return done(t);
}
export async function del(store, key) {
  const db = await openDB();
  const t = db.transaction(store, 'readwrite');
  t.objectStore(store).delete(key);
  return done(t);
}

// Plusieurs écritures dans une seule transaction : tout réussit, ou rien.
// fn(t) reçoit la transaction et doit lancer ses requêtes tout de suite (sans await).
export async function write(stores, fn) {
  const db = await openDB();
  const t = db.transaction(stores, 'readwrite');
  fn(t);
  return done(t);
}

// --- Réglages -------------------------------------------------------
export const getSetting = (k) => get('settings', k);
export const setSetting = (k, v) => put('settings', v, k);

// --- Opérations sur les fiches et les médias -------------------------

// Ajoute un média à une fiche (média + miniature + liste de la fiche, en une fois).
export function addMedia(elementId, rec, thumb) {
  return write(['elements', 'media', 'thumbs'], (t) => {
    t.objectStore('media').put(rec);
    if (thumb) t.objectStore('thumbs').put(thumb, rec.id);
    const es = t.objectStore('elements');
    const g = es.get(elementId);
    g.onsuccess = () => {
      const el = g.result;
      el.media = [...(el.media || []), rec.id];
      el.updatedAt = Date.now();
      es.put(el);
    };
  });
}

// Retire un média d'une fiche et l'efface.
export function removeMedia(elementId, mediaId) {
  return write(['elements', 'media', 'thumbs'], (t) => {
    t.objectStore('media').delete(mediaId);
    t.objectStore('thumbs').delete(mediaId);
    const es = t.objectStore('elements');
    const g = es.get(elementId);
    g.onsuccess = () => {
      const el = g.result;
      if (!el) return;
      el.media = (el.media || []).filter((id) => id !== mediaId);
      el.updatedAt = Date.now();
      es.put(el);
    };
  });
}

// Supprime une fiche ET tous ses médias.
export function deleteElement(el) {
  return write(['elements', 'media', 'thumbs'], (t) => {
    for (const id of el.media || []) {
      t.objectStore('media').delete(id);
      t.objectStore('thumbs').delete(id);
    }
    t.objectStore('elements').delete(el.id);
  });
}

// Met à jour les champs texte d'une fiche sans toucher à sa liste de médias
// (relue dans la base, pour ne jamais perdre un média ajouté entre-temps).
export function updateElementFields(id, fields) {
  return write(['elements'], (t) => {
    const es = t.objectStore('elements');
    const g = es.get(id);
    g.onsuccess = () => {
      const el = g.result;
      Object.assign(el, fields, { media: el.media || [], updatedAt: Date.now() });
      es.put(el);
    };
  });
}

// Vide la bibliothèque (avant une restauration). Le code entraîneur est conservé.
export function clearLibrary() {
  return write(['elements', 'media', 'thumbs', 'links'], (t) => {
    for (const s of ['elements', 'media', 'thumbs', 'links']) t.objectStore(s).clear();
  });
}
