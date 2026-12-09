import { MODES, MAX_ATTEMPTS, REVEAL_SECONDS } from '../config.js';
import { loadCatalog, isCorrect, freshPreview } from '../catalog.js';
import { loadBuffer, play, stop, unlock } from '../audio.js';
import { state, recordWin, refreshProfile } from '../supabase.js';
import { $, esc, toast } from '../ui.js';
import { motif } from './eras.js';

// Estado de la sesión de juego (se mantiene al cambiar de dificultad)
const run = { streak: 0, best: 0, points: 0, played: new Set() };

const CLIP_OFFSET = 1.5; // saltamos el fade-in inicial del clip de iTunes

function modeChips(active) {
  return `<div class="mode-chips" role="tablist">${Object.values(MODES).map((m) => `
    <a role="tab" aria-selected="${m.id === active}" class="chip chip-${m.id} ${m.id === active ? 'on' : ''}" href="#/jugar/adivina/${m.id}">
      ${m.name}<small>${String(m.clip).replace('.', ',')} s · ${m.points} pts</small></a>`).join('')}</div>`;
}

export async function renderGamePicker(app) {
  app.innerHTML = `
    <section class="picker">
      <p class="kicker">Juego 1</p>
      <h1 class="title-pepper">Adivina la canción</h1>
      <p class="lead">Escucha un fragmento y escribe el nombre de la canción. Tienes ${MAX_ATTEMPTS} intentos por canción.
        Cada acierto suma puntos a tu cuenta según la dificultad.</p>
      <div class="mode-grid">
        ${Object.values(MODES).map((m) => `
          <a class="mode-card era-${m.era} mode-${m.id}" href="#/jugar/adivina/${m.id}">
            <span class="mode-clip">${String(m.clip).replace('.', ',')}<small>seg</small></span>
            <h3>${m.name}</h3>
            <p>${m.blurb}</p>
            <span class="mode-points">+${m.points} pts por acierto</span>
          </a>`).join('')}
      </div>
      <a class="ta-banner" href="#/jugar/contrarreloj">
        <span class="ta-banner-clock" aria-hidden="true">⏱</span>
        <span><strong>Contrarreloj</strong> — elige dificultad y tiempo total (1, 2 o 3 min) y adivina todas las canciones que puedas.</span>
        <span class="btn small">Jugar →</span>
      </a>
      <a class="ta-banner tv-banner" href="#/jugar/trivia">
        <span class="ta-banner-clock" aria-hidden="true">?</span>
        <span><strong>Trivia Beatle</strong> — 10 preguntas con 4 alternativas, de lo básico a datos extremos para Beatles Buffs.</span>
        <span class="btn small">Jugar →</span>
      </a>
      <a class="ta-banner ly-banner" href="#/jugar/letras">
        <span class="ta-banner-clock" aria-hidden="true">✎</span>
        <span><strong>Completa la letra</strong> — rellena las palabras que faltan, con o sin reloj. En Beatles Buff, versos enteros de memoria.</span>
        <span class="btn small">Jugar →</span>
      </a>
      <a class="ta-banner ly-banner lg-banner" href="#/jugar/adivina-letra">
        <span class="ta-banner-clock" aria-hidden="true">❝</span>
        <span><strong>Adivina por la letra</strong> — lee unos versos con el título tapado y adivina la canción, con o sin reloj.</span>
        <span class="btn small">Jugar →</span>
      </a>
      ${state.session ? '' : '<p class="notice">Puedes jugar sin cuenta, pero para sumar puntos y aparecer en el ranking tienes que <strong>entrar</strong>.</p>'}
    </section>`;
}

