// Übungsbibliothek: geprüfte Auswahl aus RepDB plus eigene Technik-Karten für Kampfsport.
import { REPDB_EXERCISES } from './repdbExercises.js';

export const PATTERNS = {
  push: 'Drücken', pull: 'Ziehen', squat: 'Beine', hinge: 'Gesäß & Hüfte', core: 'Rumpf', carry: 'Tragen', fight: 'Kampfsport', cardio: 'Ausdauer', mobility: 'Beweglichkeit', warm: 'Aufwärmen'
};
export const EQUIPMENT = { rope: 'Springseil', bar: 'Klimmzugstange', band: 'Widerstandsband', dumbbell: 'Kurzhanteln', kettlebell: 'Kettlebell', backpack: 'Rucksack', step: 'Stabile Stufe', bag: 'Boxsack' };
export const ZONES = { back: 'Unterer Rücken', hip: 'Hüfte', knee: 'Knie', shoulder: 'Schulter', wrist: 'Handgelenk' };
export const SPORTS = { rope: 'Seilspringen', boxing: 'Boxen', muaythai: 'Muay Thai', bjj: 'BJJ / Bodenkampf' };

const own = (id, name, pattern, level, sport, stress, how, tips, o = {}) => ({ id, name, pattern, level, unit: 's', lo: 60, hi: 180, stress, equip: null, uni: false, images: 0, muscles: [], how, tips, sport, own: true, ...o });
const OWN_EXERCISES = [
  own('backpack-row', 'Rudern mit Rucksack', 'pull', 1, null, ['back'], [
    'Pack den Rucksack gleichmäßig und greif ihn am oberen Griff.', 'Stütz dich mit der freien Hand auf einem Stuhl oder Tisch ab und beug dich mit geradem Rücken vor.',
    'Zieh den Ellbogen nah am Körper nach hinten, bis die Hand auf Höhe der unteren Rippen ist.', 'Lass das Gewicht langsam wieder sinken. Wechsle nach dem Satz die Seite.'],
  ['Der Oberkörper bleibt ruhig, nur der Arm arbeitet.', 'Beginne leicht, etwa 5 kg.'], { unit: 'r', lo: 8, hi: 12, equip: 'backpack', uni: true, muscles: ['Rücken breit', 'Bizeps'] }),
  own('stance-footwork', 'Kampfstellung & Beinarbeit', 'fight', 1, 'boxing', [], [
    'Stell die Füße schulterbreit, das vordere Bein zeigt leicht nach innen, die hintere Ferse ist angehoben.', 'Knie locker beugen, Gewicht auf beide Beine verteilen, Kinn senken, Fäuste auf Wangenhöhe.',
    'Bei jedem Schritt bewegt sich zuerst der Fuß, der in die Richtung zeigt. Der andere folgt gleich weit.'],
  ['Die Füße kreuzen sich nie.', 'Klein und leise gehen, nicht hüpfen.'], { calls: ['Schritt vor', 'Schritt zurück', 'Nach links', 'Nach rechts', 'Kreisen', 'Stehen, Deckung hoch'] }),
  own('jab-cross', 'Jab & Cross', 'fight', 1, 'boxing', [], [
    'Jab: Die vordere Faust geht gerade nach vorn. Die Schulter kommt zum Kinn, der Handrücken dreht erst am Ende nach oben.', 'Cross: Dreh hintere Ferse, Hüfte und Schulter nacheinander ein und lass die hintere Faust gerade folgen.',
    'Zieh die Hand auf dem gleichen Weg zurück an die Wange.'],
  ['Die Kraft kommt aus Fuß und Hüfte, nicht aus dem Arm.', 'Die andere Hand bleibt am Kinn.', 'Streck den Ellbogen ohne Handschuhe und Ziel nicht ganz durch.'], { calls: ['Jab', 'Jab – Jab', 'Jab – Cross', 'Doppel-Jab – Cross', 'Jab – Cross – Schritt raus'] }),
  own('hooks', 'Haken', 'fight', 2, 'boxing', ['shoulder'], [
    'Heb den vorderen Ellbogen auf Schulterhöhe, der Arm bleibt etwa rechtwinklig.', 'Dreh vorderen Fuß, Knie und Hüfte gemeinsam ein. Die Faust folgt der Drehung auf einem kurzen Bogen.', 'Stopp auf Höhe der Körpermitte und kehr in die Deckung zurück.'],
  ['Nicht ausholen.', 'Dreht der Fuß nicht mit, belastet das Knie und Rücken.'], { calls: ['Haken links', 'Jab – Cross – Haken', 'Körperhaken – Haken', 'Cross – Haken – Cross'] }),
  own('teep', 'Teep (Frontkick)', 'fight', 2, 'muaythai', ['hip'], [
    'Heb das Knie vor dem Körper an, das Standbein bleibt leicht gebeugt.', 'Schieb die Hüfte nach vorn und streck das Bein. Getroffen wird mit dem Fußballen.', 'Zieh das Knie zurück und setz den Fuß kontrolliert ab.'],
  ['Langsam und hüfthoch beginnen.', 'Halt dich bei Bedarf an einer Wand fest.'], { calls: ['Teep vorne', 'Teep hinten', 'Jab – Teep', 'Teep – Cross'] }),
  own('roundhouse', 'Roundhouse-Kick (Schatten)', 'fight', 3, 'muaythai', ['hip', 'back', 'knee'], [
    'Mach einen kleinen Schritt schräg nach außen und dreh den Standfuß auf dem Ballen auf.', 'Lass Hüfte und Bein gemeinsam eindrehen. Getroffen wird mit dem Schienbein.', 'Dreh dich weiter oder zieh das Bein kontrolliert zurück in die Stellung.'],
  ['Dreht der Standfuß nicht mit, geht die Kraft ins Knie.', 'Zuerst knie- bis hüfthoch, ohne Schwung.'], { calls: ['Lowkick', 'Kick zum Körper', 'Jab – Cross – Kick'] }),
  own('knees', 'Knie', 'fight', 2, 'muaythai', ['hip'], ['Zieh beide Hände von oben nach unten, als würdest du einen Nacken greifen.', 'Schieb die Hüfte nach vorn und bring das Knie gerade nach oben.', 'Setz den Fuß wieder in Kampfstellung ab und wechsle die Seite.'],
  ['Bauch anspannen, nicht ins Hohlkreuz fallen.'], { calls: ['Knie rechts', 'Knie links', 'Wechselknie', 'Cross – Knie'] }),
  own('hip-escape', 'Hip Escape (Shrimp)', 'fight', 1, 'bjj', [], ['Leg dich auf den Rücken und stell einen Fuß nah am Gesäß auf.', 'Dreh dich auf die Seite, drück dich vom Fuß ab und schieb das Gesäß nach hinten weg.', 'Komm zurück auf den Rücken und wiederhol es zur anderen Seite.'],
  ['Die Bewegung kommt aus Fuß und Hüfte, nicht aus dem Nacken.'], { calls: ['Rechts', 'Links', 'Langsam', 'Zwei am Stück'] }),
  own('technical-standup', 'Technical Stand-up', 'fight', 1, 'bjj', ['wrist', 'knee'], ['Setz dich hin, stell einen Fuß auf und stütz dich mit der gegenüberliegenden Hand hinter dir ab.', 'Heb das Gesäß an und zieh das freie Bein unter dir nach hinten durch.', 'Steh in Kampfstellung auf. Die vordere Hand schützt den Kopf.'],
  ['Der Blick bleibt vorn.'], { calls: ['Rechts', 'Links'] }),
  own('march', 'Auf der Stelle gehen', 'cardio', 1, null, [], ['Geh locker auf der Stelle und nimm die Arme mit.', 'Steigere das Tempo langsam, bis du etwas schneller atmest.'], ['Du solltest dabei noch reden können.'], { lo: 40, hi: 60 })
];
export const EXERCISES = [...REPDB_EXERCISES.map(e => e.id === 'jump-rope' ? { ...e, equip: 'rope' } : e), ...OWN_EXERCISES];
const byId = new Map(EXERCISES.map(e => [e.id, e]));
export const exerciseById = id => byId.get(id);
