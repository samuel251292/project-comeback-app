// Erinnerungen werden immer aus dem aktuellen Tagesplan berechnet. Ändert sich der Plan, ändern sie sich mit.
import { addDays, at, localParts, MIN } from '../core/time.js';

const TYPE_OF = { wake: 'wake', sleep: 'sleep', work: 'work', appointment: 'work', ride: 'ride', training: 'training', walk: 'training', short: 'training', prayer: 'prayer', meal: 'meal', prep: 'prep' };

export function remindersBetween(planner, from, to) {
  const { reminders, profile } = planner.state, out = [];
  if (!reminders.enabled) return out;
  const push = r => { if (r.ms > from && r.ms <= to) out.push(r); };
  const last = localParts(to + 240 * MIN, profile.timezone).date;
  for (let d = localParts(from, profile.timezone).date; d <= last; d = addDays(d, 1)) {
    for (const i of planner.dayPlan(d)) {
      const rule = reminders.types[TYPE_OF[i.kind]];
      if (!rule?.on || i.status) continue;
      push({ id: d + '|' + i.id, title: i.title, time: i.time, date: d, lead: rule.lead, ms: i.ms - rule.lead * MIN });
    }
    for (const c of reminders.custom) {
      if (!c.on || (c.date && c.date !== d)) continue;
      push({ id: d + '|c' + c.id, title: c.title, time: c.time, date: d, lead: c.lead, ms: at(d, c.time, profile.timezone) - c.lead * MIN });
    }
  }
  return out.sort((a, b) => a.ms - b.ms);
}
export const reminderText = r => r.lead ? `${r.title} um ${r.time} Uhr (in ${r.lead} min)` : `${r.title} · ${r.time} Uhr`;
