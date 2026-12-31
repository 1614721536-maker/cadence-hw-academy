import { useState } from 'react';
import { CIRCUIT_BLOCKS } from '../data/circuitBlocks';
import { CORE_PART_DEEP_DIVES } from '../data/corePartDeepDive';
import { benchCases } from '../data/benchReview';
import { simulationsForCircuit } from '../data/simulations';
import { sweeps, matches, showNum } from '../data/sweep70';
import type { CircuitBlock, CircuitBlockId } from '../types';

// Concise datasheet-level checklists appended AFTER part-specific circuit derivations.
function margins(part:string){
  if(/^R\w* \/ C/.test(part))return ['用实际充放电路径的戴维南电阻核算时间常数，比较两种状态的终值。','若有效电容翻倍且等效电阻不变，到达同一相对门限的时间也翻倍。'];
  if(/^(C(?!MC|OM)|母线储能电容)/.test(part))return ['核对直流偏压、温度下的有效电容 Ceff、耐压降额、ESR 与纹波电流。','净电荷变化不变时，Ceff 减半会使电容压降项 ΔV=ΔQ/Ceff 翻倍，再叠加 ESR 阶跃。'];
  if(/^(R(?!L|CD)|串联阻尼)/.test(part))return ['核对实际端电压/电流下的功率降额、耐压、精度容差与脉冲耐量。','端电压固定时阻值翻倍电流与功率减半；支路电流固定时阻值翻倍功率反而翻倍。'];
  if(/^Q/.test(part))return ['区分 MOS 与三极管：核对实际 VGS 下的 RDS(on) 或 VCE(sat)、高温损耗与脉冲 SOA。','恒定电流与占空比下 RDS(on) 翻倍则导通损耗翻倍；同时复核开关交叠损耗。'];
  if(/^(L\d|L_|FB1|CMC)/.test(part))return ['核对峰值饱和电流 Isat、温升电流 Irms、直流偏置衰减及工作频段阻抗。','有效电流不变时 DCR 翻倍则铜损翻倍，同时复核感量变化对纹波和环路极点的影响。'];
  if(/^(D|LED|TVS|BR|U_ESD)/.test(part))return ['核对正常与故障态极性、正向电流/压降、反向耐压、高温漏电流与浪涌脉冲额定。','高温反向漏流上升可能拉偏高阻节点，大电流下正向压降决定器件热耗。'];
  return ['区分手册推荐工作范围与绝对最大额定值，注明温度、负载与条件边界。','将输入、负载和器件容差推到最坏角落复算相邻节点余量。'];
}

function extractDirectionalClauses(texts: string[]): string {
  const hits: string[] = [];
  for (const text of texts) {
    for (const seg of text.split(/[；。]/)) {
      const s = seg.trim();
      if (!s) continue;
      if (/(偏大|偏小|过大|过小|增大|减小|改[为成]|翻倍|减半|升至|降至|提高|降低|加倍|缩小|失容|温漂|饱和|漏电|宽输入|大电流|高阻|低阻|欠流|超[出过])/.test(s)) {
        if (!hits.includes(s)) hits.push(s);
      }
    }
  }
  return hits.slice(0, 2).join('；');
}

