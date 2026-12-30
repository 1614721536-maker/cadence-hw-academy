import type { CircuitBlockId } from '../types';
import { validateBenchPlan } from './dailyStudy';

type Benchmark = {
  title:string; condition:string; input:number; point:RegExp; ref:RegExp;
  unit:'V'|'A'|'ms'|'V/V'|'LSB'; nominal:number; derivation:string; check:string;
};
const ground = /(?:\b(?:A|P|D)?GND\b|对地|本地地|参考地|地弹簧|接地)/i;
const output = /V_?OUT|输出端|输出电压|C_?OUT|输出焊盘/i;
const gs = /V_?GS|栅源|栅极|门极/i;
const source = /相对源极|源极为参考|以源极|黑笔接源极|G\s*[-−]\s*S|栅源差分|差分测.*栅源|栅极对源极/i;
const pmos = (v:number):Benchmark=>({
  title:'PMOS 导通时的 VGS',condition:v===10?'24 V 正接，稳态导通，D1 理想钳位 10 V':'24 V 输入，EN 高电平稳态导通，R1、R2 均为 100 kΩ',input:24,point:gs,ref:source,
  nominal:-v,unit:'V',derivation:v===10?'VGS = VG − VS = −VZ。':'VGS ≈ −VIN × R1 / (R1 + R2)。',
  check:'区分栅极对地电压和栅极相对源极的电压，再核对栅极驱动网络。'
});
const rc = (r:number,point:RegExp):Benchmark=>({
  title:'充电到终值 63.2% 的时间',condition:'3.3 V 阶跃，初值为零，C = 100 nF，充电等效电阻 '+r+' kΩ',
  input:3.3,point,ref:ground,unit:'ms',nominal:r*0.1,
  derivation:'τ = R × C。终值的 63.2% 约为 2.09 V，不能用 GPIO 翻转门槛代替这个时间点。',
  check:'核对起始残压、充电路径和时间游标。'
});
export const benchCases:Partial<Record<CircuitBlockId,Benchmark[]>> = {
  'buck-basic':[
    {title:'输出直流电压',condition:'12 V 输入，稳态带载 2 A，理想 CCM，占空比 27.5%',input:12,
      point:output,ref:ground,unit:'V',nominal:12*.275,derivation:'VOUT ≈ VIN × D = 12 × 0.275 V，测 COUT 输出侧对本地功率地。',
      check:'若输出偏低，先比较输入和反馈分压，再排查过载或限流。'},
    {title:'电感电流峰峰值',condition:'12 V 转 3.3 V，2 A，500 kHz，L1 = 10 µH，理想 CCM',input:12,
      point:/L1|电感电流/i,ref:/电流探头|电流钳|采样电阻|分流器/,
      unit:'A',nominal:(12-3.3)*.275/(500e3*10e-6),derivation:'ΔIL = (VIN − VOUT) × D / (f × L)，应比较同周期峰值与谷值之差。',
      check:'核对电感值、开关频率和电流量程。SW 电压不能直接当作电感电流。'},
    {title:'反馈节点直流电压',condition:'12 V 输入，闭环稳压，Rtop 45.3 kΩ，Rbot 10 kΩ',input:12,
      point:/\bFB\b|反馈节点|分压中点/i,ref:ground,unit:'V',nominal:.596,
      derivation:'稳定负反馈时 VFB ≈ VREF。输出目标为 0.596 × (1 + 45.3/10) V。',
      check:'对照输出和分压中点，区分分压错误与环路失调。'},
  ],
  'pmos-reverse':[pmos(10)],'pmos-highside-softstart':[pmos(12)],
  'ldo-basic':[{title:'LDO 输出电压',condition:'5 V 输入，0.4 A 稳态，课件 3.3 V 固定输出器件',input:5,
    point:/V_?OUT|输出端|输出电压|C3|C4/i,ref:ground,unit:'V',nominal:3.3,
    derivation:'课件压差 1.3 V，输入余量 5 − 3.3 = 1.7 V，正常稳压时应接近设定值。',check:'核对器件引脚和压差，再查负载及温升。'}],
  'adc-conditioning':[
    {title:'空载分压中点',condition:'24 V 输入，100 kΩ 与 12.1 kΩ 分压，不计采样负载',input:24,
      point:/分压中点|R1.*R2|V_?TH|R2上端/i,ref:ground,unit:'V',nominal:24*12.1/112.1,
      derivation:'VTH = 24 × 12.1 / (100 + 12.1) V。',check:'核对上下臂方向和输入负载，不能直接套用 ADC 满量程。'},
    {title:'采样窗口末建立误差',condition:'课件 ADC 采样模型，源 2.5 V，基准 3.3 V，12 位，采样 1 µs',input:2.5,
      point:/采样|ADC/i,ref:/真值|源电压|V_?SRC/i,unit:'LSB',nominal:3.074,
      derivation:'按课件双电容 ADC 模型，以窗口末保持电压与源真值的差除以 3.3 V / 4096。',check:'增加采样时间并核对源阻抗，区分分压静差和动态建立误差。'}
  ],
  'key-rc-debounce':[rc(11,/C1|按键节点|GPIO/i)],'mcu-reset-xtal':[rc(10,/复位|NRST|C_RST/i)],
  'opamp-amp-buffer':[{title:'同相低频闭环增益',condition:'5 V 供电，Rf 20 kΩ，Rg 10 kΩ，线性工作区',input:5,
    point:/增益|输出.*输入|输入.*输出/i,ref:/输入幅度|输入信号|V_?IN|输入峰峰值/i,unit:'V/V',nominal:3,
    derivation:'Av = 1 + Rf / Rg，比较同一频率下的交流幅度。',check:'检查有无削顶、反馈接反或频率过高。'}],
  'nmos-lowside':[{title:'导通末负载电流',condition:'12 V 输入，12 Ω 阻性负载，5 V 栅极驱动，50 mΩ 导通电阻',input:12,
    point:/负载电流|漏极电流|I_?D\b/i,ref:/电流探头|电流钳|分流器|采样电阻/,unit:'A',nominal:12/12.05,
    derivation:'导通末 I ≈ 12 / (12 + 0.05) A，区别于周期平均电流。',check:'核对实际 VGS、负载和采样时刻。'}],
  'hysteresis-comparator':[{title:'上扫翻转门槛',condition:'2 V 基准，3.3 V 上拉，Rref 10 kΩ，Rfb 100 kΩ，Rpull 4.7 kΩ',input:2,
    point:/同相|上扫|翻转门槛/i,ref:ground,unit:'V',nominal:2.113,
    derivation:'按课件开漏上拉网络，上扫时参考节点约 2 + (3.3 − 2) × 10 / 114.7 V。',check:'区分上扫和下扫，核对上拉与正反馈支路。'}],
  'power-sequencing':[{title:'第一段电源达标间隔',condition:'12 V 母线，课件三轨时序模型，RC 4.7 ms，PG 门槛 92%',input:12,
    point:/第二轨|Rail ?2|PG2/i,ref:/第一轨|Rail ?1|PG1/i,unit:'ms',nominal:4,
    derivation:'课件波形第二轨 7.9 ms 与第一轨 3.9 ms 的达标时刻相减。',check:'核对两轨的触发门槛，达标间隔不等同于 RC 时间常数。'}],
};

