/**
 * Alternating-parameter retest drills (隔周换参复测 · v60).
 *
 * Key rigor invariants:
 * - Numeric grading enforces engineering boundaries cleanly:
 *   - Hold-up A (exact 0.5045 V > 0.50 V): [0.502, 0.508], rejects 0.496 V.
 *   - ADC A (unrounded ln(8192) × 10.0 kΩ × 10 nF = 901.0913 µs): discrete exact
 *     acceptance of 1-decimal theory (901.1 µs) OR ceiling min integer (902 µs) ONLY;
 *     rejects 890, 901, 901.5, 902.2, 905 µs.
 *   - ADC B (unrounded ln(8192) × 4.7 kΩ × 22 nF = 931.7284 µs, integer timer only):
 *     discrete exact acceptance of ceiling min integer (932 µs) ONLY;
 *     rejects 931.7, 931.8, 932.1, 933 µs.
 * - Verdict option order is balanced across all 8 drills (4 first, 4 second).
 * - Committed historical records and active working drafts are stored separately:
 *   - Opening a blank exam (`startFreshRetestSet`), switching sets, reloading, or
 *     exporting/restoring JSON backups NEVER wipes a previously committed pass.
 *   - Unsubmitted drafts NEVER count as a new score; blank drafts cannot be submitted.
 *   - `discardRetestDraft` restores the last committed record; `restoreRetestBestPass`
 *     restores the preserved historical passing record.
 *   - A failed new attempt is graded and displayed separately from the preserved
 *     historical passing record.
 * - `spacedMastered` requires BOTH numeric AND engineering verdicts passed on
 *   BOTH sets with >= 7 calendar days between independent committed passes.
 *
 * Persistence: compact 22-slot string array under studioKey('retest'),
 * staying well within storage.ts limits (<= 40 items, <= 400 chars/item):
 *   [0..3]   Set A active numeric answers
 *   [4..7]   Set B active numeric answers
 *   [8]      Set A active submit date (YYYY-MM-DD, '' while editing draft)
 *   [9]      Set B active submit date (YYYY-MM-DD, '' while editing draft)
 *   [10..13] Set A active engineering verdicts ('exceed' | 'ok' | '')
 *   [14..17] Set B active engineering verdicts ('exceed' | 'ok' | '')
 *   [18]     Set A last committed record JSON {d, a, v}
 *   [19]     Set B last committed record JSON {d, a, v}
 *   [20]     Set A preserved historical best passing record JSON {d, a, v}
 *   [21]     Set B preserved historical best passing record JSON {d, a, v}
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
  /** When set, ONLY exact matches against these discrete formula-derived values pass. */
  acceptedValues?: number[];
  /** When true (together with acceptedValues), decimal inputs are strictly rejected. */
  integerOnly?: boolean;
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

// Compute unrounded 12-bit 0.5 LSB settling thresholds directly from ln(8192) × R_th × C_in
const ADC_A_EXACT_US = Math.log(8192) * (10.0 * 10); // 901.0913347... µs
const ADC_A_THEORY_1DP = Number(ADC_A_EXACT_US.toFixed(1)); // 901.1 µs
const ADC_A_MIN_INT = Math.ceil(ADC_A_EXACT_US); // 902 µs

const ADC_B_EXACT_US = Math.log(8192) * (4.7 * 22); // 931.7284401... µs
const ADC_B_MIN_INT = Math.ceil(ADC_B_EXACT_US); // 932 µs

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
        expected: ADC_A_THEORY_1DP,
        minValid: ADC_A_THEORY_1DP,
        maxValid: ADC_A_MIN_INT,
        acceptedValues: [ADC_A_THEORY_1DP, ADC_A_MIN_INT],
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
        question: '计算满足残差 ≤ 0.5 LSB 的最小整数微秒设置（仅接受定时器可配置的最小整微秒，严禁填小数或向下截断）',
        unit: 'µs',
        expected: ADC_B_MIN_INT,
        minValid: ADC_B_MIN_INT,
        maxValid: ADC_B_MIN_INT,
        acceptedValues: [ADC_B_MIN_INT],
        integerOnly: true,
        verdictPrompt: '相比 A 组，将电阻减半并把电容翻倍后所需最小等待时间：',
        expectedVerdict: 'exceed',
        // Correct option placed 1st
        verdictOptions: [
          { id: 'exceed', label: '反而更长（沿用 A 组等待时间会建立不足，须按新参数重新向上取整）' },
          { id: 'ok', label: '更短（直接沿用 A 组等待时间足够）' },
        ],
        takeaway: 'τ = 103.4 µs，理论最小时间 103.4 × ln(8192) ≈ 931.73 µs（任何小数或 931.7 µs 均不可配置或超限），定时器最小整微秒设置必须向上取整为 932 µs。',
      },
    },
  },
];

