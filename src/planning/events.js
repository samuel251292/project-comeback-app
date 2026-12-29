// Dienste und Termine: Wiederholungen auflösen und in echte Zeitpunkte umrechnen.
import { addDays, daysBetween, toInstant, localParts, toMinutes, MIN } from '../core/time.js';
import { EVENT_TYPES } from '../data/defaults.js';

export function occursOn(event, date) {
  if (event.date === date) return !event.repeat?.except?.includes(date);
  const r = event.repeat;
  if (!r || date < event.date || (r.until && date > r.until) || r.except?.includes(date)) return false;
  const every = r.unit === 'weeks' ? r.every * 7 : r.every;
  return daysBetween(event.date, date) % every === 0;
}

export function createEventIndex(events) {
  const single = new Map(), series = [];
  for (const e of events) {
    if (e.repeat) series.push(e);
    else (single.get(e.date) ?? single.set(e.date, []).get(e.date)).push(e);
  }
  const cache = new Map();
  return date => {
    if (cache.has(date)) return cache.get(date);
    const list = [...(single.get(date) ?? []), ...series.filter(e => occursOn(e, date))];
    cache.set(date, list);
    return list;
  };
}

export const isWork = e => !!EVENT_TYPES[e.type]?.work;
export const isAbsence = e => !!EVENT_TYPES[e.type]?.absence;

/** Fahrzeiten: Eintrag am Dienst, sonst Einsatzort, sonst Profil. Termine haben ohne Angabe keine Fahrzeit. */
export function eventTimes(event, locations, profile) {
  const loc = locations.find(l => l.id === event.locationId);
  const fallback = isWork(event) ? profile.travelMin : 0;
  const start = event.actualStart || event.officialStart, end = event.actualEnd || event.officialEnd;
  return {
    start, end,
    travelTo: event.travelTo ?? loc?.travelTo ?? fallback,
    travelHome: event.travelHome ?? loc?.travelHome ?? fallback,
    buffer: loc?.buffer ?? 0,
    prep: event.prep ?? (isWork(event) ? profile.prepMin : 0),
    location: loc?.name ?? ''
  };
}

/** Ein konkretes Vorkommen eines Dienstes oder Termins mit allen Zeitpunkten. */
export function resolveEvent(event, date, locations, profile) {
  const tz = profile.timezone, t = eventTimes(event, locations, profile);
  const overnight = toMinutes(t.end) <= toMinutes(t.start);
  const s = toInstant(date, t.start, tz), e = toInstant(overnight ? addDays(date, 1) : date, t.end, tz);
  const departure = s.ms - (t.travelTo + t.buffer) * MIN, arrival = e.ms + t.travelHome * MIN;
  const nominal = (toMinutes(t.end) - toMinutes(t.start) + (overnight ? 1440 : 0));
  const notes = [];
  for (const [p, time] of [[s, t.start], [e, t.end]]) {
    if (p.kind === 'gap') notes.push(`${time} Uhr gibt es wegen der Zeitumstellung nicht. Gerechnet wird mit ${localParts(p.ms, tz).time} Uhr.`);
    if (p.kind === 'ambiguous') notes.push(`${time} Uhr gibt es wegen der Zeitumstellung zweimal. Gerechnet wird mit der ersten (Sommerzeit).`);
  }
  const minutes = (e.ms - s.ms) / MIN;
  if (minutes !== nominal && !notes.length) notes.push(`Wegen der Zeitumstellung dauert der Dienst ${minutes / 60} statt ${nominal / 60} Stunden.`);
  return {
    event, date, key: event.id + (event.repeat ? '@' + date : ''), work: isWork(event), ...t,
    startMs: s.ms, endMs: e.ms, departure, arrival, leave: departure - t.prep * MIN,
    overnight, minutes, dstNotes: notes
  };
}
