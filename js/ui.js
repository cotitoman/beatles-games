export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function toast(msg, kind = 'info') {
  const el = document.createElement('div');
  el.className = `toast toast-${kind}`;
  el.textContent = msg;
  $('#toast-root').appendChild(el);
  setTimeout(() => el.classList.add('out'), 3200);
  setTimeout(() => el.remove(), 3700);
}

export function openModal(html, { onMount, className = '' } = {}) {
  const root = $('#modal-root');
  root.innerHTML = `
    <div class="modal-backdrop" data-close></div>
    <div class="modal ${className}" role="dialog" aria-modal="true">
      <button class="modal-x" data-close aria-label="Cerrar">×</button>
      ${html}
    </div>`;
  root.classList.add('open');
  const close = () => { root.classList.remove('open'); root.innerHTML = ''; document.removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  $$('[data-close]', root).forEach((b) => b.addEventListener('click', close));
  onMount?.(root, close);
  $('input', root)?.focus();
  return close;
}

export function avatar(profile, size = 40) {
  const name = profile?.username || '?';
  if (profile?.avatar_url) {
    return `<img class="avatar" style="width:${size}px;height:${size}px" src="${esc(profile.avatar_url)}" alt="" loading="lazy" />`;
  }
  const hue = [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
  return `<span class="avatar avatar-fallback" style="width:${size}px;height:${size}px;font-size:${size * 0.42}px;--h:${hue}">${esc(name[0].toUpperCase())}</span>`;
}
