# Québec French pre-check

A browser-only checker for Québec French-language requirements under the *Charter of the French language*. Paste text or upload a file, choose what it is (product label, website page, sign or ad, document), and get **pass**, **flag** or **needs review** results. Each result shows its rule ID, the reason, a source link and the date the rule was last checked.

**It is a pre-check, not a compliance guarantee.** The rules are drafts that counsel has not reviewed yet.

## Status

| Item | State |
|---|---|
| Engine and UI | Working: 4 contexts, 21 rules, single-file build |
| Rules (`rules/quebec-rules.json` v0.1.0) | Draft. Checked against secondary sources only. **Needs counsel sign-off** |
| Open questions | Researched; see [docs/open-questions.md](docs/open-questions.md) |
| Term list (`rules/label-terms.json`) | Self-authored placeholder. Needs a French-speaking reviewer |
| Fixtures | 19 synthetic. **Target: 30 to 50 real, reviewed examples** |
| Interface language | English only. Must be offered in French before selling in Québec |

## Quick start

Requires Node 20 or later.

```bash
npm install
```

```bash
npm start
```

Then open http://127.0.0.1:5173/. Other commands:

```bash
npm test
```

```bash
npm run build
```

`npm run build` writes `dist/index.html`, one self-contained file that works when opened straight from disk or uploaded to any static host.

## How it works

1. **Context.** The user picks what they are checking. Each context runs its own rules.
2. **Text.** Pasted text, or a `.txt`, `.md`, `.csv` or `.html` file. For HTML, the visible text and image alt text are extracted, and `hreflang` links or "Français" links count as a sign that a French version exists.
3. **Segments.** The text is split into lines, and side-by-side pairs ("Ingredients / Ingrédients") are split again. Each segment is tagged French, English, another language, or no language (brand names, numbers). Trademarks are left out of the counts.
4. **Rules.** Each rule names a check type and its parameters in the JSON file. The JavaScript only decides the outcome. All wording shown to users comes from the rules file, so counsel can review it in one place.

### Rules in v0.1.0

| Context | Rule | What it checks | Can produce |
|---|---|---|---|
| Product label | QC-LBL-001 | French is present (s. 51) | flag, review if an exception is claimed |
| | QC-LBL-002 | Other-language text is not much longer than the French (ratio over 1.25) | flag |
| | QC-LBL-003 | French not less prominent (character height or area, if measured) | flag, review |
| | QC-LBL-004 | Trademarks, and descriptive words inside them (s. 51.1) | review only |
| | QC-LBL-005 | A claimed exception, with its conditions | review only |
| Label and document | QC-TERM-001 | Common label terms have a French counterpart | flag |
| Website | QC-WEB-001 | French content present, or a linked French version (s. 52) | flag, review |
| | QC-WEB-002 | French content as complete (ratio over 1.15) | flag |
| | QC-WEB-003 | Offers, prices and percentages also in French | flag |
| | QC-WEB-004 | Trademarks | review only |
| Website and document | QC-WEB-005 | Online terms or contracts: French first (s. 55) | review only |
| Sign or ad | QC-SGN-001 | French is present (s. 58) | flag |
| | QC-SGN-002 | **Markedly predominant: French takes at least 2× the space** | flag, review |
| | QC-SGN-003 | Trademark on a sign visible from outside (s. 58.1) | review only |
| | QC-SGN-004 | Billboard of 16 m² or more visible from a public road | review only |
| | QC-SGN-005 | Offers and prices also in French | flag |
| | QC-SGN-006 | A claimed exception | review only |
| Document | QC-DOC-001 | French is present (ss. 51, 52, 57) | flag |
| | QC-DOC-002 | French as complete (ratio over 1.15) | flag |
| | QC-DOC-003 | Offers and prices also in French | flag |
| | QC-DOC-004 | Trademarks | review only |

Trademark rules never produce a flag, only "needs review".

### What it cannot do

