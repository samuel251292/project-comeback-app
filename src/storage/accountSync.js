// Hält die Sicherung im Konto aktuell. Weichen zwei Geräte voneinander ab, entscheidet der Mensch, nie die App.

/** Was in die Sicherung kommt: alles außer dem letzten Rückgängig-Schritt. */
export const backupOf = state => ({ ...state, undo: null });
/** Kurzer Fingerabdruck ohne Angaben, die sich von selbst ändern (vergangene Tage, Hinweise). */
export function fingerprint(state) {
  const text = JSON.stringify({ ...state, undo: 0, history: 0, reminders: { ...state.reminders, inbox: 0, lastCheck: 0 } });
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}
/**
 * getState() aktueller Stand, busy() true solange nichts ausgetauscht werden darf,
 * takeRemote(state) übernimmt einen Stand aus dem Konto (wirft bei unlesbaren Daten), changed(what) meldet Neues.
 */
export function createAccountSync({ account, meta, setMeta, getState, busy = () => false, takeRemote, changed = () => {}, delay = 4000 }) {
  let timer = 0, running = null, again = false;
  const usable = s => s.onboarded && !s.sample;
  const saved = (row, state) => setMeta({ on: true, rev: row.rev, savedAt: row.saved_at, hash: fingerprint(state), conflict: null, error: '' });
  function fetchRemote(row) { takeRemote(row.state); saved(row, getState()); changed('loaded'); }
  async function step(fresh) {
    if (!account.signedIn()) return;
    const m = meta(), info = await account.info();
    if (!info) {
      if (m.on && m.rev) { setMeta({ on: false, rev: null, hash: '', conflict: null }); return changed('gone'); }
      if (!m.on || !usable(getState())) return;
      const s = getState(), row = await account.save(backupOf(s), null);
      if (row) { saved(row, s); changed('saved'); } else again = true;
      return;
    }
    if (!usable(getState())) { // leeres Gerät: nach dem Anmelden den Stand aus dem Konto holen
      if (!fresh) return;
      const row = await account.load(); if (row && !usable(getState())) fetchRemote(row);
      return;
    }
    const dirty = () => fingerprint(getState()) !== meta().hash;
    if (info.rev !== m.rev) {
      if (dirty()) { if (m.conflict?.rev !== info.rev) { setMeta({ on: true, conflict: { rev: info.rev, at: info.saved_at } }); changed('conflict'); } return; }
      if (busy()) return;
      const row = await account.load();
      if (row && !dirty() && !busy()) fetchRemote(row); else again = true;
    } else if (dirty()) {
      const s = getState(), row = await account.save(backupOf(s), m.rev);
      if (row) { saved(row, s); changed('saved'); } else again = true;
    } else if (m.error) { setMeta({ error: '' }); changed('saved'); }
  }
  async function run(fresh = false) {
    clearTimeout(timer);
    if (running) { again = true; return running; }
    running = (async () => {
      try { for (let n = 0; n < 3; n++) { again = false; await step(fresh); if (!again) break; } } catch (e) { if (meta()) { setMeta({ error: e.code ?? 'server' }); changed('error'); } if (fresh) throw e; } finally { running = null; }
    })();
    return running;
  }
  return {
    run, schedule() { if (!account.signedIn() || !meta().on) return; clearTimeout(timer); timer = setTimeout(run, delay); },
    async allow() { setMeta({ on: true, declined: false, rev: null, hash: '' }); await run(!usable(getState())); },
    /** Bei zwei Ständen: den aus dem Konto nehmen. */
    async useRemote() { const row = await account.load(); if (row) fetchRemote(row); },
    /** Bei zwei Ständen: den von diesem Gerät behalten. Gibt den ersetzten Stand zurück. */
    async keepLocal() {
      const old = await account.load(), s = getState(), row = await account.save(backupOf(s), old?.rev ?? null);
      if (!row) throw Object.assign(new Error('server'), { code: 'server', status: 0 });
      saved(row, s); return old?.state ?? null;
    },
    async stop() { clearTimeout(timer); await account.removeBackup(); setMeta({ on: false, rev: null, hash: '', savedAt: '', conflict: null, error: '' }); }
  };
}
