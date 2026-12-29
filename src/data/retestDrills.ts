/**
 * Alternating-parameter retest drills (隔周换参复测 · v59).
 *
 * Key rigor invariants:
 * - Numeric acceptance intervals [minValid, maxValid] NEVER cross the engineering
 *   pass/fail threshold and reject non-minimal settling answers:
 *   - Hold-up A (exact 0.5045 V > 0.50 V): [0.502, 0.508], rejects 0.496 V.
 *   - ADC A (exact 901.091 µs): [901.09, 902.2], rejects 890 µs & 901 µs
 *     (residual 0.50046 LSB > 0.5 LSB), accepts theory 901.1 µs & min int 902 µs.
 *   - ADC B (exact 931.728 µs): [931.73, 932.2], rejects 931.7 µs (0.50014 LSB)
 *     for timer setting and accepts exact/min-integer 932 µs.
 * - Verdict option order is balanced across all 8 drills (4 first, 4 second).
 * - `spacedMastered` requires BOTH numeric AND engineering verdicts passed on
 *   BOTH sets with >= 7 calendar days between independent submissions.
 * - Re-submitting an already-submitted historical record does NOT overwrite its
 *   date; formal spaced retest requires starting a blank attempt (`startFreshRetestSet`).
 *
 * Persistence: compact 18-slot string array under studioKey('retest'):
 *   [0..3]   Set A numeric answers
 *   [4..7]   Set B numeric answers
 *   [8]      Set A submit date (YYYY-MM-DD)
 *   [9]      Set B submit date (YYYY-MM-DD)
 *   [10..13] Set A engineering verdict selections ('exceed' | 'ok' | '')
 *   [14..17] Set B engineering verdict selections ('exceed' | 'ok' | '')
 */

export type RetestSetId = 'A' | 'B';
export type RetestVerdictId = 'ok' | 'exceed';

export interface RetestVariant {
  params: string;
  question: string;
  unit: string;
  expected: number;
  minValid: number;
  maxValid: number;
  verdictPrompt: string;
  expectedVerdict: RetestVerdictId;
  verdictOptions: { id: RetestVerdictId; label: string }[];
  takeaway: string;
}

export interface RetestDrill {
  id: string;
  title: string;
  formulaHint: string;
  sets: Record<RetestSetId, RetestVariant>;
}

