import type { CircuitBlockId, PartDeepDive, UserProgress } from '../types';
import { CIRCUIT_BLOCKS } from './circuitBlocks';
import { CORE_PART_DEEP_DIVES } from './corePartDeepDive';
import { simulationsForCircuit } from './simulations';
import type { SimulationValues } from './simulationTypes';
import { todayDay } from './masteryProfile';

export const modes = { read: '分层读图', sim: '改参仿真', coach: '连续追问', bench: '验证方案' };
export type StudyMode = keyof typeof modes;
export type StudyLaunch = { id: CircuitBlockId; mode: StudyMode };
export type StudySave = (key: string, values: string[]) => void;
export type StudyAttemptStatus = 'idle' | 'attempted' | 'needs_correction' | 'passed';
export type PredictionDirection = 'up' | 'down' | 'flat';
export type PredictionBand = 'flat' | 'small' | 'medium' | 'large';

export const recordKey = (id: string) => 'daily-circuit-' + id;
export const planKey = 'daily-study';
export const budgets = [30, 60, 120];
export const intro: CircuitBlockId[] = [
  'key-rc-debounce',
  'adc-conditioning',
  'nmos-lowside',
  'pmos-reverse',
  'ldo-basic',
  'opamp-amp-buffer',
  'hysteresis-comparator',
  'buck-basic',
  'power-sequencing',
];

// Slots 0–3 are independent pass dates. Never award circuit mastery or a board pass from study activity.
export const slot = { read: 0, sim: 1, coach: 2, bench: 3 };

const STATE_PREFIX = '__state__:';

export interface ReadProgressState {
  step: number;
  seen: number[];
  part: string;
}

export interface CoachProgressState {
  part: string;
  queue: number[];
  variation: number;
  missed: number[];
  status: StudyAttemptStatus;
}

export interface SimProgressState {
  part: string;
  model: string;
  param: string;
  presetMode: 'example' | 'textbook';
  values: SimulationValues;
  status: StudyAttemptStatus;
  /** Value at which a wrong prediction occurred, requiring a DIFFERENT value on retest. */
  failedValue?: number;
  failedIncrease?: boolean;
  metricIndex?: number;
  failedParam?: string;
  failedModel?: string;
  failedMetric?: string;
  failedExpectedDir?: PredictionDirection;
  failedActualDir?: PredictionDirection;
  failedOldVal?: string;
  failedNewVal?: string;
  causeSolved?: boolean;
}

export interface BenchProgressState {
  caseIndex?: number;
  part: string;
  status: StudyAttemptStatus;
}

export interface CircuitStudyState {
  read?: ReadProgressState;
  coach?: CoachProgressState;
  otherCoaches?: CoachProgressState[];
  sim?: SimProgressState;
  bench?: BenchProgressState;
}

