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
