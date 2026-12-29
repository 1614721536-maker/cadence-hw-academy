import { useEffect, useRef, useState } from 'react';
import type { CircuitBlock } from '../types';
import { CORE_PART_DEEP_DIVES } from '../data/corePartDeepDive';
import { todayDay } from '../data/masteryProfile';
import { layerOf, layers, linkedControl, modes, recordKey, slot, type StudyMode, type StudySave } from '../data/dailyStudy';
import { simulationsForCircuit } from '../data/simulations';
import type { SimulationValues } from '../data/simulationTypes';
import { resolveCoreDeepPartKey } from '../utils/schematicHighlight';
import { CircuitBlockDiagram } from './diagrams/CircuitBlockDiagrams';
import { LinkedExperiment } from './LinkedExperiment';
import { PartCoach } from './PartCoach';
import './dailyStudy.css';

export interface StudyTools {
  mode?:StudyMode;
  record:string[];
  save:StudySave;
  back:()=>void;
  open:(model:string,values:SimulationValues)=>void;
}

export function StudyWorkbench({block,tools,source,active,setActive}:{
  block:CircuitBlock; tools:StudyTools; source:string; active?:StudyMode; setActive:(m?:StudyMode)=>void;
}) {
  const {id} = block;
  const {record,save} = tools;
  const parts = CORE_PART_DEEP_DIVES[id].parts;
  const keys = Object.keys(parts);
  const stages = layers.map((_,i)=>keys.filter(k=>layerOf(id,k)===i))
    .map((items,i)=>({items,i})).filter(s=>s.items.length);
  const hasSim = simulationsForCircuit(id).length>0;
  const firstLinked = keys.find(k=>linkedControl(id,k));
  const [step,setStep] = useState(0);
  const [seen,setSeen] = useState<number[]>([]);
  const [whole,setWhole] = useState(false);
  const [zoom,setZoom] = useState(false);
  // Slots 0–3 are daily dates, 4–5 hold the retry queue, 6–9 the latest experiment and
  // selected parts. Keep each verification note as its own bounded "part\\ntext" entry.
  const pending = [record[4],...(record[5] || '').split('\n')].filter(k=>keys.includes(k));
  const recent = [record[9],record[8]].find(k=>keys.includes(k));
  const [part,setPart] = useState(()=>active==='sim' && firstLinked ? firstLinked :
    active==='coach' ? pending[0] || (keys.includes(record[8]) && record[1]===todayDay()?record[8]:recent) || keys[0] :
    active==='bench' ? recent || (keys.includes(record[7])?record[7]:keys[0]) :
    active==='read'?stages[0].items[0]:keys[0]);
  const [warning,setWarning] = useState('');
  const [notes,setNotes] = useState<Record<string,string>>({});
  const savedNotes = record.slice(10).filter(Boolean);
  const prefix = part+'\n';
  const savedNote = savedNotes.find(line=>line.startsWith(prefix))?.slice(prefix.length);
  const note = notes[part] ?? savedNote ?? '';
  const root = useRef<HTMLElement>(null);
  useEffect(()=>{
    if (active) root.current?.scrollIntoView?.({block:'start'});
  },[active]);
  const stage = stages[step];
  const layered = active==='read' && !whole;
  const resolve = (ref:string,labels:string[]=[]) => resolveCoreDeepPartKey(ref,keys,labels,block.keyParts).key;
  const select = (key:string) => {
    setWarning('');setPart(key);
    setStep(stages.findIndex(s=>s.items.includes(key)));
  };
  const update = (fields:Record<number,string>,entries=savedNotes) => {
    const next = Array.from({length:10},(_,i)=>fields[i] ?? record[i] ?? '');
    save(recordKey(id),[...next,...entries].slice(0,40));
  };
  const markCoach = (passed:boolean) => {
    const remaining = pending.filter(k=>k!==part);
    if (!passed) remaining.unshift(part);
    update({2:remaining.length?'':todayDay(),4:remaining[0] ?? '',5:remaining.slice(1).join('\n'),9:part});
  };
  const day = todayDay();
  const changeMode = (m?:StudyMode) => {
    const target = active ? part : keys.includes(source)?source:keys[0];
    select(m==='read'?stages[0].items[0]:target);
    setWhole(false);setActive(m);
  };
  return <section ref={root} className="card stack-sm study61" aria-label="电路学习训练">
    <div className="study-actions">
      <button className="btn btn-sm" aria-pressed={!active} onClick={()=>changeMode()}>原图</button>
      {(Object.keys(modes) as StudyMode[]).map(m=>m==='sim' && !hasSim ? null :
        <button className="btn btn-sm" key={m} aria-pressed={active===m} onClick={()=>active!==m && changeMode(m)}>
          {record[slot[m]]===day?'✓ ':''}{modes[m]}</button>)}
    </div>
    {active && <>
      {active==='read' && <>
        <div className="study-actions">
          {stages.map((s,n)=><button key={s.i} className="btn btn-sm" aria-pressed={layered && step===n}
            onClick={()=>{select(s.items[0]);setWhole(false);}}>{seen.includes(n)?'✓ ':''}{n+1} {layers[s.i][0]}</button>)}
          <button className="btn btn-sm" aria-pressed={whole} onClick={()=>setWhole(!whole)}>全图对照</button>
        </div>
        <b>{layers[stage.i][1]}</b>
        <small>按功能逐层叠加。当前层高亮，后续器件淡显。连线与未单独标注的符号保留作定位，淡显不代表断路。</small>
      </>}
      {(active==='read' || active==='sim') && <>
        <button className="btn btn-sm" aria-pressed={zoom} onClick={()=>setZoom(!zoom)}>{zoom?'适应屏幕':'放大看图'}</button>
        <div className={zoom?'study-zoom':''}>
        <CircuitBlockDiagram blockId={id} keyParts={block.keyParts}
        highlightedPart={layered?null:{part,exactRef:part.split(' / ')[0]}}
        layerState={layered?ref=>{
          const key = resolve(ref);
          if (!key) return;
          const i = layerOf(id,key);
          return i===stage.i?'current':i<stage.i?'past':'future';
        }:undefined}
        onSelectPart={selection=>{
          const ref = selection.rawRef || selection.part;
          const key = resolve(ref,selection.labels);
          if (key) select(key);
          else setWarning('未匹配独立器件卡，请从下方选择具体位号。');
        }}/>
        </div>
      </>}
      {warning && <small role="status">{warning}</small>}
      {active==='sim' && <small>点图中器件或下方位号切换实验。↗ 表示有对应模型参数，切换器件将重置试调值。</small>}
      <div className="study-actions">{(layered?stage.items:keys).map(k=>
        <button className="btn btn-sm" key={k} aria-pressed={k===part} onClick={()=>select(k)}>
          {k}{active==='sim' && linkedControl(id,k)?' ↗':''}</button>)}</div>
      {active==='read' && <>
        <h3>{part} · {layers[stage.i][0]}</h3>
        <p>{parts[part].nodes}</p><p>{parts[part].states}</p>
        <details><summary>改值、漏装会怎样？怎样验证？</summary>
          <p>{parts[part].calc}</p><p>{parts[part].faults}</p><p>{parts[part].verify}</p></details>
        <button className="btn btn-sm" onClick={()=>{
          const completed = [...new Set([...seen,step])];
          setSeen(completed);
          const next = stages.findIndex((_,i)=>!completed.includes(i));
          if (next>=0) {select(stages[next].items[0]);setWhole(false);}
          else {update({0:day});setWhole(true);}
        }}>{seen.length===stages.length?'已完成分层读图':'已理清本层 · '+(seen.length+Number(!seen.includes(step))===stages.length?'完成读图':'继续下一层')}</button>
      </>}
      {active==='sim' && hasSim && <LinkedExperiment key={part} id={id} part={part} open={tools.open}
        finish={result=>update({1:todayDay(),6:result,8:part})}/>}
      {active==='coach' && <PartCoach key={part} id={id} part={part} experiment={record[6]}
        miss={()=>markCoach(false)} finish={()=>markCoach(true)}/>}
      {active==='coach' && record[4] && record[4]!==part && <small>请回到 {record[4]} 完成错题复测，才能记入今日计划。</small>}
      {active==='bench' && <>
        <h3>为 {part} 写一份可复现的验证方案</h3>
        {record[6] && <small>上次实验 · {record[6]}</small>}
        <p>写明工况、测点、参考点、预期值或波形，以及不符合时下一步查什么。只记录学习方案，不代表实测通过。</p>
        <textarea maxLength={360} value={note} aria-label="验证方案笔记" placeholder="在……工况下，以……为参考，测……。预计……，若偏离则……"
          onChange={e=>setNotes({...notes,[part]:e.target.value})}/>
        <details><summary>对照课件验证方法</summary><p>{parts[part].verify}</p><p>{parts[part].redesign}</p></details>
        <button className="btn btn-sm" disabled={note.trim().length<10}
          onClick={()=>update({3:todayDay(),7:part},[prefix+note,...savedNotes.filter(line=>!line.startsWith(prefix))])}>
          {record[3]===day && savedNote===note?'已保存 · '+part:'保存方案（至少 10 字）'}</button>
      </>}
      <div className="study-actions">
        <button className="btn btn-sm" onClick={tools.back}>返回今日计划</button>
        {record[slot[active]]===day && <strong>✓ 今日已记录</strong>}
      </div>
    </>}
  </section>;
}
