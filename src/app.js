// Steuerung: hält den Zustand, verteilt Klicks und Eingaben, zeichnet die Ansichten.
import { addDays, addMonths, clampDate, isDate, isTime, localParts, fmtDay, MIN } from './core/time.js';
import { occursOn } from './planning/events.js';
import { EVENT_TYPES, emptyState } from './data/defaults.js';
import { sampleState } from './data/sampleProfile.js';
import { recipeById } from './data/recipes.js';
import { STAGE_ORDER } from './data/trainingProgram.js';
import { createPlanner, freezeHistory, healSleep, moveSleep, nextAction, resetSleep } from './planning/scheduleEngine.js';
import { findAlternative, previewChange } from './planning/changePreview.js';
import { mealChoice } from './planning/nutritionPlanner.js';
import { createStore, browserAdapter } from './storage/store.js';
import { accountErrorText, createAccount, mailReturn, MIN_PASSWORD } from './integrations/account.js';
import { createAccountSync } from './storage/accountSync.js';
import { accountForm, accountView, startView } from './ui/views/account.js';
import { createMasjidbox, mosqueErrorText, mosqueSearchReady } from './integrations/masjidbox.js';
import { withRamadanDates } from './planning/ramadanPlanner.js';
import { CITIES, FROM_MOSQUE, prayersFor } from './planning/prayerPlanner.js';
import { mosqueSheet, mosqueView } from './ui/views/mosque.js';
import { cleanProfile, cleanEvent, cleanLocation, validateState } from './storage/schema.js';
import { remindersBetween, reminderText } from './reminders/reminders.js';
import { createNotifier } from './reminders/notifier.js';
import { clearAlarmSound, isNative, keepNativeScreenOn, onNative, openPhoneSettings, pickAlarmSound, saveNativeFile, setNativeAlarms, tryAlarm } from './native/bridge.js';
import { checkUpdate, installUpdate, openedForUpdate, updateStatus } from './native/bridge.js';
import { updatesView } from './ui/views/updates.js';
import { wakeAlarms } from './planning/alarmPlanner.js';
import { alarmView } from './ui/views/alarm.js';
import * as timer from './training/session.js';
import { createCoach } from './training/coach.js';
import { createVoice, localVoices } from './training/voice.js';
import { btn, esc, field, icon, normalizeTime } from './ui/components.js';
import { answer, closeSheet, confirmDialog, focusBack, focusKey, initDialogs, openSheet, toast } from './ui/dialog.js';
import { checkEvent, customForm, eventForm, eventSummary, locationForm, previewSheet, profileForm, readEvent, readProfile, taskSheet } from './ui/sheets.js';
import { shoppingView } from './ui/views/shopping.js';
import { currentShopping, newShopping, shoppingList } from './planning/shoppingPlanner.js';
import { homeView } from './ui/views/home.js';
import { countdown, mosqueNote } from './ui/views/timeline.js';
import { calendarView, locationsView } from './ui/views/calendar.js';
import { rosterClash, rosterView } from './ui/views/roster.js';
import { parseRoster } from './planning/rosterParser.js';
import { readDocument, readErrorText } from './integrations/documentReader.js';
import { callText, clockText, countText, exerciseSheet, feedbackForm, finishView, libraryView, ringOffset, timerView, trainingView } from './ui/views/training.js';
import { exerciseById, ZONES } from './data/exercises.js';
import { dayMeals, foodView, recipeView } from './ui/views/food.js';
import { CHECK_STEPS, checkinResult, checkinView } from './ui/views/checkin.js';
import { PROFILE_FORMS, dataView, profileView, progressView, remindersView } from './ui/views/profile.js';

