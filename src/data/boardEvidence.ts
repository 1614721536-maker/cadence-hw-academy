import { auditOrcadDesign, getOrcadAuditScope, getOrcadRuleStatuses, parseOrcadNetlist } from '../utils/orcadAuditor';

export const evidenceFields = [
  ['板卡代号与版本', '如 CTRL-MAIN Rev B，同板改版请只更改 Rev 后的版本号'],
  ['原理图核对', '页码、位号、引脚和预期电压。沿供电与回流路径各核一次。'],
  ['网表发现', '记录规则编号、位号、网络和风险。若无提示，写出抽查的两个端点及连接关系。'],
  ['PCB 核对', '记录报告行号、规则、层与坐标，核实未布线数及豁免项。缺失的项目写明待查。'],
  ['整改或保留依据', '写清本次改动及图纸版本，或写出保留现状的依据与剩余风险。'],
  ['复核与实测', '写出重跑结果、测点、预期与实测值。未做的验证请写明待测项和判据。'],
] as const;

export type BoardReviewStage =
  | 'draft'
  | 'submitted'
  | 'reviewed'
  | 'action_required'
  | 'remediated'
  | 'verified';

export const BOARD_STAGE_LABELS: Record<BoardReviewStage, string> = {
  draft: '草稿 · 未提交',
  submitted: '已提交设计',
  reviewed: '已完成审查',
  action_required: '存在待整改问题',
  remediated: '已完成整改',
  verified: '已通过复验',
};

export const BOARD_PIPELINE: { id: BoardReviewStage; label: string }[] = [
  { id: 'submitted', label: '已提交设计' },
  { id: 'reviewed', label: '已完成审查' },
  { id: 'action_required', label: '存在待整改问题' },
  { id: 'remediated', label: '已完成整改' },
  { id: 'verified', label: '已通过复验' },
];

export interface BoardRevisionRecord {
  revCode: string;
  timestamp: string;
  parts: number;
  nets: number;
  critical: number;
  warnings: number;
  unchecked: number;
  drcCount: number | null;
  stage: BoardReviewStage;
  fixNote: string;
}

export function inspectNetlist(files: { pstchip: string; pstxprt: string; pstxnet: string }) {
  const design = parseOrcadNetlist(files);
  const scope = getOrcadAuditScope(design);
  if (!scope.ready || scope.limitations.length) {
    throw new Error(scope.limitations.join(' ') + ' 请重新选择同一次导出的完整三件套。');
  }
  const findings = auditOrcadDesign(design);
  const rules = getOrcadRuleStatuses(design, findings);
  const critical = findings.filter(f => f.severity === 'CRITICAL').length;
  const unchecked = rules.filter(r => r.status === 'not_checked').length;
  const parts = Object.keys(design.parts).length;
  const nets = Object.keys(design.nets).length;
  // Only these counts may cross the boundary into saved progress.
  const summary = parts + ' 个器件 · ' + nets + ' 个网络 · 严重 ' + critical +
    ' · 警告 ' + (findings.length - critical) + ' · 未检查规则 ' + unchecked;
  return { summary, findings, rules };
}

export const pstNames = ['pstchip.dat', 'pstxprt.dat', 'pstxnet.dat'];

export async function readNetlist(files: File[]) {
  const list = pstNames.map(name => files.find(f => f.name.toLowerCase() === name));
  if (files.length !== 3 || list.some(f => !f)) {
    throw new Error('须一次选齐 pstchip.dat、pstxprt.dat、pstxnet.dat，不能混入重复文件或其他版本。');
  }
  const [pstchip, pstxprt, pstxnet] = await Promise.all(list.map(file => readText(file!)));
  return inspectNetlist({ pstchip, pstxprt, pstxnet });
}

async function readText(file: File) {
  if (!file.size || file.size > 10 * 1024 * 1024) throw new Error('每个文本文件须非空且不超过 10 MB。');
  const text = await file.text();
  if (!text.trim() || /[\0\uFFFD]/.test(text)) throw new Error('文本为空、含二进制数据或乱码，请另存为 UTF-8 纯文本。');
  return text;
}

