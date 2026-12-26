// @vitest-environment jsdom
import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SHEET_TASKS, sheetAnswerCorrect, sheetAnswerValid, sheetCoach, sheetReviewed } from '../data/datasheetLab';
import { DatasheetLab } from './DatasheetLab';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const solutions: Record<string, string[]> = {
  'sheet-ldo': ['feedback', '150', '300', 'limit', 'verify'],
  'sheet-pmos': ['drain', '2.586', '85', '.8', 'need'],
  'sheet-shift': ['right', 'axc', '180', '2', 'split'],
  'sheet-sense': ['a3', '15', '1.5', '5', 'trace'],
};

describe('data sheet reading checks and evidence', () => {
  it('checks the selected variants and accepted units for all four cases', () => {
    expect(SHEET_TASKS.map(t => t.id)).toEqual(Object.keys(solutions));
    for (const task of SHEET_TASKS) {
      expect(task.sources.length).toBeGreaterThan(0);
      for (const s of task.sources) {
        expect(s.url).toMatch(/^https:\/\/www\.(?:ti|aosmd)\.com\/.*\.pdf$/);
        expect(s.revision).toContain('Rev.');
        expect(s.facts.every(f => f.page > 0 && f.section && f.fact)).toBe(true);
      }
      const correct = solutions[task.id];
      expect(task.questions).toHaveLength(correct.length);
      task.questions.forEach((q, i) => {
        expect(sheetAnswerCorrect(q, correct[i])).toBe(true);
        expect(sheetAnswerCorrect(q, '')).toBe(false);
        if (q.kind === 'choice') {
          for (const key of Object.keys(q.options)) {
            expect(sheetAnswerCorrect(q, key)).toBe(key === correct[i]);
          }
          expect(sheetAnswerValid(q, '__proto__')).toBe(false);
        } else {
          for (const malformed of ['0xff', '1e2', '1 V', 'NaN', '−1', 'Infinity', ' ']) {
            expect(sheetAnswerValid(q, malformed)).toBe(false);
          }
        }
      });
      expect(sheetReviewed(task, [...correct, 'reviewed'])).toBe(true);
      expect(sheetReviewed(task, ['', ...correct.slice(1), 'reviewed'])).toBe(false);
      const coaching = sheetCoach(task.id, []);
      expect(coaching).toContain(task.sources[0].url);
      expect(coaching).not.toContain(task.questions[0].reason);
      expect(sheetCoach(task.id, [...correct, 'reviewed'])).toContain(task.verify);
    }
    expect(sheetAnswerCorrect(SHEET_TASKS[0].questions[1], '360')).toBe(false);
    expect(sheetAnswerCorrect(SHEET_TASKS[3].questions[3], '1.5')).toBe(false);
  });
});

describe('DatasheetLab answer and feedback flow', () => {
  let host: HTMLDivElement;
  let root: Root;
  const ask = vi.fn();
  const pass = vi.fn();
  const changed = vi.fn();
  function Review({ id, initial = [] }: { id: string; initial?: string[] }) {
    const [answers, setAnswers] = useState(initial);
    return <DatasheetLab taskId={id} answers={answers} onAsk={ask} onPass={pass}
      onChange={next => { setAnswers(next); changed(next); }} />;
  }
  function click(label: string) {
    const b = Array.from(host.querySelectorAll('button')).find(btn => btn.textContent?.includes(label));
    expect(b).toBeTruthy();
    act(() => b!.click());
  }
  function answer(i: number, value: string) {
    const group = host.querySelectorAll('fieldset')[i];
    const input = group.querySelector<HTMLInputElement>('input[type=text]');
    act(() => {
      if (input) {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
        input.dispatchEvent(new Event('input', { bubbles: true }));
      } else {
        group.querySelector<HTMLInputElement>('input[value="' + value + '"]')!.click();
      }
    });
  }
  beforeEach(() => {
    vi.clearAllMocks();
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
  });
  afterEach(() => {
    act(() => root.unmount());
    host.remove();
  });
  it('keeps feedback closed until fully answered and supports correcting a failed calculation', () => {
    act(() => root.render(<Review id="sheet-ldo" />));
    expect(host.querySelector('details')!.open).toBe(false);
    expect(host.querySelector('a')!.href).toMatch(/tps731\.pdf#page=3/);
    expect(host.textContent).not.toContain(SHEET_TASKS[0].questions[1].reason);
    click('问助教');
    expect(ask.mock.calls[0][0]).toContain('尚未提交');
    click('提交查表结果');
    expect(changed).not.toHaveBeenCalled();
    ['feedback', '360', '300 mW', 'limit', 'verify'].forEach((value, i) => answer(i, value));
    expect(host.querySelector('button[type=submit]')!.hasAttribute('disabled')).toBe(true);
    answer(2, '300');
    click('提交查表结果');
    expect(host.textContent).toContain('4 / 5 正确');
    expect(pass).not.toHaveBeenCalled();
    click('请助教复盘');
    expect(ask.mock.calls[1][0]).toContain('查边界');
    expect(sheetCoach('sheet-ldo', changed.mock.lastCall?.[0])).toContain(SHEET_TASKS[0].questions[1].reason);
    answer(1, '150');
    expect(host.querySelector('.sheet-feedback')).toBeNull();
    click('提交查表结果');
    expect(host.textContent).toContain('5 / 5 正确');
    expect(pass).toHaveBeenCalledTimes(1);
    expect(changed.mock.lastCall?.[0]).toEqual([...solutions['sheet-ldo'], 'reviewed']);
  });
  it('restores reviewed work without firing an extra pass or sending an AI question', () => {
    act(() => root.render(<Review id="sheet-shift" initial={[...solutions['sheet-shift'], 'reviewed']} />));
    expect(host.querySelectorAll('.sheet-right')).toHaveLength(5);
    expect(host.querySelectorAll('.sheet-paper')).toHaveLength(2);
    expect(pass).not.toHaveBeenCalled();
    expect(ask).not.toHaveBeenCalled();
  });
});
