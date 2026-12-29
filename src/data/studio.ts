export const studioTabs = [
  ['route','能力路线','通用高级硬件研发五阶段路线与项目总览'],
  ['wave','原理与波形','电路底层推导 · 瞬态波形 · 故障注入与示波器判读'],
  ['design','从零设计','通用模拟采集前端 · 不可行性证明、多方案权衡与最坏计算'],
  ['selection','手册选型','读 OPA376 和 MCP6001 数据手册，核算功耗、温漂与最坏输出窗口'],
  ['product','整板实战','将 0–15 V 模拟通道接入 Level 2 四层工业控制板（BOM/回流/测点）'],
  ['incident','现场排障','看示波器波形与日志，定位并复测验证硬件缺陷'],
  ['scope','示波器实测','导入示波器 CSV 阶跃波形，与理论 RC 模型对照并保存复测记录'],
  ['board','工程验收','五态评审流 · OrCAD 网表与 Allegro DRC 改版前后对比'],
  ['review','设计评审','Rev A→B 综合评审 · 成本/降额/WCCA/EMC/否决方案与放行门禁'],
  ['delivery','独立项目','需求、原理图、BOM、四层 PCB、首板调试、工程变更与试产评审交付'],
  ['defense','技术答辩','多轮连续追问 · 器件取舍、漏电边界、示波器证伪与降本重构'],
  ['profile','能力档案','8 维研发雷达 · 薄弱器件排行 · 1/3/7/15/30 天间隔复习'],
  ['msa','ATE 选修 · GR&R','选修专题 · 金板重复性与交叉 GR&R 测量系统误差分解'],
] as const;
export type StudioTab = typeof studioTabs[number][0];
export const studioTab = (id?: string): StudioTab => studioTabs.find(t => t[0] === id)?.[0] ?? 'route';
export const studioKey = (id: string) => 'studio50-' + id;
export function put(a:string[], i:number, value:string, length:number) {
  return Array.from({length}, (_, k) => k === i ? value.slice(0,400) : a[k] ?? '');
}
export function numberOf(raw = '') {
  const s = raw.trim();
  return /^(?:\d+\.?\d*|\.\d+)$/.test(s) && Number.isFinite(Number(s)) ? Number(s) : NaN;
}
export const fmt = (n:number, digits=4) => Number.isFinite(n) ? String(+n.toFixed(digits)) : '—';
export const near = (s:string, n:number, tol:number) => Math.abs(numberOf(s) - n) <= tol + 1e-9;
export const writeup = (s='') => s.trim().length >= 12 && new Set(s.trim()).size >= 6;
// Ignore formatting-only edits, preserving engineering symbols, signs and decimal points.
export const noteKey = (s='') => s.normalize('NFKC').replace(/[\s,。;、!?]+/gu, '').replace(/\.+$/u, '').toLowerCase();
export function repeatedNote(notes: string[]) {
  const keys = notes.map(noteKey).filter(Boolean);
  return new Set(keys).size !== keys.length;
}
export type Rev = 'A' | 'B';
export const brief = (rev: Rev) => ({
  vin: rev === 'A' ? 12 : 15, direct: rev === 'A' ? 18 : 12,
  change: rev === 'A' ? '为工业智能控制器设计 0–12 V 模拟采集前端。给出输入网络、最坏容差窗口与台架复核方法。'
    : '产品迭代将量程扩大到 15 V，同时缩短 MCU ADC 采样窗口使直采源阻上限收紧到 12 kΩ。先数学证明单纯调阻为何不可行，再通过多方案架构对比完成改版。',
});

export interface ArchitectureOption {
  id: 'low-r' | 'buffer' | 'ext-adc';
  name: string;
  topology: string;
  feasible: boolean;
  bomCost: string;
  quiescentCurrent: string;
  accuracy: string;
  reliability: string;
  verdict: string;
}

