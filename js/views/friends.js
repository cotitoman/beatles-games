// Amigos y chat: solicitudes de amistad, lista de amigos, chats y solicitudes de chat.
// Todo se escribe con funciones del servidor (RPC); las tablas solo se pueden leer con RLS.
import {
  state, getSocial, sendFriendRequest, respondFriendRequest, removeFriend, getProfileByName,
  getConversationWith, getFriendship, getMessages, sendMessage, respondChat, markChatRead, subscribeMessages,
} from '../supabase.js';
import { $, $$, esc, toast, avatar } from '../ui.js';
import { openAuth } from '../app.js';
import { refreshSocialBadge } from '../social-badge.js';

function needLogin(app, what) {
  app.innerHTML = `<section class="panel center"><h2 class="title-pepper">${what}</h2>
    <p>Entra a tu cuenta para tener amigos y chatear. "With a little help from my friends".</p>
    <button class="btn" id="go-login">Entrar</button></section>`;
  $('#go-login').onclick = () => openAuth();
}

const userLink = (u, size = 44) => `<a class="fr-user" href="#/u/${encodeURIComponent(u.username)}">${avatar(u, size)}<span>${esc(u.username)}</span></a>`;
const chatHref = (u) => `#/chat/${encodeURIComponent(u.username)}`;
const errMsg = (err) => (err?.message || String(err)).replace(/^.*?:\s*/, '');

export async function renderFriends(app) {
  if (!state.session) return needLogin(app, 'Amigos');
  let alive = true;

  async function load() {
    let s;
    try { s = await getSocial(); } catch (err) { toast(errMsg(err), 'error'); return; }
    if (!alive) return;
    const chatReqs = s.chats.filter((c) => c.status === 'pending' && !c.mine);
    const chats = s.chats.filter((c) => !(c.status === 'pending' && !c.mine));
    app.innerHTML = `
      <section class="friends">
        <p class="kicker">Tu banda</p>
        <h1 class="title-pepper">Amigos</h1>

        <form class="fr-add panel" id="fr-add" autocomplete="off">
          <label for="fr-name">Añadir amigo por nombre de usuario</label>
          <div class="fr-add-row">
            <input id="fr-name" placeholder="Nombre de usuario…" required minlength="2" maxlength="24" spellcheck="false" />
            <button class="btn" type="submit">Enviar solicitud</button>
          </div>
          <p class="muted small">También puedes hacerlo desde el perfil de cualquier jugador del ranking.</p>
        </form>

        ${s.incoming.length || chatReqs.length ? `
        <div class="fr-block fr-alert">
          <h2 class="section-title"><span>Solicitudes</span></h2>
          <ul class="fr-list">
            ${s.incoming.map((u) => `
              <li>${userLink(u)}<span class="muted small">quiere ser tu amigo</span>
                <span class="fr-actions">
                  <button class="btn small" data-accept="${u.request_id}">Aceptar</button>
                  <button class="btn-ghost small" data-reject="${u.request_id}">Rechazar</button>
                </span></li>`).join('')}
            ${chatReqs.map((c) => `
              <li>${userLink(c.other)}<span class="muted small fr-preview">💬 quiere chatear: “${esc(c.last?.body ?? '')}”</span>
                <span class="fr-actions"><a class="btn small" href="${chatHref(c.other)}">Ver solicitud</a></span></li>`).join('')}
          </ul>
        </div>` : ''}

        <div class="fr-cols">
          <div class="fr-block">
            <h2 class="section-title"><span>Chats</span></h2>
            ${chats.length ? `<ul class="fr-list">
              ${chats.map((c) => `
                <li class="${c.unread ? 'unread' : ''}">
                  <a class="fr-chat" href="${chatHref(c.other)}">
                    ${avatar(c.other, 44)}
                    <span class="fr-chat-text"><strong>${esc(c.other.username)}</strong>
                      <span class="muted small">${c.status === 'pending' ? '⏳ Solicitud enviada · ' : c.status === 'declined' ? '✗ No aceptó · ' : ''}${c.last ? (c.last.mine ? 'Tú: ' : '') + esc(c.last.body) : ''}</span></span>
                    ${c.unread ? `<span class="badge">${c.unread}</span>` : ''}
                  </a></li>`).join('')}
            </ul>` : '<p class="muted">Aún no tienes chats. Abre uno desde tu lista de amigos o desde un perfil.</p>'}
          </div>

          <div class="fr-block">
            <h2 class="section-title"><span>Mis amigos (${s.friends.length})</span></h2>
            ${s.friends.length ? `<ul class="fr-list">
              ${s.friends.map((u) => `
                <li>${userLink(u)}<span class="muted small">${u.points_total} pts</span>
                  <span class="fr-actions">
                    <a class="btn small" href="${chatHref(u)}">💬 Chat</a>
                    <button class="link small" data-remove="${u.id}" data-name="${esc(u.username)}">Eliminar</button>
                  </span></li>`).join('')}
            </ul>` : '<p class="muted">Todavía no tienes amigos. ¡Envía tu primera solicitud!</p>'}

            ${s.outgoing.length ? `
            <h3 class="fr-sub">Solicitudes enviadas</h3>
            <ul class="fr-list">
              ${s.outgoing.map((u) => `
                <li>${userLink(u, 36)}<span class="muted small">pendiente</span>
                  <span class="fr-actions"><button class="link small" data-cancel="${u.id}">Cancelar</button></span></li>`).join('')}
            </ul>` : ''}
          </div>
        </div>
      </section>`;

    $('#fr-add').onsubmit = async (e) => {
      e.preventDefault();
      const name = $('#fr-name').value.trim();
      const p = await getProfileByName(name).catch(() => null);
      if (!p) return toast('No existe ningún jugador con ese nombre.', 'error');
      try {
        const r = await sendFriendRequest(p.id);
        toast(r === 'amigos' ? `¡Ahora eres amigo de ${p.username}!` : `Solicitud enviada a ${p.username}.`, 'ok');
        load();
      } catch (err) { toast(errMsg(err), 'error'); }
    };
    $$('[data-accept]').forEach((b) => b.onclick = () => act(respondFriendRequest(+b.dataset.accept, true), '¡Nuevo amigo! "We can work it out"'));
    $$('[data-reject]').forEach((b) => b.onclick = () => act(respondFriendRequest(+b.dataset.reject, false), 'Solicitud rechazada.'));
    $$('[data-cancel]').forEach((b) => b.onclick = () => act(removeFriend(b.dataset.cancel), 'Solicitud cancelada.'));
    $$('[data-remove]').forEach((b) => b.onclick = () => {
      if (confirm(`¿Eliminar a ${b.dataset.name} de tus amigos?`)) act(removeFriend(b.dataset.remove), 'Amigo eliminado.');
    });
  }

  async function act(promise, okMsg) {
    try { await promise; toast(okMsg, 'ok'); } catch (err) { toast(errMsg(err), 'error'); }
    refreshSocialBadge();
    load();
  }

  await load();
  return () => { alive = false; };
}

