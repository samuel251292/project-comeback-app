// Inhalte der Dialoge: Dienst, Einsatzort, Aufgabe, Änderungsvorschau, Einstellungen.
import { fmtDay, fmtDuration, fmtShort, localParts, isTime, isDate } from '../core/time.js';
import { btn, esc, field, icon, KIND_ICON, notice, primary, row, secondary } from './components.js';
import { EVENT_TYPES } from '../data/defaults.js';
import { resolveEvent } from '../planning/events.js';
import { FROM_MOSQUE } from '../planning/prayerPlanner.js';
import { mosqueCredit } from './views/mosque.js';
import { PROFILE_FORMS } from './views/profile.js';

const minutes = (name, label, v, std) => field({ name, label, type: 'number', attrs: 'min="0" max="600"', placeholder: `${std}`, cls: 'half' }, v);

/** Formular für Dienste, Abwesenheiten und Termine. draft kann mehrere Tage enthalten. */
export function eventForm(draft, { state, isNew, series }) {
  const loc = state.locations.find(l => l.id === draft.locationId), many = draft.dates?.length > 1;
  const std = { to: loc?.travelTo ?? state.profile.travelMin, home: loc?.travelHome ?? state.profile.travelMin };
  const differs = !!(draft.actualStart || draft.actualEnd), repeat = draft.repeat;
  const mode = !repeat ? 'none' : repeat.unit === 'weeks' ? (repeat.every === 1 ? 'week' : repeat.every === 2 ? 'week2' : 'days') : repeat.every === 1 ? 'day' : 'days';
  const every = repeat ? (repeat.unit === 'weeks' ? repeat.every * 7 : repeat.every) : 4;
  return {
    title: isNew ? 'Eintrag hinzufügen' : 'Eintrag bearbeiten', kind: 'panel', submit: 'event',
    body: `<div class="event-form" data-type="${draft.type}" data-differs="${differs}" data-repeat="${mode}">
      ${series ? field({ name: 'scope', label: 'Was möchtest du ändern?', type: 'choice', options: [['one', `Nur ${fmtShort(series)}`], ['all', 'Ganze Serie']] }, 'one') : ''}
      ${field({ name: 'type', label: 'Art', type: 'choice', options: Object.entries(EVENT_TYPES).map(([k, t]) => [k, t.label]) }, draft.type)}
      ${field({ name: 'title', label: 'Bezeichnung', attrs: 'maxlength="80"', placeholder: EVENT_TYPES[draft.type].label }, draft.title === EVENT_TYPES[draft.type].label ? '' : draft.title)}
      ${many ? `<p class="field"><b>${draft.dates.length} Tage:</b> ${draft.dates.map(fmtShort).join(', ')}</p>` : field({ name: 'date', label: 'Datum', type: 'date', required: true }, draft.date)}
      <div class="timed">
        ${field({ name: 'locationId', label: 'Einsatzort', type: 'select', options: [['', 'Kein Ort'], ...state.locations.map(l => [l.id, l.name])] }, draft.locationId ?? '')}
        <div class="halves">${field({ name: 'officialStart', label: '<span class="w">Offizieller </span>Beginn', type: 'time', cls: 'half' }, draft.officialStart)}${field({ name: 'officialEnd', label: '<span class="w">Offizielles </span>Ende', type: 'time', cls: 'half' }, draft.officialEnd)}</div>
        <div class="shift-only">${field({ name: 'differs', label: 'Tatsächliche Zeiten weichen ab', type: 'check', hint: 'Dein Tag wird nach den tatsächlichen Zeiten geplant.' }, differs)}
        <div class="halves actual">${field({ name: 'actualStart', label: 'Tatsächlicher Beginn', type: 'time', cls: 'half' }, draft.actualStart)}${field({ name: 'actualEnd', label: 'Tatsächliches Ende', type: 'time', cls: 'half' }, draft.actualEnd)}</div></div>
        <div class="halves">${minutes('travelTo', 'Hinfahrt (min)', draft.travelTo, EVENT_TYPES[draft.type].work ? std.to : 0)}${minutes('travelHome', 'Heimfahrt (min)', draft.travelHome, EVENT_TYPES[draft.type].work ? std.home : 0)}</div>
        <div class="halves shift-only">${minutes('prep', 'Vorbereitung (min)', draft.prep, state.profile.prepMin)}<p class="half muted">Leere Felder übernehmen die Werte vom Einsatzort oder aus dem Profil.</p></div>
        <div class="calc" aria-live="polite">${eventSummary(draft, state)}</div>
      </div>
      ${many ? '' : `${field({ name: 'repeat', label: 'Wiederholung', type: 'select', options: [['none', 'Keine'], ['day', 'Täglich'], ['week', 'Jede Woche'], ['week2', 'Alle zwei Wochen'], ['days', 'Alle … Tage']] }, mode)}
      <div class="halves repeat">${field({ name: 'every', label: 'Abstand in Tagen', type: 'number', attrs: 'min="1" max="365"', cls: 'half every' }, every)}${field({ name: 'until', label: 'Letzter Tag', type: 'date', cls: 'half', hint: 'Leer = ohne Ende' }, repeat?.until)}</div>`}
      ${field({ name: 'notes', label: 'Notizen', type: 'textarea' }, draft.notes)}
      ${isNew ? '' : `<div class="pair">${secondary('Duplizieren', 'event-copy', 'copy')}${btn(`${icon('trash', 20)}<span>Löschen</span>`, 'event-delete', 'btn danger')}</div>`}
      <p class="form-error" role="alert" hidden></p></div>`,
    footer: `<button class="btn primary"><span>Änderungen prüfen</span>${icon('right', 20)}</button>`
  };
}
export function eventSummary(e, state) {
  if (EVENT_TYPES[e.type].absence || !isTime(e.officialStart) || !isTime(e.officialEnd) || !isDate(e.date)) return '';
  const c = resolveEvent(e, e.date, state.locations, state.profile), t = ms => localParts(ms, state.profile.timezone).time;
  const plusDay = ms => localParts(ms, state.profile.timezone).date > e.date ? ' (+1)' : '';
  return `${c.prep ? `<span>Fertig machen <b>${t(c.leave)}</b></span>` : ''}<span>Abfahrt <b>${t(c.departure)}</b></span><span>Beginn <b>${t(c.startMs)}</b></span><span>Ende <b>${t(c.endMs)}${plusDay(c.endMs)}</b></span><span>Zu Hause <b>${t(c.arrival)}${plusDay(c.arrival)}</b></span>`;
}
export function readEvent(form, base) {
  const f = new FormData(form), type = f.get('type'), timed = !EVENT_TYPES[type].absence, work = EVENT_TYPES[type].work;
  const num = k => f.get(k) === '' || f.get(k) === null ? null : Math.round(Number(f.get(k))), differs = work && f.get('differs') === 'on', rep = f.get('repeat') ?? 'none';
  const units = { day: ['days', 1], week: ['weeks', 1], week2: ['weeks', 2], days: ['days', Math.max(1, num('every') || 1)] }[rep];
  return {
    ...base, type, title: f.get('title')?.trim() || EVENT_TYPES[type].label, date: f.get('date') ?? base.date, locationId: timed ? f.get('locationId') ?? '' : '',
    officialStart: timed ? f.get('officialStart') : '', officialEnd: timed ? f.get('officialEnd') : '', actualStart: differs ? f.get('actualStart') : '', actualEnd: differs ? f.get('actualEnd') : '',
    travelTo: timed ? num('travelTo') : null, travelHome: timed ? num('travelHome') : null, prep: work ? num('prep') : null, notes: f.get('notes') ?? '',
    repeat: units ? { unit: units[0], every: units[1], until: f.get('until') || '', except: base.repeat?.except ?? [] } : null
  };
}
export function checkEvent(e) {
  if (!e.dates && !isDate(e.date)) return 'Bitte ein gültiges Datum eintragen.';
  if (EVENT_TYPES[e.type].absence) return '';
  if (!isTime(e.officialStart) || !isTime(e.officialEnd)) return 'Bitte Beginn und Ende eintragen.';
  if (!EVENT_TYPES[e.type].work && e.officialStart === e.officialEnd) return 'Beginn und Ende sind gleich.';
  if ([e.travelTo, e.travelHome].some(v => v !== null && !(v >= 0 && v <= 600))) return 'Fahrzeiten müssen zwischen 0 und 600 Minuten liegen.';
  if (e.prep !== null && !(e.prep >= 0 && e.prep <= 240)) return 'Die Vorbereitung muss zwischen 0 und 240 Minuten liegen.';
  if (e.repeat?.until && e.repeat.until < e.date) return 'Der letzte Tag liegt vor dem Beginn der Serie.';
  return '';
}

