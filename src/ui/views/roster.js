// Dienstplan einlesen: Datei wählen, Erkanntes prüfen, übernehmen.
import { fmtDay, fmtShort, isDate } from '../../core/time.js';
import { esc, icon, iconBtn, notice, primary, secondary } from '../components.js';
import { EVENT_TYPES } from '../../data/defaults.js';
import { isAbsence, isWork } from '../../planning/events.js';

const TYPES = ['early', 'day', 'night', 'vacation', 'sick'];
const shiftName = s => s.title || EVENT_TYPES[s.type].label;
/** Was an diesem Tag schon im Kalender steht. */
export function rosterClash(planner, day, shift, today) {
  if (!isDate(day.date)) return { block: true, text: 'Datum fehlt' };
  const events = planner.eventsOn(day.date), away = events.find(e => isAbsence(e) && e.type !== 'off'), work = events.filter(isWork);
  if (work.length === 1 && work[0].officialStart === shift.start && work[0].officialEnd === shift.end || away && away.type === shift.type) return { skip: true, text: 'Schon eingetragen' };
  if (away) return { skip: true, warn: true, text: `${EVENT_TYPES[away.type].label} eingetragen` };
  if (work.length) return { warn: true, text: `Ersetzt ${work.map(e => `${esc(e.title)} ${e.officialStart}–${e.officialEnd}`).join(', ')}`, skip: day.date < today };
  return day.date < today ? { skip: true, text: 'Schon vorbei' } : { text: '' };
}
function start(r) {
  return `<section class="glass pane narrow"><p class="eyebrow">Kalender</p><h1 class="h1">Dienstplan einlesen</h1>
    ${r?.busy ? `<div class="reading" role="status"><i aria-hidden="true"></i><span>${esc(r.busy)}</span></div>`
    : `<p>Wähl ein Bild oder eine PDF von deinem Dienstplan. Die App erkennt Tage, Schichten und Uhrzeiten. Du prüfst alles, bevor etwas eingetragen wird.</p>
    ${r?.error ? notice(esc(r.error), 'warn') : ''}
    <label class="btn primary file">${icon('upload', 20)}<span>Bild oder PDF wählen</span><input type="file" accept="image/*,application/pdf,.pdf" data-change="roster"></label>
    ${secondary('Text einfügen', 'roster-text', 'copy')}
    <p class="muted">Gelesen wird auf deinem Gerät. Der Dienstplan wird nirgendwohin geschickt und nicht gespeichert.</p>`}</section>`;
}
export function rosterView({ planner, ui, today }) {
  const r = ui.roster;
  if (!r?.days) return start(r);
  const byKey = new Map(r.shifts.map(s => [s.key, s])), { locations } = planner.state, on = r.days.filter(d => d.on).length, listed = new Set(r.days.map(d => d.date)), dates = [...listed].filter(isDate).sort();
  const others = []; if (dates.length) for (const e of planner.state.events) if (!e.repeat && isWork(e) && e.date >= dates[0] && e.date <= dates.at(-1) && !listed.has(e.date) && e.date >= today) others.push(e.date);
  const shifts = r.shifts.map((s, n) => { const away = EVENT_TYPES[s.type].absence; return `<fieldset class="ro-shift"><legend>${s.code ? `„${esc(s.code)}“ im Plan` : 'Dienstzeit im Plan'}</legend>
      <label class="ro-type">Art<select data-change="ro-type:${n}">${TYPES.map(t => `<option value="${t}" ${t === s.type ? 'selected' : ''}>${t === s.type ? esc(shiftName(s)) : EVENT_TYPES[t].label}</option>`).join('')}</select></label>
      ${away ? '' : `<label>Beginn<input type="time" data-change="ro-start:${n}" value="${s.start}" required></label><label>Ende<input type="time" data-change="ro-end:${n}" value="${s.end}" required></label>`}
      ${s.missing ? '<small class="warn-text">Im Plan steht keine Uhrzeit dazu. Bitte prüfen.</small>' : ''}</fieldset>`; }).join('');
  const days = r.days.map((d, n) => { const s = byKey.get(d.key), c = rosterClash(planner, d, s, today), hint = [!d.sure && (d.double ? 'Steht zweimal verschieden im Plan' : 'Bitte prüfen'), c.text].filter(Boolean).join(' · ');
    const name = isDate(d.date) ? fmtDay(d.date) : 'Datum fehlt', times = s.start ? ` ${s.start}–${s.end}` : '';
    return `<li class="ro-day ${d.on ? 'on' : ''}"><label class="ro-check"><input type="checkbox" data-change="ro-on:${n}" ${d.on ? 'checked' : ''} aria-label="${name} übernehmen"><i aria-hidden="true">${icon('check', 16)}</i></label>
      <span class="ro-text"><b>${name}</b><span>${esc(shiftName(s))}${times}</span>${hint ? `<small class="${!d.sure || c.warn ? 'warn-text' : ''}">${hint}</small>` : ''}</span>
      ${iconBtn('edit', `${name} ändern`, `ro-edit:${n}`, `aria-expanded="${!!d.edit}"`)}
      ${d.edit ? `<div class="ro-edit"><label>Datum<input type="date" data-change="ro-date:${n}" value="${d.date}"></label><label>Schicht<select data-change="ro-key:${n}">${r.shifts.map(x => `<option value="${esc(x.key)}" ${x.key === d.key ? 'selected' : ''}>${esc(shiftName(x))}${x.start ? ` ${x.start}–${x.end}` : ''}</option>`).join('')}</select></label></div>` : ''}</li>`; }).join('');
  return `<div class="two-pane"><section class="glass pane"><p class="eyebrow">Dienstplan einlesen</p><h1 class="h1">Stimmt das so?</h1>
      ${r.weak ? notice('<b>Schwer zu lesen.</b> Vergleich bitte jeden Tag mit deinem Plan. Ein schärferes Bild hilft.', 'warn') : ''}
      <h2 class="h3">Schichten</h2><div class="ro-shifts">${shifts}</div>
      ${locations.length ? `<div class="field"><label for="roloc">Einsatzort</label><select id="roloc" data-change="ro-loc"><option value="">Kein Ort</option>${locations.map(l => `<option value="${esc(l.id)}" ${l.id === r.locationId ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</select></div>` : ''}
      ${others.length ? notice(`<b>Nicht im Plan:</b> Im selben Zeitraum hast du noch Dienste am ${[...new Set(others)].sort().map(fmtShort).join(', ')}. Sie bleiben stehen.`, 'warn') : ''}
      ${r.open.length ? notice(`<b>Nicht zugeordnet:</b> ${r.open.slice(0, 4).map(l => `„${esc(l.slice(0, 80))}“`).join(', ')}`, 'info') : ''}</section>
    <section class="glass pane"><h2 class="h2">${r.days.length} ${r.days.length === 1 ? 'Tag' : 'Tage'} erkannt</h2><ul class="ro-days">${days}</ul>
      <p class="form-error" role="alert" id="roerr" hidden></p>
      ${primary(on ? `${on} ${on === 1 ? 'Tag' : 'Tage'} übernehmen` : 'Kein Tag gewählt', 'roster-apply', 'right', on ? '' : 'disabled')}${secondary('Anderen Plan wählen', 'roster-reset', 'undo')}</section></div>`;
}
