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
  { id: 'wrap', name: 'Bohnen-Wrap', kind: 'togo', minutes: 10,
    items: [[1, '', 'Vollkorn-Wrap', ['gluten'], 'Mais-Tortilla'], [100, 'g', 'Kidneybohnen'], [0.5, '', 'Paprika'], [50, 'g', 'Frischkäse', ['milk'], 'Hummus'], [30, 'g', 'Blattsalat']],
    prep: 'Wrap mit Frischkäse bestreichen, Bohnen, Paprika und Salat darauf verteilen, fest einrollen und in Folie wickeln.' },
  { id: 'oats', name: 'Overnight Oats', kind: 'togo', minutes: 5,
    items: [[60, 'g', 'Haferflocken', ['gluten'], 'glutenfreie Haferflocken'], milk, [80, 'g', 'Beeren'], [1, 'EL', 'Leinsamen']],
    prep: 'Alles in einem Glas verrühren, verschließen und über Nacht in den Kühlschrank stellen.' }
];
export const INTOLERANCES = { milk: 'Milch / Laktose', gluten: 'Gluten', nuts: 'Nüsse' };
export const recipeById = id => RECIPES.find(r => r.id === id);
