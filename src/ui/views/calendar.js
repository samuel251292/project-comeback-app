// Kalender mit Monats-, Wochen- und Tagesansicht.
import { addDays, at, dateOf, daysInMonth, fmtDay, fmtDuration, fmtLong, fmtMonth, fmtShort, isoWeek, startOfWeek, weekday, WEEKDAYS, MONTHS, DAY, MIN, MIN_DATE, MAX_DATE } from '../../core/time.js';
import { btn, empty, esc, icon, iconBtn, notice, primary, row, secondary, segmented } from '../components.js';
import { EVENT_TYPES } from '../../data/defaults.js';
import { timeline } from './timeline.js';

const WEEKDAY_NAMES = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
/** Kennzeichen immer mit Buchstabe oder Symbol, nie nur mit Farbe. */
export function cellBadges(info) {
  const duty = info.absence && info.absence.type !== 'off' ? info.absence.type : info.absence ? '' : info.work[0]?.event.type;
  return (duty ? `<i class="badge ${duty}">${EVENT_TYPES[duty].short}</i>` : '')
    + (info.training ? icon('dumbbell', 13) : info.rest ? icon('moon', 12) : '') + (info.appointments.length ? '<i class="dot"></i>' : '');
}
/** Text für Screenreader, ergänzt die sichtbare Tageszahl. */
export function dayLabel(info, today) {
  return [` ${MONTHS[+info.date.slice(5, 7) - 1]}, ${WEEKDAY_NAMES[weekday(info.date)]}`, today && 'heute', info.absence ? EVENT_TYPES[info.absence.type].label : info.work.map(c => c.event.title).join(', ') || 'kein Dienst',
    info.trained ? 'Training erledigt' : info.training && 'Training', info.rest && 'Erholung', info.appointments.length && `${info.appointments.length} Termin${info.appointments.length > 1 ? 'e' : ''}`].filter(Boolean).join(', ');
}
export function monthGrid(planner, month, selected, today, action, multi = null) {
  const y = +month.slice(0, 4), m = +month.slice(5, 7), first = dateOf(y, m, 1), lead = weekday(first);
  let cells = '';
  for (let d = 1; d <= daysInMonth(y, m); d++) {
    const date = dateOf(y, m, d), info = planner.dayInfo(date), duty = info.absence ? info.absence.type : info.work[0]?.event.type ?? '';
    const on = multi ? multi.includes(date) : date === selected;
    cells += `<button type="button" data-a="${action}:${date}" class="cell ${duty} ${date === today ? 'today' : ''}" ${d === 1 && lead ? `style="grid-column-start:${lead + 1}"` : ''} aria-pressed="${on}" ${date === today ? 'aria-current="date"' : ''}><b>${d}</b><span class="sr">${esc(dayLabel(info, date === today))}</span><span class="marks" aria-hidden="true">${cellBadges(info)}</span></button>`;
  }
  return `<div class="grid" role="group" aria-label="${fmtMonth(month)}" data-grid="${action}">${WEEKDAYS.map(w => `<small aria-hidden="true">${w}</small>`).join('')}${cells}</div>`;
}
const legend = `<div class="legend"><span><i class="badge early">F</i>Früh</span><span><i class="badge day">T</i>Tag</span><span><i class="badge night">N</i>Nacht</span><span><i class="badge vacation">U</i>Urlaub</span><span><i class="badge sick">K</i>Krank</span><span>${icon('dumbbell', 15)}Training</span><span>${icon('moon', 14)}Erholung</span></div>`;

