// Lightweight, dependency-free language identification tuned for short
// commercial text (labels, signs, product pages). It answers one question
// well: "is this segment French, English, some other language, or no
// language at all (brand names, numbers)?" It is not a general-purpose
// language detector.
//
// Scoring: each token adds evidence to one language. Function words and a
// small commerce/food vocabulary carry full weight; accents and word endings
// carry partial weight. Words that are spelled the same in French and English
// ("menu", "service", "local", "date", "a", "on", "plus") are left out on
// purpose so they never count for either side.

import { fold } from './text.js';

const words = (s) => new Set(s.trim().split(/\s+/));

const FR = words(`
  le la les de des du et en un une pour avec sans est sont au aux sur dans par ce cet cette ces
  à où ou qui que quoi ne pas votre vos notre nos nous vous il ils elle elles leur leurs son sa ses
  mon ma mes ton ta tes tout tous toute toutes très être avoir été fait faire peut peuvent doit
  chaque aussi ainsi mais donc car comme entre chez sous vers depuis pendant après avant encore déjà
  bien selon lors jusqu aujourd'hui ici voici
  produit produits prix livraison gratuit gratuite gratuits commande commander panier compte achat
  acheter magasin nouveau nouveaux nouvelle nouvelles découvrir découvrez voir merci bienvenue accueil
  joindre contactez ingrédients contient conserver garder réfrigéré réfrigérer réfrigérateur congelé
  congélateur poids meilleur fabriqué empaqueté emballé sucre sel farine beurre lait eau oeufs oeuf blé miel
  sirop érable noix arachides arachide moutarde sésame soya soja saveur saveurs gâteau gâteaux 
  confiture fromage chocolat noir blanc blanche  vert verte frais fraîche fraîches maison
  artisanal artisanale artisanaux biologique naturel naturelle naturels valeur nutritive garantie
  avertissement  emploi utiliser utilisation ouverture agiter jour jours heures lundi mardi
  mercredi jeudi vendredi samedi dimanche fermé fermée rabais solde soldes offre offres aubaine aubaines
  économisez  inclus incluses rue ville français française anglais  recherche rechercher
  connexion  politique confidentialité droits réservés  générales utilisation
  qualité délicieux délicieuse sucré salé recette recettes famille fabrication québécois québécoise
  fermier ferme  locaux  gaufres tarte tartes boulangerie pâtisserie épicerie 
  peu beaucoup environ seulement également notamment afin lorsque puis mieux moins
  grand grande grands grandes vente ventes ouvert ouverte ouverts cabane hiver printemps automne
  bonjour nouveautés venez essayez goûtez cuits cuit faits faite fabriqués avoine huile craquelins
  dorés doré framboises fraises bleuets pommes laver froide sèche linge endroit sec sèche
`);

const EN = words(`
  the and of to in for with without is are was were be been by this that these those your our we you
  it its they their them from at as or not all any each can will may should must if when which who
  what how more only also just about into over after up out new get free here there now has have had
  do does than then so but very our ours us my his her
  ingredients contains keep refrigerated refrigerate frozen best before weight made product products
  store shop cart checkout order orders shipping delivery price prices sale buy add sign account home
   search help sugar salt flour butter milk water eggs egg wheat honey syrup maple nuts peanuts
  peanut mustard sesame soy cookies cookie cake cakes bread jam cheese chocolate dark white red green
  fresh homemade organic natural flavour flavor nutrition facts serving size warranty warning caution
  directions use opening opened shake well days hours monday tuesday wednesday thursday friday saturday
  sunday open closed discount deal deals save  included street english french privacy policy
  rights reserved terms welcome learn discover see view thank thanks gift gluten dairy baked bakery
  kitchen farm farms quality delicious sweet rich handmade crafted small batch family recipe recipes
  since every day today call visit follow our item items available enjoy perfect great 
  pie pies waffles pastry grocery cooking less least most big sale daily oil
`);

const OTHER = {
  es: words('el los las y con para por del una es al lo como más pero sus este esta está nuevo gratis envío precio ingredientes contiene hecho hoy'),
  it: words('il gli della delle di che sono questo questa nel alla gratuito prezzo spedizione ingredienti contiene'),
  de: words('der das und mit für ist nicht ein eine zu von auf den dem im auch oder wir zutaten enthält versand preis'),
  pt: words('os um uma não com são ingredientes contém envio preço também'),
};

const ELISION_FR = /^(l|d|j|qu|n|s|c|m|t|jusqu|lorsqu|puisqu)'(.+)$/;
const CONTRACTION_EN = /^(.+)'(s|t|re|ll|ve|d|m)$/;

