// @vitest-environment jsdom
import { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import { createDefaultProgress, exportProgressJson, parseProgressBackup } from '../utils/storage';
import { productSpec } from '../data/productSpec';
import { analyzeScope, makeScopeCsv, parseScopeCsv } from '../data/scopeCsv';
import { pendingScope, saveScopeRecord, scopeEvidenceKey, scopeHistory, scopeStatus } from '../data/scopeRecord';
import { studioKey } from '../data/studio';
import { ScopeLab } from './ScopeLab';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const spec = { ...productSpec('CTRL-MAIN Rev B', [], []), ready: true, key: 'CTRL-MAIN REV B/B/80/20/10' };
const other = { ...spec, board: 'OTHER Rev B', key: 'OTHER REV B/B/80/20/10' };
const diagnosis = '从阶跃终值和上升时间复核分压网络是否有异。';
const plan = '对照分压支路电流核实电阻是否同时错装为二倍。';
const settings = { probe: '10× 短地弹簧', channel: 'CH1 DC 20 MHz', scale: '1 V/div', rate: '25 MSa/s' };
const csv = (mode: 'normal' | 'fault' = 'normal') => makeScopeCsv(spec, mode).split('\r\n').slice(1).join('\n');
const analyze = (s: string) => analyzeScope(parseScopeCsv(s), spec);
const save = (a: string[] = [], mode: 'normal' | 'fault' = 'normal', rate = settings.rate) =>
  saveScopeRecord(a, spec, analyze(csv(mode)), 'declared', diagnosis, plan, { ...settings, rate });

describe('TP_SENSE waveform evidence', () => {
  it('requires actual capture settings at save and after a backup restore', () => {
    const result = analyze(csv());
    for (const capture of [undefined, { ...settings, rate:'未记录' }, { ...settings, scale:'  ' }]) {
      expect(saveScopeRecord([], spec, result, 'declared', diagnosis, plan, capture)).toEqual([]);
    }
    const old = save();
    old[12] = JSON.stringify(['未记录', '未记录']);
    expect(scopeStatus(old, spec).passed).toBe(false);
    expect(scopeEvidenceKey(old, spec)).toBe('');
    expect(scopeHistory(old).declared).toHaveLength(1);
  });

  it('refuses final excursions and short holds, including a single last-point recovery', () => {
    const rows = csv().trim().split('\n');
    const replace = (fromEnd: number) => rows.map((row, idx) =>
      idx === rows.length - fromEnd ? row.split(',')[0] + ',2.5' : row).join('\n');
    expect(() => analyze(replace(1))).toThrow(/末点 2.500 V/);
    expect(() => analyze(replace(2))).toThrow(/观察时间不足/);
    expect(() => analyze(replace(19))).toThrow(/观察时间不足/);
    expect(analyze(replace(26)).issues).toContain('settle');
  });

  it('does not interpolate across missing edge samples or silently skip invalid data', () => {
    const sparse = [...Array.from({length: 15}, (_, i) => [i - 14, 0]), [439.45, 3],
      ...Array.from({length: 22}, (_, i) => [500 + i * 80, 3])];
    expect(() => analyze('Time,CH1\nus,V\n' + sparse.join('\n'))).toThrow(/上升沿采样不足/);
    const gap = csv().split('\n').filter((_, i) => i < 130 || i > 162);
    expect(() => analyze(gap.join('\n'))).toThrow(/间隔过大/);
    expect(() => analyze(csv().trim() + '\n5000,ERR')).toThrow(/采样数据不完整/);
  });

  it('rejects sample relabeling and cross-board saves and keeps known faults blocked during retest', () => {
    const sample = analyze(makeScopeCsv(spec, 'normal'));
    expect(saveScopeRecord([], spec, sample, 'declared', diagnosis, plan)).toEqual([]);
    expect(saveScopeRecord([], other, analyze(csv()), 'declared', diagnosis, plan)).toEqual([]);
    const first = save();
    const key = scopeEvidenceKey(first, spec);
    expect(key).toBeTruthy();
    expect(scopeEvidenceKey(first, other)).toBe('');
    expect(scopeEvidenceKey(save(first), spec)).not.toBe(key);
    expect(scopeEvidenceKey(pendingScope(first, spec), spec)).toBe('');
    const pending = pendingScope(save(first, 'fault'), spec);
    const practiced = saveScopeRecord(pending, spec, sample, 'sample', diagnosis, plan);
    expect(scopeStatus(practiced, spec)).toMatchObject({ pending: true, measured: true, passed: false });
    expect(scopeEvidenceKey(practiced, spec)).toBe('');
    expect(scopeStatus(save(practiced), spec)).toMatchObject({ pending: false, measured: true, passed: true });
  });

  it('round-trips per-capture metadata within the backup budget, with v1 retained for comparison', () => {
    const first = save();
    const old = ['scope-v1', ...first.slice(1, 11)];
    expect(scopeHistory(old).declared).toHaveLength(1);
    expect(scopeStatus(old, spec).summary).toContain('需重新导入');
    expect(scopeEvidenceKey(old, spec)).toBe('');
    expect(scopeHistory(save(old)).declared[1].capture).toBeUndefined();
    let rows = save(first, 'normal', '100 MSa/s');
    for (const mode of ['normal', 'fault'] as const) {
      rows = saveScopeRecord(rows, spec, analyze(makeScopeCsv(spec, mode)), 'sample', diagnosis, plan);
    }
    const id = studioKey('scope');
    const exported = exportProgressJson({ ...createDefaultProgress(), labResponses: { [id]: rows } });
    expect(exported).not.toContain('Time,CH1');
    const parsed = parseProgressBackup(exported);
    if (!parsed.ok) throw new Error(parsed.error);
    const restored = parsed.data.labResponses![id];
    expect(restored).toEqual(rows);
    expect(scopeHistory(restored).declared.map(r => r.capture?.rate)).toEqual(['100 MSa/s', '25 MSa/s']);
    expect(scopeStatus(restored, spec).report).toMatch(/100 MSa\/s[\s\S]+25 MSa\/s/);
    expect(scopeEvidenceKey(restored.slice(0, -1), spec)).toBe('');
  });

  it('keeps preview separate and resets proof on file, column, board and in-flight read changes', async () => {
    const div = document.createElement('div');
    const root = createRoot(div);
    let answers = save();
    const noop = () => {};
    function Harness({ changed }: { changed: boolean }) {
      const [raw, setRaw] = useState(answers);
      const board = changed ? other : spec;
      return <ScopeLab spec={board} boardInput={board.board} onBoardChange={noop} answers={raw}
        save={next => { answers = next; setRaw(next); }} goDesign={noop} goProduct={noop} goReview={noop} preview={noop} />;
    }
    const input = (read = async () => csv()) => {
      const file = div.querySelector('input[type=file]')!;
      Object.defineProperty(file, 'files', { configurable: true, value: [{ name:'case.csv', size:100, text:read }] });
      file.dispatchEvent(new Event('change', { bubbles:true }));
    };
    const confirmation = () => div.querySelector<HTMLInputElement>('input[type=checkbox]')!;
    try {
      await act(async () => root.render(<Harness changed={false} />));
      expect(div.querySelector<HTMLInputElement>('input[placeholder*="MSa/s"]')?.value).toBe(settings.rate);
      await act(async () => input(async () => csv().trim() + '\n3241.5,2.5'));
      expect(confirmation()).toBeNull();
      expect(div.querySelector('svg[aria-label="不能判定的波形采样点"]')).not.toBeNull();
      expect(div.textContent).toContain('末点 2.500 V');
      await act(async () => input(async () => csv('fault')));
      expect(confirmation().checked).toBe(false);
      expect(div.textContent).toContain('本次预览');
      expect(scopeStatus(answers, spec).passed).toBe(true);
      await act(async () => confirmation().click());
      expect(scopeStatus(answers, spec).pending).toBe(true);
      await act(async () => input());
      expect(confirmation().checked).toBe(false);
      await act(async () => confirmation().click());
      await act(async () => { div.querySelector('select')!.dispatchEvent(new Event('change', { bubbles:true })); });
      expect(confirmation().checked).toBe(false);
      await act(async () => confirmation().click());
      await act(async () => root.render(<Harness changed />));
      expect(confirmation()).toBeNull();
      expect(div.textContent).not.toContain('case.csv');
      let done!: (x: string) => void;
      const delayed = new Promise<string>(resolve => { done = resolve; });
      await act(async () => input(() => delayed));
      await act(async () => root.render(<Harness changed={false} />));
      await act(async () => done(csv()));
      expect(div.textContent).not.toContain('case.csv');
    } finally {
      await act(async () => root.unmount());
    }
  });
});
