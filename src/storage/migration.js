// Übernahme der Daten aus Version 0.1/0.2 (Schlüssel 'comeback:jan27:v1', nur Jänner 2027).
import { sampleState, sampleShift } from '../data/sampleProfile.js';
import { dateOf } from '../core/time.js';

const RECIPE_IDS = ['berry', 'banana', 'kiwi', 'apple'];
const ENERGY = { Ausgeruht: 5, Okay: 3, Müde: 1 };
const TITLES = {
  wake: ['Aufstehen', 'wake'], ride: ['Abfahrt', 'ride'], work: ['Dienstbeginn', 'work'], end: ['Dienstende', 'workend'], nightend: ['Dienstende', 'workend'],
  train: ['Seil & Kraft', 'training'], meal: ['Frühstück', 'meal', 'breakfast'], snack: ['Zwischenmahlzeit', 'meal', 'snack'],
  lunch: ['Mittagessen', 'meal', 'lunch'], dinner: ['Abendessen', 'meal', 'dinner'], sleep: ['Schlafbeginn', 'sleep'], bed: ['Schlafbeginn', 'sleep']
};

/** Uhrzeiten, die 0.2 für einen Tag angezeigt hat. Erledigtes behält damit seinen damaligen Zeitpunkt. */
function legacyTimes(i, s, trained) {
  const early = s[i] === 'F', night = s[i] === 'N', after = s[i - 1] === 'N', before = s[i + 1] === 'F';
  return {
    wake: after ? '12:15' : early ? '01:45' : night ? '08:00' : s[i - 1] === 'F' ? '05:30' : before ? '04:30' : '06:00',
    ride: night ? '14:00' : '02:00', work: night ? '15:00' : '03:00', end: after ? '03:00' : '15:00', nightend: '03:00', train: '07:00',
    meal: early ? '05:30' : after ? '13:00' : night ? '08:30' : trained ? '07:45' : '07:30', snack: '09:00',
    lunch: night ? '13:00' : early ? '12:00' : '12:30', dinner: night ? '18:30' : before || early ? '16:30' : '18:30', sleep: '04:15',
    bed: before ? '18:15' : after ? '22:30' : early ? '20:30' : s[i + 1] === 'N' ? '23:30' : s[i + 2] === 'F' ? '20:00' : '21:30'
  };
}

export function migrateLegacy(old) {
  if (!old || typeof old !== 'object' || !old.shifts) throw new Error('Unbekanntes Format aus Version 0.2.');
  const state = sampleState(), day = i => dateOf(2027, 1, i);
  const each = (obj, fn) => { for (const [k, v] of Object.entries(obj ?? {})) if (+k >= 1 && +k <= 31) fn(+k, v); };
  state.events = [];
  each(old.shifts, (i, type) => {
    if (type === 'F' || type === 'N') state.events.push(sampleShift(i, type === 'F' ? 'early' : 'night'));
  });
  each(old.check, (i, c) => {
    if (Number.isFinite(c?.hours)) state.checkins[day(i)] = { sleepMin: Math.round(Math.min(24, Math.max(0, c.hours)) * 60), quality: 3, energy: ENERGY[c.energy] ?? 3, body: 3, complaints: [] };
  });
  each(old.logs, (i, v) => { if (v) state.logs[day(i)] = { stage: 'A', reduced: false, minutes: 25, rounds: 6, feel: null, pain: false }; });
  each(old.meal, (i, r) => { if (RECIPE_IDS[r]) state.meals[day(i)] = { breakfast: { recipe: RECIPE_IDS[r], portion: 1 } }; });
  for (const [key, v] of Object.entries(old.finished ?? {})) {
    const [, i, id] = key.match(/^(\d+)-(\w+)$/) ?? [];
    if (!v || !TITLES[id] || +i < 1 || +i > 31) continue;
    const [title, kind, meal] = TITLES[id], date = day(i), shift = `beispiel-2027-01-${id === 'end' && old.shifts[i - 1] === 'N' ? i - 1 : i}`;
    const target = id === 'nightend' ? day(+i + 1) : date;
    const newId = { ride: 'ride:' + shift, work: 'work:' + shift, end: 'workend:' + shift, nightend: 'workend:' + shift, train: 'training', meal: 'breakfast', sleep: 'sleep@' + date, bed: 'sleep@' + day(+i + 1) }[id] ?? id;
    (state.tasks[target] ??= {})[newId] = { status: 'done', pinned: false, time: legacyTimes(+i, old.shifts, !!old.logs?.[i])[id], title, sub: '', kind, meal };
  }
  return state;
}
