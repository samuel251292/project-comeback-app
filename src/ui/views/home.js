// Startbildschirm: Was steht an, wann beginnt es, wie geht es.
import { addDays, fmtDay, fmtDuration, fmtHours, fmtMonth, fmtShort, isoWeek, localParts, startOfWeek, toMinutes, WEEKDAYS, MIN } from '../../core/time.js';
import { bar, btn, esc, icon, iconBtn, notice, photo, primary, row } from '../components.js';
import { lateSleep, nextAction, progress } from '../../planning/scheduleEngine.js';
import { mealChoice } from '../../planning/nutritionPlanner.js';
import { recipeById } from '../../data/recipes.js';
import { drivingRisk, OUTCOMES } from '../../planning/recoveryPlanner.js';
import { dayLabel } from './calendar.js';
import { ramadanNotice } from './ramadan.js';
import { countdown, openTask, timeline } from './timeline.js';

export function greeting(planner, now) {
  const { date, time } = localParts(now, planner.tz), h = toMinutes(time) / 60;
  const wake = planner.sleepFor(date).wake;
  if (now >= wake && now - wake < 180 * MIN) return 'Guten Morgen';   // richtet sich nach dem eigenen Aufstehen, auch mittags
  if (h >= 4 && h < 11) return 'Guten Morgen';
  if (h >= 11 && h < 18) return 'Guten Tag';
  return h >= 18 ? 'Guten Abend' : 'Gute Nacht';
}
/** Hauptknopf: richtet sich danach, was als Nächstes ansteht. */
function heroAction(next, state, session, now) {
  if (session) return ['Training fortsetzen', 'page:gym'];
  if (!next) return ['Fortschritt ansehen', 'page:progress'];
  const recipe = next.kind === 'meal' && mealChoice(state, next.date, next.meal, next.togo).recipe;
  if (recipe) return ['Rezept ansehen', `recipe:${recipe}|${next.meal}`];
  // Vor dem Aufstehen gibt es noch nichts einzutragen, da ändert man höchstens die Uhrzeit.
  if (next.kind === 'wake') return next.ms - now > 60 * MIN ? ['Aufstehzeit ändern', openTask(next)] : ['Check-in starten', `checkin:${next.date}`];
  const label = { training: 'Training starten', short: 'Kurzprogramm ansehen', meal: 'Mahlzeit ansehen', prep: 'Dienst vorbereiten', ride: 'Dienst vorbereiten', recovery: 'Erholung ansehen', walk: 'Spaziergang ansehen' }[next.kind];
  return label ? [label, openTask(next)] : ['Tagesplan ansehen', 'agenda'];
}
/** Kompakte Woche: Monat, Pfeile für eine Woche, sieben Tage. Ein Punkt zeigt Dienste, der Text dazu steht für Screenreader bereit. */
export function weekStrip(planner, date, today, action = 'select') {
  const from = startOfWeek(date);
  return `<div class="week-head"><h2 class="h2">${fmtMonth(date)}</h2>${iconBtn('left', 'Vorherige Woche', `${action}:${addDays(date, -7)}`)}${iconBtn('right', 'Nächste Woche', `${action}:${addDays(date, 7)}`)}</div>
  <div class="week" role="group" aria-label="Kalenderwoche ${isoWeek(date)}" data-grid="${action}">${WEEKDAYS.map((w, n) => {
    const d = addDays(from, n), info = planner.dayInfo(d), duty = info.absence ? '' : info.work[0]?.event.type ?? '';
    return `<button type="button" data-a="${action}:${d}" class="${d === today ? 'today' : ''}" aria-pressed="${d === date}" ${d === today ? 'aria-current="date"' : ''}><small>${w}</small><strong>${+d.slice(8)}</strong><span class="sr">${esc(dayLabel(info, d === today))}</span><i class="duty ${duty}" aria-hidden="true"></i></button>`;
  }).join('')}</div>`;
}
export function dutyText(info) {
  if (info.absence) return [{ off: 'Frei', vacation: 'Urlaub', sick: 'Krank' }[info.absence.type], 'Dienst'];
  if (!info.work.length) return ['Frei', 'Kein Dienst'];
  const c = info.work[0];
  return [{ early: 'Früh', day: 'Tag', night: 'Nacht' }[c.event.type], `${c.start}–${c.end}`];
}

