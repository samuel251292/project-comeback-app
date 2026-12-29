// Ramadan: Zeitraum, Fastenzeiten, Mahlzeiten und Trainingsfenster.
// Grundlage für das Training: Aspetar-Leitlinie zu Fasten und Sport (2024), nur für gesunde Erwachsene.
import { addDays, daysBetween, localParts, MIN } from '../core/time.js';

export const SUHOOR_LEAD = 45, BREAK_MIN = 60; // Suhoor beginnt 45 min vor Fajr, danach geht es 15 min nach Fajr wieder ins Bett
const FALLBACK = { start: '2027-02-08', end: '2027-03-08' };

/** Voraussichtlicher nächster (oder laufender) Ramadan nach dem Umm-al-Qura-Kalender. Mondsichtung kann ihn um einen Tag verschieben. */
export function nextRamadan(today) {
  try {
    const f = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { month: 'numeric', timeZone: 'UTC' });
    if (!f.resolvedOptions().calendar.startsWith('islamic')) return FALLBACK;
    const inside = d => f.formatToParts(new Date(d + 'T12:00:00Z')).find(p => p.type === 'month').value === '9';
    let start = today;
    if (inside(start)) while (inside(addDays(start, -1))) start = addDays(start, -1);
    else for (let i = 0; i < 400 && !inside(start); i++) start = addDays(start, 1);
    let end = start; while (inside(addDays(end, 1))) end = addDays(end, 1);
    return inside(start) ? { start, end } : FALLBACK;
  } catch { return FALLBACK; }
}
/** Zeitraum für das Formular vorbelegen, wenn keiner eingetragen oder der letzte vorbei ist. */
export const withRamadanDates = (profile, today) => profile.ramadan.start && profile.ramadan.end >= today ? profile : { ...profile, ramadan: { ...profile.ramadan, ...nextRamadan(today) } };
export const inRamadan = (date, { ramadan: r }) => !!r?.on && !!r.start && date >= r.start && date <= r.end;
export const ramadanDay = (date, { ramadan }) => daysBetween(ramadan.start, date) + 1;

/** Fastenzeiten eines Tages oder null: kein Ramadan, an diesem Tag ausgesetzt oder keine Zeiten vorhanden. */
export function fastTimes(date, profile, prayers) {
  if (!inRamadan(date, profile) || profile.ramadan.skip.includes(date)) return null;
  const at = id => prayers.find(p => p.id === 'prayer-' + id)?.ms, fajr = at('fajr'), iftar = at('maghrib');
  return fajr && iftar && iftar > fajr ? { suhoor: fajr - SUHOOR_LEAD * MIN, fajr, iftar, day: ramadanDay(date, profile) } : null;
}
/** Tarawih nach Ischa, an jedem Abend vor einem Fastentag des Monats. */
export function tarawih(date, profile, prayers) {
  const isha = prayers.find(p => p.id === 'prayer-isha');
  return profile.ramadan?.tarawih && isha && inRamadan(addDays(date, 1), profile) ? [{ id: 'prayer-tarawih', title: 'Tarawih', sub: 'Gebet · ungefähre Zeit', ms: isha.ms + 15 * MIN, duration: 60 }] : [];
}

export function fastingMeals(fast, { tz, bed, commitments, trainingEnd, prayers = [] }) {
  const away = ms => commitments.some(c => ms >= c.departure && ms < c.arrival), out = [];
  const add = (kind, ms, title, note = '') => out.push({ kind, ms, title, note, togo: away(ms) });
  add('breakfast', fast.suhoor, 'Suhoor', `bis ${localParts(fast.fajr, tz).time} Uhr`);
  add('dinner', fast.iftar, 'Iftar');
  let late = Math.max(fast.iftar + 150 * MIN, (trainingEnd ?? 0) + 15 * MIN);
  for (const p of prayers) if (late >= p.ms - 10 * MIN && late < p.ms + (p.duration ?? 10) * MIN) late = p.ms + (p.duration ?? 10) * MIN + 10 * MIN;
  if (late <= bed - 30 * MIN) add('snack', late, 'Kleine Mahlzeit');
  return out;
}

/** Nach Iftar möglichst mit zwei Stunden Abstand, vor Iftar so, dass danach gleich gegessen werden kann. */
export function fastingSlot(mode, fast, { wake, bed, commitments, prayers, minutes }) {
  const len = (minutes + 5) * MIN, free = (s, e) => commitments.every(c => e <= c.leave || s >= c.arrival + 15 * MIN);
  const clear = s => { for (const p of [...prayers].sort((a, b) => a.ms - b.ms)) { const end = p.ms + (p.duration ?? 15) * MIN; if (s < end && s + len > p.ms) s = end + 5 * MIN; } return s; };
  if (mode === 'before') { const s = fast.iftar - 10 * MIN - len, asr = prayers.find(p => p.id === 'prayer-asr'); return s >= wake + 60 * MIN && free(s, s + len) && !(asr && asr.ms > s - 15 * MIN && asr.ms < s + len) ? s : null; }
  return [120, 90].map(m => clear(fast.iftar + m * MIN)).find(s => s + len <= bed - 45 * MIN && free(s, s + len)) ?? null;
}
/** Vor Iftar nur Lockeres oder kurze Kraft: keine Intervalle ohne Flüssigkeit. */
export const gentleFocus = focus => ({ cardio: 'mobility', fight: 'mobility', mix: 'full' })[focus] ?? focus;
