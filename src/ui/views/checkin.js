// Morgen-Check-in in fünf kurzen Schritten.
import { fmtDay, fmtDuration } from '../../core/time.js';
import { btn, icon, iconBtn, notice, photo, primary, secondary } from '../components.js';
import { COMPLAINTS, OUTCOMES, assess } from '../../planning/recoveryPlanner.js';

export const CHECK_STEPS = ['sleep', 'quality', 'energy', 'body', 'complaints'];
const SCALES = {
  quality: ['Wie war deine Schlafqualität?', ['Sehr schlecht', 'Schlecht', 'Mittel', 'Gut', 'Sehr gut']],
  energy: ['Wie viel Energie hast du heute?', ['Sehr müde', 'Müde', 'Okay', 'Fit', 'Voller Energie']],
  body: ['Wie fühlt sich dein Körper an?', ['Sehr schwer', 'Schwer', 'Normal', 'Gut', 'Sehr gut']]
};
export function checkinView({ ui }) {
  const c = ui.check, step = CHECK_STEPS[c.step], v = c.values;
  let body;
  if (step === 'sleep') body = `<h1 class="h1">Wie lange hast du geschlafen?</h1>
    <div class="sleep-pick">${iconBtn('minus', '15 Minuten weniger', 'check-sleep:-15')}<output aria-live="polite">${fmtDuration(v.sleepMin)}</output>${iconBtn('plus', '15 Minuten mehr', 'check-sleep:15')}</div>
    <div class="pair"><label class="field"><span>Stunden</span><select data-change="check-h">${Array.from({ length: 17 }, (_, h) => `<option ${h === Math.floor(v.sleepMin / 60) ? 'selected' : ''}>${h}</option>`).join('')}</select></label>
    <label class="field"><span>Minuten</span><select data-change="check-m">${[0, 15, 30, 45].map(m => `<option ${m === v.sleepMin % 60 ? 'selected' : ''}>${m}</option>`).join('')}</select></label></div>${primary('Weiter', 'check-step:1', 'right')}`;
  else if (SCALES[step]) {
    const [q, labels] = SCALES[step];
    body = `<h1 class="h1">${q}</h1><div class="scale" role="group" aria-label="${q}">${labels.map((l, i) => btn(`<i style="height:${28 + i * 18}%"></i><b>${i + 1}</b><small>${l}</small>`, `check-rate:${step}|${i + 1}`, v[step] >= i + 1 ? 'fill' : '', `aria-pressed="${v[step] === i + 1}"`)).join('')}</div>
    ${v[step] ? primary('Weiter', 'check-step:1', 'right') : '<p class="muted">Tippe auf eine Stufe, dann geht es weiter.</p>'}`;
  } else body = `<h1 class="h1">Muskelkater oder Beschwerden?</h1><p>Mehrfachauswahl möglich. Ohne Auswahl gilt: keine.</p>
    <div class="chips stack">${Object.entries(COMPLAINTS).map(([k, x]) => btn(`<span class="box">${v.complaints.includes(k) ? icon('check', 14) : ''}</span>${x.label}`, 'check-complaint:' + k, 'choice', `aria-pressed="${v.complaints.includes(k)}"`)).join('')}</div>
    ${primary('Tag planen', 'check-save', 'calendar')}`;
  return `<section class="glass pane media-top checkin narrow">${photo('bench', '', true)}<div class="inner">
    <p class="eyebrow">Check-in · ${fmtDay(c.date)}</p><div class="steps" role="progressbar" aria-label="Schritt" aria-valuemin="1" aria-valuemax="5" aria-valuenow="${c.step + 1}">${CHECK_STEPS.map((_, i) => `<i class="${i <= c.step ? 'on' : ''}"></i>`).join('')}</div>
    ${body}${c.step ? secondary('Zurück', 'check-step:-1', 'left') : ''}</div></section>`;
}
export function checkinResult({ ui, planner }) {
  const { date } = ui.check, check = planner.state.checkins[date], o = assess(check);
  return `<section class="glass pane media-top checkin narrow">${photo('bench', '', true)}<div class="inner"><p class="eyebrow">Dein Tag ist geplant</p><h1 class="h1">${OUTCOMES[o].label}</h1>
    <p>${OUTCOMES[o].text}</p>${o === 'suspend' ? '' : notice('Die Einschätzung beruht nur auf deinen Angaben. Sie ist keine medizinische Beurteilung.')}
    ${primary('Tagesplan ansehen', 'select-home:' + date, 'right')}${secondary('Angaben ändern', 'checkin:' + date, 'edit')}</div></section>`;
}
