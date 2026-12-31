import { describe, expect, it } from 'vitest';
import { BEGINNER_GUIDES_PART2 } from './circuitBeginnerGuides2';
import { CIRCUIT_BLOCKS } from './circuitBlocks';
import { COMPONENT_SELECTION_GUIDES } from './componentSelection';
import { CORE_PART_DEEP_DIVES } from './corePartDeepDive';

const id = 'can-transceiver';
const block = CIRCUIT_BLOCKS.find(b => b.id === id)!;
const detail = CORE_PART_DEEP_DIVES[id];
const beginner = BEGINNER_GUIDES_PART2[id];

describe('CAN 接口保护和分裂终端的适用条件', () => {
  it('各层都从瞬态来源判断 TVS 位置，保留两种布局的厂商依据', () => {
    for (const section of [beginner.stepByStep, block.designSpecs, detail.steps]) {
      const text = (section ?? []).join(' ');
      expect(text).toMatch(/外部.*(静电|ESD).*连接器/);
      expect(text).toMatch(/直流短接.*收发器侧/);
    }
    const sources = detail.sources.join(' ');
    expect(sources).toContain('PESD1CAN.pdf#page=7');
    expect(sources).toContain('slla271.pdf#page=4');
    expect(JSON.stringify(detail.parts)).not.toMatch(/扼流圈必须在 TVS|D1 必须位于接口|绝不流经共模电感/);
  });

  it('区分单端与双端阻值，按图中元件值复算一阶共模截止频率', () => {
    const oneEnd = 2 * 60.4;
    const mhz = (1 / (2 * Math.PI * (60.4 / 2) * 4.7e-9) / 1e6).toFixed(2);
    expect(detail.check).toContain(oneEnd.toFixed(1) + ' Ω');
    expect(detail.check).toContain((oneEnd / 2).toFixed(1) + ' Ω');
    expect(block.formulas[0].example).toContain(mhz + ' MHz');
    expect(detail.parts.C_SPLIT.calc).toContain(mhz + ' MHz');
    expect(JSON.stringify([block, detail, beginner])).not.toMatch(/滤除所有|\d+~\d+\s*dB|必为 60Ω/);
  });

  it('PESD1CAN 的截止电压不能作为持续错接或通信保证', () => {
    const tvs = COMPONENT_SELECTION_GUIDES.flatMap(g => g.goldenParts)
      .find(part => part.partNumber.includes('PESD1CAN'))!;
    expect(tvs.keyVal).toContain('持续错接');
    expect(detail.parts.D1.calc).toMatch(/24 V.*17 pF/);
    expect(JSON.stringify([block, detail, beginner, tvs])).not.toMatch(/兼容 24V 错接|不断通信|纯 3.3V 系统可选 .*TJA1051T\/E/);
  });
});
