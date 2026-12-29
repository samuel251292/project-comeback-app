// Neutrales Beispielprofil für die öffentliche Version. Alle Angaben sind erfunden.
// Wird nur auf ausdrücklichen Wunsch oder bei der Migration aus 0.2 geladen.
import { emptyState } from './defaults.js';
import { dateOf } from '../core/time.js';

const EARLY_DAYS = [6, 7, 13, 14, 20, 27, 28];
const NIGHT_DAYS = [16, 17];
const STAMP = '2027-01-01T00:00:00.000Z';

export function sampleShift(day, type) {
  const early = type === 'early';
  return {
    id: `beispiel-2027-01-${day}`, date: dateOf(2027, 1, day), type, title: early ? 'Frühdienst' : 'Nachtdienst',
    locationId: 'loc-a',
    officialStart: early ? '06:00' : '18:00', officialEnd: early ? '18:00' : '06:00',
    actualStart: '', actualEnd: '',
    travelTo: null, travelHome: null, prep: null, notes: '', repeat: null, createdAt: STAMP, updatedAt: STAMP
  };
}
const sampleLocation = (id, name, travel, notes) => ({
  id, name, address: '', travelTo: travel, travelHome: travel, buffer: 0,
  officialStart: '06:00', officialEnd: '18:00', actualStart: '', actualEnd: '', notes
});

export function sampleState() {
  const s = emptyState();
  Object.assign(s.profile, {
    name: 'Alex', goals: ['comeback', 'endurance', 'strength'],
    comebackStart: '2027-01-01', trainingStart: '2027-01-04', trainingGoal: 2,
    travelMin: 30, prepMin: 15, sleepMin: 510, wakeTime: '06:00'
  });
  s.onboarded = true;
  s.sample = true;
  s.locations = [
    sampleLocation('loc-a', 'Standort A', 30, ''),
    sampleLocation('loc-b', 'Standort B', null, 'Fahrzeit noch eintragen.'),
    sampleLocation('loc-c', 'Standort C', null, 'Fahrzeit noch eintragen.')
  ];
  s.events = [...EARLY_DAYS.map(d => sampleShift(d, 'early')), ...NIGHT_DAYS.map(d => sampleShift(d, 'night'))]
    .sort((a, b) => a.date < b.date ? -1 : 1);
  return s;
}
