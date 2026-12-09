// =====================================================================
// player.js : lecteur vidéo pour apprendre.
// Boucle (activée par défaut), ralenti 0,25× / 0,5× / 1×, image par image,
// barre de temps. Grands boutons pour les doigts des enfants.
// =====================================================================

import { UI } from './icons.js';

const FRAME = 1 / 30; // durée d'une image (les vidéos d'iPad sont en général à 30 ou 60 images/s)

function btn(label, title, onclick, cls = '') {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'pbtn ' + cls;
  if (UI[label]) b.innerHTML = UI[label]; else b.textContent = label;
  b.setAttribute('aria-label', title);
  b.addEventListener('click', onclick);
  return b;
}

export function createPlayer(url, posterUrl) {
  const wrap = document.createElement('div');
  wrap.className = 'player';

  const v = document.createElement('video');
  v.src = url;
  v.muted = true;          // muet : nécessaire pour que l'iPad accepte de lire sans geste spécial
  v.loop = true;
  v.playsInline = true;    // reste dans la page (pas de plein écran forcé)
  v.setAttribute('playsinline', '');
  v.preload = 'auto';
  if (posterUrl) v.poster = posterUrl;
  v.addEventListener('click', () => toggle());
  // Sur iPad, la première image n'apparaît parfois pas avant la lecture : on la "réveille".
  v.addEventListener('loadedmetadata', () => { if (v.currentTime === 0) v.currentTime = 0.001; });

  const playBtn = btn('play', 'Lecture / pause', () => toggle(), 'big');
  const prevBtn = btn('prev', 'Image précédente', () => step(-1));
  const nextBtn = btn('next', 'Image suivante', () => step(1));
  const loopBtn = btn('loop', 'Lecture en boucle', () => {
    v.loop = !v.loop;
    loopBtn.classList.toggle('on', v.loop);
  }, 'on');

  const speeds = [0.25, 0.5, 1].map((s) => {
    const b = btn(String(s).replace('.', ',') + '×', 'Vitesse ' + s, () => setSpeed(s), 'speed');
    b.dataset.speed = s;
    return b;
  });

  const bar = document.createElement('input');
  bar.type = 'range';
  bar.min = 0;
  bar.max = 1000;
  bar.value = 0;
  bar.className = 'timeline';
  bar.setAttribute('aria-label', 'Position dans la vidéo');
  bar.addEventListener('input', () => {
    if (v.duration) v.currentTime = (bar.value / 1000) * v.duration;
  });

  function toggle() {
    if (v.paused) v.play().catch(() => {});
    else v.pause();
  }
  function step(dir) {
    v.pause();
    const d = v.duration || 0;
    v.currentTime = Math.min(Math.max(0, v.currentTime + dir * FRAME), Math.max(0, d - 0.001));
  }
  function setSpeed(s) {
    v.playbackRate = s;
    v.defaultPlaybackRate = s;
    for (const b of speeds) b.classList.toggle('on', Number(b.dataset.speed) === s);
  }
  function sync() {
    playBtn.innerHTML = v.paused ? UI.play : UI.pause;
    if (v.duration) bar.value = Math.round((v.currentTime / v.duration) * 1000);
  }
  for (const ev of ['play', 'pause', 'timeupdate', 'seeked', 'ended']) v.addEventListener(ev, sync);
  setSpeed(1);

  const controls = document.createElement('div');
  controls.className = 'pcontrols';
  const speedGroup = document.createElement('div');
  speedGroup.className = 'pgroup';
  speedGroup.append(...speeds);
  const mainGroup = document.createElement('div');
  mainGroup.className = 'pgroup';
  mainGroup.append(prevBtn, playBtn, nextBtn, loopBtn);

  // Plein écran : le lecteur entier (vidéo + boutons de ralenti) remplit l'écran.
  // Si l'appareil ne sait pas faire ça (vieil iPad), on passe au plein écran de la vidéo seule.
  const fsBtn = btn('full', 'Plein écran', () => fullscreen(), 'fs');
  const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
  // Si l'appareil refuse (ou ne répond pas), le lecteur couvre simplement tout l'écran de l'app.
  let pseudo = false;
  const setPseudo = (on) => { pseudo = on; document.body.classList.toggle('fsopen', on); fsSync(); };
  function fullscreen() {
    if (pseudo) return setPseudo(false);
    if (fsEl()) return (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    const go = wrap.requestFullscreen || wrap.webkitRequestFullscreen;
    if (!go) return setPseudo(true);
    try {
      const r = go.call(wrap);
      r?.catch?.(() => { if (!fsEl()) setPseudo(true); });
    } catch { setPseudo(true); return; }
    setTimeout(() => { if (!fsEl() && !pseudo) setPseudo(true); }, 700);
  }
  const fsSync = () => {
    const on = fsEl() === wrap || pseudo;
    wrap.classList.toggle('isfs', on);
    fsBtn.innerHTML = on ? UI.exitfull : UI.full;
    fsBtn.setAttribute('aria-label', on ? 'Quitter le plein écran' : 'Plein écran');
  };
  document.addEventListener('fullscreenchange', fsSync);
  document.addEventListener('webkitfullscreenchange', fsSync);
  speedGroup.append(fsBtn);
  controls.append(mainGroup, speedGroup);

  wrap.append(v, bar, controls);

  return {
    el: wrap,
    // À appeler en quittant la fiche : arrête la vidéo et libère la mémoire.
    destroy() {
      document.removeEventListener('fullscreenchange', fsSync);
      document.removeEventListener('webkitfullscreenchange', fsSync);
      if (fsEl() === wrap) (document.exitFullscreen || document.webkitExitFullscreen)?.call(document);
      if (pseudo) document.body.classList.remove('fsopen');
      v.pause();
      v.removeAttribute('src');
      v.load();
    },
  };
}
