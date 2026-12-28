import { useState } from 'react';
import { Activity, CheckCircle2, RotateCcw } from 'lucide-react';
import { INCIDENTS, isElectiveIncident, readIncident, type IncidentTrace } from '../data/incidentLab';
import './incidentLab.css';

const phases = ['取证与计算', '定位故障', '模拟修复', '复测与判定'];

function Trace({ trace }: { trace: IncidentTrace }) {
  const [min, max] = trace.limits;
  const { ticks, reference } = trace;
  const x = (t: number) => 43 + (t - ticks[0]) * 350 / (ticks[ticks.length - 1] - ticks[0]);
  const y = (v: number) => 15 + (max - v) * 110 / (max - min);
  const colors = ['#73d5ff', '#ffd073'];
  return <figure className="incident-trace">
    <figcaption>
      {trace.channels.map((c, i) => <span key={c.label} style={{ color: colors[i] }}>{c.label} / V</span>)}
      <span>┄ {reference.label}</span>
    </figcaption>
    <svg viewBox="0 0 414 174" role="img" aria-label={trace.channels.map(c => c.label).join('、') + ' 电压波形，虚线为' + reference.label}>
      {ticks.map(t => <g key={t}>
        <line x1={x(t)} x2={x(t)} y1={15} y2={125} stroke="#31475b" />
        <text x={x(t)} y={144}>{t}</text>
      </g>)}
      {[max, reference.value, min].map(v => <g key={v}>
        <line x1={43} x2={393} y1={y(v)} y2={y(v)} stroke={v === reference.value ? '#c3cddc' : '#31475b'} strokeDasharray={v === reference.value ? '5 4' : ''} />
        <text x={21} y={y(v) + 4}>{v}</text>
      </g>)}
      <text x={218} y={165}>{trace.axis}</text>
      {trace.channels.map((c, i) => <polyline key={c.label} stroke={colors[i]} strokeWidth={2.5}
        fill="none" points={c.points.map(([t, v]) => x(t) + ',' + y(v)).join(' ')} />)}
    </svg>
  </figure>;
}