export function locationForm(l, isNew) {
  const half = (name, label, type) => field({ name, label, type, cls: 'half', attrs: type === 'number' ? 'min="0" max="600"' : '' }, l[name]);
  return {
    title: isNew ? 'Einsatzort hinzufügen' : 'Einsatzort bearbeiten', kind: 'panel', submit: 'location',
    body: `${field({ name: 'name', label: 'Name', required: true, attrs: 'maxlength="80"' }, l.name)}${field({ name: 'address', label: 'Adresse (freiwillig)', attrs: 'maxlength="200"' }, l.address)}
      <div class="halves">${half('travelTo', 'Hinfahrt (min)', 'number')}${half('travelHome', 'Heimfahrt (min)', 'number')}</div>
      ${field({ name: 'buffer', label: 'Zeitpuffer für die Hinfahrt (min)', type: 'number', attrs: 'min="0" max="240"' }, l.buffer || '')}
      <h3 class="h3">Standardzeiten</h3><p class="muted">Bei Nachtdiensten werden Beginn und Ende getauscht.</p>
      <div class="halves">${half('officialStart', 'Offiziell von', 'time')}${half('officialEnd', 'bis', 'time')}</div><div class="halves">${half('actualStart', 'Tatsächlich von', 'time')}${half('actualEnd', 'bis', 'time')}</div>
      ${field({ name: 'notes', label: 'Notizen', type: 'textarea' }, l.notes)}${isNew ? '' : btn(`${icon('trash', 20)}<span>Löschen</span>`, 'location-delete', 'btn danger')}<p class="form-error" role="alert" hidden></p>`,
    footer: `<button class="btn primary"><span>Speichern</span></button>`
  };
}

