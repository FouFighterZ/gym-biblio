// =====================================================================
// figures.js : une image pour chaque mouvement, dessinée par l'app.
//
// Un petit gymnaste en traits (vu de profil, tourné vers la droite) est posé
// dans la bonne position, sur son agrès (sol, poutre, barre, table, trampoline…),
// avec une flèche pour les rotations (roulades, saltos, tours à la barre) et
// un badge « ↻ ½ » pour les tours et les vrilles.
//
// Aucune image n'est téléchargée : tout est calculé ici, en SVG, et suit la
// couleur du texte (blanc sur la couleur de l'agrès). Une vidéo ou une photo
// ajoutée par l'entraîneur remplace ce dessin.
//
// Angles en degrés, pour chaque segment du corps : 0 = vers le haut,
// 90 = vers l'avant (droite), 180 = vers le bas, -90 = vers l'arrière (gauche).
// =====================================================================

const fold = (s) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// Longueurs des segments et épaisseurs des traits (image de 200 × 125).
const L = { t: 22, ua: 12, fa: 11, th: 17, sh: 17, ft: 5, neck: 3.5, head: 6.5 };
const W = { t: 9, ua: 5.5, fa: 5, th: 7, sh: 6.5, ft: 4 };
const VW = 200;
const VH = 125;
const FLOOR = 114;

const rad = (a) => (a * Math.PI) / 180;
const dir = (a) => [Math.sin(rad(a)), -Math.cos(rad(a))];
const step = (p, a, l) => { const d = dir(a); return [p[0] + d[0] * l, p[1] + d[1] * l]; };
const f1 = (x) => Math.round(x * 10) / 10;

