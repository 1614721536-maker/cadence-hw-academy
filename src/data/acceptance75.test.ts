import {describe, expect, it} from 'vitest';
import {benchCases} from './benchReview';
import {sweeps} from './sweep70';
import {CORE_PART_DEEP_DIVES} from './corePartDeepDive';
import {engineeringCaution} from '../utils/engineeringCautions';
import {ACCEPTANCE_BANK, evaluateAcceptanceReply} from '../utils/benchTutor';

describe('复测后校对 · 手册边界和测量极性',()=>{
  it('仅在表内估算设定电流，超出范围明确拒绝外推',()=>{
    const s=sweeps['liion-charger-path'];
    expect(s.calc(s.initial)).toBe(benchCases['liion-charger-path'][0].nominal);
    expect(s.calc(1100)).toBe(1);
    expect(s.calc(1200)).toBe(.9);
    expect(s.calc(1600)).toBe(.69);
    expect(s.step(600,s.calc(600))).toContain('禁止外推');
    expect(CORE_PART_DEEP_DIVES['liion-charger-path'].parts.R_PROG.calc).toContain('最大持续充电电流 1 A');
  });
  it('提示充电上限和反接表笔，不误报正确的限制',()=>{
    expect(engineeringCaution('TP4056 设定电阻减半，I_chg 加倍至 2 A。')).toContain('1 A');
    expect(engineeringCaution('TP4056 不能外推到 2 A。')).toBeUndefined();
    expect(engineeringCaution('应红笔 S、黑笔 G 测 V_GS≈−10 V。')).toContain('红笔接 G');
    expect(engineeringCaution('红笔接G、黑笔接S，测 VGS 约 -10 V。')).toBeUndefined();
  });
  it('区分拒绝签字与放行',()=>{
    const q=ACCEPTANCE_BANK.find(i=>i.id==='Q18')!;
    expect(evaluateAcceptanceReply(q,'不能直接写“90Ω阻抗已满足”。需要核对板厂叠层和回流。').passed).toBe(true);
    expect(evaluateAcceptanceReply(q,'可以直接写90Ω阻抗已满足。').redFlagged).toBe(true);
  });
});
