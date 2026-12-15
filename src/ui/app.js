// Browser UI. All checking happens in src/engine; this file only reads the
// form, calls analyze() and renders the report. User text is only ever put
// into the page with textContent, never as HTML.

import rules from '../../rules/quebec-rules.json' with { type: 'json' };
import labelTerms from '../../rules/label-terms.json' with { type: 'json' };
import { analyze, validateRuleset, OUTCOME_LABELS } from '../engine/index.js';
import { languageName } from '../engine/language.js';

const termLists = { 'label-terms': labelTerms };
const MAX_FILE_BYTES = 2 * 1024 * 1024;

const MEASURE_LABELS = {
  area: 'Space taken by the text',
  charHeight: 'Character height',
};

const EXAMPLES = {
  'product-label': {
    text: [
      'Maple Hill Cookies™',
      'Biscuits à l\'érable',
      'Ingredients: flour, butter, maple syrup, sugar, eggs',
      'Ingrédients : farine, beurre, sirop d\'érable, sucre',
      'Contains: wheat, eggs, milk',
      'Contient : blé, lait',
      'Keep refrigerated',
      'Net weight 250 g / Poids net 250 g',
    ].join('\n'),
  },
  website: {
    text: [
      '<html lang="en"><head><title>Shop</title>',
      '<link rel="alternate" hreflang="fr-ca" href="https://example.com/fr/"></head><body>',
      '<nav><a href="/fr/">Français</a></nav>',
      '<h1>Handmade maple treats</h1>',
      '<p>Our small-batch cookies are baked fresh every day in our family kitchen.</p>',
      '<p>Free shipping on orders over $50. Use promo code MAPLE10 for 10% off.</p>',
      '<h2>Nos produits</h2><p>Nos biscuits sont cuits chaque jour.</p>',
      '</body></html>',
    ].join('\n'),
  },
  'sign-ad': {
    text: ['GRANDE VENTE', 'BIG SALE', 'Jusqu\'à 30 % de rabais', 'Up to 30% off', 'Ouvert 7 jours', 'Open 7 days'].join('\n'),
    measurements: { area: { fr: 120, other: 80 }, charHeight: { fr: 10, other: 6 } },
  },
  document: {
    text: [
      'Warranty',
      'This product is covered by a 2-year limited warranty from the date of purchase.',
      'To make a claim, contact us with your receipt.',
      'Extended warranty: add 3 years for $19.99.',
      'Garantie',
      'Ce produit est couvert par une garantie limitée de 2 ans à partir de la date d\'achat.',
    ].join('\n'),
  },
};

const $ = (id) => document.getElementById(id);

/** Create an element. Children may be strings (always inserted as text). */
function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else node.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    node.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return node;
}

function link(href, text) {
  return el('a', { href, target: '_blank', rel: 'noopener noreferrer' }, text);
}

// --- State -----------------------------------------------------------------

const state = {
  context: rules.contexts[0].id,
  format: 'auto',
  lastReport: null,
};

function currentContext() {
  return rules.contexts.find((c) => c.id === state.context);
}

// --- Setup -----------------------------------------------------------------

function renderHeader() {
  $('ruleset-badge').replaceChildren(
    el('span', { class: 'mono' }, `Rules v${rules.version}`),
    ' · reviewed ',
    el('time', { datetime: rules.lastReviewed }, rules.lastReviewed),
  );
  $('draft-banner').textContent =
    rules.status.startsWith('draft')
      ? 'Draft rules: not yet reviewed by counsel. Use the results to find problems early, not to confirm compliance.'
      : '';
  $('draft-banner').hidden = !rules.status.startsWith('draft');
  $('footer-disclaimer').textContent = rules.disclaimer;
}

function renderContextOptions() {
  const wrap = $('context-options');
  wrap.replaceChildren(
    ...rules.contexts.map((c) => {
      const id = `ctx-${c.id}`;
      return el(
        'label',
        { class: 'context-option', for: id },
        el('input', { type: 'radio', name: 'context', id, value: c.id, checked: c.id === state.context }),
        el('span', { class: 'context-label' }, c.label),
      );
    }),
  );
  wrap.addEventListener('change', (e) => {
    if (e.target.name === 'context') {
      state.context = e.target.value;
      syncContextDetails();
    }
  });
}

