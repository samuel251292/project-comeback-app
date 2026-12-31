// Freiwilliges Konto: Anmelden, automatische Sicherung, zwei Stände, Löschen.
import { fmtShort, localParts } from '../../core/time.js';
import { MIN_PASSWORD, accountErrorText } from '../../integrations/account.js';
import { btn, esc, icon, notice, primary, row, secondary, title } from '../components.js';

const when = (iso, tz) => { const l = localParts(Date.parse(iso), tz); return `${fmtShort(l.date)}, ${l.time} Uhr`; };
const CONSENT = `<p>Damit deine Daten beim Handywechsel nicht verloren gehen, speichert die App sie in deinem Konto:</p>
  <ul class="plain-list"><li>Profil mit Körperdaten, Zielen und Ernährung</li><li>Dienste, Einsatzorte und Tagesplan</li><li>Schlaf, Check-ins, Beschwerden und Trainings</li><li>Gebetszeiten, Ramadan und deine Moschee, falls eingestellt</li></ul>
  <p>Sie liegen beim Anbieter Supabase auf einem Server in Frankfurt. Andere Nutzer und Arbeitgeber sehen sie nicht. Der Betreiber der App könnte technisch darauf zugreifen.</p>
  <p>Das ist freiwillig. Du kannst die Sicherung hier jederzeit löschen, die App läuft dann normal weiter.</p>`;
export function accountView({ planner, account, busyAccount }) {
  const m = account.meta, { state, tz } = planner, wait = busyAccount ? 'disabled' : '';
  if (!m || m.expired || !m.refresh) return `<div class="two-pane"><section class="glass pane">${title('', 'Konto und Sicherung')}
    ${m?.expired ? notice('Du bist nicht mehr angemeldet. Deine Daten auf diesem Gerät sind noch da. Melde dich neu an, damit sie wieder gesichert werden.', 'warn') : ''}
    <p>Mit einem Konto gehen deine Daten nicht verloren. Auf einem neuen Handy meldest du dich an und alles ist wieder da.</p>
    ${primary('Anmelden', 'acc-form:login', 'right')}${secondary('Konto erstellen', 'acc-form:register', 'user')}
    <p class="muted">Das Konto ist freiwillig. Ohne Konto bleibt alles nur auf diesem Gerät.</p></section></div>`;
  const status = m.conflict ? '' : !m.on ? '' : m.error ? notice(`${accountErrorText({ code: m.error })} Deine Daten sind auf diesem Gerät gespeichert und werden später gesichert.`, 'warn')
    : row({ ic: 'check', label: m.savedAt ? 'Gesichert' : 'Wird gesichert', sub: m.savedAt ? when(m.savedAt, tz) : state.onboarded && !state.sample ? 'Einen Moment …' : 'Sobald du dein eigenes Profil angelegt hast' });
  return `<div class="two-pane"><section class="glass pane">${title('', 'Konto und Sicherung')}
    ${row({ ic: 'user', label: 'Angemeldet', sub: esc(m.email) })}
    ${m.conflict ? `${notice(`Im Konto liegt ein anderer Stand als auf diesem Gerät, gesichert am ${when(m.conflict.at, tz)}. Welchen möchtest du behalten?`, 'warn')}
      ${primary('Stand aus dem Konto nehmen', 'acc-remote', 'download', wait)}${secondary('Stand von diesem Gerät behalten', 'acc-local', 'upload', wait)}
      <p class="muted">Der andere Stand bleibt als automatische Sicherung auf diesem Gerät. Du findest sie unter „Daten und Datenschutz“.</p>` : ''}
    ${status}
    ${m.on ? '' : `<h2 class="h2">Automatische Sicherung</h2>${CONSENT}${primary('Zustimmen und sichern', 'acc-allow', 'check', wait)}`}
    ${m.on && !m.conflict && state.onboarded && !state.sample ? secondary('Jetzt sichern', 'acc-sync', 'upload', wait) : ''}
    ${secondary('Abmelden', 'acc-logout')}</section>
    <section class="glass pane"><h2 class="h2">Löschen</h2>
    ${m.on ? `<p>Du ziehst deine Zustimmung zurück und die Daten im Konto werden gelöscht. Auf diesem Gerät bleibt alles.</p>${secondary('Sicherung löschen', 'acc-stop', 'trash', wait)}` : ''}
    <p>Löscht dein Konto und alle Daten darin. Auf diesem Gerät bleibt alles.</p>${btn(`${icon('trash', 20)}<span>Konto löschen</span>`, 'acc-delete', 'btn danger', wait)}</section></div>`;
}
const input = (id, label, name, type, auto, extra = '', hint = '') => `<div class="field"><label for="${id}">${label}</label><input id="${id}" name="${name}" type="${type}" autocomplete="${auto}" autocapitalize="none" spellcheck="false" required ${hint ? `aria-describedby="${id}h"` : ''} ${extra}>${hint ? `<small id="${id}h">${hint}</small>` : ''}</div>`;
const foot = label => `<button class="btn primary"><span>${label}</span></button>`, oops = '<p class="form-error" role="alert" hidden></p>';
export function accountForm(kind, email = '') {
  const mail = input('acc-mail', 'E-Mail', 'email', 'email', 'username', `value="${esc(email)}"`), rule = `Mindestens ${MIN_PASSWORD} Zeichen`;
  return {
    login: { title: 'Anmelden', submit: 'acc-login', footer: foot('Anmelden'), body: mail + input('acc-pass', 'Passwort', 'password', 'password', 'current-password') + oops + btn('Passwort vergessen', 'acc-form:forgot', 'link') },
    register: { title: 'Konto erstellen', submit: 'acc-register', footer: foot('Konto erstellen'), body: `<p>In der Probephase können sich nur freigeschaltete Adressen registrieren.</p>${mail}${input('acc-pass', 'Passwort', 'password', 'password', 'new-password', `minlength="${MIN_PASSWORD}" maxlength="72"`, rule)}${oops}` },
    forgot: { title: 'Passwort vergessen', submit: 'acc-forgot', footer: foot('Link schicken'), body: `<p>Du bekommst eine E-Mail mit einem Link. Dort legst du ein neues Passwort fest.</p>${mail}${oops}` },
    password: { title: 'Neues Passwort', submit: 'acc-password', footer: foot('Speichern'), body: input('acc-pass', 'Neues Passwort', 'password', 'password', 'new-password', `minlength="${MIN_PASSWORD}" maxlength="72"`, rule) + oops }
  }[kind];
}