export function IncidentLab({ answers, onChange, initialCase = 0 }: { initialCase?: number; answers: string[]; onChange: (next: string[]) => void }) {
  const [active, selectCase] = useState(INCIDENTS[initialCase] ? initialCase : 0);
  const [checked, setChecked] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const records = INCIDENTS.map((_, i) => readIncident(answers, i));
  const item = INCIDENTS[active];
  const work = records[active];
  const { measured, evidence, step } = work;
  const choice = [item.diagnosis, item.repair, item.decision][step - 1];
  const reading = step === 0 ? item.reading : step === 3 ? item.repeat : null;

  function change(next: string[]) {
    setChecked(false);
    setConfirm(false);
    onChange(next);
  }
  function toggle(id: string) {
    const next = evidence.includes(id) ? evidence.filter(x => x !== id) : [...evidence, id];
    change(work.update(1, next.join(',')));
  }

  return <section className="incident-lab card stack-md" aria-label="现场排障模拟">
    <h2>现场排障</h2>
    <div className="incident-cases">
      {INCIDENTS.map((c, i) => <button type="button" key={c.code} aria-pressed={active === i}
        onClick={() => { selectCase(i); setChecked(false); setConfirm(false); }}>
        <span>{isElectiveIncident(c) && '选修 · '}{c.code}　{records[i].step === 4 ? '已通过' : records[i].step + ' / 4'}</span>
        <b>{c.title}</b>
      </button>)}
    </div>
    <div key={item.code} className="incident-grid">
      <section className="stack-md">
        <h3><Activity size={17} aria-hidden /> {item.title}</h3>
        <p>{item.setup}</p>
        <pre aria-label="模拟故障日志">{item.log}</pre>
        <p className="incident-help">离线模拟，所有门限仅适用于本工单。{step === 0 && '点选测点查看记录，勾选其中两项作为诊断依据。'}</p>
        <div className="incident-probes">
          {item.probes.map(p => <button key={p.id} type="button" disabled={step > 0 || measured.includes(p.id)}
            onClick={() => change(work.update(0, [...measured, p.id].join(',')))}>
            {measured.includes(p.id) ? '已测' : '测量'} · {p.label}
          </button>)}
        </div>
        {item.probes.filter(p => measured.includes(p.id)).map(p => <article className="incident-probe" key={p.id}>
          <label>
            <input type="checkbox" checked={evidence.includes(p.id)} value={p.id}
              disabled={step > 0 || (evidence.length >= 2 && !evidence.includes(p.id))}
              onChange={() => toggle(p.id)} />
            <b>{p.label}</b>
          </label>
          {p.trace && <Trace trace={p.trace} />}
          <p>{p.reading}</p>
        </article>)}
      </section>
      <div className="stack-md">
        <ol className="incident-progress">
          {phases.map((label, i) => <li key={label} aria-current={step === i ? 'step' : undefined}
            className={i < step ? 'is-done' : ''}>{i < step ? '✓' : i + 1} {label}</li>)}
        </ol>
        {work.notes.map((note, i) => <div key={i} className="incident-note">
          <b>{phases[i]}通过</b>
          {i > 0 && <p>{work.choices[i - 1]?.text}</p>}
          <p>{note}</p>
        </div>)}
        {step >= 3 && <div className="stack-sm">
          <h3>修复后记录</h3>
          <p>{item.retest}</p>
          {item.cycles && <table aria-label="逐次复测读数">
            <thead><tr><th>压合序号</th><th>F+ / mV</th><th>报值 / Ω</th></tr></thead>
            <tbody>{item.cycles.map(([drop, value], i) => <tr key={i}>
              <th scope="row">{i + 1}</th><td>{drop.toFixed(1)}</td><td>{value.toFixed(3)}</td>
            </tr>)}</tbody>
          </table>}
        </div>}
        {step < 4 ? <form className="stack-md" key={step} onSubmit={event => {
          event.preventDefault();
          if (!work.ready) return;
          if (work.correct) change(work.advance());
          else setChecked(true);
        }}>
          {step === 0 && <div>
            <h3>已选证据 {evidence.length} / 2</h3>
            <p>{item.evidenceGoal}</p>
          </div>}
          {reading && <label className="incident-number">
            <b>{reading.prompt}</b>
            <span><input type="text" inputMode="decimal" autoComplete="off" maxLength={16} aria-invalid={work.invalidNumber}
              value={step === 0 ? work.reading : work.repeat} placeholder="只填数值"
              onChange={e => change(work.update(step === 0 ? 2 : 5, e.target.value))} />{reading.unit}</span>
            {work.invalidNumber && <small role="alert">用数字和小数点填写，单位已标出。</small>}
          </label>}
          {choice && <fieldset>
            <legend>{choice.prompt}</legend>
            {choice.options.map(o => <label key={o.id}>
              <input type="radio" name={item.code + '-' + step} value={o.id}
                checked={o.id === work.choices[step - 1]?.id}
                onChange={() => change(work.update(step === 3 ? 6 : step + 2, o.id))} />
              {o.text}
            </label>)}
          </fieldset>}
          {checked && <p role="alert" className="incident-warning"><b>请复查　</b>{work.hint}</p>}
          <button className="btn btn-primary" type="submit" disabled={!work.ready}>
            {['核对测量证据', '提交诊断', '执行模拟修复', '提交复测判定'][step]}
          </button>
        </form> : <h3 role="status"><CheckCircle2 size={18} aria-hidden /> 本案排障训练通过</h3>}
        {(measured.length > 0 || evidence.length > 0 || step > 0) && <div className="incident-reset">
          {confirm ? <>
            <span>清空本案记录？</span>
            <button type="button" className="btn" onClick={() => change(work.reset())}>确认重做</button>
            <button type="button" className="btn" onClick={() => setConfirm(false)}>取消</button>
          </> : <button type="button" className="btn" onClick={() => setConfirm(true)}><RotateCcw size={14} />重做本案</button>}
        </div>}
      </div>
    </div>
  </section>;
}
