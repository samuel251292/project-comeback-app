// Trainingsstufen und Übungen. Eine Steigerung wird nur vorgeschlagen, nie automatisch gesetzt.
export const STAGES = {
  A: { rounds: 6, jump: 20, walk: 40 },
  B: { rounds: 8, jump: 20, walk: 40 },
  C: { rounds: 8, jump: 30, walk: 30 }
};
export const STAGE_ORDER = ['A', 'B', 'C'];
export const WARMUP_SEC = 300;
export const STRENGTH = [
  { name: 'Kniebeuge am Stuhl', full: '8–10 Mal', light: '5–6 Mal' },
  { name: 'Liegestütz an der Wand', full: '6–10 Mal', light: '4–6 Mal' },
  { name: 'Rudern mit Rucksack', full: '8–10 Mal', light: '5–6 Mal' },
  { name: 'Unterarmstütz', full: '10–20 Sek.', light: '5–10 Sek.' }
];
export const SAFETY_NOTE = 'Starte wie in deinem persönlichen Plan erst nach ärztlicher Freigabe und beschwerdefrei. Bei Schwindel, Brustschmerz oder ungewöhnlicher Atemnot sofort stoppen.';

/** Konkrete Einheit: volle oder reduzierte Fassung einer Stufe. */
export function buildUnit(stage, reduced = false) {
  const s = STAGES[stage] ?? STAGES.A;
  const rounds = reduced ? Math.ceil(s.rounds * 2 / 3) : s.rounds;
  return { stage, reduced, rounds, jump: s.jump, walk: s.walk, minutes: 5 + rounds + (reduced ? 6 : 11) + 3 };
}
