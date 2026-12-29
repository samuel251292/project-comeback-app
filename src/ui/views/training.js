// Trainingsübersicht, Übungsbibliothek und laufende Einheit.
import { addDays, fmtDay, fmtDuration, pad2, startOfWeek } from '../../core/time.js';
import { btn, esc, exFigure, field, icon, iconBtn, notice, photo, primary, row, secondary, title } from '../components.js';
import { SAFETY_NOTE, STAGES } from '../../data/trainingProgram.js';
import { EQUIPMENT, EXERCISES, PATTERNS, ZONES, exerciseById } from '../../data/exercises.js';
import { stageAdvice } from '../../planning/trainingPlanner.js';
import { blockedBy, exerciseHistory, fitting, FOCUS, harderOption, impactBlocked, unitSummary } from '../../planning/programPlanner.js';
import { OUTCOMES } from '../../planning/recoveryPlanner.js';
import { repCount } from '../../training/coach.js';
import { ramadanTraining } from './ramadan.js';
import { currentStep, isTimed, nextWork, remaining, stepMs } from '../../training/session.js';

export const amountText = (ex, goal, uni) => `${goal} ${ex.unit === 's' ? 'Sek.' : 'Wdh.'}${uni ? ' je Seite' : ''}`;
const upcomingList = (planner, date) => {
  const list = []; let d = date;
  while (list.length < 4 && (d = planner.nextTraining(d))) list.push(d);
  return list.length ? list.map(x => { const u = planner.unitFor(x); return row({ ic: u.focus === 'fight' ? 'target' : u.focus === 'mobility' ? 'heart' : 'dumbbell', label: fmtDay(x), sub: `${planner.dayPlan(x).find(i => i.kind === 'training')?.time ?? ''} Uhr · ${u.title} · ca. ${u.minutes} min`, action: 'gym:' + x }); }).join('')
    : `<p>In den nächsten sechs Wochen ist kein Training geplant. Prüfe Trainingsstart und Ziele.</p>${secondary('Trainingsziele öffnen', 'edit:goals')}`;
};
function whyNot(planner, date) {
  const info = planner.dayInfo(date), before = planner.commitments(addDays(date, -1)).some(c => c.work);
  if (info.outcome && info.outcome !== 'regular' && info.outcome !== 'reduced') return OUTCOMES[info.outcome].text;
  if (info.absence?.type === 'sick') return 'Du bist krank gemeldet. Training pausiert, dein Fortschritt bleibt erhalten.';
  if (info.afterNight) return 'Nach dem Nachtdienst geht Erholung vor.';
  if (info.work.length) return 'Neben dem Dienst bleibt heute zu wenig Zeit für Schlaf und eine volle Einheit.';
  if (before) return 'Nach dem frühen Dienst gestern ist heute Erholung eingeplant.';
  return 'Für diesen Tag ist kein Training vorgesehen. Dein Fortschritt bleibt erhalten.';
}
/** Übungen einer Einheit, nach Abschnitten. */
function unitList(unit) {
  let block = '';
  return unitSummary(unit).map(s => {
    const ex = exerciseById(s.ex), head = s.block !== block ? `<h3 class="h3 block">${block = s.block}</h3>` : '';
    const value = s.sets ? `${s.sets} × ${s.goal}${ex.unit === 's' ? ' s' : ''}` : s.count > 1 && s.even ? `${s.count} × ${s.one >= 60 ? s.one / 60 + ' min' : s.one + ' s'}` : fmtShortSec(s.uni ? s.one : s.sec);
    return head + btn(`${exFigure(ex, 'thumb')}<span class="row-main"><b>${ex.name}</b><small>${ex.muscles.slice(0, 2).join(', ') || PATTERNS[ex.pattern]}${s.uni ? ' · je Seite' : ''}</small></span><strong class="row-val">${value}</strong>${icon('right', 18)}`, `exercise:${ex.id}${s.slot ? '|' + s.slot : ''}`, 'recipe-row');
  }).join('');
}
const fmtShortSec = s => s < 60 ? `${s} s` : `${Math.round(s / 6) / 10} min`.replace('.', ',');
/** Geplante Sätze je Bewegungsmuster in dieser Woche. */
function weekVolume(planner, date) {
  const from = startOfWeek(date), sum = {};
  for (let i = 0; i < 7; i++) {
    const d = addDays(from, i); if (!planner.dayInfo(d).training) continue;
    for (const s of unitSummary(planner.unitFor(d))) if (s.sets) { const p = exerciseById(s.ex).pattern; sum[p] = (sum[p] ?? 0) + s.sets; }
  }
  const keys = ['push', 'pull', 'squat', 'hinge', 'core'].filter(k => sum[k]);
  return keys.length ? `<h2 class="h2">Sätze diese Woche</h2><div class="volume">${keys.map(k => `<div><span>${PATTERNS[k]}</span><i><b style="width:${Math.min(100, sum[k] * 10)}%"></b></i><strong>${sum[k]}</strong></div>`).join('')}</div><p class="muted">Für Muskelaufbau nennt die Sportmedizin-Leitlinie ACSM 2026 etwa 10 Sätze je Muskelgruppe und Woche. Nach langer Pause sind weniger sinnvoll.</p>` : '';
}
export function trainingView({ planner, ui, today }) {
  const date = ui.date, info = planner.dayInfo(date), p = planner.state.profile, log = planner.state.logs[date], advice = stageAdvice(p.stage, planner.state.logs), short = ui.short;
  const unit = short ? planner.shortUnit(date) : info.unit;
  const adviceBox = !advice || short ? '' : advice.dir === 'keep' ? notice('Deine letzte Einheit war anstrengend. Bleib vorerst auf dieser Stufe und gönn dir Pausen.')
    : notice(`${advice.dir === 'up' ? 'Zwei Einheiten sind gut gelaufen.' : 'Deine letzte Einheit war anstrengend.'} Möchtest du zu Stufe ${advice.to} wechseln?<br>${btn(`Zu Stufe ${advice.to} wechseln`, 'stage:' + advice.to, 'link')}`);
  const side = `<section class="glass pane"><h2 class="h2">Nächste Einheiten</h2>${upcomingList(planner, date)}
    <h2 class="h2">Dein Plan</h2>${row({ ic: 'target', label: 'Ziele und Häufigkeit', sub: p.trainingGoal === 7 ? 'Jeden freien Tag, rund um die Dienste' : `${p.trainingGoal}× pro Woche`, action: 'edit:goals' })}
    ${row({ ic: 'dumbbell', label: 'Geräte und Vorlieben', sub: p.equipment.map(e => EQUIPMENT[e]).join(', ') || 'Nur Körpergewicht', action: 'edit:gear' })}
    ${row({ ic: 'shield', label: 'Zonen schonen', sub: p.spare.map(z => ZONES[z]).join(', ') || 'Keine', action: 'edit:gear' })}
    ${row({ ic: 'book', label: 'Übungsbibliothek', sub: `${EXERCISES.length} Übungen mit Anleitung`, action: 'page:library' })}
    ${weekVolume(planner, date)}
    <h2 class="h2">Stufen</h2><div class="stages">${Object.entries(STAGES).map(([k, s]) => btn(`<b>${k}</b><span>${{ A: 'Einstieg', B: 'Aufbau', C: 'Fortgeschritten' }[k]}<small>${k === 'A' ? 2 : 3} Sätze · Ausdauer ${s.rounds} × ${s.jump}/${s.walk} s</small></span>`, 'stage:' + k, 'stage', `aria-pressed="${k === p.stage}"`)).join('')}</div>
    <p class="muted">Die Stufe steigt nie automatisch. Nach jeder Einheit fragt dich die App, wie es war, und macht einen Vorschlag.</p></section>`;
  const pane = (img, head, body) => `<div class="two-pane"><section class="glass pane media-top">${photo(img, '', true)}<div class="inner">${head}${body}</div></section>${side}</div>`;
  if (log && (!log.short || short || !info.training)) return pane('rope', title(fmtDay(date), log.short ? 'Kurzprogramm geschafft!' : 'Einheit geschafft!'), `<p>${FOCUS[log.focus].title} · Stufe ${log.stage} · ${fmtDuration(log.minutes)}</p>
    ${Object.entries(log.ex ?? {}).map(([id, sets]) => { const ex = exerciseById(id), up = harderOption(ex, p, planner.state.logs); return row({ ic: 'check', label: ex.name, value: sets.join(' · ') + (ex.unit === 's' ? ' s' : ''), sub: up ? `Bereit für: ${up.name}` : '', action: 'exercise:' + id }); }).join('')}${adviceBox}${primary('Zum Fortschritt', 'page:progress', 'right')}`);
  if (!info.training && !short) return pane('bench', title(fmtDay(date), info.outcome === 'suspend' ? 'Training ausgesetzt' : info.outcome === 'light' ? 'Leichte Bewegung' : 'Heute ist Ruhetag'), `<p>${whyNot(planner, date)}</p>${adviceBox}
    ${info.short ? notice('Wenn du dich fit fühlst, geht ein freiwilliges Kurzprogramm mit 8 Minuten.') + secondary('Kurzprogramm ansehen', `gym:${date}|short`, 'flame') : ''}`);
  return pane(unit.focus === 'fight' ? 'wraps' : 'rope', title(`${date === today ? 'Heute' : fmtDay(date)} · Stufe ${unit.stage}${unit.reduced ? ' reduziert' : ''} · ca. ${unit.minutes} Minuten`, unit.title), `
    ${date > today ? notice('Dieser Tag liegt in der Zukunft. Du kannst die Einheit ausprobieren. Beim Speichern zählt sie für diesen Tag.') : ''}${adviceBox}
    ${p.spare.length ? notice(`<b>Geschont: ${p.spare.map(z => ZONES[z]).join(', ')}.</b> Stark belastende Übungen sind ausgelassen.${impactBlocked(p) && p.sports.includes('rope') ? ' Seilspringen ist deshalb pausiert. Nach ärztlicher Freigabe kannst du es unter „Geräte und Vorlieben“ einschalten.' : ''}`) : ''}
    ${short ? '' : ramadanTraining(planner, date)}${notice(SAFETY_NOTE, 'warn')}${primary('Training starten', 'start', 'play')}${row({ ic: p.coach.on ? 'voice' : 'mute', label: 'Coach-Stimme', sub: p.coach.on ? 'Sagt an und zählt mit' : 'Ausgeschaltet', action: 'edit:coach' })}${unitList(unit)}`);
}

