// Enlace "Amigos" del menú con un aviso de solicitudes y mensajes sin leer.
import { state, getSocialCounts } from './supabase.js';
import { $ } from './ui.js';

let timer = null;

export async function refreshSocialBadge() {
  const link = $('#nav-friends');
  if (!link) return;
  link.hidden = !state.session;
  const badge = $('#friends-badge');
  if (!state.session) { badge.hidden = true; return; }
  try {
    const c = await getSocialCounts();
    const n = c.requests + c.chat_requests + c.unread;
    badge.textContent = n > 99 ? '99+' : String(n);
    badge.hidden = n === 0;
    link.title = n ? `${c.requests} solicitud(es) de amistad · ${c.chat_requests} de chat · ${c.unread} mensaje(s) sin leer` : '';
  } catch { /* sin conexión: se reintenta en el siguiente ciclo */ }
}

export function startSocialBadge() {
  refreshSocialBadge();
  clearInterval(timer);
  timer = setInterval(() => { if (!document.hidden) refreshSocialBadge(); }, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshSocialBadge(); });
}
