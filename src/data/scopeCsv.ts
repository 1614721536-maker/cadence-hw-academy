import type { ProductSpec } from './productSpec';

export const SCOPE_MAX_BYTES = 5 * 1024 * 1024;
export const SCOPE_MIN_SAMPLES = 32;
const maxSamples = 100_000;
const timeScale = { s: 1e6, ms: 1e3, us: 1, ns: 1e-3 };
const voltageScale = { V: 1, mV: 1e-3, uV: 1e-6 };

export type TimeUnit = keyof typeof timeScale;
export type VoltageUnit = keyof typeof voltageScale;

export const SCOPE_LIMITS = {
  baselinePct: 2, finalPct: 2, minFinalV: 2.9, maxFinalV: 3.1,
  risePct: 20, overshootPct: 5, settleTau: 5, bandPct: 2,
  // Observation gates for this exercise. These are not universal scope standards.
  minEdgePoints: 5, minHoldPoints: 5, minHoldTau: 0.5, maxGapTau: 0.5,
} as const;

export interface ScopeSelection {
  timeColumn?: number;
  voltageColumn?: number;
  timeUnit?: TimeUnit;
  voltageUnit?: VoltageUnit;
}

export interface ScopeTable {
  columns: string[];
  rows: string[][];
  units: string[];
  defaults: ScopeSelection;
  sample: boolean;
  firstLine: number;
}

export type ScopeIssue = 'offset' | 'gain' | 'fast' | 'slow' | 'overshoot' | 'settle';
type Point = [number, number];

// Retain a bounded chart preview for diagnosis without exposing a grade or a
// savable ScopeResult for an incomplete acquisition.
export class ScopeObservationError extends Error {
  readonly points: Point[];
  constructor(message: string, raw: Point[], readonly highlight: Point[]) {
    super(message);
    this.points = downsample(raw);
  }
}

export interface ScopeResult {
  sample: boolean;
  specKey: string;
  /** Plot only. All times except riseUs and settleUs use the CSV time origin. */
  points: Point[];
  model: Point[];
  count: number;
  baselineV: number;
  finalV: number;
  peakV: number;
  t0Us: number;
  t10Us: number;
  t90Us: number;
  riseUs: number;
  overshootPct: number;
  settleUs: number;
  expectedRiseUs: number;
  riseErrorPct: number;
  finalErrorPct: number;
  issues: ScopeIssue[];
  pass: boolean;
}

type ScopeMetrics = Pick<ScopeResult, 'baselineV' | 'finalV' | 'peakV' | 'riseUs' | 'overshootPct' | 'settleUs'>;

const sampleTag = 'CADENCE-HW-ACADEMY-SYNTHETIC';

export function makeScopeCsv(spec: ProductSpec, mode: 'normal' | 'fault'): string {
  const tau = spec.tauUs * (mode === 'fault' ? 2 : 1);
  // Same record length and timebase for both captures. The edge is intentionally off zero.
  const lines = ['# ' + sampleTag + ' ' + mode, 'Time,CH1', 'us,V'];
  for (let i = 0; i <= 900; i++) {
    const dt = (i - 100) * spec.tauUs / 40;
    const v = spec.finalV * -Math.expm1(-Math.max(0, dt) / tau);
    lines.push((dt + 37.5).toFixed(6) + ',' + v.toFixed(8));
  }
  return lines.join('\r\n') + '\r\n';
}

