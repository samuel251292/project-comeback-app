// Gebetszeiten, offline berechnet mit der Bibliothek adhan. Der Ort wird gewählt, es wird kein GPS abgefragt.
import { adhan } from '../vendor/adhan.js';
import { MIN, weekday } from '../core/time.js';

export const CITIES = {
  wien: ['Wien', 48.2082, 16.3738], wrneustadt: ['Wiener Neustadt', 47.8151, 16.2465], graz: ['Graz', 47.0707, 15.4395], linz: ['Linz', 48.3069, 14.2858], salzburg: ['Salzburg', 47.8095, 13.055], innsbruck: ['Innsbruck', 47.2692, 11.4041],
  klagenfurt: ['Klagenfurt', 46.6247, 14.3053], stpoelten: ['St. Pölten', 48.2047, 15.6256], bregenz: ['Bregenz', 47.5031, 9.7471], eisenstadt: ['Eisenstadt', 47.8457, 16.5233],
  berlin: ['Berlin', 52.52, 13.405], muenchen: ['München', 48.1351, 11.582], koeln: ['Köln', 50.9375, 6.9603], zuerich: ['Zürich', 47.3769, 8.5417], istanbul: ['Istanbul', 41.0082, 28.9784], custom: ['Eigene Koordinaten', null, null]
};
export const PRAYER_METHODS = { MuslimWorldLeague: 'Muslim World League', Turkey: 'Diyanet (Türkei)', Egyptian: 'Ägypten', UmmAlQura: 'Umm al-Qura', MoonsightingCommittee: 'Moonsighting Committee' };
export const PRAYERS = { fajr: 'Fajr', dhuhr: 'Zuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Ischa' };

export function prayersFor(date, { prayer }) {
  if (!prayer?.on) return [];
  const [, lat, lon] = prayer.city === 'custom' ? [0, prayer.lat, prayer.lon] : CITIES[prayer.city] ?? CITIES.wien;
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return [];
  const coords = new adhan.Coordinates(lat, lon), params = adhan.CalculationMethod[prayer.method]();
  params.madhab = prayer.madhab === 'hanafi' ? adhan.Madhab.Hanafi : adhan.Madhab.Shafi;
  params.highLatitudeRule = adhan.HighLatitudeRule.recommended(coords);
  const times = new adhan.PrayerTimes(coords, new Date(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10)), params);
  return Object.entries(PRAYERS).map(([id, name]) => ({ id: 'prayer-' + id, title: id === 'dhuhr' && weekday(date) === 4 ? 'Zuhr / Freitagsgebet' : name, ms: Math.round(times[id].getTime() / MIN) * MIN + (prayer[id] ?? 0) * MIN }))
    .filter(p => Number.isFinite(p.ms));
}
