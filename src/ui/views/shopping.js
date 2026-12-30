// Einkaufsliste: offene Produkte oben, abgehakte rutschen nach unten. Die Restanzahl bleibt beim Scrollen sichtbar.
import { addDays, fmtDay } from '../../core/time.js';
import { bar, btn, empty, esc, fold, icon, iconBtn, notice, row, secondary, title } from '../components.js';
import { AISLES } from '../../data/recipes.js';
import { currentShopping, shopAmount, shoppingList, SHOP_DAYS } from '../../planning/shoppingPlanner.js';

export const leftText = n => n === 1 ? 'Noch 1 Produkt' : `Noch ${n} Produkte`;
const tickRow = ({ action, name, value = '', sub = '', done }) => btn(`<span class="shop-box">${done ? icon('check', 18) : ''}</span><span class="row-main"><b>${esc(name)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span><strong>${value}</strong>`, action, `row shop-item ${done ? 'done' : ''}`, `role="checkbox" aria-checked="${done}"`);

const SHOWN = 5; // so viele Produkte sind eingeklappt zu sehen
export function shoppingView({ planner, ui, now }) {
  const s = currentShopping(planner, now), list = shoppingList(planner, s), got = list.total - list.left;
  const line = (i, done) => tickRow({ action: 'shop-toggle:' + i.key, name: i.name, value: shopAmount(done ? i.need : i.left, i.unit), sub: !done && i.bought ? `${shopAmount(i.bought, i.unit)} hast du schon` : i.uses.join(', '), done });
  const extra = done => s.extra.filter(x => x.done === done).map(x => `<div class="shop-extra">${tickRow({ action: 'shop-extra:' + x.id, name: x.name, done })}${iconBtn('trash', `${x.name} löschen`, 'shop-remove:' + x.id)}</div>`).join('');
  /** Überschriften der Abteilungen stehen dort, wo ihr erstes Produkt steht. */
  const lines = list.open.map((i, n) => { const [name, hint] = AISLES[i.aisle]; return (list.open[n - 1]?.aisle === i.aisle ? '' : `<h2 class="h3">${name}</h2>${hint ? `<p class="muted">${hint}</p>` : ''}`) + line(i, false); });
  const days = list.days.filter(d => d.meals.length).map(d => `<h3 class="h3">${fmtDay(d.date)}</h3>${d.meals.map(m => row({ ic: m.meal === 'breakfast' || m.meal === 'snack' ? 'bowl' : 'utensils', label: esc(m.title), sub: m.recipe ? m.recipe.name + (m.portion > 1 ? ` · ${m.portion} Portionen` : '') : 'Freie Wahl, nicht auf der Liste', action: `shop-meal:${m.date}|${m.meal}` })).join('')}`);
  const own = extra(false), ownDone = extra(true);
  return `<div class="two-pane"><section class="glass pane">${title('Ernährung', 'Einkaufsliste')}
    <div class="shop-range">${iconBtn('left', 'Einen Tag früher beginnen', 'shop-shift:-1')}<strong>${fmtDay(s.from)} bis ${fmtDay(addDays(s.from, SHOP_DAYS - 1))}</strong>${iconBtn('right', 'Einen Tag später beginnen', 'shop-shift:1')}</div>
    <div class="shop-left"><div><strong role="status">${list.left ? leftText(list.left) : list.total ? 'Alles eingekauft' : 'Nichts zu kaufen'}</strong><span>${got} von ${list.total} erledigt</span></div>${bar(got, list.total, 'Eingekaufte Produkte')}</div>
    ${own ? `<h2 class="h3">Eigene Produkte</h2>${own}` : ''}${fold(ui, 'shop', lines.slice(0, SHOWN).join(''), lines.slice(SHOWN).join(''), `Alle ${list.open.length} Produkte anzeigen`)}
    ${list.total ? list.left ? '' : notice('Du hast alles. Gute Woche und guten Appetit!') : empty('cart', 'Für diese Woche sind keine Rezepte geplant.')}
    <form data-submit="shop-add" class="shop-add"><div class="field"><label for="shop-name">Eigenes Produkt</label><input id="shop-name" name="name" maxlength="60" autocomplete="off" enterkeyhint="done"></div><button class="btn secondary">${icon('plus', 20)}<span>Hinzufügen</span></button><p class="form-error" role="alert" hidden></p></form>
    ${got ? fold(ui, 'done', '', `<h2 class="h3">Abgehakt (${got})</h2>${list.done.map(i => line(i, true)).join('')}${ownDone}`, `Abgehakte anzeigen (${got})`) : ''}
    <p class="muted">Gewürze und Wasser stehen nicht auf der Liste.</p>
    ${secondary('Neue Liste ab heute', 'shop-new', 'cart')}</section>
    <section class="glass pane"><h2 class="h2">Dafür kaufst du ein</h2><p><strong>${fmtDay(s.from)} bis ${fmtDay(addDays(s.from, SHOP_DAYS - 1))}</strong></p><p>Tippe auf eine Mahlzeit, um das Rezept oder die Portionen zu ändern. Isst du auswärts, wähle dort „Freie Wahl“, dann fällt die Mahlzeit aus der Liste.</p>
    ${fold(ui, 'week', days[0] ?? '', days.slice(1).join(''), `Alle ${days.length} Tage anzeigen`)}</section></div>`;
}