export interface RetestCommittedRecord {
  submittedAt: string;
  answers: string[];
  results: boolean[];
  verdicts: string[];
  verdictResults: boolean[];
  verdictAnsweredCount: number;
  verdictPassedCount: number;
  passedCount: number;
  passed: boolean;
  strictWithVerdictsPassed: boolean;
}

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
  /** True when all 4 numeric answers and all 4 verdicts in the active sheet are empty. */
  isBlank: boolean;
  /** True when the active sheet is unsubmitted (editing a new or fresh draft). */
  isDraft: boolean;
  /** Most recently committed submission for this set (preserved across blank drafts). */
  history: RetestCommittedRecord | null;
  /** Highest-ranking committed passing record for this set (preserved across drafts and failed retries). */
  bestPass: RetestCommittedRecord | null;
  /** Effective committed pass state (active committed OR preserved historical bestPass, never unsubmitted draft). */
  effectivePassed: boolean;
  /** Effective strict pass state (numeric + verdicts) from committed records only. */
  effectiveStrictPassed: boolean;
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

interface StoredSnapshot {
  d: string;
  a: string[];
  v: string[];
}

const TOTAL_SLOTS = 22;
const ISO_DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

function slotIndices(setId: RetestSetId) {
  return setId === 'A'
    ? { numOffset: 0, dateIdx: 8, verdictOffset: 10, historyIdx: 18, bestIdx: 20 }
    : { numOffset: 4, dateIdx: 9, verdictOffset: 14, historyIdx: 19, bestIdx: 21 };
}

function normalizeRetest(raw: string[] = []): string[] {
  return Array.from({ length: TOTAL_SLOTS }, (_, i) => (typeof raw[i] === 'string' ? raw[i] : ''));
}

function daysBetween(dayA: string, dayB: string): number | null {
  if (!ISO_DAY_RE.test(dayA) || !ISO_DAY_RE.test(dayB)) return null;
  const a = Date.parse(dayA + 'T00:00:00Z');
  const b = Date.parse(dayB + 'T00:00:00Z');
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.round(Math.abs(b - a) / 86400000);
}

function gradeNumeric(rawText: string, v: RetestVariant): boolean {
  const trimmed = rawText.trim();
  if (!trimmed) return false;
  if (v.integerOnly && !/^[+-]?\d+$/.test(trimmed)) return false;
  const val = Number(trimmed);
  if (!Number.isFinite(val)) return false;
  if (v.acceptedValues && v.acceptedValues.length > 0) {
    return v.acceptedValues.some((target) => Math.abs(val - target) < 1e-9);
  }
  return val >= v.minValid && val <= v.maxValid;
}

function evaluateRecord(
  setId: RetestSetId,
  answers: string[],
  verdicts: string[],
  submittedAt: string
): RetestCommittedRecord {
  const results = RETEST_DRILLS.map((drill, i) =>
    Boolean(submittedAt && gradeNumeric(answers[i] ?? '', drill.sets[setId]))
  );
  const verdictResults = RETEST_DRILLS.map((drill, i) =>
    Boolean(submittedAt && verdicts[i] === drill.sets[setId].expectedVerdict)
  );
  const verdictAnsweredCount = verdicts.filter((x) => x === 'ok' || x === 'exceed').length;
  const verdictPassedCount = verdictResults.filter(Boolean).length;
  const passedCount = results.filter(Boolean).length;
  const passed = Boolean(submittedAt) && passedCount === RETEST_DRILLS.length;
  return {
    submittedAt,
    answers: RETEST_DRILLS.map((_, i) => answers[i] ?? ''),
    results,
    verdicts: RETEST_DRILLS.map((_, i) => verdicts[i] ?? ''),
    verdictResults,
    verdictAnsweredCount,
    verdictPassedCount,
    passedCount,
    passed,
    strictWithVerdictsPassed: passed && verdictPassedCount === RETEST_DRILLS.length,
  };
}

