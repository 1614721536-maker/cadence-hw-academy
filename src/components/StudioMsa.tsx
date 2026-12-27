import { fmt, numberOf, put } from '../data/studio';
import { study, msaColumns, msaStatus } from '../data/studioMsa';

export function StudioMsa({a,save,calibrate}:{a:string[];save:(a:string[])=>void;calibrate:()=>void}) {
  const second=a[12]==='2', start=second?6:0;
  const s=study(second), g=msaStatus(a.slice(start),second);
  const change=(i:number,v:string)=>save(put(put(a,start+i,v,13),start+5,'',13));
  const ready=msaColumns.every((_,i)=>Number.isFinite(numberOf(a[start+i]))) && !!a[start+4];
  return <section className="card stack-md">
    <div className="st-bar"><h2>同一块金板很稳定，换人测也可靠吗？</h2>
      <button className="btn btn-sm" onClick={calibrate}>回看 ATE 通道校准</button></div>
    <p>规格 2.000 V ±20 mV，公差全宽 40 mV。同一操作员对金板连续测量 30 次，样本标准差 0.40 mV。先算 6 倍标准差占公差的百分比。这一组数据只能描述同条件短期重复性。</p>
    <div className="st-switch">{['原流程','改进后复测'].map((v,i)=><button key={v} className="btn" aria-pressed={second===!!i}
      onClick={()=>save(put(a,12,String(i+1),13))}>{v}{msaStatus(a.slice(6*i),!!i).passed?' ✓':''}</button>)}</div>
    <p>下面是独立的交叉试验。两名操作员按打乱的顺序各测三块样件两次，模拟结果按样件重排。表中为相对 2.000 V 的偏差，单位 mV。负值表示低于 2.000 V。</p>
    <div className="st-table"><table><thead><tr><th>样件</th><th>甲 ①</th><th>甲 ②</th><th>乙 ①</th><th>乙 ②</th></tr></thead>
      <tbody>{s.rows.map((p,i)=><tr key={i}><th>P0{i+1}</th>{p.flat().map((v,j)=><td key={j}>{fmt(v,2)}</td>)}</tr>)}</tbody>
    </table></div>
    <div className="st-callout">本题保留“样件 × 操作员”交互项。已算出操作员均方 {fmt(s.msOp)} mV²、交互均方 {fmt(s.msInt)} mV²。仅按本题规则判断 6σ 占全宽是否小于 10%。</div>
    <details><summary>展开计算步骤与适用范围</summary>
      <ol>
        <li>同一人同一样件的两次读数为一组。每组求两数之差的平方除以 2，再对六组取平均，得到重复性方差 E。</li>
        <li>操作员方差 = (操作员均方 − 交互均方) / 6。交互方差 = (交互均方 − E) / 2。分别把负估计截为零，再相加得到再现性方差 R。</li>
        <li>总测量标准差 = √(E + R)。6 倍总标准差除以 40 mV 再乘 100，得到占公差百分比。不要把单板的 0.40 mV 搬到这张表。</li>
      </ol>
      <p>这是平衡随机效应模型的小样本练习。实际需选代表性样件，核查交互、偏倚、稳定性与估计不确定性，不能据此批准量产。</p>
      <a href="https://support.minitab.com/en-us/minitab/help-and-how-to/quality-and-process-improvement/measurement-system-analysis/how-to/gage-study/crossed-gage-r-r-study/methods-and-formulas/gage-r-r-table/" target="_blank" rel="noreferrer">Minitab · 交叉 GR&amp;R 公式 ↗</a>
    </details>
    <div className="st-grid">{msaColumns.map((v,i)=><label key={v} className="st-field">{v}
      <input inputMode="decimal" value={a[start+i]??''} maxLength={14} onChange={e=>change(i,e.target.value)}/>
      <small>{i===1||i===2?'方差填到三位小数':'百分比填到两位小数'}</small></label>)}</div>
    <div className="st-switch">{[['beyond','达到或超出 10%，需整改'],['within','低于 10%，仅本项达标']].map(([k,t])=>
      <button className="btn" key={k} aria-pressed={a[start+4]===k} onClick={()=>change(4,k)}>{t}</button>)}</div>
    <button className="btn btn-primary" disabled={!ready||g.submitted} onClick={()=>save(put(a,start+5,'graded',13))}>核对测量分析</button>
    {g.submitted && <div className="st-callout" role="status"><b>{g.passed?'本组通过':'请复核'} · {g.marks.filter(Boolean).length}/5</b>
      <p>单板 6σ 占比 6%。交叉试验重复性方差 {fmt(s.repeat)}，操作员方差 {fmt(s.op)}，交互方差 {fmt(s.mix)}，再现性方差 {fmt(s.mix+s.op)}，单位均为 mV²。</p>
      <p>合成标准差 {fmt(s.grr)} mV，总占比 {fmt(s.pct,2)}%。{second?'复测中人员差异变小。还需评估工位、时段和实际装夹差异。':'短期抖动小依然可能跨人超限。对照装夹位置、接触压力和操作顺序，统一流程后复测。'}</p>
      {!second && <button className="btn" onClick={()=>save(put(a,12,'2',13))}>切到改进后复测</button>}</div>}
  </section>;
}