// Compare explicit operating-point values, including engineering prefixes.
// Optional quantities not specified in the exercise cannot be used to infer a pass.
function incompatibleConditions(input:string, task:Benchmark) {
  const units:Record<string,[string,number]>={
    V:['V',1],mV:['V',.001],A:['A',1],mA:['A',.001],
    'Ω':['R',1],'mΩ':['R',.001],'kΩ':['R',1000],'MΩ':['R',1e6],
    nF:['C',1],'µF':['C',1000],pF:['C',.001],'µH':['L',1],mH:['L',1000],
    ms:['t',1],'µs':['t',.001],Hz:['f',1],kHz:['f',1000],MHz:['f',1e6],
  };
  function parse(s:string) {
    const found=new Map<string,number[]>();
    for(const m of s.replace(/[uμ](?=[sFH])/g,'µ').matchAll(/(-?\d+(?:\.\d+)?)\s*(mV|V|mA|A|[mkM]?Ω|[nµp]F|[µm]H|[mµ]s|[kM]?Hz)(?![a-zA-Z])/g)){
      const [dim,scale]=units[m[2]];
      found.set(dim,[...(found.get(dim)??[]),Number(m[1])*scale]);
    }
    return found;
  }
  const reference=parse(task.condition);
  for(const [dim,values] of parse(input)){
    const ref=reference.get(dim);
    if(ref && values.some(v=>!ref.some(r=>Math.abs(v-r)<1e-8))) return true;
  }
  return false;
}

