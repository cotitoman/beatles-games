// Edge Function "lyrics": prepara una ronda de "Completa la letra".
// La letra se pide en el momento a LRCLIB (lrclib.net); la página nunca la guarda.
// Aquí se eligen las palabras ocultas y solo esas se guardan en lyrics_runs para corregir
// en el servidor (RPC answer_lyrics), así que el navegador nunca recibe las respuestas.
// Con game: 'guess' prepara "Adivina por la letra": versos con el título tapado; la canción
// y los versos de pista extra quedan en lyrics_runs y se corrigen con la RPC guess_lyrics.
import { createClient } from 'npm:@supabase/supabase-js@2';

const CATALOG_URL = 'https://cotitoman.github.io/beatles-games/data/catalog.json';
const UA = 'beatles-games-lyrics/1.0';
const TIERS: Record<string, string[]> = {
  facil: ['facil'], medio: ['facil', 'medio'], dificil: ['medio', 'dificil'], buff: ['dificil', 'buff'],
};
// lines: versos del fragmento · blanks: palabras sueltas ocultas · hideLines: versos completos ocultos
const RULES: Record<string, { lines: number; blanks?: number; hideLines?: number; hint: 'first' | 'len' | 'none'; time: number }> = {
  facil: { lines: 4, blanks: 3, hint: 'first', time: 45 },
  medio: { lines: 4, blanks: 6, hint: 'len', time: 60 },
  dificil: { lines: 5, hideLines: 2, hint: 'none', time: 90 },
  buff: { lines: 6, hideLines: 4, hint: 'none', time: 150 },
};
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
});

type Song = { id: number; title: string; album: string; tier: string };
type Catalog = { songs: Song[]; albums: { id: string; title: string; cover: string }[] };
let catalog: Catalog | null = null;
const lyricsCache = new Map<number, string[] | null>(); // solo en memoria de esta instancia

const norm = (s: string) => s.toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z0-9]/g, '');
const shuffle = <T>(a: T[]) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

async function getCatalog(): Promise<Catalog> {
  if (!catalog) catalog = await (await fetch(CATALOG_URL)).json();
  return catalog!;
}

async function getLines(song: Song): Promise<string[] | null> {
  if (lyricsCache.has(song.id)) return lyricsCache.get(song.id)!;
  let lines: string[] | null = null;
  try {
    const url = `https://lrclib.net/api/search?artist_name=${encodeURIComponent('The Beatles')}&track_name=${encodeURIComponent(song.title.replace(/\(.*?\)/g, '').trim())}`;
    const res = await fetch(url, { headers: { 'User-Agent': UA } });
    if (res.ok) {
      const want = norm(song.title);
      const hits = (await res.json()) as { artistName: string; trackName: string; plainLyrics: string | null; instrumental: boolean }[];
      const hit = hits.find((h) => /beatles/i.test(h.artistName) && !h.instrumental && h.plainLyrics && norm(h.trackName).startsWith(want));
      if (hit) {
        lines = hit.plainLyrics!.split('\n').map((l) => l.trim())
          .filter((l) => l && !/^[\[(].*[\])]$/.test(l) && l.split(/\s+/).length >= 2);
      }
    }
  } catch { /* LRCLIB caído: se prueba otra canción */ }
  lyricsCache.set(song.id, lines);
  return lines;
}

type Part = string | { b: number; len?: number; first?: string };

function buildRound(lines: string[], mode: string) {
  const rule = RULES[mode];
  // Evita fragmentos con versos repetidos dentro (estribillos tipo "yeah yeah")
  const starts = shuffle([...Array(Math.max(0, lines.length - rule.lines + 1)).keys()]);
  let start = starts[0] ?? 0;
  for (const s of starts) {
    const w = lines.slice(s, s + rule.lines);
    if (new Set(w.map((l) => l.toLowerCase())).size === w.length) { start = s; break; }
  }
  const frag = lines.slice(start, start + rule.lines);
  const tokens = frag.map((l) => l.split(/\s+/).map((raw) => {
    const m = raw.match(/^([^A-Za-z0-9']*)(.*?)([^A-Za-z0-9']*)$/)!;
    return { pre: m[1], core: m[2], post: m[3] };
  }));
  const hide = new Set<string>(); // "linea:palabra"
  if (rule.blanks) {
    const cands = tokens.flatMap((ws, li) => ws.map((w, wi) => ({ li, wi, w })))
      .filter(({ w }) => w.core.replace(/[^A-Za-z]/g, '').length >= 3);
    const strong = shuffle(cands.filter(({ w }) => w.core.length >= 4));
    const pick = [...strong, ...shuffle(cands.filter(({ w }) => w.core.length < 4))].slice(0, rule.blanks);
    pick.forEach(({ li, wi }) => hide.add(`${li}:${wi}`));
  } else {
    const lineIdx = shuffle([...Array(frag.length).keys()].slice(1)).slice(0, rule.hideLines);
    lineIdx.forEach((li) => tokens[li].forEach((w, wi) => { if (/[A-Za-z0-9]/.test(w.core)) hide.add(`${li}:${wi}`); }));
  }
  const answers: string[] = [];
  const out: Part[][] = tokens.map((ws, li) => {
    const parts: Part[] = [];
    ws.forEach((w, wi) => {
      const sep = wi ? ' ' : '';
      if (hide.has(`${li}:${wi}`)) {
        parts.push(sep + w.pre);
        const b: { b: number; len?: number; first?: string } = { b: answers.length };
        if (rule.hint !== 'none') b.len = w.core.length;
        if (rule.hint === 'first') b.first = (w.core.match(/[A-Za-z0-9]/) || [''])[0];
        parts.push(b);
        answers.push(w.core);
        if (w.post) parts.push(w.post);
      } else {
        parts.push(sep + w.pre + w.core + w.post);
      }
    });
    // une textos contiguos
    return parts.reduce<Part[]>((acc, p) => {
      if (typeof p === 'string' && typeof acc[acc.length - 1] === 'string') acc[acc.length - 1] += p;
      else if (p !== '') acc.push(p);
      return acc;
    }, []);
  });
  return { lines: out, answers };
}

