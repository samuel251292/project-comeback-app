// Baut aus Zielen, Geräten, Vorlieben und Schonzonen konkrete Einheiten.
// Grundlage: ACSM Position Stand 2026 (alle großen Muskelgruppen mindestens zweimal pro Woche, 2–3 Sätze je Übung).
import { EXERCISES, exerciseById } from '../data/exercises.js';
import { STAGES, STAGE_ORDER } from '../data/trainingProgram.js';

export const FOCUS = {
  mix: { title: 'Seil & Kraft', hard: true }, full: { title: 'Ganzkörperkraft', hard: true }, strengthA: { title: 'Kraft: Drücken & Beine', hard: true }, strengthB: { title: 'Kraft: Ziehen & Hüfte', hard: true },
  cardio: { title: 'Ausdauer', hard: true }, fight: { title: 'Kampfsport', hard: true }, mobility: { title: 'Beweglichkeit & Rumpf', hard: false }, short: { title: 'Kurzprogramm', hard: false }
};
const has = (list, ...keys) => keys.some(k => list.includes(k));

/** Reihenfolge der Einheiten. Wenige Tage: jedes Mal der ganze Körper. Viele Tage: aufgeteilt. */
export function rotation(profile) {
  const g = profile.goals.length ? profile.goals : ['general'], broad = has(g, 'comeback', 'general', 'fat');
  const strength = broad || g.includes('strength'), endurance = broad || g.includes('endurance'), fight = has(profile.sports, 'boxing', 'muaythai', 'bjj');
  if (profile.trainingGoal <= 3) {
    const base = strength && endurance ? 'mix' : strength ? 'full' : endurance ? 'cardio' : fight ? 'fight' : 'mobility';
    return [base, ...(fight && base !== 'fight' && profile.trainingGoal === 3 ? [base, 'fight'] : [])];
  }
  const list = [];
  if (strength) list.push('strengthA');
  if (endurance) list.push('cardio');
  if (strength) list.push('strengthB');
  if (fight) list.push('fight');
  if (g.includes('mobility') || !list.length) list.push('mobility');
  return list;
}

export const impactBlocked = p => !p.impactOk && has(p.spare, 'back', 'hip', 'knee');
/** Warum eine Übung gerade nicht passt, sonst null. */
export function blockedBy(ex, p) {
  if (ex.equip && !p.equipment.includes(ex.equip)) return 'equip';
  if (ex.stress.includes('impact') && impactBlocked(p)) return 'impact';
  return ex.stress.find(z => p.spare.includes(z)) ?? null;
}
export const fitting = (pattern, p) => EXERCISES.filter(e => e.pattern === pattern && !blockedBy(e, p));

function choose(slot, { profile, ladder, n, taken }) {
  const [pattern] = slot.split('-'), level = STAGE_ORDER.indexOf(profile.stage) + 1, own = exerciseById(ladder[slot]);
  if (own && own.pattern === pattern && !blockedBy(own, profile) && !taken.has(own.id)) return own;
  const all = fitting(pattern, profile).filter(e => !taken.has(e.id));
  const ok = all.filter(e => e.level <= level), pool = ok.length ? ok : all;
  if (['core', 'mobility'].includes(pattern)) { const base = pool.filter(e => e.level === 1); const l = base.length ? base : pool; return l.length ? l[(n + (+slot.split('-')[1] || 0)) % l.length] : null; }
  return [...pool].sort((a, b) => !!b.equip - !!a.equip || b.level - a.level)[0] ?? null;
}

/** Letztes Ergebnis einer Übung, neueste zuerst. */
export function exerciseHistory(id, logs) {
  return Object.keys(logs).sort().reverse().filter(d => logs[d].ex?.[id]?.length).map(d => ({ date: d, sets: logs[d].ex[id], feel: logs[d].feel, pain: logs[d].pain }));
}
/** Zielwert: kleine Schritte innerhalb der Spanne, nach harten Einheiten gleich bleiben. */
export function targetFor(ex, logs, hold = false) {
  const last = exerciseHistory(ex.id, logs)[0], step = ex.unit === 's' ? 5 : 1;
  if (!last) return ex.lo;
  const low = Math.min(...last.sets);
  return Math.max(ex.lo, Math.min(ex.hi, last.pain ? low - step : last.feel === 'hard' || hold ? low : low + step));
}
/** Schwerere Übung vorschlagen, wenn zweimal alle Sätze am oberen Ende lagen. */
export function harderOption(ex, profile, logs) {
  const two = exerciseHistory(ex.id, logs).slice(0, 2);
  if (two.length < 2 || two.some(h => h.pain || h.feel === 'hard' || Math.min(...h.sets) < ex.hi)) return null;
  return fitting(ex.pattern, profile).filter(e => e.level > ex.level).sort((a, b) => a.level - b.level)[0] ?? null;
}

