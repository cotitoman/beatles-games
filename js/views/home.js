import { loadCatalog } from '../catalog.js';
import { getLeaderboard } from '../supabase.js';
import { esc, avatar } from '../ui.js';
import { ERAS, eraOf } from './eras.js';
import { SLEEVES, stageArrows, bassDrum } from '../art.js';

const GAMES = [
  { art: 'cancion', href: '#/jugar', label: '#cf1f2e', name: 'Adivina la canción', text: 'Escucha entre 2 y 0,2 segundos y escribe el título.', meta: 'Cuatro dificultades, de 10 a 100 puntos' },
  { art: 'contrarreloj', href: '#/jugar/contrarreloj', label: '#f2f2f0', name: 'Contrarreloj', text: '¿Cuántas canciones adivinas antes de que se acabe el reloj?', meta: '1, 2 o 3 minutos' },
  { art: 'trivia', href: '#/jugar/trivia', label: '#e9532b', name: 'Trivia Beatle', text: 'Historia de la banda con 4 alternativas. El modo Beatles Buff es solo para expertos.', meta: '10 preguntas por partida' },
  { art: 'completa', href: '#/jugar/letras', label: '#e5448f', name: 'Completa la letra', text: 'Desde 3 palabras con pistas hasta versos enteros de memoria.', meta: 'Con o sin tiempo' },
  { art: 'porletra', href: '#/jugar/adivina-letra', label: '#4f9d2f', name: 'Adivina por la letra', text: 'Unos versos con el título tapado. Cada fallo revela otro.', meta: 'Con o sin tiempo' },
];

export async function renderHome(app) {
  const cat = await loadCatalog();
  const studio = cat.albums.filter((a) => a.id !== 'past-masters');

  app.innerHTML = `
    <section class="hero">
      <div class="hero-stage">${stageArrows()}${bassDrum()}</div>
      <div class="hero-floor"><div class="hero-copy">
        <h1 class="hero-title">¿Cuánto sabes de los BeaTles?</h1>
        <p class="lead">Escucha un fragmento diminuto, adivina la canción y sube en el ranking.</p>
        <div class="hero-cta">
          <a class="btn btn-lg" href="#/jugar/adivina/facil">Jugar ahora</a>
          <a class="btn-ghost btn-lg" href="#/ranking">Ver ranking</a>
        </div>
      </div></div>
    </section>

    <section>
      <h2 class="section-title">Juegos</h2>
      <div class="games-grid">
        ${GAMES.map((g) => `
        <a class="game-card game-live" href="${g.href}">
          <div class="game-sleeve" style="--label:${g.label}">${SLEEVES[g.art]()}</div>
          <h3>${g.name}</h3>
          <p>${g.text}</p>
          <p class="game-meta">${g.meta}</p>
        </a>`).join('')}
        <div class="game-card">
          <div class="game-sleeve" style="--label:#4f9d2f">${SLEEVES.pronto()}</div>
          <h3>Próximamente</h3><p>Portadas, fotos, discos… "It's getting better all the time".</p>
        </div>
      </div>
    </section>

    <section class="eras">
      <h2 class="section-title">Una banda, muchas épocas</h2>
      <div class="era-track">
        ${Object.values(ERAS).filter((e) => e.id !== 'singles').map((e) => `
          <article class="era-card era-${e.id}"><div class="era-in">
            <div>
              <p class="era-years">${e.years}</p>
              <h3>${e.name}</h3>
              <p>${e.text}</p>
            </div>
            <div class="era-covers">
              ${studio.filter((a) => a.era === e.id).map((a) => `<img src="${a.cover.replace('600x600', '300x300')}" alt="${esc(a.title)}" title="${esc(a.title)} (${a.year})" loading="lazy" />`).join('')}
            </div>
          </div></article>`).join('')}
      </div>
    </section>

    <section class="mini-rank">
      <h2 class="section-title">Top 5 general</h2>
      <div id="mini-rank" class="panel"><div class="loading small"><span class="vinyl-spin"></span></div></div>
    </section>`;

  try {
    const rows = await getLeaderboard('points_total', 5);
    const el = document.getElementById('mini-rank');
    if (!el) return;
    el.innerHTML = rows.length
      ? `<ol class="rank-list">${rows.map((r, i) => `
          <li><span class="rank-pos pos-${i + 1}">${i + 1}</span>
            <a href="#/u/${encodeURIComponent(r.username)}" class="rank-user">${avatar(r, 36)}<span>${esc(r.username)}</span></a>
            <strong>${r.points_total} pts</strong></li>`).join('')}</ol>
         <a class="link" href="#/ranking">Ver ranking completo</a>`
      : `<p class="muted center">Aún no hay puntajes. ¡Sé el primero en entrar a la historia!</p>`;
  } catch {
    /* sin conexión al ranking: no bloquea la página */
  }
}

export { eraOf };
