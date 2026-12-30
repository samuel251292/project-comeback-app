// Weckzeiten aus dem Tagesplan. Verschiebt sich das Aufstehen durch einen Dienst, wandert der Wecker mit.
import { addDays, localParts } from '../core/time.js';

export const ALARM_DAYS = 30;
/** Alle kommenden Weckzeiten. Erledigtes oder übersprungenes Aufstehen klingelt nicht. */
export function wakeAlarms(planner, now, days = ALARM_DAYS) {
  if (!planner.state.onboarded) return [];
  const first = localParts(now, planner.tz).date, out = [];
  for (let n = 0; n <= days; n++) for (const i of planner.dayPlan(addDays(first, n))) if (i.kind === 'wake' && i.ms > now && !['done', 'skipped'].includes(i.status)) out.push({ ms: i.ms, title: i.title });
  return out.sort((a, b) => a.ms - b.ms);
}
