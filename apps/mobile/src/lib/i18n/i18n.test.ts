import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import { afterEach, describe, expect, it } from 'vitest';

import { getRecyclingGuide, RECYCLING_GUIDES } from '../guidance/recyclingGuides';
import { applyLanguage, tr } from './index';
import { MS } from './ms';

const SRC = join(__dirname, '..', '..');

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name);
    if (e.isDirectory()) return sources(path);
    return /\.tsx?$/.test(e.name) && !/\.test\./.test(e.name) ? [path] : [];
  });
}

/** Every literal text passed to tr() or msg() anywhere in the app. */
function usedTexts(): string[] {
  const found: string[] = [];
  for (const file of sources(SRC)) {
    const tree = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
    const visit = (node: ts.Node) => {
      if (ts.isCallExpression(node) && ['tr', 'msg'].includes(node.expression.getText(tree))) {
        const collect = (a: ts.Node) => {
          if (ts.isStringLiteral(a) || ts.isNoSubstitutionTemplateLiteral(a)) found.push(a.text);
          else if (ts.isConditionalExpression(a)) { collect(a.whenTrue); collect(a.whenFalse); }
          else if (ts.isCallExpression(a)) visit(a);
        };
        if (node.arguments[0]) collect(node.arguments[0]);
      }
      ts.forEachChild(node, visit);
    };
    visit(tree);
  }
  return found;
}

const placeholders = (s: string) => [...s.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort();

afterEach(() => applyLanguage('en'));

describe('translations', () => {
  it('has a Malay text for everything the app translates', () => {
    const used = usedTexts();
    expect(used.length).toBeGreaterThan(300);
    expect([...new Set(used)].filter((t) => !(t in MS))).toEqual([]);
  });

  it('keeps the same placeholders in both languages', () => {
    const wrong = Object.entries(MS).filter(([en, ms]) => placeholders(en).join() !== placeholders(ms).join());
    expect(wrong).toEqual([]);
  });

  it('covers every preparation guide text', () => {
    const texts = Object.values(RECYCLING_GUIDES).flatMap((g) => [g.displayName, g.shortName, g.includes, g.category, g.quickSummary, g.importantNote, ...g.steps.flatMap((s) => [s.title, s.detail])]);
    expect(texts.filter((t) => !(t in MS))).toEqual([]);
  });

  it('translates, fills in values and falls back to English', () => {
    expect(tr('Today at {time}', { time: '9:00' })).toBe('Today at 9:00');
    applyLanguage('ms');
    expect(tr('Today at {time}', { time: '9:00' })).toBe('Hari ini, 9:00');
    expect(tr('Not in the dictionary')).toBe('Not in the dictionary');
    expect(getRecyclingGuide('plastic').steps[0].title).toBe('Kosongkan');
  });
});