function parseSnapshot(rawStr: string, setId: RetestSetId): RetestCommittedRecord | null {
  if (!rawStr) return null;
  try {
    const parsed = JSON.parse(rawStr) as Partial<StoredSnapshot>;
    if (!parsed || typeof parsed.d !== 'string' || !parsed.d.trim()) return null;
    if (!Array.isArray(parsed.a) || !Array.isArray(parsed.v)) return null;
    const answers = RETEST_DRILLS.map((_, i) => (typeof parsed.a![i] === 'string' ? parsed.a![i].slice(0, 24) : ''));
    const verdicts = RETEST_DRILLS.map((_, i) =>
      parsed.v![i] === 'ok' || parsed.v![i] === 'exceed' ? parsed.v![i] : ''
    );
    return evaluateRecord(setId, answers, verdicts, parsed.d.slice(0, 16));
  } catch {
    return null;
  }
}

function encodeSnapshot(record: RetestCommittedRecord): string {
  const payload: StoredSnapshot = {
    d: record.submittedAt.slice(0, 16),
    a: record.answers.slice(0, RETEST_DRILLS.length).map((x) => x.slice(0, 24)),
    v: record.verdicts.slice(0, RETEST_DRILLS.length).map((x) => (x === 'ok' || x === 'exceed' ? x : '')),
  };
  return JSON.stringify(payload);
}

function passRank(record: RetestCommittedRecord | null): number {
  if (!record || !record.submittedAt) return 0;
  if (record.strictWithVerdictsPassed) return 2;
  if (record.passed) return 1;
  return 0;
}

function activeSnapshotFromSlots(s: string[], setId: RetestSetId): RetestCommittedRecord | null {
  const { numOffset, dateIdx, verdictOffset } = slotIndices(setId);
  const submittedAt = s[dateIdx];
  if (!submittedAt) return null;
  const answers = RETEST_DRILLS.map((_, i) => s[numOffset + i]);
  const verdicts = RETEST_DRILLS.map((_, i) => s[verdictOffset + i]);
  return evaluateRecord(setId, answers, verdicts, submittedAt);
}

function effectiveBestForOther(s: string[], otherId: RetestSetId): RetestCommittedRecord | null {
  const { bestIdx } = slotIndices(otherId);
  const storedBest = parseSnapshot(s[bestIdx], otherId);
  const active = activeSnapshotFromSlots(s, otherId);
  if (passRank(active) > passRank(storedBest)) return active;
  return storedBest ?? (passRank(active) > 0 ? active : null);
}

/**
 * Archive the active committed set into `lastCommitted` (slot 18/19) and, if it
 * matches or improves historical mastery, into `bestPass` (slot 20/21).
 */
function archiveActiveIfCommitted(s: string[], setId: RetestSetId): void {
  const active = activeSnapshotFromSlots(s, setId);
  if (!active) return;

  const { historyIdx, bestIdx } = slotIndices(setId);
  s[historyIdx] = encodeSnapshot(active);

  const prevBest = parseSnapshot(s[bestIdx], setId);
  const newRank = passRank(active);
  const prevRank = passRank(prevBest);
  if (newRank <= 0) return;

  if (!prevBest || newRank > prevRank) {
    s[bestIdx] = encodeSnapshot(active);
    return;
  }

  // Same rank: keep whichever achieves >= spaced-day gap against the other set's best pass
  const otherId: RetestSetId = setId === 'A' ? 'B' : 'A';
  const otherBest = effectiveBestForOther(s, otherId);
  const oldGap = otherBest ? (daysBetween(otherBest.submittedAt, prevBest.submittedAt) ?? 0) : 0;
  const newGap = otherBest ? (daysBetween(otherBest.submittedAt, active.submittedAt) ?? 0) : 0;
  if (newGap >= oldGap) {
    s[bestIdx] = encodeSnapshot(active);
  }
}

function isActiveSetBlank(s: string[], setId: RetestSetId): boolean {
  const { numOffset, verdictOffset } = slotIndices(setId);
  for (let i = 0; i < RETEST_DRILLS.length; i++) {
    if (s[numOffset + i].trim() !== '' || s[verdictOffset + i].trim() !== '') {
      return false;
    }
  }
  return true;
}

