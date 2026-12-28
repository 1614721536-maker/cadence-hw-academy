import { useState } from 'react';
import { CheckCircle2, Gauge, RotateCcw } from 'lucide-react';
import { BOARD_AFE_PARTS, c1Budget } from '../data/afeParts';
import { faultBoard, faultProgress, newFaultSession } from '../data/afeFault';
import type { ProductSpec } from '../data/productSpec';
import { fmt } from '../data/studio';
import { AfeCircuit } from './AfeCircuit';
import './afeTraining.css';

const failures = ['漏装或开路', '短接或旁路', '改值或换料'];

export function AfePath({ spec }: { spec: ProductSpec }) {
  const [part, pick] = useState(0);
  const [mode, setMode] = useState(0);
  const [reveal, show] = useState(false);
  const p = BOARD_AFE_PARTS[part];
  const caps = c1Budget(spec);
  return (
    <div className="stack-sm afe-lab">
      <h3>01　逐件推演与故障复测</h3>
      <small>从左到右跟踪信号。TP_AMP 是运放输出焊盘，TP_ADC 是 PA0 一侧的测点，旧版标为 TP_BUF。测点名称是本题标记，请按自己的网表确认。</small>
      <div className="afe-route" role="group" aria-label="按信号路径选择器件">
        {BOARD_AFE_PARTS.map((item, i) => (
          <button className="st-choice" type="button" key={item.ref} aria-pressed={i === part}
            onClick={() => { pick(i); show(false); }}>
            <b>{item.ref}</b><span>{item.name}</span>
          </button>
        ))}
      </div>
      <AfeCircuit active={p.ref} />
      <div className="st-block stack-sm">
        <div className="st-bar">
          <b>{p.ref} · {p.value(spec)} · {p.pkg}</b>
          <span className="mono">{p.nodes}</span>
        </div>
        <p>{p.selectionBasis}</p>
        <div className="st-callout">{p.normal(spec)}</div>
        {p.ref === 'C1' && (
          <div>
            <strong>最慢 t90 的两次核算</strong>
            <p>电阻取 +1%，t90 = ln(10) × τ × 1.01 × 电容容差系数。对照设计限值 460 µs。</p>
            <div className="st-grid">
              {([['设计裕量 ±10%', caps.design], ['BOM 复核 ±5%', caps.bom]] as const).map(([label, time]) =>
                <div key={label} className={time <= 460 ? 'callout callout-green' : 'callout callout-amber'}>
                  {label}　{fmt(time, 2)} µs · {time <= 460 ? '限值内' : '超限'}
                </div>
              )}
            </div>
          </div>
        )}
        <div className="st-switch" role="group" aria-label="故障类型">
          {failures.map((label, i) => (
            <button type="button" key={label} aria-pressed={i === mode} onClick={() => { setMode(i); show(false); }}>{label}</button>
          ))}
        </div>
        <p>假设 {p.ref} 发生上述故障。哪段通路会改变？先预测一个会异常的测点，或者说明为什么直流测量可能漏检。</p>
        <button type="button" className="btn btn-sm" aria-expanded={reveal} onClick={() => show(!reveal)}>
          {reveal ? '收起推导' : '查看预测、检查与复测方法'}
        </button>
        {reveal && <div className="afe-reveal" aria-live="polite">
          <p><b>故障后果</b>{[p.ifRemoved, p.ifShorted, p.ifChanged][mode]}</p>
          <p><b>怎么区分</b>{p.faultCheck}</p>
          <p><b>修复复测</b>{p.retest}</p>
        </div>}
        <small>以上为故障假设。不要在实板带电短接器件。断电、放电并隔离并联路径后再测阻值。</small>
      </div>
      <details>
        <summary>查阅八颗器件的完整 BOM 与厂商资料</summary>
        <div className="st-table">
          <table aria-label="0-15V 采集通道关键器件 BOM 与失效判别表">
            <thead><tr><th>位号</th><th>规格与封装</th><th>网络</th></tr></thead>
            <tbody>{BOARD_AFE_PARTS.map(item =>
              <tr key={item.ref}>
                <td>{item.ref}</td><td>{item.value(spec)} · {item.pkg}</td><td>{item.nodes}</td>
              </tr>)}</tbody>
          </table>
        </div>
        <p className="afe-links">
          <a href="https://www.st.com/resource/en/datasheet/smbj18ca.pdf" target="_blank" rel="noreferrer">ST · SMBJ18CA</a>
          <a href="https://www.murata.com/support/faqs/capacitor/ceramiccapacitor/char/0005" target="_blank" rel="noreferrer">Murata · 电容偏压</a>
          <a href="https://www.ti.com/document-viewer/lit/html/sszt093" target="_blank" rel="noreferrer">TI · 容性负载隔离</a>
          <a href="https://www.st.com/resource/en/application_note/an2834-how-to-optimize-the-adc-accuracy-in-the-stm32-mcus-stmicroelectronics.pdf" target="_blank" rel="noreferrer">ST · ADC 采集精度</a>
        </p>
      </details>
    </div>
  );
}