function safeJsonParse<T>(raw: string): T | null {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function isStateEntry(line: string): boolean {
  return typeof line === 'string' && line.startsWith(STATE_PREFIX);
}

export function savedBenchNotes(record: string[] = []): string[] {
  return record.slice(10).filter((line) => Boolean(line) && !isStateEntry(line));
}

export function parseStudyState(record: string[] = []): CircuitStudyState {
  const out: CircuitStudyState = {};
  for (const line of record.slice(10)) {
    if (!isStateEntry(line)) continue;
    const body = line.slice(STATE_PREFIX.length);
    const sep = body.indexOf(':');
    if (sep <= 0) continue;
    const kind = body.slice(0, sep);
    const json = body.slice(sep + 1);
    if (kind === 'read') {
      const p = safeJsonParse<{ s?: number; d?: number[]; p?: string }>(json);
      if (p && typeof p.s === 'number' && Array.isArray(p.d)) {
        out.read = {
          step: Math.max(0, Math.floor(p.s)),
          seen: p.d.filter((n) => typeof n === 'number' && Number.isInteger(n) && n >= 0),
          part: typeof p.p === 'string' ? p.p : '',
        };
      }
    } else if (kind === 'coach') {
      const p = safeJsonParse<{ p?: string; q?: number[]; v?: number; m?: number[]; st?: StudyAttemptStatus }>(json);
      if (p && typeof p.p === 'string' && Array.isArray(p.q)) {
        if (out.coach && out.coach.part !== p.p) {
          out.otherCoaches = [...(out.otherCoaches ?? []),out.coach];
        }
        out.coach = {
          part: p.p,
          queue: p.q.filter((n) => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < rounds.length),
          variation: typeof p.v === 'number' && Number.isFinite(p.v) ? Math.floor(p.v) : 0,
          missed: Array.isArray(p.m)
            ? p.m.filter((n) => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < rounds.length)
            : [],
          status: p.st === 'attempted' || p.st === 'needs_correction' || p.st === 'passed' ? p.st : 'idle',
        };
      }
    } else if (kind === 'sim') {
      const p = safeJsonParse<{
        p?: string;
        m?: string;
        k?: string;
        inc?: boolean;
        mi?: number;
        pm?: 'example' | 'textbook';
        v?: SimulationValues;
        st?: StudyAttemptStatus;
        fv?: number;
        fp?: string;
        fm?: string;
        fme?: string;
        fed?: PredictionDirection;
        fad?: PredictionDirection;
        fo?: string;
        fn?: string;
        cs?: boolean;
      }>(json);
      if (p && typeof p.m === 'string') {
        const cleanVals: SimulationValues = {};
        if (p.v && typeof p.v === 'object') {
          for (const [vk, vv] of Object.entries(p.v)) {
            if (typeof vv === 'number' && Number.isFinite(vv)) cleanVals[vk] = vv;
          }
        }
        out.sim = {
          part: typeof p.p === 'string' ? p.p : '',
          model: p.m,
          param: typeof p.k === 'string' ? p.k : '',
          presetMode: p.pm === 'textbook' ? 'textbook' : 'example',
          failedIncrease: typeof p.inc === 'boolean' ? p.inc : undefined,
          metricIndex: typeof p.mi === 'number' && Number.isInteger(p.mi) && p.mi >= 0 ? p.mi : undefined,
          values: cleanVals,
          status: p.st === 'attempted' || p.st === 'needs_correction' || p.st === 'passed' ? p.st : 'idle',
          ...(typeof p.fv === 'number' && Number.isFinite(p.fv) ? { failedValue: p.fv } : {}),
          ...(typeof p.fp === 'string' ? { failedParam: p.fp } : {}),
          ...(typeof p.fm === 'string' ? { failedModel: p.fm } : {}),
          ...(typeof p.fme === 'string' ? { failedMetric: p.fme } : {}),
          ...(p.fed ? { failedExpectedDir: p.fed } : {}),
          ...(p.fad ? { failedActualDir: p.fad } : {}),
          ...(typeof p.fo === 'string' ? { failedOldVal: p.fo } : {}),
          ...(typeof p.fn === 'string' ? { failedNewVal: p.fn } : {}),
          ...(typeof p.cs === 'boolean' ? { causeSolved: p.cs } : {}),
        };
      }
    } else if (kind === 'sim-values' && out.sim) {
      const extra = safeJsonParse<SimulationValues>(json);
      if (extra) for (const [key,value] of Object.entries(extra)) {
        if (Number.isFinite(value)) out.sim.values[key] = value;
      }
    } else if (kind === 'bench') {
      const p = safeJsonParse<{ p?: string; c?: number; st?: StudyAttemptStatus }>(json);
      if (p) {
        out.bench = {
          part: typeof p.p === 'string' ? p.p : '',
          status: p.st === 'attempted' || p.st === 'needs_correction' || p.st === 'passed' ? p.st : 'idle',
          caseIndex: Number.isInteger(p.c) ? p.c : undefined,
        };
      }
    }
  }
  return out;
}

function encodeBoundedState(kind: string, payload: object): string {
  const full = `${STATE_PREFIX}${kind}:${JSON.stringify(payload)}`;
  return full.length <= 390 ? full : '';
}

export function serializeStudyState(state: CircuitStudyState): string[] {
  const rows: string[] = [];
  if (state.read) {
    const r = encodeBoundedState('read', {
      s: state.read.step,
      d: state.read.seen,
      p: state.read.part.slice(0, 32),
    });
    if (r) rows.push(r);
  }
  // Earlier rows are paused drills. The last row is the active one (v62 compatible).
  for (const drill of [...(state.otherCoaches ?? []),state.coach]) {
    if (!drill) continue;
    const r = encodeBoundedState('coach', {
      p: drill.part.slice(0, 64),
      q: drill.queue,
      v: drill.variation,
      m: drill.missed,
      st: drill.status,
    });
    if (r) rows.push(r);
  }
  if (state.sim) {
    const compactVals: SimulationValues = {};
    for (const [k, v] of Object.entries(state.sim.values)) {
      if (Number.isFinite(v)) compactVals[k] = Number(v.toPrecision(6));
    }
    const basePayload: Record<string, unknown> = {
      p: state.sim.part.slice(0, 28),
      m: state.sim.model.slice(0, 24),
      k: state.sim.param.slice(0, 20),
      pm: state.sim.presetMode,
      v: compactVals,
      st: state.sim.status,
      mi: state.sim.metricIndex,
    };
    if (state.sim.status === 'needs_correction') {
      basePayload.inc = state.sim.failedIncrease;
      if (state.sim.failedValue !== undefined) basePayload.fv = state.sim.failedValue;
      if (state.sim.failedParam) basePayload.fp = state.sim.failedParam.slice(0, 20);
      if (state.sim.failedModel) basePayload.fm = state.sim.failedModel.slice(0, 24);
      if (state.sim.failedMetric) basePayload.fme = state.sim.failedMetric.slice(0, 24);
      if (state.sim.failedExpectedDir) basePayload.fed = state.sim.failedExpectedDir;
      if (state.sim.failedActualDir) basePayload.fad = state.sim.failedActualDir;
      if (state.sim.failedOldVal) basePayload.fo = state.sim.failedOldVal.slice(0, 24);
      if (state.sim.failedNewVal) basePayload.fn = state.sim.failedNewVal.slice(0, 24);
      if (state.sim.causeSolved !== undefined) basePayload.cs = state.sim.causeSolved;
    }
    const encoded = encodeBoundedState('sim', basePayload);
    if (encoded) rows.push(encoded);
    else {
      // Split detailed corrections from their operating point within the backup's per-row limit.
      const header = encodeBoundedState('sim', { ...basePayload, v: {} });
      if (header) rows.push(header);
      const entries = Object.entries(compactVals);
      for (let i = 0; i < entries.length; i += 8) {
        const values = encodeBoundedState('sim-values', Object.fromEntries(entries.slice(i, i+8)));
        if (values) rows.push(values);
      }
    }
  }
  if (state.bench) {
    const r = encodeBoundedState('bench', {
      p: state.bench.part.slice(0, 32),
      st: state.bench.status,
      c: state.bench.caseIndex,
    });
    if (r) rows.push(r);
  }
  return rows;
}

export function buildCircuitRecord(
  prevRecord: string[],
  fields: Record<number, string>,
  statePatch?: Partial<CircuitStudyState>,
  benchNotes?: string[]
): string[] {
  const head = Array.from({ length: 10 }, (_, i) => (fields[i] ?? prevRecord[i] ?? '').slice(0, 400));
  const prev = parseStudyState(prevRecord);
  const mergedState: CircuitStudyState = {...prev,...statePatch};
  if (statePatch?.coach) {
    mergedState.otherCoaches = [...(prev.otherCoaches ?? []),prev.coach].filter(
      (c):c is CoachProgressState=>!!c && !!c.queue.length && c.part!==statePatch.coach?.part
    );
  }
  const stateRows = serializeStudyState(mergedState);
  const notes = (benchNotes ?? savedBenchNotes(prevRecord)).map((n) => n.slice(0, 400));
  return [...head, ...stateRows, ...notes].slice(0, 40);
}

export function requiredModesForCircuit(id: CircuitBlockId): StudyMode[] {
  const hasSim = simulationsForCircuit(id).length > 0;
  return hasSim ? ['read', 'sim', 'coach', 'bench'] : ['read', 'coach', 'bench'];
}

export function circuitHasStarted(record: string[] = []): boolean {
  return record.some((v) => Boolean(v && v.trim()));
}

export function unfinishedModesOf(id: CircuitBlockId, record: string[] = []): StudyMode[] {
  const req = requiredModesForCircuit(id);
  const st = parseStudyState(record);
  const out: StudyMode[] = [];
  for (const m of req) {
    const datePassed = Boolean(record[slot[m]]);
    const needsFix =
      (m === 'sim' && st.sim?.status === 'needs_correction') ||
      (m === 'coach' && (Boolean(record[4]) || st.coach?.status === 'needs_correction')) ||
      (m === 'bench' && st.bench?.status === 'needs_correction');
    if (!datePassed || needsFix) {
      out.push(m);
    }
  }
  return out;
}

export function circuitNeedsCorrection(record: string[] = []): boolean {
  if (record[4]) return true;
  const st = parseStudyState(record);
  return (
    st.sim?.status === 'needs_correction' ||
    st.coach?.status === 'needs_correction' ||
    st.bench?.status === 'needs_correction'
  );
}

export function dailyStudy(progress: UserProgress, due: number, weak: boolean, today = todayDay()) {
  const records = progress.labResponses ?? {};
  const [savedBudget, date, pinned, reviewed, reviewType, skippedRaw] = records[planKey] ?? [];
  const minutes = budgets.includes(Number(savedBudget)) ? Number(savedBudget) : 120;
  const ordered = Array.from(new Set([...intro, ...CIRCUIT_BLOCKS.map((b) => b.id)]));
  const skipped = (date === today ? records[planKey]?.slice(5).join(',') ?? skippedRaw ?? '' : '')
    .split(',')
    .map((s) => s.trim())
    .filter((s): s is CircuitBlockId => ordered.includes(s as CircuitBlockId));
  const skippedSet = new Set(skipped);
  const log = (id: CircuitBlockId) => records[recordKey(id)] ?? [];

  const retry = ordered.find((id) => !skippedSet.has(id) && circuitNeedsCorrection(log(id)));
  const current = ordered.find((id) => !skippedSet.has(id) && log(id).slice(0, 4).includes(today));
  const carryover = ordered.find(
    (id) =>
      !skippedSet.has(id) &&
      !progress.masteredCircuits?.includes(id) &&
      circuitHasStarted(log(id)) &&
      unfinishedModesOf(id, log(id)).length > 0
  );
  const fresh = ordered.find(
    (id) =>
      !skippedSet.has(id) &&
      !progress.masteredCircuits?.includes(id) &&
      unfinishedModesOf(id, log(id)).length > 0
  );
  const oldest = [...ordered].sort((a, b) => (log(a)[2] || '').localeCompare(log(b)[2] || ''))[0];
  const id =
    (date === today && ordered.find((k) => k === pinned)) ||
    current ||
    retry ||
    carryover ||
    fresh ||
    oldest;

  const record = log(id);
  const state = parseStudyState(record);
  const unfinished = unfinishedModesOf(id, record);
  const hasEarlierActivity =
    circuitHasStarted(record) && !record.slice(0, 4).includes(today) && unfinished.length > 0;
  const nextAlternative =
    ordered.find(
      (cand) =>
        cand !== id &&
        !skippedSet.has(cand) &&
        !progress.masteredCircuits?.includes(cand) &&
        unfinishedModesOf(cand, log(cand)).length > 0
    ) ?? ordered.find((cand) => cand !== id);

  const review = reviewed === today ? reviewType : due ? 'due' : weak ? 'weak' : '';
  const tasks: { key: StudyMode | 'review'; minutes: number; done: boolean; status: StudyAttemptStatus }[] = [];
  const unit = minutes / 6;
  if (review) {
    tasks.push({ key: 'review', minutes: unit, done: reviewed === today, status: reviewed === today ? 'passed' : 'idle' });
  }
  const sim = simulationsForCircuit(id).length > 0;
  for (const key of Object.keys(modes) as StudyMode[]) {
    if (!sim && key === 'sim') continue;
    const weight =
      key === 'read' ? (review ? 1 : 2) : key === 'coach' ? (sim ? 1 : 2) : key === 'bench' ? (sim ? 1 : 2) : 2;
    const doneToday = record[slot[key]] === today;
    let status: StudyAttemptStatus = doneToday ? 'passed' : 'idle';
    if (!doneToday) {
      if (key === 'sim' && state.sim?.status && state.sim.status !== 'idle') status = state.sim.status;
      else if (key === 'coach' && (record[4] || (state.coach?.status && state.coach.status !== 'idle'))) {
        status = record[4] ? 'needs_correction' : state.coach!.status;
      } else if (key === 'bench' && state.bench?.status && state.bench.status !== 'idle') {
        status = state.bench.status;
      } else if (key === 'read' && state.read && state.read.seen.length > 0) {
        status = 'attempted';
      }
      if (status === 'passed') status = 'idle';
    }
    tasks.push({ key, minutes: unit * weight, done: doneToday, status });
  }

  return {
    id,
    minutes,
    record,
    state,
    review,
    tasks,
    day: today,
    reviewed,
    reviewType,
    skipped,
    unfinished,
    hasEarlierActivity,
    nextAlternative,
  };
}

export const layers = [
  ['主通路', '从输入追到负载，再找回流路径。哪个器件决定能量或信号能否通过？'],
  ['偏置与反馈', '找出设定静态工作点、增益或开关门槛的支路。它开路时哪个节点会先变？'],
  ['滤波与储能', '比较上电、稳态与负载突变时的充放电路径。什么参数决定响应速度？'],
  ['故障保护', '设想瞬态或接反，沿故障电流找钳位和限流路径，检查剩余应力。'],
  ['信号完整性与 EMC', '找边沿电流与高频回流路径。阻尼、端接或共模抑制会牺牲什么？'],
];

const specials: Partial<Record<CircuitBlockId, Record<string, number>>> = {
  'esd-tvs-protect': { PTC1: 0 },
  'uln2803-driver': { COM: 3 },
  'emc-common-mode': { CMC: 0, CX1: 2 },
  'highspeed-termination': { C_AC: 0 },
  'i2c-pullup': { R_SCL: 0, R_SDA: 0 },
  'power-oring': { D1: 0, D2: 0 },
  'boost-basic': { D1: 0 },
  'flyback-isolated': { D1: 0, RCD: 3, U2: 1 },
  'liion-charger-path': { D1: 0 },
  'charge-pump-neg': { C_FLY: 0 },
  'halfbridge-bootstrap': { D_BOOT: 1, C_BOOT: 1, D_OFF: 1 },
  'classab-cap-load-drive': { D1: 1, R_iso: 4, C_F: 1 },
  'buck-basic': { FB: 1, EN: 1, C_BST: 1 },
  'pmos-highside-softstart': { R3: 4 },
  'nmos-lowside': { R1: 4 },
  'power-sequencing': { R1: 2, R2: 2 },
  'key-rc-debounce': { R1: 0, R2: 2 },
  'opamp-sallen-key': { R1: 2 },
  'pwm-to-dac': { R1: 2, R2: 2 },
  'tia-photodiode': { D_PD: 0, C_f: 1 },
  'ideal-diode-efuse': { R_ILIM: 3 },
  'current-sense-highside': { R_SHUNT: 0, R_F: 2 },
  'adc-conditioning': { R1: 0, R2: 0, R_F: 2 },
  'instrumentation-amp-bridge': { R_F1: 2 },
  'window-comparator-latch': { V_REF: 1 },
  'acdc-rectifier-front': { R_BLEED: 3 },
  'can-transceiver': { R1: 4, C_SPLIT: 4 },
};

export function layerOf(id: CircuitBlockId, part: string) {
  const ref = part.split(' / ')[0];
  if (specials[id]?.[ref] !== undefined) return specials[id]![ref];
  if (/^(CX|CY|C_Y|C_HV|L_CMC|CMC|RT$|Rt$|Rs$|R_CLK|R_TERM|R_S\d|R_STOP|串联阻尼)/.test(ref)) return 4;
  if (/^(D|F\d|MOV|NTC|U_ESD|TVS|GDT|PTC|[RC]_SNUB)/.test(ref)) return 3;
  if (/^(C|母线储能)/.test(ref) && ref !== 'COM') return 2;
  if (/^R/.test(ref) && ref !== 'RL') return 1;
  return 0;
}

// Explicit conceptual links only. A teaching model is never a netlist extracted from the schematic.
type Links = Partial<Record<CircuitBlockId, Record<string, [string, string]>>>;
export const controls: Links = {
  'pmos-reverse': { Q1: ['pmos-highside', 'orientation'], R1: ['pmos-highside', 'rDrive'], D1: ['pmos-highside', 'vZener'] },
  'pmos-highside-softstart': {
    Q1: ['pmos-highside', 'orientation'],
    Q2: ['pmos-highside', 'driveMode'],
    R1: ['pmos-highside', 'rPull'],
    R2: ['pmos-highside', 'rDrive'],
    C_ss: ['pmos-highside', 'cGs'],
  },
  'buck-basic': {
    L1: ['buck', 'L'],
    COUT: ['buck', 'C'],
    Rtop: ['buck-loop', 'rTop'],
    Rbot: ['buck-loop', 'rBot'],
    U1: ['buck-loop', 'vref'],
  },
  'ldo-basic': { C3: ['ldo', 'cout'], U1: ['ldo', 'vdo'] },
  'nmos-lowside': { Q1: ['mosfet', 'rds'], R1: ['mosfet', 'rg'], LOAD: ['mosfet', 'load'] },
  'halfbridge-bootstrap': { Q1: ['mosfet', 'rds'], Q2: ['mosfet', 'rds'], R_G1: ['mosfet', 'rg'] },
  'relay-snubber-photomos': { K1: ['rl', 'l'] },
  'key-rc-debounce': { R2: ['rc', 'r'], C1: ['rc', 'c'] },
  'mcu-reset-xtal': { R_RST: ['rc', 'r'], C_RST: ['rc', 'c'] },
  'adc-conditioning': {
    R1: ['divider', 'rTop'],
    R2: ['divider', 'rBottom'],
    R_F: ['adc-sh', 'rFilt'],
    C_F: ['adc-sh', 'cFilt'],
  },
  'opamp-amp-buffer': { Rf: ['opamp', 'rf'], Rg: ['opamp', 'rg'], U1: ['opamp', 'gbw'] },
  'hysteresis-comparator': { R_HYS: ['comparator', 'rFb'], R1: ['comparator', 'rRef'], R_PU: ['comparator', 'rPull'] },
  'window-comparator-latch': { R_PU: ['comparator', 'rPull'] },
  'constant-current-source': { LOAD: ['pmu', 'rLoad'] },
  'power-sequencing': { R1: ['power-seq', 'rc1'], R2: ['power-seq', 'rc2'] },
};

export function linkedControl(id: CircuitBlockId, part: string) {
  return controls[id]?.[part.split(' / ')[0]];
}

export interface TextbookProfile {
  aligned: boolean;
  values?: SimulationValues;
  summary: string;
  excludedParts: string;
  assumptions: string;
}

const TEXTBOOK_PROFILES: Record<string, TextbookProfile> = {
  'buck-basic:buck': {
    aligned: true,
    values: { vin: 12, duty: 27.5, freq: 500, L: 10, C: 44, load: 1.65 },
    summary: '跟随课件工况（12V→3.3V、500kHz、L1=10µH、COUT=44µF、2A/1.65Ω）：理想 CCM 复现约 3.30 V、2.00 A、0.479 A 峰峰值与 2.24 A 峰值。',
    excludedParts: 'U1 闭环与逐周期限流、Rtop/Rbot 反馈分压、R_EN1/R_EN2/EN 使能欠压、C_BST 自举电容、CIN/C_HF 输入热环路及同步下管导通压降、电容 ESR/ESL。',
    assumptions: '理想开环固定占空比 D=27.5%、纯电阻负载 R=1.65 Ω（等效 2.00 A）、线性不饱和电感与小纹波近似。',
  },
  'buck-basic:buck-loop': {
    aligned: true,
    values: { vin: 12, vref: 0.596, rTop: 45.3, rBot: 10, l: 10, c: 30, esr: 10, iBase: 0.5, iStep: 1.5 },
    summary: '跟随课件工况（TPS54202：V_REF=0.596V、Rtop=45.3kΩ、Rbot=10kΩ、L1=10µH、偏压后有效 COUT≈30µF），目标 V_SET≈3.296 V。',
    excludedParts: 'R_EN1/R_EN2/EN 使能欠压网络、C_BST 自举电容、CIN/C_HF 输入热环路与 500 kHz 逐周期开关纹波。',
    assumptions: '状态空间平均电流模式闭环模型，以 0.5→2.0 A 阶跃评估下冲与反馈开路故障。',
  },
  'ldo-basic:ldo': {
    aligned: true,
    values: { vin: 5, voutSet: 3.3, vdo: 1.3, iLoad: 0.4, iStep: 0.3, iLim: 0.8, thetaJa: 70, tAmb: 40, cout: 22, esr: 1.0, ldoType: 1 },
    summary: '跟随课件工况（AMS1117-3.3：5V→3.3V、0.4A、V_DO=1.3V、θ_JA=70°C/W、T_A=40°C、C3=22µF 钽电容 ESR=1Ω），稳态约 0.705 W、T_J≈89.4 °C。',
    excludedParts: 'C1(10µF)/C2(0.1µF) 输入去耦、C4(0.1µF) 高频旁路及实际 PCB 散热铜皮差异。',
    assumptions: '等效阻性负载与持续稳态热阻估算，未建内部热关断动作与高频 PSRR 衰减。',
  },
  'pmos-reverse:pmos-highside': {
    aligned: true,
    values: { vin: 24, vOutExt: 0, orientation: 1, driveMode: 0, rPull: 10, rDrive: 10, vZener: 10, cGs: 10, rLoad: 8 },
    summary: '课件防反接算例采用 24 V 输入、8 Ω 负载，理想电流 3 A。D 进 S 出，稳压钳位 10 V，模型含导通压降。',
    excludedParts: 'F1 PPTC 保险丝、C1(47µF/50V) 输出储能电容与冷启浪涌电流。',
    assumptions: '定值 25 mΩ 示意沟道电导与 0.7 V 体二极管，不含真实 AOD4185 转移曲线与单脉冲 SOA。',
  },
  'pmos-highside-softstart:pmos-highside': {
    aligned: true,
    values: { vin: 24, vOutExt: 0, orientation: 0, driveMode: 0, rPull: 100, rDrive: 100, vZener: 12, cGs: 100, rLoad: 12 },
    summary: '跟随课件工况（24V S进D出缓启动、R1=100kΩ、R2=100kΩ、C_ss=100nF、2A/12Ω），τ_G=5.00 ms、V_GS=−12 V。',
    excludedParts: 'Q2(2N7002)、R3(1kΩ)、R4(47kΩ) 低边驱动细节及 C_LOAD(470µF) 容性充电电流。',
    assumptions: '纯阻负载 12 Ω 教学模型；大容性负载开启脉冲能量与 SOA 须单独按 470 µF 核算。',
  },
  'key-rc-debounce:rc': {
    aligned: true,
    values: { vin: 3.3, r: 11, c: 100, initialV: 0, onMs: 5, probeMs: 1, cFault: 0 },
    summary: '跟随课件工况（3.3V 释放充电等效 R1+R2=11kΩ、C1=100nF，τ=1.10 ms；按下放电经 R2=1kΩ 时可手调 R=1 kΩ）。',
    excludedParts: 'D1(PESD5V0S1BA) ESD 保护管、按键机械弹跳触点电阻与 MCU 施密特迟滞门限。',
    assumptions: '一阶理想集总 RC 模型，70% 仅作示例门限而非真实 GPIO VIH/VIL。',
  },
  'mcu-reset-xtal:rc': {
    aligned: true,
    values: { vin: 3.3, r: 10, c: 100, initialV: 0, onMs: 5, probeMs: 1, cFault: 0 },
    summary: '跟随课件复位网络（3.3V、R_RST=10kΩ、C_RST=0.1µF，τ=1.00 ms）。',
    excludedParts: 'Y1 无源晶振、C1/C2 匹配电容、SW_RST 按键以及 MCU 内部上电复位迟滞与漏流。',
    assumptions: '理想阶跃电源上电 RC 充电模型，不包含慢速电源爬升对上电复位的影响。',
  },
  'adc-conditioning:divider': {
    aligned: true,
    values: { vin: 24, rTop: 100, rBottom: 12.1, rLoad: 100, loadOn: 0 },
    summary: '跟随课件分压网络（24V 满量程、R1=100kΩ、R2=12.1kΩ），空载 V_TH≈2.591 V、输出阻抗 R_TH≈10.79 kΩ。',
    excludedParts: 'R_F(1kΩ)/C_F(10nF) 抗混叠滤波、D1(BAT54S) 钳位二极管与动态 ADC 采样电容。',
    assumptions: '纯电阻直流戴维南模型，忽略电阻 1% 容差与高温漏电流。',
  },
  'adc-conditioning:adc-sh': {
    aligned: true,
    values: { vSrc: 2.5, vRef: 3.3, bits: 12, vHold0: 0, rSrc: 10.8, rFilt: 1.0, cFilt: 10, rSw: 500, cSh: 10, tAcq: 1.0 },
    summary: '跟随课件采集前端（R_TH=100k∥12.1k≈10.8kΩ、R_F=1kΩ、C_F=10nF，12-bit/3.3V）。',
    excludedParts: 'D1(BAT54S) 钳位二极管漏电流与多通道高频切换下的前周期残压。',
    assumptions: '单次采样窗两节点线性微分方程解析解，未计电荷注入与非线性电容偏压。',
  },
  'opamp-amp-buffer:opamp': {
    aligned: true,
    values: { vcc: 5, bias: 0.5, vin: 0.2, rf: 20, rg: 10, freq: 10, gbw: 1, sr: 0.5 },
    summary: '跟随同相放大典型比例（R_F=20kΩ、R_G=10kΩ，低频增益 A_v=3 V/V，5V 单电源）。',
    excludedParts: 'C_BYP1(0.1µF)/C_BYP2(1µF) 退耦电容、输入失调电压与真实轨到轨输出级负载特性。',
    assumptions: '单主极点电压反馈模型与固定 ±0.2 V 轨余量，具体摆幅和稳定度须查芯片手册。',
  },
  'hysteresis-comparator:comparator': {
    aligned: true,
    values: { vref: 2.0, rRef: 10, rFb: 100, rPull: 4.7, feedback: 1, center: 2, amplitude: 0.6, noise: 0.03, period: 10, initialHigh: 1 },
    summary: '跟随课件迟滞网络（R1=10kΩ、R_HYS=100kΩ、R_PU=4.7kΩ、3.3V 上拉），两门槛迟滞带约 280 mV。',
    excludedParts: 'LM393 真实输入失调、偏置电流、传播延迟与输出灌电流引起的 V_OL 变化。',
    assumptions: '理想开漏迟滞网络模型，刚性 V_REF 与固定 V_OL=0.1 V。',
  },
  'nmos-lowside:mosfet': {
    aligned: true,
    values: { vin: 12, load: 12, vdrive: 5, rg: 47, cgate: 2, rds: 50, freq: 20, duty: 50 },
    summary: '跟随课件低边 PWM 开关工况（12V/12Ω、R1=47Ω、5V 驱动），观察栅极边沿与过渡耗散。',
    excludedParts: 'R2(10k~47kΩ) 防浮空下拉、D1 感性续流二极管、真实米勒平台与感性关断尖峰。',
    assumptions: '纯电阻负载与常数等效栅电容模型，不代表真实 AO3400/2N7002 脉冲 SOA。',
  },
  'power-sequencing:power-seq': {
    aligned: true,
    values: { vin: 12, v1Set: 1.0, v2Set: 1.8, v3Set: 3.3, tss: 2.0, rc1: 4.7, rc2: 4.7, pgTh: 92, tOff: 36, tauDis: 3, fault: 0 },
    summary: '三轨依次建立 1.0 V、1.8 V、3.3 V。两级 RC 的时间常数均为 4.7 ms，实际达标间隔还取决于门槛和软启动时间。',
    excludedParts: '可选专用时序芯片（LM3880/TPS3808）与各轨真实板级去耦电容差异。',
    assumptions: '分段时域级联模型（EN 阈值 1.2 V、上拉 3.3 V、4% PGOOD 滞回），不替代芯片实测。',
  },
  'halfbridge-bootstrap:mosfet': {
    aligned: false,
    summary: '对比实验（非同拓扑）：半桥高边自举/死区与单管低边阻性模型不同，仅用于对比栅阻 R_G 与栅极充放电速度。',
    excludedParts: 'U1 半桥驱动器、D_BOOT/C_BOOT 自举回路、D_OFF 关断加速与上下管死区防直通。',
    assumptions: '单管低边阻性模型无法复现高边浮地自举与半桥桥臂直通风险。',
  },
  'relay-snubber-photomos:rl': {
    aligned: false,
    summary: '对比实验（非同拓扑）：模型为 5 V/10 mH 理想零压降续流，仅用于对照线圈 τ=L/R 趋势，不等同于 24 V 继电器+稳压快泄+RC 灭弧。',
    excludedParts: 'DZ1(18V) 稳压快泄管、Q1 驱动管、R_SNUB/C_SNUB 触点灭弧与机械吸合/释放延迟。',
    assumptions: '理想二极管 VF=0 续流模型不计算无续流或稳压管钳位时的真实尖峰电压。',
  },
  'window-comparator-latch:comparator': {
    aligned: false,
    summary: '对比实验（非同拓扑）：模型为单路反相迟滞比较器，仅用于观察开漏上拉 R_PU 负载效应，不等同于双路窗比较器线与结构。',
    excludedParts: 'U1A/U1B 双窗比较器、V_REF/R1/R2/R3 窗口阈值电阻链与 C_FILT 监测滤波。',
    assumptions: '单路迟滞模型不包含高/低双门限线与逻辑。',
  },
  'constant-current-source:pmu': {
    aligned: false,
    summary: '对比实验（非同拓扑）：模型为 ATE PMU Force/Sense 架构，仅用于类比 FIMV 恒流限压与负载摆幅边界。',
    excludedParts: 'U1 精密运放、Q1 线性区功率 NMOS（SOA/散热）与 R_SET 采样电阻热耗。',
    assumptions: 'PMU 静态教学模型固定 10 Ω 分流电阻与 4.2 V 驱动上限，不可替代线性区 MOS SOA 核算。',
  },
};

export function textbookExperiment(id: CircuitBlockId, modelId: string): TextbookProfile {
  return (
    TEXTBOOK_PROFILES[`${id}:${modelId}`] ?? {
      aligned: false,
      summary: '对比实验：当前模型用于研究局部机理，原图标称值与外围辅助器件不会自动导入。',
      excludedParts: '图中未纳入该教学模型方程的外围保护、偏置与寄生参数。',
      assumptions: '请结合模型适用范围单独核对器件手册与最坏工况。',
    }
  );
}

export const rounds = [
  ['nodes', '它连接了哪些节点？指出输入、输出或参考点。'],
  ['states', '沿电流路径解释它为什么放在这里，状态切换时会发生什么？'],
  ['calc', '选一个设计边界，代入数值并说明单位和余量。'],
  ['faults', '若它开路、短路或取值不当，哪个现象能区分这些故障？'],
  ['verify', '如何用测点、参考点和预期读数验证上面的判断？'],
  ['redesign', '换料或改变工况时，哪些指标需要重新核算？'],
] as const;

/** FNV-1a 32-bit hash + SplitMix finalizer for independent per-question deterministic shuffles. */
function hashSeed(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

function deterministicShuffle<T>(items: T[], seedText: string): T[] {
  const arr = [...items];
  let s = hashSeed(seedText) || 0x9e3779b9;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x7f4a7c15) >>> 0;
    const j = s % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/**
 * Independent stable per-question choice shuffle.
 * - Stable across re-renders for the same (id, part, field, variation).
 * - Non-cyclic across all 6 rounds (eliminates predictable A→B→C position loops).
 * - Rotates distractors and shuffles option positions independently when `variation` increments on retest.
 */
export function choices(id: CircuitBlockId, part: string, field: keyof PartDeepDive, variation = 0): string[] {
  const parts = CORE_PART_DEEP_DIVES[id].parts;
  const answer = parts[part][field];
  const alternatives = Object.keys(parts).filter((k) => parts[k][field] !== answer);
  const shuffledAlts = deterministicShuffle(alternatives, `${id}|${part}|${field}|alt|${variation}`);
  const pickedAlts = shuffledAlts.slice(0, Math.min(2, shuffledAlts.length));
  const options = deterministicShuffle([part, ...pickedAlts], [id,part,field,'pos',variation].join('|'));
  // Alternate permutation parity for an identical set so two consecutive tests cannot be identical.
  const order = Object.keys(parts);
  const inversions = options.reduce((n,a,i)=>n+options.slice(i+1).filter(b=>order.indexOf(a)>order.indexOf(b)).length,0);
  if (options.length>1 && (inversions + variation + hashSeed([id,part,field].join('|'))) % 2) {
    [options[0],options[1]]=[options[1],options[0]];
  }
  return options;
}

const UNIT_SCALE: Record<string, number> = {
  kv: 1e3,
  v: 1,
  mv: 1e-3,
  uv: 1e-6,
  µv: 1e-6,
  a: 1,
  ma: 1e-3,
  ua: 1e-6,
  µa: 1e-6,
  s: 1,
  ms: 1e-3,
  us: 1e-6,
  µs: 1e-6,
  ns: 1e-9,
  mhz: 1e6,
  khz: 1e3,
  hz: 1,
  mω: 1e-3,
  ω: 1,
  kω: 1e3,
  mohm: 1e-3,
  ohm: 1,
  kohm: 1e3,
  f: 1,
  mf: 1e-3,
  uf: 1e-6,
  µf: 1e-6,
  nf: 1e-9,
  pf: 1e-12,
  w: 1,
  mw: 1e-3,
  uw: 1e-6,
  µw: 1e-6,
  uj: 1e-6,
  µj: 1e-6,
  mj: 1e-3,
  j: 1,
  '%': 1,
  '°c': 1,
  lsb: 1,
};

/** Grade one scalar only. Ranges, multiple readings and state labels need an explicit target. */
export function parseMetricQuantity(valueText: string): number | null {
  const trimmed = valueText.trim().replace(/μ/g,'µ').replace(/−/g,'-');
  const m = trimmed.match(/^([+-]?\d+(?:\.\d+)?(?:e[+-]?\d+)?)\s*(kV|mV|µV|uV|V|mA|µA|uA|A|ms|µs|us|ns|s|MHz|kHz|Hz|MΩ|mΩ|kΩ|Ω|mF|µF|uF|nF|pF|F|mW|µW|uW|W|µJ|uJ|mJ|J|°C|%|LSB|次|×)?(?:pp|\/V|\/µs)?$/i);
  if (!m) return null;
  const num = Number(m[1]);
  if (!Number.isFinite(num)) return null;
  const rawUnit = (m[2] ?? '').trim();
  // Case-sensitive handling for MΩ / MHz vs mΩ / mV
  if (rawUnit === 'MΩ') return num * 1e6;
  if (rawUnit === 'mΩ') return num * 1e-3;
  if (rawUnit === 'MHz') return num * 1e6;
  const scale = UNIT_SCALE[rawUnit.toLowerCase()] ?? 1;
  return num * scale;
}

/** Infer directional claim from the conclusion clause of free-text prediction. */
export function inferPredictionDirection(text: string): PredictionDirection | null {
  const clean = text.trim();
  if (!clean) return null;
  const clauses = clean
    .split(/[,，。；;！!？?\n]+/)
    .map((c) => c.trim())
    .filter(Boolean);
  const orderedClauses = clauses.length > 1 ? [clauses[clauses.length - 1], ...clauses.slice(0, -1).reverse()] : clauses;

  const flatRe = /基本不变|几乎不变|保持不变|维持不变|不变|无明显变化|恒定/;
  const downRe = /减小|变小|降低|下降|变低|减半|缩小|变窄|收窄|衰减|跌落|跌到|变短|缩短|变快|减弱|改善|抑制/;
  const upRe = /增大|变大|升高|上升|变高|翻倍|增加一倍|加倍|扩大|变宽|加宽|抬升|抬高|飙升|变长|拉长|变慢|增加|变重|恶化|加剧|提升/;

  for (const clause of orderedClauses) {
    // Strip leading condition words like "增大电感后..." when evaluating the effect clause
    const effectPart = clause.replace(/^.*?(?:后|时|则|会|将|一定|反而|导致|引起|使)/, '');
    const target = effectPart.trim().length >= 2 ? effectPart : clause;
    if (flatRe.test(target)) return 'flat';
    const hasUp = upRe.test(target);
    const hasDown = downRe.test(target);
    if (hasUp && !hasDown) return 'up';
    if (hasDown && !hasUp) return 'down';
  }
  return null;
}

export function inferPredictionBand(text: string): PredictionBand | null {
  const effect = text.trim().split(/[,，。；;\n]|后|则|将|会/).filter(Boolean).pop() ?? '';
  if (/基本不变|几乎不变|保持不变|无变化/.test(effect)) return 'flat';
  if (/翻倍|增加一倍|加倍|两倍|2倍|大幅|剧烈|数倍/.test(effect)) return 'large';
  if (/一半|减半/.test(effect)) return 'medium';
  return null;
}

export interface PredictionEvaluation {
  verdict: 'passed' | 'needs_correction';
  actualDir: PredictionDirection | null;
  predictedDir: PredictionDirection | null;
  relChangePct: number | null;
  reason: string;
}

const DIR_LABELS: Record<PredictionDirection, string> = {
  up: '增大 / 升高',
  down: '减小 / 降低',
  flat: '基本不变',
};

export function evaluatePrediction(args: {
  selectedDir: PredictionDirection | '';
  selectedBand: PredictionBand | '';
  estimate: string;
  oldValue: string;
  newValue: string;
}): PredictionEvaluation {
  const textDir = inferPredictionDirection(args.estimate);
  const predictedDir: PredictionDirection | null = args.selectedDir || textDir;

  const oldNum = parseMetricQuantity(args.oldValue);
  const newNum = parseMetricQuantity(args.newValue);
  if (oldNum !== null && newNum !== null) {
    const denom = Math.abs(oldNum);
    const diff = newNum - oldNum;
    const relPct = denom ? Number(((Math.abs(diff) / denom) * 100).toPrecision(10)) : (diff ? Infinity : 0);
    const actualDir: PredictionDirection = relPct < 2 ? 'flat' : diff > 0 ? 'up' : 'down';
    const magnitude = denom ? relPct.toFixed(2)+'%' : '起点为零，不比较百分比';
    if (args.selectedDir && textDir && args.selectedDir !== textDir) {
      return { verdict:'needs_correction', actualDir, predictedDir, relChangePct:relPct,
        reason:'文字预测与所选方向冲突，请区分改变的参数与要预测的输出。' };
    }

    if (!predictedDir) {
      return {
        verdict: 'needs_correction',
        actualDir,
        predictedDir: null,
        relChangePct: relPct,
        reason: '未检测到明确的变化方向（增大/减小/不变）。请选择「预测方向」或写清变化方向后再提交。',
      };
    }

    if (predictedDir !== actualDir) {
      return {
        verdict: 'needs_correction',
        actualDir,
        predictedDir,
        relChangePct: relPct,
        reason: `预测方向（${DIR_LABELS[predictedDir]}）与模型结果（${args.oldValue} → ${args.newValue}，实际${DIR_LABELS[actualDir]} ${magnitude}）不符！已记为「待纠错」，请先定位原因再换参数复测。`,
      };
    }

    const effectiveBand = args.selectedBand || inferPredictionBand(args.estimate);
    const band = relPct < 2 ? 'flat' : relPct < 15 ? 'small' : relPct <= 60 ? 'medium' : 'large';
    if (effectiveBand && denom && effectiveBand !== band) {
      return { verdict:'needs_correction', actualDir, predictedDir, relChangePct:relPct,
        reason:'方向正确，但实际变化 '+magnitude+'，不在预测范围内。请用变化量的绝对值除以原值的绝对值复核。' };
    }

    return {
      verdict: 'passed',
      actualDir,
      predictedDir,
      relChangePct: relPct,
      reason: `预测与模型一致：${args.oldValue} → ${args.newValue}（${DIR_LABELS[actualDir]} ${magnitude}），已记为「独立通过」。`,
    };
  }

  return {
    verdict:'needs_correction',actualDir:null,predictedDir,relChangePct:null,
    reason:'该指标包含多项读数或工作状态，请换成单一数值指标进行定量复测。',
  };
}

export interface CorrectionQuestion {
  prompt: string;
  options: { id: string; text: string; correct: boolean }[];
  explanation: string;
}

export function buildCorrectionQuestion(args: {
  modelId: string;
  paramKey: string;
  paramLabel: string;
  metricLabel: string;
  paramIncreased: boolean;
  actualDir: PredictionDirection | null;
  formulaHint: string;
}): CorrectionQuestion {
  const { modelId, paramKey, paramLabel, metricLabel, paramIncreased, actualDir, formulaHint } = args;
  const pVerb = paramIncreased ? '增大' : '减小';
  const mVerb = actualDir ? DIR_LABELS[actualDir] : '发生相反变化';

  if (modelId === 'buck' && paramKey === 'L' && /电感电流峰峰值/.test(metricLabel) && actualDir === (paramIncreased ? 'down' : 'up')) {
    const opts = deterministicShuffle(
      [
        {
          id: 'ok',
          text: '按 ΔI_L = (V_IN − V_OUT)·D·T / L，L 在分母上：电感越大，同等伏秒积下的电流变化斜率 (V_IN−V_OUT)/L 越缓，峰峰值 ΔI_L 与 L 成反比。',
          correct: true,
        },
        {
          id: 'w1',
          text: '因为电感储能越多，单周期纹波电流一定按 L 的正比线性放大。',
          correct: false,
        },
        {
          id: 'w2',
          text: '因为电感值不影响开关周期内的电流斜率，只改变输出平均电压。',
          correct: false,
        },
      ],
      `corr|${modelId}|${paramKey}|${paramIncreased}`
    );
    return {
      prompt: `纠错追问：为什么 ${pVerb}「${paramLabel}」后，「${metricLabel}」实际${mVerb}？`,
      options: opts,
      explanation: '伏秒平衡下 ΔI_L = (V_IN − V_OUT)·D·T / L，L 增大时 di/dt 变缓，因此纹波电流峰峰值减小（反比关系）。',
    };
  }

  if (modelId === 'buck' && paramKey === 'C' && /电容纹波/.test(metricLabel) && actualDir === (paramIncreased ? 'down' : 'up')) {
    const opts = deterministicShuffle(
      [
        {
          id: 'ok',
          text: '按理想容性纹波 ΔV_C ≈ ΔI_L / (8·f·C)，相同电荷吞吐下 C 在分母上，增大电容可压低电容充放电电压纹波。',
          correct: true,
        },
        {
          id: 'w1',
          text: '增大输出电容会让开关占空比成倍升高，从而把纹波推大。',
          correct: false,
        },
        {
          id: 'w2',
          text: '输出电容仅影响直流平均输出电压，与交流纹波峰峰值无关。',
          correct: false,
        },
      ],
      `corr|${modelId}|${paramKey}|${paramIncreased}`
    );
    return {
      prompt: `纠错追问：为什么 ${pVerb}「${paramLabel}」后，「${metricLabel}」实际${mVerb}？`,
      options: opts,
      explanation: '电容积分关系 Δv = ΔQ / C，理想 CCM 纹波 ΔV_C ≈ ΔI_L / (8·f·C)，C 增大则纹波减小。',
    };
  }

  if (modelId === 'rc' && /时间常数/.test(metricLabel) && actualDir === (paramIncreased ? 'up' : 'down') && (paramKey === 'r' || paramKey === 'c')) {
    const opts = deterministicShuffle(
      [
        {
          id: 'ok',
          text: '由一阶 RC 时间常数 τ = R·C，R 与 C 同在分子上：任一增大都会等比例拉长时间常数、放慢充放电边沿。',
          correct: true,
        },
        {
          id: 'w1',
          text: '增大 R 或 C 会加快电容充电，使时间常数 τ 缩短。',
          correct: false,
        },
        {
          id: 'w2',
          text: '时间常数 τ 只取决于输入方波电压 V_IN，与 R 和 C 无关。',
          correct: false,
        },
      ],
      `corr|${modelId}|${paramKey}|${paramIncreased}`
    );
    return {
      prompt: `纠错追问：为什么 ${pVerb}「${paramLabel}」后，「${metricLabel}」实际${mVerb}？`,
      options: opts,
      explanation: 'τ = R·C，R 或 C 增大都会直接拉大 τ 并降低截止频率 f_c = 1/(2πRC)。',
    };
  }

  // Generic formula-grounded cause question for all other linked models
  const relationSummary = actualDir === 'flat'
    ? '本次变化低于 2%，应检查工作区、钳位及读数精度，不能直接认定参数无影响'
    : '本次在其他条件不变时观察到两项'+(paramIncreased === (actualDir === 'up')?'同向':'反向')+'变化，换工作区后需要重新验证';
  const check = formulaHint ? '可对照模型公式 '+formulaHint+'，核实适用条件。' : '';

  const opts = deterministicShuffle(
    [
      {
        id: 'ok',
        text: `${relationSummary}，因此 ${pVerb}「${paramLabel}」使「${metricLabel}」表现为${mVerb}。`,
        correct: true,
      },
      {
        id: 'w1',
        text: `「${metricLabel}」的变化与模型方程无关，只是示波器采样点随机抖动造成的。`,
        correct: false,
      },
      {
        id: 'w2',
        text: `不论把「${paramLabel}」往哪个方向调，「${metricLabel}」总是按刚才误判的相反方向变化。`,
        correct: false,
      },
    ],
    `corr|${modelId}|${paramKey}|${metricLabel}|${paramIncreased}|${actualDir ?? 'x'}`
  );

  return {
    prompt: `纠错追问：结合模型依据，为什么 ${pVerb}「${paramLabel}」后「${metricLabel}」实际${mVerb}？`,
    options: opts,
    explanation: `${relationSummary}。${check}；请对照下方公式与波形，换一组新参数重新独立预测并验证。`,
  };
}

export interface BenchPlanValidation {
  ok: boolean;
  checks: {
    condition: boolean;
    probeRef: boolean;
    expected: boolean;
    troubleshoot: boolean;
  };
  missing: string[];
  reason: string;
}

/**
 * Validate that a bench verification plan contains real engineering content across all 4 required elements:
 * 1. Operating condition (工况条件)
 * 2. Test point & reference point (测点与参考点)
 * 3. Expected reading/waveform range (读数或波形范围)
 * 4. Action on deviation (异常后的排查动作)
 */
export function validateBenchPlan(text: string): BenchPlanValidation {
  const clean = text.trim();
  const compact = clean.replace(/\s+/g, '');
  const uniqueChars = new Set(compact).size;
  const lowEntropy =
    compact.length < 16 ||
    uniqueChars < 8 ||
    !/[\p{L}]/u.test(compact) ||
    /(?!0)(.)\1{4,}|(?<![1-9])0{5,}/.test(compact);

  if (lowEntropy) {
    return {
      ok: false,
      checks: { condition: false, probeRef: false, expected: false, troubleshoot: false },
      missing: ['工况条件', '测点与参考点', '预期读数范围', '异常排查动作'],
      reason: '验证方案不能是重复字符或空泛数字，须完整写明：工况条件、测点与参考点、预期读数范围，以及异常后的排查动作。',
    };
  }

  const condition =
    /(上电|断电|离线|空载|带载|满载|轻载|限流|供电|输入|阶跃|常温|低温|高温|突发|静态|稳态|正接|反接|导通|关断|按压|释放|方波|开关|工作|负载|频|核算|估算|公式|设计|容差|效率|恒流|驱动|单相|双端|隔离|\d+(?:\.\d+)?\s*(?:V|mV|A|mA|µA|μA|kHz|MHz|Hz|Ω|kΩ|mΩ|MΩ|nF|pF|µF|μF|µH|μH|ns|ms|°C|%))/.test(
    clean.split(/(?:预期|预计|应为|若|异常)/)[0]
  );
  const hasRef = /(电流探头|电流钳|分流器|采样电阻|电流表|微欧表|四线|电桥|频率计|网络分析|扫频|波特|电阻档|欧姆档|真值|输入幅度|输入信号|输入增量|ΔV_?IN|差分输入|输入差压|电桥输出|PG1|第一轨|GND_?ISO|GND_?PRI|GND1|GND2|GND|PGND|AGND|PE\b|隔离地|原边地|副边地|冷地|热地|机壳地|保护地|参考地|参考点|虚地|偏置|地弹簧|黑笔|共地|共模|短接|参考|差分|两端|对地|相对\s*[^\s，。；;\n]{1,12}|以[^，。；;\n]{1,12}为参考|接[^，。；;\n]{0,6}地|对\s*(?:B\s*线|B\b|CC2|B5|SW|VS|AGND|PGND|GND)|核算|公式|时序|边沿|接触电流|中心抽头|串联|压降)/i.test(
    clean.replace(/测点与参考点[：:]/g, '')
  );
  const probeText = clean.match(/测点与参考点[：:]([^；;\n]*)/)?.[1] ?? clean;
  const hasProbe = /ADC|GPIO|PG2|第二轨|复位|增益|同相|反相|分压中点|抽头|上限|下限|门限|门槛|电流|阻值|电阻|阻抗|频率|截止|极点|带宽|功耗|漏电流|摆幅|CMRR|COUT|C_?HOLD|C_?BOOT|C_?SPLIT|C_?BUS|CX1|CY\d?|R_?DEC|R_?d|R_?SNS|R_?PROG|R_?BLEED|R_?OE|R_?CLK|R_?TERM|R_?SHUNT|R_?SET|R_?IN|R_?PU|R_?PD|R_?min|R_?max|I_?LIM|I_?BAT|I_?OL|I_?F|I_?OUT|I_?IN|I_?coil|I_?leak|V_?H|V_?L|V_?CC|V_?D|V_?OD|V_?BUS|SYS_?12V|CC[12]|A5|B5|CANH|CANL|SCLK|SCL|SDA|REF|TL431|LM2662|Rt|焊盘|引脚|节点|SW|VOUT|VIN|FB|EN|VGS|VDS|V_OUT|V_IN|VM|[RCQLUDK]\d+|TP\w+|Pin|栅|源极|漏极|射极|阴极|线圈|触点|母线|输出|合路|负压|自举|终端|隔离|差分|两端|纹波|压降|时间常数|泄放|A\s*[-–—~、和到对]\s*B|测[^，。；;]{0,5}(电压|电流|阻值|电阻|频率|输入)/i.test(probeText);
  const probeRef = hasRef && hasProbe;

  // Never count the supply or load in the conditions as the expected measurement.
  const expectation = clean.match(/预期读数[：:]([^；;\n]*)/)?.[0] ?? clean;
  const expected = expectation.split(/[，,。；;\n]/).some((line) => {
    const match = line.match(/(?:预计|预期(?:读数)?|应为|应在|约|范围|允许|输出应|VOUT|纹波|读数|波形|≤|≥|<|>)(.*)/i);
    if (!match) return false;
    const prediction = match[1];
    return /\d+(?:\.\d+)?\s*(?:V\/V|dB|LSB|kV|V|mV|[µμu]V|A|mA|[µμu]A|MΩ|kΩ|mΩ|Ω|ms|[µμu]s|ns|s(?![a-zA-Z])|MHz|kHz|Hz|°C|%|W|mW|[µμu]W|pF|nF|[µμu]F|mF)/i.test(prediction)
      || /方波|正弦波|锯齿波|三角波|高阻|高电平|低电平|归零|脉冲|指数上升|指数下降/.test(prediction);
  });
  const actionText = clean.replace(/异常排查[：:]/g,'若异常，');
  const troubleshoot = /(?:若|如果|偏离|异常|超差|不符|否则|跌落|无输出|偏高|偏低|过高|过低|振荡|超限|未达|超过|低于|高于)[^。；;\n]*(?:排查|检查|查|核对|断电|测量|重测|复测|更换|确认|调整|定位|复核|停止)[^。；;\n]{2,}/.test(actionText);

  const missing: string[] = [];
  if (!condition) missing.push('工况条件（如输入电压/负载/上电或断电）');
  if (!probeRef) missing.push('测点与参考点（如黑笔/短地弹簧接本地 GND，测哪两个节点）');
  if (!expected) missing.push('预期读数范围（带单位的数值/范围或波形特征）');
  if (!troubleshoot) missing.push('异常后的排查动作（如“若偏离则检查……”）');

  return {
    ok: missing.length === 0,
    checks: { condition, probeRef, expected, troubleshoot },
    missing,
    reason:
      missing.length === 0
        ? '验证方案已包含工况、测点与参考点、预期读数范围及异常排查动作（仅记为学习方案，不代替实板测试）。'
        : `方案尚未通过校验，缺少：${missing.join('；')}。`,
  };
}
