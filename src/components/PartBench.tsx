import { Activity, Bot, RotateCcw } from 'lucide-react';
import { benchNumber, benchState, partMasteryState, PART_EXPERIMENTS } from '../data/partBench';
import './partBench.css';

interface Props {
  taskId: string;
  onOpenPart?: (id: string, ref: string) => void;
  masteryAnswers?: string[];
  onMasteryAnswers?: (next: string[]) => void;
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
    case 'part-npn': return <>
      <path d="M269 23 V103 M269 131 V228 M30 182 H269" />
      <rect x="211" y="103" width="116" height="28" rx="5"/>
      <text x="269" y="16">5 V</text><text x="269" y="122">LED · 2 V</text>
      <text x="87" y="140">GPIO 3.3 V</text><text x="188" y="174">B</text>
      <text x="288" y="148">C</text><text x="288" y="228">E</text>
      <text x="269" y="249">GND</text><text x="103" y="235">Q2 · NPN · β</text>
    </>;
    case 'part-feedback': return <>
      <rect x="63" y="58" width="110" height="96" rx="8"/>
      <path d="M16 85 H63 M118 58 V33 H268 V231 M268 134 H173"/>
      <circle cx="268" cy="134" r="4"/>
      <text x="33" y="73">5 V</text><text x="221" y="24">VOUT</text>
      <text x="118" y="87">稳压器</text><text x="118" y="112">参考 0.8 V</text>
      <text x="201" y="126">FB</text><text x="268" y="249">GND</text>
    </>;
    case 'part-drain': return <>
      <path d="M186 27 V119 M92 225 V119 H342 M284 119 V225 H92 M188 225 V236 M23 181 H92"/>
      <circle cx="186" cy="119" r="4"/><circle cx="284" cy="119" r="4"/>
      <text x="186" y="20">3.3 V</text><text x="328" y="108">SDA</text>
      <text x="62" y="143">NMOS</text><text x="188" y="253">GND</text>
    </>;
    default: return <>
      <path d="M96 34 V223 H286 V34 M190 223 V234" />
      <text x="96" y="25">3V3</text><text x="286" y="25">5V_IN</text>
      <text x="133" y="125">LED1.A</text><text x="323" y="125">LED2.A</text>
      <text x="326" y="208">Q1 导通</text><text x="190" y="252">GND</text>
    </>;
  }
}

function PartMap({ task, selected, replacement, choose }: Pick<ReturnType<typeof benchState>, 'task' | 'selected' | 'replacement'> & {
  choose: (ref: string) => void;
}) {
  return (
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
          onClick={() => { if (!active) choose(p.ref); }}>
          <b>{p.ref}</b><span>{value === null ? '○  ○ 开路' : label}</span>
        </button>;
      })}
    </div>
  );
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

