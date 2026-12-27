// @vitest-environment jsdom
import { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { evidenceReport, evidenceStatus, inspectDrc, inspectNetlist, readDrawing, readNetlist } from '../data/boardEvidence';
import { SAMPLE_BUGGY_ORCAD_TRIPLE, SAMPLE_CLEAN_ORCAD_TRIPLE } from '../utils/orcadAuditor';
import { BoardEvidence } from './BoardEvidence';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const notes = ['BRD-1 Rev B', 'P1 U1.49 与供电核对', 'R03 内核供电异常', '间距规则待回查，豁免 1 项', '移除错误的直连', '断电复核两端无直连'];
const textFile = (name: string, content: string) => ({ name, size: content.length, text: async () => content } as File);
const netFiles = Object.entries(SAMPLE_BUGGY_ORCAD_TRIPLE).map(([k,v]) => textFile(k.toUpperCase() + '.DAT', v));
const png = { name: 'secret.png', size: 400, slice: () => ({
  arrayBuffer: async () => new Uint8Array([137,80,78,71,13,10,26,10]).buffer,
}) } as unknown as File;

describe('local board review', () => {
  it('distinguishes unsupported reports, conflicting totals, individual lines and explicit zero', () => {
    expect(inspectDrc('generic errors: 0').recognized).toBe(false);
    expect(inspectDrc('DRC report\n').recognized).toBe(false);
    expect(inspectDrc('\n\nDRC report\nTotal DRC errors: 0\nSpacing warning').count).toBeNull();
    expect(inspectDrc('\n\nDRC report\nTotal DRCs: 0').excerpts[0]).toMatch(/^3 /);
    expect(inspectDrc('DRC report\n0 errors\nSpacing violation at x=192').count).toBeNull();
    expect(inspectDrc('Total DRCs: 0\nTotal DRCs: 3').count).toBeNull();
    expect(inspectDrc('Total DRC violations: 0 (disabled)').count).toBeNull();
    expect(inspectDrc('Total DRC violations: 0').count).toBe(0);
    expect(inspectDrc('DRC 违规总数：12').count).toBe(12);
  });

  it('validates the entire netlist, chart format, and scope before any receipt', async () => {
    expect((await readNetlist(netFiles)).findings.some(f => f.ruleId.startsWith('R03'))).toBe(true);
    expect(inspectNetlist(SAMPLE_CLEAN_ORCAD_TRIPLE).summary).toContain('严重 0');
    await expect(readNetlist(netFiles.slice(0, 2))).rejects.toThrow('一次选齐');
    await expect(readNetlist([netFiles[0], netFiles[1], netFiles[1]])).rejects.toThrow('一次选齐');
    expect(() => inspectNetlist({ ...SAMPLE_BUGGY_ORCAD_TRIPLE, pstxprt: 'nonsense' })).toThrow('位号不全');
    expect(() => inspectNetlist({ ...SAMPLE_BUGGY_ORCAD_TRIPLE, pstxnet: '' })).toThrow('NODE_NAME');
    await expect(readDrawing(new File([], 'fake.pdf'))).rejects.toThrow();
  });

  it('rejects an unreadable image and truncated PDF even when their signatures match', async () => {
    vi.stubGlobal('createImageBitmap', vi.fn().mockRejectedValue(new Error('decode failed')));
    try {
      await expect(readDrawing(png)).rejects.toThrow('无法解码');
      const pdf = {
        size: 210, slice: () => ({
          arrayBuffer: async () => new Uint8Array([37,80,68,70,45]).buffer,
          slice: () => ({ text: async () => 'unfinished' }),
        }),
      } as unknown as File;
      await expect(readDrawing(pdf)).rejects.toThrow('PDF 尾部不完整');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('never credits a partial record or exports a malformed receipt', () => {
    const a = [...notes, 'PNG · 512 字节', inspectNetlist(SAMPLE_BUGGY_ORCAD_TRIPLE).summary,
      inspectDrc('DRC report\nSpacing rule violation').summary, new Date().toISOString()];
    expect(evidenceStatus(a).complete).toBe(true);
    expect(evidenceReport(a)).toContain('DRC 报告总数 未知');
    expect(evidenceReport(a)).toContain('不能据此放行');
    for (const k of a.keys()) {
      const invalid = [...a];
      invalid[k] = '';
      expect(evidenceStatus(invalid).complete).toBe(false);
      expect(evidenceReport(invalid)).toBe('');
    }
    expect(evidenceStatus(Array(10).fill('假的已通过记录')).complete).toBe(false);
  });

  it('keeps demo data separate, ignores stale file reads, requires confirmation and revokes a replaced receipt', async () => {
    const div = document.createElement('div');
    const root = createRoot(div);
    const revoke = vi.fn();
    vi.stubGlobal('URL', { createObjectURL: () => 'blob:local', revokeObjectURL: revoke });
    let latest = notes;
    function Harness() {
      const [a, setA] = useState(notes);
      return <BoardEvidence answers={a} onChange={next => { latest = next; setA(next); }} />;
    }
    const select = async (index: number, files: File[]) => {
      const input = div.querySelectorAll('input[type=file]')[index];
      Object.defineProperty(input, 'files', { value: files, configurable: true });
      await act(async () => { input.dispatchEvent(new Event('change', { bubbles: true })); });
    };
    try {
      act(() => root.render(<Harness />));
      const demo = div.querySelector('button')!;
      act(() => demo.click());
      expect(div.textContent).toContain('教学示例');
      act(() => demo.click());
      expect(latest).toEqual(notes);
      await select(0, [png]);
      await select(1, netFiles);
      let resolve!: (s: string) => void;
      const stale = new Promise<string>(done => { resolve = done; });
      await select(2, [{ name: 'old.txt', size: 30, text: () => stale } as File]);
      await select(2, [textFile('secret.txt', 'not a report')]);
      const checkbox = div.querySelector<HTMLInputElement>('input[type=checkbox]')!;
      expect(checkbox.disabled).toBe(true);
      await select(2, [textFile('secret.txt', 'DRC report\nTotal DRCs: 7\nSENSITIVE TEXT')]);
      await act(async () => { resolve('Total DRCs: 0'); });
      const submit = div.querySelector<HTMLButtonElement>('button.btn-primary')!;
      expect(submit.disabled).toBe(true);
      act(() => checkbox.click());
      act(() => submit.click());
      expect(evidenceStatus(latest).complete).toBe(true);
      expect(evidenceReport(latest)).toContain('DRC 报告总数 7');
      expect(latest.join('')).not.toMatch(/SENSITIVE|secret|STM32F407|FILE_TYPE/);
      expect(latest.length).toBeLessThanOrEqual(40);
      expect(latest.every(v => v.length <= 400)).toBe(true);
      await select(1, netFiles.slice(0, 1));
      expect(evidenceStatus(latest).complete).toBe(false);
      expect(div.textContent).toContain('一次选齐');
      expect(div.textContent).not.toContain('R03-');
    } finally {
      act(() => root.unmount());
      vi.unstubAllGlobals();
    }
    expect(revoke).toHaveBeenCalledWith('blob:local');
  });
});
