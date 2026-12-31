import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const here = dirname(fileURLToPath(import.meta.url));
const path70Css = readFileSync(join(here, 'path70.css'), 'utf8');
const fault100Css = readFileSync(join(here, 'fault100.css'), 'utf8');

describe('v71 CSS cascade isolation between Path70 and nested Fault100', () => {
  it('wraps generic Path70 descendant rules in :where() and bans !important', () => {
    expect(path70Css).toContain(':where(.hw70 :is(');
    expect(path70Css).toContain(':where(.hw70 button)');
    expect(path70Css).toContain(':where(.hw70 input:not([type=checkbox]), .hw70 textarea, .hw70 select)');
    expect(path70Css).not.toContain('!important');
  });

  it('has no high-specificity descendant button/input selector that leaks into nested Fault100', () => {
    const stripped = path70Css.replace(/\/\*[\s\S]*?\*\//g, '');
    const selectors = stripped
      .split('}')
      .map(block => block.split('{')[0]?.trim() || '')
      .filter(Boolean)
      .filter(sel => !sel.startsWith('@'));

    for (const sel of selectors) {
      if (sel.includes('.hw70') && !sel.startsWith(':where(')) {
        // Only direct children of .tabs70 / .actions70 or explicit *70 classes may carry non-zero specificity
        expect(sel, `Unscoped .hw70 selector "${sel}" could override nested Fault100 rules`).not.toMatch(
          /^\.hw70\s+(?:button|input|textarea|select|b|strong|:is\()/,
        );
      }
    }
  });

  it('does not enlarge warning, search or button icons to diagram width', () => {
    expect(path70Css).not.toContain(':where(.hw70 svg)');
    expect(path70Css).toContain(':where(.hw70 svg:not(.lucide))');
  });

  it('keeps segmented tab rail styling and Fault100 mobile search icon clearance', () => {
    expect(path70Css).toContain('.hw70 > .tabs70');
    expect(path70Css).toContain('.dash-shortcuts-grid');
    expect(fault100Css).toMatch(/\.f100-search-input\s*\{[^}]*padding-left:\s*34px/);
  });
});
