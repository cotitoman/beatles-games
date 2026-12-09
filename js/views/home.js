import { loadCatalog } from '../catalog.js';
import { getLeaderboard } from '../supabase.js';
import { esc, avatar } from '../ui.js';
import { MODES } from '../config.js';
import { ERAS, eraOf, motif } from './eras.js';

export async function renderHome(app) {
  const cat = await loadCatalog();
  const studio = cat.albums.filter((a) => a.id !== 'past-masters');

  app.innerHTML = `
    <section class="hero">
      <div class="hero-drum" aria-hidden="true">
        <div class="drum">
          <div class="drum-rim"></div>
          <div class="drum-head">
            <span class="drum-small">the</span>
            <span class="drum-word">BEATLES</span>
            <span class="drum-sub">GAMES</span>
          </div>
        </div>
      </div>
      <div class="hero-copy">
        <p class="kicker">Liverpool · 1960 — 1970</p>
        <h1 class="hero-title">¿Cuánto sabes de <span>los Beatles</span>?</h1>
        <p class="lead">Minijuegos para fans: escucha un fragmento diminuto, adivina la canción y sube en el ranking mundial de la página.</p>
        <div class="hero-cta">
          <a class="btn btn-lg" href="#/jugar/adivina/facil">▶ Jugar ahora</a>
          <a class="btn-ghost btn-lg" href="#/ranking">Ver ranking</a>
        </div>
      </div>
      <div class="hero-sub" aria-hidden="true">${motif('submarine')}</div>
    </section>

    <section>
      <h2 class="section-title"><span>Juegos</span></h2>
      <div class="games-grid">
        <a class="game-card game-live era-psychedelic" href="#/jugar">
          <div class="game-icon" aria-hidden="true">${motif('vinyl')}</div>
          <div>
            <h3>Adivina la canción</h3>
            <p>Escucha entre 2 y 0,2 segundos y escribe el título. Cuatro dificultades, de "Fácil" a "Beatles Buff".</p>
            <div class="mode-pills">${Object.values(MODES).map((m) => `<span class="pill pill-${m.id}">${m.name} · ${m.points} pts</span>`).join('')}</div>
          </div>
        </a>
        <a class="game-card game-live era-late" href="#/jugar/contrarreloj">
          <div class="game-icon game-clock" aria-hidden="true">⏱</div>
          <div>
            <h3>Contrarreloj</h3>
            <p>Elige dificultad y tiempo total. ¿Cuántas canciones puedes adivinar antes de que se acabe el reloj?</p>
            <div class="mode-pills"><span class="pill">1 min</span><span class="pill">2 min</span><span class="pill">3 min</span></div>
          </div>
        </a>
        <a class="game-card game-live era-beatlemania" href="#/jugar/trivia">
          <div class="game-icon game-clock tv-icon" aria-hidden="true">?</div>
          <div>
            <h3>Trivia Beatle</h3>
            <p>Preguntas con 4 alternativas sobre la historia de la banda. El modo Beatles Buff es solo para expertos.</p>
            <div class="mode-pills">${Object.values(MODES).map((m) => `<span class="pill pill-${m.id}">${m.name}</span>`).join('')}</div>
          </div>
        </a>
        <a class="game-card game-live era-psychedelic" href="#/jugar/letras">
          <div class="game-icon game-clock tv-icon" aria-hidden="true">✎</div>
          <div>
            <h3>Completa la letra</h3>
            <p>Rellena las palabras que faltan en un fragmento. Desde 3 palabras con pistas hasta versos enteros de memoria, con o sin reloj.</p>
            <div class="mode-pills"><span class="pill">∞ Sin tiempo</span><span class="pill">⏱ Con tiempo ×1,5</span></div>
          </div>
        </a>
        <a class="game-card game-live era-late" href="#/jugar/adivina-letra">
          <div class="game-icon game-clock tv-icon" aria-hidden="true">❝</div>
          <div>
            <h3>Adivina por la letra</h3>
            <p>Lee unos versos con el título tapado y di de qué canción son. Cada fallo revela otro verso. En Beatles Buff, un solo verso.</p>
            <div class="mode-pills"><span class="pill">∞ Sin tiempo</span><span class="pill">⏱ Con tiempo ×1,5</span></div>
          </div>
        </a>
        <div class="game-card game-soon era-cavern">
          <div class="game-icon" aria-hidden="true">${motif('guitar')}</div>
          <div><h3>Próximamente</h3><p>Nuevos juegos en camino: portadas, fotos, discos… "It's getting better all the time".</p></div>
        </div>
      </div>
    </section>

    <section class="eras">
      <h2 class="section-title"><span>Una banda, muchas épocas</span></h2>
      <div class="era-track">
        ${Object.values(ERAS).filter((e) => e.id !== 'singles').map((e) => `
          <article class="era-card era-${e.id}">
            <div class="era-motif" aria-hidden="true">${motif(e.motif)}</div>
            <p class="era-years">${e.years}</p>
            <h3>${e.name}</h3>
            <p>${e.text}</p>
            <div class="era-covers">
              ${studio.filter((a) => a.era === e.id).map((a) => `<img src="${a.cover.replace('600x600', '200x200')}" alt="${esc(a.title)}" title="${esc(a.title)} (${a.year})" loading="lazy" />`).join('')}
            </div>
          </article>`).join('')}
      </div>
    </section>

    <section class="mini-rank">
      <h2 class="section-title"><span>Top 5 general</span></h2>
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
         <a class="link" href="#/ranking">Ver ranking completo →</a>`
      : `<p class="muted center">Aún no hay puntajes. ¡Sé el primero en entrar a la historia!</p>`;
  } catch {
    /* sin conexión al ranking: no bloquea la página */
  }
}

export { eraOf };
