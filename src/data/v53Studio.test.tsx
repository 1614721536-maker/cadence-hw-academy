import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createDefaultProgress, exportProgressJson, parseProgressBackup } from '../utils/storage';
import { productSpec, DEFAULT_BOARD } from './productSpec';
import { analyzeScope, makeScopeCsv, parseScopeCsv } from './scopeCsv';
import {
  pendingScope,
  saveScopeRecord,
  scopeComparison,
  scopeHistory,
  scopeStatus,
  scopeVerdict,
} from './scopeRecord';
import {
  BOARD_AFE_PARTS,
  PRODUCT_CHECKS,
  productBoardState,
  productDeliverableText,
} from './productBoard';
import {
  REVIEW_CHECKLIST,
  computeDesignReview,
  designReviewReport,
} from './designReview';
import { computeMasteryProfile, reviewTarget } from './masteryProfile';
import { studioKey } from './studio';
import { EngineerStudio } from '../components/EngineerStudio';

const NOTE = '按最坏容差与高温 85°C 漏电边界复核，实测 TP_SENSE 与 TP_BUF 均在 2.90–3.10 V 窗口内。';
const RETEST = '更换 C0G 10 nF 电容并用 10× 短地弹簧探头重测 0→15 V 阶跃，确认 t10–t90 回归 351 µs ±20%。';

const CAPTURE = {probe:'10× 短地弹簧', channel:'CH1 DC', scale:'1 V/div · 200 µs/div', rate:'50 MSa/s'};

const PASS_DESIGN_A = [
  'direct', '60', '20', '10', 'VIN', 'SENSE', 'SENSE', 'GND', 'GND', 'SENSE',
  '2.940', '3.060', '151.52', '383.73', NOTE, RETEST, 'reviewed',
];
const PASS_DESIGN_B = [
  'buffer', '80', '20', '10', 'VIN', 'SENSE', 'SENSE', 'GND', 'GND', 'SENSE',
  '2.948', '3.053', '151.52', '409.31', NOTE, RETEST, 'reviewed',
];
const PASS_TRADEOFF = ['84.18', '13.13', 'infeasible', 'buffer', NOTE, 'checked'];

function makeBoardEvidence(boardName: string, critical: number, drcText: string) {
  return [
    boardName,
    'P1 核对 VIN/SENSE/PA0 路径与 L2 完整地回流完成。',
    '抽查 R1/R2/C1/U_BUF 端点连接与网表一致。',
    '核实 Allegro DRC 报告总数为 ' + drcText + '，未布线为 0。',
    '整改完成后重新导出同版三件套与 DRC 复验。',
    '待上电复核 TP_VIN、TP_SENSE、TP_BUF 与 +3V3_ANA。',
    'PDF · 24576 字节',
    `28 个器件 · 34 个网络 · 严重 ${critical} · 警告 0 · 未检查规则 0`,
    `120 行 · DRC 报告总数 ${drcText}`,
    '2026-12-28T10:00:00.000Z',
  ];
}

function makeRealScopeCsv(spec: ReturnType<typeof productSpec>, tauFactor = 1): string {
  const tauMs = (spec.tauUs * tauFactor) / 1000;
  const lines = [
    'Model;MSO5074;SampleRate;50MSa/s',
    'X;CH1',
    'ms;mV',
  ];
  for (let i = 0; i <= 400; i++) {
    const dtMs = ((i - 50) * spec.tauUs) / 20 / 1000;
    const vMv = spec.finalV * 1000 * -Math.expm1(-Math.max(0, dtMs) / tauMs);
    lines.push(`${(dtMs + 0.1).toFixed(6)};${vMv.toFixed(4)}`);
  }
  return lines.join('\n');
}

function fillProductBoard(spec: ReturnType<typeof productSpec>): string[] {
  let raw: string[] = [];
  PRODUCT_CHECKS.forEach((q, idx) => {
    raw = productBoardState(raw, spec).update(1 + idx, String(q.expected));
  });
  raw = productBoardState(raw, spec).update(6, 'L2 保持完整连续地平面，模拟区远离 Buck 电感与 RS485 隔离槽，+3V3_ANA 经磁珠单点馈电。');
  raw = productBoardState(raw, spec).update(7, 'R1 选 0805 1% 25ppm 薄膜电阻保证耐压，C1 选 50V C0G 消除偏压衰减，U_BUF 选通用 SOT23-5 二供。');
  raw = productBoardState(raw, spec).update(8, '先断电测 D_AIN/R1/R2 阻值防短路，再 20 mA 限流上电核对 TP_3V3A、TP_SENSE 与 TP_BUF。');
  raw = productBoardState(raw, spec).update(9, 'checked');
  return raw;
}