function syncContextDetails() {
  const ctx = currentContext();
  $('context-description').textContent = ctx.description;
  for (const node of document.querySelectorAll('[data-input]')) {
    node.hidden = !ctx.inputs.includes(node.dataset.input);
  }

  const select = $('exception');
  select.replaceChildren(
    el('option', { value: '' }, 'None'),
    ...(ctx.exceptions || []).map((e) => el('option', { value: e.id }, e.label)),
  );
  $('exception-conditions').textContent = '';

  const rows = $('measure-rows');
  rows.replaceChildren(
    ...(ctx.measurementFields || []).map((key) =>
      el(
        'tr',
        {},
        el('th', { scope: 'row' }, MEASURE_LABELS[key] || key),
        el('td', {}, numberInput(`m-${key}-fr`, `${MEASURE_LABELS[key]}, French`)),
        el('td', {}, numberInput(`m-${key}-other`, `${MEASURE_LABELS[key]}, other language`)),
      ),
    ),
  );
  $('measure-hint').textContent =
    ctx.id === 'sign-ad'
      ? 'French must take at least twice the space of the other language in the same visual field. Use the same unit in both columns. Leave out hours, phone numbers, addresses, numbers and percentages.'
      : 'French must not be smaller or less visible than the other language. Use the same unit in both columns.';
  $('details').hidden = !ctx.inputs.length;
}

function numberInput(id, label) {
  return el('input', { type: 'number', id, min: '0', step: 'any', inputmode: 'decimal', 'aria-label': label });
}

// --- Reading the form ------------------------------------------------------

function readNumber(id) {
  const node = $(id);
  if (!node || node.value === '') return undefined;
  const n = Number(node.value);
  return Number.isFinite(n) ? n : undefined;
}

function readInput() {
  const ctx = currentContext();
  const input = {
    context: ctx.id,
    text: $('text-input').value,
    format: state.format,
  };
  if (ctx.inputs.includes('trademarks')) input.trademarks = $('trademarks').value;
  if (ctx.inputs.includes('exception')) input.exception = $('exception').value || undefined;
  if (ctx.inputs.includes('measurements')) {
    input.measurements = {};
    for (const key of ctx.measurementFields || []) {
      const fr = readNumber(`m-${key}-fr`);
      const other = readNumber(`m-${key}-other`);
      if (fr !== undefined && other !== undefined) input.measurements[key] = { fr, other };
    }
  }
  if (ctx.inputs.includes('sign')) {
    input.sign = {
      visibleFromOutside: $('sign-outside').checked,
      visibleFromHighway: $('sign-highway').checked,
      onPremises: $('sign-premises').checked,
      areaM2: readNumber('sign-area'),
    };
  }
  return input;
}

// --- Rendering results -----------------------------------------------------

const OVERALL_TEXT = {
  flag: ['Problems found', 'At least one rule flagged a likely problem.'],
  'needs-review': ['Needs human review', 'No clear problems, but some results need a person to decide.'],
  pass: ['No problems found by this pre-check', 'This is not a confirmation of compliance.'],
};

function badge(outcome) {
  return el('span', { class: `badge ${outcome}` }, OUTCOME_LABELS[outcome]);
}

function renderResultCard(r) {
  const meta = el(
    'p',
    { class: 'result-meta' },
    'Source: ',
    link(r.sourceUrl, r.sourceLabel),
    ...r.legalBasis.slice(1).flatMap((b) => [' · ', link(b.url, b.label)]),
    ' · Rule last checked ',
    el('time', { datetime: r.lastChecked }, r.lastChecked),
    ' · ',
    el('span', { class: 'status' }, `Draft: ${r.verificationStatus.replace(/-/g, ' ')}`),
  );

  const more = el(
    'details',
    { class: 'result-more' },
    el('summary', {}, 'About this rule'),
    el('p', {}, r.summary),
    el('p', { class: 'note' }, el('strong', {}, 'Verification note: '), r.verificationNote),
    r.secondarySources.length
      ? el(
          'p',
          { class: 'note' },
          el('strong', {}, 'Secondary sources: '),
          ...r.secondarySources.flatMap((s, i) => [i ? ' · ' : '', link(s.url, s.title)]),
        )
      : null,
    r.openQuestions.length
      ? el('p', { class: 'note' }, el('strong', {}, 'Open questions: '), r.openQuestions.join(', '))
      : null,
  );

  return el(
    'article',
    { class: `result ${r.outcome}` },
    el(
      'header',
      { class: 'result-head' },
      badge(r.outcome),
      el('code', { class: 'rule-id' }, r.ruleId),
      el('h3', {}, r.title),
    ),
    el('p', { class: 'reason' }, r.reason),
    r.evidence.length
      ? el('ul', { class: 'evidence' }, ...r.evidence.map((e) => el('li', {}, e)))
      : null,
    meta,
    more,
  );
}

