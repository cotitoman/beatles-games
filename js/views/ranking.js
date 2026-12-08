import { getLeaderboard, state } from '../supabase.js';
import { MODES } from '../config.js';
import { esc, avatar } from '../ui.js';

const TABS = [
  { id: 'general', name: 'General', col: 'points_total', era: 'late' },
  ...Object.values(MODES).map((m) => ({ id: m.id, name: m.name, col: `points_${m.id}`, era: m.era })),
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
    </section>`;

  const rows = await getLeaderboard(tab.col, 100);
  const body = document.getElementById('rank-body');
  if (!body) return;
  if (!rows.length) {
    body.innerHTML = `<p class="center muted">Nadie ha sumado puntos aquí todavía. <a class="link" href="#/jugar/adivina/${tab.id === 'general' ? 'facil' : tab.id}">¡Juega y sé el primero!</a></p>`;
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
      <thead><tr><th>#</th><th>Jugador</th><th class="num">Aciertos</th><th class="num">Puntos</th></tr></thead>
      <tbody>
        ${rows.map((r, i) => `
          <tr class="${r.id === me ? 'me-row' : ''}">
            <td><span class="rank-pos pos-${i + 1}">${i + 1}</span></td>
            <td><a class="rank-user" href="#/u/${encodeURIComponent(r.username)}">${avatar(r, 34)}<span>${esc(r.username)}</span></a></td>
            <td class="num">${r.wins}</td>
            <td class="num"><strong>${r[tab.col]}</strong></td>
          </tr>`).join('')}
      </tbody>
    </table>`;
}
