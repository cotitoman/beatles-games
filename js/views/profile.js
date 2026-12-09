import { loadCatalog } from '../catalog.js';
import { state, updateProfile, uploadAvatar, getProfileByName, getFriendship, sendFriendRequest, respondFriendRequest, removeFriend } from '../supabase.js';
import { refreshSocialBadge } from '../social-badge.js';
import { MODES } from '../config.js';
import { $, $$, esc, toast, avatar } from '../ui.js';
import { openAuth } from '../app.js';

function statsBlock(p) {
  return `<div class="stat-grid">
    <div class="stat stat-total"><span>Total</span><strong>${p.points_total}</strong></div>
    ${Object.values(MODES).map((m) => `<div class="stat stat-${m.id}"><span>${m.name}</span><strong>${p['points_' + m.id]}</strong></div>`).join('')}
    <div class="stat stat-ta"><span>Contrarreloj</span><strong>${p.points_contrarreloj ?? 0}</strong></div>
    <div class="stat stat-ta"><span>Mejor partida ⏱</span><strong>${p.best_contrarreloj ?? 0}</strong></div>
    <div class="stat stat-tv"><span>Trivia</span><strong>${p.points_trivia ?? 0}</strong></div>
    <div class="stat stat-tv"><span>Mejor trivia</span><strong>${p.best_trivia ?? 0}</strong></div>
    <div class="stat stat-ly"><span>Letras</span><strong>${p.points_letras ?? 0}</strong></div>
    <div class="stat stat-ly"><span>Mejor ronda ✎</span><strong>${p.best_letras ?? 0}</strong></div>
    <div class="stat stat-ly"><span>Por la letra</span><strong>${p.points_lguess ?? 0}</strong></div>
    <div class="stat"><span>Aciertos</span><strong>${p.wins}</strong></div>
  </div>`;
}

function favBlock(p, cat) {
  const song = p.favorite_song_id ? cat.songsById[p.favorite_song_id] : null;
  const album = p.favorite_album ? cat.albumsById[p.favorite_album] : null;
  const songAlbum = song ? cat.albumsById[song.album] : null;
  return `<div class="fav-grid">
    <div class="fav">
      <p class="kicker">Canción favorita</p>
      ${song ? `<div class="fav-row"><img src="${esc(songAlbum.cover.replace('600x600', '200x200'))}" alt="" /><div><strong>${esc(song.title)}</strong><span class="muted">${esc(songAlbum.title)}</span></div></div>` : '<p class="muted">Sin elegir</p>'}
    </div>
    <div class="fav">
      <p class="kicker">Álbum favorito</p>
      ${album ? `<div class="fav-row"><img src="${esc(album.cover.replace('600x600', '200x200'))}" alt="" /><div><strong>${esc(album.title)}</strong><span class="muted">${album.year}</span></div></div>` : '<p class="muted">Sin elegir</p>'}
    </div>
  </div>`;
}

export async function renderPublicProfile(app, username) {
  const [cat, p] = await Promise.all([loadCatalog(), getProfileByName(username)]);
  if (!p) {
    app.innerHTML = `<section class="panel center"><h2>Usuario no encontrado</h2><p>"Nowhere Man"…</p></section>`;
    return;
  }
  const album = p.favorite_album ? cat.albumsById[p.favorite_album] : null;
  app.innerHTML = `
    <section class="profile-card era-${album?.era || 'late'}">
      <div class="profile-banner" style="${album ? `--cover:url('${esc(album.cover)}')` : ''}"></div>
      <div class="profile-head">
        ${avatar(p, 120)}
        <div><h1>${esc(p.username)}</h1><p class="muted">Miembro desde ${new Date(p.created_at).toLocaleDateString('es')}</p></div>
        ${state.session?.user?.id === p.id ? '<a class="btn-ghost" href="#/perfil">Editar perfil</a>' : '<div class="profile-social" id="profile-social"></div>'}
      </div>
      ${favBlock(p, cat)}
      ${statsBlock(p)}
    </section>`;
  if (state.session?.user?.id !== p.id) renderSocialButtons(p);
}

// Botones de amistad y chat en el perfil de otra persona
async function renderSocialButtons(p) {
  const box = $('#profile-social');
  if (!box) return;
  if (!state.session) {
    box.innerHTML = '<button class="btn small" id="ps-login">+ Añadir amigo</button>';
    $('#ps-login').onclick = () => openAuth();
    return;
  }
  const me = state.session.user.id;
  let f = null;
  try { f = await getFriendship(p.id); } catch { /* sin datos: se muestra como no amigos */ }
  const chat = `<a class="btn-ghost small" href="#/chat/${encodeURIComponent(p.username)}">💬 Mensaje</a>`;
  if (f?.status === 'accepted') {
    box.innerHTML = `<span class="pill pill-ok">✓ Amigos</span>${chat}`;
  } else if (f?.status === 'pending' && f.requester === me) {
    box.innerHTML = `<span class="pill">⏳ Solicitud enviada</span><button class="link small" id="ps-cancel">Cancelar</button>${chat}`;
  } else if (f?.status === 'pending') {
    box.innerHTML = `<button class="btn small" id="ps-accept">✓ Aceptar solicitud</button><button class="btn-ghost small" id="ps-reject">Rechazar</button>${chat}`;
  } else {
    box.innerHTML = `<button class="btn small" id="ps-add">+ Añadir amigo</button>${chat}`;
  }
  const run = async (promise, msg) => {
    try { await promise; toast(msg, 'ok'); } catch (err) { toast(err.message, 'error'); }
    refreshSocialBadge();
    renderSocialButtons(p);
  };
  $('#ps-add')?.addEventListener('click', () => run(sendFriendRequest(p.id), `Solicitud enviada a ${p.username}.`));
  $('#ps-cancel')?.addEventListener('click', () => run(removeFriend(p.id), 'Solicitud cancelada.'));
  $('#ps-accept')?.addEventListener('click', () => run(respondFriendRequest(f.id, true), `¡Ahora eres amigo de ${p.username}!`));
  $('#ps-reject')?.addEventListener('click', () => run(respondFriendRequest(f.id, false), 'Solicitud rechazada.'));
}