// ---------- Les positions du corps ----------------------------------
// t = buste (de la hanche vers les épaules), hd = tête, aN/aF = bras proche/lointain
// [bras, avant-bras], lN/lF = jambe proche/lointaine [cuisse, tibia, pied],
// r = rotation de tout le corps, on = comment poser le corps (sol, air, mains, hanches).
const POSES = {
  stand: { t: 0, aN: [0], aF: [-8], lN: [180, 180, 90], lF: [182, 182, 90] },
  standSide: { t: 0, aN: [90], aF: [-90], lN: [180, 180, 90], lF: [182, 182, 90] },
  releve: { t: 0, aN: [90], aF: [-90], lN: [180, 180, 150], lF: [182, 182, 150] },
  walk: { t: 0, aN: [90], aF: [-90], lN: [162, 180, 150], lF: [198, 192, 150] },
  kneesHigh: { t: 0, aN: [90], aF: [-90], lN: [92, 180, 170], lF: [180, 180, 150] },
  passe: { t: 0, aN: [0], aF: [-6], lN: [80, 205, 200], lF: [180, 180, 150] },
  arabesque: { t: 15, aN: [70], aF: [110], lN: [-95, -95], lF: [180, 180, 90] },
  planche: { t: 85, hd: 95, aN: [75], aF: [105], lN: [-90, -90], lF: [180, 180, 90] },
  attitude: { t: 10, aN: [20], aF: [90], lN: [-95, -20], lF: [180, 180, 150] },
  legFront: { t: -5, aN: [90], aF: [-90], lN: [90, 90], lF: [180, 180, 150] },
  legHigh: { t: -5, aN: [15, 10], aF: [-90], lN: [10, 10], lF: [180, 180, 150] },
  squat: { t: 35, aN: [95], aF: [85], lN: [75, 195, 90], lF: [80, 195, 90] },
  landing: { t: 25, aN: [95], aF: [85], lN: [140, 205, 90], lF: [145, 205, 90] },
  lunge: { t: 0, aN: [0], aF: [-6], lN: [125, 180, 90], lF: [222, 222, 260] },
  kneelBal: { t: 10, aN: [90], aF: [-90], lN: [180, -90], lF: [-90, -90] },
  kneel: { t: 0, aN: [0], aF: [-6], lN: [180, -90], lF: [95, 180, 90] },
  heelSit: { t: 0, aN: [160, 120], aF: [165, 120], lN: [100, -90], lF: [102, -90] },
  vsit: { t: -35, hd: -30, aN: [75], aF: [60], lN: [55, 55], lF: [50, 50] },
  sitAstride: { t: 0, aN: [175], aF: [178], lN: [175, 180], lF: [185, 180], on: 'hip' },
  sitBar: { t: 0, aN: [180], aF: [178], lN: [90, 90], lF: [88, 88], on: 'hip' },
  chandelle: { t: 180, hd: -90, aN: [90], aF: [92], lN: [0, 0], lF: [3, 3] },
  bridge: { t: 240, hd: 200, aN: [185], aF: [175], lN: [155, 175, 90], lF: [150, 178, 90] },
  atr: { t: 180, hd: 180, aN: [180], aF: [180], lN: [0, 0], lF: [3, 3] },
  atrSplit: { t: 180, hd: 180, aN: [180], aF: [180], lN: [35, 35], lF: [-35, -35] },
  cartwheel: { t: 180, hd: 180, aN: [165], aF: [195], lN: [40, 40], lF: [-40, -40] },
  roundoff: { t: 172, hd: 175, aN: [170], aF: [190], lN: [-10, -10], lF: [-6, -6] },
  walkoverF: { t: 160, hd: 165, aN: [165], aF: [175], lN: [60, 60], lF: [-20, -20] },
  walkoverB: { t: 200, hd: 195, aN: [195], aF: [185], lN: [-60, -60], lF: [20, 20] },
  handspringF: { t: 155, hd: 160, aN: [160], aF: [165], lN: [-25, -15], lF: [-22, -12] },
  handspringB: { t: 205, hd: 200, aN: [200], aF: [195], lN: [25, 15], lF: [22, 12] },
  tuck: { t: 0, hd: 10, aN: [150, 100], aF: [145, 95], lN: [35, 170], lF: [40, 172] },
  pike: { t: 25, hd: 40, aN: [110], aF: [100], lN: [95, 95], lF: [90, 90] },
  straddle: { t: 20, hd: 35, aN: [85], aF: [115], lN: [108, 108], lF: [72, 72] },
  straight: { t: 0, aN: [0], aF: [-8], lN: [180, 180], lF: [182, 182] },
  leap: { t: 5, aN: [45], aF: [-50], lN: [82, 82], lF: [-98, -98] },
  stag: { t: 5, aN: [40], aF: [-50], lN: [60, 165], lF: [-100, -100] },
  ring: { t: -15, hd: -35, aN: [-10], aF: [-30], lN: [75, 75], lF: [-115, -20] },
  catLeap: { t: 0, aN: [0], aF: [-10], lN: [55, 175], lF: [100, 190] },
  cossack: { t: 15, aN: [85], aF: [95], lN: [90, 90], lF: [45, 170] },
  scissor: { t: -5, aN: [30], aF: [-40], lN: [25, 25], lF: [175, 175] },
  sheep: { t: -30, hd: -45, aN: [-30], aF: [-45], lN: [-155, -40], lF: [-150, -35] },
  butterfly: { t: 100, hd: 110, aN: [150], aF: [60], lN: [-70, -70], lF: [-110, -110] },
  proneAir: { t: 95, hd: 100, aN: [150], aF: [145], lN: [-85, -85], lF: [-88, -88] },
  hurdle: { t: 5, aN: [-25], aF: [-35], lN: [150, 175], lF: [170, 185] },
  run: { t: 15, aN: [160, 70], aF: [212, 140], lN: [115, 195, 150], lF: [205, 250, 250] },
  onBack: { t: -90, hd: -90, aN: [95], aF: [90], lN: [20, 100], lF: [25, 105] },
  straddleSit: { t: 0, aN: [150], aF: [210], lN: [95, 95], lF: [-95, -95] },
  split: { t: 0, aN: [0], aF: [-6], lN: [92, 92], lF: [-92, -92] },
  pikeSit: { t: 70, hd: 80, aN: [95], aF: [90], lN: [92, 92], lF: [91, 91] },
  butterflySit: { t: 0, aN: [165, 190], aF: [195, 170], lN: [75, 235], lF: [-75, 125] },
  cobra: { t: 25, hd: 15, aN: [175], aF: [178], lN: [-92, -92], lF: [-91, -91] },
  allFours: { t: 80, hd: 95, aN: [180], aF: [180], lN: [180, -90], lF: [182, -90] },
  catBack: { t: 80, hd: 150, aN: [180], aF: [180], lN: [180, -90], lF: [182, -90] },
  plank: { t: 84, hd: 88, aN: [180, 90], aF: [180, 92], lN: [-105, -105], lF: [-104, -104] },
  pushup: { t: 72, hd: 78, aN: [180], aF: [180], lN: [-112, -112], lF: [-111, -111] },
  backPlank: { t: 75, hd: 60, aN: [195], aF: [192], lN: [-110, -110], lF: [-109, -109] },
  sidePlank: { t: 72, aN: [180], aF: [0], lN: [-112, -112], lF: [-110, -110] },
  hollow: { t: -75, hd: -75, aN: [-70], aF: [-68], lN: [75, 75], lF: [73, 73] },
  superman: { t: 75, hd: 70, aN: [65], aF: [67], lN: [-75, -75], lF: [-73, -73] },
  bear: { t: 115, hd: 150, aN: [180], aF: [178], lN: [195, 180, 90], lF: [165, 180, 90] },
  quad: { t: 0, aN: [200, 175], aF: [90], lN: [180, -25], lF: [180, 180, 90] },
  stickFront: { t: 0, aN: [25], aF: [-25], lN: [175, 180, 90], lF: [185, 180, 270] },
  jack: { t: 0, aN: [40], aF: [-40], lN: [160, 160], lF: [200, 200] },
  wallStretch: { t: 90, hd: 90, aN: [90], aF: [92], lN: [180, 180, 90], lF: [178, 178, 90] },
  calfWall: { t: 45, hd: 50, aN: [70], aF: [72], lN: [160, 180, 90], lF: [220, 220, 100] },
  hoopJump: { t: 5, aN: [150], aF: [160], lN: [165, 195], lF: [168, 197] },
  seatDrop: { t: -5, aN: [200, 175], aF: [195, 172], lN: [90, 90], lF: [88, 88] },
  frontDrop: { t: 90, hd: 95, aN: [120, 90], aF: [122, 90], lN: [-90, -90], lF: [-91, -91] },
  backDrop: { t: -90, hd: -95, aN: [-30], aF: [-35], lN: [40, 40], lF: [38, 38] },
  // À la barre (posés par les mains, sauf mention)
  hang: { t: 0, aN: [0], aF: [-3], lN: [180, 180], lF: [182, 182], on: 'hands' },
  hangSwing: { t: 0, aN: [0], aF: [-3], lN: [180, 180], lF: [182, 182], r: 28, on: 'hands' },
  hangKnees: { t: 0, aN: [0], aF: [-3], lN: [90, 180], lF: [92, 182], on: 'hands' },
  pikeHang: { t: -15, hd: -10, aN: [5], aF: [3], lN: [25, 25], lF: [28, 28], on: 'hands' },
  support: { t: 12, aN: [180], aF: [178], lN: [188, 188], lF: [186, 186], on: 'hands' },
  foldBar: { t: 12, aN: [180], aF: [178], lN: [188, 188], lF: [186, 186], r: 70, on: 'hands' },
  cast: { t: 100, hd: 100, aN: [180], aF: [178], lN: [-78, -78], lF: [-80, -80], on: 'hands' },
  barHs: { t: 180, hd: 180, aN: [180], aF: [180], lN: [0, 0], lF: [3, 3], on: 'hands' },
  pikeInv: { t: 180, hd: 180, aN: [180], aF: [180], lN: [100, 100], lF: [80, 80], on: 'hands' },
  pullover: { t: 200, hd: 200, aN: [30], aF: [28], lN: [40, 40], lF: [38, 38], on: 'hands' },
  vSupport: { t: 5, aN: [180], aF: [178], lN: [90, 90], lF: [88, 88], on: 'hands' },
  straddleOver: { t: 40, hd: 50, aN: [160], aF: [165], lN: [100, 100], lF: [70, 70], on: 'hands' },
  release: { t: 0, hd: -5, aN: [10], aF: [5], lN: [185, 185], lF: [183, 183], r: -25, on: 'center' },
};

