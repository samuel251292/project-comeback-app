// Laden, Speichern, Sichern. Die App nutzt nur diese Schnittstelle, der Speicher dahinter ist austauschbar.
import { emptyState, SCHEMA_VERSION } from '../data/defaults.js';
import { validateState } from './schema.js';
import { migrateLegacy } from './migration.js';

export const KEYS = { state: 'comeback:v3', legacy: 'comeback:jan27:v1', backup: 'comeback:backup', session: 'comeback:session', account: 'comeback:account' };

/** Speicher im Browser. Ist er gesperrt, läuft die App mit einem flüchtigen Speicher weiter. */
export function browserAdapter() {
  try {
    const ls = globalThis.localStorage, probe = 'comeback:probe';
    ls.setItem(probe, '1'); ls.removeItem(probe);
    return { persistent: true, read: k => ls.getItem(k), write: (k, v) => ls.setItem(k, v), remove: k => ls.removeItem(k) };
  } catch { return memoryAdapter(); }
}
export function memoryAdapter(init = {}) {
  const m = new Map(Object.entries(init));
  return { persistent: false, read: k => m.get(k) ?? null, write: (k, v) => { m.set(k, v); }, remove: k => { m.delete(k); } };
}

export function createStore(adapter) {
  const store = {
    persistent: adapter.persistent, failed: false,
    /** @returns {{state, status:'new'|'loaded'|'migrated'|'recovered', dropped?:number}} */
    load() {
      const raw = adapter.read(KEYS.state);
      if (raw) {
        try { const { state, dropped } = validateState(JSON.parse(raw)); if (dropped) store.backup(raw, 'Vor Bereinigung'); return { state, status: 'loaded', dropped }; }
        catch (e) { store.backup(raw, 'Nicht lesbarer Stand'); return { state: emptyState(), status: 'recovered', error: e.message }; }
      }
      const legacy = adapter.read(KEYS.legacy);
      if (legacy) {
        try {
          store.backup(legacy, 'Version 0.2');           // Sicherung vor der Migration
          const { state } = validateState(migrateLegacy(JSON.parse(legacy)));
          return { state, status: 'migrated' };           // der alte Schlüssel bleibt unverändert liegen
        } catch (e) { return { state: emptyState(), status: 'recovered', error: e.message }; }
      }
      return { state: emptyState(), status: 'new' };
    },
    save(state) {
      try { adapter.write(KEYS.state, JSON.stringify(state)); store.failed = false; } catch { store.failed = true; }
      return !store.failed;
    },
    backup(raw, reason) {
      try { adapter.write(KEYS.backup, JSON.stringify({ reason, at: new Date().toISOString(), raw })); return true; } catch { return false; }
    },
    backupInfo() { try { const b = JSON.parse(adapter.read(KEYS.backup)); return b?.raw ? { reason: b.reason, at: b.at } : null; } catch { return null; } },
    restoreBackup() {
      const data = JSON.parse(JSON.parse(adapter.read(KEYS.backup)).raw);
      return validateState(data.version ? data : migrateLegacy(data)).state;
    },
    exportText: state => JSON.stringify({ app: 'PROJECT COMEBACK', exportedAt: new Date().toISOString(), ...state, version: SCHEMA_VERSION }, null, 2),
    /** Liest eine Exportdatei. Auch gespeicherte Daten aus 0.2 werden erkannt. */
    parseImport(textValue) {
      let data;
      try { data = JSON.parse(textValue); } catch { throw new Error('Die Datei ist kein gültiges JSON.'); }
      return validateState(data?.shifts && !data.version ? migrateLegacy(data) : data);
    },
    /** Anmeldung und Stand der Sicherung im Konto. Nie Teil des Exports. */
    readAccount() { try { return JSON.parse(adapter.read(KEYS.account)); } catch { return null; } },
    writeAccount(a) { try { a ? adapter.write(KEYS.account, JSON.stringify(a)) : adapter.remove(KEYS.account); } catch { /* bleibt bis zum Schließen angemeldet */ } },
    wipe() { for (const k of Object.values(KEYS)) adapter.remove(k); },
    readSession() { try { return JSON.parse(adapter.read(KEYS.session)); } catch { return null; } },
    writeSession(s) { try { s ? adapter.write(KEYS.session, JSON.stringify(s)) : adapter.remove(KEYS.session); } catch { /* Timer läuft auch ohne Speicher */ } }
  };
  return store;
}
