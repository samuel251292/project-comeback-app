// Verteilt Trainingstage nach Dienstplan. Verpasste Einheiten werden nicht zusätzlich nachgeholt.
import { addDays, at, startOfWeek, MIN } from '../core/time.js';
import { isNightShift, isVeryEarly, minutesAt } from './sleepPlanner.js';
import { STAGE_ORDER } from '../data/trainingProgram.js';

export function createTrainingPlanner({ profile, logs, commitments, eventsOn }) {
  const tz = profile.timezone, origin = profile.trainingStart;
  const goal = Math.max(1, Math.min(7, profile.trainingGoal)), gap = Math.max(1, Math.floor(7 / goal));
  const picks = new Set();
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
      if (logs[cursor] || (count < goal && free && eligible(cursor))) { picks.add(cursor); last = cursor; count++; }
      cursor = addDays(cursor, 1);
    }
  }
  return {
    isTrainingDay(date) {
      if (!origin || date < cursorStart(origin)) return !!logs[date];
      advanceTo(date);
      return picks.has(date);
    }
  };
}
const cursorStart = origin => startOfWeek(origin);

/** Passende Uhrzeit: morgens nach dem Aufstehen, sonst später am Tag. Null, wenn nichts frei ist. */
export function trainingSlot(date, { profile, wake, bed, commitments }) {
  const tz = profile.timezone, len = 45 * MIN;
  const work = commitments.filter(c => c.work);
  const options = work.length
    ? [work.at(-1).arrival + 60 * MIN, wake + 60 * MIN]
    : [wake + 60 * MIN, at(date, '10:00', tz), at(date, '14:30', tz), at(date, '16:30', tz)];
  const quiet = profile.restStart && profile.restEnd ? [at(date, profile.restStart, tz), at(date, profile.restEnd, tz)] : null;
  return options.find(s => s >= wake && s + len <= bed - 90 * MIN
    && commitments.every(c => s + len <= c.leave || s >= c.arrival + 30 * MIN)
    && (!quiet || s + len <= quiet[0] || s >= quiet[1])) ?? null;
}

/** Vorschlag nach Verträglichkeit: zwei gute Einheiten auf der Stufe, keine Beschwerden. */
export function stageAdvice(stage, logs) {
  const recent = Object.keys(logs).sort().map(d => logs[d]).filter(l => l.stage === stage && l.feel);
  const last = recent.at(-1), index = STAGE_ORDER.indexOf(stage);
  if (last && (last.pain || last.feel === 'hard')) return index > 0 ? { to: STAGE_ORDER[index - 1], dir: 'down' } : { to: stage, dir: 'keep' };
  const two = recent.slice(-2);
  if (two.length === 2 && index < 2 && two.every(l => !l.pain && !l.reduced && l.feel !== 'hard')) return { to: STAGE_ORDER[index + 1], dir: 'up' };
  return null;
}
