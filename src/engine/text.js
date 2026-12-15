// Small text helpers shared by the engine. No DOM, no dependencies:
// everything here runs the same in the browser and in Node tests.

const APOSTROPHES = /[’‘ʼ`´]/g;

export function normalizeApostrophes(s) {
  return s.replace(APOSTROPHES, "'");
}

/** Lowercase, NFC, straight apostrophes, œ/æ expanded. */
export function fold(s) {
  return normalizeApostrophes(s.normalize('NFC'))
    .toLocaleLowerCase('fr-CA')
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae');
}

export function stripDiacritics(s) {
  return s.normalize('NFD').replace(/\p{M}/gu, '').normalize('NFC');
}

/** Count letters only. Digits, symbols and spaces are not counted. */
export function countLetters(s) {
  const m = s.match(/\p{L}/gu);
  return m ? m.length : 0;
}

/**
 * Turn text into a padded, single-spaced string for whole-phrase matching:
 * " keep refrigerated after opening ". Apostrophes are kept so that
 * "mode d'emploi" still matches.
 */
export function matchable(s) {
  return ` ${fold(s)
    .replace(/[^\p{L}\p{N}']+/gu, ' ')
    // French elision: "l'érable" must match the term "érable".
    .replace(/(?<![\p{L}])(l|d|j|qu|n|s|c|m|t|jusqu|lorsqu|puisqu)'(?=\p{L})/gu, "$1' ")
    .trim()} `;
}

/** True if `phrase` appears as whole words in a string made by matchable(). */
export function hasPhrase(haystack, phrase) {
  const p = matchable(phrase);
  return p.trim() !== '' && haystack.includes(p);
}

export function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function unique(arr) {
  return [...new Set(arr)];
}

export function round(n, digits = 2) {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
}
