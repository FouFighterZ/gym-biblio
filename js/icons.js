// =====================================================================
// icons.js : pictogrammes des agrès, dessinés en SVG (aucun fichier image,
// donc rien à télécharger). La couleur suit le texte (currentColor).
// =====================================================================

const svg = (inner) =>
  `<svg viewBox="0 0 100 64" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;

export const ICONS = {
  // Table de saut : plateau arrondi sur deux pieds
  saut: svg('<path d="M22 22c0-6 5-9 11-9h44c6 0 8 5 4 9l-4 4H26c-3 0-4-2-4-4z" fill="currentColor" stroke="none"/><path d="M36 30l-5 26M64 30l5 26"/>'),
  // Barres asymétriques vues de côté : deux montants, barre basse et barre haute
  barres: svg('<path d="M30 60V30M70 60V14M20 60h20M60 60h20"/><circle cx="30" cy="24" r="6" fill="currentColor" stroke="none"/><circle cx="70" cy="8" r="6" fill="currentColor" stroke="none"/>'),
  // Poutre : une longue barre sur deux pieds
  poutre: svg('<rect x="8" y="12" width="84" height="11" rx="4" fill="currentColor" stroke="none"/><path d="M22 27l-4 29M78 27l4 29"/>'),
  // Sol : praticable vu en perspective
  sol: svg('<path d="M50 12L92 34L50 56L8 34Z"/><path d="M50 23L71 34L50 45L29 34Z" stroke-width="3"/>'),
  // Trampoline : toile et pieds croisés
  trampo: svg('<path d="M8 24h84"/><path d="M20 28l18 26M38 28L20 54M62 28l18 26M80 28L62 54" stroke-width="4"/>'),
  // Préparation physique : haltère
  // Souplesse et étirements : gymnaste en grand écart, bras levés
  souplesse: svg('<circle cx="50" cy="9" r="6" fill="currentColor" stroke="none"/><path d="M50 19v27M50 24L36 12M50 24l14-12M8 54h84M50 46L30 54M50 46l20 8"/>'),
  prepa: svg('<path d="M30 32h40M10 25v14M90 25v14"/><rect x="17" y="15" width="11" height="34" rx="3" fill="currentColor" stroke="none"/><rect x="72" y="15" width="11" height="34" rx="3" fill="currentColor" stroke="none"/>'),
};