function fillDesignReview(baseInput: Parameters<typeof computeDesignReview>[0]): string[] {
  let raw = baseInput.reviewRaw;
  const step = () => computeDesignReview({ ...baseInput, reviewRaw: raw });
  REVIEW_CHECKLIST.forEach((q, idx) => {
    raw = step().update(1 + idx, String(q.expected));
  });
  raw = step().update(5, '15 V 与 180 µA 约束下总阻下限 84.18 kΩ，分压比 k=0.1933 得源阻下限 13.13 kΩ 已超 12 kΩ 上限，纯调阻数学无解。');
  raw = step().update(6, '外置高阻 PGA/Σ-Δ ADC 需独立基准与数字通信接口，单通道 BOM 增加 ¥12–¥25 且软件驱动复杂，超出本控板成本与速率定位。');
  raw = step().update(7, 'U_BUF 选用 SOT23-5 通用脚位兼容 RRIO 运放并预留两家二供，C1 保持 50V C0G，已按 85°C 高温最大漏电 0.1 µA 复核窗口。');
  raw = step().update(8, 'J_AIN 入口第一站紧贴 SMBJ18CA 并多孔下 L2 完整地，远离 Buck SW 与 RS485 隔离槽，+3V3_ANA 磁珠隔离抑制开关串扰。');
  raw = step().update(9, '尚需首板回厂后完成 −40~+85°C 高低温箱全量程温漂摸底与 IEC 61000-4-2 接触 ±8 kV ESD 实测。');
  raw = step().update(10, '硬件主责 · 模拟前端 Owner');
  raw = step().update(11, '必须满足 OrCAD 网表 0 严重、Allegro DRC=0、TP_SENSE 阶跃 6 项指标全合格且 85°C 终值落在 2.90–3.10 V 方可放行。');
  raw = step().update(14, 'clear');
  raw = step().submit();
  return raw;
}

