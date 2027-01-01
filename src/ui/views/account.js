// Konto: Startbildschirm, Anmelden, automatische Sicherung, zwei Stände, Löschen.
import { fmtShort, localParts } from '../../core/time.js';
import { MIN_PASSWORD, accountErrorText } from '../../integrations/account.js';
import { btn, esc, icon, notice, primary, row, secondary, title } from '../components.js';

const when = (iso, tz) => { const l = localParts(Date.parse(iso), tz); return `${fmtShort(l.date)}, ${l.time} Uhr`; };
const CONSENT = `<p>Damit deine Daten beim Handywechsel nicht verloren gehen, speichert die App sie in deinem Konto:</p>
  <ul class="plain-list"><li>Profil mit Körperdaten, Zielen und Ernährung</li><li>Dienste, Einsatzorte und Tagesplan</li><li>Schlaf, Check-ins, Beschwerden und Trainings</li><li>Gebetszeiten, Ramadan und deine Moschee, falls eingestellt</li></ul>
  <p>Sie liegen beim Anbieter Supabase auf einem Server in Frankfurt. Andere Nutzer und Arbeitgeber sehen sie nicht. Der Betreiber der App könnte technisch darauf zugreifen.</p>
  <p>Die Sicherung ist freiwillig. Du kannst sie im Profil unter „Sicherung“ jederzeit löschen, die App läuft dann normal weiter.</p>`;