const timed = (ex, sec, o = {}) => ({ t: 'time', ex, sec, ...o });
const restFor = sec => ({ t: 'rest', sec });
const stepSec = s => s.t === 'reps' ? s.goal * 3.5 * (s.uni ? 2 : 1) : s.sec;
export const unitMinutes = steps => Math.round(steps.reduce((a, s) => a + stepSec(s), 0) / 60);

function cardioExercise(p) {
  if (p.sports.includes('rope') && p.equipment.includes('rope') && !impactBlocked(p)) return 'jump-rope';
  if (!impactBlocked(p) && p.sports.length === 0) return 'heel-flicks';
  return has(p.sports, 'boxing', 'muaythai') ? 'jab-cross' : 'march';
}
const warmup = () => [timed('march', 120, { block: 'Aufwärmen' }), timed('torso-twists', 60, { block: 'Aufwärmen' }), timed('leg-swing-front-to-back', 60, { block: 'Aufwärmen' }), timed('march', 60, { block: 'Aufwärmen', note: 'Tempo etwas steigern, Schultern kreisen.' })];
function intervals(p, rounds) {
  const s = STAGES[p.stage], ex = cardioExercise(p);
  return Array.from({ length: rounds }, (_, i) => [timed(ex, s.jump, { block: 'Ausdauer', work: true, round: i + 1, rounds }), timed('march', s.walk, { block: 'Ausdauer', round: i + 1, rounds, easy: true })]).flat();
}
function strengthBlock(slots, sets, ctx) {
  const taken = new Set(), steps = [];
  for (const slot of slots) {
    const ex = choose(slot, { ...ctx, taken });
    if (!ex) continue;
    taken.add(ex.id);
    const goal = targetFor(ex, ctx.logs, ctx.hold);
    for (let i = 1; i <= sets; i++) {
      const o = { block: 'Kraft', slot, set: i, sets, uni: ex.uni, goal };
      if (ex.unit === 's' && ex.uni) steps.push(timed(ex.id, goal, { ...o, work: true, side: 'links' }), timed(ex.id, goal, { ...o, work: true, side: 'rechts', last: true }));
      else if (ex.unit === 's') steps.push(timed(ex.id, goal, { ...o, work: true, last: true }));
      else steps.push({ t: 'reps', ex: ex.id, ...o });
      steps.push(restFor(i === sets ? 60 : 75));
    }
  }
  return steps;
}
function stretch(count, ctx, sec = null) {
  const taken = new Set(), steps = [];
  for (let i = 0; i < count; i++) {
    const ex = choose('mobility-' + i, { ...ctx, ladder: {}, taken });
    if (!ex) break;
    taken.add(ex.id);
    const len = sec ?? (ex.unit === 's' ? ex.lo : 40);
    if (ex.uni) steps.push(timed(ex.id, len, { block: 'Beweglichkeit', side: 'links' }), timed(ex.id, len, { block: 'Beweglichkeit', side: 'rechts' }));
    else steps.push(timed(ex.id, len, { block: 'Beweglichkeit' }));
  }
  return steps;
}
const FIGHT_ROUNDS = { A: [4, 120], B: [5, 120], C: [6, 180] };
function fightBlock(p, n, reduced) {
  const level = STAGE_ORDER.indexOf(p.stage) + 1, drills = fitting('fight', p).filter(e => e.level <= level && (p.sports.includes(e.sport) || e.id === 'stance-footwork'));
  const [rounds, sec] = FIGHT_ROUNDS[p.stage], count = reduced ? Math.ceil(rounds / 2) : rounds;
  return Array.from({ length: count }, (_, i) => [timed(drills[i === 0 ? 0 : 1 + (n + i - 1) % Math.max(1, drills.length - 1)]?.id ?? 'stance-footwork', sec, { block: 'Runden', work: true, round: i + 1, rounds: count, calls: true }), restFor(60)]).flat();
}