const $ = q => document.querySelector(q);
const store = createStore(browserAdapter()), notifier = createNotifier();
const loaded = store.load();
let state = loaded.state, planner, lastToday;
let session = timer.validSession(store.readSession()) ? store.readSession() : null;
let pending = null, draft = null, wakeLock = null, audio = null;
const today = () => localParts(Date.now(), state.profile.timezone).date;
const uid = () => (globalThis.crypto?.randomUUID?.() ?? 'id-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
const ui = { page: 'home', date: today(), calMode: 'month', multi: null, recipe: null, recipeMeal: 'breakfast', portion: 1, fromShop: false, check: null, pauseReason: '', short: false, reps: 0, pattern: 'all' };

// ---- Zustand ----
function commit(next) {
  state = next;
  planner = createPlanner(state);
  if (!store.save(state)) toast('Speichern nicht möglich. Bitte exportiere deine Daten.', { action: 'page:data', label: 'Öffnen' });
  if (isNative) { clearTimeout(phoneTimer); phoneTimer = setTimeout(updatePhone, 400); }
  sync.schedule();
}
// ---- Konto (freiwillig) ----
let accountMeta = store.readAccount(), accountBusy = false;
const setAccountMeta = o => { accountMeta = o && { ...accountMeta, ...o }; store.writeAccount(accountMeta); };
const account = createAccount({ meta: () => accountMeta, setMeta: setAccountMeta });
/** Gilt bis zum Schließen der App. */
const DEMO = 'comeback:demo', inDemo = () => { try { return sessionStorage.getItem(DEMO) === '1'; } catch { return !!ui.demo; } };
const startDemo = () => { ui.demo = true; try { sessionStorage.setItem(DEMO, '1'); } catch { /* bleibt nur im Speicher */ } };
const endDemo = () => { ui.demo = false; try { sessionStorage.removeItem(DEMO); } catch { /* war nie gespeichert */ } };
const signedIn = () => !!accountMeta && !!(accountMeta.refresh || accountMeta.expired);
/**
 * Was vor der App noch fehlt: 'join' Konto, 'consent' Entscheidung zur Sicherung, 'profile' eigenes Profil.
 * Ohne Anmeldung kommt bei jedem Öffnen zuerst der Startbildschirm. Nur das Beispielprofil lässt sich von dort ohne Konto ansehen.
 */
function gate() {
  const own = state.onboarded && !state.sample, demo = state.sample && !ui.own;
  if (!signedIn()) return demo && inDemo() ? null : 'join';
  if (demo) return null;
  if (own && (accountMeta.expired || accountMeta.conflict)) return null;
  if (accountMeta.expired) return 'join';
  if (!accountMeta.on && !accountMeta.declined) return 'consent';
  return own ? null : 'profile';
}
/** Diese Seiten bleiben auch vor der Anmeldung erreichbar. */
const beforeGate = () => ui.page === 'data' || ui.page === 'account' && signedIn();
const typing = () => $('#sheet').open || $('#ask').open || !!document.activeElement?.matches?.('input,select,textarea');
const sync = createAccountSync({
  account, meta: () => accountMeta, setMeta: setAccountMeta, getState: () => state,
  busy: () => !!session || !!pending || ui.page === 'checkin' || typing(),
  takeRemote: raw => {
    const { state: next } = validateState(raw);
    if (state.onboarded && !state.sample) store.backup(JSON.stringify(state), 'Vor dem Laden aus dem Konto');
    setSession(null); commit({ ...next, onboarded: true, undo: null }); Object.assign(ui, { date: today(), multi: null, own: false });
  },
  changed: what => {
    if (what === 'loaded') toast('Stand aus deinem Konto geladen.');
    if (what === 'conflict' && ui.page !== 'account') toast('Im Konto liegt ein anderer Stand.', { action: 'page:account', label: 'Ansehen' });
    if (what === 'gone') setAccountMeta({ declined: true });
    if (what === 'gone') toast('Die Sicherung in deinem Konto wurde gelöscht.', { action: 'page:account', label: 'Ansehen' });
    if (!typing() && (what === 'loaded' || ['account', 'profile'].includes(ui.page))) render();
  }
});
/** Eine Aktion mit Verbindung zum Konto. Sperrt die Knöpfe und zeigt Fehler verständlich an. */
async function withAccount(work, form = null) {
  if (accountBusy) return;
  accountBusy = true;
  const send = form?.querySelector('.sheet-foot button'); if (send) send.disabled = true; else render();
  try { await work(); } catch (e) { form?.isConnected ? showError(form, accountErrorText(e)) : toast(accountErrorText(e)); } finally { accountBusy = false; if (send) send.disabled = false; if (!typing()) render(); }
}
const accountInput = form => { const f = new FormData(form); return { email: (f.get('email') ?? '').trim(), password: f.get('password') ?? '' }; };
/** Gibt der Android-App die kommenden Weckzeiten und Erinnerungen. Sie klingeln dann auch bei geschlossener App. */
let phoneTimer = 0;
function updatePhone() {
  clearTimeout(phoneTimer);
  if (!isNative) return;
  const now = Date.now(), { alarm } = state;
  setNativeAlarms(alarm.on ? wakeAlarms(planner, now) : [], alarm.snooze);
  notifier.schedule(!state.onboarded ? [] : remindersBetween(planner, now, now + 7 * 24 * 60 * MIN).filter(r => !(alarm.on && r.id.endsWith('|wake'))).slice(0, 300).map(r => ({ ms: r.ms, title: reminderText(r), id: r.id })));
}
const patch = o => commit({ ...state, ...o });
const freeze = () => { const f = freezeHistory(state, today()); if (f !== state) commit(f); };
/** Neue Dienste, Orte oder Einstellungen: erst vergleichen, dann mit Vorschau übernehmen. */
function propose(label, change, { adjust = null, single = null, done = 'Gespeichert.', after = null } = {}) {
  freeze();
  const next = { ...state, ...change }, preview = previewChange(planner, createPlanner(next), today());
  pending = { label, next, core: preview.core, adjust, single, done, after };
  if (!preview.days.length && !preview.conflicts.length) return apply();
  const alternative = preview.blocked && single ? findAlternative(state, single, createPlanner) : null;
  openSheet(previewSheet({ label, preview, alternative, canAdjust: !!adjust, mosque: next.profile.prayer.on && (next.mosque ?? state.mosque) }));
}
function apply() {
  const { next, core, label, done, after } = pending, history = { ...next.history };
  for (const d of core) delete history[d]; // nur der ausdrücklich geänderte Tag wird neu berechnet
  commit({ ...next, history, undo: { label, events: state.events, locations: state.locations, profile: state.profile, mosque: state.mosque } });
  pending = null; draft = null; after?.();
  closeSheet(); render();
  toast(done, { action: 'undo', label: 'Rückgängig' });
}
const setTask = (date, id, record) => {
  const day = { ...state.tasks[date] };
  if (record) day[id] = record; else delete day[id];
  patch({ tasks: { ...state.tasks, [date]: day } });
};
const findItem = key => { const i = key.indexOf('|'); return planner.dayPlan(key.slice(0, i)).find(x => x.id === key.slice(i + 1)); };
const record = (item, o) => ({ status: null, pinned: !!item.pinned, time: item.time, title: item.title, sub: item.sub ?? '', kind: item.kind, meal: item.meal, ...o });
const wakeText = i => `Aufstehen bleibt um ${localParts(planner.sleepFor(i.id.slice(6)).wake, planner.tz).time} Uhr.`;
function markDone(item) { setTask(item.date, item.id, record(item, { status: 'done' })); }

// ---- Zeichnen ----
const PARENT = { library: 'gym', recipe: 'food', shopping: 'food', calendar: 'home', checkin: 'home', result: 'home', locations: 'calendar', roster: 'calendar', reminders: 'profile', alarm: 'profile', data: 'profile', account: 'profile', updates: 'profile', progress: 'profile', mosque: 'profile' };
const TABS = [['home', 'home', 'Heute'], ['gym', 'dumbbell', 'Training'], ['food', 'apple', 'Ernährung'], ['profile', 'user', 'Profil']];
let drawnPage = null;
/** Hinweis während der Einheit, wenn ein Gebet bevorsteht. */
function prayerNote(now) {
  const p = session && planner.prayers(today()).find(x => x.ms > now && x.ms - now < 10 * MIN);
  return p ? `${p.title} um ${localParts(p.ms, state.profile.timezone).time} Uhr. Die Einheit pausiert dann von selbst.${mosqueNote(planner, [{ kind: 'prayer', ...p }])}` : '';
}
function currentView(ctx) {
  if (ctx.gate && !beforeGate()) return startView(ctx);
  if (ctx.gate) return ui.page === 'data' ? dataView(ctx) : accountView(ctx);
  if (session && (ui.page === 'gym' || ui.page === 'timer')) return timer.isFinished(session) ? finishView(ctx) : timerView(ctx);
  return ({ home: homeView, calendar: calendarView, gym: trainingView, library: libraryView, food: foodView, recipe: recipeView, shopping: shoppingView, checkin: checkinView, result: checkinResult, profile: profileView, progress: progressView, reminders: remindersView, alarm: alarmView, data: dataView, account: accountView, updates: updatesView, locations: locationsView, roster: rosterView, mosque: mosqueView }[ui.page] ?? homeView)(ctx);
}
function render() {
  const now = Date.now(), t = today(), active = !!session && ui.page === 'gym', running = active && !timer.isFinished(session);
  const ctx = { planner, ui, now, today: t, session, store, notifier, next: nextAction(planner, now), prayer: prayerNote(now), account: { meta: accountMeta }, busyAccount: accountBusy, gate: gate() };
  const inCalendar = ['calendar', 'locations', 'roster'].includes(ui.page), tab = inCalendar ? 'calendar' : TABS.some(x => x[0] === ui.page) ? ui.page : ['gym', 'food', 'profile', 'home', 'calendar'].find(x => PARENT[ui.page] === x) ?? 'home';
  const key = focusKey(), inDialog = !!document.activeElement?.closest?.('dialog');
  document.body.classList.toggle('focus-mode', running || !!ctx.gate);
  document.body.dataset.page = ui.page;
  const unread = state.reminders.inbox.some(i => !i.read);
  $('#nav').innerHTML = TABS.map(([p, ic, label]) => btn(`${icon(ic, 26)}<span class="tab">${label}</span>${p === 'profile' && unread ? '<i class="unread"></i><span class="sr">, neue Hinweise</span>' : ''}`, 'page:' + p, '', p === tab ? 'aria-current="page"' : '')).join('');
  $('#tools').innerHTML = btn(icon('calendar', 26), 'page:calendar', 'icon-btn', `aria-label="Kalender" ${inCalendar ? 'aria-current="page"' : ''}`);
  const back = PARENT[ui.page] && !running && !ctx.gate ? btn(`${icon('left', 18)}<span>Zurück</span>`, 'page:' + (ui.page === 'recipe' && ui.fromShop ? 'shopping' : PARENT[ui.page]), 'back') : ctx.gate && beforeGate() ? btn(`${icon('left', 18)}<span>Zurück</span>`, 'page:home', 'back') : '';
  const resume = session && !ctx.gate && !active && ui.page !== 'home' ? btn(`${icon('play', 20)}<span>Offenes Training fortsetzen</span>`, 'page:gym', 'btn secondary wide') : '';
  const app = $('#app');
  app.innerHTML = back + resume + currentView(ctx);
  if (drawnPage !== ui.page + active + ctx.gate) { app.classList.remove('enter'); void app.offsetWidth; app.classList.add('enter'); }
  drawnPage = ui.page + active + ctx.gate;
  document.title = `${{ home: 'Heute', calendar: 'Kalender', gym: 'Training', food: 'Ernährung', profile: 'Profil' }[tab]} · PROJECT COMEBACK`;
  if (!inDialog && key) focusBack(key, app);
}
function go(page, o = {}) {
  Object.assign(ui, o, { page });
  render();
  scrollTo(0, 0);
  $('#app').focus({ preventScroll: true });
}

// ---- Dienste und Termine ----
function newDraft(o) {
  const type = o.type ?? (state.profile.workStyle === 'shift' ? 'early' : 'day');
  const base = { id: uid(), type, title: '', locationId: '', officialStart: '', officialEnd: '', actualStart: '', actualEnd: '', travelTo: null, travelHome: null, prep: null, notes: '', repeat: null, createdAt: new Date().toISOString(), ...o };
  return withDefaults({ ...base, locationId: EVENT_TYPES[type].work ? state.locations[0]?.id ?? '' : '' });
}
/** Standardzeiten: vom Einsatzort, sonst von der Dienstart. Nachtdienst tauscht Beginn und Ende. */
function withDefaults(e) {
  const t = EVENT_TYPES[e.type], loc = t.work ? state.locations.find(l => l.id === e.locationId) : null, flip = e.type === 'night';
  const pick = (a, b) => flip ? [b, a] : [a, b];
  const [s, n] = loc?.officialStart && loc.officialEnd && e.type !== 'day' ? pick(loc.officialStart, loc.officialEnd) : [t.start ?? '', t.end ?? ''];
  const [as, ae] = loc?.actualStart && loc.actualEnd && e.type !== 'day' ? pick(loc.actualStart, loc.actualEnd) : ['', ''];
  return { ...e, officialStart: s, officialEnd: n, actualStart: as === s && ae === n ? '' : as, actualEnd: as === s && ae === n ? '' : ae, travelTo: null, travelHome: null };
}
const showEvent = () => openSheet(eventForm(draft.event, { state, isNew: draft.isNew, series: draft.series }));
function saveEvent(form) {
  const e = readEvent(form, draft.event), error = checkEvent(e);
  if (error) return showError(form, error);
  const now = new Date().toISOString(), scope = new FormData(form).get('scope');
  draft.event = { ...e };
  let events = state.events, single = null;
  if (e.dates) events = [...events, ...e.dates.map(date => cleanEvent({ ...e, id: uid(), date, repeat: null, updatedAt: now }))];
  else if (draft.series && scope === 'one') {
    const one = cleanEvent({ ...e, id: uid(), repeat: null, updatedAt: now });
    events = [...events.map(x => x.id === e.id ? { ...x, repeat: { ...x.repeat, except: [...x.repeat.except, draft.series] } } : x), one];
  } else {
    const saved = cleanEvent({ ...e, date: draft.series && e.date === draft.series ? state.events.find(x => x.id === e.id).date : e.date, updatedAt: now });
    single = saved.repeat ? null : saved;
    events = [...events.filter(x => x.id !== saved.id), saved];
  }
  const label = `${e.title}: ${e.dates ? `${e.dates.length} Tage` : fmtDay(e.date)}`;
  if (single) ui.date = single.date;
  propose(label, { events }, { adjust: showEvent, single, done: 'Eintrag gespeichert.' });
}
// ---- Dienstplan einlesen ----
/** Übliche Zeiten je Dienstart: zuletzt eingetragener Dienst, sonst Standard. */
function usualTimes() {
  const out = {};
  for (const t of ['early', 'day', 'night']) { const e = state.events.filter(x => x.type === t && x.officialStart).sort((a, b) => a.date < b.date ? 1 : -1)[0]; out[t] = e ? { start: e.officialStart, end: e.officialEnd } : { start: EVENT_TYPES[t].start, end: EVENT_TYPES[t].end }; }
  return out;
}
function showRoster(text, sure = 100) {
  const r = parseRoster(text, { today: today(), usual: usualTimes() });
  if (!r.days.length) { ui.roster = { error: 'Darin habe ich keine Dienste gefunden. Wichtig sind Tage mit Datum und eine Schicht oder Uhrzeit. Du kannst auch ein schärferes Bild nehmen oder den Text einfügen.' }; return; }
  const low = text.toLocaleLowerCase('de'), loc = state.locations.find(l => l.name.toLocaleLowerCase('de').split(/[^\p{L}\d]+/u).some(w => w.length > 4 && low.includes(w))), byKey = new Map(r.shifts.map(s => [s.key, s]));
  ui.roster = { ...r, weak: sure < 75, locationId: loc?.id ?? '', days: r.days.map(d => ({ ...d, on: d.sure && !rosterClash(planner, d, byKey.get(d.key), today()).skip })) };
}
async function readRoster(el) {
  const file = el.files?.[0]; if (!file) return;
  const run = { busy: 'Datei wird geöffnet …' }; ui.roster = run; render();
  const step = t => { if (ui.roster === run) { run.busy = t; if (ui.page === 'roster') render(); } };
  try { const { text, sure } = await readDocument(file, step); if (ui.roster === run) showRoster(text, sure); } catch (e) { if (ui.roster === run) ui.roster = { error: readErrorText(e) }; }
  if (ui.page === 'roster') { render(); scrollTo(0, 0); }
}
function applyRoster() {
  const r = ui.roster, byKey = new Map(r.shifts.map(s => [s.key, s])), days = r.days.filter(d => d.on), now = new Date().toISOString(), loc = state.locations.find(l => l.id === r.locationId);
  const fail = t => { const p = $('#roerr'); p.textContent = t; p.hidden = false; p.scrollIntoView({ block: 'nearest' }); };
  if (days.some(d => !isDate(d.date))) return fail('Bei einem Tag fehlt das Datum.');
  if (new Set(days.map(d => d.date)).size < days.length) return fail('Ein Datum kommt zweimal vor. Wähl einen der beiden Tage ab.');
  if (days.some(d => { const s = byKey.get(d.key); return !EVENT_TYPES[s.type].absence && !(isTime(s.start) && isTime(s.end)); })) return fail('Bei einer Schicht fehlt die Uhrzeit.');
  const dates = new Set(days.map(d => d.date)), work = e => !!EVENT_TYPES[e.type].work;
  const kept = state.events.filter(e => e.repeat || !work(e) || !dates.has(e.date)).map(e => e.repeat && work(e) ? { ...e, repeat: { ...e.repeat, except: [...new Set([...e.repeat.except, ...[...dates].filter(d => occursOn(e, d))])] } } : e);
  const added = days.map(d => {
    const s = byKey.get(d.key), away = EVENT_TYPES[s.type].absence, times = loc?.officialStart === s.start && loc?.officialEnd === s.end ? [loc.actualStart, loc.actualEnd] : loc?.officialEnd === s.start && loc?.officialStart === s.end ? [loc.actualEnd, loc.actualStart] : ['', ''];
    return cleanEvent({ id: uid(), date: d.date, type: s.type, title: s.title || EVENT_TYPES[s.type].label, locationId: away ? '' : r.locationId, officialStart: away ? '' : s.start, officialEnd: away ? '' : s.end, actualStart: away ? '' : times[0], actualEnd: away ? '' : times[1], travelTo: null, travelHome: null, prep: null, notes: '', repeat: null, createdAt: now, updatedAt: now });
  });
  const first = [...dates].sort()[0], n = days.length;
  propose(`Dienstplan: ${n} ${n === 1 ? 'Tag' : 'Tage'}`, { events: [...kept, ...added] }, { adjust: () => closeSheet(), done: `${n} ${n === 1 ? 'Tag' : 'Tage'} eingetragen.`, after: () => { ui.roster = null; Object.assign(ui, { page: 'calendar', date: first, calMode: 'month', multi: null }); } });
}
function showError(form, text) {
  const p = form.querySelector('.form-error');
  p.textContent = text; p.hidden = false; p.scrollIntoView({ block: 'nearest' });
}

// ---- Einkauf ----
/** Nach dem Abhaken bleibt der Fokus oben beim nächsten Produkt, statt der Zeile nach unten zu folgen. */
function saveShopping(shopping) {
  const rows = [...document.querySelectorAll('.shop-item')], at = rows.indexOf(document.activeElement);
  patch({ shopping }); document.activeElement?.blur?.(); render();
  const left = [...document.querySelectorAll('.shop-item')];
  if (at >= 0) (left[Math.min(at, left.length - 1)] ?? $('#app')).focus({ preventScroll: true });
}

// ---- Training ----
function beep(high) {
  try { navigator.vibrate?.(high ? [120, 60, 120] : 120); } catch { /* optional */ }
  if (!state.profile.sound || !audio) return;
  const o = audio.createOscillator(), g = audio.createGain();
  o.frequency.value = high ? 880 : 520; g.gain.setValueAtTime(0.18, audio.currentTime); g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.35);
  o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + 0.36);
}
async function keepAwake(on) {
  if (isNative) return keepNativeScreenOn(!!on);
  try { if (on) wakeLock ??= await navigator.wakeLock?.request('screen'); else { await wakeLock?.release(); wakeLock = null; } wakeLock?.addEventListener('release', () => { wakeLock = null; }); } catch { wakeLock = null; }
}
const voice = createVoice(() => voiceTry ?? state.profile.coach), coach = createCoach(voice);
let voiceTry = null;
function setSession(s) {
  if (!s) coach.reset(); else if (s.paused) coach.stop(); else if (timer.isFinished(s) && state.profile.coach.on && !timer.isFinished(session)) coach.say('Geschafft! Starke Leistung.');
  const st = s && timer.currentStep(s); if (st?.t === 'reps' && (session?.step !== s.step || !ui.reps)) ui.reps = st.goal;
  session = s; store.writeSession(s); keepAwake(!!s && !s.paused && !timer.isFinished(s));
}
function tick() {
  if (!session || session.paused || timer.isFinished(session)) return;
  const now = Date.now(), next = timer.catchUp(session, now);
  const due = planner.prayers(today()).find(p => p.ms > session.startedAt && p.ms <= now && now - p.ms < 20 * MIN && !session.prayed?.includes(p.id));
  if (due && timer.currentStep(next)?.t === 'rest') {
    setSession({ ...timer.pause(next, now), prayed: [...(session.prayed ?? []), due.id] });
    ui.pauseReason = `Es ist Zeit für ${due.title}. Die Einheit wartet auf dich.`; beep(true); if (state.profile.coach.on) coach.say(`Es ist Zeit für ${due.title}.`);
    if (ui.page === 'gym') render();
    return;
  }
  if (next.step !== session.step) { setSession(next); beep(!!timer.currentStep(next)?.work || timer.currentStep(next)?.t === 'reps'); if (ui.page === 'gym') render(); return; }
  if (state.profile.coach.on) coach.tick(session, now, state.profile.coach);
  const counted = $('#count'); if (counted) { const t = countText(session, now, state.profile.coach); if (counted.textContent !== t) counted.textContent = t; }
  const clock = $('#clock');
  if (clock) { clock.textContent = clockText(session, now); $('#ring').setAttribute('stroke-dashoffset', ringOffset(session, now)); }
  const call = $('#call'); if (call) { const t = callText(session, now); if (call.textContent !== t) call.textContent = t; }
}

