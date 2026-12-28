// @vitest-environment jsdom
import { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import { AfeFaultLab, AfePath } from './AfeTraining';
import { faultBoard, faultProgress, newFaultSession } from '../data/afeFault';
import { BOARD_AFE_PARTS, c1Budget } from '../data/afeParts';
import { productSpec } from '../data/productSpec';
import { BOARD_TEST_POINTS, productBoardState, PRODUCT_CHECKS, productDeliverableText } from '../data/productBoard';
import { PROJECT_PARTS } from '../data/projectParts';
import { studioKey } from '../data/studio';
import { createDefaultProgress, exportProgressJson, parseProgressBackup } from '../utils/storage';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const spec = productSpec('', [], []);

describe('AFE 整板器件与排障盲测', () => {
  it('uses one model for project tutor and studio and separates open, bypass and value changes', () => {
    expect(BOARD_AFE_PARTS.map(p => p.ref)).toEqual(['D_AIN', 'R1', 'R2', 'C1', 'U_BUF', 'C_BUF', 'R_ISO', 'C_ADC']);
    const report = productDeliverableText([], spec);
    for (const p of BOARD_AFE_PARTS) {
      const entry = PROJECT_PARTS['l2-b5'].find(x => x.ref === p.ref)!;
      for (const mode of [p.ifRemoved, p.ifShorted, p.ifChanged]) {
        expect(entry.failure).toContain(mode);
        expect(report).toContain(mode);
      }
      expect(entry.choice).toBe(p.normal(spec));
      expect(report).toContain(p.retest);
    }
    expect(BOARD_TEST_POINTS.find(p => p.tp === 'TP_AMP')?.net).toContain('R_ISO 前');
    expect(BOARD_TEST_POINTS.find(p => p.tp === 'TP_ADC')?.net).toContain('R_ISO 后');
    const budget = c1Budget({ ...spec, c1: 11.5, tauUs: 184 });
    expect(budget.design).toBeCloseTo(470.70, 2);
    expect(budget.bom).toBeCloseTo(449.31, 2);
  });

  it('does not accept an anonymous board record', () => {
    const note = '只用于软件验证的完整说明与模拟测量。';
    const raw = ['', ...PRODUCT_CHECKS.map(q => String(q.expected)), note, note, note, 'checked'];
    const state = productBoardState(raw, spec);
    expect(state.passed).toBe(false);
    expect(state.fresh).toBe(true);
    expect(state.update(1, '0')[0]).toBe(spec.key);
    expect(state.update(1, '0')[9]).toBe('');
  });

  it('requires a distinguishing measurement, a correct diagnosis and both numbers', () => {
    let raw = newFaultSession(0);
    const update = (field: Parameters<ReturnType<typeof faultBoard>['edit']>[0], value?: string) => {
      raw = faultBoard(raw).edit(field, value);
    };
    update('probe', '0');
    update('choice', '0');
    update('value', '16');
    update('target', '351.56');
    update('submit');
    expect(faultBoard(raw).ready).toBe(false);
    update('probe', '1');
    expect(faultBoard(raw).measured[1].reading).toBe('150 µA');
    update('choice', '1');
    update('submit');
    expect(faultBoard(raw).passed).toBe(false);
    update('choice', '0');
    update('target', '703.11');
    update('submit');
    expect(faultBoard(raw).passed).toBe(false);
    update('target', '351.56');
    update('submit');
    expect(faultBoard(raw).passed).toBe(true);
    update('value', '0');
    expect(faultBoard(raw).checked).toBe(false);
  });

  it('persists shuffled blind boards and excludes malformed or partial records from credits', () => {
    for (const seed of [0, 1, 2, 3]) {
      let raw = newFaultSession(seed);
      for (let id = 0; id < 4; id++) {
        const slow = id < 2;
        raw = faultBoard(raw, id).edit('probe', slow ? '1' : '0');
        const first = faultBoard(raw).measured[0].reading === (slow ? '150 µA' : '3.00 V');
        raw = faultBoard(raw).edit('choice', first ? '0' : '1');
        raw = faultBoard(raw).edit('value', slow ? first ? '16' : '32' : first ? '3' : '0');
        raw = faultBoard(raw).edit('target', slow ? '351.56' : '1.496');
        raw = faultBoard(raw).edit('submit');
      }
      const key = studioKey('afe-fault');
      const data = { ...createDefaultProgress(), labResponses: { [key]: raw } };
      const backup = parseProgressBackup(exportProgressJson(data));
      if (!backup.ok) throw new Error(backup.error);
      const progress = faultProgress(backup.data.labResponses![key]);
      expect(progress.passed).toBe(4);
      expect(progress.text).toContain('150 µA');
      expect(progress.text).toContain('75 µA');
      expect(faultProgress(raw.slice(0, -1)).passed).toBe(0);
      expect(faultProgress([raw[0], 'x', ...raw.slice(2)]).passed).toBe(0);
    }
  });

  it('renders the correct open and bypass symptoms and gives feedback on ambiguous readings', () => {
    const box = document.createElement('div');
    const root = createRoot(box);
    function Lab() {
      const [answers, save] = useState(newFaultSession(0));
      return <><AfePath spec={spec}/><AfeFaultLab answers={answers} save={save}/></>;
    }
    const click = (label: string) => act(() => {
      const btn = [...box.querySelectorAll('button')].find(b => b.textContent?.includes(label));
      if (!btn) throw new Error(label);
      btn.click();
    });
    try {
      act(() => root.render(<Lab/>));
      click('R_ISO');
      click('查看预测');
      expect(box.textContent).toContain('串联通路开路');
      click('短接或旁路');
      click('查看预测');
      expect(box.textContent).toContain('0 Ω 跨接');
      click('输入减半');
      expect(box.textContent).toContain('仍有两种可能');
      click('分压支路稳态电流');
      expect(box.textContent).toContain('150 µA · 可区分');
      click('慢边沿 · 乙');
      expect(box.textContent).not.toContain('150 µA · 可区分');
      click('分压支路稳态电流');
      expect(box.textContent).toContain('75 µA · 可区分');
    } finally {
      act(() => root.unmount());
    }
  });
});
