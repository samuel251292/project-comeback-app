// Setzt alle Planer zu einem Tagesplan zusammen. Reine Funktion des Zustands: gleicher Zustand, gleicher Plan.
import { addDays, at, daysBetween, localParts, startOfWeek, MIN } from '../core/time.js';
import { createEventIndex, isAbsence, resolveEvent } from './events.js';
import { planSleep, isNightShift, isVeryEarly } from './sleepPlanner.js';
import { createTrainingPlanner, shortSlot, trainingSlot } from './trainingPlanner.js';
import { planMeals, mealChoice } from './nutritionPlanner.js';
import { assess } from './recoveryPlanner.js';
import { findConflicts } from './conflictResolver.js';
import { buildUnit } from './programPlanner.js';
import { prayersFor } from './prayerPlanner.js';
import { fastTimes, fastingMeals, fastingSlot, gentleFocus, inRamadan, tarawih } from './ramadanPlanner.js';
import { recipeById } from '../data/recipes.js';

const ORDER = { workend: 0, home: 1, sleep: 2, wake: 3, prep: 4, ride: 5, work: 6 };

export function createPlanner(state) {
  const { profile } = state, tz = profile.timezone;
  const memo = fn => { const m = new Map(); return k => m.has(k) ? m.get(k) : (m.set(k, fn(k)), m.get(k)); };
  const eventsOn = createEventIndex(state.events);

  /** Dienste und Termine mit Uhrzeit. Urlaub, Krankheit und freie Tage setzen Dienste an diesem Tag aus. */
  const commitments = memo(date => {
    const events = eventsOn(date), absent = events.some(isAbsence);
    return events.filter(e => !isAbsence(e) && !(absent && e.type !== 'appointment'))
      .map(e => resolveEvent(e, date, state.locations, profile)).sort((a, b) => a.startMs - b.startMs);
  });
  const allPrayers = memo(date => prayersFor(date, profile, state.mosque, true));
  const prayers = memo(date => [...(profile.prayer.on ? allPrayers(date) : []), ...tarawih(date, profile, inRamadan(addDays(date, 1), profile) ? allPrayers(date) : [])]);
  /** Fastenzeiten des Tages oder null. */
  const fastFor = memo(date => inRamadan(date, profile) ? fastTimes(date, profile, allPrayers(date)) : null);
  /** Selbst verschobenes Aufstehen gilt für den ganzen Tag: Frühstück, Training und Wecker richten sich danach. */
  const sleepFor = memo(date => {
    const s = planSleep(date, { profile, commitments, checkins: state.checkins, fast: fastFor }), t = state.tasks[date]?.wake;
    const wake = t?.pinned && t.time ? at(date, t.time, tz) : 0;
    if (wake <= s.bed) return s;
    const pause = s.pause && wake > s.pause.to ? s.pause : null, planned = Math.round((wake - s.bed) / MIN) - (pause ? (pause.to - pause.from) / MIN : 0);
    return { ...s, wake, pause, planned, missing: Math.max(0, s.need - planned) };
  });
  const training = createTrainingPlanner({ profile, logs: state.logs, commitments, eventsOn });
  const outcomeOn = date => assess(state.checkins[date]);
  /** Die Einheit eines Tages. Sie wird nur gebaut, wenn sie gebraucht wird. */
  const unitFor = memo(date => {
    if (fastFor(date)) return fastPlan(date).unit;
    const p = training.pick(date) ?? { focus: 'mobility', n: 0 }; return buildUnit(state, p.focus, p.n, outcomeOn(date) === 'reduced', inRamadan(date, profile));
  });
  /** Fastentag: in der ersten Woche und vor Iftar reduziert, Zielwerte bleiben gleich. */
  const fastPlan = memo(date => {
    const fast = fastFor(date), p = training.pick(date) ?? { focus: 'mobility', n: 0 }, low = outcomeOn(date) === 'reduced';
    const make = mode => {
      const unit = buildUnit(state, mode === 'before' ? gentleFocus(p.focus) : p.focus, p.n, low || mode === 'before' || fast.day <= 7, true);
      return { mode, unit, slot: training.pick(date) ? fastingSlot(mode, fast, { wake: sleepFor(date).wake, bed: sleepFor(addDays(date, 1)).bed, commitments: [...commitments(date), ...commitments(addDays(date, 1))], prayers: prayers(date), minutes: unit.minutes }) : null };
    };
    const first = make(profile.ramadan.training), second = first.slot ? null : make(first.mode === 'after' ? 'before' : 'after');
    return second?.slot ? second : first;
  });
  const shortUnit = memo(date => buildUnit(state, 'short', daysBetween('2027-01-01', date) & 1023));
  const slotFor = memo(date => fastFor(date) ? fastPlan(date).slot : training.pick(date)
    ? trainingSlot(date, { profile, wake: sleepFor(date).wake, bed: sleepFor(addDays(date, 1)).bed, commitments: commitments(date), prayers: prayers(date), minutes: unitFor(date).minutes }) : null);
  const shortFor = memo(date => {
    if (slotFor(date) || !['regular', 'reduced', null].includes(outcomeOn(date))) return null;
    const s = shortSlot({ profile, sleep: sleepFor(date), bed: sleepFor(addDays(date, 1)).bed, commitments: commitments(date) });
    return fastFor(date) && s < fastFor(date).iftar + 60 * MIN ? null : s;
  });

  function trainingItem(date, ms) {
    const outcome = outcomeOn(date) ?? 'regular', unit = unitFor(date);
    if (outcome === 'light') return { id: 'walk', kind: 'walk', ms, title: 'Spaziergang', sub: 'Locker statt Training', duration: 20 };
    if (outcome === 'recovery') return { id: 'recovery', kind: 'recovery', ms, title: 'Regeneration', sub: 'Training entfällt heute', duration: 20 };
    if (outcome === 'suspend') return { id: 'recovery', kind: 'recovery', ms, title: 'Training ausgesetzt', sub: 'Beschwerden abklären lassen' };
    return { id: 'training', kind: 'training', ms, title: unit.title, sub: `Stufe ${unit.stage}${unit.reduced ? ' · reduziert' : ''}`, duration: unit.minutes };
  }

  /** Alles, was Tag `date` beiträgt. Einzelne Punkte können auf den Vor- oder Folgetag fallen. */
  const contributions = memo(date => {
    const items = [], add = i => items.push({ base: date, ...i });
    const sleep = sleepFor(date), next = sleepFor(addDays(date, 1)), today = commitments(date), slot = slotFor(date);
    add({ id: 'sleep@' + date, kind: 'sleep', ms: sleep.bed, title: 'Schlafbeginn', duration: sleep.planned, sub: sleep.reason });
    add({ id: 'wake', kind: 'wake', ms: sleep.wake, title: 'Aufstehen' });
    for (const c of today) {
      const name = c.event.title || 'Termin', sub = c.location;
      if (c.travelTo + c.buffer) add({ id: 'ride:' + c.key, kind: 'ride', ms: c.departure, title: 'Abfahrt', sub: c.work ? sub : name, duration: c.travelTo + c.buffer });
      add({ id: 'work:' + c.key, kind: c.work ? 'work' : 'appointment', ms: c.startMs, title: c.work ? 'Dienstbeginn' : name, sub: c.work ? [name, sub].filter(Boolean).join(' · ') : sub, duration: c.minutes });
      if (c.work) add({ id: 'workend:' + c.key, kind: 'workend', ms: c.endMs, title: 'Dienstende', sub: name });
      if (c.travelHome) add({ id: 'home:' + c.key, kind: 'home', ms: c.arrival, title: 'Ankunft zu Hause' });
    }
    if (slot) add(trainingItem(date, slot));
    if (shortFor(date)) add({ id: 'short', kind: 'short', ms: shortFor(date), title: 'Kurzprogramm', sub: 'Freiwillig', duration: 8 });
    for (const p of prayers(date)) add({ id: p.id, kind: 'prayer', ms: p.ms, title: p.title, sub: p.sub, duration: p.duration });
    const fast = fastFor(date);
    const meals = fast ? fastingMeals(fast, { tz, bed: next.bed, commitments: [...commitments(addDays(date, -1)), ...today], prayers: prayers(date), trainingEnd: slot && slot > fast.iftar ? slot + unitFor(date).minutes * MIN : null }) : planMeals(date, { profile, sleep, nextSleep: next, commitments: today, trainingAt: slot, trainingLen: Math.max(45, slot ? unitFor(date).minutes + 10 : 0) });
    for (const m of meals) {
      const recipe = recipeById(mealChoice(state, date, m.kind, m.togo).recipe);
      add({ id: m.kind, kind: 'meal', meal: m.kind, ms: m.ms, title: m.title, togo: m.togo, sub: [m.note, recipe?.name, m.togo && 'für unterwegs'].filter(Boolean).join(' · ') });
    }
    if (profile.restStart && profile.restEnd) {
      const s = at(date, profile.restStart, tz), e = at(date, profile.restEnd, tz);
      if (e > s && s >= sleep.wake && e <= next.bed && today.every(c => e <= c.leave || s >= c.arrival))
        add({ id: 'quiet', kind: 'recovery', ms: s, title: 'Ruhephase', duration: (e - s) / MIN });
    }
    // Vor einem sehr frühen Dienst am Vorabend vorbereiten.
    if (commitments(addDays(date, 1)).some(c => isVeryEarly(c, tz))) {
      const dinner = meals.find(m => m.kind === 'dinner');
      const ms = Math.min((dinner?.ms ?? next.bed - 45 * MIN) + 15 * MIN, next.bed - 15 * MIN);
      if (ms > sleep.wake && !today.some(c => ms > c.departure && ms < c.arrival))
        add({ id: 'prep', kind: 'prep', ms, title: 'Morgen vorbereiten', sub: 'Essen und Smoothie-Zutaten', duration: 15 });
    }
    return items;
  });

  function overlay(date, items) {
    const records = state.tasks[date] ?? {};
    const list = items.map(i => ({ ...i }));
    for (const [id, r] of Object.entries(records)) {
      let item = list.find(i => i.id === id);
      if (!item && (r.status === 'done' || r.pinned)) {
        item = { id, kind: r.kind, meal: r.meal, title: r.title, sub: r.sub ?? '', base: date };
        list.push(item);
        if (r.pinned && r.status !== 'done' && !isSleep(id)) item.orphan = true;
      }
      if (!item) continue;
      item.status = r.status ?? null;
      if (r.time && (r.status === 'done' || r.pinned)) {
        item.planned = item.ms ? localParts(item.ms, tz).time : null;
        item.ms = at(date, r.time, tz);
        item.pinned = !!r.pinned;
      }
    }
    // Abgeschlossenes Training steht für die Einheit des Tages.
    const trained = list.some(i => i.id === 'training' && i.status === 'done');
    const kept = list.filter(i => i.status !== 'moved' && !(trained && ['walk', 'recovery'].includes(i.id)));
    return kept.map(i => ({ ...i, date, time: localParts(i.ms, tz).time }))
      .sort((a, b) => a.ms - b.ms || (ORDER[a.kind] ?? 9) - (ORDER[b.kind] ?? 9));
  }

  const basePlan = memo(date => [-1, 0, 1].flatMap(n => contributions(addDays(date, n)))
    .filter(i => localParts(i.ms, tz).date === date)
    .map(i => i.base === date || i.id.includes(':') || i.id.startsWith('sleep@') ? i : { ...i, id: i.id + '@' + i.base }));

  const dayPlan = memo(date => {
    const frozen = state.history[date];
    return overlay(date, frozen ? frozen.map(i => ({ ...i, base: date, ms: at(date, i.time, tz) })) : basePlan(date));
  });

  /** Überblick für Kalender und Kennzahlen. */
  const dayInfo = memo(date => {
    const events = eventsOn(date), work = commitments(date).filter(c => c.work), absence = events.find(isAbsence);
    const frozen = state.history[date];
    const trained = !!state.logs[date] && !state.logs[date].short;
    const isTraining = trained || (frozen ? frozen.some(i => i.kind === 'training') : !!slotFor(date));
    const outcome = assess(state.checkins[date]);
    const blocked = ['light', 'recovery', 'suspend'].includes(outcome);
    const afterNight = commitments(addDays(date, -1)).some(c => isNightShift(c, tz));
    return {
      date, work, absence, events, appointments: commitments(date).filter(c => !c.work),
      training: isTraining && (!blocked || trained), trained, outcome, afterNight,
      rest: afterNight || absence?.type === 'sick' || ['recovery', 'suspend'].includes(outcome),
      get unit() { return unitFor(date); }, short: !!shortFor(date) || !!state.logs[date]?.short
    };
  });

  /** Die Nacht vor dem Aufstehen, so wie sie jetzt im Tagesplan steht, samt verschobenem Schlafbeginn. */
  const night = date => {
    const s = sleepFor(date), i = [date, addDays(date, -1)].flatMap(dayPlan).find(x => x.id === 'sleep@' + date && x.pinned);
    return i ? { ...s, bed: i.ms, planned: Math.max(0, Math.round((s.wake - i.ms) / MIN)) } : s;
  };

  return {
    night, state, tz, eventsOn, commitments, sleepFor, dayPlan, dayInfo, unitFor, shortUnit, prayers, fastFor, fastMode: date => fastFor(date) ? fastPlan(date).mode : null,
    conflicts: (from, to) => findConflicts(from, to, { profile, commitments, sleepFor }).concat(pinnedConflicts(from, to)),
    comebackDay: date => profile.comebackStart ? daysBetween(profile.comebackStart, date) + 1 : null,
    nextTraining(after) {
      for (let i = 1; i <= 42; i++) { const d = addDays(after, i), info = dayInfo(d); if (info.training && !info.trained) return d; }
      return null;
    }
  };

  /** Selbst fixierte Zeiten bleiben stehen. Kollidieren sie, wird das gemeldet statt still verschoben. */
  function pinnedConflicts(from, to) {
    const out = [];
    for (let d = from; d <= to; d = addDays(d, 1)) {
      if (!state.tasks[d]) continue;
      for (const i of dayPlan(d).filter(x => x.pinned && x.status !== 'done' && x.status !== 'skipped')) {
        const hit = [addDays(d, -1), d].flatMap(commitments).find(c => i.ms >= c.departure && i.ms < c.arrival);
        const s = [d, addDays(d, 1)].map(sleepFor).find(x => !['sleep', 'wake'].includes(i.kind) && i.ms >= x.bed && i.ms < x.wake);
        if (hit || s) out.push({ level: 'warn', date: d, pinned: i.id, title: 'Fixierte Zeit kollidiert', text: `${i.title} hast du auf ${i.time} Uhr fixiert. Das fällt in ${hit ? `„${hit.event.title}“ samt Fahrt` : 'deine Schlafzeit'}. Die Zeit bleibt stehen, bis du sie änderst.` });
      }
    }
    return out;
  }
}