// ---- Erinnerungen ----
function checkReminders() {
  if (!state.onboarded) return;
  const now = Date.now(), from = state.reminders.lastCheck;
  if (!from || now - from > 12 * 3600000) return patch({ reminders: { ...state.reminders, lastCheck: now } });
  if (now <= from) return;
  const known = new Set(state.reminders.inbox.map(i => i.id)), due = remindersBetween(planner, from, now).filter(r => !known.has(r.id));
  if (!due.length && now - from < 5 * MIN) return;
  const inbox = [...due.reverse().map(r => ({ id: r.id, title: r.title, ms: r.ms, missed: !notifier.canWakeDevice && now - r.ms > 5 * MIN, read: false })), ...state.reminders.inbox].slice(0, 30);
  patch({ reminders: { ...state.reminders, inbox, lastCheck: now } });
  for (const r of due.filter(x => now - x.ms <= 5 * MIN)) { toast(esc(reminderText(r)), { alert: true, action: 'select:' + r.date, label: 'Ansehen' }); notifier.notify(reminderText(r), r.id); beep(true); }
  if (due.length && !$('#sheet').open && ui.page !== 'checkin') render();
}

// ---- Moschee ----
const masjidbox = createMasjidbox();
let mosqueTry = 0;
/** Lädt die Zeiten der gewählten Moschee neu, von selbst höchstens einmal am Tag. */
async function refreshMosque(asked = false) {
  const m = state.mosque, now = Date.now();
  if (!m || !mosqueSearchReady() || !asked && (!state.profile.prayer.on || now - m.fetchedAt < 24 * 3600000 || now < mosqueTry)) return;
  mosqueTry = now + 3600000;
  try {
    const next = await masjidbox.times(m);
    if (state.mosque?.id !== m.id) return;
    freeze();
    patch({ mosque: { ...next, fetchedAt: Date.now() } });
    if (asked) toast(Object.keys(next.days).length ? 'Zeiten aktualisiert.' : 'Die Moschee hat keine eigenen Zeiten mehr hinterlegt. Die App rechnet selbst.');
  } catch (e) {
    if (e.code === 'MASJID_NOT_FOUND' && state.mosque?.id === m.id) { // Bedingung des Anbieters: Moschee und Zeiten löschen
      const history = Object.fromEntries(Object.entries(state.history).map(([d, l]) => [d, l.filter(i => !(i.kind === 'prayer' && i.sub?.startsWith(FROM_MOSQUE)))]));
      patch({ mosque: null, history, undo: state.undo ? { ...state.undo, mosque: null } : null });
      toast('Deine Moschee ist bei Masjidbox nicht mehr eingetragen. Die App rechnet die Zeiten jetzt selbst.');
    } else { if (e.wait) mosqueTry = Date.now() + e.wait * 1000; if (asked) toast(mosqueErrorText(e)); return; }
  }
  if (asked || !$('#sheet').open && ui.page !== 'checkin' && !document.activeElement?.matches?.('input,select,textarea')) render();
}