export function reviewPlan(id:CircuitBlockId, note:string, task?:Benchmark) {
  const form=validateBenchPlan(note);
  const result=(kind:'missing'|'conflict'|'unknown'|'consistent',reason:string)=>({kind,reason,form});
  const clean=note.replace(/[−－]/g,'-').replace(/μ/g,'µ').replace(/-\s+(?=\d)/g,'-');
  if (/(?:带电|上电)(?:测电阻|测阻值|用电阻档)|短接(?:电源|输出端)到地|地夹接(?:SW|开关节点)/i.test(clean.replace(/\s/g,'')))
    return result('conflict','方案包含高风险测法。停止执行，先核实测量隔离、供电状态和测量方法。');
  if (!form.ok) return result('missing',form.reason);
  if (!task || !benchCases[id]?.includes(task)) return result('unknown','自由方案的工况未固定，请结合本器件课件和原厂资料复核。');
  const probe=clean.match(/测点与参考点[：:]([^；;\n]+)/)?.[1] ?? clean.split(/预期|预计|应为|若|异常/)[0];
  if(!task.point.test(probe) || !task.ref.test(probe) ||
     (task.ref===ground && /(?:黑笔|参考点|地夹)\s*(?:接|为|放在)\s*(?:VIN|SW|VOUT)/i.test(probe)) ||
     (task.ref===source && /对地|GND|黑笔接地/i.test(probe)))
    return result('conflict','测量对象或参考点不符合「'+task.title+'」的要求。'+task.check);
  const condition=clean.split(/测点与参考点|预计|预期|应为|若|异常/)[0];
  const volts=Array.from(condition.matchAll(/(-?\d+(?:\.\d+)?)\s*V\b/gi),m=>Number(m[1]));
  if(!volts.length) return result('unknown','请在工况中写出基准题给出的输入、供电或基准电压。');
  if (volts[0]!==task.input) return result('conflict','电压条件和选定算例不一致。请核对 '+task.condition+'。');
  if(incompatibleConditions(condition,task) || (task.ref===source && /反接|关断|截止/.test(condition)))
    return result('conflict','工况参数与题设不符。请核对 '+task.condition+'。');
  if(id==='buck-basic' && task.unit==='V' && /测\s*(?:SW|开关节点)/i.test(probe))
    return result('conflict','SW 与输出、反馈是不同节点。请单独写明目标测点。');
  if(id==='buck-basic'){
    const duty=condition.match(/(?:占空比|D\b)\s*[=：:]?\s*([\d.]+)\s*(%?)/i);
    const load=condition.match(/([\d.]+)\s*(m?A)\b/i);
    const inductance=condition.match(/([\d.]+)\s*[uµ]H/i);
    const freq=condition.match(/([\d.]+)\s*(kHz|MHz|Hz)/i);
    if((duty && +duty[1] !== (duty[2]?27.5:.275)) ||
      (load && +load[1] !== (load[2].length===1?2:2000)) || /空载|断续模式|DCM/i.test(condition) ||
      (task.unit==='A' && ((inductance && +inductance[1]!==10) ||
        (freq && +freq[1]*({mhz:1e6,khz:1e3,hz:1}[freq[2].toLowerCase()]??1)!==500e3))))
      return result('conflict','占空比、负载或电感工作条件与本题不符。请按题设重算。');
  }
  const expected=clean.split(/预计|预期(?:读数)?|应为|应在/).slice(1).join(' ').split(/若|异常|否则|偏离/)[0];
  if(/[<>≤≥~～至]|[0-9]\s*(?:m?V|m?A|ms)?\s*[-–]\s*[0-9]/i.test(expected.split(/且|，|,|；/)[0]))
    return result('unknown','请先给出一个标称主读数，另用逗号补充范围。');
  if (!expected) return result('unknown','请用「预期」引出本题的主读数和单位。');
  if(task.unit==='V' && /方波|三角波|正弦波|峰峰值|交流/.test(expected.split(/且|，|,|；/)[0]))
    return result('conflict','核对直流工作点和开关波形是否混淆。'+task.check);
  const match=expected.match(/([+-]?\d+(?:\.\d+)?)\s*(V\/V|LSB|mV|µV|uV|V|mA|µA|uA|A|ms|µs|us|ns|s|Ω|Hz|W)\b/i);
  if(!match) return result('unknown','尚未识别主读数，请写明确的标称值和单位 '+task.unit+'。');
  const factor:Record<string,number>=task.unit==='ms'?{s:1000,ms:1,us:.001,'µs':.001,ns:1e-6}:
    task.unit==='A'?{a:1,ma:.001,ua:1e-6,'µa':1e-6}:task.unit==='V'?{v:1,mv:.001,uv:1e-6,'µv':1e-6}:
    {[task.unit.toLowerCase()]:1};
  const scale=match[2].startsWith('M') ? undefined : factor[match[2].toLowerCase()];
  if (!scale) return result('conflict','主读数量纲不符，应为 '+task.unit+'。');
  const value=Number(match[1])*scale;
  const delta=Math.abs(value-task.nominal)/Math.abs(task.nominal);
  const basis=task.derivation+' 课件基准约 '+Number(task.nominal.toPrecision(5))+' '+task.unit+'，偏差 '+(delta*100).toFixed(2)+'%。';
  if (delta>.020000001) return result('conflict',basis+' '+task.check);
  return result('consistent',basis+' 仅核对选定工况下的主读数、测量对象与参考点。');
}