const REASON = { equip: 'Gerät fehlt', impact: 'Sprünge pausiert' };
export function libraryView({ planner, ui }) {
  const p = planner.state.profile, list = EXERCISES.filter(e => ui.pattern === 'all' || e.pattern === ui.pattern);
  return `<section class="glass pane"><h1 class="h1">Übungsbibliothek</h1><div class="chips filter" role="group" aria-label="Bereich">${[['all', 'Alle'], ...Object.entries(PATTERNS)].map(([k, t]) => btn(t, 'pattern:' + k, 'filter-chip', `aria-pressed="${k === ui.pattern}"`)).join('')}</div>
    <div class="library">${list.map(e => { const b = blockedBy(e, p); return btn(`${exFigure(e, 'thumb')}<span class="row-main"><b>${e.name}</b><small>${PATTERNS[e.pattern]} · Stufe ${'ABC'[e.level - 1]}${e.equip ? ' · ' + EQUIPMENT[e.equip] : ''}</small>${b ? `<small class="warn-text">${REASON[b] ?? 'Schont ' + ZONES[b] + ' nicht'}</small>` : ''}</span>${icon('right', 18)}`, 'exercise:' + e.id, 'recipe-row'); }).join('')}</div>
    ${credit}</section>`;
}
export const credit = '<p class="muted">Exercise data by <a href="https://repdb.co" rel="nofollow noopener" target="_blank">RepDB (repdb.co)</a>. Bilder umgefärbt. Kampfsport-Technik: eigene Beschreibungen, Prüfung durch einen Trainer steht noch aus.</p>';