const HOWTO = {
  wake: 'Licht an, ein Glas Wasser trinken, dann kurz den Check-in ausfüllen. Danach steht dein Tag.',
  sleep: 'Raum abdunkeln, Handy weglegen, Wecker stellen. Die App ersetzt keinen Wecker.', ride: 'Schlüssel, Essen und Trinken mitnehmen. Fahr nur ausgeschlafen los.',
  work: 'Die Mahlzeiten im Dienst sind schon eingeplant.', workend: 'Geschafft. Jetzt sicher nach Hause.', home: 'Tasche ausräumen, umziehen, zur Ruhe kommen.',
  walk: 'Etwa 20 Minuten locker gehen. Du solltest dabei normal reden können.', recovery: 'Keine Belastung einplanen. Ausruhen, trinken, früh schlafen.',
  prep: 'Mahlzeiten für den Dienst einpacken, Smoothie-Zutaten abwiegen und kalt stellen, Kleidung und Schlüssel herrichten, Wecker stellen.',
  appointment: 'Eigener Termin.', training: 'Alle Übungen mit Bildern und Anleitung findest du im Training.', short: 'Acht Minuten ohne Geräte: aufwärmen, sechs Übungen, kurz dehnen. Freiwillig, nur wenn du dich fit fühlst.',
  prayer: 'Nimm dir Zeit. Das Training plant um die Gebete herum.'
};
/** Texte für Fastentage: tagsüber keine Aufforderung zu trinken. */
const fastHow = (item, until) => ({
  wake: `Licht an, dann kurz den Check-in ausfüllen. Trinken und essen kannst du wieder ab ${until} Uhr.`, recovery: `Keine Belastung einplanen und ausruhen. Trinken wieder ab ${until} Uhr.`
})[item.kind];
const FAST_MEAL = { Suhoor: 'Iss und trink in Ruhe und hör vor Fajr auf. Stell dir dafür einen echten Wecker.', Iftar: 'Brich das Fasten mit Wasser und etwas Kleinem. Iss danach in Ruhe weiter.' };
export function taskSheet(item, mosque = null, fast = null) {
  const key = item.date + '|' + item.id, fixed = ['ride', 'work', 'workend', 'home', 'appointment', 'prayer'].includes(item.kind);
  const during = fast && item.ms >= fast.fajr && item.ms < fast.iftar;
  const how = during && fastHow(item, fast.until) || item.kind === 'meal' && !item.togo && FAST_MEAL[item.title]
    || (item.kind === 'meal' ? (item.togo ? 'Diese Mahlzeit fällt in den Dienst. Bereite sie vorher zu und nimm sie mit.' : 'In Ruhe essen, möglichst nicht nebenbei.') : HOWTO[item.kind] ?? '');
  return {
    title: esc(item.title), kind: 'center', submit: 'task-move',
    body: `<p class="task-time">${icon(KIND_ICON[item.kind] ?? 'clock', 28)}<time>${item.time}</time><span>${fmtDay(item.date)}${item.duration ? ` · ${fmtDuration(item.duration)}` : ''}</span></p>${item.sub ? `<p>${esc(item.sub)}</p>` : ''}<h3 class="h3">So geht’s</h3><p>${how}</p>
      ${item.kind === 'meal' ? row({ ic: 'utensils', label: 'Rezept wählen oder ansehen', action: `meal-recipe:${item.meal}` }) : ''}
      ${item.kind === 'training' ? row({ ic: 'play', label: 'Zum Training', action: `gym:${item.date}` }) : ''}${item.kind === 'wake' ? row({ ic: 'sun', label: 'Check-in öffnen', action: `checkin:${item.date}` }) : ''}
      ${item.kind === 'short' ? row({ ic: 'play', label: 'Zum Kurzprogramm', action: `gym:${item.date}|short` }) : ''}
      ${item.kind === 'prayer' ? (mosque && item.sub?.startsWith(FROM_MOSQUE) ? mosqueCredit(mosque) + secondary('Deine Moschee', 'page:mosque', 'prayer') : secondary('Gebetszeiten einstellen', 'edit:prayer', 'edit')) : fixed ? `<p class="muted">Diese Zeit kommt aus deinem Kalender. Ändere sie dort.</p>${secondary('Im Kalender öffnen', 'day:' + item.date, 'calendar')}` : item.status === 'done' ? '' : `<div class="move">${field({ name: 'time', label: 'Uhrzeit verschieben', type: 'time', required: true, hint: item.kind === 'sleep' ? 'Wird es später als Mitternacht, trag einfach zum Beispiel 00:30 ein. Der Eintrag wandert dann auf den nächsten Tag.' : item.kind === 'wake' ? 'Gilt nur für diesen Tag. Frühstück und Training richten sich danach, in der Android-App auch der Wecker.' : 'Verschobene Einträge bleiben fixiert, bis du sie zurücksetzt.' }, item.time)}<button class="btn secondary">${icon('clock', 20)}<span>Verschieben</span></button></div>`}
      ${item.kind === 'sleep' && !item.status && Date.now() > item.ms - 180 * 60000 && Date.now() < item.ms + 1440 * 60000 ? secondary('Ich gehe jetzt schlafen', 'sleep-now:' + key, 'moon') : ''}${item.pinned || item.status ? secondary('Zurücksetzen', 'task-reset:' + key, 'undo') : ''}<p class="form-error" role="alert" hidden></p>`,
    footer: item.status === 'done' ? '' : `${item.status === 'skipped' || fixed ? '' : secondary('Überspringen', 'task-skip:' + key, 'skip')}${primary('Erledigt', 'task-done:' + key, 'check')}`
  };
}

