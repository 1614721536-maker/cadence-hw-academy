// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { LAB_GROUP, LABS } from '../data/engineeringLabs';
import { loadProgress, parseProgressBackup, exportProgressJson, createDefaultProgress } from '../utils/storage';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root;
let el: HTMLDivElement;

function click(text: string) {
  const button = [...el.querySelectorAll('button')].find(b => b.textContent?.includes(text));
  if (!button) throw new Error('Missing control ' + text);
  act(() => button.click());
}

function type(node: HTMLInputElement | HTMLTextAreaElement, value: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(node), 'value')!.set!.call(node, value);
    node.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

describe('engineering lab entry and study records', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    el = document.createElement('div');
    document.body.appendChild(el);
    root = createRoot(el);
    act(() => root.render(<App />));
  });
  afterEach(() => {
    act(() => root.unmount());
    el.remove();
    vi.restoreAllMocks();
  });

  it('restores answers per lab, exports the evidence and preserves the pass on retry', () => {
    click('独立工程实训 · ' + LABS.length + ' 关');
    click('核对答案');
    expect(el.textContent).toContain('尚未作答');
    const fields = el.querySelectorAll<HTMLInputElement>('.lab-input input');
    type(fields[0], '4.3');
    type(fields[1], '106.7');
    act(() => el.querySelectorAll<HTMLInputElement>('.lab-choice input')[2].click());
    click('核对答案');
    expect(el.textContent).toContain('3 / 3 正确');
    type(el.querySelector('.engineering-labs textarea')!, '散热余量不足');
    const progress = loadProgress();
    expect(progress.labResponses?.budget).toEqual(['4.3', '106.7', '2']);
    expect(progress.projectStepStatus?.[LAB_GROUP]?.budget).toBe('guided');
    expect(progress.lessonNotes['lab-budget']).toBe('散热余量不足');
    expect(parseProgressBackup(exportProgressJson(progress))).toMatchObject({ok: true, data: progress});
    click('OrCAD 审图');
    expect(el.textContent).not.toContain('3 / 3 正确');
    click('检查 C 版');
    expect(el.textContent).toContain('R13 不适用');
    click('ECO 改板');
    click('对比 A → B2');
    expect(el.textContent).toContain('0 个网络变化');
    click('需求与选型');
    expect(el.querySelector<HTMLInputElement>('.lab-input input')?.value).toBe('4.3');
    click('核对答案');
    click('重新练习');
    expect(loadProgress().labResponses?.budget).toEqual([]);
    expect(el.textContent).toContain('已通过 1 / ' + LABS.length);
  });

  it('lets the learner revise an incorrect prediction, save findings and restart without overwriting notes', () => {
    click('独立工程实训 · ' + LABS.length + ' 关');
    click('PMU 测量');
    const field = (i: number) => el.querySelectorAll<HTMLInputElement>('.lab-input input')[i];
    type(field(0), 'x');
    click('提交预测');
    expect(el.querySelector('.lab-data')).toBeNull();
    type(field(0), '2');
    click('提交预测');
    expect(el.querySelector('.lab-data')?.textContent).toContain('0.400 V');
    const probe = el.querySelector<HTMLDetailsElement>('.lab-experiment details')!;
    expect(probe.open).toBe(false);
    act(() => probe.querySelector('summary')!.click());
    expect(probe.open).toBe(true);
    expect(probe.textContent).toContain('A 限流');
    type(field(1), '.8');
    act(() => el.querySelectorAll<HTMLInputElement>('.lab-choice input')[1].click());
    click('核对答案');
    expect(el.textContent).toContain('2 / 3 正确');
    expect(loadProgress().projectStepStatus?.[LAB_GROUP]?.pmu).toBeUndefined();
    type(field(0), '5');
    click('核对答案');
    expect(el.textContent).toContain('3 / 3 正确');
    click('插入本关记录模板');
    const note = loadProgress().lessonNotes['lab-pmu'];
    expect(note).toContain('端口实测');
    expect(loadProgress().labResponses?.pmu).toEqual(['5', '.8', '1']);
    click('Kelvin 四线');
    expect(el.querySelector('.lab-data')).toBeNull();
    click('PMU 测量');
    expect(field(1).value).toBe('.8');
    expect(el.textContent).not.toContain('插入本关记录模板');
    click('核对答案');
    click('重新练习');
    expect(el.querySelector('.lab-data')).toBeNull();
    expect(loadProgress().lessonNotes['lab-pmu']).toBe(note);
    expect(loadProgress().projectStepStatus?.[LAB_GROUP]?.pmu).toBe('guided');
  });

  it('preserves v47 answers while asking for the new PMU and hold checks only once', () => {
    const original = {
      ...createDefaultProgress(),
      labResponses: { 'ate-dps-sense': ['2.40', '1.35', '2'], 'ate-digital-vector': ['6.8', '19.2', '1'], 'ate-4q-pmu': ['1.7', '0.33', '0'] },
      projectStepStatus: { [LAB_GROUP]: { 'ate-dps-sense': 'guided', 'ate-digital-vector': 'guided', 'ate-4q-pmu': 'guided', budget: 'guided' } },
    };
    const migrated = parseProgressBackup(JSON.stringify(original));
    if (!migrated.ok) throw new Error(migrated.error);
    expect(migrated.data.labResponses).toEqual(original.labResponses);
    expect(migrated.data.projectStepStatus?.[LAB_GROUP]).toEqual({
      'ate-dps-sense': 'read', 'ate-digital-vector': 'read', 'ate-4q-pmu': 'read', budget: 'guided',
    });
    const finished = parseProgressBackup(JSON.stringify({
      ...original, labResponses: {
        'ate-dps-sense': ['2.40', '1.35', '2', '1.53'],
        'ate-digital-vector': ['6.8', '19.2', '1', '11.7', '1'],
        'ate-4q-pmu': ['1.7', '0.33', '0', '3.15'],
      },
    }));
    expect(finished.ok && finished.data.projectStepStatus).toEqual(original.projectStepStatus);
  });

  it('keeps a v48 PMU pass on restart, reload and backup import', () => {
    click('独立工程实训 · ' + LABS.length + ' 关');
    click('四象限 PMU');
    const field = (i: number) => el.querySelectorAll<HTMLInputElement>('.lab-input input')[i];
    type(field(0), '1.7');
    click('提交预测');
    type(field(1), '0.33');
    act(() => el.querySelector<HTMLInputElement>('.lab-choice input')!.click());
    type(field(2), '3.15');
    click('核对答案');
    const status = () => loadProgress().projectStepStatus?.[LAB_GROUP]?.['ate-4q-pmu'];
    expect(status()).toBe('guided');
    click('重新练习');
    expect(field(0).value).toBe('');
    expect(status()).toBe('guided');
    type(field(0), '1');
    const restored = parseProgressBackup(exportProgressJson(loadProgress()));
    expect(restored.ok && restored.data.projectStepStatus?.[LAB_GROUP]?.['ate-4q-pmu']).toBe('guided');
  });

  it('accepts legacy backups and rejects malformed new records', () => {
    const old = createDefaultProgress();
    expect(parseProgressBackup(JSON.stringify(old)).ok).toBe(true);
    expect(parseProgressBackup(JSON.stringify({ ...old, labResponses: { eco: [false] } })).ok).toBe(false);
  });

  it('downloads a CSV and a single-lab report without other progress or tutor secrets', async () => {
    const blobs: Blob[] = [];
    const oldUrl = window.URL;
    class FakeURL extends oldUrl {
      static createObjectURL(blob: Blob) { blobs.push(blob); return 'blob:mock'; }
      static revokeObjectURL() {}
    }
    vi.stubGlobal('URL', FakeURL);
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    try {
      click('独立工程实训 · ' + LABS.length + ' 关');
      type(el.querySelector('.engineering-labs textarea')!, '其他关卡笔记');
      click('量产复盘');
      type(el.querySelector('.engineering-labs textarea')!, '待复核 P07');
      click('数据 CSV');
      click('导出本关记录');
      const contents = await Promise.all(blobs.map(blob => new Promise<string>(resolve => {
        const r = new FileReader();
        r.onload = () => resolve(String(r.result));
        r.readAsText(blob);
      })));
      expect(contents).toHaveLength(2);
      expect(contents[0].trim().split(/\r?\n/)).toHaveLength(12);
      expect(contents[1]).toContain('待复核 P07');
      expect(contents[1]).not.toContain('其他关卡笔记');
    } finally { vi.unstubAllGlobals(); }
  });
});
