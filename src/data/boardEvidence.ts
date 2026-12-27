import { auditOrcadDesign, getOrcadAuditScope, getOrcadRuleStatuses, parseOrcadNetlist } from '../utils/orcadAuditor';

export const evidenceFields = [
  ['板卡代号与版本', '如 ATE-IO Rev B，使用脱敏代号'],
  ['原理图核对', '页码、位号、引脚和预期电压。沿供电与回流路径各核一次。'],
  ['网表发现', '记录规则编号、位号、网络和风险。若无提示，写出抽查的两个端点及连接关系。'],
  ['PCB 核对', '记录报告行号、规则、层与坐标，核实未布线数及豁免项。缺失的项目写明待查。'],
  ['整改或保留依据', '写清本次改动及图纸版本，或写出保留现状的依据与剩余风险。'],
  ['复核与实测', '写出重跑结果、测点、预期与实测值。未做的验证请写明待测项和判据。'],
] as const;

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
  const excerpts: string[] = [];
  for (const [index, raw] of lines.entries()) {
    const line = raw.trim();
    if (/\bDRCs?\b|design rule check|设计规则检查|违规总数|违例总数/i.test(line)) recognized = true;
    const total = /^(?:total (?:number of )?DRC(?:s| violations?)?|DRC violations? total|(?:DRC\s*)?(?:违规|违例)总数)\s*[:=：]\s*(\d{1,8})$/i.exec(line);
    if (total) totals.add(Number(total[1]));
    if (/violation|unrouted|unconnected|spacing|clearance|waiv|error|违规|违例|未布线|间距|豁免/i.test(line)) hasDetail = true;
    if (excerpts.length < 20 && /drc|violation|unrouted|unconnected|spacing|clearance|waiv|error|违规|违例|未布线|间距|豁免/i.test(line)) {
      excerpts.push((index + 1) + '  ' + line.slice(0, 240));
    }
  }
  recognized = recognized && (hasDetail || totals.size > 0);
  const count = totals.size === 1 ? [...totals][0] : null;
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

// Entries 0–5 are human annotations. Entries 6–8 are bounded aggregate
// descriptions, and entry 9 records an explicit submission, never an approval.
export function evidenceStatus(a: string[]): { complete: boolean; summary: string } {
  const complete = a.length === 10 && a.every(v => typeof v === 'string' && v.length <= 400)
    && !missingNotes(a).length
    && /^(PDF|PNG|JPEG) · [1-9]\d{1,7} 字节$/.test(a[6])
    && /^[1-9]\d* 个器件 · [1-9]\d* 个网络 · 严重 \d+ · 警告 \d+ · 未检查规则 \d+$/.test(a[7])
    && /^[1-9]\d* 行 · DRC 报告总数 (?:\d{1,8}|未知)$/.test(a[8])
    && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(a[9]) && Number.isFinite(Date.parse(a[9]));
  const summary = complete ? '已留档 · ' + a[7].split(' · ').slice(2).join(' · ') + ' · ' + a[8].split(' · ')[1]
    : a.some(Boolean) ? '草稿 · 待提交复核记录' : '待导入原理图、网表与 PCB 报告';
  return { complete, summary };
}

export function evidenceReport(a: string[]) {
  if (!evidenceStatus(a).complete) return '';
  return [
    'Cadence 板卡复核记录 · ' + a[9],
    '本记录仅说明已核对材料。网表规则覆盖有限，DRC 仅摘录明确总数，未知项须人工复核。不能据此放行投板或上电。',
    '原理图（人工核对）  ' + a[6], '网表（离线初筛）  ' + a[7], 'PCB（报告摘录）  ' + a[8],
    ...evidenceFields.map(([label], i) => label + '\n' + a[i].trim()),
  ].join('\n\n');
}
