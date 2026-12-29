// Vergleicht zwei Pläne und liefert die Zeilen für die Änderungsvorschau.
import { addDays, daysBetween } from '../core/time.js';
import { occursOn } from './events.js';

const LABEL = { sleep: 'Schlafbeginn', training: 'Training' };
const labelOf = i => LABEL[i.kind] ?? i.title;
const group = i => i.kind === 'meal' ? 'meal:' + i.meal : ['walk', 'recovery', 'prayer'].includes(i.kind) ? i.id : i.kind;

export function diffDay(before, after) {
  const rows = [], buckets = new Map();
  const put = (side, list) => { for (const i of list) { if (i.status === 'done') continue; const k = group(i); if (!buckets.has(k)) buckets.set(k, { a: [], b: [] }); buckets.get(k)[side].push(i); } };
  put('a', before); put('b', after);
  for (const { a, b } of buckets.values()) for (let n = 0; n < Math.max(a.length, b.length); n++) {
    const x = a[n], y = b[n];
    if (x && y) {
      if (x.time !== y.time) rows.push({ type: 'moved', label: labelOf(y), from: x.time, to: y.time, ms: y.ms });
      else if (x.title !== y.title) rows.push({ type: 'moved', label: labelOf(y), from: x.title, to: y.title, ms: y.ms });
    } else if (y) rows.push({ type: 'new', label: labelOf(y), to: y.time, ms: y.ms });
    else rows.push({ type: 'gone', label: labelOf(x), from: x.time, ms: x.ms });
  }
  return rows.sort((p, q) => p.ms - q.ms);
}

/** Tage, die eine Änderung an Diensten berührt (inkl. Vorabend und Folgetage). */
export function affectedDates(before, after, today) {
  const old = new Map(before.events.map(e => [e.id, JSON.stringify(e)])), dates = new Set();
  const now = new Map(after.events.map(e => [e.id, JSON.stringify(e)]));
  const changed = [...before.events.filter(e => now.get(e.id) !== old.get(e.id)), ...after.events.filter(e => old.get(e.id) !== now.get(e.id))];
  for (const e of changed) {
    dates.add(e.date);
    if (e.repeat) { const from = e.date > today ? e.date : today; for (let i = 0; i < 28; i++) { const d = addDays(from, i); if (occursOn(e, d)) dates.add(d); } }
  }
  if (JSON.stringify([before.profile, before.locations]) !== JSON.stringify([after.profile, after.locations]))
    for (let i = 0; i < 14; i++) dates.add(addDays(today, i));
  const r = after.profile.ramadan; // liegt der Ramadan weiter weg, die ersten Tage davon zeigen
  if (JSON.stringify(before.profile.ramadan) !== JSON.stringify(r) && r.on && r.end >= today) for (let i = 0; i < 3; i++) dates.add(addDays(r.start > today ? r.start : today, i));
  return [...dates].sort();
}

export function previewChange(before, after, today) {
  const core = affectedDates(before.state, after.state, today);
  if (!core.length) return { days: [], conflicts: [], core };
  const wide = new Set();
  for (const d of core) for (let n = -1; n <= 7; n++) wide.add(addDays(d, n));
  const days = [...wide].sort().filter(d => !after.state.history[d])
    .map(date => ({ date, rows: diffDay(before.dayPlan(date), after.dayPlan(date)) })).filter(d => d.rows.length);
  // Nur Konflikte zeigen, die durch die Änderung entstehen oder sie direkt betreffen.
  const known = new Set(before.conflicts(addDays(core[0], -1), addDays(core.at(-1), 2)).map(c => c.date + c.title + c.text));
  const conflicts = after.conflicts(addDays(core[0], -1), addDays(core.at(-1), 2))
    .filter(c => !known.has(c.date + c.title + c.text) && core.some(d => Math.abs(daysBetween(d, c.date)) <= 2));
  return { days, conflicts, core, blocked: conflicts.some(c => c.level === 'error') };
}

/** Sucht für einen blockierten Einzeldienst den nächsten Tag ohne Konflikt. */
export function findAlternative(state, event, makePlanner) {
  for (let i = 1; i <= 14; i++) {
    const date = addDays(event.date, i);
    const planner = makePlanner({ ...state, events: [...state.events.filter(e => e.id !== event.id), { ...event, date }] });
    if (planner.eventsOn(date).length === 1 && !planner.conflicts(addDays(date, -1), addDays(date, 1)).some(c => c.level === 'error' || c.sleep)) return date;
  }
  return null;
}
