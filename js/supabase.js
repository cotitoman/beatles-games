import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

export const sb = createClient(SUPABASE_URL, SUPABASE_KEY);

const listeners = new Set();
export const state = { session: null, profile: null };

export function onAuthChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

async function loadProfile() {
  if (!state.session) { state.profile = null; return; }
  const { data } = await sb.from('profiles').select('*').eq('id', state.session.user.id).maybeSingle();
  state.profile = data;
}

export async function refreshProfile() {
  await loadProfile();
  listeners.forEach((fn) => fn(state));
}

export async function initAuth() {
  const { data } = await sb.auth.getSession();
  state.session = data.session;
  await loadProfile();
  sb.auth.onAuthStateChange(async (_event, session) => {
    const changed = (session?.user?.id || null) !== (state.session?.user?.id || null);
    state.session = session;
    if (changed) await refreshProfile();
  });
}

export async function signUp(email, password, username) {
  const { data, error } = await sb.auth.signUp({
    email, password,
    options: { data: { username }, emailRedirectTo: location.origin + location.pathname },
  });
  if (error) throw error;
  return data;
}

export async function signIn(email, password) {
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) throw error;
}

export async function signOut() {
  await sb.auth.signOut();
}

export async function recordWin(mode, songId) {
  const { data, error } = await sb.rpc('record_win', { p_mode: mode, p_song_id: songId });
  if (error) throw error;
  return data;
}

export async function startTimeAttack(mode, duration) {
  const { data, error } = await sb.rpc('start_timeattack', { p_mode: mode, p_duration: duration });
  if (error) throw error;
  return data;
}

export async function timeAttackHit(runId, songId) {
  const { data, error } = await sb.rpc('timeattack_hit', { p_run_id: runId, p_song_id: songId });
  if (error) throw error;
  return data;
}

// Preguntas ya vistas en este navegador (el servidor además recuerda las de cada cuenta),
// para que no se repitan hasta haber pasado por todo el banco de esa dificultad.
const SEEN_KEY = (mode) => `bg-trivia-seen-${mode}`;
function readSeen(mode) {
  try { return JSON.parse(localStorage.getItem(SEEN_KEY(mode))) || []; } catch { return []; }
}

// Completa la letra: la Edge Function "lyrics" trae la letra de LRCLIB y oculta palabras.
const LY_SEEN_KEY = (mode) => `bg-lyrics-seen-${mode}`;
export async function startLyrics(mode, timed) {
  let seen = [];
  try { seen = JSON.parse(localStorage.getItem(LY_SEEN_KEY(mode))) || []; } catch { /* nada */ }
  const { data, error } = await sb.functions.invoke('lyrics', { body: { mode, timed, seen } });
  if (error) {
    let msg = error.message;
    try { msg = (await error.context.json()).error || msg; } catch { /* sin cuerpo */ }
    throw new Error(msg);
  }
  try {
    const next = seen.filter((id) => id !== data.song.id).concat(data.song.id).slice(-150);
    localStorage.setItem(LY_SEEN_KEY(mode), JSON.stringify(next));
  } catch { /* nada */ }
  return data; // { run_id, song, lines, blanks, timed, time_limit }
}

export async function answerLyrics(runId, answers) {
  const { data, error } = await sb.rpc('answer_lyrics', { p_run_id: runId, p_answers: answers });
  if (error) throw error;
  return data; // { results[], solution[], correct, total, points, late, perfect }
}

// Adivina por la letra: misma Edge Function con game 'guess'. La canción no llega al navegador
// hasta que termina la ronda (RPC guess_lyrics).
const LG_SEEN_KEY = (mode) => `bg-lguess-seen-${mode}`;
function readLgSeen(mode) {
  try { return JSON.parse(localStorage.getItem(LG_SEEN_KEY(mode))) || []; } catch { return []; }
}
export async function startLyricsGuess(mode, timed) {
  const { data, error } = await sb.functions.invoke('lyrics', { body: { mode, timed, seen: readLgSeen(mode), game: 'guess' } });
  if (error) {
    let msg = error.message;
    try { msg = (await error.context.json()).error || msg; } catch { /* sin cuerpo */ }
    throw new Error(msg);
  }
  return data; // { run_id, lines, attempts, timed, time_limit }
}

// songId: id del catálogo de lo que escribió el jugador (-1 si no es ninguna canción, null = rendirse)
export async function guessLyrics(runId, songId, mode) {
  const { data, error } = await sb.rpc('guess_lyrics', { p_run_id: runId, p_song_id: songId });
  if (error) throw error;
  if (data.done && data.song_id) {
    try {
      const next = readLgSeen(mode).filter((id) => id !== data.song_id).concat(data.song_id).slice(-150);
      localStorage.setItem(LG_SEEN_KEY(mode), JSON.stringify(next));
    } catch { /* nada */ }
  }
  return data; // { correct, done, points, attempts, late, next_line, song_id }
}

