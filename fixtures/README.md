# Fixtures

Each fixture is one example input with the outcomes a reviewer expects. `npm test` runs all of them.

- `synthetic/`: 19 made-up examples, one or more per rule, used to test the engine. **Not reviewed** and not evidence that the rules are right.
- `real/`: the launch target is **30 to 50 real examples** (labels, product pages, signs, ads, documents), each reviewed by a French-speaking reviewer. Empty for now.

## Format

```json
{
  "id": "REAL-LBL-001",
  "title": "Short description",
  "provenance": "real",
  "source": "Where it came from (anonymized), and whether permission was given",
  "review": {
    "reviewed": true,
    "reviewer": "Reviewer name or initials",
    "date": "2027-01-15",
    "notes": "Why the expected outcomes are what they are"
  },
  "input": {
    "context": "product-label",
    "text": "Exact text, one inscription per line",
    "trademarks": ["Brand"],
    "exception": "export-only",
    "measurements": { "area": { "fr": 2, "other": 1 }, "charHeight": { "fr": 8, "other": 4 } },
    "sign": { "visibleFromOutside": true, "areaM2": 3, "visibleFromHighway": false, "onPremises": true }
  },
  "expected": {
    "overall": "flag",
    "rules": { "QC-LBL-001": "pass", "QC-LBL-002": "flag" }
  }
}
```

Only `context` and `text` are required in `input`. Only the rules listed in `expected.rules` are compared, so record what the reviewer actually decided and leave out the rest. The test refuses a `real` fixture without `reviewed: true`, a reviewer and a date.

## Adding real examples

1. Collect the text with the owner's permission, or from public material. Remove personal information.
2. Transcribe the text exactly, one inscription per line. For signs, record measurements where you can.
3. The reviewer decides the expected outcome per rule, without running the checker first.
4. Run `npm test`. A failing fixture means the checker and the reviewer disagree. Decide which one is wrong: fix the rule (and bump the rules version), or record why the reviewer's call stands in `review.notes`.
5. Aim for a spread: every context, every rule, clear passes and clear failures, and hard cases (trademarks, exceptions, near-threshold signs).