// ---------- Calcul du corps -----------------------------------------

function build(p) {
  const r = p.r || 0;
  const A = (a) => a + r;
  const hip = [0, 0];
  const neck = step(hip, A(p.t), L.t);
  const head = step(neck, A(p.hd ?? p.t), L.neck + L.head);
  const arm = (a) => { const e = step(neck, A(a[0]), L.ua); return [neck, e, step(e, A(a[1] ?? a[0]), L.fa)]; };
  const leg = (l) => {
    const k = step(hip, A(l[0]), L.th);
    const s = l[1] ?? l[0];
    const f = step(k, A(s), L.sh);
    return [hip, k, f, step(f, A(l[2] ?? s), L.ft)];
  };
  return { hip, neck, head, aN: arm(p.aN), aF: arm(p.aF ?? p.aN), lN: leg(p.lN), lF: leg(p.lF ?? p.lN) };
}

const allPoints = (J) => [J.hip, J.neck, ...J.aN, ...J.aF, ...J.lN, ...J.lF];

function bbox(J) {
  const pad = 4.5;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of allPoints(J)) {
    x0 = Math.min(x0, x - pad); x1 = Math.max(x1, x + pad);
    y0 = Math.min(y0, y - pad); y1 = Math.max(y1, y + pad);
  }
  const [hx, hy] = J.head;
  x0 = Math.min(x0, hx - L.head); x1 = Math.max(x1, hx + L.head);
  y0 = Math.min(y0, hy - L.head); y1 = Math.max(y1, hy + L.head);
  return { x0, y0, x1, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 };
}

function moveJ(J, dx, dy) {
  const m = (p) => [p[0] + dx, p[1] + dy];
  return { hip: m(J.hip), neck: m(J.neck), head: m(J.head), aN: J.aN.map(m), aF: J.aF.map(m), lN: J.lN.map(m), lF: J.lF.map(m) };
}

// Silhouette pleine, dans le style du logo : membres qui s'affinent (cuisses -> chevilles
// fines -> pieds pointés), taille marquée, tête avec une queue de cheval.
const ang = (a, b) => Math.atan2(b[0] - a[0], -(b[1] - a[1])) * 180 / Math.PI;
const P = (p) => `${f1(p[0])} ${f1(p[1])}`;
// Segment effilé : largeur wa au départ, wb à l'arrivée, bouts arrondis.
function taper(a, b, wa, wb) {
  const g = ang(a, b);
  const l = (p, w, s) => step(p, g + 90 * s, w / 2);
  const dot = (p, w) => `<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="${f1(w / 2)}"/>`;
  return `<path d="M${P(l(a, wa, 1))}L${P(l(b, wb, 1))}L${P(l(b, wb, -1))}L${P(l(a, wa, -1))}Z"/>` + dot(a, wa) + dot(b, wb);
}
function drawFigure(J) {
  const arm = (a) => taper(a[0], a[1], 4.6, 3.3) + taper(a[1], a[2], 3.3, 2.3) + `<circle cx="${f1(a[2][0])}" cy="${f1(a[2][1])}" r="1.6"/>`;
  const leg = (l) => taper(l[0], l[1], 9.5, 5.6) + taper(l[1], l[2], 5.6, 3.1) + taper(l[2], l[3], 3.1, 1.3);
  // Buste : hanches larges, taille fine, poitrine, épaules.
  const g = ang(J.hip, J.neck);
  const at = (f, w, s) => step(step(J.hip, g, L.t * f), g + 90 * s, w / 2);
  const front = [[0, 10], [0.42, 6.6], [0.74, 8.8], [1, 6.4]].map(([f, w]) => at(f, w, 1));
  const back = [[1, 6.4], [0.7, 7.2], [0.42, 6.4], [0, 10]].map(([f, w]) => at(f, w, -1));
  const torso = `<path d="M${P(front[0])}Q${P(front[1])} ${P(front[2])}T${P(front[3])}L${P(back[0])}Q${P(back[1])} ${P(back[2])}T${P(back[3])}Z" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/>`;
  const neck = taper(J.neck, step(J.neck, ang(J.neck, J.head), L.neck + 1.5), 3.4, 3);
  // Tête et queue de cheval (vers l'arrière de la tête).
  const hg = ang(J.neck, J.head);
  const base = step(J.head, hg - 70, 4.4);
  const c1 = step(base, hg - 130, 6.5);
  const tip = step(base, hg - 168, 12.5);
  const hair = `<path d="M${P(base)}Q${P(c1)} ${P(tip)}" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" fill="none"/>`
    + `<path d="M${P(base)}Q${P(step(base, hg - 120, 3.5))} ${P(step(base, hg - 140, 5.5))}" stroke="currentColor" stroke-width="4.4" stroke-linecap="round" fill="none"/>`;
  const head = `<ellipse cx="${f1(J.head[0])}" cy="${f1(J.head[1])}" rx="5.4" ry="6" transform="rotate(${f1(hg)} ${f1(J.head[0])} ${f1(J.head[1])})"/>`;
  return `<g fill="currentColor">`
    + `<g opacity=".5">${arm(J.aF)}${leg(J.lF)}</g>`
    + leg(J.lN) + torso + neck + hair + head + arm(J.aN) + `</g>`;
}

