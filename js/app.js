import { initAuth, onAuthChange, state, signIn, signUp, signOut } from './supabase.js';
import { $, $$, esc, openModal, toast, avatar } from './ui.js';
import { renderHome } from './views/home.js';
import { renderGamePicker, renderGuessSong } from './views/guess-song.js';
import { renderRanking } from './views/ranking.js';
import { renderProfileEdit, renderPublicProfile } from './views/profile.js';
import { renderDiscography } from './views/discography.js';
import { renderTimeAttack } from './views/time-attack.js';
import { renderTrivia } from './views/trivia.js';
import { renderLyrics } from './views/lyrics.js';
import { renderLyricsGuess } from './views/lyrics-guess.js';
import { renderFriends, renderChat } from './views/friends.js';
import { crossing } from './art.js';
import { startSocialBadge, refreshSocialBadge } from './social-badge.js';

const app = $('#app');
let cleanup = null;

const routes = [
  [/^\/$/, () => renderHome(app)],
  [/^\/jugar$/, () => renderGamePicker(app)],
  [/^\/jugar\/adivina(?:\/(\w+))?$/, (m) => renderGuessSong(app, m[1])],
  [/^\/jugar\/contrarreloj$/, () => renderTimeAttack(app)],
  [/^\/jugar\/trivia$/, () => renderTrivia(app)],
  [/^\/jugar\/letras$/, () => renderLyrics(app)],
  [/^\/jugar\/adivina-letra$/, () => renderLyricsGuess(app)],
  [/^\/ranking(?:\/(\w+))?$/, (m) => renderRanking(app, m[1])],
  [/^\/perfil$/, () => renderProfileEdit(app)],
  [/^\/u\/(.+)$/, (m) => renderPublicProfile(app, decodeURIComponent(m[1]))],
  [/^\/discografia$/, () => renderDiscography(app)],
  [/^\/amigos$/, () => renderFriends(app)],
  [/^\/chat\/(.+)$/, (m) => renderChat(app, decodeURIComponent(m[1]))],
];

async function router() {
  const path = (location.hash.replace(/^#/, '') || '/').split('?')[0];
  if (typeof cleanup === 'function') cleanup();
  cleanup = null;
  const top = { chat: 'amigos' }[path.split('/')[1]] || path.split('/')[1] || 'home';
  $$('#nav a').forEach((a) => a.classList.toggle('active', a.dataset.route === top));
  for (const [re, fn] of routes) {
    const m = path.match(re);
    if (m) {
      app.innerHTML = '<div class="loading"><span class="vinyl-spin"></span></div>';
      try {
        cleanup = await fn(m);
      } catch (err) {
        console.error(err);
        app.innerHTML = `<section class="panel"><h2>Algo salió mal</h2><p>${esc(err.message)}</p></section>`;
      }
      window.scrollTo(0, 0);
      return;
    }
  }
  app.innerHTML = `<section class="panel center"><h2 class="title-pepper">404</h2><p>"I'm a loser"... esta página no existe.</p><a class="btn" href="#/">Volver al inicio</a></section>`;
}

function renderSession() {
  const el = $('#session');
  if (state.session && state.profile) {
    el.innerHTML = `
      <a href="#/perfil" class="me" title="Mi perfil">${avatar(state.profile, 34)}<span>${esc(state.profile.username)}</span>
        <strong class="me-points">${state.profile.points_total} pts</strong></a>
      <button class="btn-ghost small" id="logout">Salir</button>`;
    $('#logout').onclick = async () => { await signOut(); toast('Sesión cerrada. "Hello, Goodbye"'); location.hash = '#/'; };
  } else {
    el.innerHTML = `<button class="btn small" id="login-btn">Entrar</button>`;
    $('#login-btn').onclick = () => openAuth();
  }
}

export function openAuth(mode = 'login') {
  const isLogin = mode === 'login';
  openModal(`
    <div class="auth">
      <h2 class="title-pepper">${isLogin ? 'Entrar' : 'Únete a la banda'}</h2>
      <p class="muted">${isLogin ? 'Inicia sesión para guardar tus puntos.' : 'Crea tu cuenta para entrar al ranking.'}</p>
      <form id="auth-form" class="form">
        ${isLogin ? '' : '<label>Nombre de usuario<input name="username" required minlength="3" maxlength="20" autocomplete="nickname" /></label>'}
        <label>Correo<input name="email" type="email" required autocomplete="email" /></label>
        <label>Contraseña<input name="password" type="password" required minlength="6" autocomplete="${isLogin ? 'current-password' : 'new-password'}" /></label>
        <button class="btn btn-block" type="submit">${isLogin ? 'Entrar' : 'Crear cuenta'}</button>
        <p class="form-error" id="auth-error" role="alert"></p>
      </form>
      <p class="muted small">${isLogin ? '¿No tienes cuenta?' : '¿Ya tienes cuenta?'}
        <button class="link" id="auth-switch">${isLogin ? 'Regístrate' : 'Entra aquí'}</button></p>
    </div>`, {
    onMount(root, close) {
      $('#auth-switch', root).onclick = () => openAuth(isLogin ? 'signup' : 'login');
      $('#auth-form', root).onsubmit = async (e) => {
        e.preventDefault();
        const f = new FormData(e.target);
        const btn = $('button[type=submit]', root);
        btn.disabled = true;
        $('#auth-error', root).textContent = '';
        try {
          if (isLogin) {
            await signIn(f.get('email'), f.get('password'));
            close();
            toast('¡Bienvenido de vuelta!', 'ok');
          } else {
            const data = await signUp(f.get('email'), f.get('password'), f.get('username').trim());
            close();
            if (data.session) toast('¡Cuenta creada! Personaliza tu perfil.', 'ok');
            else toast('Te enviamos un correo para confirmar tu cuenta.', 'ok');
          }
        } catch (err) {
          const msg = /Invalid login/i.test(err.message) ? 'Correo o contraseña incorrectos.'
            : /already registered/i.test(err.message) ? 'Ese correo ya está registrado.'
            : /Email not confirmed/i.test(err.message) ? 'Confirma tu correo antes de entrar.'
            : err.message;
          $('#auth-error', root).textContent = msg;
        } finally {
          btn.disabled = false;
        }
      };
    },
  });
}

async function boot() {
  $('#walkers').innerHTML = crossing();
  await initAuth();
  renderSession();
  onAuthChange(() => {
    renderSession();
    refreshSocialBadge();
    const path = location.hash.replace(/^#/, '');
    if (path === '/perfil' || path === '/amigos' || path.startsWith('/chat/')) router();
  });
  window.addEventListener('hashchange', router);
  startSocialBadge();
  router();
}

boot();
