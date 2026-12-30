// Wecker: klingelt nur in der Android-App. Im Browser erklärt die Seite, warum es dort nicht geht.
import { fmtDay, localParts } from '../../core/time.js';
import { btn, empty, esc, icon, notice, primary, row, secondary, title } from '../components.js';
import { alarmStatus, isNative } from '../../native/bridge.js';
import { wakeAlarms } from '../../planning/alarmPlanner.js';

export function alarmView({ planner, now }) {
  const a = planner.state.alarm;
  if (!isNative) return `<section class="glass pane narrow">${title('Profil', 'Wecker')}${notice('<b>Nur in der Android-App.</b> Eine Web-App kann dein Handy nicht verlässlich wecken. Stell zum Aufstehen weiter den Wecker deines Handys.', 'warn')}
    <p>In der Android-App klingelt der Wecker zur Aufstehzeit aus deinem Tagesplan, auch bei geschlossener App und gesperrtem Handy. Den Ton wählst du dort selbst als Datei von deinem Handy.</p></section>`;
  const st = alarmStatus(), list = wakeAlarms(planner, now).slice(0, 7), at = ms => localParts(ms, planner.tz), warn = (text, label, kind) => notice(`${text} ${btn(label, 'alarm-settings:' + kind, 'link')}`, 'warn');
  const warnings = a.on ? [
    !st.notifications && warn('<b>Benachrichtigungen sind gesperrt.</b> Der Ton spielt, aber du siehst am gesperrten Handy keinen Knopf zum Ausschalten.', 'Erlauben', 'notifications'),
    !st.exact && warn('<b>Genaue Weckzeiten sind gesperrt.</b> So kann der Wecker nicht klingeln.', 'Erlauben', 'exact'),
    !st.fullScreen && warn('Der Wecker darf nicht über dem Sperrbildschirm erscheinen.', 'Erlauben', 'fullscreen'),
    st.volume < .2 && warn(st.volume ? 'Die Wecker-Lautstärke deines Handys ist sehr leise.' : '<b>Die Wecker-Lautstärke deines Handys steht auf null.</b>', 'Lautstärke öffnen', 'volume')
  ].filter(Boolean).join('') : '';
  return `<div class="two-pane"><section class="glass pane">${title('Profil', 'Wecker')}
    <label class="switch"><span>Zur Aufstehzeit wecken</span><input type="checkbox" data-change="alarm-on" ${a.on ? 'checked' : ''}><i aria-hidden="true"></i></label>
    ${warnings}
    <h2 class="h3">Weckton</h2>${row({ ic: 'bell', label: st.sound ? esc(st.sound) : 'Mitgelieferter Ton', sub: st.sound ? 'Deine Datei, in der App gespeichert' : 'Einfaches Signal' })}
    ${secondary('Datei vom Handy wählen', 'alarm-sound', 'upload')}${st.sound ? secondary('Mitgelieferten Ton verwenden', 'alarm-sound-clear', 'undo') : ''}
    <div class="field"><label for="alarm-snooze">Schlummern</label><select id="alarm-snooze" data-change="alarm-snooze">${[5, 10, 15, 20].map(m => `<option value="${m}" ${m === a.snooze ? 'selected' : ''}>${m} Minuten</option>`).join('')}</select></div>
    ${primary('Probewecker in 10 Sekunden', 'alarm-try', 'clock')}<p class="muted">Tippe darauf und sperre das Handy. So siehst du, ob alles klappt.</p></section>
    <section class="glass pane"><h2 class="h2">Nächste Weckzeiten</h2>${!a.on ? empty('clock', 'Der Wecker ist ausgeschaltet.') : list.map(x => row({ ic: 'clock', label: fmtDay(at(x.ms).date), value: at(x.ms).time })).join('') || empty('clock', 'Keine Weckzeiten im Plan.')}
    <p class="muted">Eine einzelne Weckzeit änderst du im Tagesplan bei „Aufstehen“. Trägst du einen Dienst ein, passt sich der Wecker an.</p>
    ${notice('Stell in den ersten Tagen zur Sicherheit auch deinen gewohnten Wecker. Bei ausgeschaltetem Handy oder nach „Beenden erzwingen“ klingelt nichts. Öffne die App mindestens alle vier Wochen, damit neue Weckzeiten gestellt werden.')}</section></div>`;
}
