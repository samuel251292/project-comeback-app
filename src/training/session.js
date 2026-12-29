// Ablauf einer Einheit. Zeitphasen rechnen mit echten Zeitdifferenzen, Wiederholungssätze warten auf die Bestätigung.
export const createSession = (date, unit, now) => begin({ date, unit, step: -1, end: now, paused: false, left: 0, startedAt: now, pausedAt: 0, pausedMs: 0, results: {} }, now);
export const currentStep = s => s.unit.steps[s.step] ?? null;
export const isFinished = s => s.step >= s.unit.steps.length;
export const isTimed = s => !!currentStep(s) && currentStep(s).t !== 'reps';
export const stepMs = s => (currentStep(s)?.sec ?? 0) * 1000;
export const remaining = (s, now) => Math.max(0, s.paused ? s.left : s.end - now);
export const nextWork = s => s.unit.steps.slice(s.step + 1).find(x => x.t !== 'rest') ?? null;

function begin(s, from) { const next = { ...s, step: s.step + 1 }; return { ...next, end: from + stepMs(next) }; }
const note = (s, step, value) => step?.slot && step.t !== 'rest' && step.side !== 'links' ? { ...s, results: { ...s.results, [step.ex]: [...(s.results[step.ex] ?? []), value] } } : s;

/** Holt alle inzwischen abgelaufenen Zeitphasen nach. Hält vor einem Wiederholungssatz an. */
export function catchUp(s, now) {
  let cur = s;
  while (!cur.paused && !isFinished(cur) && isTimed(cur) && now >= cur.end) cur = begin(note(cur, currentStep(cur), currentStep(cur).sec), cur.end);
  return cur;
}
export const pause = (s, now) => s.paused ? s : { ...s, paused: true, left: isTimed(s) ? remaining(s, now) : s.end - now, pausedAt: now };
export const resume = (s, now) => s.paused ? { ...s, paused: false, end: now + s.left, pausedMs: (s.pausedMs || 0) + (now - (s.pausedAt || now)) } : s;
/** Satz mit den geschafften Wiederholungen abschließen. */
export const completeSet = (s, now, reps) => { const r = resume(s, now); return begin(note(r, currentStep(r), reps), now); };
export const skip = (s, now) => begin(resume(s, now), now);
/** Restliche Sätze der aktuellen Übung auslassen. */
export function skipExercise(s, now) {
  const slot = currentStep(s)?.slot; let cur = skip(s, now);
  while (slot && !isFinished(cur) && (currentStep(cur).slot === slot || (currentStep(cur).t === 'rest' && nextWork(cur)?.slot === slot))) cur = begin(cur, now);
  return !isFinished(cur) && currentStep(cur).t === 'rest' ? begin(cur, now) : cur; // ohne Satz braucht es keine Pause
}
/** Tatsächlich aktive Minuten ohne Pausen. */
export const activeMinutes = (s, now) => Math.max(1, Math.round((now - s.startedAt - (s.pausedMs || 0) - (s.paused ? now - s.pausedAt : 0)) / 60000));

export function validSession(s) {
  return !!s && typeof s.date === 'string' && Array.isArray(s.unit?.steps) && s.unit.steps.length > 0 && s.unit.steps.length < 400
    && [s.step, s.end, s.startedAt].every(Number.isFinite) && s.step >= 0 && !!s.results && s.unit.steps.every(x => ['time', 'reps', 'rest'].includes(x.t) && (x.t === 'reps' || x.sec > 0));
}
