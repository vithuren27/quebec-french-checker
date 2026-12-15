// Extractors for things the checks look for: trademarks, offers and
// figures, contract wording.

import { fold, matchable, hasPhrase, unique, round } from './text.js';

// --- Trademarks -----------------------------------------------------------

// A run of up to four capitalised words (or words with digits) followed by
// a trademark symbol: "Crunchy Bites™", "MAPLE HILL®", "Snax (MC)".
const MARK_RE =
  /((?:[\p{Lu}\p{N}][\p{L}\p{N}&'’.-]*\s?){1,4})(?:™|®|ᴹᶜ|ᴹᴰ|\((?:TM|MC|MD|R)\))/gu;

/** Trademarks marked with ™, ®, MC/MD or (TM) in the text. */
export function detectMarks(text) {
  const found = [];
  for (const m of String(text).matchAll(MARK_RE)) {
    const name = m[1].trim();
    if (name) found.push(name);
  }
  return unique(found);
}

/** Clean a user-entered list of trademarks (one per line). */
export function parseMarkList(value) {
  if (Array.isArray(value)) return unique(value.map((s) => String(s).trim()).filter(Boolean));
  return unique(String(value || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean));
}

// --- Offers and figures ----------------------------------------------------

const OFFER_TERMS = {
  other: [
    'free shipping', 'free delivery', 'free gift', 'sale', 'on sale', 'discount', 'promo code',
    'coupon', 'deal', 'deals', 'limited time', 'buy one get one', 'bogo', 'clearance',
    'special offer', 'rebate', '% off',
  ],
  fr: [
    'livraison gratuite', 'gratuit', 'gratuite', 'solde', 'soldes', 'en solde', 'rabais',
    'réduction', 'code promo', 'code promotionnel', 'coupon', 'aubaine', 'aubaines', 'offre',
    'promotion', 'promo', 'durée limitée', 'liquidation', 'économisez', 'cadeau', 'escompte',
  ],
};

function parseAmount(raw) {
  let s = raw.replace(/[\s  ]/g, '');
  const lastSep = Math.max(s.lastIndexOf(','), s.lastIndexOf('.'));
  if (lastSep >= 0) {
    const decimals = s.length - lastSep - 1;
    if (decimals === 3) s = s.replace(/[.,]/g, ''); // 1,299 or 1.299 = thousands
    else s = `${s.slice(0, lastSep).replace(/[.,]/g, '')}.${s.slice(lastSep + 1)}`;
  }
  const n = parseFloat(s);
  return Number.isFinite(n) ? round(n, 2) : null;
}

const NUM = String.raw`\d{1,3}(?:[\s  .,]\d{3})*(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?`;
const MONEY_RE = new RegExp(String.raw`(?:(?:CA|C|CAD|US)?\$\s?(${NUM}))|(?:(${NUM})\s?\$)`, 'g');
const PERCENT_RE = new RegExp(String.raw`(${NUM})\s?%`, 'g');

/** Money amounts and percentages in a piece of text, as comparable keys. */
export function extractFigures(text) {
  const figures = new Map();
  for (const m of String(text).matchAll(MONEY_RE)) {
    const v = parseAmount(m[1] ?? m[2]);
    if (v !== null) figures.set(`$${v}`, m[0].trim());
  }
  for (const m of String(text).matchAll(PERCENT_RE)) {
    const v = parseAmount(m[1]);
    if (v !== null) figures.set(`${v}%`, m[0].trim());
  }
  return figures;
}

/** Offer words found in text, for one side ('fr' or 'other'). */
export function extractOfferTerms(text, side) {
  const hay = matchable(text);
  return OFFER_TERMS[side].filter((t) => {
    if (t === '% off') return /\d\s?%\s?off\b/i.test(text) || /\$\s?\d+(?:[.,]\d+)?\s?off\b/i.test(text);
    return hasPhrase(hay, t);
  });
}

// --- Contracts -------------------------------------------------------------

const CONTRACT_TERMS = {
  other: [
    'terms and conditions', 'terms of service', 'terms of use', 'terms of sale', 'user agreement',
    'license agreement', 'licence agreement', 'you agree', 'by clicking', 'by using this',
    'binding agreement', 'this agreement', 'governing law',
  ],
  fr: [
    'conditions générales', "conditions d'utilisation", 'conditions de vente', 'contrat',
    'vous acceptez', 'en cliquant', 'en utilisant', 'le présent contrat', 'la présente entente',
    'entente', 'loi applicable',
  ],
};

export function extractContractTerms(text) {
  const hay = matchable(text);
  return {
    other: CONTRACT_TERMS.other.filter((t) => hasPhrase(hay, t)),
    fr: CONTRACT_TERMS.fr.filter((t) => hasPhrase(hay, t)),
  };
}

