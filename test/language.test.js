import test from 'node:test';
import assert from 'node:assert/strict';
import { classify } from '../src/engine/language.js';
import { segmentText, languageStats } from '../src/engine/segment.js';
import { htmlToText } from '../src/engine/html.js';
import { detectMarks, extractFigures } from '../src/engine/extract.js';

const cases = [
  ['Ingrédients : farine, sucre, beurre', 'fr'],
  ['Garder réfrigéré', 'fr'],
  ["Biscuits à l'érable", 'fr'],
  ['Livraison gratuite pour les commandes de plus de 50 $', 'fr'],
  ["Aujourd'hui seulement", 'fr'],
  ['Découvrez nos nouveautés', 'fr'],
  ['Ingredients: flour, sugar, butter', 'en'],
  ['Keep refrigerated', 'en'],
  ['Shop our new arrivals today', 'en'],
  ["It's the best day", 'en'],
  ['Envío gratis en todos los pedidos', 'other'],
  ['新鲜的面包', 'other'],
  ['ACME 500 g', 'neutral'],
  ['12345', 'neutral'],
];

for (const [text, lang] of cases) {
  test(`classify "${text}" as ${lang}`, () => {
    assert.equal(classify(text).lang, lang);
  });
}

test('words spelled the same in both languages count for neither', () => {
  assert.equal(classify('Menu service local date').lang, 'neutral');
});

test('side-by-side bilingual lines are split', () => {
  const segs = segmentText('Ingredients / Ingrédients: flour/farine, sugar/sucre');
  const langs = segs.map((s) => s.lang);
  assert.ok(langs.includes('fr') && langs.includes('en'), JSON.stringify(segs));
  assert.ok(!langs.includes('mixed'), JSON.stringify(segs));
});

test('trademarks are masked out of the counts', () => {
  const stats = languageStats(segmentText('Maple Hill Cookies\nBiscuits', { marks: ['Maple Hill Cookies'] }));
  assert.equal(stats.otherLetters, 0);
});

test('a long French paragraph with one English sentence is split by sentence', () => {
  const text =
    'Nos biscuits sont préparés chaque jour dans notre cuisine avec du beurre frais et de la farine du Québec. ' +
    'Ils sont parfaits pour le café du matin ou une collation en après-midi avec toute la famille. ' +
    'Order online today and get free delivery to your door. ' +
    'Merci de nous encourager et de choisir les produits locaux de chez nous.';
  const segs = segmentText(text);
  assert.ok(segs.some((s) => s.lang === 'en'));
  assert.ok(segs.some((s) => s.lang === 'fr'));
});

test('HTML: scripts, styles and switcher links are not content; alternates are found', () => {
  const r = htmlToText(
    '<html lang="en"><head><link rel="alternate" hreflang="fr-ca" href="/fr/"><style>p{}</style></head>' +
      '<body><a href="/fr/">Français</a><script>var x="Bonjour";</script><p>Hello &amp; welcome</p><img alt="Fresh bread"></body></html>',
  );
  assert.equal(r.pageLang, 'en');
  assert.equal(r.text, 'Hello & welcome\nFresh bread');
  assert.equal(r.frenchAlternates.length, 2);
});

test('trademarks with symbols are detected', () => {
  assert.deepEqual(detectMarks('Crunchy Bites™\nnow with MAPLE HILL® syrup or Snax (MC)'), ['Crunchy Bites', 'MAPLE HILL', 'Snax']);
});

test('prices and percentages are compared by value across formats', () => {
  const en = extractFigures('Now $1,299.99 and 15% off, was $5');
  const fr = extractFigures('Maintenant 1 299,99 $ et 15 % de rabais, était 5 $');
  assert.deepEqual([...en.keys()].sort(), [...fr.keys()].sort());
});