export function PartQuestions({block,part}:{block:CircuitBlock;part:string}){
  const group=CORE_PART_DEEP_DIVES[block.id],d=group.parts[part];
  const names=part.split(/[, /]+/).filter(Boolean);
  const related=(s:string)=>names.some(n=>s.includes(n));
  const key=block.keyParts.find(k=>k.part.split(/[、，, /（(]+/).some(v=>v && names.includes(v)));
  const [check,shift]=margins(part);
  const specificIfWrong=block.ifWrong.find(related);
  const partReason=specificIfWrong
    ? `${specificIfWrong} 具体失效链：${d.faults}`
    : `移除或失效后果：${d.faults}`;
  const partMargin=`本器件规格与核算：${key ? `${key.part}（${key.value}）— ` : ''}${d.calc}。选型核对项：${check}`;
  const directional=extractDirectionalClauses([d.calc, d.faults, d.redesign]);
  const sweepHint=sweeps[block.id];
  const partShift=directional
    ? `本器件改值影响：${directional}。整电路主参数规律（${sweepHint.label}）：${sweepHint.why} 定性自检原则：${shift}`
    : `本器件边界与改版：${d.redesign} 整电路主参数规律（${sweepHint.label}）：${sweepHint.why} 定性自检原则：${shift}`;
  const items=[
    ['器件特性与位号',key ? key.part+' · '+key.value : part+' · '+block.subtitle+'。位号只表示图中对象，具体规格以原图和 BOM 为准。'],
    ['在图中的具体职责',key?.role??block.howItWorks.find(related)??block.summary],
    ['为什么需要它（删掉会怎样）',partReason],
    ['连到哪里，参考点在哪',d.nodes],
    ['哪项电压或电流能验证它',d.verify],
    ['上电、稳态、关断的状态变化',d.states],
    ['列式、单位和设计边界',d.calc],
    ['本器件取值依据与选型余量',partMargin],
    ['参数增减对本电路的影响',partShift],
    ['纸面推演开路与短路',d.faults],
    ['本器件测点与相邻节点交叉复核',`本器件测点：${d.verify}。整电路核对顺序：${group.check}`],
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
  const charger=id==='liion-charger-path';
  const valid=(p:number)=>charger?value(p)>=1100:id!=='ldo-basic'||value(p)+1.3<=5.000001;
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
      <button onClick={()=>change(charger?100+(percent+17)%51:50+(percent-50+17)%(id==='ldo-basic'?63:101))}>换一组参数</button><button aria-pressed={live} onClick={()=>{setLive(!live);show(false);setAnswer('')}}>{live?'切回独立计算':'实时看曲线'}</button></div>
    <p>{s.why}</p>
    {!valid(percent)?<p role="alert" className="alert70">{charger?'低于本版手册列出的 1.1 kΩ 最小设定电阻，不能外推充电电流。请回到原值或增大电阻。':'已超出按 1.3 V 压差预算的稳压范围。无法保证输出，请降低设定值。'}</p>:<>
    {adcOver&&<p role="alert" className="alert70">超量程警示：空载分压{(live||revealed)?'约 '+showNum(y)+' V ':''}超过本例假设的 3.3 V 满量程。实际引脚电压还取决于输入负载和保护网络。请核实具体芯片的允许输入范围、绝对最大额定值及注入电流限制，不能假定有内部钳位。先在纸面调整分压比并复核最坏工况。</p>}
    {!live&&<div className="row70"><input aria-label="计算结果" placeholder={'填数字，单位 '+b.unit} value={answer} maxLength={30} onChange={e=>{setAnswer(e.target.value);show(false)}}/>
    <button onClick={()=>show(true)}>{answer.trim()?'校验计算':'查看推导'}</button></div>}
    {(live||revealed)&&<div className="box70" role="status">
      {answer.trim()&&<b>{matches(answer,y)?'结果吻合（教学舍入 1%）':'请复核单位、符号及代入值'}</b>}
      <p>原值 {showNum(s.calc(s.initial))} {b.unit}　→　当前 {showNum(y)} {b.unit}　差值 {showNum(y-s.calc(s.initial))} {b.unit}</p>
      <p><b>当前参数代入：</b>{s.step(x, y)}</p>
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
export function SweepPicker({open,openSim,onSelect,initial='buck-basic'}:{initial?:CircuitBlockId;onSelect?:(id:CircuitBlockId)=>void;open:(id:CircuitBlockId)=>void;openSim?:(simId:string)=>void}){
 const [id,set]=useState<CircuitBlockId>(initial);
 const block=CIRCUIT_BLOCKS.find(b=>b.id===id)!;
 const linkedSims=simulationsForCircuit(id);
 return <><select aria-label="选取推演电路" value={id} onChange={e=>{const next=e.target.value as CircuitBlockId;set(next);onSelect?.(next)}}>
   {CIRCUIT_BLOCKS.map(b=><option value={b.id} key={b.id}>{b.title}</option>)}
 </select><SweepLab key={id} id={id}/>
 <details key={'formula'+id}><summary>本电路公式与边界</summary>{block.formulas.map((f,i)=><p key={i}><b>{f.name}</b><br/>{f.expr}<br/>{f.example}</p>)}</details>
 <div className="row70">
   <button onClick={()=>open(id)}>查看原理图与逐件十二问</button>
   {openSim&&linkedSims.map(sim=><button key={sim.id} onClick={()=>openSim(sim.id)}>看动态波形仿真 · {sim.title}</button>)}
 </div></>
}
