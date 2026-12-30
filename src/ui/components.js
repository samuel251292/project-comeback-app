// Kleine HTML-Bausteine. Nutzereingaben laufen immer durch esc().
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const PATHS = {
  home: 'M3 10L12 3 21 10V21H15V14H9V21H3Z', dumbbell: 'M2 9V15M5 6V18M5 12H19M19 6V18M22 9V15',
  apple: 'M12 7C2 1 1 15 7 21Q9 22 12 20Q15 22 17 21C23 15 22 1 12 7M12 7Q12 2 17 2M12 7L8 3',
  user: 'M16 7A4 4 0 1 1 8 7A4 4 0 1 1 16 7M4 21C4 11 20 11 20 21', bed: 'M2 20V4M22 20V8M2 17H22M2 12H22M5 12V8H10V12',
  calendar: 'M3 5H21V21H3ZM3 10H21M8 3V7M16 3V7', left: 'M15 18l-6-6 6-6', right: 'M9 18l6-6-6-6', down: 'M6 9l6 6 6-6',
  plus: 'M5 12h14M12 5v14', minus: 'M5 12h14', moon: 'M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M6.3 17.7l-1.4 1.4M19.1 4.9l-1.4 1.4',
  sunrise: 'M12 4v3M5.600 7.600l1.700 1.700M18.400 7.600l-1.700 1.700M2 15h3M19 15h3M8 15a4 4 0 0 1 8 0M3 19h18', bowl: 'M3 11h18a9 9 0 0 1-5 8H8a9 9 0 0 1-5-8ZM8 8c0-1.500 1.500-1.500 1.500-3M13 8c0-1.500 1.500-2 3.500-3.500', arrow: 'M5 12h14M12 5l7 7-7 7',
  work: 'M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16M4 6h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Z',
  car: 'M5 11l1.5-4.5A2 2 0 0 1 8.4 5h7.2a2 2 0 0 1 1.9 1.5L19 11M3 17v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4ZM6 17v2M18 17v2M7 14h.01M17 14h.01',
  utensils: 'M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7',
  bell: 'M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0', check: 'M20 6 9 17l-5-5', x: 'M18 6 6 18M6 6l12 12',
  play: 'M7 4l12 8-12 8Z', pause: 'M8 5v14M16 5v14', copy: 'M9 9h11v11H9zM5 15H4V4h11v1', trash: 'M3 6h18M19 6v14H5V6M8 6V4h8v2M10 11v5M14 11v5',
  edit: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z', clock: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20ZM12 6v6l4 2',
  pin: 'M12 17v5M9 3h6l-1 7 4 4H6l4-4Z', alert: 'M12 3 2 20h20ZM12 9v5M12 17h.01', info: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20ZM12 16v-4M12 8h.01',
  drop: 'M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5S5 13 5 15a7 7 0 0 0 7 7Z',
  flame: 'M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5s3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5Z',
  download: 'M12 3v12M7 10l5 5 5-5M4 21h16', upload: 'M12 15V3M7 8l5-5 5 5M4 21h16', shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z',
  walk: 'M12.5 5.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM9 22l2.5-6L9 13l1.5-5L14 11h3M11.5 16l3 2 1 4M6.5 12.5 8 9l2.500-1',
  bag: 'M6 9a6 6 0 0 1 12 0v12H6ZM9.500 3.500V2h5v1.500M9 21v-7h6v7', place: 'M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0ZM12 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  heart: 'M20.8 5.6a5.5 5.5 0 0 0-7.8 0L12 6.700l-1-1.100a5.500 5.500 0 0 0-7.800 7.800L12 22l8.800-8.600a5.500 5.500 0 0 0 0-7.800Z',
  swap: 'M7 4 3 8l4 4M3 8h14M17 12l4 4-4 4M21 16H7', book: 'M4 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4ZM20 4h-6a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6Z',
  prayer: 'M3 21h18M5 21v-8a7 7 0 0 1 14 0v8M12 6V3M10 21v-4a2 2 0 0 1 4 0v4',
  voice: 'M4 9v6h4l5 4V5L8 9ZM16.5 8.5a5 5 0 0 1 0 7M19 6a9 9 0 0 1 0 12', mute: 'M4 9v6h4l5 4V5L8 9ZM17 9.500l5 5M22 9.500l-5 5',
  cart: 'M3 4h2l2.500 11h10.500l2-8H6M9 20h.01M17 20h.01',
  undo: 'M3 7v6h6M3.500 13A9 9 0 1 0 6 6.300L3 9', chart: 'M4 20V10M10 20V4M16 20v-8M22 20H2', target: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20ZM12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10ZM12 12h.01', skip: 'M5 4l10 8-10 8ZM19 5v14'
};
export const icon = (name, size = 24) => `<svg class="i" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${PATHS[name] ?? PATHS.info}"/></svg>`;
export const KIND_ICON = { wake: 'sunrise', sleep: 'moon', ride: 'car', home: 'home', work: 'work', workend: 'work', appointment: 'calendar', training: 'dumbbell', short: 'flame', prayer: 'prayer', walk: 'walk', recovery: 'heart', meal: 'utensils', prep: 'bag' };