// ---------- Flèches de rotation et badge de tour --------------------

// Arc de cercle (presque un tour) avec une pointe. cw = sens des aiguilles (vers l'avant).
function arrow(cx, cy, R, cw) {
  const s = cw ? -115 : 115;
  const e = cw ? 135 : -135;
  const p0 = [cx + R * dir(s)[0], cy + R * dir(s)[1]];
  const p1 = [cx + R * dir(e)[0], cy + R * dir(e)[1]];
  const tg = cw ? e + 90 : e - 90; // direction de la pointe
  const tip = step(p1, tg, 6);
  const b1 = step(step(p1, tg + 90, 4.5), tg, -1);
  const b2 = step(step(p1, tg - 90, 4.5), tg, -1);
  return `<path d="M${f1(p0[0])} ${f1(p0[1])}A${f1(R)} ${f1(R)} 0 1 ${cw ? 1 : 0} ${f1(p1[0])} ${f1(p1[1])}" stroke="currentColor" stroke-width="2.6" fill="none" stroke-linecap="round" opacity=".75"/>`
    + `<path d="M${f1(tip[0])} ${f1(tip[1])}L${f1(b1[0])} ${f1(b1[1])}L${f1(b2[0])} ${f1(b2[1])}Z" fill="currentColor" opacity=".75"/>`;
}

function turnBadge(t) {
  return `<g transform="translate(18 18)">${arrow(0, 0, 8, true)}`
    + `<text x="15" y="6" font-family="Outfit, system-ui, sans-serif" font-weight="800" font-size="17" fill="currentColor">${t}</text></g>`;
}

// ---------- Les agrès (décor) ----------------------------------------

const op = (o) => `fill="currentColor" opacity="${o}"`;
const mat = (x0 = 8, x1 = 192, y = FLOOR) => `<rect x="${x0}" y="${y}" width="${x1 - x0}" height="5" rx="2.5" ${op(0.35)}/>`;
const barDot = (x, y) => `<path d="M${f1(x)} ${f1(y)}L${f1(x - 26)} ${VH}M${f1(x)} ${f1(y)}L${f1(x + 26)} ${VH}" stroke="currentColor" stroke-width="3" opacity=".3"/><circle cx="${f1(x)}" cy="${f1(y)}" r="4.2" fill="currentColor"/>`;
const beam = (x0, x1, top) => `<path d="M${x0 + 22} ${top + 8}L${x0 + 15} ${VH}M${x1 - 22} ${top + 8}L${x1 - 15} ${VH}" stroke="currentColor" stroke-width="4" opacity=".35"/><rect x="${x0}" y="${top}" width="${x1 - x0}" height="8" rx="3" ${op(0.55)}/>`;
const table = (x0, top) => `${mat()}<path d="M${x0 + 13} ${top + 9}H${x0 + 33}L${x0 + 37} ${FLOOR}H${x0 + 9}Z" ${op(0.4)}/><rect x="${x0}" y="${top}" width="46" height="11" rx="5.5" ${op(0.6)}/>`;
const board = (x) => `<path d="M${x} ${FLOOR}H${x + 36}V${FLOOR - 9}Z" ${op(0.55)}/>`;
const plinth = (x0, top) => {
  let s = '';
  for (let y = top; y < FLOOR - 1; y += 9) s += `<rect x="${x0}" y="${y}" width="56" height="${Math.min(7.5, FLOOR - y)}" rx="2" ${op(0.45)}/>`;
  return mat() + s;
};
const mats = (x0, top) => `${mat()}<rect x="${x0}" y="${top}" width="84" height="${FLOOR - top}" rx="5" ${op(0.4)}/>`;
const trampo = (bed) => `<path d="M30 ${bed + 4}L22 ${VH}M170 ${bed + 4}L178 ${VH}" stroke="currentColor" stroke-width="4" opacity=".35"/><rect x="12" y="${bed}" width="176" height="6" rx="3" ${op(0.35)}/><path d="M20 ${bed}H180" stroke="currentColor" stroke-width="3.5" opacity=".8"/>`;
const miniTramp = `${mat()}<path d="M28 ${FLOOR}L36 96M62 ${FLOOR}L66 90" stroke="currentColor" stroke-width="3.5" opacity=".35"/><path d="M24 101L74 86" stroke="currentColor" stroke-width="4" stroke-linecap="round" opacity=".8"/>`;
const ladder = (x) => {
  let s = `<path d="M${x} 6V${FLOOR}M${x + 22} 6V${FLOOR}`;
  for (let y = 12; y < FLOOR; y += 11) s += `M${x} ${y}H${x + 22}`;
  return mat() + s + `" stroke="currentColor" stroke-width="2.5" opacity=".45"/>`;
};

