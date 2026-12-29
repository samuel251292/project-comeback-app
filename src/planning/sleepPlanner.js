// Schlafplanung: ein Hauptschlaf pro Aufsteh-Tag.
import { addDays, at, localParts, toMinutes, MIN } from '../core/time.js';
import { BREAK_MIN } from './ramadanPlanner.js';

const VERY_EARLY = 4 * 60;    // Aufstehen vor 04:00 gilt als sehr früher Dienst
const RECOVERY_EXTRA = 60;    // zusätzliche Schlafzeit nach sehr frühem Dienst oder kurzer Nacht

export const minutesAt = (ms, tz) => toMinutes(localParts(ms, tz).time);
/** Dienst reicht über Mitternacht und endet (inkl. Heimfahrt) am Vormittag des Folgetags. */
export const isNightShift = (c, tz) => c.work && localParts(c.arrival, tz).date > c.date && minutesAt(c.arrival, tz) < 16 * 60;
export const isVeryEarly = (c, tz) => c.work && (localParts(c.leave, tz).date < c.date || minutesAt(c.leave, tz) < VERY_EARLY);

/**
 * @param date Tag, an dem aufgestanden wird
 * @param commitments Funktion Datum -> Dienste/Termine mit Zeitpunkten
 */
export function planSleep(date, { profile, commitments, checkins, fast = () => null }) {
  const tz = profile.timezone, need = profile.sleepMin;
  const prev = commitments(addDays(date, -1)), today = commitments(date);
  const night = prev.find(c => isNightShift(c, tz));
  const next = [...today, ...commitments(addDays(date, 1))].sort((a, b) => a.leave - b.leave);
  const wind = profile.windDownMin * MIN;
  let bed, wake, forced = false, reason = 'Regulärer Schlaf', extra = 0, pause = null;

  if (night) {
    bed = night.arrival + wind;
    wake = bed + need * MIN;
    const limit = next.find(c => c.leave < wake && c.endMs > bed);
    if (limit) { wake = Math.max(bed, limit.leave); forced = true; }
    reason = 'Erholung nach dem Nachtdienst';
  } else {
    const first = today.filter(c => c.leave < at(date, '12:00', tz)).sort((a, b) => a.leave - b.leave)[0];
    const beforeNight = today.some(c => isNightShift(c, tz));
    const preferred = at(date, beforeNight ? profile.wakeBeforeNight : profile.wakeTime, tz);
    wake = preferred;
    if (first && first.leave < preferred) { wake = first.leave; forced = true; }
    bed = wake - need * MIN;
    if (forced) reason = 'Früher Schlaf vor dem Dienst';
    else if (beforeNight) reason = 'Ausschlafen vor dem Nachtdienst';
    else {
      const early = prev.some(c => isVeryEarly(c, tz));
      const check = checkins[addDays(date, -1)];
      if (early || check?.sleepMin <= 300) {
        extra = RECOVERY_EXTRA;
        bed -= extra * MIN;
        reason = early ? 'Mehr Schlaf nach dem Frühdienst' : 'Mehr Schlaf nach einer kurzen Nacht';
      }
    }
    // Ramadan: zum Suhoor aufstehen. Lohnt sich das Weiterschlafen nicht mehr, beginnt der Tag dort.
    const f = fast(date), back = f ? f.suhoor + BREAK_MIN * MIN : 0;
    if (f && wake > f.suhoor && wake < back + 30 * MIN) { bed -= wake - f.suhoor; wake = f.suhoor; reason = 'Aufstehen zum Suhoor'; }
    else if (f && wake > f.suhoor) { bed -= BREAK_MIN * MIN; pause = { from: f.suhoor, to: back }; reason = 'Mit Pause für Suhoor'; }
    // Was am Vorabend noch läuft, verschiebt den Schlafbeginn nach hinten.
    for (const c of [...prev, ...today].sort((a, b) => a.departure - b.departure)) {
      if (c.arrival + wind > bed && c.leave < wake && c.startMs < wake) {
        bed = c.arrival + wind;
        if (!forced) {
          const limit = next.find(n => n !== c && n.leave >= c.arrival);
          wake = Math.max(wake, Math.min(bed + need * MIN, limit ? limit.leave : Infinity));
        }
      }
    }
  }
  if (pause && bed > pause.from) pause = null;
  const planned = Math.max(0, Math.round((wake - bed) / MIN) - (pause ? BREAK_MIN : 0));
  if (bed > wake) wake = bed;
  return { date, bed, wake, planned, need, missing: Math.max(0, need - planned), reason, afterNight: !!night, forced, extra, pause };
}