export function inspectDrc(text: string) {
  // Do not infer a violation count from the number of matched lines, suppressed
  // markers, generic error counts, per-layer subtotals, or an empty report.
  const lines = text.split(/\r\n?|\n/);
  const totals = new Set<number>();
  let recognized = false;
  let hasDetail = false;
  let skipped = false;
  const excerpts: string[] = [];
  for (const [index, raw] of lines.entries()) {
    const line = raw.trim();
    if (/^(?:DRC(?: check| status)?|设计规则检查)\s*(?:[:=：-]\s*|is )?(?:disabled|skipped|not (?:run|performed)|已禁用|未运行|未执行|已跳过)[.。!！]?$/i.test(line)) skipped = true;
    if (/\bDRCs?\b|design rule check|设计规则检查|违规总数|违例总数/i.test(line)) recognized = true;
    const total = /^(?:total (?:number of )?DRC(?:s| violations?)?|DRC violations? total|(?:DRC\s*)?(?:违规|违例)总数)\s*[:=：]\s*(\d{1,8})$/i.exec(line);
    if (total) totals.add(Number(total[1]));
    if (/violation|unrouted|unconnected|spacing|clearance|waiv|error|违规|违例|未布线|间距|豁免/i.test(line)) hasDetail = true;
    if (excerpts.length < 20 && /drc|violation|unrouted|unconnected|spacing|clearance|waiv|error|违规|违例|未布线|间距|豁免/i.test(line)) {
      excerpts.push((index + 1) + '  ' + line.slice(0, 240));
    }
  }
  recognized = recognized && (hasDetail || totals.size > 0);
  const count = !skipped && totals.size === 1 ? [...totals][0] : null;
  const summary = lines.length + ' 行 · DRC 报告总数 ' + (count ?? '未知');
  return { summary, recognized, excerpts, count, text };
}

export async function readDrc(file: File) {
  if (!/\.(txt|rpt|log|drc|rep|csv)$/i.test(file.name)) throw new Error('请选择纯文本 DRC 报告。无法解析 .brd 二进制板图。');
  return inspectDrc(await readText(file));
}

export async function readDrawing(file: File) {
  if (!file.size || file.size > 30 * 1024 * 1024) throw new Error('原理图须非空且不超过 30 MB。');
  const bytes = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  const starts = (...prefix: number[]) => prefix.every((b, i) => bytes[i] === b);
  const format = starts(37, 80, 68, 70, 45) ? 'PDF'
    : starts(137, 80, 78, 71, 13, 10, 26, 10) ? 'PNG'
    : starts(255, 216, 255) ? 'JPEG' : null;
  if (!format || file.size < 32) throw new Error('请选择 Capture 导出的 PDF、PNG 或 JPEG。无法解析 .dsn 工程文件。');
  const mime = format === 'PDF' ? 'application/pdf' : 'image/' + format.toLowerCase();
  const blob = file.slice(0, file.size, mime);
  if (format === 'PDF') {
    if (!(await blob.slice(-2048).text()).includes('%%EOF')) throw new Error('PDF 尾部不完整，请从 Capture 重新导出。');
  } else if (typeof createImageBitmap === 'function') {
    try {
      const image = await createImageBitmap(blob);
      image.close();
    } catch {
      throw new Error('浏览器无法解码图片，请重新导出 PNG 或 JPEG。');
    }
  }
  return { format, blob, summary: format + ' · ' + file.size + ' 字节' };
}

export function missingNotes(a: string[]) {
  return evidenceFields.filter((_, i) => (a[i] ?? '').replace(/\s/g, '').length < (i ? 6 : 2));
}

function parseNetCounts(netSummary = '') {
  const m = /^([1-9]\d*) 个器件 · ([1-9]\d*) 个网络 · 严重 (\d+) · 警告 (\d+) · 未检查规则 (\d+)$/.exec(netSummary);
  if (!m || !m.slice(1).every(validCount) || Number(m[5]) > 14) return null;
  return {
    parts: Number(m[1]),
    nets: Number(m[2]),
    critical: Number(m[3]),
    warnings: Number(m[4]),
    unchecked: Number(m[5]),
  };
}

