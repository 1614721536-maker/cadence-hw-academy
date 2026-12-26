import { Activity, Bot, RotateCcw } from 'lucide-react';
import { benchNumber, benchState } from '../data/partBench';
import './partBench.css';

interface Props {
  taskId: string;
  answers: string[];
  onChange: (next: string[]) => void;
  onPass: () => void;
  onAsk: (prompt: string) => void;
}

function Connections({ id }: { id: string }) {
  switch (id) {
    case 'part-sys02': return <>
      <path d="M27 39 H267 V219 H91 V39 M179 219 V231 M267 121 H323" />
      <circle cx="91" cy="39" r="4"/><circle cx="267" cy="121" r="4"/>
      <text x="157" y="24">D1 漏电 → VBUS / Q1.G</text>
      <text x="348" y="126">PA9</text><text x="179" y="249">GND</text>
    </>;
    case 'part-rc': return <>
      <path d="M28 63 H334 M238 63 V223 M218 223 H258 M225 229 H251 M233 235 H243" />
      <circle cx="238" cy="63" r="4"/>
      <text x="47" y="48">3.3 V</text><text x="332" y="47">EN</text><text x="238" y="255">GND</text>
      <path className="pb-dim" d="M36 169 H64 V131 H102" />
      <text x="73" y="193">t = 0 ms</text>
    </>;
    case 'part-ate': return <>
      <path d="M22 57 H294 V218 M90 57 V119 M253 57 V92 H161 V119 M125 175 V218" />
      <circle cx="90" cy="57" r="4"/><circle cx="253" cy="57" r="4"/>
      <text x="49" y="41">3.3 V</text><text x="307" y="40">V_DUT</text>
      <rect x="60" y="119" width="130" height="56" rx="7" />
      <text x="90" y="137">IN+</text><text x="161" y="137">IN−</text>
      <text x="125" y="160">U3 ×100</text><text x="125" y="237">到 ADC</text>
      <text x="294" y="237">GND</text>
    </>;
    case 'part-rs485': return <>
      <path d="M16 48 H185 V85 H296 V184 H185 V215 H16 M185 85 H145 V184 H185" />
      <circle cx="185" cy="85" r="4"/><circle cx="185" cy="184" r="4"/>
      <text x="32" y="16">3.3 V</text><text x="56" y="258">GND_ISO</text>
      <text x="212" y="76">A</text><text x="212" y="201">B</text>
      <text x="46" y="128">近端</text><text x="46" y="148">含 JP1</text>
      <text x="295" y="64">远端</text>
    </>;
    default: return <>
      <path d="M96 34 V223 H286 V34 M190 223 V234" />
      <text x="96" y="25">3V3</text><text x="286" y="25">5V_IN</text>
      <text x="133" y="125">LED1.A</text><text x="323" y="125">LED2.A</text>
      <text x="326" y="208">Q1 导通</text><text x="190" y="252">GND</text>
    </>;
  }
}

function Sweep({ state }: { state: ReturnType<typeof benchState> }) {
  const { task, selected, options, index, replacement } = state;
  const cases = [...[...options].sort((a, b) => a - b), null];
  const results = cases.map(value => task.calculate(
    task.parts.map((p, i) => i === index ? value : p.nominal), index
  ).readings[0]);
  const peak = Math.max(...results.map(m => m.value));
  return <details className="pb-sweep">
    <summary>查看 {selected.ref} 全部换值与开路的对照</summary>
    <p>比较{results[0].name}。每次只改 {selected.ref}，其余器件恢复原值。</p>
    {results.map((m, i) => <div className="pb-bar" key={String(cases[i])} aria-current={cases[i] === replacement}>
      <span>{cases[i] === null ? '开路' : cases[i] + ' ' + selected.unit}{cases[i] === selected.nominal && ' · 原'}</span>
      <span aria-hidden="true"><i style={{ width: peak ? m.value / peak * 100 + '%' : '0%' }}/></span>
      <span>{benchNumber(m.value)} {m.unit}</span>
    </div>)}
  </details>;
}

