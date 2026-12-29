// Mahlzeiten zeitlich an Schlaf und Dienst ausrichten, Rezepte an Vorlieben anpassen.
import { at, epochDay, MIN } from '../core/time.js';
import { isNightShift, isVeryEarly, minutesAt } from './sleepPlanner.js';
import { RECIPES } from '../data/recipes.js';

export function planMeals(date, { profile, sleep, nextSleep, commitments, trainingAt, trainingLen = 45 }) {
  const tz = profile.timezone, meals = [];
  const add = (kind, ms, title, togo = false) => meals.push({ kind, ms, title, togo });
  const clock = t => at(date, t, tz);
  const work = commitments.find(c => c.work), { wake } = sleep, bed = nextSleep.bed;

  if (work && isNightShift(work, tz)) {
    const breakfast = wake + 30 * MIN;
    if (breakfast < work.departure) add('breakfast', breakfast, 'Frühstück');
    if (minutesAt(work.startMs, tz) < 17 * 60) {
      if (work.departure - 60 * MIN > breakfast + 120 * MIN) add('lunch', work.departure - 60 * MIN, 'Mittagessen');
      add('dinner', work.startMs + 210 * MIN, 'Hauptmahlzeit', true);
    } else {
      if (clock('12:30') > breakfast + 120 * MIN) add('lunch', clock('12:30'), 'Mittagessen');
      add('dinner', work.departure - 75 * MIN, 'Abendessen');
      add('snack', work.startMs + 240 * MIN, 'Zwischenmahlzeit', true);
    }
  } else if (work && isVeryEarly(work, tz)) {
    for (const [kind, min, title] of [['breakfast', 150, 'Frühstück'], ['snack', 360, 'Zwischenmahlzeit'], ['lunch', 540, 'Mittagessen']])
      if (work.startMs + min * MIN < work.endMs) add(kind, work.startMs + min * MIN, title, true);
    add('dinner', Math.max(work.arrival + 30 * MIN, Math.min(clock('16:30'), bed - 45 * MIN)), 'Abendessen');
  } else {
    let breakfast = trainingAt && trainingAt - wake <= 90 * MIN ? trainingAt + trainingLen * MIN : wake + (sleep.afterNight ? 45 : 90) * MIN;
    if (work && breakfast > work.departure - 15 * MIN) breakfast = Math.min(wake + 30 * MIN, work.departure - 15 * MIN);
    add('breakfast', breakfast, 'Frühstück');
    if (clock('12:30') - breakfast >= 150 * MIN) add('lunch', clock('12:30'), 'Mittagessen');
    add('dinner', Math.max(clock('18:30'), work ? work.arrival + 30 * MIN : 0), 'Abendessen');
  }
  const dinner = meals.find(m => m.kind === 'dinner');
  if (dinner && !dinner.togo) dinner.ms = Math.min(dinner.ms, bed - 45 * MIN);
  for (const m of meals) for (const c of commitments) {
    if (m.togo || m.ms < c.departure || m.ms >= c.arrival) continue;
    if (!c.work && c.arrival + 15 * MIN - m.ms <= 120 * MIN && c.arrival + 60 * MIN <= bed) m.ms = c.arrival + 15 * MIN;
    else m.togo = true;
  }
  return meals.filter(m => m.ms >= wake && (m.ms <= bed - 30 * MIN || m.togo));
}

const PLANT_BLOCK = { meat: ['vegetarian', 'vegan'], fish: ['vegetarian', 'vegan'], egg: ['vegan'] };
/** Prüft ein Rezept gegen die Vorlieben: passt, passt mit Tausch oder passt nicht. */
export function adaptRecipe(recipe, diet) {
  const notes = [];
  let ok = true;
  const items = recipe.items.map(([q, unit, name, tags = [], alt]) => {
    const excluded = diet.exclude.some(x => x && name.toLowerCase().includes(x.toLowerCase()));
    const clash = excluded || tags.some(t => diet.intolerances.includes(t)
      || (t === 'milk' && diet.vegan) || PLANT_BLOCK[t]?.some(k => diet[k]));
    if (clash) {
      if (alt && !excluded) { notes.push(`${name} durch ${alt} ersetzt`); return { q, unit, name: alt, swapped: true }; }
      ok = false; notes.push(`enthält ${name}`);
    }
    return { q, unit, name: diet.halal && tags.includes('meat') ? `${name} (halal)` : name };
  });
  return { ok, items, notes };
}
/** Vorschlag für das Frühstück: Smoothies im Wechsel, unpassende werden übersprungen. */
export function defaultSmoothie(date, diet) {
  const fit = RECIPES.filter(r => r.kind === 'smoothie' && adaptRecipe(r, diet).ok);
  if (!fit.length) return null;
  return fit[(((epochDay(date) - epochDay('2027-01-05')) % fit.length) + fit.length) % fit.length].id;
}
/** Vorschlag für Mittag und Abend. Mittags schnelle Gerichte, im Dienst etwas zum Mitnehmen, abends der Rest. */
export function defaultMeal(date, kind, togo, diet) {
  const fits = f => RECIPES.filter(r => f(r) && adaptRecipe(r, diet).ok);
  const pool = [togo ? fits(r => r.kind === 'togo') : [], fits(r => r.kind === 'meal' && (kind === 'lunch') === r.minutes <= 25), fits(r => r.kind === 'meal')].find(l => l.length);
  return pool ? pool[(((epochDay(date) - epochDay('2027-01-05')) % pool.length) + pool.length) % pool.length].id : null;
}
export function mealChoice(state, date, kind, togo = false) {
  const own = state.meals[date]?.[kind];
  if (own?.recipe === 'free') return { recipe: null, portion: 1 }; // Freie Wahl: auswärts oder ohne Rezept
  return { recipe: own?.recipe ?? (kind === 'breakfast' ? defaultSmoothie(date, state.profile.diet) : kind === 'snack' ? null : defaultMeal(date, kind, togo, state.profile.diet)), portion: own?.portion ?? 1 };
}
