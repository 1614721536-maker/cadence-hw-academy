import { recallView, rememberView } from '../utils/trainingView';
import { useState, useMemo } from 'react';
import {todayDay} from '../data/masteryProfile';
import { LESSONS } from '../data/curriculum';
import { CIRCUIT_BLOCKS } from '../data/circuitBlocks';
import { COMPOSITE_CIRCUITS } from '../data/compositeCircuits';
import { PROJECTS } from '../data/projects';
import { simulationsForCircuit } from '../data/simulations';
import type { CircuitBlockId, CompositeCircuitId, NavSection, UserProgress } from '../types';
import { allTasks, nextWeek, passed, pathWeeks, phases, stageKey, testOptions } from '../data/path70';
import type { StudySave } from '../data/dailyStudy';
import { SweepPicker } from './ParamLab';
import { SwitchBench } from './SwitchBench';
import { LearnTools } from './LearnTools';
export function caseChunks(rows:string[]){
  return Object.fromEntries([0,1,2].map(i=>['case70-'+i,rows.slice(40*i,40*i+40)]));
}
import { EngineeringExam } from './EngineeringExam';
import './path70.css';
import { PhysicalBench } from './PhysicalBench';
import { benchId } from '../data/physicalCases';

type Props={faults:(rows:string[],openBench:(id:string)=>void)=>React.ReactNode;progress:UserProgress;save:StudySave;lesson:(id:string)=>void;project:(id:string)=>void;read:(id:CircuitBlockId)=>void;system:(id:CompositeCircuitId)=>void;go:(id:NavSection)=>void;sim?:(id:string)=>void};
const nav:Partial<Record<NavSection,string>>={studio:'高级工程师训练',senior:'高级专题',labs:'独立工程实训',quiz:'自测与错题本',automation:'硬件自动化工坊',simulations:'交互式电路仿真',cheatsheet:'选型·速查·测板'};
export function resource(k:string,p:Props){
  const lesson=LESSONS.find(l=>l.code===k),b=CIRCUIT_BLOCKS.find(c=>c.id===k),c=COMPOSITE_CIRCUITS.find(c=>c.code===k),a=PROJECTS.find(c=>c.id===k);
  if(lesson)return <button key={k} onClick={()=>p.lesson(lesson.id)}>{k} {lesson.title.split(/[（：]/)[0]}</button>;
  if(b)return <button key={k} onClick={()=>p.read(b.id)}>{b.title.split('（')[0]}</button>;
  if(c)return <button key={k} onClick={()=>p.system(c.id)}>{k} {c.title.split('（')[0]}</button>;
  if(a)return <button key={k} onClick={()=>p.project(a.id)}>{a.title}</button>;
  return <button key={k} onClick={()=>p.go(k as NavSection)}>{nav[k as NavSection]}</button>;
}
const tabs=['24 周路线','50 电路推演','计算闯关','故障训练','项目评审','能力档案','实板验收'];
const names=['path','models','math','faults','review','skills','bench'];
export function Path70(p:Props){
  const records=p.progress.labResponses??{};
  const search=typeof window==='undefined'?'':new URLSearchParams(window.location.search).get('training')||'';
  const [tab,selectTab]=useState(()=>names.indexOf(recallView('tab',names,names.includes(search)?search:'path')));
  const setTab=(i:number)=>{selectTab(i);rememberView('tab',names[i])};
  const [bench,setBench]=useState<string>();
  const leaveBench=()=>setBench(undefined);
  const openBench=(id:string)=>{setBench(id);setTab(6)};
  const [week,setWeek]=useState(()=>Number.isInteger(+records['path70-view']?.[0]) && pathWeeks[+records['path70-view'][0]]?+records['path70-view'][0]:nextWeek(records));
  const [expanded,expand]=useState(()=>names.includes(search));
  const [choice,choose]=useState('');
  const set=(i:number)=>{setWeek(i);choose('');p.save('path70-view',[String(i)]);expand(true)};
  const key=stageKey(week),r=records[key]??[],w=pathWeeks[week];
  const bits=/^[01]{6}$/.test(r[0])?r[0]:'000000';
  const first=nextWeek(records),attempt=Math.max(0,parseInt(r[3])||0)%99999;
  const completed=pathWeeks.filter((_,i)=>passed(records[stageKey(i)]??[])).length;
  const next=bits.indexOf('0'),ok=passed(r);
  const evidence=r[1]??'';
  const weeklyCircuits=w.links.flatMap(k=>CIRCUIT_BLOCKS.filter(b=>b.id===k));
  const weeklyCircuit=weeklyCircuits[0];
  const weeklySims=[...new Map(weeklyCircuits.flatMap(b=>simulationsForCircuit(b.id)).map(sim=>[sim.id,sim])).values()];
  const [model,setModel]=useState<CircuitBlockId>(()=>recallView('circuit',CIRCUIT_BLOCKS.map(b=>b.id),'buck-basic'));
  const save=(mask:string,text:string,status?:string,count=attempt)=>p.save(key,[mask,text,status!==undefined?status:(r[2]==='ok'?'ok':''),String(count)]);
  const faultRows=useMemo(()=>[0,1,2].flatMap(i=>records['case70-'+i]??[]),[records]);
  const day=todayDay(),due=CIRCUIT_BLOCKS.filter(b=>{const d=records['skill70-'+b.id]?.[3];return d&&d<=day}).length;
  return <section className="card hw70" aria-label="硬件研发训练计划">
    <div className="row70 between70"><strong className="heading70">硬件研发训练</strong><span className="minor70">周测达标 {completed} / 24</span></div>
    <progress aria-label="周测进度" value={completed} max={24}/>
    <div className="row70 tabs70">{tabs.map((t,i)=><button key={t} aria-pressed={tab===i} onClick={()=>{leaveBench();setTab(i);expand(true)}}>{t}{i===5&&due?' · '+due+' 待复习':''}</button>)}</div>
    {tab===0&&<>
      <div className="row70 between70"><h3>第 {week+1} 周 · {w.title}</h3><button onClick={()=>expand(!expanded)}>{expanded?'收起本周':'展开本周任务'}</button></div>
      <p className="today70">{next<0?(ok?completed===24?'全部周测已通过，去能力档案复盘薄弱项。':'本周练习已完成，可进入下一周。':'整理成果并完成周测。'):'第 '+(next+1)+' 天　'+w.tasks[next]}</p>
      <div className="row70 actions70">{resource(w.links[0],p)}
        {week!==first&&completed<24&&<button onClick={()=>set(first)}>回到推荐周</button>}
        <select aria-label="选择学习周" value={week} onChange={e=>set(+e.target.value)}>
          {phases.map((n,i)=><optgroup key={n} label={n}>{pathWeeks.map((a,j)=>Math.floor(j/4)===i?<option key={j} value={j}>{passed(records[stageKey(j)]??[])?'✓ ':''}{j+1} · {a.title}</option>:null)}</optgroup>)}
        </select>
      </div>
      {expanded&&<div key={week} className="inside70">
        {week>first&&<div className="box70">建议先完成第 {first+1} 周的任务与周测。可先预习本页。</div>}
        <b>{phases[Math.floor(week/4)]} · {w.q}</b>
        <p>{w.nav}</p>
        {weeklyCircuit&&<div className="row70">
          <button onClick={()=>{setModel(weeklyCircuit.id);rememberView('circuit',weeklyCircuit.id);setTab(1)}}>本周改参练习 · {weeklyCircuit.title}</button>
          {p.sim&&weeklySims.map(sim=><button key={sim.id} onClick={()=>p.sim!(sim.id)}>看动态波形仿真 · {sim.title}</button>)}
        </div>}
        <div className="row70">{w.links.slice(1).map(k=>resource(k,p))}</div>
        {w.tasks.map((t,i)=><label className="task70" key={i}><input type="checkbox" checked={bits[i]==='1'} onChange={()=>{choose('');save(bits.slice(0,i)+(bits[i]==='1'?'0':'1')+bits.slice(i+1),evidence)}}/><span><b>任务 {i+1}　</b>{t}</span></label>)}
        <div className="box70"><b>交付要求</b><p>{w.deliver}</p>
        <textarea aria-label="本周成果与疑问" placeholder="写下你的推导、文件版本或一次失败的原因。自记不会产生实测认证。" maxLength={350} value={evidence} onChange={e=>{choose('');save(bits,e.target.value)}}/></div>
        <details><summary>做完再对照</summary>{w.check}</details>
        <div className="inside70"><b>周测 · {w.quiz[0]}？</b>
          {testOptions(week,attempt).map(v=><button className="pick70" key={v} disabled={ok} aria-pressed={choice===v} onClick={()=>choose(v)}>{v}</button>)}
          {!ok&&<button disabled={!choice||!allTasks(r)||!evidence.trim()} onClick={()=>{save(bits,evidence,choice===w.quiz[1]?'ok':'retry',attempt+1);choose('')}}>提交本周检查</button>}
          {(!allTasks(r)||!evidence.trim())&&<small>完成 6 项任务并填写成果后提交。周测只记录学习进度。</small>}
          {r[2]&&<p role="status">{ok?'通过。':'待复习，请回到上方关联课再答。'}{w.quiz[4]}</p>}
          {ok&&completed<24&&<button onClick={()=>set(first)}>继续未完成的学习周</button>}
        </div>
      </div>}
    </>}
    {tab===1&&<><SwitchBench openSim={p.sim}/><SweepPicker initial={model} onSelect={id=>{setModel(id);rememberView('circuit',id)}} open={p.read} openSim={p.sim}/><button onClick={()=>openBench(benchId(model))}>登记本电路的实板数据</button></>}
    {tab===2&&<EngineeringExam save={p.save} records={records}/>}
    {tab===3&&<>
      <p>先分析现象，再找能排除假设的证据。下列操作均在网页模拟，危险选项不能照做。</p>
      {p.faults(faultRows, openBench)}
      <details><summary>查阅工程依据</summary>
        <p><a href="https://www.ti.com/lit/ds/symlink/tps62932.pdf#page=19" target="_blank" rel="noreferrer">TI · Buck 反馈分压与设定值</a></p>
        <p><a href="https://www.tek.com/en/datasheet/floating-measurements-selection-guide" target="_blank" rel="noreferrer">Tektronix · 浮地测量与仪器保护接地</a></p>
        <p><a href="https://www.ti.com/lit/ml/slup419/slup419.pdf#page=6" target="_blank" rel="noreferrer">TI · 爬电距离与电气间隙的选取条件</a></p>
      </details>
    </>}
    {tab===6&&<PhysicalBench initial={bench} records={records} save={p.save} open={item=>{
      if(item.circuit)p.read(item.circuit);
      else if(item.system)p.system(item.system);
      else if(item.project)p.project(item.project);
    }}/> }
    {(tab===4||tab===5)&&<LearnTools lesson={p.lesson} profile={tab===5} progress={p.progress} save={p.save} go={p.go}/>}
  </section>;
}