export const RETEST_DRILLS: RetestDrill[] = [
  {
    id: 'esr-holdup',
    title: '双电源保持电容 + ESR 跌落核算',
    formulaHint: 'ΔV_total = I_load × Δt / C_eff + I_load × ESR',
    sets: {
      A: {
        params: 'I_load = 0.50 A，完全失供 Δt = 200 µs，等效总电容 C_eff = 220 µF，ESR = 0.10 Ω，允许最大跌落 0.50 V',
        question: '计算总压降 ΔV_total（保留 3 位小数，同时计入电荷跌落与 ESR 瞬时台阶）',
        unit: 'V',
        expected: 0.505,
        minValid: 0.502,
        maxValid: 0.508,
        verdictPrompt: '按 0.50 V 门限判定本组参数是否满足需求：',
        expectedVerdict: 'exceed',
        // Correct option placed 2nd (balanced ordering)
        verdictOptions: [
          { id: 'ok', label: '≤ 0.50 V 门限（满足）' },
          { id: 'exceed', label: '超出 0.50 V 门限（不满足）' },
        ],
        takeaway: '0.4545 V + 0.050 V = 0.5045 V（≈ 0.505 V）> 0.50 V，单靠理想公式 C≥200 µF 会漏算 ESR 瞬时台阶导致误判。',
      },
      B: {
        params: '换参：I_load = 0.80 A，完全失供 Δt = 150 µs，C_eff = 330 µF，ESR = 0.12 Ω，允许最大跌落 0.50 V',
        question: '计算换参后的总压降 ΔV_total（保留 3 位小数）',
        unit: 'V',
        expected: 0.46,
        minValid: 0.455,
        maxValid: 0.465,
        verdictPrompt: '按 0.50 V 门限判定本组常温参数是否满足需求：',
        expectedVerdict: 'ok',
        // Correct option placed 2nd (balanced ordering)
        verdictOptions: [
          { id: 'exceed', label: '超出 0.50 V 门限（不满足）' },
          { id: 'ok', label: '≤ 0.50 V 门限（常温满足，但仍需复核低温 ESR 余量）' },
        ],
        takeaway: '0.3636 V + 0.096 V = 0.4596 V（≈ 0.460 V）≤ 0.50 V，但仅余 40 mV，低温 ESR 翻倍至 0.24 Ω 将飙至 0.556 V 超限。',
      },
    },
  },
  {
    id: 'buck-fb',
    title: '同步 Buck 反馈分压目标输出验算',
    formulaHint: 'V_out = V_ref × (1 + R_top / R_bot)',
    sets: {
      A: {
        params: '芯片基准 V_ref = 0.596 V（TPS54202），R_top = 45.3 kΩ，R_bot = 10.0 kΩ，目标轨 3.30 V ± 2%（3.234~3.366 V）',
        question: '按 0.596 V 精确基准计算标称输出电压 V_out（保留 2~3 位小数）',
        unit: 'V',
        expected: 3.296,
        minValid: 3.28,
        maxValid: 3.31,
        verdictPrompt: '判定该标称输出是否落在 3.30 V ± 2% 内：',
        expectedVerdict: 'ok',
        // Correct option placed 1st
        verdictOptions: [
          { id: 'ok', label: '落在 3.30 V ± 2% 窗口内' },
          { id: 'exceed', label: '超出 3.30 V ± 2% 窗口' },
        ],
        takeaway: '0.596 × (1 + 4.53) = 3.296 V（须按手册 0.596 V 而非粗估 0.6 V，更不可与 0.800 V 芯片混用阻值）。',
      },
      B: {
        params: '换参：换用 V_ref = 0.800 V 芯片，R_top = 52.3 kΩ，R_bot = 10.0 kΩ，目标轨 5.00 V ± 2%（4.90~5.10 V）',
        question: '计算换参后的标称输出电压 V_out（保留 2~3 位小数）',
        unit: 'V',
        expected: 4.984,
        minValid: 4.96,
        maxValid: 5.0,
        verdictPrompt: '判定该标称输出是否落在 5.00 V ± 2% 内：',
        expectedVerdict: 'ok',
        // Correct option placed 2nd
        verdictOptions: [
          { id: 'exceed', label: '超出 5.00 V ± 2% 窗口' },
          { id: 'ok', label: '落在 5.00 V ± 2% 窗口内' },
        ],
        takeaway: '0.800 × (1 + 5.23) = 4.984 V，满足 5.00 V ± 2% 标称窗口（量产仍需再叠 1% 电阻与 V_ref 容差做 WCCA）。',
      },
    },
  },
  {
    id: 'ldo-thermal',
    title: 'LDO 满载结温边界核算',
    formulaHint: 'T_J = T_A + (V_in − V_out) × I_out × θ_JA（红线 T_J,max = 125 °C）',
    sets: {
      A: {
        params: 'V_in = 5.0 V，V_out = 3.3 V，I_out = 0.40 A，θ_JA = 70 °C/W，环境 T_A = 40 °C',
        question: '计算忽略静态电流时的满载结温 T_J（保留 1 位小数）',
        unit: '°C',
        expected: 87.6,
        minValid: 86.5,
        maxValid: 88.8,
        verdictPrompt: '按 125 °C 结温红线判定该方案：',
        expectedVerdict: 'ok',
        // Correct option placed 1st
        verdictOptions: [
          { id: 'ok', label: '< 125 °C 结温红线（满载热安全）' },
          { id: 'exceed', label: '≥ 125 °C（热超限，须换 Buck）' },
        ],
        takeaway: 'P = 0.68 W，ΔT = 47.6 °C，T_J = 87.6 °C < 125 °C（满足温升要求，仍需留足散热铜皮）。',
      },
      B: {
        params: '换参：V_in = 12.0 V，V_out = 5.0 V，I_out = 0.25 A，θ_JA = 55 °C/W，环境 T_A = 45 °C',
        question: '计算换参后的满载结温 T_J（保留 1~2 位小数）',
        unit: '°C',
        expected: 141.25,
        minValid: 140.0,
        maxValid: 142.5,
        verdictPrompt: '按 125 °C 结温红线判定该方案：',
        expectedVerdict: 'exceed',
        // Correct option placed 1st
        verdictOptions: [
          { id: 'exceed', label: '超过 125 °C 红线（热失效，不可硬用 LDO）' },
          { id: 'ok', label: '< 125 °C（可直接选用 LDO）' },
        ],
        takeaway: 'P = 1.75 W，ΔT = 96.25 °C，T_J = 141.25 °C > 125 °C 红线！高压差不可硬用 LDO，须改同步 Buck。',
      },
    },
  },
  {
    id: 'rc-settle',
    title: '12-bit ADC RC 前端 0.5 LSB 最小等待时间',
    formulaHint: 'τ = R_th × C_in；t_min(0.5 LSB, 12-bit) = ln(8192) × τ ≈ 9.01091 × τ',
    sets: {
      A: {
        params: '戴维南源阻 R_th = 10.0 kΩ，滤波电容 C_in = 10 nF',
        question: '计算满足残差 ≤ 0.5 LSB 的理论最小时间（保留 1 位小数）或定时器最小整微秒设置（向上取整，严禁向下截断）',
        unit: 'µs',
        expected: 901.1,
        // Exact threshold is 901.0913 µs: rejects 901 (0.50046 LSB > 0.5 LSB) and rejects non-minimal values > 902.2
        minValid: 901.09,
        maxValid: 902.2,
        verdictPrompt: '若定时器只能设整微秒，按理论公式向下截断取整时残差略超 0.5 LSB，应选：',
        expectedVerdict: 'exceed',
        // Correct option placed 2nd
        verdictOptions: [
          { id: 'ok', label: '向下截断取整已足够，无需向上取整' },
          { id: 'exceed', label: '向下截断会超出 0.5 LSB 门限，最小整数设置必须向上取整' },
        ],
        takeaway: '理论最小时间 100 × ln(8192) ≈ 901.091 µs（保留 1 位小数 901.1 µs）；901 µs 残差 0.5005 LSB > 0.5 LSB，定时器最小整微秒设置必须取 902 µs。',
      },
      B: {
        params: '换参：戴维南源阻 R_th = 4.7 kΩ，滤波电容 C_in = 22 nF（定时器仅支持整微秒设定）',
        question: '计算满足残差 ≤ 0.5 LSB 的最小整数微秒设置（理论值保留 1 位小数仅供对比，定时器不得低于理论下限）',
        unit: 'µs',
        expected: 932,
        // Exact threshold is 931.7284 µs: rejects 931.7 (0.50014 LSB > 0.5 LSB) and rejects non-minimal values > 932.2
        minValid: 931.73,
        maxValid: 932.2,
        verdictPrompt: '相比 A 组，将电阻减半并把电容翻倍后所需最小等待时间：',
        expectedVerdict: 'exceed',
        // Correct option placed 1st
        verdictOptions: [
          { id: 'exceed', label: '反而更长（沿用 A 组等待时间会建立不足，须按新参数重新向上取整）' },
          { id: 'ok', label: '更短（直接沿用 A 组等待时间足够）' },
        ],
        takeaway: 'τ = 103.4 µs，理论最小时间 103.4 × ln(8192) ≈ 931.73 µs（一位小数 931.7 µs 残差 0.50014 LSB 略超限），定时器最小整微秒设置必须向上取整为 932 µs。',
      },
    },
  },
];

