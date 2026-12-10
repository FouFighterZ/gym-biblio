// =====================================================================
// icons.js : pictogrammes des agrès, dessinés en SVG (aucun fichier image,
// donc rien à télécharger). La couleur suit le texte (currentColor).
// Sol, Poutre, Barres et Saut sont repris tels quels de la version en ligne ;
// Trampo, Préparation physique et Souplesse sont dessinés dans le même style
// (formes pleines, ombre au sol, faces plus claires en transparence).
// =====================================================================

const svg = (inner) => `<svg viewBox="0 0 64 64" fill="none" aria-hidden="true">${inner}</svg>`;
const shadow = '<ellipse cx="32" cy="57" rx="27" ry="2.6" fill="#000" opacity=".14"/>';

export const ICONS = {
  // Praticable vu en perspective
  sol: svg(`${shadow}<path d="M5 33 L24 20 H59 L40 33 Z" fill="currentColor"/><path d="M5 33 H40 V42 H5 Z" fill="currentColor" opacity=".72"/><path d="M40 33 L59 20 V29 L40 42 Z" fill="currentColor" opacity=".45"/><path d="M12.5 31.4 L25.8 22.2 H51.5 L38.2 31.4 Z" stroke="#000" stroke-opacity=".16" stroke-width="1.6" stroke-linejoin="round"/><path d="M16.7 33v9M28.3 33v9" stroke="#000" stroke-opacity=".16" stroke-width="1.6"/>`),
  // Poutre sur deux pieds
  poutre: svg(`${shadow}<path d="M17 26 L11.5 51 M47 26 L52.5 51" stroke="currentColor" stroke-width="4.5" stroke-linecap="round"/><path d="M14.5 39.5 H49.5" stroke="currentColor" stroke-width="3" stroke-linecap="round" opacity=".55"/><rect x="4" y="51" width="15" height="4.5" rx="2.25" fill="currentColor"/><rect x="45" y="51" width="15" height="4.5" rx="2.25" fill="currentColor"/><rect x="3" y="17" width="58" height="10" rx="5" fill="currentColor"/><rect x="6" y="23.5" width="52" height="3.5" rx="1.75" fill="#000" opacity=".13"/>`),
  // Barres asymétriques
  barres: svg(`${shadow}<g opacity=".55" stroke="currentColor" stroke-linecap="round"><path d="M24 30 H59" stroke-width="4"/><path d="M27.5 30 V54 M55.5 30 V54" stroke-width="3.5"/><path d="M23 54.5 H32 M51 54.5 H60" stroke-width="3.5"/></g><g stroke="currentColor" stroke-linecap="round"><path d="M5 13 H42" stroke-width="4.5"/><path d="M9 13 V54 M38 13 V54" stroke-width="4"/><path d="M4 54.5 H14 M33 54.5 H43" stroke-width="4"/></g><circle cx="23.5" cy="13" r="2" fill="#000" opacity=".15"/>`),
  // Tremplin et table de saut
  saut: svg(`${shadow}<path d="M3 54.5 L20 45.5 Q23 44 23 47.5 V54.5 Z" fill="currentColor" opacity=".8"/><path d="M33 40 H53 L57 54.5 H29 Z" fill="currentColor"/><path d="M38.5 27 H47.5 L49.5 40 H36.5 Z" fill="currentColor" opacity=".7"/><rect x="25" y="16" width="36" height="11" rx="5.5" fill="currentColor"/><rect x="28" y="23.5" width="30" height="3.5" rx="1.75" fill="#000" opacity=".13"/>`),
  // Trampoline : toile tendue sur son cadre, et la trajectoire d'un saut
  trampo: svg(`${shadow}<path d="M14 15 Q32 1 50 15" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-dasharray="1 6" opacity=".7"/><circle cx="32" cy="12" r="4.5" fill="currentColor"/><path d="M12 33 L8 54 M52 33 L56 54" stroke="currentColor" stroke-width="4.5" stroke-linecap="round"/><path d="M20 33 L22 54 M44 33 L42 54" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" opacity=".55"/><rect x="3" y="26" width="58" height="8" rx="4" fill="currentColor"/><path d="M10 29 H54" stroke="#000" stroke-opacity=".16" stroke-width="2" stroke-linecap="round"/>`),
  // Échauffements : une flamme
  echauffement: svg(`${shadow}<path d="M32 4 C35 15 47 21 47 36 A15 15 0 0 1 17 36 C17 27 22 23 25 16 C27 22 29 25 32 26 C33 19 31 11 32 4 Z" fill="currentColor"/><path d="M32 30 C34 35 40 38 40 44 A8 8 0 0 1 24 44 C24 40 27 37 28 33 C29 36 31 37 32 37 Z" fill="#000" opacity=".16"/>`),
  // Préparation physique : haltère
  prepa: svg(`${shadow}<rect x="14" y="31" width="36" height="5" rx="2.5" fill="currentColor" opacity=".7"/><rect x="9" y="18" width="9" height="31" rx="3" fill="currentColor"/><rect x="46" y="18" width="9" height="31" rx="3" fill="currentColor"/><rect x="3" y="23" width="6" height="21" rx="2.5" fill="currentColor" opacity=".72"/><rect x="55" y="23" width="6" height="21" rx="2.5" fill="currentColor" opacity=".72"/><path d="M11 21v25M48 21v25" stroke="#000" stroke-opacity=".13" stroke-width="2" stroke-linecap="round"/>`),
  // Souplesse : gymnaste en grand écart, bras levés
  souplesse: svg(`${shadow}<circle cx="32" cy="12" r="5.5" fill="currentColor"/><path d="M32 21 V40" stroke="currentColor" stroke-width="6" stroke-linecap="round"/><path d="M32 25 L19 13 M32 25 L45 13" stroke="currentColor" stroke-width="4" stroke-linecap="round" opacity=".72"/><path d="M32 41 L5 52 M32 41 L59 52" stroke="currentColor" stroke-width="5.5" stroke-linecap="round"/><path d="M5 55 H59" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" opacity=".45"/>`),
};

