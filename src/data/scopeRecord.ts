import type { ProductSpec } from './productSpec';
import { checkScopeMetrics, SCOPE_MIN_SAMPLES, type ScopeIssue, type ScopeResult } from './scopeCsv';
import { fmt, writeup } from './studio';

export const scopeIssues: Record<ScopeIssue, string> = {
  offset: '基线偏移', gain: '终值越界', slow: '上升过慢', fast: '上升过快',
  overshoot: '过冲偏大', settle: '建立过慢',
};

type Metrics = Pick<ScopeResult, 'count' | 'baselineV' | 'finalV' | 'peakV' | 'riseUs' | 'overshootPct' | 'settleUs'>;
type Source = 'declared' | 'sample';
export type ScopeCapture = { probe: string; channel: string; scale: string; rate: string };
const unknownCapture: ScopeCapture = { probe: '未记录', channel: '未记录', scale: '未记录', rate: '未记录' };
export function completeCapture(c?: ScopeCapture): c is ScopeCapture {
  return !!c && [c.probe, c.channel, c.scale, c.rate].every(v =>
    typeof v === 'string' && v.length <= 80 && !!v.trim() && !/^(未记录|未填|未知|N\/?A|[-—]+)$/i.test(v.trim()));
}
export type ScopeRecord = Metrics & {
  key: string;
  board: string;
  source: Source;
  date: string;
  diagnosis: string;
  retest: string;
  // Only v1 rows lack capture settings and predate the sampling quality gates.
  capture?: ScopeCapture;
};
type History = { pending: boolean; declared: ScopeRecord[]; sample: ScopeRecord[] };

const version = 'scope-v2';
const empty = (): History => ({ pending: false, declared: [], sample: [] });

export function completeScopeNotes(diagnosis: string, retest: string) {
  return writeup(diagnosis) && writeup(retest) && diagnosis.trim() !== retest.trim();
}

export function scopeCaptureText(r: ScopeRecord) {
  const c = r.capture;
  return c ? `探头与接地　${c.probe}　｜　通道与耦合　${c.channel}　｜　垂直与时基　${c.scale}　｜　采样率与深度　${c.rate}`
    : '旧版记录未保存仪器设置和采样质量，需重新导入原始波形。';
}

// Limit the serialized fields to an explicit allowlist. Never spread a live result into a backup.
function encode(h: History): string[] {
  return [
    version, h.pending ? 'pending' : 'saved', String(h.declared.length), String(h.sample.length),
    ...[...h.declared, ...h.sample].flatMap(r => [
      r.source, r.key, r.board, r.date,
      JSON.stringify([r.count, r.baselineV, r.finalV, r.peakV, r.riseUs, r.overshootPct, r.settleUs]),
      r.diagnosis, r.retest,
      // 4 header slots + 4 rows × 9 slots = the backup limit of 40.
      r.capture ? JSON.stringify([r.capture.probe, r.capture.channel]) : '',
      r.capture ? JSON.stringify([r.capture.scale, r.capture.rate]) : '',
    ]),
  ];
}

function parseRecord(fields: string[], source: Source): ScopeRecord | undefined {
  const [kind, key, board, date, numbers, diagnosis, retest] = fields;
  if (kind !== source || !key.trim() || !board.trim() || !completeScopeNotes(diagnosis, retest)
    || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString() !== date) return;
  let data: unknown;
  try { data = JSON.parse(numbers); } catch { return; }
  if (!Array.isArray(data) || data.length !== 7 || !data.every(Number.isFinite)) return;
  const [count, baselineV, finalV, peakV, riseUs, overshootPct, settleUs] = data;
  const amplitude = finalV - baselineV;
  const overshoot = Math.max(0, peakV - finalV) / amplitude * 100;
  if (!Number.isInteger(count) || count < SCOPE_MIN_SAMPLES || count > 100_000
    || !(amplitude > 0 && Number.isFinite(amplitude)) || peakV < finalV - 1e-9
    || riseUs <= 0 || settleUs <= 0 || overshootPct < 0 || Math.abs(overshootPct - overshoot) > 1e-7) return;
  let capture: ScopeCapture | undefined;
  if (fields[7] || fields[8]) {
    const parsePair = (raw: string): [string, string] | undefined => {
      try {
        const pair = JSON.parse(raw);
        if (Array.isArray(pair) && pair.length === 2 &&
          pair.every(v => typeof v === 'string' && v.trim() && v.length <= 80)) return [pair[0], pair[1]];
      } catch { /* incomplete capture settings invalidate this record */ }
    };
    const a = parsePair(fields[7]);
    const b = parsePair(fields[8]);
    if (!a || !b) return;
    capture = { probe: a[0], channel: a[1], scale: b[0], rate: b[1] };
  }
  return { key, board, date, source, count, baselineV, finalV, peakV, riseUs, overshootPct, settleUs, diagnosis, retest, capture };
}

// Keep v1 records for comparison, but never promote them to new evidence.
export function scopeHistory(a: string[]): History {
  const width = a[0] === 'scope-v1' ? 7 : 9;
  if (a.length < 4 || a.length > 40 || !['scope-v1', version].includes(a[0]) || !['pending', 'saved'].includes(a[1])
    || !/^[012]$/.test(a[2]) || !/^[012]$/.test(a[3])
    || a.length !== 4 + width * (+a[2] + +a[3])
    || !a.every(v => typeof v === 'string' && v.length <= 400)) return empty();
  const h: History = { ...empty(), pending: a[1] === 'pending' };
  for (let i = 0; i < +a[2] + +a[3]; i++) {
    const source = i < +a[2] ? 'declared' : 'sample';
    const start = 4 + i * width;
    const r = parseRecord(a.slice(start, start + width), source);
    if (!r || (h[source].length && h[source][0].key !== r.key)) return empty();
    h[source].push(r);
  }
  return h;
}