// Chaque décor dit où est le sol (ground), où centrer le gymnaste (cx), de combien
// il décolle quand il saute (lift), et où se posent ses mains ou ses hanches (anchor).
function scene(name) {
  switch (name) {
    case 'beam': return { ground: 92, cx: 100, lift: 14, anchor: () => [100, 92], props: () => beam(14, 186, 92) + mat(8, 192, FLOOR + 4) };
    case 'beamEnd': return { ground: FLOOR, cx: 145, lift: 12, props: () => beam(-10, 92, 70) + mat(96, 192) };
    case 'bar': return { cx: 100, autoBar: true, props: (P) => barDot(P.anchor[0], P.anchor[1]) };
    case 'bars2': return { cx: 100, center: [100, 62], props: () => barDot(52, 86) + barDot(150, 36) };
    case 'barExit': return { ground: FLOOR, cx: 140, lift: 16, props: () => barDot(48, 30) + mat(90, 192) };
    case 'table': return { ground: FLOOR, cx: 100, lift: 14, anchor: () => [122, 70], props: () => table(99, 70) + board(22) };
    case 'tableAfter': return { ground: FLOOR, cx: 142, lift: 22, props: () => table(28, 70) };
    case 'plinth': return { ground: 76, cx: 126, lift: 10, anchor: () => [130, 76], props: () => plinth(98, 76) + board(30) };
    case 'plinthOver': return { ground: 76, cx: 126, lift: 14, props: () => plinth(98, 76) + board(30) };
    case 'mats': return { ground: FLOOR, cx: 100, lift: 14, anchor: () => [118, 90], props: () => mats(88, 90) };
    case 'board': return { ground: FLOOR - 6, cx: 120, lift: 16, props: () => mat() + board(100) };
    case 'runway': return { ground: FLOOR, cx: 80, lift: 8, props: () => mat() + board(150) };
    case 'trampo': return { ground: 96, cx: 100, lift: 20, props: () => trampo(96) };
    case 'miniTramp': return { ground: FLOOR, cx: 128, lift: 16, props: () => miniTramp };
    case 'ladder': return { ground: FLOOR, cx: 100, anchor: () => [54, 14], props: () => ladder(22) };
    case 'lowBar': return { ground: FLOOR, cx: 100, props: (P) => mat() + barDot(P.J.aN[2][0], P.J.aN[2][1]) };
    case 'wall': return { ground: FLOOR, cx: 96, props: (P) => mat() + `<path d="M${f1(P.J.aN[2][0] + 6)} 6V${FLOOR}" stroke="currentColor" stroke-width="5" opacity=".45"/>` };
    case 'hoops': return { ground: FLOOR, cx: 100, lift: 8, props: () => mat() + [42, 158].map((x) => `<ellipse cx="${x}" cy="${FLOOR - 2}" rx="20" ry="4.5" stroke="currentColor" stroke-width="2.5" fill="none" opacity=".7"/>`).join('') };
    case 'rope': return { ground: FLOOR, cx: 100, lift: 10, props: (P) => mat() + `<ellipse cx="${f1(P.box.cx)}" cy="${f1(P.box.cy + 4)}" rx="${f1(P.box.w / 2 + 12)}" ry="${f1(P.box.h / 2 + 4)}" stroke="currentColor" stroke-width="1.8" fill="none" opacity=".6"/>` };
    case 'line': return { ground: FLOOR, cx: 100, props: () => mat() + `<path d="M14 ${FLOOR + 2.5}H186" stroke="currentColor" stroke-width="2" opacity=".9"/>` };
    case 'stick': return { ground: FLOOR, cx: 100, props: (P) => { const a = P.J.aN[2], b = P.J.aF[2]; return mat() + `<path d="M${f1(a[0] + 10)} ${f1(a[1])}L${f1(b[0] - 10)} ${f1(b[1])}" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/>`; } };
    default: return { ground: FLOOR, cx: 100, lift: 14, props: () => mat() };
  }
}

// ---------- Placement et dessin -------------------------------------

