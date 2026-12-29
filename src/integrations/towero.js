// Getrennte Schnittstelle für eine spätere TOWERO-Anbindung.
// Einbahnstraße: Es werden ausschließlich Dienstplandaten übernommen. Diese Datei hat absichtlich
// keinen Zugriff auf Profil-, Schlaf-, Gesundheits- oder Trainingsdaten und stellt keine Verbindung her.
import { cleanEvent } from '../storage/schema.js';

export const ALLOWED_FIELDS = ['id', 'date', 'type', 'title', 'officialStart', 'officialEnd'];

export function shiftsFromTowero(payload, now = new Date().toISOString()) {
  if (!Array.isArray(payload?.shifts)) throw new Error('Keine Dienstplandaten gefunden.');
  return payload.shifts.map(raw => {
    const only = Object.fromEntries(ALLOWED_FIELDS.filter(k => k in (raw ?? {})).map(k => [k, raw[k]]));
    return ['early', 'day', 'night'].includes(only.type) ? cleanEvent({ ...only, id: 'towero-' + only.id, createdAt: now, updatedAt: now }) : null;
  }).filter(Boolean);
}
