// Verteilt Trainingstage nach Dienstplan. Verpasste Einheiten werden nicht zusätzlich nachgeholt.
import { addDays, at, startOfWeek, MIN } from '../core/time.js';
import { isNightShift, isVeryEarly, minutesAt } from './sleepPlanner.js';
import { STAGE_ORDER } from '../data/trainingProgram.js';
import { FOCUS, rotation } from './programPlanner.js';

export function createTrainingPlanner({ profile, logs, commitments, eventsOn }) {
  const tz = profile.timezone, origin = profile.trainingStart;
  const goal = Math.max(1, Math.min(7, profile.trainingGoal)), gap = Math.max(1, Math.floor(7 / goal));
  const picks = new Map(), order = rotation(profile), full = d => logs[d] && !logs[d].short;
  let index = 0, number = 0, hardRun = 0;
  let cursor = origin ? startOfWeek(origin) : null, last = null, count = 0;

  function eligible(date) {
    if (date < origin || eventsOn(date).some(e => e.type === 'sick')) return false;
    if ([1, 2].some(n => commitments(addDays(date, -n)).some(c => isNightShift(c, tz)))) return false;
    if (commitments(addDays(date, -1)).some(c => isVeryEarly(c, tz))) return false;
    return commitments(date).filter(c => c.work).every(c =>
      !isNightShift(c, tz) && !isVeryEarly(c, tz) && minutesAt(c.arrival, tz) <= 19.5 * 60 && c.arrival - c.departure <= 11 * 60 * MIN);
  }
  function advanceTo(date) {
    const stop = addDays(startOfWeek(date), 7);
    while (cursor < stop) {
      if (startOfWeek(cursor) === cursor) count = 0;
      const free = !last || Math.round((at(cursor, '12:00', 'UTC') - at(last, '12:00', 'UTC')) / 86400000) >= gap;
      if (full(cursor) || (count < goal && free && eligible(cursor))) {
        // Nach drei fordernden Tagen in Folge kommt ein lockerer Tag.
        if (!last || addDays(last, 1) !== cursor) hardRun = 0;
        const focus = full(cursor) && FOCUS[logs[cursor].focus] ? logs[cursor].focus : hardRun >= 3 ? 'mobility' : order[index % order.length];
        if (focus === order[index % order.length]) index++;
        hardRun = FOCUS[focus].hard ? hardRun + 1 : 0;
        picks.set(cursor, { focus, n: number++ }); last = cursor; count++;
      }
      cursor = addDays(cursor, 1);
    }
  }
  return {
    /** Schwerpunkt des Tages oder null. */
    pick(date) {
      if (!origin || date < cursorStart(origin)) return full(date) ? { focus: logs[date].focus ?? 'mix', n: 0 } : null;
      advanceTo(date);
      return picks.get(date) ?? null;
    }
  };
}
const cursorStart = origin => startOfWeek(origin);

/** Passende Uhrzeit: morgens nach dem Aufstehen, sonst später am Tag. Null, wenn nichts frei ist. */
export function trainingSlot(date, { profile, wake, bed, commitments, prayers = [], minutes = 45 }) {
  const tz = profile.timezone, len = Math.max(45, minutes + 10) * MIN;
  const work = commitments.filter(c => c.work);
  const options = work.length
    ? [work.at(-1).arrival + 60 * MIN, wake + 60 * MIN]
    : [wake + 60 * MIN, at(date, '10:00', tz), at(date, '14:30', tz), at(date, '16:30', tz)];
  const quiet = profile.restStart && profile.restEnd ? [at(date, profile.restStart, tz), at(date, profile.restEnd, tz)] : null;
  // Fällt ein Gebet in die Einheit, beginnt sie danach.
  const clear = s => { for (const p of prayers) if (p.ms >= s - 5 * MIN && p.ms < s + len - 5 * MIN) s = p.ms + 20 * MIN; return s; };
  return options.map(clear).find(s => s >= wake && s + len <= bed - 90 * MIN
    && commitments.every(c => s + len <= c.leave || s >= c.arrival + 30 * MIN)
    && (!quiet || s + len <= quiet[0] || s >= quiet[1])) ?? null;
}

/** Vorschlag nach Verträglichkeit: zwei gute Einheiten auf der Stufe, keine Beschwerden. */
export function stageAdvice(stage, logs) {
  const recent = Object.keys(logs).sort().map(d => logs[d]).filter(l => l.stage === stage && l.feel && !l.short && l.focus !== 'mobility');
  const last = recent.at(-1), index = STAGE_ORDER.indexOf(stage);
  if (last && (last.pain || last.feel === 'hard')) return index > 0 ? { to: STAGE_ORDER[index - 1], dir: 'down' } : { to: stage, dir: 'keep' };
  const two = recent.slice(-2);
  if (two.length === 2 && index < 2 && two.every(l => !l.pain && !l.reduced && l.feel !== 'hard')) return { to: STAGE_ORDER[index + 1], dir: 'up' };
  return null;
}

/** Freiwilliges Kurzprogramm an Diensttagen, wenn daneben genug Schlaf bleibt. */
export function shortSlot({ profile, sleep, bed, commitments }) {
  const work = commitments.filter(c => c.work);
  if (!profile.shortUnits || !work.length || sleep.afterNight || sleep.missing >= 60) return null;
  if (isNightShift(work[0], profile.timezone)) { const s = sleep.wake + 90 * MIN; return s + 20 * MIN <= work[0].leave - 60 * MIN ? s : null; }
  const s = work.at(-1).arrival + 75 * MIN;
  return s + 20 * MIN <= bed - 90 * MIN ? s : null;
}
