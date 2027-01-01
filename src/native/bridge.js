// Verbindung zur Android-App (Ordner android/). Im Browser gibt es sie nicht, dort bleibt alles wie bisher.
// Alles läuft auf dem Gerät. Es werden nur Weckzeiten und Erinnerungstexte an das Handy selbst gegeben.
const bridge = globalThis.ComebackNative ?? null, listeners = new Set(), utterances = new Map();
let spokenId = 0;
export const isNative = !!bridge;
const read = (name, fallback) => { try { return JSON.parse(bridge[name]()); } catch { return fallback; } };

/** Android meldet Änderungen hierher: 'status' (Ton, Erlaubnis), 'speech' (Ansage zu Ende), 'saved' (Datei gesichert). */
if (bridge) globalThis.comebackNative = (event, data) => {
  if (event === 'speech') { const u = utterances.get(data.id); utterances.delete(data.id); u?.onend?.(); return; }
  for (const f of listeners) f(event, data);
};
export const onNative = f => { listeners.add(f); };

/** @returns {{sound:string, volume:number, notifications:boolean, fullScreen:boolean, exact:boolean, next:number}} */
export const alarmStatus = () => read('alarmStatus', { sound: '', volume: 1, notifications: false, fullScreen: true, exact: true, next: 0 });
/** Updates gibt es nur in der Android-App, die Web-App holt sich neue Versionen beim Öffnen selbst. */
export const updateStatus = () => read('updateStatus', { version: '', busy: 'ready', percent: 0, problem: '', allowed: true, checked: 0, next: '' });
export const checkUpdate = () => bridge?.checkUpdate();
export const installUpdate = () => bridge?.installUpdate();
export const openedForUpdate = () => read('openedForUpdate', false) === true;
export const setNativeAlarms = (list, snooze) => bridge?.setAlarms(JSON.stringify(list), snooze);
export const pickAlarmSound = () => bridge?.pickSound();
export const clearAlarmSound = () => bridge?.clearSound();
export const tryAlarm = () => bridge?.testAlarm();
export const openPhoneSettings = kind => bridge?.openSettings(kind);
export const saveNativeFile = (name, text) => bridge?.saveFile(name, text);
export const keepNativeScreenOn = on => bridge?.keepScreenOn(on);

/** Android-Webansichten haben keine eigene Sprachausgabe. Diese hier spricht über die Stimmen des Handys. */
export const nativeSpeech = bridge && {
  getVoices: () => read('voices', []).map((v, i) => ({ voiceURI: v.id, name: `Stimme ${i + 1}`, lang: v.lang, localService: true })),
  speak(u) { const id = String(++spokenId); utterances.set(id, u); bridge.speak(id, u.text, u.voice?.voiceURI ?? '', u.rate ?? 1); },
  cancel() { utterances.clear(); bridge.stopSpeaking(); }
};
