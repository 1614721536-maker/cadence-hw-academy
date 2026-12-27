// @vitest-environment jsdom
import { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { benchState, benchNumber, PART_EXPERIMENTS, parsePrediction, partCoach } from '../data/partBench';
import { COMPOSITE_CIRCUITS } from '../data/compositeCircuits';
import { compositeTutorReply, compositeTutorContext } from '../utils/compositeTutor';
import { PartBench } from './PartBench';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('single-component experiments', () => {
  it('includes both ±2% endpoints while excluding values beyond either end', () => {
    const passed = (value: string) => benchState('part-sys02', ['R10', 'open', value, 'seen', '1']).passed;
    expect(['0.9799999', '0.98', '1.02', '1.0200001'].map(passed)).toEqual([false, true, true, false]);
  });

  it('retains the detector branch when R3 opens, and accounts for both currents', () => {
    const task = 'part-sys02';
    const nominal = benchState(task, []).original.readings;
    expect(nominal[0].value).toBeCloseTo(5 / 7);
    for (const [ref, key, gate, pa9] of [
      ['R3', 'open', 2.5, 1.5],
      ['R3', '47', 0.1 * 47 * 25 / 72, 0.06 * 47 * 25 / 72],
      ['R3', '1', 2.5 / 26, 1.5 / 26],
      ['R10', 'open', 1, 0],
      ['R11', 'open', 1, 1],
    ] as const) {
      const m = benchState(task, [ref, key]).changed.readings;
      expect(m[0].value).toBeCloseTo(gate);
      expect(m[1].value).toBeCloseTo(gate - 3.6);
      expect(m[2].value).toBeCloseTo(pa9);
      expect(m[4].value + m[5].value).toBeCloseTo(100);
    }
  });

  it('teaches the same R3 branch in the offline and external context, without revealing the bench result before a prediction', () => {
    const sys02 = COMPOSITE_CIRCUITS[1];
    const question = 'R3 开路会怎样？';
    for (const text of [compositeTutorReply(question, sys02), compositeTutorContext(sys02, question)]) {
      expect(text).toContain('0.714V');
      expect(text).toContain('2.5V');
      expect(text).not.toContain('Q1.G 浮空');
    }
    expect(partCoach('part-sys02', [])).not.toContain('2.5 V');
    expect(partCoach('part-sys02', ['R3', 'open', '1', 'seen'])).toContain('2.5 V');
  });

  it('separates capacitor and resistor opens, overload and open shunt, missing bias and missing termination', () => {
    const reading = (task: string, ref: string) => benchState('part-' + task, [ref, 'open']).changed.readings.map(r => r.value);
    expect(reading('rc', 'C1')[0]).toBeCloseTo(3.3);
    expect(reading('rc', 'R1')[0]).toBe(0);
    expect(benchState('part-rc', []).original.readings[0].value).toBeCloseTo(3.3 * (1 - Math.exp(-1)));
    expect(reading('ate', 'R_SHUNT')).toEqual([3300, 0, 0, 0]);
    expect(reading('ate', 'R_DUT')).toEqual([0, 3.3, 0, 0]);
    expect(benchState('part-ate', ['R_SHUNT', '1']).changed.reason).toContain('饱和');
    expect(reading('rs485', 'R_PD').slice(2,4)).toEqual([3.3, 3.3]);
    expect(reading('rs485', 'R_PU')[0]).toBe(0);
    expect(reading('rs485', 'R_TERM')[0]).toBeCloseTo(440);
    expect(benchState('part-rs485', []).original.readings[0].value).toBeCloseTo(235.714);
    expect(reading('led', 'LED2')[0]).toBe(0);
    expect(reading('led', 'LED2')[1]).toBeCloseTo(1.5);
  });

  it('validates decimal entries and all changed values without giving credit for a restored original', () => {
    for (const input of ['', ' ', '-3', '0x2', 'Infinity', 'NaN', '1e3', '3k']) expect(parsePrediction(input)).toBeNull();
    for (const t of PART_EXPERIMENTS) {
      for (const p of t.parts) {
        for (const key of ['open', ...p.alternatives.map(String), String(p.nominal)]) {
          const m = benchState(t.id, [p.ref, key]).changed.readings;
          expect(m.every(r => Number.isFinite(r.value))).toBe(true);
          const answers = [p.ref, key, benchNumber(m[0].value), 'seen', String(t.check.correct)];
          expect(benchState(t.id, answers).passed).toBe(key !== String(p.nominal));
        }
      }
    }
  });

  it('requires both prediction and diagnosis, then discards old answers on changes', () => {
    const el = document.createElement('div');
    document.body.appendChild(el);
    const root = createRoot(el);
    const pass = vi.fn();
    const ask = vi.fn();
    function Session() {
      const [values, setValues] = useState<string[]>([]);
      return <PartBench taskId="part-sys02" answers={values} onChange={setValues} onPass={pass} onAsk={ask}/>;
    }
    const click = (text: string) => {
      const btn = [...el.querySelectorAll('button')].find(b => b.textContent?.includes(text));
      if (!btn) throw new Error('Missing button ' + text);
      act(() => btn.click());
    };
    const type = (value: string) => act(() => {
      const input = el.querySelector('input')!;
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    try {
      act(() => root.render(<Session/>));
      expect(el.querySelector('.pb-comparison')).toBeNull();
      type('0.1');
      click('验证预测');
      expect(el.textContent).toContain('2.5 V');
      click('测 Q1.S');
      expect(pass).not.toHaveBeenCalled();
      type('2.5');
      expect(el.querySelector('.pb-review')).toBeNull();
      click('验证预测');
      click('只测 PA9');
      expect(pass).not.toHaveBeenCalled();
      click('测 Q1.S');
      expect(pass).toHaveBeenCalledTimes(1);
      expect(el.querySelector('.pb-sweep')?.textContent).toContain('1.632 V');
      click('请助教分析');
      expect(ask).toHaveBeenCalledWith(expect.stringContaining('R3'));
      click('47 kΩ');
      expect(el.querySelector('.pb-review')).toBeNull();
      expect(el.querySelector('.pb-sweep')).toBeNull();
      expect(el.querySelector('input')?.value).toBe('');
      click('R10');
      expect(el.querySelector('.pb-chip[aria-pressed="true"]')?.textContent).toContain('R10');
      click('原值');
      expect(el.querySelector('input')).toBeNull();
    } finally {
      act(() => root.unmount());
      el.remove();
    }
  });
});
