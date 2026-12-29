// Datums- und Zeitrechnung. Kalendertage sind 'JJJJ-MM-TT', Zeitpunkte sind Millisekunden (UTC).
// Dauer wird immer zwischen Zeitpunkten berechnet, dadurch stimmt sie auch bei Zeitumstellungen.
export const MIN = 60000;
export const DAY = 86400000;
export const DEFAULT_TZ = 'Europe/Vienna';
export const MIN_DATE = '2000-01-01';
export const MAX_DATE = '2100-12-31';

export const pad2 = n => String(n).padStart(2, '0');
const toUtc = date => Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10));
const fromUtc = ms => new Date(ms).toISOString().slice(0, 10);

export const isDate = v => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v)
  && !Number.isNaN(toUtc(v)) && fromUtc(toUtc(v)) === v;
export const isTime = v => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);

export const addDays = (date, n) => fromUtc(toUtc(date) + n * DAY);
export const daysBetween = (a, b) => Math.round((toUtc(b) - toUtc(a)) / DAY);
export const weekday = date => (new Date(toUtc(date)).getUTCDay() + 6) % 7; // 0 = Montag
export const startOfWeek = date => addDays(date, -weekday(date));
export const daysInMonth = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
export const dateOf = (y, m, d) => `${y}-${pad2(m)}-${pad2(d)}`;
export const epochDay = date => toUtc(date) / DAY;
export const clampDate = date => date < MIN_DATE ? MIN_DATE : date > MAX_DATE ? MAX_DATE : date;

export function addMonths(date, n) {
  const total = +date.slice(0, 4) * 12 + (+date.slice(5, 7) - 1) + n;
  const y = Math.floor(total / 12), m = total % 12 + 1;
  return dateOf(y, m, Math.min(+date.slice(8, 10), daysInMonth(y, m)));
}

export const toMinutes = time => +time.slice(0, 2) * 60 + +time.slice(3, 5);
export const toTime = min => {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  return pad2(Math.floor(m / 60)) + ':' + pad2(m % 60);
};

const zoneFormats = new Map();
const offsetCache = new Map();
export function isZone(tz) {
  try { new Intl.DateTimeFormat('en', { timeZone: tz }); return true; } catch { return false; }
}
/** Abstand der Zeitzone zu UTC in Millisekunden zum Zeitpunkt ms. */
export function zoneOffset(ms, tz) {
  const key = tz + Math.floor(ms / (15 * MIN));
  let off = offsetCache.get(key);
  if (off !== undefined) return off;
  if (!zoneFormats.has(tz)) zoneFormats.set(tz, new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric',
    hour: 'numeric', minute: 'numeric', second: 'numeric'
  }));
  const base = Math.floor(ms / (15 * MIN)) * 15 * MIN;
  const p = Object.fromEntries(zoneFormats.get(tz).formatToParts(base).map(x => [x.type, +x.value]));
  off = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - base;
  if (offsetCache.size > 20000) offsetCache.clear();
  offsetCache.set(key, off);
  return off;
}

/**
 * Lokale Uhrzeit -> Zeitpunkt.
 * kind 'gap': Uhrzeit existiert nicht (Frühjahr) und wird um die Lücke nach vorne geschoben.
 * kind 'ambiguous': Uhrzeit gibt es zweimal (Herbst), verwendet wird die erste.
 */
export function toInstant(date, time, tz) {
  const wall = toUtc(date) + toMinutes(time) * MIN;
  const before = zoneOffset(wall - DAY, tz), after = zoneOffset(wall + DAY, tz);
  const hits = [...new Set([before, after])].map(o => wall - o)
    .filter(ms => ms + zoneOffset(ms, tz) === wall).sort((a, b) => a - b);
  if (!hits.length) return { ms: wall - before, kind: 'gap' };
  return { ms: hits[0], kind: hits.length > 1 ? 'ambiguous' : 'ok' };
}
export const at = (date, time, tz) => toInstant(date, time, tz).ms;
export function localParts(ms, tz) {
  const iso = new Date(ms + zoneOffset(ms, tz)).toISOString();
  return { date: iso.slice(0, 10), time: iso.slice(11, 16) };
}

// ---- Ausgabe im österreichischen Format ----
const named = {};
const intl = (id, opts) => named[id] ??= new Intl.DateTimeFormat('de-AT', { timeZone: 'UTC', ...opts });
export const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
export const MONTHS = ['Jänner', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
export const fmtLong = d => intl('l', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(toUtc(d));
export const fmtDay = d => `${WEEKDAYS[weekday(d)]}, ${+d.slice(8)}. ${MONTHS[+d.slice(5, 7) - 1]}`;
export const fmtShort = d => `${+d.slice(8)}. ${MONTHS[+d.slice(5, 7) - 1]}`;
export const fmtMonth = d => `${MONTHS[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`;
export const fmtNumeric = d => `${d.slice(8)}.${d.slice(5, 7)}.${d.slice(0, 4)}`;
export function fmtDuration(min) {
  const m = Math.max(0, Math.round(min)), h = Math.floor(m / 60);
  return h ? `${h} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`;
}
/** Kurzform für Kennzahlen: 8 h 30 */
export const fmtHours = min => fmtDuration(min).replace(/( h \d+) min$/, '$1');
export function isoWeek(date) {
  const thursday = addDays(startOfWeek(date), 3);
  return 1 + Math.floor(daysBetween(thursday.slice(0, 4) + '-01-01', thursday) / 7);
}
