// Trivia: 10 preguntas con 4 alternativas. Las respuestas solo las conoce el servidor.
import { MODES, TRIVIA } from '../config.js';
import { state, startTrivia, answerTrivia, refreshProfile } from '../supabase.js';
import { $, $$, esc, toast } from '../ui.js';

const LETTERS = ['A', 'B', 'C', 'D'];
const prefs = { mode: 'facil' };

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export async function renderTrivia(app) {
  let alive = true;
  let cleanupGame = null;

  function showSetup() {
    cleanupGame?.();
    cleanupGame = null;
    window.scrollTo(0, 0);
    app.innerHTML = `
      <section class="tv-setup">
        <p class="kicker">Juego 3</p>
        <h1 class="title-pepper">Trivia Beatle</h1>
        <p class="lead">${TRIVIA.questions} preguntas con 4 alternativas. Tienes un tiempo límite para cada una, y cada respuesta correcta
          suma los puntos de su dificultad. Después de responder verás un dato curioso.</p>
        <div class="mode-grid">
          ${Object.values(MODES).map((m) => `
            <button type="button" class="mode-card era-${m.era} mode-${m.id} tv-mode" data-mode="${m.id}">
              <span class="mode-clip">${TRIVIA.seconds[m.id]}<small>seg</small></span>
              <h3>${m.name}</h3>
              <p>${TRIVIA.blurb[m.id]}</p>
              <span class="mode-points">+${m.points} pts por acierto</span>
            </button>`).join('')}
        </div>
        ${state.session ? `<p class="muted tv-best">Tu mejor partida de trivia: <strong>${state.profile?.best_trivia ?? 0} pts</strong></p>`
          : '<p class="notice">Puedes jugar sin cuenta, pero para sumar puntos y aparecer en el ranking tienes que <strong>entrar</strong>.</p>'}
      </section>`;
    $$('.tv-mode').forEach((b) => b.onclick = () => { prefs.mode = b.dataset.mode; startGame(); });
  }

  async function startGame() {
    const mode = MODES[prefs.mode];
    const seconds = TRIVIA.seconds[mode.id];
    app.innerHTML = '<div class="loading"><span class="vinyl-spin"></span></div>';
    let run;
    try {
      run = await startTrivia(mode.id);
    } catch (err) {
      toast(/rápido/i.test(err.message) ? 'Espera unos segundos entre partidas.' : 'No se pudo empezar la partida.', 'error');
      showSetup();
      return;
    }
    if (!alive) return;

    const g = { pos: 0, results: [], points: 0, correct: 0, timer: null, deadline: 0, locked: false, order: [] };
    const total = run.questions.length;

    window.scrollTo(0, 0);
    app.innerHTML = `
      <section class="game tv-game era-${mode.era}">
        <div class="tv-hud">
          <div><p class="kicker">Trivia · ${mode.name}</p><h1 class="title-pepper tv-count" id="tv-count">1 / ${total}</h1></div>
          <div class="ta-hud-stats">
            <div><span>Correctas</span><strong id="tv-correct">0</strong></div>
            <div><span>Puntos</span><strong id="tv-points">0</strong></div>
          </div>
        </div>
        <div class="tv-progress">${run.questions.map((_, i) => `<span data-i="${i}"></span>`).join('')}</div>
        <div class="stage tv-stage" id="tv-stage"></div>
      </section>`;

    function renderQuestion() {
      const q = run.questions[g.pos];
      g.order = shuffle([0, 1, 2, 3]); // orden visual aleatorio; se envía el índice original
      g.locked = false;
      $('#tv-count').textContent = `${g.pos + 1} / ${total}`;
      $('#tv-stage').innerHTML = `
        <div class="tv-timer"><div id="tv-timefill"></div><span id="tv-secs">${seconds}</span></div>
        <h2 class="tv-question">${esc(q.question)}</h2>
        <div class="tv-options">
          ${g.order.map((orig, i) => `
            <button class="tv-opt" data-orig="${orig}">
              <span class="tv-letter">${LETTERS[i]}</span><span>${esc(q.options[orig])}</span>
            </button>`).join('')}
        </div>
        <div class="tv-after" id="tv-after"></div>`;
      $$('.tv-opt').forEach((b) => b.onclick = () => answer(Number(b.dataset.orig)));
      g.deadline = performance.now() + seconds * 1000;
      clearInterval(g.timer);
      g.timer = setInterval(tick, 100);
    }

    function tick() {
      const left = (g.deadline - performance.now()) / 1000;
      const fill = $('#tv-timefill');
      if (!fill) return;
      fill.style.width = `${Math.max(0, (left / seconds) * 100)}%`;
      $('#tv-secs').textContent = Math.max(0, Math.ceil(left));
      $('.tv-timer').classList.toggle('danger', left <= 5);
      if (left <= 0) answer(-1);
    }

    async function answer(choice) {
      if (g.locked) return;
      g.locked = true;
      clearInterval(g.timer);
      $$('.tv-opt').forEach((b) => { b.disabled = true; if (Number(b.dataset.orig) === choice) b.classList.add('picked'); });
      let res;
      try {
        res = await answerTrivia(run.run_id, g.pos, choice);
      } catch (err) {
        toast('No se pudo comprobar la respuesta: ' + err.message, 'error');
        g.locked = false;
        $$('.tv-opt').forEach((b) => { b.disabled = false; b.classList.remove('picked'); });
        g.deadline = performance.now() + 5000; // pequeño margen para reintentar
        g.timer = setInterval(tick, 100);
        return;
      }
      if (!alive) return;
      g.points = res.run_points;
      g.correct = res.run_correct;
      g.results.push({ q: run.questions[g.pos], choice, ...res });
      $$('.tv-opt').forEach((b) => {
        const orig = Number(b.dataset.orig);
        if (orig === res.answer) b.classList.add('right');
        else if (orig === choice) b.classList.add('wrong');
        else b.classList.add('dim');
      });
      $(`.tv-progress [data-i="${g.pos}"]`).classList.add(res.correct ? 'ok' : 'ko');
      $('#tv-correct').textContent = g.correct;
      $('#tv-points').textContent = g.points;
      const last = g.pos === total - 1;
      $('#tv-after').innerHTML = `
        <p class="tv-verdict ${res.correct ? 'good' : 'bad'}">
          ${res.correct ? `✓ ¡Correcto! <span class="points-pop">+${MODES[mode.id].points} pts</span>` : choice === -1 ? '⏱ Se acabó el tiempo' : '✗ Incorrecto'}
        </p>
        ${res.fact ? `<p class="tv-fact"><strong>¿Sabías que…?</strong> ${esc(res.fact)}</p>` : ''}
        <button class="btn btn-lg" id="tv-next">${last ? 'Ver resultados' : 'Siguiente pregunta →'}</button>`;
      $('#tv-next').onclick = () => (last ? finish() : (g.pos++, renderQuestion()));
      $('#tv-next').focus();
    }

    const onKey = (e) => {
      if (!g.locked && ['1', '2', '3', '4', 'a', 'b', 'c', 'd'].includes(e.key.toLowerCase())) {
        const i = '1234'.includes(e.key) ? Number(e.key) - 1 : 'abcd'.indexOf(e.key.toLowerCase());
        const btn = $$('.tv-opt')[i];
        if (btn) btn.click();
      }
    };
    document.addEventListener('keydown', onKey);
    cleanupGame = () => { clearInterval(g.timer); document.removeEventListener('keydown', onKey); };

    async function finish() {
      cleanupGame();
      const prevBest = state.profile?.best_trivia || 0;
      const ratio = g.correct / total;
      const title = ratio === 1 ? '¡Perfecto! Eres un verdadero Beatle' : ratio >= 0.7 ? '¡Muy bien!' : ratio >= 0.4 ? 'Nada mal' : '"Help!"';
      window.scrollTo(0, 0);
      app.innerHTML = `
        <section class="game tv-game tv-results era-${mode.era}">
          <p class="kicker">Trivia · ${mode.name}</p>
          <h1 class="title-pepper">${title}</h1>
          <div class="ta-score">
            <div><span>Correctas</span><strong>${g.correct}/${total}</strong></div>
            <div><span>Puntos</span><strong>${g.points}</strong></div>
            <div><span>Dificultad</span><strong class="tv-small">${mode.name}</strong></div>
          </div>
          <p class="ta-saving" id="tv-saving">${state.session ? '' : 'Entra con tu cuenta para que tus partidas sumen puntos.'}</p>
          <div class="actions">
            <button class="btn btn-lg" id="tv-again">↻ Otra partida (${mode.name})</button>
            <button class="btn-ghost" id="tv-change">Cambiar dificultad</button>
          </div>
          <h2 class="ta-sub">Repaso</h2>
          <ol class="tv-review">
            ${g.results.map((r) => `
              <li class="${r.correct ? 'ok' : 'ko'}">
                <p class="tv-rq">${esc(r.q.question)}</p>
                <p>${r.correct ? '✓' : '✗'} <strong>${esc(r.q.options[r.answer])}</strong>
                  ${!r.correct && r.choice >= 0 ? `<span class="muted">· respondiste: ${esc(r.q.options[r.choice])}</span>` : ''}
                  ${r.choice === -1 ? '<span class="muted">· sin respuesta</span>' : ''}</p>
              </li>`).join('')}
          </ol>
        </section>`;
      $('#tv-again').onclick = startGame;
      $('#tv-change').onclick = showSetup;
      if (state.session && g.points > 0) {
        await refreshProfile();
        const el = $('#tv-saving');
        if (el && alive) el.textContent = g.points > prevBest ? `🏆 ¡Nuevo récord personal! +${g.points} pts guardados.` : `+${g.points} pts guardados en tu cuenta.`;
      }
    }

    renderQuestion();
  }

  showSetup();
  return () => { alive = false; cleanupGame?.(); };
}