function parseDrcCount(drcSummary = ''): { ok: boolean; count: number | null } {
  const m = /^[1-9]\d* 行 · DRC 报告总数 (\d{1,8}|未知)$/.exec(drcSummary);
  if (!m || Number.parseInt(drcSummary, 10) > 10 * 1024 * 1024 + 1) return { ok: false, count: null };
  return { ok: true, count: m[1] === '未知' ? null : Number(m[1]) };
}

function validCount(value: string) {
  return /^(0|[1-9]\d*)$/.test(value) && Number.isSafeInteger(Number(value));
}

function validTimestamp(value: string) {
  return /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value)
    && Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value;
}

// Entries 0–5 are human annotations. Entries 6–8 are bounded aggregate
// descriptions, and entry 9 records an explicit submission timestamp.
// v51 upgrades status tracking to 5 explicit states and blocks verifiedPass
// whenever CRITICAL netlist findings or non-zero/unknown DRC totals remain.
export function evidenceStatus(a: string[]): {
  complete: boolean;
  verifiedPass: boolean;
  stage: BoardReviewStage;
  stageLabel: string;
  critical: number;
  warnings: number;
  unchecked: number;
  drcCount: number | null;
  blockers: string[];
  summary: string;
} {
  const net = parseNetCounts(a[7]);
  const drc = parseDrcCount(a[8]);
  const drawing = /^(?:PDF|PNG|JPEG) · ([1-9]\d{1,7}) 字节$/.exec(a[6]);
  const complete = a.length === 10 && a.every(v => typeof v === 'string' && v.length <= 400)
    && a[0]?.length <= 80 && !missingNotes(a).length
    && drawing !== null && Number(drawing[1]) >= 32 && Number(drawing[1]) <= 30 * 1024 * 1024
    && net !== null
    && drc.ok
    && validTimestamp(a[9]);

  if (!complete || !net) {
    return {
      complete: false,
      verifiedPass: false,
      stage: 'draft',
      stageLabel: BOARD_STAGE_LABELS.draft,
      critical: 0,
      warnings: 0,
      unchecked: 0,
      drcCount: null,
      blockers: ['尚未提交完整的同版原理图、OrCAD 网表与 Allegro DRC 报告'],
      summary: a.some(Boolean) ? '草稿 · 待提交复核记录' : '待导入原理图、网表与 PCB 报告',
    };
  }

  const blockers: string[] = [];
  if (net.critical > 0) blockers.push(`OrCAD 网表存在 ${net.critical} 项严重违规，必须整改后再复验`);
  if (drc.count === null) blockers.push('Allegro DRC 报告总数未知，须重新导出明确总数并核清为 0');
  else if (drc.count > 0) blockers.push(`Allegro DRC 存在 ${drc.count} 项未清零违例，整改后须重新导出`);

  const verifiedPass = blockers.length === 0;
  const stage: BoardReviewStage = verifiedPass ? 'verified' : 'action_required';
  const stageLabel = BOARD_STAGE_LABELS[stage];
  const summary = (verifiedPass ? '已通过复验 · ' : '存在待整改问题 · ') +
    a[7].split(' · ').slice(2).join(' · ') + ' · ' + a[8].split(' · ')[1];

  return {
    complete: true,
    verifiedPass,
    stage,
    stageLabel,
    critical: net.critical,
    warnings: net.warnings,
    unchecked: net.unchecked,
    drcCount: drc.count,
    blockers,
    summary,
  };
}

const cleanPipe = (s: string, maxLen: number) => s.replace(/[\r\n|]+/g, ' ').trim().slice(0, maxLen);

export function appendBoardHistory(history: string[], submission: string[]): string[] {
  const st = evidenceStatus(submission);
  const net = parseNetCounts(submission[7]);
  if (!st.complete || !net) return history;
  const entry = [
    cleanPipe(submission[0], 80),
    submission[9],
    String(net.parts),
    String(net.nets),
    String(net.critical),
    String(net.warnings),
    String(net.unchecked),
    st.drcCount === null ? 'unknown' : String(st.drcCount),
    st.stage,
    cleanPipe(submission[4], 120),
  ].join('|');
  // Avoid duplicating exact same timestamp
  const deduped = history.filter(item => item.split('|')[1] !== submission[9]);
  return [...deduped, entry].slice(-12);
}

