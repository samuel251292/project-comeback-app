// Updates der Android-App: suchen, laden, installieren.
import { fmtShort, localParts } from '../../core/time.js';
import { bar, esc, notice, primary, row, secondary, title } from '../components.js';
import { updateStatus } from '../../native/bridge.js';

const PROBLEM = {
  offline: 'Die Suche hat nicht geklappt. Prüf dein Internet und versuch es noch einmal.',
  download: 'Der Download hat nicht geklappt. Versuch es in ein paar Minuten noch einmal.',
  storage: 'Auf deinem Handy ist zu wenig Platz für das Update.',
  install: 'Android hat das Update nicht installiert. Versuch es noch einmal.'
};
export function updatesView({ planner }) {
  const u = updateStatus(), at = u.checked ? localParts(u.checked, planner.tz) : null;
  const body = u.busy === 'loading' ? `<p role="status">Version ${esc(u.next)} wird geladen …</p>${bar(u.percent, 100, 'Download')}`
    : u.busy === 'installing' ? '<p role="status">Android fragt gleich, ob du aktualisieren möchtest. Tippe dort auf „Aktualisieren“.</p>'
    : `${u.problem ? notice(PROBLEM[u.problem] ?? PROBLEM.install, 'warn') : ''}${u.next
      ? `<h2 class="h2">Version ${esc(u.next)} ist da</h2>${u.notes?.length ? `<ul class="plain-list">${u.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
        ${primary('Jetzt aktualisieren', 'update-install', 'download')}
        <p class="muted">${u.size ? `${(u.size / 1e6).toLocaleString('de-AT', { maximumFractionDigits: 1 })} MB. ` : ''}Deine Daten bleiben erhalten. Die App schließt sich dabei, danach tippst du auf die Meldung „Update fertig“.</p>
        ${u.allowed ? '' : notice('Beim ersten Mal öffnet sich eine Einstellung von Android. Erlaube dort COMEBACK, Apps zu installieren, und geh zurück. Das Update startet dann von selbst.')}`
      : at && !u.problem ? row({ ic: 'check', label: 'Du hast die neueste Version', sub: `Zuletzt gesucht: ${fmtShort(at.date)}, ${at.time} Uhr` }) : ''}
      ${secondary(u.busy === 'checking' ? 'Wird gesucht …' : 'Nach Updates suchen', 'update-check', 'undo', u.busy === 'checking' ? 'disabled' : '')}`;
  return `<section class="glass pane narrow">${title('Profil', 'Updates')}${row({ ic: 'info', label: 'Installiert', value: esc(u.version) })}${body}
    <p class="muted">Die App sucht einmal am Tag selbst und meldet sich, wenn es etwas Neues gibt. Dabei werden keine Daten von dir gesendet.</p></section>`;
}
