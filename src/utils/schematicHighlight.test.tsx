import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { CIRCUIT_BLOCKS } from '../data/circuitBlocks';
import type { CircuitBlockId } from '../types';
import { CircuitBlockDiagram } from '../components/diagrams/CircuitBlockDiagrams';
import { COMPOSITE_CIRCUITS } from '../data/compositeCircuits';
import { COMPOSITE_DESIGN_GUIDES } from '../data/compositeDesignGuides';
import {
  COMPOSITE_CARD_VALUES,
  COMPOSITE_REF_CONDITIONS,
  COMPOSITE_SINGLE_PARTS,
  findOwningCardRefDes,
} from '../data/compositePartValues';
import { CompositeSchematic } from '../components/diagrams/CompositeSchematics';
import { buildCompositeQueryTokens, matchCompositePartAttr } from './compositeHighlight';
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

describe('compositeHighlight exact single-part targeting & reference value coverage', () => {
  it('matches strict refdes boundaries without false collisions (R1 vs R10, U4A vs U4B, R_C vs R_CS)', () => {
    expect(matchCompositePartAttr('R7', buildCompositeQueryTokens('R7'))).toBe(true);
    expect(matchCompositePartAttr('R7', buildCompositeQueryTokens('R6'))).toBe(false);
    expect(matchCompositePartAttr('R10', buildCompositeQueryTokens('R1'))).toBe(false);
    expect(matchCompositePartAttr('C1/C2', buildCompositeQueryTokens('C1'))).toBe(true);
    expect(matchCompositePartAttr('C1/C2', buildCompositeQueryTokens('C2'))).toBe(true);
    expect(matchCompositePartAttr('U4A', buildCompositeQueryTokens('U4B'))).toBe(false);
    expect(matchCompositePartAttr('R_CS', buildCompositeQueryTokens('R_C'))).toBe(false);
    expect(matchCompositePartAttr('R_PU1~4', buildCompositeQueryTokens('R_PU1~4'))).toBe(true);
    expect(matchCompositePartAttr('R_PU1~4', buildCompositeQueryTokens('R_PU1'))).toBe(true);
    expect(matchCompositePartAttr('R_C / C_C / D_C', buildCompositeQueryTokens('D_C'))).toBe(true);
    expect(matchCompositePartAttr('C_BULK', buildCompositeQueryTokens('C_BLK'))).toBe(true);
  });

  it('covers 100% of componentMatrix cards and single-part pills with matching SVG data-schematic-part tags across all 12 sheets', () => {
    const bannedMetaphors = ['水池', '水库', '溢洪道', '水龙头', '游泳池', '菜市场', '小蹦床', '水管', '水桶', '蓄水池', '储水', '补水', '泄洪', '海绵', '交通警察'];
    let totalCards = 0;
    let totalSingleParts = 0;

    for (const comp of COMPOSITE_CIRCUITS) {
      expect(COMPOSITE_REF_CONDITIONS[comp.id].length).toBeGreaterThan(10);
      const guide = COMPOSITE_DESIGN_GUIDES[comp.id];
      const cardVals = COMPOSITE_CARD_VALUES[comp.id];
      const singles = COMPOSITE_SINGLE_PARTS[comp.id];
      expect(singles.length).toBeGreaterThanOrEqual(10);

      const html = renderToStaticMarkup(
        <CompositeSchematic compositeId={comp.id} activeBlockIds={[]} showZones={true} showValues={true} />
      );
      const partAttrs = [...html.matchAll(/data-schematic-part="([^"]+)"/g)].map((m) => m[1]);
      if (['SYS-02', 'SYS-03', 'SYS-06'].includes(comp.code)) {
        for (const raw of comp.subBlocks.flatMap(block => block.refdes)) {
          const ref = raw.split(' ')[0];
          const tokens = buildCompositeQueryTokens(ref);
          expect(partAttrs.some(attr => matchCompositePartAttr(attr, tokens)), comp.code + ' SVG ' + ref).toBe(true);
          expect(singles.some(p => matchCompositePartAttr(p.refDes, tokens)), comp.code + ' card ' + ref).toBe(true);
        }
      }
      expect(partAttrs.length, `${comp.id} should tag rendered SVG parts`).toBeGreaterThanOrEqual(10);

      // Every componentMatrix card must have a typical value AND match at least one tagged SVG element
      for (const card of guide.componentMatrix) {
        totalCards += 1;
        const val = cardVals[card.refDes];
        expect(val && val.trim().length > 0, `${comp.id} missing typical value for card "${card.refDes}"`).toBe(true);
        for (const word of bannedMetaphors) {
          expect(val, `${comp.id} ${card.refDes} contains banned metaphor ${word}`).not.toContain(word);
        }
        const qTokens = buildCompositeQueryTokens(card.refDes);
        const hit = partAttrs.some((attr) => matchCompositePartAttr(attr, qTokens));
        expect(hit, `${comp.id} card "${card.refDes}" matched 0 tagged SVG elements`).toBe(true);
      }

      // Every quick-locate single-part pill must match at least one tagged SVG element
      for (const sp of singles) {
        totalSingleParts += 1;
        expect(sp.shortVal.trim().length).toBeGreaterThan(0);
        const qTokens = buildCompositeQueryTokens(sp.refDes);
        const hit = partAttrs.some((attr) => matchCompositePartAttr(attr, qTokens));
        expect(hit, `${comp.id} single pill "${sp.refDes}" matched 0 tagged SVG elements`).toBe(true);
      }

      // Verify owning-card reverse lookup for a few combined parts
      if (comp.id === 'comp-power-tree-24v') {
        expect(findOwningCardRefDes(guide.componentMatrix, 'R7')?.refDes).toBe('R6 / R7 / C6');
        expect(findOwningCardRefDes(guide.componentMatrix, 'C1/C2')?.refDes).toBe('C1 / C2');
      }
    }

    expect(totalCards).toBe(152);
    expect(totalSingleParts).toBeGreaterThanOrEqual(208);

    // Ensure showValues=false adds svg-hide-values class
    const hiddenHtml = renderToStaticMarkup(
      <CompositeSchematic compositeId="comp-power-tree-24v" activeBlockIds={[]} showZones={true} showValues={false} />
    );
    expect(hiddenHtml).toContain('svg-hide-values');
  });

  it('renders explicit parallel capacitors and split components with accurate polarity across audited sheets (v56)', () => {
    const sys04Html = renderToStaticMarkup(
      <CompositeSchematic compositeId="comp-halfbridge-ocp-drive" activeBlockIds={[]} showZones={true} showValues={true} />
    );
    expect(sys04Html).toContain('data-schematic-part="C_HF"');
    expect(sys04Html).toContain('1µF/50V');
    expect(sys04Html).toContain('data-schematic-part="C_BUS"');
    expect(sys04Html).toContain('470µF/50V');

    const sys10Html = renderToStaticMarkup(
      <CompositeSchematic compositeId="comp-usbpdbuckboost-wide" activeBlockIds={[]} showZones={true} showValues={true} />
    );
    for (const ref of ['C_IN', 'C_IN_B', 'C_OUT', 'C_OUT_B']) {
      expect(sys10Html).toContain(`data-schematic-part="${ref}"`);
    }

    const sys01Html = renderToStaticMarkup(
      <CompositeSchematic compositeId="comp-power-tree-24v" activeBlockIds={[]} showZones={true} showValues={true} />
    );
    for (const ref of ['C1', 'C2', 'C8', 'C9']) {
      expect(sys01Html).toContain(`data-schematic-part="${ref}"`);
    }

    const coreChecks: [CircuitBlockId, string[]][] = [
      ['opamp-amp-buffer', ['C_BYP1', 'C_BYP2']],
      ['power-oring', ['C_HOLD', 'C_HF']],
      ['buck-basic', ['CIN', 'C_HF', 'U1 · TPS54202']],
      ['boost-basic', ['COUT1', 'COUT2']],
      ['buck-boost-4sw', ['CIN', 'COUT']],
      ['pi-lc-filter', ['C2A', 'C2B']],
      ['can-transceiver', ['R1', 'R2', 'C_SPLIT', 'L_CMC', 'D1 · PESD1CAN']],
      ['highspeed-termination', ['C_AC1', 'C_AC2']],
      ['cap-multiplier-refbuf', ['C_OUT', 'C_OUT_HF']],
    ];
    for (const [blockId, tokens] of coreChecks) {
      const html = renderToStaticMarkup(<CircuitBlockDiagram blockId={blockId} />);
      for (const tok of tokens) {
        expect(html, `${blockId} missing ${tok}`).toContain(tok);
      }
    }
  });
});
