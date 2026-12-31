// Tagesablauf als Zeitleiste.
import { fmtDuration, MIN } from '../../core/time.js';
import { FROM_MOSQUE } from '../../planning/prayerPlanner.js';
import { mosqueCredit } from './mosque.js';
import { btn, empty, esc, icon, itemIcon } from '../components.js';

export function countdown(ms, now) {
  const min = Math.round((ms - now) / MIN);
  if (min < 0) return `seit ${fmtDuration(-min)}`;
  return min < 1 ? 'jetzt' : min < 1440 ? `in ${fmtDuration(min)}` : `in ${Math.floor(min / 1440)} ${min < 2880 ? 'Tag' : 'Tagen'}`;
}
export const openTask = i => i.kind === 'wake' && !i.status ? `checkin:${i.date}` : i.kind === 'training' ? `gym:${i.date}` : i.kind === 'short' && !i.status ? `gym:${i.date}|short` : `task:${i.date}|${i.id}`;

export function statusOf(item, next, now) {
  if (item.status === 'done') return ['done', 'Erledigt'];
  if (item.status === 'skipped') return ['skipped', 'Übersprungen'];
  if (next && item.id === next.id && item.date === next.date) return ['next', 'Als Nächstes'];
  if (item.pinned) return ['moved', 'Verschoben'];
  return item.ms < now - 45 * MIN ? ['open', 'Offen'] : ['upcoming', 'Bevorstehend'];
}

/** Quellenangabe, sobald der Tag Zeiten einer Moschee enthält. */
export const mosqueNote = (planner, items) => planner.state.mosque && items.some(i => i.kind === 'prayer' && i.sub?.startsWith(FROM_MOSQUE)) ? mosqueCredit(planner.state.mosque) : '';

/** Kurze Zusätze, die man beim Blick auf die Liste braucht: Iqama und Ende von Suhoor. */
const shortNote = i => i.kind === 'prayer' ? i.sub?.match(/Iqama .+/)?.[0] ?? '' : i.kind === 'meal' ? i.sub?.match(/^bis [\d:]+ Uhr/)?.[0] ?? '' : '';

/** Tagesablauf. Links die Aufgabe abhaken, rechts öffnen. details zeigt Status und Zusatztext sichtbar an. */
export function timeline(planner, date, next, now, { details = false } = {}) {
  const items = planner.dayPlan(date);
  if (!items.length) return empty('calendar', 'Für diesen Tag gibt es keine Einträge.');
  return `<ol class="timeline ${details ? 'detailed' : ''}">${items.map(i => {
    const [st, label] = statusOf(i, next, now), done = i.status === 'done';
    const dur = i.duration && i.kind !== 'prep' ? fmtDuration(i.duration) : '', note = details ? '' : shortNote(i);
    const all = [label, dur, i.sub].filter(Boolean).map(esc).join(' · ');
    const mark = done ? icon('check', 20) : st === 'skipped' ? icon('minus', 20) : st === 'next' && ['training', 'short'].includes(i.kind) ? `<span class="play">${icon('play', 14)}</span>` : icon('arrow', 18);
    return `<li class="event ${st}">
      <button type="button" class="tick" data-a="toggle:${esc(date + '|' + i.id)}" aria-pressed="${done}" aria-label="${esc(i.title)} ${done ? 'wieder öffnen' : 'als erledigt markieren'}">${icon(itemIcon(i), 22)}</button>
      ${btn(`<time>${i.time}</time><span class="event-main"><b>${esc(i.title)}</b>${details ? `<small>${all}</small>` : `${note ? `<small aria-hidden="true">${esc(note)}</small>` : ''}<span class="sr">${all}</span>`}</span>${i.pinned ? icon('pin', 16) : ''}${st === 'next' && i.ms > now - 180 * MIN ? `<span class="count" data-count="${i.ms}">${countdown(i.ms, now)}</span>` : ''}${mark}`, openTask(i), 'event-btn')}
    </li>`;
  }).join('')}</ol>${mosqueNote(planner, items)}`;
}