function render(spec) {
  const pose = { ...POSES[spec.pose] };
  if (spec.r != null) pose.r = (pose.r || 0) + spec.r;
  const on = spec.on || pose.on || 'floor';
  const sc = scene(spec.scene);
  let J = build(pose);
  let b = bbox(J);
  let anchor = null;
  const fixed = (p) => (on === 'hands' ? J.aN[2] : J.hip);

  if ((on === 'hands' || on === 'hip') && (sc.autoBar || sc.anchor)) {
    const p = fixed();
    let target;
    if (sc.autoBar) {
      // Barre : placée pour que le gymnaste tienne dans l'image, centré en hauteur.
      const top = b.y0 - p[1];
      const bottom = b.y1 - p[1];
      let y = (VH - top - bottom) / 2;
      y = Math.min(Math.max(y, 6 - top), VH - 4 - bottom);
      target = [sc.cx, y];
    } else target = sc.anchor();
    J = moveJ(J, target[0] - p[0], target[1] - p[1]);
    anchor = target;
  } else if (on === 'center' && sc.center) {
    J = moveJ(J, sc.center[0] - b.cx, sc.center[1] - b.cy);
  } else {
    const ground = sc.ground ?? FLOOR;
    const lift = on === 'air' ? (spec.lift ?? sc.lift ?? 14) : 0;
    J = moveJ(J, (spec.cx ?? sc.cx) - b.cx, ground - lift - b.y1);
    // Jamais coupé en haut de l'image : on redescend un saut trop haut.
    const top = bbox(J).y0;
    if (top < 3) J = moveJ(J, 0, 3 - top);
  }
  b = bbox(J);

  let extra = '';
  if (spec.rot) {
    if (spec.around === 'bar' && anchor) extra += arrow(anchor[0], anchor[1], 50, spec.rot === 'cw');
    else extra += arrow(b.cx, b.cy, Math.max(b.w, b.h) / 2 + 6, spec.rot === 'cw');
  }
  if (spec.turn) extra += turnBadge(spec.turn);

  return `<svg viewBox="0 0 ${VW} ${VH}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">`
    + sc.props({ J, box: b, anchor }) + extra + drawFigure(J) + '</svg>';
}

// ---------- Quel dessin pour quel mouvement ? -----------------------

// Tours et vrilles : « ½ tour », « 1/1 vrille », « pirouette »… -> texte du badge.
function turnOf(name) {
  const m = name.match(/(1½|¼|½|¾|1\/1|2\/1)\s*(de\s+)?(tour|vrille)/);
  if (m) return m[1];
  if (/pirouette/i.test(name)) return '1/1';
  if (/demi-tour|swivel/i.test(name)) return '½';
  if (/twist/i.test(name)) return '½';
  if (/vrille/i.test(name)) return '1/1';
  return null;
}

