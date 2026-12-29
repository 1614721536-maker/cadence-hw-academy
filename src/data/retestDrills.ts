/**
 * Alternating-parameter retest drills (隔周换参复测 · v57).
 *
 * Distinguishes memorizing a static worked example from genuinely knowing the
 * underlying physical equation & boundary check by evaluating two distinct
 * parameter sets (Set A vs Set B, auto-alternated by ISO training week).
 *
 * Persistence: compact 10-slot string array under studioKey('retest'):
 *   [0..3] Set A answers, [4..7] Set B answers, [8] Set A submit date, [9] Set B submit date.
 */

export type RetestSetId = 'A' | 'B';

export interface RetestVariant {
  params: string;
  question: string;
  unit: string;
  expected: number;
  tolerance: number;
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
        params: 'I_load = 0.50 A，完全失供 Δt = 200 µs，等效总电容 C_eff = 220 µF，ESR = 0.10 Ω',
        question: '计算总压降 ΔV_total（保留 3 位小数，用于判定是否超过 0.50 V 门限）',
        unit: 'V',
        expected: 0.505,
        tolerance: 0.01,
        takeaway: '0.455 V + 0.050 V = 0.505 V > 0.50 V，单靠理想电容公式会漏算 ESR 瞬时台阶。',
      },
      B: {
        params: '换参：I_load = 0.80 A，完全失供 Δt = 150 µs，C_eff = 330 µF，ESR = 0.12 Ω',
        question: '计算换参后的总压降 ΔV_total（保留 3 位小数）',
        unit: 'V',
        expected: 0.46,
        tolerance: 0.01,
        takeaway: '0.364 V + 0.096 V = 0.460 V（常温余量 40 mV，但低温 ESR 若翻倍至 0.24 Ω 将飙至 0.556 V 超限）。',
      },
    },
  },
  {
    id: 'buck-fb',
    title: '同步 Buck 反馈分压目标输出验算',
    formulaHint: 'V_out = V_ref × (1 + R_top / R_bot)',
    sets: {
      A: {
        params: '芯片基准 V_ref = 0.596 V（TPS54202），R_top = 45.3 kΩ，R_bot = 10.0 kΩ',
        question: '计算标称输出电压 V_out',
        unit: 'V',
        expected: 3.296,
        tolerance: 0.03,
        takeaway: '0.596 × (1 + 4.53) = 3.296 V（切勿把 0.596 V 与 0.800 V 芯片电阻混用）。',
      },
      B: {
        params: '换参：换用 V_ref = 0.800 V 芯片，R_top = 52.3 kΩ，R_bot = 10.0 kΩ',
        question: '计算换参后的标称输出电压 V_out',
        unit: 'V',
        expected: 4.984,
        tolerance: 0.03,
        takeaway: '0.800 × (1 + 5.23) = 4.984 V（接近 5.0 V 目标轨，误差 -0.32%）。',
      },
    },
  },
  {
    id: 'ldo-thermal',
    title: 'LDO 满载结温边界核算',
    formulaHint: 'T_J = T_A + (V_in − V_out) × I_out × θ_JA',
    sets: {
      A: {
        params: 'V_in = 5.0 V，V_out = 3.3 V，I_out = 0.40 A，θ_JA = 70 °C/W，环境 T_A = 40 °C',
        question: '计算忽略静态电流时的满载结温 T_J',
        unit: '°C',
        expected: 87.6,
        tolerance: 1.5,
        takeaway: 'P = 0.68 W，ΔT = 47.6 °C，T_J = 87.6 °C < 125 °C（安全但需留散热铜皮）。',
      },
      B: {
        params: '换参：V_in = 12.0 V，V_out = 5.0 V，I_out = 0.25 A，θ_JA = 55 °C/W，环境 T_A = 45 °C',
        question: '计算换参后的满载结温 T_J',
        unit: '°C',
        expected: 141.25,
        tolerance: 1.5,
        takeaway: 'P = 1.75 W，ΔT = 96.3 °C，T_J = 141.3 °C > 125 °C 红线！高压差不可硬用 LDO，须改同步 Buck。',
      },
    },
  },
  {
    id: 'rc-settle',
    title: '12-bit ADC RC 前端 0.5 LSB 建立时间',
    formulaHint: 'τ = R_th × C_in；t_settle(0.5 LSB, 12-bit) = ln(8192) × τ ≈ 9.01 × τ',
    sets: {
      A: {
        params: '戴维南源阻 R_th = 10.0 kΩ，滤波电容 C_in = 10 nF',
        question: '计算阶跃建立至 12-bit 0.5 LSB 所需的最小等待时间 t_settle',
        unit: 'µs',
        expected: 901,
        tolerance: 18,
        takeaway: 'τ = 100 µs，9.01 × 100 µs ≈ 901 µs（仅等 t_90 = 2.3τ 仍差 10%，约 410 LSB！）。',
      },
      B: {
        params: '换参：戴维南源阻 R_th = 4.7 kΩ，滤波电容 C_in = 22 nF',
        question: '计算换参后的 12-bit 0.5 LSB 最小等待时间 t_settle',
        unit: 'µs',
        expected: 932,
        tolerance: 18,
        takeaway: 'τ = 103.4 µs，9.01 × 103.4 µs ≈ 932 µs；电阻减半但电容翻倍后总建立时间反而变长。',
      },
    },
  },
];

