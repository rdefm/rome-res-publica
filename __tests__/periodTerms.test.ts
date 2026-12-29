import * as fs from 'fs';
import * as path from 'path';
import * as ts from 'typescript';
import { GLOSSARY_TERMS } from '../src/data/glossaryTerms';
import { ALLIANCES, MONEY } from '../src/data/terms';

const BANNED = [
  /\bdenari(i|us)\b|\boptimates?\b|\bpopular(es|is)\b/i,
  // the old money name; lowercase "gold" is the metal or an effect key
  /\bGold\b/,
];

// Internal identifiers that live in string literals and are never shown.
const INTERNAL = [
  /^(denarii|gold|optimates|populares)$/,
  /^ALL_(OPTIMATES|POPULARES)_LEADERS$/,
  /^denarii-dole$/,
  /\.png$/,
  // effect strings, e.g. 'denarii-20|fides+4'
  /^[a-z][\w-]*[+-]\d+(\|.*)?$/i,
];

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    return /\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

/** Every string literal, template chunk and JSX text in a file. */
function textIn(file: string): string[] {
  const found: string[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isStringLiteralLike(node) || ts.isJsxText(node) || ts.isTemplateHead(node)
      || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) {
      found.push(node.text.trim());
    }
    ts.forEachChild(node, visit);
  };
  visit(ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true));
  return found;
}

describe('period terms', () => {
  test('no player-facing text says denarius, Optimates, Populares or gold', () => {
    const offenders = sourceFiles(path.join(__dirname, '..', 'src')).flatMap((file) =>
      textIn(file)
        .filter((text) => BANNED.some((re) => re.test(text)) && !INTERNAL.some((re) => re.test(text)))
        .map((text) => `${path.basename(file)}: ${text}`),
    );
    expect(offenders).toEqual([]);
  });

  test('the glossary covers asses and family alliances', () => {
    const byId = (id: string) => GLOSSARY_TERMS.find((t) => t.id === id);
    expect(byId('asses')?.term).toBe(MONEY.title);
    expect(byId('family-alliances')?.definition).toContain(ALLIANCES.optimates);
    expect(byId('family-alliances')?.definition).toContain(ALLIANCES.populares);
  });
});
