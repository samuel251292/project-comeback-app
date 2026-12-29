// Trainingsübersicht, Intervalltimer und Kraftteil.
import { addDays, fmtDay, fmtDuration, pad2 } from '../../core/time.js';
import { btn, esc, icon, notice, photo, primary, row, secondary, title } from '../components.js';
import { SAFETY_NOTE, STAGES, STRENGTH } from '../../data/trainingProgram.js';
import { stageAdvice } from '../../planning/trainingPlanner.js';
import { OUTCOMES } from '../../planning/recoveryPlanner.js';
import { remaining, stepMs } from '../../training/session.js';

const upcomingList = (planner, date) => {
  const list = []; let d = date;
  while (list.length < 3 && (d = planner.nextTraining(d))) list.push(d);
  return list.length ? list.map(x => row({ ic: 'dumbbell', label: fmtDay(x), sub: `${planner.dayPlan(x).find(i => i.kind === 'training')?.time ?? ''} Uhr · Stufe ${planner.state.profile.stage}`, action: 'gym:' + x })).join('')
    : `<p>In den nächsten sechs Wochen ist kein Training geplant. Prüfe Trainingsstart und Wochenziel im Profil.</p>${secondary('Trainingsziele öffnen', 'edit:goals')}`;
};
function whyNot(planner, date) {
  const info = planner.dayInfo(date), before = planner.commitments(addDays(date, -1)).some(c => c.work);
  if (info.outcome && info.outcome !== 'regular' && info.outcome !== 'reduced') return OUTCOMES[info.outcome].text;
  if (info.absence?.type === 'sick') return 'Du bist krank gemeldet. Training pausiert, dein Fortschritt bleibt erhalten.';
  if (info.afterNight) return 'Nach dem Nachtdienst geht Erholung vor.';
  if (info.work.length) return 'Neben dem Dienst bleibt heute zu wenig Zeit für Schlaf und Training.';
  if (before) return 'Nach dem frühen Dienst gestern ist heute Erholung eingeplant.';
  return 'Für diesen Tag ist kein Training vorgesehen. Dein Fortschritt bleibt erhalten.';
}
export function trainingView({ planner, ui, today }) {
  const date = ui.date, info = planner.dayInfo(date), { unit } = info, p = planner.state.profile, log = planner.state.logs[date], advice = stageAdvice(p.stage, planner.state.logs);
  const adviceBox = !advice ? '' : advice.dir === 'keep' ? notice('Deine letzte Einheit war anstrengend. Bleib vorerst auf dieser Stufe und gönn dir Pausen.')
    : notice(`${advice.dir === 'up' ? 'Zwei Einheiten sind gut gelaufen.' : 'Deine letzte Einheit war anstrengend.'} Möchtest du zu Stufe ${advice.to} wechseln?<br>${btn(`Zu Stufe ${advice.to} wechseln`, 'stage:' + advice.to, 'link')}`);
  const side = `<section class="glass pane"><h2 class="h2">Nächste Einheiten</h2>${upcomingList(planner, date)}
    <h2 class="h2">Stufen</h2><div class="stages">${Object.entries(STAGES).map(([k, s]) => btn(`<b>${k}</b><span>${s.rounds} Runden<small>${s.jump} s Seil · ${s.walk} s Gehen</small></span>`, 'stage:' + k, 'stage', `aria-pressed="${k === p.stage}"`)).join('')}</div>
    <p class="muted">Die Stufe steigt nie automatisch. Nach jeder Einheit fragt dich die App, wie es war, und macht einen Vorschlag.</p></section>`;
  if (log) return `<div class="two-pane"><section class="glass pane media-top">${photo('rope', '', true)}<div class="inner">${title(fmtDay(date), 'Einheit geschafft!')}
    <p>Stufe ${log.stage} · ${log.rounds} Runden · ${fmtDuration(log.minutes)}</p>${adviceBox}${primary('Zum Fortschritt', 'page:progress', 'right')}</div></section>${side}</div>`;
  if (!info.training) return `<div class="two-pane"><section class="glass pane media-top">${photo('bench', '', true)}<div class="inner">${title(fmtDay(date), info.outcome === 'suspend' ? 'Training ausgesetzt' : info.outcome === 'light' ? 'Leichte Bewegung' : 'Heute ist Ruhetag')}
    <p>${whyNot(planner, date)}</p>${adviceBox}</div></section>${side}</div>`;
  return `<div class="two-pane"><section class="glass pane media-top">${photo('rope', '', true)}<div class="inner">${title(`${date === today ? 'Heute' : fmtDay(date)} · Stufe ${unit.stage}${unit.reduced ? ' reduziert' : ''} · ca. ${unit.minutes} Minuten`, 'Seil & Kraft')}
    ${date > today ? notice('Dieser Tag liegt in der Zukunft. Du kannst die Einheit ausprobieren. Beim Speichern zählt sie für diesen Tag.') : ''}${adviceBox}
    ${row({ ic: 'sun', label: 'Aufwärmen', value: '5 Min.' })}${row({ ic: 'dumbbell', label: 'Seilspringen', value: `${unit.rounds} × ${unit.jump} Sek.` })}${row({ ic: 'walk', label: 'Gehpause', value: `je ${unit.walk} Sek.` })}${row({ ic: 'target', label: 'Kraft & Ausklang', value: '1 Runde' })}
    ${notice(SAFETY_NOTE, 'warn')}${primary('Training vorbereiten', 'page:warmup', 'right')}</div></section>${side}</div>`;
}
export const warmupView = () => `<section class="glass pane media-top narrow">${photo('rope', '', true)}<div class="inner">${title('5 Minuten', 'Aufwärmen')}
  <p>Gehe auf der Stelle, kreise die Schultern und hebe langsam die Fersen. Danach beginnt automatisch das erste Intervall.</p>
  <p>Lass den Bildschirm geöffnet. Wechselst du die App, pausiert der Timer von selbst.</p>${primary('Timer starten', 'start', 'play')}</div></section>`;

