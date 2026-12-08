import { loadCatalog } from '../catalog.js';
import { esc, openModal } from '../ui.js';
import { eraOf } from './eras.js';

const TIER_LABEL = { facil: 'Fácil', medio: 'Medio', dificil: 'Difícil', buff: 'Buff' };

export async function renderDiscography(app) {
  const cat = await loadCatalog();
  app.innerHTML = `
    <section>
      <p class="kicker">1963 — 1970</p>
      <h1 class="title-pepper">Discografía</h1>
      <p class="lead">Los 13 álbumes de estudio y los singles reunidos en Past Masters. Toca una portada para ver sus canciones.</p>
      <div class="album-grid">
        ${cat.albums.map((a) => `
          <button class="album-card era-${a.era}" data-album="${a.id}">
            <img src="${esc(a.cover)}" alt="Portada de ${esc(a.title)}" loading="lazy" />
            <span class="album-title">${esc(a.title)}</span>
            <span class="album-year">${a.year} · ${eraOf(a).name}</span>
          </button>`).join('')}
      </div>
    </section>`;

  app.querySelectorAll('[data-album]').forEach((btn) => {
    btn.onclick = () => {
      const a = cat.albumsById[btn.dataset.album];
      const songs = cat.songs.filter((s) => s.album === a.id).sort((x, y) => (x.disc - y.disc) || (x.track - y.track));
      openModal(`
        <div class="album-modal era-${a.era}">
          <img src="${esc(a.cover)}" alt="" />
          <div>
            <p class="kicker">${a.year} · ${eraOf(a).name}</p>
            <h2>${esc(a.title)}</h2>
            <ol class="tracklist">${songs.map((s) => `<li><span>${esc(s.title)}</span><em class="pill pill-${s.tier}">${TIER_LABEL[s.tier]}</em></li>`).join('')}</ol>
          </div>
        </div>`, { className: 'wide' });
    };
  });
}
