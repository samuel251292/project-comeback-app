// Rezepte. Mengen gelten für eine Portion. Es werden keine Nährwerte angegeben.
// Zutat: [Menge, Einheit, Name, Merkmale, pflanzliche/verträgliche Alternative]
const milk = [150, 'ml', 'Milch', ['milk'], 'ungesüßter Haferdrink'];
export const RECIPES = [
  { id: 'berry', name: 'Beeren & Leinöl', kind: 'smoothie', minutes: 5, image: 'berry',
    items: [[100, 'g', 'Heidelbeeren'], [0.5, '', 'Banane'], [150, 'g', 'Naturjoghurt', ['milk'], 'Sojajoghurt'], [1, 'TL', 'Leinöl']],
    prep: 'Beeren waschen und mit der Banane mixen. Joghurt und Leinöl einrühren.' },
  { id: 'banana', name: 'Banane & Skyr', kind: 'smoothie', minutes: 5,
    items: [[1, '', 'Banane'], [200, 'g', 'Skyr', ['milk'], 'Sojajoghurt'], [30, 'g', 'Haferflocken', ['gluten'], 'glutenfreie Haferflocken'], milk],
    prep: 'Banane schälen. Mit Skyr, Haferflocken und Milch cremig mixen.' },
  { id: 'kiwi', name: 'Kiwi & Kürbiskern', kind: 'smoothie', minutes: 5,
    items: [[1, '', 'Kiwi'], [1, '', 'Orange'], [25, 'g', 'Kürbiskerne'], [35, 'g', 'Haferflocken', ['gluten'], 'glutenfreie Haferflocken'], [180, 'ml', 'Wasser']],
    prep: 'Kerne und Flocken fein mahlen. Obst schälen und alles zusammen mixen.' },
  { id: 'apple', name: 'Apfel & Walnuss', kind: 'smoothie', minutes: 5,
    items: [[1, '', 'Apfel'], [20, 'g', 'Walnüsse', ['nuts'], 'Kürbiskerne'], [25, 'g', 'Haferflocken', ['gluten'], 'glutenfreie Haferflocken'], milk],
    prep: 'Apfel waschen und entkernen. Mit den übrigen Zutaten mixen und nach Geschmack mit Zimt verfeinern.' },
  { id: 'lentil', name: 'Linseneintopf', kind: 'meal', minutes: 35,
    items: [[80, 'g', 'Rote Linsen'], [1, '', 'Karotte'], [0.5, '', 'Zwiebel'], [100, 'g', 'Passierte Tomaten'], [300, 'ml', 'Wasser'], [1, 'EL', 'Olivenöl']],
    prep: 'Zwiebel und Karotte klein schneiden und in Öl anschwitzen. Linsen, Tomaten und Wasser zugeben und etwa 20 Minuten köcheln. Mit Salz und Kreuzkümmel abschmecken.' },
  { id: 'chicken', name: 'Hähnchen, Reis & Gemüse', kind: 'meal', minutes: 30,
    items: [[150, 'g', 'Hähnchenbrust', ['meat']], [75, 'g', 'Reis'], [200, 'g', 'Brokkoli'], [1, 'EL', 'Olivenöl']],
    prep: 'Reis kochen. Hähnchen würfeln, in Öl rundum braten, bis es vollständig durchgegart ist. Brokkoli dämpfen und alles zusammen anrichten.' },
  { id: 'salmon', name: 'Lachs, Kartoffeln & Bohnen', kind: 'meal', minutes: 30,
    items: [[150, 'g', 'Lachsfilet', ['fish']], [250, 'g', 'Kartoffeln'], [150, 'g', 'Grüne Bohnen'], [0.5, '', 'Zitrone'], [1, 'EL', 'Olivenöl']],
    prep: 'Kartoffeln und Bohnen getrennt weich kochen. Lachs in Öl von beiden Seiten braten, bis er innen nicht mehr glasig ist. Mit Zitrone, Salz und Pfeffer abschmecken.' },
  { id: 'chili', name: 'Bohnen-Chili mit Reis', kind: 'meal', minutes: 30,
    items: [[120, 'g', 'Kidneybohnen (Dose)'], [50, 'g', 'Mais (Dose)'], [150, 'g', 'Passierte Tomaten'], [0.5, '', 'Zwiebel'], [0.5, '', 'Paprika'], [75, 'g', 'Reis'], [1, 'EL', 'Olivenöl']],
    prep: 'Reis kochen. Zwiebel und Paprika würfeln und in Öl anschwitzen. Tomaten, abgespülte Bohnen und Mais zugeben, 15 Minuten köcheln und mit Paprikapulver und Kreuzkümmel würzen.' },
  { id: 'beef', name: 'Rindfleisch-Gemüsepfanne', kind: 'meal', minutes: 30,
    items: [[150, 'g', 'Rindfleisch', ['meat']], [1, '', 'Karotte'], [0.5, '', 'Paprika'], [0.5, '', 'Zwiebel'], [75, 'g', 'Reis'], [1, 'EL', 'Olivenöl']],
    prep: 'Reis kochen. Rindfleisch in dünne Streifen schneiden, in heißem Öl kräftig anbraten und herausnehmen. Gemüse in Streifen braten, Fleisch wieder zugeben und fertig garen.' },
  { id: 'potato', name: 'Ofenkartoffel mit Topfen', kind: 'meal', minutes: 45,
    items: [[300, 'g', 'Kartoffeln'], [150, 'g', 'Topfen', ['milk'], 'Hummus'], [1, '', 'Karotte'], [1, 'TL', 'Leinöl']],
    prep: 'Kartoffeln halbieren und bei 200 °C etwa 35 Minuten backen. Topfen mit Leinöl, Salz und Kräutern verrühren. Karotte raspeln und dazugeben.' },
  { id: 'pasta', name: 'Nudeln mit Tomaten-Linsen-Sauce', kind: 'meal', minutes: 25,
    items: [[90, 'g', 'Vollkornnudeln', ['gluten'], 'glutenfreie Nudeln'], [40, 'g', 'Rote Linsen'], [150, 'g', 'Passierte Tomaten'], [0.5, '', 'Zwiebel'], [1, 'EL', 'Olivenöl']],
    prep: 'Zwiebel in Öl anschwitzen. Linsen, Tomaten und etwas Wasser zugeben und 15 Minuten köcheln. Nudeln kochen und mit der Sauce mischen.' },
  { id: 'omelette', name: 'Gemüse-Omelett mit Brot', kind: 'meal', minutes: 15,
    items: [[3, '', 'Eier', ['egg']], [0.5, '', 'Paprika'], [50, 'g', 'Blattspinat'], [2, 'Scheiben', 'Vollkornbrot', ['gluten'], 'glutenfreies Brot'], [1, 'EL', 'Olivenöl']],
    prep: 'Paprika würfeln und in Öl anbraten, Spinat kurz mitdünsten. Verquirlte Eier zugeben und langsam vollständig stocken lassen. Mit Brot servieren.' },
  { id: 'chickpea', name: 'Kichererbsen-Curry', kind: 'meal', minutes: 25,
    items: [[120, 'g', 'Kichererbsen (Dose)'], [100, 'ml', 'Kokosmilch'], [100, 'g', 'Passierte Tomaten'], [100, 'g', 'Blattspinat'], [75, 'g', 'Reis']],
    prep: 'Reis kochen. Kichererbsen abspülen und mit Tomaten, Kokosmilch und Currypulver 10 Minuten köcheln. Spinat unterheben, bis er zusammenfällt.' },
  { id: 'wrap', name: 'Bohnen-Wrap', kind: 'togo', minutes: 10,
    items: [[1, '', 'Vollkorn-Wrap', ['gluten'], 'Mais-Tortilla'], [100, 'g', 'Kidneybohnen (Dose)'], [0.5, '', 'Paprika'], [50, 'g', 'Frischkäse', ['milk'], 'Hummus'], [30, 'g', 'Blattsalat']],
    prep: 'Wrap mit Frischkäse bestreichen, Bohnen, Paprika und Salat darauf verteilen, fest einrollen und in Folie wickeln.' },
  { id: 'oats', name: 'Overnight Oats', kind: 'togo', minutes: 5,
    items: [[60, 'g', 'Haferflocken', ['gluten'], 'glutenfreie Haferflocken'], milk, [80, 'g', 'Heidelbeeren'], [1, 'EL', 'Leinsamen']],
    prep: 'Alles in einem Glas verrühren, verschließen und über Nacht in den Kühlschrank stellen.' },
  { id: 'couscous', name: 'Couscous-Salat', kind: 'togo', minutes: 15,
    items: [[70, 'g', 'Couscous', ['gluten'], 'Quinoa'], [100, 'g', 'Kichererbsen (Dose)'], [0.5, '', 'Paprika'], [0.5, '', 'Gurke'], [0.5, '', 'Zitrone'], [1, 'EL', 'Olivenöl']],
    prep: 'Couscous nach Packung zubereiten und abkühlen lassen. Gemüse würfeln, Kichererbsen abspülen und alles mit Öl, Zitrone und Salz mischen. Gekühlt mitnehmen.' }
];
/** Abteilungen im Geschäft: [Name, Hinweis] */
export const AISLES = {
  fresh: ['Obst und Gemüse', ''], cold: ['Kühlregal', ''], meat: ['Fleisch und Fisch', 'Friere gleich ein, was du nicht in ein bis zwei Tagen kochst.'],
  bread: ['Brot und Wraps', ''], stock: ['Vorrat', 'Hält lange. Schau vorher, was du noch zu Hause hast.']
};
const AISLE_OF = {
  fresh: ['Heidelbeeren', 'Banane', 'Kiwi', 'Orange', 'Apfel', 'Karotte', 'Zwiebel', 'Brokkoli', 'Paprika', 'Blattsalat', 'Kartoffeln', 'Grüne Bohnen', 'Blattspinat', 'Gurke', 'Zitrone'],
  cold: ['Naturjoghurt', 'Sojajoghurt', 'Skyr', 'Milch', 'Frischkäse', 'Hummus', 'Topfen', 'Eier'], meat: ['Hähnchenbrust', 'Lachsfilet', 'Rindfleisch'],
  bread: ['Vollkorn-Wrap', 'Mais-Tortilla', 'Vollkornbrot', 'glutenfreies Brot']
};
/** Alles, was nirgends steht, ist haltbarer Vorrat. */
export const aisleOf = name => Object.keys(AISLE_OF).find(a => AISLE_OF[a].includes(name.replace(' (halal)', ''))) ?? 'stock';
export const INTOLERANCES = { milk: 'Milch / Laktose', gluten: 'Gluten', nuts: 'Nüsse' };
export const recipeById = id => RECIPES.find(r => r.id === id);
