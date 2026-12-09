import { getLeaderboard, getTimeAttackRuns, state } from '../supabase.js';
import { MODES, TIME_ATTACK_DURATIONS } from '../config.js';
import { esc, avatar } from '../ui.js';
import { runsTable } from './time-attack.js';

const TABS = [
  { id: 'general', name: 'General', col: 'points_total', era: 'late' },
  ...Object.values(MODES).map((m) => ({ id: m.id, name: m.name, col: `points_${m.id}`, era: m.era })),
  { id: 'contrarreloj', name: '⏱ Contrarreloj', col: 'points_contrarreloj', era: 'studio' },
  { id: 'trivia', name: '? Trivia', col: 'points_trivia', era: 'beatlemania' },
  { id: 'letras', name: '✎ Letras', col: 'points_letras', best: 'best_letras', era: 'psychedelic' },
  { id: 'adivinaletra', name: '❝ Por la letra', col: 'points_lguess', era: 'late' },
];

export async function renderRanking(app, tabId = 'general') {
  const tab = TABS.find((t) => t.id === tabId) || TABS[0];
  app.innerHTML = `
    <section class="ranking era-${tab.era}">
      <p class="kicker">Clasificación</p>
      <h1 class="title-pepper">Ranking ${tab.id === 'general' ? 'general' : '· ' + tab.name}</h1>
      <div class="tabs" role="tablist">
        ${TABS.map((t) => `<a role="tab" aria-selected="${t.id === tab.id}" class="tab ${t.id === tab.id ? 'on' : ''}" href="#/ranking/${t.id}">${t.name}</a>`).join('')}
      </div>
      <div id="rank-body" class="panel"><div class="loading small"><span class="vinyl-spin"></span></div></div>
      ${tab.id === 'contrarreloj' ? `
        <h2 class="section-title ta-runs-title"><span>Mejores partidas</span></h2>
        <div class="tabs ta-filter" id="ta-filter">
          <button class="tab on" data-mode="">Todas</button>
          ${Object.values(MODES).map((m) => `<button class="tab" data-mode="${m.id}">${m.name}</button>`).join('')}
          <span class="ta-filter-sep"></span>
          <button class="tab on" data-dur="">Cualquier tiempo</button>
          ${TIME_ATTACK_DURATIONS.map((d) => `<button class="tab" data-dur="${d}">${d / 60} min</button>`).join('')}
        </div>
        <div id="ta-runs" class="panel"></div>` : ''}
    </section>`;

  if (tab.id === 'contrarreloj') setupRuns();

  const rows = await getLeaderboard(tab.col, 100);
  const body = document.getElementById('rank-body');
  if (!body) return;
  if (!rows.length) {
    const playHref = tab.id === 'contrarreloj' ? '#/jugar/contrarreloj' : tab.id === 'trivia' ? '#/jugar/trivia' : tab.id === 'letras' ? '#/jugar/letras' : tab.id === 'adivinaletra' ? '#/jugar/adivina-letra' : `#/jugar/adivina/${tab.id === 'general' ? 'facil' : tab.id}`;
    body.innerHTML = `<p class="center muted">Nadie ha sumado puntos aquí todavía. <a class="link" href="${playHref}">¡Juega y sé el primero!</a></p>`;
    return;
  }
  const me = state.session?.user?.id;
  body.innerHTML = `
    ${rows.length >= 3 ? `<div class="podium">
      ${[1, 0, 2].map((i) => rows[i] ? `
        <a class="podium-step p${i + 1}" href="#/u/${encodeURIComponent(rows[i].username)}">
          ${avatar(rows[i], i === 0 ? 84 : 64)}
          <strong>${esc(rows[i].username)}</strong>
          <span>${rows[i][tab.col]} pts</span>
          <div class="step">${i + 1}</div>
        </a>` : '').join('')}
    </div>` : ''}
    <table class="rank-table">
      <thead><tr><th>#</th><th>Jugador</th><th class="num">${tab.id === 'letras' ? 'Mejor ronda' : tab.id === 'contrarreloj' || tab.id === 'trivia' ? 'Mejor partida' : 'Aciertos'}</th><th class="num">Puntos</th></tr></thead>
      <tbody>
        ${rows.map((r, i) => `
          <tr class="${r.id === me ? 'me-row' : ''}">
            <td><span class="rank-pos pos-${i + 1}">${i + 1}</span></td>
            <td><a class="rank-user" href="#/u/${encodeURIComponent(r.username)}">${avatar(r, 34)}<span class="rank-name">${esc(r.username)}</span></a></td>
            <td class="num">${tab.id === 'contrarreloj' ? r.best_contrarreloj : tab.id === 'trivia' ? r.best_trivia : tab.id === 'letras' ? r.best_letras : tab.id === 'adivinaletra' ? r.hits_lguess : r.wins}</td>
            <td class="num"><strong>${r[tab.col]}</strong></td>
          </tr>`).join('')}
      </tbody>
    </table>`;
}

function setupRuns() {
  const filter = { mode: '', dur: '' };
  const load = async () => {
    const el = document.getElementById('ta-runs');
    if (!el) return;
    el.innerHTML = '<div class="loading small"><span class="vinyl-spin"></span></div>';
    try {
      const runs = await getTimeAttackRuns({ mode: filter.mode || null, duration: filter.dur ? Number(filter.dur) : null, limit: 50 });
      el.innerHTML = runs.length ? runsTable(runs) : '<p class="center muted">No hay partidas con este filtro todavía.</p>';
    } catch {
      el.innerHTML = '<p class="center muted">No se pudieron cargar las partidas.</p>';
    }
  };
  document.querySelectorAll('#ta-filter [data-mode]').forEach((b) => b.onclick = () => {
    filter.mode = b.dataset.mode;
    document.querySelectorAll('#ta-filter [data-mode]').forEach((x) => x.classList.toggle('on', x === b));
    load();
  });
  document.querySelectorAll('#ta-filter [data-dur]').forEach((b) => b.onclick = () => {
    filter.dur = b.dataset.dur;
    document.querySelectorAll('#ta-filter [data-dur]').forEach((x) => x.classList.toggle('on', x === b));
    load();
  });
  load();
}