export interface RetestSetStatus {
  setId: RetestSetId;
  answers: string[];
  results: boolean[];
  verdicts: string[];
  verdictResults: boolean[];
  verdictAnsweredCount: number;
  verdictPassedCount: number;
  passedCount: number;
  passed: boolean;
  strictWithVerdictsPassed: boolean;
  submittedAt: string;
}

export interface RetestSummary {
  recommendedSet: RetestSetId;
  setA: RetestSetStatus;
  setB: RetestSetStatus;
  passedSets: number;
  bothPassed: boolean;
  strictBothPassed: boolean;
  dayGap: number | null;
  spacedMastered: boolean;
  totalPassedDrills: number;
  totalDrills: number;
}

const TOTAL_SLOTS = 18;

function normalizeRetest(raw: string[] = []): string[] {
  return Array.from({ length: TOTAL_SLOTS }, (_, i) => (typeof raw[i] === 'string' ? raw[i] : ''));
}

function daysBetween(dayA: string, dayB: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dayA) || !/^\d{4}-\d{2}-\d{2}$/.test(dayB)) return null;
  const a = Date.parse(dayA + 'T00:00:00Z');
  const b = Date.parse(dayB + 'T00:00:00Z');
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.round(Math.abs(b - a) / 86400000);
}

export function recommendedRetestSet(isoDay: string): RetestSetId {
  const base = new Date(isoDay + 'T00:00:00Z');
  if (Number.isNaN(base.getTime())) return 'A';
  const weekIndex = Math.floor(base.getTime() / (7 * 86400000));
  return Math.abs(weekIndex) % 2 === 0 ? 'A' : 'B';
}

