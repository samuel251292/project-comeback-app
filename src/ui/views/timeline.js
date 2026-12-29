// Tagesablauf als Zeitleiste.
import { fmtDuration, MIN } from '../../core/time.js';
import { FROM_MOSQUE } from '../../planning/prayerPlanner.js';
import { mosqueCredit } from './mosque.js';
import { btn, empty, esc, icon, KIND_ICON } from '../components.js';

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

export function timeline(planner, date, next, now) {
  const items = planner.dayPlan(date);
  if (!items.length) return empty('calendar', 'Für diesen Tag gibt es keine Einträge.');
  return `<ol class="timeline">${items.map(i => {
    const [st, label] = statusOf(i, next, now), done = i.status === 'done';
    const dur = i.duration && !['sleep', 'prep'].includes(i.kind) ? fmtDuration(i.duration) : i.kind === 'sleep' ? fmtDuration(i.duration ?? 0) : '';
    return `<li class="event ${st}">
      <button type="button" class="tick" data-a="toggle:${esc(date + '|' + i.id)}" aria-pressed="${done}" aria-label="${esc(i.title)} ${done ? 'wieder öffnen' : 'als erledigt markieren'}"><span>${done ? icon('check', 14) : st === 'skipped' ? icon('minus', 14) : ''}</span></button>
      ${btn(`<time>${i.time}</time>${icon(KIND_ICON[i.kind] ?? 'clock', 20)}<span class="event-main"><b>${esc(i.title)}</b><small>${[label, dur, i.sub].filter(Boolean).map(esc).join(' · ')}</small></span>${i.pinned ? icon('pin', 16) : ''}${st === 'next' && i.kind === 'training' ? `<span class="play">${icon('play', 18)}</span>` : icon('right', 18)}`, openTask(i), 'event-btn')}
    </li>`;
  }).join('')}</ol>${mosqueNote(planner, items)}`;
}