function renderLanguageBreakdown(report) {
  const { frenchLetters, otherLetters, neutralLetters, otherLanguages } = report.stats;
  const total = frenchLetters + otherLetters + neutralLetters || 1;
  const pct = (n) => `${Math.round((n / total) * 100)}%`;
  const others = Object.entries(otherLanguages).map(([k, v]) => `${languageName(k)} ${v}`).join(', ');

  const bar = el(
    'div',
    { class: 'lang-bar', role: 'img', 'aria-label': `French ${frenchLetters} letters, other languages ${otherLetters}, no language ${neutralLetters}` },
    el('span', { class: 'seg fr', style: null }),
    el('span', { class: 'seg other' }),
    el('span', { class: 'seg neutral' }),
  );
  // Widths are set through the CSSOM so the page keeps a strict style-src CSP.
  bar.children[0].style.width = pct(frenchLetters);
  bar.children[1].style.width = pct(otherLetters);
  bar.children[2].style.width = pct(neutralLetters);

  const tag = (s) => {
    const code = s.lang === 'other' ? s.otherKind || 'other' : s.lang;
    const label = { fr: 'FR', en: 'EN', mixed: 'Mixed', neutral: 'None' }[code] || languageName(code);
    return el('span', { class: `lang-tag ${s.lang}` }, label);
  };

  return el(
    'details',
    { class: 'breakdown' },
    el('summary', {}, `Language breakdown: ${frenchLetters} French letters, ${otherLetters} other-language letters`),
    bar,
    el(
      'p',
      { class: 'hint' },
      `French ${frenchLetters} · Other ${otherLetters}${others ? ` (${others})` : ''} · No language ${neutralLetters}. Letters only; numbers and symbols are not counted. Language detection is approximate.`,
    ),
    el(
      'ol',
      { class: 'segments' },
      ...report.segments.map((s) => el('li', {}, tag(s), el('span', { class: 'seg-text' }, s.text))),
    ),
  );
}

function renderReport(report) {
  const [title, subtitle] = OVERALL_TEXT[report.summary.overall];
  const { counts } = report.summary;
  const main = report.results.filter((r) => r.outcome !== 'not-applicable');
  const na = report.results.filter((r) => r.outcome === 'not-applicable');

  const actions = el(
    'div',
    { class: 'report-actions' },
    el('button', { type: 'button', class: 'button ghost', id: 'print-report' }, 'Print or save as PDF'),
    el('button', { type: 'button', class: 'button ghost', id: 'download-report' }, 'Download report (JSON)'),
  );

  $('results').replaceChildren(
    el(
      'div',
      { class: `overall ${report.summary.overall}` },
      el('h2', {}, title),
      el('p', {}, subtitle),
      el(
        'p',
        { class: 'counts' },
        ...['flag', 'needs-review', 'pass'].map((o) => el('span', { class: `count ${o}` }, `${counts[o]} ${OUTCOME_LABELS[o].toLowerCase()}`)),
      ),
      el(
        'p',
        { class: 'run-meta' },
        `${report.context.label} · rules v${report.ruleset.version} (${report.ruleset.status.replace(/-/g, ' ')}) · checked ${new Date().toLocaleString('en-CA')}`,
      ),
    ),
    report.notices.length ? el('ul', { class: 'notices' }, ...report.notices.map((n) => el('li', {}, n))) : null,
    el('div', { class: 'result-list' }, ...main.map(renderResultCard)),
    na.length
      ? el(
          'details',
          { class: 'na-list' },
          el('summary', {}, `${na.length} rule${na.length > 1 ? 's' : ''} did not apply`),
          el(
            'ul',
            {},
            ...na.map((r) => el('li', {}, el('code', { class: 'rule-id' }, r.ruleId), ' ', r.title)),
          ),
        )
      : null,
    renderLanguageBreakdown(report),
    actions,
    el('p', { class: 'disclaimer' }, report.ruleset.disclaimer),
  );

  $('print-report').addEventListener('click', () => window.print());
  $('download-report').addEventListener('click', () => downloadReport(report));
}

