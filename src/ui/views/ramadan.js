// Hinweise zum Ramadan auf Startseite, Ernährung und Training.
import { addDays, fmtDay, localParts } from '../../core/time.js';
import { btn, notice } from '../components.js';
import { inRamadan, nextRamadan, ramadanDay } from '../../planning/ramadanPlanner.js';

export const fastText = (planner, date) => { const f = planner.fastFor(date), t = ms => localParts(ms, planner.tz).time; return `Fasten von ${t(f.fajr)} bis ${t(f.iftar)} Uhr.`; };

export function ramadanNotice(planner, date, today) {
  const p = planner.state.profile;
  if (inRamadan(date, p)) {
    const fast = planner.fastFor(date), skipped = p.ramadan.skip.includes(date);
    return notice(`<b>Ramadan, Tag ${ramadanDay(date, p)}.</b> ${fast ? fastText(planner, date) : skipped ? 'An diesem Tag fastest du nicht.' : 'Für diesen Tag fehlen die Gebetszeiten.'}${date >= today && (fast || skipped) ? `<br>${btn(skipped ? 'Doch fasten' : 'An diesem Tag nicht fasten', 'fast-skip:' + date, 'link')}` : ''}`);
  }
  if (date !== today || p.ramadan.on || !(p.prayer.on || p.diet.halal)) return '';
  const next = nextRamadan(today);
  if (p.ramadan.hint === next.start || addDays(today, 14) < next.start) return '';
  return notice(`<b>${next.start > today ? `Ramadan beginnt voraussichtlich am ${fmtDay(next.start)}.` : 'Es ist Ramadan.'}</b> Die App kann Essen, Schlaf und Training darauf umstellen.<br>${btn('Einrichten', 'edit:ramadan', 'link')} ${btn('Nicht anzeigen', 'ramadan-later:' + next.start, 'link')}`);
}
export const ramadanTraining = (planner, date) => planner.fastFor(date) ? notice(`<b>${planner.fastMode(date) === 'before' ? 'Locker vor Iftar.' : 'Training nach Iftar.'}</b> ${planner.fastMode(date) === 'before' ? `${planner.state.profile.ramadan.training === 'after' ? 'Nach Iftar bleibt heute bis zum Schlafen zu wenig Zeit. ' : ''}Die Einheit ist verkürzt, damit du danach gleich essen und trinken kannst.` : 'Trink vorher und währenddessen.'} Im Ramadan hältst du dein Niveau, die Zielwerte steigen nicht. Bei Schwindel, Verwirrung oder Herzrasen sofort aufhören, trinken und Hilfe holen.`, 'warn') : '';
