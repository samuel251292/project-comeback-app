// Findet unmögliche und ungünstige Zeitpläne und formuliert sie verständlich.
import { addDays, daysBetween, fmtDay, fmtDuration, localParts, MIN } from '../core/time.js';

const REST_MIN = 11 * 60;
const nameOf = c => c.event.title || 'Termin';

/** level: 'error' = nicht übernehmbar, 'warn' = möglich, aber ungünstig, 'info' = Hinweis */
export function findConflicts(from, to, { profile, commitments, sleepFor }) {
  const tz = profile.timezone, out = [], list = [];
  const clock = ms => localParts(ms, tz).time;
  const span = daysBetween(from, to);
  for (let i = -1; i <= span; i++) list.push(...commitments(addDays(from, i)));
  list.sort((a, b) => a.startMs - b.startMs);

  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    if (a.date >= from) for (const text of a.dstNotes) out.push({ level: 'info', date: a.date, title: 'Zeitumstellung', text });
    for (let j = i + 1; j < list.length && list[j].startMs < a.arrival + REST_MIN * MIN; j++) {
      const b = list[j];
      if (b.date < from) continue;
      const gap = (b.startMs - a.endMs) / MIN, travel = a.travelHome + b.travelTo + b.buffer, both = a.work && b.work;
      const earliest = a.arrival + (profile.windDownMin + profile.sleepMin + b.prep + b.travelTo + b.buffer) * MIN;
      const hint = both ? ` Mit Heimfahrt und vollem Schlaf wäre ein Beginn ab ${clock(earliest)} Uhr (${fmtDay(localParts(earliest, tz).date)}) möglich.` : '';
      const base = { date: b.date, a: a.key, b: b.key };
      if (gap < 0) out.push({ ...base, level: 'error', title: 'Zeiten überschneiden sich', text: `${nameOf(a)} endet um ${clock(a.endMs)} Uhr, ${nameOf(b)} beginnt schon um ${clock(b.startMs)} Uhr.${hint}` });
      else if (gap < travel && (both || gap === 0 && travel > 0)) out.push({ ...base, level: 'error', title: 'Nicht genug Zeit dazwischen', text: `${nameOf(a)} endet um ${clock(a.endMs)} Uhr, ${nameOf(b)} beginnt um ${clock(b.startMs)} Uhr. Allein für die Fahrten brauchst du ${fmtDuration(travel)}.${hint}` });
      else if (gap < travel) out.push({ ...base, level: 'warn', title: 'Fahrzeit knapp', text: `Zwischen ${nameOf(a)} und ${nameOf(b)} liegen ${fmtDuration(gap)}, die Fahrten dauern ${fmtDuration(travel)}.` });
      else if (both && gap < REST_MIN) out.push({ ...base, level: 'warn', title: 'Kurze Ruhezeit', text: `Zwischen den Diensten liegen nur ${fmtDuration(gap)}.` });
    }
  }
  for (let i = 0; i <= span + 1; i++) {
    const s = sleepFor(addDays(from, i));
    const day = localParts(s.bed, tz).date;
    if (s.missing >= 15) out.push({
      level: 'warn', date: s.date, sleep: true, title: 'Schlaf zu kurz',
      text: `${fmtDay(s.date)}: ${s.planned ? `Nur ${fmtDuration(s.planned)}` : 'Kein Schlaf'} statt ${fmtDuration(s.need)} möglich${s.planned ? ` (ab ${clock(s.bed)} Uhr${day === s.date ? '' : ' am Vorabend'})` : ''}. Verschiebe einen Termin oder plane eine zusätzliche Ruhephase.`
    });
    const awake = (s.bed - sleepFor(addDays(s.date, -1)).wake) / MIN;
    if (awake < 8 * 60 && s.planned) out.push({
      level: 'info', date: s.date, title: 'Schneller Schichtwechsel',
      text: `Zwischen Aufstehen und Schlafbeginn liegen nur ${fmtDuration(awake)}. Das Einschlafen kann schwerfallen.`
    });
  }
  return out;
}