// ---------- Petites icônes de l'interface (remplacent les émojis) ----------
// Traits arrondis, couleur du texte : elles sont pareilles sur tous les appareils.
const ui = (inner, fill = false) => `<svg viewBox="0 0 24 24" fill="${fill ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
export const UI = {
  link: ui('<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/>'),
  lock: ui('<rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  save: ui('<path d="M5 4h11l3 3v12a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19z"/><path d="M8.5 4v4.5h6V4M8.5 20.5V14h7v6.5"/>'),
  restore: ui('<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1"/><path d="M3.5 4v5h5"/>'),
  globe: ui('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3z"/>'),
  offline: ui('<path d="M2.5 8.8A15 15 0 0 1 7 6.3M10.5 5.6A15 15 0 0 1 21.5 8.8M5.5 12.4a10 10 0 0 1 3.2-2M15 10.6a10 10 0 0 1 3.5 1.8M8.7 15.9a5 5 0 0 1 6.6 0M12 19.5h.01M3 3l18 18"/>'),
  pencil: ui('<path d="M4 20h4L19.5 8.5a2.8 2.8 0 0 0-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>'),
  film: ui('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9.2v5.6l4.8-2.8z" fill="currentColor"/>'),
  image: ui('<rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="M21 16l-5-4.5-9 7.5"/>'),
  star: ui('<path d="M12 3.2l2.7 5.5 6 .8-4.4 4.2 1.1 6L12 16.8l-5.4 2.9 1.1-6L3.3 9.5l6-.8z"/>', true),
  shield: ui('<path d="M12 3l8 3v6c0 4.8-3.4 8-8 9-4.6-1-8-4.2-8-9V6z"/><path d="M8.8 12.2l2.2 2.2 4.2-4.4"/>'),
  box: ui('<path d="M3.5 7.5L12 3.5l8.5 4v9L12 20.5l-8.5-4z"/><path d="M3.5 7.5L12 11.5l8.5-4M12 11.5v9"/>'),
  key: ui('<circle cx="8" cy="15.5" r="4.5"/><path d="M11.2 12.3L20 3.5M16.5 7l3 3"/>'),
  tag: ui('<path d="M3.5 12.5V4.5a1 1 0 0 1 1-1h8l8 8a1.5 1.5 0 0 1 0 2.1l-7 7a1.5 1.5 0 0 1-2.1 0z"/><circle cx="8" cy="8" r="1.5"/>'),
  trash: ui('<path d="M4 7h16M9.5 7V4.5h5V7M6 7l1 13h10l1-13M10 11v5M14 11v5"/>'),
  ok: ui('<circle cx="12" cy="12" r="9"/><path d="M8 12.3l2.8 2.8L16.2 9.5"/>'),
  warn: ui('<path d="M12 3.5l9.5 16.5h-19z"/><path d="M12 10v4.2M12 17.3h.01"/>'),
  error: ui('<circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/>'),
  play: ui('<path d="M7.5 4.5l12 7.5-12 7.5z"/>', true),
  pause: ui('<rect x="6" y="4.5" width="4" height="15" rx="1.2"/><rect x="14" y="4.5" width="4" height="15" rx="1.2"/>', true),
  prev: ui('<path d="M18.5 5l-9.5 7 9.5 7z"/><rect x="5" y="5" width="2.6" height="14" rx="1"/>', true),
  next: ui('<path d="M5.5 5l9.5 7-9.5 7z"/><rect x="16.4" y="5" width="2.6" height="14" rx="1"/>', true),
  loop: ui('<path d="M17 3l3.5 3.5L17 10"/><path d="M3.5 12V10a3.5 3.5 0 0 1 3.5-3.5h13.5M7 21l-3.5-3.5L7 14"/><path d="M20.5 12v2a3.5 3.5 0 0 1-3.5 3.5H3.5"/>'),
  full: ui('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
  exitfull: ui('<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>'),
};
