import { useState } from 'react';
import { CIRCUIT_BLOCKS } from '../data/circuitBlocks';
import { CORE_PART_DEEP_DIVES } from '../data/corePartDeepDive';
import { benchCases } from '../data/benchReview';
import { sweeps, matches, showNum } from '../data/sweep70';
import type { CircuitBlock, CircuitBlockId } from '../types';

// Prompts describe the physical quantity to vary without assuming a topology or a part number.
function margins(part:string){
  if(/^R\w* \/ C/.test(part))return ['用实际充放电路径的戴维南电阻核算时间常数，比较两种状态的终值。','若有效电容翻倍且等效电阻不变，到达同一相对门限的时间也翻倍。'];
  if(/^(C(?!MC|OM)|母线储能电容)/.test(part))return ['先查直流偏压、温度下的有效电容，再查耐压、ESR、纹波电流和封装。','若同一段时间净电荷变化不变，Ceff 减半会使电容项 ΔV=ΔQ/Ceff 翻倍。另算 ESR 瞬变。'];
  if(/^(R(?!L|CD)|串联阻尼)/.test(part))return ['按实际端电压与电流核对功率、耐压、容差和温漂，脉冲还需查脉宽与重复率。','若端电压固定，阻值翻倍使电流和功率减半。若支路电流固定，功率反而翻倍。指出本图更接近哪种条件。'];
  if(/^Q/.test(part))return ['先区分 MOS 与双极管。查实际驱动条件下的压降与损耗，再按脉冲时间、结温复核安全工作区。','固定电流和导通比例，MOS 导通电阻翻倍则导通损耗翻倍。双极管应使用实际 VCE 与 IC。'];
  if(/^(L\d|L_|FB1|CMC)/.test(part))return ['检查峰值、发热和频率特性。磁珠看偏置下阻抗曲线，储能电感看饱和及有效电感。','若绕组有效电流不变，直流电阻翻倍，铜损的直流电阻项翻倍。另算磁芯与高频损耗。'];
  if(/^(D|LED|TVS|BR|U_ESD)/.test(part))return ['先确定正常与故障时的极性，再逐项核对正向电流、反向电压、温度与脉冲额定条件。','分别代入手册给出的最大反向漏电和工作电流下的压降，核对高阻节点偏移与损耗。光电器件另查光照条件。'];
  return ['标出输入与输出允许范围，区分推荐条件和绝对最大额定值，注明温度、负载与数据来源。','把给定工况改到上下限，重新计算相邻节点和余量。未给限制的项目保留为未知。'];
}
export function PartQuestions({block,part}:{block:CircuitBlock;part:string}){
  const group=CORE_PART_DEEP_DIVES[block.id],d=group.parts[part];
  const names=part.split(/[, /]+/).filter(Boolean);
  const related=(s:string)=>names.some(n=>s.includes(n));
  const key=block.keyParts.find(k=>k.part.split(/[、，, /（(]+/).some(v=>v && names.includes(v)));
  const [check,shift]=margins(part);
  const items=[
    ['器件特性与位号',key ? key.part+' · '+key.value : part+' · '+block.subtitle+'。位号只表示图中对象，具体规格以原图和 BOM 为准。'],
    ['在图中的具体职责',key?.role??block.howItWorks.find(related)??block.summary],
    ['为什么需要它',block.ifWrong.find(related)??('结合这项整机约束，指出移除 '+part+' 会破坏的条件。'+block.summary)],
    ['连到哪里，参考点在哪',d.nodes],
    ['哪项电压或电流能验证它',d.verify],
    ['上电、稳态、关断的状态变化',d.states],
    ['列式、单位和设计边界',d.calc],
    ['取值依据与选型余量',check],
    ['参数增减的影响',shift],
    ['纸面推演开路与短路',d.faults],
    ['如何用相邻测点交叉复核','整电路核对顺序。'+group.check],
    ['换料后如何重新设计',d.redesign]
  ];
  return <details className="hw70 practice70"><summary>{part} · 逐件十二问</summary>
    <p>合上答案逐条口述，再展开核对。未给出的引脚或规格请标为待查，故障仅在纸上推演。</p>
    {items.map(([q,a],i)=><details key={q}><summary>{i+1}. {q}</summary><p>{a}</p></details>)}
  </details>;
}

export function SweepLab({id}:{id:CircuitBlockId}){
  const s=sweeps[id],b=benchCases[id]![0];
  const [percent,setPercent]=useState(100),[answer,setAnswer]=useState(''),[revealed,show]=useState(false);
  const [live,setLive]=useState(false);
  const value=(p:number)=>s.initial*p/100;
  const x=value(percent),y=s.calc(x);
  const valid=(p:number)=>id!=='ldo-basic'||value(p)+1.3<=5.000001;
  const samples=Array.from({length:51},(_,i)=>50+i*2).filter(valid);
  const ys=samples.map(p=>s.calc(value(p)));
  const low=Math.min(...ys),high=Math.max(...ys);
  const X=(p:number)=>25+(p-50)*3.5;
  const Y=(v:number)=>high===low?63:108-(v-low)*90/(high-low);
  const adcOver=id==='adc-conditioning'&&y>3.3;
  function change(p:number){setPercent(p);setAnswer('');show(false)}
  return <div className="hw70">
    <strong>{b.title} · 单参数推演</strong>
    <p>课件起点　{b.condition}。下方仅改变一个量，沿用其余假设。</p>
    <label>{s.label}　<b>{showNum(x)}</b>　({percent}%)
      <input type="range" min="50" max="150" value={percent} onChange={e=>change(+e.target.value)}/></label>
    <div className="row70"><button onClick={()=>change(100)}>回到原值</button>
      <button onClick={()=>change(50+(percent-50+17)%(id==='ldo-basic'?63:101))}>换一组参数</button><button aria-pressed={live} onClick={()=>{setLive(!live);show(false);setAnswer('')}}>{live?'切回独立计算':'实时看曲线'}</button></div>
    <p>{s.why}</p>
    {!valid(percent)?<p role="alert" className="alert70">已超出按 1.3 V 压差预算的稳压范围。无法保证输出，请降低设定值。</p>:<>
    {adcOver&&<p role="alert" className="alert70">超量程警示：当前空载分压 {showNum(y)} V 已超过 3.3 V ADC 轨{y>3.6?'及典型 3.6 V 绝对耐压上限':''}，实际芯片会导通片内保护二极管钳位并可能串扰相邻通道；请减小下臂或加前端限幅。</p>}
    {!live&&<div className="row70"><input aria-label="计算结果" placeholder={'填数字，单位 '+b.unit} value={answer} maxLength={30} onChange={e=>{setAnswer(e.target.value);show(false)}}/>
    <button onClick={()=>show(true)}>{answer.trim()?'校验计算':'查看推导'}</button></div>}
    {(live||revealed)&&<div className="box70" role="status">
      {answer.trim()&&<b>{matches(answer,y)?'结果吻合（教学舍入 1%）':'请复核单位、符号及代入值'}</b>}
      <p>原值 {showNum(s.calc(s.initial))} {b.unit}　→　当前 {showNum(y)} {b.unit}　差值 {showNum(y-s.calc(s.initial))} {b.unit}</p>
      <svg viewBox="0 0 400 130" role="img" aria-label="横轴为参数相对原值，纵轴为计算读数">
        <path d="M25 8V112H380" stroke="var(--muted)" fill="none"/>
        <path d="M200 8V112" stroke="var(--muted)" strokeDasharray="4 4"/>
        {id==='adc-conditioning'&&high>3.3&&low<3.3&&<><line x1="25" y1={Y(3.3)} x2="380" y2={Y(3.3)} stroke="var(--red)" strokeDasharray="4 3"/><text x="376" y={Math.max(16,Y(3.3)-4)} fill="var(--red)" textAnchor="end" fontSize="10">3.3 V 上限</text></>}
        <polyline fill="none" stroke="var(--accent)" strokeWidth="2.5" points={samples.map((p,i)=>X(p)+','+Y(ys[i])).join(' ')}/>
        <circle cx={X(percent)} cy={Y(y)} r="5" fill={adcOver?'var(--red)':'var(--amber)'}/>
        {[50,100,150].map(n=><text x={X(n)} y="127" fill="var(--text)" textAnchor="middle" fontSize="11" key={n}>{n}%</text>)}
      </svg>
      <small>参数扫描 · 纵轴 {showNum(low)} 至 {showNum(high)} {b.unit}。虚线为原值，圆点为当前值。仅用于离线计算。</small>
      <p>原题推导　{b.derivation}</p><p>复核　{b.check}</p>
    </div>}</>}
  </div>;
}
export function SweepPicker({open,initial='buck-basic'}:{initial?:CircuitBlockId;open:(id:CircuitBlockId)=>void}){
 const [id,set]=useState<CircuitBlockId>(initial);
 const block=CIRCUIT_BLOCKS.find(b=>b.id===id)!;
 return <><select aria-label="选取推演电路" value={id} onChange={e=>set(e.target.value as CircuitBlockId)}>
   {CIRCUIT_BLOCKS.map(b=><option value={b.id} key={b.id}>{b.title}</option>)}
 </select><SweepLab key={id} id={id}/>
 <details key={'formula'+id}><summary>本电路公式与边界</summary>{block.formulas.map((f,i)=><p key={i}><b>{f.name}</b><br/>{f.expr}<br/>{f.example}</p>)}</details>
 <button onClick={()=>open(id)}>查看原理图与逐件十二问</button></>
}
