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
import { kindOf, typeOf, extOf, fmtBytes, analyze, newId } from './media.js';
import { ICONS } from './icons.js';

// ---------- Constantes ----------------------------------------------

// Les catégories (tuiles de l'accueil), dans l'ordre d'affichage.
// label = nom court (tuile), long = nom complet (page de l'agrès).
const AGRES = {
  saut: { label: 'Saut', long: 'Saut de cheval' },
  barres: { label: 'Barres', long: 'Barres asymétriques' },
  poutre: { label: 'Poutre', long: 'Poutre' },
  sol: { label: 'Sol', long: 'Sol' },
  trampo: { label: 'Trampo', long: 'Trampoline' },
  prepa: { label: 'Préparation physique', long: 'Préparation physique' },
  souplesse: { label: 'Souplesse et étirements', long: 'Souplesse et étirements' },
};
const AGRES_ORDER = Object.keys(AGRES);
// Difficulté de 1 à 5, montrée par un rond de couleur :
// bleu (le plus facile), vert, jaune, orange, rouge (le plus difficile).
const NIVEAUX = { 1: 'Très facile', 2: 'Facile', 3: 'Moyen', 4: 'Difficile', 5: 'Très difficile' };
const dot = (n, cls = '') => h('span', { class: `dot d${n} ${cls}`, role: 'img', 'aria-label': 'Difficulté : ' + (NIVEAUX[n] || '?') });

// Thèmes proposés au départ (modifiables dans l'espace entraîneur).
const DEFAULT_THEMES = {
  saut: ['Course', 'Plinth', 'Lune salto', 'Renversement avant sans salto', 'Tsukahara', 'Yurchenko'],
  barres: ['Changements de barres', 'Élans arrière', 'Élans avant', 'Entrée et prise d\'élan', 'Lâchers', 'Sorties'],
  poutre: ['Entrées', 'Préparation gymnique', 'Sauts', 'Tours et pirouettes', 'Équilibres',
    'Acrobaties arrière', 'Acrobaties avant', 'ATR et variantes', 'Sorties'],
  sol: ['Acrobaties arrière', 'Acrobaties avant', 'ATR et variantes', 'Éléments gymniques', 'Roulades',
    'Sauts gymniques', 'Pirouettes', 'Souplesse', 'Équilibres'],
  trampo: ['Chandelles et variantes', 'Chutes et retours', 'Ball out', 'Cody', 'Kaboom arrière', 'Kaboom avant'],
  // Préparation physique : un thème par groupe musculaire ciblé.
  prepa: ['Abdominaux', 'Dos', 'Bras et épaules', 'Cuisses et fessiers', 'Mollets et chevilles', 'Corps entier'],
  souplesse: ['Grands écarts', 'Arrière des jambes', 'Hanches et cuisses', 'Dos', 'Épaules', 'Poignets et chevilles'],
};
// Augmenter ce numéro quand on ajoute des thèmes par défaut : ils seront AJOUTÉS
// aux thèmes de l'iPad au prochain lancement (jamais rien d'effacé ni de renommé).
const THEMES_DEFAULTS_VERSION = 5;
// Anciens thèmes de la préparation physique (avant les groupes musculaires).
const OLD_PREPA_THEMES = ['Gainage', 'Souplesse', 'Renforcement', 'Équilibre', 'Coordination'];
let THEMES = DEFAULT_THEMES; // chargés depuis la base au démarrage

