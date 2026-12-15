// Check implementations. The rules file says WHICH check to run, with what
// parameters, and what to say; the code here only decides the outcome.
//
// Every check returns { key, data, evidence }:
//   key      'pass' | 'flag' | 'needs-review' | 'not-applicable', optionally
//            followed by '.variant' (for example 'needs-review.missing').
//            The rule's messages object must have a template for each key the
//            check can emit (see `emits`), which the rules test enforces.
//   data     values for the message template placeholders.
//   evidence short text excerpts shown under the result.

import { tokenize, isEnglishContentWord, languageName } from './language.js';
import { matchable, hasPhrase, stripDiacritics, fold, unique, round } from './text.js';
import { extractFigures, extractOfferTerms, extractContractTerms } from './extract.js';

const NA = { key: 'not-applicable', data: {}, evidence: [] };

const fmtRatio = (r) => (Number.isFinite(r) ? round(r, 2).toFixed(2) : '∞');

export function describeOtherLanguages(stats) {
  const codes = Object.entries(stats.otherLanguages)
    .sort((a, b) => b[1] - a[1])
    .map(([code]) => languageName(code));
  if (!codes.length) return 'another language';
  if (codes.length === 1) return codes[0];
  return `${codes.slice(0, -1).join(', ')} and ${codes[codes.length - 1]}`;
}

function otherSegments(ctx, limit = 5) {
  return ctx.segments
    .filter((s) => s.lang === 'en' || s.lang === 'other')
    .sort((a, b) => b.letters - a.letters)
    .slice(0, limit)
    .map((s) => s.text);
}

function sideText(ctx, side) {
  const want = side === 'fr' ? ['fr', 'mixed'] : ['en', 'other', 'mixed'];
  return ctx.segments.filter((s) => want.includes(s.lang)).map((s) => s.text).join('\n');
}

/** French forms plus accent-free variants that cannot be confused with the English forms. */
function frenchForms(term) {
  const en = new Set(term.en.map((f) => matchable(f)));
  const forms = new Set(term.fr);
  for (const f of term.fr) {
    const bare = stripDiacritics(f);
    if (!en.has(matchable(bare))) forms.add(bare);
  }
  return [...forms];
}

