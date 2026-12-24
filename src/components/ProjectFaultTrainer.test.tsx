// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { PROJECT_FAULT_CASES, faultCasesForProject } from '../data/projectFaultCases';
import { answerOfflineQuestion, resolveStudyContext } from '../utils/tutor';
import {
  createDefaultProgress,
  exportProgressJson,
  loadProgress,
  parseProgressBackup,
} from '../utils/storage';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let el: HTMLDivElement;

function clickButton(text: string) {
  const btn = [...el.querySelectorAll('button')].find((b) => b.textContent?.includes(text));
  if (!btn) throw new Error(`Missing button containing: ${text}`);
  act(() => btn.click());
}

describe('Level 1-3 unknown fault training data integrity and safety boundaries', () => {
  it('provides at least 2 independent cases per level (9 total across Levels 1-3) without leaking root cause in initial symptom', () => {
    expect(PROJECT_FAULT_CASES.length).toBeGreaterThanOrEqual(6);
    for (const pid of ['proj-l1', 'proj-l2', 'proj-l3'] as const) {
      expect(faultCasesForProject(pid).length, pid).toBeGreaterThanOrEqual(2);
    }

    const bannedMetaphors = ['水池', '水库', '溢洪道', '水龙头', '蓄水池', '储水', '补水'];
    const ids = new Set<string>();
    for (const fc of PROJECT_FAULT_CASES) {
      expect(ids.has(fc.id)).toBe(false);
      ids.add(fc.id);

      // Initial symptom & title must NEVER leak the hidden root cause!
      const initialPrompt = `${fc.title}\n${fc.symptom}\n${fc.testCondition}`;
      for (const term of fc.forbiddenLeakTerms) {
        expect(initialPrompt, `${fc.id} leaked "${term}" in initial symptom`).not.toContain(term);
      }

      // Every case has discriminating + low-value probes, balanced 4 options, and explicit safety warning
      expect(fc.probes.length, fc.id).toBeGreaterThanOrEqual(5);
      expect(fc.probes.some((p) => p.diagnosticValue === 'high'), fc.id).toBe(true);
      expect(fc.probes.some((p) => p.diagnosticValue === 'low' || p.diagnosticValue === 'medium'), fc.id).toBe(true);
      expect(fc.rootCauseOptions, fc.id).toHaveLength(4);
      expect(fc.repairOptions, fc.id).toHaveLength(4);
      expect(fc.evidenceItems.filter((e) => e.required).length, fc.id).toBeGreaterThanOrEqual(2);
      expect(fc.postRepairChecks.length, fc.id).toBeGreaterThanOrEqual(3);
      expect(fc.safetyWarning, fc.id).toContain('离线模拟');

      const allText = JSON.stringify(fc);
      for (const word of bannedMetaphors) {
        expect(allText, `${fc.id} contains banned metaphor ${word}`).not.toContain(word);
      }
    }

    // Level 3 HV/interlock safety: TB_PG case strictly forbids bypassing interlock
    const tbCase = PROJECT_FAULT_CASES.find((c) => c.id === 'l3-f2')!;
    expect(tbCase.safetyWarning).toContain('严禁短接或旁路 TB_PG 联锁');
    expect(tbCase.repairOptions[tbCase.correctRepair].label).toContain('复原全部 0 Ω 电阻');
  });

  it('validates faultTraining persistence and rejects malformed backups while keeping legacy backups valid', () => {
    const legacy = createDefaultProgress();
    expect(parseProgressBackup(JSON.stringify(legacy)).ok).toBe(true);

    const withFault = {
      ...legacy,
      faultTraining: {
        'l1-f1': {
          revealedProbes: ['tp1-both', 'cc1-cc2-res', 'tp1-both'],
          predictions: { 'tp1-both': '0|两面均约为 5.00 V' },
          selectedRootCause: 1,
          selectedEvidence: ['e1', 'e2'],
          selectedRepair: 1,
          passed: true,
          attempts: 2,
          note: '复核完毕',
        },
      },
    };
    const roundTrip = parseProgressBackup(exportProgressJson(withFault));
    expect(roundTrip.ok).toBe(true);
    if (roundTrip.ok) {
      expect(roundTrip.data.faultTraining?.['l1-f1'].revealedProbes).toEqual(['tp1-both', 'cc1-cc2-res']);
      expect(roundTrip.data.faultTraining?.['l1-f1'].passed).toBe(true);
    }

    expect(
      parseProgressBackup(
        JSON.stringify({
          ...legacy,
          faultTraining: { 'l1-f1': { revealedProbes: 'bad', predictions: {}, passed: true, attempts: 0 } },
        })
      ).ok
    ).toBe(false);
  });
});

