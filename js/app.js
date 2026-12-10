// =====================================================================
// app.js : les écrans de l'application.
//
// Navigation par l'adresse (après le #) :
//   #/            accueil : les tuiles des agrès (élèves)
//   #/a/<agrès>   page d'un agrès : thèmes + exercices
//   #/el/<id>     fiche d'un élément
//   #/coach       espace entraîneur (code demandé)
//   #/edit/<id>   modifier une fiche ;  #/edit/new  nouvelle fiche
// =====================================================================

import * as db from './db.js';
import { createPlayer } from './player.js';
import { buildTar, readTar } from './tar.js';
import { kindOf, typeOf, extOf, fmtBytes, analyze, newId, lumaOf, isDark } from './media.js';
import { ICONS, UI } from './icons.js';
import { figureSVG } from './figures.js';

// ---------- Constantes ----------------------------------------------

// Les catégories (tuiles de l'accueil), dans l'ordre d'affichage.
// label = nom court (tuile), long = nom complet (page de l'agrès).
const AGRES = {
  sol: { label: 'Sol', long: 'Sol' },
  barres: { label: 'Barres', long: 'Barres asymétriques' },
  poutre: { label: 'Poutre', long: 'Poutre' },
  saut: { label: 'Saut', long: 'Saut de cheval' },
  trampo: { label: 'Trampo', long: 'Trampoline' },
  echauffement: { label: 'Échauffements', long: 'Échauffements' },
  prepa: { label: 'Préparation physique', long: 'Préparation physique' },
  souplesse: { label: 'Souplesse et étirements', long: 'Souplesse et étirements' },
};
const AGRES_ORDER = Object.keys(AGRES);
// Accueil : les agrès ensemble, puis le reste (se préparer).
const HOME_GROUPS = [
  { key: 'agres', title: 'Les agrès', items: ['sol', 'barres', 'poutre', 'saut', 'trampo'] },
  { key: 'autres', title: 'Se préparer', items: ['echauffement', 'prepa', 'souplesse'] },
];
// Difficulté de 1 à 5, montrée par 5 pastilles de couleur, de la verte (très facile)
// à la rouge (très difficile), allumées jusqu'au niveau.
const NIVEAUX = { 1: 'Très facile', 2: 'Facile', 3: 'Moyen', 4: 'Difficile', 5: 'Très difficile' };
const diff = (n) => Math.max(1, Math.min(5, Number(n) || 1));
function dots(n, cls = 'dots') {
  const d = diff(n);
  return h('span', { class: `${cls} d${d}`, role: 'img', 'aria-label': 'Difficulté : ' + NIVEAUX[d] },
    [1, 2, 3, 4, 5].map((i) => h('i', { class: i <= d ? 'on' : '' })));
}

// Thèmes proposés au départ (modifiables dans l'espace entraîneur).
const DEFAULT_THEMES = {
  saut: ['Course', 'Plinth', 'Lune salto', 'Renversement avant sans salto', 'Tsukahara', 'Yurchenko'],
  barres: ['Changements de barres', 'Élans arrière', 'Élans avant', 'Entrée et prise d\'élan', 'Lâchers', 'Sorties', 'Tours proches'],
  poutre: ['Entrées', 'Préparation gymnique', 'Sauts', 'Tours et pirouettes', 'Équilibres',
    'Acrobaties arrière', 'Acrobaties avant', 'ATR et variantes', 'Sorties'],
  sol: ['Acrobaties arrière', 'Acrobaties avant', 'ATR et variantes', 'Éléments gymniques', 'Roulades',
    'Sauts gymniques', 'Pirouettes', 'Souplesse', 'Équilibres'],
  trampo: ['Chandelles et variantes', 'Chutes et retours', 'Ball out', 'Cody', 'Kaboom arrière', 'Kaboom avant',
    'Rotations longitudinales'],
  echauffement: ['Cardio', 'Articulations', 'Gammes', 'Jeux'],
  // Préparation physique : un thème par groupe musculaire ciblé.
  prepa: ['Abdominaux', 'Dos', 'Bras et épaules', 'Cuisses et fessiers', 'Mollets et chevilles', 'Corps entier'],
  souplesse: ['Grands écarts', 'Arrière des jambes', 'Hanches et cuisses', 'Dos', 'Épaules', 'Poignets et chevilles'],
};
// Augmenter ce numéro quand on ajoute des thèmes par défaut : ils seront AJOUTÉS
// aux thèmes de l'iPad au prochain lancement (jamais rien d'effacé ni de renommé).
const THEMES_DEFAULTS_VERSION = 7;
// Anciens thèmes de la préparation physique (avant les groupes musculaires).
const OLD_PREPA_THEMES = ['Gainage', 'Souplesse', 'Renforcement', 'Équilibre', 'Coordination'];
// Thèmes du catalogue Gymneo (formations > éléments techniques), par agrès.
// Pour ces thèmes-là, les fiches de départ sont rangées comme sur Gymneo
// (ex. la roue au sol dans « Acrobaties avant »). Les autres thèmes sont propres à l'app.
const GYMNEO_THEMES = {
  sol: ['Acrobaties arrière', 'Acrobaties avant', 'ATR et variantes', 'Éléments gymniques', 'Roulades'],
  poutre: ['ATR et variantes', 'Acrobaties avant', 'Acrobaties arrière', 'Sorties', 'Préparation gymnique'],
  barres: ["Entrée et prise d'élan", 'Tours proches', 'Changements de barres', 'Lâchers', 'Élans arrière',
    'Élans avant', 'Sorties'],
  saut: ['Course', 'Renversement avant sans salto', 'Lune salto', 'Tsukahara', 'Yurchenko'],
  trampo: ['Chandelles et variantes', 'Rotations longitudinales', 'Kaboom arrière', 'Kaboom avant', 'Cody', 'Ball out'],
};
let THEMES = DEFAULT_THEMES; // chargés depuis la base au démarrage

// État de l'interface (gardé en mémoire tant que l'app est ouverte).
const state = {
  listKey: null,    // liste affichée : un agrès ('sol'…) ou une recherche ('r:…')
  theme: 'tous',    // thème choisi dans cette liste
  niveau: 0,        // difficulté choisie dans cette liste (0 = toutes)
  q: '',            // texte cherché dans la page de l'agrès
  coach: false,     // mode entraîneur déverrouillé ? (se reverrouille à chaque relance)
  backupFile: null, // sauvegarde préparée, prête à être enregistrée
};

// ---------- Petits outils -------------------------------------------

// Crée un élément HTML : h('button', { class: 'x', onclick: f }, 'texte', autreElement)
function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'style') e.style.cssText = v;
    else if (k in e && typeof e[k] !== 'object') { try { e[k] = v; } catch { e.setAttribute(k, v); } }
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(Infinity)) {
    if (c == null || c === false) continue;
    e.append(c instanceof Node ? c : String(c));
  }
  return e;
}

// Adresses temporaires vers les vidéos/photos : libérées à chaque changement d'écran.
let urls = [];
function objURL(blob) {
  const u = URL.createObjectURL(blob);
  urls.push(u);
  return u;
}

// Choses à arrêter en quittant un écran (lecteur vidéo, etc.).
let cleanups = [];

// Recherche insensible aux accents et aux majuscules : "Équilibre" = "equilibre".
const fold = (s) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

let toastTimer;
function toast(msg, ms = 2800) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}

// Ordre par défaut dans un agrès : les mouvements les plus courants d'abord (ceux qu'on
// apprend et qu'on cherche le plus souvent), quel que soit leur niveau. Les autres suivent,
// du plus facile au plus difficile (dont les fiches créées par l'entraîneur).
const POPULARITE = {
  sol: ['roulade-avant', 'roue', 'atr', 'roulade-arriere', 'pont', 'chandelle', 'rondade',
    'equilibre-planche', 'fig-sol-1-101', 'fig-sol-3-107', 'fig-sol-2-101', 'fig-sol-1-109', 'fig-sol-1-106',
    'fig-sol-1-110', 'fig-sol-1-111', 'fig-sol-3-105', 'fig-sol-3-104', 'fig-sol-4-104', 'fig-sol-5-101',
    'fig-sol-4-101', 'fig-sol-1-109-2', 'fig-sol-4-103', 'fig-sol-1-107', 'fig-sol-1-114', 'fig-sol-3-101',
    'fig-sol-1-202', 'fig-sol-1-201', 'fig-sol-4-105', 'fig-sol-1-206', 'fig-sol-4-202', 'fig-sol-5-104'],
  barres: ['tour-appui-arriere', 'montee-renversement-arriere', 'suspension-balancee', 'appui-facial',
    'fig-barres-1-101', 'descente-roulade-avant', 'sortie-elan-arriere', 'fig-barres-2-104', 'fig-barres-6-101',
    'fig-barres-1-104', 'fig-barres-2-101', 'fig-barres-5-108', 'fig-barres-4-104', 'fig-barres-3-201',
    'fig-barres-6-104', 'fig-barres-4-106', 'fig-barres-2-105'],
  poutre: ['marche-demi-pointes', 'demi-tour-poutre', 'saut-extension-poutre', 'sortie-saut-extension',
    'arabesque-poutre', 'fig-poutre-4-107', 'fig-poutre-4-103', 'saut-chat', 'poutre-saut-groupe',
    'poutre-pas-chasses', 'poutre-passe', 'fig-poutre-2-101', 'poutre-chandelle', 'poutre-roue-basse',
    'poutre-roulade-avant-basse', 'fig-poutre-4-105', 'fig-poutre-1-207', 'poutre-montee-cheval',
    'poutre-montee-genou', 'poutre-v-assis', 'poutre-equilibre-genou', 'poutre-demi-tour-accroupi',
    'poutre-sortie-groupe', 'poutre-sortie-demi-tour', 'poutre-marche-avant-arriere', 'poutre-genoux-hauts',
    'poutre-saut-changement', 'poutre-demi-tour-passe', 'poutre-atr-fente', 'fig-poutre-3-101',
    'fig-poutre-4-109', 'fig-poutre-4-108', 'fig-poutre-5-202', 'fig-poutre-6-104', 'fig-poutre-6-102',
    'fig-poutre-2-202', 'fig-poutre-1-108'],
  saut: ['saut-ecart-plinth', 'saut-groupe-plinth', 'saut-lune', 'saut-extension-tremplin', 'impulsion-tremplin',
    'saut-accroupi-plinth', 'saut-renversement-plinth-atr', 'saut-renversement-tapis', 'saut-course-elan',
    'saut-yurchenko-groupe', 'saut-tsukahara-groupe', 'saut-rondade-tremplin'],
  trampo: ['trampo-chandelle', 'saut-extension', 'trampo-groupe', 'trampo-ecart', 'trampo-carpe',
    'trampo-pirouette', 'trampo-chute-assise', 'trampo-demi-tour', 'trampo-chute-ventrale', 'saut-groupe',
    'trampo-chute-dorsale', 'trampo-swivel-hips', 'trampo-freinage', 'trampo-quatre-pattes'],
};
const POP_RANG = new Map(Object.values(POPULARITE).flatMap((ids) => ids.map((id, i) => [id, i])));
const rang = (el) => POP_RANG.get(el.id) ?? 1e6;

function sortEls(list) {
  return list.sort((a, b) =>
    AGRES_ORDER.indexOf(a.agres) - AGRES_ORDER.indexOf(b.agres) ||
    rang(a) - rang(b) ||
    a.niveau - b.niveau || (a.ordre || 0) - (b.ordre || 0) || a.nom.localeCompare(b.nom, 'fr'));
}

