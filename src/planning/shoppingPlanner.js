// Einkaufsliste für sieben Tage: zählt die Zutaten aller geplanten Mahlzeiten zusammen.
import { addDays, localParts } from '../core/time.js';
import { AISLES, aisleOf, recipeById } from '../data/recipes.js';
import { adaptRecipe, mealChoice } from './nutritionPlanner.js';

export const SHOP_DAYS = 7;
const plannedMeals = (planner, date, since) => planner.dayPlan(date).filter(i => i.kind === 'meal' && i.status !== 'skipped' && i.ms >= since);

/** Neue Liste ab heute. Ist heute nichts mehr zu essen, beginnt sie morgen. Offene eigene Produkte bleiben. */
export function newShopping(planner, now, extra = []) {
  const today = localParts(now, planner.tz).date;
  return { from: plannedMeals(planner, today, now).length ? today : addDays(today, 1), since: now, bought: {}, extra: extra.filter(x => !x.done) };
}
/** Gespeicherte Liste, solange ihre Woche läuft, sonst eine neue. */
export function currentShopping(planner, now) {
  const s = planner.state.shopping;
  return s && localParts(now, planner.tz).date < addDays(s.from, SHOP_DAYS) ? s : newShopping(planner, now, s?.extra);
}
export function shoppingList(planner, s) {
  const { state } = planner, sums = new Map(), days = [];
  for (let n = 0; n < SHOP_DAYS; n++) {
    const date = addDays(s.from, n), meals = [];
    for (const i of plannedMeals(planner, date, s.since)) {
      const c = mealChoice(state, i.base ?? date, i.meal, i.togo), recipe = recipeById(c.recipe);
      meals.push({ date: i.base ?? date, meal: i.meal, title: i.title, recipe, portion: c.portion });
      for (const z of recipe ? adaptRecipe(recipe, state.profile.diet).items : []) {
        if (z.name === 'Wasser') continue;
        const [unit, q] = z.unit === 'EL' ? ['TL', z.q * 3] : [z.unit, z.q], key = `${z.name}|${unit}`; // 1 EL = 3 TL
        const sum = sums.get(key) ?? { key, name: z.name, unit, need: 0, uses: new Set() };
        sum.need += q * c.portion; sum.uses.add(recipe.name); sums.set(key, sum);
      }
    }
    days.push({ date, meals });
  }
  const order = Object.keys(AISLES);
  const items = [...sums.values()].map(x => {
    const whole = !x.unit || x.unit === 'Scheiben', need = whole ? Math.ceil(x.need - 1e-9) : Math.round(x.need), bought = s.bought[x.key] ?? 0;
    return { ...x, need, bought, left: Math.max(0, need - bought), uses: [...x.uses], aisle: aisleOf(x.name) };
  }).sort((a, b) => order.indexOf(a.aisle) - order.indexOf(b.aisle) || a.name.localeCompare(b.name, 'de'));
  const open = items.filter(i => i.left > 0), done = items.filter(i => i.left <= 0);
  return { days, items, open, done, left: open.length + s.extra.filter(x => !x.done).length, total: items.length + s.extra.length };
}
const de = n => n.toLocaleString('de-AT', { maximumFractionDigits: 2 });
/** Menge, wie man sie im Geschäft liest: 1,2 kg, 4 Stück, 3 EL. */
export function shopAmount(q, unit) {
  if (unit === 'TL' && q >= 3) return `${de(Math.ceil(q / 3 * 2 - 1e-9) / 2)} EL`;
  if ((unit === 'g' || unit === 'ml') && q >= 1000) return `${de(Math.ceil(q / 10) / 100)} ${unit === 'g' ? 'kg' : 'l'}`;
  return `${de(q)} ${unit === 'Scheiben' && q === 1 ? 'Scheibe' : unit || 'Stück'}`;
}