describe('ProjectFaultTrainer interactive workflow (predict -> reveal -> diagnose -> retry -> reset -> export)', () => {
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

  it('keeps Level 0 ProbePractice intact and runs full Level 1 unknown fault workflow without initial leak', async () => {
    // Navigate to Projects
    clickButton('4 级实战工坊');
    // Level 0 keeps existing ProbePractice
    clickButton('模拟排故练习');
    expect(el.textContent).toContain('按住 SW1');

    // Switch to Level 1
    const l1Card = [...el.querySelectorAll('[role="button"]')].find((node) =>
      node.textContent?.includes('Level 1')
    ) as HTMLElement;
    expect(l1Card).toBeTruthy();
    act(() => l1Card.click());

    // Enter unknown fault training tab
    clickButton('未知故障排故 (0/3)');
    expect(el.querySelector('[data-testid="project-fault-trainer"]')).not.toBeNull();

    // Verify ZERO initial leakage of root cause or unrevealed readings
    const symptomText = el.querySelector('[data-testid="fault-symptom-box"]')?.textContent ?? '';
    expect(symptomText).not.toContain('R_CC2');
    expect(el.querySelector('[data-testid="revealed-readings-list"]')).toBeNull();
    expect(el.querySelector('[data-testid="fault-post-checks"]')).toBeNull();

    // Diagnosis form is locked until >= 2 probes are measured
    expect(el.querySelector('[data-testid="fault-diagnosis-form"]')?.textContent).toContain('至少完成 2 个测点');

    // Probe 1: must predict before reveal
    const p1 = el.querySelector<HTMLButtonElement>('[data-testid="probe-btn-tp1-both"]')!;
    act(() => p1.click());
    expect(el.querySelector('[data-testid="fault-predict-box"]')).not.toBeNull();
    const predRadios1 = el.querySelectorAll<HTMLInputElement>('[data-testid="fault-predict-box"] input[type="radio"]');
    act(() => predRadios1[0].click());
    clickButton('提交预测并读取模拟值');
    expect(el.querySelector('[data-testid="revealed-readings-list"]')?.textContent).toContain('翻转 180° 后 0.00 V');

    // Probe 2: CC1/CC2 resistance
    const p2 = el.querySelector<HTMLButtonElement>('[data-testid="probe-btn-cc1-cc2-res"]')!;
    act(() => p2.click());
    const predRadios2 = el.querySelectorAll<HTMLInputElement>('[data-testid="fault-predict-box"] input[type="radio"]');
    act(() => predRadios2[0].click());
    clickButton('提交预测并读取模拟值');
    expect(el.querySelector('[data-testid="revealed-readings-list"]')?.textContent).toContain('OL（开路');

    // Submit WRONG root cause first -> should explain contradiction & allow retry
    const form = el.querySelector('[data-testid="fault-diagnosis-form"]')!;
    const rootRadios = form.querySelectorAll<HTMLInputElement>('input[name="root-l1-f1"]');
    const evChecks = form.querySelectorAll<HTMLInputElement>('input[type="checkbox"]');
    const repairRadios = form.querySelectorAll<HTMLInputElement>('input[name="repair-l1-f1"]');

    act(() => rootRadios[0].click()); // wrong (F1)
    act(() => evChecks[0].click());
    act(() => repairRadios[0].click()); // wrong (short CC1/CC2)
    clickButton('提交诊断与修复方案');

    expect(form.textContent).toContain('与实测证据矛盾');
    expect(form.textContent).toContain('违背 USB-C 规范');
    expect(loadProgress().faultTraining?.['l1-f1']?.passed).toBe(false);
    expect(loadProgress().faultTraining?.['l1-f1']?.attempts).toBe(1);

    // Retry with CORRECT root cause + evidence + repair
    act(() => rootRadios[1].click());
    act(() => evChecks[1].click());
    act(() => repairRadios[1].click());
    clickButton('提交诊断与修复方案');

    expect(el.querySelector('[data-testid="fault-post-checks"]')).not.toBeNull();
    expect(loadProgress().faultTraining?.['l1-f1']?.passed).toBe(true);
    expect(el.textContent).toContain('本级已通过 1 / 3 案');

    // Export auditable review record (without secrets)
    const blobs: Blob[] = [];
    const oldUrl = window.URL;
    class FakeURL extends oldUrl {
      static createObjectURL(blob: Blob) {
        blobs.push(blob);
        return 'blob:fault-test';
      }
      static revokeObjectURL() {}
    }
    vi.stubGlobal('URL', FakeURL);
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    try {
      clickButton('导出可复核排故记录');
      expect(blobs).toHaveLength(1);
      const text = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.readAsText(blobs[0]);
      });
      expect(text).toContain('L1-A');
      expect(text).toContain('已通过验收');
      expect(text).toContain('离线教学模拟');
    } finally {
      vi.unstubAllGlobals();
    }

    // Independent case reset wipes only this case cleanly
    clickButton('重做本案例');
    expect(loadProgress().faultTraining?.['l1-f1']).toBeUndefined();
    expect(el.querySelector('[data-testid="revealed-readings-list"]')).toBeNull();
  });

  it('keeps AI tutor context & offline coaching leak-free during unknown fault practice and covers new ATE digital topics', () => {
    const baseCtx = {
      section: 'projects' as const,
      lessonId: 's0-1',
      circuitBlockId: 'pmos-reverse' as const,
      projectId: 'proj-l1',
      projectTab: 'practice',
      faultCaseId: 'l1-f1',
      revealedFaultProbes: ['tp1-both'],
    };
    const resolved = resolveStudyContext(baseCtx);
    expect(resolved.summaryText).toContain('保密约束');
    expect(resolved.summaryText).toContain('翻转 180° 后 0.00 V');
    expect(resolved.summaryText).not.toContain('R_CC2');
    expect(resolved.summaryText).not.toContain('OL（开路');

    const offlineReply = answerOfflineQuestion('帮我分析下一步该测哪里？', baseCtx);
    expect(offlineReply).toContain('翻转 180° 后 0.00 V');
    expect(offlineReply).not.toContain('R_CC2');
    expect(offlineReply).not.toContain('OL（开路');

    // Verify new ATE digital topics & labs are retrievable by offline AI from global context
    const peReply = answerOfflineQuestion('解释 Pin Electronics DCL 主动负载 VCOM 和 50 欧驱动', {
      section: 'dashboard',
      lessonId: 's0-1',
      circuitBlockId: null,
      projectId: 'proj-l0',
    });
    expect(peReply).toContain('DCL');
    expect(peReply).toContain('VCOM');

    const q4Reply = answerOfflineQuestion('四象限 PMU Compliance 钳位在 Q4 Sink 的耗散功率怎么算？', {
      section: 'dashboard',
      lessonId: 's0-1',
      circuitBlockId: null,
      projectId: 'proj-l0',
    });
    expect(q4Reply).toContain('Compliance');
  });
});