const hero = (inner, cls = '') => `<section class="welcome ${cls}"><img class="hero-img" src="assets/img/hero-900.webp" srcset="assets/img/hero-900.webp 900w, assets/img/hero-1672.webp 1672w" sizes="100vw" alt="" width="1672" height="941"><div>${inner}</div></section>`;
/** Alles vor der App: registrieren oder anmelden, Sicherung erlauben, Profil anlegen. */
export function startView({ gate, planner, account, store, busyAccount }) {
  const { state } = planner, wait = busyAccount ? 'disabled' : '', own = state.onboarded && !state.sample;
  const who = `<p class="muted">Angemeldet als ${esc(account.meta?.email)}</p>`, out = btn('Abmelden', 'acc-logout', 'link');
  if (gate === 'consent') return `<section class="glass pane start-step">${title('', 'Deine Daten sichern')}${CONSENT}${primary('Zustimmen und weiter', 'acc-allow', 'right', wait)}${secondary('Ohne Sicherung weiter', 'acc-skip', '', wait)}${who}${out}</section>`;
  if (gate === 'profile') return hero(`<h1>Jetzt noch dein Profil.</h1><p>Trag Dienste, Schlafbedarf und Ziele einmal ein. Du bekommst jeden Tag einen Ablauf, der dazu passt.</p>
    ${primary('Profil anlegen', 'start-own', 'right')}<label class="btn secondary file">${icon('upload', 20)}<span>Sicherung importieren</span><input type="file" accept="application/json,.json" data-change="import"></label>${who}${out}`);
  return hero(`<p class="eyebrow">Rebuild. Rise. Return.</p><h1>${own ? 'Willkommen zurück.' : 'Dein Plan passt sich an dein Leben an.'}</h1>
    <p>${own ? 'Melde dich an, um weiterzumachen. Deine Daten auf diesem Gerät sind noch da.' : 'Mit deinem Konto bleibt dein Plan erhalten, auch auf einem neuen Handy, Tablet oder PC.'}</p>
    ${own ? primary('Anmelden', 'acc-form:login', 'right') + secondary('Registrieren', 'acc-form:register', 'user') : primary('Registrieren', 'acc-form:register', 'right') + secondary('Anmelden', 'acc-form:login', 'user')}
    ${own ? btn('Daten exportieren', 'page:data', 'link') : btn('Erst das Beispielprofil ansehen', 'load-sample', 'link')}
    ${store.persistent ? '' : notice('Dieser Browser speichert hier nicht dauerhaft.', 'warn')}`, 'entry');
}
/** Direkt im Profil: wer angemeldet ist und wie man hinein- oder hinauskommt. */
export function accountCard({ account }) {
  const m = account.meta;
  if (!m || !(m.refresh || m.expired)) return `<div class="login-card">${primary('Registrieren', 'acc-form:register', 'right')}${secondary('Anmelden', 'acc-form:login', 'user')}</div>`;
  return `<div class="login-card">${row({ ic: 'user', label: m.expired ? 'Nicht mehr angemeldet' : 'Angemeldet', sub: esc(m.email) })}${m.expired ? primary('Wieder anmelden', 'acc-form:login', 'right') : secondary('Abmelden', 'acc-logout')}</div>`;
}
export function accountView({ planner, account, busyAccount }) {
  const m = account.meta, { state, tz } = planner, wait = busyAccount ? 'disabled' : '';
  if (!m || m.expired || !m.refresh) return `<div class="two-pane"><section class="glass pane">${title('Profil', 'Sicherung')}
    ${m?.expired ? notice('Du bist nicht mehr angemeldet. Deine Daten auf diesem Gerät sind noch da. Melde dich neu an, damit sie wieder gesichert werden.', 'warn') : ''}
    <p>Mit einem Konto gehen deine Daten nicht verloren. Auf einem neuen Handy meldest du dich an und alles ist wieder da.</p>
    ${m?.expired ? primary('Anmelden', 'acc-form:login', 'right') : primary('Registrieren', 'acc-form:register', 'right') + secondary('Anmelden', 'acc-form:login', 'user')}</section></div>`;
  const status = m.conflict ? '' : !m.on ? '' : m.error ? notice(`${accountErrorText({ code: m.error })} Deine Daten sind auf diesem Gerät gespeichert und werden später gesichert.`, 'warn')
    : row({ ic: 'check', label: m.savedAt ? 'Gesichert' : 'Wird gesichert', sub: m.savedAt ? when(m.savedAt, tz) : state.onboarded && !state.sample ? 'Einen Moment …' : 'Sobald du dein eigenes Profil angelegt hast' });
  return `<div class="two-pane"><section class="glass pane">${title('Profil', 'Sicherung')}
    ${m.conflict ? `${notice(`Im Konto liegt ein anderer Stand als auf diesem Gerät, gesichert am ${when(m.conflict.at, tz)}. Welchen möchtest du behalten?`, 'warn')}
      ${primary('Stand aus dem Konto nehmen', 'acc-remote', 'download', wait)}${secondary('Stand von diesem Gerät behalten', 'acc-local', 'upload', wait)}
      <p class="muted">Der andere Stand bleibt als automatische Sicherung auf diesem Gerät. Du findest sie unter „Daten und Datenschutz“.</p>` : ''}
    ${status}
    ${m.on ? '' : `<h2 class="h2">Automatische Sicherung</h2>${CONSENT}${primary('Zustimmen und sichern', 'acc-allow', 'check', wait)}`}
    ${m.on && !m.conflict && state.onboarded && !state.sample ? secondary('Jetzt sichern', 'acc-sync', 'upload', wait) : ''}</section>
    <section class="glass pane"><h2 class="h2">Löschen</h2>
    ${m.on ? `<p>Du ziehst deine Zustimmung zurück und die Daten im Konto werden gelöscht. Auf diesem Gerät bleibt alles.</p>${secondary('Sicherung löschen', 'acc-stop', 'trash', wait)}` : ''}
    <p>Löscht dein Konto und alle Daten darin. Auf diesem Gerät bleibt alles.</p>${btn(`${icon('trash', 20)}<span>Konto löschen</span>`, 'acc-delete', 'btn danger', wait)}</section></div>`;
}
const input = (id, label, name, type, auto, extra = '', hint = '') => `<div class="field"><label for="${id}">${label}</label><input id="${id}" name="${name}" type="${type}" autocomplete="${auto}" autocapitalize="none" spellcheck="false" required ${hint ? `aria-describedby="${id}h"` : ''} ${extra}>${hint ? `<small id="${id}h">${hint}</small>` : ''}</div>`;
const foot = label => `<button class="btn primary"><span>${label}</span></button>`, oops = '<p class="form-error" role="alert" hidden></p>';
export function accountForm(kind, email = '') {
  const mail = input('acc-mail', 'E-Mail', 'email', 'email', 'username', `value="${esc(email)}"`), rule = `Mindestens ${MIN_PASSWORD} Zeichen`;
  return {
    login: { title: 'Anmelden', submit: 'acc-login', footer: foot('Anmelden'), body: mail + input('acc-pass', 'Passwort', 'password', 'password', 'current-password') + oops + btn('Passwort vergessen', 'acc-form:forgot', 'link') + btn('Noch kein Konto? Registrieren', 'acc-form:register', 'link') },
    register: { title: 'Registrieren', submit: 'acc-register', footer: foot('Registrieren'), body: `<p>In der Probephase können sich nur freigeschaltete Adressen registrieren.</p>${mail}${input('acc-pass', 'Passwort', 'password', 'password', 'new-password', `minlength="${MIN_PASSWORD}" maxlength="72"`, rule)}${oops}${btn('Schon registriert? Anmelden', 'acc-form:login', 'link')}` },
    forgot: { title: 'Passwort vergessen', submit: 'acc-forgot', footer: foot('Link schicken'), body: `<p>Du bekommst eine E-Mail mit einem Link. Dort legst du ein neues Passwort fest.</p>${mail}${oops}` },
    password: { title: 'Neues Passwort', submit: 'acc-password', footer: foot('Speichern'), body: input('acc-pass', 'Neues Passwort', 'password', 'password', 'new-password', `minlength="${MIN_PASSWORD}" maxlength="72"`, rule) + oops }
  }[kind];
}
