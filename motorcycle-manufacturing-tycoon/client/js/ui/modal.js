import { h } from '../core/dom.js';
import { icon } from './icons.js';

/** Buka dialog modal. Mengembalikan { close, body, setTitle }. Esc / klik latar menutup. */
export function openModal({ title, content, wide = false, onClose } = {}) {
  const titleEl = h('h2', {}, title);
  const body = h('div', { class: 'modal-body' }, content);
  const closeBtn = h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Tutup', onclick: () => close() }, icon('close'));
  const dialog = h('div', { class: `modal ${wide ? 'modal-wide' : ''}`, role: 'dialog', 'aria-modal': 'true' },
    h('div', { class: 'modal-head' }, titleEl, closeBtn), body);
  const backdrop = h('div', { class: 'backdrop', onmousedown: (e) => { if (e.target === backdrop) close(); } }, dialog);
  const onKey = (e) => { if (e.key === 'Escape' && backdrop === topBackdrop()) close(); };
  let closed = false;
  function close() {
    if (closed) return; closed = true;
    document.removeEventListener('keydown', onKey);
    backdrop.remove();
    onClose?.();
  }
  document.addEventListener('keydown', onKey);
  document.body.append(backdrop);
  (dialog.querySelector('input, select, textarea, button.primary') || closeBtn).focus();
  return { close, body, setTitle: (t) => { titleEl.textContent = t; }, el: dialog };
}

const topBackdrop = () => [...document.querySelectorAll('.backdrop')].pop();

export function confirmDialog({ title = 'Konfirmasi', message, confirmLabel = 'Ya, lanjutkan', danger = false }) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (v) => { if (!done) { done = true; resolve(v); m.close(); } };
    const m = openModal({
      title,
      onClose: () => { if (!done) { done = true; resolve(false); } },
      content: h('div', {},
        h('p', {}, message),
        h('div', { class: 'form-actions' },
          h('button', { class: 'btn', type: 'button', onclick: () => finish(false) }, 'Batal'),
          h('button', { class: `btn ${danger ? 'danger' : 'primary'}`, type: 'button', onclick: () => finish(true) }, confirmLabel))),
    });
  });
}