function compare(metrics: ScopeMetrics, spec: ProductSpec) {
  const expectedRiseUs = Math.log(9) * spec.tauUs;
  const riseErrorPct = 100 * (metrics.riseUs / expectedRiseUs - 1);
  const finalErrorPct = 100 * (metrics.finalV / spec.finalV - 1);
  const issues: ScopeIssue[] = [];
  const limit = SCOPE_LIMITS;
  const epsilon = 1e-9;
  if (Math.abs(metrics.baselineV) > limit.baselinePct * spec.finalV / 100 + epsilon) issues.push('offset');
  if (Math.abs(finalErrorPct) > limit.finalPct + epsilon ||
    metrics.finalV < limit.minFinalV || metrics.finalV > limit.maxFinalV) issues.push('gain');
  if (riseErrorPct > limit.risePct + epsilon) issues.push('slow');
  if (riseErrorPct < -limit.risePct - epsilon) issues.push('fast');
  if (metrics.overshootPct > limit.overshootPct + epsilon) issues.push('overshoot');
  if (metrics.settleUs > limit.settleTau * spec.tauUs + epsilon) issues.push('settle');
  return { expectedRiseUs, riseErrorPct, finalErrorPct, issues, pass: !issues.length };
}

export function checkScopeMetrics(metrics: ScopeMetrics, spec: ProductSpec): ScopeIssue[] {
  return compare(metrics, spec).issues;
}

function splitDelimited(line: string, sep: string): string[] {
  const cells: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === sep && !inQuotes) {
      cells.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  cells.push(cur.trim());
  return cells;
}

function isNumCell(raw: string): boolean {
  const s = raw.trim();
  if (!s) return false;
  return Number.isFinite(Number(s));
}

function detectTimeUnit(text = ''): TimeUnit | undefined {
  const s = text.replace(/[()[\]]/g, ' ').trim();
  if (/\b(?:ns|nsec)\b/i.test(s)) return 'ns';
  if (/(?:^|\s)(?:us|µs|μs|usec)(?:\s|$)/i.test(s)) return 'us';
  if (/\b(?:ms|msec)\b/i.test(s)) return 'ms';
  if (/\b(?:s|sec|second|seconds)\b/i.test(s)) return 's';
  return undefined;
}

function detectVoltageUnit(text = ''): VoltageUnit | undefined {
  const s = text.replace(/[()[\]]/g, ' ').trim();
  if (/(?:^|\s)(?:uv|µv|μv)(?:\s|$)/i.test(s)) return 'uV';
  if (/\bmv\b/i.test(s)) return 'mV';
  if (/\b(?:v|volt|volts)\b/i.test(s)) return 'V';
  return undefined;
}

// A unit row can contain numeric Start/Increment metadata alongside s,Volt.
// Only standalone units count here; "Time (s),CH1 (V)" is a column header.
function isUnitRow(cells: string[]) {
  const units = cells.filter(c => /^[a-zµμ]+$/i.test(c) && (detectTimeUnit(c) || detectVoltageUnit(c)));
  return (units.some(c => detectTimeUnit(c)) && units.some(c => detectVoltageUnit(c)))
    || (units.length > 0 && cells.length >= 2 && cells.every(c => !c || units.includes(c)));
}