export function PartBench({ taskId, answers, onChange, onPass, onAsk }: Props) {
  const b = benchState(taskId, answers);
  const { task, selected, original, changed, replacement, prediction, baseline, revealed, accurate } = b;
  const target = changed.readings[0];
  const mode = replacement === null ? 'open' : String(replacement);
  const edit = (value: string) => onChange([selected.ref, mode, value]);
  const reveal = () => {
    if (b.predicted !== null && !baseline) onChange([selected.ref, mode, prediction, 'seen']);
  };
  const submit = (answer: number) => {
    onChange([selected.ref, mode, prediction, 'seen', String(answer)]);
    if (accurate && answer === task.check.correct && !b.passed) onPass();
  };
  return <section className="pb" aria-label="逐器件拆除与参数变化实验">
    <p className="pb-scope">{task.scope}</p>
    <div className="pb-station">
      <div>
        <h3>1　点击图中器件</h3>
        <div className="pb-circuit">
          <svg viewBox="0 0 380 264" role="img" aria-label={task.path}>
            <Connections id={task.id}/>
          </svg>
          {task.parts.map(p => {
            const active = p.ref === selected.ref;
            const value = active ? replacement : p.nominal;
            const label = value === null ? '开路' : value + ' ' + p.unit;
            return <button key={p.ref} type="button" className="pb-chip"
              style={{ left: p.x / 3.8 + '%', top: p.y / 2.64 + '%' }}
              aria-pressed={active} aria-label={'选择 ' + p.ref + '，' + label}
              onClick={() => { if (!active) onChange([p.ref, 'open']); }}>
              <b>{p.ref}</b><span>{value === null ? '○  ○ 开路' : label}</span>
            </button>;
          })}
        </div>
        <p className="pb-muted">{task.path}</p>
      </div>
      <div className="pb-setup">
        <h3>2　只改 {selected.ref}，其余保持原值</h3>
        <p>{selected.role}</p>
        <div className="pb-settings" role="group" aria-label={selected.ref + ' 的装配状态'}>
          {b.options.map(v => <button type="button" key={v} className="btn" aria-pressed={v === replacement}
            onClick={() => { if (v !== replacement) onChange([selected.ref, String(v)]); }}>
            {v === selected.nominal ? '原值 ' : ''}{v} {selected.unit}
          </button>)}
          <button type="button" className="btn" aria-pressed={replacement === null}
            onClick={() => { if (replacement !== null) onChange([selected.ref, 'open']); }}>拆除 · 开路</button>
        </div>
        <div className="pb-math">{task.formula}</div>
        <p className="pb-muted">仅模拟改件。换件会重置本轮预测。实际拆焊、测阻前应断开全部电源，确认已放电。</p>
      </div>
    </div>

    {!baseline && <form className="pb-estimate" onSubmit={e => { e.preventDefault(); if (!revealed) reveal(); }}>
      <div><h3>3　预测改件后的{target.name}</h3>
        <p className="pb-muted">原电路为 {benchNumber(original.readings[0].value)} {target.unit}。允许误差 ±2%，最小容差为 0.001 {target.unit}。</p>
      </div>
      <div className="pb-entry">
        <label><input type="text" inputMode="decimal" autoComplete="off" maxLength={14}
          aria-label={'预测' + target.name + '（' + target.unit + '）'} placeholder="输入数值"
          value={prediction} onChange={e => edit(e.target.value)} />{target.unit}</label>
        {revealed ? <button className="btn" type="button" onClick={() => edit('')}><RotateCcw size={15}/>重新预测</button>
          : <button className="btn btn-primary" type="submit" disabled={b.predicted === null}><Activity size={15}/>验证预测</button>}
      </div>
      {prediction && b.predicted === null && <span className="pb-warn">请填非负十进制数，单位已标出。</span>}
    </form>}
    {baseline && <p className="pb-math">当前为原电路。选择新参数或“拆除 · 开路”，再预测读数。</p>}

    {(baseline || revealed) && <>
      {revealed && <p role="status" className={'pb-result ' + (accurate ? 'pb-good' : 'pb-warn')}>
        {accurate ? '预测正确。' : '预测有偏差。'}{b.description}。模拟结果为 {benchNumber(target.value)} {target.unit}。
        {!accurate && '对照回路重新计算，修改预测值后再次验证。'}
      </p>}
      <div className="pb-comparison">
        <div className="pb-row pb-head"><span>模拟测点</span><span>原电路</span>{!baseline && <span>改件后</span>}</div>
        {changed.readings.map((m, i) => <div key={m.name} className="pb-row">
          <span>{m.name}</span><span>{benchNumber(original.readings[i].value)} {m.unit}</span>
          {!baseline && <b>{benchNumber(m.value)} {m.unit}</b>}
        </div>)}
      </div>
      <p>{changed.reason}</p>
      {revealed && <div className="pb-review">
        <h3>4　复测判断</h3><p>{task.check.question}</p>
        <div role="group" aria-label="选择复测方法">
          {task.check.choices.map((c, i) => <button className="btn" key={c} type="button"
            aria-pressed={b.choice === String(i)} onClick={() => submit(i)}>{c}</button>)}
        </div>
        {b.choice && <p role="status" className={'pb-result ' + (b.passed ? 'pb-good' : 'pb-warn')}>
          {b.passed ? '本轮通过。' : b.choice === String(task.check.correct) ? '复测判断正确，请再校正预测值。' : '再想想需要哪两个测点。'}{task.check.reason}
        </p>}
        {b.passed && <Sweep state={b}/>}
      </div>}
      <div className="pb-probes">
        <p><b>万用表</b>{task.meter}</p><p><b>示波器</b>{task.scopeCheck}</p>
      </div>
    </>}
    <div className="pb-actions">
      <button className="btn" type="button" onClick={() => onAsk(task.title + '。' + b.description
        + (revealed ? '。请逐支路解释当前读数、改值的代价和怎样复测。' : '。请提示我怎样列式，暂不公布答案。'))}>
        <Bot size={17}/>{revealed ? '请助教分析本轮读数' : '请助教提示思路'}
      </button>
      {task.reference && <a href={task.reference.url} target="_blank" rel="noopener noreferrer">{task.reference.title} ↗</a>}
    </div>
  </section>;
}
