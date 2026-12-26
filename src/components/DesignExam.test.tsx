// @vitest-environment jsdom
import { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import {
  DESIGN_EXAMS, EXAM_SUBMISSION, examById, examCoach, examFields, examReport, examReviewPrompt, gradeExam,
} from '../data/designExam';
import { DesignExam } from './DesignExam';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function solution(id: string, answers: string[], probe: number) {
  return [...answers, examById(id).probe.options![probe], '考生说明', EXAM_SUBMISSION];
}

const led = solution('exam-led', [
  examById('exam-led').parts[0].options![0], '470', '+3V3', 'N1', 'N1', 'GND', '2.21', '3.55', '5.85',
], 1);
const adc = solution('exam-adc', [
  '33', '10', 'VIN', 'ADC_IN', 'ADC_IN', 'GND', '2.885', '2.975', '296', '7.75',
], 2);
const ate = solution('exam-ate', [
  examById('exam-ate').parts[0].options![2], '50', '5V_BUS', 'DUT+', 'ADC_IN', 'GND',
  '5V_BUS', 'DUT+', '+3V3', '+3V3', 'GND', '20.2', '8.08', '2', '1.911', '2.091',
], 1);

describe('independent design checks', () => {
  it('requires a valid complete submission and hides solutions before review', () => {
    expect(DESIGN_EXAMS).toHaveLength(3);
    for (const [i, spec] of DESIGN_EXAMS.entries()) {
      const answers = [led, adc, ate][i];
      expect(answers.length).toBe(examFields(spec).length + 2);
      expect(answers.length).toBeLessThanOrEqual(40);
      expect(gradeExam(spec.id, answers).passed).toBe(true);
      const draft = answers.slice(0, -1);
      expect(gradeExam(spec.id, draft).passed).toBe(false);
      expect(examCoach(spec.id, draft)).not.toContain(spec.bench);
      expect(examReviewPrompt(spec.id, draft)).toBe('');
      expect(examReport(spec.id, draft)).not.toContain('【离线复算】');
      expect(examCoach(spec.id, answers)).toContain(spec.bench);
      for (let k = 0; k < examFields(spec).length; k++) {
        const blank = [...answers];
        blank[k] = '';
        expect(gradeExam(spec.id, blank).submitted).toBe(false);
      }
    }
  });

  it('accepts equivalent LED paths, rejects reverse polarity, shorted parts, bogus values and guesses', () => {
    const passes = (a: string[]) => gradeExam('exam-led', a).passed;
    expect(passes([...led.slice(0, 2), 'GND', 'N1', '+3V3', 'N1', ...led.slice(6)])).toBe(true);
    expect(passes([...led.slice(0, 4), 'GND', 'N1', ...led.slice(6)])).toBe(false);
    for (const value of ['-4', '0x1d6', 'Infinity', '10k', '1.2e3', '   ', '10001']) {
      expect(gradeExam('exam-led', [led[0], value, ...led.slice(2)]).submitted).toBe(false);
    }
    for (const [k, v] of [[3, '+3V3'], [6, '2'], [9, examById('exam-led').probe.options![0]]] as const) {
      const a = [...led];
      a[k] = v;
      expect(passes(a)).toBe(false);
    }
  });

  it('recognizes upper and lower divider by connectivity and checks both DC and source resistance', () => {
    const swapped = ['10','33','GND','ADC_IN','ADC_IN','VIN',...adc.slice(6)];
    expect(gradeExam('exam-adc', swapped).passed).toBe(true);
    const highR = gradeExam('exam-adc', ['66','20',...adc.slice(2, 8),'148','15.502', ...adc.slice(10)]);
    expect(highR.passed).toBe(false);
    expect(highR.checks.filter(c => !c.ok).map(c => c.field)).toEqual(['R2']);
    const floating = gradeExam('exam-adc', [...adc.slice(0, 5), 'ADC_IN', ...adc.slice(6)]);
    expect(floating.passed).toBe(false);
    expect(floating.checks[0].detail).toContain('试算');
  });

  it('checks shunt, amplifier polarity, power, decoupling and gain against the actual student design', () => {
    for (const [index, value] of [[2,'DUT+'],[4,'+3V3'],[5,'5V_BUS'],[6,'DUT+'],[7,'5V_BUS'],[8,'GND'],[9,'ADC_IN']] as const) {
      const bad = [...ate];
      bad[index] = value;
      expect(gradeExam('exam-ate', bad).passed).toBe(false);
    }
    const a4 = examById('exam-ate').parts[0].options![3];
    const alternative = [a4,'25', ...ate.slice(2, 11), '10.1', '4.04', '2','1.8612','2.1412', ...ate.slice(16)];
    expect(gradeExam('exam-ate', alternative).passed).toBe(true);
    const wrongGain = gradeExam('exam-ate', [a4,...ate.slice(1)]);
    expect(wrongGain.checks.find(c => c.field === 'U1')?.ok).toBe(false);
    expect(examReviewPrompt('exam-ate', ate)).toContain('U1.3 IN+　5V_BUS');
  });

  it('reveals the results only on local submit and requires a separate explicit AI review request', () => {
    const el = document.createElement('div');
    const root = createRoot(el);
    const onPass = vi.fn();
    const onReview = vi.fn();
    function Harness() {
      const [answers, set] = useState(led.slice(0, -1));
      return <DesignExam taskId="exam-led" answers={answers} onChange={set} onPass={onPass} onReview={onReview} onAsk={vi.fn()} />;
    }
    const click = (label: string) => act(() => [...el.querySelectorAll('button')].find(b => b.textContent?.includes(label))!.click());
    try {
      act(() => root.render(<Harness />));
      expect(el.textContent).not.toContain('复测计划');
      expect(el.querySelector('.dex-netlist')?.textContent).toContain('R1.2 · D1.A');
      click('提交设计并验算');
      expect(onPass).toHaveBeenCalledOnce();
      expect(onReview).not.toHaveBeenCalled();
      expect(el.textContent).toContain('本次方案通过');
      click('预览 AI 审图请求');
      expect(onReview).toHaveBeenCalledWith(expect.stringContaining('考生说明'));
      act(() => {
        const pin = el.querySelector<HTMLSelectElement>('[aria-label="D1.A"]')!;
        pin.value = 'GND';
        pin.dispatchEvent(new Event('change', { bubbles: true }));
      });
      expect(el.textContent).not.toContain('预览 AI 审图请求');
      click('提交设计并验算');
      expect(el.textContent).toContain('本次方案待修订');
      expect(onPass).toHaveBeenCalledOnce();
    } finally {
      act(() => root.unmount());
    }
  });
});