- **Read images, PDFs or Word files.** Labels are often images. v1 reads text only; copy the text out first.
- **See size, position or colour.** Prominence and the 2:1 sign test need measurements. Without them the result is "needs review".
- **Prove that each inscription is translated.** It compares amounts of text, known term pairs, offers and figures. A complete-looking label can still be missing a line.
- **Judge French quality.** It checks that French is there, not that it is correct.
- **Detect languages perfectly.** Detection uses word lists tuned for French and English commercial text. Very short lines and brand-like words count as "no language". The language breakdown under the results shows how each line was read.
- **Check federal labelling rules** (CFIA bilingual food labels). Those are separate.

## Privacy

Everything runs in the browser. No accounts, no analytics, no storage. The text is never sent anywhere. The page's Content Security Policy blocks third-party requests, and the built file blocks all network requests (`connect-src 'none'`). "Download report" and "Print" only act when the user clicks them.

## The rules library

`rules/quebec-rules.json` is versioned on its own, separate from the app.

- `sources`: every legal and secondary source, with URL and kind (primary, secondary, regulator, dataset).
- `contexts`: the four contexts, which inputs each shows, and their exceptions with conditions.
- `rules`: one entry per rule: `id`, `contexts`, plain-language `summary`, `legalBasis` (source and pinpoint), `check` (type and parameters), `messages` (one template per possible outcome), `verification` (status, `lastChecked`, what it was checked against, note) and `openQuestions`.
- `openQuestions`: OQ-1 to OQ-4, with current findings.

**Versioning.** Patch for wording or source fixes, minor for a new rule or changed threshold, major for a schema change. Add a `changelog` entry and update `lastChecked` on every rule you re-verify. `validateRuleset()` runs in the tests and when the app starts, so a malformed file fails loudly.

**Changing a rule.** Edit the JSON, run `npm test`, and check the fixtures that cover it. A new check type needs code in `src/engine/checks.js`, including its `emits` list, so the validator can confirm that every outcome has a message.

## Reusing the engine

`src/engine/` has no DOM, network or storage access, so it can run as the bilingual check inside another app (for example the cottage-food labelling app):

```js
import { analyze } from './src/engine/index.js';
import rules from './rules/quebec-rules.json' with { type: 'json' };
import terms from './rules/label-terms.json' with { type: 'json' };

const report = analyze(
  { context: 'product-label', text, trademarks: ['Maple Hill'] },
  rules,
  { termLists: { 'label-terms': terms } },
);
// report.summary.overall: 'flag' | 'needs-review' | 'pass'
// report.results: [{ ruleId, outcome, reason, sourceUrl, lastChecked, ... }]
```

## Before launch

- [ ] Counsel reviews every rule, message and source, and the answers in `docs/open-questions.md`. Then set `verification.status` and `status`, and update the test that guards them.
- [ ] Confirm the regulation text on LégisQuébec, in particular section numbers, the character-size question and the billboard rule.
- [ ] French-speaking reviewer checks `rules/label-terms.json`.
- [ ] Collect 30 to 50 real examples in `fixtures/real/`, reviewed (see `fixtures/README.md`), and tune the ratio thresholds.
- [ ] Offer the interface, website and terms of the product in French.
- [ ] Keep the disclaimer: pre-check, no compliance guarantee.
- [ ] Decide on OQLF terminology: request a commercial licence, use TERMIUM Plus, or keep the self-authored list.

## Project layout

```
index.html              App shell (dev). npm run build inlines everything into dist/index.html
src/engine/             Pure checker: index.js (analyze), checks.js, segment.js,
                        language.js, html.js, extract.js, rules.js (validation), text.js
src/ui/                 app.js (form and results), styles.css
rules/                  quebec-rules.json, label-terms.json
fixtures/               synthetic/ (19 seed examples), real/ (to collect), README.md
docs/open-questions.md  Research notes for counsel on OQ-1 to OQ-4
scripts/                serve.js (dev server), build.js (single-file build)
test/                   node:test suites: rules, language, engine, fixtures
```