export function exerciseSheet(ex, slot, { profile, logs }) {
  const past = exerciseHistory(ex.id, logs).slice(0, 3), up = harderOption(ex, profile, logs), alt = slot ? fitting(ex.pattern, profile).filter(e => e.id !== ex.id) : [];
  return {
    title: ex.name, kind: 'panel',
    body: `<div class="ex-pair">${ex.images ? Array.from({ length: ex.images }, (_, i) => exFigure({ ...ex, images: 1, id: ex.id }).replace(`${ex.id}-1.webp`, `${ex.id}-${i + 1}.webp`)).join('') : exFigure(ex)}</div>
      <p class="eyebrow">${PATTERNS[ex.pattern]} · Stufe ${'ABC'[ex.level - 1]}${ex.equip ? ' · ' + EQUIPMENT[ex.equip] : ''}</p>${ex.muscles.length ? `<p>${ex.muscles.join(', ')}</p>` : ''}
      ${ex.pattern === 'fight' ? notice('Eigene Beschreibung, noch nicht von einem Trainer geprüft. Übe langsam und ohne Partner.', 'warn') : ''}
      <h3 class="h3">So geht’s</h3><ol class="how">${ex.how.map(h => `<li>${h}</li>`).join('')}</ol>${ex.tips.length ? `<h3 class="h3">Darauf achten</h3><ul class="how">${ex.tips.map(h => `<li>${h}</li>`).join('')}</ul>` : ''}
      ${past.length ? `<h3 class="h3">Zuletzt</h3>${past.map(h => row({ label: fmtDay(h.date), value: h.sets.join(' · ') + (ex.unit === 's' ? ' s' : '') })).join('')}` : ''}
      ${up ? notice(`Du schaffst alle Sätze am oberen Ende. Nächster Schritt: <b>${up.name}</b>.${slot ? '<br>' + btn(`Zu ${up.name} wechseln`, `swap:${slot}|${up.id}`, 'link') : ''}`) : ''}
      ${alt.length ? `<h3 class="h3">Übung tauschen</h3>${alt.map(e => btn(`${exFigure(e, 'thumb')}<span class="row-main"><b>${e.name}</b><small>Stufe ${'ABC'[e.level - 1]}${e.equip ? ' · ' + EQUIPMENT[e.equip] : ''}</small></span>${icon('swap', 18)}`, `swap:${slot}|${e.id}`, 'recipe-row')).join('')}` : ''}${ex.own ? '' : credit}`
  };
}

