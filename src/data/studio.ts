export const studioTabs = [
  ['route','能力路线','按作品和复验结果安排下一步'],
  ['design','从零设计','ATE 采集板 · 需求变更与最坏情况计算'],
  ['incident','现场排障','看波形和日志，定位并验证修复效果'],
  ['board','工程验收','Cadence 原理图、OrCAD 网表与 Allegro PCB 检查报告'],
  ['msa','测量分析','金板重复性与交叉 GR&R · 误差分解'],
  ['defense','技术答辩','AI 追问 · 方案取舍、风险与复习计划'],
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
export type Rev = 'A' | 'B';
export const brief = (rev: Rev) => ({
  vin: rev === 'A' ? 12 : 15, direct: rev === 'A' ? 18 : 12,
  change: rev === 'A' ? '为测试夹具设计低压直流采集通道。给出输入网络与读数误差范围，指定如何复核。'
    : '客户把量程扩大到 15 V，并缩短 ADC 采样窗口。重新评估直接驱动的阻抗上限，说明旧版哪里不再满足要求。',
});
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
export const designText = (a:string[],rev:Rev) => {
  const g=assessDesign(a,rev);
  return ['Rev '+rev+' · '+brief(rev).vin+' V · '+(g.passed ? '客观项已通过' : g.submitted ? '需修订' : '草稿'),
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
