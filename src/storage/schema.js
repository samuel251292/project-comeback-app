// Prüft gespeicherte oder importierte Daten. Ungültige Einträge werden verworfen und gemeldet.
import { SCHEMA_VERSION, EVENT_TYPES, GOALS, REMINDER_TYPES, emptyState } from '../data/defaults.js';
import { COMPLAINTS } from '../planning/recoveryPlanner.js';
import { TEMPO } from '../training/coach.js';
import { STAGES } from '../data/trainingProgram.js';
import { INTOLERANCES, recipeById } from '../data/recipes.js';
import { EQUIPMENT, SPORTS, ZONES, exerciseById } from '../data/exercises.js';
import { FOCUS } from '../planning/programPlanner.js';
import { CITIES, PRAYER_METHODS } from '../planning/prayerPlanner.js';
import { cleanMosque } from '../integrations/masjidbox.js';
import { daysBetween, isDate, isTime, isZone } from '../core/time.js';

const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const text = (v, max = 200) => typeof v === 'string' ? v.slice(0, max) : '';
const num = (v, min, max, fallback = null) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : fallback;
const time = (v, fallback = '') => isTime(v) ? v : fallback;
const list = v => Array.isArray(v) ? v : [];
const safeId = v => /^[\w-]{1,80}$/.test(v ?? '');
const safeTaskId = v => /^[\w@:-]{1,140}$/.test(v);