export function previewSheet({ label, preview, alternative, canAdjust, mosque }) {
  const { days, conflicts, blocked } = preview, order = { error: 0, warn: 1, info: 2 };
  const shown = days.slice(0, 14);
  return {
    title: blocked ? 'Das geht sich nicht aus' : 'Dein Plan wird angepasst', kind: 'center preview',
    body: `<p class="eyebrow">${esc(label)}</p>
      ${[...conflicts].sort((a, b) => order[a.level] - order[b.level]).slice(0, 8).map(c => notice(`<b>${esc(c.title)}.</b> ${esc(c.text)}`, c.level === 'info' ? 'info' : c.level === 'error' ? 'error' : 'warn')).join('')}
      ${blocked ? `<p>So kann der Plan nicht übernommen werden. Ändere die Zeiten oder den Tag.</p>${alternative ? secondary(`Auf ${fmtDay(alternative)} legen`, 'use-alternative:' + alternative, 'calendar') : ''}`
        : shown.map(d => `<section class="diff"><h3 class="h3">${fmtDay(d.date)}</h3><dl>${d.rows.map(r => `<div class="${r.type}"><dt>${esc(r.label)}</dt><dd>${r.type === 'moved' ? `<s>${esc(r.from)}</s><span aria-label="neu">→</span><b>${esc(r.to)}</b>` : r.type === 'new' ? `<b>Neu um ${r.to}</b>` : `<s>${r.from}</s><b class="gone-t">Entfällt</b>`}</dd></div>`).join('')}</dl></section>`).join('')
          || '<p>An deinen Tageszeiten ändert sich nichts.</p>'}
      ${days.length > shown.length && !blocked ? `<p class="muted">und ${days.length - shown.length} weitere Tage</p>` : ''}${blocked ? '' : '<p class="muted">Erledigtes bleibt unverändert. Es wird kein Wecker gestellt.</p>'}${mosque ? mosqueCredit(mosque) : ''}`,
    footer: `${blocked ? '' : primary('Änderungen übernehmen', 'apply', 'check')}<div class="pair">${canAdjust ? secondary('Anpassen', 'adjust', 'edit') : ''}${secondary('Abbrechen', 'close')}</div>`
  };
}