const timeHeading = /^(?:x|t|time|sec|seconds?|时间|横轴)(?:$|[\s[(])/i;
function isWaveHeader(cells: string[]) {
  return cells.some(c => timeHeading.test(c))
    && cells.some(c => /^(?:ch(?:annel)?\s*\d+|volt(?:age)?|sense|out|v|电压|通道)/i.test(c));
}

export function parseScopeCsv(text: string): ScopeTable {
  const clean = text.replace(/^\uFEFF/, '');
  if (!clean.trim() || /[\0\uFFFD]/.test(clean)) {
    throw new Error('波形文件为空、含二进制字节或乱码，请导出 UTF-8 纯文本 CSV。');
  }
  const rawLines = clean.split(/\r\n?|\n/);
  const sample = clean.includes(sampleTag);

  // Instrument settings can precede the waveform by hundreds of lines.
  // Keep leading/trailing TSV separators so empty channels cannot shift a row.
  const nonEmpty = rawLines
    .map((line, idx) => ({ line, lineNo: idx + 1 }))
    .filter(({ line }) => line.trim() && !/^\s*#(?!N\/A|DIV\/0|VALUE!|NUM!|REF!)/i.test(line));

  const sepCandidates = [',', ';', '\t'];
  let sep = ',';
  let bestCount = -1;
  for (const cand of sepCandidates) {
    let score = 0;
    for (const item of nonEmpty.slice(-60)) {
      const cells = splitDelimited(item.line, cand);
      if (cells.length >= 2 && cells.filter(isNumCell).length >= 2) score++;
    }
    if (score > bestCount) {
      bestCount = score;
      sep = cand;
    }
  }

  // Explicit column/unit headers also give us a data boundary. This prevents
  // discarding invalid first readings while looking for two good samples.
  let dataStart = -1;
  let mixedStart = -1;
  for (let i = 0; i < nonEmpty.length; i++) {
    const cells = splitDelimited(nonEmpty[i].line, sep);
    if (isUnitRow(cells)) {
      dataStart = i + 1;
      break;
    }
    if (isWaveHeader(cells)) {
      const next = i + 1 < nonEmpty.length ? splitDelimited(nonEmpty[i + 1].line, sep) : [];
      dataStart = i + (isUnitRow(next) ? 2 : 1);
      break;
    }
    if (cells.length >= 2 && cells.filter(isNumCell).length >= 2) {
      const nextOk = i + 1 < nonEmpty.length &&
        splitDelimited(nonEmpty[i + 1].line, sep).filter(isNumCell).length >= 2;
      if (nextOk) {
        // Multi-channel exports may start with rows such as "Record Length,
        // 1000,1000". Prefer the subsequent waveform header but retain a
        // fallback for legacy exports with text columns beside numeric data.
        if (mixedStart < 0) mixedStart = i;
        if (!isNumCell(cells[0])) continue;
        dataStart = mixedStart;
        break;
      }
    }
  }
  if (dataStart < 0) dataStart = mixedStart;
  if (dataStart < 0 || dataStart >= nonEmpty.length) {
    throw new Error('未识别出连续的“时间-电压”数值列，请确认 CSV 至少包含两列波形采样数据。');
  }

  const rows: string[][] = [];
  let maxCols = 0;
  for (let i = dataStart; i < nonEmpty.length; i++) {
    const cells = splitDelimited(nonEmpty[i].line, sep);
    if (cells.length < 2 || cells.filter(isNumCell).length < 2) {
      throw new Error(`第 ${nonEmpty[i].lineNo} 行采样数据不完整。请确认没有缺失时间戳、电压读数或过载标记，再重新导出。`);
    }
    rows.push(cells);
    if (cells.length > maxCols) maxCols = cells.length;
    if (rows.length > maxSamples) {
      throw new Error(`采样点数超过 ${maxSamples.toLocaleString()} 点上限，请先在示波器或上位机抽稀/截取单次阶跃窗口。`);
    }
  }

  if (rows.length < SCOPE_MIN_SAMPLES) {
    throw new Error(`有效采样点仅 ${rows.length} 点，至少需要 ${SCOPE_MIN_SAMPLES} 点才能稳定计算上升与建立时间。`);
  }

  // Look at up to 2 rows directly above dataStart for headers & unit rows
  let headerCells: string[] = [];
  let unitCells: string[] = [];
  const prev1 = dataStart >= 1 ? splitDelimited(nonEmpty[dataStart - 1].line, sep) : [];
  const prev2 = dataStart >= 2 ? splitDelimited(nonEmpty[dataStart - 2].line, sep) : [];
  const prev1IsUnits = isUnitRow(prev1);

  if (prev1IsUnits && prev2.length >= 2) {
    headerCells = prev2;
    unitCells = prev1;
  } else if (prev1.length >= 2) {
    headerCells = prev1;
  }

  const columns = Array.from({ length: maxCols }, (_, i) => headerCells[i]?.trim() || `列 ${i + 1}`);
  const units = Array.from({ length: maxCols }, (_, i) => unitCells[i]?.trim() || '');

  // Pick default time & voltage columns
  let timeColumn = columns.findIndex(c => timeHeading.test(c));
  if (timeColumn < 0) timeColumn = columns.findIndex((c,i) => detectTimeUnit(units[i]) || detectTimeUnit(c));
  if (timeColumn < 0) timeColumn = columns.findIndex(c => /time|second|sec|时间|横轴/i.test(c));
  if (timeColumn < 0) timeColumn = 0;
  let voltageColumn = columns.findIndex((c, i) => i !== timeColumn && /ch|volt|sense|out|v\b|电压|通道/i.test(c));
  if (voltageColumn < 0) voltageColumn = timeColumn === 0 ? 1 : 0;

  let timeUnit: TimeUnit | undefined = detectTimeUnit(units[timeColumn]) ?? detectTimeUnit(columns[timeColumn]);
  const voltageUnit: VoltageUnit = detectVoltageUnit(units[voltageColumn]) ?? detectVoltageUnit(columns[voltageColumn]) ?? 'V';

  // Heuristic if time unit omitted: inspect span of raw time column
  if (!timeUnit) {
    const tFirst = Number(rows[0][timeColumn]);
    const tLast = Number(rows[rows.length - 1][timeColumn]);
    const span = Math.abs(tLast - tFirst);
    timeUnit = span > 0 && span < 0.05 ? 's' : span >= 0.05 && span < 20 ? 'ms' : 'us';
  }

  return {
    columns,
    rows,
    units,
    defaults: { timeColumn, voltageColumn, timeUnit, voltageUnit },
    sample,
    firstLine: nonEmpty[dataStart].lineNo,
  };
}

export async function readScopeFile(file: File): Promise<ScopeTable> {
  if (!file.size || file.size > SCOPE_MAX_BYTES) {
    throw new Error('示波器 CSV 文件须非空且不超过 5 MB。');
  }
  if (!/\.(csv|txt|tsv)$/i.test(file.name)) {
    throw new Error('请选择示波器导出的纯文本 CSV / TXT / TSV 文件。');
  }
  return parseScopeCsv(await file.text());
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function downsample(pts: Point[], maxPoints = 320): Point[] {
  if (pts.length <= maxPoints) return pts;
  const out: Point[] = [pts[0]];
  const buckets = Math.floor((maxPoints - 2) / 2);
  const step = (pts.length - 2) / buckets;
  for (let b = 0; b < buckets; b++) {
    const start = 1 + Math.floor(b * step);
    const end = Math.min(pts.length - 1, 1 + Math.floor((b + 1) * step));
    let minPt = pts[start];
    let maxPt = pts[start];
    for (let i = start + 1; i < end; i++) {
      if (pts[i][1] < minPt[1]) minPt = pts[i];
      if (pts[i][1] > maxPt[1]) maxPt = pts[i];
    }
    if (minPt[0] <= maxPt[0]) {
      out.push(minPt);
      if (maxPt !== minPt) out.push(maxPt);
    } else {
      out.push(maxPt);
      if (minPt !== maxPt) out.push(minPt);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

export function analyzeScope(table: ScopeTable, spec: ProductSpec, sel: ScopeSelection = {}): ScopeResult {
  const tCol = sel.timeColumn ?? table.defaults.timeColumn ?? 0;
  const vCol = sel.voltageColumn ?? table.defaults.voltageColumn ?? 1;
  const tUnit = sel.timeUnit ?? table.defaults.timeUnit ?? 'us';
  const vUnit = sel.voltageUnit ?? table.defaults.voltageUnit ?? 'V';
  if (tCol === vCol) {
    throw new Error('时间列与电压列不能选择同一列。');
  }
  const tMul = timeScale[tUnit];
  const vMul = voltageScale[vUnit];

  const raw: Point[] = [];
  for (const row of table.rows) {
    const ts = row[tCol];
    const vs = row[vCol];
    if (ts === undefined || vs === undefined || !isNumCell(ts) || !isNumCell(vs)) {
      throw new Error('所选时间列或电压列存在无效读数，无法判断波形是否连续。请更换通道或重采。');
    }
    const t = Number(ts) * tMul;
    const v = Number(vs) * vMul;
    if (!Number.isFinite(t) || !Number.isFinite(v)) throw new Error('采样读数超出范围，请检查时间和电压单位。');
    if (raw.length && t <= raw[raw.length - 1][0]) {
      throw new Error('时间列必须严格单调递增，请检查是否选错列或包含重复/回退时间戳。');
    }
    raw.push([t, v]);
  }

  if (raw.length < SCOPE_MIN_SAMPLES) {
    throw new Error(`所选两列的有效数据不足 ${SCOPE_MIN_SAMPLES} 点。`);
  }

  const postCount = Math.max(5, Math.floor(raw.length * 0.1));
  const finalV = median(raw.slice(raw.length - postCount).map(p => p[1]));
  // Seed with the required five pre-trigger readings. Only expand through the
  // quiet prefix, never into the rising edge of a long post-trigger capture.
  const seed = median(raw.slice(0, 5).map(p => p[1]));
  let preCount = 5;
  const quietBand = Math.abs(finalV - seed) * 0.005;
  while (preCount < raw.length && Math.abs(raw[preCount][1] - seed) <= quietBand) preCount++;
  const baselineV = median(raw.slice(0, preCount).map(p => p[1]));
  const amplitude = finalV - baselineV;
  if (!(amplitude > 0.05)) {
    throw new Error('未检测到明显的正向阶跃（终值须高于起跳前基线至少 50 mV），请核对通道极性与电压单位。');
  }

  const v10 = baselineV + 0.1 * amplitude;
  const v90 = baselineV + 0.9 * amplitude;

  const findCross = (level: number, startIdx: number): { idx: number; t: number } | null => {
    for (let i = Math.max(1, startIdx); i < raw.length; i++) {
      const [tPrev, vPrev] = raw[i - 1];
      const [tCur, vCur] = raw[i];
      if (vPrev < level && vCur >= level) {
        const frac = (level - vPrev) / Math.max(1e-12, vCur - vPrev);
        return { idx: i, t: tPrev + frac * (tCur - tPrev) };
      }
    }
    return null;
  };

  const c10 = findCross(v10, 1);
  if (!c10) throw new Error('未能定位 10% 上升沿，请检查波形时间窗口。');
  const c90 = findCross(v90, c10.idx);
  if (!c90 || !(c90.t > c10.t)) throw new Error('未能定位 90% 上升沿，请确认记录已包含完整上升过程。');
  for (let i = c10.idx + 1; i < c90.idx; i++) {
    if (raw[i][1] <= baselineV + 0.05 * amplitude) {
      throw new ScopeObservationError('达到 10% 后又回落至基线附近，不能把多个上升沿拼成一次阶跃。请核查触发与前导脉冲，单独截取目标阶跃。', raw, [raw[c10.idx], raw[i]]);
    }
  }

  const t10Us = c10.t;
  const t90Us = c90.t;
  const riseUs = t90Us - t10Us;

  // Estimate step onset t0Us just before the 10% point
  let t0Idx = c10.idx - 1;
  const onsetThresh = baselineV + 0.005 * amplitude;
  while (t0Idx > 0 && raw[t0Idx][1] > onsetThresh) {
    t0Idx--;
  }
  const t0Us = raw[t0Idx][0];

  // Only actual measurements count. A long interpolation interval can cross both
  // thresholds and still happen to match the predicted rise time exactly.
  const limits = SCOPE_LIMITS;
  const edgePoints = raw.slice(c10.idx, c90.idx).filter(([, v]) => v >= v10 && v < v90).length;
  if (edgePoints < limits.minEdgePoints) {
    throw new ScopeObservationError(`上升沿采样不足。10% 至 90% 之间仅有 ${edgePoints} 个有效点，本练习至少需要 ${limits.minEdgePoints} 点。请提高采样率后重新采集，不能用插值代替实测。`,
      raw, [raw[c10.idx - 1], raw[c90.idx]]);
  }
  if (t0Idx < 4) throw new Error('阶跃前基线数据不足，请增加预触发长度，至少保留 5 个基线采样点。');
  const maxGapUs = spec.tauUs * limits.maxGapTau;
  for (let i = t0Idx + 1; i < raw.length; i++) {
    const gap = raw[i][0] - raw[i - 1][0];
    if (gap > maxGapUs || (i <= c90.idx && gap > riseUs / 4)) {
      throw new ScopeObservationError(`采样间隔过大（${gap.toFixed(2)} µs），无法确认波形连续。请保留完整采样，起跳后间隔不超过 0.5τ，上升沿内还应不超过上升时间的 1/4。`,
        raw, [raw[i - 1], raw[i]]);
    }
  }

  // Peak after step onset (ensure >= finalV to stay consistent with overshoot formula)
  let peakV = finalV;
  for (let i = t0Idx; i < raw.length; i++) {
    if (raw[i][1] > peakV) peakV = raw[i][1];
  }
  const overshootPct = (Math.max(0, peakV - finalV) / amplitude) * 100;

  // Settling time: last sample outside ±bandPct of finalV after t0Us
  const band = (SCOPE_LIMITS.bandPct / 100) * amplitude;
  let lastOut = t0Idx;
  for (let i = raw.length - 1; i >= t0Idx; i--) {
    if (Math.abs(raw[i][1] - finalV) > band) {
      lastOut = i;
      break;
    }
  }
  const [endTime, endV] = raw[raw.length - 1];
  if (lastOut === raw.length - 1) {
    throw new ScopeObservationError(`记录结束时仍未建立。末点 ${endV.toFixed(3)} V 已超出 2% 误差带（${(finalV - band).toFixed(3)}–${(finalV + band).toFixed(3)} V），请延长采集窗口并复查末端跌落或振铃。`,
      raw, [raw[lastOut]]);
  }
  const [ta, va] = raw[lastOut];
  const [tb, vb] = raw[lastOut + 1];
  if (raw.length - lastOut - 1 < limits.minHoldPoints || endTime - tb < limits.minHoldTau * spec.tauUs) {
    throw new ScopeObservationError(`回到 2% 误差带后观察时间不足。请延长采集，带内需连续记录至少 ${limits.minHoldPoints} 点并保持至少 0.5τ（${(limits.minHoldTau * spec.tauUs).toFixed(1)} µs）。`,
      raw, [raw[lastOut], raw[raw.length - 1]]);
  }
  // Interpolate the boundary actually crossed, even if the next point has
  // passed the centre of the band.
  const boundary = finalV + Math.sign(va - finalV) * band;
  const tSettle = ta + (boundary - va) / (vb - va) * (tb - ta);
  const settleUs = Math.max(1e-3, tSettle - t0Us);

  const metrics: ScopeMetrics = { baselineV, finalV, peakV, riseUs, overshootPct, settleUs };
  const graded = compare(metrics, spec);

  const points = downsample(raw, 320);
  const model: Point[] = points.map(([t]) => {
    const dt = Math.max(0, t - t0Us);
    const mv = spec.finalV * -Math.expm1(-dt / Math.max(1e-6, spec.tauUs));
    return [t, mv];
  });

  return {
    sample: table.sample,
    specKey: spec.key,
    points,
    model,
    count: raw.length,
    baselineV,
    finalV,
    peakV,
    t0Us,
    t10Us,
    t90Us,
    riseUs,
    overshootPct,
    settleUs,
    ...graded,
  };
}
