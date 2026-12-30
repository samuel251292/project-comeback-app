// Ernährung: Mahlzeiten des Tages, Rezepte, Flüssigkeitsroutine.
import { fmtDay } from '../../core/time.js';
import { currentShopping, shoppingList } from '../../planning/shoppingPlanner.js';
import { leftText } from './shopping.js';
import { fastText } from './ramadan.js';
import { bar, btn, empty, esc, fold, icon, iconBtn, notice, photo, primary, row, secondary, segmented, title } from '../components.js';
import { RECIPES, recipeById } from '../../data/recipes.js';
import { adaptRecipe, mealChoice } from '../../planning/nutritionPlanner.js';

const amount = (q, unit) => `${(Math.round(q * 100) / 100).toLocaleString('de-AT')}${unit ? ' ' + unit : ' Stück'}`;
export const dayMeals = (planner, date) => planner.dayPlan(date).filter(i => i.kind === 'meal');

export function foodView({ planner, ui, today, now }) {
  const shop = shoppingList(planner, currentShopping(planner, now));
  const { state } = planner, date = ui.date, diet = state.profile.diet, meals = dayMeals(planner, date);
  const chosen = new Set(meals.map(m => mealChoice(state, date, m.meal, m.togo).recipe));
  const list = kinds => RECIPES.filter(r => kinds.includes(r.kind)).map(r => {
    const fit = adaptRecipe(r, diet);
    return btn(`${r.image ? photo(r.image) : `<span class="card-ic">${icon(r.kind === 'smoothie' ? 'apple' : r.kind === 'togo' ? 'bag' : 'utensils', 28)}</span>`}<span class="row-main"><b>${r.name}</b><small>${r.minutes} Min.${chosen.has(r.id) ? ' · eingeplant' : ''}</small>${fit.ok ? '' : `<small class="warn-text">Passt nicht: ${esc(fit.notes.at(-1))}</small>`}</span>${icon('right', 18)}`, `recipe:${r.id}`, 'recipe-row');
  });
  const recipes = (key, name, kinds) => { const l = list(kinds); return `<h2 class="h2">${name}</h2>${fold(ui, key, l.slice(0, 2).join(''), l.slice(2).join(''), `Alle ${l.length} anzeigen`)}`; };
  const prefs = [diet.halal && 'Halal', diet.vegetarian && 'Vegetarisch', diet.vegan && 'Vegan', diet.intolerances.length && `${diet.intolerances.length} Unverträglichkeit${diet.intolerances.length > 1 ? 'en' : ''}`, diet.exclude.length && `${diet.exclude.length} ausgeschlossen`].filter(Boolean).join(' · ') || 'Keine Vorgaben';
  const water = state.water[date] ?? 0, goal = state.profile.hydrationGoal;
  return `<div class="two-pane"><section class="glass pane media-top">${photo('berry', '', true)}<div class="inner">${title(date === today ? 'Heute' : fmtDay(date), 'Ernährung')}
    ${planner.fastFor(date) ? notice(`<b>${fastText(planner, date)}</b> Verteile das Trinken auf die Zeit zwischen Iftar und Suhoor.`) : '<p>Die Zeiten richten sich nach Dienst, Schlaf und Training.</p>'}
    ${row({ ic: 'cart', label: 'Einkaufsliste', sub: shop.left ? leftText(shop.left) + ' für diese Woche' : 'Alles eingekauft', action: 'page:shopping', cls: 'accent-row' })}
    ${meals.map(m => row({ ic: m.togo ? 'bag' : 'utensils', label: esc(m.title), sub: esc([m.status === 'done' ? 'Erledigt' : m.status === 'skipped' ? 'Übersprungen' : m.pinned ? 'Verschoben' : '', m.sub || 'Freie Wahl'].filter(Boolean).join(' · ')), value: m.time, action: `task:${date}|${m.id}` })).join('') || empty('utensils', 'Für diesen Tag sind keine Mahlzeiten geplant.')}
    ${state.profile.hydration ? `<div class="water"><div><b>Flüssigkeit</b><small>${water} von ${goal} Gläsern</small></div>${iconBtn('minus', 'Ein Glas weniger', 'water:-1', water ? '' : 'disabled')}${iconBtn('plus', 'Ein Glas mehr', 'water:1')}</div>${bar(water, goal, 'Getrunkene Gläser')}` : row({ ic: 'drop', label: 'Flüssigkeitsroutine', sub: 'Gläser zählen, Ziel selbst festlegen', action: 'edit:diet' })}
    ${row({ ic: 'heart', label: 'Vorlieben', sub: prefs, action: 'edit:diet' })}</div></section>
    <section class="glass pane">${recipes('smoothies', 'Smoothies', ['smoothie'])}${recipes('meals', 'Mahlzeiten', ['meal'])}${recipes('togo', 'Für unterwegs', ['togo'])}</section></div>`;
}
export function recipeView({ planner, ui }) {
  const r = recipeById(ui.recipe), date = ui.date, meals = dayMeals(planner, date), fit = adaptRecipe(r, planner.state.profile.diet);
  const target = ui.recipeMeal, portion = ui.portion, planned = mealChoice(planner.state, date, target, meals.find(m => m.meal === target)?.togo).recipe === r.id;
  return `<div class="two-pane"><section class="glass pane media-top">${r.image ? photo(r.image, 'Beerensmoothie mit Heidelbeeren und Walnüssen', true) : ''}<div class="inner">${title(`${r.minutes} Min. · ${portion} Portion${portion > 1 ? 'en' : ''}`, r.name)}
    <div class="stepper">${iconBtn('minus', 'Weniger Portionen', 'portion:-1', portion > 1 ? '' : 'disabled')}<strong aria-live="polite">${portion} Portion${portion > 1 ? 'en' : ''}</strong>${iconBtn('plus', 'Mehr Portionen', 'portion:1', portion < 8 ? '' : 'disabled')}</div>
    ${fit.notes.length ? notice(`${fit.ok ? 'An deine Vorgaben angepasst:' : 'Passt nicht zu deinen Vorgaben:'} ${esc(fit.notes.join(', '))}.`, fit.ok ? 'info' : 'warn') : ''}
    <h2 class="h3">Zutaten</h2><dl class="ingredients">${fit.items.map(i => `<div><dt>${esc(i.name)}</dt><dd>${amount(i.q * portion, i.unit)}</dd></div>`).join('')}</dl></div></section>
    <section class="glass pane"><h2 class="h2">Zubereitung</h2><p>${r.prep}</p>
    ${meals.length ? `<h2 class="h3">Einplanen für ${fmtDay(date)}</h2>${segmented('Mahlzeit', meals.map(m => [m.meal, esc(m.title)]), target, 'recipe-meal')}
    ${primary(planned ? 'Eingeplant, Portion speichern' : 'Für diesen Tag einplanen', 'recipe-plan', 'check')}${planned ? secondary('Freie Wahl, nicht einkaufen', 'recipe-free') : ''}` : ''}</section></div>`;
}
