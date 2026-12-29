// Bottom Sheet (Smartphone), Dialog (Tablet) oder Seitenpanel (Desktop) auf Basis von <dialog>.
// Fokusfalle und Escape liefert der Browser, die Rückgabe des Fokus übernimmt focusBack().
import { btn, icon } from './components.js';

const sheet = () => document.querySelector('#sheet'), ask = () => document.querySelector('#ask');
let opener = null;
export const focusKey = () => document.activeElement?.dataset?.a ?? null;
export function focusBack(key, fallback) {
  const el = key && [...document.querySelectorAll('[data-a]')].find(b => b.dataset.a === key && !b.disabled && b.offsetParent);
  (el || fallback)?.focus({ preventScroll: true });
}
export function openSheet({ title, body, footer = '', submit = '', kind = 'center' }) {
  const d = sheet();
  if (!d.open) opener = focusKey();
  d.className = 'sheet ' + kind;
  const inner = `<header class="sheet-head"><h2 class="h2" id="sheet-title" tabindex="-1" autofocus>${title}</h2>${btn(icon('x'), 'close', 'icon-btn', 'aria-label="Schließen"')}</header><div class="sheet-body">${body}</div>${footer ? `<footer class="sheet-foot">${footer}</footer>` : ''}`;
  d.innerHTML = submit ? `<form data-submit="${submit}" novalidate>${inner}</form>` : `<div class="form">${inner}</div>`;
  if (!d.open) d.showModal();
  d.querySelector('#sheet-title').focus({ preventScroll: true });
  return d;
}
export function closeSheet() { if (sheet().open) sheet().close(); }
export function initDialogs(fallback) {
  sheet().addEventListener('close', () => { sheet().innerHTML = ''; focusBack(opener, fallback()); });
  for (const d of [sheet(), ask()]) d.addEventListener('click', e => { if (e.target === d) d.close(); });
}
/** Rückfrage vor wichtigen oder endgültigen Schritten. */
export function confirmDialog({ title, text, yes, danger = false }) {
  return new Promise(resolve => {
    const d = ask(), before = focusKey();
    d.innerHTML = `<div class="form"><h2 class="h2" id="ask-title">${title}</h2><p>${text}</p><div class="pair">${btn('Abbrechen', 'ask:no', 'btn secondary', 'autofocus')}${btn(yes, 'ask:yes', danger ? 'btn danger' : 'btn primary')}</div></div>`;
    d.returnValue = 'no';
    d.addEventListener('close', () => { resolve(d.returnValue === 'yes'); focusBack(before); }, { once: true });
    d.showModal();
  });
}
export const answer = v => ask().close(v);

let toastTimer;
export function toast(text, { action = '', label = '', alert = false } = {}) {
  const t = document.querySelector('#toast');
  t.innerHTML = `<div class="toast ${alert ? 'alert' : ''}">${icon(alert ? 'bell' : 'check', 20)}<span>${text}</span>${action ? btn(label, action, 'link') : ''}</div>`;
  // Als Popover liegt der Hinweis auch über offenen Dialogen.
  try { t.hidePopover?.(); t.showPopover?.(); } catch { /* ältere Browser: normale Ebene */ }
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.innerHTML = ''; try { t.hidePopover?.(); } catch { /* s. o. */ } }, alert ? 15000 : 7000);
}