/** Schlafbeginn: Die Kennung trägt den Tag des Aufstehens, deshalb bleibt sie auch über Mitternacht dieselbe. */
const isSleep = id => id.startsWith('sleep@');
/**
 * Schlafbeginn verschieben. Der Tag richtet sich nach der geplanten Nacht: Es gilt die Uhrzeit, die zwischen
 * 10 Stunden vor und 14 Stunden nach dem geplanten Schlafbeginn liegt. So landet 00:30 am Folgetag und 23:30 am Vorabend,
 * egal wo der Eintrag gerade steht. Mit `on` steht der Tag fest.
 */
export function moveSleep(planner, item, time, extra = {}, on = null) {
  const { state, tz } = planner, days = [-1, 0, 1].map(n => addDays(item.date, n));
  const bed = planner.sleepFor(item.id.slice(6)).bed, first = localParts(bed, tz).date;
  const date = on ?? [-1, 0, 1].map(n => addDays(first, n)).find(d => inNight(at(d, time, tz), bed)) ?? item.date;
  const base = { status: null, pinned: true, time, title: item.title, sub: item.sub ?? '', kind: 'sleep', ...extra }, tasks = { ...state.tasks };
  for (const d of new Set([...days, first, date])) {
    const day = { ...tasks[d] }; delete day[item.id];
    if (d === date) day[item.id] = base; else if (state.tasks[d]?.[item.id] || planner.dayPlan(d).some(i => i.id === item.id)) day[item.id] = { ...base, status: 'moved', pinned: false };
    tasks[d] = day;
  }
  return { tasks, date };
}
const inNight = (ms, bed) => ms >= bed - 600 * MIN && ms < bed + 840 * MIN;
/** Ältere Versionen haben 00:30 an den Anfang des alten Tages gesetzt. Solche offenen Einträge wandern in die richtige Nacht. */
export function healSleep(planner, now) {
  const { date } = localParts(now, planner.tz);
  for (const d of [addDays(date, -1), date, addDays(date, 1)]) {
    const i = planner.dayPlan(d).find(x => isSleep(x.id) && x.pinned && !x.status && !inNight(x.ms, planner.sleepFor(x.id.slice(6)).bed));
    if (i) return moveSleep(planner, i, i.time).tasks;
  }
  return null;
}
/** Alle Einträge zu diesem Schlaf entfernen, es gilt wieder die geplante Zeit. */
export function resetSleep(planner, item) {
  const { state } = planner, tasks = { ...state.tasks };
  for (const d of [-1, 0, 1].map(n => addDays(item.date, n))) if (tasks[d]?.[item.id]) { tasks[d] = { ...tasks[d] }; delete tasks[d][item.id]; }
  return tasks;
}
/** Offener Schlafbeginn vom Vorabend, solange die Nacht noch läuft. */
export function lateSleep(planner, now) {
  const { date } = localParts(now, planner.tz);
  return planner.dayPlan(addDays(date, -1)).find(i => isSleep(i.id) && !i.status && i.ms <= now && planner.sleepFor(i.id.slice(6)).wake > now) ?? null;
}

