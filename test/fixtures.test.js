// Runs every fixture under fixtures/ and compares outcomes.
// Only the rules listed in a fixture's "expected.rules" are compared, so a
// fixture states what a reviewer actually decided and nothing more.

import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze } from '../src/engine/index.js';
import { rules, termLists, loadFixtures } from './helpers.js';

const fixtures = loadFixtures();
const OUTCOMES = ['pass', 'flag', 'needs-review', 'not-applicable'];

test('fixtures exist', () => {
  assert.ok(fixtures.length > 0);
});

for (const { file, fixture } of fixtures) {
  test(`${fixture.id}: ${fixture.title}`, () => {
    assert.ok(['synthetic', 'real'].includes(fixture.provenance), `${file}: provenance must be synthetic or real`);
    if (fixture.provenance === 'real') {
      assert.ok(fixture.review?.reviewed, `${file}: real fixtures must be reviewed before they are added`);
      assert.ok(fixture.review?.reviewer && fixture.review?.date, `${file}: reviewer and date are required`);
    }
    const report = analyze(fixture.input, rules, { termLists });
    if (fixture.expected.overall) {
      assert.equal(report.summary.overall, fixture.expected.overall, `${file}: overall`);
    }
    for (const [ruleId, want] of Object.entries(fixture.expected.rules || {})) {
      assert.ok(OUTCOMES.includes(want), `${file}: bad expected outcome ${want}`);
      const got = report.results.find((r) => r.ruleId === ruleId);
      assert.ok(got, `${file}: rule ${ruleId} did not run for context ${fixture.input.context}`);
      assert.equal(got.outcome, want, `${file}: ${ruleId} — ${got.reason}`);
    }
  });
}
