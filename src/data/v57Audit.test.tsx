// @vitest-environment jsdom
import { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CIRCUIT_BLOCKS } from './circuitBlocks';
import { CORE_PART_DEEP_DIVES } from './corePartDeepDive';
import { CircuitBlocksView } from '../components/CircuitBlocksView';
import { CircuitBlockDiagram } from '../components/diagrams/CircuitBlockDiagrams';
import { ColdStartIncidentLab } from '../components/ColdStartIncidentLab';
import { EngineerStudio } from '../components/EngineerStudio';
import { parseColdCase } from './coldStartIncident';
import { RETEST_DRILLS, evaluateRetestDrills, submitRetestSet, updateRetestAnswer } from './retestDrills';
import { computeMasteryProfile } from './masteryProfile';
import { studioKey } from './studio';
import { resolveCoreDeepPartKey } from '../utils/schematicHighlight';
import { createDefaultProgress, exportProgressJson, parseProgressBackup } from '../utils/storage';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('v57 Codex Audit Remediation Verification', () => {
  it('WS1: syncs clicked SVG part with exact deep-dive detail, single-part SVG highlight, and AI tutor target in both directions', () => {
    const cases: { blockId: 'buck-basic' | 'can-transceiver' | 'i2c-pullup' | 'power-oring'; svgPart: string; expectedKey: string }[] = [
      { blockId: 'buck-basic', svgPart: 'COUT', expectedKey: 'COUT' },
      { blockId: 'can-transceiver', svgPart: 'C_SPLIT', expectedKey: 'C_SPLIT' },
      { blockId: 'i2c-pullup', svgPart: 'R_SDA', expectedKey: 'R_SDA' },
      { blockId: 'power-oring', svgPart: 'D2', expectedKey: 'D2' },
    ];

    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    try {
      for (const c of cases) {
        let lastTutorPrompt = '';
        act(() => {
          root.render(
            <CircuitBlocksView
              key={c.blockId}
              selectedBlockId={c.blockId}
              masteredCircuits={[]}
              onSelectBlock={() => {}}
              onToggleMastered={() => {}}
              onOpenCalculator={() => {}}
              onAskTutor={(p) => {
                lastTutorPrompt = p;
              }}
            />
          );
        });

        const deepKeys = Object.keys(CORE_PART_DEEP_DIVES[c.blockId].parts);
        const pillButtons = Array.from(host.querySelectorAll('button.mono.btn-sm')).filter((b) =>
          deepKeys.includes(b.textContent ?? '')
        );
        expect(pillButtons.length).toBeGreaterThanOrEqual(2);

        const group = host.querySelector(`g[data-schematic-part="${c.svgPart}"]`);
        expect(group, `${c.blockId} missing g[data-schematic-part="${c.svgPart}"]`).toBeTruthy();
        const textTarget = group!.querySelector('text')!;

        // Click starting from BOTH first and last deep-dive pill
        for (const startBtn of [pillButtons[0], pillButtons[pillButtons.length - 1]]) {
          act(() => (startBtn as HTMLButtonElement).click());
          act(() => {
            textTarget.dispatchEvent(new MouseEvent('click', { bubbles: true }));
          });
          const activeBtn = host.querySelector('button.mono.btn-primary');
          expect(activeBtn?.textContent, `${c.blockId} -> ${c.svgPart}`).toBe(c.expectedKey);

          // Diagram highlight must target ONLY the clicked group, not siblings from a combined card
          const activeGroups = Array.from(host.querySelectorAll('svg g.svg-part-active')).map((el) =>
            el.getAttribute('data-schematic-part')
          );
          expect(activeGroups).toEqual([c.svgPart]);

          // AI button in deep-dive panel must ask about the exact clicked component
          const aiBtn = Array.from(host.querySelectorAll('button')).find((b) =>
            b.textContent?.includes(`向 AI 追问 ${c.svgPart}`)
          );
          expect(aiBtn, `${c.blockId} AI button for ${c.svgPart}`).toBeTruthy();
          act(() => (aiBtn as HTMLButtonElement).click());
          expect(lastTutorPrompt).toContain(c.svgPart);
        }

        // Reverse direction: clicking the deep-dive pill highlights ONLY that SVG part
        act(() => (pillButtons[0] as HTMLButtonElement).click());
        const targetPill = pillButtons.find((b) => b.textContent === c.expectedKey) as HTMLButtonElement;
        act(() => targetPill.click());
        const activeAfterPill = Array.from(host.querySelectorAll('svg g.svg-part-active')).map((el) =>
          el.getAttribute('data-schematic-part')
        );
        expect(activeAfterPill).toEqual([c.svgPart]);
      }
    } finally {
      act(() => root.unmount());
      host.remove();
    }
  });

  it('WS1: cleanly resolves all 20 descriptive/alias SVG labels to valid deep-dive entries', () => {
    const aliasChecks: [string, string, string][] = [
      ['esd-tvs-protect', 'PTC1 / 10Ω', 'PTC1 / R_DEC'],
      ['pi-lc-filter', 'FB1 / L1', 'FB1 / L1'],
      ['pi-lc-filter', 'R_d (阻尼)', 'R_d'],
      ['liion-charger-path', 'D1 (USB优先直供)', 'D1'],
      ['liion-charger-path', 'Q1 (路径切管)', 'Q1'],
      ['bjt-switch', 'RL / 继电器', 'RL'],
      ['bjt-switch', 'R1 (基极限流)', 'R1'],
      ['uln2803-driver', 'K1 线圈', 'K1'],
      ['current-sense-highside', 'R_SHUNT (4线)', 'R_SHUNT'],
      ['current-sense-highside', 'INA180', 'U1'],
      ['hysteresis-comparator', 'LM393', 'U1'],
      ['hysteresis-comparator', 'R_HYS (正反馈)', 'R_HYS'],
      ['tl431-reference', 'R_S (偏置限流)', 'R_S'],
      ['tl431-reference', 'U1 TL431', 'U1'],
      ['opamp-sallen-key', 'C1 (2×C2 巴特沃斯)', 'C1'],
      ['led-drive-debug', 'CF3_LED', 'LED1'],
      ['rs485-isolated', 'SM712', 'TVS'],
      ['opto-iso', 'LED', 'U_OPTO'],
      ['ethernet-rmii-phy', '49.9Ω 1%', 'R_TERM'],
      ['emc-common-mode', 'CX1 (差模)', 'CX1'],
    ];

    for (const [blockId, rawRef, expectedKey] of aliasChecks) {
      const block = CIRCUIT_BLOCKS.find((b) => b.id === blockId)!;
      const deepKeys = Object.keys(CORE_PART_DEEP_DIVES[block.id].parts);
      const res = resolveCoreDeepPartKey(rawRef, deepKeys, [rawRef], block.keyParts);
      expect(res.key, `${blockId} ${rawRef}`).toBe(expectedKey);
    }
  });

  it('WS2 & WS3: fixes power-oring LM66100/ESR hold-up and redraws 3-pin PESD1CAN on can-transceiver', () => {
    const oringSvg = renderToStaticMarkup(<CircuitBlockDiagram blockId="power-oring" />);
    expect(oringSvg).not.toContain('LM66100');
    expect(oringSvg).toContain('SS34 (40V/3A)');

    const oringBlock = CIRCUIT_BLOCKS.find((b) => b.id === 'power-oring')!;
    expect(oringBlock.keyParts[1].value).not.toContain('LM66100');
    expect(oringBlock.keyParts[1].value).toContain('LM74700-Q1');
    expect(oringBlock.formulas[1].example).toContain('0.455V');
    expect(oringBlock.formulas[1].example).toContain('0.050V');
    expect(oringBlock.formulas[1].example).toContain('0.505V');
    expect(CORE_PART_DEEP_DIVES['power-oring'].parts['C_HF']).toBeDefined();

    const canSvg = renderToStaticMarkup(<CircuitBlockDiagram blockId="can-transceiver" />);
    expect(canSvg).toContain('data-schematic-part="D1"');
    expect(canSvg).toContain('D1 · PESD1CAN');
    expect(canSvg).toContain('1:CANH 2:CANL 3:GND');
    const canBlock = CIRCUIT_BLOCKS.find((b) => b.id === 'can-transceiver')!;
    expect(canBlock.howItWorks.join(' ')).toContain('仅 C_SPLIT 开路');
    expect(canBlock.howItWorks.join(' ')).toContain('去掉整个终端');
  });

  it('WS4: runs both hidden cold-start variants through all 4 stages including Round-2 PVT block while keeping real-board pending', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    let latest: string[] = [];

    function Harness() {
      const [answers, setAnswers] = useState<string[]>([]);
      return (
        <ColdStartIncidentLab
          answers={answers}
          onChange={(next) => {
            latest = next;
            setAnswers(next);
          }}
        />
      );
    }

    const clickBtn = (txt: string) => {
      const btn = Array.from(host.querySelectorAll('button')).find((b) => b.textContent?.includes(txt));
      expect(btn, `button "${txt}"`).toBeTruthy();
      act(() => (btn as HTMLButtonElement).click());
    };
    const clickTestId = (id: string) => {
      const el = host.querySelector(`[data-testid="${id}"]`);
      expect(el, `testid "${id}"`).toBeTruthy();
      act(() => (el as HTMLElement).click());
    };
    const pickRadio = (val: string) => {
      const input = host.querySelector<HTMLInputElement>(`input[value="${val}"]`);
      expect(input, `radio "${val}"`).toBeTruthy();
      act(() => input!.click());
    };
    const fillNum = (val: string) => {
      const input = host.querySelector<HTMLInputElement>('[data-testid="cold-numeric-input"]')!;
      act(() => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, val);
        input.dispatchEvent(new Event('input', { bubbles: true }));
      });
    };

    try {
      act(() => root.render(<Harness />));

      // First screen must NOT leak hidden root-cause figures before Stage 1
      expect(host.textContent).not.toContain('1.15 Ω');
      expect(host.textContent).not.toContain('7.45 V');
      expect(host.textContent).toContain('实板低温箱验证：待完成');

      // Solve BOTH hidden variants A and B cleanly
      for (const run of [
        { vid: 'A' as const, num: '2.68', causal: 'c_esr_root', fix: 'fix_cap_esr' },
        { vid: 'B' as const, num: '7.45', causal: 'c_vin_root', fix: 'fix_path_part' },
      ]) {
        if (run.vid === 'B') clickTestId('cold-variant-B');

        // Stage 1: select 2 competing hypotheses + falsifying criterion + first probe
        const checkboxes = Array.from(host.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'));
        act(() => checkboxes[0].click());
        act(() => checkboxes[1].click());
        pickRadio('f_sync_order');
        pickRadio('p_sync_rails');
        clickBtn('核对假设并解锁实测取证台');

        // Stage 2: reveal V_IN, V_OUT, RESET_N + proper scope setup + numeric + causal chain
        clickTestId('cold-probe-vin');
        clickTestId('cold-probe-vout');
        clickTestId('cold-probe-reset');
        expect(host.querySelector('svg polyline')).toBeTruthy();
        pickRadio('s_proper');
        fillNum(run.num);
        pickRadio(run.causal);
        clickBtn('提交定量证据与因果链');

        // Stage 3: pick variant-matched fix + same-condition retest
        pickRadio(run.fix);
        pickRadio('r_same_cond');
        clickBtn('提交整改与同条件复测结论');

        // Stage 4: Round 2 shock — invalidate old lot evidence & block PVT
        pickRadio('sv_invalidated');
        pickRadio('sg_block_pvt');
        clickBtn('提交二轮变更把关结论');
      }

      const parsed = parseColdCase(latest);
      expect(parsed.passedVariants).toEqual(['A', 'B']);
      expect(parsed.anySimulatedPassed).toBe(true);
      expect(parsed.realBoardPending).toBe(true);

      // Verify storage backup validation & evidence layer isolation (credits L3 debug, NEVER L4 measured!)
      const p = createDefaultProgress();
      p.labResponses = { [studioKey('cold-case')]: latest };
      expect(parseProgressBackup(exportProgressJson(p)).ok).toBe(true);

      const prof = computeMasteryProfile(p, '2026-12-29');
      expect(prof.evidenceLayers.find((l) => l.id === 'debug')?.count).toBeGreaterThanOrEqual(1);
      expect(prof.evidenceLayers.find((l) => l.id === 'measured')?.count).toBe(0);
    } finally {
      act(() => root.unmount());
      host.remove();
    }
  });

  it('WS5: prevents EMC reading inflation, separates 5 evidence layers, supports alternating-param retest, and renders 4-stage table', () => {
    const p = createDefaultProgress();
    p.masteredSeniorTopics = ['sr-emc-debug-sop', 'sr-ems-surge-esd', 'sr-wcca-reliability'];
    const readingOnly = computeMasteryProfile(p, '2026-12-29');
    const emcAxis = readingOnly.radar.find((r) => r.id === 'emc')!;

    // Previously 53/100 from 3 reading checkboxes alone — now capped at 18% reading progress and 0% verified!
    expect(emcAxis.score).toBeLessThan(25);
    expect(emcAxis.verifiedPct).toBe(0);
    expect(emcAxis.evidenceTag).toBe('仅阅读 · 0 实证');
    expect(readingOnly.evidenceLevelLabel).toContain('L1 · 仅阅读输入');
    expect(readingOnly.evidenceLayers.find((l) => l.id === 'calc')?.count).toBe(0);

    // Complete alternating parameter sets A and B
    let rawRetest: string[] = [];
    for (const setId of ['A', 'B'] as const) {
      RETEST_DRILLS.forEach((d, idx) => {
        rawRetest = updateRetestAnswer(rawRetest, setId, idx, String(d.sets[setId].expected));
      });
      rawRetest = submitRetestSet(rawRetest, setId, '2026-12-29');
    }
    const retestSummary = evaluateRetestDrills(rawRetest, '2026-12-29');
    expect(retestSummary.passedSets).toBe(2);
    expect(retestSummary.bothPassed).toBe(true);

    p.labResponses = { [studioKey('retest')]: rawRetest };
    expect(parseProgressBackup(exportProgressJson(p)).ok).toBe(true);
    const withRetest = computeMasteryProfile(p, '2026-12-29');
    expect(withRetest.evidenceLayers.find((l) => l.id === 'calc')?.count).toBe(2);

    // Verify EngineerStudio route & profile render cleanly without NaN or banned metaphors
    for (const tab of ['route', 'incident', 'profile'] as const) {
      const pTab = {
        ...p,
        labResponses: { ...p.labResponses, [studioKey('view')]: [tab, 'B', '0'] },
      };
      const html = renderToStaticMarkup(
        <EngineerStudio
          progress={pTab}
          save={() => {}}
          open={() => {}}
          openLayout={() => {}}
          openQuiz={() => {}}
          preview={() => {}}
        />
      );
      expect(html).not.toContain('NaN');
      expect(html).not.toMatch(/水池|水库|溢洪道|水龙头/);
      if (tab === 'route') {
        expect(html).toContain('四次能力验收');
        expect(html).toContain('1. 基础器件');
        expect(html).toContain('4. 高级研发');
      }
      if (tab === 'profile') {
        expect(html).toContain('能力证据分层');
        expect(html).toContain('隔周换参复测');
      }
    }
  });
});