export function homeView({ planner, ui, now, today, session }) {
  const { state } = planner, date = ui.date, isToday = date === today, p = state.profile;
  const info = planner.dayInfo(date), items = planner.dayPlan(date), check = state.checkins[date];
  const next = isToday ? nextAction(planner, now) : items.find(i => !i.status) ?? null;
  const done = items.filter(i => i.status === 'done').length, day = planner.comebackDay(date);
  const sleep = planner.night(date), [duty, dutySub] = dutyText(info), stats = progress(planner, today);
  const dayText = day === null ? '' : day > 0 ? `Tag ${String(day).padStart(2, '0')}` : `Start in ${1 - day} ${day === 0 ? 'Tag' : 'Tagen'}`;
  const [cta, ctaAction] = heroAction(next, state, isToday && session, now);
  const conflicts = planner.conflicts(date, date).filter(c => c.level !== 'info' || c.date === date).slice(0, 3);
  const ride = items.find(i => i.kind === 'ride' && !i.status);
  const breakfast = mealChoice(state, date, 'breakfast'), recipe = recipeById(breakfast.recipe);
  const lead = isToday ? greeting(planner, now) + ',' : fmtDay(date).split(',')[0] + ',';
  const slept = fmtHours(check ? check.sleepMin : sleep.planned);
  const trainText = info.trained ? 'Erledigt' : info.training ? `${info.unit.minutes} min` : 'Pause';
  const unit = v => String(v).replace(/ (h|min)\b/g, ' <i>$1</i>');

  const hero = `<section class="hero" aria-label="Nächster Schritt">
    <img class="hero-img" src="assets/img/hero-900.webp" srcset="assets/img/hero-900.webp 900w, assets/img/hero-1672.webp 1672w" sizes="(min-width:1200px) 60vw, 100vw" alt="" width="1672" height="941" fetchpriority="high">
    <p class="hero-day">${esc(dayText || fmtShort(date))}</p>
    <h1>${isToday ? `${lead.replace(' ', ' <br class="narrow-only">')}${p.name ? `<br>${esc(p.name)}` : ''}` : `${lead}<br>${fmtShort(date)}`}</h1>
    ${primary(cta, ctaAction, 'arrow')}
  </section>`;
  const stat = (ic, value, label, sub, a) => btn(`${icon(ic, 28)}<span class="stat-main"><small>${label}</small><strong>${unit(value)}</strong><span class="sr">${sub}</span></span>`, a, 'stat glass');
  const quick = `<section class="stats" aria-label="Kurzüberblick">
    ${stat('bed', slept, 'Schlaf', check ? 'geschlafen' : 'geplant', `checkin:${date}`)}
    ${stat('calendar', duty, 'Dienst', dutySub, `day:${date}`)}
    ${stat('dumbbell', trainText, 'Training', info.outcome && !info.training && !info.trained ? 'Erholung' : info.short && !info.training ? 'Kurz möglich' : `Stufe ${p.stage}`, `gym:${date}`)}</section>`;

  // Warnungen stehen vor dem Tagesablauf, alles andere darunter.
  const warnings = [
    info.outcome === 'suspend' ? notice(`<b>${OUTCOMES.suspend.label}.</b> ${OUTCOMES.suspend.text}`, 'warn') : '',
    ride && drivingRisk(check) ? notice(`<b>Vor der Fahrt um ${ride.time} Uhr:</b> Mit so wenig Schlaf ist Autofahren gefährlich. Fahr nur, wenn du wirklich wach bist. Hol dir sonst eine Mitfahrgelegenheit, nimm Öffis oder melde dich im Dienst.`, 'warn') : '',
    ...conflicts.filter(c => c.level !== 'info').map(c => notice(`<b>${esc(c.title)}.</b> ${esc(c.text)}`, 'warn'))
  ].join('');
  const hints = [
    ramadanNotice(planner, date, today),
    p.comebackStart > today && isToday ? notice(`Dein Plan startet am ${fmtDay(p.comebackStart)}. Bis dahin siehst du nur die Grundstruktur.<br>${btn('Ersten Trainingstag ansehen', `select:${firstTraining(planner, today) ?? p.comebackStart}`, 'link')}`) : '',
    info.outcome && !['regular', 'suspend'].includes(info.outcome) ? notice(`<b>${OUTCOMES[info.outcome].label}.</b> ${OUTCOMES[info.outcome].text}`) : '',
    ...conflicts.filter(c => c.level === 'info').map(c => notice(`<b>${esc(c.title)}.</b> ${esc(c.text)}`))
  ].join('');
  const late = isToday ? lateSleep(planner, now) : null;
  const later = isToday && next && next.date !== date ? `<p class="later">Als Nächstes: morgen ${next.time} ${esc(next.title)} · <span data-count="${next.ms}">${countdown(next.ms, now)}</span></p>` : '';
  const week = `<section class="week-card glass ${ui.week ? 'open' : ''}" id="week" aria-label="Woche">${weekStrip(planner, date, today)}</section>`;
  const agenda = `<section class="agenda" aria-labelledby="day">
    <div class="line"><h2 class="h2" id="day" tabindex="-1">${isToday ? 'Dein Tag' : fmtDay(date)}</h2>${isToday ? '' : btn('Zu heute', 'select:' + today, 'link')}${btn(`<span>Woche</span>${icon('down', 16)}`, 'week', 'link week-toggle', `aria-expanded="${!!ui.week}" aria-controls="week"`)}</div>
    ${warnings}${late ? row({ ic: 'moon', label: 'Noch wach?', sub: `Schlafbeginn war gestern um ${late.time} Uhr`, action: openTask(late), cls: 'accent-row' }) : ''}${timeline(planner, date, next, now)}${later}
    <div class="line small"><span>Erledigt</span><strong>${done} von ${items.length}</strong></div>${bar(done, items.length, 'Erledigte Aufgaben')}
    ${btn(`${icon('plus', 20)}<span>Dienst oder Termin</span>`, `event-new:${date}`, 'btn secondary wide')}${hints}</section>`;
  const suhoor = planner.fastFor(date) ? 'Suhoor' : '';
  const food = btn(`${recipe?.image ? photo(recipe.image) : `<span class="food-ic">${icon('apple', 44)}</span>`}<span class="food-main"><span class="sr">${suhoor || 'Frühstück'}: </span><b class="h2">${recipe ? recipe.name : 'Freie Wahl'}</b><span>${recipe ? [suhoor, `${recipe.minutes} Min.`, `${breakfast.portion} Portion${breakfast.portion > 1 ? 'en' : ''}`].filter(Boolean).join(' · ') : 'Kein Smoothie passt zu deinen Vorgaben.'}</span></span><span class="go">${icon('arrow', 22)}</span>`, recipe ? `recipe:${recipe.id}|breakfast` : 'page:food', 'food-card glass');
  const prog = `<section class="card glass media">${photo('wraps')}
    <div><p class="eyebrow">Fortschritt</p><h2 class="h3">${stats.thisWeek} von ${stats.goal} diese Woche</h2>${bar(stats.thisWeek, stats.goal, 'Wochenziel')}
    <p>${motivation(stats)}</p>${btn('Fortschritt ansehen', 'page:progress', 'link')}</div></section>`;
  const sleepCard = `<section class="card glass"><p class="eyebrow">Schlaf</p><h2 class="h3">${fmtDuration(sleep.planned)} geplant</h2>
    <p>${localParts(sleep.bed, planner.tz).time}–${localParts(sleep.wake, planner.tz).time} Uhr<br>${sleep.reason}</p>
    ${sleep.missing >= 15 ? `<p class="warn-text">${fmtDuration(sleep.missing)} unter deinem Bedarf</p>` : ''}${btn(check ? 'Check-in ändern' : 'Check-in starten', `checkin:${date}`, 'link')}</section>`;
  const upcoming = info.training && !info.trained ? date : planner.nextTraining(date);
  const trainCard = `<section class="card glass"><p class="eyebrow">Training</p><h2 class="h3">${upcoming === date ? 'An diesem Tag' : upcoming ? fmtDay(upcoming) : 'Kein Termin geplant'}</h2>
    <p>${upcoming ? `${planner.unitFor(upcoming).title} · ca. ${planner.unitFor(upcoming).minutes} min` : 'Prüfe deine Trainingsziele.'}</p>${btn('Training öffnen', `gym:${upcoming ?? date}`, 'link')}</section>`;
  return `<div class="dashboard"><div class="col-main">${hero}${quick}${food}<div class="cards">${sleepCard}${trainCard}${prog}</div></div><div class="col-side">${week}${agenda}</div></div>`;
}
const firstTraining = (planner, today) => planner.nextTraining(today);
export function motivation(s) {
  if (!s.total) return 'Deine erste Einheit zählt am meisten.';
  if (s.thisWeek >= s.goal) return 'Wochenziel erreicht. Jetzt gut erholen.';
  const left = s.goal - s.thisWeek;
  return left === 1 ? 'Noch eine Einheit bis zum Wochenziel.' : `Noch ${left} Einheiten bis zum Wochenziel.`;
}
