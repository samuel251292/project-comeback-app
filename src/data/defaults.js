// Leerer Ausgangszustand für neue Nutzer. Enthält bewusst keine persönlichen Daten.
export const SCHEMA_VERSION = 3;

export const EVENT_TYPES = {
  early: { label: 'Frühdienst', short: 'F', work: true, start: '04:00', end: '16:00' },
  day: { label: 'Tagdienst', short: 'T', work: true, start: '08:00', end: '16:00' },
  night: { label: 'Nachtdienst', short: 'N', work: true, start: '16:00', end: '04:00' },
  off: { label: 'Freier Tag', short: 'X', absence: true },
  vacation: { label: 'Urlaub', short: 'U', absence: true },
  sick: { label: 'Krankheit', short: 'K', absence: true },
  appointment: { label: 'Termin', short: '•', start: '10:00', end: '11:00' }
};

export const GOALS = {
  strength: 'Kraft aufbauen', endurance: 'Ausdauer verbessern', fat: 'Körperfett reduzieren',
  mobility: 'Beweglichkeit verbessern', comeback: 'Wiedereinstieg', general: 'Allgemeine Fitness'
};

export const REMINDER_TYPES = {
  wake: { label: 'Aufstehen', lead: 0 }, sleep: { label: 'Schlafengehen', lead: 30 },
  work: { label: 'Dienstbeginn', lead: 15 }, ride: { label: 'Abfahrt', lead: 10 },
  training: { label: 'Training', lead: 15 }, prayer: { label: 'Gebetszeiten', lead: 10 }, meal: { label: 'Mahlzeiten', lead: 0 },
  prep: { label: 'Vorbereitung des nächsten Tages', lead: 0 }
};

export const emptyProfile = () => ({
  name: '', birthDate: '', heightCm: null, weightKg: null, waistCm: null,
  goals: [], fitness: 'restart',
  comebackStart: '', trainingStart: '', trainingGoal: 2, stage: 'A', availableMin: 40,
  sports: ['rope'], equipment: ['rope', 'backpack'], spare: [], impactOk: false, shortUnits: false,
  workStyle: 'shift', timezone: 'Europe/Vienna', travelMin: 30, prepMin: 15,
  sleepMin: 480, wakeTime: '06:30', wakeBeforeNight: '08:00', windDownMin: 15,
  restStart: '', restEnd: '',
  diet: { halal: false, vegetarian: false, vegan: false, intolerances: [], exclude: [] },
  prayer: { on: false, city: 'wien', lat: null, lon: null, method: 'MuslimWorldLeague', madhab: 'shafi', fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 },
  hydration: false, hydrationGoal: 8, sound: true,
  ramadan: { on: false, start: '', end: '', training: 'after', tarawih: false, skip: [], hint: '' },
  coach: { on: true, tips: true, tempo: 'normal', voice: '' }
});

export const emptyState = () => ({
  version: SCHEMA_VERSION,
  profile: emptyProfile(),
  onboarded: false, sample: false,
  shopping: null, // Einkaufsliste der Woche, siehe planning/shoppingPlanner.js
  alarm: { on: false, snooze: 10 }, // Wecker, klingelt nur in der Android-App
  mosque: null, // gewählte Moschee mit ihren Zeiten, siehe integrations/masjidbox.js
  events: [], locations: [],
  checkins: {}, tasks: {}, logs: {}, meals: {}, water: {}, history: {}, ladder: {},
  reminders: {
    enabled: true,
    types: Object.fromEntries(Object.entries(REMINDER_TYPES).map(([k, v]) => [k, { on: true, lead: v.lead }])),
    custom: [], inbox: [], lastCheck: 0
  },
  undo: null
});
