import { useMemo, useState } from 'react';
import type { CircuitBlockId } from '../types';
import { linkedControl } from '../data/dailyStudy';
import { normalizeValues, simulationsForCircuit } from '../data/simulations';
import type { SimulationValues } from '../data/simulationTypes';
import { ParameterControl, PlotCard } from './SimulationsView';

// Start on the output most sensitive to the selected part, while leaving every readout selectable.
const preferredMetric: Record<string,Record<string,number>> = {
  buck:{L:4,C:5,duty:1,vin:1,freq:4,load:2}, 'buck-loop':{l:3,c:1,esr:1},
  mosfet:{rg:1,cgate:1,rds:4,load:2}, ldo:{cout:4,esr:4,thetaJa:3},
  'pmos-highside':{orientation:2,cGs:4,rDrive:4,rPull:4,rLoad:3},
  'power-seq':{rc2:1}, comparator:{rPull:3,rFb:2}, opamp:{gbw:1},
};
export function LinkedExperiment({id,part,finish,open}:{
  id:CircuitBlockId; part:string; finish:(note:string)=>void;
  open?:(model:string,values:SimulationValues)=>void;
}) {
  const models = simulationsForCircuit(id);
  const link = linkedControl(id,part);
  const [target,setTarget] = useState(link?.[0] ?? models[0].id);
  const model = models.find(m=>m.id===target)!;
  const [key,setKey] = useState(link?.[1]);
  const param = model.parameters.find(p=>p.key===key) ?? model.parameters[0];
  const initial = useMemo(()=>normalizeValues(model,id==='pmos-reverse'?{orientation:1}:{}),[model,id]);
  const [settings,setSettings] = useState<Record<string,SimulationValues>>({});
  const values = settings[target] ?? initial;
  const result = useMemo(()=>model.evaluate(values),[model,values]);
  const [cursor,setCursor] = useState(0.5);
  const [metric,setMetric] = useState(preferredMetric[target]?.[param.key] ?? 0);
  const [estimate,setEstimate] = useState('');
  const [base,setBase] = useState<SimulationValues | null>(null);
  const [saved,setSaved] = useState('');
  const before = useMemo(()=>model.evaluate(base ?? initial),[model,base,initial]);
  const clear = ()=>{setBase(null);setEstimate('');setSaved('');};
  const changed = base && base[param.key]!==values[param.key];
  const output = result.metrics[metric] ?? result.metrics[0];
  const old = before.metrics.find(m=>m.label===output.label);
  const match = link && link[0]===target && link[1]===param.key;
  return <div className="stack-sm">
    <strong>{match?part+' → '+param.label:part+' · 独立模型练习'}</strong>
    {!link && <p>该器件没有直接对应的参数。可选下列关联实验，或点带 ↗ 的器件。</p>}
    <small>采用模型示例值。只研究所选局部机理，原图标称值和整板连接不会自动导入。</small>
    <div className="study-actions">
      <select aria-label="关联模型" value={target} onChange={e=>{
        const selected = models.find(m=>m.id===e.target.value)!;
        setTarget(selected.id);setKey(undefined);
        setMetric(preferredMetric[selected.id]?.[selected.parameters[0].key] ?? 0);clear();
      }}>
        {models.map(m=><option key={m.id} value={m.id}>{m.title}</option>)}
      </select>
      <select aria-label="改动参数" value={param.key} onChange={e=>{
        setKey(e.target.value);setMetric(preferredMetric[target]?.[e.target.value] ?? 0);clear();
      }}>
        {model.parameters.map(p=><option key={p.key} value={p.key}>{p.label}</option>)}
      </select>
    </div>
    <small>{model.scope}</small>
    <div className="study-actions">
      <select aria-label="预测指标" value={metric} onChange={e=>{setMetric(Number(e.target.value));clear();}}>
        {result.metrics.map((m,i)=><option key={m.label} value={i}>{m.label}</option>)}
      </select>
      <input aria-label="我的预测" placeholder="改多少？指标会如何变化？" maxLength={90} value={estimate}
        readOnly={!!base} onChange={e=>setEstimate(e.target.value)}/>
      <button className="btn btn-sm" disabled={!estimate.trim()} onClick={()=>base?clear():setBase(values)}>
        {base?'重新预测':'锁定预测'}</button>
    </div>
    <ParameterControl key={target+param.key} parameter={param} prefix="study-" value={values[param.key]}
      onChange={v=>{setSettings({...settings,[target]:normalizeValues(model,{...values,[param.key]:v})});setSaved('');}}/>
    <div className="study-output" aria-live="polite">
      <small>{output.label} · {base?'锁定时':'默认值'} → 当前</small>
      <h3>{old?.value ?? '工况变化'} → {output.value}</h3>
      <p>{output.detail}</p>
      <b className={result.alert?'study-alert':''}>{result.status}</b>
    </div>
    <div className="study-actions">
      <button className="btn btn-sm" disabled={!changed || !old} onClick={()=>{
        if (!base) return;
        const note = [model.title,match?part:'独立参数',param.label,base[param.key]+' → '+values[param.key]+param.unit,
          '预测 '+estimate,output.label,old?.value+' → '+output.value].join(' · ').slice(0,400);
        setSaved(note);finish(note);
      }}>记录预测与结果</button>
      <button className="btn btn-sm" onClick={()=>{setSettings({...settings,[target]:initial});clear();}}>恢复示例值</button>
      {open && <button className="btn btn-sm" onClick={()=>open(target,values)}>带入完整实验室</button>}
    </div>
    <small>{saved || (base?'调整参数，观察波形后记录结果。':'可以直接调参。要完成今日任务，请先填写并锁定预测。')}</small>
    {result.plots.map(plot=><PlotCard key={plot.title} plot={plot} cursor={cursor} onCursor={setCursor}/>)}
    <details><summary>展开计算依据与验证方法</summary>
      {model.formula.map(f=><p key={f}>{f}</p>)}
      {result.explanations.map(f=><p key={f}>{f}</p>)}
      <p>{model.benchCheck}</p>
    </details>
  </div>;
}
