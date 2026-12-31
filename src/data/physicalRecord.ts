import { decimalDifference } from './measurementCsv';
import { todayDay } from './masteryProfile';
import { physicalKey, type PhysicalCase } from './physicalCases';

// Append fields only. One short row per item keeps progress JSON portable.
// No file content or tutor credentials belong here.
export const fieldNames = {
  board:'板号与版本', date:'初测日期', condition:'实际工况', point:'测点与参考端', method:'仪器与方法',
  spec:'限值依据与版本', unit:'单位', low:'下限', high:'上限', margin:'测量不确定度 ±',
  source:'初测文件与定位', min:'初测最小值', max:'初测最大值',
  action:'初测分析与整改', again:'复测日期', second:'复测文件与定位', min2:'复测最小值', max2:'复测最大值',
  finding:'复测分析与遗留风险', reviewer:'复核人', firstProof:'证据一', secondProof:'证据二',
  report:'实物报告编号与页码', mode:'记录方式', decision:'初测报告结论', decision2:'复测报告结论',
  review:'复核时间',
};
export type Field = keyof typeof fieldNames;
export type PhysicalRecord = Record<Field,string>;
export const fields = Object.keys(fieldNames) as Field[];
export function readPhysical(row: string[] = []): PhysicalRecord {
  return Object.fromEntries(fields.map((k,i) => [k, typeof row[i] === 'string' ? row[i] : ''])) as PhysicalRecord;
}
export function changePhysical(record: PhysicalRecord, patch: Partial<PhysicalRecord>): string[] {
  const next = {...record, review:'', ...patch};
  return fields.map(k => next[k].slice(0,400));
}
export const statuses = {
  empty:'待实测', partial:'待补证据', issue:'超限或未通过', uncertain:'边界待定', ready:'待复核', reviewed:'人工已复核',
};
type Status = keyof typeof statuses;
type Check = {status: Status; note: string; initial?: string};
const numeric = (x: string) => /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(x.trim()) &&
  Number.isFinite(Number(x)) && (Number(x) !== 0 || !/[1-9]/.test(x.split(/e/i)[0])) ? Number(x) : NaN;
function validDate(day: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day > todayDay()) return false;
  const parsed = new Date(day+'T00:00:00Z');
  return Number.isFinite(+parsed) && parsed.toISOString().startsWith(day);
}
function range(min:string, max:string, lo:number, hi:number, margin:number) {
  const a=numeric(min), b=numeric(max);
  if (!Number.isFinite(a) || !Number.isFinite(b) || a>b) return '';
  if (a<lo || b>hi) return 'fail';
  if (margin > 0 && ((Number.isFinite(lo) && decimalDifference(a,lo)<margin) ||
    (Number.isFinite(hi) && decimalDifference(hi,b)<margin))) return 'border';
  return 'pass';
}
export function checkPhysical(c: PhysicalCase, r: PhysicalRecord): Check {
  const missing = (note: string): Check => ({status:'partial',note});
  if (!fields.some(k=>r[k].trim())) return {status:'empty', note:'尚未录入实物证据。'};
  const report = r.mode === 'report';
  if (r.mode && !report && r.mode !== 'numeric') return missing('请确认记录方式。');
  if (fields.some(k=>/CADENCE-HW-ACADEMY-SYNTHETIC/i.test(r[k]))) return missing('教学样例不能用作实物证据。');
  let a:string, b:string;
  if (report) {
    const decision = (s:string) => ['pass','fail','border'].includes(s) ? s : '';
    a=decision(r.decision); b=decision(r.decision2);
  } else {
    const lo=r.low.trim()?numeric(r.low):-Infinity, hi=r.high.trim()?numeric(r.high):Infinity;
    const margin=r.margin.trim()?numeric(r.margin):0;
    if ((!r.low.trim() && !r.high.trim()) || !(lo<=hi) || !(margin>=0) || !r.unit.trim())
      return missing('请按实物规格填单位和至少一侧有效限值。不确定度须为非负数。');
    a=range(r.min,r.max,lo,hi,margin); b=range(r.min2,r.max2,lo,hi,margin);
  }
  const initial = a==='fail'?'初测未通过':a==='border'?'初测触及不确定区':a==='pass'?'初测在限内':'初测未完成';
  if (b==='fail'||(a==='fail'&&!b)) return {status:'issue',initial,note:b==='fail'?'复测仍未通过，请保留证据并继续整改。':'保留初测异常，记录原因及改动后按同工况复测。'};
  if (b==='border'||(a==='border'&&!b)) return {status:'uncertain',initial,note:'不确定度区间跨限或报告未定，暂不能判定符合。'};
  if (!a || !b) return {...missing(report?'初测和独立复测均须有明确结论。':'请填两次实测范围，最小值不能大于最大值。单次读数两端填相同值。'),initial};
  const required:Field[]=['board','condition','point','method','spec','source','second','action','finding','reviewer'];
  if (report || c.reportOnly) required.push('report');
  if (c.evidence) required.push('firstProof','secondProof');
  const left=required.filter(k=>!r[k].trim());
  if(left.length) return {...missing('还缺'+left.map(k=>fieldNames[k]).join('、')+'。'),initial};
  if (!validDate(r.date)||!validDate(r.again)||r.date>r.again) return missing('日期必须真实有效，初测不得晚于复测，不能填未来日期。');
  if (r.source.trim()===r.second.trim()) return missing('两次证据需可区分。同一报告请标出不同页码、通道或采集时间。');
  if (c.evidence && r.firstProof.trim()===r.secondProof.trim()) return missing('请分别记录两条独立证据。');
  const time = new Date(r.review);
  if (Number.isFinite(+time) && time.toISOString()===r.review && +time<=Date.now() && todayDay(time)>=r.again) {
    return {status:'reviewed',initial,note:'已登记人工复核。原始记录的真实性及整板结论由复核人负责。'};
  }
  return {status:'ready',initial,note:'核对原始文件、仪表误差、实际工况与全部判据后，由复核人确认。'};
}

// Only export whitelisted measurement fields. Protect formula-like text when
// opening the file with a spreadsheet, while retaining signed numerical values.
const cell = (value:string) => {
  const s=value.replace(/[\u0000-\u001f]+/g,' ');
  const protect=/^[\s\uFEFF]*[=+\-@＝＋－＠]/.test(s) && !Number.isFinite(numeric(s));
  return '"' + (protect?"'":'') + s.replace(/"/g,'""') + '"';
};
export function physicalCsv(cases:PhysicalCase[], records:Record<string,string[]>) {
  const rows = [['编号','分类','项目','课程对照（不能当作实测）','证据要求','复核状态','初测判定',...fields.map(k=>fieldNames[k])]];
  for(const c of cases){
    const r=readPhysical(records[physicalKey(c.id)]), check=checkPhysical(c,r);
    rows.push([c.id,c.group,c.title,c.focus,c.reportOnly?'仅据实物报告':'实物记录或报告',statuses[check.status],check.initial||'',...fields.map(k=>r[k])]);
  }
  return '\uFEFF'+rows.map(row=>row.map(cell).join(',')).join('\r\n');
}