export function cleanRepeat(r) {
  if (!isObj(r) || !['days', 'weeks'].includes(r.unit)) return null;
  const every = num(r.every, 1, 365);
  return every ? { unit: r.unit, every: Math.round(every), until: isDate(r.until) ? r.until : '', except: list(r.except).filter(isDate) } : null;
}
export function cleanEvent(e) {
  if (!isObj(e) || !safeId(e.id) || !isDate(e.date) || !EVENT_TYPES[e.type]) return null;
  const absence = EVENT_TYPES[e.type].absence;
  if (!absence && !(isTime(e.officialStart) && isTime(e.officialEnd))) return null;
  return {
    id: e.id, date: e.date, type: e.type, title: text(e.title, 80) || EVENT_TYPES[e.type].label,
    locationId: safeId(e.locationId) ? e.locationId : '',
    officialStart: time(e.officialStart), officialEnd: time(e.officialEnd), actualStart: time(e.actualStart), actualEnd: time(e.actualEnd),
    travelTo: num(e.travelTo, 0, 600), travelHome: num(e.travelHome, 0, 600), prep: num(e.prep, 0, 240),
    notes: text(e.notes, 1000), repeat: cleanRepeat(e.repeat), createdAt: text(e.createdAt, 40), updatedAt: text(e.updatedAt, 40)
  };
}
export function cleanLocation(l) {
  if (!isObj(l) || !safeId(l.id) || !text(l.name).trim()) return null;
  return {
    id: l.id, name: text(l.name, 80), address: text(l.address, 200), travelTo: num(l.travelTo, 0, 600), travelHome: num(l.travelHome, 0, 600),
    buffer: num(l.buffer, 0, 240, 0), officialStart: time(l.officialStart), officialEnd: time(l.officialEnd),
    actualStart: time(l.actualStart), actualEnd: time(l.actualEnd), notes: text(l.notes, 1000)
  };
}
function cleanRamadan(r) {
  const o = isObj(r) ? r : {}, ok = isDate(o.start) && isDate(o.end) && o.end >= o.start && daysBetween(o.start, o.end) <= 31;
  return { on: !!o.on && ok, start: ok ? o.start : '', end: ok ? o.end : '', training: o.training === 'before' ? 'before' : 'after', tarawih: !!o.tarawih, skip: list(o.skip).filter(isDate).slice(-40), hint: isDate(o.hint) ? o.hint : '' };
}
export function cleanProfile(p = {}) {
  const d = emptyState().profile, diet = isObj(p.diet) ? p.diet : {}, pray = isObj(p.prayer) ? p.prayer : {};
  const pick = (v, known, fallback) => Array.isArray(v) ? v.filter(k => known[k]) : fallback, shift = k => num(pray[k], -60, 60, 0);
  return {
    ...d, name: text(p.name, 40), birthDate: isDate(p.birthDate) ? p.birthDate : '',
    heightCm: num(p.heightCm, 80, 250), weightKg: num(p.weightKg, 25, 400), waistCm: num(p.waistCm, 30, 250),
    goals: list(p.goals).filter(g => GOALS[g]), fitness: ['restart', 'basic', 'fit'].includes(p.fitness) ? p.fitness : d.fitness,
    comebackStart: isDate(p.comebackStart) ? p.comebackStart : '', trainingStart: isDate(p.trainingStart) ? p.trainingStart : '',
    trainingGoal: num(p.trainingGoal, 1, 7, d.trainingGoal), stage: STAGES[p.stage] ? p.stage : 'A', availableMin: num(p.availableMin, 10, 240, d.availableMin),
    sports: pick(p.sports, SPORTS, d.sports), equipment: pick(p.equipment, EQUIPMENT, d.equipment), spare: pick(p.spare, ZONES, []), impactOk: !!p.impactOk, shortUnits: !!p.shortUnits,
    prayer: { on: !!pray.on, city: CITIES[pray.city] ? pray.city : 'wien', lat: num(pray.lat, -65, 65), lon: num(pray.lon, -180, 180), method: PRAYER_METHODS[pray.method] ? pray.method : d.prayer.method, madhab: pray.madhab === 'hanafi' ? 'hanafi' : 'shafi', fajr: shift('fajr'), dhuhr: shift('dhuhr'), asr: shift('asr'), maghrib: shift('maghrib'), isha: shift('isha') },
    workStyle: p.workStyle === 'regular' ? 'regular' : 'shift', timezone: typeof p.timezone === 'string' && isZone(p.timezone) ? p.timezone : d.timezone,
    travelMin: num(p.travelMin, 0, 600, d.travelMin), prepMin: num(p.prepMin, 0, 240, d.prepMin), sleepMin: num(p.sleepMin, 240, 720, d.sleepMin),
    wakeTime: time(p.wakeTime, d.wakeTime), wakeBeforeNight: time(p.wakeBeforeNight, d.wakeBeforeNight), windDownMin: num(p.windDownMin, 0, 180, d.windDownMin),
    restStart: time(p.restStart), restEnd: time(p.restEnd),
    diet: {
      halal: !!diet.halal, vegetarian: !!diet.vegetarian, vegan: !!diet.vegan,
      intolerances: list(diet.intolerances).filter(i => INTOLERANCES[i]), exclude: list(diet.exclude).map(x => text(x, 40).trim()).filter(Boolean).slice(0, 30)
    },
    hydration: !!p.hydration, hydrationGoal: num(p.hydrationGoal, 1, 30, d.hydrationGoal), sound: p.sound !== false,
    ramadan: cleanRamadan(p.ramadan),
    coach: { on: p.coach?.on !== false, tips: p.coach?.tips !== false, tempo: TEMPO[p.coach?.tempo] ? p.coach.tempo : 'normal', voice: text(p.coach?.voice) }
  };
}
const byDate = (src, fn, drop) => {
  const out = {};
  for (const [date, v] of Object.entries(isObj(src) ? src : {})) {
    const ok = isDate(date) ? fn(v) : null;
    if (ok === null || ok === undefined) drop(); else out[date] = ok;
  }
  return out;
};
const cleanCheck = c => isObj(c) && num(c.sleepMin, 0, 1440) !== null ? {
  sleepMin: c.sleepMin, quality: num(c.quality, 1, 5, 3), energy: num(c.energy, 1, 5, 3), body: num(c.body, 1, 5, 3),
  complaints: list(c.complaints).filter(x => COMPLAINTS[x])
} : null;
const cleanTask = t => isObj(t) && ['done', 'skipped', 'moved', null, undefined].includes(t.status) ? {
  status: t.status ?? null, pinned: !!t.pinned, time: time(t.time), title: text(t.title, 120), sub: text(t.sub, 160), kind: text(t.kind, 20), meal: text(t.meal, 20) || undefined
} : null;
const cleanTasks = v => isObj(v) ? Object.fromEntries(Object.entries(v).filter(([k]) => safeTaskId(k)).map(([k, t]) => [k, cleanTask(t)]).filter(([, t]) => t)) : null;
const cleanLog = l => isObj(l) ? {
  stage: STAGES[l.stage] ? l.stage : 'A', reduced: !!l.reduced, minutes: num(l.minutes, 0, 600, 25),
  rounds: num(l.rounds, 0, 60, 0), feel: ['easy', 'ok', 'hard'].includes(l.feel) ? l.feel : null, pain: !!l.pain,
  focus: FOCUS[l.focus] ? l.focus : 'mix', short: !!l.short, zone: ZONES[l.zone] ? l.zone : null,
  ex: Object.fromEntries(Object.entries(isObj(l.ex) ? l.ex : {}).filter(([k, v]) => exerciseById(k) && Array.isArray(v)).map(([k, v]) => [k, v.filter(n => num(n, 0, 999) !== null).slice(0, 12)]))
} : null;
const cleanMeals = v => isObj(v) ? Object.fromEntries(['breakfast', 'snack', 'lunch', 'dinner'].filter(k => isObj(v[k])).map(k => [k, {
  recipe: v[k].recipe === 'free' || recipeById(v[k].recipe) ? v[k].recipe : null, portion: num(v[k].portion, 1, 8, 1)
}])) : null;
const cleanHistory = v => Array.isArray(v) ? v.filter(i => isObj(i) && isTime(i.time) && safeTaskId(i.id ?? '')).map(i => ({
  id: i.id, kind: text(i.kind, 20), meal: text(i.meal, 20) || undefined, title: text(i.title, 120), sub: text(i.sub, 160), duration: num(i.duration, 0, 3000) ?? undefined, togo: !!i.togo, time: i.time
})) : null;
const cleanShopping = s => isObj(s) && isDate(s.from) ? {
  from: s.from, since: num(s.since, 0, 1e14, 0),
  bought: Object.fromEntries(Object.entries(isObj(s.bought) ? s.bought : {}).filter(([k, v]) => k.length <= 80 && num(v, 0, 1e6) !== null).slice(0, 200)),
  extra: list(s.extra).filter(x => isObj(x) && safeId(x.id) && text(x.name).trim()).slice(0, 100).map(x => ({ id: x.id, name: text(x.name, 60), done: !!x.done }))
} : null;
const cleanCustom = c => isObj(c) && safeId(c.id) && isTime(c.time) && text(c.title).trim() ? {
  id: c.id, title: text(c.title, 80), time: c.time, date: isDate(c.date) ? c.date : '', lead: num(c.lead, 0, 240, 0), on: c.on !== false
} : null;