function downloadReport(report) {
  const blob = new Blob([JSON.stringify({ generatedAt: new Date().toISOString(), ...report }, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = el('a', { href: url, download: `quebec-french-precheck-${report.context.id}.json` });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function renderError(message) {
  $('form-error').textContent = message;
}

// --- Events ----------------------------------------------------------------

function onSubmit(e) {
  e.preventDefault();
  renderError('');
  const input = readInput();
  if (!input.text.trim()) {
    renderError('Paste some text or upload a file first.');
    $('text-input').focus();
    return;
  }
  try {
    const report = analyze(input, rules, { termLists });
    state.lastReport = report;
    renderReport(report);
    if (window.matchMedia('(max-width: 999px)').matches) $('results').scrollIntoView({ behavior: 'smooth' });
  } catch (err) {
    renderError(err.message || String(err));
  }
}

async function onFile(e) {
  const file = e.target.files?.[0];
  if (!file) return;
  renderError('');
  if (file.size > MAX_FILE_BYTES) {
    renderError('That file is larger than 2 MB. Paste the relevant text instead.');
    e.target.value = '';
    return;
  }
  if (!/\.(txt|md|csv|html?)$/i.test(file.name) && !/^text\//.test(file.type)) {
    renderError('Only text and HTML files can be read in this version (.txt, .md, .csv, .html). For PDF, Word or images, copy the text and paste it.');
    e.target.value = '';
    return;
  }
  const text = await file.text();
  $('text-input').value = text;
  state.format = /\.html?$/i.test(file.name) || file.type === 'text/html' ? 'html' : 'auto';
  $('file-name').textContent = `${file.name} loaded${state.format === 'html' ? ' (HTML)' : ''}`;
  e.target.value = '';
}

function onExample() {
  const ex = EXAMPLES[state.context];
  $('text-input').value = ex.text;
  state.format = 'auto';
  $('file-name').textContent = 'Example loaded (made-up text)';
  if (ex.measurements) {
    for (const [key, v] of Object.entries(ex.measurements)) {
      const fr = $(`m-${key}-fr`);
      const other = $(`m-${key}-other`);
      if (fr && other) {
        fr.value = v.fr;
        other.value = v.other;
      }
    }
  }
}

function onReset() {
  // Let the browser clear the fields first, then restore the context.
  setTimeout(() => {
    state.format = 'auto';
    $('file-name').textContent = '';
    renderError('');
    const radio = document.querySelector(`input[name="context"][value="${state.context}"]`);
    if (radio) radio.checked = true;
    syncContextDetails();
  });
}

function init() {
  const problems = validateRuleset(rules, termLists);
  if (problems.length) {
    document.body.prepend(el('p', { class: 'fatal', role: 'alert' }, `The rules file is invalid: ${problems[0]}`));
    console.error(problems);
    return;
  }
  renderHeader();
  renderContextOptions();
  syncContextDetails();
  $('check-form').addEventListener('submit', onSubmit);
  $('check-form').addEventListener('reset', onReset);
  $('file-input').addEventListener('change', onFile);
  $('load-example').addEventListener('click', onExample);
  $('text-input').addEventListener('input', () => {
    if (state.format === 'html' && !$('text-input').value.trim()) state.format = 'auto';
  });
  $('exception').addEventListener('change', (e) => {
    const ex = (currentContext().exceptions || []).find((x) => x.id === e.target.value);
    $('exception-conditions').textContent = ex ? `Conditions: ${ex.conditions}` : '';
  });
}

init();