export async function renderChat(app, username) {
  if (!state.session) return needLogin(app, 'Chat');
  const me = state.session.user.id;
  const other = await getProfileByName(username);
  if (!other) { app.innerHTML = '<section class="panel center"><h2>Usuario no encontrado</h2><p>"Nowhere Man"…</p></section>'; return; }
  if (other.id === me) { location.hash = '#/amigos'; return; }

  let alive = true;
  let conv = await getConversationWith(other.id);
  const friendship = await getFriendship(other.id);
  const friends = friendship?.status === 'accepted';
  const msgs = [];
  let lastId = 0;
  let unsub = null;
  let poll = null;

  app.innerHTML = `
    <section class="chat">
      <div class="chat-head">
        <a class="link" href="#/amigos">← Amigos</a>
        ${userLink(other, 48)}
        <span class="muted small">${friends ? '✓ Amigos' : 'No son amigos'}</span>
      </div>
      <div class="chat-notice" id="chat-notice"></div>
      <div class="chat-log" id="chat-log" aria-live="polite"></div>
      <form class="chat-form" id="chat-form" autocomplete="off">
        <input id="chat-input" maxlength="500" placeholder="Escribe un mensaje…" aria-label="Mensaje" />
        <button class="btn" type="submit">Enviar</button>
      </form>
    </section>`;

  function renderNotice() {
    const n = $('#chat-notice');
    const form = $('#chat-form');
    let html = '';
    let canWrite = true;
    if (!conv && !friends) {
      html = `<p>No eres amigo de <strong>${esc(other.username)}</strong>. Tu primer mensaje le llegará como <strong>solicitud de chat</strong>
        (puedes enviar hasta 3 mensajes hasta que la acepte).</p>
        ${friendship ? '' : '<button class="btn-ghost small" id="chat-add">+ Enviar solicitud de amistad</button>'}`;
    } else if (conv?.status === 'pending' && conv.requested_by === me) {
      html = `<p>⏳ Solicitud de chat enviada. Esperando a que <strong>${esc(other.username)}</strong> la acepte (máx. 3 mensajes).</p>`;
    } else if (conv?.status === 'pending') {
      html = `<p><strong>${esc(other.username)}</strong> quiere chatear contigo.</p>
        <div class="actions"><button class="btn small" id="chat-accept">Aceptar chat</button>
        <button class="btn-ghost small" id="chat-decline">Rechazar</button></div>`;
      canWrite = false;
    } else if (conv?.status === 'declined') {
      html = `<p>✗ <strong>${esc(other.username)}</strong> no aceptó tu solicitud de chat.</p>`;
      canWrite = false;
    }
    n.innerHTML = html;
    n.hidden = !html;
    form.hidden = !canWrite;
    $('#chat-add')?.addEventListener('click', async () => {
      try { await sendFriendRequest(other.id); toast('Solicitud de amistad enviada.', 'ok'); $('#chat-add').remove(); } catch (err) { toast(errMsg(err), 'error'); }
    });
    $('#chat-accept')?.addEventListener('click', () => answer(true));
    $('#chat-decline')?.addEventListener('click', () => answer(false));
  }

  async function answer(accept) {
    try {
      await respondChat(conv.id, accept);
      if (!accept) { toast('Solicitud de chat rechazada.'); refreshSocialBadge(); location.hash = '#/amigos'; return; }
      conv.status = 'accepted';
      toast('Chat aceptado.', 'ok');
      renderNotice();
      markRead();
      $('#chat-input').focus();
    } catch (err) { toast(errMsg(err), 'error'); }
  }

  function add(list) {
    const log = $('#chat-log');
    if (!log) return;
    let added = false;
    for (const m of list) {
      if (m.id <= lastId || msgs.some((x) => x.id === m.id)) continue;
      msgs.push(m);
      added = true;
    }
    if (!added) return;
    msgs.sort((a, b) => a.id - b.id);
    lastId = msgs[msgs.length - 1].id;
    const nearBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 80;
    let prevDay = '';
    log.innerHTML = msgs.map((m) => {
      const d = new Date(m.created_at);
      const day = d.toLocaleDateString('es', { day: 'numeric', month: 'long' });
      const sep = day !== prevDay ? `<p class="chat-day">${day}</p>` : '';
      prevDay = day;
      return `${sep}<div class="msg ${m.sender === me ? 'me' : 'them'}"><p>${esc(m.body)}</p>
        <time>${d.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}</time></div>`;
    }).join('');
    if (nearBottom || msgs.length === list.length) log.scrollTop = log.scrollHeight;
  }

  function markRead() {
    if (conv && conv.status === 'accepted') markChatRead(conv.id).then(refreshSocialBadge).catch(() => {});
  }

  function listen() {
    if (!conv || unsub) return;
    unsub = subscribeMessages(conv.id, (m) => { add([m]); if (m.sender !== me) markRead(); });
    // respaldo por si el tiempo real no conecta: revisa cada 6 s
    poll = setInterval(async () => {
      if (document.hidden) return;
      const fresh = await getMessages(conv.id, lastId).catch(() => []);
      if (fresh.length) { add(fresh); markRead(); }
      if (conv.status === 'pending') {
        const c = await getConversationWith(other.id).catch(() => null);
        if (c && c.status !== conv.status) { conv = c; renderNotice(); }
      }
    }, 6000);
  }

  $('#chat-form').onsubmit = async (e) => {
    e.preventDefault();
    const input = $('#chat-input');
    const body = input.value.trim();
    if (!body) return;
    input.disabled = true;
    try {
      const r = await sendMessage(other.id, body);
      input.value = '';
      if (!conv) { conv = await getConversationWith(other.id); listen(); }
      else conv.status = r.status;
      add([r.message]);
      renderNotice();
    } catch (err) {
      toast(/rápido/i.test(err.message) ? 'Vas muy rápido, espera unos segundos.' : errMsg(err), 'error');
    } finally {
      input.disabled = false;
      input.focus();
    }
  };

  renderNotice();
  if (conv) {
    add(await getMessages(conv.id));
    if (!msgs.length) $('#chat-log').innerHTML = '';
    markRead();
    listen();
  }
  if (!msgs.length) $('#chat-log').innerHTML = '<p class="muted center chat-empty">Todavía no hay mensajes. ¡Saluda! "Hello, Goodbye"</p>';
  if (!$('#chat-form').hidden) $('#chat-input').focus();

  return () => { alive = false; unsub?.(); clearInterval(poll); };
}
