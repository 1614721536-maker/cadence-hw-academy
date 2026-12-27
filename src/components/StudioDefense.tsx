import { defenseRound, defenseLabels, prompts } from '../data/defense';
import { fmt } from '../data/studio';

export function StudioDefense({b,a,i,save,pick,preview,design}:{
  b:string[];a:string[];i:number;save:(v:string[])=>void;pick:(i:number)=>void;preview:(s:string)=>void;design:()=>void;
}) {
  const all=defenseLabels.map((_,n)=>defenseRound(b,a,n));
  const r=all[i];
  const weak=all.map((q,k)=>q.issue?k:-1).filter(n=>n>=0);
  const update=(patch:Record<number,string>)=>save(r.update(patch));
  const next=all.findIndex(q=>!q.passed);
  return <div className="stack-md">
    <section className="card stack-md">
      <div className="st-bar"><h2>技术答辩</h2><b>{all.filter(q=>q.passed).length}/4 轮已复盘</b></div>
      <p>{r.header}</p>
      {!r.actual && <div className="st-callout">当前可用示例演练。通过 B 版客观检查后，答辩会改用你的参数重新出题。
        <button className="btn btn-sm" onClick={design}>去设计</button></div>}
      <div className="st-switch">{defenseLabels.map((label,k)=><button key={label} className="btn"
        aria-pressed={k===i} onClick={()=>pick(k)}>{label}{all[k].passed?' ✓':all[k].issue?' · 待练':''}</button>)}</div>
      <h3>第 {i+1} 问　{r.q.text}</h3>
      <label className="st-field">你的计算 / {r.q.unit}
        <input value={r.value} disabled={r.submitted} maxLength={16} inputMode="decimal" onChange={e=>update({2:e.target.value})}/>
        <small>允许误差 ±0.01 {r.q.unit}，只填非负数值。</small>
      </label>
      <label className="st-field">{prompts[i]}
        <textarea rows={4} maxLength={400} value={r.text} disabled={r.submitted} placeholder="写出依据、风险和复测方法，至少 12 字" onChange={e=>update({3:e.target.value})}/>
      </label>
      {!r.submitted && !r.issue && <button className="btn" onClick={()=>update({6:'repeat'})}>暂时不会，加入复习</button>}
      {!r.submitted && <button className="btn btn-primary" disabled={!r.ready} onClick={()=>update({4:'review'})}>锁定本轮并核对</button>}
      {r.submitted && <div className="st-callout" role="status">
        <strong>{r.math?'计算通过':'计算需复习'} · {fmt(r.q.expected)} {r.q.unit}</strong>
        <p>{r.q.reason}</p>
        <p>本地只判计算。请对照上面的要点检查自己的解释，未覆盖风险或复测时选“换条件重练”。</p>
        <div className="st-switch">{r.math && !r.passed && <button className="btn btn-primary" onClick={()=>update({5:'confirmed'})}>已自查理由与复测</button>}
          {!r.passed && <button className="btn" onClick={()=>save(r.retry())}>换条件重练</button>}
          {r.passed && <b>已完成本轮自查</b>}
          {r.passed && next>=0 && <button className="btn" onClick={()=>pick(next)}>下一问</button>}
        </div>
      </div>}
      <div className="st-bar">
        <button className="btn" disabled={!r.ready} onClick={()=>preview(r.prompt)}>预览 AI 评审与追问</button>
        <small>预览仅写入助教草稿。核对后手动发送，外接模型需在助教中配置。不会附带工程文件。</small>
      </div>
    </section>
    <section className="card stack-md">
      <h3>复习计划</h3>
      {!weak.length && <p>计算有误或解释待补时，这里会自动列出对应练习。换条件通过并完成自查后移出。</p>}
      {weak.map(k=><div className="st-row" key={k}><button className="btn" onClick={()=>pick(k)}>{defenseLabels[k]}</button><p>{all[k].q.hint}</p></div>)}
    </section>
  </div>;
}