export function recommendedRetestSet(isoDay: string): RetestSetId {
  const base = new Date(isoDay + 'T00:00:00Z');
  if (Number.isNaN(base.getTime())) return 'A';
  const weekIndex = Math.floor(base.getTime() / (7 * 86400000));
  return Math.abs(weekIndex) % 2 === 0 ? 'A' : 'B';
}

function evalSet(raw: string[], setId: RetestSetId): RetestSetStatus {
  const s = normalizeRetest(raw);
  const { numOffset, dateIdx, verdictOffset, historyIdx, bestIdx } = slotIndices(setId);
  const submittedAt = s[dateIdx];
  const answers = RETEST_DRILLS.map((_, i) => s[numOffset + i]);
  const verdicts = RETEST_DRILLS.map((_, i) => s[verdictOffset + i]);
  const active = evaluateRecord(setId, answers, verdicts, submittedAt);

  const storedHistory = parseSnapshot(s[historyIdx], setId);
  const storedBest = parseSnapshot(s[bestIdx], setId);
  const history = submittedAt ? active : storedHistory ?? storedBest;

  // Compute effective best passing record from committed data ONLY (never unsubmitted draft)
  let bestPass: RetestCommittedRecord | null = storedBest;
  if (submittedAt && passRank(active) > 0) {
    if (!bestPass || passRank(active) > passRank(bestPass)) {
      bestPass = active;
    } else if (passRank(active) === passRank(bestPass)) {
      const otherId: RetestSetId = setId === 'A' ? 'B' : 'A';
      const otherBest = effectiveBestForOther(s, otherId);
      const oldGap = otherBest ? (daysBetween(otherBest.submittedAt, bestPass.submittedAt) ?? 0) : 0;
      const newGap = otherBest ? (daysBetween(otherBest.submittedAt, active.submittedAt) ?? 0) : 0;
      if (newGap >= oldGap) {
        bestPass = active;
      }
    }
  }

  const isBlank = answers.every((a) => a.trim() === '') && verdicts.every((v) => v.trim() === '');

  return {
    setId,
    answers: active.answers,
    results: active.results,
    verdicts: active.verdicts,
    verdictResults: active.verdictResults,
    verdictAnsweredCount: active.verdictAnsweredCount,
    verdictPassedCount: active.verdictPassedCount,
    passedCount: active.passedCount,
    passed: active.passed,
    strictWithVerdictsPassed: active.strictWithVerdictsPassed,
    submittedAt,
    isBlank,
    isDraft: !submittedAt,
    history,
    bestPass,
    effectivePassed: active.passed || Boolean(bestPass?.passed),
    effectiveStrictPassed: active.strictWithVerdictsPassed || Boolean(bestPass?.strictWithVerdictsPassed),
  };
}

export function evaluateRetestDrills(raw: string[] = [], isoDay = ''): RetestSummary {
  const setA = evalSet(raw, 'A');
  const setB = evalSet(raw, 'B');
  const passedSets = Number(setA.effectivePassed) + Number(setB.effectivePassed);
  const bothPassed = passedSets === 2;
  const strictBothPassed = setA.effectiveStrictPassed && setB.effectiveStrictPassed;

  // Compute day gap from committed strict-passing records when both exist; otherwise from latest committed dates.
  const strictDateA = setA.bestPass?.strictWithVerdictsPassed
    ? setA.bestPass.submittedAt
    : setA.strictWithVerdictsPassed
      ? setA.submittedAt
      : '';
  const strictDateB = setB.bestPass?.strictWithVerdictsPassed
    ? setB.bestPass.submittedAt
    : setB.strictWithVerdictsPassed
      ? setB.submittedAt
      : '';

  let dayGap: number | null = null;
  if (strictDateA && strictDateB) {
    dayGap = daysBetween(strictDateA, strictDateB);
  } else {
    const commitDateA = setA.submittedAt || setA.history?.submittedAt || '';
    const commitDateB = setB.submittedAt || setB.history?.submittedAt || '';
    dayGap = commitDateA && commitDateB ? daysBetween(commitDateA, commitDateB) : null;
  }

  // Comprehensive spaced mastery requires BOTH numeric AND engineering verdicts passed on BOTH sets with >= 7 days gap!
  const spacedMastered = Boolean(strictBothPassed && dayGap !== null && dayGap >= 7);

  const effectivePassedA = setA.passed ? setA.passedCount : (setA.bestPass?.passedCount ?? setA.passedCount);
  const effectivePassedB = setB.passed ? setB.passedCount : (setB.bestPass?.passedCount ?? setB.passedCount);

  return {
    recommendedSet: recommendedRetestSet(isoDay),
    setA,
    setB,
    passedSets,
    bothPassed,
    strictBothPassed,
    dayGap,
    spacedMastered,
    totalPassedDrills: effectivePassedA + effectivePassedB,
    totalDrills: RETEST_DRILLS.length * 2,
  };
}

