import { useState } from 'react';
import { CheckCircle2, Download } from 'lucide-react';
import { fmt, type StudioTab } from '../data/studio';
import type { deliveryState } from '../data/productDelivery';
import { validBoard, type ProductSpec } from '../data/productSpec';
import './productPractice.css';

export function ProductDelivery({ state, raw, spec, save, go, download, boardInput, changeBoard }: {
  state: ReturnType<typeof deliveryState>; raw:string[]; spec:ProductSpec;
  save:(a:string[])=>void; go:(tab:StudioTab, rev?:'A'|'B')=>void; download:()=>void;
  boardInput:string; changeBoard:(v:string)=>void;
}) {
  const [index,pick] = useState(()=>Math.min(state.count,5));
  const phase = state.phases[index], eco=state.eco;
  return <div className="stack-md st-practice">
    <section className="card stack-md">
      <div className="st-bar"><h2>独立项目 · 工业控制板模拟采集通道</h2>
        <button className="btn" onClick={download}><Download size={16}/> 导出项目档案</button></div>
      <p>以硬件负责人身份完成从 12 V 基线到 15 V 改版的交付。把设计文件保留在自己的工程目录，这里记录文件索引、关键决策和验收证据。可以先写草稿，再按阶段归档。</p>
      <div className="st-grid">
        <label className="st-field">目标板号与版本
          <input value={boardInput} maxLength={40} onChange={e=>changeBoard(e.target.value)} placeholder="CTRL-MAIN Rev B" />
          <small>{validBoard(boardInput) ? '与示波器实测共用。更改板号须重核同版证据。' : '请输入带版本的板号，如 CTRL-MAIN Rev B。Rev A 仅作历史对比。'}</small>
        </label>
        <div className="st-block"><b>{spec.ready ? spec.board : '参考设计 · 请先完成 Rev B'}</b>
          <p>{spec.r1} kΩ / {spec.r2} kΩ / {spec.c1} nF　·　{fmt(spec.finalV,3)} V</p>
          <small>目标 2.90–3.10 V，分压 ≤180 µA，τ ≥120 µs。</small></div>
      </div>
      <div className="st-bar"><b>个人交付进度　{state.count}/6</b>
        <small>{state.complete?'已归档 · 正式放行仍需人工会签':'文字由本人负责，系统检查关联练习和证据状态'}</small>
      </div>
      <nav className="project-milestones" aria-label="项目交付阶段">
        {state.phases.map((step,i)=><button key={i} type="button" aria-current={i===index?'step':undefined}
          onClick={()=>pick(i)}><b>{step.confirmed?<CheckCircle2 size={18}/>: '0'+(i+1)}</b>{step.title}</button>)}
      </nav>
    </section>
    <section className="card stack-md" key={index}>
      <div className="st-bar"><h2>0{index+1}　{phase.title}</h2><span role="status" className={phase.confirmed?'text-green':'text-muted'}>{phase.reason}</span></div>
      <p>{phase.task}</p>
      <div className="st-switch">{phase.links.map(([tab,title,ok,rev])=>
        <button key={title} type="button" className="btn" onClick={()=>go(tab,rev)}>{ok?'✓ ':''}{title} →</button>)}</div>
      {index===4 && <div className="st-callout stack-md">
        <b>客户变更单　ECO-01 · 最慢 t90 ≤ 380 µs</b>
        <p>25 °C，电阻 ±1%，C1 按设计预留 ±10%。标称 τ ≥ 120 µs，C1 范围 1–100 nF。区间保留两位小数，试选值应在未舍入的区间内，时间保留一位小数。</p>
        <div className="st-grid">{eco.answers.map((a,n)=><label className="st-field" key={n}>{a.label}
          <input inputMode="decimal" maxLength={12} value={raw[n+12]??''} onChange={ev=>save(state.edit(n+12,ev.target.value))}/>
          {eco.submitted && <small className={a.ok?'text-green':'lab-alert'}>{a.ok?'✓ 已核对':n===2?'请在可行区间内选值':'核对计算值 '+fmt(a.result,3)}</small>}
        </label>)}</div>
        <button className="btn" disabled={!eco.answers.every((_,i)=>raw[i+12]?.trim())} onClick={()=>save(state.submitEco())}>检查变更设计</button>
        {eco.submitted && <p role="status">{eco.passed?'变更核算通过。':'需要修订。'}令 R = R1∥R2，C 下限为 120/R，上限为 380/(ln10 × R × 1.01 × 1.10)，得到 {fmt(eco.min,3)} 至 {fmt(eco.max,3)} nF。减小 C 可加快响应，但会提高截止频率，复核高频干扰与采样混叠。</p>}
      </div>}
      <div className="st-grid">{phase.fields.map((label,j)=>
        <label key={j} className="st-field">{label}
          <textarea rows={4} maxLength={400} value={phase.inputs[j]} onChange={evt=>save(state.edit(index*2+j,evt.target.value))}/>
          <small>{phase.inputs[j].trim().length}/400　至少 12 字，分项独立填写</small>
        </label>)}</div>
      <p className="text-muted">修改早期交付会撤销后续归档，保留文字草稿。每次换版或更换上游报告后请重新核对。</p>
      <div className="st-switch">
        {!phase.confirmed && <button className="btn btn-primary" disabled={!phase.ready} onClick={()=>{save(phase.confirm());pick(Math.min(index+1,5));}}>确认资料与本版一致并归档</button>}
        {phase.confirmed && index<5 && <button className="btn btn-primary" onClick={()=>pick(index+1)}>下一阶段 →</button>}
        {state.count!==index && !state.complete && <button className="btn" onClick={()=>pick(state.count)}>回到首个未归档阶段</button>}
      </div>
    </section>
  </div>;
}