export const itemIcon = i => i.kind === 'meal' && ['breakfast', 'snack'].includes(i.meal) ? 'bowl' : KIND_ICON[i.kind] ?? 'clock';

/** action = 'name' oder 'name:argument'. Der Klick wird zentral in app.js verteilt. */
export const btn = (html, action, cls = 'btn', attrs = '') => `<button type="button" class="${cls}" data-a="${esc(action)}" ${attrs}>${html}</button>`;
export const primary = (label, action, ic = '', attrs = '') => btn(`<span>${label}</span>${ic ? icon(ic, 20) : ''}`, action, 'btn primary', attrs);
/** Lange Listen: am Smartphone nur der Anfang, der Rest klappt auf. Ab zwei Spalten ist immer alles zu sehen. */
export const fold = (ui, key, head, rest, label) => !rest ? head : `${head}<div class="fold-rest${ui.unfolded?.[key] ? '' : ' closed'}" id="fold-${key}">${rest}</div>${btn(`<span>${ui.unfolded?.[key] ? 'Weniger anzeigen' : label}</span>${icon('down', 18)}`, 'fold:' + key, 'btn secondary wide fold-btn', `aria-expanded="${!!ui.unfolded?.[key]}" aria-controls="fold-${key}"`)}`;
export const secondary = (label, action, ic = '', attrs = '') => btn(`${ic ? icon(ic, 20) : ''}<span>${label}</span>`, action, 'btn secondary', attrs);
export const iconBtn = (name, label, action, attrs = '') => btn(icon(name), action, 'icon-btn', `aria-label="${esc(label)}" ${attrs}`);
/** Zeile einer Liste. Mit action wird sie zum Knopf. */
export const row = ({ ic, label, value = '', sub = '', action = '', cls = '' }) => {
  const inner = `${ic ? `<span class="row-ic">${icon(ic, 20)}</span>` : ''}<span class="row-main">${label}${sub ? `<small>${sub}</small>` : ''}</span>${value !== '' ? `<strong class="row-val">${value}</strong>` : ''}${action ? icon('right', 18) : ''}`;
  return action ? btn(inner, action, 'row ' + cls) : `<div class="row ${cls}">${inner}</div>`;
};
export const title = (eyebrow, h, level = 1) => `${eyebrow ? `<p class="eyebrow">${eyebrow}</p>` : ''}<h${level} class="h${level}">${h}</h${level}>`;
export const notice = (html, kind = 'info') => `<div class="notice ${kind}">${icon(kind === 'info' ? 'info' : 'alert', 20)}<div>${html}</div></div>`;
export const empty = (ic, text, extra = '') => `<div class="empty">${icon(ic, 32)}<p>${text}</p>${extra}</div>`;
const RATIO = { rope: [698, 691], berry: [698, 570], bench: [698, 694], wraps: [444, 420] };
export const photo = (name, alt = '', eager = false) => `<img class="photo ${name}" src="assets/img/${name}.webp" alt="${esc(alt)}" width="${RATIO[name][0]}" height="${RATIO[name][1]}" ${eager ? '' : 'loading="lazy"'} decoding="async">`;
/** Übungsbild. Bei zwei Bildern wechselt die Anzeige zwischen Start und Endposition. */
const exFrame = (id, n, cls = '') => `<img class="${cls}" src="assets/ex/${id}-${n}.webp" alt="" width="384" height="384" loading="lazy" decoding="async">`;
export const exFigure = (ex, cls = '') => ex.images ? `<span class="ex ${cls} ${ex.images > 1 ? 'two' : ''} ${ex.pattern}">${exFrame(ex.id, 1)}${ex.images > 1 ? exFrame(ex.id, 2, 'end') : ''}</span>` : ex.pattern === 'fight' ? `<span class="ex ${cls}">${photo('wraps')}</span>` : `<span class="ex none ${cls}">${icon(ex.pattern === 'cardio' ? 'walk' : 'dumbbell', cls === 'thumb' ? 26 : 72)}</span>`;
export const bar = (value, max, label) => `<div class="bar" role="progressbar" aria-label="${esc(label)}" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${value}"><span style="transform:scaleX(${max ? Math.min(1, value / max) : 0})"></span></div>`;
export const segmented = (label, options, current, action) => `<div class="segmented" role="group" aria-label="${esc(label)}">${options.map(([v, t]) => btn(t, `${action}:${v}`, '', `aria-pressed="${v === current}"`)).join('')}</div>`;