export function PartBench({ taskId, answers, onChange, onPass, onAsk, onOpenPart, masteryAnswers = [], onMasteryAnswers: save }: Props) {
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
  const m = partMasteryState(task, masteryAnswers);
  const { guide: g, current: p, round: r } = m;
  if (save && m.view !== 'practice') return <section className="pb" aria-label="一颗器件吃透">
    <div className="pb-actions">
      <h3>一颗器件吃透 · 已独立复验 {m.done.length}/{task.parts.length}</h3>
      <button className="btn" onClick={() => save(m.practice())}>返回自由拆改</button>
    </div>
    {onOpenPart && <label className="pb-pick">切换器件
      <select value={task.id + '/' + p.ref} onChange={e => {
        const [id,ref] = e.target.value.split('/');
        onOpenPart(id,ref);
      }}>
        {PART_EXPERIMENTS.map(group => <optgroup label={group.title} key={group.id}>
          {group.parts.map(part => <option key={part.ref} value={group.id + '/' + part.ref}>
            {group.title.split(' · ')[0]} · {part.ref}　{part.nominal} {part.unit}{group.id === taskId && m.done.includes(part.ref) ? ' ✓' : ''}
          </option>)}
        </optgroup>)}
      </select>
    </label>}
    {m.view === 'test' && <div className="pb-settings">{task.parts.map(c => <button className="btn" key={c.ref}
      aria-pressed={c.ref === p.ref} onClick={() => save(m.learn(c.ref))}>
      {c.ref}{m.done.includes(c.ref) && ' ✓'}</button>)}</div>}
    <p className="pb-scope">{task.scope}</p>
    {m.view === 'test' && r ? <>
      <h3>独立复验 · {p.ref} 从 {p.nominal} {p.unit} 改为 {r.replacement} {p.unit}</h3>
      <p>{task.parts.filter(c => c.ref !== p.ref).map(c => c.ref + ' = ' + c.nominal + ' ' + c.unit).join('，')}。其余条件不变。允许误差 ±2%，最小容差为 0.001 对应单位。</p>
      <details><summary>查看列式提示</summary><p>{r.hint}</p></details>
      {r.readings.map((v,i) => <div className="pb-entry" key={v.name}>
        <label style={{flexWrap:'wrap'}}>{v.name}<input disabled={m.submitted} inputMode="decimal" autoComplete="off"
          value={m.fields[i]} maxLength={14} onChange={e => save(m.edit(i,e.target.value))}/>{v.unit}</label>
        {m.submitted && <b className={r.marks[i] ? 'pb-good' : 'pb-warn'}>{r.marks[i] ? '正确' : '复核'} · {benchNumber(v.value)} {v.unit}</b>}
      </div>)}
      {r.questions.map((q,i) => <div className="pb-review" key={q.question}>
        <h3>{q.question}</h3>
        <div className="pb-settings">{q.choices.map((c,j) => <button className="btn" disabled={m.submitted}
          key={c} aria-pressed={m.fields[i+2] === String(j)} onClick={() => save(m.edit(i+2,String(j)))}>{c}</button>)}</div>
        {m.submitted && <p className={r.marks[i+2] ? 'pb-good' : 'pb-warn'}>{r.marks[i+2] ? '正确' : '复核'} · {q.why}</p>}
      </div>)}
      {m.submitted ? <>
        <p role="status" className={'pb-result ' + (r.passed ? 'pb-good' : 'pb-warn')}>
          {r.passed ? '独立复验通过' : '本轮未通过，换一组参数再试'}。{r.why}</p>
        <button className="btn btn-primary" onClick={() => save(m.begin())}>换参数再测</button>
      </> : <button className="btn btn-primary" disabled={!r.ready} onClick={() => save(m.submit())}>提交独立复验</button>}
      <button className="btn" onClick={() => save(m.learn(p.ref))}>回看 {p.ref} 原理</button>
    </> : <>
      <div className="pb-station">
        <div>
          <h3>在图上点选器件</h3>
          <PartMap task={task} selected={p} replacement={p.nominal} choose={ref => save(m.learn(ref))}/>
        </div>
        <div className="pb-setup">
          <h3>{p.ref} · {p.nominal} {p.unit}</h3>
          <div className="pb-math">{g.position}</div>
          <p>{p.role}</p>
          <p>{g.basis}</p>
          <details><summary>展开回路与公式</summary><p>{task.path}</p><p>{task.formula}</p></details>
        </div>
      </div>
      <div className="pb-probes">{[['增大',g.higher],['减小',g.lower],['开路',g.open],['短路',g.short]]
        .map(([name,desc]) => <p key={name}><b>{name}</b>{desc}</p>)}</div>
      <h3>如何确认是它的问题</h3>
      <div className="pb-probes"><p><b>万用表</b>{g.meter}</p><p><b>示波器</b>{g.scope}</p></div>
      <p><b>换件前检查　</b>{g.swap}</p>
      <button className="btn" onClick={() => onAsk('请按本页工况讲透 ' + p.ref + '，从电流路径推到读数，再解释改值、开路、短路后如何复测。')}>
        <Bot size={17}/>请助教讲透 {p.ref}
      </button>
      <p className="pb-muted">开路和短路仅作纸面推演。测阻、换件前断开全部电源并确认已放电。</p>
      <button className="btn btn-primary" onClick={() => save(m.begin())}>{r && !m.submitted ? '继续独立复验' : '换参数独立复验'} · {p.ref}</button>
    </>}
  </section>;
  return <section className="pb" aria-label="逐器件拆除与参数变化实验">
    {save && <div className="pb-actions"><span>自由拆改 · 独立复验 {m.done.length}/{task.parts.length}</span>
      <button className="btn btn-primary" onClick={() => save(m.learn(selected.ref))}>一颗器件吃透 · {selected.ref}</button></div>}
    <p className="pb-scope">{task.scope}</p>
    <div className="pb-station">
      <div>
        <h3>1　点击图中器件</h3>
        <PartMap task={task} selected={selected} replacement={replacement}
          choose={ref => onChange([ref,'open'])} />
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