// "Adivina por la letra": versos iniciales, segundos de límite y si se evita el estribillo con el título
const GUESS: Record<string, { lines: number; time: number; avoidTitle: boolean }> = {
  facil: { lines: 4, time: 30, avoidTitle: false },
  medio: { lines: 2, time: 30, avoidTitle: false },
  dificil: { lines: 1, time: 25, avoidTitle: true },
  buff: { lines: 1, time: 20, avoidTitle: true },
};
const EXTRA = 2; // versos que se revelan con cada fallo
const MASK = '▬▬▬';

const escRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function titleRes(title: string): RegExp[] {
  const base = title.replace(/\(.*?\)/g, '').split('/')[0].replace(/[!?.,]/g, '').trim();
  const variants = new Set([base, base.replace(/^the\s+/i, '')]);
  return [...variants].filter((v) => v.length >= 3)
    .map((v) => new RegExp(`\\b${v.split(/\s+/).map(escRe).join("[\\s,'!?.-]+")}\\b`, 'gi'));
}
const hasTitle = (line: string, res: RegExp[]) => res.some((re) => { re.lastIndex = 0; return re.test(line); });
const maskTitle = (line: string, res: RegExp[]) => res.reduce((l, re) => l.replace(re, MASK), line);

function buildGuess(lines: string[], song: Song, mode: string) {
  const rule = GUESS[mode];
  const res = titleRes(song.title);
  const need = rule.lines + EXTRA;
  const starts = shuffle([...Array(Math.max(0, lines.length - need + 1)).keys()]);
  const score = (s: number) => {
    const w = lines.slice(s, s + need);
    let bad = 0;
    if (new Set(w.map((l) => l.toLowerCase())).size !== w.length) bad += 1;
    if (rule.avoidTitle && w.slice(0, rule.lines).some((l) => hasTitle(l, res))) bad += 2;
    return bad;
  };
  const start = starts.reduce((best, s) => (score(s) < score(best) ? s : best), starts[0] ?? 0);
  const frag = lines.slice(start, start + need).map((l) => maskTitle(l, res));
  return { shown: frag.slice(0, rule.lines), extra: frag.slice(rule.lines) };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const { mode, timed, seen, game } = await req.json();
    if (!RULES[mode]) return json({ error: 'Modo inválido' }, 400);
    const guess = game === 'guess';

    let uid: string | null = null;
    const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    if (token.startsWith('ey')) {
      const { data } = await admin.auth.getUser(token);
      uid = data.user?.id ?? null;
    }
    if (uid) {
      const { data: recent } = await admin.from('lyrics_runs').select('id')
        .eq('user_id', uid).gt('started_at', new Date(Date.now() - 2000).toISOString()).limit(1);
      if (recent?.length) return json({ error: 'Demasiado rápido' }, 429);
    }

    const cat = await getCatalog();
    const seenSet = new Set<number>(Array.isArray(seen) ? seen.slice(-300).map(Number) : []);
    const pool = cat.songs.filter((s) => TIERS[mode].includes(s.tier));
    let cands = shuffle(pool.filter((s) => !seenSet.has(s.id)));
    if (cands.length < 5) cands = shuffle([...pool]);

    for (const song of cands.slice(0, 8)) {
      const lines = await getLines(song);
      if (guess) {
        if (!lines || lines.length < GUESS[mode].lines + EXTRA + 2) continue;
        const g = buildGuess(lines, song, mode);
        const key = norm(song.title.split('/')[0]);
        const accept = cat.songs.filter((s) => s.id !== song.id && norm(s.title.split('/')[0]) === key).map((s) => s.id);
        const time = GUESS[mode].time;
        const { data: run, error } = await admin.from('lyrics_runs').insert({
          user_id: uid, kind: 'guess', mode, timed: !!timed, time_limit: timed ? time : null, song_id: song.id,
          answers: g.extra, accept_ids: accept,
        }).select('id').single();
        if (error) throw error;
        return json({ run_id: run.id, mode, timed: !!timed, time_limit: timed ? time : null, lines: g.shown, attempts: 3 });
      }
      if (!lines || lines.length < RULES[mode].lines + 2) continue;
      const round = buildRound(lines, mode);
      if (!round.answers.length) continue;
      const rule = RULES[mode];
      const { data: run, error } = await admin.from('lyrics_runs').insert({
        user_id: uid, mode, timed: !!timed, time_limit: timed ? rule.time : null, song_id: song.id, answers: round.answers,
      }).select('id').single();
      if (error) throw error;
      const album = cat.albums.find((a) => a.id === song.album);
      return json({
        run_id: run.id, mode, timed: !!timed, time_limit: timed ? rule.time : null,
        song: { id: song.id, title: song.title, album: album?.title ?? '', cover: album?.cover ?? '' },
        lines: round.lines, blanks: round.answers.length,
      });
    }
    return json({ error: 'No se pudo obtener una letra. Intenta de nuevo.' }, 503);
  } catch (e) {
    return json({ error: String((e as Error)?.message ?? e) }, 500);
  }
});