export const REV_B_SCHEMES: ArchitectureOption[] = [
  {
    id: 'low-r',
    name: '方案 A · 单纯缩小分压电阻（无运放直采）',
    topology: 'R1/R2 等比缩小至 R_total ≈ 65 kΩ，直接进 MCU ADC',
    feasible: false,
    bomCost: '极低（仅 2 阻 1 容）',
    quiescentCurrent: '≈ 233 µA（超 180 µA 上限！）',
    accuracy: '受 ADC 1 µA 高温漏电影响大',
    reliability: '直连 MCU 引脚，无源限流但欠压/过压余量紧',
    verdict: '标称总阻下界约为 84.18 kΩ，标称源阻下界约为 13.13 kΩ。两臂同时 +1% 时下界约为 13.26 kΩ，已超过 12 kΩ。',
  },
  {
    id: 'buffer',
    name: '方案 B · 高阻分压 + 轨到轨单位增益运放缓冲（推荐）',
    topology: '80 kΩ / 20 kΩ + 10 nF → 低失调轨到轨运放跟随 → ADC',
    feasible: true,
    bomCost: '中等（增加 1 颗 SOT23-5 运放 + 100 nF 去耦）',
    quiescentCurrent: '分压最大 151.5 µA。运放单独预算，练习目标 ≤200 µA，具体值需按供电、共模和温度重新核对',
    accuracy: '按漏电上限 0.1 µA、失调预算 ±3 mV 假设，计算窗口 2.948~3.053 V',
    reliability: '隔离 ADC 采样回冲；需核对运放输入共模、轨到轨摆幅及串联保护',
    verdict: '本题采用此方案进行单通道设计。缓冲器隔离 ADC 负载，仍需验证真实器件的驱动和建立能力。',
  },
  {
    id: 'ext-adc',
    name: '方案 C · 高阻分压 + 外置高阻 PGA/Σ-Δ ADC',
    topology: '120 kΩ / 30 kΩ + 6.8 nF → 外置高输入阻抗 I2C/SPI ADC（内置 PGA）',
    feasible: true,
    bomCost: '较高（外置精密 ADC + 独立基准源）',
    quiescentCurrent: '分压 ≈ 101 µA，ADC 间歇休眠低功耗',
    accuracy: '示例 RC 网络的标称 τ 为 163.2 µs。须另查输入负载、量程及转换器总误差',
    reliability: '接口增加数字通信线，布局布线与软件驱动复杂度上升',
    verdict: '可作为候选。须用具体器件验证采样速率、数字滤波延迟及整链路响应，不能只用 RC 建立时间判定通过。',
  },
];

