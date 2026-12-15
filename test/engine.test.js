import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze } from '../src/engine/index.js';
import { rules, termLists } from './helpers.js';

const run = (input) => analyze(input, rules, { termLists });
const outcome = (report, id) => report.results.find((r) => r.ruleId === id)?.outcome;

test('every result carries rule ID, reason, source link and last-checked date', () => {
  for (const context of rules.contexts.map((c) => c.id)) {
    const report = run({ context, text: 'Fresh bread\nPain frais' });
    assert.ok(report.results.length > 0);
    for (const r of report.results) {
      assert.match(r.ruleId, /^QC-[A-Z]+-\d{3}$/);
      assert.ok(r.reason && !/\{\w+\}/.test(r.reason), `${r.ruleId}: unfilled template in "${r.reason}"`);
      assert.match(r.sourceUrl, /^https:\/\//);
      assert.match(r.lastChecked, /^\d{4}-\d{2}-\d{2}$/);
    }
  }
});

test('only rules for the chosen context run', () => {
  const report = run({ context: 'website', text: 'Bonjour' });
  assert.ok(report.results.every((r) => rules.rules.find((x) => x.id === r.ruleId).contexts.includes('website')));
});

test('unknown context and empty text are rejected', () => {
  assert.throws(() => run({ context: 'nope', text: 'x' }), /Unknown context/);
  assert.throws(() => run({ context: 'product-label', text: '   ' }), /No text/);
});

test('overall is flag > needs-review > pass, never "compliant"', () => {
  assert.equal(run({ context: 'product-label', text: 'Ingredients: flour' }).summary.overall, 'flag');
  assert.equal(run({ context: 'document', text: 'Garantie de deux ans' }).summary.overall, 'pass');
});

test('markedly predominant: 2:1 passes, under 2:1 flags, missing measurement needs review', () => {
  const text = 'Grande vente\nBig sale';
  assert.equal(outcome(run({ context: 'sign-ad', text, measurements: { area: { fr: 2, other: 1 } } }), 'QC-SGN-002'), 'pass');
  assert.equal(outcome(run({ context: 'sign-ad', text, measurements: { area: { fr: 1.9, other: 1 } } }), 'QC-SGN-002'), 'flag');
  assert.equal(outcome(run({ context: 'sign-ad', text }), 'QC-SGN-002'), 'needs-review');
  // Measurements typed with a comma decimal still work.
  assert.equal(outcome(run({ context: 'sign-ad', text, measurements: { area: { fr: '2,5', other: '1' } } }), 'QC-SGN-002'), 'pass');
});

test('character height below 1:1 flags, between 1:1 and 2:1 needs review', () => {
  const base = { context: 'sign-ad', text: 'Grande vente\nBig sale' };
  const m = (h) => ({ area: { fr: 3, other: 1 }, charHeight: { fr: h, other: 1 } });
  assert.equal(outcome(run({ ...base, measurements: m(0.8) }), 'QC-SGN-002'), 'flag');
  assert.equal(outcome(run({ ...base, measurements: m(1.5) }), 'QC-SGN-002'), 'needs-review');
  assert.equal(outcome(run({ ...base, measurements: m(2) }), 'QC-SGN-002'), 'pass');
});

test('trademarks go to review and are excluded from language counts', () => {
  const report = run({ context: 'product-label', text: 'Maple Hill\nBiscuits au beurre', trademarks: 'Maple Hill' });
  assert.equal(outcome(report, 'QC-LBL-004'), 'needs-review');
  assert.equal(report.stats.otherLetters, 0);
  assert.equal(outcome(report, 'QC-LBL-001'), 'pass');
});

test('descriptive words in a mark are not reported when their French form is present', () => {
  const report = run({ context: 'product-label', text: 'Maple Cookies™\nBiscuits à l\'érable' });
  const r = report.results.find((x) => x.ruleId === 'QC-LBL-004');
  assert.equal(r.variant, 'needs-review');
});

test('website: English page linking to French goes to review, not flag', () => {
  const html = '<html><head><link rel="alternate" hreflang="fr" href="/fr"></head><body><p>Welcome to our shop</p></body></html>';
  assert.equal(outcome(run({ context: 'website', text: html }), 'QC-WEB-001'), 'needs-review');
});

test('offer parity: an English-only discount flags; the same discount in French passes', () => {
  const flagged = run({ context: 'website', text: 'Save 20% off today\nNos produits sont faits ici' });
  assert.equal(outcome(flagged, 'QC-WEB-003'), 'flag');
  const ok = run({ context: 'website', text: 'Save 20% off today\nÉconomisez 20 % aujourd\'hui' });
  assert.equal(outcome(ok, 'QC-WEB-003'), 'pass');
});

test('exceptions turn a missing-French flag into a review item', () => {
  const report = run({ context: 'product-label', text: 'Ingredients: flour', exception: 'export-only' });
  assert.equal(outcome(report, 'QC-LBL-001'), 'needs-review');
  assert.equal(outcome(report, 'QC-LBL-005'), 'needs-review');
});

test('an exception id from another context is ignored', () => {
  const report = run({ context: 'product-label', text: 'Ingredients: flour', exception: 'specialized-event' });
  assert.equal(outcome(report, 'QC-LBL-001'), 'flag');
});

test('large billboard rule needs all three conditions', () => {
  const text = 'Cabane à sucre\nSugar shack';
  const sign = { areaM2: 16, visibleFromHighway: true, onPremises: false };
  assert.equal(outcome(run({ context: 'sign-ad', text, sign }), 'QC-SGN-004'), 'needs-review');
  assert.equal(outcome(run({ context: 'sign-ad', text, sign: { ...sign, areaM2: 15.9 } }), 'QC-SGN-004'), 'not-applicable');
  assert.equal(outcome(run({ context: 'sign-ad', text, sign: { ...sign, onPremises: true } }), 'QC-SGN-004'), 'not-applicable');
});

test('report never includes the raw input text beyond segments', () => {
  const report = run({ context: 'document', text: 'Garantie\nWarranty' });
  assert.equal(report.input.text, undefined);
});
