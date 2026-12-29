import type { ProductSpec } from './productSpec';
import { fmt, near, noteKey, numberOf, put, writeup, type StudioTab } from './studio';

export interface DeliveryEvidence {
  spec: ProductSpec;
  baseline: boolean;
  baselineKey?: string;
  selection: boolean;
  product: boolean;
  verified: boolean;
  fault: boolean;
  measured: boolean;
  review: boolean;
  boardDate: string;
  measureDate: string;
  reviewDate: string;
}

type Phase = {
  title: string;
  task: string;
  fields: [string,string];
  links: [StudioTab,string,boolean,('A'|'B')?][];
};
export function projectPhases(e: DeliveryEvidence): Phase[] {
  return [
    { title:'需求与方案', task:'为小批量工业控制器增加一路电压采集。列出量程、误差窗口、允许电流和响应时间。说明 12 V 到 15 V 的变更为什么需要重新考虑源阻。',
      fields:['需求编号、使用场景与验收数值','保留和否决的架构各一个，写明取舍'],
      links:[['design','Rev A 基线',e.baseline,'A'],['design','Rev B 设计与证明',e.spec.ready,'B']] },
    { title:'原理图与选型', task:'在 OrCAD 独立画出端子、保护、分压、跟随器、隔离与 ADC 输入。给出运放主料与候选料的完整型号，查验供电、脚序、失调、输出摆幅、交期和成本。',
      fields:['图纸页码、网络名与一个易错引脚的连接依据','主料 / 备料、预算差值和替换前必测条件'],
      links:[['selection','运放核算与全温预算',e.selection],['product','整板核对',e.product]] },
    { title:'四层 PCB 与制板', task:'在 Allegro 标注 L2 回流、模拟区与开关区边界、TVS 回流和 R_ISO 两侧探测位置。逐一核对封装、首脚、未布线和豁免项。工程验收中导入同版图纸、网表与 DRC。',
      fields:['布局截图编号、回流路径和风险点','制造包版本、封装复核和 DRC 例外处理'],
      links:[['board','同版 Cadence 复验',e.verified]] },
    { title:'首板与故障定位', task:'先在盲测中找出能区分两个假设的读数。对自己的板，记录首件编号、供电与测试条件、TP_SENSE 和 ADC 端实际结果。将原始 CSV 与复测结论对应起来。',
      fields:['样板编号、仪器设置和关键读数','两个故障假设、区分手段和复测证据编号'],
      links:[['product','故障盲测',e.fault],['scope','同版实测波形',e.measured]] },
    { title:'工程变更验证', task:'客户要求在保留滤波下限的同时，把最慢 t90 从 460 µs 缩到 380 µs。只能调整 C1。先核算可行区间，再给出对噪声和 ADC 触发时刻的影响。此处为设计演练，不覆盖正在验收的板卡。',
      fields:['ECO 编号、旧值与新值、对带宽和噪声的影响','变更后拟重测的测点、触发方式与判据'],
      links:[['design','Rev B 元件基线',e.spec.ready,'B']] },
    { title:'试产评审', task:'汇总样板问题、整改版本、验证条件与结果。提交试产抽检项目和失败时的隔离措施，列出还需人工确认的原始证据。仅将站内核对结果作为学习档案。',
      fields:['样板问题单、整改版本和复验依据','抽检项目、停止条件、负责人和原始文件索引'],
      links:[['review','本轮设计评审',e.review]] },
  ];
}

// R in kΩ and C in nF. At 25 °C use the same 1% R and 10% C design guardband as Rev B.
export function ecoCheck(spec: ProductSpec, raw: string[]) {
  const rth = spec.r1 * spec.r2 / (spec.r1 + spec.r2);
  const min = 120 / rth, max = 380 / (Math.log(10) * 1.01 * 1.1 * rth);
  const c = numberOf(raw[14]);
  const tau = rth * c, t90 = Math.log(10) * tau * 1.01 * 1.1;
  const feasible = c >= 1 && c <= 100 && c >= min - 1e-9 && c <= max + 1e-9;
  const answers = [
    { label:'最小 C1 / nF', result:min, ok:near(raw[12], min, .005) },
    { label:'最大 C1 / nF', result:max, ok:near(raw[13], max, .005) },
    { label:'试选 C1 / nF', result:c, ok:feasible },
    { label:'标称 τ / µs', result:tau, ok:near(raw[15], tau, .05) },
    { label:'最慢 t90 / µs', result:t90, ok:near(raw[16], t90, .05) },
  ];
  const submitted = raw[17] === spec.key;
  return { submitted, answers, min, max, tau, t90, feasible, passed:submitted && answers.every(a=>a.ok) };
}

