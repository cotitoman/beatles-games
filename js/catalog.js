let cache = null;

export async function loadCatalog() {
  if (cache) return cache;
  const res = await fetch('data/catalog.json');
  const json = await res.json();
  const albumsById = Object.fromEntries(json.albums.map((a) => [a.id, a]));
  const songsById = Object.fromEntries(json.songs.map((s) => [s.id, s]));
  cache = { ...json, albumsById, songsById };
  return cache;
}

// Normaliza títulos y respuestas para comparar sin importar mayúsculas, tildes o puntuación
export function normalize(s) {
  return s
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[''`´]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/^the /, '')
    .trim();
}

function levenshtein(a, b) {
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[n];
}

function variants(title) {
  const out = new Set([normalize(title)]);
  const noParen = title.replace(/\s*\([^)]*\)/g, '').trim();
  if (noParen) out.add(normalize(noParen));
  // "Kansas City / Hey-Hey-Hey-Hey!" → "Kansas City"
  if (title.includes('/')) out.add(normalize(title.split('/')[0]));
  return [...out].filter(Boolean);
}

// ¿La respuesta coincide con el título? Tolera pequeños errores de tipeo.
export function isCorrect(guess, title) {
  const g = normalize(guess);
  if (!g) return false;
  return variants(title).some((v) => {
    if (g === v) return true;
    const tolerance = v.length >= 14 ? 2 : v.length >= 6 ? 1 : 0;
    return levenshtein(g, v) <= tolerance;
  });
}

// Pide a iTunes la URL del clip más reciente (por si la guardada caduca)
export async function freshPreview(song) {
  try {
    const res = await fetch(`https://itunes.apple.com/lookup?id=${song.id}&country=us`);
    const json = await res.json();
    return json.results?.[0]?.previewUrl || song.preview;
  } catch {
    return song.preview;
  }
}
