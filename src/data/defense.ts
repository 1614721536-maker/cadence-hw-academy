import { assessDesign, near, put, writeup } from './studio';

export const defenseLabels = ['量程变更','输入负载','动态响应','量产放行'];
export const prompts = [
  '输入越限时，哪一级可能先失去线性？给出复核路径与替代方案。',
  '输入漏电如何转化成电压误差？如果更换器件，哪些指标要重新核对？',
  '响应变慢时，怎样区分输入滤波和 ADC 采样不足？给出测点和对照试验。',
  '只有金板重复性结果，能否批准放行？说明还缺什么证据，下一步怎样做。'
];
export const defenseKey = (b:string[]) => assessDesign(b,'B').passed ?
  'B/'+[b[0],b[1],b[2],b[3]].join('/') : 'demo';

export function defenseRound(b:string[],answers:string[],i:number) {
  const key=defenseKey(b);
  const actual=key!=='demo';
  const input=actual ? b : ['buffer','80','20','10'];
  const rt=Number(input[1]), rb=Number(input[2]), c=Number(input[3]);
  const rth=rt*rb/(rt+rb);
  const start=i*7;
  const fresh=answers[start]!==key;
  const a=fresh ? [] : answers.slice(start,start+7);
  const attempt=Number(a[1])===1?1:0;
  const vin=attempt?18:16;
  const leak=attempt ? 0.7 : 0.5;
  const factor=attempt?1.5:2;
  const sd=attempt ? 0.8 : 0.4;
  const questions=[
    {text:'纸面推演，输入升到 '+vin+' V，忽略容差和输入误差。求 SENSE 标称电压。',unit:'V',expected:vin*rb/(rt+rb),
      reason:'按新输入乘下臂占比。比较采样窗口、器件允许输入与供电，不能仅靠软件缩放避免模拟过压。',hint:'画出从 VIN 到 GND 的直流路径，先求分压比。'},
    {text:'替代输入级的漏电上限为 '+leak+' µA。按标称阻值算漏电引起的最大电压偏移幅度，忽略失调。',unit:'mV',expected:leak*rth,
      reason:'两臂并联值乘漏电幅度。降低阻值可减小这项误差，但增加静态电流。还要查温度角点和输入失调。',hint:'求源阻抗时将理想电压源置零，再核对电流与电阻的单位。'},
    {text:'C1 换成原标称值的 '+factor+' 倍。按理想一阶模型求新标称时间常数。',unit:'µs',expected:factor*rth*c,
      reason:'时间常数等于等效源阻抗乘容量。对照阶跃下 SENSE 和采样结果，再改变采样窗口，区分前端延迟和 ADC 建立不足。',hint:'先看电容两端的等效电阻。时间常数与到达 90% 的时刻不同。'},
    {text:'同一操作员在同一工位测一块金板，标准差 '+sd+' mV。规格为 ±20 mV，6 倍标准差占公差全宽的百分比是多少？',unit:'%',expected:6*sd/40*100,
      reason:'用 6 倍标准差除以 40 mV 再乘 100。短期重复性无法覆盖再现性与偏倚，应安排多样件跨人员交叉试验。',hint:'先确认分母是上下限的差，区分单板重复性与整个测量系统的能力。'},
  ];
  const q=questions[i];
  const header=(actual?'采用你的 B 版':'采用示例方案')+' · '+(input[0]==='buffer'?'缓冲':'直采')+' · R1 '+rt+' kΩ / R2 '+rb+' kΩ / C1 '+c+' nF';
  const ready=writeup(a[3]) && /^\d+(?:\.\d+)?$/.test(a[2]?.trim()??'');
  const submitted=ready && a[4]==='review';
  const passed=submitted && near(a[2],q.expected,.01) && a[5]==='confirmed';
  const issue=!passed && (submitted || a[6]==='repeat');
  const update=(patch:Record<number,string>)=>{
    const next=put(answers,start,key,28);
    const fields=[key,String(attempt),a[2]??'',a[3]??'',a[4]??'',a[5]??'',a[6]??''];
    Object.assign(fields,patch);
    next.splice(start,7,...fields);
    return next;
  };
  return {q, header,ready, submitted,passed,issue, actual, value:a[2]??'', text:a[3]??'',
    math:near(a[2],q.expected,.01),update,
    retry:()=>update({1:String(1-attempt),2:'',3:'',4:'',5:'',6:'repeat'}),
    prompt:[header,q.text,prompts[i],'我的计算　'+(a[2]||'未填')+' '+q.unit,'我的解释　'+(a[3]||'未填'),
      '请扮演技术评审。先核对我的计算和理由，指出最关键的证据缺口，再追问一个新工况。等我回答，不要代答。'].join('\n'),
  };
}
