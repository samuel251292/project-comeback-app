// Dienste aus dem Text eines Dienstplans lesen. Rechnet nur mit Text, kennt weder Bild noch Datei.
import { addDays, dateOf, daysBetween, daysInMonth, MONTHS } from '../core/time.js';

const TYPE_WORDS = [
  ['night', /^(n|nd|nacht(schicht|dienste?)?)$/i], ['early', /^(f|fd|früh(schicht|dienste?)?)$/i], ['day', /^(t|td|tag(schicht|dienste?|esdienste?)?)$/i],
  ['late', /^(s|sd|spät(schicht|dienste?)?)$/i], ['off', /^(x|frei|ruhetag|freier)$/i], ['vacation', /^(u|url|urlaub)$/i], ['sick', /^(k|krank|krankenstand)$/i]
];
const wordType = w => TYPE_WORDS.find(([, r]) => r.test(w))?.[0] ?? '';
const MONTH_KEYS = MONTHS.map(m => m.toLowerCase().slice(0, 3)), MONTH_WORD = '(jän|jan|feb|mär|mar|apr|mai|jun|jul|aug|sep|okt|nov|dez)[a-zäöü]*\\.?';
const monthNo = w => { const k = w.toLowerCase().slice(0, 3); return ({ jan: 1, jän: 1, mar: 3, mär: 3 })[k] ?? MONTH_KEYS.indexOf(k) + 1; };
const pad = n => String(n).padStart(2, '0');

/** Typische Lesefehler und Schreibweisen angleichen. */
function tidy(text) {
  return text.replace(/\r/g, '').replace(/[–—−‐]/g, '-').replace(/[|¦]/g, ' ').replace(/\u00a0/g, ' ')
    .replace(/[\dOolI][\dOolI.:]*[\dOolI]/g, m => /\d/.test(m) && /[.:]/.test(m) ? m.replace(/[Oo]/g, '0').replace(/[lI]/g, '1') : m);
}
/** Alle Datumsangaben einer Zeile mit Position. */
function findDates(line) {
  const out = [], add = (m, d, mo, y) => { d = +d; mo = +mo; if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) out.push({ i: m.index, end: m.index + m[0].length, d, mo, y: y ? +y < 100 ? 2000 + +y : +y : 0 }); };
  for (const m of line.matchAll(/\b(20\d\d)-(\d\d)-(\d\d)\b/g)) add(m, m[3], m[2], m[1]);
  for (const m of line.matchAll(/(?<![\d.:])(\d{1,2})\s?[./]\s?(\d{1,2})(?:\s?[./]\s?(20\d\d|\d\d)?(?![\d:]))/g)) add(m, m[1], m[2], m[3]);
  for (const m of line.matchAll(/(?<![\d.:/])(\d{1,2})\/(\d{1,2})(?![\d/:])/g)) if (!out.some(x => m.index < x.end && m.index + m[0].length > x.i)) add(m, m[1], m[2]);
  for (const m of line.matchAll(new RegExp(`(?<![\\d.:])(\\d{1,2})\\.?\\s?${MONTH_WORD}(?:\\s(20\\d\\d))?(?![a-zäöü])`, 'gi'))) add(m, m[1], monthNo(m[2]), m[3]);
  return out.sort((a, b) => a.i - b.i);
}
const TIME = '([01]?\\d|2[0-4])(?:[:.]([0-5]\\d)|\\s?h)?';
const RANGE = new RegExp(`(?<![\\d.:])${TIME}\\s*(?:uhr)?\\s*(?:-|bis)\\s*${TIME}(\\s*uhr|\\s*h\\b)?(?![\\d:]|\\.\\d)`, 'i'), COMPACT = /(?<!\d)([01]\d|2[0-4])([0-5]\d)\s*-\s*([01]\d|2[0-4])([0-5]\d)(?!\d)/;
/** Erste Zeitspanne: 04:00-16:00, 4.00 bis 16.00, 0400-1600 oder 4-16 Uhr. Reine Zahlen ohne „Uhr“ zählen nicht. */
function findRange(s) {
  const c = s.match(COMPACT); let m = c ?? s.match(RANGE); if (!m) return null;
  if (!c && !m[2] && !m[4] && !m[5]) return null;
  const t = (h, x) => `${pad(+h % 24)}:${x ?? '00'}`;
  return { start: t(m[1], m[2]), end: t(m[3], m[4]), i: m.index, end_i: m.index + m[0].length };
}
const cut = (s, r) => s.slice(0, r.i) + ' ' + s.slice(r.end_i);
const WEEKDAY = /^(mo|di|mi|do|fr|sa|so|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|sonnabend)$/i;
const words = s => s.replace(/[^\p{L}\d]+/gu, ' ').trim().split(' ').filter(w => w && !WEEKDAY.test(w) && !/^(uhr|h|und|bis|von|am|kw)$/i.test(w));

const byTime = (start, end) => end <= start || +start.slice(0, 2) >= 18 ? 'night' : +start.slice(0, 2) < 8 && +end.slice(0, 2) < 16 ? 'early' : 'day';

/**
 * Liest Dienste aus dem Text. Ergebnis: Schichten (je Kürzel oder Uhrzeit einmal) und Tage, die auf eine Schicht zeigen.
 * `sure: false` heißt: Der Tag wird angezeigt, aber nicht von selbst übernommen.
 */