// Recherche : chaque mot tapé doit se trouver dans le nom (sans accents ni majuscules).
// Les résultats sont classés du plus proche au plus lointain :
//   0 nom identique (« roue » -> Roue), 1 nom qui commence par la recherche (Roue aérienne),
//   2 chaque mot tapé commence un mot du nom (Entrée en roue), 3 mot trouvé au milieu d'un mot (Pirouette).
// À score égal : l'ordre habituel (agrès, mouvements les plus courants d'abord), puis le nom le plus court.
function searchEls(list, query) {
  const q = fold(query).replace(/[^a-z0-9½¼¾/ ]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!q) return list;
  const words = q.split(' ');
  const scored = [];
  for (const el of list) {
    const n = fold(el.nom).replace(/[^a-z0-9½¼¾/ ]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!words.every((w) => n.includes(w))) continue;
    const starts = (w) => (' ' + n).includes(' ' + w);
    // Le nom entre parenthèses compte aussi comme nom exact : « Appui tendu renversé (ATR) ».
    const alias = fold((el.nom.match(/\(([^)]*)\)/) || [])[1]).trim();
    const score = n === q || alias === q ? 0 : n.startsWith(q) ? 1 : words.every(starts) ? 2 : 3;
    scored.push({ el, score, len: n.length });
  }
  const order = new Map(sortEls(scored.map((x) => x.el)).map((el, i) => [el, i]));
  return scored.sort((a, b) => a.score - b.score || order.get(a.el) - order.get(b.el) || a.len - b.len).map((x) => x.el);
}