export function parseBoardHistory(history: string[]): BoardRevisionRecord[] {
  const out: BoardRevisionRecord[] = [];
  for (const row of history) {
    const parts = row.split('|');
    if (parts.length !== 10 || !parts[0].trim() || !validTimestamp(parts[1])
      || !parts.slice(2, 7).every(validCount)
      || (parts[7] !== 'unknown' && !/^\d{1,8}$/.test(parts[7]))) continue;
    const pCount = Number(parts[2]);
    const nCount = Number(parts[3]);
    const crit = Number(parts[4]);
    const warn = Number(parts[5]);
    const unchk = Number(parts[6]);
    const drc = parts[7] === 'unknown' ? null : Number(parts[7]);
    if (!pCount || !nCount || unchk > 14 || !Object.prototype.hasOwnProperty.call(BOARD_STAGE_LABELS, parts[8])) continue;
    // A saved label cannot override the numeric blockers in a restored snapshot.
    const stage = parts[8] === 'verified' && (crit > 0 || drc !== 0)
      ? 'action_required' : parts[8] as BoardReviewStage;
    out.push({
      revCode: parts[0],
      timestamp: parts[1],
      parts: pCount,
      nets: nCount,
      critical: crit,
      warnings: warn,
      unchecked: unchk,
      drcCount: drc,
      stage,
      fixNote: parts[9],
    });
  }
  return out;
}

// Only strip an explicit revision suffix. Digits or letters in a board ID
// (e.g. CTRL-1 and CTRL-2) must never be interpreted as revision numbers.
// Cross-revision history intentionally uses sameBoard. Acceptance requires an
// explicit revision on both sides, including any suffix such as B1 or B.2.
export function sameBoardRevision(a: string, b: string): boolean {
  const key = (name: string) => {
    const match = /^(.+?)\s+REV[. _-]*([A-Z0-9]+(?:\.[A-Z0-9]+)*)$/.exec(name.trim().replace(/\s+/g, ' ').toUpperCase());
    return match ? match[1] + '/' + match[2] : '';
  };
  return !!key(a) && key(a) === key(b);
}

export function sameBoard(a: string, b: string) {
  const id = (code: string) => code.trim().replace(/\s+rev(?:[.\s_-]+[a-z0-9.]+|[a-z]\d*|[0-9.]+)$/i, '').trim().toUpperCase();
  return Boolean(id(a)) && id(a) === id(b);
}

export function diffBoardRevisions(prev: BoardRevisionRecord, curr: BoardRevisionRecord) {
  const deltaParts = curr.parts - prev.parts;
  const deltaNets = curr.nets - prev.nets;
  const deltaCritical = curr.critical - prev.critical;
  const deltaWarnings = curr.warnings - prev.warnings;
  const deltaDrc =
    prev.drcCount !== null && curr.drcCount !== null ? curr.drcCount - prev.drcCount : null;
  const remediated =
    sameBoard(prev.revCode, curr.revCode) && prev.timestamp < curr.timestamp &&
    prev.stage === 'action_required' && (prev.critical > 0 || prev.drcCount !== 0) &&
    curr.stage === 'verified' && curr.critical === 0 && curr.drcCount === 0;
  return {
    deltaParts,
    deltaNets,
    deltaCritical,
    deltaWarnings,
    deltaDrc,
    remediated,
  };
}

export function evidenceReport(a: string[]) {
  const st = evidenceStatus(a);
  if (!st.complete) return '';
  return [
    'Cadence 板卡复核记录 · ' + a[9],
    '当前验收状态：' + st.stageLabel + (st.blockers.length ? '（阻塞项：' + st.blockers.join('；') + '）' : '（满足零严重网表错误与零 DRC 复验条件）'),
    '本记录仅说明已核对材料。网表规则覆盖有限，DRC 仅摘录明确总数，未知项须人工复核。不能据此放行投板或上电。',
    '原理图（人工核对）  ' + a[6], '网表（离线初筛）  ' + a[7], 'PCB（报告摘录）  ' + a[8],
    ...evidenceFields.map(([label], i) => label + '\n' + a[i].trim()),
  ].join('\n\n');
}
