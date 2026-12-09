// Adivina por la letra: aparecen versos (con el título tapado) y hay que escribir la canción.
// Cada fallo revela un verso más. La letra la trae el servidor desde LRCLIB y la canción
// correcta solo se conoce en el servidor hasta que termina la ronda.
import { MODES, LYRICS_GUESS } from '../config.js';
import { loadCatalog, isCorrect, normalize } from '../catalog.js';
import { state, startLyricsGuess, guessLyrics, refreshProfile } from '../supabase.js';
import { $, $$, esc, toast } from '../ui.js';

const prefs = { mode: 'facil', timed: false };
const ATTEMPTS = 3;

export async function renderLyricsGuess(app) {
  let alive = true;
  let cleanupGame = null;
  const session = { rounds: 0, hits: 0, points: 0, streak: 0 };
  const cat = await loadCatalog();

  function showSetup() {
    cleanupGame?.();
    cleanupGame = null;
    window.scrollTo(0, 0);
    app.innerHTML = `
      <section class="ly-setup">
        <p class="kicker">Juego 5</p>
        <h1 class="title-pepper">Adivina por la letra</h1>
        <p class="lead">Lee unos versos (el título está tapado con ▬▬▬) y escribe de qué canción son.
          Tienes ${ATTEMPTS} intentos: cada fallo revela un verso más, pero el acierto vale menos (100% · 60% · 30%).</p>
        <div class="ly-toggle" role="radiogroup" aria-label="Modo de tiempo">
          <button type="button" role="radio" data-timed="0" aria-checked="${!prefs.timed}">∞ Sin tiempo</button>
          <button type="button" role="radio" data-timed="1" aria-checked="${prefs.timed}">⏱ Con tiempo <small>×1,5 pts</small></button>
        </div>
        <div class="mode-grid">
          ${Object.values(MODES).map((m) => `
            <button type="button" class="mode-card era-${m.era} mode-${m.id} lg-mode" data-mode="${m.id}">
              <span class="mode-clip ly-clock">${LYRICS_GUESS.seconds[m.id]}<small>seg</small></span>
              <h3>${m.name}</h3>
              <p>${LYRICS_GUESS.shows[m.id]}</p>
              <span class="mode-points">+${LYRICS_GUESS.points[m.id]} pts por acierto</span>
            </button>`).join('')}
        </div>
        <p class="muted small">Letras obtenidas en el momento desde <a href="https://lrclib.net" target="_blank" rel="noopener">LRCLIB</a>.
          Se aceptan pequeños errores de tipeo en el título.</p>
        ${state.session ? `<p class="muted tv-best">Tus aciertos: <strong>${state.profile?.hits_lguess ?? 0}</strong> · ${state.profile?.points_lguess ?? 0} pts</p>`
          : '<p class="notice">Puedes jugar sin cuenta, pero para sumar puntos y aparecer en el ranking tienes que <strong>entrar</strong>.</p>'}
      </section>`;
    const syncClock = () => $$('.ly-clock').forEach((el) => el.classList.toggle('off', !prefs.timed));
    $$('.ly-toggle button').forEach((b) => b.onclick = () => {
      prefs.timed = b.dataset.timed === '1';
      $$('.ly-toggle button').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
      syncClock();
    });
    syncClock();
    $$('.lg-mode').forEach((b) => b.onclick = () => { prefs.mode = b.dataset.mode; startRound(); });
  }

  async function startRound() {
    cleanupGame?.();
    const mode = MODES[prefs.mode];
    app.innerHTML = '<div class="loading"><span class="vinyl-spin"></span><p class="muted">Buscando unos versos…</p></div>';
    let run;
    try {
      run = await startLyricsGuess(mode.id, prefs.timed);
    } catch (err) {
      toast(/rápido/i.test(err.message) ? 'Espera un par de segundos entre rondas.' : err.message || 'No se pudo empezar la ronda.', 'error');
      if (alive) showSetup();
      return;
    }
    if (!alive) return;

    const g = { timer: null, deadline: 0, busy: false, over: false, attempts: 0, wrong: [] };
    window.scrollTo(0, 0);
    app.innerHTML = `
      <section class="game ly-game era-${mode.era}">
        <div class="tv-hud">
          <div><p class="kicker">Adivina por la letra · ${mode.name}${run.timed ? ' · ⏱' : ''}</p>
            <h1 class="title-pepper">¿Qué canción es?</h1></div>
          <div class="ta-hud-stats">
            <div><span>Aciertos</span><strong id="lg-hits">${session.hits}/${session.rounds}</strong></div>
            <div><span>Racha</span><strong id="lg-streak">${session.streak}</strong></div>
            <div><span>Puntos</span><strong id="lg-points">${session.points}</strong></div>
          </div>
        </div>
        <div class="stage ly-stage">
          ${run.timed ? `<div class="tv-timer"><div id="lg-timefill"></div><span id="lg-secs">${run.time_limit}</span></div>` : ''}
          <div class="ly-lyrics lg-lyrics" id="lg-lines">
            ${run.lines.map((l) => lineHtml(l)).join('')}
          </div>
          <div id="lg-play">
            <div class="attempts" id="lg-attempts"></div>
            <form id="lg-form" class="guess-form" autocomplete="off">
              <input id="lg-guess" placeholder="Escribe el nombre de la canción…" aria-label="Nombre de la canción" spellcheck="false" />
              <button class="btn" type="submit">Adivinar</button>
            </form>
            <ul class="wrong-list" id="lg-wrong"></ul>
            <div class="stage-foot"><button class="link" id="lg-giveup">Me rindo, ¿cuál era?</button></div>
          </div>
          <div id="lg-after"></div>
        </div>
      </section>`;
    drawAttempts();
    $('#lg-guess').focus();
    $('#lg-giveup').onclick = () => send(null, '');
    $('#lg-form').onsubmit = (e) => {
      e.preventDefault();
      const value = $('#lg-guess').value.trim();
      if (!value) return;
      // Busca primero coincidencia exacta y luego con tolerancia a errores de tipeo
      const v = normalize(value);
      const song = cat.songs.find((s) => normalize(s.title) === v || normalize(s.title.replace(/\s*\([^)]*\)/g, '')) === v)
        || cat.songs.find((s) => isCorrect(value, s.title)) || null;
      send(song ? song.id : -1, value);
    };

    if (run.timed) {
      g.deadline = performance.now() + run.time_limit * 1000;
      g.timer = setInterval(() => {
        const left = (g.deadline - performance.now()) / 1000;
        const fill = $('#lg-timefill');
        if (!fill) return;
        fill.style.width = `${Math.max(0, (left / run.time_limit) * 100)}%`;
        $('#lg-secs').textContent = Math.max(0, Math.ceil(left));
        $('.tv-timer').classList.toggle('danger', left <= 5);
        if (left <= 0) { clearInterval(g.timer); send(null, '', true); }
      }, 100);
    }
    cleanupGame = () => clearInterval(g.timer);

    function drawAttempts() {
      $('#lg-attempts').innerHTML = `
        ${Array.from({ length: ATTEMPTS }, (_, i) => `<span class="dot ${i < g.attempts ? 'used' : ''}"></span>`).join('')}
        <span class="muted">${ATTEMPTS - g.attempts} intento(s) restante(s)</span>`;
    }

    async function send(songId, typed, timeout = false) {
      if (g.busy || g.over) return;
      g.busy = true;
      const btn = $('#lg-form button');
      if (btn) btn.disabled = true;
      let res;
      try {
        res = await guessLyrics(run.run_id, songId, mode.id);
      } catch (err) {
        g.busy = false;
        if (btn) btn.disabled = false;
        toast('No se pudo comprobar: ' + err.message, 'error');
        return;
      }
      g.busy = false;
      if (!alive) return;
      g.attempts = res.attempts;
      if (!res.done) {
        if (btn) btn.disabled = false;
        g.wrong.push(typed);
        $('#lg-wrong').innerHTML = g.wrong.map((w) => `<li>✗ ${esc(w)}</li>`).join('');
        if (res.next_line) {
          $('#lg-lines').insertAdjacentHTML('beforeend', lineHtml(res.next_line, true));
        }
        drawAttempts();
        $('#lg-form').classList.remove('shake');
        void $('#lg-form').offsetWidth;
        $('#lg-form').classList.add('shake');
        $('#lg-guess').value = '';
        $('#lg-guess').focus();
        return;
      }
      finish(res, timeout, typed);
    }

    async function finish(res, timeout, typed) {
      g.over = true;
      clearInterval(g.timer);
      session.rounds++;
      if (res.correct) { session.hits++; session.streak++; session.points += res.points; } else session.streak = 0;
      $('#lg-hits').textContent = `${session.hits}/${session.rounds}`;
      $('#lg-streak').textContent = session.streak;
      $('#lg-points').textContent = session.points;
      if (!res.correct && typed) g.wrong.push(typed);

      const song = cat.songsById[res.song_id];
      const album = song && cat.albumsById[song.album];
      const verdict = res.late ? '⏱ Fuera de tiempo'
        : res.correct ? (res.attempts === 1 ? '¡A la primera!' : '¡Correcto!')
        : timeout ? '⏱ Se acabó el tiempo'
        : typed ? 'Se acabaron los intentos' : 'Era esta…';
      $('#lg-play').remove();
      $('#lg-after').innerHTML = `
        <div class="ly-song lg-reveal ${res.correct ? 'won' : 'lost'}">
          ${album?.cover ? `<img src="${esc(album.cover.replace('600x600', '200x200'))}" alt="" />` : ''}
          <div>
            <p class="tv-verdict ${res.correct ? 'good' : 'bad'}">${verdict}
              ${res.points ? `<span class="points-pop">+${res.points} pts</span>` : ''}</p>
            <h2>${esc(song?.title ?? 'Canción desconocida')}</h2>
            <p class="muted">${esc(album ? `${album.title} · ${album.year}` : '')}</p>
            ${g.wrong.length ? `<p class="muted small">Tus intentos: ${g.wrong.map(esc).join(' · ')}</p>` : ''}
          </div>
        </div>
        <p class="ta-saving" id="lg-saving">${state.session ? '' : 'Entra con tu cuenta para que tus aciertos sumen puntos.'}</p>
        <div class="actions">
          <button class="btn btn-lg" id="lg-next">Siguiente canción →</button>
          <button class="btn-ghost" id="lg-change">Cambiar modo</button>
        </div>`;
      $('#lg-next').onclick = startRound;
      $('#lg-change').onclick = showSetup;
      $('#lg-next').focus();
      if (state.session && res.points > 0) {
        await refreshProfile();
        const el = $('#lg-saving');
        if (el && alive) el.textContent = `+${res.points} pts guardados en tu cuenta.`;
      }
    }
  }

  showSetup();
  return () => { alive = false; cleanupGame?.(); };
}

function lineHtml(text, isNew = false) {
  const html = esc(text).replace(/▬▬▬/g, '<span class="lg-mask" title="Título oculto">▬▬▬</span>');
  return `<p class="ly-line${isNew ? ' lg-new' : ''}">${html}</p>`;
}