function slug(s) {
  return fold(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'element';
}

// Les anciennes miniatures de vidéo prenaient parfois une image noire (début de vidéo).
// On les vérifie une à une et on refait celles qui sont noires (3 essais au plus par vidéo).
async function fixDarkThumbs() {
  if (await db.getSetting('migr-thumbs-noir2')) return;
  const tries = (await db.getSetting('thumbs-noir-essais')) || {};
  let changed = 0, left = 0;
  try {
    for (const id of await db.getAllKeys('thumbs')) {
      const t = await db.get('thumbs', id);
      if (!t || t.kind !== 'video') continue;
      let dark = false;
      try {
        const bmp = await createImageBitmap(t.blob);
        dark = isDark(lumaOf(bmp));
        bmp.close?.();
      } catch { continue; }
      if (!dark) continue;
      if ((tries[id] || 0) >= 3) continue;
      tries[id] = (tries[id] || 0) + 1;
      await db.setSetting('thumbs-noir-essais', tries);
      const m = await db.get('media', id);
      if (!m?.blob) continue;
      const info = await analyze(m.blob, 'video');
      if (!info.thumb) { left++; continue; }
      await db.put('thumbs', { blob: info.thumb, kind: 'video' }, id);
      changed++;
      const bmp = await createImageBitmap(info.thumb).catch(() => null);
      if (bmp && isDark(lumaOf(bmp))) left++;
      bmp?.close?.();
    }
    if (!left) await db.setSetting('migr-thumbs-noir2', true);
  } catch (err) { console.error(err); return; }
  if (changed && !location.hash.startsWith('#/edit')) render();
}

// Deux fiches « Rondade » au sol (la fiche pédagogique et la fiche FIG 3.106) :
// on les regroupe dans la fiche « rondade ». Rien n'est perdu : médias, liens, thèmes et textes
// de la fiche FIG sont ajoutés à l'autre. Rappelé après une restauration (ancienne sauvegarde).
async function mergeRondade(force = false) {
  if (!force && await db.getSetting('migr-rondade-fusion')) return;
  const keep = await db.get('elements', 'rondade');
  const dup = await db.get('elements', 'fig-sol-3-106');
  if (keep && dup) {
    const union = (a = [], b = []) => [...a, ...b.filter((x) => !a.includes(x))];
    const sameUrl = (a = [], b = []) => [...a, ...b.filter((x) => !a.some((y) => y.url === x.url))];
    const merged = {
      ...keep,
      officiel: keep.officiel || dup.officiel || 'Rondade',
      themes: union(keep.themes, dup.themes),
      criteres: keep.criteres?.length ? keep.criteres : dup.criteres || [],
      progression: keep.progression?.length ? keep.progression : dup.progression || [],
      erreurs: keep.erreurs?.length ? keep.erreurs : dup.erreurs || [],
      securite: keep.securite || dup.securite || '',
      media: union(keep.media, dup.media),
      updatedAt: Date.now(),
    };
    if (Array.isArray(keep.liensGymneo) || Array.isArray(dup.liensGymneo)) merged.liensGymneo = sameUrl(keep.liensGymneo, dup.liensGymneo);
    // Une description écrite par l'entraîneur sur la fiche FIG est gardée à la suite.
    if (dup.description && !/^Nom officiel FIG/.test(dup.description) && dup.description !== keep.description) {
      merged.description = [keep.description, dup.description].filter(Boolean).join('\n\n');
    }
    await db.write(['elements', 'media'], (t) => {
      for (const id of dup.media || []) {
        const g = t.objectStore('media').get(id);
        g.onsuccess = () => { if (g.result) t.objectStore('media').put({ ...g.result, elementId: 'rondade' }); };
      }
      t.objectStore('elements').put(merged);
      t.objectStore('elements').delete('fig-sol-3-106');
    });
  }
  await db.setSetting('migr-rondade-fusion', true);
}

const lines = (s) => s.split('\n').map((x) => x.trim()).filter(Boolean);

// Une seule fois : nouvelles difficultés (de 1 à 5) pour les mouvements de départ
// (data/niveaux.json : id -> [ancien niveau, nouveau]). Une fiche dont l'entraîneur
// a déjà changé le niveau n'est pas touchée.
async function applyNiveaux(force = false) {
  if (!force && await db.getSetting('migr-niveaux5')) return;
  try {
    const map = await (await fetch('data/niveaux.json')).json();
    const all = await db.getAll('elements');
    const changed = all.filter((el) => map[el.id] && el.niveau === map[el.id][0]);
    if (changed.length) {
      await db.write(['elements'], (t) => {
        for (const el of changed) t.objectStore('elements').put({ ...el, niveau: map[el.id][1] });
      });
    }
    await db.setSetting('migr-niveaux5', true);
  } catch (err) { console.warn('niveaux', err); }
}

// Complète les fiches (data/sections.json : critères, étapes, erreurs, sécurité,
// description simple). Une section n'est remplacée que si elle est vide, ou encore
// identique au premier texte fourni par l'app (data/sections-v1.json) : ce que
// l'entraîneur a écrit n'est jamais écrasé.
async function completeSections(force = false) {
  if (!force && await db.getSetting('migr-sections2')) return;
  try {
    const [map, v1] = await Promise.all(['data/sections.json', 'data/sections-v1.json'].map(async (f) => (await fetch(f)).json()));
    const changed = [];
    for (const el of await db.getAll('elements')) {
      const s = map[el.id];
      if (!s) continue;
      const old = v1[el.id] || {};
      const n = { ...el };
      for (const k of ['description', 'criteres', 'progression', 'erreurs', 'securite']) {
        if (!s[k]) continue;
        const cur = el[k];
        if (!cur?.length || JSON.stringify(cur) === JSON.stringify(old[k])
          || (k === 'description' && /^Nom officiel FIG/.test(cur))) n[k] = s[k];
      }
      if (JSON.stringify(n) !== JSON.stringify(el)) changed.push(n);
    }
    if (changed.length) await db.write(['elements'], (t) => { for (const el of changed) t.objectStore('elements').put(el); });
    await db.setSetting('migr-sections2', true);
  } catch (err) { console.warn('sections', err); }
}

// ---------- Démarrage -----------------------------------------------

async function init() {
  await db.openDB();
  await seedOnce();
  await migrateTrampo();
  await loadThemes();
  await migrateSeedThemes();
  await addFigAB();
  await shortFigNames();
  await migrateThemesV3();
  await addPack('data/prepa.json', 'migr-prepa'); // exercices de préparation physique
  await addPack('data/trampo.json', 'migr-trampo-pack'); // exercices de trampoline
  await addPack('data/saut.json', 'migr-saut-pack'); // exercices de saut
  await migrateSouplesse();
  await addPack('data/souplesse.json', 'migr-souplesse-pack'); // exercices de souplesse
  await addPack('data/poutre.json', 'migr-poutre-pack'); // exercices de poutre
  await addPack('data/echauffement.json', 'migr-echauffement-pack'); // exercices d'échauffement
  await migrateThemesGymneo();
  await addGymneoLinks();
  await mergeRondade();
  await applyNiveaux();
  await completeSections();

  // Demande à l'iPad de ne jamais effacer nos données (accordé surtout si l'app est installée).
  try { await navigator.storage?.persist?.(); } catch { /* pas grave */ }

  document.getElementById('coachBtn').addEventListener('click', onCoachButton);
  window.addEventListener('hashchange', render);
  window.addEventListener('online', updateOnline);
  window.addEventListener('offline', updateOnline);
  // Les tuiles de l'accueil remplissent l'écran : on recalcule quand l'iPad tourne.
  window.addEventListener('resize', fitLater);
  window.addEventListener('orientationchange', () => setTimeout(fitTiles, 300));
  window.visualViewport?.addEventListener('resize', fitLater);
  updateOnline();
  updateCoachUI();
  registerServiceWorker();
  showVersion();
  render();
  setTimeout(fixDarkThumbs, 1500); // en arrière-plan, après l'affichage
}

// Liens « Vidéos Gymneo » de chaque fiche (data/gymneo.json, tirés de seed.json).
// Ajoutés seulement aux fiches qui n'ont encore JAMAIS eu ce champ : si l'entraîneur
// a modifié ou vidé ses liens, on n'y touche plus. Rappelé après une restauration.
async function addGymneoLinks() {
  try {
    const links = await (await fetch('data/gymneo.json')).json();
    for (const [id, list] of Object.entries(links)) {
      const el = await db.get('elements', id);
      if (el && el.liensGymneo === undefined) await db.put('elements', { ...el, liensGymneo: list });
    }
  } catch { /* fichier indisponible : on réessaiera au prochain lancement */ }
  await removeSlowMotionLinks();
}

// Les vidéos Gymneo « au ralenti » (slow-motion) demandent l'abonnement Pro :
// on les retire des fiches déjà enregistrées sur l'iPad (et d'une ancienne sauvegarde restaurée).
async function removeSlowMotionLinks() {
  for (const el of await db.getAll('elements')) {
    const list = el.liensGymneo;
    if (!Array.isArray(list)) continue;
    const kept = list.filter((l) => !/\/slow-motion\//i.test(l.url || ''));
    if (kept.length !== list.length) await db.put('elements', { ...el, liensGymneo: kept });
  }
}

// Numéro de la version installée (date de publication), affiché en bas de l'accueil.
async function showVersion() {
  try {
    const key = (await caches.keys()).find((k) => k.startsWith('gymbiblio-'));
    const m = key?.match(/(\d{4})-(\d{2})-(\d{2})-(\d{2})(\d{2})/);
    if (!m) return;
    const mois = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'][+m[2] - 1];
    document.getElementById('version').textContent = `Version ${+m[3]} ${mois} ${m[4]}h${m[5]}`;
  } catch { /* pas de cache (ex. test local) : pas de numéro */ }
}

// Contenu de départ : importé UNE SEULE FOIS, au tout premier lancement.
// Ensuite, le drapeau 'seeded' empêche à jamais d'écraser les modifications.
async function seedOnce() {
  if (await db.getSetting('seeded')) return;
  const existing = await db.getAllKeys('elements');
  if (existing.length === 0) {
    const res = await fetch('data/seed.json');
    const seed = await res.json();
    const now = Date.now();
    await db.write(['elements'], (t) => {
      for (const el of seed) t.objectStore('elements').put({ ...el, media: [], createdAt: now, updatedAt: now });
    });
  }
  await db.setSetting('seeded', true);
}

// Une seule fois : les deux sauts au mini-trampoline du contenu de départ passent
// dans la catégorie "Trampo", UNIQUEMENT s'ils n'ont jamais été modifiés.
async function migrateTrampo() {
  if (await db.getSetting('migr-trampo')) return;
  for (const id of ['saut-extension', 'saut-groupe']) {
    const el = await db.get('elements', id);
    if (el && el.agres === 'saut' && el.updatedAt === el.createdAt) {
      el.agres = 'trampo';
      await db.put('elements', el);
    }
  }
  await db.setSetting('migr-trampo', true);
}

// Charge les thèmes enregistrés et, si l'app a de nouveaux thèmes par défaut,
// ajoute ceux qui manquent (à la fin de la liste de chaque agrès).
async function loadThemes() {
  const saved = await db.getSetting('themes');
  THEMES = saved || structuredClone(DEFAULT_THEMES);
  for (const k of AGRES_ORDER) THEMES[k] = THEMES[k] || [];
  const version = (await db.getSetting('themes-defaults')) || 0;
  if (version < THEMES_DEFAULTS_VERSION) {
    for (const k of AGRES_ORDER) {
      for (const t of DEFAULT_THEMES[k]) if (!THEMES[k].includes(t)) THEMES[k].push(t);
    }
    await saveThemes();
    await db.setSetting('themes-defaults', THEMES_DEFAULTS_VERSION);
  }
}

// Une seule fois : range les exercices de départ dans les thèmes prévus par seed.json,
// UNIQUEMENT s'ils n'ont encore aucun thème (les choix de l'entraîneur sont gardés)
// et seulement dans des thèmes qui existent encore pour leur agrès.
async function migrateSeedThemes() {
  if (await db.getSetting('migr-seed-themes')) return;
  try {
    const seed = await (await fetch('data/seed.json')).json();
    for (const s of seed) {
      if (!s.themes?.length) continue;
      const el = await db.get('elements', s.id);
      if (!el || el.themes?.length) continue;
      const themes = s.themes.filter((t) => (THEMES[el.agres] || []).includes(t));
      if (themes.length) await db.put('elements', { ...el, themes });
    }
    await db.setSetting('migr-seed-themes', true);
  } catch { /* fichier indisponible : on réessaiera au prochain lancement */ }
}

// Une seule fois : ajoute les éléments de valeur A et B du Code de pointage FIG (GAF)
// pour les barres, la poutre et le sol (data/fig-ab.json). N'ajoute que les fiches
// qui n'existent pas encore (rien n'est jamais écrasé) et seulement dans des thèmes
// qui existent encore pour leur agrès.
async function addFigAB() {
  await addPack('data/fig-ab.json', 'migr-fig-ab');
}

// Ajoute UNE SEULE FOIS un paquet de fiches (fichier JSON) : seulement celles qui
// n'existent pas encore, dans des thèmes qui existent encore pour leur agrès.
async function addPack(file, flag) {
  if (await db.getSetting(flag)) return;
  try {
    const list = await (await fetch(file)).json();
    const existing = new Set(await db.getAllKeys('elements'));
    const now = Date.now();
    await db.write(['elements'], (t) => {
      for (const el of list) {
        if (existing.has(el.id)) continue;
        const themes = (el.themes || []).filter((x) => (THEMES[el.agres] || []).includes(x));
        t.objectStore('elements').put({ ...el, themes, media: [], createdAt: now, updatedAt: now });
      }
    });
    await db.setSetting(flag, true);
  } catch { /* fichier indisponible : on réessaiera au prochain lancement */ }
}

// Une seule fois : donne un nom court aux fiches FIG déjà installées (le nom officiel
// passe dans la description), UNIQUEMENT si l'entraîneur ne les a jamais modifiées.
async function shortFigNames() {
  if (await db.getSetting('migr-fig-noms')) return;
  try {
    const list = await (await fetch('data/fig-ab.json')).json();
    for (const s of list) {
      const el = await db.get('elements', s.id);
      if (!el || el.updatedAt !== el.createdAt || el.nom === s.nom) continue;
      await db.put('elements', { ...el, nom: s.nom, description: s.description, officiel: s.officiel });
    }
    await db.setSetting('migr-fig-noms', true);
  } catch { /* fichier indisponible : on réessaiera au prochain lancement */ }
}

// Une seule fois : range les fiches dans les nouveaux thèmes (Sorties aux barres,
// Entrées/Sauts/Tours/Équilibres à la poutre, Sauts gymniques/Pirouettes au sol, Plinth…),
// UNIQUEMENT pour les fiches que l'entraîneur n'a jamais modifiées. Les fiches FIG
// prennent leurs nouveaux thèmes ; les exercices de départ gardent les leurs en plus.
async function migrateThemesV3() {
  if (await db.getSetting('migr-themes-v3')) return;
  try {
    const seed = await (await fetch('data/seed.json')).json();
    const fig = await (await fetch('data/fig-ab.json')).json();
    for (const [list, replace] of [[seed, false], [fig, true]]) {
      for (const s of list) {
        const el = await db.get('elements', s.id);
        if (!el || el.updatedAt !== el.createdAt) continue;
        const ok = (t) => (THEMES[el.agres] || []).includes(t);
        const themes = [...new Set([...(replace ? [] : el.themes || []), ...(s.themes || [])])].filter(ok);
        if (themes.join('|') !== (el.themes || []).join('|')) await db.put('elements', { ...el, themes });
      }
    }
    await db.setSetting('migr-themes-v3', true);
  } catch { /* fichier indisponible : on réessaiera au prochain lancement */ }
}

// Une seule fois : crée la catégorie « Souplesse et étirements ».
// - Les étirements de la préparation physique y sont déplacés.
// - Les thèmes de la préparation physique deviennent les groupes musculaires :
//   les anciens thèmes (Gainage, Souplesse…) sont retirés de la liste et des fiches.
// - Les fiches jamais modifiées prennent leurs nouveaux thèmes (data/prepa.json).
async function migrateSouplesse() {
  if (await db.getSetting('migr-souplesse')) return;
  try {
    const pack = new Map((await (await fetch('data/prepa.json')).json()).map((s) => [s.id, s]));
    const ok = (agres, t) => (THEMES[agres] || []).includes(t);
    for (const el of await db.getAll('elements')) {
      if (el.agres !== 'prepa') continue;
      const s = pack.get(el.id);
      const untouched = el.updatedAt === el.createdAt;
      let agres = el.agres;
      if (s) agres = s.agres;
      else if ((el.themes || []).includes('Souplesse')) agres = 'souplesse';
      let themes = (el.themes || []).filter((t) => !OLD_PREPA_THEMES.includes(t));
      if (s && (untouched || agres !== el.agres)) themes = [...new Set([...themes, ...s.themes])];
      themes = themes.filter((t) => ok(agres, t));
      await db.put('elements', { ...el, agres, themes });
    }
    THEMES.prepa = THEMES.prepa.filter((t) => !OLD_PREPA_THEMES.includes(t));
    await saveThemes();
    await db.setSetting('migr-souplesse', true);
  } catch { /* fichier indisponible : on réessaiera au prochain lancement */ }
}

// Une seule fois (et après une restauration) : range les fiches de départ dans les
// thèmes Gymneo comme sur le catalogue Gymneo. Seuls les thèmes Gymneo de la fiche
// changent ; les autres thèmes (ajoutés par l'app ou par l'entraîneur) sont gardés.
// Les fiches créées par l'entraîneur ne sont pas touchées.
async function migrateThemesGymneo(force = false) {
  if (!force && await db.getSetting('migr-themes-gymneo')) return;
  try {
    const files = ['seed', 'fig-ab', 'poutre', 'saut', 'trampo'];
    const packs = await Promise.all(files.map(async (f) => (await fetch(`data/${f}.json`)).json()));
    for (const s of packs.flat()) {
      const el = await db.get('elements', s.id);
      const gy = GYMNEO_THEMES[el?.agres];
      if (!el || !gy || el.agres !== s.agres) continue;
      const mine = (el.themes || []).filter((t) => !gy.includes(t));
      const wanted = (s.themes || []).filter((t) => gy.includes(t) && (THEMES[el.agres] || []).includes(t));
      const themes = [...wanted, ...mine];
      if (themes.join('|') !== (el.themes || []).join('|')) await db.put('elements', { ...el, themes });
    }
    await db.setSetting('migr-themes-gymneo', true);
  } catch { /* fichier indisponible : on réessaiera au prochain lancement */ }
}

async function saveThemes() {
  await db.setSetting('themes', THEMES);
}

function updateOnline() {
  document.getElementById('offline').hidden = navigator.onLine;
}

function updateCoachUI() {
  document.getElementById('coachBtn').textContent = state.coach ? 'Quitter le mode entraîneur' : 'Entraîneur';
  document.body.classList.toggle('coach', state.coach);
}

// Bouton « Entraîneur » (bas de page ou fiche) : entre ou sort du mode entraîneur
// en restant sur le même écran.
async function onCoachButton() {
  if (state.coach) {
    lockCoach();
    return;
  }
  if (await askPin()) {
    state.coach = true;
    updateCoachUI();
    render();
  }
}

function lockCoach() {
  state.coach = false;
  state.backupFile = null;
  updateCoachUI();
  // Les écrans réservés à l'entraîneur ramènent à l'accueil ; les autres restent affichés.
  if (/^#\/(coach|edit)/.test(location.hash)) location.hash = '#/';
  else render();
}

// ---------- Service worker (fonctionnement hors ligne) --------------

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
    // Sur l'iPad, l'app reste souvent ouverte en arrière-plan : on cherche une nouvelle
    // version à chaque retour dans l'app, et au plus toutes les heures.
    const check = () => { if (navigator.onLine) reg.update().catch(() => {}); };
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
    setInterval(check, 60 * 60 * 1000);
  }).catch(() => { /* ex. ouverture en file:// : pas de hors-ligne, mais l'app marche */ });
  // La nouvelle version a pris la main : on recharge la page pour l'afficher.
  // Pendant une modification de fiche, on ne coupe rien : la barre verte attend un toucher.
  let reloaded = false;
  const reload = () => { if (!reloaded) { reloaded = true; location.reload(); } };
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) return; // tout premier lancement : rien à recharger
    if (!location.hash.startsWith('#/edit')) return reload();
    const bar = document.getElementById('updateBar');
    bar.hidden = false;
    bar.onclick = reload;
    window.addEventListener('hashchange', () => { if (!location.hash.startsWith('#/edit')) reload(); });
  });
}

// ---------- Routeur -------------------------------------------------

let renderToken = 0;
async function render() {
  const token = ++renderToken;
  cleanups.forEach((f) => { try { f(); } catch { /* ignore */ } });
  cleanups = [];
  const oldUrls = urls;
  urls = [];

  const parts = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  let view;
  let kind = 'list'; // 'home' | 'list' | 'page' (fiche, espace entraîneur, modification)
  try {
    if (parts[0] === 'el' && parts[1]) { kind = 'page'; view = await viewElement(parts[1]); }
    else if (parts[0] === 'coach') { kind = 'page'; view = state.coach ? await viewCoach() : await needCoach('#/coach'); }
    else if (parts[0] === 'edit' && parts[1]) { kind = 'page'; view = state.coach ? await viewEdit(parts[1]) : await needCoach(location.hash); }
    else if (parts[0] === 'a' && AGRES[parts[1]]) view = await viewList(parts[1], '');
    else if (parts[0] === 'r' && parts[1]) view = await viewList(null, parts[1]);
    else { kind = 'home'; view = await viewHome(); }
  } catch (err) {
    console.error(err);
    kind = 'page';
    view = h('div', { class: 'panel' }, h('h2', null, 'Oups…'), h('p', null, String(err.message || err)),
      h('a', { class: 'btn', href: '#/' }, 'Retour'));
  }
  if (token !== renderToken) return; // un autre écran a été demandé entre-temps
  const main = document.getElementById('main');
  const swap = () => {
    // Fiche, espace entraîneur et modification : sans le bas de page ; les écrans
    // de l'entraîneur gardent une marge (la fiche, elle, va d'un bord à l'autre).
    main.className = kind === 'page' && parts[0] !== 'el' ? 'page' : '';
    document.body.classList.toggle('no-foot', kind === 'page');
    main.replaceChildren(view);
    window.scrollTo(0, 0);
    if (kind === 'home') fitTiles();
  };
  // La tuile touchée s'agrandit et devient le bandeau de l'agrès (et l'inverse au retour).
  const m = morphStart(parts, kind);
  swap();
  if (m) morphEnd(m);
  oldUrls.forEach((u) => URL.revokeObjectURL(u));
}

