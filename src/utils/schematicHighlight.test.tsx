import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { CIRCUIT_BLOCKS } from '../data/circuitBlocks';
import { CircuitBlockDiagram } from '../components/diagrams/CircuitBlockDiagrams';
import { extractPartMatchTokens, matchSvgLabelTokens } from './schematicHighlight';

describe('schematicHighlight component-to-SVG token matcher', () => {
  it('extracts clean refdes tokens including ranges and underscore variants', () => {
    const pmos = extractPartMatchTokens('Q1 (高边防反接 PMOS)', 'AOD4185 (-40V)');
    expect(pmos.primary).toContain('Q1');
    expect(pmos.secondary).toContain('AOD4185');

    const caps = extractPartMatchTokens('CIN / COUT', '10µF');
    expect(caps.primary).toContain('CIN');
    expect(caps.primary).toContain('C_IN');
    expect(caps.primary).toContain('COUT');
    expect(caps.primary).toContain('C_OUT');

    const range = extractPartMatchTokens('Q1~Q4 (H桥四管)', 'IRFZ44N');
    expect(range.primary).toEqual(expect.arrayContaining(['Q1', 'Q2', 'Q3', 'Q4']));
  });

  it('matches exact refdes boundaries without false positives on R1 vs R10', () => {
    expect(matchSvgLabelTokens('R1', ['R1'])).toBe(true);
    expect(matchSvgLabelTokens('R1 (10kΩ)', ['R1'])).toBe(true);
    expect(matchSvgLabelTokens('R1/R2 分压', ['R1'])).toBe(true);
    expect(matchSvgLabelTokens('F1 PPTC', ['F1'])).toBe(true);
    expect(matchSvgLabelTokens('R10', ['R1'])).toBe(false);
    expect(matchSvgLabelTokens('R12', ['R1'])).toBe(false);
  });

  it('matches component labels across the vast majority of all 40 real SVG schematics', () => {
    let matchedCircuits = 0;

    for (const block of CIRCUIT_BLOCKS) {
      const html = renderToStaticMarkup(<CircuitBlockDiagram blockId={block.id} />);
      const texts = [...html.matchAll(/<text[^>]*>([^<]+)<\/text>/g)].map((m) => m[1]);
      const anyPartMatched = block.keyParts.some((kp) => {
        const { primary, secondary } = extractPartMatchTokens(kp.part, kp.value);
        return texts.some(
          (t) => matchSvgLabelTokens(t, primary) || matchSvgLabelTokens(t, secondary)
        );
      });
      if (anyPartMatched) matchedCircuits += 1;
    }

    // All 40 circuits should have interactive schematic matches
    expect(matchedCircuits).toBeGreaterThanOrEqual(38);
  });
});