describe('v53 productSpec, ScopeLab CSV/record, ProductBoard & DesignReview', () => {
  it('binds productSpec strictly to valid board ID + passed buffered Rev B + passed proof', () => {
    const demo = productSpec(DEFAULT_BOARD, PASS_DESIGN_B, []);
    expect(demo.ready).toBe(false);
    expect(demo.key).toBe('demo/B/80/20/10');

    const badBoard = productSpec('!', PASS_DESIGN_B, PASS_TRADEOFF);
    expect(badBoard.ready).toBe(false);

    const ready = productSpec('CTRL-MAIN Rev B', PASS_DESIGN_B, PASS_TRADEOFF);
    expect(ready.ready).toBe(true);
    expect(ready.key).toBe('CTRL-MAIN REV B/B/80/20/10');
    expect(ready.finalV).toBeCloseTo(3.0, 6);
    expect(ready.tauUs).toBeCloseTo(160, 6);
  });

  it('parses and grades synthetic normal/fault CSVs and multi-header semicolon real CSVs', () => {
    const spec = productSpec('CTRL-MAIN Rev B', PASS_DESIGN_B, PASS_TRADEOFF);

    const normalTable = parseScopeCsv(makeScopeCsv(spec, 'normal'));
    expect(normalTable.sample).toBe(true);
    const normalRes = analyzeScope(normalTable, spec);
    expect(normalRes.pass).toBe(true);
    expect(normalRes.issues).toEqual([]);
    expect(normalRes.finalV).toBeCloseTo(3.0, 2);
    expect(normalRes.riseUs).toBeCloseTo(Math.log(9) * 160, 0);

    const faultTable = parseScopeCsv(makeScopeCsv(spec, 'fault'));
    const faultRes = analyzeScope(faultTable, spec);
    expect(faultRes.pass).toBe(false);
    expect(faultRes.issues).toEqual(expect.arrayContaining(['slow', 'settle']));

    // Real semicolon CSV with metadata header + ms/mV units
    const realTable = parseScopeCsv(makeRealScopeCsv(spec, 1));
    expect(realTable.sample).toBe(false);
    expect(realTable.defaults.timeUnit).toBe('ms');
    expect(realTable.defaults.voltageUnit).toBe('mV');
    const realRes = analyzeScope(realTable, spec);
    expect(realRes.pass).toBe(true);
    expect(realRes.finalV).toBeCloseTo(3.0, 2);

    // Fail-closed malformed CSVs
    expect(() => parseScopeCsv('')).toThrow();
    expect(() => parseScopeCsv('Time,CH1\n0,0\n1,3\n')).toThrow();
    expect(() => {
      const badRows = Array.from({ length: 40 }, (_, k) => `${k === 20 ? 10 : k},${k > 10 ? 3 : 0}`).join('\n');
      const t = parseScopeCsv('Time,CH1\nus,V\n' + badRows);
      analyzeScope(t, spec);
    }).toThrow();
  });

  it('tracks declared vs sample scope records, retest deltas, pending state, and fail-closed backups', () => {
    const spec = productSpec('CTRL-MAIN Rev B', PASS_DESIGN_B, PASS_TRADEOFF);
    const demoSpec = productSpec(DEFAULT_BOARD, PASS_DESIGN_B, []);

    const realFault = analyzeScope(parseScopeCsv(makeRealScopeCsv(spec, 2)), spec);
    const realPass = analyzeScope(parseScopeCsv(makeRealScopeCsv(spec, 1)), spec);

    // Cannot save declared record when spec is not ready
    expect(saveScopeRecord([], demoSpec, realPass, 'declared', NOTE, RETEST)).toEqual([]);

    // Save fault first, then remediated pass -> before/after delta
    let saved = saveScopeRecord([], spec, realFault, 'declared', '上升时间接近 2 倍理论值，怀疑 C1 错贴为 20 nF 或 1× 探头高容负载。', RETEST, CAPTURE);
    expect(scopeStatus(saved, spec).measured).toBe(true);
    expect(scopeStatus(saved, spec).passed).toBe(false);

    saved = saveScopeRecord(saved, spec, realPass, 'declared', '核对更换为 10 nF C0G 后实测终值、上升时间与 2% 建立全部回到限值内。', '后续在高低温箱 85°C 复测 TP_SENSE 稳态与建立时间。', CAPTURE);
    expect(saved.length).toBeLessThanOrEqual(40);
    expect(saved.every(s => s.length <= 400)).toBe(true);
    expect(scopeStatus(saved, spec).passed).toBe(true);

    const h = scopeHistory(saved);
    expect(h.declared).toHaveLength(2);
    expect(scopeComparison(h.declared[0], h.declared[1])).toContain('上升时间');

    // Pending & spec mutation invalidation
    const pend = pendingScope(saved, spec);
    expect(scopeStatus(pend, spec).passed).toBe(false);
    expect(scopeStatus(pend, spec).summary).toContain('复测待保存');

    const renamedSpec = productSpec('CTRL-MAIN Rev C', PASS_DESIGN_B, PASS_TRADEOFF);
    expect(scopeVerdict(h.declared[0], renamedSpec)).toBe('方案已变更');

    // Fail-closed malformed backup
    expect(scopeHistory(['scope-v1', 'saved', '1', '0', 'declared', 'bad']).declared).toEqual([]);
  });

  it('validates ProductBoard self-check and resets when spec key changes', () => {
    const spec = productSpec('CTRL-MAIN Rev B', PASS_DESIGN_B, PASS_TRADEOFF);
    const raw = fillProductBoard(spec);
    const st = productBoardState(raw, spec);
    expect(st.passed).toBe(true);
    expect(st.score).toBe(5);
    expect(BOARD_AFE_PARTS).toHaveLength(8);

    const text = productDeliverableText(raw, spec);
    expect(text).toContain('SMBJ18CA');
    expect(text).toContain('TP_SENSE');
    expect(text).not.toMatch(/水池|水库|溢洪道|水龙头/);

    const otherSpec = productSpec('CTRL-MAIN Rev C', PASS_DESIGN_B, PASS_TRADEOFF);
    expect(productBoardState(raw, otherSpec).fresh).toBe(true);
    expect(productBoardState(raw, otherSpec).passed).toBe(false);
  });

  it('enforces strict same-board evidence gates in DesignReview before granting approved_pvt', () => {
    const spec = productSpec('CTRL-MAIN Rev B', PASS_DESIGN_B, PASS_TRADEOFF);
    const productRaw = fillProductBoard(spec);
    const realPass = analyzeScope(parseScopeCsv(makeRealScopeCsv(spec, 1)), spec);
    const realFail = analyzeScope(parseScopeCsv(makeRealScopeCsv(spec, 2)), spec);
    const samplePass = analyzeScope(parseScopeCsv(makeScopeCsv(spec, 'normal')), spec);

    const scopePass = saveScopeRecord([], spec, realPass, 'declared', NOTE, RETEST, CAPTURE);
    const scopeFail = saveScopeRecord([], spec, realFail, 'declared', NOTE, RETEST, CAPTURE);
    const scopeSampleOnly = saveScopeRecord([], spec, samplePass, 'sample', NOTE, RETEST);

    const boardClean = makeBoardEvidence('CTRL-MAIN Rev B', 0, '0');
    const boardCrit = makeBoardEvidence('CTRL-MAIN Rev B', 1, '0');
    const boardDrc = makeBoardEvidence('CTRL-MAIN Rev B', 0, '3');
    const boardOther = makeBoardEvidence('OTHER-BRD Rev A', 0, '0');

    const base = {
      spec,
      designA: PASS_DESIGN_A,
      designB: PASS_DESIGN_B,
      tradeoff: PASS_TRADEOFF,
      productRaw,
      boardRaw: boardClean,
      scopeRaw: scopePass,
      reviewRaw: [] as string[],
    };

    // Unsubmitted is draft
    expect(computeDesignReview(base).verdict).toBe('draft');

    // Fill review form
    const fullReviewRaw = fillDesignReview(base);
    expect(fullReviewRaw.length).toBeLessThanOrEqual(40);
    expect(fullReviewRaw.every(s => s.length <= 400)).toBe(true);

    // 1) All 5 same-board evidences valid -> approved_pvt
    const ok = computeDesignReview({ ...base, reviewRaw: fullReviewRaw });
    expect(ok.verdict).toBe('approved_pvt');
    expect(ok.hardBlockers).toEqual([]);
    expect(designReviewReport({ ...base, reviewRaw: fullReviewRaw })).toContain('准予进入 PVT 试产评审');

    // 2) CRITICAL netlist or non-zero DRC -> blocked
    expect(computeDesignReview({ ...base, boardRaw: boardCrit, reviewRaw: fullReviewRaw }).verdict).toBe('blocked');
    expect(computeDesignReview({ ...base, boardRaw: boardDrc, reviewRaw: fullReviewRaw }).verdict).toBe('blocked');

    // 3) Failed real scope waveform -> blocked
    expect(computeDesignReview({ ...base, scopeRaw: scopeFail, reviewRaw: fullReviewRaw }).verdict).toBe('blocked');

    // 4) Synthetic sample only (no declared real capture) -> cannot be approved_pvt
    const sampleRv = computeDesignReview({ ...base, scopeRaw: scopeSampleOnly, reviewRaw: fullReviewRaw });
    expect(sampleRv.verdict).toBe('conditional');

    // 5) Verified board on a DIFFERENT board ID -> cannot cross-approve
    const wrongBoardRv = computeDesignReview({ ...base, boardRaw: boardOther, reviewRaw: fullReviewRaw });
    expect(wrongBoardRv.verdict).toBe('conditional');
    expect(wrongBoardRv.pendingItems.join(' ')).toContain('不一致');
  });

  it('round-trips v53 state through JSON backup and integrates cleanly with masteryProfile & SSR', () => {
    const spec = productSpec('CTRL-MAIN Rev B', PASS_DESIGN_B, PASS_TRADEOFF);
    const productRaw = fillProductBoard(spec);
    const realPass = analyzeScope(parseScopeCsv(makeRealScopeCsv(spec, 1)), spec);
    const scopeRaw = saveScopeRecord([], spec, realPass, 'declared', NOTE, RETEST, CAPTURE);
    const boardRaw = makeBoardEvidence('CTRL-MAIN Rev B', 0, '0');
    const reviewRaw = fillDesignReview({
      spec,
      designA: PASS_DESIGN_A,
      designB: PASS_DESIGN_B,
      tradeoff: PASS_TRADEOFF,
      productRaw,
      boardRaw,
      scopeRaw,
      reviewRaw: [],
    });

    const progress = createDefaultProgress();
    progress.labResponses = {
      [studioKey('meta')]: ['CTRL-MAIN Rev B'],
      [studioKey('A')]: PASS_DESIGN_A,
      [studioKey('B')]: PASS_DESIGN_B,
      [studioKey('tradeoff')]: PASS_TRADEOFF,
      [studioKey('product')]: productRaw,
      [studioKey('scope')]: scopeRaw,
      [studioKey('board')]: boardRaw,
      [studioKey('review')]: reviewRaw,
    };

    const parsed = parseProgressBackup(exportProgressJson(progress));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const profile = computeMasteryProfile(parsed.data);
    expect(profile.portfolio.find(p => p.tab === 'product')?.done).toBe(true);
    expect(profile.portfolio.find(p => p.tab === 'scope')?.done).toBe(true);
    expect(profile.portfolio.find(p => p.tab === 'review')?.done).toBe(true);
    expect(reviewTarget('product-board')).toEqual({ kind: 'product' });
    expect(reviewTarget('scope-failed')).toEqual({ kind: 'scope' });
    expect(reviewTarget('review-blocked')).toEqual({ kind: 'review' });

    // SSR smoke check for all 3 new studio tabs
    for (const tab of ['product', 'scope', 'review'] as const) {
      const p = {
        ...parsed.data,
        labResponses: { ...parsed.data.labResponses, [studioKey('view')]: [tab, 'B', '0'] },
      };
      const html = renderToStaticMarkup(
        <EngineerStudio
          progress={p}
          save={() => {}}
          open={() => {}}
          openLayout={() => {}}
          openQuiz={() => {}}
          preview={() => {}}
        />
      );
      expect(html, `tab ${tab} rendered NaN`).not.toContain('NaN');
      expect(html, `tab ${tab} leaked banned metaphor`).not.toMatch(/水池|水库|溢洪道|水龙头/);
    }
  });
});