// État de l'interface (gardé en mémoire tant que l'app est ouverte).
const state = {
  theme: 'tous',    // thème choisi dans la page d'un agrès
  themeAgres: null, // agrès auquel ce thème appartient
  niveau: 0,
  q: '',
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

function sortEls(list) {
  return list.sort((a, b) =>
    AGRES_ORDER.indexOf(a.agres) - AGRES_ORDER.indexOf(b.agres) ||
    a.niveau - b.niveau || (a.ordre || 0) - (b.ordre || 0) || a.nom.localeCompare(b.nom, 'fr'));
}

function slug(s) {
  return fold(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'element';
}

const lines = (s) => s.split('\n').map((x) => x.trim()).filter(Boolean);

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

  // Demande à l'iPad de ne jamais effacer nos données (accordé surtout si l'app est installée).
  try { await navigator.storage?.persist?.(); } catch { /* pas grave */ }

  document.getElementById('coachBtn').addEventListener('click', onCoachButton);
  window.addEventListener('hashchange', render);
  window.addEventListener('online', updateOnline);
  window.addEventListener('offline', updateOnline);
  updateOnline();
  updateCoachUI();
  registerServiceWorker();
  render();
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

async function saveThemes() {
  await db.setSetting('themes', THEMES);
}

function updateOnline() {
  document.getElementById('offline').hidden = navigator.onLine;
}

function updateCoachUI() {
  document.getElementById('coachBtn').textContent = state.coach ? '🔓' : '🔒';
  document.getElementById('coachBadge').hidden = !state.coach;
  document.body.classList.toggle('is-coach', state.coach);
}

async function onCoachButton() {
  if (state.coach) {
    location.hash = '#/coach';
    return;
  }
  if (await askPin()) {
    state.coach = true;
    updateCoachUI();
    location.hash = '#/coach';
  }
}

function lockCoach() {
  state.coach = false;
  state.backupFile = null;
  updateCoachUI();
  location.hash = '#/';
}

// ---------- Service worker (fonctionnement hors ligne) --------------

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('sw.js').then((reg) => {
    // Une nouvelle version de l'app a été téléchargée : on propose de l'utiliser.
    reg.addEventListener('updatefound', () => {
      const nw = reg.installing;
      nw?.addEventListener('statechange', () => {
        if (nw.state === 'installed' && navigator.serviceWorker.controller) {
          const bar = document.getElementById('updateBar');
          bar.hidden = false;
          bar.onclick = () => nw.postMessage('skipWaiting'); // la nouvelle version prend la main…
        }
      });
    });
    // …et on recharge la page quand c'est fait.
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!reloaded && document.getElementById('updateBar').hidden === false) { reloaded = true; location.reload(); }
    });
  }).catch(() => { /* ex. ouverture en file:// : pas de hors-ligne, mais l'app marche */ });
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
  try {
    if (parts[0] === 'el' && parts[1]) view = await viewElement(parts[1]);
    else if (parts[0] === 'coach') view = state.coach ? await viewCoach() : await needCoach('#/coach');
    else if (parts[0] === 'edit' && parts[1]) view = state.coach ? await viewEdit(parts[1]) : await needCoach(location.hash);
    else if (parts[0] === 'a' && AGRES[parts[1]]) view = await viewAgres(parts[1]);
    else view = await viewHome();
  } catch (err) {
    console.error(err);
    view = h('div', { class: 'panel' }, h('h2', null, 'Oups…'), h('p', null, String(err.message || err)),
      h('a', { class: 'btn', href: '#/' }, 'Retour'));
  }
  if (token !== renderToken) return; // un autre écran a été demandé entre-temps
  const main = document.getElementById('main');
  main.replaceChildren(view);
  oldUrls.forEach((u) => URL.revokeObjectURL(u));
  window.scrollTo(0, 0);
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
  return h('p', { class: 'loading' }, '🔒');
}

// Une tuile d'agrès (pictogramme + nom). "small" = version compacte du bandeau.
function tile(k, { on = false, small = false } = {}) {
  const icon = h('span', { class: 'ticon' });
  icon.innerHTML = ICONS[k]; // dessin fixe défini dans icons.js
  return h('a', { class: `tile agres-${k}${on ? ' on' : ''}${small ? ' small' : ''}`, href: `#/a/${k}`, 'aria-current': on ? 'page' : null },
    icon, h('span', { class: 'tlabel' }, small ? AGRES[k].long : AGRES[k].label));
}