export async function renderProfileEdit(app) {
  if (!state.session) {
    app.innerHTML = `<section class="panel center"><h2 class="title-pepper">Tu perfil</h2><p>Entra a tu cuenta para personalizar tu perfil.</p><button class="btn" id="go-login">Entrar</button></section>`;
    $('#go-login').onclick = () => openAuth();
    return;
  }
  const cat = await loadCatalog();
  const p = state.profile;
  if (!p) { app.innerHTML = '<section class="panel">Cargando perfil…</section>'; return; }

  const songsSorted = [...cat.songs].sort((a, b) => a.title.localeCompare(b.title));
  let selectedAlbum = p.favorite_album || null;
  let avatarFile = null;
  const favSong = p.favorite_song_id ? cat.songsById[p.favorite_song_id] : null;

  app.innerHTML = `
    <section class="profile-edit">
      <p class="kicker">Mi perfil</p>
      <h1 class="title-pepper">Personaliza tu Beatle</h1>
      ${statsBlock(p)}
      <form id="profile-form" class="form panel">
        <div class="avatar-edit">
          <div id="avatar-preview">${avatar(p, 110)}</div>
          <label class="btn-ghost file-btn">Cambiar foto
            <input type="file" id="avatar-input" accept="image/png,image/jpeg,image/webp,image/gif" hidden />
          </label>
          <p class="muted small">PNG, JPG, WEBP o GIF · máx. 2 MB</p>
        </div>
        <label>Nombre de usuario
          <input name="username" value="${esc(p.username)}" required minlength="3" maxlength="24" />
        </label>
        <label>Canción favorita
          <input name="song" list="song-list" value="${favSong ? esc(favSong.title) : ''}" placeholder="Empieza a escribir…" />
          <datalist id="song-list">${songsSorted.map((s) => `<option value="${esc(s.title)}"></option>`).join('')}</datalist>
        </label>
        <fieldset>
          <legend>Álbum favorito</legend>
          <div class="album-picker">
            ${cat.albums.map((a) => `
              <button type="button" class="album-pick ${a.id === selectedAlbum ? 'on' : ''}" data-album="${a.id}" aria-pressed="${a.id === selectedAlbum}">
                <img src="${esc(a.cover.replace('600x600', '300x300'))}" alt="" loading="lazy" />
                <span>${esc(a.title)}</span><small>${a.year}</small>
              </button>`).join('')}
          </div>
        </fieldset>
        <div class="form-actions">
          <button class="btn btn-lg" type="submit">Guardar cambios</button>
          <a class="link" href="#/u/${encodeURIComponent(p.username)}">Ver mi perfil público →</a>
        </div>
      </form>
    </section>`;

  $$('.album-pick').forEach((b) => b.onclick = () => {
    selectedAlbum = selectedAlbum === b.dataset.album ? null : b.dataset.album;
    $$('.album-pick').forEach((x) => { const on = x.dataset.album === selectedAlbum; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
  });

  $('#avatar-input').onchange = (e) => {
    const f = e.target.files[0];
    if (!f) return;
    if (f.size > 2 * 1024 * 1024) { toast('La imagen pesa más de 2 MB.', 'error'); e.target.value = ''; return; }
    avatarFile = f;
    $('#avatar-preview').innerHTML = `<img class="avatar" style="width:110px;height:110px" src="${URL.createObjectURL(f)}" alt="" />`;
  };

  $('#profile-form').onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const btn = $('button[type=submit]', e.target);
    const songTitle = String(f.get('song') || '').trim();
    let favorite_song_id = null;
    if (songTitle) {
      const s = cat.songs.find((x) => x.title.toLowerCase() === songTitle.toLowerCase());
      if (!s) { toast('Elige una canción de la lista.', 'error'); return; }
      favorite_song_id = s.id;
    }
    btn.disabled = true;
    try {
      const patch = { username: String(f.get('username')).trim(), favorite_song_id, favorite_album: selectedAlbum };
      if (avatarFile) patch.avatar_url = await uploadAvatar(avatarFile);
      await updateProfile(patch);
      avatarFile = null;
      toast('Perfil guardado. "All You Need Is Love" ♥', 'ok');
    } catch (err) {
      toast(/duplicate|unique/i.test(err.message) ? 'Ese nombre de usuario ya existe.' : err.message, 'error');
    } finally {
      btn.disabled = false;
    }
  };
}