export function phase(s) {
  if (s.step === 0) return ['Aufwärmen', 'Auf der Stelle gehen und Schultern kreisen.', `${s.unit.jump} Sek. Springen`];
  const last = s.step === s.unit.rounds * 2;
  return s.step % 2 ? ['Seilspringen', 'Flach springen und leise landen.', `${s.unit.walk} Sek. Gehen`] : ['Locker gehen', 'In der Pause locker weitergehen.', last ? 'Kraft' : `${s.unit.jump} Sek. Springen`];
}
export const clockText = (s, now) => { const sec = Math.ceil(remaining(s, now) / 1000); return `${pad2(Math.floor(sec / 60))}:${pad2(sec % 60)}`; };
export const ringOffset = (s, now) => 1 - remaining(s, now) / stepMs(s);
export function timerView({ session: s, now, ui }) {
  const [name, how, then] = phase(s);
  return `<section class="timer ${s.step % 2 ? 'work' : ''}"><div class="timer-photo">${photo('rope', '', true)}</div><div class="timer-body">
    <p class="eyebrow">${s.step ? `Runde ${Math.ceil(s.step / 2)} von ${s.unit.rounds}` : 'Vorbereitung'}</p><h1 class="h1" aria-live="assertive">${name}</h1>
    <div class="ring"><svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="92"/><circle id="ring" cx="100" cy="100" r="92" pathLength="1" stroke-dasharray="1" stroke-dashoffset="${ringOffset(s, now)}"/></svg><div id="clock" role="timer">${clockText(s, now)}</div></div>
    <p>${how}</p><p class="muted">Danach · ${then}</p>
    ${s.paused && ui.autoPaused ? notice('Pausiert, weil du die App verlassen hast.') : ''}
    ${primary(s.paused ? 'Fortsetzen' : 'Pause', 'pause', s.paused ? 'play' : 'pause')}
    <div class="pair">${secondary('Beenden', 'abort', 'x')}${secondary('Phase überspringen', 'skip', 'skip')}</div></div></section>`;
}
export const strengthView = ({ session: s }) => `<section class="glass pane narrow">${title('Nach dem Seilspringen', 'Eine Runde Kraft')}
  ${STRENGTH.map(x => row({ ic: 'dumbbell', label: x.name, value: s.unit.reduced ? x.light : x.full })).join('')}
  <p>Zwischen den Übungen 45–60 Sekunden pausieren. Zum Abschluss drei Minuten locker gehen.</p>
  ${primary('Als abgeschlossen speichern', 'feedback', 'check')}${secondary('Ohne Speichern beenden', 'abort')}</section>`;
export const feedbackForm = `<fieldset class="field"><legend>Wie war die Einheit?</legend><div class="chips three">${[['easy', 'Leicht'], ['ok', 'Passend'], ['hard', 'Zu hart']].map(([v, t]) => `<label class="chip"><input type="radio" name="feel" value="${v}" required><span>${t}</span></label>`).join('')}</div></fieldset>
  <fieldset class="field"><legend>Hattest du dabei Beschwerden?</legend><div class="chips three">${[['no', 'Nein'], ['yes', 'Ja']].map(([v, t]) => `<label class="chip"><input type="radio" name="pain" value="${v}" required><span>${t}</span></label>`).join('')}</div></fieldset>`;