// 0..11 text drafts, 12..17 ECO exercise, 18..23 stage confirmations, 24..26 timestamps, 27 baseline.
export function deliveryState(raw: string[], e: DeliveryEvidence) {
  const eco = ecoCheck(e.spec, raw);
  const baseline = e.baselineKey ?? '';
  const dates = [e.boardDate, e.measureDate, e.reviewDate];
  const dateSlot = (i: number) => i === 2 ? 24 : i === 3 ? 25 : i === 5 ? 26 : -1;
  const edit = (slot: number, value: string) => {
    const next = put(raw,slot,value,28);
    const affected = slot < 12 ? Math.floor(slot / 2) : 4;
    if (slot >= 12) next[17] = '';
    for (let i=affected;i<6;i++) next[18+i]='';
    return next;
  };
  const noteKeys = raw.slice(0,12).map(noteKey);
  let upstream = true;
  const phases = projectPhases(e).map((p,i) => {
    const inputs = p.fields.map((_,n)=>raw[i*2+n] ?? '');
    const duplicate = inputs.map(noteKey).some(key => key && noteKeys.indexOf(key) !== noteKeys.lastIndexOf(key));
    const textOK = !duplicate && inputs.every(writeup);
    const evidenceOK = p.links.every(l => l[2]) && (i!==4 || eco.passed);
    const d = dateSlot(i);
    const date = dates[d-24];
    const ready = upstream && textOK && evidenceOK && e.spec.ready && (d<0 || !!date);
    const confirmed = ready && raw[18+i] === e.spec.key && (d<0 || raw[d]===date)
      && (i !== 0 || (raw[27] ?? '') === baseline);
    const reason = confirmed ? '已归档' : duplicate ? '与其他交付说明重复，请分项写明依据' : !upstream ? '先复核前一阶段' : !evidenceOK ? '补齐关联练习与证据'
      : !textOK ? '分别填写两项独立说明' : raw[18+i] ? '版本或证据已变更，请复核' : '待本人确认';
    upstream = confirmed;
    const confirm = () => {
      if (!ready) return raw;
      const next = put(raw,18+i,e.spec.key,28);
      if (i===0) next[27]=baseline;
      if (d>=0) next[d]=date;
      for (let n=i+1;n<6;n++) next[18+n]='';
      return next;
    };
    return {...p,inputs,ready,confirmed,reason,confirm};
  });
  const count = phases.filter(p=>p.confirmed).length;
  const report = [
    '工业控制板独立项目 · '+(e.spec.ready ? e.spec.board : '参考设计，等待个人方案')+' · 已归档 '+count+'/6',
    '最终依据为同版原始文件与人工复核。本记录只汇总学习过程。',
    'Rev A 基线　'+(baseline || '未核对'),
    '设计标识　'+e.spec.key,
    '工程验收 / 示波器 / 评审记录时间　'+dates.map(d=>d||'待提交').join(' / '),
    ...phases.flatMap((p,i)=>[
      '\n'+(i+1)+'　'+p.title+' · '+p.reason,
      ...p.links.map(l=>l[1]+'　'+(l[2]?'通过':'待补')),
      ...p.fields.map((label,n)=>label+'　'+(p.inputs[n]||'—')),
      ...(i===4 ? ['变更核算　'+(eco.passed?'通过':'待复核'),...eco.answers.map((q,n)=>q.label+'　'+(raw[12+n]||'—')),
        ...(eco.submitted?['理论可行区间 '+fmt(eco.min,3)+' 至 '+fmt(eco.max,3)+' nF']:[])] : []),
    ]),
  ].join('\n');
  return { phases, count, complete: count===6, report, edit, eco, submitEco:()=>put(edit(17,''),17,e.spec.key,28) };
}