export function AfeFaultLab({ answers, save }: { answers: string[]; save: (next: string[]) => void }) {
  const st = faultBoard(answers);
  const { passed, total } = faultProgress(answers);
  const { problem } = st;
  const boards = Array.from({ length: total }, (_, i) => faultBoard(answers, i));
  const next = boards.find(b => !b.passed && b.id !== st.id);
  return (
    <div className="stack-sm afe-lab">
      <div className="st-bar">
        <h3>03　同症状排障盲测</h3>
        <span className={passed === total ? 'badge badge-green' : 'badge badge-accent'}>已诊断 {passed} / {total} 块</span>
      </div>
      <small>模拟台架独立于当前板号。标准板为 15 V、80 / 20 kΩ、10 nF、单位增益跟随器、49.9 Ω、1 nF。仅用于推理训练，不计入实测。</small>
      <div className="st-switch" role="group" aria-label="选择模拟故障板">
        {boards.map((b, i) =>
          <button type="button" key={i} aria-pressed={st.id === i} onClick={() => save(b.edit('switch'))}>
            {i < 2 ? '慢边沿' : '零读数'} · {i % 2 ? '乙' : '甲'}{b.passed && ' ✓'}
          </button>
        )}
      </div>
      <div className="st-block stack-sm">
        <strong>{problem.title}</strong>
        <p>{problem.symptom}</p>
        <div className="afe-hypotheses">
          {problem.hypotheses.map((h, i) => <span key={h}>假设 {i ? 'B' : 'A'}　{h}</span>)}
        </div>
        <b>1　下一步测什么？选一项读取模拟仪表</b>
        <div className="afe-probes">
          {problem.probes.map((probe, i) => {
            const result = st.measured.find(m => m.label === probe.label);
            return <button type="button" key={probe.label} className="st-choice"
              disabled={!!result || st.passed} onClick={() => save(st.edit('probe', String(i)))}>
              <Gauge size={16} aria-hidden />{probe.label}
              {result && <span>{result.reading}</span>}
            </button>;
          })}
        </div>
        <div aria-live="polite" className="stack-sm">
          {st.measured.map(m => (
            <div className={m.decisive ? 'callout callout-green' : 'callout callout-amber'} key={m.label}>
              <b>{m.reading} · {m.decisive ? '可区分' : '仍有两种可能'}</b>　{m.why}
            </div>
          ))}
        </div>
        <b>2　给出诊断并预测复测结果</b>
        {problem.hypotheses.map((h, i) => (
          <label className="afe-radio" key={h}>
            <input type="radio" name="afe-diagnosis" checked={st.choice === String(i)}
              onChange={() => save(st.edit('choice', String(i)))} />
            {h}
          </label>
        ))}
        <div className="afe-questions">
          {problem.questions.map((q, i) =>
            <label className="st-field" key={q.label}>
              {q.label}
              <input value={i ? st.target : st.value} inputMode="decimal" maxLength={16}
                placeholder={`填数字，允许 ±${q.tolerance}`}
                onChange={e => save(st.edit(i ? 'target' : 'value', e.target.value))} />
              {st.checked && <small>{st.marks[i] ? '计算正确' : '请重算，检查单位和测点'}</small>}
            </label>
          )}
        </div>
        <details key={st.id}><summary>需要公式提示</summary><p>{problem.hint}</p></details>
        <div className="st-bar">
          <button type="button" className="btn btn-primary" disabled={!st.ready || st.passed}
            onClick={() => save(st.edit('submit'))}>
            {st.passed ? <><CheckCircle2 size={15} /> 诊断通过</> : '提交诊断与计算'}
          </button>
          {!st.hasEvidence ? <small>至少取得一条能区分假设的测量结果</small>
            : !st.ready && <small>请选出根因并填完两个数值</small>}
          {st.passed && next && <button type="button" className="btn" onClick={() => save(next.edit('switch'))}>下一块待查板 →</button>}
          {passed === total && <button className="btn" type="button" onClick={() => save(newFaultSession())}>
            <RotateCcw size={14} /> 清空本组记录，重新盲测
          </button>}
        </div>
        {st.checked && <div role="status" className={st.passed ? 'callout callout-green' : 'callout callout-amber'}>
          <b>{st.passed ? '测量、诊断和计算一致' : st.correct ? '故障判断正确，继续核算' : '所选故障与测量结果不符'}</b>
          <p>{problem.explanation}</p>
          <p>{problem.retest}</p>
        </div>}
      </div>
    </div>
  );
}
