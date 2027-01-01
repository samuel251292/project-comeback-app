// Konto bei Supabase (Server in Frankfurt): Anmeldung und eine Sicherung des Stands je Konto.
// Der Schlüssel ist öffentlich und darf im Code stehen. Was jemand sehen darf, regelt die Datenbank (supabase/migrations).
export const ACCOUNT_URL = 'https://bviyjmfmfguqturpaktq.supabase.co';
export const ACCOUNT_KEY = 'sb_publishable_amoH64RMJtVnXYSs9UXm_w_wf7BmESf';
/** Ändert sich der Text der Zustimmung wesentlich, steigt diese Nummer und die App fragt neu. */
export const CONSENT_VERSION = '2027-01';
export const MIN_PASSWORD = 8;

const failed = (code, status = 0) => Object.assign(new Error(code), { code, status });
/**
 * meta() liefert die gemerkten Angaben zum Konto, setMeta(o) ergänzt sie, setMeta(null) löscht sie.
 */
export function createAccount({ url = ACCOUNT_URL, key = ACCOUNT_KEY, fetch = (...a) => globalThis.fetch(...a), meta, setMeta, now = () => Date.now() }) {
  async function call(path, { method = 'GET', body, token = '', headers = {} } = {}) {
    let r;
    const stop = new AbortController(), wait = setTimeout(() => stop.abort(), 20000);
    try {
      r = await fetch(url + path, { method, cache: 'no-store', signal: stop.signal, headers: { apikey: key, ...(token ? { Authorization: 'Bearer ' + token } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined });
      const text = await r.text();
      let data = null;
      try { data = text ? JSON.parse(text) : null; } catch { /* Fehlerseite ohne JSON */ }
      if (!r.ok) throw failed(data?.error_code || data?.code || 'server', r.status);
      return data;
    } catch (e) { throw e.code && e.status !== undefined ? e : failed('offline'); } finally { clearTimeout(wait); }
  }
  const keep = s => setMeta({ email: s.user?.email ?? meta()?.email, userId: s.user?.id ?? meta()?.userId, access: s.access_token, refresh: s.refresh_token, until: now() + (s.expires_in ?? 3600) * 1000, expired: false });
  let renewing = null;
  async function token() {
    const m = meta();
    if (!m?.refresh || m.expired) throw failed('signed_out');
    if (m.until - now() > 60000) return m.access;
    // Der Erneuerungsschlüssel gilt nur einmal, deshalb nie zwei Anfragen gleichzeitig.
    renewing ??= call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: m.refresh } }).then(keep, e => {
      if (e.status >= 400 && e.status < 500 && e.status !== 429) { if (meta()) setMeta({ expired: true, access: '', refresh: '' }); throw failed('signed_out'); }
      throw e;
    }).finally(() => { renewing = null; });
    await renewing;
    if (!meta()?.access) throw failed('signed_out');
    return meta().access;
  }
  const authed = async (path, o = {}) => call(path, { ...o, token: await token() });
  const one = rows => rows?.[0] ?? null, BACKUP = '/rest/v1/backups', BACK = { Prefer: 'return=representation' };
  return {
    signedIn: () => !!meta()?.refresh && !meta().expired,
    /** @returns {Promise<boolean>} true = sofort angemeldet, false = E-Mail muss erst bestätigt werden */
    async register(email, password) { const s = await call('/auth/v1/signup', { method: 'POST', body: { email, password } }); if (!s?.access_token) return false; keep(s); return true; },
    async login(email, password) { keep(await call('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password } })); },
    async logout() { const m = meta(); setMeta(null); if (m?.access) await call('/auth/v1/logout?scope=local', { method: 'POST', token: m.access }).catch(() => {}); },
    resend: email => call('/auth/v1/resend', { method: 'POST', body: { type: 'signup', email } }),
    forgot: email => call('/auth/v1/recover', { method: 'POST', body: { email } }),
    setPassword: (access, password) => call('/auth/v1/user', { method: 'PUT', token: access, body: { password } }),
    info: async () => one(await authed(BACKUP + '?select=rev,saved_at')),
    load: async () => one(await authed(BACKUP + '?select=rev,saved_at,state')),
    /** Legt die Sicherung an oder ersetzt genau den Stand rev. null = ein anderes Gerät war schneller. */
    async save(state, rev) {
      if (rev) return one(await authed(`${BACKUP}?rev=eq.${rev}&select=rev,saved_at`, { method: 'PATCH', headers: BACK, body: { state } }));
      try { return one(await authed(BACKUP + '?select=rev,saved_at', { method: 'POST', headers: BACK, body: { state, consent_version: CONSENT_VERSION } })); } catch (e) { if (e.status === 409) return null; throw e; }
    },
    removeBackup: () => authed(BACKUP + '?rev=gt.0', { method: 'DELETE' }),
    async removeAccount() { await authed('/rest/v1/rpc/delete_account', { method: 'POST', body: {} }); setMeta(null); }
  };
}
export const accountErrorText = e => ({
  offline: 'Keine Verbindung. Prüf dein Internet und versuch es noch einmal.',
  signed_out: 'Du bist nicht mehr angemeldet. Melde dich bitte neu an.',
  invalid_credentials: 'E-Mail oder Passwort stimmt nicht.', email_not_confirmed: 'Bitte bestätige zuerst deine E-Mail-Adresse. Den Link findest du in deinem Postfach.',
  user_already_exists: 'Für diese Adresse gibt es schon ein Konto. Melde dich an.', email_exists: 'Für diese Adresse gibt es schon ein Konto. Melde dich an.',
  email_address_invalid: 'Diese E-Mail-Adresse ist ungültig.', validation_failed: 'Diese E-Mail-Adresse ist ungültig.',
  email_address_not_authorized: 'In der Probephase können sich nur freigeschaltete Adressen registrieren.', signup_disabled: 'Neue Konten sind gerade nicht möglich.',
  weak_password: `Dieses Passwort ist zu einfach. Nimm mindestens ${MIN_PASSWORD} Zeichen, die niemand errät.`, same_password: 'Das neue Passwort muss sich vom alten unterscheiden.',
  over_email_send_rate_limit: 'Es wurden gerade zu viele E-Mails verschickt. Versuch es in einer Stunde noch einmal.', over_request_rate_limit: 'Zu viele Versuche. Warte ein paar Minuten.'
})[e.code] ?? (e.status === 429 ? 'Zu viele Versuche. Warte ein paar Minuten.' : 'Das hat nicht geklappt. Versuch es später noch einmal.');
/** Liest die Rückkehr aus einer E-Mail von Supabase, z. B. #access_token=…&type=recovery */
export function mailReturn(hash) {
  const p = new URLSearchParams(hash.replace(/^#/, ''));
  if (p.get('error_code') || p.get('error')) return { type: 'error' };
  return p.get('access_token') ? { type: p.get('type') ?? '', access: p.get('access_token') } : null;
}
