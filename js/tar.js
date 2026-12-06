// =====================================================================
// tar.js : écrit et lit le fichier de sauvegarde.
//
// Format choisi : "TAR", un format d'archive très simple et standard
// (un en-tête de 512 octets, puis le fichier, et ainsi de suite).
// Avantages : pas de compression (les vidéos sont déjà compressées),
// pas besoin de tout charger en mémoire, et on peut ouvrir la sauvegarde
// sur PC avec 7-Zip pour récupérer les vidéos à la main.
// =====================================================================

const enc = new TextEncoder();
const dec = new TextDecoder();

// Nombre en octal, sur une largeur fixe, terminé par un octet nul.
function octal(n, len) {
  return n.toString(8).padStart(len - 1, '0') + '\0';
}

function header(name, size, mtime) {
  const h = new Uint8Array(512);
  const w = (s, off, len) => h.set(enc.encode(s).subarray(0, len), off);
  w(name, 0, 100);            // nom du fichier (ex. media/m123.mov)
  w('0000644\0', 100, 8);     // droits
  w('0000000\0', 108, 8);     // propriétaire
  w('0000000\0', 116, 8);     // groupe
  w(octal(size, 12), 124, 12);
  w(octal(mtime, 12), 136, 12);
  w('        ', 148, 8);      // somme de contrôle : des espaces pendant le calcul
  h[156] = 48;                // '0' = fichier normal
  w('ustar\0', 257, 6);
  w('00', 263, 2);
  let sum = 0;
  for (const b of h) sum += b;
  w(sum.toString(8).padStart(6, '0') + '\0 ', 148, 8);
  return h;
}

// entries : [{ name, blob }]  ->  un Blob .tar (assemblé sans copier les vidéos en mémoire)
export function buildTar(entries) {
  const parts = [];
  const mtime = Math.floor(Date.now() / 1000);
  for (const e of entries) {
    parts.push(header(e.name, e.blob.size, mtime), e.blob);
    const pad = (512 - (e.blob.size % 512)) % 512;
    if (pad) parts.push(new Uint8Array(pad));
  }
  parts.push(new Uint8Array(1024)); // fin d'archive : deux blocs vides
  return new Blob(parts, { type: 'application/x-tar' });
}

function str(bytes) {
  const i = bytes.indexOf(0);
  return dec.decode(i < 0 ? bytes : bytes.subarray(0, i));
}

// Lit un .tar (File) et renvoie une Map nom -> Blob (morceaux du fichier, lus à la demande).
export async function readTar(file) {
  const out = new Map();
  let off = 0;
  while (off + 512 <= file.size) {
    const h = new Uint8Array(await file.slice(off, off + 512).arrayBuffer());
    if (h.every((b) => b === 0)) break;          // fin d'archive
    const name = str(h.subarray(0, 100));
    const prefix = str(h.subarray(345, 500));
    const size = parseInt(str(h.subarray(124, 136)).trim() || '0', 8);
    if (Number.isNaN(size)) throw new Error('Fichier de sauvegarde abîmé');
    const type = h[156];
    off += 512;
    if (type === 48 || type === 0) out.set(prefix ? prefix + '/' + name : name, file.slice(off, off + size));
    off += Math.ceil(size / 512) * 512;
  }
  return out;
}
