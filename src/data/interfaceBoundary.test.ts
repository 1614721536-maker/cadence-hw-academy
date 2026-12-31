import { describe, expect, it } from 'vitest';
import { BEGINNER_GUIDES_PART2 } from './circuitBeginnerGuides2';
import { BEGINNER_GUIDES_PART3 } from './circuitBeginnerGuides3';
import { BUS_AND_INTERFACE_CIRCUITS } from './circuitsBus';
import { ESSENTIAL_10_CIRCUITS } from './circuitsEssential10';
import { COMPONENT_SELECTION_GUIDES } from './componentSelection';

describe('接口课件的测量条件与器件边界', () => {
  it('区分拔线断电时 CC 两脚之间的短接、正常串联以及各脚对地的阻值', () => {
    const usb = BUS_AND_INTERFACE_CIRCUITS.find(c => c.id === 'usbc-cc');
    for (const section of [usb?.designSpecs, BEGINNER_GUIDES_PART2['usbc-cc'].stepByStep]) {
      const text = section?.join('').replace(/\s/g, '');
      expect(text).toMatch(/拔线.*断电|断电.*拔线/);
      expect(text).toMatch(/对地.{0,12}5\.1kΩ/);
      expect(text).toMatch(/A5.{1,4}B5.{0,18}10\.2kΩ/);
      expect(text).toMatch(/短接.{0,12}近0Ω/);
    }
  });

  it('分开标注 AXC 与 LVC 供电范围，避免按 LVC 的范围使用 AXC', () => {
    const parts = COMPONENT_SELECTION_GUIDES.find(g => g.id === 'sel-interface-iso')!.goldenParts;
    const axc = parts.find(p => p.partNumber.includes('SN74AXC4T774'))!;
    expect(axc.keyVal).toMatch(/0\.65\s*[~～–]\s*3\.6\s*V/);
    expect(axc.keyVal).not.toContain('5.5');
    expect(axc.pkg).toContain('TSSOP-16');
    expect(parts.find(p => p.partNumber.includes('SN74LVC8T245'))?.keyVal).toMatch(/1\.65\s*[~～–]\s*5\.5\s*V/);
  });

  it('区分按通道与整片设方向，不把 I_off 当作固定残压保证', () => {
    const spi = ESSENTIAL_10_CIRCUITS.find(c => c.id === 'level-shift-dir-ioff');
    for (const section of [spi, BEGINNER_GUIDES_PART3['level-shift-dir-ioff']]) {
      const text = JSON.stringify(section).replace(/\s/g, '');
      expect(text).toMatch(/8T245.{0,12}共用.{0,6}DIR/);
      expect(text).toMatch(/1T45.{0,8}(没有|无).{0,4}OE/);
      expect(text).toMatch(/AXC4T774.{0,15}(独立|逐位).{0,4}DIR/);
      expect(text).not.toMatch(/实测VCCA.*0\.00V|必须.*<0\.05V|立刻产生20MHz/);
    }
  });
});