// ---- Daten ----
/** Ein ganz anderer Stand auf diesem Gerät ersetzt die Sicherung im Konto nie ungefragt. */
const newStart = () => { if (accountMeta?.on) setAccountMeta({ rev: null, hash: '', conflict: null }); };
async function replaceState(next, text, ask = true) {
  if (state.onboarded) {
    if (ask && !await confirmDialog({ title: 'Vorhandene Daten ersetzen?', text: 'Dein aktueller Stand wird vorher automatisch gesichert.', yes: 'Ersetzen' })) return false;
    store.backup(JSON.stringify(state), 'Vor dem Ersetzen');
  }
  newStart(); setSession(null); commit(next); Object.assign(ui, { date: today(), multi: null, own: false });
  go('home'); toast(text);
  return true;
}
async function importFile(input) {
  const file = input.files[0];
  input.value = '';
  if (!file) return;
  try {
    if (file.size > 10e6) throw new Error('Die Datei ist zu groß.');
    await importText(await file.text());
  } catch (e) { toast('Import nicht möglich: ' + esc(e.message)); }
}
async function importText(text) {
  const { state: next, dropped } = store.parseImport(text);
  await replaceState({ ...next, onboarded: true }, dropped ? `Importiert. ${dropped} ungültige Einträge wurden ausgelassen.` : 'Daten importiert.');
}

