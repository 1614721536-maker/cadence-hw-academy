import { describe, expect, it } from 'vitest';
import { COMPOSITE_CIRCUITS as sheets } from '../data/compositeCircuits';
import { COMPOSITE_SINGLE_PARTS, splitCompositeRefDes, COMPOSITE_REF_CONDITIONS } from '../data/compositePartValues';
import { compositeTutorParts, compositeTutorReply as reply, compositeTutorContext as context } from './compositeTutor';

const askAll = '请讲清整张图的工作原理，按工况说明回路怎么切换，再逐个讲每个器件的作用、取值、删掉的后果和测法。';

describe('composite tutor', () => {
  it('tracks the remaining pull-downs when the USB sense divider opens', () => {
    for (const [ref, reading] of [['R10', 'PA9≈0V'], ['R11', '栅压和 PA9 均约 1.0V']]) {
      const q = ref + ' 开路，拔掉 USB 后会怎样？';
      for (const result of [reply(q, sheets[1]), context(sheets[1], q)]) {
        expect(result).toContain(reading);
        expect(result).not.toContain('拔线后浮空');
      }
    }
  });
  it('distinguishes ATE rail enable, current limits and translation range', () => {
    expect(reply('U2.EN 下拉电阻在哪里？', sheets[2])).toContain('R_EN ·');
    expect(reply('U2 怎样限流', sheets[2])).toContain('典型 360');
    expect(context(sheets[2], 'C2 短路')).toContain('I_SC 典型 200mA');
    expect(reply('1.2V 档 U4 怎么选', sheets[2])).toContain('SN74AXC1T45');
  });
  it('answers by the part number printed in a schematic and respects explicit refdes', () => {
    for (const [comp, question, ref] of [
      [sheets[1], 'ao3401a 从哪边供电？', 'Q1'],
      [sheets[2], 'TPS73101 的 1.2V 档能用吗？', 'U2'],
      [sheets[2], 'INA180A3 增益？', 'U3'],
      [sheets[5], 'ISO7741 怎么去耦？', 'U1'],
      [sheets[5], 'SN65HVD72 的偏置', 'U4'],
      [sheets[2], 'TPS73101 旁边的 C1', 'C1'],
    ] as const) {
      expect(context(comp, question)).toContain('【聚焦】' + ref + '\n');
      expect(reply(question, comp)).toContain(ref + ' ·');
    }
    expect(context(sheets[1], 'AO3401AB 能替换吗？')).not.toContain('【聚焦】Q1');
  });
  it('identifies all five isolated link capacitors, both returns and TVS placement', () => {
    for (const [i, rail] of ['+5V_PRI', '+5V_ISO_RAW', '+3V3_ISO', 'VCC1', 'VCC2'].entries()) {
      const q = 'C' + (i + 1) + ' 的作用？';
      for (const result of [reply(q, sheets[5]), context(sheets[5], q)]) {
        expect(result).toContain('C' + (i + 1) + ' ·');
        expect(result).toContain(rail);
        expect(result).not.toContain('未列出');
      }
    }
    for (const result of [reply('SM712 的作用？', sheets[5]), context(sheets[5], 'SM712')]) {
      expect(result).toContain('Pin3 接 GND_ISO');
      expect(result).toContain('J1 → SM712 并联支路 → PTC1/PTC2');
      expect(result).toContain('600W');
      expect(result).not.toMatch(/泄放至机壳|400W|免于烧毁/);
    }
  });
  it.each(sheets)('$code explains all visible parts including the tail and combined footprints', sheet => {
    const answer = reply(askAll, sheet)!;
    const prompt = context(sheet, askAll);
    const process = reply('从上电到稳态，回路怎么切换？', sheet)!;
    expect(process).toContain('阶段 5');
    expect(process).not.toContain('逐个器件');
    for (const option of compositeTutorParts(sheet)) {
      expect(answer).toContain(option.label);
      expect(reply(option.target, sheet)).toContain('测点');
    }
    for (const result of [answer, prompt]) {
      expect(result).toContain(COMPOSITE_REF_CONDITIONS[sheet.id]);
      expect(result).toContain('阶段 5');
      expect(result).toContain('测法');
      expect(result).not.toMatch(/undefined|\*\*|`/);
    }
    for (const p of COMPOSITE_SINGLE_PARTS[sheet.id]) {
      const refs = p.refDes === 'R_PU1~4' ? [1,2,3,4].map(n => 'R_PU'+n) : splitCompositeRefDes(p.refDes);
      for (const ref of refs) {
        for (const result of [answer, prompt]) expect(result).toContain(ref+' · '+p.name);
        const question = '请讲清 '+ref.toLowerCase()+' 的作用、取值、删掉的后果和测法。';
        const detail = reply(question, sheet)!;
        expect(detail).toContain(ref+' · '+p.name);
        expect(detail).toContain('删掉会怎样');
        expect(detail).toContain('换值或选错');
        expect(detail).toContain('测法');
        expect(context(sheet, question)).toContain('【聚焦】'+ref);
      }
    }
    for (const block of sheet.subBlocks) {
      const detail = reply('请深度拆解子模块【'+block.tag+' '+block.title+'】（器件：'+block.refdes.join('、')+'）的底层工作原理', sheet);
      expect(detail).toContain(block.title);
    }
  });
  it('preserves single-part and page boundaries', () => {
    expect(reply('R10 怎么测', sheets[0])).toContain('未列出 R10');
    expect(reply('SYS-02 R1 怎么测', sheets[0])).toContain('切换');
    expect(reply('R1 怎么测', sheets[1])).toContain('CC1');
    expect(reply('R1 怎么测', sheets[0])).toContain('栅极');
    expect(reply('C2 怎么测', sheets[0])).toContain('100nF/50V');
    expect(reply('R7 是什么', sheets[0])).not.toContain('R6 ·');
    expect(reply('C_Y 怎么测', sheets[11])).toContain('不做带电探测');
    expect(reply('U4A/B 作用', sheets[7])).toContain('U4B ·');
    expect(reply('删掉 JP1', sheets[5])).toContain('终端跳线');
    expect(reply('从空白原理图独立设计怎么画？', sheets[0])).toBeNull();
    expect(reply('如何导出学习进度', sheets[0])).toBeNull();
    expect(reply('每个课程如何解锁？', sheets[0])).toBeNull();
    expect(reply('DDR 的工作原理', sheets[0])).toBeNull();
  });
});