// Sauts et positions communs à tous les agrès : renvoie le nom d'une position.
function basicPose(n) {
  if (/pied-tete/.test(n)) return { pose: 'ring', on: 'air' };
  if (/biche/.test(n)) return { pose: 'stag', on: 'air' };
  if (/saut de chat/.test(n)) return { pose: 'catLeap', on: 'air' };
  if (/cosaque/.test(n)) return { pose: 'cossack', on: 'air' };
  if (/ciseau|fouette|changement|voleur/.test(n)) return { pose: 'scissor', on: 'air' };
  if (/mouton/.test(n)) return { pose: 'sheep', on: 'air' };
  if (/butterfly/.test(n)) return { pose: 'butterfly', on: 'air' };
  if (/plat ventre/.test(n)) return { pose: 'proneAir', on: 'air' };
  if (/grand jete|tour jete|johnson|sissonne|saut ecart(?! a)/.test(n)) return { pose: 'leap', on: 'air' };
  if (/carpe ecarte|ecart \(carpe|groupe ecarte|saut ecart/.test(n)) return { pose: 'straddle', on: 'air' };
  if (/carpe/.test(n)) return { pose: 'pike', on: 'air' };
  if (/groupe/.test(n)) return { pose: 'tuck', on: 'air' };
  if (/extension|chandelle|saut droit|vertical|saut (1\/1|½|1½)|demi-tour \(|pirouette \(|^saut/.test(n)) return { pose: 'straight', on: 'air' };
  return null;
}

// Rotations, renversements et acrobaties (tous agrès).
function acroPose(n) {
  const back = /arriere|flyaway|cody|tempo|auerbach|tsukahara|yurchenko|kaboom arriere/.test(n);
  if (/salto lateral|roue aerienne/.test(n)) return { pose: 'cartwheel', on: 'air', rot: 'cw' };
  if (/salto|flyaway|ball out|cody|twist|kaboom/.test(n)) {
    const shape = /tendu|twist|flyaway avec|tempo/.test(n) ? 'straight' : /carpe/.test(n) ? 'pike' : 'tuck';
    return { pose: shape, on: 'air', r: back ? -70 : 70, rot: back ? 'ccw' : 'cw' };
  }
  if (/renversement avant aerien/.test(n)) return { pose: 'walkoverF', on: 'air', rot: 'cw' };
  if (/flic|yurchenko/.test(n)) return { pose: 'handspringB', rot: 'ccw' };
  if (/tic-tac|valdez|renversement arriere/.test(n)) return { pose: 'walkoverB', rot: 'ccw' };
  if (/rondade|tsukahara/.test(n)) return { pose: 'roundoff', rot: back ? 'ccw' : 'cw' };
  if (/renversement avant|lune/.test(n)) return { pose: /envol|lune|tremplin|tapis|table/.test(n) ? 'handspringF' : 'walkoverF', rot: 'cw' };
  if (/(^|[^a-z])roue($|[^a-z])/.test(n)) return { pose: 'cartwheel', rot: 'cw' };
  if (/roulade arriere a l.atr/.test(n)) return { pose: 'atr' };
  if (/roulade arriere/.test(n)) return { pose: 'tuck', r: -90, rot: 'ccw' };
  if (/roulade|roule|silivas|nuque/.test(n)) return { pose: 'tuck', r: -90, rot: 'cw' };
  if (/atr|position renversee|appui tendu renverse/.test(n)) return { pose: /ecart|fente/.test(n) ? 'atrSplit' : 'atr' };
  return null;
}

// Positions tenues, équilibres, pirouettes.
function holdPose(n) {
  if (/pirouette/.test(n)) {
    if (/jambe tendue devant/.test(n)) return { pose: 'legFront' };
    if (/en haut/.test(n)) return { pose: 'legHigh' };
    if (/attitude/.test(n)) return { pose: 'attitude' };
    if (/arabesque/.test(n)) return { pose: 'arabesque' };
    if (/plongee/.test(n)) return { pose: 'planche' };
    return { pose: 'passe' };
  }
  if (/accroupi/.test(n)) return { pose: 'squat' };
  if (/sur le dos/.test(n)) return { pose: 'onBack' };
  if (/sur le ventre/.test(n)) return { pose: 'frontDrop' };
  if (/chandelle/.test(n)) return { pose: 'chandelle' };
  if (/pont/.test(n)) return { pose: 'bridge' };
  if (/planche|plongee/.test(n)) return { pose: 'planche' };
  if (/arabesque/.test(n)) return { pose: 'arabesque' };
  if (/passe/.test(n)) return { pose: 'passe' };
  if (/equilibre sur un genou/.test(n)) return { pose: 'kneelBal' };
  if (/genou|onde du corps/.test(n)) return { pose: 'kneel' };
  if (/en v|fesses|v assis/.test(n)) return { pose: 'vsit' };
  if (/cheval|siege|appui dorsal|couronnement/.test(n)) return { pose: 'sitAstride' };
  if (/grand ecart/.test(n)) return { pose: 'split' };
  if (/appui carpe|franchissement/.test(n)) return { pose: 'vSupport' };
  if (/genoux hauts/.test(n)) return { pose: 'kneesHigh' };
  if (/demi-pointes|pointes|marche|chasses|ligne/.test(n)) return { pose: 'walk' };
  if (/fente/.test(n)) return { pose: 'lunge' };
  return null;
}

// Barres asymétriques
function barPose(n) {
  const fwd = /avant/.test(n);
  if (/sortie|salto|flyaway/.test(n)) {
    const a = acroPose(n);
    if (a && /salto|flyaway/.test(n)) return { ...a, scene: 'barExit' };
    return { pose: 'straight', on: 'air', r: /filee/.test(n) ? -30 : 0, scene: 'barExit' };
  }
  if (/suspension et balances/.test(n)) return { pose: 'hangSwing' };
  if (/suspension/.test(n)) return { pose: 'hang' };
  if (/descente en roulade/.test(n)) return { pose: 'foldBar', rot: 'cw', around: 'bar' };
  if (/montee en renversement/.test(n)) return { pose: 'pullover', rot: 'ccw', around: 'bar' };
  if (/tour au siege|coupe/.test(n)) return { pose: 'sitBar' };
  if (/bascule/.test(n)) return { pose: 'pikeHang' };
  if (/tour d.appui/.test(n)) return { pose: 'support', rot: fwd ? 'cw' : 'ccw', around: 'bar' };
  if (/grand tour/.test(n)) return { pose: 'barHs', rot: fwd ? 'cw' : 'ccw', around: 'bar' };
  if (/elan circulaire|stalder|tour dorsal|dislocation/.test(n)) return { pose: 'pikeInv', rot: fwd ? 'cw' : 'ccw', around: 'bar' };
  if (/contre-mouvement|envol|elan pieds/.test(n)) return { pose: 'release', scene: 'bars2' };
  if (/par-dessus|franchissement/.test(n)) return { pose: 'straddleOver' };
  if (/atr/.test(n)) return { pose: 'barHs' };
  if (/elan arriere|sortie en elan/.test(n)) return { pose: 'cast' };
  return { pose: 'support' };
}

// Saut de cheval
function vaultPose(n) {
  if (/course/.test(n) && !/apres/.test(n)) return { pose: 'run', scene: 'runway' };
  if (/sursaut/.test(n)) return { pose: 'hurdle', on: 'air', scene: 'runway' };
  if (/impulsion/.test(n)) return { pose: 'stand', scene: 'board' };
  if (/extension/.test(n)) return { pose: 'straight', on: 'air', scene: 'board' };
  if (/salto/.test(n)) return { pose: 'tuck', on: 'air', r: 70, rot: 'cw', scene: 'tableAfter' };
  if (/accroupi/.test(n)) return { pose: 'squat', scene: 'plinth', on: 'floor' };
  if (/ecart/.test(n)) return { pose: 'straddleOver', scene: 'plinth' };
  if (/groupe.*plinth/.test(n)) return { pose: 'tuck', on: 'air', scene: 'plinthOver' };
  if (/plinth/.test(n)) return { pose: 'atr', on: 'hands', scene: 'plinth' };
  if (/flic|tapis/.test(n)) return { pose: /flic/.test(n) ? 'handspringB' : 'handspringF', on: 'hands', rot: /flic/.test(n) ? 'ccw' : 'cw', scene: 'mats' };
  if (/rondade/.test(n)) return { pose: 'roundoff', rot: 'ccw', scene: 'runway' };
  if (/tsukahara|yurchenko/.test(n)) return { pose: 'handspringB', on: 'hands', rot: 'ccw', scene: 'table' };
  if (/lune|renversement/.test(n)) return { pose: 'handspringF', on: 'hands', rot: 'cw', scene: 'table' };
  return { pose: 'atr', on: 'hands', scene: 'table' };
}

// Trampoline
function trampoPose(n) {
  if (/freinage|arret/.test(n)) return { pose: 'landing' };
  if (/assis|swivel/.test(n)) return { pose: 'seatDrop' };
  if (/quatre pattes/.test(n)) return { pose: 'allFours' };
  if (/ventre-dos|dorsale/.test(n)) return { pose: 'backDrop' };
  if (/ventrale/.test(n)) return { pose: 'frontDrop' };
  return acroPose(n) || basicPose(n) || { pose: 'straight', on: 'air' };
}

// Préparation physique et souplesse : un dessin choisi pour chaque exercice.
const BY_ID = {
  'prepa-planche-avant': { pose: 'plank' },
  'prepa-planche-dorsale': { pose: 'backPlank' },
  'prepa-position-creuse': { pose: 'hollow' },
  'prepa-position-cambree': { pose: 'superman' },
  'prepa-gainage-lateral': { pose: 'sidePlank' },
  'prepa-pompes': { pose: 'pushup' },
  'prepa-squats': { pose: 'squat' },
  'prepa-suspension-espalier': { pose: 'hangKnees', on: 'hands', scene: 'ladder' },
  'prepa-demi-pointes': { pose: 'releve' },
  'prepa-tirage-allonge': { pose: 'pushup', r: -145, scene: 'lowBar' },
  'prepa-equilibre-un-pied': { pose: 'passe' },
  'prepa-marche-ligne': { pose: 'walk', scene: 'line' },
  'prepa-arabesque': { pose: 'arabesque' },
  'prepa-equilibre-fessier': { pose: 'vsit' },
  'prepa-sauts-cerceaux': { pose: 'hoopJump', on: 'air', scene: 'hoops' },
  'prepa-corde-a-sauter': { pose: 'straight', on: 'air', scene: 'rope' },
  'prepa-jumping-jacks': { pose: 'jack', on: 'air' },
  'prepa-quadrupedie': { pose: 'bear' },
  'prepa-papillon': { pose: 'butterflySit' },
  'prepa-pince': { pose: 'pikeSit' },
  'prepa-ecart-facial': { pose: 'straddleSit' },
  'prepa-fente-grand-ecart': { pose: 'split' },
  'prepa-ouverture-epaules': { pose: 'wallStretch', scene: 'wall' },
  'souplesse-cobra': { pose: 'cobra' },
  'souplesse-chat-vache': { pose: 'catBack' },
  'souplesse-quadriceps': { pose: 'quad' },
  'souplesse-passage-epaules': { pose: 'stickFront', scene: 'stick' },
  'souplesse-poignets': { pose: 'allFours' },
  'souplesse-cou-de-pied': { pose: 'heelSit' },
  'souplesse-mollets': { pose: 'calfWall', scene: 'wall' },
  // Échauffements
  'echauf-course': { pose: 'run', on: 'air', lift: 4 },
  'echauf-montees-genoux': { pose: 'kneesHigh' },
  'echauf-talons-fesses': { pose: 'quad' },
  'echauf-pas-chasses': { pose: 'jack', on: 'air', lift: 6 },
  'echauf-sauts-pieds-joints': { pose: 'straight', on: 'air', lift: 10 },
  'echauf-rotations-bras': { pose: 'stand', rot: 'cw' },
  'echauf-poignets-chevilles': { pose: 'releve' },
  'echauf-bassin': { pose: 'standSide' },
  'echauf-fentes-marchees': { pose: 'lunge' },
  'echauf-jeu-chat': { pose: 'run', on: 'air', lift: 4 },
  // Mini-trampoline (anciens exercices de saut)
  'saut-extension': { pose: 'straight', on: 'air', scene: 'miniTramp' },
  'saut-groupe': { pose: 'tuck', on: 'air', scene: 'miniTramp' },
};

// Choisit le dessin d'une fiche : position, décor, flèche, tour.
export function figureSpec(el) {
  const n = fold(el.nom);
  const turn = turnOf(el.nom || '');
  let spec;
  if (BY_ID[el.id]) spec = { ...BY_ID[el.id] };
  else if (el.agres === 'barres') spec = { scene: 'bar', ...barPose(n) };
  else if (el.agres === 'saut') spec = vaultPose(n);
  else if (el.agres === 'trampo') spec = { scene: /mini-trampoline/.test(n) ? 'miniTramp' : 'trampo', ...trampoPose(n) };
  else if (el.agres === 'poutre') {
    if (/^sortie/.test(n)) spec = { scene: 'beamEnd', ...(acroPose(n) || basicPose(n) || { pose: 'straight' }), on: 'air' };
    else spec = { scene: 'beam', ...(acroPose(n) || holdPose(n) || basicPose(n) || { pose: 'releve' }) };
    if (spec.pose === 'sitAstride' || spec.pose === 'vSupport') spec.on = spec.pose === 'vSupport' ? 'hands' : 'hip';
  } else {
    spec = acroPose(n) || holdPose(n) || basicPose(n);
    if (!spec && /squat/.test(n)) spec = { pose: 'squat' };
    if (!spec) spec = { pose: /souplesse|etirement/.test(n) ? 'split' : 'standSide' };
  }
  if (!POSES[spec.pose]) spec.pose = 'standSide';
  if (turn) spec.turn = turn;
  return spec;
}

// Le dessin d'une fiche, en SVG (texte), mis en cache.
const cache = new Map();
export function figureSVG(el) {
  const key = `${el.id}|${el.nom}|${el.agres}`;
  if (!cache.has(key)) cache.set(key, render(figureSpec(el)));
  return cache.get(key);
}