// ---------- Transition « tuile -> bandeau » --------------------------
// Avant de changer d'écran, on note où est la tuile (ou le bandeau) ; après, un bloc
// de la couleur de l'agrès glisse et s'agrandit jusqu'à sa nouvelle place, puis s'efface.
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function morphStart(parts, kind) {
  if (calm()) return null;
  if (parts[0] === 'a' && AGRES[parts[1]]) {
    const t = document.querySelector('.home .tile.agres-' + parts[1]);
    return t ? { k: parts[1], r: t.getBoundingClientRect(), rad: 30, to: 'hero' } : null;
  }
  const hero = document.querySelector('.lbar.hero');
  if (kind === 'home' && hero) {
    const r = hero.getBoundingClientRect();
    return r.bottom > 60 ? { k: hero.dataset.agres, r, rad: 0, to: 'tile' } : null;
  }
  return null;
}
function morphEnd(m) {
  const target = m.to === 'hero' ? document.querySelector('.lbar.hero') : document.querySelector('.home .tile.agres-' + m.k);
  if (!target) return;
  const r2 = target.getBoundingClientRect();
  const box = (r, rad) => ({ left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', borderRadius: rad + 'px' });
  // Le bloc porte aussi la gymnaste : elle grandit avec lui et s'éclaircit vers le filigrane du bandeau.
  const pic = h('img', { src: `img/agres/${m.k}.png`, alt: '' });
  const ov = h('div', { class: `morph agres-${m.k}`, 'aria-hidden': 'true' }, pic);
  const op = m.to === 'hero' ? [1, .45] : [.45, 1];
  pic.animate([{ opacity: op[0] }, { opacity: op[1] }], { duration: 420, fill: 'forwards' });
  Object.assign(ov.style, box(m.r, m.rad));
  document.body.append(ov);
  target.style.visibility = 'hidden';
  const grow = ov.animate([box(m.r, m.rad), box(r2, m.to === 'hero' ? 0 : 30)],
    { duration: 420, easing: 'cubic-bezier(.2, .8, .2, 1)', fill: 'forwards' });
  grow.finished
    .then(() => {
      target.style.visibility = '';
      // Arrivée sur l'agrès : la gymnaste du bandeau fait brièvement son mouvement.
      if (m.to === 'hero') target.querySelector('.lill')?.classList.add('bouge');
      return ov.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' }).finished; })
    .catch(() => {})
    .finally(() => { target.style.visibility = ''; ov.remove(); });
}

// Écran protégé demandé sans être entraîneur : on demande le code.
async function needCoach(target) {
  setTimeout(async () => {
    if (await askPin()) {
      state.coach = true;
      updateCoachUI();
      render();
    } else location.hash = '#/';
  });
  return h('p', { class: 'loading' }, ui('lock'));
}

// Pictogramme d'un agrès (dessin fixe défini dans icons.js).
// Petite icône de l'interface (à la place des émojis).
function ui(k) {
  const s = h('span', { class: 'ui' });
  s.innerHTML = UI[k] || '';
  return s;
}

function icon(k, cls = 'badge') {
  const s = h('span', { class: cls });
  s.innerHTML = ICONS[k] || '';
  return s;
}

// Fabrique de cartes d'exercice (avec un petit cache de miniatures).
// withTag = afficher le nom de l'agrès sur la carte (résultats de recherche).
// Dessin du mouvement (SVG généré par l'app elle-même, rien n'est téléchargé).
function fig(el) {
  const s = h('span', { class: 'fig', 'aria-hidden': 'true' });
  s.innerHTML = figureSVG(el);
  return s;
}

function cardMaker(withTag = false) {
  const thumbs = new Map();
  return function card(el) {
    const thumb = h('div', { class: 'thumb' },
      fig(el),
      withTag ? h('span', { class: 'tag' }, AGRES[el.agres]?.label) : null,
      dots(el.niveau, 'dots lvl'),
      el.liensGymneo?.length ? h('span', { class: 'gy' }, '▶ Gymneo') : null);
    const first = el.media?.[0];
    if (first) {
      // La miniature de la première vidéo ou photo remplace le pictogramme.
      const fill = (t) => {
        if (!t) return;
        thumb.querySelector('.fig')?.replaceWith(h('img', { src: t.url, alt: '' }));
        if (t.kind === 'video') thumb.append(h('span', { class: 'play' }, '▶'));
      };
      if (thumbs.has(first)) fill(thumbs.get(first));
      else db.get('thumbs', first).then((t) => {
        const v = t ? { url: objURL(t.blob), kind: t.kind } : null;
        thumbs.set(first, v);
        fill(v);
      });
    }
    return h('a', { class: `card agres-${el.agres}`, href: `#/el/${encodeURIComponent(el.id)}` },
      thumb,
      h('div', { class: 'b' }, h('h3', null, el.nom), el.description ? h('p', null, el.description) : null));
  };
}

// ===================================================================
// 1a. ACCUEIL : « Choisis ton agrès », recherche, grandes tuiles
// ===================================================================

async function viewHome() {
  const all = await db.getAll('elements');
  const count = (k) => all.filter((el) => el.agres === k).length;
  const search = h('input', {
    class: 'search', type: 'search', placeholder: 'Chercher un mouvement…', 'aria-label': 'Chercher un mouvement',
    autocomplete: 'off', autocorrect: 'off', enterkeyhint: 'search',
    // On cherche en touchant « Rechercher » (ou Entrée) sur le clavier.
    onkeydown: (e) => {
      if (e.key !== 'Enter') return;
      const q = e.target.value.trim();
      if (!q) return;
      e.target.blur();
      location.hash = '#/r/' + encodeURIComponent(q);
    },
  });
  // Les tuiles arrivent en petite vague, seulement à la première ouverture de l'app.
  const intro = !state.introDone;
  state.introDone = true;
  return h('div', { class: 'home' + (intro ? ' intro' : '') },
    h('header', { class: 'band top' },
      h('img', { class: 'logo', src: 'icons/icon-192.png', alt: '' }),
      h('div', { class: 'ttl' }, h('small', null, 'Gym Masterclass'), h('h1', null, 'Choisis ton agrès')),
      search),
    h('nav', { class: 'band tiles', id: 'tiles', 'aria-label': 'Agrès' }, HOME_GROUPS.map((g) =>
      h('section', { class: `tgroup tg-${g.key}` },
        h('h2', { class: 'tgtitle' }, g.title),
        h('div', { class: 'trow' }, g.items.map((k, j) => {
          const i = (g.key === 'agres' ? 0 : 5) + j;
          const n = count(k);
          // Grande tuile en dégradé : la gymnaste sur son agrès (img/agres/), le nom et le nombre.
          return h('a', { class: `tile agres-${k}`, href: `#/a/${k}`, style: `--i:${i}` },
            h('img', { class: 'ill', src: `img/agres/${k}.png`, alt: '' }),
            h('span', { class: 'tt' }, h('b', null, AGRES[k].label),
              h('small', null, `${n} ${g.key === 'agres' ? 'mouvement' : 'exercice'}${n > 1 ? 's' : ''}`)));
        }))))));
}

// Hauteur des tuiles : elles remplissent l'écran entre le titre et le bas de page.
function fitTiles() {
  const t = document.getElementById('tiles');
  if (!t) return;
  const top = t.getBoundingClientRect().top + window.scrollY;
  const foot = (document.getElementById('foot')?.offsetHeight || 60) + 12;
  t.style.height = Math.max(440, Math.round(window.innerHeight - top - foot)) + 'px';
}
const fitLater = () => requestAnimationFrame(fitTiles);

// ===================================================================
// 1b. LISTE : un agrès (ou une recherche), filtres de difficulté, thèmes, cartes
// ===================================================================

async function viewList(agres, query) {
  // Nouvel agrès ou nouvelle recherche : on repart de « Tous ».
  const key = agres || 'r:' + query;
  if (state.listKey !== key) { state.listKey = key; state.niveau = 0; state.theme = 'tous'; state.q = ''; }

  const every = await db.getAll('elements');
  const all = agres ? sortEls(every.filter((el) => el.agres === agres)) : searchEls(every, query);
  const themes = agres ? THEMES[agres] || [] : [];
  const card = cardMaker(!agres);

  // Boutons de difficulté : « Tous », puis seulement les niveaux présents dans cet agrès.
  const levels = [0, ...[1, 2, 3, 4, 5].filter((n) => all.some((el) => diff(el.niveau) === n))];
  if (!levels.includes(state.niveau)) state.niveau = 0;
  const chips = levels.map((n) => {
    const b = h('button', { class: 'chip', type: 'button', onclick: () => { state.niveau = n; update(); } },
      n ? [dots(n), h('small', null, NIVEAUX[n])] : 'Tous');
    b.dataset.n = n;
    return b;
  });

  // Rangée des thèmes. « Sans thème » seulement pour l'entraîneur.
  const matchTheme = (el, k) => k === 'tous' ||
    (k === '__sans' ? !(el.themes || []).some((t) => themes.includes(t)) : (el.themes || []).includes(k));
  const themeItems = themes.length ? [['tous', 'Tous les thèmes'], ...themes.map((t) => [t, t])] : [];
  if (themes.length && state.coach && all.some((el) => matchTheme(el, '__sans'))) themeItems.push(['__sans', 'Sans thème']);
  if (!themeItems.some(([k]) => k === state.theme)) state.theme = 'tous';
  const themeBtns = themeItems.map(([k, label]) => {
    const b = h('button', { class: 'theme', type: 'button', onclick: () => { state.theme = k; update(); } }, label, h('span', { class: 'tcount' }));
    b.dataset.key = k;
    return b;
  });

  const grid = h('div', { class: 'grid' });
  const empty = h('div', { class: 'empty', hidden: true });

  // Deux façons de voir : les cartes, ou le « parcours » du plus facile au plus difficile.
  const vueBtns = agres ? [['cartes', 'Cartes'], ['parcours', 'Parcours']].map(([k, label]) => {
    const b = h('button', { type: 'button', class: 'vue', onclick: () => { state.vue = k; localStorage.setItem('gm-vue', k); update(); } }, label);
    b.dataset.k = k;
    return b;
  }) : [];
  if (!state.vue) state.vue = localStorage.getItem('gm-vue') === 'parcours' ? 'parcours' : 'cartes';

  function update() {
    for (const b of chips) {
      const on = Number(b.dataset.n) === state.niveau;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on);
    }
    // Recherche dans cet agrès (sans tenir compte des accents ni des majuscules).
    const found = searchEls(all, state.q || '');
    const base = found.filter((el) => !state.niveau || diff(el.niveau) === state.niveau);
    for (const b of themeBtns) {
      b.classList.toggle('on', b.dataset.key === state.theme);
      b.querySelector('.tcount').textContent = base.filter((el) => matchTheme(el, b.dataset.key)).length;
    }
    const list = base.filter((el) => matchTheme(el, state.theme));
    const asPath = agres && state.vue === 'parcours';
    for (const b of vueBtns) { const on = (b.dataset.k === 'parcours') === asPath; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
    grid.className = asPath ? 'pathwrap' : 'grid';
    if (asPath) grid.replaceChildren(...(list.length ? [parcours(list)] : []));
    else grid.replaceChildren(...list.map((el, i) => { const c = card(el); c.style.setProperty('--i', Math.min(i, 12)); return c; }));
    empty.hidden = list.length > 0;
    empty.textContent = !all.length
      ? (agres ? 'Pas encore de mouvement ici.' : 'Aucun mouvement trouvé. Touche « Agrès » pour revenir.')
      : !found.length ? `Aucun mouvement « ${state.q.trim()} » ici.`
        : 'Pas de mouvement ici. Choisis un autre niveau ou un autre thème.';
  }
  update();

  // Barre de recherche de l'agrès : la liste se filtre pendant qu'on tape.
  const search = agres ? h('input', {
    class: 'search lsearch', type: 'search', value: state.q || '',
    placeholder: `Chercher (${AGRES[agres].label.toLowerCase()})…`, 'aria-label': `Chercher un mouvement : ${AGRES[agres].long}`,
    autocomplete: 'off', autocorrect: 'off', enterkeyhint: 'search',
    oninput: (e) => { state.q = e.target.value; update(); },
    onkeydown: (e) => { if (e.key === 'Enter') e.target.blur(); },
  }) : null;
  const title = agres
    ? h('div', { class: 'ltitle' }, h('h2', null, icon(agres, 'ico'), h('span', null, AGRES[agres].long)),
      h('small', null, `${all.length} ${HOME_GROUPS[0].items.includes(agres) ? 'mouvement' : 'exercice'}${all.length > 1 ? 's' : ''}`))
    : h('h2', null, h('span', null, `Recherche : « ${query} »`));
  return h('section', { class: `list agres-${agres || 'tous'}` },
    h('div', { class: 'lbar' + (agres ? ' hero' : ''), 'data-agres': agres || null },
      agres ? h('span', { class: 'lill' }, h('img', { src: `img/agres/anim/${agres}-a.png`, alt: '' }), h('img', { class: 'g', src: `img/agres/anim/${agres}-g.png`, alt: '' })) : null,
      h('a', { class: 'bigback', href: '#/' }, '◀ Agrès'), title, search),
    h('div', { class: 'band', style: 'padding-top:4px' },
      h('div', { class: 'chips', role: 'group', 'aria-label': 'Difficulté', style: `--n:${chips.length}` }, chips),
      themeBtns.length ? h('div', { class: 'themes', role: 'group', 'aria-label': 'Thèmes' }, themeBtns) : null,
      vueBtns.length ? h('div', { class: 'vues', role: 'group', 'aria-label': 'Affichage' }, vueBtns) : null,
      grid, empty));
}

// Parcours : les mouvements en pierres de couleur, du plus facile au plus difficile,
// reliées par un chemin qui serpente. Un drapeau marque le début de chaque niveau.
function parcours(list) {
  const items = [...list].sort((a, b) => diff(a.niveau) - diff(b.niveau)); // tri stable : l'ordre habituel reste dans chaque niveau
  const STEP = 172, FLAG = 80, R = 58;
  const kids = [];
  const pts = [];
  let y = 10, lvl = 0;
  items.forEach((el, i) => {
    const d = diff(el.niveau);
    if (d !== lvl) {
      lvl = d;
      kids.push(h('div', { class: `pflag n${d}`, style: `top:${y}px` }, dots(d), NIVEAUX[d]));
      y += FLAG;
    }
    const x = 50 + 27 * Math.sin(i * 1.15);
    pts.push([x, y + R]);
    kids.push(h('a', { class: `stone n${d}`, href: `#/el/${encodeURIComponent(el.id)}`, style: `left:${x.toFixed(1)}%;top:${y}px;--i:${Math.min(i, 12)}` },
      h('span', { class: 'disc' }, fig(el)), h('b', null, el.nom)));
    y += STEP;
  });
  // Le chemin passe par le centre de chaque pierre (courbes douces).
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    const m = (y1 - y0) / 2;
    d += `C${x0} ${y0 + m} ${x1} ${y1 - m} ${x1} ${y1}`;
  }
  const svg = h('span', { class: 'proad', 'aria-hidden': 'true' });
  svg.innerHTML = `<svg viewBox="0 0 100 ${y}" preserveAspectRatio="none"><path d="${d}" class="pr1"/><path d="${d}" class="pr2"/></svg>`;
  return h('div', { class: 'path', style: `height:${y}px` }, svg, ...kids);
}

// Petite pluie de confettis (1,5 s) quand tous les critères sont cochés.
function confetti(from) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const r = from.getBoundingClientRect();
  const cols = ['#2fb344', '#fcc419', '#fd7e14', '#e2467e', '#7c4dff', '#2f7bf0', '#0fa3a3'];
  const box = h('div', { class: 'confetti', 'aria-hidden': 'true' });
  for (let i = 0; i < 36; i++) {
    const a = (Math.random() - .5) * Math.PI * 1.1 - Math.PI / 2; // vers le haut, en éventail
    const v = 160 + Math.random() * 200;
    box.append(h('i', { style: `left:${r.left + r.width * (.2 + Math.random() * .6)}px;top:${r.top + 10}px;background:${cols[i % cols.length]};`
      + `--x:${Math.cos(a) * v}px;--y:${Math.sin(a) * v}px;--r:${Math.round(Math.random() * 720 - 360)}deg;animation-delay:${Math.random() * 80}ms` }));
  }
  document.body.append(box);
  setTimeout(() => box.remove(), 1700);
}

// ===================================================================
// 2. FICHE D'UN ÉLÉMENT
// ===================================================================

async function viewElement(id) {
  const el = await db.get('elements', id);
  if (!el) return h('div', { class: 'band' }, h('div', { class: 'empty' }, 'Cet élément n\'existe plus.'), h('p', null, h('a', { class: 'btn', href: '#/' }, '◀ Agrès')));

  const medias = (await Promise.all((el.media || []).map((m) => db.get('media', m)))).filter(Boolean);
  const proches = mouvementsProches(el, await db.getAll('elements'));

  // --- Galerie : grande zone + bande de miniatures
  const viewer = h('div', { class: 'viewer' });
  const strip = h('div', { class: 'mthumbs' });
  let player = null;
  cleanups.push(() => player?.destroy());

  async function show(i) {
    player?.destroy();
    player = null;
    const m = medias[i];
    const url = objURL(m.blob);
    if (m.kind === 'video') {
      const t = await db.get('thumbs', m.id);
      player = createPlayer(url, t ? objURL(t.blob) : null);
      viewer.replaceChildren(player.el);
    } else {
      viewer.replaceChildren(h('img', { class: 'photo', src: url, alt: el.nom, onclick: () => zoom(url) }));
    }
    [...strip.children].forEach((c, j) => c.classList.toggle('on', j === i));
  }

  let mediaBox;
  if (medias.length) {
    for (const [i, m] of medias.entries()) {
      const b = h('button', { type: 'button', 'aria-label': `Média ${i + 1}`, onclick: () => show(i) }, ui(m.kind === 'video' ? 'film' : 'image'));
      db.get('thumbs', m.id).then((t) => {
        if (t) b.replaceChildren(h('img', { src: objURL(t.blob), alt: '' }), m.kind === 'video' ? h('span', { class: 'play' }, '▶') : null);
      });
      strip.append(b);
    }
    show(0);
    mediaBox = h('div', { class: 'media' }, viewer, medias.length > 1 ? strip : null);
  } else {
    // Pas encore de vidéo : le dessin du mouvement en grand, sur une « scène » éclairée.
    mediaBox = h('div', { class: 'media' }, h('div', { class: 'nomedia' },
      h('div', { class: 'stage' }, fig(el)),
      h('p', { class: 'soon' }, ui('film'), 'Vidéo bientôt ajoutée par ton entraîneur')));
  }

  // --- « Ce que je dois réussir » : l'élève coche lui-même (rien n'est enregistré)
  const bravo = h('p', { class: 'bravo', hidden: true, role: 'status' }, ui('star'), 'Bravo, tous les critères sont réussis !');
  const crit = h('ul', { class: 'crit' }, (el.criteres || []).map((c) => h('li', null,
    h('button', { type: 'button', 'aria-pressed': 'false', onclick: (e) => {
      const b = e.currentTarget;
      const on = !b.classList.contains('ok');
      b.classList.toggle('ok', on);
      b.setAttribute('aria-pressed', on);
      b.querySelector('.tick').textContent = on ? '✓' : '';
      const btns = [...crit.querySelectorAll('button')];
      const all = btns.every((x) => x.classList.contains('ok'));
      bravo.hidden = !all;
      if (all) { bravo.classList.remove('pop'); void bravo.offsetWidth; bravo.classList.add('pop'); confetti(bravo); }
    } }, h('span', { class: 'tick' }), h('span', null, c)))));

  // --- Encadré « Vidéos Gymneo » (en haut à droite). Visible par tous s'il y a des liens ;
  // l'entraîneur le voit aussi vide, pour penser à en ajouter.
  const gl = (el.liensGymneo || []).filter((l) => /^https:\/\//.test(l.url || ''));
  const gymneo = gl.length || state.coach ? h('section', { class: 'box bgym' },
    h('h3', null, h('span', { class: 'n' }, '▶'), 'Vidéos Gymneo'),
    navigator.onLine
      ? h('p', { class: 'hint gwarn' }, ui('globe'), 'Ouvre la formation sur Gymneo : il faut internet et un compte Gymneo.')
      : h('p', { class: 'hint gwarn off' }, ui('offline'), 'Pas d\'internet en ce moment : ces vidéos ne s\'ouvriront pas.'),
    h('div', { class: 'glinks' }, gl.length
      ? gl.map((l) => h('a', { href: l.url, target: '_blank', rel: 'noopener noreferrer' }, l.titre || 'Voir sur Gymneo'))
      : h('p', { class: 'none' }, 'Pas encore de vidéo Gymneo. Ajoute un lien avec « Modifier ».'))) : null;

  // Encadré avec sa pastille d'icône (couleur propre à chaque encadré).
  const box = (cls, n, title, ...content) => h('section', { class: 'box ' + cls }, h('h3', null, n ? h('span', { class: 'n' }, n) : null, title), ...content);

  // En-tête : grand bandeau en dégradé de l'agrès, la gymnaste en filigrane ;
  // la vidéo et les encadrés viennent se poser sur son bord.
  const ag = AGRES[el.agres];
  return h('div', { class: `element agres-${el.agres}` },
    h('header', { class: 'shead' },
      ag ? h('img', { class: 'sill', src: `img/agres/${el.agres}.png`, alt: '' }) : null,
      h('div', { class: 'stop' },
        h('a', { class: 'bigback', href: ag ? `#/a/${el.agres}` : '#/' }, '◀ ' + (ag ? ag.label : 'Retour')),
        state.coach
          ? h('a', { class: 'hbtn', href: `#/edit/${encodeURIComponent(el.id)}` }, ui('pencil'), 'Modifier')
          : h('button', { class: 'hbtn', type: 'button', onclick: onCoachButton }, 'Entraîneur')),
      h('div', { class: 'stitle' },
        ag ? h('span', { class: 'sag' }, icon(el.agres, 'ico'), ag.long) : null,
        h('h2', null, el.nom),
        h('span', { class: 'sdiff' }, dots(el.niveau), NIVEAUX[diff(el.niveau)]))),
    h('div', { class: 'sgrid' },
      h('div', null,
        mediaBox,
        el.description ? h('section', { class: 'box sdesc' }, h('p', { class: 'desc' }, el.description),
          el.officiel && !/^Nom officiel FIG/.test(el.description) ? h('p', { class: 'offi' }, 'Nom officiel FIG : ' + el.officiel) : null) : null,
        proches.length ? box('bsim', ui('link'), 'Mouvements proches',
          h('div', { class: 'sims' }, proches.map((o) => h('a', { class: `sim agres-${o.agres}`, href: `#/el/${encodeURIComponent(o.id)}` },
            h('span', { class: 'sfig' }, fig(o)),
            h('span', { class: 'stxt' },
              h('b', null, o.nom),
              h('span', { class: 'smeta' }, dots(o.niveau), o.agres !== el.agres ? h('span', { class: 'sag2' }, AGRES[o.agres]?.label) : null)),
            h('span', { class: 'sgo', 'aria-hidden': 'true' }, '›'))))) : null),
      h('div', null,
        gymneo,
        el.criteres?.length ? box('bcrit', '✓', 'Ce que je dois réussir', crit, bravo) : null,
        el.progression?.length ? box('bprog', '↗', 'Mes étapes pour y arriver',
          h('ol', { class: 'prog' }, el.progression.map((p) => h('li', null, p)))) : null,
        el.erreurs?.length ? box('berr', '!', 'Attention aux erreurs',
          h('ul', { class: 'err' }, el.erreurs.map((p) => h('li', null, p)))) : null,
        el.securite ? box('safe', ui('shield'), 'Sécurité', h('p', { style: 'margin:0' }, el.securite)) : null)));
}

// ===================================================================
// Mouvements proches : variantes d'un même mouvement, repérées d'après
// le début du nom (« Roulade avant », « Roulade avant sur l'épaule »…).
// Calculé à chaque ouverture : suit les noms modifiés par l'entraîneur.
// ===================================================================
const MOTS_VIDES = new Set(['de', 'du', 'des', 'la', 'le', 'les', 'l', 'a', 'au', 'aux', 'et', 'ou', 'en', 'sur', 'un', 'une', 'avec', 'd']);
// Mots trop généraux pour suffire seuls (« Saut … », « Sortie … »).
const MOTS_GENERAUX = new Set(['saut', 'sauts', 'sortie', 'entree', 'tour', 'tours', 'elan', 'chute', 'grand', 'marche', 'marches',
  'montee', 'montees', 'position', 'equilibre', 'etirement', 'demi', 'jeu', 'course']);
function motsCles(nom) {
  const m = (nom || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/\([^)]*\)/g, ' ').replace(/[’']/g, ' ').replace(/[–—,.:;!?]/g, ' ').split(/\s+/).filter(Boolean);
  const out = [];
  for (let i = 0; i < m.length; i++) {
    const w = m[i];
    // « ½ tour », « 1/1 vrille » : les rotations ne font pas le mouvement.
    if (/^[\d½¼¾/]+$/.test(w) || /^\d/.test(w)) { if (/^(tour|tours|vrille|vrilles)$/.test(m[i + 1] || '')) i++; continue; }
    if (!MOTS_VIDES.has(w)) out.push(w);
  }
  return out;
}
function mouvementsProches(el, tous, max = 8) {
  const a = motsCles(el.nom);
  if (!a.length) return [];
  const res = [];
  for (const o of tous) {
    if (o.id === el.id) continue;
    const b = motsCles(o.nom);
    let n = 0;
    while (n < a.length && n < b.length && a[n] === b[n]) n++;
    const meme = o.agres === el.agres;
    // Autre agrès : seulement si le nom est vraiment le même mouvement.
    const ok = meme ? n >= 2 || (n === 1 && !MOTS_GENERAUX.has(a[0]))
      : n >= 2 || (n === a.length && n === b.length && !MOTS_GENERAUX.has(a[0]));
    if (ok) res.push({ o, n, meme });
  }
  res.sort((x, y) => y.n - x.n || (y.meme - x.meme) || diff(x.o.niveau) - diff(y.o.niveau) || x.o.nom.localeCompare(y.o.nom, 'fr'));
  // Pas deux fois le même nom (ni celui de la fiche ouverte) au même agrès.
  const vus = new Set([el.agres + '|' + el.nom.toLowerCase()]);
  return res.filter(({ o }) => { const k = o.agres + '|' + o.nom.toLowerCase(); if (vus.has(k)) return false; vus.add(k); return true; })
    .slice(0, max).map((r) => r.o)
    // Affichage : les plus courants d'abord, puis du plus facile au plus difficile.
    .sort((x, y) => Math.min(rang(x), 999) - Math.min(rang(y), 999) || diff(x.niveau) - diff(y.niveau) || x.nom.localeCompare(y.nom, 'fr'));
}

// Photo en plein écran ; on touche pour fermer.
function zoom(url) {
  const o = h('div', { class: 'zoom', onclick: () => o.remove() }, h('img', { src: url, alt: '' }), h('span', { class: 'close' }, '✕'));
  document.body.append(o);
  cleanups.push(() => o.remove());
}

// ===================================================================
// 3. MODE ENTRAÎNEUR : code à 4-6 chiffres
// ===================================================================

// Empreinte du code (on ne stocke jamais le code lui-même).
async function hashPin(pin, salt) {
  const data = new TextEncoder().encode(salt + ':' + pin);
  if (crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', data);
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Secours si la page n'est pas en HTTPS (test local) : empreinte simple.
  let x = 2166136261;
  for (const b of data) x = Math.imul(x ^ b, 16777619) >>> 0;
  return 'f' + x.toString(16);
}

// Clavier numérique en grand. Renvoie le code tapé, ou null si "Annuler".
function pinPad(title, message = '') {
  return new Promise((resolve) => {
    let code = '';
    const dots = h('div', { class: 'dots' });
    const msg = h('p', { class: 'pinmsg' }, message);
    const okBtn = h('button', { class: 'key ok', type: 'button', disabled: true, onclick: () => finish(code) }, 'OK');
    const draw = () => {
      dots.replaceChildren(...Array.from({ length: 6 }, (_, i) => h('span', { class: i < code.length ? 'on' : '' })));
      okBtn.disabled = code.length < 4;
    };
    const press = (d) => { if (code.length < 6) { code += d; draw(); } };
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => h('button', { class: 'key', type: 'button', onclick: () => press(d) }, d));
    keys.push(h('button', { class: 'key', type: 'button', 'aria-label': 'Effacer', onclick: () => { code = code.slice(0, -1); draw(); } }, '⌫'));
    keys.push(h('button', { class: 'key', type: 'button', onclick: () => press('0') }, '0'));
    keys.push(okBtn);
    const overlay = h('div', { class: 'modal' },
      h('div', { class: 'pinbox' },
        h('h2', null, title), dots, msg,
        h('div', { class: 'keys' }, keys),
        h('button', { class: 'btn ghost', type: 'button', onclick: () => finish(null) }, 'Annuler')));
    function finish(v) { overlay.remove(); resolve(v); }
    draw();
    document.body.append(overlay);
  });
}

let failures = 0;
let lockedUntil = 0;

// Demande le code (ou le fait choisir la première fois). Renvoie true si c'est bon.
async function askPin() {
  const saved = await db.getSetting('pin');
  if (!saved) return choosePin('Choisis ton code entraîneur (4 à 6 chiffres)');

  if (Date.now() < lockedUntil) {
    toast(`Trop d'essais. Réessaie dans ${Math.ceil((lockedUntil - Date.now()) / 1000)} s.`);
    return false;
  }
  let message = '';
  for (;;) {
    const code = await pinPad('Code entraîneur', message);
    if (code == null) return false;
    if ((await hashPin(code, saved.salt)) === saved.hash) { failures = 0; return true; }
    failures++;
    if (failures >= 3) {
      lockedUntil = Date.now() + 30000 * (failures - 2); // 30 s, puis 60 s, 90 s…
      toast('Code incorrect. Attends un peu avant de réessayer.');
      return false;
    }
    message = 'Code incorrect';
  }
}

async function choosePin(title) {
  let message = '';
  for (;;) {
    const a = await pinPad(title, message);
    if (a == null) return false;
    const b = await pinPad('Retape le même code pour confirmer');
    if (b == null) return false;
    if (a !== b) { message = 'Les deux codes ne sont pas pareils. Recommence.'; continue; }
    const salt = newId('s');
    await db.setSetting('pin', { salt, hash: await hashPin(a, salt) });
    toast('Code enregistré ✔');
    return true;
  }
}

// ===================================================================
// ESPACE ENTRAÎNEUR
// ===================================================================

async function viewCoach() {
  const nbEls = (await db.getAllKeys('elements')).length;
  const nbMedia = (await db.getAllKeys('media')).length;

  // --- Stockage
  const storageInfo = h('div', { class: 'storage' }, 'Calcul…');
  (async () => {
    const est = await navigator.storage?.estimate?.();
    const persisted = await navigator.storage?.persisted?.();
    const pct = est?.quota ? Math.min(100, (est.usage / est.quota) * 100) : 0;
    storageInfo.replaceChildren(
      est ? h('p', null, `Utilisé : ${fmtBytes(est.usage)} — Disponible pour l'app : ${fmtBytes(est.quota - est.usage)}`) : h('p', null, 'Espace : information non disponible.'),
      est ? h('div', { class: 'meter' }, h('span', { style: `width:${pct.toFixed(1)}%` })) : null,
      h('p', null, persisted
        ? [ui('ok'), 'Stockage permanent accordé : l\'iPad ne doit pas effacer les données de lui-même.']
        : [ui('warn'), 'Stockage permanent pas encore accordé. Installe l\'app sur l\'écran d\'accueil, puis touche le bouton ci-dessous.']),
      persisted ? null : h('button', { class: 'btn', type: 'button', onclick: async () => {
        const ok = await navigator.storage?.persist?.();
        toast(ok ? 'Stockage permanent accordé ✔' : 'Refusé pour l\'instant (normal dans Safari : installe l\'app d\'abord).');
        render();
      } }, 'Demander le stockage permanent'),
      h('p', { class: 'muted' }, `${nbEls} éléments, ${nbMedia} médias.`));
  })();

  // --- Ressources entraîneur (liens web)
  const links = await db.getAll('links');
  const titre = h('input', { type: 'text', placeholder: 'Nom (ex. Formation Gymneo)', 'aria-label': 'Nom du lien' });
  const url = h('input', { type: 'url', placeholder: 'https://…', 'aria-label': 'Adresse du lien', autocapitalize: 'off' });
  const linkList = h('ul', { class: 'links' }, links.length ? links.map((l) =>
    h('li', null,
      h('a', { href: l.url, target: '_blank', rel: 'noopener noreferrer' }, ui('globe'), l.titre),
      h('button', { class: 'btn small danger', type: 'button', onclick: async () => {
        if (!confirm(`Supprimer le lien « ${l.titre} » ?`)) return;
        await db.del('links', l.id);
        render();
      } }, 'Supprimer'))) : h('li', { class: 'muted' }, 'Aucun lien pour l\'instant.'));

  // --- Sauvegarde / restauration
  const backupStatus = h('p', { class: 'muted' });
  const saveBtn = h('button', { class: 'btn primary', type: 'button', hidden: !state.backupFile, onclick: () => shareBackup() },
    state.backupFile ? [ui('save'), `Enregistrer le fichier (${fmtBytes(state.backupFile.size)})`] : '');
  const restoreInput = h('input', { type: 'file', class: 'hiddenfile', onchange: (e) => restoreBackup(e.target.files[0], backupStatus) });

  return h('div', { class: 'coach' },
    h('div', { class: 'el-head' },
      h('a', { class: 'btn back', href: '#/' }, '← Bibliothèque'),
      h('h1', null, 'Espace entraîneur'),
      h('button', { class: 'btn', type: 'button', onclick: lockCoach }, ui('lock'), 'Quitter')),

    h('section', { class: 'panel' },
      h('h2', null, 'Éléments'),
      h('p', null, 'Pour modifier une fiche, ouvre-la depuis la bibliothèque et touche « Modifier ».'),
      h('a', { class: 'btn primary', href: '#/edit/new' }, '＋ Nouvel élément')),

    h('section', { class: 'panel' },
      h('h2', null, ui('save'), 'Sauvegarde'),
      h('p', null, 'Fais une sauvegarde après chaque ajout de vidéos. Enregistre-la dans « Fichiers » (iCloud Drive ou « Sur mon iPad »). ',
        'Si l\'iPad est réinitialisé ou si les données sont effacées, c\'est la seule façon de tout récupérer.'),
      h('div', { class: 'row' },
        h('button', { class: 'btn', type: 'button', onclick: () => prepareBackup(backupStatus, saveBtn) }, '1. Préparer la sauvegarde'),
        saveBtn),
      h('div', { class: 'row' },
        h('label', { class: 'btn' }, ui('restore'), 'Restaurer une sauvegarde…', restoreInput)),
      backupStatus),

    h('section', { class: 'panel' },
      h('h2', null, ui('globe'), 'Ressources entraîneur'),
      h('p', { class: 'warn' }, navigator.onLine
        ? 'Ces liens ouvrent des sites web : ils demandent une connexion internet.'
        : '✈️ Pas de connexion en ce moment : ces liens ne s\'ouvriront pas.'),
      linkList,
      h('form', { class: 'row', onsubmit: async (e) => {
        e.preventDefault();
        const u = url.value.trim();
        if (!titre.value.trim() || !/^https?:\/\//i.test(u)) { toast('Mets un nom et une adresse qui commence par https://'); return; }
        await db.put('links', { id: newId('l'), titre: titre.value.trim(), url: u });
        render();
      } }, titre, url, h('button', { class: 'btn', type: 'submit' }, 'Ajouter'))),

    themeManager(),

    h('section', { class: 'panel' },
      h('h2', null, ui('box'), 'Stockage sur l\'iPad'),
      storageInfo),

    h('section', { class: 'panel' },
      h('h2', null, ui('key'), 'Code entraîneur'),
      h('button', { class: 'btn', type: 'button', onclick: () => choosePin('Nouveau code (4 à 6 chiffres)') }, 'Changer le code')));
}

// Gestion des thèmes de chaque agrès : ajouter, ordonner, supprimer.
// (Supprimer un thème le retire aussi des fiches qui l'utilisaient.)
let themeAgresChoice = 'barres';
function themeManager() {
  const box = h('section', { class: 'panel' });
  function draw() {
    const list = THEMES[themeAgresChoice];
    const input = h('input', { type: 'text', placeholder: 'Nouveau thème', 'aria-label': 'Nouveau thème' });
    const move = async (i, dir) => {
      const j = i + dir;
      [list[i], list[j]] = [list[j], list[i]];
      await saveThemes();
      draw();
    };
    box.replaceChildren(
      h('h2', null, ui('tag'), 'Thèmes'),
      h('div', { class: 'seg' }, AGRES_ORDER.map((k) =>
        h('button', { class: `btn small ${k === themeAgresChoice ? 'primary' : ''}`, type: 'button', onclick: () => { themeAgresChoice = k; draw(); } }, AGRES[k].label))),
      h('ul', { class: 'links' }, list.length ? list.map((t, i) => h('li', null,
        h('span', null, t),
        h('div', { class: 'mbtns' },
          h('button', { class: 'btn small', type: 'button', 'aria-label': 'Monter', disabled: i === 0, onclick: () => move(i, -1) }, '▲'),
          h('button', { class: 'btn small', type: 'button', 'aria-label': 'Descendre', disabled: i === list.length - 1, onclick: () => move(i, 1) }, '▼'),
          h('button', { class: 'btn small danger', type: 'button', onclick: async () => {
            if (!confirm(`Supprimer le thème « ${t} » ? Les exercices restent, ils perdent juste ce thème.`)) return;
            list.splice(i, 1);
            await saveThemes();
            const els = (await db.getAll('elements')).filter((el) => el.agres === themeAgresChoice && (el.themes || []).includes(t));
            for (const el of els) await db.updateElementFields(el.id, { themes: el.themes.filter((x) => x !== t) });
            draw();
          } }, ui('trash'))))) : h('li', { class: 'muted' }, 'Aucun thème : tous les exercices de cet agrès s\'affichent ensemble.')),
      h('form', { class: 'row', onsubmit: async (e) => {
        e.preventDefault();
        const name = input.value.trim();
        if (!name || list.includes(name)) return;
        list.push(name);
        await saveThemes();
        draw();
      } }, input, h('button', { class: 'btn', type: 'submit' }, 'Ajouter')),
      h('p', { class: 'muted' }, 'Pour ranger un exercice dans un thème : ouvre sa fiche, « Modifier », coche le ou les thèmes.'));
  }
  draw();
  return box;
}

// ===================================================================
// MODIFIER / CRÉER UNE FICHE
// ===================================================================

async function viewEdit(id) {
  const isNew = id === 'new';
  const el = isNew
    ? { nom: '', agres: AGRES[state.listKey] ? state.listKey : 'sol', niveau: 1,
      themes: AGRES[state.listKey] && state.theme !== 'tous' && state.theme !== '__sans' ? [state.theme] : [],
      description: '', criteres: [], progression: [], erreurs: [], securite: '', liensGymneo: [], media: [] }
    : await db.get('elements', id);
  if (!el) return h('p', { class: 'panel' }, 'Élément introuvable.');

  const f = {
    nom: h('input', { type: 'text', value: el.nom, required: true, 'aria-label': 'Nom' }),
    description: h('textarea', { rows: 2 }, el.description || ''),
    criteres: h('textarea', { rows: 4 }, (el.criteres || []).join('\n')),
    progression: h('textarea', { rows: 4 }, (el.progression || []).join('\n')),
    erreurs: h('textarea', { rows: 3 }, (el.erreurs || []).join('\n')),
    securite: h('textarea', { rows: 2 }, el.securite || ''),
    // Une ligne par lien : « titre | https://… »
    gymneo: h('textarea', { rows: 3, placeholder: 'La roue (formation) | https://www.gymneo.tv/…', autocapitalize: 'off' },
      (el.liensGymneo || []).map((l) => (l.titre ? l.titre + ' | ' : '') + l.url).join('\n')),
  };
  // Lit les lignes « titre | adresse » ; les lignes sans adresse https:// sont ignorées.
  const parseLinks = (s) => lines(s).map((l) => {
    const i = l.lastIndexOf('|');
    return { titre: i >= 0 ? l.slice(0, i).trim() : '', url: (i >= 0 ? l.slice(i + 1) : l).trim() };
  }).filter((l) => /^https:\/\/\S+$/.test(l.url));

  const radios = (name, options, current) => h('div', { class: 'seg' }, options.map(([val, label]) =>
    h('label', { class: `segopt ${name === 'agres' ? 'agres-' + val : ''}` },
      h('input', { type: 'radio', name, value: val, checked: String(val) === String(current) }), h('span', null, label))));

  const field = (label, input, hint) => h('label', { class: 'field' }, h('span', { class: 'flabel' }, label), input, hint ? h('small', { class: 'muted' }, hint) : null);
  const perLine = 'Un point par ligne.';

  // Cases à cocher des thèmes : elles changent quand on change d'agrès.
  const themeBox = h('div', { class: 'seg' });
  const drawThemes = (agres) => {
    const list = THEMES[agres] || [];
    themeBox.replaceChildren(...(list.length ? list.map((t) =>
      h('label', { class: 'segopt' },
        h('input', { type: 'checkbox', name: 'theme', value: t, checked: (el.themes || []).includes(t) }), h('span', null, t)))
      : [h('span', { class: 'muted' }, 'Aucun thème pour cet agrès (tu peux en créer dans l\'espace entraîneur).')]));
  };
  drawThemes(el.agres);

  const form = h('form', { class: 'editform', onchange: (e) => {
    if (e.target.name === 'agres') drawThemes(e.target.value);
  }, onsubmit: async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const fields = {
      nom: f.nom.value.trim(),
      agres: fd.get('agres'),
      niveau: Number(fd.get('niveau')),
      themes: fd.getAll('theme'),
      description: f.description.value.trim(),
      criteres: lines(f.criteres.value),
      progression: lines(f.progression.value),
      erreurs: lines(f.erreurs.value),
      securite: f.securite.value.trim(),
      liensGymneo: parseLinks(f.gymneo.value),
    };
    if (!fields.nom) { toast('Il faut un nom.'); return; }
    const ignored = lines(f.gymneo.value).length - fields.liensGymneo.length;
    const note = ignored > 0 ? ` (${ignored} lien(s) Gymneo ignoré(s) : l'adresse doit commencer par https://)` : '';
    if (isNew) {
      const all = await db.getAll('elements');
      const ordre = Math.max(0, ...all.filter((x) => x.agres === fields.agres).map((x) => x.ordre || 0)) + 1;
      const newIdValue = slug(fields.nom) + '-' + Math.random().toString(36).slice(2, 6);
      await db.put('elements', { id: newIdValue, ...fields, ordre, media: [], createdAt: Date.now(), updatedAt: Date.now() });
      toast('Fiche créée ✔ Tu peux maintenant ajouter des vidéos et des photos.' + note, 5000);
      location.hash = `#/edit/${encodeURIComponent(newIdValue)}`;
    } else {
      await db.updateElementFields(el.id, fields);
      toast('Enregistré ✔' + note, note ? 5000 : 2800);
      location.hash = `#/el/${encodeURIComponent(el.id)}`;
    }
  } },
    field('Nom', f.nom),
    h('div', { class: 'field' }, h('span', { class: 'flabel' }, 'Agrès'), radios('agres', AGRES_ORDER.map((k) => [k, AGRES[k].label]), el.agres)),
    h('div', { class: 'field' }, h('span', { class: 'flabel' }, 'Thèmes'), themeBox),
    h('div', { class: 'field' }, h('span', { class: 'flabel' }, 'Difficulté'), radios('niveau', [1, 2, 3, 4, 5].map((n) => [n, [dots(n), NIVEAUX[n]]]), diff(el.niveau))),
    field('Description', f.description),
    field('Ce que je dois réussir (critères)', f.criteres, perLine),
    field('Mes étapes pour y arriver (progression)', f.progression, perLine),
    field('Attention aux erreurs', f.erreurs, perLine),
    field('Sécurité', f.securite),
    field('Vidéos Gymneo', f.gymneo, 'Un lien par ligne : un titre, une barre verticale |, puis l\'adresse qui commence par https://. Affichés dans la fiche, dans l\'encadré « Vidéos Gymneo ».'),
    h('div', { class: 'row sticky' },
      h('button', { class: 'btn primary', type: 'submit' }, isNew ? 'Créer la fiche' : '✔ Enregistrer'),
      h('a', { class: 'btn ghost', href: isNew ? '#/coach' : `#/el/${encodeURIComponent(el.id)}` }, 'Annuler'),
      isNew ? null : h('button', { class: 'btn danger', type: 'button', onclick: async () => {
        if (!confirm(`Supprimer « ${el.nom} » et tous ses médias ? C'est définitif (sauf si tu as une sauvegarde).`)) return;
        await db.deleteElement(await db.get('elements', el.id));
        toast('Élément supprimé');
        location.hash = '#/';
      } }, ui('trash'), 'Supprimer l\'élément')));

  return h('div', { class: 'edit' },
    h('div', { class: 'el-head' },
      h('a', { class: 'btn back', href: isNew ? '#/coach' : `#/el/${encodeURIComponent(el.id)}` }, '← Retour'),
      h('h1', null, isNew ? 'Nouvel élément' : 'Modifier : ' + el.nom)),
    h('div', { class: 'edit-layout' },
      h('section', { class: 'panel' }, form),
      isNew
        ? h('section', { class: 'panel' }, h('h2', null, ui('film'), 'Vidéos et photos'), h('p', { class: 'muted' }, 'Crée d\'abord la fiche, puis tu pourras ajouter des médias.'))
        : await mediaEditor(el.id)));
}

// Liste des médias d'une fiche : ajout, ordre, suppression (enregistré tout de suite).
async function mediaEditor(elementId) {
  const box = h('section', { class: 'panel' });

  async function draw() {
    const el = await db.get('elements', elementId);
    const medias = (await Promise.all(el.media.map((m) => db.get('media', m)))).filter(Boolean);
    const status = h('p', { class: 'muted', role: 'status' });

    const input = h('input', {
      type: 'file', class: 'hiddenfile', multiple: true,
      accept: 'video/*,image/*,.mov,.mp4,.m4v,.heic,.heif,.jpg,.jpeg,.png',
      onchange: async (e) => { await importFiles([...e.target.files], status); draw(); },
    });

    const total = medias.reduce((s, m) => s + (m.size || 0), 0);
    const list = h('ul', { class: 'medialist' }, medias.map((m, i) => {
      const th = h('div', { class: 'mthumb' }, ui(m.kind === 'video' ? 'film' : 'image'));
      db.get('thumbs', m.id).then((t) => { if (t) th.replaceChildren(h('img', { src: objURL(t.blob), alt: '' })); });
      const move = async (dir) => {
        const ids = [...el.media];
        const j = i + dir;
        if (j < 0 || j >= ids.length) return;
        [ids[i], ids[j]] = [ids[j], ids[i]];
        const fresh = await db.get('elements', el.id);      // relit la fiche…
        fresh.media = ids;
        await db.put('elements', fresh);                    // …et enregistre le nouvel ordre
        draw();
      };
      return h('li', null, th,
        h('div', { class: 'minfo' },
          h('strong', null, m.name || (m.kind === 'video' ? 'Vidéo' : 'Photo')),
          h('span', { class: 'muted' }, [fmtBytes(m.size), m.duration ? `${Math.round(m.duration)} s` : null,
            m.width ? `${m.width}×${m.height}` : null].filter(Boolean).join(' · '))),
        h('div', { class: 'mbtns' },
          h('button', { class: 'btn small', type: 'button', 'aria-label': 'Monter', disabled: i === 0, onclick: () => move(-1) }, '▲'),
          h('button', { class: 'btn small', type: 'button', 'aria-label': 'Descendre', disabled: i === medias.length - 1, onclick: () => move(1) }, '▼'),
          h('button', { class: 'btn small danger', type: 'button', onclick: async () => {
            if (!confirm('Supprimer ce média ?')) return;
            await db.removeMedia(el.id, m.id);
            draw();
          } }, ui('trash'))));
    }));

    box.replaceChildren(
      h('h2', null, ui('film'), 'Vidéos et photos'),
      h('p', { class: 'muted' }, medias.length ? `${medias.length} média(s), ${fmtBytes(total)} au total. Le premier sert de miniature.` : 'Aucun média pour l\'instant.'),
      list,
      h('label', { class: 'btn primary' }, '＋ Ajouter depuis Photos ou Fichiers', input),
      h('p', { class: 'muted' }, 'Conseil : vidéos courtes (10 à 40 s), filmées en 1080p plutôt qu\'en 4K.'),
      status);
  }

  async function importFiles(files, status) {
    let n = 0;
    for (const file of files) {
      n++;
      const kind = kindOf(file);
      if (!kind) { toast(`« ${file.name} » : format non pris en charge.`); continue; }
      status.textContent = `Import ${n}/${files.length} : ${file.name} (${fmtBytes(file.size)})…`;
      const info = await analyze(file, kind);
      const id = newId('m');
      const type = typeOf(file);
      try {
        await db.addMedia(elementId, {
          id, elementId, kind, type, name: file.name, size: file.size,
          // On recopie le fichier dans un Blob "à nous", pour qu'il reste lisible sans l'original.
          blob: new Blob([file], { type }),
          width: info.width, height: info.height, duration: info.duration, createdAt: Date.now(),
        }, info.thumb ? { blob: info.thumb, kind } : null);
        if (!info.readable) toast(`« ${file.name} » est enregistré, mais ce format ne semble pas lisible sur cet appareil.`, 5000);
      } catch (err) {
        console.error(err);
        toast(err?.name === 'QuotaExceededError'
          ? 'Plus assez de place pour ce fichier.'
          : `Échec de l'import de « ${file.name} ».`, 5000);
      }
    }
    status.textContent = n ? 'Import terminé ✔ (pense à faire une sauvegarde)' : '';
  }

  await draw();
  return box;
}

// ===================================================================
// SAUVEGARDE ET RESTAURATION
// ===================================================================

// Étape 1 : fabriquer le fichier .tar (fiches + liens + médias + miniatures).
async function prepareBackup(status, saveBtn) {
  status.textContent = 'Préparation…';
  const [elements, links, media, thumbKeys] = await Promise.all([
    db.getAll('elements'), db.getAll('links'), db.getAll('media'), db.getAllKeys('thumbs')]);

  const entries = [];
  const mediaMeta = [];
  for (const m of media) {
    const { blob, ...meta } = m;
    const file = `media/${m.id}.${extOf(m.name) || (m.kind === 'video' ? 'mp4' : 'jpg')}`;
    mediaMeta.push({ ...meta, file });
    entries.push({ name: file, blob });
  }
  for (const k of thumbKeys) {
    const t = await db.get('thumbs', k);
    if (t) entries.push({ name: `thumbs/${k}.jpg`, blob: t.blob });
  }
  const thumbMeta = [];
  for (const k of thumbKeys) thumbMeta.push({ id: k, kind: (media.find((m) => m.id === k) || {}).kind });

  const library = { format: 'gymbiblio', version: 1, exportedAt: new Date().toISOString(), elements, links, themes: THEMES, media: mediaMeta, thumbs: thumbMeta };
  entries.unshift({ name: 'library.json', blob: new Blob([JSON.stringify(library, null, 1)], { type: 'application/json' }) });

  const tar = buildTar(entries);
  const date = new Date().toISOString().slice(0, 10);
  state.backupFile = new File([tar], `gym-masterclass-${date}.tar`, { type: 'application/x-tar' });
  status.textContent = `Sauvegarde prête : ${elements.length} éléments, ${media.length} médias, ${fmtBytes(state.backupFile.size)}. Touche « Enregistrer le fichier ».`;
  saveBtn.hidden = false;
  saveBtn.replaceChildren(ui('save'), `2. Enregistrer le fichier (${fmtBytes(state.backupFile.size)})`);
}

// Étape 2 : ouvrir le menu "Partager" de l'iPad -> "Enregistrer dans Fichiers".
// (Ce menu doit s'ouvrir directement après un toucher, d'où les deux boutons.)
async function shareBackup() {
  const file = state.backupFile;
  if (!file) return;
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: file.name });
      toast('Choisis « Enregistrer dans Fichiers » si ce n\'est pas déjà fait.');
    } catch (err) {
      if (err?.name !== 'AbortError') { console.error(err); downloadFile(file); }
    }
  } else {
    downloadFile(file);
  }
}

