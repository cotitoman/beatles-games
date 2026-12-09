// Contrarreloj: adivina todas las canciones que puedas antes de que se acabe el tiempo.
import { MODES, TIME_ATTACK_DURATIONS } from '../config.js';
import { loadCatalog, isCorrect, freshPreview } from '../catalog.js';
import { loadBuffer, play, stop, unlock } from '../audio.js';
import { state, startTimeAttack, timeAttackHit, refreshProfile, getTimeAttackRuns } from '../supabase.js';
import { $, $$, esc, toast, avatar } from '../ui.js';
import { motif } from './eras.js';

const CLIP_OFFSET = 1.5;
const fmtClip = (m) => String(m.clip).replace('.', ',');
const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.max(0, Math.floor(s % 60))).padStart(2, '0')}`;

// Última configuración elegida (se recuerda en la sesión)
const prefs = { mode: 'facil', duration: 60 };

export async function renderTimeAttack(app) {
  let alive = true;
  let cleanupGame = null;

  async function showSetup() {
    cleanupGame?.();
    cleanupGame = null;
    const best = state.profile?.best_contrarreloj || 0;
    app.innerHTML = `
      <section class="ta-setup">
        <p class="kicker">Juego 2</p>
        <h1 class="title-pepper">Contrarreloj</h1>
        <p class="lead">Elige la dificultad y el tiempo total. Adivina todas las canciones que puedas antes de que el reloj llegue a cero:
          cada acierto suma los puntos de su dificultad. Puedes fallar sin límite o pasar a la siguiente.</p>

        <div class="ta-config panel">
          <h2 class="ta-step"><span>1</span> Dificultad</h2>
          <div class="ta-options" id="ta-modes">
            ${Object.values(MODES).map((m) => `
              <button type="button" class="ta-opt mode-opt-${m.id} ${m.id === prefs.mode ? 'on' : ''}" data-mode="${m.id}" aria-pressed="${m.id === prefs.mode}">
                <strong>${m.name}</strong><small>${fmtClip(m)} s de canción · +${m.points} pts</small>
              </button>`).join('')}
          </div>
          <h2 class="ta-step"><span>2</span> Tiempo total</h2>
          <div class="ta-options ta-durations" id="ta-durations">
            ${TIME_ATTACK_DURATIONS.map((d) => `
              <button type="button" class="ta-opt ${d === prefs.duration ? 'on' : ''}" data-duration="${d}" aria-pressed="${d === prefs.duration}">
                <strong class="ta-big">${d / 60}</strong><small>minuto${d > 60 ? 's' : ''}</small>
              </button>`).join('')}
          </div>
          <div class="ta-start">
            <button class="btn btn-lg" id="ta-go">⏱ ¡Empezar!</button>
            ${state.session ? `<span class="muted">Tu mejor partida: <strong>${best} pts</strong></span>`
              : '<span class="muted">Juega sin cuenta o <strong>entra</strong> para sumar puntos y aparecer en el ranking.</span>'}
          </div>
        </div>

        <h2 class="section-title"><span>Mejores partidas</span></h2>
        <div class="panel" id="ta-top"><div class="loading small"><span class="vinyl-spin"></span></div></div>
      </section>`;

    $$('#ta-modes [data-mode]').forEach((b) => b.onclick = () => {
      prefs.mode = b.dataset.mode;
      $$('#ta-modes [data-mode]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
    });
    $$('#ta-durations [data-duration]').forEach((b) => b.onclick = () => {
      prefs.duration = Number(b.dataset.duration);
      $$('#ta-durations [data-duration]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
    });
    $('#ta-go').onclick = () => { unlock(); startGame(); };

    try {
      const runs = await getTimeAttackRuns({ limit: 10 });
      const el = $('#ta-top');
      if (!alive || !el) return;
      el.innerHTML = runs.length ? runsTable(runs) : '<p class="muted center">Todavía no hay partidas. ¡Marca el primer récord!</p>';
    } catch { /* el ranking no bloquea el juego */ }
  }

  async function startGame() {
    const mode = MODES[prefs.mode];
    const duration = prefs.duration;
    const cat = await loadCatalog();
    const pool = cat.songs.filter((s) => mode.tiers.includes(s.tier));
    const used = new Set();

    const g = {
      runId: null, runP: null, endAt: 0, ended: false,
      current: null, queue: [], hits: [], missed: [],
      localPoints: 0, serverPoints: null, wrongs: 0,
      hitChain: Promise.resolve(), lastSent: 0, timer: null,
    };

    function pick() {
      let candidates = pool.filter((s) => !used.has(s.id));
      if (!candidates.length) { used.clear(); candidates = pool; }
      const song = candidates[Math.floor(Math.random() * candidates.length)];
      used.add(song.id);
      const bufferP = freshPreview(song).then(loadBuffer);
      bufferP.catch(() => {});
      return { song, bufferP };
    }
    const fill = () => { while (g.queue.length < 3) g.queue.push(pick()); };

    // Registrar la partida en el servidor (si hay sesión)
    if (state.session) {
      g.runP = startTimeAttack(mode.id, duration)
        .then((id) => { g.runId = id; return id; })
        .catch((err) => { toast(/rápido/i.test(err.message) ? 'Espera unos segundos entre partidas.' : 'No se pudo registrar la partida: esta no sumará puntos.', 'error'); return null; });
    }

    fill();
    if (location.hostname === 'localhost') window.__ta = g; // solo para pruebas locales

    window.scrollTo(0, 0);
    app.innerHTML = `
      <section class="game ta-game era-${mode.era}">
        <div class="ta-hud">
          <div class="ta-clock" id="ta-clock">${fmtTime(duration)}</div>
          <div class="ta-hud-stats">
            <div><span>Aciertos</span><strong id="ta-hits">0</strong></div>
            <div><span>Puntos</span><strong id="ta-points">0</strong></div>
            <div><span>Modo</span><strong class="ta-mode-name">${mode.name}</strong></div>
          </div>
        </div>
        <div class="ta-timebar"><div id="ta-timefill"></div></div>
        <div class="stage ta-stage" id="ta-stage">
          <div class="ta-countdown" id="ta-countdown">3</div>
        </div>
        <div class="ta-strip" id="ta-strip" aria-label="Canciones acertadas"></div>
      </section>`;

    // Cuenta atrás 3-2-1 (mientras precargan los clips)
    for (const n of ['3', '2', '1']) {
      const el = $('#ta-countdown');
      if (!alive || !el) return;
      el.textContent = n;
      el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
      await new Promise((r) => setTimeout(r, 800));
    }
    if (!alive) return;

    renderStage();
    g.endAt = performance.now() + duration * 1000;
    g.timer = setInterval(tick, 100);
    nextSong();

    function tick() {
      const left = (g.endAt - performance.now()) / 1000;
      const clock = $('#ta-clock');
      if (!clock) return;
      clock.textContent = fmtTime(Math.ceil(left));
      clock.classList.toggle('danger', left <= 10);
      $('#ta-timefill').style.width = `${Math.max(0, (left / duration) * 100)}%`;
      if (left <= 0) endGame();
    }

    function renderStage() {
      $('#ta-stage').innerHTML = `
        <div class="player ta-player">
          <button id="ta-play" class="play-disc is-loading" disabled aria-label="Repetir fragmento (Espacio)">
            <span class="disc">${motif('vinyl')}</span><span class="play-icon" aria-hidden="true">▶</span>
          </button>
          <div class="clip-info">
            <p class="ta-songno" id="ta-songno">Canción 1</p>
            <form id="ta-form" class="guess-form" autocomplete="off">
              <input id="ta-guess" placeholder="Escribe el nombre de la canción…" aria-label="Nombre de la canción" spellcheck="false" />
              <button class="btn" type="submit">Adivinar</button>
            </form>
            <div class="ta-actions">
              <button type="button" class="btn-ghost small" id="ta-replay">♫ Repetir <kbd>Espacio</kbd></button>
              <button type="button" class="btn-ghost small" id="ta-skip">Pasar → <kbd>Esc</kbd></button>
            </div>
            <p class="ta-feedback" id="ta-feedback" aria-live="polite"></p>
          </div>
        </div>`;
      $('#ta-play').onclick = playClip;
      $('#ta-replay').onclick = playClip;
      $('#ta-skip').onclick = skip;
      $('#ta-form').onsubmit = (e) => {
        e.preventDefault();
        const input = $('#ta-guess');
        const value = input.value.trim();
        if (!value || !g.current || g.ended) return;
        if (isCorrect(value, g.current.song.title)) {
          hit();
        } else {
          g.wrongs++;
          input.select();
          const form = $('#ta-form');
          form.classList.remove('shake'); void form.offsetWidth; form.classList.add('shake');
          feedback(`✗ No es "${value}"`, 'bad');
        }
      };
    }

    function feedback(text, kind) {
      const el = $('#ta-feedback');
      if (!el) return;
      el.textContent = text;
      el.className = `ta-feedback ${kind}`;
    }

    async function nextSong() {
      if (g.ended) return;
      fill();
      const p = g.queue.shift();
      fill();
      g.current = { song: p.song, buffer: null };
      const n = g.hits.length + g.missed.length + 1;
      $('#ta-songno').textContent = `Canción ${n}`;
      const btn = $('#ta-play');
      btn.classList.add('is-loading'); btn.disabled = true;
      const input = $('#ta-guess');
      input.value = '';
      input.focus();
      try {
        const buffer = await p.bufferP;
        if (g.ended || g.current?.song !== p.song) return;
        g.current.buffer = buffer;
        btn.classList.remove('is-loading'); btn.disabled = false;
        playClip();
      } catch {
        if (!g.ended && g.current?.song === p.song) nextSong(); // clip roto: siguiente sin penalizar
      }
    }

    async function playClip() {
      if (!g.current?.buffer || g.ended) return;
      const btn = $('#ta-play');
      btn?.classList.add('spinning');
      await play(g.current.buffer, CLIP_OFFSET, mode.clip);
      btn?.classList.remove('spinning');
    }

    function hit() {
      const song = g.current.song;
      const album = cat.albumsById[song.album];
      g.hits.push(song);
      g.localPoints += mode.points;
      $('#ta-hits').textContent = g.hits.length;
      $('#ta-points').textContent = g.localPoints;
      feedback(`✓ ${song.title} · +${mode.points}`, 'good');
      const strip = $('#ta-strip');
      strip.insertAdjacentHTML('afterbegin', `<img src="${esc(album.cover.replace('600x600', '100x100'))}" alt="${esc(song.title)}" title="${esc(song.title)}" />`);
      stop();
      sendHit(song.id);
      nextSong();
    }

    function skip() {
      if (!g.current || g.ended) return;
      g.missed.push(g.current.song);
      feedback(`Era "${g.current.song.title}"`, 'skip');
      stop();
      nextSong();
    }

    // Los aciertos se envían en orden, con ≥1,1 s entre ellos (límite del servidor)
    function sendHit(songId) {
      if (!g.runP) return;
      g.hitChain = g.hitChain.then(async () => {
        const runId = await g.runP;
        if (!runId) return;
        const wait = g.lastSent + 1100 - Date.now();
        if (wait > 0) await new Promise((r) => setTimeout(r, wait));
        g.lastSent = Date.now();
        try {
          g.serverPoints = await timeAttackHit(runId, songId);
        } catch (err) {
          console.warn('Acierto no registrado', err.message);
        }
      });
    }

    const onKey = (e) => {
      if (g.ended) return;
      if (e.key === 'Escape') { e.preventDefault(); skip(); }
      if (e.key === ' ' && document.activeElement?.id !== 'ta-guess') { e.preventDefault(); playClip(); }
      // Espacio con el input vacío también repite el fragmento
      if (e.key === ' ' && document.activeElement?.id === 'ta-guess' && !e.target.value) { e.preventDefault(); playClip(); }
    };
    document.addEventListener('keydown', onKey);

    cleanupGame = () => {
      g.ended = true;
      clearInterval(g.timer);
      stop();
      document.removeEventListener('keydown', onKey);
    };

    async function endGame() {
      if (g.ended) return;
      if (g.current && !g.hits.includes(g.current.song)) g.missed.push(g.current.song);
      cleanupGame();
      const prevBest = state.profile?.best_contrarreloj || 0;

      const coverOf = (s) => cat.albumsById[s.album].cover.replace('600x600', '200x200');
      window.scrollTo(0, 0);
      app.innerHTML = `
        <section class="game ta-game ta-results era-${mode.era}">
          <p class="kicker">Contrarreloj · ${mode.name} · ${duration / 60} min</p>
          <h1 class="title-pepper">¡Tiempo!</h1>
          <div class="ta-score">
            <div><span>Aciertos</span><strong>${g.hits.length}</strong></div>
            <div><span>Puntos</span><strong id="ta-final">${g.localPoints}</strong></div>
            <div><span>Pasadas</span><strong>${g.missed.length}</strong></div>
          </div>
          <p class="ta-saving muted" id="ta-saving">${state.session ? (g.hits.length ? 'Guardando puntos…' : '') : 'Entra con tu cuenta para que tus partidas sumen puntos.'}</p>
          <div class="actions">
            <button class="btn btn-lg" id="ta-again">↻ Otra vez (${mode.name}, ${duration / 60} min)</button>
            <button class="btn-ghost" id="ta-change">Cambiar dificultad o tiempo</button>
          </div>
          ${g.hits.length ? `<h2 class="ta-sub">Acertaste</h2>
            <div class="ta-grid">${g.hits.map((s) => `<figure><img src="${esc(coverOf(s))}" alt="" /><figcaption>${esc(s.title)}</figcaption></figure>`).join('')}</div>` : ''}
          ${g.missed.length ? `<h2 class="ta-sub">Se te escaparon</h2>
            <div class="ta-grid missed">${g.missed.map((s) => `<figure><img src="${esc(coverOf(s))}" alt="" /><figcaption>${esc(s.title)}</figcaption></figure>`).join('')}</div>` : ''}
        </section>`;
      $('#ta-again').onclick = () => { unlock(); startGame(); };
      $('#ta-change').onclick = showSetup;

      if (state.session && g.hits.length) {
        await g.hitChain;
        await refreshProfile();
        if (!alive) return;
        const saved = g.serverPoints ?? 0;
        const el = $('#ta-saving');
        if (!el) return;
        if (saved === g.localPoints) {
          el.innerHTML = saved > prevBest ? `🏆 ¡Nuevo récord personal! +${saved} pts guardados en tu cuenta.` : `+${saved} pts guardados en tu cuenta.`;
          el.classList.add('ok');
        } else {
          el.textContent = `Se guardaron ${saved} de ${g.localPoints} pts (algún acierto no llegó al servidor).`;
        }
      }
    }
  }

  await showSetup();
  return () => { alive = false; cleanupGame?.(); };
}

const DUR_LABEL = (d) => `${d / 60} min`;

export function runsTable(runs) {
  return `<table class="rank-table">
    <thead><tr><th>#</th><th>Jugador</th><th class="col-mode">Modo</th><th class="num">Aciertos</th><th class="num">Puntos</th></tr></thead>
    <tbody>${runs.map((r, i) => `
      <tr>
        <td><span class="rank-pos pos-${i + 1}">${i + 1}</span></td>
        <td><a class="rank-user" href="#/u/${encodeURIComponent(r.profiles?.username || '')}">${avatar(r.profiles, 34)}<span class="rank-name">${esc(r.profiles?.username || '—')}<small class="rank-sub">${MODES[r.mode].name} · ${DUR_LABEL(r.duration_s)}</small></span></a></td>
        <td class="col-mode"><span class="pill pill-${r.mode}">${MODES[r.mode].name}</span> <span class="muted small">${DUR_LABEL(r.duration_s)}</span></td>
        <td class="num">${r.hits}</td>
        <td class="num"><strong>${r.points}</strong></td>
      </tr>`).join('')}</tbody>
  </table>`;
}