export function parseRoster(source, { today, usual = {} } = {}) {
  const lines = tidy(source).split('\n').map(l => l.trim()).filter(Boolean), all = lines.join('\n');
  // Jahr und Monat aus der Überschrift, falls die Tage selbst kein Jahr tragen
  const head = all.match(new RegExp(`\\b${MONTH_WORD}\\s+(20\\d\\d)`, 'i')), years = lines.flatMap(findDates).map(d => d.y).filter(Boolean);
  const resolve = (d, next) => {
    let y = d.y || (next?.y ? next.y - (d.mo > next.mo ? 1 : 0) : 0) || (head && monthNo(head[1]) === d.mo ? +head[2] : 0) || (new Set(years).size === 1 ? years[0] : 0), guess = false;
    if (!y) { guess = true; y = +today.slice(0, 4); const off = daysBetween(today, dateOf(y, d.mo, 1)); if (off < -150) y++; else if (off > 210) y--; }
    return d.d <= daysInMonth(y, d.mo) ? { date: dateOf(y, d.mo, d.d), guess } : null;
  };
  const legend = new Map(), shifts = new Map(), days = new Map(), loose = [];
  // Erster Durchgang: Erklärung der Kürzel, zum Beispiel „T = 04:00-16:00 Uhr“
  for (const l of lines) {
    if (findDates(l).length) continue;
    const parts = l.split(/[,;](?=\s*[\p{L}\d]+\s*[=:])/u);
    for (const p of parts) { const r = findRange(p), m = p.match(/^\W*([\p{L}][\p{L}\d]{0,14})\s*(?:=|:|-|\()?\s*/u); if (r && m && r.i >= m[0].length - 1 && r.i <= m[0].length + 2 && !/^(dienst|arbeits|uhr)?zeit|^von$|^uhr$|^dienst$/i.test(m[1]) && (m[1].length <= 3 || wordType(m[1]))) legend.set(m[1].toUpperCase(), r); }
  }
  const shift = (code, range) => {
    const type = code ? wordType(code) : '', known = range ?? legend.get(code.toUpperCase()), absence = ['off', 'vacation', 'sick'].includes(type);
    if (type === 'off' && !known) return null;
    const use = known ?? (absence ? null : usual[type === 'late' ? 'day' : type || 'day']);
    const start = use?.start ?? '', end = use?.end ?? '', key = `${code.toUpperCase()}|${range || !code ? start + end : ''}`;
    if (!shifts.has(key)) shifts.set(key, { key, code, type: absence ? type : type === 'late' ? 'day' : type || byTime(start || '08:00', end || '16:00'), title: type === 'late' ? 'Spätdienst' : '', start, end, missing: !absence && !known });
    return key;
  };
  const put = (date, key, sure, guess) => { const old = days.get(date); if (!old || (sure && !old.sure)) days.set(date, { date, key, sure: sure && !guess }); else if (old.key !== key && sure) { old.sure = false; old.double = true; } };
  let current = null, word = ''; // Dienstzeit und Dienstart, die für die folgenden Tage gelten
  for (const l of lines) {
    const dates = findDates(l);
    if (!dates.length) {
      const r = findRange(l), t = words(l).find(w => w.length > 3 && ['night', 'early', 'day', 'late'].includes(wordType(w)));
      if (t) word = t;
      if (r && ![...legend.values()].some(x => x.start === r.start && x.end === r.end && !/zeit/i.test(l))) current = r;
      else if (t && /[:]\s*$/.test(l)) current = null;
      continue;
    }
    // Zeiträume zusammenfassen: „14.12. bis 16.12.2026“
    const items = [];
    for (let n = 0; n < dates.length; n++) {
      const a = dates[n], b = dates[n + 1], span = b && /^\s*(-|bis|bis zum)\s*(\p{L}{2,10}\.?,?\s*)?$/iu.test(l.slice(a.end, b.i));
      items.push({ from: a, to: span ? b : a, text: l.slice((span ? b : a).end, (dates[n + (span ? 2 : 1)] ?? { i: l.length }).i) });
      if (span) n++;
    }
    const lead = l.slice(0, dates[0].i), leadRange = findRange(lead), leadWords = words(leadRange ? cut(lead, leadRange) : lead), leadCode = leadWords.find(w => legend.has(w.toUpperCase()) || wordType(w)) ?? '';
    for (const it of items) {
      const from = resolve(it.from, it.to), to = resolve(it.to), r = findRange(it.text) ?? leadRange, rest = words(findRange(it.text) ? cut(it.text, findRange(it.text)) : it.text);
      if (!from || !to || to.date < from.date || daysBetween(from.date, to.date) > 62) { loose.push(l); continue; }
      const code = rest.find((w, n) => legend.has(w.toUpperCase()) || (n < 3 && wordType(w))) ?? leadCode, chatty = rest.length + leadWords.length > (code ? 8 : 3);
      const range = r ?? (code ? null : current);
      if (!code && !range) { loose.push({ dates: [from.date, to.date], line: l }); continue; }
      const key = shift(code || (range && word ? word : ''), range);
      if (key) for (let d = from.date; d <= to.date; d = addDays(d, 1)) put(d, key, !chatty && !(from.guess || to.guess) && !shifts.get(key).missing, false);
    }
  }
  // Nur eine Uhrzeit im ganzen Text, aber Tage davor ohne Angabe: vorschlagen, nicht von selbst übernehmen
  const open = loose.filter(x => x.dates && !days.has(x.dates[0]) && !days.has(x.dates[1])), only = current ?? (legend.size === 1 ? [...legend.values()][0] : null);
  if (!days.size && only) for (const x of open) if (x.dates[0] === x.dates[1]) put(x.dates[0], shift('', only), false);
  const list = [...days.values()].sort((a, b) => a.date < b.date ? -1 : 1), used = new Set(list.map(d => d.key));
  return { shifts: [...shifts.values()].filter(s => used.has(s.key)), days: list, open: [...new Set(loose.map(x => typeof x === 'string' ? x : !days.has(x.dates[0]) && !days.has(x.dates[1]) ? x.line : '').filter(Boolean))] };
}