function downloadFile(file) {
  const a = h('a', { href: URL.createObjectURL(file), download: file.name });
  document.body.append(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 60000);
}

async function restoreBackup(file, status) {
  if (!file) return;
  try {
    status.textContent = 'Lecture de la sauvegarde…';
    const files = await readTar(file);
    const libBlob = files.get('library.json');
    if (!libBlob) throw new Error('Ce fichier n\'est pas une sauvegarde Gym Masterclass.');
    const lib = JSON.parse(await libBlob.text());
    if (lib.format !== 'gymbiblio') throw new Error('Ce fichier n\'est pas une sauvegarde Gym Masterclass.');
    const missing = lib.media.filter((m) => !files.has(m.file));
    if (missing.length) throw new Error(`Sauvegarde incomplète : ${missing.length} média(s) manquant(s).`);

    const current = (await db.getAllKeys('elements')).length;
    const when = new Date(lib.exportedAt).toLocaleString('fr-BE');
    if (!confirm(`Remplacer la bibliothèque actuelle (${current} éléments) par la sauvegarde du ${when} (${lib.elements.length} éléments, ${lib.media.length} médias) ?`)) {
      status.textContent = '';
      return;
    }

    await db.clearLibrary();
    await db.write(['elements', 'links'], (t) => {
      for (const el of lib.elements) t.objectStore('elements').put(el);
      for (const l of lib.links || []) t.objectStore('links').put(l);
    });
    let i = 0;
    for (const m of lib.media) {
      i++;
      status.textContent = `Restauration des médias ${i}/${lib.media.length}…`;
      const { file: path, ...meta } = m;
      // On lit le média puis on le range (un à la fois, pour ménager la mémoire de l'iPad).
      const blob = new Blob([await files.get(path).arrayBuffer()], { type: meta.type });
      await db.put('media', { ...meta, blob });
    }
    for (const t of lib.thumbs || []) {
      const b = files.get(`thumbs/${t.id}.jpg`);
      if (b) await db.put('thumbs', { blob: new Blob([await b.arrayBuffer()], { type: 'image/jpeg' }), kind: t.kind }, t.id);
    }
    if (lib.themes) {
      THEMES = lib.themes;
      for (const k of AGRES_ORDER) THEMES[k] = THEMES[k] || [];
      await saveThemes();
    }
    await db.setSetting('seeded', true);
    await db.setSetting('migr-trampo', true); // la sauvegarde fait foi : on ne déplace plus rien
    await db.setSetting('migr-seed-themes', true);
    await db.setSetting('migr-fig-ab', true);
    await db.setSetting('migr-fig-noms', true);
    await db.setSetting('migr-themes-v3', true);
    await db.setSetting('migr-prepa', true);
    await db.setSetting('migr-trampo-pack', true);
    await db.setSetting('migr-saut-pack', true);
    await db.setSetting('migr-souplesse', true);
    await db.setSetting('migr-souplesse-pack', true);
    await db.setSetting('migr-poutre-pack', true);
    for (const k of AGRES_ORDER) {
      for (const t of DEFAULT_THEMES[k]) if (!THEMES[k].includes(t)) THEMES[k].push(t);
    }
    await saveThemes();
    await migrateThemesGymneo(true); // une ancienne sauvegarde : on range comme sur Gymneo
    await completeSections(true); // une ancienne sauvegarde : on complète les sections vides
    await addGymneoLinks(); // une ancienne sauvegarde n'a pas encore les liens Gymneo
    await mergeRondade(true); // une ancienne sauvegarde a encore les deux fiches Rondade
    await applyNiveaux(true); // et peut-être les anciennes difficultés
    status.textContent = '';
    toast('Sauvegarde restaurée ✔', 4000);
    render();
    await db.setSetting('migr-thumbs-noir2', false); // une ancienne sauvegarde peut avoir des miniatures noires
    await db.setSetting('thumbs-noir-essais', {});
    fixDarkThumbs();
  } catch (err) {
    console.error(err);
    status.textContent = 'Erreur : ' + (err?.name === 'QuotaExceededError' ? 'Plus assez de place sur l\'iPad.' : err.message);
  }
}

init();
