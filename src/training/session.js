// Intervalltimer. Rechnet mit echten Zeitdifferenzen, nicht mit gezählten Ticks.
import { WARMUP_SEC } from '../data/trainingProgram.js';

// Schritt 0 = Aufwärmen, ungerade = Seilspringen, gerade = Gehen
export const createSession = (date, unit, now) => ({ date, unit, step: 0, end: now + WARMUP_SEC * 1000, paused: false, left: 0, startedAt: now, pausedAt: 0, pausedMs: 0 });
export const stepMs = s => 1000 * (s.step === 0 ? WARMUP_SEC : s.step % 2 ? s.unit.jump : s.unit.walk);
export const totalSteps = s => s.unit.rounds * 2;
export const isFinished = s => s.step > totalSteps(s);
export const remaining = (s, now) => Math.max(0, s.paused ? s.left : s.end - now);

function advance(s) { const step = s.step + 1, next = { ...s, step }; return { ...next, end: s.end + stepMs(next) }; }
/** Holt alle inzwischen abgelaufenen Phasen nach. */
export function catchUp(s, now) {
  let cur = s;
  while (!cur.paused && !isFinished(cur) && now >= cur.end) cur = advance(cur);
  return cur;
}
export const pause = (s, now) => s.paused ? s : { ...s, paused: true, left: remaining(s, now), pausedAt: now };
export const resume = (s, now) => s.paused ? { ...s, paused: false, end: now + s.left, pausedMs: (s.pausedMs || 0) + (now - (s.pausedAt || now)) } : s;
export const skip = (s, now) => advance({ ...resume(s, now), end: now });
/** Tatsächlich aktive Minuten ohne Pausen. */
export const activeMinutes = (s, now) => Math.max(1, Math.round((now - s.startedAt - (s.pausedMs || 0) - (s.paused ? now - s.pausedAt : 0)) / 60000));

export function validSession(s) {
  return !!s && typeof s.date === 'string' && s.unit && [s.step, s.end, s.unit.rounds, s.unit.jump, s.unit.walk].every(Number.isFinite) && s.step >= 0 && s.unit.rounds > 0 && s.unit.rounds < 60;
}