const FR_ACCENT = /[àâçéèêëîïôûùœ]/;
const OTHER_ACCENT = /[áíóúñãõäöß¿¡ìò]/;
const FR_ENDING = /(?:eux|euse|euses|eaux|eau|aient|ait|ement|oire|ette|ettes|ière|ières|aux|oux|oise|aise|ez)$/;
const EN_ENDING = /(?:ing|ings|ness|ship|ful|less|ly|ght|ies)$|^(?:wh|th)|[wk]/;

const LANGUAGE_NAMES = {
  fr: 'French',
  en: 'English',
  es: 'Spanish',
  it: 'Italian',
  de: 'German',
  pt: 'Portuguese',
  'non-latin': 'a non-Latin-script language',
  other: 'another language',
};

export function languageName(code) {
  return LANGUAGE_NAMES[code] || LANGUAGE_NAMES.other;
}

/** Split into word tokens (letters plus inner apostrophes and hyphens). */
export function tokenize(text) {
  return fold(text).match(/[\p{L}\p{M}]+(?:['-][\p{L}\p{M}]+)*/gu) || [];
}

function emptyScores() {
  return { fr: 0, en: 0, es: 0, it: 0, de: 0, pt: 0, 'non-latin': 0 };
}

function scoreWord(w, s) {
  if (FR.has(w)) { s.fr += 1; return; }
  if (EN.has(w)) { s.en += 1; return; }
  for (const [code, set] of Object.entries(OTHER)) {
    if (set.has(w)) { s[code] += 1; return; }
  }
  if (w.length < 3) return; // too short to judge by shape
  if (FR_ACCENT.test(w)) { s.fr += 0.75; return; }
  if (OTHER_ACCENT.test(w)) { s.es += 0.4; s.pt += 0.2; s.de += 0.15; return; }
  if (/ez$/.test(w)) { s.fr += 0.5; return; }
  if (FR_ENDING.test(w)) { s.fr += 0.25; return; }
  if (EN_ENDING.test(w)) { s.en += 0.25; }
}

/** Evidence per language for a piece of text. */
export function scoreText(text) {
  const s = emptyScores();
  // Letters outside the Latin script (CJK, Arabic, Cyrillic…) count for "non-latin".
  const nonLatin = (text.match(/[\p{L}--\p{Script=Latin}]/gv) || []).length;
  if (nonLatin) s['non-latin'] += Math.max(1, nonLatin / 2);

  for (const raw of tokenize(text)) {
    if (/[^\p{Script=Latin}\p{M}'-]/u.test(raw)) continue; // already counted above
    let tok = raw;
    const el = tok.match(ELISION_FR);
    if (el) {
      s.fr += 1; // l', d', qu'… are strong French markers
      tok = el[2];
    } else {
      const ct = tok.match(CONTRACTION_EN);
      if (ct && !FR_ACCENT.test(tok)) {
        s.en += 1; // don't, it's, you're…
        tok = ct[1];
      }
    }
    for (const part of tok.split('-')) scoreWord(part, s);
  }
  return s;
}

const DOMINANCE = 0.75;
const MIN_EVIDENCE = 0.75;

/**
 * Classify a piece of text.
 * @returns {{ lang: 'fr'|'en'|'other'|'mixed'|'neutral', otherKind: string|null, scores: object, evidence: number }}
 */
export function classify(text) {
  const scores = scoreText(text);
  const fr = scores.fr;
  const en = scores.en;
  const otherEntries = Object.entries(scores).filter(([k]) => k !== 'fr' && k !== 'en');
  const [otherKind, otherBest] = otherEntries.reduce((a, b) => (b[1] > a[1] ? b : a), ['other', 0]);
  const other = otherEntries.reduce((sum, [, v]) => sum + v, 0);
  const evidence = fr + en + other;

  if (evidence < MIN_EVIDENCE) return { lang: 'neutral', otherKind: null, scores, evidence };
  if (fr / evidence >= DOMINANCE) return { lang: 'fr', otherKind: null, scores, evidence };
  if (en / evidence >= DOMINANCE) return { lang: 'en', otherKind: null, scores, evidence };
  if (other / evidence >= DOMINANCE) return { lang: 'other', otherKind: otherBest > 0 ? otherKind : 'other', scores, evidence };
  return { lang: 'mixed', otherKind: other > en ? otherKind : null, scores, evidence };
}

/** English content words, used to spot generic or descriptive words inside trademarks. */
export function isEnglishContentWord(w) {
  return EN.has(w) && w.length > 3 && !FUNCTION_EN.has(w);
}

const FUNCTION_EN = words(`
  the and of to in for with without is are was were be been by this that these those your our we you
  it its they their them from at as or not all any each can will may should must if when which who
  what how more only also just about into over after up out new get here there now has have had do
  does than then so but very ours us my his her since every less least most
`);
