// Tagesform auswerten. Es werden nur Planungsentscheidungen getroffen, keine Diagnosen gestellt.
export const COMPLAINTS = {
  soreLight: { label: 'Leichter Muskelkater' },
  soreStrong: { label: 'Starker Muskelkater' },
  joints: { label: 'Beschwerden in Rücken, Hüfte oder Gelenken' },
  ill: { label: 'Erkältung oder Fieber' },
  chest: { label: 'Brustschmerz oder Druck', warning: true },
  dizzy: { label: 'Schwindel oder Ohnmachtsgefühl', warning: true },
  breath: { label: 'Ungewöhnliche Atemnot', warning: true }
};
export const OUTCOMES = {
  regular: { label: 'Regulärer Tagesplan', text: 'Dein Plan bleibt wie vorgesehen.' },
  reduced: { label: 'Reduziertes Training', text: 'Weniger Runden und Wiederholungen, gleiche Übungen.' },
  light: { label: 'Leichte Bewegung', text: 'Statt Training ist ein lockerer Spaziergang eingeplant.' },
  recovery: { label: 'Regenerationstag', text: 'Heute ist Erholung eingeplant. Deine Serie bleibt erhalten.' },
  suspend: { label: 'Training aussetzen', text: 'Mit diesen Beschwerden ist kein Training eingeplant. Lass sie ärztlich abklären. Bei starken oder plötzlichen Beschwerden wähle 144.' }
};

export function assess(check) {
  if (!check) return null;
  const c = check.complaints ?? [];
  if (c.some(x => COMPLAINTS[x]?.warning)) return 'suspend';
  if (check.sleepMin <= 180 || check.energy === 1 || c.includes('ill')) return 'recovery';
  if (check.sleepMin < 300 || check.body === 1 || c.includes('soreStrong') || c.includes('joints')) return 'light';
  if (check.sleepMin < 390 || check.energy === 2 || check.quality <= 2 || check.body === 2 || c.includes('soreLight')) return 'reduced';
  return 'regular';
}
/** Hinweis für Autofahrten nach sehr kurzem Schlaf. */
export const drivingRisk = check => !!check && (check.sleepMin <= 300 || (check.complaints ?? []).includes('dizzy'));
