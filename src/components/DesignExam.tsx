import { CheckCircle2, CircleAlert, CircuitBoard, Download, MessageCircle, ScanSearch } from 'lucide-react';
import { EXAM_SUBMISSION, examById, examFields, examReport, examResponseValid, examReviewPrompt, gradeExam, gradeDesign, readDesignRetry, updateDesignRetry, designRetryPassed } from '../data/designExam';
import './designExam.css';

type Props = {
  taskId: string;
  retryAnswers?: string[];
  onRetryAnswers?: (next: string[]) => void;
  answers: string[];
  onChange: (next: string[]) => void;
  onPass: () => void;
  onAsk: (prompt: string) => void;
  onReview?: (prompt: string) => void;
};

function saveReport(id: string, report: string) {
  const href = URL.createObjectURL(new Blob(['\uFEFF', report], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = href;
  link.download = id + '-review.txt';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(href), 1500);
}

export function DesignExam({ taskId, answers, onChange, onPass, onAsk, onReview, retryAnswers = [], onRetryAnswers }: Props) {
  const record = readDesignRetry(taskId, retryAnswers);
  const retry = record?.view === 'retry' && onRetryAnswers ? record : undefined;
  const send = (action: Parameters<typeof updateDesignRetry>[2]) =>
    onRetryAnswers?.(updateDesignRetry(taskId, retryAnswers, action));
  const locked = !!retry && retry.phase !== 'draft';
  const exam = retry?.paper ?? examById(taskId);
  const fields = examFields(exam);
  const draft = retry?.values ?? Array.from({ length: fields.length + 1 }, (_, i) => answers[i] ?? '');
  const result = retry ? gradeDesign(exam, [...draft, '', retry.phase === 'submitted' ? EXAM_SUBMISSION : ''])
    : gradeExam(taskId, answers);
  const complete = result.missing.length === 0;
  const indexOf = (key: string) => fields.findIndex(f => f.key === key);
  const change = (index: number, value: string) =>
    retry ? send({index,value}) : onChange(draft.map((old, i) => index === i ? value : old));
  const control = (key: string) => {
    const i = indexOf(key);
    const f = fields[i];
    const value = draft[i];
    const invalid = Boolean(value) && !examResponseValid(f, value);
    const needsReview = result.submitted && result.checks.some(c => c.field === key && !c.ok);
    const attr = { disabled: locked, id: taskId + '-' + i, 'aria-label': f.label, 'aria-invalid': invalid || needsReview, value };
    return <label className="dex-field">
      <span>{f.label}</span>
      {f.options ? <select {...attr} onChange={e => change(i, e.target.value)}>
        <option value="">{f.unit ? '选择参数' : exam.nodes === f.options ? '选择网络' : '选择器件'}</option>
        {f.options.map(s => <option key={s}>{s}</option>)}
      </select> : <>
        <span className="dex-num">
          <input type="text" {...attr} autoComplete="off" inputMode="decimal" maxLength={16}
            placeholder={f.tolerance ? '填写计算值' : '自拟数值'} onChange={e => change(i, e.target.value)} />
          <b>{f.unit}</b>
        </span>
        <small className={invalid ? 'dex-warning' : ''}>
          {invalid ? '请填写题设范围内的非负十进制数值' : f.tolerance ? '允许误差 ±' + f.tolerance + ' ' + f.unit : '按题设范围填写'}
        </small>
      </>}
    </label>;
  };
  const submit = () => {
    if (!complete || result.submitted) return;
    if (retry) return send('submit');
    const next = [...draft, EXAM_SUBMISSION];
    onChange(next);
    if (gradeExam(taskId, next).passed) onPass();
  };
  const probeIndex = indexOf(exam.probe.key);
  return <section key={taskId} className="design-exam stack-md" aria-label="独立设计考试工作区">
    {onRetryAnswers && <div className="dex-box stack-md">
      <h3>{retry ? '独立复考 · 卷 ' + retry.paper.code : '教学练习'}{designRetryPassed(taskId, retryAnswers) && ' · 已独立通过'}</h3>
      <p>复考会改变设计条件。只记录独立提交且全部正确的方案。查看示例会结束本轮，教学草稿另存。</p>
      {retry ? <div className="flex-row flex-wrap">
        <button className="btn" onClick={() => send('practice')}>返回教学练习</button>
        {locked && <button className="btn btn-primary" onClick={() => send('draw')}>换卷再考</button>}
      </div> : <button className="btn btn-primary" onClick={() => send('start')}>{record ? '继续独立复考' : '开始独立复考'}</button>}
      {!!record?.errors.length && <details><summary>最近需复习的题目</summary>{record.errors.map((m,i) => <p key={i}>{m}</p>)}</details>}
    </div>}
    <div className="dex-brief">
      <h3><CircuitBoard size={18} aria-hidden />设计委托</h3>
      <ul>{exam.requirements.map(req => <li key={req}>{req}</li>)}</ul>
      {exam.source && <a href={exam.source.url} target="_blank" rel="noopener noreferrer">{exam.source.name} ↗</a>}
    </div>
    <section className="dex-box">
      <h3><span>01</span>配料与选型</h3>
      <div className="dex-grid">{exam.parts.map(part => <div key={part.key}>{control(part.key)}</div>)}</div>
    </section>
    <section className="dex-box">
      <h3><span>02</span>提交引脚连线表</h3>
      <p>为每个引脚指定网络。同名节点直接相连，电阻两端可互换。下方网络清单随选择更新。</p>
      {exam.devices.map(d => <div className="dex-device" key={d.ref}>
        <strong>{d.ref}</strong>
        <div className="dex-grid">{d.pins.map(pin => <div key={pin}>{control(d.ref + '.' + pin)}</div>)}</div>
      </div>)}
      <dl className="dex-netlist" aria-label="当前网络清单">
        {exam.nodes.map(net => <div key={net}><dt>{net}</dt>
          <dd>{fields.filter((f, i) => f.options === exam.nodes && draft[i] === net).map(f => f.key).join(' · ') || '未连接'}</dd>
        </div>)}
      </dl>
    </section>
    <section className="dex-box">
      <h3><span>03</span>计算与测点选择</h3>
      <div className="dex-grid">{exam.calculations.map(field => <div key={field.key}>{control(field.key)}</div>)}</div>
      <fieldset><legend>{exam.probe.label}</legend>
        {exam.probe.options!.map(option => <label className="dex-radio" key={option}>
          <input type="radio" disabled={locked} name={taskId + '-probe'} value={option} checked={draft[probeIndex] === option}
            onChange={() => change(probeIndex, option)} />{option}
        </label>)}
      </fieldset>
      {!retry && <label className="dex-field">
        <span>设计说明（可选，供复核，不参与离线判分）</span>
        <textarea rows={3} maxLength={400} placeholder="记录推导、取值取舍和复测计划。不要填写敏感信息。"
          value={draft[fields.length]} onChange={e => change(fields.length, e.target.value)} />
      </label>}
    </section>
    <div className="dex-box stack-md">
      <div role="status">
        {retry?.phase === 'revealed' ? <h3>本轮已看示例，不计通过</h3> : result.submitted ? <h3>{result.passed ? '本次方案通过' : '本次方案待修订'} · {result.score} / {result.checks.length} 项通过</h3> :
          <span>已填 {fields.length - result.missing.length} / {fields.length} 项 · {complete ? '可提交离线评审' : '请先检查 ' + result.missing[0].label}</span>}
      </div>
      <div className="flex-row flex-wrap">
        {!locked && !result.submitted && <button type="button" className="btn btn-primary" disabled={!complete} onClick={submit}>
          <ScanSearch size={16} aria-hidden />提交设计并验算
        </button>}
        {retry && !locked && <button className="btn" onClick={() => send('reveal')}>结束本轮并查看示例（不计通过）</button>}
        {!retry && <><button type="button" className="btn" onClick={() => onAsk(result.submitted
          ? '请从本次独立设计考试的结果出发，解释选型、连接、容差与下一步复测。'
          : '请给我“' + exam.title + '”的解题思路，先不要透露正确接法、数值或选项。')}>
          <MessageCircle size={16} aria-hidden />{result.submitted ? '请助教解释' : '获取思路提示'}
        </button>
        <button type="button" className="btn" onClick={() => saveReport(taskId, examReport(taskId, answers))}>
          <Download size={16} aria-hidden />{result.submitted ? '导出设计评审单' : '导出草稿'}
        </button>
        {result.submitted && onReview && <button type="button" className="btn btn-primary"
          onClick={() => onReview(examReviewPrompt(taskId, answers))}>预览 AI 审图请求</button>}</>}
      </div>
      {retry && locked && <>
        <details open={retry.phase === 'revealed'}><summary>一种可行方案与验算</summary>
          {fields.map((f,i) => <p key={f.key}>{f.label}　{retry.paper.example[i]} {f.unit}</p>)}
          {gradeDesign(exam, [...retry.paper.example, '', EXAM_SUBMISSION]).checks.map(c => <p key={c.field}>{c.detail}</p>)}
        </details>
        <button className="btn btn-primary" onClick={() => send('draw')}>抽取下一张试卷</button>
      </>}
      {result.submitted && <>
        <p>以下计算按目标拓扑复核选值。接线有误时，计算值不代表实际读数。{retry ? '本卷已锁定，请换卷复考。' : '修改后需重新提交。'}</p>
        <ol className="dex-checks">{result.checks.map(c => <li key={c.field} className={c.ok ? 'dex-good' : 'dex-fail'}>
          <div><strong>{c.ok ? <CheckCircle2 size={16}/> : <CircleAlert size={16}/>}{c.ok ? '通过' : '复核'} · {c.label}</strong>
            {!retry && !c.ok && <button type="button" className="btn btn-sm" onClick={() => {
              const i = indexOf(c.field);
              const target = c.field === 'test' ? document.querySelector<HTMLInputElement>('input[name="' + taskId + '-probe"]')
                : document.getElementById(taskId + '-' + i);
              target?.focus();
              target?.scrollIntoView?.({ block: 'center' });
            }}>定位修改</button>}</div>
          <p>{c.detail}</p>
        </li>)}</ol>
        <h3>复测计划</h3><p>{exam.bench}</p>
        <strong>工况变化 · {exam.challenge}</strong>
      </>}
      <p className="text-muted">本地按题设检查连线表和数值，不读取 DSN 文件，不做实板认证。提交验算不会调用外部模型。</p>
    </div>
  </section>;
}

