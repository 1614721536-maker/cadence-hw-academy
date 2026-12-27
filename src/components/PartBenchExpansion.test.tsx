import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { benchNumber, benchState, PART_EXPERIMENTS, openPartMastery } from '../data/partBench';
import { PART_GUIDES } from '../data/partGuides';
import { partRound } from '../data/partRound';
import { PartBench } from './PartBench';

const readings = (id: string, ref: string, key = 'open') =>
  benchState(id, [ref, key]).changed.readings.map(m => m.value);

describe('驱动、反馈和开漏实验', () => {
  it('分开验证基极驱动和灯电流上限，负载开路后基极仍导通', () => {
    expect(readings('part-npn', 'Q2', '60')[0]).toBeCloseTo(2.8 / 0.47);
    expect(readings('part-npn', 'Q2', '15')[0]).toBeCloseTo(3.9);
    expect(readings('part-npn', 'R_LED', '0.22')[0]).toBeCloseTo(7.8);
    expect(readings('part-npn', 'R_B', '22')[0]).toBeCloseTo(30 * 2.6 / 22);
    expect(readings('part-npn', 'R_LED').slice(0, 2)).toEqual([0, 0.26]);
    for (const ref of ['Q2', 'R_B']) expect(readings('part-npn', ref)).toEqual([0, 0, 0, 0]);
  });

  it('上臂开路与下臂开路产生相反结果，限幅后重算 FB 和功耗', () => {
    expect(readings('part-feedback', 'R_TOP')).toEqual([4.5, 0, 0, 0]);
    expect(readings('part-feedback', 'R_BOT')).toEqual([0.8, 0.8, 0, 0]);
    const [out, fb, ua, power] = readings('part-feedback', 'R_TOP', '68');
    expect(out).toBe(4.5);
    expect(fb).toBeCloseTo(4.5 * 10 / 78);
    expect(ua).toBeCloseTo(4500 / 78);
    expect(power).toBeCloseTo(20250 / 78);
    expect(readings('part-feedback', 'R_BOT', '10')[3]).toBeCloseTo(192);
  });

  it('开漏总线从非零残压起充，移除上拉、开关、电容分别改变初值或终值', () => {
    const [sample, low, sink, power] = readings('part-drain', 'C_BUS', '100');
    expect(low).toBeCloseTo(3.3 / 23, 8);
    expect(sink).toBeCloseTo(3.3 / 2.3, 8);
    expect(power).toBeCloseTo(10 * low ** 2, 8);
    expect(sample).toBeCloseTo(3.3 - 3.3 * 22 / 23 * Math.exp(-300 / 220), 8);
    expect(sample).toBeGreaterThan(2.31);
    expect(readings('part-drain', 'C_BUS', '270')[0]).toBeLessThan(2.31);
    expect(readings('part-drain', 'C_BUS').slice(0, 2)).toEqual([3.3, low]);
    expect(readings('part-drain', 'Q3')).toEqual([3.3, 3.3, 0, 0]);
    expect(readings('part-drain', 'R_PULL')).toEqual([0, 0, 0, 0]);
  });

  it.each([
    ['part-npn', 'GPIO 3.3 V', ['R_B', 'Q2', 'R_LED']],
    ['part-feedback', '参考 0.8 V', ['R_TOP', 'R_BOT']],
    ['part-drain', 'SDA', ['R_PULL', 'Q3', 'C_BUS']],
  ] as const)('%s 逐颗显示专用回路和测量说明，8 组复验读数互异', (id, label, refs) => {
    const task = PART_EXPERIMENTS.find(t => t.id === id)!;
    expect(task.parts.map(p => p.ref)).toEqual(refs);
    for (const [i, p] of task.parts.entries()) {
      const guide = PART_GUIDES[id][p.ref];
      const html = renderToStaticMarkup(<PartBench taskId={id} answers={[]}
        masteryAnswers={openPartMastery(id, p.ref, [])} onMasteryAnswers={() => {}}
        onAsk={() => {}} onChange={() => {}} onPass={() => {}}/>);
      for (const text of [label, guide.meter, guide.scope, guide.basis]) expect(html).toContain(text);
      const samples = guide.variants.map(value => {
        expect([p.nominal, ...p.alternatives]).not.toContain(value);
        const round = partRound(task, i, String(value))!;
        expect(new Set(round.readings.map(r => r.name)).size).toBe(2);
        expect(round.readings.every(r => Number.isFinite(r.value) && r.value > 0)).toBe(true);
        return round.readings.map(r => benchNumber(r.value)).join('/');
      });
      expect(samples).toHaveLength(8);
      expect(new Set(samples).size).toBe(8);
    }
  });
});