/** @param n laufende Nummer der Einheit, sorgt für Abwechslung
 *  @param hold Zielwerte halten statt steigern (Ramadan) */
export function buildUnit({ profile: p, logs, ladder }, focus, n = 0, reduced = false, hold = false) {
  const ctx = { profile: p, logs, ladder, n, hold }, stage = STAGES[p.stage], level = STAGE_ORDER.indexOf(p.stage);
  const short = reduced || p.availableMin < 25, rounds = short ? Math.ceil(stage.rounds * 2 / 3) : stage.rounds;
  const sets = Math.max(1, Math.min(3, 2 + (level > 0 ? 1 : 0)) - (short ? 1 : 0)), odd = n % 2;
  let title = FOCUS[focus].title, steps;
  const rope = cardioExercise(p) === 'jump-rope';
  if (focus === 'short') {
    const taken = new Set(), pick = s => { const e = choose(s, { ...ctx, ladder: {}, taken }); if (e) taken.add(e.id); return e?.id ?? 'march'; };
    const circuit = ['squat', 'push', 'core-0', cardioExercise({ ...p, impactOk: false, spare: ['knee', ...p.spare] }), 'hinge', 'core-1'].map(s => exerciseById(s) ? s : pick(s));
    steps = [timed('march', 60, { block: 'Aufwärmen' }), ...circuit.flatMap((ex, i) => [timed(ex, 40, { block: 'Zirkel', work: true, round: i + 1, rounds: 6 }), restFor(20)]), ...stretch(1, ctx, 60).slice(0, 1)];
  } else {
    const cool = stretch(focus === 'mobility' ? 7 : 3, ctx, focus === 'mobility' ? null : 40);
    const slots = { mix: odd ? ['push', 'hinge', 'pull', 'core-1'] : ['push', 'squat', 'pull', 'core-0'], full: ['push', 'squat', 'pull', 'hinge', 'core'], strengthA: ['push', 'squat', 'push-2', 'squat-2', 'core-0'], strengthB: ['pull', 'hinge', 'pull-2', 'hinge-2', 'core-1'], cardio: ['core-0', 'core-1'], fight: ['core-0', 'core-1'], mobility: ['core-0', 'core-1'] }[focus];
    if (p.equipment.some(e => ['dumbbell', 'kettlebell'].includes(e)) && focus === 'strengthB') slots.push('carry');
    const main = focus === 'mix' ? intervals(p, rounds) : focus === 'cardio' ? intervals(p, rounds + (short ? 0 : 4)) : focus === 'fight' ? fightBlock(p, n, short) : [];
    const build = (sl, st) => [...(focus === 'mobility' ? warmup().slice(0, 1) : warmup()), ...main, ...strengthBlock(sl, st, ctx), ...cool];
    let sl = short ? slots.slice(0, -1) : [...slots], st = ['cardio', 'fight', 'mobility'].includes(focus) ? Math.min(2, sets) : sets;
    steps = build(sl, st);
    // An die verfügbare Zeit anpassen: erst Zusatzübungen, dann Sätze kürzen.
    while (unitMinutes(steps) > p.availableMin && (sl.length > 3 || st > 1)) { if (sl.length > 3) sl.pop(); else st--; steps = build(sl, st); }
    if (focus === 'mix' && !rope) title = 'Ausdauer & Kraft';
    if (focus === 'cardio' && rope) title = 'Seilspringen';
  }
  return { focus, title, stage: p.stage, reduced: short && focus !== 'short', minutes: unitMinutes(steps), rounds: steps.filter(s => s.work && s.round).length, steps };
}

/** Übersicht einer Einheit: jede Übung einmal, mit Sätzen und Ziel. */
export function unitSummary(unit) {
  const out = [];
  for (const s of unit.steps) {
    if (s.t === 'rest' || s.easy) continue;
    const hit = out.find(o => o.ex === s.ex && o.block === s.block);
    if (hit) { hit.count += s.side === 'rechts' ? 0 : 1; hit.sec += s.sec ?? 0; hit.even = hit.even && hit.one === s.sec; } else out.push({ ex: s.ex, block: s.block, slot: s.slot, t: s.t, sets: s.sets, goal: s.goal, sec: s.sec ?? 0, one: s.sec, even: true, count: 1, uni: s.uni || !!s.side });
  }
  return out;
}
