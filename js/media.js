// =====================================================================
// media.js : import des photos / vidéos choisies sur l'iPad
// (app Photos ou app Fichiers) et fabrication des miniatures.
// =====================================================================

const VIDEO_EXT = ['mov', 'mp4', 'm4v', 'hevc'];
const IMAGE_EXT = ['jpg', 'jpeg', 'png', 'heic', 'heif', 'webp', 'gif'];
const TYPE_BY_EXT = {
  mov: 'video/quicktime', mp4: 'video/mp4', m4v: 'video/x-m4v', hevc: 'video/mp4',
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', heic: 'image/heic',
  heif: 'image/heif', webp: 'image/webp', gif: 'image/gif',
};

export function extOf(name = '') {
  const m = /\.([a-z0-9]+)$/i.exec(name);
  return m ? m[1].toLowerCase() : '';
}

// 'video', 'image' ou null si le fichier n'est pas pris en charge.
export function kindOf(file) {
  const t = file.type || '';
  const ext = extOf(file.name);
  if (t.startsWith('video/') || VIDEO_EXT.includes(ext)) return 'video';
  if (t.startsWith('image/') || IMAGE_EXT.includes(ext)) return 'image';
  return null;
}

export function typeOf(file) {
  return file.type || TYPE_BY_EXT[extOf(file.name)] || 'application/octet-stream';
}

export function fmtBytes(n) {
  if (n == null || Number.isNaN(n)) return '?';
  const u = ['o', 'Ko', 'Mo', 'Go', 'To'];
  let i = 0;
  while (n >= 1000 && i < u.length - 1) { n /= 1000; i++; }
  return n.toLocaleString('fr-BE', { maximumFractionDigits: n < 10 && i > 0 ? 1 : 0 }) + ' ' + u[i];
}

// Attend un événement (avec délai maximum), échoue sur 'error'.
function once(target, ev, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { clean(); reject(new Error('délai dépassé : ' + ev)); }, ms);
    const ok = () => { clean(); resolve(); };
    const ko = () => { clean(); reject(new Error('fichier illisible')); };
    function clean() {
      clearTimeout(timer);
      target.removeEventListener(ev, ok);
      target.removeEventListener('error', ko);
    }
    target.addEventListener(ev, ok);
    target.addEventListener('error', ko);
  });
}

// Mesure la luminosité moyenne (0-255) et le contraste d'une image ou vidéo,
// sur une toute petite copie (32 x 18 px) : rapide, même sur iPad.
const probe = document.createElement('canvas');
probe.width = 32; probe.height = 18;
export function lumaOf(src) {
  const ctx = probe.getContext('2d', { willReadFrequently: true });
  ctx.clearRect(0, 0, 32, 18);
  ctx.drawImage(src, 0, 0, 32, 18);
  const d = ctx.getImageData(0, 0, 32, 18).data;
  let sum = 0, sum2 = 0;
  const n = d.length / 4;
  for (let i = 0; i < d.length; i += 4) {
    const y = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    sum += y; sum2 += y * y;
  }
  const mean = sum / n;
  return { mean, spread: Math.sqrt(Math.max(0, sum2 / n - mean * mean)) };
}

// Une image "vraie" n'est ni presque noire ni uniforme (écran noir de début de vidéo).
export const isDark = ({ mean, spread }) => mean < 28 && spread < 14;

// Place la vidéo sur la première image vraiment visible, au début de la vidéo.
// On essaie quelques instants (0,1 s, 0,3 s, 0,6 s…) et on garde le premier qui n'est pas noir ;
// si tout est sombre, on garde le plus lumineux.
async function pickVisibleFrame(v) {
  const dur = v.duration && Number.isFinite(v.duration) ? v.duration : 2;
  const times = [0.1, 0.3, 0.6, 1, 1.5, 2.5, dur / 3, dur / 2]
    .filter((t, i, a) => t < dur - 0.05 && a.indexOf(t) === i)
    .sort((a, b) => a - b);
  if (!times.length) times.push(0);
  // L'iPad ne décode parfois rien tant que la vidéo n'a pas joué : on la lance une fraction de seconde.
  const seekTo = async (t) => {
    v.currentTime = t;
    const ok = await once(v, 'seeked', 5000).then(() => true, () => false);
    if (!ok || v.readyState < 2) {
      try { await v.play(); await once(v, 'timeupdate', 5000); } catch { /* tant pis */ }
      v.pause();
    }
  };
  let best = null;
  for (const t of times) {
    await seekTo(t);
    let l;
    try { l = lumaOf(v); } catch { return; } // mesure impossible : on garde cette image
    if (!isDark(l)) return;
    if (!best || l.mean > best.mean) best = { t, mean: l.mean };
  }
  if (best && Math.abs(v.currentTime - best.t) > 0.05) await seekTo(best.t);
}

// Fabrique une miniature JPEG (480 px max) + lit les dimensions et la durée.
// Renvoie { thumb: Blob|null, width, height, duration, readable }.
export async function analyze(file, kind) {
  const url = URL.createObjectURL(file);
  const info = { thumb: null, width: 0, height: 0, duration: 0, readable: true };
  try {
    let src;
    if (kind === 'image') {
      const img = new Image();
      img.src = url;
      await img.decode();
      src = img;
      info.width = img.naturalWidth;
      info.height = img.naturalHeight;
    } else {
      const v = document.createElement('video');
      v.muted = true;
      v.playsInline = true;
      v.setAttribute('playsinline', '');
      v.preload = 'auto';
      v.src = url;
      await once(v, 'loadedmetadata', 15000);
      info.duration = v.duration || 0;
      info.width = v.videoWidth;
      info.height = v.videoHeight;
      await pickVisibleFrame(v);
      src = v;
    }
    const w = info.width, h = info.height;
    if (w && h) {
      const scale = Math.min(1, 480 / Math.max(w, h));
      const c = document.createElement('canvas');
      c.width = Math.round(w * scale);
      c.height = Math.round(h * scale);
      c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
      info.thumb = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.75));
    }
  } catch {
    // Pas de miniature : l'app affichera une icône. Si même la lecture des infos a échoué,
    // on prévient l'entraîneur que ce format ne semble pas lisible sur cet appareil.
    info.readable = !!(info.width || info.duration);
  } finally {
    URL.revokeObjectURL(url);
  }
  return info;
}

export function newId(prefix) {
  return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}
