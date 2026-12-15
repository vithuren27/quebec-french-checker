import test from 'node:test';
import assert from 'node:assert/strict';
import { validateRuleset, validateTermList } from '../src/engine/index.js';
import { rules, labelTerms, termLists, readJson } from './helpers.js';

test('rules file is valid', () => {
  assert.deepEqual(validateRuleset(rules, termLists), []);
});

test('term list is valid', () => {
  assert.deepEqual(validateTermList(labelTerms), []);
});

test('every rule is still marked as needing counsel review until sign-off', () => {
  // Remove this test (and change the statuses) only when counsel signs off.
  assert.equal(rules.status, 'draft-needs-counsel-review');
  for (const r of rules.rules) assert.equal(r.verification.status, 'needs-counsel-review', r.id);
});

test('every rule has a source link, reason templates and a last-checked date', () => {
  for (const r of rules.rules) {
    assert.ok(rules.sources[r.legalBasis[0].source].url.startsWith('https://'), r.id);
    assert.ok(Object.keys(r.messages).length > 0, r.id);
    assert.match(r.verification.lastChecked, /^\d{4}-\d{2}-\d{2}$/, r.id);
  }
});

test('trademark rules never flag; they only send to review', () => {
  for (const r of rules.rules) {
    if (r.check.type === 'trademark-review' || r.check.type === 'outdoor-trademark') {
      assert.ok(Object.keys(r.messages).every((k) => k.startsWith('needs-review')), r.id);
    }
  }
});

test('the markedly-predominant rule uses a 2:1 space threshold', () => {
  const r = rules.rules.find((x) => x.id === 'QC-SGN-002');
  const area = r.check.params.measures.find((m) => m.key === 'area');
  assert.equal(area.minRatio, 2);
  assert.deepEqual(r.check.params.required, ['area']);
});

test('the repealed C-11, r. 11 regulation is not cited as a current legal basis', () => {
  for (const r of rules.rules) {
    for (const b of r.legalBasis) assert.notEqual(b.source, 'reg-predominance-repealed', r.id);
  }
});

test('open questions are all listed', () => {
  assert.deepEqual(rules.openQuestions.map((q) => q.id), ['OQ-1', 'OQ-2', 'OQ-3', 'OQ-4']);
});

test('validator catches common mistakes', () => {
  const broken = structuredClone(rules);
  broken.rules.push({ ...broken.rules[0] }); // duplicate id
  broken.rules[1].messages = {}; // missing templates
  broken.rules[2].legalBasis = [{ source: 'nope', pinpoint: 's. 1' }];
  const errors = validateRuleset(broken, termLists);
  assert.ok(errors.some((e) => e.includes('duplicate id')));
  assert.ok(errors.some((e) => e.includes('no message for')));
  assert.ok(errors.some((e) => e.includes('unknown source nope')));
});

test('package version and engine are independent of ruleset version', () => {
  const pkg = readJson('package.json');
  assert.match(pkg.version, /^\d+\.\d+\.\d+$/);
  assert.match(rules.version, /^\d+\.\d+\.\d+$/);
});