export const CHECKS = {
  'french-present': {
    emits: (params, context) => [
      'pass', 'flag', 'needs-review.noLanguage',
      ...(params.acceptFrenchAlternate ? ['needs-review.alternate'] : []),
      ...(context.exceptions?.length ? ['needs-review.exception'] : []),
    ],
    run(ctx, params) {
      const { stats } = ctx;
      const min = params.minFrenchLetters ?? 3;
      if (stats.frenchLetters >= min) {
        return { key: 'pass', data: { frenchLetters: stats.frenchLetters }, evidence: [] };
      }
      if (stats.otherLetters === 0) {
        return { key: 'needs-review.noLanguage', data: {}, evidence: [] };
      }
      const data = { otherLanguages: describeOtherLanguages(stats) };
      if (params.acceptFrenchAlternate && ctx.frenchAlternates.length) {
        return {
          key: 'needs-review.alternate',
          data: { ...data, alternates: ctx.frenchAlternates.slice(0, 3).join('; ') },
          evidence: ctx.frenchAlternates.slice(0, 5),
        };
      }
      if (ctx.exception) {
        return {
          key: 'needs-review.exception',
          data: { ...data, exceptionLabel: ctx.exception.label },
          evidence: otherSegments(ctx),
        };
      }
      return { key: 'flag', data, evidence: otherSegments(ctx) };
    },
  },

  'language-balance': {
    emits: () => ['pass', 'pass.frenchOnly', 'flag'],
    run(ctx, params) {
      const { frenchLetters: fr, otherLetters: other } = ctx.stats;
      if (fr === 0) return NA; // the french-present rule reports this
      if (other === 0) return { key: 'pass.frenchOnly', data: {}, evidence: [] };
      const ratio = other / fr;
      const data = { ratio: fmtRatio(ratio), frenchLetters: fr, otherLetters: other };
      if (other < (params.minOtherLetters ?? 0)) return { key: 'pass', data, evidence: [] };
      if (ratio > (params.maxOtherToFrenchRatio ?? 1)) {
        return { key: 'flag', data, evidence: otherSegments(ctx) };
      }
      return { key: 'pass', data, evidence: [] };
    },
  },

  'term-pairs': {
    emits: () => ['pass', 'flag'],
    run(ctx, params) {
      const list = ctx.termLists[params.termList];
      if (!list) throw new Error(`Unknown term list "${params.termList}"`);
      // A claimed exception means French may not be required at all; the
      // exception rule sends the item to review instead.
      if (ctx.exception) return NA;
      // Words inside trademarks are handled by the trademark rule (review,
      // never a flag), so they are masked here.
      const hay = matchable(ctx.maskedText);
      const missing = [];
      let found = 0;
      for (const term of list.terms) {
        const enHit = term.en.find((f) => hasPhrase(hay, f));
        if (!enHit) continue;
        found += 1;
        if (!frenchForms(term).some((f) => hasPhrase(hay, f))) missing.push(enHit);
      }
      if (!found) return NA;
      if (missing.length) {
        return {
          key: 'flag',
          data: { missing: missing.map((m) => `"${m}"`).join(', '), foundCount: found },
          evidence: [],
        };
      }
      return { key: 'pass', data: { foundCount: found }, evidence: [] };
    },
  },

  'measured-ratio': {
    emits: (params) => {
      const keys = ['pass', 'pass.frenchOnly', 'needs-review.missing'];
      const outcomes = new Set();
      for (const m of params.measures || []) {
        outcomes.add(m.belowOutcome || 'flag');
        if (m.floorRatio !== undefined) outcomes.add(m.belowFloorOutcome || 'flag');
      }
      for (const o of outcomes) keys.push(`${o}.below`);
      return keys;
    },
    run(ctx, params) {
      const given = ctx.input.measurements || {};
      const measures = params.measures || [];
      const evaluated = [];
      for (const m of measures) {
        const v = given[m.key];
        if (!v || !Number.isFinite(v.fr) || !Number.isFinite(v.other)) continue;
        if (v.fr < 0 || v.other < 0 || (v.fr === 0 && v.other === 0)) continue;
        const ratio = v.other === 0 ? Infinity : v.fr / v.other;
        let outcome = 'pass';
        if (m.floorRatio !== undefined && ratio < m.floorRatio) outcome = m.belowFloorOutcome || 'flag';
        else if (ratio < m.minRatio) outcome = m.belowOutcome || 'flag';
        evaluated.push({ m, ratio, outcome });
      }

      const { frenchLetters: fr, otherLetters: other } = ctx.stats;
      if (!evaluated.length && other === 0) {
        return fr > 0 ? { key: 'pass.frenchOnly', data: {}, evidence: [] } : NA;
      }
      if (!evaluated.length && fr === 0) return NA;

      const have = new Set(evaluated.map((e) => e.m.key));
      const required = params.required || [];
      const missing =
        (params.requireAny && !evaluated.length) || required.some((k) => !have.has(k));
      if (missing) {
        return {
          key: 'needs-review.missing',
          data: { textProxyRatio: other ? fmtRatio(fr / other) : '∞' },
          evidence: [],
        };
      }

      const rank = { flag: 2, 'needs-review': 1, pass: 0 };
      const worst = evaluated.reduce((a, b) => (rank[b.outcome] > rank[a.outcome] ? b : a));
      if (worst.outcome === 'pass') {
        return {
          key: 'pass',
          data: { measureLabels: evaluated.map((e) => e.m.label).join(' and ') },
          evidence: evaluated.map((e) => `${e.m.label}: French ${fmtRatio(e.ratio)}× other language`),
        };
      }
      return {
        key: `${worst.outcome}.below`,
        data: { measureLabel: worst.m.label, ratio: fmtRatio(worst.ratio), minRatio: worst.m.minRatio },
        evidence: evaluated.map((e) => `${e.m.label}: French ${fmtRatio(e.ratio)}× other language`),
      };
    },
  },

  'trademark-review': {
    emits: () => ['needs-review', 'needs-review.generic'],
    run(ctx) {
      if (!ctx.marks.length) return NA;
      const hay = matchable(ctx.text);
      const terms = ctx.termLists['label-terms']?.terms || [];
      const generic = [];
      for (const mark of ctx.marks) {
        for (const w of tokenize(mark)) {
          const term = terms.find((t) => t.en.some((f) => fold(f) === w));
          if (term) {
            // A listed term: only report it if its French form is missing.
            if (!frenchForms(term).some((f) => hasPhrase(hay, f))) generic.push(w);
          } else if (isEnglishContentWord(w)) {
            generic.push(w);
          }
        }
      }
      const data = { marks: ctx.marks.map((m) => `"${m}"`).join(', ') };
      if (generic.length) {
        return {
          key: 'needs-review.generic',
          data: { ...data, genericTerms: unique(generic).map((g) => `"${g}"`).join(', ') },
          evidence: [],
        };
      }
      return { key: 'needs-review', data, evidence: [] };
    },
  },

  'outdoor-trademark': {
    emits: () => ['needs-review', 'needs-review.noFrench'],
    run(ctx) {
      if (!ctx.input.sign?.visibleFromOutside || !ctx.marks.length) return NA;
      const data = { marks: ctx.marks.map((m) => `"${m}"`).join(', ') };
      if (ctx.stats.frenchLetters >= 3) return { key: 'needs-review', data, evidence: [] };
      return { key: 'needs-review.noFrench', data, evidence: [] };
    },
  },

  'large-billboard': {
    emits: () => ['pass.frenchOnly', 'needs-review'],
    run(ctx, params) {
      const s = ctx.input.sign || {};
      const area = Number(s.areaM2);
      if (!(area >= (params.minAreaM2 ?? 16)) || !s.visibleFromHighway || s.onPremises) return NA;
      const data = { areaM2: area };
      if (ctx.stats.otherLetters === 0) return { key: 'pass.frenchOnly', data, evidence: [] };
      return { key: 'needs-review', data, evidence: otherSegments(ctx) };
    },
  },

  'offer-parity': {
    emits: () => ['pass', 'flag'],
    run(ctx) {
      if (ctx.stats.frenchLetters === 0) return NA;
      const frText = sideText(ctx, 'fr');
      const otherText = sideText(ctx, 'other');
      const frFigures = extractFigures(frText);
      const otherFigures = extractFigures(otherText);
      const otherOffers = extractOfferTerms(otherText, 'other');
      const frOffers = extractOfferTerms(frText, 'fr');
      if (!otherFigures.size && !otherOffers.length) return NA;

      const missingFigures = [...otherFigures.entries()]
        .filter(([key]) => !frFigures.has(key))
        .map(([, shown]) => shown);
      const missingOffers = otherOffers.length && !frOffers.length ? otherOffers : [];
      const missing = [...missingOffers.map((t) => `"${t}"`), ...missingFigures];
      if (missing.length) {
        return { key: 'flag', data: { missing: missing.join(', ') }, evidence: [] };
      }
      return { key: 'pass', data: {}, evidence: [] };
    },
  },

  'contract-detect': {
    emits: () => ['needs-review', 'needs-review.noFrench'],
    run(ctx) {
      const t = extractContractTerms(ctx.text);
      if (!t.other.length && !t.fr.length) return NA;
      const matches = [...t.other, ...t.fr].slice(0, 4).map((m) => `"${m}"`).join(', ');
      if (ctx.stats.frenchLetters < 3 || (t.other.length && !t.fr.length)) {
        return { key: 'needs-review.noFrench', data: { matches }, evidence: [] };
      }
      return { key: 'needs-review', data: { matches }, evidence: [] };
    },
  },

  'exception-claim': {
    emits: () => ['needs-review'],
    run(ctx) {
      if (!ctx.exception) return NA;
      return {
        key: 'needs-review',
        data: { exceptionLabel: ctx.exception.label, exceptionConditions: ctx.exception.conditions },
        evidence: ctx.exception.verified === 'unconfirmed'
          ? ['The conditions for this exception are not confirmed in the rule set yet.']
          : [],
      };
    },
  },
};