/** 24-Stunden-Streifen eines Tages mit Schlaf, Dienst und Training. */
function dayStrip(planner, date) {
  const start = at(date, '00:00', planner.tz), end = at(addDays(date, 1), '00:00', planner.tz), len = end - start || DAY;
  const seg = (from, to, cls) => { const a = Math.max(from, start), b = Math.min(to, end); return b > a ? `<i class="${cls}" style="left:${100 * (a - start) / len}%;width:${100 * (b - a) / len}%"></i>` : ''; };
  const parts = [date, addDays(date, 1)].map(d => planner.sleepFor(d)).map(s => seg(s.bed, s.wake, 's-sleep'));
  for (const c of [addDays(date, -1), date].flatMap(planner.commitments)) parts.push(seg(c.departure, c.startMs, 's-ride'), seg(c.startMs, c.endMs, c.work ? 's-work' : 's-app'), seg(c.endMs, c.arrival, 's-ride'));
  const t = planner.dayPlan(date).find(i => i.kind === 'training');
  if (t) parts.push(seg(t.ms, t.ms + Math.max(45, t.duration ?? 25) * MIN, 's-train'));
  return `<span class="strip" aria-hidden="true">${parts.join('')}</span>`;
}
function weekView(planner, date, today) {
  const from = startOfWeek(date);
  return `<div class="week-list">${Array.from({ length: 7 }, (_, n) => {
    const d = addDays(from, n), info = planner.dayInfo(d), sl = planner.sleepFor(d);
    const what = [info.absence ? EVENT_TYPES[info.absence.type].label : info.work.map(c => `${esc(c.event.title)} ${c.start}–${c.end}`).join(', ') || 'Kein Dienst', info.trained ? 'Training erledigt' : info.training && 'Training', `Schlaf ${fmtDuration(sl.planned)}`].filter(Boolean).join(' · ');
    return btn(`<span class="wl-date"><small>${WEEKDAYS[n]}</small><b>${+d.slice(8)}</b></span><span class="wl-main"><small>${what}</small>${dayStrip(planner, d)}</span>`, `cal-day:${d}`, `week-row ${d === today ? 'today' : ''}`, `aria-pressed="${d === date}"`);
  }).join('')}</div><div class="strip-scale" aria-hidden="true"><span>0</span><span>6</span><span>12</span><span>18</span><span>24 Uhr</span></div>
  <div class="legend"><span><i class="key s-sleep"></i>Schlaf</span><span><i class="key s-work"></i>Dienst</span><span><i class="key s-ride"></i>Fahrt</span><span><i class="key s-train"></i>Training</span><span><i class="key s-app"></i>Termin</span></div>`;
}
/** Einträge eines Tages mit offiziellen und tatsächlichen Zeiten. */
export function dayEntries(planner, date) {
  const events = planner.eventsOn(date);
  if (!events.length) return row({ ic: 'calendar', label: 'Kein Dienst eingetragen', sub: 'Dieser Tag ist frei.' });
  const times = new Map(planner.commitments(date).map(c => [c.event.id, c]));
  return events.map(e => {
    const c = times.get(e.id), type = EVENT_TYPES[e.type], differs = (e.actualStart && e.actualStart !== e.officialStart) || (e.actualEnd && e.actualEnd !== e.officialEnd);
    const sub = c ? [`${c.start}–${c.end} Uhr${c.overnight ? ' (+1 Tag)' : ''}`, differs && `offiziell ${e.officialStart}–${e.officialEnd}`, c.location && esc(c.location), c.travelTo && `Hinfahrt ${fmtDuration(c.travelTo)}`].filter(Boolean).join(' · ')
      : type.absence ? 'Ganztägig' : 'Ausgesetzt, weil du an diesem Tag frei, krank oder auf Urlaub bist';
    return row({ ic: type.work ? 'work' : type.absence ? 'home' : 'calendar', label: esc(e.title), sub: sub + (e.repeat ? ' · wiederkehrend' : ''), action: `event:${e.id}|${date}`, cls: 'entry ' + e.type });
  }).join('');
}

