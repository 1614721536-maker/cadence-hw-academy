// @vitest-environment jsdom
import { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import { INCIDENTS, incidentStatus, readIncident } from '../data/incidentLab';
import { IncidentLab } from './IncidentLab';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const solved = [
  ['rails,link', 'link,rails', '600', 'contact', 'replace', '100', 'accept', 'reviewed'],
  ['de,diff', 'de,diff', '16', 'early', 'complete', '2.5', 'accept', 'reviewed'],
  ['kelvin,pins', 'pins,kelvin', '380', 'pin', 'service', '80', 'hold', 'reviewed'],
];

describe('incident records', () => {
  it('rechecks measurements, cited evidence, decisions and explicit submission for every incident', () => {
    expect(incidentStatus(solved.flat()).complete).toBe(true);
    expect(incidentStatus([]).complete).toBe(false);
    solved.flat().forEach((_, i) => {
      const copy = solved.flat();
      copy[i] = '';
      expect(incidentStatus(copy).complete).toBe(false);
    });
    for (const [i, value] of [[0, 'rails,dc'], [1, 'rails,rails'], [2, '6e2'], [5, '100 mV'],
      [13, '4'], [22, 'mean']] as const) {
      const copy = solved.flat();
      copy[i] = value;
      expect(incidentStatus(copy).complete).toBe(false);
    }
    const reset = readIncident(solved.flat(), 1).reset();
    expect(reset.slice(8, 16)).toEqual(Array(8).fill(''));
    expect(readIncident(reset, 2).step).toBe(4);
  });

  it('gates the diagnosis, explains weak evidence and runs the three cases through fresh retests', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    let record: string[] = [];
    function App() {
      const [answers, change] = useState<string[]>([]);
      return <IncidentLab answers={answers} onChange={next => { record = next; change(next); }} />;
    }
    function click(text: string) {
      const b = Array.from(host.querySelectorAll('button')).find(btn => btn.textContent?.includes(text));
      expect(b, text).toBeTruthy();
      act(() => b!.click());
    }
    function pick(value: string) {
      act(() => host.querySelector<HTMLInputElement>('input[value="' + value + '"]')!.click());
    }
    function fill(value: string) {
      const input = host.querySelector<HTMLInputElement>('input[type=text]')!;
      act(() => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
        input.dispatchEvent(new Event('input', { bubbles: true }));
      });
    }
    try {
      act(() => root.render(<App />));
      INCIDENTS.forEach((item, i) => {
        const [opened, , reading, cause, action, repeat, verdict] = solved[i];
        click(item.code);
        expect(host.textContent).not.toContain(item.diagnosis.prompt);
        expect(host.querySelector('svg[role=img]')).toBeNull();
        for (const id of opened.split(',')) click(item.probes.find(p => p.id === id)!.label);
        if (i < 2) expect(host.querySelector('svg polyline')).toBeTruthy();
        fill(reading);
        if (i === 0) {
          click('万用表');
          pick('dc');
          pick('rails');
          click('核对测量证据');
          expect(host.textContent).toContain('积分时间');
          pick('dc');
          pick('rails');
        }
        opened.split(',').forEach(pick);
        click('核对测量证据');
        expect(host.textContent).toContain(item.diagnosis.prompt);
        pick(cause);
        click('提交诊断');
        expect(host.textContent).not.toContain('修复后记录');
        pick(action);
        click('执行模拟修复');
        expect(host.textContent).toContain('修复后记录');
        fill(repeat);
        if (i === 2) {
          pick('mean');
          click('提交复测判定');
          expect(host.textContent).toContain('平均值会掩盖');
        }
        pick(verdict);
        expect(incidentStatus(record).complete).toBe(false);
        click('提交复测判定');
        expect(host.textContent).toContain('本案排障训练通过');
      });
      expect(incidentStatus(record).complete).toBe(true);
      expect(record.length).toBeLessThanOrEqual(40);
      expect(record.every(x => x.length <= 400)).toBe(true);
      click('重做本案');
      click('确认重做');
      expect(incidentStatus(record).complete).toBe(false);
      expect(readIncident(record, 0).step).toBe(4);
    } finally {
      act(() => root.unmount());
      host.remove();
    }
  });
});