export interface RetestSetStatus {
  setId: RetestSetId;
  answers: string[];
  results: boolean[];
  passedCount: number;
  passed: boolean;
  submittedAt: string;
}

export interface RetestSummary {
  recommendedSet: RetestSetId;
  setA: RetestSetStatus;
  setB: RetestSetStatus;
  passedSets: number;
  bothPassed: boolean;
  totalPassedDrills: number;
  totalDrills: number;
}

const TOTAL_SLOTS = 10;

function normalizeRetest(raw: string[] = []): string[] {
  return Array.from({ length: TOTAL_SLOTS }, (_, i) => (typeof raw[i] === 'string' ? raw[i] : ''));
}

export function recommendedRetestSet(isoDay: string): RetestSetId {
  const base = new Date(isoDay + 'T00:00:00Z');
  if (Number.isNaN(base.getTime())) return 'A';
  const weekIndex = Math.floor(base.getTime() / (7 * 86400000));
  return Math.abs(weekIndex) % 2 === 0 ? 'A' : 'B';
}

function evalSet(raw: string[], setId: RetestSetId): RetestSetStatus {
  const s = normalizeRetest(raw);
  const offset = setId === 'A' ? 0 : 4;
  const submittedAt = s[setId === 'A' ? 8 : 9];
  const answers = RETEST_DRILLS.map((_, i) => s[offset + i]);
  const results = RETEST_DRILLS.map((drill, i) => {
    const val = Number(answers[i].trim());
    const v = drill.sets[setId];
    return Boolean(submittedAt && answers[i].trim() !== '' && Number.isFinite(val) && Math.abs(val - v.expected) <= v.tolerance);
  });
  const passedCount = results.filter(Boolean).length;
  return {
    setId,
    answers,
    results,
    passedCount,
    passed: Boolean(submittedAt) && passedCount === RETEST_DRILLS.length,
    submittedAt,
  };
}

export function evaluateRetestDrills(raw: string[] = [], isoDay = ''): RetestSummary {
  const setA = evalSet(raw, 'A');
  const setB = evalSet(raw, 'B');
  const passedSets = Number(setA.passed) + Number(setB.passed);
  return {
    recommendedSet: recommendedRetestSet(isoDay),
    setA,
    setB,
    passedSets,
    bothPassed: passedSets === 2,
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

export function submitRetestSet(raw: string[], setId: RetestSetId, today: string): string[] {
  const next = normalizeRetest(raw);
  next[setId === 'A' ? 8 : 9] = today.slice(0, 16);
  return next;
}
