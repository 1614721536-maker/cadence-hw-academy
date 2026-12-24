import { useState } from 'react';
import { Activity, ArrowRight, BookOpen, CheckCircle2, Download, FileCheck2, RotateCcw } from 'lucide-react';
import type { UserProgress } from '../types';
import { LABS, LAB_GROUP, correctLabAnswer, ecoSample, isLabNumber, isolationSample, labById, labCsv } from '../data/engineeringLabs';
import type { LabDesignGuide } from '../data/engineeringLabs';
import { LESSONS } from '../data/curriculum';
import { parseOrcadNetlist, auditOrcadDesign, getOrcadRuleStatuses, diffOrcadDesigns } from '../utils/orcadAuditor';
import './engineeringLabs.css';

interface Props {
  labId: string;
  progress: UserProgress;
  onSelect: (id: string) => void;
  onOpenLesson: (id: string) => void;
  onOpenSimulation?: (id: string) => void;
  onNote: (id: string, value: string) => void;
  onAnswers: (id: string, answers: string[]) => void;
  onPass: (id: string) => void;
}

function download(name: string, content: string) {
  const url = URL.createObjectURL(new Blob(['\uFEFF', content], { type: name.endsWith('.csv') ? 'text/csv;charset=utf-8' : 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function NetlistExperiment({ isolation }: { isolation: boolean }) {
  const [output, setOutput] = useState('');
  const compare = (rev: 'B' | 'B2') => {
    const diff = diffOrcadDesigns(parseOrcadNetlist(ecoSample('A')), parseOrcadNetlist(ecoSample(rev)));
    setOutput([
      'A → ' + rev + '　' + diff.changedParts.length + ' 个器件变化，' + diff.changedNets.length + ' 个网络变化',
      ...diff.changedParts.map(p => p.refdes + '　' + p.oldValue + ' → ' + p.newValue),
      ...diff.changedNets.map(n => n.net + '　' + [...n.addedPins.map(p => '新增 ' + p), ...n.removedPins.map(p => '移除 ' + p)].join('，')),
    ].join('\n'));
  };
  const check = (rev: 'A' | 'B' | 'C') => {
    const data = parseOrcadNetlist(isolationSample(rev));
    const result = getOrcadRuleStatuses(data, auditOrcadDesign(data)).find(r => r.code === 'R13');
    const state = result?.status === 'not_applicable' ? '不适用' : result?.status === 'checked' ? '已检查' : result?.status === 'flagged' ? '已报警' : '未检查';
    setOutput([
      rev + ' 版 · R13 ' + state + '　' + (result?.note ?? ''),
      ...Object.values(data.nets).map(n => n.name + '　' + n.nodes.map(p => p.refdes + '.' + p.pinNumber).join('、')),
    ].join('\n'));
  };
  return <div className="lab-experiment stack-sm">
    <b>{isolation ? '在本页运行 R13 检查' : '在本页比较两版网表'}</b>
    <span className="text-muted">调用站内审图工具，仅处理教学样例，不读取或覆盖你上传的文件。</span>
    <div className="flex-row flex-wrap">{isolation
      ? (['A', 'B', 'C'] as const).map(key => <button type="button" className="btn btn-sm" key={key} onClick={() => check(key)}>检查 {key} 版</button>)
      : (['B', 'B2'] as const).map(key => <button type="button" className="btn btn-sm" key={key} onClick={() => compare(key)}>对比 A → {key}</button>)}
    </div>
    {output && <pre role="status">{output}</pre>}
  </div>;
}

function DesignGuide({ guide }: { guide: LabDesignGuide }) {
  return <section className="lab-design stack-md" aria-label="专项设计指导">
    <div className="stack-sm">
      <h3>设计边界与连接路径</h3>
      <p>{guide.scope}</p>
      <p className="lab-signal-path">{guide.path}</p>
      {guide.nodeTable && guide.nodeTable.length > 0 && (
        <div className="table-wrap">
          <table className="data-table" aria-label="关键节点与信号定义表">
            <thead>
              <tr>
                <th>节点</th>
                <th>信号定义</th>
                <th>标称/约束</th>
                <th>工程要点</th>
              </tr>
            </thead>
            <tbody>
              {guide.nodeTable.map(row => (
                <tr key={row.node}>
                  <td><code>{row.node}</code></td>
                  <td>{row.signal}</td>
                  <td>{row.nominal}</td>
                  <td>{row.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
    <div className="stack-sm">
      <h3>逐器件设计与故障分析</h3>
      <div className="lab-design-parts">
        {guide.parts.map(part => <article className="lab-design-part stack-sm" key={part.ref}>
          <h4>{part.ref}</h4>
          <dl>
            <dt>连接</dt><dd>{part.connection}</dd>
            <dt>作用</dt><dd>{part.role}</dd>
            <dt>选型及计算</dt><dd>{part.selection}</dd>
            <dt>失效表现</dt><dd>{part.failure}</dd>
          </dl>
        </article>)}
      </div>
    </div>
    <div className="stack-sm">
      <h3>工作状态与测量</h3>
      {guide.states.map(state => <div className="lab-design-state" key={state.name}>
        <strong>{state.name}</strong>
        <div>{state.expected}</div>
        <p className="text-muted">测量与核对 · {state.check}</p>
      </div>)}
    </div>
    <div className="stack-sm">
      <h3>设计验收要求</h3>
      <ol>{guide.acceptance.map(item => <li key={item}>{item}</li>)}</ol>
      <h3>原厂资料</h3>
      <ul>{guide.sources.map(source => <li key={source.url}>
        <a href={source.url} target="_blank" rel="noopener noreferrer">{source.title} ↗</a>
      </li>)}</ul>
    </div>
  </section>;
}

export function EngineeringLabs({ labId, progress, onSelect, onOpenLesson, onOpenSimulation, onNote, onAnswers, onPass }: Props) {
  const lab = labById(labId);
  const relatedSim =
    lab.id === 'pmu' || lab.id === 'ate-pmu-design' || lab.id === 'ate-4q-pmu' ? 'pmu'
    : lab.id === 'ate-acquisition-design' ? 'adc-sh'
    : lab.id === 'ate-pe-dcl' ? 'comparator'
    : lab.id === 'ate-dps-sense' ? 'power-seq'
    : null;
  const index = LABS.indexOf(lab);
  const lesson = LESSONS.find(l => l.id === lab.lesson)!;
  const status = progress.projectStepStatus?.[LAB_GROUP] ?? {};
  const completed = LABS.filter(l => status[l.id] === 'guided').length;
  const noteKey = 'lab-' + lab.id;
  const note = progress.lessonNotes[noteKey] ?? '';
  const answers = lab.checks.map((_, i) => progress.labResponses?.[lab.id]?.[i] ?? '');
  const [checked, setChecked] = useState(false);
  const { investigation } = lab;
  const [revealed, setRevealed] = useState(() => !investigation || answers.slice(1).some(a => a.trim() !== ''));
  const grades = lab.checks.map((q, i) => correctLabAnswer(q, answers[i]));
  const score = grades.filter(Boolean).length;
  const allDone = score === grades.length;
  const next = LABS[index + 1] ?? LABS.find(l => !status[l.id] && l.id !== lab.id);
  const edit = (i: number, value: string) => {
    setChecked(false);
    onAnswers(lab.id, answers.map((old, idx) => idx === i ? value : old));
  };
  const numericField = (i: number) => <label className="lab-input">
    <input type="text" inputMode="decimal" autoComplete="off" maxLength={24}
      aria-label={lab.checks[i].prompt} placeholder="填写数值" value={answers[i]} onChange={e => edit(i, e.target.value)} />
    {lab.checks[i].unit}
  </label>;
  const report = () => {
    const guide = lab.designGuide;
    const designRecord = guide ? ['专项设计指导', guide.scope, guide.path, '',
      ...(guide.nodeTable ? ['关键节点表', ...guide.nodeTable.map(n => [n.node, n.signal, n.nominal, n.note].join(' | ')), ''] : []),
      ...guide.parts.flatMap(part => [part.ref, '连接　' + part.connection, '作用　' + part.role, '选型　' + part.selection, '故障　' + part.failure]),
      '', ...guide.states.flatMap(state => [state.name, state.expected, state.check]), '',
      '设计验收要求', ...guide.acceptance, '', '原厂资料',
      ...guide.sources.map(source => source.title + '　' + source.url), ''] : [];
    const lines = [lab.title, '教学模拟 · ' + lab.phase, '', lab.task, '', ...designRecord, labCsv(lab), '',
      ...(investigation?.probes.map(p => p.point + '\n' + p.reading) ?? []),
      ...(investigation?.reference ? [investigation.reference.title, investigation.reference.url, ''] : []),
      ...lab.checks.map((q, i) => {
        const answer = answers[i] ? (q.options?.[Number(answers[i])] ?? answers[i] + ' ' + (q.unit ?? '')) : '未作答';
        return q.prompt + '\n我的回答　' + answer + (checked ? (grades[i] ? '（正确）' : '（待复核）') : '（未核对）');
      }), '', '交付要求', lab.handoff, '', '我的证据与结论', note || '尚未填写', '', '追加任务', lab.challenge];
    download('Cadence-' + lab.id + '-record.txt', lines.join('\r\n'));
  };

  return <div className="engineering-labs stack-md">
    <div className="flex-between flex-wrap">
      <div><h1 className="page-title">独立工程实训</h1>
        <p className="page-subtitle">从选型到量产，用模拟数据做决定。每关 3 题，交付物由你复核。</p>
      </div>
      <span className="badge badge-green">已通过 {completed} / {LABS.length} 组自测</span>
    </div>
    {[{ title: '基础工程与排故实训', labs: LABS.filter(l => !l.designGuide) },
      { title: 'ATE 模拟与系统专项设计', labs: LABS.filter(l => l.designGuide && l.group !== 'ate-digital') },
      { title: 'ATE 数字测试专题（PE/DPS/PMU/向量/校准/OS）', labs: LABS.filter(l => l.group === 'ate-digital') }].map(group =>
      <section className="stack-sm" key={group.title}>
        <h3>{group.title}</h3>
        <nav className="lab-index" aria-label={group.title}>
          {group.labs.map(l => <button key={l.id} type="button" aria-current={lab === l ? 'step' : undefined} onClick={() => onSelect(l.id)}>
            <span>{status[l.id] === 'guided' ? <CheckCircle2 size={16} aria-label="已通过" /> : String(LABS.indexOf(l) + 1).padStart(2, '0')}</span>{l.phase}
          </button>)}
        </nav>
      </section>
    )}
    <article className="card stack-md">
      <div className="flex-between flex-wrap">
        <span className="badge badge-accent">实训 {index + 1} · {lab.minutes} 分钟</span>
        <div className="flex-row flex-wrap">
          {relatedSim && onOpenSimulation && <button type="button" className="btn btn-primary btn-sm" onClick={() => onOpenSimulation(relatedSim)}><Activity size={14}/>打开交互仿真</button>}
          <button type="button" className="btn btn-sm" title={lesson.title} onClick={() => onOpenLesson(lab.lesson)}><BookOpen size={14}/>回看课程 {lesson.code}</button>
        </div>
      </div>
      <div className="lab-case">
        <h2>{lab.title}</h2>
        <p>{lab.task}</p>
      </div>
      {lab.designGuide && <DesignGuide guide={lab.designGuide} />}
      {!revealed ? <form className="lab-experiment stack-sm" onSubmit={e => {
        e.preventDefault();
        if (isLabNumber(answers[0])) setRevealed(true);
      }}>
        <h3>第一步 · 先算预期值</h3>
        <p>{lab.checks[0].prompt}</p>
        <div className="flex-row flex-wrap">
          {numericField(0)}
          <button className="btn btn-primary" type="submit" disabled={!isLabNumber(answers[0])}>提交预测，查看读数</button>
        </div>
        <p className="text-muted">只填数值。预测有偏差也可以继续，查看模拟记录后还能修正。</p>
        <details><summary>需要提示</summary><p>{lab.checks[0].hint}</p></details>
      </form> : <div className="lab-data">
        <div className="stack-sm">
          <div className="flex-between flex-wrap">
            <h3>原始数据</h3>
            <button className="btn btn-sm" type="button" onClick={() => download('Cadence-' + lab.id + '.csv', labCsv(lab))}><Download size={14}/>数据 CSV</button>
          </div>
          <div className="table-wrap"><table className="data-table" aria-label={lab.title + '数据'}>
            <thead><tr>{lab.headers.map(h => <th key={h}>{h}</th>)}</tr></thead>
            <tbody>{lab.rows.map((row, i) => <tr key={i}>{row.map((v, j) => <td key={j}>{v}</td>)}</tr>)}</tbody>
          </table></div>
        </div>
        <div className="stack-sm"><h3>操作与判断</h3><ol>{lab.steps.map(step => <li key={step}>{step}</li>)}</ol></div>
      </div>}
      {revealed && investigation && <div className="lab-experiment stack-sm">
        <h3>第二步 · 选择补充检查</h3>
        <p>先想一想这项检查能排除什么，再展开查看模拟结果。</p>
        {investigation.probes.map(({ point, reading }) => <details key={point}>
          <summary>{point}</summary><p>{reading}</p>
        </details>)}
        {investigation.reference && <a href={investigation.reference.url} target="_blank" rel="noopener noreferrer">查阅原理依据 · {investigation.reference.title} ↗</a>}
      </div>}
      {(lab.id === 'isolation' || lab.id === 'eco') && <NetlistExperiment isolation={lab.id === 'isolation'} />}
    </article>
    {revealed && <>
    <form className="card stack-md" onSubmit={event => {
      event.preventDefault();
      setChecked(true);
      if (allDone && !status[lab.id]) onPass(lab.id);
    }}>
      <h2>{investigation ? '第三步 · 复核预测，作出判断' : '先判断，再核对'}</h2>
      {lab.checks.map((q, i) => <fieldset key={i}>
        <legend>{i + 1} · {q.prompt}</legend>
        {q.options ? q.options.map((option, j) => <label className="lab-choice" key={option}>
          <input type="radio" name={'check-' + i} value={j} checked={answers[i] === String(j)} onChange={e => edit(i, e.target.value)} />{option}
        </label>) : numericField(i)}
        {checked && (grades[i] ? <p className="lab-ok">正确 · {q.reason}</p> : <div className="lab-hint">
          <p>{answers[i].trim() ? '再想一步' : '尚未作答'} · {q.hint}</p>
          <details><summary>查看解题过程</summary><p>{q.reason}</p></details>
        </div>)}
      </fieldset>)}
      <div className="flex-row flex-wrap">
        <button className="btn btn-primary" type="submit"><FileCheck2 size={16}/>核对答案</button>
        {checked && <button className="btn" type="button" onClick={() => {setChecked(false); setRevealed(!investigation); onAnswers(lab.id, []);}}><RotateCcw size={14}/>重新练习</button>}
        <span role="status">{checked ? (score + ' / ' + grades.length + (allDone ? ' 正确，继续完成交付记录。' : ' 正确，请根据提示复核。')) : '答案计入本地进度'}</span>
      </div>
    </form>
    <section className="card stack-sm">
      <h2>交付记录</h2><p>{lab.handoff}</p>
      {investigation && !note && <div><button type="button" className="btn btn-sm"
        onClick={() => onNote(noteKey, investigation.record.map(line => '【' + line + '】\n').join('\n'))}>插入本关记录模板</button></div>}
      <textarea aria-label="我的实训记录" rows={investigation ? investigation.record.length * 2 : 4} placeholder="写下计算、依据、还没排除的原因和复验结果…" value={note} onChange={e => onNote(noteKey, e.target.value)} />
      <p className="text-muted">追加任务 · {lab.challenge}</p>
      <div className="flex-between flex-wrap">
        <button type="button" className="btn" onClick={report}><Download size={15}/>导出本关记录</button>
        {next && <button className="btn btn-primary" type="button" onClick={() => onSelect(next.id)}>继续 · {next.phase}<ArrowRight size={15}/></button>}
      </div>
    </section>
    </>}
  </div>;
}
