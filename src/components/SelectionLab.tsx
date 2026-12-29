import { useState } from 'react';
import { BookOpen, ArrowUpRight } from 'lucide-react';
import { candidates, industrialBudget, selectionBudget, selectionState } from '../data/selectionLab';
import type { ProductSpec } from '../data/productSpec';
import { fmt } from '../data/studio';
import './productPractice.css';

export function SelectionLab({ answers, save, spec, project }: {
  answers: string[]; save: (v: string[]) => void; spec: ProductSpec; project: () => void;
}) {
  const state = selectionState(answers);
  const [index, pick] = useState(() => state.rows[0].passed && !state.rows[1].passed ? 1 : 0);
  const [temp, setTemp] = useState(85);
  const row = state.rows[index];
  const { part } = row;
  const b = selectionBudget(spec, index, temp);
  const envelope = industrialBudget(spec);
  const scale = (v: number) => Math.max(0,Math.min(100,(v - 2.85) / .30 * 100));
  return <div className="stack-md st-practice">
    <section className="card stack-md">
      <div className="st-bar">
        <h2>U_BUF 选型　两颗运放能直接互换吗？</h2>
        <span className="badge badge-accent">手册核算 {state.count}/2</span>
      </div>
      <p>缓冲器接在分压节点与 ADC 之间。初筛目标为单通道静态电流 ≤ 200 µA、输入失调幅值 ≤ 3 mV。先按各自手册的测试条件筛查，再考虑本板 3.3 V 供电和 3 V 满量程。</p>
      <div className="st-switch">
        {candidates.map((c,i) => <button key={c.name} className="btn" aria-pressed={i === index} onClick={() => pick(i)}>
          {c.name}{state.rows[i].passed ? ' ✓' : ''}</button>)}
      </div>
      <div className="st-block">
        <div className="st-bar"><b>{part.maker} · {part.name}</b>
          <a className="lab-source" href={part.link} target="_blank" rel="noopener noreferrer">
            <BookOpen size={15} /> {part.edition} <ArrowUpRight size={15} /></a>
        </div>
        <div className="st-row"><b>单通道 IQ</b><span>典型 {part.typical} µA，最大 {part.iq} µA<br/><small>{part.iqCondition}</small></span></div>
        <div className="st-row"><b>输入失调 |VOS|</b><span>上限 {fmt(part.offset,3)} mV，温漂幅值 {part.drift} µV/°C（{part.bounded ? '最大' : '典型'}）<br/><small>{part.offsetCondition}</small></span></div>
      </div>
      <h3>查表计算　5.5 V 空载功耗与 25 → 85 °C 失调变化</h3>
      <div className="st-grid">
        {row.answers.map((a,i) => <label key={i} className="st-field">
          {a.label}
          {i < 2 ? <input value={row.values[i]} inputMode="decimal" maxLength={16} placeholder={i ? '仅填温度引入的增量' : '保留三位小数'} onChange={e=>save(row.edit(i,e.target.value))}/>
            : <select value={row.values[i]} onChange={e=>save(row.edit(i,e.target.value))}>
              <option value="">先看测试条件再选</option>
              {i === 2 ? <><option value="max">该温区最大值</option><option value="typ">仅典型值</option></>
                : ['输入失调','静态电流','均满足'].map(c=><option key={c}>{c}</option>)}
            </select>}
          {row.submitted && <small className={a.ok ? 'text-green' : 'lab-alert'}>{a.ok ? '✓ ' : '需修正 · '}{a.hint} → {a.result}</small>}
        </label>)}
      </div>
      <div className="st-switch">
        <button type="button" className="btn btn-primary" disabled={!row.values.every(Boolean)} onClick={()=>save(row.submit())}>核对选型计算</button>
        {row.passed && !state.passed && <button className="btn" onClick={()=>pick(1-index)}>核算另一颗运放</button>}
        {state.passed && <button className="btn" onClick={project}>去独立项目提交替代方案 →</button>}
      </div>
      {row.submitted && <div role="status" className="st-callout"><b>{row.passed ? '本题核算通过' : '检查上方标出的条件'}</b><p>{part.gap}</p></div>}
    </section>
    <section className="card stack-md">
      <div className="st-bar"><h2>温漂与误差预算</h2><small>{spec.ready ? spec.board : '参考设计'} · {spec.r1} kΩ / {spec.r2} kΩ / {spec.c1} nF</small></div>
      <p>调整温度，观察 {part.name} 跟随器在 15 V 输入时的输出范围。此处把手册数据代入简化模型，仅估算敏感度。{b.estimated && <b> 当前温漂只有典型值，不能作为最坏情况保证。</b>}</p>
      <div className="lab-temp">
        <output>{temp} °C</output><input aria-label="估算环境温度" type="range" min={-40} max={85} value={temp} onChange={e=>setTemp(+e.target.value)}/>
        <div className="st-switch">{[-40,25,85].map(t=><button key={t} className="btn btn-sm" aria-pressed={temp===t} onClick={()=>setTemp(t)}>{t} °C</button>)}</div>
      </div>
      <div className="st-block" role="img" aria-label={'输出估算 '+fmt(b.low)+' 到 '+fmt(b.high)+' V，距限值最近 '+fmt(b.margin,1)+' mV'}>
        <div className="st-bar"><b>输出窗口　{fmt(b.low)} – {fmt(b.high)} V</b><b className={b.margin<0?'lab-alert':'text-accent'}>最小裕量 {fmt(b.margin,1)} mV</b></div>
        <div className="lab-volts"><div style={{ left:scale(b.low)+'%',width:(scale(b.high)-scale(b.low))+'%' }} /></div>
        <div className="st-bar lab-scale"><small>2.90 V</small><small>3.00 V</small><small>3.10 V</small></div>
      </div>
      <div className="st-metrics">
        <div>分压最大电流<strong>{fmt(b.current,3)} µA</strong><small className={b.current>180?'lab-alert':''}>{b.current>180?'超出':'未超出'} 180 µA 限值</small></div>
        <div>失调幅值<strong>{fmt(b.vos,3)} mV</strong><small>{b.estimated ? '典型漂移估算' : '手册条件推算'}</small></div>
        <div>设计 t90 · ±10%<strong>{fmt(b.tDesign,2)} µs</strong><small>{b.tDesign<=460?'未超出':'超出'} 460 µs 目标</small></div>
        <div>BOM t90 · ±5%<strong>{fmt(b.tBom,2)} µs</strong><small>使用选料容差复核</small></div>
      </div>
      {(b.margin < 0 || b.vos > 3) && <p className="text-amber" role="status">
        {b.margin < 0 ? '当前候选的输出估算越界。' : '输出估算仍在窗口内，但候选失调超出 ±3 mV 的分项预算。'}
        {b.estimated ? '此结果使用典型温漂，须另取保证值或复测。' : '需要复核实际供电和共模条件。'}</p>}
      <div className="st-block stack-sm">
        <div className="st-bar"><h3>整板评审用哪组数据？</h3>
          <b className={envelope.passed?'text-green':'lab-alert'}>{envelope.passed?'设计预算内':'需调整设计'}</b></div>
        <p>上方看单颗候选料，下表核对整板指标。按全温失调 ±3 mV、漏电 ±0.1 µA 的设计预算计算，电阻各按 ±1% 和 25 ppm/°C，C1 按 ±10% 设计容差。实际选料还需要另查保证值。</p>
        <div className="st-table"><table className="lab-budget" aria-label="评审温度角点">
          <thead><tr><th>温度<br/>°C</th><th>最大电流<br/>µA</th><th>输出范围<br/>V</th><th>最慢 t90<br/>µs</th></tr></thead>
          <tbody>{envelope.corners.map(r=><tr key={r.t}>
            <td>{r.t}</td><td className={r.current>180?'lab-alert':''}>{fmt(r.current,3)}</td>
            <td className={r.margin<0?'lab-alert':''}>{fmt(r.low,4)}–<wbr/>{fmt(r.high,4)}</td>
            <td className={r.tDesign>460?'lab-alert':''}>{fmt(r.tDesign,2)}</td>
          </tr>)}</tbody>
        </table></div>
        <small>从 25 °C 降至 −40 °C，温差 65 °C，比升至 85 °C 多 5 °C。按此模型，冷端的电阻偏移预算更大。</small>
        {envelope.issues.map(line=><p key={line} className="text-amber">{line}</p>)}
      </div>
      <details><summary>展开计算过程与台架复核方法</summary>
        <ol>
          <li>每只电阻可独立偏移。上下界系数为 1.01 × (1 + 25 ppm/°C × |ΔT|) 与 0.99 × (1 − 25 ppm/°C × |ΔT|)，参考温度 25 °C。分压电流最大取两只都低。</li>
          <li>用当前阻值验算冷端。R1 与 R2 同取下限时，总阻从 {fmt(spec.r1+spec.r2,4)} kΩ 降至 {fmt(spec.vin*1000/envelope.worst.current,4)} kΩ，分压支路电流为 {spec.vin} V ÷ 总阻 ≈ {fmt(envelope.worst.current,4)} µA。该电流不包括运放电源电流。</li>
          <li>V = 15 × R2 / (R1 + R2)。R1 高、R2 低得到下界，反过来得到上界。两只同比例变化时比值不变。</li>
          <li>候选料按 |VOS| + |温漂| × |ΔT| 估算失调。整板表格用固定的 3 mV 全温失调预算，两种算法都另加漏电项 0.1 µA × (R1∥R2)最大值。</li>
          <li>R1 和 R2 同取上限时，等效源阻最大。t90 = ln(10) × (R1∥R2)最大值 × C1最大值。设计时留 ±10%，选料后按 ±5% 复算，未含电容温度变化。</li>
          <li>在本板供电下分点记录 TP_SENSE、运放输出和 ADC 端。输入正常、输出削顶时先核对共模范围、负载与摆幅。分别测静态和连续采样下的支路电流，再核对封装脚序、R_ISO 两侧过冲与建立时间。</li>
        </ol>
      </details>
    </section>
  </div>;
}
