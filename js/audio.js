// Reproductor con Web Audio API: permite cortar el clip con precisión de milisegundos (0,2 s).
let ctx = null;
let current = null; // { source, gain }

function getCtx() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

const bufferCache = new Map();

export async function loadBuffer(url) {
  if (bufferCache.has(url)) return bufferCache.get(url);
  const promise = (async () => {
    const res = await fetch(url);
    if (!res.ok) throw new Error('No se pudo cargar el audio');
    const arr = await res.arrayBuffer();
    return await getCtx().decodeAudioData(arr);
  })();
  bufferCache.set(url, promise);
  promise.catch(() => bufferCache.delete(url));
  return promise;
}

export function stop() {
  if (!current) return;
  try { current.source.stop(); } catch {}
  current = null;
}

// Reproduce `duration` segundos desde `offset`. Devuelve una promesa que se resuelve al terminar.
export function play(buffer, offset, duration, { fadeOut = 0.015 } = {}) {
  stop();
  const ac = getCtx();
  const source = ac.createBufferSource();
  source.buffer = buffer;
  const gain = ac.createGain();
  source.connect(gain).connect(ac.destination);
  const t0 = ac.currentTime + 0.02;
  const fadeIn = Math.min(0.01, duration / 4);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(1, t0 + fadeIn);
  const f = Math.min(fadeOut, duration / 4);
  gain.gain.setValueAtTime(1, t0 + duration - f);
  gain.gain.linearRampToValueAtTime(0, t0 + duration);
  source.start(t0, offset, duration + 0.02);
  const entry = { source, gain };
  current = entry;
  return new Promise((resolve) => {
    source.onended = () => { if (current === entry) current = null; resolve(); };
  });
}

export function unlock() { getCtx(); }
