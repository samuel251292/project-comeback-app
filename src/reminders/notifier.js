import { alarmStatus, isNative, openPhoneSettings } from '../native/bridge.js';

// Ausgabe von Erinnerungen. Die Android-App ersetzt nur diesen Adapter:
// { kind, canWakeDevice, permission(), request(), notify(titel, id), schedule(liste) }
function webNotifier() {
  const supported = typeof Notification !== 'undefined';
  return {
    kind: 'web',
    canWakeDevice: false, // Ein Browser kann keinen verlässlichen Systemwecker stellen.
    permission: () => supported ? Notification.permission : 'unsupported',
    async request() { try { return supported ? await Notification.requestPermission() : 'unsupported'; } catch { return 'denied'; } },
    async notify(title, id) {
      if (!supported || Notification.permission !== 'granted') return false;
      const options = { body: 'PROJECT COMEBACK', tag: id };
      try {
        const reg = await navigator.serviceWorker?.getRegistration?.();
        if (reg) { await reg.showNotification(title, options); return true; }
        new Notification(title, options);
        return true;
      } catch { return false; }
    },
    schedule() { return false; } // reserviert für die native Alarm-Anbindung
  };
}
/** Android stellt die Erinnerungen selbst zu, auch bei geschlossener App. */
const androidNotifier = () => ({
  kind: 'android', canWakeDevice: true,
  permission: () => alarmStatus().notifications ? 'granted' : 'denied',
  async request() { openPhoneSettings('notifications'); return 'default'; },
  async notify() { return true; }, // die geplante Meldung kommt bereits vom Handy
  schedule(items) { globalThis.ComebackNative.setReminders(JSON.stringify(items)); return true; }
});
export const createNotifier = () => isNative ? androidNotifier() : webNotifier();
