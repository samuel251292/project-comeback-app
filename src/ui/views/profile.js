// Profil, Fortschritt, Erinnerungen, Daten und Erststart.
import { fmtDay, fmtDuration, fmtNumeric, fmtShort, localParts, toTime, toMinutes, addDays } from '../../core/time.js';
import { bar, btn, empty, esc, icon, notice, photo, primary, row, secondary, title } from '../components.js';
import { GOALS, REMINDER_TYPES } from '../../data/defaults.js';
import { INTOLERANCES } from '../../data/recipes.js';
import { EQUIPMENT, SPORTS, ZONES } from '../../data/exercises.js';
import { FOCUS } from '../../planning/programPlanner.js';
import { CITIES, PRAYERS, PRAYER_METHODS } from '../../planning/prayerPlanner.js';
import { mosqueSearchReady } from '../../integrations/masjidbox.js';
import { localVoices } from '../../training/voice.js';
import { alarmStatus, isNative } from '../../native/bridge.js';
import { credit } from './training.js';
import { progress } from '../../planning/scheduleEngine.js';
import { remindersBetween, reminderText } from '../../reminders/reminders.js';
import { motivation } from './home.js';
import { mosqueNote } from './timeline.js';

const n = (name, label, min, max, o = {}) => ({ name, label, type: 'number', attrs: `min="${min}" max="${max}" step="${o.step ?? 1}"`, ...o });
const TIMEZONES = ['Europe/Vienna', 'Europe/Berlin', 'Europe/Zurich', 'Europe/London', 'Europe/Istanbul', 'Europe/Moscow', 'UTC'];
/** Beschreibt die Formulare des Profils. app.js liest die Werte generisch aus. */
export const PROFILE_FORMS = {
  personal: { title: 'Persönliche Daten', intro: 'Alle Angaben sind freiwillig und bleiben auf diesem Gerät.', fields: [
    { name: 'name', label: 'Vorname', attrs: 'maxlength="40"' }, { name: 'birthDate', label: 'Geburtsdatum', type: 'date' },
    n('heightCm', 'Körpergröße in cm', 80, 250), n('weightKg', 'Gewicht in kg', 25, 400, { step: 0.1 }), n('waistCm', 'Bauchumfang in cm', 30, 250, { step: 0.5 })] },
  goals: { title: 'Trainingsziele', fields: [
    { name: 'goals', label: 'Was möchtest du erreichen?', type: 'multi', options: Object.entries(GOALS) },
    { name: 'fitness', label: 'Fitnesslevel', type: 'choice', options: [['restart', 'Wiedereinstieg'], ['basic', 'Etwas Übung'], ['fit', 'Regelmäßig aktiv']] },
    { name: 'trainingGoal', label: 'Wie oft möchtest du trainieren?', type: 'select', num: true, options: [[1, 'Einmal pro Woche'], [2, 'Zweimal pro Woche'], [3, 'Dreimal pro Woche'], [4, 'Viermal pro Woche'], [5, 'Fünfmal pro Woche'], [6, 'Sechsmal pro Woche'], [7, 'Jeden freien Tag']], hint: 'Die App plant um deine Dienste herum und wechselt fordernde und lockere Tage ab.' }, n('availableMin', 'Verfügbare Zeit pro Einheit in Minuten', 10, 240, { required: true, hint: 'Unter 25 Minuten wird die Einheit gekürzt.' }),
    { name: 'comebackStart', label: 'Tag 1 deines Comebacks', type: 'date' }, { name: 'trainingStart', label: 'Training planen ab', type: 'date' },
    { name: 'sound', label: 'Töne im Timer', type: 'check' }] },
  gear: { title: 'Geräte und Vorlieben', fields: [
    { name: 'equipment', label: 'Was hast du zur Verfügung?', type: 'multi', options: Object.entries(EQUIPMENT) },
    { name: 'sports', label: 'Was machst du gern?', type: 'multi', options: Object.entries(SPORTS) },
    { name: 'spare', label: 'Welche Zonen sollen geschont werden?', type: 'multi', options: Object.entries(ZONES), hint: 'Übungen mit starker Belastung dort werden ausgelassen. Das ersetzt keine ärztliche Abklärung.' },
    { name: 'impactOk', label: 'Sprünge sind für mich freigegeben', type: 'check', hint: 'Nur nötig, wenn Rücken, Hüfte oder Knie geschont werden. Besprich es vorher mit Arzt oder Physiotherapeut.' },
    { name: 'shortUnits', label: 'Kurzprogramm an Diensttagen', type: 'check', hint: 'Freiwillige 8 Minuten, wenn daneben genug Schlaf bleibt.' }] },
  prayer: { title: 'Gebetszeiten', intro: 'Hast du eine Moschee gewählt, gelten ihre Zeiten. Sonst rechnet die App selbst. Berechnete Zeiten können abweichen, gleiche sie mit den Korrekturen an.', fields: [
    { name: 'prayer.on', label: 'Gebetszeiten anzeigen', type: 'check' }, { name: 'prayer.city', label: 'Ort', type: 'select', options: Object.entries(CITIES).map(([k, c]) => [k, c[0]]) },
    n('prayer.lat', 'Breitengrad (nur bei eigenen Koordinaten)', -65, 65, { step: 'any' }), n('prayer.lon', 'Längengrad (nur bei eigenen Koordinaten)', -180, 180, { step: 'any' }),
    { name: 'prayer.method', label: 'Berechnung', type: 'select', options: Object.entries(PRAYER_METHODS) }, { name: 'prayer.madhab', label: 'Asr', type: 'choice', options: [['shafi', 'Standard'], ['hanafi', 'Hanafi']] },
    ...Object.entries(PRAYERS).map(([k, t]) => n('prayer.' + k, `${t}: Korrektur in Minuten`, -60, 60, { required: true }))] },
  coach: { title: 'Coach-Stimme', action: 'coach-test', actionLabel: 'Probe hören',
    get intro() { return localVoices().length ? 'Der Coach sagt Übungen an, zählt in Echtzeit mit und gibt Technik-Tipps. Während er etwas erklärt, läuft die Zählung still weiter.' : 'Auf diesem Gerät ist keine deutsche Stimme installiert. Du kannst sie in den Geräteeinstellungen unter Sprachausgabe laden. Bis dahin zählt der Coach nur am Bildschirm.'; },
    get fields() { return [
      { name: 'coach.on', label: 'Coach-Stimme im Training', type: 'check' }, { name: 'coach.tips', label: 'Technik-Tipps ansagen', type: 'check' },
      { name: 'coach.tempo', label: 'Tempo bei Wiederholungen', type: 'choice', options: [['slow', 'Langsam'], ['normal', 'Normal'], ['fast', 'Zügig']], hint: 'Langsam 4,5, normal 3,5, zügig 2,5 Sekunden pro Wiederholung.' },
      { name: 'coach.voice', label: 'Stimme', type: 'select', options: [['', 'Automatisch'], ...localVoices().map(v => [v.voiceURI, v.name])], hint: 'Nur Stimmen, die auf deinem Gerät laufen. Es wird nichts ins Internet gesendet.' }]; } },
  ramadan: { title: 'Ramadan', intro: 'Die App plant Suhoor, Iftar, Schlaf und Training nach deinen Gebetszeiten. Der Beginn ist berechnet und kann sich durch die Mondsichtung um einen Tag verschieben. Mit Vorerkrankung, Medikamenten oder in der Schwangerschaft sprich vor dem Fasten und Trainieren mit deinem Arzt.', fields: [
    { name: 'ramadan.on', label: 'Plan auf Ramadan umstellen', type: 'check' }, { name: 'ramadan.start', label: 'Erster Fastentag', type: 'date' }, { name: 'ramadan.end', label: 'Letzter Fastentag', type: 'date' },
    { name: 'ramadan.training', label: 'Training', type: 'choice', options: [['after', 'Nach Iftar'], ['before', 'Vor Iftar']], hint: 'Nach Iftar kannst du davor essen und trinken. Vor Iftar plant die App nur lockere, kürzere Einheiten.' },
    { name: 'ramadan.tarawih', label: 'Tarawih einplanen', type: 'check', hint: 'Eine Stunde nach Ischa. Das Training weicht aus.' }] },
  work: { title: 'Arbeit und Alltag', fields: [
    { name: 'workStyle', label: 'Arbeitsweise', type: 'choice', options: [['shift', 'Schichtarbeit'], ['regular', 'Regelmäßige Arbeitszeiten']] },
    n('travelMin', 'Übliche Fahrzeit in Minuten', 0, 600, { required: true, hint: 'Gilt, wenn beim Einsatzort nichts eingetragen ist.' }), n('prepMin', 'Vorbereitung vor der Abfahrt in Minuten', 0, 240, { required: true }),
    { name: 'timezone', label: 'Zeitzone', type: 'select', options: TIMEZONES.map(t => [t, t.replace('Europe/', '').replace('Vienna', 'Wien')]) }] },
  sleep: { title: 'Schlaf', fields: [
    { name: 'sleepMin', label: 'Gewünschte Schlafdauer', type: 'select', num: true, options: Array.from({ length: 25 }, (_, i) => [240 + i * 15, 0]).concat([[615, 0], [630, 0], [660, 0], [720, 0]]).map(([m]) => [m, fmtDuration(m)]) },
    { name: 'wakeTime', label: 'Bevorzugte Aufstehzeit', type: 'time', required: true, hint: 'Der Schlafbeginn wird daraus berechnet.' }, { name: 'wakeBeforeNight', label: 'Aufstehzeit vor Nachtdiensten', type: 'time', required: true },
    n('windDownMin', 'Zeit zum Abschalten nach der Heimkehr in Minuten', 0, 180, { required: true }),
    { name: 'restStart', label: 'Tägliche Ruhephase von', type: 'time', cls: 'half' }, { name: 'restEnd', label: 'bis', type: 'time', cls: 'half' }] },
  diet: { title: 'Ernährung', fields: [
    { name: 'diet.halal', label: 'Halal', type: 'check' }, { name: 'diet.vegetarian', label: 'Vegetarisch', type: 'check' }, { name: 'diet.vegan', label: 'Vegan', type: 'check' },
    { name: 'diet.intolerances', label: 'Unverträglichkeiten', type: 'multi', options: Object.entries(INTOLERANCES) },
    { name: 'diet.exclude', label: 'Ausgeschlossene Zutaten', list: true, hint: 'Mit Beistrich trennen, z. B. Banane, Skyr' },
    { name: 'hydration', label: 'Flüssigkeitsroutine', type: 'check', hint: 'Zählt Gläser auf der Ernährungsseite.' }, n('hydrationGoal', 'Dein Ziel in Gläsern pro Tag', 1, 30, { required: true })] }
};

