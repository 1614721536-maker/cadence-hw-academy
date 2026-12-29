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
import { StudioProfile } from '../components/StudioProfile';
import { COLD_VARIANTS, parseColdCase } from './coldStartIncident';
import {
  RETEST_DRILLS,
  discardRetestDraft,
  evaluateRetestDrills,
  restoreRetestBestPass,
  startFreshRetestSet,
  submitRetestSet,
  updateRetestAnswer,
  updateRetestVerdict,
} from './retestDrills';
import { computeMasteryProfile } from './masteryProfile';
import { PROJECTS } from './projects';
import { analyzeScope, parseScopeCsv } from './scopeCsv';
import { pendingScope, saveScopeRecord } from './scopeRecord';
import { DEFAULT_BOARD, productSpec } from './productSpec';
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

  it('v58: enforces threshold-safe retest bounds, spaced-week distinction, 5-case L4 gate, L3 checklist isolation, cold-start redo, and LM74700-Q1 copy', () => {
    // 1. Threshold-safe retest bounds + balanced option order + separate verdict gating + blank fresh attempt
    let rawBad: string[] = [];
    ['0.496', '3.296', '87.6', '901'].forEach((v, i) => {
      rawBad = updateRetestAnswer(rawBad, 'A', i, v);
    });
    rawBad = submitRetestSet(rawBad, 'A', '2026-12-15');
    const badEval = evaluateRetestDrills(rawBad, '2026-12-15');
    expect(badEval.setA.results[0]).toBe(false); // 0.496 V crosses 0.50 V limit -> rejected
    expect(badEval.setA.results[3]).toBe(false); // 901 µs leaves 0.50046 LSB > 0.5 LSB -> rejected
    expect(badEval.setA.passed).toBe(false);

    // Non-minimal settling time & 931.7 µs (> 0.5 LSB) on Set B rejected
    const nonMinA = submitRetestSet(updateRetestAnswer([], 'A', 3, '905'), 'A', '2026-12-15');
    expect(evaluateRetestDrills(nonMinA, '2026-12-15').setA.results[3]).toBe(false);
    const truncB = submitRetestSet(updateRetestAnswer([], 'B', 3, '931.7'), 'B', '2026-12-15');
    expect(evaluateRetestDrills(truncB, '2026-12-15').setB.results[3]).toBe(false);

    // Verdict option order must be balanced (4 first, 4 second) and leak zero numeric answers
    const firstFlags = RETEST_DRILLS.flatMap((d) =>
      (['A', 'B'] as const).map((sid) => d.sets[sid].verdictOptions[0].id === d.sets[sid].expectedVerdict)
    );
    expect(firstFlags.filter(Boolean).length).toBe(4);
    expect(firstFlags.filter((x) => !x).length).toBe(4);
    for (const drill of RETEST_DRILLS) {
      for (const sid of ['A', 'B'] as const) {
        const v = drill.sets[sid];
        expect(v.question).not.toContain(String(v.expected));
        for (const opt of v.verdictOptions) {
          expect(opt.label).not.toContain(String(v.expected));
        }
      }
    }

    let rawSameDay: string[] = [];
    for (const [sid, vals] of [
      ['A', ['0.505', '3.296', '87.6', '901.1']],
      ['B', ['0.460', '4.984', '141.25', '932']],
    ] as const) {
      vals.forEach((v, i) => {
        rawSameDay = updateRetestAnswer(rawSameDay, sid, i, v);
        rawSameDay = updateRetestVerdict(rawSameDay, sid, i, RETEST_DRILLS[i].sets[sid].expectedVerdict);
      });
      rawSameDay = submitRetestSet(rawSameDay, sid, '2026-12-15');
    }
    const sameDayEval = evaluateRetestDrills(rawSameDay, '2026-12-15');
    expect(sameDayEval.bothPassed).toBe(true);
    expect(sameDayEval.strictBothPassed).toBe(true);
    expect(sameDayEval.dayGap).toBe(0);
    expect(sameDayEval.spacedMastered).toBe(false);

    // Re-submitting already-submitted historical Set B 7 days later WITHOUT starting a blank attempt MUST NOT refresh date!
    const forgedSubmit = submitRetestSet(rawSameDay, 'B', '2026-12-22');
    expect(evaluateRetestDrills(forgedSubmit, '2026-12-22').spacedMastered).toBe(false);

    // Starting a blank attempt and filling numbers only (verdicts blank/wrong) after 7 days STILL must NOT grant spacedMastered!
    let freshNoVerdicts = startFreshRetestSet(rawSameDay, 'B');
    ['0.460', '4.984', '141.25', '932'].forEach((v, i) => {
      freshNoVerdicts = updateRetestAnswer(freshNoVerdicts, 'B', i, v);
    });
    freshNoVerdicts = submitRetestSet(freshNoVerdicts, 'B', '2026-12-22');
    expect(evaluateRetestDrills(freshNoVerdicts, '2026-12-22').spacedMastered).toBe(false);

    // Genuine independent blank attempt with both numeric AND verdict passes after >= 7 days earns spacedMastered!
    let freshFull = startFreshRetestSet(rawSameDay, 'B');
    ['0.460', '4.984', '141.25', '932'].forEach((v, i) => {
      freshFull = updateRetestAnswer(freshFull, 'B', i, v);
      freshFull = updateRetestVerdict(freshFull, 'B', i, RETEST_DRILLS[i].sets.B.expectedVerdict);
    });
    freshFull = submitRetestSet(freshFull, 'B', '2026-12-22');
    const spacedEval = evaluateRetestDrills(freshFull, '2026-12-22');
    expect(spacedEval.dayGap).toBe(7);
    expect(spacedEval.spacedMastered).toBe(true);

    // Cold-start V_OUT waveform points must be identical between single-channel V_OUT and RESET_N overlay for both variants
    for (const variant of Object.values(COLD_VARIANTS)) {
      const voutPts = variant.probes.find((p) => p.id === 'vout')!.trace!.channels[0].points;
      const overlayPts = variant.probes.find((p) => p.id === 'reset')!.trace!.channels[0].points;
      expect(overlayPts).toEqual(voutPts);
    }

    // 2. Five-case L4 gate: none / board-only / scope-only / both-same-rev / invalidated-after-edit
    const note = '按最坏容差与高温 85°C 漏电边界复核，实测 TP_SENSE 与 TP_BUF 均在 2.90–3.10 V 窗口内。';
    const retestNote = '更换 C0G 10 nF 电容并用 10× 短地弹簧探头重测 0→15 V 阶跃，确认 t10–t90 回归 351 µs ±20%。';
    const capture = { probe: '10× 短地弹簧', channel: 'CH1 DC', scale: '1 V/div · 200 µs/div', rate: '50 MSa/s' };
    const validDesignB = [
      'buffer', '80', '20', '10', 'VIN', 'SENSE', 'SENSE', 'GND', 'GND', 'SENSE',
      '2.948', '3.053', '151.52', '409.31', note, retestNote, 'reviewed',
    ];
    const validTradeoff = ['84.18', '13.13', 'infeasible', 'buffer', note, 'checked'];
    const validBoard = [
      DEFAULT_BOARD,
      'P1 核对 VIN/SENSE/PA0 路径与 L2 完整地回流完成。',
      '抽查 R1/R2/C1/U_BUF 端点连接与网表一致。',
      '核实 Allegro DRC 报告总数为 0，未布线为 0。',
      '整改完成后重新导出同版三件套与 DRC 复验。',
      '待上电复核 TP_VIN、TP_SENSE、TP_BUF 与 +3V3_ANA。',
      'PDF · 24576 字节',
      '28 个器件 · 34 个网络 · 严重 0 · 警告 0 · 未检查规则 0',
      '120 行 · DRC 报告总数 0',
      '2026-12-15T10:00:00.000Z',
    ];
    const spec = productSpec(DEFAULT_BOARD, validDesignB, validTradeoff);
    const tauMs = spec.tauUs / 1000;
    const csvLines = ['Model;MSO5074;SampleRate;50MSa/s', 'X;CH1', 'ms;mV'];
    for (let k = 0; k <= 400; k++) {
      const dtMs = ((k - 50) * spec.tauUs) / 20 / 1000;
      const vMv = spec.finalV * 1000 * -Math.expm1(-Math.max(0, dtMs) / tauMs);
      csvLines.push(`${(dtMs + 0.1).toFixed(6)};${vMv.toFixed(4)}`);
    }
    const parsedTable = parseScopeCsv(csvLines.join('\n'));
    const scopeRes = analyzeScope(parsedTable, spec);
    expect(scopeRes.issues).toEqual([]);
    const validScope = saveScopeRecord([], spec, scopeRes, 'declared', note, retestNote, capture);

    // Case A: empty -> NOT L4
    const pNone = createDefaultProgress();
    expect(computeMasteryProfile(pNone, '2026-12-15').evidenceLevelLabel).not.toMatch(/^L[45]/);

    // Case B: board only (no scope CSV) -> NOT L4 (measured 1/2 only!)
    const pBoardOnly = createDefaultProgress();
    pBoardOnly.labResponses = {
      [studioKey('B')]: validDesignB,
      [studioKey('tradeoff')]: validTradeoff,
      [studioKey('board')]: validBoard,
    };
    const profBoardOnly = computeMasteryProfile(pBoardOnly, '2026-12-15');
    expect(profBoardOnly.evidenceLayers.find((l) => l.id === 'measured')?.count).toBe(1);
    expect(profBoardOnly.evidenceLevelLabel).not.toMatch(/^L[45]/);

    // Case C: scope only (no board report) -> NOT L4 (measured 1/2 only!)
    const pScopeOnly = createDefaultProgress();
    pScopeOnly.labResponses = {
      [studioKey('B')]: validDesignB,
      [studioKey('tradeoff')]: validTradeoff,
      [studioKey('scope')]: validScope,
    };
    const profScopeOnly = computeMasteryProfile(pScopeOnly, '2026-12-15');
    expect(profScopeOnly.evidenceLayers.find((l) => l.id === 'measured')?.count).toBe(1);
    expect(profScopeOnly.evidenceLevelLabel).not.toMatch(/^L[45]/);

    // Case D: both same-rev board + scope -> L4 qualified (measured 2/2!)
    const pBoth = createDefaultProgress();
    pBoth.labResponses = {
      [studioKey('B')]: validDesignB,
      [studioKey('tradeoff')]: validTradeoff,
      [studioKey('board')]: validBoard,
      [studioKey('scope')]: validScope,
    };
    const profBoth = computeMasteryProfile(pBoth, '2026-12-15');
    expect(profBoth.evidenceLayers.find((l) => l.id === 'measured')?.count).toBe(2);
    expect(profBoth.evidenceLevelLabel).toMatch(/^L4/);

    // Case E: after parameter edit invalidating scope & board -> drops out of L4
    pBoth.labResponses[studioKey('scope')] = pendingScope(validScope, spec);
    pBoth.labResponses[studioKey('board')] = validBoard.slice(0, 6);
    const profInvalidated = computeMasteryProfile(pBoth, '2026-12-15');
    expect(profInvalidated.evidenceLayers.find((l) => l.id === 'measured')?.count).toBe(0);
    expect(profInvalidated.evidenceLevelLabel).not.toMatch(/^L[45]/);

    // 3. Level 3 checklist boxes NEVER inflate highspeed verifiedPct
    const pL3 = createDefaultProgress();
    pL3.projectChecks = {
      'proj-l3': PROJECTS.find((proj) => proj.id === 'proj-l3')!.checklist.map((c) => c.id),
    };
    const hsAxis = computeMasteryProfile(pL3, '2026-12-15').radar.find((r) => r.id === 'highspeed')!;
    expect(hsAxis.verifiedPct).toBe(0);

    // 4. Cold-start redo keeps Stage 4 submittable and hides spoilers prior to measurement/submission
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    let savedCold: string[] = [];
    function ColdHarness() {
      const [ans, setAns] = useState<string[]>([]);
      return (
        <ColdStartIncidentLab
          answers={ans}
          onChange={(next) => {
            savedCold = next;
            setAns(next);
          }}
        />
      );
    }
    const clickBtn = (txt: string) => {
      const btn = Array.from(host.querySelectorAll('button')).find((b) => b.textContent?.includes(txt));
      expect(btn, `btn ${txt}`).toBeTruthy();
      act(() => (btn as HTMLButtonElement).click());
    };
    const pick = (v: string) => {
      const el = host.querySelector<HTMLInputElement>(`input[value="${v}"]`);
      expect(el, `input ${v}`).toBeTruthy();
      act(() => el!.click());
    };
    const runStages1to3 = () => {
      const cbs = host.querySelectorAll<HTMLInputElement>('input[type="checkbox"]');
      act(() => cbs[0].click());
      act(() => cbs[1].click());
      pick('f_sync_order');
      pick('p_sync_rails');
      clickBtn('核对假设并解锁');
      expect(host.textContent).not.toContain('2.68 V');
      expect(host.textContent).not.toContain('7.45 V');
      for (const pid of ['vin', 'vout', 'reset']) {
        act(() => (host.querySelector(`[data-testid="cold-probe-${pid}"]`) as HTMLElement).click());
      }
      expect(host.textContent).not.toContain('1.15 Ω');
      pick('s_proper');
      const numEl = host.querySelector<HTMLInputElement>('[data-testid="cold-numeric-input"]')!;
      act(() => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(numEl, '2.68');
        numEl.dispatchEvent(new Event('input', { bubbles: true }));
      });
      pick('c_esr_root');
      clickBtn('提交定量证据');
      expect(host.textContent).toContain('1.15 Ω'); // Unlocked ONLY after Stage 2 submit
      pick('fix_cap_esr');
      pick('r_same_cond');
      clickBtn('提交整改');
      expect(host.textContent).not.toContain('本盲板模拟全通');
      expect(Array.from(host.querySelectorAll('button')).some((b) => b.textContent?.includes('提交二轮变更'))).toBe(true);
    };
    try {
      act(() => root.render(<ColdHarness />));
      runStages1to3();
      pick('sv_invalidated');
      pick('sg_block_pvt');
      clickBtn('提交二轮变更');
      expect(host.textContent).toContain('本盲板模拟全通');

      // Click redo -> historical best preserved in slot 15, current run Stage 4 reset in slot 16!
      clickBtn('重做本盲板');
      expect(parseColdCase(savedCold).passedVariants).toEqual(['A']);
      expect(parseColdCase(savedCold).stage4Passed).toBe(false);
      runStages1to3();
    } finally {
      act(() => root.unmount());
      host.remove();
    }

    // 5. Pedagogical consistency: power-oring LM74700-Q1 uses single NMOS (no back-to-back misclaim) & no unconditional non-reset promise
    const oringBlock = CIRCUIT_BLOCKS.find((b) => b.id === 'power-oring')!;
    const oringText = [
      oringBlock.subtitle,
      oringBlock.summary,
      ...oringBlock.howItWorks,
      ...(oringBlock.beginnerGuide?.stepByStep ?? []),
      oringBlock.beginnerGuide?.plainRole ?? '',
    ].join(' ');
    expect(oringText).not.toContain('完全无感知不复位');
    expect(oringText).not.toContain('不断电不复位');
    expect(oringText).not.toMatch(/LM74700[^。]*?\+\s*背靠背/);
    expect(oringText).toContain('单颗');
    expect(oringText).toContain('证据不足');
  });

  it('v60: enforces exact ADC settling values, channel-bound cold-start cursors, and separated retest history/drafts', () => {
    // 1. Exact ADC settling scoring (Set A: 901.1 or 902 ONLY; Set B: integer 932 ONLY)
    const d0 = '2026-12-15';
    const d7 = '2026-12-22';

    const makeFullSet = (raw: string[], sid: 'A' | 'B', adcVal: string, day: string) => {
      let next = startFreshRetestSet(raw, sid);
      const base = sid === 'A' ? ['0.505', '3.296', '87.6', adcVal] : ['0.460', '4.984', '141.25', adcVal];
      base.forEach((v, i) => {
        next = updateRetestAnswer(next, sid, i, v);
        next = updateRetestVerdict(next, sid, i, RETEST_DRILLS[i].sets[sid].expectedVerdict);
      });
      return submitRetestSet(next, sid, day);
    };

    for (const [val, expectedOk] of [
      ['890', false],
      ['901', false],
      ['901.1', true],
      ['901.5', false],
      ['902', true],
      ['902.2', false],
      ['905', false],
    ] as const) {
      const rawA = makeFullSet([], 'A', val, d0);
      const res = evaluateRetestDrills(rawA, d0);
      expect(res.setA.results[3], `Set A ADC ${val}`).toBe(expectedOk);
      expect(res.setA.strictWithVerdictsPassed, `Set A strict ${val}`).toBe(expectedOk);
    }

    const passedA = makeFullSet([], 'A', '901.1', d0);
    for (const [val, expectedOk] of [
      ['931.7', false],
      ['931.8', false],
      ['932', true],
      ['932.1', false],
      ['932.0', false],
      ['933', false],
    ] as const) {
      const rawAB = makeFullSet(passedA, 'B', val, d7);
      const res = evaluateRetestDrills(rawAB, d7);
      expect(res.setB.results[3], `Set B ADC ${val}`).toBe(expectedOk);
      expect(res.spacedMastered, `Set B spacedMastered ${val}`).toBe(expectedOk);
    }

    // 2. Every cold-start cursor must be bound to an existing trace channel and match its exact sample point
    for (const variant of Object.values(COLD_VARIANTS)) {
      for (const probe of variant.probes) {
        if (!probe.trace || !probe.cursors) continue;
        for (const cur of probe.cursors) {
          const ch = probe.trace.channels.find((c) => c.label === cur.channel);
          expect(ch, `${variant.id}.${probe.id} cursor channel "${cur.channel}"`).toBeTruthy();
          const pt = ch!.points.find(([t]) => t === cur.tUs);
          expect(pt, `${variant.id}.${probe.id} sample at t=${cur.tUs}`).toBeTruthy();
          expect(cur.valueV, `${variant.id}.${probe.id} ${cur.channel} @ t=${cur.tUs}`).toBe(pt![1]);
        }
      }
      const overlay = variant.probes.find((p) => p.id === 'reset')!;
      const voutCur = overlay.cursors!.find((c) => c.channel === 'V_OUT')!;
      const resetHighCur = overlay.cursors!.find((c) => c.channel === 'RESET_N' && c.tUs === voutCur.tUs)!;
      expect(voutCur.valueV).toBe(variant.id === 'A' ? 2.75 : 2.88);
      expect(resetHighCur.valueV).toBe(3.3);
    }

    // 3. Separated committed history vs active draft + blank submit rejection + failed retry separation
    const completed = makeFullSet(passedA, 'B', '932', d7);
    expect(evaluateRetestDrills(completed, d7).spacedMastered).toBe(true);

    // Unsubmitted filled draft on a brand-new user MUST NOT count as a score
    let unsubmittedOnly: string[] = [];
    ['0.505', '3.296', '87.6', '901.1'].forEach((v, i) => {
      unsubmittedOnly = updateRetestAnswer(unsubmittedOnly, 'A', i, v);
      unsubmittedOnly = updateRetestVerdict(unsubmittedOnly, 'A', i, RETEST_DRILLS[i].sets.A.expectedVerdict);
    });
    expect(evaluateRetestDrills(unsubmittedOnly, d0).passedSets).toBe(0);
    expect(evaluateRetestDrills(unsubmittedOnly, d0).setA.passed).toBe(false);

    // Opening blank draft on already-passed B preserves spacedMastered across reload, set switch & JSON backup
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    let latest: string[] = completed;

    function ProfileHarness({ initial }: { initial: string[] }) {
      const [raw, setRaw] = useState(initial);
      latest = raw;
      const p = createDefaultProgress();
      p.labResponses = { [studioKey('retest')]: raw };
      return (
        <StudioProfile
          progress={p}
          srsRaw={[]}
          saveSrs={() => {}}
          retestRaw={raw}
          saveRetest={setRaw}
          goTab={() => {}}
          openLab={() => {}}
          openQuiz={() => {}}
        />
      );
    }

    const byId = (id: string) => host.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
    try {
      act(() => root.render(<ProfileHarness initial={completed} key="init" />));
      act(() => byId('retest-set-B')!.click());
      expect(byId('retest-spaced-badge')!.textContent).toContain('隔周复测综合达标（间隔 7 天）');

      // Open blank draft on B
      act(() => byId('retest-fresh-btn')!.click());
      expect(evaluateRetestDrills(latest, d7).setB.submittedAt).toBe('');
      expect(evaluateRetestDrills(latest, d7).spacedMastered).toBe(true);
      expect(byId('retest-spaced-badge')!.textContent).toContain('隔周复测综合达标（间隔 7 天）');
      expect(byId('retest-draft-banner')).toBeTruthy();

      // Blank sheet submit button is disabled and programmatic submit refuses blank sheet
      expect((byId('retest-submit-btn') as HTMLButtonElement).disabled).toBe(true);
      expect(submitRetestSet(latest, 'B', d7)).toEqual(latest);
      act(() => byId('retest-submit-btn')!.click());
      expect(evaluateRetestDrills(latest, d7).setB.submittedAt).toBe('');
      expect((byId('retest-input-B-0') as HTMLInputElement).disabled).toBe(false);

      // Switch to A and back to B, remount (reload), and round-trip JSON backup
      act(() => byId('retest-set-A')!.click());
      act(() => byId('retest-set-B')!.click());
      const draftSnapshot = latest.slice();
      act(() => root.render(<ProfileHarness initial={draftSnapshot} key="reloaded" />));
      act(() => byId('retest-set-B')!.click());
      expect(byId('retest-spaced-badge')!.textContent).toContain('隔周复测综合达标（间隔 7 天）');

      const prog = createDefaultProgress();
      prog.labResponses = { [studioKey('retest')]: draftSnapshot };
      const restored = parseProgressBackup(exportProgressJson(prog));
      expect(restored.ok).toBe(true);
      if (restored.ok) {
        const restoredRaw = restored.data.labResponses![studioKey('retest')];
        const ev = evaluateRetestDrills(restoredRaw, d7);
        expect(ev.spacedMastered).toBe(true);
        expect(ev.dayGap).toBe(7);
        expect(ev.setB.bestPass?.submittedAt).toBe(d7);
        // Discard draft recovers the original committed B record cleanly
        const discarded = discardRetestDraft(restoredRaw, 'B');
        expect(evaluateRetestDrills(discarded, d7).setB.submittedAt).toBe(d7);
        expect(evaluateRetestDrills(discarded, d7).setB.strictWithVerdictsPassed).toBe(true);
      }

      // Discard draft via UI button restores original read-only B submission
      act(() => byId('retest-discard-btn')!.click());
      expect(evaluateRetestDrills(latest, d7).setB.submittedAt).toBe(d7);
      expect((byId('retest-input-B-0') as HTMLInputElement).disabled).toBe(true);

      // Submitting a failed retry keeps historical pass separate and displays both clearly
      const failedRetry = makeFullSet(completed, 'B', '931.8', '2026-12-23');
      const failedEval = evaluateRetestDrills(failedRetry, '2026-12-23');
      expect(failedEval.setB.passed).toBe(false);
      expect(failedEval.setB.bestPass?.strictWithVerdictsPassed).toBe(true);
      expect(failedEval.setB.bestPass?.submittedAt).toBe(d7);
      expect(failedEval.spacedMastered).toBe(true);
      act(() => root.render(<ProfileHarness initial={failedRetry} key="failedRetry" />));
      act(() => byId('retest-set-B')!.click());
      expect(byId('retest-failed-retry-banner')).toBeTruthy();
      const restoredBest = restoreRetestBestPass(failedRetry, 'B');
      expect(evaluateRetestDrills(restoredBest, '2026-12-23').setB.strictWithVerdictsPassed).toBe(true);
    } finally {
      act(() => root.unmount());
      host.remove();
    }
  });
});