export function updateRetestAnswer(raw: string[], setId: RetestSetId, drillIdx: number, value: string): string[] {
  const next = normalizeRetest(raw);
  archiveActiveIfCommitted(next, setId);
  const { numOffset, dateIdx } = slotIndices(setId);
  next[numOffset + drillIdx] = value.slice(0, 24);
  next[dateIdx] = '';
  return next;
}

export function updateRetestVerdict(
  raw: string[],
  setId: RetestSetId,
  drillIdx: number,
  verdict: RetestVerdictId
): string[] {
  const next = normalizeRetest(raw);
  archiveActiveIfCommitted(next, setId);
  const { verdictOffset, dateIdx } = slotIndices(setId);
  next[verdictOffset + drillIdx] = verdict;
  next[dateIdx] = '';
  return next;
}

/**
 * Open a blank exam draft for formal spaced retesting on one parameter set while
 * archiving its committed record & preserving historical mastery untouched.
 */
export function startFreshRetestSet(raw: string[], setId: RetestSetId): string[] {
  const next = normalizeRetest(raw);
  // Preserve committed records for both sets before opening a blank draft
  archiveActiveIfCommitted(next, 'A');
  archiveActiveIfCommitted(next, 'B');
  const { numOffset, dateIdx, verdictOffset } = slotIndices(setId);
  for (let i = 0; i < RETEST_DRILLS.length; i++) {
    next[numOffset + i] = '';
    next[verdictOffset + i] = '';
  }
  next[dateIdx] = '';
  return next;
}

function restoreSnapshotIntoActive(s: string[], setId: RetestSetId, snap: RetestCommittedRecord): string[] {
  const { numOffset, dateIdx, verdictOffset } = slotIndices(setId);
  for (let i = 0; i < RETEST_DRILLS.length; i++) {
    s[numOffset + i] = snap.answers[i] ?? '';
    s[verdictOffset + i] = snap.verdicts[i] ?? '';
  }
  s[dateIdx] = snap.submittedAt;
  return s;
}

/**
 * Abandon an unsubmitted draft and restore the last committed submission (or best pass).
 */
export function discardRetestDraft(raw: string[], setId: RetestSetId): string[] {
  const next = normalizeRetest(raw);
  const { historyIdx, bestIdx } = slotIndices(setId);
  const target = parseSnapshot(next[historyIdx], setId) ?? parseSnapshot(next[bestIdx], setId);
  if (!target) return next;
  return restoreSnapshotIntoActive(next, setId, target);
}

/**
 * Restore the preserved historical best passing record into view (e.g. after viewing a failed retry).
 */
export function restoreRetestBestPass(raw: string[], setId: RetestSetId): string[] {
  const next = normalizeRetest(raw);
  const { bestIdx } = slotIndices(setId);
  const target = parseSnapshot(next[bestIdx], setId);
  if (!target) return next;
  return restoreSnapshotIntoActive(next, setId, target);
}

/**
 * Submit a parameter set.
 * - Refuses to overwrite an already-submitted timestamp (prevents forging >=7-day gap).
 * - Refuses to submit a completely blank sheet (prevents locking empty forms).
 * - Archives the committed submission while preserving any prior passing record in `bestPass`.
 */
export function submitRetestSet(raw: string[], setId: RetestSetId, today: string): string[] {
  const next = normalizeRetest(raw);
  const { dateIdx } = slotIndices(setId);
  if (next[dateIdx]) {
    return next;
  }
  if (isActiveSetBlank(next, setId)) {
    return next;
  }
  // Ensure the other set's committed record is archived before comparing gaps
  const otherId: RetestSetId = setId === 'A' ? 'B' : 'A';
  archiveActiveIfCommitted(next, otherId);

  next[dateIdx] = today.slice(0, 16);
  archiveActiveIfCommitted(next, setId);
  return next;
}
