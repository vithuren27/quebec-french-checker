// Split input text into segments and give each one a language.
//
// Labels and signs put the two languages side by side ("Ingredients /
// Ingrédients"), so a line that comes out "mixed" is split again on
// separators, from strongest to weakest, until each piece is one language
// or cannot be split further.

import { classify } from './language.js';
import { countLetters, escapeRegExp } from './text.js';

// From strongest to weakest. Commas come before unspaced slashes so that
// "flour/farine, sugar/sucre" pairs up correctly.
const SPLITTERS = [
  /\s+[\/|•·–—]\s+|\s*\|\s*|\t+/u, // spaced separators, pipes, tabs
  /(?<=[.!?;:])\s+|\s*:\s+/u, // sentences, "Label: value"
  /\s*[,()[\]]\s*/u, // list items, parentheses
  /(?<=\p{L})\/(?=\p{L})/u, // flour/farine
];

const MAX_SEGMENT_FOR_SENTENCE_SPLIT = 240;

function splitMixed(text, level, out, maskFn) {
  const masked = maskFn(text);
  const c = classify(masked);
  if (c.lang !== 'mixed' || level >= SPLITTERS.length) {
    out.push(makeSegment(text, masked, c));
    return;
  }
  const parts = text.split(SPLITTERS[level]).map((p) => p.trim()).filter(Boolean);
  if (parts.length < 2) {
    splitMixed(text, level + 1, out, maskFn);
    return;
  }
  for (const p of parts) splitMixed(p, level + 1, out, maskFn);
}

function makeSegment(text, masked, c) {
  return {
    text,
    lang: c.lang,
    otherKind: c.otherKind,
    letters: countLetters(masked),
    scores: c.scores,
    evidence: c.evidence,
  };
}

/**
 * Build a function that blanks out trademarks so they do not count as
 * French or other-language text.
 */
export function makeMasker(marks) {
  const list = [...marks].filter(Boolean).sort((a, b) => b.length - a.length);
  if (!list.length) return (s) => s.replace(/[™®]/g, ' ');
  const re = new RegExp(
    `(?<![\\p{L}\\p{N}])(?:${list.map(escapeRegExp).join('|')})(?![\\p{L}\\p{N}])`,
    'giu',
  );
  return (s) => s.replace(re, ' ').replace(/[™®]/g, ' ');
}

/**
 * Split text into language-tagged segments.
 * @param {string} text
 * @param {{ marks?: string[] }} [opts]
 */
export function segmentText(text, opts = {}) {
  const mask = makeMasker(opts.marks || []);
  const out = [];
  const lines = String(text).replace(/\r\n?/g, '\n').split('\n');
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    if (line.length > MAX_SEGMENT_FOR_SENTENCE_SPLIT) {
      // Long paragraphs: judge sentence by sentence so one English sentence
      // inside a French paragraph is still seen.
      for (const sentence of line.split(/(?<=[.!?])\s+(?=\p{Lu})/u)) {
        splitMixed(sentence, 0, out, mask);
      }
    } else {
      splitMixed(line, 0, out, mask);
    }
  }
  return out;
}

/**
 * Letter totals by language. Mixed segments are shared out in proportion
 * to their evidence. Neutral segments (brand names, numbers) are ignored.
 */
export function languageStats(segments) {
  const stats = { frenchLetters: 0, otherLetters: 0, neutralLetters: 0, otherLanguages: {} };
  const addOther = (code, n) => {
    if (n <= 0) return;
    stats.otherLetters += n;
    stats.otherLanguages[code] = (stats.otherLanguages[code] || 0) + n;
  };
  for (const seg of segments) {
    if (seg.lang === 'fr') stats.frenchLetters += seg.letters;
    else if (seg.lang === 'en') addOther('en', seg.letters);
    else if (seg.lang === 'other') addOther(seg.otherKind || 'other', seg.letters);
    else if (seg.lang === 'neutral') stats.neutralLetters += seg.letters;
    else if (seg.lang === 'mixed') {
      const s = seg.scores;
      const total = seg.evidence || 1;
      stats.frenchLetters += (seg.letters * s.fr) / total;
      addOther('en', (seg.letters * s.en) / total);
      for (const [code, v] of Object.entries(s)) {
        if (code !== 'fr' && code !== 'en') addOther(code, (seg.letters * v) / total);
      }
    }
  }
  stats.frenchLetters = Math.round(stats.frenchLetters);
  stats.otherLetters = Math.round(stats.otherLetters);
  for (const k of Object.keys(stats.otherLanguages)) {
    stats.otherLanguages[k] = Math.round(stats.otherLanguages[k]);
    if (!stats.otherLanguages[k]) delete stats.otherLanguages[k];
  }
  return stats;
}