function evalSet(raw: string[], setId: RetestSetId): RetestSetStatus {
  const s = normalizeRetest(raw);
  const numOffset = setId === 'A' ? 0 : 4;
  const verdictOffset = setId === 'A' ? 10 : 14;
  const submittedAt = s[setId === 'A' ? 8 : 9];
  const answers = RETEST_DRILLS.map((_, i) => s[numOffset + i]);
  const verdicts = RETEST_DRILLS.map((_, i) => s[verdictOffset + i]);

  const results = RETEST_DRILLS.map((drill, i) => {
    const rawText = answers[i].trim();
    const val = Number(rawText);
    const v = drill.sets[setId];
    return Boolean(
      submittedAt &&
        rawText !== '' &&
        Number.isFinite(val) &&
        val >= v.minValid &&
        val <= v.maxValid
    );
  });

  const verdictResults = RETEST_DRILLS.map((drill, i) =>
    Boolean(submittedAt && verdicts[i] === drill.sets[setId].expectedVerdict)
  );
  const verdictAnsweredCount = verdicts.filter((x) => x === 'ok' || x === 'exceed').length;
  const verdictPassedCount = verdictResults.filter(Boolean).length;
  const passedCount = results.filter(Boolean).length;
  const passed = Boolean(submittedAt) && passedCount === RETEST_DRILLS.length;

  return {
    setId,
    answers,
    results,
    verdicts,
    verdictResults,
    verdictAnsweredCount,
    verdictPassedCount,
    passedCount,
    passed,
    strictWithVerdictsPassed: passed && verdictPassedCount === RETEST_DRILLS.length,
    submittedAt,
  };
}

export function evaluateRetestDrills(raw: string[] = [], isoDay = ''): RetestSummary {
  const setA = evalSet(raw, 'A');
  const setB = evalSet(raw, 'B');
  const passedSets = Number(setA.passed) + Number(setB.passed);
  const bothPassed = passedSets === 2;
  const strictBothPassed = setA.strictWithVerdictsPassed && setB.strictWithVerdictsPassed;
  const dayGap =
    setA.submittedAt && setB.submittedAt ? daysBetween(setA.submittedAt, setB.submittedAt) : null;
  // Comprehensive spaced mastery requires BOTH numeric AND engineering verdicts passed on BOTH sets with >= 7 days gap!
  const spacedMastered = Boolean(strictBothPassed && dayGap !== null && dayGap >= 7);

  return {
    recommendedSet: recommendedRetestSet(isoDay),
    setA,
    setB,
    passedSets,
    bothPassed,
    strictBothPassed,
    dayGap,
    spacedMastered,
    totalPassedDrills: setA.passedCount + setB.passedCount,
    totalDrills: RETEST_DRILLS.length * 2,
  };
}

export function updateRetestAnswer(raw: string[], setId: RetestSetId, drillIdx: number, value: string): string[] {
  const next = normalizeRetest(raw);
  const offset = setId === 'A' ? 0 : 4;
  next[offset + drillIdx] = value.slice(0, 24);
  next[setId === 'A' ? 8 : 9] = '';
  return next;
}

export function updateRetestVerdict(
  raw: string[],
  setId: RetestSetId,
  drillIdx: number,
  verdict: RetestVerdictId
): string[] {
  const next = normalizeRetest(raw);
  const offset = setId === 'A' ? 10 : 14;
  next[offset + drillIdx] = verdict;
  next[setId === 'A' ? 8 : 9] = '';
  return next;
}

/**
 * Open a blank exam sheet for formal spaced retesting on one parameter set while
 * preserving the other set's historical record untouched.
 */
export function startFreshRetestSet(raw: string[], setId: RetestSetId): string[] {
  const next = normalizeRetest(raw);
  const numOffset = setId === 'A' ? 0 : 4;
  const verdictOffset = setId === 'A' ? 10 : 14;
  for (let i = 0; i < RETEST_DRILLS.length; i++) {
    next[numOffset + i] = '';
    next[verdictOffset + i] = '';
  }
  next[setId === 'A' ? 8 : 9] = '';
  return next;
}

/**
 * Submit a parameter set. Refuses to overwrite an already-submitted timestamp so
 * clicking submit on prefilled historical answers can NEVER forge a >=7-day gap.
 */
export function submitRetestSet(raw: string[], setId: RetestSetId, today: string): string[] {
  const next = normalizeRetest(raw);
  const dateIdx = setId === 'A' ? 8 : 9;
  if (next[dateIdx]) {
    return next;
  }
  next[dateIdx] = today.slice(0, 16);
  return next;
}
