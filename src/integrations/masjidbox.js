// Moscheen und ihre eigenen Gebetszeiten über die offizielle Schnittstelle von Masjidbox (hub.masjidbox.com/docs).
// Übertragen werden nur Suchwort, Koordinaten des gewählten Ortes oder die Kennung der Moschee. Nie Profil, Dienste oder Gesundheitsdaten.
import { isDate, isTime, isZone } from '../core/time.js';
import { MASJIDBOX_KEY } from './masjidboxKey.js';

const HUB = 'https://hub.masjidbox.com/v1/';
const DAILY = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
export const usableKey = key => /^mbx_pk_/.test(key);
export const mosqueSearchReady = () => usableKey(MASJIDBOX_KEY);
const failure = (code, wait = 0) => Object.assign(new Error(code), { code, wait });

const word = (v, max) => typeof v === 'string' ? v.trim().slice(0, max) : '';
const clock = v => isTime(v) ? v : '';
/** Nur Links zu Masjidbox selbst, unverändert, wie es die Bedingungen verlangen. */
const link = v => { try { const u = new URL(v); return u.protocol === 'https:' && /(^|\.)masjidbox\.com$/.test(u.hostname) && v.length < 600 ? v : ''; } catch { return ''; } };
const isId = v => /^msj_[\w-]{1,80}$/.test(v ?? '');

export function readMasjid(m) {
  if (!isId(m?.id) || !word(m.name, 120)) return null;
  const l = m.location ?? {}, address = word(l.address, 200);
  return { id: m.id, name: word(m.name, 120), address: address || word(l.city, 80), tz: isZone(m.timezone) ? m.timezone : 'Europe/Vienna', report: link(m.links?.report), claim: link(m.links?.claim), km: Number.isFinite(m.distanceKm) ? m.distanceKm : null };
}
/** Ein Tag: { fajr: [Athan, Iqama], …, sunrise, jumuah: [[Athan, Iqama], …] }. Unvollständige Tage zählen nicht. */
export function readDay(d) {
  const out = { sunrise: clock(d?.sunrise), jumuah: [] };
  for (const k of DAILY) { const p = d?.prayers?.[k]; if (!isTime(p?.athan)) return null; out[k] = [p.athan, clock(p.iqamah)]; }
  if (Array.isArray(d.jumuahServices)) out.jumuah = d.jumuahServices.slice(0, 5).map(s => [clock(s?.athan), clock(s?.iqamah)]).filter(s => s[0] || s[1]);
  return out;
}
/** Nur Zeiten, die von der Moschee selbst stammen. Von Masjidbox berechnete Zeiten gelten nicht als Zeiten der Moschee. */
export function readSchedule(s) {
  if (s?.source?.type !== 'masjid' || !Array.isArray(s.data)) return {};
  return Object.fromEntries(s.data.slice(0, 40).filter(d => isDate(d?.date)).map(d => [d.date, readDay(d)]).filter(([, d]) => d));
}
/** Gespeicherte Moschee prüfen, z. B. nach einem Import. */
export function cleanMosque(m) {
  if (!m || !isId(m.id) || !word(m.name, 120) || typeof m.days !== 'object' || !m.days) return null;
  const pair = p => Array.isArray(p) ? [clock(p[0]), clock(p[1])] : ['', ''], days = {};
  for (const [date, d] of Object.entries(m.days).slice(0, 80)) {
    if (!isDate(date) || !d || !DAILY.every(k => pair(d[k])[0])) continue;
    days[date] = { ...Object.fromEntries(DAILY.map(k => [k, pair(d[k])])), sunrise: clock(d.sunrise), jumuah: (Array.isArray(d.jumuah) ? d.jumuah : []).slice(0, 5).map(pair).filter(x => x[0] || x[1]) };
  }
  return { id: m.id, name: word(m.name, 120), address: word(m.address, 200), tz: isZone(m.tz) ? m.tz : 'Europe/Vienna', report: link(m.report), claim: link(m.claim), fetchedAt: Number.isFinite(m.fetchedAt) && m.fetchedAt > 0 ? m.fetchedAt : 0, days };
}

export function createMasjidbox({ key = MASJIDBOX_KEY, load = (...a) => globalThis.fetch(...a) } = {}) {
  async function get(path) {
    if (!usableKey(key)) throw failure('NOT_READY');
    let res;
    try { res = await load(HUB + path, { headers: { Authorization: 'Bearer ' + key }, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', signal: AbortSignal.timeout(12000) }); } catch { throw failure('OFFLINE'); }
    const body = await res.json().catch(() => null);
    if (!res.ok) throw failure(body?.code ?? 'HTTP_' + res.status, Number(res.headers.get('Retry-After')) || 0);
    if (!body) throw failure('UNREADABLE');
    return body;
  }
  const many = b => (Array.isArray(b.data) ? b.data : []).map(readMasjid).filter(Boolean).slice(0, 60);
  const id = v => { if (!isId(v)) throw failure('INVALID_MASJID_ID'); return encodeURIComponent(v); };
  return {
    search: async q => many(await get('masjids/search?q=' + encodeURIComponent(q.slice(0, 200)))),
    nearby: async (lat, lon) => many(await get(`masjids/nearby?lat=${lat}&lon=${lon}`)),
    /** Dieser und der nächste Monat, damit die Zeiten auch ohne Internet da sind. */
    async times(masjid) {
      const path = `masjids/${id(masjid.id)}/prayer-times/monthly?month=`, now = await get(path + 'current');
      let next = null;
      try { next = await get(path + 'next'); } catch (e) { if (e.code === 'MASJID_NOT_FOUND') throw e; }
      return { ...masjid, report: link(now.links?.report) || masjid.report, tz: isZone(now.timezone) ? now.timezone : masjid.tz, days: { ...readSchedule(now), ...readSchedule(next) } };
    },
    suggestLink: async () => { const url = link((await get('referrals/link?surface=suggest')).url); if (!url) throw failure('UNREADABLE'); return url; }
  };
}
export const mosqueErrorText = e => ({
  OFFLINE: 'Keine Verbindung zu Masjidbox. Prüf dein Internet und versuch es noch einmal.',
  RATE_LIMIT_EXCEEDED: 'Gerade fragen sehr viele an. Versuch es in einer Minute noch einmal.', PROJECT_QUOTA_EXCEEDED: 'Das Tageslimit der Moscheesuche ist erreicht. Versuch es später noch einmal.',
  MASJID_NOT_FOUND: 'Diese Moschee gibt es bei Masjidbox nicht mehr.', NOT_READY: 'Die Moscheesuche ist noch nicht freigeschaltet.'
})[e?.code] ?? 'Masjidbox antwortet gerade nicht richtig. Versuch es später noch einmal.';
