// Was der Coach wann sagt. Reine Funktionen: gleiche Phase, gleicher Text. Die Stimme selbst steckt in voice.js.
import { currentStep, isFinished, isTimed, nextWork, remaining, stepMs } from './session.js';
import { exerciseById } from '../data/exercises.js';

export const TEMPO = { slow: 4500, normal: 3500, fast: 2500 };
const LEAD = 3000, SWITCH = 5000;
/** Grobe Sprechdauer, damit ein Hinweis nicht in die nächste wichtige Ansage läuft. */
export const speechMs = text => 500 + text.length * 75;
/** Zeit seit Beginn der Phase, Pausen zählen nicht mit. */
export const elapsedMs = (s, now) => isTimed(s) ? stepMs(s) - remaining(s, now) : s.paused ? -s.left : now - s.end;

const spokenAmount = st => st.t === 'reps' ? `${st.goal} Wiederholungen${st.uni ? ' je Seite' : ''}` : st.sec >= 60 && st.sec % 60 === 0 ? (st.sec === 60 ? 'eine Minute' : `${st.sec / 60} Minuten`) : `${st.sec} Sekunden`;
const intro = st => `${exerciseById(st.ex).name}${st.side ? ', ' + st.side : ''}. ${spokenAmount(st)}.`;
const spoken = call => call.replace(/ – /g, ', ');

/** Alle Ansagen einer Phase: [{ at, text, kind }]. kind 'count' darf entfallen, 'say' wird kurz nachgeholt. */
export function stepCues(s, { tips = true, tempo = 'normal' } = {}) {
  const st = currentStep(s), prev = s.unit.steps[s.step - 1], next = nextWork(s), out = [];
  if (!st) return out;
  const say = (at, text) => out.push({ at, text, kind: 'say' }), count = (at, n) => out.push({ at, text: String(n), kind: 'count' });
  const announced = prev?.t === 'rest';
  if (st.t === 'reps') {
    const beat = TEMPO[tempo] ?? TEMPO.normal, half = LEAD + st.goal * beat, ex = exerciseById(st.ex);
    say(0, announced ? 'Mach dich bereit.' : intro(st));
    for (let i = 1; i <= st.goal; i++) count(LEAD + i * beat, i);
    if (st.uni) { say(half + 900, 'Seite wechseln.'); for (let i = 1; i <= st.goal; i++) count(half + SWITCH + i * beat, i); }
    const end = st.uni ? half + SWITCH + st.goal * beat : half;
    if (tips && ex.tips.length && st.goal > 4) say(LEAD + 2 * beat + 700, ex.tips[(st.set - 1) % ex.tips.length]);
    say(end + 900, 'Satz geschafft.');
    return out.sort((a, b) => a.at - b.at);
  }
  const ms = st.sec * 1000;
  if (st.t === 'rest') {
    say(0, next ? `Pause. ${next.set > 1 && next.side !== 'rechts' && prev?.ex === next.ex ? `Satz ${next.set} von ${next.sets}: ` : 'Als Nächstes: '}${intro(next)}` : 'Pause.');
  } else {
    const ex = exerciseById(st.ex), hold = st.block === 'Kraft', tip = st.note ?? ex.tips[(st.set ?? st.round ?? 1) % Math.max(1, ex.tips.length)];
    say(0, announced ? `Los${st.side ? ', ' + st.side : ''}!` : intro(st));
    if (hold) for (let i = 1; i < st.sec - (st.sec > 20 ? 10 : 0); i++) count(i * 1000, i);
    if (st.calls) { for (let i = 1; i * 10 < st.sec - 10; i++) say(i * 10000 + 200, spoken(ex.calls[i % ex.calls.length])); }
    else {
      const tipAt = announced ? 4000 : 7000, limit = st.sec >= 90 ? ms / 2 : st.sec > 20 ? ms - 10000 : ms - 3000;
      if (tips && tip && tipAt + speechMs(tip) < limit) say(tipAt, tip);
      if (st.sec >= 90) say(ms / 2, 'Halbzeit.');
    }
  }
  if (st.sec > 20) say(ms - 10000, 'Noch 10 Sekunden.');
  if (st.t === 'time' && st.block === 'Kraft' && st.sec > 20) for (let i = 9; i > 3; i--) count(ms - i * 1000, i);
  if (st.sec > 20 || st.block !== 'Kraft') for (let i = 3; i; i--) count(ms - i * 1000, i);
  return out.sort((a, b) => a.at - b.at);
}
/** Mitgezählte Wiederholung für die Anzeige: { n, side } oder null. Zählt auch weiter, während der Coach spricht. */
export function repCount(s, now, tempo = 'normal') {
  const st = currentStep(s);
  if (st?.t !== 'reps') return null;
  const beat = TEMPO[tempo] ?? TEMPO.normal, t = elapsedMs(s, now) - LEAD, one = st.goal * beat;
  if (t < 0) return { n: 0, side: 1 };
  if (!st.uni || t < one + SWITCH / 2) return { n: Math.min(st.goal, Math.floor(t / beat)), side: 1 };
  return { n: Math.max(0, Math.min(st.goal, Math.floor((t - one - SWITCH) / beat))), side: 2 };
}

/** Bringt Ansagen und Stimme zusammen. voice = { say(text), busy(), stop() } */
export function createCoach(voice) {
  let key = '', last = -1, cues = [], waiting = null;
  return {
    tick(s, now, options) {
      if (!s || s.paused || isFinished(s)) return;
      const k = `${s.startedAt}:${s.step}`, t = elapsedMs(s, now);
      if (k !== key) { voice.stop(); key = k; waiting = null; cues = stepCues(s, options); last = t > 2000 ? t : -1; }
      const due = cues.filter(c => c.at > last && c.at <= t);
      last = Math.max(last, t);
      for (const c of due) if (c.kind === 'say') waiting = c;
      if (waiting && t - waiting.at > 4000) waiting = null;
      if (voice.busy()) return; // die Zeit läuft weiter, übersprochene Zahlen entfallen
      if (waiting) { voice.say(waiting.text); waiting = null; return; }
      const c = due.filter(x => x.kind === 'count').at(-1);
      if (c && t - c.at < 700) voice.say(c.text);
    },
    say(text) { voice.stop(); waiting = null; voice.say(text); },
    stop() { voice.stop(); waiting = null; },
    reset() { voice.stop(); key = ''; waiting = null; }
  };
}
