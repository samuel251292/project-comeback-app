// Moschee suchen, ihre Zeiten ansehen und übernehmen.
import { fmtDay, fmtNumeric, localParts, weekday } from '../../core/time.js';
import { btn, empty, esc, icon, notice, primary, row, secondary, title } from '../components.js';
import { CITIES, PRAYERS } from '../../planning/prayerPlanner.js';
import { mosqueSearchReady } from '../../integrations/masjidbox.js';

const out = (href, text) => `<a href="${esc(href)}" target="_blank" rel="noopener">${text}</a>`;
/** Pflichtlink von Masjidbox bei jeder Moschee, die noch niemand verwaltet. */
const claimLink = m => m.claim ? out(m.claim, 'Moschee übernehmen (Claim this masjid)') : '';
/** Quellenangabe. Sie muss auf jeder Seite stehen, die Zeiten einer Moschee zeigt. */
export const mosqueCredit = m => `<p class="muted credit">${esc(m.name)} · Prayer times provided by ${out('https://masjidbox.com', 'Masjidbox')}${m.report ? ` · ${out(m.report, 'Fehler melden')}` : ''}${m.claim ? ` · ${claimLink(m)}` : ''}</p>`;

export function mosqueTimes(m, date) {
  const d = m.days[date];
  if (!d) return notice('Für diesen Tag hat die Moschee keine eigenen Zeiten hinterlegt. Die App rechnet dann selbst.');
  const line = (name, athan, iqama) => `<tr><th scope="row">${name}</th><td>${athan || '–'}</td><td>${iqama || '–'}</td></tr>`;
  return `<table class="times"><caption>${fmtDay(date)}</caption><thead><tr><th scope="col">Gebet</th><th scope="col">Adhan</th><th scope="col">Iqama</th></tr></thead><tbody>
    ${Object.entries(PRAYERS).map(([k, name]) => line(name, ...d[k]) + (k === 'fajr' && d.sunrise ? line('Sonnenaufgang', d.sunrise, '') : '')).join('')}${weekday(date) === 4 ? d.jumuah.map(j => line('Freitagsgebet', ...j)).join('') : ''}</tbody></table>`;
}

export function mosqueSheet(m, date) {
  const own = Object.keys(m.days).length > 0;
  return {
    title: esc(m.name), kind: 'center',
    body: `${m.address ? `<p>${esc(m.address)}</p>` : ''}${own ? mosqueTimes(m, date) + mosqueCredit(m) : notice('Diese Moschee hat bei Masjidbox keine eigenen Zeiten hinterlegt. Du kannst sie deshalb nicht auswählen.', 'warn') + `<p class="muted credit">Masjid data provided by ${out('https://masjidbox.com', 'Masjidbox')}${m.report ? ` · ${out(m.report, 'Fehler melden')}` : ''}</p>${m.claim ? `<p class="claim">Bist du für diese Moschee verantwortlich?<br>${claimLink(m)}</p>` : ''}`}`,
    footer: own ? primary('Diese Moschee auswählen', 'mosque-pick', 'check') : secondary('Schließen', 'close')
  };
}

function results(s) {
  if (!s) return '';
  if (s.busy) return '<p role="status">Moscheen werden gesucht …</p>';
  if (s.error) return notice(esc(s.error), 'warn');
  const missing = secondary('Moschee fehlt? Eintragen', 'mosque-suggest', 'plus');
  if (!s.list.length) return empty('prayer', `Keine Moschee gefunden für „${esc(s.label)}“.`, missing);
  return `<h2 class="h2">${s.place ? 'In der Nähe von ' : 'Treffer für '}${esc(s.label)}</h2><p class="muted" role="status">${s.list.length === 1 ? 'Eine Moschee' : s.list.length + ' Moscheen'}</p>
    ${s.list.map(m => row({ ic: 'prayer', label: esc(m.name), sub: esc(m.address), value: m.km === null ? '' : m.km.toLocaleString('de-AT', { maximumFractionDigits: 1 }) + ' km', action: 'mosque-open:' + m.id }) + (m.claim ? `<p class="claim">${claimLink(m)}</p>` : '')).join('')}
    ${missing}<p class="muted credit">Masjid data provided by ${out('https://masjidbox.com', 'Masjidbox')}. Moscheen, die dort nicht eingetragen sind, fehlen in dieser Liste.</p>`;
}

export function mosqueView({ planner, today, ui }) {
  const { mosque: m, profile: p } = planner.state, ready = mosqueSearchReady(), at = m && localParts(m.fetchedAt, planner.tz);
  const city = p.prayer.city === 'custom' ? '' : CITIES[p.prayer.city][0];
  const current = m ? `${title('Deine Moschee', esc(m.name))}${m.address ? `<p>${esc(m.address)}</p>` : ''}${mosqueTimes(m, today)}${mosqueCredit(m)}
      <p class="muted">Zuletzt geladen: ${fmtNumeric(at.date)}, ${at.time} Uhr.${p.prayer.on ? '' : ' Gebetszeiten sind im Tagesplan ausgeschaltet.'}</p>
      ${ready ? secondary('Jetzt aktualisieren', 'mosque-refresh', 'swap') : ''}${btn(`${icon('trash', 20)}<span>Moschee entfernen</span>`, 'mosque-remove', 'btn secondary')}`
    : `${title('Gebetszeiten', 'Deine Moschee')}<p>Wähl deine Moschee aus. Dann zeigt der Tagesplan ihre eigenen Zeiten, mit Adhan, Iqama und Freitagsgebet.</p>${row({ ic: 'prayer', label: 'Jetzt aktiv', sub: p.prayer.on ? `Berechnete Zeiten für ${city || 'eigene Koordinaten'}` : 'Gebetszeiten sind ausgeschaltet', action: 'edit:prayer' })}`;
  const search = ready ? `<h2 class="h2">Moschee suchen</h2><form data-submit="mosque-search"><div class="field"><label for="mq">Ort oder Name der Moschee</label><input id="mq" name="q" type="search" list="places" maxlength="100" required autocomplete="off" value="${esc(ui.mosques?.label ?? city)}"><datalist id="places">${Object.entries(CITIES).filter(([k]) => k !== 'custom').map(([, c]) => `<option value="${esc(c[0])}"></option>`).join('')}</datalist></div>
      <button class="btn primary"><span>Suchen</span></button><p class="form-error" role="alert" hidden></p></form>
      <p class="muted">Dabei geht nur dein Suchwort oder der gewählte Ort an Masjidbox, dazu technisch bedingt deine IP-Adresse. Ist eine Moschee gewählt, lädt die App ihre Zeiten höchstens einmal am Tag neu. Profil, Dienste und Gesundheitsdaten bleiben auf dem Gerät.</p><div id="mres" tabindex="-1">${results(ui.mosques)}</div>`
    : `<h2 class="h2">Moschee suchen</h2>${notice('<b>In Vorbereitung.</b> Die Suche startet, sobald der Anbieter Masjidbox diese App freigeschaltet hat. Bis dahin rechnet die App die Zeiten selbst.')}`;
  return `<div class="two-pane"><section class="glass pane">${current}</section><section class="glass pane">${search}</section></div>`;
}
