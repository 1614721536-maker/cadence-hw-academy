import { describe, expect, it } from 'vitest';
import { sweeps } from './sweep70';
import { FAULT100_BY_ID, parseFault100Record, evaluateFault100Entry, summarizeFault100 } from './fault100';
import { isCustomNumericQuery } from '../utils/tutor';

describe('final hardware curriculum acceptance', () => {
  it('does not treat duplicated or unsafe probes, missed diagnoses or absent attempts as a pass', () => {
    const row = 'F001|1|p|0,1|0,1|0|0|0|0|1|0|1|2026-12-31';
    expect(summarizeFault100([row]).passed).toBe(1);
    const entry = parseFault100Record([row]).F001;
    const evaluate = (changes: Partial<typeof entry>) =>
      evaluateFault100Entry(FAULT100_BY_ID.F001, {...entry,...changes}).passed;
    expect(evaluate({probes:[0,0]})).toBe(false);
    expect(evaluate({hypotheses:[1,1]})).toBe(false);
    for (const [field, value] of [[3,'0'],[4,'0,0'],[4,'0,3'],[5,'2'],[6,'-'],[7,'1'],[9,'0'],[11,'0']] as const) {
      const parts = row.split('|');
      parts[field] = value;
      const rows = [parts.join('|')];
      expect(summarizeFault100(rows).passed, String(field)).toBe(0);
      expect(parseFault100Record(rows).F001.status).toBe('in_progress');
    }
  });
  it('distinguishes requested LDO setpoint and regulated output', () => {
    const s = sweeps['ldo-basic'];
    expect(s.step(4.95,s.calc(4.95))).toContain('无法保证');
    expect(s.step(3.3,s.calc(3.3))).toContain('3.3 V');
  });
  it('sweeps the flyback divider voltage without varying the internal TL431 reference', () => {
    const s = sweeps['flyback-isolated'];
    expect(s.initial).toBe(12);
    for(const v of [6,12,18]){
      expect(s.calc(v)).toBeCloseTo(v*2.495/12,6);
      expect(s.step(v,s.calc(v))).toContain('2.495');
    }
  });
  it('flags practical Chinese re-calculation requests while leaving static questions alone', () => {
    for(const q of ['改成 12 伏，重算输出','电感换成22微亨呢','占空比改为 40% 怎么算','把容值换成 ４７μＦ 会怎样','上拉从10k换成4.7k再算','若输入为 24 V，算一下电流'])
      expect(isCustomNumericQuery(q),q).toBe(true);
    for(const q of ['10 kΩ 下拉为何必要','讲一下 TL431 的作用','为什么用两只 100nF？'])
      expect(isCustomNumericQuery(q)).toBe(false);
  });
});