/** Nächste offene Aufgabe ab jetzt, auch über Mitternacht. */
export function nextAction(planner, now) {
  const { date } = localParts(now, planner.tz);
  for (let n = 0; n < 3; n++) {
    const d = addDays(date, n);
    const hit = planner.dayPlan(d).find(i => !i.status && i.ms >= now - (i.kind === 'training' ? 120 : 45) * MIN
      && !(i.kind === 'sleep' && i.ms < now - 45 * MIN));
    if (hit) return hit;
  }
  return null;
}

/** Vergangene Tage festschreiben, damit spätere Änderungen die Historie nicht umschreiben. */
export function freezeHistory(state, today, limit = 120) {
  const start = state.profile.comebackStart;
  if (!start || start >= today) return state;
  const planner = createPlanner(state), history = { ...state.history };
  for (let d = addDays(today, -1), n = 0; d >= start && n < limit; d = addDays(d, -1), n++) {
    if (history[d]) continue;
    history[d] = planner.dayPlan(d).filter(i => !i.orphan)
      .map(({ id, kind, meal, title, sub, duration, planned, time, togo }) => ({ id, kind, meal, title, sub, duration, togo, time: planned ?? time }));
  }
  return { ...state, history };
}

/** Kennzahlen: Pausen durch Dienst, Krankheit oder Erholung unterbrechen die Serie nicht. */
export function progress(planner, today) {
  const { state } = planner, all = Object.keys(state.logs).sort(), days = all.filter(d => !state.logs[d].short);
  const week = startOfWeek(today);
  let streak = 0;
  for (let d = today, n = 0; n < 365 && (state.profile.trainingStart ? d >= state.profile.trainingStart : n < 60); d = addDays(d, -1), n++) {
    if (state.logs[d] && !state.logs[d].short) streak++;
    else if (d < today && planner.dayInfo(d).training && !state.checkins[d]) break;
  }
  const weeks = Array.from({ length: 6 }, (_, i) => {
    const from = addDays(week, (i - 5) * 7);
    return { from, count: days.filter(d => d >= from && d < addDays(from, 7)).length };
  });
  return { total: days.length, minutes: all.reduce((s, d) => s + (state.logs[d].minutes ?? 0), 0), streak, weeks, thisWeek: weeks[5].count, goal: state.profile.trainingGoal };
}