/** @returns {{state, dropped:number}} oder wirft bei unbrauchbaren Daten */
export function validateState(raw) {
  if (!isObj(raw) || !isObj(raw.profile) || !Array.isArray(raw.events)) throw new Error('Die Datei enthält keine PROJECT-COMEBACK-Daten.');
  if (!(raw.version >= 3)) throw new Error('Diese Datenversion wird nicht unterstützt.');
  if (raw.version > SCHEMA_VERSION) throw new Error('Die Daten stammen aus einer neueren App-Version.');
  let dropped = 0;
  const drop = () => { dropped++; };
  const many = (arr, fn) => list(arr).map(x => { const c = fn(x); if (!c) drop(); return c; }).filter(Boolean);
  const unique = arr => [...new Map(arr.map(x => [x.id, x])).values()];
  const base = emptyState(), rem = isObj(raw.reminders) ? raw.reminders : {};
  const state = {
    ...base, profile: cleanProfile(raw.profile), onboarded: !!raw.onboarded, sample: !!raw.sample, mosque: cleanMosque(raw.mosque), shopping: cleanShopping(raw.shopping),
    alarm: { on: raw.alarm?.on === true, snooze: num(raw.alarm?.snooze, 5, 30, 10) },
    events: unique(many(raw.events, cleanEvent)), locations: unique(many(raw.locations, cleanLocation)),
    checkins: byDate(raw.checkins, cleanCheck, drop), tasks: byDate(raw.tasks, cleanTasks, drop), logs: byDate(raw.logs, cleanLog, drop),
    meals: byDate(raw.meals, cleanMeals, drop), water: byDate(raw.water, v => num(v, 0, 99), drop), history: byDate(raw.history, cleanHistory, drop),
    ladder: Object.fromEntries(Object.entries(isObj(raw.ladder) ? raw.ladder : {}).filter(([k, v]) => /^[a-z]+(-\d)?$/.test(k) && exerciseById(v))),
    reminders: {
      enabled: rem.enabled !== false,
      types: Object.fromEntries(Object.entries(REMINDER_TYPES).map(([k, d]) => [k, { on: rem.types?.[k]?.on !== false, lead: num(rem.types?.[k]?.lead, 0, 240, d.lead) }])),
      custom: many(rem.custom, cleanCustom),
      inbox: list(rem.inbox).filter(isObj).slice(0, 30).map(i => ({ id: text(i.id, 200), title: text(i.title, 160), ms: num(i.ms, 0, 1e14, 0), missed: !!i.missed, read: !!i.read })),
      lastCheck: num(rem.lastCheck, 0, 1e14, 0)
    }
  };
  if (isObj(raw.undo) && Array.isArray(raw.undo.events)) state.undo = {
    label: text(raw.undo.label, 160), events: raw.undo.events.map(cleanEvent).filter(Boolean),
    locations: list(raw.undo.locations).map(cleanLocation).filter(Boolean), profile: cleanProfile(raw.undo.profile), mosque: cleanMosque(raw.undo.mosque)
  };
  return { state, dropped };
}