// ---- Laufende Einheit ----
export const clockText = (s, now) => { const sec = Math.ceil(remaining(s, now) / 1000); return `${pad2(Math.floor(sec / 60))}:${pad2(sec % 60)}`; };
export const ringOffset = (s, now) => stepMs(s) ? 1 - remaining(s, now) / stepMs(s) : 0;
/** Angesagte Kombination, wechselt alle zehn Sekunden. */
export const callText = (s, now) => { const st = currentStep(s), list = exerciseById(st?.ex)?.calls; return st?.calls && list ? list[Math.floor((stepMs(s) - remaining(s, now)) / 10000) % list.length] : ''; };
/** Mitgezählte Wiederholung am Bildschirm. */
export function countText(s, now, coach) {
  const c = coach.on ? repCount(s, now, coach.tempo) : null, st = currentStep(s);
  return !c ? '' : `${st.uni ? `Seite ${c.side}: ` : ''}${c.n ? `${c.n} von ${st.goal}` : 'Bereit machen'}`;
}
export function timerView({ planner, session: s, now, ui, prayer }) {
  const { coach } = planner.state.profile;
  const st = currentStep(s), next = nextWork(s), resting = st.t === 'rest', ex = exerciseById(resting ? next?.ex ?? 'march' : st.ex), done = s.step / s.unit.steps.length;
  const head = st.round ? `Runde ${st.round} von ${st.rounds}` : st.set ? `Satz ${st.set} von ${st.sets}` : resting ? 'Pause' : st.block === 'Aufwärmen' ? 'Vorbereitung' : st.block;
  const nextEx = next && exerciseById(next.ex), then = nextEx ? `${nextEx.name}${next.t === 'reps' ? ` · ${amountText(nextEx, next.goal, next.uni)}` : ` · ${next.sec} Sek.`}` : 'Geschafft';
  const ring = `<div class="ring"><svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="92"/><circle id="ring" cx="100" cy="100" r="92" pathLength="1" stroke-dasharray="1" stroke-dashoffset="${ringOffset(s, now)}"/></svg><div id="clock" role="timer">${clockText(s, now)}</div></div>`;
  const reps = `<div class="stepper reps">${iconBtn('minus', 'Weniger', 'reps:-1', ui.reps > 0 ? '' : 'disabled')}<strong aria-live="polite"><b>${ui.reps}</b> Wdh.${st.uni ? '<small>je Seite</small>' : ''}</strong>${iconBtn('plus', 'Mehr', 'reps:1')}</div>`;
  const pauseText = s.paused && ui.pauseReason ? notice(ui.pauseReason) : prayer ? notice(prayer) : '';
  return `<section class="timer ${st.work ? 'work' : ''}"><div class="timer-figure">${exFigure(ex, resting ? 'dim' : '')}</div><div class="timer-body">
    <div class="session-bar" role="progressbar" aria-label="Fortschritt der Einheit" aria-valuemin="0" aria-valuemax="${s.unit.steps.length}" aria-valuenow="${s.step}"><span style="transform:scaleX(${done})"></span></div>
    <div class="timer-top"><p class="eyebrow">${head}</p>${btn(icon(coach.on ? 'voice' : 'mute'), 'coach-toggle', 'icon-btn', `aria-label="Coach-Stimme" aria-pressed="${coach.on}"`)}</div><h1 class="h1" aria-live="assertive">${resting ? 'Durchatmen' : ex.name}${st.side ? ` <small class="side">${st.side}</small>` : ''}</h1>
    ${st.calls ? `<p class="call" id="call" aria-live="off">${callText(s, now)}</p>` : ''}${isTimed(s) ? ring : `${coach.on ? `<p class="call" id="count" aria-hidden="true">${countText(s, now, coach)}</p>` : ''}${reps}`}
    <p class="cue">${resting ? '' : esc(st.note ?? ex.tips[0] ?? ex.how[0])}</p><p class="muted">${resting ? 'Als Nächstes' : 'Danach'} · ${then}</p>${pauseText}
    ${isTimed(s) || s.paused ? primary(s.paused ? 'Fortsetzen' : 'Pause', 'pause', s.paused ? 'play' : 'pause') : primary('Satz geschafft', 'set-done', 'check')}
    <div class="pair">${secondary('Anleitung', 'exercise:' + ex.id, 'info')}${secondary(resting ? 'Weiter' : st.slot ? 'Übung auslassen' : 'Überspringen', st.slot && !resting ? 'skip-exercise' : 'skip', 'skip')}${isTimed(s) ? '' : secondary('Pause', 'pause', 'pause')}${secondary('Beenden', 'abort', 'x')}</div></div></section>`;
}
export const finishView = ({ session: s }) => `<section class="glass pane media-top narrow">${photo('wraps', '', true)}<div class="inner">${title(s.unit.title, 'Geschafft!')}
  ${Object.entries(s.results).map(([id, sets]) => row({ ic: 'check', label: exerciseById(id).name, value: sets.join(' · ') + (exerciseById(id).unit === 's' ? ' s' : '') })).join('')}
  ${primary('Einheit speichern', 'feedback', 'check')}${secondary('Ohne Speichern beenden', 'abort')}</div></section>`;
export const feedbackForm = () => `<fieldset class="field"><legend>Wie war die Einheit?</legend><div class="chips three">${[['easy', 'Leicht'], ['ok', 'Passend'], ['hard', 'Zu hart']].map(([v, t]) => `<label class="chip"><input type="radio" name="feel" value="${v}" required><span>${t}</span></label>`).join('')}</div></fieldset>
  <fieldset class="field"><legend>Hattest du dabei Beschwerden?</legend><div class="chips three">${[['no', 'Nein'], ['yes', 'Ja']].map(([v, t]) => `<label class="chip"><input type="radio" name="pain" value="${v}" required><span>${t}</span></label>`).join('')}</div></fieldset>
  ${field({ name: 'zone', label: 'Falls ja, wo?', type: 'select', options: [['', 'Keine Angabe'], ...Object.entries(ZONES)] }, '')}`;
