import type { UserProgress } from '../types';
import { PART_EXPERIMENTS, masteredParts } from '../data/partBench';
import { masteryKey } from '../utils/independentProgress';
import { incidentStatus } from '../data/incidentLab';
import { evidenceStatus } from '../data/boardEvidence';
import { studioKey, studioTab, studioTabs, assessDesign, designText, downloadRecord, type StudioTab } from '../data/studio';
import { msaStatus } from '../data/studioMsa';
import { defenseRound, defenseLabels } from '../data/defense';
import { StudioDesign } from './StudioDesign';
import { StudioMsa } from './StudioMsa';
import { StudioDefense } from './StudioDefense';
import { BoardEvidence } from './BoardEvidence';
import { IncidentLab } from './IncidentLab';
import './engineerStudio.css';

export function EngineerStudio({progress,save,open,preview}:{
  progress:UserProgress;save:(key:string,a:string[])=>void;open:(id:string,ref?:string)=>void;preview:(s:string)=>void;
}) {
  const data=progress.labResponses??{};
  const get=(k:string)=>data[studioKey(k)]??[];
  const [page,revision,topic]=get('view');
  const tab=studioTab(page), rev=revision==='B'?'B':'A', i=/^[0-3]$/.test(topic)?Number(topic):0;
  const go=(to:StudioTab,r:string=rev,n=i)=>{
    save('view',[to,r,String(n)]);
    window.scrollTo({top:0,behavior:'auto'});
  };
  const a=get('A'),b=get('B');
  const ac=assessDesign(a,'A'),bc=assessDesign(b,'B');
  const board=evidenceStatus(get('board')), incidents=incidentStatus(get('incident'));
  const measurements=[msaStatus(get('msa')),msaStatus(get('msa').slice(6),true)].filter(s=>s.passed).length;
  const defenseId=bc.passed?'defense':'demo';
  const rounds=defenseLabels.map((_,idx)=>defenseRound(b,get(defenseId),idx));
  const defended=rounds.filter(q=>q.passed && q.actual).length;
  const parts=PART_EXPERIMENTS.flatMap(t=>{
    const done=masteredParts(t.id,data[masteryKey(t.id)]??[]);
    return t.parts.map(p=>({id:t.id,ref:p.ref,done:done.includes(p.ref)}));
  });
  const pending=parts.find(p=>!p.done);
  const steps=[
    {title:'器件与回路',desc:'看图解释每颗器件的作用，换参数算读数，判断故障并选择测量方法。',
      status:'独立复验 '+parts.filter(p=>p.done).length+'/'+parts.length, done:!pending,
      action:()=>open((pending??parts[0]).id,(pending??parts[0]).ref),label:pending?'练习 '+pending.ref:'复习器件'},
    {title:'维修与定位',desc:'从日志、波形与电压中选择证据，排除另一种可能，再复测。',status:incidents.summary,
      done:incidents.complete,action:()=>go('incident'),label:'进入现场排障'},
    {title:'独立模块设计',desc:'用 12 V 量程完成选型、接线、边界计算和复测计划。',
      status:ac.passed?'A 版客观项通过':'A 版待评审',done:ac.passed, action:()=>go('design','A'),label:'设计 A 版'},
    {title:'系统变更与工程验收',desc:'处理量程与采样要求变更，再用实际工程材料练习评审。验收归档记录问题，不代表无违规。',
      status:(bc.passed?'B 版客观项通过':'B 版待评审')+' · '+board.summary, done:bc.passed && board.complete,
      action:()=>bc.passed?go('board'):go('design','B'),label:bc.passed?'检查工程材料':'设计 B 版'},
    {title:'技术评审与量产决策',desc:'比较测量系统改进前后的误差来源，围绕自己的 B 版设计完成四轮答辩和自查。',
      status:'测量分析 '+measurements+'/2 · 方案答辩 '+defended+'/4', done:measurements===2 && defended===4,
      action:()=>go(measurements===2?'defense':'msa'),label:measurements===2?'开始答辩':'分析测量数据'},
  ];
  const report=()=>downloadRecord('Cadence-工程训练记录',[
    'Cadence 高级工程师训练 · 学习记录（非工程签核）',
    ...steps.map((s,n)=>'L'+(n+1)+' '+s.title+'　'+s.status), designText(a,'A'),designText(b,'B'),
    '测量分析记录（单板百分比、重复性方差、再现性方差、总公差占比与判定）',
    ...[0,6].map(start=>get('msa').slice(start,start+5).join(' / ')||'待完成'),
    ...rounds.map((q,n)=>defenseLabels[n]+'　'+q.header+'\n'+q.q.text+'\n'+(q.value||'—')+' '+q.q.unit+'　'+q.text+'\n'+(q.passed?'计算通过并自查':q.issue?'待复习':'待作答')),
    '请另附同版原理图、网表、DRC、实测和问题关闭记录。原始文件不在本报告中。'
  ].join('\n\n'));
  const weak=rounds.filter(q=>q.issue).length;
  return <div className="studio stack-md">
    <div className="page-header">
      <div><h1 className="page-title">高级工程师训练</h1><p className="page-subtitle">从读懂电路到承担一次设计评审</p></div>
      <button className="btn" onClick={report}>导出训练记录</button>
    </div>
    <nav className="st-tabs" aria-label="工程训练模块">{studioTabs.map(([id,t])=>
      <button key={id} aria-current={id===tab?'page':undefined} onClick={()=>go(id)}>{t}{id==='defense'&&weak?' · '+weak:''}</button>)}</nav>
    {tab==='route' && <>
      <section className="card st-hero">
        <div><span className="badge badge-accent">推荐项目 · ATE 采集板</span>
          <h2>输入从 12 V 改成 15 V，原方案还能用吗？</h2>
          <p>先按规格交一份方案，再模拟需求变更。保留两版计算和接线，比较失效边界，最后为你的选择答辩。</p>
          <button className="btn btn-primary" onClick={()=>go('design',ac.passed?'B':'A')}>{ac.passed?'查看 B 版需求':'开始 A 版设计'} →</button>
        </div>
        <div className="st-flow" aria-label="采集通道功能分解">{['输入量程','分压与滤波','采样接口','校准与复测'].map((t,k)=>
          <div key={t}><small>0{k+1}</small><b>{t}</b></div>)}</div>
      </section>
      <div className="st-bar"><h2>五级训练记录</h2><b>已记录 {steps.filter(q=>q.done).length}/5</b></div>
      <p className="text-muted">可以从任一级开始。进度取自作答、复验和归档，仅供学习自查。实板性能与岗位水平需由工程评审和实测确认。</p>
      <div className="card">{steps.map((s,j)=><div className="st-stage" key={s.title}>
        <b className={s.done?'text-green':'text-accent'}>L{j+1}{s.done?' ✓':''}</b>
        <div><h3>{s.title}</h3><p>{s.desc}</p><small>{s.status}</small></div>
        <button className="btn" onClick={s.action}>{s.label}</button>
      </div>)}</div>
    </>}
    {tab==='design' && <StudioDesign rev={rev} a={get(rev)} original={a} save={v=>save(rev,v)} go={r=>go('design',r)} defend={()=>go('defense')}/>}
    {tab==='incident' && <IncidentLab answers={get('incident')} onChange={v=>save('incident',v)}/>}
    {tab==='board' && <BoardEvidence answers={get('board')} onChange={v=>save('board',v)}/>}
    {tab==='msa' && <StudioMsa a={get('msa')} save={v=>save('msa',v)} calibrate={()=>open('ate-channel-cal')}/>}
    {tab==='defense' && <StudioDefense a={get(defenseId)} b={b} i={i} save={v=>save(defenseId,v)}
      pick={n=>go('defense',rev,n)} preview={preview} design={()=>go('design','B')}/>}
    <small>记录自动保存在当前浏览器，可用首页 JSON 备份迁移。切换模块前请先保存工程验收记录，文件预览仅在本次页面内有效。</small>
  </div>;
}