// ---- Aktionen (data-a="name:argument") ----
const actions = {
  page: p => { closeSheet(); go(p, p === 'gym' ? { short: false, multi: null } : p === 'home' ? { date: today(), multi: null } : p === 'calendar' ? {} : { multi: null }); },
  select: d => { ui.page === 'home' ? Object.assign(ui, { date: clampDate(d) }) : go('home', { date: clampDate(d) }); render(); },
  'select-home': d => go('home', { date: d, multi: null }),
  gym: arg => { const [d, short] = arg.split('|'); closeSheet(); go('gym', { date: d, short: !!short }); },
  exercise: arg => { const [id, slot] = arg.split('|'); openSheet(exerciseSheet(exerciseById(id), slot, state)); },
  swap: arg => { const [slot, id] = arg.split('|'); patch({ ladder: { ...state.ladder, [slot]: id } }); closeSheet(); render(); toast(`${exerciseById(id).name} ist ab jetzt eingeplant.`); },
  pattern: p => { ui.pattern = p; render(); },
  reps: n => { ui.reps = Math.max(0, Math.min(200, ui.reps + +n)); render(); },
  'set-done': () => { const reps = ui.reps; ui.pauseReason = ''; setSession(timer.completeSet(session, Date.now(), reps)); beep(false); render(); },
  'skip-exercise': () => { ui.pauseReason = ''; setSession(timer.skipExercise(session, Date.now())); render(); },
  day: d => { closeSheet(); go('calendar', { date: d, calMode: 'month', multi: null }); },
  calendar: () => go('calendar'),
  week: () => { ui.week = !ui.week; render(); },
  agenda: () => { const h = $('#day'); h?.scrollIntoView({ block: 'start' }); h?.focus({ preventScroll: true }); },
  'cal-mode': m => { Object.assign(ui, { calMode: m, multi: null }); render(); },
  'cal-select': d => { ui.date = clampDate(d); render(); },
  'cal-day': d => { Object.assign(ui, { date: d, calMode: ui.date === d ? 'day' : ui.calMode }); render(); },
  'shift-month': n => { ui.date = clampDate(addMonths(ui.date, +n)); render(); },
  'multi-start': () => { Object.assign(ui, { multi: [], calMode: 'month' }); render(); scrollTo(0, 0); },
  'multi-toggle': d => { ui.multi = (ui.multi.includes(d) ? ui.multi.filter(x => x !== d) : [...ui.multi, d]).sort(); ui.date = d; render(); },
  'multi-end': () => { ui.multi = null; render(); },
  'multi-create': () => { draft = { isNew: true, event: newDraft(ui.multi.length === 1 ? { date: ui.multi[0] } : { date: ui.multi[0], dates: ui.multi }) }; showEvent(); },
  'roster-text': () => openSheet({ title: 'Dienstplan als Text', submit: 'roster-text', body: '<div class="field"><label for="rotext">Kopierter Text aus E-Mail oder Nachricht</label><textarea id="rotext" name="text" rows="10" maxlength="20000" required></textarea></div><p class="form-error" role="alert" hidden></p>', footer: '<button class="btn primary"><span>Dienste erkennen</span></button>' }),
  'roster-reset': () => { ui.roster = null; render(); scrollTo(0, 0); },
  'roster-apply': applyRoster,
  'ro-edit': n => { const d = ui.roster.days[n]; d.edit = !d.edit; render(); },
  'event-new': d => { draft = { isNew: true, event: newDraft({ date: d }) }; showEvent(); },
  event: key => { const [id, d] = key.split('|'), e = state.events.find(x => x.id === id); draft = { isNew: false, event: e.repeat ? { ...e, date: d } : e, series: e.repeat ? d : null }; showEvent(); },
  'event-copy': () => { const { event: e } = draft; draft = { isNew: true, event: { ...e, id: uid(), date: addDays(e.date, 1), repeat: null, createdAt: new Date().toISOString() } }; showEvent(); toast('Kopie für den nächsten Tag. Datum prüfen und speichern.'); },
  'event-delete': async (_, el) => {
    const { event: e, series } = draft, one = series && new FormData(el.form).get('scope') === 'one';
    if (!await confirmDialog({ title: 'Eintrag löschen?', text: `${esc(e.title)}, ${fmtDay(e.date)}${series ? one ? ' (nur dieser Tag)' : ' (ganze Serie)' : ''}. Du kannst das danach rückgängig machen.`, yes: 'Löschen', danger: true })) return;
    const events = one ? state.events.map(x => x.id === e.id ? { ...x, repeat: { ...x.repeat, except: [...x.repeat.except, series] } } : x) : state.events.filter(x => x.id !== e.id);
    propose(`${e.title} gelöscht`, { events }, { done: 'Eintrag gelöscht.' });
  },
  apply, adjust: () => pending.adjust(),
  'use-alternative': d => { draft.event.date = d; ui.date = d; const saved = cleanEvent(draft.event); propose(`${saved.title}: ${fmtDay(d)}`, { events: [...state.events.filter(x => x.id !== saved.id), saved] }, { adjust: showEvent, single: saved, done: 'Eintrag gespeichert.' }); },
  undo: () => { if (!state.undo) return toast('Es gibt nichts rückgängig zu machen.'); const { events, locations, profile, mosque = null } = state.undo; patch({ events, locations, mosque, profile: { ...profile, stage: state.profile.stage }, undo: null }); render(); toast('Letzte Änderung rückgängig gemacht.'); },
  close: () => { pending = null; closeSheet(); }, ask: answer,
  location: id => { const l = state.locations.find(x => x.id === id) ?? { id: uid(), name: '', address: '', travelTo: null, travelHome: null, buffer: 0, officialStart: '', officialEnd: '', actualStart: '', actualEnd: '', notes: '' }; draft = { location: l }; openSheet(locationForm(l, id === 'new')); },
  'location-delete': async () => {
    const l = draft.location, used = state.events.filter(e => e.locationId === l.id).length;
    if (!await confirmDialog({ title: 'Einsatzort löschen?', text: `${esc(l.name)}${used ? ` wird von ${used} Diensten verwendet. Für sie gilt danach die Fahrzeit aus dem Profil.` : ''}`, yes: 'Löschen', danger: true })) return;
    propose(`${l.name} gelöscht`, { locations: state.locations.filter(x => x.id !== l.id), events: state.events.map(e => e.locationId === l.id ? { ...e, locationId: '' } : e) }, { done: 'Einsatzort gelöscht.' });
  },
  toggle: key => { const i = findItem(key); if (!i) return; if (i.status === 'done') setTask(i.date, i.id, i.pinned ? record(i, {}) : null); else if (i.kind === 'training') return go('gym', { date: i.date, short: false }); else markDone(i); render(); },
  task: key => { const i = findItem(key); if (i) { draft = { task: i }; const f = planner.fastFor(i.date); openSheet(taskSheet(i, state.mosque, f && { ...f, until: localParts(f.iftar, planner.tz).time })); } },
  'task-done': key => { const i = findItem(key); if (i.kind === 'training' && !state.logs[i.date]) { closeSheet(); return go('gym', { date: i.date, short: false }); } markDone(i); closeSheet(); render(); toast('Erledigt.'); },
  'task-skip': key => { const i = findItem(key); setTask(i.date, i.id, record(i, { status: 'skipped' })); closeSheet(); render(); toast('Übersprungen. Das ist in Ordnung.'); },
  'sleep-now': key => { const i = findItem(key), { tasks } = moveSleep(planner, i, localParts(Date.now(), planner.tz).time, { status: 'done' }, today()); patch({ tasks }); closeSheet(); render(); toast(`Gute Nacht. ${wakeText(i)}`); },
  'task-reset': key => { const i = findItem(key); if (i.kind === 'sleep') patch({ tasks: resetSleep(planner, i) }); else setTask(i.date, i.id, null); closeSheet(); render(); },
  'meal-recipe': kind => { const { task } = draft, c = mealChoice(state, task.date, kind, task.togo); closeSheet(); c.recipe ? go('recipe', { fromShop: false, date: task.date, recipe: c.recipe, recipeMeal: kind, portion: c.portion }) : go('food', { date: task.date }); },
  recipe: arg => {
    const [id, kind] = arg.split('|'), togo = m => dayMeals(planner, ui.date).find(x => x.meal === m)?.togo, meals = dayMeals(planner, ui.date).map(m => m.meal), wish = { smoothie: ['breakfast', 'snack'], meal: ['lunch', 'dinner'], togo: ['lunch', 'snack', 'breakfast'] }[recipeById(id).kind];
    const planned = meals.find(m => mealChoice(state, ui.date, m, togo(m)).recipe === id), meal = kind ?? planned ?? wish.find(m => meals.includes(m)) ?? meals[0] ?? 'breakfast', c = mealChoice(state, ui.date, meal, togo(meal));
    go('recipe', { fromShop: false, recipe: id, recipeMeal: meal, portion: c.recipe === id ? c.portion : 1 });
  },
  'recipe-meal': m => { ui.recipeMeal = m; render(); },
  portion: n => { ui.portion = Math.max(1, Math.min(8, ui.portion + +n)); render(); },
  'recipe-plan': () => { patch({ meals: { ...state.meals, [ui.date]: { ...state.meals[ui.date], [ui.recipeMeal]: { recipe: ui.recipe, portion: ui.portion } } } }); go(ui.fromShop ? 'shopping' : 'food'); toast('Rezept eingeplant. Die Einkaufsliste passt sich an.'); },
  'recipe-free': () => { patch({ meals: { ...state.meals, [ui.date]: { ...state.meals[ui.date], [ui.recipeMeal]: { recipe: 'free', portion: 1 } } } }); go(ui.fromShop ? 'shopping' : 'food'); toast('Freie Wahl. Die Zutaten sind von der Liste gestrichen.'); },
  fold: key => { ui.unfolded = { ...ui.unfolded, [key]: !ui.unfolded?.[key] }; render(); if (!ui.unfolded[key]) $(`[data-a="fold:${key}"]`)?.scrollIntoView({ block: 'center' }); },
  'shop-toggle': key => {
    const s = currentShopping(planner, Date.now()), i = shoppingList(planner, s).items.find(x => x.key === key), bought = { ...s.bought };
    if (!i) return;
    if (i.left > 0) bought[key] = i.need; else delete bought[key];
    saveShopping({ ...s, bought });
  },
  'shop-extra': id => { const s = currentShopping(planner, Date.now()); saveShopping({ ...s, extra: s.extra.map(x => x.id === id ? { ...x, done: !x.done } : x) }); },
  'shop-remove': id => { const s = currentShopping(planner, Date.now()); saveShopping({ ...s, extra: s.extra.filter(x => x.id !== id) }); },
  'shop-shift': n => {
    const s = currentShopping(planner, Date.now()), from = addDays(s.from, +n);
    if (from < today() || from > addDays(today(), 28)) return toast(+n < 0 ? 'Die Liste kann frühestens heute beginnen.' : 'Weiter im Voraus geht es nicht.');
    patch({ shopping: { ...s, from } }); render();
  },
  'shop-new': async () => {
    const s = currentShopping(planner, Date.now());
    if ((Object.keys(s.bought).length || s.extra.some(x => x.done)) && !await confirmDialog({ title: 'Neue Liste beginnen?', text: 'Alle Häkchen werden gelöscht. Deine offenen eigenen Produkte bleiben.', yes: 'Neue Liste' })) return;
    patch({ shopping: newShopping(planner, Date.now(), s.extra) }); go('shopping'); toast('Neue Liste erstellt.');
  },
  'shop-meal': arg => { const [d, meal] = arg.split('|'), m = dayMeals(planner, d).find(x => x.meal === meal), c = mealChoice(state, d, meal, m?.togo); c.recipe ? go('recipe', { fromShop: true, date: d, recipe: c.recipe, recipeMeal: meal, portion: c.portion }) : go('food', { date: d }); },
  water: n => { patch({ water: { ...state.water, [ui.date]: Math.max(0, Math.min(99, (state.water[ui.date] ?? 0) + +n)) } }); render(); },
  checkin: d => {
    closeSheet();
    const old = state.checkins[d], planned = Math.round(planner.night(d).planned / 15) * 15;
    go('checkin', { date: d, check: { date: d, step: 0, values: old ? { ...old, sleepMin: Math.round(old.sleepMin / 15) * 15 } : { sleepMin: Math.min(960, planned), quality: 0, energy: 0, body: 0, complaints: [] } } });
  },
  'check-sleep': n => { const v = ui.check.values; v.sleepMin = Math.max(0, Math.min(1005, v.sleepMin + +n)); render(); },
  'check-rate': arg => { const [k, n] = arg.split('|'); ui.check.values[k] = +n; ui.check.step++; render(); $('#app').focus({ preventScroll: true }); },
  'check-step': n => { ui.check.step = Math.max(0, Math.min(CHECK_STEPS.length - 1, ui.check.step + +n)); render(); $('#app').focus({ preventScroll: true }); },
  'check-complaint': k => { const v = ui.check.values; v.complaints = v.complaints.includes(k) ? v.complaints.filter(x => x !== k) : [...v.complaints, k]; render(); },
  'check-save': () => { const { date, values } = ui.check; commit({ ...state, checkins: { ...state.checkins, [date]: { ...values } } }); const w = planner.dayPlan(date).find(i => i.id === 'wake'); if (w && w.status !== 'done') markDone(w); go('result'); },
  'coach-toggle': () => { const on = !state.profile.coach.on; if (on) voice.unlock(); else coach.stop(); patch({ profile: { ...state.profile, coach: { ...state.profile.coach, on } } }); render(); },
  'coach-test': (_, el) => {
    if (!localVoices().length) return toast('Auf diesem Gerät ist keine deutsche Stimme installiert.');
    const f = new FormData(el.form); voiceTry = { voice: f.get('coach.voice') }; coach.say('Kniebeuge. 10 Wiederholungen. Auf geht’s: 1, 2, 3.'); voiceTry = null;
  },
  start: () => { if (state.profile.coach.on) voice.unlock(); try { audio ??= new AudioContext(); audio.resume(); } catch { audio = null; } setSession(timer.createSession(ui.date, ui.short ? planner.shortUnit(ui.date) : planner.unitFor(ui.date), Date.now())); ui.pauseReason = ''; go('gym'); },
  pause: () => { const now = Date.now(); if (session.paused) { if (state.profile.coach.on) voice.unlock(); try { audio ??= new AudioContext(); audio.resume(); } catch { audio = null; } } ui.pauseReason = ''; setSession(session.paused ? timer.resume(session, now) : timer.pause(session, now)); render(); },
  skip: () => { ui.pauseReason = ''; setSession(timer.skip(session, Date.now())); render(); },
  abort: async () => { if (await confirmDialog({ title: 'Training beenden?', text: 'Die Einheit wird nicht gespeichert.', yes: 'Beenden', danger: true })) { setSession(null); go('gym'); } },
  feedback: () => openSheet({ title: 'Kurze Rückmeldung', body: feedbackForm() + '<p class="form-error" role="alert" hidden></p>', submit: 'feedback', footer: `<button class="btn primary"><span>Einheit speichern</span>${icon('check', 20)}</button>` }),
  stage: async s => { if (s === state.profile.stage) return; const up = STAGE_ORDER.indexOf(s) > STAGE_ORDER.indexOf(state.profile.stage); if (await confirmDialog({ title: `Zu Stufe ${s} wechseln?`, text: up ? 'Steigere nur, wenn sich die letzten Einheiten gut angefühlt haben.' : 'Du kannst jederzeit wieder wechseln.', yes: 'Wechseln' })) { patch({ profile: { ...state.profile, stage: s } }); render(); toast(`Stufe ${s} ist eingestellt.`); } },
  edit: key => openSheet(profileForm(key, key === 'ramadan' ? withRamadanDates(state.profile, today()) : state.profile)),
  'fast-skip': d => { const r = state.profile.ramadan, off = r.skip.includes(d); propose(off ? `Fasten am ${fmtDay(d)}` : `Kein Fasten am ${fmtDay(d)}`, { profile: { ...state.profile, ramadan: { ...r, skip: off ? r.skip.filter(x => x !== d) : [...r.skip, d].sort() } } }, { done: 'Tag angepasst.' }); },
  'ramadan-later': d => { patch({ profile: { ...state.profile, ramadan: { ...state.profile.ramadan, hint: d } } }); render(); toast('Du findest Ramadan jederzeit im Profil.'); },
  custom: id => { const c = state.reminders.custom.find(x => x.id === id) ?? { id: uid(), title: '', time: '', date: '', lead: 0, on: true }; draft = { custom: c }; openSheet(customForm(c, id === 'new')); },
  'custom-delete': () => { patch({ reminders: { ...state.reminders, custom: state.reminders.custom.filter(x => x.id !== draft.custom.id) } }); closeSheet(); render(); toast('Erinnerung gelöscht.'); },
  'alarm-sound': () => pickAlarmSound(),
  'alarm-sound-clear': () => clearAlarmSound(),
  'alarm-try': () => { tryAlarm(); toast('Probewecker klingelt in 10 Sekunden. Sperr jetzt das Handy.'); },
  'alarm-settings': kind => openPhoneSettings(kind),
  'notify-allow': async () => { await notifier.request(); render(); },
  export: () => { if (isNative) return saveNativeFile(`project-comeback-${today()}.json`, store.exportText(state)); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([store.exportText(state)], { type: 'application/json' })); a.download = `project-comeback-${today()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast('Export erstellt. Falls kein Download startet, nutze „Als Text kopieren“.'); },
  'export-copy': async () => { try { await navigator.clipboard.writeText(store.exportText(state)); toast('Daten kopiert.'); } catch { openSheet({ title: 'Daten als Text', body: `<p>Text markieren und kopieren.</p><textarea rows="12" readonly aria-label="Exportdaten">${esc(store.exportText(state))}</textarea>` }); } },
  'import-text': () => openSheet({ title: 'Gesicherten Text einfügen', submit: 'import-text', body: '<div class="field"><label for="imp">Kopierte Exportdaten</label><textarea id="imp" name="text" rows="8"></textarea></div><p class="form-error" role="alert" hidden></p>', footer: '<button class="btn primary"><span>Importieren</span></button>' }),
  restore: async () => { try { await replaceState({ ...store.restoreBackup(), onboarded: true }, 'Sicherung geladen.'); } catch (e) { toast('Diese Sicherung ist nicht lesbar: ' + esc(e.message)); } },
  'load-sample': async () => {
    if (state.sample && gate() === 'join') { startDemo(); return go('home', { own: false }); }
    startDemo(); await replaceState(sampleState(), 'Beispielprofil geladen.');
  },
  wipe: async () => { if (!await confirmDialog({ title: 'Alle Daten löschen?', text: 'Dienste, Profil, Check-ins, Trainings und Sicherungen werden endgültig von diesem Gerät gelöscht. Das lässt sich nicht rückgängig machen.' + (accountMeta?.on ? ' Die Sicherung in deinem Konto bleibt, du wirst hier abgemeldet.' : ''), yes: 'Endgültig löschen', danger: true })) return; setSession(null); if (accountMeta) account.logout(); store.wipe(); state = emptyState(); planner = createPlanner(state); go('home'); toast('Alle Daten gelöscht.'); },
  'mosque-open': async id => {
    const m = ui.mosques?.list?.find(x => x.id === id); if (!m) return;
    toast('Zeiten werden geladen …');
    try { const full = await masjidbox.times(m); if (ui.page !== 'mosque') return; draft = { mosque: full }; toast('Zeiten geladen.'); openSheet(mosqueSheet(full, today())); } catch (e) { toast(mosqueErrorText(e)); }
  },
  'mosque-pick': () => {
    const { km, ...m } = draft.mosque, city = ui.mosques?.place || state.profile.prayer.city;
    propose(m.name, { mosque: { ...m, fetchedAt: Date.now() }, profile: { ...state.profile, prayer: { ...state.profile.prayer, on: true, city } } }, { done: 'Deine Moschee ist eingestellt.' });
  },
  'mosque-refresh': () => refreshMosque(true),
  'mosque-remove': async () => { if (await confirmDialog({ title: 'Moschee entfernen?', text: 'Danach rechnet die App die Gebetszeiten wieder selbst.', yes: 'Entfernen' })) propose('Moschee entfernt', { mosque: null }, { done: 'Moschee entfernt.' }); },
  'mosque-suggest': async () => { try { const url = await masjidbox.suggestLink(); openSheet({ title: 'Moschee eintragen', kind: 'center', body: `<p>Auf der Seite von Masjidbox kannst du eine fehlende Moschee vorschlagen. Es kann dauern, bis sie hier erscheint.</p><a class="btn primary" href="${esc(url)}" target="_blank" rel="noopener"><span>Zu Masjidbox</span>${icon('right', 20)}</a>` }); } catch (e) { toast(mosqueErrorText(e)); } },
  'acc-form': kind => openSheet(accountForm(kind, $('#acc-mail')?.value || accountMeta?.email)),
  'update-check': () => checkUpdate(),
  'update-install': () => installUpdate(),
  'acc-skip': () => { setAccountMeta({ declined: true }); go('home'); },
  'acc-resend': email => withAccount(async () => { await account.resend(email); toast('E-Mail noch einmal geschickt.'); }),
  'acc-allow': () => withAccount(async () => { await sync.allow(); if (accountMeta?.savedAt) toast('Deine Daten sind im Konto gesichert.'); }),
  'acc-sync': () => withAccount(async () => { await sync.run(); if (!accountMeta?.error && !accountMeta?.conflict) toast('Alles gesichert.'); }),
  'acc-remote': () => withAccount(() => sync.useRemote()),
  'acc-local': () => withAccount(async () => { const old = await sync.keepLocal(); if (old) store.backup(JSON.stringify(old), 'Stand aus dem Konto'); toast('Stand von diesem Gerät ist jetzt im Konto.'); }),
  'acc-logout': async () => { if (await confirmDialog({ title: 'Abmelden?', text: 'Deine Daten bleiben auf diesem Gerät. Neue Änderungen werden nicht mehr im Konto gesichert.', yes: 'Abmelden' })) { await withAccount(() => account.logout()); endDemo(); go('home'); toast('Abgemeldet.'); } },
  'acc-stop': async () => { if (await confirmDialog({ title: 'Sicherung löschen?', text: 'Die Daten in deinem Konto werden endgültig gelöscht. Auf diesem Gerät bleibt alles.', yes: 'Löschen', danger: true })) await withAccount(async () => { await sync.stop(); setAccountMeta({ declined: true }); toast('Sicherung gelöscht.'); }); },
  'acc-delete': async () => { if (await confirmDialog({ title: 'Konto löschen?', text: 'Dein Konto und alle Daten darin werden endgültig gelöscht. Auf diesem Gerät bleibt alles.', yes: 'Konto löschen', danger: true })) await withAccount(async () => { await account.removeAccount(); toast('Konto gelöscht.'); }); },
  'start-own': () => { if (signedIn()) return openSheet(startForm(emptyState().profile)); closeSheet(); go('home', { own: true }); }
};
const START_FIELDS = [['personal', 'name'], ['work', 'workStyle'], ['sleep', 'sleepMin'], ['sleep', 'wakeTime'], ['work', 'travelMin'], ['goals', 'goals'], ['goals', 'trainingGoal'], ['gear', 'equipment'], ['gear', 'sports'], ['gear', 'spare'], ['diet', 'diet.halal']];
const startField = ([g, n]) => PROFILE_FORMS[g].fields.find(f => f.name === n);
function startForm(p) {
  return { title: 'Dein Profil', kind: 'center', submit: 'start', body: `<p>Alles lässt sich später ändern. Dein Comeback beginnt heute.</p>${START_FIELDS.map(startField).map(f => field(f, f.name.split('.').reduce((o, k) => o[k], p))).join('')}<p class="form-error" role="alert" hidden></p>`, footer: '<button class="btn primary"><span>Loslegen</span></button>' };
}

const submits = {
  'acc-login': form => withAccount(async () => {
    const { email, password } = accountInput(form);
    if (!email || !password) return showError(form, 'Bitte E-Mail und Passwort eintragen.');
    if (accountMeta && accountMeta.email !== email.toLowerCase()) setAccountMeta(null); // anderes Konto: nichts vom alten übernehmen
    await account.login(email, password);
    if (state.sample) ui.own = true;
    try { await sync.run(true); } finally { closeSheet(); go(accountMeta?.conflict ? 'account' : 'home'); }
  }, form),
  'acc-register': form => withAccount(async () => {
    const { email, password } = accountInput(form);
    if (!/^\S+@\S+\.\S+$/.test(email)) return showError(form, 'Bitte eine gültige E-Mail-Adresse eintragen.');
    if (password.length < MIN_PASSWORD) return showError(form, `Das Passwort braucht mindestens ${MIN_PASSWORD} Zeichen.`);
    if (accountMeta) setAccountMeta(null);
    if (await account.register(email, password)) { closeSheet(); return go('home', { own: !!state.sample }); }
    openSheet({ title: 'Schau in dein Postfach', body: `<p>Wir haben eine E-Mail an <b>${esc(email)}</b> geschickt. Tippe auf den Link darin und melde dich danach hier an.</p><p class="muted">Nichts angekommen? Schau im Spam-Ordner nach. Vielleicht gibt es für diese Adresse auch schon ein Konto.</p>${btn('E-Mail noch einmal schicken', 'acc-resend:' + esc(email), 'link')}`, footer: btn('<span>Ich habe bestätigt, anmelden</span>', 'acc-form:login', 'btn primary') });
  }, form),
  'acc-forgot': form => withAccount(async () => {
    const { email } = accountInput(form);
    if (!/^\S+@\S+\.\S+$/.test(email)) return showError(form, 'Bitte eine gültige E-Mail-Adresse eintragen.');
    await account.forgot(email); closeSheet(); toast('Falls es ein Konto gibt, ist der Link unterwegs.');
  }, form),
  'acc-password': form => withAccount(async () => {
    const { password } = accountInput(form);
    if (password.length < MIN_PASSWORD) return showError(form, `Das Passwort braucht mindestens ${MIN_PASSWORD} Zeichen.`);
    await account.setPassword(mailBack.access, password); closeSheet(); toast('Passwort geändert. Melde dich jetzt damit an.');
  }, form),
  'shop-add': form => {
    const name = new FormData(form).get('name').trim(), s = currentShopping(planner, Date.now());
    if (!name) return showError(form, 'Bitte einen Namen eintragen.');
    if (s.extra.length >= 100) return showError(form, 'Mehr als 100 eigene Produkte sind nicht möglich.');
    patch({ shopping: { ...s, extra: [...s.extra, { id: uid(), name: name.slice(0, 60), done: false }] } }); render(); $('#shop-name').focus({ preventScroll: true });
  },
  'mosque-search': async form => {
    const q = new FormData(form).get('q').trim(), same = v => v.toLocaleLowerCase('de');
    if (!q) return showError(form, 'Bitte einen Ort oder Namen eintragen.');
    const place = Object.keys(CITIES).find(k => k !== 'custom' && same(CITIES[k][0]) === same(q)) ?? '', run = { label: q, place, busy: true, list: [] };
    ui.mosques = run; render();
    let found;
    try { found = { list: place ? await masjidbox.nearby(CITIES[place][1], CITIES[place][2]) : await masjidbox.search(q) }; } catch (e) { found = { list: [], error: mosqueErrorText(e) }; }
    if (ui.mosques !== run) return; // inzwischen läuft eine neuere Suche
    ui.mosques = { label: q, place, ...found };
    if (ui.page === 'mosque') { render(); $('#mres')?.focus({ preventScroll: true }); $('#mres')?.scrollIntoView({ block: 'nearest' }); }
  },
  'import-text': async form => { try { await importText(new FormData(form).get('text')); closeSheet(); } catch (e) { showError(form, 'Import nicht möglich: ' + e.message); } },
  'roster-text': form => { const t = new FormData(form).get('text').trim(); if (!t) return showError(form, 'Bitte den Text einfügen.'); showRoster(t); closeSheet(); render(); scrollTo(0, 0); },
  event: saveEvent,
  location: form => {
    const f = Object.fromEntries(new FormData(form)), num = v => v === '' ? null : Number(v);
    const l = cleanLocation({ ...draft.location, ...f, name: f.name.trim(), travelTo: num(f.travelTo), travelHome: num(f.travelHome), buffer: num(f.buffer) ?? 0 });
    if (!l) return showError(form, 'Bitte einen Namen eintragen.');
    const known = state.locations.some(x => x.id === l.id), old = draft.location;
    propose(l.name, { locations: known ? state.locations.map(x => x.id === l.id ? l : x) : [...state.locations, l] }, { adjust: () => openSheet(locationForm(l, !known)), done: 'Einsatzort gespeichert.' });
    draft = { location: old };
  },
  'task-move': form => {
    const time = new FormData(form).get('time'), { task } = draft;
    if (!isTime(time)) return showError(form, 'Bitte eine Uhrzeit eintragen.');
    if (time === task.time && task.kind !== 'sleep') return closeSheet();
    if (task.id.startsWith('sleep@')) {
      const { tasks, date } = moveSleep(planner, task, time); patch({ tasks }); closeSheet(); render();
      return toast(`Schlafbeginn: ${date === task.date ? '' : `${fmtDay(date)}, `}${time} Uhr. ${wakeText(task)}`);
    }
    setTask(task.date, task.id, record(task, { time, pinned: true })); closeSheet(); render();
    const clash = planner.conflicts(task.date, task.date).find(c => c.pinned === task.id);
    toast(task.kind === 'wake' ? `Aufstehen um ${time} Uhr. Dein Tag passt sich an.` : clash ? 'Verschoben, aber die Zeit überschneidet sich mit deinem Plan.' : `Auf ${time} Uhr verschoben.`);
  },
  feedback: form => {
    const f = new FormData(form), feel = f.get('feel'), pain = f.get('pain');
    if (!feel || !pain) return showError(form, 'Bitte beide Fragen beantworten.');
    const { date, unit } = session, short = unit.focus === 'short', zone = pain === 'yes' ? f.get('zone') || null : null;
    const log = { stage: unit.stage, reduced: unit.reduced, minutes: timer.activeMinutes(session, Date.now()), rounds: unit.rounds, feel, pain: pain === 'yes', focus: unit.focus, short, zone, ex: session.results };
    const item = planner.dayPlan(date).find(i => i.kind === (short ? 'short' : 'training'));
    if (short && state.logs[date] && !state.logs[date].short) { setSession(null); closeSheet(); go('gym', { date, short: false }); return toast('Kurzprogramm erledigt. Deine volle Einheit bleibt gespeichert.'); }
    patch({ logs: { ...state.logs, [date]: log } });
    if (item) markDone(item);
    setSession(null); closeSheet(); go('gym', { date, short }); toast('Einheit gespeichert. Stark!');
    if (zone && !state.profile.spare.includes(zone)) confirmDialog({ title: `${ZONES[zone]} schonen?`, text: 'Übungen, die dort stark belasten, werden ab jetzt ausgelassen. Halten die Beschwerden an, lass sie ärztlich abklären.', yes: 'Schonen' }).then(ok => { if (ok) { patch({ profile: { ...state.profile, spare: [...state.profile.spare, zone] } }); render(); } });
  },
  profile: (form, key) => {
    const next = readProfile(form, key, state.profile), clean = cleanProfile(next);
    if (key === 'ramadan') {
      const r = next.ramadan;
      if (!r.start || !r.end || !clean.ramadan.start) return showError(form, 'Bitte Beginn und Ende prüfen. Der Zeitraum darf höchstens 32 Tage lang sein.');
      if (r.on && !prayersFor(r.start, clean, state.mosque, true).length) return showError(form, 'Bitte trag zuerst bei den Gebetszeiten deinen Ort ein.');
    }
    const wrong = PROFILE_FORMS[key].fields.find(f => { const get = o => f.name.split('.').reduce((a, k) => a?.[k], o); return !f.list && f.type !== 'multi' && (f.required && (get(next) === null || get(next) === '') || (get(next) ?? '') !== '' && get(next) !== get(clean)); });
    if (wrong) return showError(form, `Bitte „${wrong.label}“ prüfen.`);
    if (!!clean.restStart !== !!clean.restEnd) return showError(form, 'Bitte Beginn und Ende der Ruhephase eintragen.');
    if (clean.prayer.on && clean.prayer.city === 'custom' && (clean.prayer.lat === null || clean.prayer.lon === null)) return showError(form, 'Bitte Breiten- und Längengrad eintragen.');
    const askPrayer = clean.diet.halal && !state.profile.diet.halal && !clean.prayer.on;
    if (askPrayer) confirmDialog({ title: 'Gebetszeiten anzeigen?', text: 'Die App kann die fünf Gebete im Tagesplan zeigen und das Training darum herum planen.', yes: 'Einrichten' }).then(ok => { if (ok) openSheet(profileForm('prayer', { ...state.profile, prayer: { ...state.profile.prayer, on: true } })); });
    propose(PROFILE_FORMS[key].title, { profile: clean }, { adjust: () => openSheet(profileForm(key, clean)), done: 'Einstellungen gespeichert.' });
  },
  custom: form => {
    const f = new FormData(form), c = { ...draft.custom, title: f.get('title').trim(), time: f.get('time'), date: f.get('date'), lead: Math.max(0, Math.min(240, Number(f.get('lead')) || 0)), on: f.get('on') === 'on' };
    if (!c.title || !isTime(c.time)) return showError(form, 'Bitte Text und Uhrzeit eintragen.');
    patch({ reminders: { ...state.reminders, custom: [...state.reminders.custom.filter(x => x.id !== c.id), c].sort((a, b) => a.time < b.time ? -1 : 1) } }); closeSheet(); render(); toast('Erinnerung gespeichert.');
  },
  start: async form => {
    const p = emptyState().profile, f = new FormData(form), t = today();
    for (const x of START_FIELDS.map(startField)) { const [a, b] = x.name.split('.'), v = x.type === 'check' ? f.get(x.name) === 'on' : x.type === 'multi' ? f.getAll(x.name) : x.type === 'number' || x.num ? Number(f.get(x.name)) : f.get(x.name); if (b) p[a][b] = v; else p[a] = v; }
    if (!isTime(p.wakeTime) || !(p.trainingGoal >= 1 && p.trainingGoal <= 7) || !(p.travelMin >= 0 && p.travelMin <= 600)) return showError(form, 'Bitte Aufstehzeit, Fahrzeit und Einheiten prüfen.');
    const next = { ...emptyState(), onboarded: true, profile: cleanProfile({ ...p, comebackStart: t, trainingStart: t }) };
    if (state.onboarded) { closeSheet(); return replaceState(next, 'Dein Plan ist bereit.', !state.sample); }
    newStart(); commit(next); closeSheet(); go('home', { date: t }); toast('Dein Plan ist bereit.');
  }
};
const changes = {
  jump: el => { if (isDate(el.value)) { ui.date = clampDate(el.value); render(); } },
  'check-h': el => { const v = ui.check.values; v.sleepMin = +el.value * 60 + v.sleepMin % 60; render(); },
  'check-m': el => { const v = ui.check.values; v.sleepMin = Math.floor(v.sleepMin / 60) * 60 + +el.value; render(); },
  'rem-all': el => { patch({ reminders: { ...state.reminders, enabled: el.checked } }); render(); },
  'rem-on': (el, k) => { setRule(k, { on: el.checked }); }, 'rem-lead': (el, k) => { setRule(k, { lead: +el.value }); },
  'alarm-on': el => { patch({ alarm: { ...state.alarm, on: el.checked } }); updatePhone(); if (el.checked && !(notifier.permission() === 'granted')) notifier.request(); render(); },
  'alarm-snooze': el => { patch({ alarm: { ...state.alarm, snooze: +el.value } }); },
  roster: readRoster,
  'ro-type': (el, n) => { const s = ui.roster.shifts[n]; s.type = el.value; s.title = ''; render(); },
  'ro-start': (el, n) => { ui.roster.shifts[n].start = normalizeTime(el.value); render(); }, 'ro-end': (el, n) => { ui.roster.shifts[n].end = normalizeTime(el.value); render(); },
  'ro-on': (el, n) => { ui.roster.days[n].on = el.checked; render(); }, 'ro-date': (el, n) => { ui.roster.days[n].date = el.value; render(); }, 'ro-key': (el, n) => { ui.roster.days[n].key = el.value; render(); },
  'ro-loc': el => { ui.roster.locationId = el.value; },
  import: importFile
};
const setRule = (k, o) => { const r = state.reminders; patch({ reminders: { ...r, types: { ...r.types, [k]: { ...r.types[k], ...o } } } }); render(); };

const split = v => { const i = v.indexOf(':'); return i < 0 ? [v, ''] : [v.slice(0, i), v.slice(i + 1)]; };
document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]');
  if (!el || el.disabled) return;
  const [name, arg] = split(el.dataset.a);
  actions[name]?.(arg, el);
});
document.addEventListener('submit', e => {
  const name = e.target.dataset.submit;
  if (!name) return;
  e.preventDefault();
  for (const t of e.target.querySelectorAll('[data-time]')) t.value = normalizeTime(t.value);
  const [n, arg] = split(name);
  submits[n](e.target, arg);
});
document.addEventListener('change', e => {
  const el = e.target, wrap = el.closest('.event-form');
  if (el.dataset.time !== undefined) el.value = normalizeTime(el.value);
  if (el.dataset.change) { const [n, arg] = split(el.dataset.change); return changes[n](el, arg); }
  if (!wrap) return;
  const form = el.form;
  if (el.name === 'type' || el.name === 'locationId') { // Standardwerte neu übernehmen, Notizen und Datum behalten
    const e2 = readEvent(form, draft.event);
    if (el.name === 'type') { if (Object.values(EVENT_TYPES).some(t => t.label === e2.title) || !form.elements.title.value) e2.title = ''; if (EVENT_TYPES[e2.type].work && !e2.locationId && !EVENT_TYPES[draft.event.type].work) e2.locationId = state.locations[0]?.id ?? ''; }
    const scope = form.elements.scope?.value;
    draft.event = EVENT_TYPES[e2.type].work || el.name === 'type' ? withDefaults(e2) : e2;
    const top = $('.sheet-body').scrollTop;
    showEvent();
    const f = $('#sheet form');
    if (scope) f.elements.scope.value = scope;
    $('.sheet-body').scrollTop = top;
    (el.name === 'type' ? f.querySelector('[name=type]:checked') : f.elements.locationId).focus({ preventScroll: true });
    return;
  }
  if (el.name === 'differs') { wrap.dataset.differs = el.checked; if (el.checked && !form.elements.actualStart.value) { form.elements.actualStart.value = form.elements.officialStart.value; form.elements.actualEnd.value = form.elements.officialEnd.value; } }
  if (el.name === 'repeat') wrap.dataset.repeat = el.value;
  const cur = readEvent(form, draft.event);
  wrap.querySelector('.calc').innerHTML = eventSummary(cur.dates ? { ...cur, date: cur.dates[0] } : cur, state);
});
// Pfeiltasten im Monatskalender
document.addEventListener('keydown', e => {
  const grid = e.target.closest?.('[data-grid]'), step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
  if (!grid || !step) return;
  e.preventDefault();
  const [name, d] = split(e.target.dataset.a), to = clampDate(addDays(d, step)), key = name + ':' + to;
  if (![...grid.querySelectorAll('[data-a]')].some(b => b.dataset.a === key) || name !== 'multi-toggle') { ui.date = to; render(); }
  [...document.querySelectorAll('[data-grid] [data-a]')].find(b => b.dataset.a === key)?.focus();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && isNative) updatePhone();
  if (document.hidden) { if (session && !session.paused && !timer.isFinished(session)) { setSession(timer.pause(timer.catchUp(session, Date.now()), Date.now())); ui.pauseReason = 'Pausiert, weil du die App verlassen hast.'; } return; }
  minute(true); sync.run();
});
addEventListener('online', () => sync.run());
/** Einmal pro Intervall: Tageswechsel, Countdown, Erinnerungen. */
function minute(force) {
  const t = today();
  if (t !== lastToday) { if (ui.date === lastToday) ui.date = t; lastToday = t; freeze(); force = true; }
  checkReminders();
  refreshMosque();
  const busy = $('#sheet').open || $('#ask').open || document.activeElement?.matches?.('input,select,textarea');
  if (!busy && (ui.page === 'home' || force && ui.page === 'gym')) render();
  else for (const el of document.querySelectorAll('[data-count]')) el.textContent = countdown(+el.dataset.count, Date.now());
}

// ---- Start ----
const mailBack = mailReturn(location.hash);
if (mailBack) history.replaceState(null, '', location.pathname + location.search); // Schlüssel nicht in der Adresse stehen lassen
commit(state);
lastToday = today();
// Als App (Android oder vom Startbildschirm) lässt sich nichts vergrößern. Im normalen Browser bleibt der Zoom als Sehhilfe.
if (isNative || ['standalone', 'fullscreen'].some(m => matchMedia(`(display-mode: ${m})`).matches)) document.documentElement.classList.add('as-app');
if (state.onboarded) { freeze(); const tasks = healSleep(planner, Date.now()); if (tasks) patch({ tasks }); }
initDialogs(() => $('#app'));
if (session && !session.paused && !timer.isFinished(session)) { session = timer.pause(session, Date.now()); ui.pauseReason = 'Pausiert, weil du die App verlassen hast.'; }
if (session) { ui.page = 'gym'; ui.date = session.date; ui.reps = timer.currentStep(session)?.goal ?? 0; }
render();
if (loaded.status === 'migrated') toast('Deine Daten aus Version 0.2 wurden übernommen und vorher gesichert.');
if (loaded.status === 'recovered') toast('Der gespeicherte Stand war nicht lesbar. Eine Kopie wurde gesichert.', { action: 'page:data', label: 'Ansehen' });
if (mailBack?.type === 'recovery') openSheet(accountForm('password'));
else if (mailBack) openSheet(mailBack.type === 'error' ? { title: 'Link abgelaufen', body: '<p>Dieser Link gilt nicht mehr. Fordere in der App einen neuen an.</p>' } : { title: 'E-Mail bestätigt', body: '<p>Dein Konto ist bereit. Melde dich jetzt in der App an.</p>', footer: btn('<span>Hier anmelden</span>', 'acc-form:login', 'btn primary') });
sync.run();
setInterval(tick, 200);
setInterval(() => minute(false), 20000);
// Zurück-Taste am Android-Handy: Fenster schließen, eine Ebene zurück, sonst verlässt sie die App.
if (isNative) globalThis.comebackBack = () => {
  const open = [$('#ask'), $('#sheet')].find(d => d.open);
  if (open) { open.close(''); return true; }
  if (gate() ? !beforeGate() : ui.page === 'home' || session && ui.page === 'gym') return false;
  go(gate() ? 'home' : ui.page === 'recipe' && ui.fromShop ? 'shopping' : PARENT[ui.page] ?? 'home');
  return true;
};
/** Eine neue Version wird je Öffnen einmal gemeldet, nie mitten im Training. */
let updateTold = '';
const tellUpdate = () => { const { next } = updateStatus(); if (next && next !== updateTold && !session && !gate() && ui.page !== 'updates') { updateTold = next; toast(`Version ${esc(next)} ist da.`, { action: 'page:updates', label: 'Ansehen' }); } };
const openUpdates = () => { if (openedForUpdate() && !gate()) { closeSheet(); go('updates'); } };
onNative((event, data) => {
  if (event === 'open') return openUpdates();
  if (event === 'update') { tellUpdate(); if (!typing() && ['updates', 'profile'].includes(ui.page)) render(); return; }
  if (event === 'saved') return toast(data.ok ? 'Sicherung gespeichert.' : 'Die Sicherung wurde nicht gespeichert.');
  if (data?.error) toast(esc(data.error), { alert: true });
  if (['alarm', 'reminders'].includes(ui.page)) render();
});
if (!isNative && 'serviceWorker' in navigator && $('link[rel=manifest]') && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
if (isNative) { openUpdates(); tellUpdate(); }
