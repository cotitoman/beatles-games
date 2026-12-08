// Completa la letra: un fragmento de la canción con palabras ocultas.
// La letra la trae el servidor desde LRCLIB y las respuestas se corrigen en el servidor.
import { MODES, LYRICS } from '../config.js';
import { state, startLyrics, answerLyrics, refreshProfile } from '../supabase.js';
import { $, $$, esc, toast } from '../ui.js';

const prefs = { mode: 'facil', timed: false };

export async function renderLyrics(app) {
  let alive = true;
  let cleanupGame = null;
  const session = { rounds: 0, points: 0, perfect: 0 };

  function showSetup() {
    cleanupGame?.();
    cleanupGame = null;
    window.scrollTo(0, 0);
    app.innerHTML = `
      <section class="ly-setup">
        <p class="kicker">Juego 4</p>
        <h1 class="title-pepper">Completa la letra</h1>
        <p class="lead">Aparece un fragmento de una canción con palabras ocultas. Escríbelas y suma puntos por cada acierto
          (+50% si completas todo). Cuanto más difícil, más letra tendrás que recordar.</p>
        <div class="ly-toggle" role="radiogroup" aria-label="Modo de tiempo">
          <button type="button" role="radio" data-timed="0" aria-checked="${!prefs.timed}">∞ Sin tiempo</button>
          <button type="button" role="radio" data-timed="1" aria-checked="${prefs.timed}">⏱ Con tiempo <small>×1,5 pts</small></button>
        </div>
        <div class="mode-grid">
          ${Object.values(MODES).map((m) => `
            <button type="button" class="mode-card era-${m.era} mode-${m.id} ly-mode" data-mode="${m.id}">
              <span class="mode-clip ly-clock">${LYRICS.seconds[m.id]}<small>seg</small></span>
              <h3>${m.name}</h3>
              <p>${LYRICS.hides[m.id]}</p>
              <span class="mode-points">+${LYRICS.perBlank[m.id]} pts por palabra</span>
            </button>`).join('')}
        </div>
        <p class="muted small">Letras obtenidas en el momento desde <a href="https://lrclib.net" target="_blank" rel="noopener">LRCLIB</a>.
          Mayúsculas, tildes y signos no importan, y se acepta un error de tipeo en palabras de 5 letras o más.</p>
        ${state.session ? `<p class="muted tv-best">Tu mejor ronda: <strong>${state.profile?.best_letras ?? 0} pts</strong></p>`
          : '<p class="notice">Puedes jugar sin cuenta, pero para sumar puntos y aparecer en el ranking tienes que <strong>entrar</strong>.</p>'}
      </section>`;
    const syncClock = () => $$('.ly-clock').forEach((el) => el.parentElement && el.classList.toggle('off', !prefs.timed));
    $$('.ly-toggle button').forEach((b) => b.onclick = () => {
      prefs.timed = b.dataset.timed === '1';
      $$('.ly-toggle button').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
      syncClock();
    });
    syncClock();
    $$('.ly-mode').forEach((b) => b.onclick = () => { prefs.mode = b.dataset.mode; startRound(); });
  }

  async function startRound() {
    cleanupGame?.();
    const mode = MODES[prefs.mode];
    app.innerHTML = '<div class="loading"><span class="vinyl-spin"></span><p class="muted">Buscando una letra…</p></div>';
    let run;
    try {
      run = await startLyrics(mode.id, prefs.timed);
    } catch (err) {
      toast(/rápido/i.test(err.message) ? 'Espera unos segundos entre rondas.' : err.message || 'No se pudo empezar la ronda.', 'error');
      if (alive) showSetup();
      return;
    }
    if (!alive) return;

    const g = { timer: null, deadline: 0, sent: false };
    window.scrollTo(0, 0);
    app.innerHTML = `
      <section class="game ly-game era-${mode.era}">
        <div class="tv-hud">
          <div><p class="kicker">Completa la letra · ${mode.name}${run.timed ? ' · ⏱' : ''}</p>
            <h1 class="title-pepper ly-count">${run.blanks} ${run.blanks === 1 ? 'palabra' : 'palabras'}</h1></div>
          <div class="ta-hud-stats">
            <div><span>Rondas</span><strong id="ly-rounds">${session.rounds}</strong></div>
            <div><span>Puntos</span><strong id="ly-points">${session.points}</strong></div>
          </div>
        </div>
        <div class="stage ly-stage">
          ${run.timed ? `<div class="tv-timer"><div id="ly-timefill"></div><span id="ly-secs">${run.time_limit}</span></div>` : ''}
          <div class="ly-song">
            ${run.song.cover ? `<img src="${esc(run.song.cover.replace('600x600', '200x200'))}" alt="" />` : ''}
            <div><h2>${esc(run.song.title)}</h2><p class="muted">${esc(run.song.album)}</p></div>
          </div>
          <form class="ly-lyrics" id="ly-form" autocomplete="off">
            ${run.lines.map((parts) => `<p class="ly-line">${parts.map((p) => typeof p === 'string' ? esc(p) : blankInput(p)).join('')}</p>`).join('')}
            <div class="actions ly-actions" id="ly-actions">
              <button class="btn btn-lg" type="submit">Comprobar</button>
              <span class="muted small">Enter pasa a la siguiente palabra</span>
            </div>
          </form>
          <div id="ly-after"></div>
        </div>
      </section>`;

    const inputs = $$('.ly-blank');
    inputs.forEach((inp, i) => {
      inp.addEventListener('input', () => fit(inp));
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          if (i < inputs.length - 1) inputs[i + 1].focus(); else send();
        }
      });
      fit(inp);
    });
    inputs[0]?.focus();
    $('#ly-form').onsubmit = (e) => { e.preventDefault(); send(); };

    if (run.timed) {
      g.deadline = performance.now() + run.time_limit * 1000;
      g.timer = setInterval(() => {
        const left = (g.deadline - performance.now()) / 1000;
        const fill = $('#ly-timefill');
        if (!fill) return;
        fill.style.width = `${Math.max(0, (left / run.time_limit) * 100)}%`;
        $('#ly-secs').textContent = Math.max(0, Math.ceil(left));
        $('.tv-timer').classList.toggle('danger', left <= 10);
        if (left <= 0) send(true);
      }, 100);
    }
    cleanupGame = () => clearInterval(g.timer);

    async function send(timeout = false) {
      if (g.sent) return;
      g.sent = true;
      clearInterval(g.timer);
      inputs.forEach((i) => { i.readOnly = true; });
      $('#ly-actions').innerHTML = '<span class="vinyl-spin small"></span>';
      let res;
      try {
        res = await answerLyrics(run.run_id, inputs.map((i) => i.value));
      } catch (err) {
        toast('No se pudo corregir: ' + err.message, 'error');
        g.sent = false;
        inputs.forEach((i) => { i.readOnly = false; });
        $('#ly-actions').innerHTML = '<button class="btn btn-lg" type="submit">Comprobar</button>';
        return;
      }
      if (!alive) return;
      session.rounds++;
      session.points += res.points;
      if (res.perfect) session.perfect++;
      $('#ly-rounds').textContent = session.rounds;
      $('#ly-points').textContent = session.points;
      inputs.forEach((inp, i) => {
        const ok = res.results[i];
        inp.classList.add(ok ? 'ok' : 'ko');
        if (!ok) {
          const fix = document.createElement('span');
          fix.className = 'ly-fix';
          fix.textContent = res.solution[i];
          inp.after(fix);
          inp.title = `Era: ${res.solution[i]}`;
        }
      });
      $('#ly-actions').remove();
      const prevBest = state.profile?.best_letras || 0;
      const verdict = res.late ? '⏱ Fuera de tiempo: la ronda no suma puntos'
        : res.perfect ? '¡Perfecto! "All together now"'
        : timeout ? '⏱ Se acabó el tiempo'
        : res.correct ? `${res.correct} de ${res.total} correctas` : '"Help!" Ninguna correcta';
      $('#ly-after').innerHTML = `
        <p class="tv-verdict ${res.correct === res.total ? 'good' : res.correct ? '' : 'bad'}">${verdict}
          ${res.points ? `<span class="points-pop">+${res.points} pts</span>` : ''}</p>
        <p class="ta-saving" id="ly-saving">${state.session ? '' : 'Entra con tu cuenta para que tus rondas sumen puntos.'}</p>
        <div class="actions">
          <button class="btn btn-lg" id="ly-next">Siguiente canción →</button>
          <button class="btn-ghost" id="ly-change">Cambiar modo</button>
        </div>
        <p class="muted small">Sesión: ${session.rounds} ${session.rounds === 1 ? 'ronda' : 'rondas'} · ${session.points} pts · ${session.perfect} perfectas</p>`;
      $('#ly-next').onclick = startRound;
      $('#ly-change').onclick = showSetup;
      $('#ly-next').focus();
      if (state.session && res.points > 0) {
        await refreshProfile();
        const el = $('#ly-saving');
        if (el && alive) el.textContent = res.points > prevBest ? `🏆 ¡Nueva mejor ronda! +${res.points} pts guardados.` : `+${res.points} pts guardados en tu cuenta.`;
      }
    }
  }

  showSetup();
  return () => { alive = false; cleanupGame?.(); };
}

function blankInput(p) {
  const size = p.len ? p.len + 1 : 6;
  const ph = p.len ? (p.first ? p.first + '·'.repeat(p.len - 1) : '·'.repeat(p.len)) : '';
  return `<input class="ly-blank" data-b="${p.b}" style="--w:${size}ch" placeholder="${esc(ph)}"
    autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Palabra ${p.b + 1}" />`;
}

function fit(inp) {
  const base = parseFloat(inp.style.getPropertyValue('--w')) || 6;
  inp.style.width = `${Math.max(base, inp.value.length + 1)}ch`;
}