// ---- Formularfelder ----
let fieldId = 0;
// Native Zeitfelder richten sich nach der Browsersprache. Zeigt sie 12 Stunden, nutzt die App ein eigenes 24-Stunden-Feld.
const nativeTime = (() => { try { return /^h2/.test(new Intl.DateTimeFormat(globalThis.navigator?.language, { hour: 'numeric' }).resolvedOptions().hourCycle); } catch { return false; } })();
/** '7', '730', '7.30' oder '07:30' wird zu '07:30'. Unlesbares bleibt stehen und fällt bei der Prüfung auf. */
export function normalizeTime(v) {
  const m = v.trim().match(/^(\d{1,2})[:., ]?(\d{2})?$/);
  return m && +m[1] < 24 && +(m[2] ?? 0) < 60 ? `${m[1].padStart(2, '0')}:${m[2] ?? '00'}` : v;
}
export function field(f, value) {
  const id = 'f' + ++fieldId, v = value ?? '', hint = f.hint ? `<small id="${id}h">${f.hint}</small>` : '', desc = f.hint ? `aria-describedby="${id}h"` : '';
  const cls = `field ${f.cls ?? ''}`;
  if (f.type === 'check') return `<label class="switch ${f.cls ?? ''}"><span>${f.label}${hint}</span><input type="checkbox" name="${f.name}" ${v ? 'checked' : ''} ${desc}><i aria-hidden="true"></i></label>`;
  if (f.type === 'choice' || f.type === 'multi') {
    const on = f.type === 'multi' ? v || [] : [v];
    return `<fieldset class="${cls}"><legend>${f.label}</legend>${hint}<div class="chips">${f.options.map(([k, t]) => `<label class="chip"><input type="${f.type === 'multi' ? 'checkbox' : 'radio'}" name="${f.name}" value="${esc(k)}" ${on.includes(k) ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div></fieldset>`;
  }
  if (f.type === 'select' && v !== '' && !f.options.some(([k]) => k === v)) f = { ...f, options: [[v, String(v)], ...f.options] };
  if (f.type === 'time' && !nativeTime) f = { ...f, type: 'text', attrs: 'data-time inputmode="numeric" maxlength="5"', placeholder: 'HH:MM' };
  const common = `id="${id}" name="${f.name}" ${desc} ${f.required ? 'required' : ''}`;
  const control = f.type === 'select' ? `<select ${common}>${f.options.map(([k, t]) => `<option value="${esc(k)}" ${k === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`
    : f.type === 'textarea' ? `<textarea ${common} rows="3" maxlength="1000">${esc(v)}</textarea>`
    : `<input ${common} type="${f.type ?? 'text'}" value="${esc(v)}" ${f.attrs ?? ''} ${f.placeholder !== undefined ? `placeholder="${esc(f.placeholder)}"` : ''} ${f.type === 'number' ? 'inputmode="decimal"' : ''} autocomplete="off">`;
  return `<div class="${cls}"><label for="${id}">${f.label}</label>${control}${hint}</div>`;
}