export function calendarView({ planner, ui, today, now, next }) {
  const { date, calMode: mode, multi } = ui, year = +date.slice(0, 4);
  const step = { month: ['shift-month:-1', 'shift-month:1', 'Monat'], week: [`cal-select:${addDays(date, -7)}`, `cal-select:${addDays(date, 7)}`, 'Woche'], day: [`cal-select:${addDays(date, -1)}`, `cal-select:${addDays(date, 1)}`, 'Tag'] }[mode];
  const heading = mode === 'month' ? fmtMonth(date) : mode === 'week' ? `KW ${isoWeek(date)} · ${fmtShort(startOfWeek(date))} – ${fmtShort(addDays(startOfWeek(date), 6))}` : fmtLong(date);
  const days = Array.from({ length: daysInMonth(year, +date.slice(5, 7)) }, (_, i) => dateOf(year, +date.slice(5, 7), i + 1));
  const works = days.flatMap(d => planner.commitments(d).filter(c => c.work)), hours = Math.round(works.reduce((s, c) => s + c.minutes, 0) / 60);
  const issues = planner.conflicts(date, date);
  const main = `<section class="glass pane">
    <div class="cal-tools">${segmented('Ansicht', [['month', 'Monat'], ['week', 'Woche'], ['day', 'Tag']], mode, 'cal-mode')}${btn('Heute', 'cal-select:' + today, 'btn secondary compact')}</div>
    <div class="cal-nav">${iconBtn('left', `${step[2]} zurück`, step[0])}<h1 class="h2" aria-live="polite">${heading}</h1>${iconBtn('right', `${step[2]} vor`, step[1])}</div>
    ${mode === 'month' ? monthGrid(planner, date, date, today, multi ? 'multi-toggle' : 'cal-select', multi) + legend
      : mode === 'week' ? weekView(planner, date, today) : timeline(planner, date, next, now, { details: true })}
    <div class="cal-jump">${btn(`${icon('left', 16)}<span>${year - 1}</span>`, 'shift-month:-12', 'btn secondary compact', `aria-label="Ein Jahr zurück, ${year - 1}"`)}
      <label class="jump"><span class="sr">Zu Datum springen</span><input type="date" data-change="jump" value="${date}" min="${MIN_DATE}" max="${MAX_DATE}"></label>
      ${btn(`<span>${year + 1}</span>${icon('right', 16)}`, 'shift-month:12', 'btn secondary compact', `aria-label="Ein Jahr vor, ${year + 1}"`)}</div>
    ${mode === 'month' ? `<p class="muted">${works.length ? `${works.length} Dienste · ${hours} Stunden in diesem Monat` : 'In diesem Monat sind keine Dienste eingetragen.'}</p>` : ''}</section>`;
  const side = multi ? `<section class="glass pane"><h2 class="h2">${multi.length ? `${multi.length} ${multi.length === 1 ? 'Tag' : 'Tage'} gewählt` : 'Tage auswählen'}</h2>
      <p>${multi.length ? multi.map(fmtShort).join(', ') : 'Tippe im Kalender alle Tage an, die denselben Eintrag bekommen sollen.'}</p>
      ${primary('Eintrag für diese Tage', 'multi-create', 'right', multi.length ? '' : 'disabled')}${secondary('Auswahl beenden', 'multi-end')}</section>`
    : `<section class="glass pane"><p class="eyebrow">Ausgewählter Tag</p><h2 class="h2">${fmtDay(date)}</h2>
      ${dayEntries(planner, date)}
      ${issues.map(c => notice(`<b>${esc(c.title)}.</b> ${esc(c.text)}`, c.level === 'info' ? 'info' : 'warn')).join('')}
      ${primary('Dienst oder Termin', `event-new:${date}`, 'plus')}
      <div class="pair">${secondary('Tagesplan', 'select-home:' + date, 'clock')}${secondary('Mehrere Tage', 'multi-start', 'calendar')}</div>
      ${row({ ic: 'upload', label: 'Dienstplan einlesen', sub: 'Aus Bild, PDF oder Text', action: 'page:roster' })}
      ${row({ ic: 'place', label: 'Einsatzorte', value: planner.state.locations.length || '', action: 'page:locations' })}
      ${planner.state.undo ? row({ ic: 'undo', label: 'Letzte Änderung rückgängig', sub: esc(planner.state.undo.label), action: 'undo' }) : ''}</section>`;
  return `<div class="two-pane">${main}${side}</div>`;
}
export function locationsView({ planner }) {
  const { locations } = planner.state;
  return `<section class="glass pane narrow"><h1 class="h1">Einsatzorte</h1><p>Fahrzeiten und Standardzeiten werden beim Eintragen eines Dienstes übernommen. Du brauchst dafür keine Standortfreigabe.</p>
    ${locations.map(l => row({ ic: 'place', label: esc(l.name), sub: [l.travelTo === null ? 'Fahrzeit noch offen, es gilt der Profilwert' : `Hin ${fmtDuration(l.travelTo)} · Zurück ${fmtDuration(l.travelHome ?? l.travelTo)}`, l.buffer ? `Puffer ${fmtDuration(l.buffer)}` : '', esc(l.address)].filter(Boolean).join(' · '), action: 'location:' + l.id })).join('') || empty('place', 'Noch keine Einsatzorte gespeichert.')}
    ${primary('Einsatzort hinzufügen', 'location:new', 'plus')}
    <p class="muted">Karten- und Verkehrsdaten sind noch nicht angebunden. Fahrzeiten trägst du selbst ein.</p></section>`;
}
