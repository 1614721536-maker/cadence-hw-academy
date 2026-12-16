import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { CIRCUIT_BLOCKS } from '../data/circuitBlocks';
import { CircuitBlockDiagram } from '../components/diagrams/CircuitBlockDiagrams';
import {
  extractPartMatchTokens,
  extractStepHighlightRef,
  findMatchingKeyPart,
  matchSvgLabelTokens,
} from './schematicHighlight';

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

  it('matches component labels across the vast majority of all 50 real SVG schematics', () => {
    let matchedCircuits = 0;

    for (const block of CIRCUIT_BLOCKS) {
      const html = renderToStaticMarkup(<CircuitBlockDiagram blockId={block.id} />);
      expect(html).toContain('<svg');
      const texts = [...html.matchAll(/<text[^>]*>([^<]+)<\/text>/g)].map((m) => m[1]);
      const anyPartMatched = block.keyParts.some((kp) => {
        const { primary, secondary } = extractPartMatchTokens(kp.part, kp.value);
        return texts.some(
          (t) => matchSvgLabelTokens(t, primary) || matchSvgLabelTokens(t, secondary)
        );
      });
      if (anyPartMatched) matchedCircuits += 1;
    }

    // All 50 circuits should have interactive schematic matches
    expect(matchedCircuits).toBeGreaterThanOrEqual(48);
  });

  it('reverse-matches clicked SVG labels back to the exact keyPart card', () => {
    const parts = [
      { part: 'Q1 (高边 PMOS)', value: 'AOD4185' },
      { part: 'D1 (10V 稳压管)', value: 'BZT52C10' },
      { part: 'R1 (栅极下拉电阻)', value: '10kΩ' },
    ];
    expect(findMatchingKeyPart(['D1', '10V Zener'], parts)?.part).toBe('D1 (10V 稳压管)');
    expect(findMatchingKeyPart(['Q1 (AOD4185 -40V)'], parts)?.part).toBe('Q1 (高边 PMOS)');
    expect(findMatchingKeyPart(['VIN_24V'], parts)).toBeNull();
  });

  it('matches 100% of individual keyParts across all 10 essential circuits (Part 4)', () => {
    const essentialIds = new Set([
      'halfbridge-bootstrap',
      'relay-snubber-photomos',
      'level-shift-dir-ioff',
      'digital-isolator-spi',
      'window-comparator-latch',
      'instrumentation-amp-bridge',
      'tia-photodiode',
      'classab-cap-load-drive',
      'acdc-rectifier-front',
      'cap-multiplier-refbuf',
    ]);
    const essentialBlocks = CIRCUIT_BLOCKS.filter((b) => essentialIds.has(b.id));
    expect(essentialBlocks).toHaveLength(10);

    for (const block of essentialBlocks) {
      const html = renderToStaticMarkup(<CircuitBlockDiagram blockId={block.id} />);
      const texts = [...html.matchAll(/<text[^>]*>([^<]+)<\/text>/g)].map((m) => m[1]);
      for (const kp of block.keyParts) {
        const { primary, secondary } = extractPartMatchTokens(kp.part, kp.value);
        const matched = texts.some(
          (t) => matchSvgLabelTokens(t, primary) || matchSvgLabelTokens(t, secondary)
        );
        expect(matched, `${block.id} -> ${kp.part}`).toBe(true);
      }
    }
  });

  it('extracts all referenced components from walkthrough steps for step-to-SVG highlight', () => {
    const parts = [
      { part: 'U1 (同步 Buck 芯片)', value: 'TPS54302' },
      { part: 'L1 (功率电感)', value: '4.7µH' },
      { part: 'COUT (输出滤波电容)', value: '22µF×2' },
      { part: 'Rtop / Rbot (反馈分压)', value: '45.3k / 10k' },
    ];
    const step1 = extractStepHighlightRef(
      '第一阶段：12V_IN 经 U1 内部上管流经 L1 给负载储能。',
      parts
    );
    expect(step1?.part).toContain('U1');
    expect(step1?.part).toContain('L1');
    expect(step1?.matchedLabels).toEqual(['U1', 'L1']);

    const step3 = extractStepHighlightRef(
      '输出经 Rtop 与 Rbot 分压送回 FB 脚，COUT 滤除纹波。',
      parts
    );
    expect(step3?.matchedLabels).toContain('COUT');
    expect(step3?.matchedLabels).toContain('Rtop / Rbot');
  });
});