export function profileForm(key, profile) {
  const f = PROFILE_FORMS[key], get = n => n.split('.').reduce((o, k) => o?.[k], profile);
  return { title: f.title, kind: 'panel', submit: 'profile:' + key, body: `${f.intro ? `<p>${f.intro}</p>` : ''}${f.fields.map(x => field(x, x.list ? get(x.name).join(', ') : get(x.name))).join('')}${f.action ? secondary(f.actionLabel, f.action, 'play') : ''}<p class="form-error" role="alert" hidden></p>`, footer: `<button class="btn primary"><span>Speichern</span></button>` };
}
export function readProfile(form, key, profile) {
  const next = structuredClone(profile), f = new FormData(form);
  for (const x of PROFILE_FORMS[key].fields) {
    const v = x.type === 'check' ? f.get(x.name) === 'on' : x.type === 'multi' ? f.getAll(x.name) : x.list ? f.get(x.name).split(',').map(s => s.trim()).filter(Boolean)
      : x.type === 'number' || x.num ? (f.get(x.name) === '' ? null : Number(f.get(x.name))) : f.get(x.name)?.trim() ?? '';
    const [a, b] = x.name.split('.');
    if (b) next[a][b] = v; else next[a] = v;
  }
  return next;
}
export const customForm = (c, isNew) => ({
  title: isNew ? 'Eigene Erinnerung' : 'Erinnerung bearbeiten', kind: 'center', submit: 'custom',
  body: `${field({ name: 'title', label: 'Woran möchtest du erinnert werden?', required: true, attrs: 'maxlength="80"' }, c.title)}<div class="halves">${field({ name: 'time', label: 'Uhrzeit', type: 'time', required: true, cls: 'half' }, c.time)}${field({ name: 'lead', label: 'Vorlauf (min)', type: 'number', attrs: 'min="0" max="240"', cls: 'half' }, c.lead)}</div>
    ${field({ name: 'date', label: 'Datum', type: 'date', hint: 'Leer = jeden Tag' }, c.date)}${field({ name: 'on', label: 'Aktiv', type: 'check' }, c.on)}${isNew ? '' : btn(`${icon('trash', 20)}<span>Löschen</span>`, 'custom-delete', 'btn danger')}<p class="form-error" role="alert" hidden></p>`,
  footer: '<button class="btn primary"><span>Speichern</span></button>'
});
