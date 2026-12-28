// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import {
  appendBoardHistory, diffBoardRevisions, evidenceReport, evidenceStatus,
  inspectDrc, inspectNetlist, parseBoardHistory, sameBoard,
} from '../data/boardEvidence';
import { studioKey } from '../data/studio';
import { SAMPLE_CLEAN_ORCAD_TRIPLE } from '../utils/orcadAuditor';
import { createDefaultProgress, exportProgressJson, parseProgressBackup } from '../utils/storage';
import { BoardEvidence } from './BoardEvidence';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const notes = ['CTRL-1 Rev B', 'P1 电源与地网核对完成', '网表端点逐一核实', '已核对未布线和豁免', '更正原理图连接', '复测结果符合要求'];
const receipt = [...notes, 'PNG · 4096 字节', inspectNetlist(SAMPLE_CLEAN_ORCAD_TRIPLE).summary,
  inspectDrc('Total DRCs: 0').summary, '2026-12-27T12:00:00.000Z'];
const blocked = 'CTRL-1 Rev A|2026-12-27T11:00:00.000Z|10|12|2|1|0|unknown|action_required|复查原理图连接';

describe('board revision evidence', () => {
  it('rejects implausible receipts and explicitly skipped zero-count reports', () => {
    expect(inspectDrc('DRC status: Not run\nTotal DRCs: 0').count).toBeNull();
    expect(inspectDrc('设计规则检查：未执行\n违规总数：0').count).toBeNull();
    for (const [idx, value] of [
      [6, 'PNG · 10 字节'], [6, 'PDF · 99999999 字节'], [7, '9'.repeat(310) + receipt[7]],
      [8, '99999999 行 · DRC 报告总数 0'], [9, '2026-02-30T12:00:00.000Z'],
    ] as const) {
      const copy = [...receipt];
      copy[idx] = value;
      expect(evidenceStatus(copy).verifiedPass).toBe(false);
      expect(evidenceReport(copy)).toBe('');
    }
  });

  it('uses valid counts after backup restore and never credits another board or a stale snapshot', () => {
    const p = createDefaultProgress();
    p.labResponses = { [studioKey('board-hist')]: appendBoardHistory([blocked.replace('action_required', 'verified')], receipt) };
    const result = parseProgressBackup(exportProgressJson(p));
    if (!result.ok) throw new Error(result.error);
    const [first, last] = parseBoardHistory(result.data.labResponses![studioKey('board-hist')]);
    expect(first.stage).toBe('action_required');
    expect(diffBoardRevisions(first, last).remediated).toBe(true);
    expect(diffBoardRevisions(first, { ...last, revCode: 'CTRL-2 Rev C' }).remediated).toBe(false);
    expect(diffBoardRevisions(first, { ...last, timestamp: first.timestamp }).remediated).toBe(false);
    expect(sameBoard('CTRL-1 Rev.B', 'CTRL-1 Rev A')).toBe(true);
    expect(parseBoardHistory([
      blocked.replace('|12|', '|NaN|'), blocked.replace('|12|', '|-1|'),
      blocked.replace('action_required', 'constructor'), blocked.replace('unknown', 'error'),
    ])).toHaveLength(0);
  });

  it('shows the intermediate steps and revokes files and confirmation on external restore', async () => {
    const div = document.createElement('div');
    const root = createRoot(div);
    const render = (a: string[]) => act(() => root.render(<BoardEvidence answers={a} onChange={() => {}} history={[blocked]} />));
    const stage = () => div.querySelector('[aria-current="step"]')?.textContent;
    const file = (name: string, text: string) => ({ name, size: text.length, text: async () => text });
    const select = async (index: number, files: unknown[]) => {
      const input = div.querySelectorAll('input[type=file]')[index];
      Object.defineProperty(input, 'files', { value: files, configurable: true });
      await act(async () => { input.dispatchEvent(new Event('change', { bubbles: true })); });
    };
    vi.stubGlobal('URL', { createObjectURL: () => 'blob:local', revokeObjectURL: vi.fn() });
    try {
      render(notes);
      await select(0, [{ name: 'private.png', size: 400, slice: () => ({
        arrayBuffer: async () => new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]).buffer,
      }) }]);
      await select(1, Object.entries(SAMPLE_CLEAN_ORCAD_TRIPLE).map(([name, data]) => file(name + '.dat', data)));
      await select(2, [file('private.txt', 'Total DRCs: 0')]);
      expect(stage()).toContain('已完成审查');
      const check = div.querySelector<HTMLInputElement>('input[type=checkbox]')!;
      act(() => check.click());
      expect(stage()).toContain('已完成整改');
      render(['CTRL-2 Rev C', ...notes.slice(1)]);
      expect(check.checked).toBe(false);
      expect(check.disabled).toBe(true);
      expect(div.textContent).not.toContain('private');
      expect(div.textContent).toContain('本次材料 0/3');
    } finally {
      act(() => root.unmount());
      vi.unstubAllGlobals();
    }
  });
});
