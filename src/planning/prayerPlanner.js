// Gebetszeiten, offline berechnet mit der Bibliothek adhan. Der Ort wird gewählt, es wird kein GPS abgefragt.
import { adhan } from '../vendor/adhan.js';
import { MIN, addDays, at, weekday } from '../core/time.js';

export const CITIES = {
  wien: ['Wien', 48.2082, 16.3738], wrneustadt: ['Wiener Neustadt', 47.8151, 16.2465], graz: ['Graz', 47.0707, 15.4395], linz: ['Linz', 48.3069, 14.2858], salzburg: ['Salzburg', 47.8095, 13.055], innsbruck: ['Innsbruck', 47.2692, 11.4041],
  klagenfurt: ['Klagenfurt', 46.6247, 14.3053], villach: ['Villach', 46.6111, 13.8558], wels: ['Wels', 48.1575, 14.0289], steyr: ['Steyr', 48.0427, 14.4213], dornbirn: ['Dornbirn', 47.4125, 9.7417], moedling: ['Mödling', 48.0855, 16.2831], baden: ['Baden bei Wien', 48.0055, 16.2343], stpoelten: ['St. Pölten', 48.2047, 15.6256], bregenz: ['Bregenz', 47.5031, 9.7471], eisenstadt: ['Eisenstadt', 47.8457, 16.5233],
  berlin: ['Berlin', 52.52, 13.405], muenchen: ['München', 48.1351, 11.582], koeln: ['Köln', 50.9375, 6.9603], hamburg: ['Hamburg', 53.5511, 9.9937], frankfurt: ['Frankfurt am Main', 50.1109, 8.6821], stuttgart: ['Stuttgart', 48.7758, 9.1829], zuerich: ['Zürich', 47.3769, 8.5417], istanbul: ['Istanbul', 41.0082, 28.9784], custom: ['Eigene Koordinaten', null, null]
};
export const PRAYER_METHODS = { MuslimWorldLeague: 'Muslim World League', Turkey: 'Diyanet (Türkei)', Egyptian: 'Ägypten', UmmAlQura: 'Umm al-Qura', MoonsightingCommittee: 'Moonsighting Committee' };
export const PRAYERS = { fajr: 'Fajr', dhuhr: 'Zuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Ischa' };

/** Kennzeichen im Tagesplan für Zeiten, die von der gewählten Moschee stammen. */
export const FROM_MOSQUE = 'Moschee';
function mosquePrayers(date, day, tz) {
  const sub = iqama => FROM_MOSQUE + (iqama ? ` · Iqama ${iqama}` : '');
  const list = Object.entries(PRAYERS).map(([id, name]) => {
    const [time, iqama] = day[id], late = id === 'isha' && time < day.maghrib[0]; // im Sommer kann Ischa nach Mitternacht liegen
    return { id: 'prayer-' + id, title: name, sub: sub(iqama), ms: at(late ? addDays(date, 1) : date, time, tz) };
  });
  if (weekday(date) === 4) day.jumuah.forEach(([time, iqama], i) => list.push({ id: 'prayer-jumuah' + (i || ''), title: 'Freitagsgebet', sub: sub(time && iqama), ms: at(date, time || iqama, tz) }));
  return list.sort((a, b) => a.ms - b.ms);
}
/** Zeiten der gewählten Moschee, sonst eigene Berechnung. Zeiten einer Moschee werden nie verändert, auch nicht durch Korrekturen. */
export function prayersFor(date, { prayer }, mosque = null, force = false) {
  if (!prayer?.on && !force) return [];
  if (mosque?.days[date]) return mosquePrayers(date, mosque.days[date], mosque.tz);
  const [, lat, lon] = prayer.city === 'custom' ? [0, prayer.lat, prayer.lon] : CITIES[prayer.city] ?? CITIES.wien;
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return [];
  const coords = new adhan.Coordinates(lat, lon), params = adhan.CalculationMethod[prayer.method]();
  params.madhab = prayer.madhab === 'hanafi' ? adhan.Madhab.Hanafi : adhan.Madhab.Shafi;
  params.highLatitudeRule = adhan.HighLatitudeRule.recommended(coords);
  const times = new adhan.PrayerTimes(coords, new Date(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10)), params);
  return Object.entries(PRAYERS).map(([id, name]) => ({ id: 'prayer-' + id, title: id === 'dhuhr' && weekday(date) === 4 ? 'Zuhr / Freitagsgebet' : name, sub: mosque ? 'Gebet · berechnet' : 'Gebet', ms: Math.round(times[id].getTime() / MIN) * MIN + (prayer[id] ?? 0) * MIN }))
    .filter(p => Number.isFinite(p.ms));
}
