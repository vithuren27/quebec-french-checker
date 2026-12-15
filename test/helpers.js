import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));

export const rules = readJson('rules/quebec-rules.json');
export const labelTerms = readJson('rules/label-terms.json');
export const termLists = { 'label-terms': labelTerms };

/** Every fixture file under fixtures/, with its path. */
export function loadFixtures() {
  const out = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.json')) out.push({ file: path.relative(root, full), fixture: JSON.parse(fs.readFileSync(full, 'utf8')) });
    }
  };
  walk(path.join(root, 'fixtures'));
  return out.sort((a, b) => a.file.localeCompare(b.file));
}
