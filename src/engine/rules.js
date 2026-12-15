// Validation for the rules library. Used by the tests and, at start-up, by
// the app, so a broken rules file fails loudly instead of giving wrong
// answers.

import { CHECKS } from './checks.js';

const OUTCOMES = new Set(['pass', 'flag', 'needs-review', 'not-applicable']);
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const SEMVER = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;

/**
 * Return a list of problems with a ruleset (empty if valid).
 * @param {object} ruleset
 * @param {Record<string, object>} [termLists]
 */
export function validateRuleset(ruleset, termLists = {}) {
  const errors = [];
  const err = (m) => errors.push(m);

  if (ruleset?.schemaVersion !== 1) err('schemaVersion must be 1');
  if (!SEMVER.test(ruleset?.version || '')) err('version must be semver (for example 0.1.0)');
  if (!ISO_DATE.test(ruleset?.lastReviewed || '')) err('lastReviewed must be YYYY-MM-DD');
  if (!ruleset?.disclaimer) err('disclaimer is required');

  const sources = ruleset?.sources || {};
  for (const [id, s] of Object.entries(sources)) {
    if (!s.title) err(`source ${id}: title is required`);
    if (!/^https:\/\//.test(s.url || '')) err(`source ${id}: url must be https`);
  }

  const contexts = new Map((ruleset?.contexts || []).map((c) => [c.id, c]));
  if (!contexts.size) err('at least one context is required');
  for (const c of contexts.values()) {
    if (!c.label) err(`context ${c.id}: label is required`);
    for (const e of c.exceptions || []) {
      if (!e.id || !e.label || !e.conditions) err(`context ${c.id}: exception needs id, label and conditions`);
    }
  }

  const oqIds = new Set((ruleset?.openQuestions || []).map((q) => q.id));
  const seen = new Set();
  const usedContexts = new Set();

  for (const rule of ruleset?.rules || []) {
    const where = `rule ${rule.id || '(no id)'}`;
    if (!/^QC-[A-Z]+-\d{3}$/.test(rule.id || '')) err(`${where}: id must look like QC-ABC-001`);
    if (seen.has(rule.id)) err(`${where}: duplicate id`);
    seen.add(rule.id);
    if (!rule.title) err(`${where}: title is required`);
    if (!rule.summary) err(`${where}: summary is required`);

    if (!Array.isArray(rule.contexts) || !rule.contexts.length) err(`${where}: contexts is required`);
    for (const c of rule.contexts || []) {
      if (!contexts.has(c)) err(`${where}: unknown context ${c}`);
      usedContexts.add(c);
    }

    if (!rule.legalBasis?.length) err(`${where}: legalBasis is required`);
    for (const b of rule.legalBasis || []) {
      if (!sources[b.source]) err(`${where}: unknown source ${b.source}`);
      if (!b.pinpoint) err(`${where}: legalBasis needs a pinpoint`);
    }
    for (const s of rule.secondarySources || []) {
      if (!sources[s]) err(`${where}: unknown secondary source ${s}`);
    }

    const v = rule.verification || {};
    if (!v.status) err(`${where}: verification.status is required`);
    if (!ISO_DATE.test(v.lastChecked || '')) err(`${where}: verification.lastChecked must be YYYY-MM-DD`);
    if (!v.note) err(`${where}: verification.note is required`);
    for (const q of rule.openQuestions || []) {
      if (!oqIds.has(q)) err(`${where}: unknown open question ${q}`);
    }

    const check = CHECKS[rule.check?.type];
    if (!check) {
      err(`${where}: unknown check type ${rule.check?.type}`);
      continue;
    }
    if (rule.check.type === 'term-pairs' && !termLists[rule.check.params?.termList]) {
      err(`${where}: term list ${rule.check.params?.termList} not loaded`);
    }
    const messages = rule.messages || {};
    for (const c of rule.contexts || []) {
      const ctxDef = contexts.get(c) || {};
      for (const key of check.emits(rule.check.params || {}, ctxDef)) {
        if (!OUTCOMES.has(key.split('.')[0])) err(`${where}: check emits unknown outcome ${key}`);
        if (!messages[key]) err(`${where}: no message for "${key}" (context ${c})`);
      }
    }
    for (const key of Object.keys(messages)) {
      if (!OUTCOMES.has(key.split('.')[0])) err(`${where}: message key "${key}" has unknown outcome`);
    }
  }

  for (const c of contexts.keys()) {
    if (!usedContexts.has(c)) err(`context ${c} has no rules`);
  }
  return errors;
}

/** Validate a term list (see rules/label-terms.json). */
export function validateTermList(list) {
  const errors = [];
  if (!SEMVER.test(list?.version || '')) errors.push('term list version must be semver');
  const ids = new Set();
  for (const t of list?.terms || []) {
    if (ids.has(t.id)) errors.push(`term ${t.id}: duplicate id`);
    ids.add(t.id);
    if (!t.en?.length || !t.fr?.length) errors.push(`term ${t.id}: needs en and fr forms`);
    const en = new Set((t.en || []).map((s) => s.toLowerCase()));
    for (const f of t.fr || []) {
      if (en.has(f.toLowerCase())) errors.push(`term ${t.id}: French form "${f}" is the same as an English form`);
    }
  }
  return errors;
}