// Fabrique de cartes d'exercice (avec un petit cache de miniatures).
function cardMaker() {
  const thumbs = new Map();
  return function card(el) {
    const thumb = h('div', { class: 'thumb' });
    thumb.innerHTML = ICONS[el.agres] || '';
    const first = el.media?.[0];
    if (first) {
      const fill = (t) => {
        if (t) thumb.replaceChildren(h('img', { src: t.url, alt: '' }), t.kind === 'video' ? h('span', { class: 'play' }, '▶') : null);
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
      h('div', { class: 'card-body' },
        h('strong', { class: 'card-title' }, el.nom),
        h('span', { class: 'card-meta' },
          h('span', { class: 'chip' }, AGRES[el.agres]?.label),
          dot(el.niveau))));
  };
}

// Boutons de difficulté (Tous, puis les 5 ronds de couleur) ; onChange est appelé après un choix.
function levelButtons(onChange) {
  const btns = [0, 1, 2, 3, 4, 5].map((n) =>
    h('button', {
      class: 'lbtn', type: 'button', 'aria-label': n ? NIVEAUX[n] : 'Tous les niveaux',
      onclick: () => { state.niveau = n; onChange(); },
    }, n ? dot(n, 'big') : 'Tous'));
  const sync = () => btns.forEach((b, i) => b.classList.toggle('on', i === state.niveau));
  return { el: h('div', { class: 'levels' }, btns), sync };
}

function searchBox(onChange, placeholder = '🔍 Chercher…') {
  return h('input', {
    type: 'search', class: 'search', placeholder, value: state.q,
    autocomplete: 'off', autocorrect: 'off', 'aria-label': 'Chercher un élément',
    oninput: (e) => { state.q = e.target.value; onChange(); },
  });
}

// ===================================================================
// 1a. ACCUEIL : les grandes tuiles des agrès (+ recherche dans tout)
// ===================================================================

async function viewHome() {
  const all = sortEls(await db.getAll('elements'));
  const card = cardMaker();
  const tiles = h('div', { class: 'tiles' }, AGRES_ORDER.map((k) => tile(k)));
  const results = h('div', { class: 'grid' });
  const count = h('p', { class: 'count' });

  function update() {
    const q = fold(state.q.trim());
    tiles.hidden = !!q; // pendant une recherche, on montre les résultats à la place des tuiles
    const list = q ? all.filter((el) => fold(el.nom).includes(q)) : [];
    results.replaceChildren(...list.map(card));
    count.textContent = q && !list.length ? 'Aucun élément trouvé.' : '';
  }
  update();

  return h('div', { class: 'home' },
    h('div', { class: 'filters2' }, searchBox(update, '🔍 Chercher un élément…')),
    tiles, count, results);
}

// ===================================================================
// 1b. PAGE D'UN AGRÈS : bandeau des agrès, thèmes à gauche, exercices à droite
// ===================================================================

async function viewAgres(agres) {
  if (state.themeAgres !== agres) { state.theme = 'tous'; state.themeAgres = agres; }
  const all = sortEls((await db.getAll('elements')).filter((el) => el.agres === agres));
  const themes = THEMES[agres] || [];
  const card = cardMaker();

  const grid = h('div', { class: 'grid' });
  const count = h('p', { class: 'count' });
  const levels = levelButtons(update);

  // Liste des thèmes : "Tous", puis chaque thème. "Sans thème" seulement pour l'entraîneur.
  const themeItems = [['tous', 'Tous'], ...themes.map((t) => [t, t])];
  if (state.coach && all.some((el) => !(el.themes || []).some((t) => themes.includes(t)))) themeItems.push(['__sans', 'Sans thème']);
  const themeBtns = themeItems.map(([key, label]) => {
    const b = h('button', { class: 'theme', type: 'button', onclick: () => { state.theme = key; update(); } }, label, h('span', { class: 'tcount' }));
    b.dataset.key = key;
    return b;
  });
  if (!themeItems.some(([k]) => k === state.theme)) state.theme = 'tous';

  const matchTheme = (el, key) => key === 'tous' ||
    (key === '__sans' ? !(el.themes || []).some((t) => themes.includes(t)) : (el.themes || []).includes(key));

  function update() {
    levels.sync();
    const q = fold(state.q.trim());
    const base = all.filter((el) => (!state.niveau || el.niveau === state.niveau) && (!q || fold(el.nom).includes(q)));
    for (const b of themeBtns) {
      b.classList.toggle('on', b.dataset.key === state.theme);
      b.querySelector('.tcount').textContent = base.filter((el) => matchTheme(el, b.dataset.key)).length;
    }
    const list = base.filter((el) => matchTheme(el, state.theme));
    grid.replaceChildren(...list.map(card));
    count.textContent = list.length ? '' : 'Aucun exercice ici pour l\'instant.';
  }
  update();

  return h('div', { class: `agres-page agres-${agres}` },
    h('nav', { class: 'tilebar', 'aria-label': 'Agrès' }, AGRES_ORDER.map((k) => tile(k, { on: k === agres, small: true }))),
    h('div', { class: themes.length ? 'agres-layout' : 'agres-layout nothemes' },
      themes.length ? h('aside', { class: 'themes' }, h('h2', null, 'Thèmes'), themeBtns) : null,
      h('div', { class: 'agres-main' },
        h('div', { class: 'filters2' }, levels.el, searchBox(update)),
        count, grid)),
    state.coach ? h('a', { class: 'btn primary fab', href: '#/edit/new' }, '＋ Nouvel élément') : null);
}

// ===================================================================
// 2. FICHE D'UN ÉLÉMENT
// ===================================================================

async function viewElement(id) {
  const el = await db.get('elements', id);
  if (!el) return h('div', { class: 'panel' }, h('p', null, 'Cet élément n\'existe plus.'), h('a', { class: 'btn', href: '#/' }, '← Retour'));

  const medias = (await Promise.all((el.media || []).map((m) => db.get('media', m)))).filter(Boolean);

  // --- Galerie : grande zone + bande de miniatures
  const viewer = h('div', { class: 'viewer' });
  const strip = h('div', { class: 'strip' });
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

  if (medias.length) {
    for (const [i, m] of medias.entries()) {
      const b = h('button', { class: 'sthumb', type: 'button', 'aria-label': `Média ${i + 1}`, onclick: () => show(i) },
        h('span', { class: 'ph' }, m.kind === 'video' ? '🎬' : '🖼️'));
      db.get('thumbs', m.id).then((t) => {
        if (t) b.replaceChildren(h('img', { src: objURL(t.blob), alt: '' }), m.kind === 'video' ? h('span', { class: 'play' }, '▶') : null);
      });
      strip.append(b);
    }
    show(0);
  } else {
    viewer.append(h('div', { class: 'nomedia' }, h('span', null, '🎬'), h('p', null, 'Pas encore de vidéo')));
  }

  // --- "Ce que je dois réussir" : cases à cocher (non enregistrées)
  const bravo = h('div', { class: 'bravo', hidden: true, role: 'status' }, '🎉 Bravo ! Tu as tout réussi !');
  const boxes = [];
  const checklist = h('ul', { class: 'checklist' }, (el.criteres || []).map((c) => {
    const cb = h('input', { type: 'checkbox', onchange: () => {
      const all = boxes.every((b) => b.checked);
      bravo.hidden = !all;
      if (all) { bravo.classList.remove('pop'); void bravo.offsetWidth; bravo.classList.add('pop'); }
    } });
    boxes.push(cb);
    return h('li', null, h('label', { class: 'check' }, cb, h('span', { class: 'box', 'aria-hidden': 'true' }), h('span', null, c)));
  }));

  const section = (cls, title, ...content) => h('section', { class: 'sheet ' + cls }, h('h2', null, title), ...content);

  return h('div', { class: `element agres-${el.agres}` },
    h('div', { class: 'el-head' },
      h('a', { class: 'btn back', href: AGRES[el.agres] ? `#/a/${el.agres}` : '#/' }, '← Retour'),
      h('div', { class: 'el-title' },
        h('h1', null, el.nom),
        h('div', { class: 'card-meta' },
          h('span', { class: 'chip' }, AGRES[el.agres]?.long),
          (el.themes || []).map((t) => h('span', { class: 'chip soft' }, t)),
          dot(el.niveau, 'big'), h('span', { class: 'muted' }, NIVEAUX[el.niveau]))),
      state.coach ? h('a', { class: 'btn', href: `#/edit/${encodeURIComponent(el.id)}` }, '✏️ Modifier') : null),
    h('div', { class: 'el-layout' },
      h('div', { class: 'el-media' }, viewer, medias.length > 1 ? strip : null,
        el.description ? h('p', { class: 'desc' }, el.description) : null),
      h('div', { class: 'el-text' },
        el.criteres?.length ? section('s-criteres', '✅ Ce que je dois réussir', checklist, bravo) : null,
        el.progression?.length ? section('s-etapes', '🪜 Mes étapes pour y arriver',
          h('ol', { class: 'steps' }, el.progression.map((p) => h('li', null, p)))) : null,
        el.erreurs?.length ? section('s-erreurs', '⚠️ Attention aux erreurs',
          h('ul', { class: 'errs' }, el.erreurs.map((p) => h('li', null, p)))) : null,
        el.securite ? section('s-secu', '🛡️ Sécurité', h('p', null, el.securite)) : null)));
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
        ? '✅ Stockage permanent accordé : l\'iPad ne doit pas effacer les données de lui-même.'
        : '⚠️ Stockage permanent pas encore accordé. Installe l\'app sur l\'écran d\'accueil, puis touche le bouton ci-dessous.'),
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
      h('a', { href: l.url, target: '_blank', rel: 'noopener noreferrer' }, '🌐 ', l.titre),
      h('button', { class: 'btn small danger', type: 'button', onclick: async () => {
        if (!confirm(`Supprimer le lien « ${l.titre} » ?`)) return;
        await db.del('links', l.id);
        render();
      } }, 'Supprimer'))) : h('li', { class: 'muted' }, 'Aucun lien pour l\'instant.'));

  // --- Sauvegarde / restauration
  const backupStatus = h('p', { class: 'muted' });
  const saveBtn = h('button', { class: 'btn primary', type: 'button', hidden: !state.backupFile, onclick: () => shareBackup() },
    state.backupFile ? `💾 Enregistrer le fichier (${fmtBytes(state.backupFile.size)})` : '');
  const restoreInput = h('input', { type: 'file', class: 'hiddenfile', onchange: (e) => restoreBackup(e.target.files[0], backupStatus) });

  return h('div', { class: 'coach' },
    h('div', { class: 'el-head' },
      h('a', { class: 'btn back', href: '#/' }, '← Bibliothèque'),
      h('h1', null, 'Espace entraîneur'),
      h('button', { class: 'btn', type: 'button', onclick: lockCoach }, '🔒 Quitter')),

    h('section', { class: 'panel' },
      h('h2', null, 'Éléments'),
      h('p', null, 'Pour modifier une fiche, ouvre-la depuis la bibliothèque et touche « ✏️ Modifier ».'),
      h('a', { class: 'btn primary', href: '#/edit/new' }, '＋ Nouvel élément')),

    h('section', { class: 'panel' },
      h('h2', null, '💾 Sauvegarde'),
      h('p', null, 'Fais une sauvegarde après chaque ajout de vidéos. Enregistre-la dans « Fichiers » (iCloud Drive ou « Sur mon iPad »). ',
        'Si l\'iPad est réinitialisé ou si les données sont effacées, c\'est la seule façon de tout récupérer.'),
      h('div', { class: 'row' },
        h('button', { class: 'btn', type: 'button', onclick: () => prepareBackup(backupStatus, saveBtn) }, '1. Préparer la sauvegarde'),
        saveBtn),
      h('div', { class: 'row' },
        h('label', { class: 'btn' }, '♻️ Restaurer une sauvegarde…', restoreInput)),
      backupStatus),

    h('section', { class: 'panel' },
      h('h2', null, '🌐 Ressources entraîneur'),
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
      h('h2', null, '📦 Stockage sur l\'iPad'),
      storageInfo),

    h('section', { class: 'panel' },
      h('h2', null, '🔑 Code entraîneur'),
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
      h('h2', null, '🏷️ Thèmes'),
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
          } }, '🗑')))) : h('li', { class: 'muted' }, 'Aucun thème : tous les exercices de cet agrès s\'affichent ensemble.')),
      h('form', { class: 'row', onsubmit: async (e) => {
        e.preventDefault();
        const name = input.value.trim();
        if (!name || list.includes(name)) return;
        list.push(name);
        await saveThemes();
        draw();
      } }, input, h('button', { class: 'btn', type: 'submit' }, 'Ajouter')),
      h('p', { class: 'muted' }, 'Pour ranger un exercice dans un thème : ouvre sa fiche, « ✏️ Modifier », coche le ou les thèmes.'));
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
    ? { nom: '', agres: AGRES[state.themeAgres] ? state.themeAgres : 'sol', niveau: 1, themes: state.theme && state.theme !== 'tous' && state.theme !== '__sans' ? [state.theme] : [],
      description: '', criteres: [], progression: [], erreurs: [], securite: '', media: [] }
    : await db.get('elements', id);
  if (!el) return h('p', { class: 'panel' }, 'Élément introuvable.');

  const f = {
    nom: h('input', { type: 'text', value: el.nom, required: true, 'aria-label': 'Nom' }),
    description: h('textarea', { rows: 2 }, el.description || ''),
    criteres: h('textarea', { rows: 4 }, (el.criteres || []).join('\n')),
    progression: h('textarea', { rows: 4 }, (el.progression || []).join('\n')),
    erreurs: h('textarea', { rows: 3 }, (el.erreurs || []).join('\n')),
    securite: h('textarea', { rows: 2 }, el.securite || ''),
  };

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
    };
    if (!fields.nom) { toast('Il faut un nom.'); return; }
    if (isNew) {
      const all = await db.getAll('elements');
      const ordre = Math.max(0, ...all.filter((x) => x.agres === fields.agres).map((x) => x.ordre || 0)) + 1;
      const newIdValue = slug(fields.nom) + '-' + Math.random().toString(36).slice(2, 6);
      await db.put('elements', { id: newIdValue, ...fields, ordre, media: [], createdAt: Date.now(), updatedAt: Date.now() });
      toast('Fiche créée ✔ Tu peux maintenant ajouter des vidéos et des photos.', 4000);
      location.hash = `#/edit/${encodeURIComponent(newIdValue)}`;
    } else {
      await db.updateElementFields(el.id, fields);
      toast('Enregistré ✔');
      location.hash = `#/el/${encodeURIComponent(el.id)}`;
    }
  } },
    field('Nom', f.nom),
    h('div', { class: 'field' }, h('span', { class: 'flabel' }, 'Agrès'), radios('agres', AGRES_ORDER.map((k) => [k, AGRES[k].label]), el.agres)),
    h('div', { class: 'field' }, h('span', { class: 'flabel' }, 'Thèmes'), themeBox),
    h('div', { class: 'field' }, h('span', { class: 'flabel' }, 'Difficulté'), radios('niveau', [1, 2, 3, 4, 5].map((n) => [n, [dot(n), ' ' + NIVEAUX[n]]]), el.niveau)),
    field('Description', f.description),
    field('Ce que je dois réussir (critères)', f.criteres, perLine),
    field('Mes étapes pour y arriver (progression)', f.progression, perLine),
    field('Attention aux erreurs', f.erreurs, perLine),
    field('Sécurité', f.securite),
    h('div', { class: 'row sticky' },
      h('button', { class: 'btn primary', type: 'submit' }, isNew ? 'Créer la fiche' : '✔ Enregistrer'),
      h('a', { class: 'btn ghost', href: isNew ? '#/coach' : `#/el/${encodeURIComponent(el.id)}` }, 'Annuler'),
      isNew ? null : h('button', { class: 'btn danger', type: 'button', onclick: async () => {
        if (!confirm(`Supprimer « ${el.nom} » et tous ses médias ? C'est définitif (sauf si tu as une sauvegarde).`)) return;
        await db.deleteElement(await db.get('elements', el.id));
        toast('Élément supprimé');
        location.hash = '#/';
      } }, '🗑 Supprimer l\'élément')));

  return h('div', { class: 'edit' },
    h('div', { class: 'el-head' },
      h('a', { class: 'btn back', href: isNew ? '#/coach' : `#/el/${encodeURIComponent(el.id)}` }, '← Retour'),
      h('h1', null, isNew ? 'Nouvel élément' : 'Modifier : ' + el.nom)),
    h('div', { class: 'edit-layout' },
      h('section', { class: 'panel' }, form),
      isNew
        ? h('section', { class: 'panel' }, h('h2', null, '🎬 Vidéos et photos'), h('p', { class: 'muted' }, 'Crée d\'abord la fiche, puis tu pourras ajouter des médias.'))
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
      const th = h('div', { class: 'mthumb' }, m.kind === 'video' ? '🎬' : '🖼️');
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
          } }, '🗑')));
    }));

    box.replaceChildren(
      h('h2', null, '🎬 Vidéos et photos'),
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
  state.backupFile = new File([tar], `gym-biblio-${date}.tar`, { type: 'application/x-tar' });
  status.textContent = `Sauvegarde prête : ${elements.length} éléments, ${media.length} médias, ${fmtBytes(state.backupFile.size)}. Touche « Enregistrer le fichier ».`;
  saveBtn.hidden = false;
  saveBtn.textContent = `💾 2. Enregistrer le fichier (${fmtBytes(state.backupFile.size)})`;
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
    if (!libBlob) throw new Error('Ce fichier n\'est pas une sauvegarde Gym Biblio.');
    const lib = JSON.parse(await libBlob.text());
    if (lib.format !== 'gymbiblio') throw new Error('Ce fichier n\'est pas une sauvegarde Gym Biblio.');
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
    status.textContent = '';
    toast('Sauvegarde restaurée ✔', 4000);
    render();
  } catch (err) {
    console.error(err);
    status.textContent = '❌ ' + (err?.name === 'QuotaExceededError' ? 'Plus assez de place sur l\'iPad.' : err.message);
  }
}

init();