// Stored in studio50-tradeoff: [rtotalMin, rthMin, infeasibleChoice, schemeChoice, rationale, 'checked'|'']
export function assessTradeoff(a: string[]) {
  const expectedTotal = 15 / (0.18 * 0.99); // 84.1751 kOhm (V / mA = kOhm)
  const kMin = 2.9 / 15; // 0.193333...
  const expectedRth = kMin * (1 - kMin) * expectedTotal; // 13.1276 kOhm
  const okTotal = near(a[0] ?? '', expectedTotal, 0.15);
  const okRth = near(a[1] ?? '', expectedRth, 0.15);
  const okInfeasible = a[2] === 'infeasible';
  const okScheme = a[3] === 'buffer' || a[3] === 'ext-adc';
  const okNote = writeup(a[4] ?? '');
  const ready = Number.isFinite(numberOf(a[0])) && Number.isFinite(numberOf(a[1])) && !!a[2] && !!a[3] && okNote;
  const submitted = ready && a[5] === 'checked';
  const checks: [string, boolean, string][] = [
    ['最小总阻值 R_total,min', okTotal, `15 V / (180 µA × 0.99) ≈ ${fmt(expectedTotal, 2)} kΩ（−1% 最坏偏差下不超耗流）。`],
    ['标称源阻理论下限 R_th,min', okRth, `k_min = 2.90/15 ≈ 0.1933，k(1−k)·R_total,min ≈ ${fmt(expectedRth, 2)} kΩ（+1% 时下界约为 ${fmt(expectedRth * 1.01, 2)} kΩ > 12 kΩ）。`],
    ['可行性工程判定', okInfeasible, '必须明确证明“纯调阻直采在数学上不可行”，而非盲目试阻值。'],
    ['架构重选', okScheme, '改变架构（加单位增益缓冲或高阻外置 ADC）才能解除源阻与耗流冲突。'],
  ];
  return {
    expectedTotal,
    expectedRth,
    ready,
    submitted,
    passed: submitted && checks.every(c => c[1]),
    checks,
  };
}
export const pins = ['R1.1','R1.2','R2.1','R2.2','C1.1','C1.2'];
export const nodes = ['VIN','SENSE','GND'];
export const designFields = ['满量程输出下界 / V','满量程输出上界 / V','最大空载分压电流 / µA','最慢 t90 / µs'];
export const limits = [0.002,0.002,0.2,0.5];
export function assessDesign(a:string[], rev:Rev) {
  const {vin,direct} = brief(rev);
  const buffer = a[0] === 'buffer';
  const [rt,rb,c] = a.slice(1,4).map(numberOf);
  const parts = [rt,rb].every(v => v >= 1 && v <= 220) && c >= 1 && c <= 100;
  const pair = (i:number,l:string,r:string) => (a[i] === l && a[i+1] === r) || (a[i] === r && a[i+1] === l);
  const wires = [pair(4,'VIN','SENSE'),pair(6,'SENSE','GND'),pair(8,'SENSE','GND')];
  const rth = rt*rb/(rt+rb), rmax = rth*1.01;
  const shift = (rmax*(buffer ? 0.1 : 1) + (buffer ? 3 : 0))/1000;
  const low = vin*rb*.99/(rt*1.01+rb*.99)-shift;
  const high = vin*rb*1.01/(rt*.99+rb*1.01)+shift;
  const current = 1000*vin/((rt+rb)*.99);
  const tau = rth*c, t90 = Math.log(10)*rmax*c*1.1;
  const results = [low, high, current, t90];
  const zLimit = buffer ? 80 : direct;
  const checks: [string,boolean,string][] = [
    ['器件与接口',parts && ['direct','buffer'].includes(a[0]), 'R1、R2 各 1～220 kΩ，C1 为 1～100 nF，选择一种输入级。'],
    ['R1 供电路径', wires[0], '由 VIN 经过上臂到 SENSE。'],
    ['R2 回流路径', wires[1], '下臂必须让 SENSE 具有到地的直流通路。'],
    ['C1 滤波路径', wires[2], '无极性电容跨在 SENSE 与地之间，不能串断直流路径。'],
    ['输出窗口',low >= 2.90-1e-9 && high <= 3.10+1e-9,'保守边界 ' + fmt(low) + '～' + fmt(high) + ' V。电阻比与输入误差都应纳入。'],
    ['分压耗流',current <= 180+1e-9,'空载电流上界 ' + fmt(current) + ' µA，按两臂同时取负偏差计算。'],
    ['采样负载',rmax <= zLimit+1e-9,'最大等效源阻抗 ' + fmt(rmax) + ' kΩ，当前输入级限值 ' + zLimit + ' kΩ。'],
    ['滤波与建立',tau >= 120-1e-9 && t90 <= 460+1e-9,'标称 τ 为 ' + fmt(tau) + ' µs。最慢 t90 为 ' + fmt(t90) + ' µs。'],
    ...results.map((v,i): [string,boolean,string] =>
      [designFields[i],near(a[10+i],v,limits[i]), '填写 ' + (a[10+i] || '—') + '，参考 ' + fmt(v) + '。']),
  ];
  const ready = parts && !!a[0] && pins.every((_,i) => nodes.includes(a[i+4])) &&
    designFields.every((_,i) => Number.isFinite(numberOf(a[10+i]))) && writeup(a[14]) && writeup(a[15]);
  const submitted = ready && a[16] === 'reviewed';
  return {ready, submitted, passed:submitted && checks.every(c=>c[1]), checks, results, rmax,tau,low,high, current,t90,buffer,rt,rb,c};
}
export function editDesign(a:string[],i:number,value:string) {
  return put(put(a,i,value,17),16,'',17);
}
export const designText = (a:string[],rev:Rev,tradeoff:string[] = []) => {
  const g=assessDesign(a,rev);
  const proof = assessTradeoff(tradeoff);
  const scheme = REV_B_SCHEMES.find(s => s.id === tradeoff[3]);
  return ['Rev '+rev+' · '+brief(rev).vin+' V · '+(g.passed ? '客观项已通过' : g.submitted ? '需修订' : '草稿'),
    ...(rev === 'B' && tradeoff.length ? [
      '直采可行性证明　' + (proof.passed ? '客观项已通过' : proof.submitted ? '需修订' : '草稿'),
      '总阻下界 / 标称源阻下界　' + (tradeoff[0] || '—') + ' / ' + (tradeoff[1] || '—') + ' kΩ',
      '直采判定　' + (tradeoff[2] === 'infeasible' ? '无解' : tradeoff[2] === 'feasible' ? '可行' : '未选'),
      '候选架构　' + (scheme?.name ?? '未选') + '　' + (tradeoff[4] || '未填'),
    ] : []),
    '输入级 '+(g.buffer?'缓冲':a[0]==='direct'?'直采':'未选')+'，R1 / R2 = '+(a[1]||'—')+' / '+(a[2]||'—')+' kΩ，C1 = '+(a[3]||'—')+' nF',
    pins.map((p,i)=>p+' → '+(a[i+4]||'—')).join('，'),
    ...designFields.map((label,i)=>label+'　'+(a[10+i]||'—')),
    '决策说明　'+(a[14]||'未填'),'复测计划　'+(a[15]||'未填'),
    ...(g.submitted ? g.checks.map(([name,ok,why])=>(ok?'✓ ':'× ')+name+'　'+why):[])].join('\n');
};
export function downloadRecord(title:string,body:string) {
  const url=URL.createObjectURL(new Blob(['\uFEFF'+body],{type:'text/plain;charset=utf-8'}));
  const link=document.createElement('a');
  link.href=url; link.download=title+'.txt';document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1500);
}
