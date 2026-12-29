import { DesignDrawing } from './DesignDrawing';
import {
  REV_B_SCHEMES,
  assessDesign,
  assessTradeoff,
  brief,
  designFields,
  designText,
  downloadRecord,
  editDesign,
  fmt,
  limits,
  nodes,
  pins,
  put,
  type Rev,
} from '../data/studio';

export function StudioDesign({
  rev,
  a,
  original,
  tradeoff = [],
  save,
  saveTradeoff,
  go,
  defend,
  openWave,
}: {
  rev: Rev;
  a: string[];
  original: string[];
  tradeoff?: string[];
  save: (a: string[]) => void;
  saveTradeoff?: (t: string[]) => void;
  go: (v: Rev) => void;
  defend: () => void;
  openWave?: () => void;
}) {
  const spec = brief(rev);
  const g = assessDesign(a, rev);
  const old = assessDesign(original, 'B');
  const tf = assessTradeoff(tradeoff);
  const edit = (i: number, v: string) => save(editDesign(a, i, v));
  const editTf = (i: number, v: string) => {
    if (!saveTradeoff) return;
    saveTradeoff(put(put(tradeoff, i, v, 6), 5, '', 6));
  };
  const input = (i: number, label: string, note: string) => (
    <label className="st-field" key={label}>
      {label}
      <input
        aria-label={label}
        inputMode="decimal"
        autoComplete="off"
        maxLength={15}
        value={a[i] ?? ''}
        onChange={e => edit(i, e.target.value)}
      />
      <small>{note}</small>
    </label>
  );

  return (
    <div className="stack-md">
      <div className="st-bar">
        <div className="st-switch">
          {(['A', 'B'] as const).map(v => (
            <button key={v} className="btn" aria-pressed={v === rev} onClick={() => go(v)}>
              Rev {v} · {brief(v).vin} V
            </button>
          ))}
        </div>
        <div className="flex-row flex-wrap" style={{ gap: '8px' }}>
          {openWave && (
            <button className="btn btn-sm" onClick={openWave}>
              联动动态波形分析
            </button>
          )}
          <button className="btn btn-sm" onClick={() => downloadRecord('HW-AFE-Rev-' + rev, designText(a, rev, tradeoff))}>
            导出本版记录
          </button>
        </div>
      </div>

      {rev === 'B' && (
        <section className="card stack-md" aria-label="设计可行性证明与多方案对比">
          <div className="st-bar">
            <h2>00　设计可行性数学证明与多方案权衡（Rev B 架构决策）</h2>
            <span className={`badge ${tf.passed ? 'badge-green' : 'badge-accent'}`}>
              {tf.passed ? '可行性证明已通过 ✓' : '高级研发必修 · 先证明再画图'}
            </span>
          </div>
          <p>
            输入满量程 15 V，输出须在 2.90～3.10 V 内。R1、R2 各有 ±1% 容差，最坏空载分压电流 ≤ 180 µA，直采源阻 ≤ 12 kΩ。先判断这两只电阻能否同时满足要求。
          </p>

          <div className="st-table">
            <table aria-label="Rev B 多方案架构对比表">
              <thead>
                <tr>
                  <th>候选架构</th>
                  <th>评审结论</th>
                  <th>BOM 成本</th>
                  <th>耗流与功耗</th>
                  <th>精度与可靠性权衡</th>
                </tr>
              </thead>
              <tbody>
                {REV_B_SCHEMES.map(sc => (
                  <tr key={sc.id}>
                    <td style={{ textAlign: 'left' }}>
                      <strong>{sc.name}</strong>
                      <div style={{ fontSize: '12px', color: 'var(--muted)' }}>{sc.topology}</div>
                    </td>
                    <td>
                      <span className={`badge ${sc.feasible ? 'badge-green' : ''}`}>
                        {tf.submitted ? (sc.feasible ? (sc.id === 'ext-adc' ? '待选型验证' : '模型可行') : '无可行解') : '待评审'}
                      </span>
                    </td>
                    <td>{sc.bomCost}</td>
                    <td>{sc.quiescentCurrent}</td>
                    <td style={{ textAlign: 'left', fontSize: '13px' }}>
                      {tf.submitted && <div>{sc.accuracy}</div>}
                      <div>{sc.reliability}</div>
                      {tf.submitted && <p>{sc.verdict}</p>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {saveTradeoff && (
            <div className="stack-sm">
              <h3>亲手完成直采不可行性证明</h3>
              <details>
                <summary>查看不等式证明思路</summary>
                <p>
                  1）满足 −1% 偏差下空载电流 ≤ 180 µA，总阻值至少为 R<sub>total,min</sub> = 15 V / (180 µA × 0.99)。
                </p>
                <p>
                  2）分压比 k = R2 / (R1 + R2) 即使忽略容差也至少需 k<sub>min</sub> = 2.90 / 15 ≈ 0.1933。因 k(1−k) 在 (0, 0.5) 单调递增，标称等效源阻 R<sub>th</sub> = k(1−k)·R<sub>total</sub> 存在严格下界。
                </p>
              </details>
              <div className="st-grid">
                <label className="st-field">
                  最小总阻值 R_total,min / kΩ
                  <input
                    aria-label="最小总阻值 R_total,min"
                    inputMode="decimal"
                    maxLength={15}
                    value={tradeoff[0] ?? ''}
                    placeholder="保留两位小数"
                    onChange={e => editTf(0, e.target.value)}
                  />
                  <small>允许误差 ±0.15 kΩ</small>
                </label>
                <label className="st-field">
                  标称源阻理论下限 R_th,min / kΩ
                  <input
                    aria-label="标称源阻理论下限 R_th,min"
                    inputMode="decimal"
                    maxLength={15}
                    value={tradeoff[1] ?? ''}
                    placeholder="保留两位小数"
                    onChange={e => editTf(1, e.target.value)}
                  />
                  <small>允许误差 ±0.15 kΩ</small>
                </label>
              </div>
              <div className="st-grid">
                <div className="st-block stack-sm">
                  <strong>可行性结论</strong>
                  <div className="st-switch">
                    {[
                      ['feasible', '纯调电阻可同时满足全部指标'],
                      ['infeasible', '纯调阻数学无解（下限 > 12 kΩ），须改架构'],
                    ].map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        className="btn btn-sm"
                        aria-pressed={tradeoff[2] === val}
                        onClick={() => editTf(2, val)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="st-block stack-sm">
                  <strong>推荐的候选架构</strong>
                  <div className="st-switch">
                    {REV_B_SCHEMES.map(sc => (
                      <button
                        key={sc.id}
                        type="button"
                        className="btn btn-sm"
                        aria-pressed={tradeoff[3] === sc.id}
                        onClick={() => editTf(3, sc.id)}
                      >
                        {sc.name.split(' · ')[0]}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <label className="st-field">
                多方案权衡说明（至少 12 字，解释取舍和新架构的代价。文字由你自行复核）
                <textarea
                  rows={2}
                  maxLength={400}
                  value={tradeoff[4] ?? ''}
                  onChange={e => editTf(4, e.target.value)}
                />
              </label>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!tf.ready || tf.submitted}
                onClick={() => saveTradeoff(put(tradeoff, 5, 'checked', 6))}
              >
                核对可行性证明与方案权衡
              </button>
              {tf.submitted && (
                <div className="st-callout" role="status">
                  <strong>{tf.passed ? '可行性证明与方案权衡通过' : '请复核以下推导项'}</strong>
                  {tf.checks.map(([name, ok, detail]) => (
                    <div key={name} style={{ fontSize: '13.5px', marginTop: '4px' }}>
                      <b className={ok ? 'text-green' : 'text-amber'}>{ok ? '✓' : '×'} {name}：</b>
                      {detail}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      <section className="card stack-md">
        <div className="st-bar">
          <h2>模拟采集前端 · {spec.vin} V 量程（Rev {rev}）</h2>
          <span className="badge badge-accent">通用产品硬件设计 · 纸面推演</span>
        </div>
        <p>{spec.change}</p>
        <div className="st-metrics">
          {[
            ['满量程输出', '2.90～3.10 V'],
            ['空载分压电流', '≤ 180 µA'],
            ['标称时间常数', '≥ 120 µs'],
            ['最慢 t90', '≤ 460 µs'],
          ].map(([k, v]) => (
            <div key={k}>
              <small>{k}</small>
              <strong>{v}</strong>
            </div>
          ))}
        </div>
        <p>
          输入从 0 跳到 {spec.vin} V，滤波后从 SENSE 送入 3.3 V ADC。设计一个两电阻分压、一阶低通网络。本步按 25 °C 的电阻 ±1%、电容 ±10% 核算，t90 指到达各自稳态变化量的 90%。忽略源内阻和 ADC 量化。Rev B 通过后，还要在手册选型与设计评审复核 −40 至 85 °C 下的分压和输出裕量。
        </p>
        {rev === 'B' &&
          (assessDesign(original, 'A').passed ? (
            <div className="st-callout">
              把旧版接到新规格，输出上界的线性估算为 {fmt(old.high, 3)} V，等效源阻抗上界为 {fmt(old.rmax, 2)} kΩ。请在纸面找出越限项。
              {!a.some(Boolean) && (
                <button className="btn btn-sm" onClick={() => save([...original.slice(0, 10)])}>
                  沿用 A 版选型和接线
                </button>
              )}
            </div>
          ) : (
            <p className="st-callout">
              你可以先试 B 版。完成 A 版后，这里会自动比较原设计在新条件下的风险。
            </p>
          ))}
        {rev === 'B' && <p className="st-callout">外置 ADC 可作为候选架构。以下统一用 MCU 片内 ADC 模型做定量验证，比较直采和缓冲两种接法。完整的 B 版训练还需通过上方的可行性证明。</p>}
        <h3>01　选输入级，定元件值</h3>
        <div className="st-grid">
          {[
            ['direct', '直接采样', '成本低。源阻抗上限 ' + spec.direct + ' kΩ，输入漏电 ±1 µA。'],
            ['buffer', '加单位增益缓冲', '增加器件与供电。源阻抗上限 80 kΩ，漏电 ±0.1 µA，失调 ±3 mV。'],
          ].map(([v, t, h]) => (
            <button className="st-choice" key={v} aria-pressed={a[0] === v} onClick={() => edit(0, v)}>
              <strong>{t}</strong>
              <span>{h}</span>
            </button>
          ))}
        </div>
        <p className="text-muted">
          均为本题假设。缓冲器按理想跟随处理，仅计入所列误差。真实器件还要核对输入共模、输出摆幅、带宽和稳定性。
        </p>
        <div className="st-grid st-three">
          {input(1, 'R1 上臂 / kΩ', '1～220，±1%')}
          {input(2, 'R2 下臂 / kΩ', '1～220，±1%')}
          {input(3, 'C1 / nF', '1～100，±10%')}
        </div>
        <h3>02　分配节点</h3>
        <p>两端允许互换。输入级已连接 SENSE 与 ADC，以下网络清单随你的接线更新。</p>
        <div className="st-grid st-three">
          {['R1', 'R2', 'C1'].map((p, i) => (
            <div key={p} className="st-block">
              <strong>
                {p}　{a[1 + i] || '—'} {i === 2 ? 'nF' : 'kΩ'}
              </strong>
              <div className="st-grid">
                {pins.slice(i * 2, i * 2 + 2).map((pin, j) => {
                  const k = 4 + i * 2 + j;
                  return (
                    <label className="st-field" key={pin}>
                      {pin}
                      <select value={a[k] ?? ''} onChange={e => edit(k, e.target.value)}>
                        <option value="">未连</option>
                        {nodes.map(n => (
                          <option key={n}>{n}</option>
                        ))}
                      </select>
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
        <div className="st-net">
          {nodes.map(n => (
            <div key={n}>
              <b>{n}</b>
              {pins.filter((_, i) => a[i + 4] === n).join(' · ') || '—'}
            </div>
          ))}
        </div>
        <h3>03　最坏情况计算</h3>
        <p>
          按题设保守包络判分。分压比上下界分别叠加最大输入误差，漏电项统一使用最大并联阻抗。空载耗流忽略漏电，电容只影响动态。
        </p>
        <details>
          <summary>查看列式和单位</summary>
          <p>
            先令分子所在下臂变小、上臂变大，得到最小分压比，最大比反过来。输出为 VIN × 分压比，再减去或加上误差幅度。
          </p>
          <p>
            Rth = R1 × R2 / (R1 + R2)。最大值取两臂同时 +1%。漏电误差为 |I| × Rth,max，再加失调绝对值。µA × kΩ 得 mV。
          </p>
          <p>
            最大空载电流 = VIN / 最小总阻值。τ = Rth × C，kΩ × nF 得 µs。最慢 t90 = ln(10) × 最大 Rth × 最大 C。
          </p>
        </details>
        <div className="st-grid">
          {designFields.map((label, i) => input(10 + i, label, '允许误差 ±' + limits[i]))}
        </div>
        {[
          '方案取舍与风险' + (rev === 'B' ? '（写明 A 版哪些假设失效）' : ''),
          '复测计划（测点、参考地、工况与合格范围）',
        ].map((v, i) => (
          <label className="st-field" key={i}>
            {v}
            <textarea
              rows={3}
              value={a[14 + i] ?? ''}
              maxLength={400}
              onChange={e => edit(14 + i, e.target.value)}
            />
          </label>
        ))}
        <small>
          两项各写至少 12 字，避免重复占位。文字只检查填写情况，需自行复核或交给助教追问。记录存入本地备份，请去除敏感内容。
        </small>
        <button
          className="btn btn-primary"
          disabled={!g.ready || g.submitted}
          onClick={() => save(put(a, 16, 'reviewed', 17))}
        >
          提交 {rev} 版评审
        </button>
        {!g.ready && <small>请完成选型、接线、四项数值与两份说明，检查器件值是否在范围内。</small>}
      </section>
      {g.submitted && (
        <section className="card stack-md" role="status">
          <h2>
            {g.passed ? '客观项通过' : '请修订'} · {g.checks.filter(c => c[1]).length}/{g.checks.length}
          </h2>
          {g.checks.slice(0, 4).every(v => v[1]) && <DesignDrawing a={a} rev={rev} />}
          <p>以下数值按目标拓扑核算。接线有误时不能把它们当成实测值。修改答案后请重新提交。</p>
          {g.checks.map(([label, ok, ex]) => (
            <div key={label} className="st-row">
              <b className={ok ? 'text-green' : 'text-amber'}>
                {ok ? '通过' : '复核'} · {label}
              </b>
              <p>{ex}</p>
            </div>
          ))}
          {g.passed && (
            <button className="btn btn-primary" onClick={() => (rev === 'A' ? go('B') : defend())}>
              {rev === 'A' ? '进入 B 版需求变更' : '进入连续技术答辩'}
            </button>
          )}
        </section>
      )}
    </div>
  );
}