export async function startTrivia(mode) {
  const seen = readSeen(mode);
  const { data, error } = await sb.rpc('start_trivia', { p_mode: mode, p_seen: seen });
  if (error) throw error;
  try {
    const ids = data.questions.map((q) => q.id);
    const next = seen.filter((id) => !ids.includes(id)).concat(ids).slice(-1500);
    localStorage.setItem(SEEN_KEY(mode), JSON.stringify(next));
  } catch { /* sin localStorage: el servidor sigue evitando repeticiones con cuenta */ }
  return data; // { run_id, questions: [{ id, question, options }] }
}

export async function answerTrivia(runId, pos, choice) {
  const { data, error } = await sb.rpc('answer_trivia', { p_run_id: runId, p_pos: pos, p_choice: choice });
  if (error) throw error;
  return data; // { correct, answer, fact, points, run_points, run_correct }
}

export async function getTimeAttackRuns({ mode = null, duration = null, limit = 50 } = {}) {
  let q = sb
    .from('timeattack_runs')
    .select('id, mode, duration_s, hits, points, started_at, profiles(username, avatar_url)')
    .gt('points', 0)
    .order('points', { ascending: false })
    .order('started_at', { ascending: true })
    .limit(limit);
  if (mode) q = q.eq('mode', mode);
  if (duration) q = q.eq('duration_s', duration);
  const { data, error } = await q;
  if (error) throw error;
  return data;
}

export async function getLeaderboard(column = 'points_total', limit = 50) {
  const { data, error } = await sb
    .from('profiles')
    .select('id, username, avatar_url, favorite_album, points_total, points_facil, points_medio, points_dificil, points_buff, points_contrarreloj, best_contrarreloj, points_trivia, best_trivia, points_letras, best_letras, points_lguess, hits_lguess, wins')
    .gt(column, 0)
    .order(column, { ascending: false })
    .order('created_at', { ascending: true })
    .limit(limit);
  if (error) throw error;
  return data;
}

export async function getProfileByName(username) {
  const { data, error } = await sb.from('profiles').select('*').ilike('username', username).maybeSingle();
  if (error) throw error;
  return data;
}

export async function updateProfile(patch) {
  const { error } = await sb.from('profiles').update(patch).eq('id', state.session.user.id);
  if (error) throw error;
  await refreshProfile();
}

export async function uploadAvatar(file) {
  const ext = (file.name.split('.').pop() || 'png').toLowerCase();
  const path = `${state.session.user.id}/avatar-${Date.now()}.${ext}`;
  const { error } = await sb.storage.from('avatars').upload(path, file, { upsert: true, contentType: file.type });
  if (error) throw error;
  const { data } = sb.storage.from('avatars').getPublicUrl(path);
  return data.publicUrl;
}

// ============ Amigos y chat ============
async function rpc(name, args) {
  const { data, error } = await sb.rpc(name, args);
  if (error) throw error;
  return data;
}
export const getSocial = () => rpc('get_social');                 // { friends, incoming, outgoing, chats }
export const getSocialCounts = () => rpc('social_counts');        // { requests, chat_requests, unread }
export const friendStatus = (a, b) => rpc('friend_status', { p_a: a, p_b: b }); // 'pending' | 'accepted' | null
export const sendFriendRequest = (userId) => rpc('send_friend_request', { p_user: userId });
export const respondFriendRequest = (id, accept) => rpc('respond_friend_request', { p_id: id, p_accept: accept });
export const removeFriend = (userId) => rpc('remove_friend', { p_user: userId });
export const sendMessage = (userId, body) => rpc('send_message', { p_user: userId, p_body: body });
export const respondChat = (convId, accept) => rpc('respond_chat', { p_conv: convId, p_accept: accept });
export const markChatRead = (convId) => rpc('mark_chat_read', { p_conv: convId });

export async function getFriendship(otherId) {
  const { data, error } = await sb.from('friendships').select('*')
    .or(`and(requester.eq.${otherId},addressee.eq.${state.session.user.id}),and(requester.eq.${state.session.user.id},addressee.eq.${otherId})`)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function getConversationWith(otherId) {
  const me = state.session.user.id;
  const [a, b] = me < otherId ? [me, otherId] : [otherId, me];
  const { data, error } = await sb.from('conversations').select('*').eq('user_a', a).eq('user_b', b).maybeSingle();
  if (error) throw error;
  return data;
}

export async function getMessages(convId, afterId = 0) {
  const { data, error } = await sb.from('messages').select('id, sender, body, created_at')
    .eq('conversation_id', convId).gt('id', afterId).order('id', { ascending: false }).limit(200);
  if (error) throw error;
  return data.reverse();
}

// Mensajes nuevos en tiempo real (con RLS: solo llegan los de mis chats)
export function subscribeMessages(convId, onMessage) {
  const ch = sb.channel(`chat-${convId}`)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${convId}` },
      (payload) => onMessage(payload.new))
    .subscribe();
  return () => sb.removeChannel(ch);
}