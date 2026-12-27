import { DesignDrawing } from './DesignDrawing';
import { assessDesign, brief, pins, nodes, limits, designFields, editDesign, put, designText, downloadRecord, fmt, type Rev } from '../data/studio';

export function StudioDesign({rev, a, original, save, go, defend}: {
  rev:Rev; a:string[]; original:string[]; save:(a:string[])=>void; go:(v:Rev)=>void; defend:()=>void;
}) {
  const spec=brief(rev), g=assessDesign(a,rev), old=assessDesign(original,'B');
  const edit=(i:number,v:string)=>save(editDesign(a,i,v));
  const input=(i:number,label:string,note:string)=><label className="st-field" key={label}>
    {label}<input aria-label={label} inputMode="decimal" autoComplete="off" maxLength={15} value={a[i]??''} onChange={e=>edit(i,e.target.value)}/>
    <small>{note}</small></label>;
  return <div className="stack-md">
    <div className="st-bar">
      <div className="st-switch">{(['A','B'] as const).map(v=><button key={v} className="btn" aria-pressed={v===rev}
        onClick={()=>go(v)}>Rev {v} · {brief(v).vin} V</button>)}</div>
      <button className="btn btn-sm" onClick={()=>downloadRecord('ATE-Rev-'+rev,designText(a,rev))}>导出本版记录</button>
    </div>
    <section className="card stack-md">
      <div className="st-bar"><h2>ATE 采集板 · {spec.vin} V 量程</h2><span className="badge badge-accent">纸面设计 · 不接实板</span></div>
      <p>{spec.change}</p>
      <div className="st-metrics">{[
        ['满量程输出','2.90～3.10 V'], ['空载分压电流','≤ 180 µA'], ['标称时间常数','≥ 120 µs'], ['最慢 t90','≤ 460 µs']
      ].map(([k,v])=><div key={k}><small>{k}</small><strong>{v}</strong></div>)}</div>
      <p>输入从 0 跳到 {spec.vin} V，滤波后从 SENSE 送入 3.3 V ADC。设计一个两电阻分压、一阶低通网络。按最坏容差核算，t90 指到达各自稳态变化量的 90%。忽略源内阻和 ADC 量化。</p>
      {rev==='B' && (assessDesign(original,'A').passed ?
        <div className="st-callout">把旧版接到新规格，输出上界的线性估算为 {fmt(old.high,3)} V，等效源阻抗上界为 {fmt(old.rmax,2)} kΩ。请在纸面找出越限项。
          {!a.some(Boolean) && <button className="btn btn-sm" onClick={()=>save([...original.slice(0,10)])}>沿用 A 版选型和接线</button>}</div>
        : <p className="st-callout">你可以先试 B 版。完成 A 版后，这里会自动比较原设计在新条件下的风险。</p>)}
      <h3>01　选输入级，定元件值</h3>
      <div className="st-grid">{[
        ['direct','直接采样','成本低。源阻抗上限 '+spec.direct+' kΩ，输入漏电 ±1 µA。'],
        ['buffer','加单位增益缓冲','增加器件与供电。源阻抗上限 80 kΩ，漏电 ±0.1 µA，失调 ±3 mV。']
      ].map(([v,t,h])=><button className="st-choice" key={v} aria-pressed={a[0]===v} onClick={()=>edit(0,v)}>
        <strong>{t}</strong><span>{h}</span></button>)}</div>
      <p className="text-muted">均为本题假设。缓冲器按理想跟随处理，仅计入所列误差。真实器件还要核对输入共模、输出摆幅、带宽和稳定性。</p>
      <div className="st-grid st-three">
        {input(1,'R1 上臂 / kΩ','1～220，±1%')}{input(2,'R2 下臂 / kΩ','1～220，±1%')}{input(3,'C1 / nF','1～100，±10%')}
      </div>
      <h3>02　分配节点</h3>
      <p>两端允许互换。输入级已连接 SENSE 与 ADC，以下网络清单随你的接线更新。</p>
      <div className="st-grid st-three">{['R1','R2','C1'].map((p,i)=><div key={p} className="st-block">
        <strong>{p}　{a[1+i] || '—'} {i===2?'nF':'kΩ'}</strong>
        <div className="st-grid">{pins.slice(i*2,i*2+2).map((pin,j)=>{
          const k=4+i*2+j;
          return <label className="st-field" key={pin}>{pin}
            <select value={a[k]??''} onChange={e=>edit(k,e.target.value)}><option value="">未连</option>
              {nodes.map(n=><option key={n}>{n}</option>)}</select></label>;
        })}</div></div>)}</div>
      <div className="st-net">{nodes.map(n=><div key={n}><b>{n}</b>{pins.filter((_,i)=>a[i+4]===n).join(' · ') || '—'}</div>)}</div>
      <h3>03　最坏情况计算</h3>
      <p>按题设保守包络判分。分压比上下界分别叠加最大输入误差，漏电项统一使用最大并联阻抗。空载耗流忽略漏电，电容只影响动态。</p>
      <details><summary>查看列式和单位</summary>
        <p>先令分子所在下臂变小、上臂变大，得到最小分压比，最大比反过来。输出为 VIN × 分压比，再减去或加上误差幅度。</p>
        <p>Rth = R1 × R2 / (R1 + R2)。最大值取两臂同时 +1%。漏电误差为 |I| × Rth,max，再加失调绝对值。µA × kΩ 得 mV。</p>
        <p>最大空载电流 = VIN / 最小总阻值。τ = Rth × C，kΩ × nF 得 µs。最慢 t90 = ln(10) × 最大 Rth × 最大 C。</p>
      </details>
      <div className="st-grid">{designFields.map((label,i)=>input(10+i,label,'允许误差 ±'+limits[i]))}</div>
      {['方案取舍与风险'+(rev==='B'?'（写明 A 版哪些假设失效）':''),'复测计划（测点、参考地、工况与合格范围）'].map((v,i)=>
        <label className="st-field" key={i}>{v}<textarea rows={3} value={a[14+i]??''} maxLength={400} onChange={e=>edit(14+i,e.target.value)}/></label>)}
      <small>两项各写至少 12 字，避免重复占位。文字只检查填写情况，需自行复核或交给助教追问。记录存入本地备份，请去除敏感内容。</small>
      <button className="btn btn-primary" disabled={!g.ready || g.submitted} onClick={()=>save(put(a,16,'reviewed',17))}>提交 {rev} 版评审</button>
      {!g.ready && <small>请完成选型、接线、四项数值与两份说明，检查器件值是否在范围内。</small>}
    </section>
    {g.submitted && <section className="card stack-md" role="status">
      <h2>{g.passed?'客观项通过':'请修订'} · {g.checks.filter(c=>c[1]).length}/{g.checks.length}</h2>
      {g.checks.slice(0,4).every(v=>v[1]) && <DesignDrawing a={a} rev={rev}/>}
      <p>以下数值按目标拓扑核算。接线有误时不能把它们当成实测值。修改答案后请重新提交。</p>
      {g.checks.map(([label,ok,ex])=><div key={label} className="st-row"><b className={ok?'text-green':'text-amber'}>{ok?'通过':'复核'} · {label}</b><p>{ex}</p></div>)}
      {g.passed && <button className="btn btn-primary" onClick={()=>rev==='A'?go('B'):defend()}>{rev==='A'?'进入 B 版需求变更':'进入技术答辩'}</button>}
    </section>}
  </div>;
}