export function profileView({ planner, today, account }) {
  const { state } = planner, p = state.profile, s = progress(planner, today);
  const next = planner.sleepFor(addDays(today, 1)), diet = [p.diet.halal && 'Halal', p.diet.vegetarian && 'Vegetarisch', p.diet.vegan && 'Vegan'].filter(Boolean).join(', ');
  return `<div class="two-pane"><section class="glass pane media-top">${photo('wraps', '', true)}<div class="inner">${title('Rebuild. Rise. Return.', esc(p.name) || 'Dein Profil')}
    ${state.sample ? notice(`Du siehst das Beispielprofil. ${btn('Eigenes Profil anlegen', 'start-own', 'link')}`) : ''}
    <div class="kpis"><div><b>${s.total}</b><small>Einheiten</small></div><div><b>${s.minutes}</b><small>Minuten</small></div><div><b>${s.streak}</b><small>in Serie</small></div></div>
    ${row({ ic: 'chart', label: 'Fortschritt', sub: `${s.thisWeek} von ${s.goal} diese Woche`, action: 'page:progress' })}
    ${row({ ic: 'bell', label: 'Erinnerungen', sub: state.reminders.inbox.some(i => !i.read) ? '<span class="warn-text">Neue Hinweise</span>' : state.reminders.enabled ? isNative ? 'Aktiv' : 'Aktiv, solange die App geöffnet ist' : 'Ausgeschaltet', action: 'page:reminders' })}
    ${row({ ic: 'clock', label: 'Wecker', sub: !isNative ? 'Nur in der Android-App' : state.alarm.on ? esc(alarmStatus().sound) || 'Mitgelieferter Ton' : 'Ausgeschaltet', action: 'page:alarm' })}
    ${row({ ic: 'user', label: 'Konto und Sicherung', sub: !account.meta?.refresh ? 'Damit nichts verloren geht' : account.meta.conflict ? '<span class="warn-text">Zwei verschiedene Stände</span>' : account.meta.on ? account.meta.error ? 'Sicherung wartet auf Verbindung' : 'Wird automatisch gesichert' : 'Sicherung ausgeschaltet', action: 'page:account' })}
    ${row({ ic: 'shield', label: 'Daten und Datenschutz', sub: 'Export, Import, Sicherung, Löschen', action: 'page:data' })}</div></section>
    <section class="glass pane"><h2 class="h2">Einstellungen</h2>
    ${row({ ic: 'user', label: 'Persönliche Daten', sub: [p.heightCm && p.heightCm + ' cm', p.weightKg && p.weightKg.toLocaleString('de-AT') + ' kg'].filter(Boolean).join(' · ') || 'Freiwillig', action: 'edit:personal' })}
    ${row({ ic: 'target', label: 'Trainingsziele', sub: `${p.goals.map(g => GOALS[g]).join(', ') || 'Noch keine gewählt'} · ${p.trainingGoal === 7 ? 'jeden freien Tag' : p.trainingGoal + '× pro Woche'}`, action: 'edit:goals' })}
    ${row({ ic: 'dumbbell', label: 'Geräte und Vorlieben', sub: [p.equipment.length ? p.equipment.map(e => EQUIPMENT[e]).join(', ') : 'Nur Körpergewicht', p.spare.length && 'schont ' + p.spare.map(z => ZONES[z]).join(', ')].filter(Boolean).join(' · '), action: 'edit:gear' })}
    ${row({ ic: 'voice', label: 'Coach-Stimme', sub: p.coach.on ? 'Sagt an und zählt mit' : 'Ausgeschaltet', action: 'edit:coach' })}
    ${row({ ic: 'work', label: 'Arbeit und Alltag', sub: `${p.workStyle === 'shift' ? 'Schichtarbeit' : 'Regelmäßige Arbeitszeiten'} · Fahrzeit ${fmtDuration(p.travelMin)}`, action: 'edit:work' })}
    ${row({ ic: 'place', label: 'Einsatzorte', sub: state.locations.map(l => esc(l.name)).join(', ') || 'Noch keine', action: 'page:locations' })}
    ${row({ ic: 'bed', label: 'Schlaf', sub: `${fmtDuration(p.sleepMin)} · aufstehen ${p.wakeTime} · heute schlafen ab ${localParts(next.bed, planner.tz).time}`, action: 'edit:sleep' })}
    ${row({ ic: 'apple', label: 'Ernährung', sub: diet || 'Keine Vorgaben', action: 'edit:diet' })}
    ${row({ ic: 'prayer', label: 'Gebetszeiten', sub: !p.prayer.on ? 'Ausgeschaltet' : state.mosque ? 'Zeiten deiner Moschee' : 'Berechnet für ' + CITIES[p.prayer.city][0], action: 'edit:prayer' })}
    ${row({ ic: 'moon', label: 'Ramadan', sub: p.ramadan.on && p.ramadan.end >= today ? `${fmtNumeric(p.ramadan.start)} bis ${fmtNumeric(p.ramadan.end)}` : 'Ausgeschaltet', action: 'edit:ramadan' })}
    ${row({ ic: 'place', label: 'Deine Moschee', sub: state.mosque ? esc(state.mosque.name) : mosqueSearchReady() ? 'Moschee suchen und auswählen' : 'In Vorbereitung', action: 'page:mosque' })}
    <p class="muted">PROJECT COMEBACK 0.13.0 · ${isNative ? 'Android-App' : 'Lokale Version'}</p>${credit}</section></div>`;
}
export function progressView({ planner, today }) {
  const s = progress(planner, today), max = Math.max(s.goal, ...s.weeks.map(w => w.count), 1), { logs } = planner.state;
  return `<div class="two-pane"><section class="glass pane">${title('Dein Comeback', 'Fortschritt')}<p>${motivation(s)}</p>${bar(s.thisWeek, s.goal, 'Wochenziel')}
    <div class="kpis"><div><b>${s.total}</b><small>Einheiten</small></div><div><b>${s.minutes}</b><small>Minuten</small></div><div><b>${s.streak}</b><small>in Serie</small></div></div>
    <h2 class="h3">Training pro Woche</h2><ol class="chart" style="--max:${max}">${s.weeks.map(w => `<li><b>${w.count}</b><i style="height:${100 * w.count / max}%"></i><small>${w.from.slice(8)}.${w.from.slice(5, 7)}.</small></li>`).join('')}</ol>
    <p class="muted">Woche ab dem jeweiligen Montag. Dienste, Krankheit und Erholungstage unterbrechen deine Serie nicht.</p></section>
    <section class="glass pane"><h2 class="h2">Abgeschlossen</h2>${Object.keys(logs).sort().reverse().map(d => row({ ic: 'check', label: fmtDay(d) + ' ' + d.slice(0, 4), sub: `${FOCUS[logs[d].focus].title} · Stufe ${logs[d].stage}${logs[d].feel ? ' · ' + { easy: 'leicht', ok: 'passend', hard: 'zu hart' }[logs[d].feel] : ''}`, value: fmtDuration(logs[d].minutes) })).join('') || empty('dumbbell', 'Hier erscheint deine erste Einheit.', secondary('Zum Training', 'page:gym'))}</section></div>`;
}
export function remindersView({ planner, now, notifier, today }) {
  const r = planner.state.reminders, perm = notifier.permission(), soon = remindersBetween(planner, now, now + 24 * 3600000).slice(0, 6);
  return `<div class="two-pane"><section class="glass pane">${title('', 'Erinnerungen')}
    ${isNative ? '<p>Dein Handy meldet sich auch, wenn die App geschlossen ist.</p>' + row({ ic: 'clock', label: 'Wecker', sub: planner.state.alarm.on ? 'Eingeschaltet' : 'Ausgeschaltet', action: 'page:alarm' }) : notice('<b>Kein Wecker.</b> Eine Web-App kann dein Handy nicht verlässlich wecken. Erinnerungen erscheinen nur, solange die App geöffnet ist. Stell zum Aufstehen und für den Dienst immer einen echten Wecker.', 'warn')}
    <label class="switch"><span>Erinnerungen aktiv</span><input type="checkbox" data-change="rem-all" ${r.enabled ? 'checked' : ''}><i aria-hidden="true"></i></label>
    ${isNative ? perm === 'granted' ? '' : notice('Benachrichtigungen sind gesperrt. Erinnerungen erscheinen nur in der App.', 'warn') + secondary('Benachrichtigungen erlauben', 'notify-allow', 'bell') : perm === 'default' ? `<p>Auf Wunsch zeigt auch das System eine Benachrichtigung, während die App im Hintergrund offen ist.</p>${secondary('Benachrichtigungen erlauben', 'notify-allow', 'bell')}` : `<p class="muted">${{ granted: 'System-Benachrichtigungen sind erlaubt.', denied: 'System-Benachrichtigungen sind im Browser gesperrt. Hinweise in der App funktionieren trotzdem.', unsupported: 'Dieser Browser bietet hier keine System-Benachrichtigungen. Hinweise in der App funktionieren trotzdem.' }[perm]}</p>`}
    <h2 class="h3">Automatisch aus dem Tagesplan</h2>
    ${Object.entries(REMINDER_TYPES).map(([k, d]) => `<div class="rem"><label class="switch"><span>${d.label}</span><input type="checkbox" data-change="rem-on:${k}" ${r.types[k].on ? 'checked' : ''} ${r.enabled ? '' : 'disabled'}><i aria-hidden="true"></i></label>
      <label class="lead"><span class="sr">Vorlauf ${d.label}</span><select data-change="rem-lead:${k}" ${r.enabled && r.types[k].on ? '' : 'disabled'}>${[...new Set([0, 5, 10, 15, 30, 45, 60, 90, 120, r.types[k].lead])].sort((a, b) => a - b).map(m => `<option value="${m}" ${m === r.types[k].lead ? 'selected' : ''}>${m ? m + ' min vor' : 'pünktlich'}</option>`).join('')}</select></label></div>`).join('')}
    <p class="muted">Eine einzelne Uhrzeit änderst du, indem du den Eintrag im Tagesplan verschiebst.</p></section>
    <section class="glass pane"><h2 class="h2">Eigene Erinnerungen</h2>
    ${r.custom.map(c => row({ ic: 'clock', label: esc(c.title), sub: `${c.date ? fmtNumeric(c.date) : 'Täglich'}${c.lead ? ` · ${c.lead} min vorher` : ''}${c.on ? '' : ' · aus'}`, value: c.time, action: 'custom:' + c.id })).join('') || empty('clock', 'Noch keine eigenen Erinnerungen.')}
    ${primary('Erinnerung hinzufügen', 'custom:new', 'plus')}
    <h2 class="h2">Nächste 24 Stunden</h2>${soon.map(x => row({ ic: 'bell', label: esc(x.title), sub: x.lead ? `${x.lead} min vor ${x.time} Uhr` : 'pünktlich', value: localParts(x.ms, planner.tz).time })).join('') || '<p>Keine Erinnerungen geplant.</p>'}${soon.some(x => x.id.includes('prayer-')) ? mosqueNote(planner, [today, addDays(today, 1)].flatMap(d => planner.dayPlan(d))) : ''}
    <h2 class="h2">Zuletzt</h2>${r.inbox.slice(0, 8).map(x => { const l = localParts(x.ms, planner.tz); return row({ ic: x.missed ? 'alert' : 'check', label: esc(x.title), sub: `${fmtShort(l.date)}, ${l.time} Uhr${x.missed ? ' · App war geschlossen' : ''}` }); }).join('') || '<p>Noch keine Hinweise.</p>'}</section></div>`;
}
/** In einem fremden Rahmen eingebettet sind Downloads gesperrt. */
const embedded = (() => { try { return globalThis.self !== globalThis.top; } catch { return true; } })();
export function dataView({ store, planner, account }) {
  const b = store.backupInfo(), s = planner.state;
  return `<div class="two-pane"><section class="glass pane">${title('', 'Daten und Datenschutz')}
    <p>${account.meta?.on ? `Deine Daten liegen ${isNative ? 'auf diesem Handy' : 'in diesem Browser'} und als Sicherung in deinem Konto. Arbeitgeber bekommen nichts davon.` : `Alles bleibt ${isNative ? 'auf diesem Handy' : 'in diesem Browser'}. Ohne Sicherung im Konto überträgt die App keine Profil-, Dienst- oder Gesundheitsdaten. Arbeitgeber bekommen nie etwas davon. Löschst du ${isNative ? 'die App' : 'die Browserdaten'}, ist dein Stand weg.`}${mosqueSearchReady() ? ' Bei der Moscheesuche fragt die App Masjidbox nach dem Ort oder Namen und lädt danach die Zeiten deiner Moschee.' : ''}</p>
    ${row({ ic: 'user', label: 'Konto und Sicherung', sub: account.meta?.on ? 'Wird automatisch gesichert' : 'Damit nichts verloren geht', action: 'page:account' })}
    ${store.persistent ? '' : notice('Dieser Browser erlaubt hier kein dauerhaftes Speichern. Exportiere deine Daten, bevor du die Seite schließt.', 'warn')}
    ${embedded ? primary('Daten als Text kopieren', 'export-copy', 'copy') + '<p class="muted">Füge den Text in eine Notiz ein. Datei-Downloads sind in dieser Ansicht gesperrt.</p>' : primary('Daten exportieren', 'export', 'download') + secondary('Als Text kopieren', 'export-copy', 'copy')}
    <label class="btn secondary file">${icon('upload', 20)}<span>Sicherung importieren</span><input type="file" accept="application/json,.json" data-change="import"></label>${secondary('Gesicherten Text einfügen', 'import-text', 'upload')}
    ${b ? row({ ic: 'undo', label: 'Automatische Sicherung laden', sub: `${esc(b.reason)} · ${fmtNumeric(b.at.slice(0, 10))}`, action: 'restore' }) : ''}</section>
    <section class="glass pane"><h2 class="h2">Gespeichert</h2>${row({ label: 'Dienste und Termine', value: s.events.length })}${row({ label: 'Check-ins', value: Object.keys(s.checkins).length })}${row({ label: 'Trainingseinheiten', value: Object.keys(s.logs).length })}
    <h2 class="h2">Zurücksetzen</h2>${secondary('Beispielprofil laden', 'load-sample', 'user')}${btn(`${icon('trash', 20)}<span>Alle Daten löschen</span>`, 'wipe', 'btn danger')}
    <h2 class="h2">TOWERO</h2><p>Geplant: Dienstplan aus TOWERO übernehmen. Die Schnittstelle liest dann nur Dienstzeiten und gibt nichts zurück. Noch nicht verfügbar.</p></section></div>`;
}
export const welcomeView = ({ store }) => `<section class="welcome"><img class="hero-img" src="assets/img/hero-900.webp" srcset="assets/img/hero-900.webp 900w, assets/img/hero-1672.webp 1672w" sizes="100vw" alt="" width="1672" height="941">
  <div><p class="eyebrow">Rebuild. Rise. Return.</p><h1>Dein Plan passt sich an dein Leben an.</h1><p>Trag Dienste, Schlafbedarf und Ziele einmal ein. Du bekommst jeden Tag einen Ablauf, der dazu passt.</p>
  ${primary('Profil anlegen', 'start-own', 'right')}${secondary('Anmelden', 'page:account', 'user')}${secondary('Beispielprofil ansehen', 'load-sample')}
  <label class="btn secondary file">${icon('upload', 20)}<span>Sicherung importieren</span><input type="file" accept="application/json,.json" data-change="import"></label>
  ${store.persistent ? '' : notice('Dieser Browser speichert hier nicht dauerhaft.', 'warn')}</div></section>`;