export async function renderGuessSong(app, modeId) {
  const mode = MODES[modeId];
  if (!mode) { location.hash = '#/jugar'; return; }
  const cat = await loadCatalog();
  const pool = cat.songs.filter((s) => mode.tiers.includes(s.tier));

  let round = null;     // { song, buffer, attempts, wrong[], status }
  let nextPick = null;  // precarga de la siguiente canción
  let alive = true;

  app.innerHTML = `
    <section class="game era-${mode.era} game-${mode.id}">
      <div class="game-head">
        <div>
          <p class="kicker">Adivina la canción</p>
          <h1 class="title-pepper">${mode.name}</h1>
        </div>
        ${modeChips(mode.id)}
      </div>
      <div class="game-stats">
        <div><span>Racha</span><strong id="st-streak">${run.streak}</strong></div>
        <div><span>Mejor racha</span><strong id="st-best">${run.best}</strong></div>
        <div><span>Puntos de esta sesión</span><strong id="st-points">${run.points}</strong></div>
        <div><span>Tu total</span><strong id="st-total">${state.profile ? state.profile.points_total : '—'}</strong></div>
      </div>
      <div id="stage" class="stage"></div>
    </section>`;

  const stage = $('#stage');

  function pick() {
    let candidates = pool.filter((s) => !run.played.has(s.id));
    if (!candidates.length) {
      pool.forEach((s) => run.played.delete(s.id));
      candidates = pool;
    }
    const song = candidates[Math.floor(Math.random() * candidates.length)];
    run.played.add(song.id);
    const bufferP = freshPreview(song).then(loadBuffer);
    bufferP.catch(() => {});
    return { song, bufferP };
  }

  async function newRound() {
    stop();
    const p = nextPick || pick();
    nextPick = null;
    round = { song: p.song, bufferP: p.bufferP, buffer: null, attempts: 0, wrong: [], status: 'playing', listens: 0 };
    renderPlaying();
    try {
      round.buffer = await p.bufferP;
      if (!alive) return;
      $('#play')?.classList.remove('is-loading');
      $('#play')?.removeAttribute('disabled');
    } catch {
      toast('No se pudo cargar este clip, probamos con otra canción.', 'error');
      setTimeout(() => alive && newRound(), 600);
    }
  }

  function updateStats() {
    $('#st-streak').textContent = run.streak;
    $('#st-best').textContent = run.best;
    $('#st-points').textContent = run.points;
    $('#st-total').textContent = state.profile ? state.profile.points_total : '—';
  }

  function renderPlaying() {
    stage.innerHTML = `
      <div class="player">
        <button id="play" class="play-disc is-loading" disabled aria-label="Escuchar fragmento">
          <span class="disc">${motif('vinyl')}</span>
          <span class="play-icon" aria-hidden="true">▶</span>
        </button>
        <div class="clip-info">
          <div class="clip-bar"><div class="clip-fill" id="clip-fill"></div></div>
          <p class="muted"><strong>${String(mode.clip).replace('.', ',')} s</strong> de canción · puedes repetir el fragmento las veces que quieras</p>
        </div>
      </div>
      <div class="attempts" aria-label="Intentos">
        ${Array.from({ length: MAX_ATTEMPTS }, (_, i) => `<span class="dot ${i < round.attempts ? 'used' : ''}"></span>`).join('')}
        <span class="muted">${MAX_ATTEMPTS - round.attempts} intento(s) restante(s)</span>
      </div>
      <form id="guess-form" class="guess-form" autocomplete="off">
        <input id="guess" name="guess" placeholder="Escribe el nombre de la canción…" aria-label="Nombre de la canción" spellcheck="false" />
        <button class="btn" type="submit">Adivinar</button>
      </form>
      <ul class="wrong-list">${round.wrong.map((w) => `<li>✗ ${esc(w)}</li>`).join('')}</ul>
      <div class="stage-foot"><button class="link" id="giveup">Me rindo, ¿cuál era?</button></div>`;

    if (round.buffer) { $('#play').classList.remove('is-loading'); $('#play').removeAttribute('disabled'); }
    $('#play').onclick = playClip;
    $('#giveup').onclick = () => finish(false);
    $('#guess-form').onsubmit = (e) => {
      e.preventDefault();
      const input = $('#guess');
      const value = input.value.trim();
      if (!value) return;
      if (isCorrect(value, round.song.title)) return finish(true);
      round.attempts++;
      round.wrong.push(value);
      if (round.attempts >= MAX_ATTEMPTS) return finish(false);
      renderPlaying();
      $('#guess-form').classList.add('shake');
      $('#guess').focus();
    };
    $('#guess').focus();
  }

  async function playClip() {
    if (!round?.buffer) return;
    unlock();
    round.listens++;
    const fill = $('#clip-fill');
    const btn = $('#play');
    fill.style.transition = 'none';
    fill.style.width = '0%';
    void fill.offsetWidth;
    fill.style.transition = `width ${mode.clip}s linear`;
    fill.style.width = '100%';
    btn.classList.add('spinning');
    await play(round.buffer, CLIP_OFFSET, mode.clip);
    btn?.classList.remove('spinning');
    $('#guess')?.focus();
  }

  async function finish(won) {
    if (round.status !== 'playing') return;
    round.status = won ? 'won' : 'lost';
    const song = round.song;
    const album = cat.albumsById[song.album];
    let pointsLine = '';
    if (won) {
      run.streak++;
      run.best = Math.max(run.best, run.streak);
      if (state.session) {
        pointsLine = `<span class="points-pop" id="pts">+${mode.points} pts</span>`;
      } else {
        pointsLine = `<span class="muted">Entra con tu cuenta para guardar los +${mode.points} pts.</span>`;
      }
    } else {
      run.streak = 0;
    }
    updateStats();

    stage.innerHTML = `
      <div class="reveal ${won ? 'won' : 'lost'}">
        <div class="sleeve">
          <div class="record">${motif('vinyl')}</div>
          <img src="${esc(album.cover)}" alt="Portada de ${esc(album.title)}" />
        </div>
        <div class="reveal-info">
          <p class="verdict">${won ? (round.attempts === 0 ? '¡A la primera!' : '¡Correcto!') : (round.wrong.length ? 'Se acabaron los intentos' : 'Era esta…')} ${pointsLine}</p>
          <h2 class="song-title">${esc(song.title)}</h2>
          <p class="song-meta">${esc(album.title)} · ${album.year}${album.id === 'past-masters' ? ' · single / rareza' : ''}</p>
          <div class="eq" aria-hidden="true"><span></span><span></span><span></span><span></span><span></span></div>
          <div class="actions">
            <button class="btn btn-lg" id="next">Siguiente canción →</button>
            <button class="btn-ghost" id="again">♫ Escuchar otra vez</button>
          </div>
          <p class="muted small">¿Seguir en <strong>${mode.name}</strong> o cambiar de dificultad?</p>
          ${modeChips(mode.id)}
        </div>
      </div>`;

    $('#next').onclick = () => newRound();
    $('#again').onclick = () => playReveal();
    $('#next').focus();
    playReveal();

    // Precarga la siguiente canción mientras suena esta
    nextPick = pick();

    if (won && state.session) {
      try {
        const pts = await recordWin(mode.id, song.id);
        run.points += pts;
        await refreshProfile();
        if (alive) updateStats();
      } catch (err) {
        $('#pts')?.classList.add('fail');
        toast(/rápido/i.test(err.message) ? 'Vas muy rápido: este acierto no sumó puntos.' : 'No se pudieron guardar los puntos.', 'error');
      }
    }
  }

  async function playReveal() {
    if (!round.buffer) return;
    const eq = stage.querySelector('.eq');
    eq?.classList.add('on');
    const dur = Math.min(mode.clip + REVEAL_SECONDS, round.buffer.duration - CLIP_OFFSET);
    await play(round.buffer, CLIP_OFFSET, dur, { fadeOut: 0.6 });
    eq?.classList.remove('on');
  }

  const onKey = (e) => {
    if (!round) return;
    if (round.status !== 'playing' && e.key === 'Enter' && document.activeElement?.tagName !== 'BUTTON') newRound();
    if (round.status === 'playing' && e.key === ' ' && document.activeElement?.id !== 'guess') { e.preventDefault(); playClip(); }
  };
  document.addEventListener('keydown', onKey);

  newRound();

  return () => {
    alive = false;
    stop();
    document.removeEventListener('keydown', onKey);
  };
}