export function pendingScope(a: string[], spec: ProductSpec) {
  const h = scopeHistory(a);
  return h.declared[0]?.key === spec.key && !h.pending ? encode({ ...h, pending: true }) : a;
}

export function saveScopeRecord(
  a: string[], spec: ProductSpec, result: ScopeResult, source: Source,
  diagnosis: string, retest: string, capture: ScopeCapture = unknownCapture,
) {
  if (result.specKey !== spec.key || (source === 'declared' &&
      (result.sample || !spec.ready || !spec.board.trim() || !completeCapture(capture)))) return a;
  const h = scopeHistory(a);
  const previous = h[source][0];
  const stamp = Math.max(Date.now(), previous ? Date.parse(previous.date) + 1 : 0);
  if (!Number.isFinite(new Date(stamp).getTime())) return a;
  const record: ScopeRecord = {
    ...result, source, key: spec.key, board: spec.ready ? spec.board : '参考设计',
    capture, date: new Date(stamp).toISOString(), diagnosis: diagnosis.trim(), retest: retest.trim(),
  };
  h[source] = previous?.key === spec.key ? [record, previous] : [record];
  if (source === 'declared') h.pending = false;
  const next = encode(h);
  return scopeHistory(next)[source].length ? next : a;
}

export const scopeDiff = (v: number, digits = 2) => (v > 0 ? '+' : '') + fmt(v, digits);
export function scopeComparison(current: ScopeRecord, before: ScopeRecord) {
  return '较上次终值 ' + scopeDiff((current.finalV - before.finalV) * 1000) + ' mV，上升时间 ' +
    scopeDiff(current.riseUs - before.riseUs) + ' µs，建立时间 ' + scopeDiff(current.settleUs - before.settleUs) +
    ' µs，过冲 ' + scopeDiff(current.overshootPct - before.overshootPct) + ' 个百分点。';
}

export function scopeVerdict(r: ScopeRecord, spec: ProductSpec) {
  if (r.key !== spec.key || (r.source === 'declared' &&
    (!spec.ready || !spec.board.trim() || spec.board.toUpperCase() !== r.board.toUpperCase()))) return '方案已变更';
  const issues = checkScopeMetrics(r, spec);
  if (issues.length) return issues.map(i => scopeIssues[i]).join('、');
  if (r.source === 'declared' && !completeCapture(r.capture)) return '旧版记录待复核';
  return r.capture ? '限值内' : '旧版记录待复核';
}

// The record's revision and monotonic capture timestamp identify the assessed
// submission. A sample never replaces that identity or resolves a pending retest.
export function scopeEvidenceKey(a: string[], spec: ProductSpec): string {
  const h = scopeHistory(a);
  const r = h.declared[0];
  if (!r || h.pending || scopeVerdict(r, spec) !== '限值内') return '';
  return [version, r.key, r.date, r.count, r.baselineV, r.finalV, r.peakV, r.riseUs, r.settleUs].join('|');
}

export function scopeStatus(a: string[], spec: ProductSpec) {
  const h = scopeHistory(a);
  const current = h.declared[0];
  const practiced = !!(current || h.sample[0]);
  const verdict = current && scopeVerdict(current, spec);
  const pending = !!current && verdict !== '方案已变更' && h.pending;
  // Starting a retest suspends a pass. It cannot erase known out-of-limit measurements.
  const failed = !!current && verdict !== '方案已变更' && verdict !== '旧版记录待复核' && verdict !== '限值内';
  const measured = failed || (!pending && verdict === '限值内');
  const passed = measured && verdict === '限值内';
  const summary = !practiced ? a.length ? '记录无效，需重新导入' : '待导入波形'
    : !current ? '已完成样例分析 · 待实测'
    : verdict === '方案已变更' ? '方案已变更 · 需重新实测'
    : failed ? '实测超差 · ' + verdict + (pending ? ' · 复测待保存' : '')
    : verdict === '旧版记录待复核' ? '旧版记录待复核 · 需重新导入原始波形并填写采集设置'
    : pending ? '复测待保存 · 旧记录仅供对照'
    : passed ? '实测通过 · 学员自述'
    : '实测超差 · ' + verdict;
  const report = [
    'SENSE 阶跃波形 · ' + summary,
    '实测来源由学员声明，无法验证真伪。记录只评价本次 RC 阶跃，不构成工程签核。',
    ...[h.declared, h.sample].flatMap(rows => rows.flatMap((r, i) => [
      [r.source === 'sample' ? '教学样例' : '学员声明实测', i ? '上次' : '最近', r.board, r.key, r.date, scopeVerdict(r, spec)].join(' · '),
      r.count + ' 点，基线 ' + fmt(r.baselineV) + ' V，终值 ' + fmt(r.finalV) + ' V，峰值 ' + fmt(r.peakV) +
        ' V，上升 ' + fmt(r.riseUs, 2) + ' µs，过冲 ' + fmt(r.overshootPct, 2) + '%，建立 ' + fmt(r.settleUs, 2) + ' µs',
      scopeCaptureText(r), '诊断　' + r.diagnosis, '复测　' + r.retest,
      ...(!i && rows[1] ? [scopeComparison(r, rows[1])] : []),
    ])),
  ].join('\n');
  return { practiced, measured, passed, pending, summary, report };
}
