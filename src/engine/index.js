// Public entry point of the checker engine.
//
//   import { analyze } from './src/engine/index.js';
//   const report = analyze(
//     { text, context: 'product-label', trademarks: ['Maple Hill'] },
//     rules,                          // rules/quebec-rules.json
//     { termLists: { 'label-terms': terms } },
//   );
//
// The engine is pure: no network, no storage, no DOM. The same module runs
// in the browser app and in Node tests, and can be reused as the bilingual
// check inside another app by passing a different ruleset.

import { CHECKS } from './checks.js';
import { htmlToText, looksLikeHtml } from './html.js';
import { segmentText, languageStats, makeMasker } from './segment.js';
import { detectMarks, parseMarkList } from './extract.js';
import { unique } from './text.js';

export const ENGINE_VERSION = '0.1.0';

export const OUTCOME_ORDER = ['flag', 'needs-review', 'pass', 'not-applicable'];

export const OUTCOME_LABELS = {
  flag: 'Flag',
  'needs-review': 'Needs review',
  pass: 'Pass',
  'not-applicable': 'Not applicable',
};

function fill(template, data) {
  return String(template).replace(/\{(\w+)\}/g, (m, k) =>
    data[k] === undefined || data[k] === null ? m : String(data[k]),
  );
}

function sourceLabel(src, pinpoint) {
  const short = src.short || src.title;
  return pinpoint ? `${short}, ${pinpoint}` : short;
}

function runRule(rule, ctx, ruleset) {
  const check = CHECKS[rule.check.type];
  if (!check) throw new Error(`Rule ${rule.id}: unknown check type "${rule.check.type}"`);
  const { key, data = {}, evidence = [] } = check.run(ctx, rule.check.params || {});
  const outcome = key.split('.')[0];
  const template = rule.messages[key] ?? rule.messages[outcome];
  const reason =
    outcome === 'not-applicable'
      ? (template ? fill(template, data) : 'Does not apply to this input.')
      : fill(template ?? '', data);

  const legalBasis = rule.legalBasis.map((b) => {
    const src = ruleset.sources[b.source];
    return { source: b.source, pinpoint: b.pinpoint, label: sourceLabel(src, b.pinpoint), url: src.url };
  });
  const secondarySources = (rule.secondarySources || []).map((id) => ({
    id,
    title: ruleset.sources[id].title,
    url: ruleset.sources[id].url,
  }));

  return {
    ruleId: rule.id,
    title: rule.title,
    outcome,
    variant: key,
    reason,
    evidence,
    summary: rule.summary,
    sourceUrl: legalBasis[0]?.url,
    sourceLabel: legalBasis[0]?.label,
    legalBasis,
    secondarySources,
    lastChecked: rule.verification.lastChecked,
    verificationStatus: rule.verification.status,
    verificationNote: rule.verification.note,
    openQuestions: rule.openQuestions || [],
  };
}

function toNumber(v) {
  if (v === '' || v === null || v === undefined) return NaN;
  return typeof v === 'number' ? v : Number(String(v).replace(',', '.'));
}

function normalizeMeasurements(m = {}) {
  const out = {};
  for (const [key, val] of Object.entries(m)) {
    if (!val) continue;
    out[key] = { fr: toNumber(val.fr), other: toNumber(val.other) };
  }
  return out;
}

/**
 * Run every rule for the chosen context.
 *
 * @param {object} input
 * @param {string} input.text          Pasted text or file contents.
 * @param {string} input.context       Context id from the ruleset (for example 'product-label').
 * @param {'text'|'html'|'auto'} [input.format]
 * @param {string|string[]} [input.trademarks]  Trademarks on the item, one per line.
 * @param {string} [input.exception]  Id of a claimed exception for the context.
 * @param {object} [input.measurements] { area: {fr, other}, charHeight: {fr, other} }
 * @param {object} [input.sign]        { visibleFromOutside, areaM2, visibleFromHighway, onPremises }
 * @param {object} ruleset             Parsed rules/quebec-rules.json.
 * @param {{ termLists?: Record<string, object> }} [options]
 */
export function analyze(input, ruleset, options = {}) {
  const termLists = options.termLists || {};
  const context = ruleset.contexts.find((c) => c.id === input.context);
  if (!context) throw new Error(`Unknown context "${input.context}"`);

  let text = String(input.text ?? '');
  if (!text.trim()) throw new Error('No text to check.');

  const notices = [];
  let pageLang = null;
  let frenchAlternates = [];
  const format = input.format === 'html' || (input.format !== 'text' && looksLikeHtml(text)) ? 'html' : 'text';
  if (format === 'html') {
    const extracted = htmlToText(text);
    text = extracted.text;
    pageLang = extracted.pageLang;
    frenchAlternates = extracted.frenchAlternates;
    notices.push('HTML detected: the visible text and image alt text were extracted; scripts and styles were ignored.');
    if (!text.trim()) throw new Error('No visible text found in the HTML.');
  }

  const declaredMarks = parseMarkList(input.trademarks);
  const detectedMarks = detectMarks(text).filter(
    (m) => !declaredMarks.some((d) => d.toLowerCase() === m.toLowerCase()),
  );
  const marks = unique([...declaredMarks, ...detectedMarks]);
  if (marks.length) {
    notices.push(`Trademarks are left out of the language counts: ${marks.map((m) => `"${m}"`).join(', ')}.`);
  }

  const segments = segmentText(text, { marks });
  const stats = languageStats(segments);
  const exception = (context.exceptions || []).find((e) => e.id === input.exception) || null;

  const ctx = {
    input: {
      ...input,
      measurements: normalizeMeasurements(input.measurements),
      sign: input.sign || {},
    },
    context,
    text,
    maskedText: makeMasker(marks)(text),
    segments,
    stats,
    marks,
    frenchAlternates,
    exception,
    termLists,
  };

  const results = ruleset.rules
    .filter((r) => r.contexts.includes(context.id))
    .map((r) => runRule(r, ctx, ruleset))
    .sort((a, b) => OUTCOME_ORDER.indexOf(a.outcome) - OUTCOME_ORDER.indexOf(b.outcome));

  const counts = Object.fromEntries(OUTCOME_ORDER.map((o) => [o, 0]));
  for (const r of results) counts[r.outcome] += 1;
  const overall = counts.flag ? 'flag' : counts['needs-review'] ? 'needs-review' : 'pass';

  return {
    engineVersion: ENGINE_VERSION,
    ruleset: {
      id: ruleset.id,
      version: ruleset.version,
      status: ruleset.status,
      lastReviewed: ruleset.lastReviewed,
      disclaimer: ruleset.disclaimer,
    },
    context: { id: context.id, label: context.label },
    input: {
      format,
      characters: text.length,
      marks: { declared: declaredMarks, detected: detectedMarks },
      exception: exception ? { id: exception.id, label: exception.label } : null,
      pageLang,
      frenchAlternates,
    },
    notices,
    segments: segments.map(({ text: t, lang, otherKind, letters }) => ({ text: t, lang, otherKind, letters })),
    stats,
    results,
    summary: { overall, counts },
  };
}

export { validateRuleset, validateTermList } from './rules.js';
