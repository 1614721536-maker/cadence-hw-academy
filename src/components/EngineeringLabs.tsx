import { useState } from 'react';
import { Activity, ArrowRight, BookOpen, CheckCircle2, Download, FileCheck2, GitBranch, Layers, RotateCcw } from 'lucide-react';
import type { CircuitBlockId, CompositeCircuitId, UserProgress } from '../types';
import {
  LABS,
  CORE_LABS,
  ELECTIVE_LABS,
  LAB_GROUP,
  LAB_ADDITIONS,
  WORKBENCH_IDS,
  WORKBENCH_NAV_LABELS,
  correctLabAnswer,
  ecoSample,
  isLabNumber,
  isWorkbenchTaskId,
  isolationSample,
  labById,
  labCsv,
} from '../data/engineeringLabs';
import type { LabDesignGuide } from '../data/engineeringLabs';
import { PART_EXPERIMENTS } from '../data/partBench';
import { SHEET_TASKS } from '../data/datasheetLab';
import { DESIGN_EXAMS } from '../data/designExam';
import { LESSONS } from '../data/curriculum';
import { simulationsForLesson } from '../data/simulations';
import { parseOrcadNetlist, auditOrcadDesign, getOrcadRuleStatuses, diffOrcadDesigns } from '../utils/orcadAuditor';
import { PartBench } from './PartBench';
import { DatasheetLab } from './DatasheetLab';
import { DesignExam } from './DesignExam';
import { DIFFERENTIAL, comparePassed, differentialById } from '../data/differentialLab';
import { DifferentialLab } from './DifferentialLab';
import { masteryKey, retryKey, independentMode } from '../utils/independentProgress';
import './engineeringLabs.css';

interface Props {
  labId: string;
  progress: UserProgress;
  onSelect: (id: string, ref?: string) => void;
  onMsa?: () => void;
  onOpenLesson: (id: string) => void;
  onOpenSimulation?: (id: string) => void;
  onOpenComposite?: (id: CompositeCircuitId) => void;
  onOpenCircuit?: (id: CircuitBlockId) => void;
  onOpenProject?: (id: string) => void;
  onAskTutor?: (prompt: string) => void;
  onPreviewTutor?: (prompt: string) => void;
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

const BENCH_COMPOSITE_LINKS: Partial<Record<string, { id: CompositeCircuitId; label: string }>> = {
  'part-sys02': { id: 'comp-mcu-usbc-powerpath', label: '对照 SYS-02 整图' },
  'part-ate': { id: 'comp-ate-prog-port', label: '对照 SYS-03 整图' },
  'part-rs485': { id: 'comp-isolated-comm-ch', label: '对照 SYS-06 整图' },
  'sheet-ldo': { id: 'comp-ate-prog-port', label: '对照 SYS-03 整图' },
  'sheet-pmos': { id: 'comp-mcu-usbc-powerpath', label: '对照 SYS-02 整图' },
  'sheet-shift': { id: 'comp-ate-prog-port', label: '对照 SYS-03 整图' },
  'sheet-sense': { id: 'comp-ate-prog-port', label: '对照 SYS-03 整图' },
  'exam-ate': { id: 'comp-ate-prog-port', label: '参考 SYS-03 架构' },
};

const BENCH_LESSON_LINKS: Record<string, string> = {
  'part-sys02': 's0-f4',
  'part-rc': 's0-f3',
  'part-ate': 's4-3',
  'part-rs485': 's5-1',
  'part-led': 's0-1',
  'part-npn': 's0-2',
  'part-feedback': 's0-3',
  'part-drain': 's0-5',
  'sheet-ldo': 's0-3',
  'sheet-pmos': 's0-f4',
  'sheet-shift': 's0-4',
  'sheet-sense': 's4-3',
  'exam-led': 's0-1',
  'exam-adc': 's0-f2',
  'exam-ate': 's4-3',
};

export function EngineeringLabs({
  labId,
  progress,
  onSelect,
  onMsa,
  onOpenLesson,
  onOpenSimulation,
  onOpenComposite,
  onOpenProject,
  onAskTutor,
  onPreviewTutor,
  onNote,
  onAnswers,
  onPass,
}: Props) {
  const dual = differentialById(labId);
  const paired = DIFFERENTIAL.find(item => item.related === labId);
  const activeBench = isWorkbenchTaskId(labId);
  const inTest = independentMode(labId, progress);
  const partTask = PART_EXPERIMENTS.find(item => item.id === labId);
  const sheetTask = SHEET_TASKS.find(item => item.id === labId);
  const examTask = DESIGN_EXAMS.find(item => item.id === labId);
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
  const benchCompleted = WORKBENCH_IDS.filter(id => status[id] === 'guided').length;
  const noteKey = 'lab-' + lab.id;
  const note = progress.lessonNotes[noteKey] ?? '';
  const answers = lab.checks.map((_, i) => progress.labResponses?.[lab.id]?.[i] ?? '');
  const [checked, setChecked] = useState(false);
  const { investigation } = lab;
  const [revealed, setRevealed] = useState(() => !investigation || answers.slice(1).some(a => a.trim() !== ''));
  const grades = lab.checks.map((q, i) => correctLabAnswer(q, answers[i]));
  const score = grades.filter(Boolean).length;
  const allDone = score === grades.length;
  const track = CORE_LABS.includes(lab) ? CORE_LABS : ELECTIVE_LABS;
  const next = track[track.indexOf(lab) + 1] ?? track.find(l => status[l.id] !== 'guided' && l.id !== lab.id);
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

  const benchAnswers = progress.labResponses?.[labId] ?? [];
  const benchIndex = WORKBENCH_IDS.indexOf(labId);
  const nextBenchId =
    WORKBENCH_IDS[benchIndex + 1] ?? WORKBENCH_IDS.find(id => !status[id] && id !== labId) ?? LABS[0].id;
  const benchLessonId = BENCH_LESSON_LINKS[labId];
  const benchLesson = benchLessonId ? LESSONS.find(l => l.id === benchLessonId) : undefined;
  const benchComp = BENCH_COMPOSITE_LINKS[labId];
  const benchSimId =
    labId === 'part-rc'
      ? simulationsForLesson('s0-f3')[0]?.id ?? null
      : labId === 'exam-adc'
        ? 'divider'
        : null;
  const activeBenchMeta = partTask
    ? {
        badge: `逐器件拆改实验 · P${PART_EXPERIMENTS.indexOf(partTask) + 1}`,
        title: partTask.title,
        subtitle: partTask.subtitle,
      }
    : sheetTask
      ? {
          badge: `原厂数据手册查表 · D${SHEET_TASKS.indexOf(sheetTask) + 1}`,
          title: sheetTask.title,
          subtitle: sheetTask.subtitle,
        }
      : examTask
        ? {
            badge: `独立设计闭卷考 · E${DESIGN_EXAMS.indexOf(examTask) + 1}`,
            title: examTask.title,
            subtitle: examTask.subtitle,
          }
        : null;

  return <div className="engineering-labs stack-md">
    <div className="flex-between flex-wrap">
      <div><h1 className="page-title">独立工程实训</h1>
        <p className="page-subtitle">共 {LABS.length} 组工程自测、{PART_EXPERIMENTS.length} 组逐件拆改实验、{SHEET_TASKS.length} 组原厂手册查表与 {DESIGN_EXAMS.length} 场独立设计考试。另有 {DIFFERENTIAL.length} 组同症状排故。</p>
      </div>
      <div className="flex-row flex-wrap">
        <span className="badge badge-green">已通过 {completed} / {LABS.length} 组自测（主线 {CORE_LABS.filter(l => status[l.id] === 'guided').length}/{CORE_LABS.length}）</span>
        <span className="badge badge-accent">实战台 {benchCompleted} / {WORKBENCH_IDS.length} 项通过</span>
      </div>
    </div>
    <details className="lab-catalog">
      <summary>切换训练 · 全部 {LABS.length + WORKBENCH_IDS.length + DIFFERENTIAL.length} 项
        <span>当前　{dual?.title.split(' · ')[0] ?? WORKBENCH_NAV_LABELS[labId] ?? lab.phase}</span>
      </summary>
    {[{ title: '通用硬件工程与排故实训（主线）', labs: CORE_LABS },
      { title: '选修专题 · ATE 夹具、模拟与系统设计', labs: ELECTIVE_LABS.filter(l => l.group !== 'ate-digital') },
      { title: '选修专题 · ATE 数字测试（PE/DPS/PMU/向量/校准/OS）', labs: LABS.filter(l => l.group === 'ate-digital') }].map(group =>
      <section className="stack-sm" key={group.title}>
        <h3>{group.title}</h3>
        <nav className="lab-index" aria-label={group.title}>
          {group.labs.map(l => <button key={l.id} type="button" aria-current={!dual && !activeBench && lab === l ? 'step' : undefined} onClick={e => { e.currentTarget.closest('details')?.removeAttribute('open'); onSelect(l.id); }}>
            <span>{status[l.id] === 'guided' ? <CheckCircle2 size={16} aria-label="已通过" /> : String(LABS.indexOf(l) + 1).padStart(2, '0')}</span>{l.phase}
          </button>)}
        </nav>
      </section>
    )}
    {[
      { title: '逐器件拆改实验（预测 → 揭晓 → 复测）', prefix: 'P', items: PART_EXPERIMENTS },
      { title: '原厂数据手册查表（PDF 定位与边界复核）', prefix: 'D', items: SHEET_TASKS },
      { title: '独立设计闭卷考（选型 · 连线表 · 器差验算）', prefix: 'E', items: DESIGN_EXAMS },
    ].map(group => (
      <section className="stack-sm" key={group.title}>
        <h3>{group.title}</h3>
        <nav className="lab-index" aria-label={group.title}>
          {group.items.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              aria-current={labId === item.id ? 'step' : undefined}
              onClick={e => { e.currentTarget.closest('details')?.removeAttribute('open'); onSelect(item.id); }}
            >
              <span>
                {status[item.id] === 'guided' ? (
                  <CheckCircle2 size={16} aria-label="已通过" />
                ) : (
                  `${group.prefix}${idx + 1}`
                )}
              </span>
              {WORKBENCH_NAV_LABELS[item.id] ?? item.title}
            </button>
          ))}
        </nav>
      </section>
    ))}
    <section className="stack-sm">
      <h3>同症状排故 · 用一次测量区分两种原因</h3>
      <nav className="lab-index" aria-label="同症状排故">
        {DIFFERENTIAL.map((item, idx) => <button type="button" key={item.id} aria-current={item.id === labId ? 'step' : undefined}
          onClick={e => { e.currentTarget.closest('details')?.removeAttribute('open'); onSelect(item.id); }}>
          <span>{comparePassed(item, progress.labResponses?.[item.id] ?? []) ? <CheckCircle2 size={16} aria-label="已独立通过" /> : 'F' + (idx + 1)}</span>
          {item.title.split(' · ')[0]}</button>)}
      </nav>
    </section>
    </details>
    {dual ? <>
      <DifferentialLab task={dual} answers={benchAnswers} change={data => onAnswers(labId, data)} onSelect={onSelect} />
      <div className="flex-row flex-wrap">{DIFFERENTIAL.filter(d => d !== dual).map(d =>
        <button className="btn btn-sm" key={d.id} onClick={() => onSelect(d.id)}>{d.title.split(' · ')[0]}</button>
      )}</div>
    </> : activeBench && activeBenchMeta ? (
      <article className="card stack-md">
        <div className="flex-between flex-wrap">
          <div className="flex-row flex-wrap">
            <span className="badge badge-accent">{activeBenchMeta.badge}</span>
            {status[labId] === 'guided' && <span className="badge badge-green">历史已通过</span>}
          </div>
          <div className="flex-row flex-wrap">
            {benchComp && onOpenComposite && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => onOpenComposite(benchComp.id)}
              >
                <GitBranch size={14} />
                {benchComp.label}
              </button>
            )}
            {labId === 'part-led' && onOpenProject && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => onOpenProject('proj-l0')}
              >
                <Layers size={14} />
                对照 Level 0 热身板
              </button>
            )}
            {benchSimId && onOpenSimulation && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => onOpenSimulation(benchSimId)}
              >
                <Activity size={14} />
                打开交互仿真
              </button>
            )}
            {benchLesson && (
              <button
                type="button"
                className="btn btn-sm"
                title={benchLesson.title}
                onClick={() => onOpenLesson(benchLesson.id)}
              >
                <BookOpen size={14} />
                回看课程 {benchLesson.code}
              </button>
            )}
            {!inTest && benchAnswers.length > 0 && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => onAnswers(labId, [])}
              >
                <RotateCcw size={14} />
                重置教学练习
              </button>
            )}
          </div>
        </div>
        <div className="lab-case">
          <h2>{activeBenchMeta.title}</h2>
          <p>{activeBenchMeta.subtitle}</p>
        </div>
        {partTask && (
          <PartBench
            onOpenPart={onSelect}
            masteryAnswers={progress.labResponses?.[masteryKey(labId)] ?? []}
            onMasteryAnswers={a => onAnswers(masteryKey(labId), a)}
            taskId={partTask.id}
            answers={benchAnswers}
            onChange={nextAns => onAnswers(partTask.id, nextAns)}
            onPass={() => onPass(partTask.id)}
            onAsk={prompt => onAskTutor?.(prompt)}
          />
        )}
        {paired && !inTest && <button type="button" className="btn" onClick={() => onSelect(paired.id)}>
          同症状排故 · {paired.title}
        </button>}
        {sheetTask && (
          <DatasheetLab
            taskId={sheetTask.id}
            answers={benchAnswers}
            onChange={nextAns => onAnswers(sheetTask.id, nextAns)}
            onPass={() => onPass(sheetTask.id)}
            onAsk={prompt => onAskTutor?.(prompt)}
          />
        )}
        {examTask && (
          <DesignExam
            retryAnswers={progress.labResponses?.[retryKey(labId)] ?? []}
            onRetryAnswers={a => onAnswers(retryKey(labId), a)}
            taskId={examTask.id}
            answers={benchAnswers}
            onChange={nextAns => onAnswers(examTask.id, nextAns)}
            onPass={() => onPass(examTask.id)}
            onAsk={prompt => onAskTutor?.(prompt)}
            onReview={onPreviewTutor ? prompt => onPreviewTutor(prompt) : undefined}
          />
        )}
        <div className="flex-between flex-wrap" style={{ paddingTop: '8px', borderTop: '1px solid var(--border)' }}>
          <span className="text-muted" style={{ fontSize: '12.5px' }}>
            进度与输入自动保存在本地浏览器，支持随 JSON 备份导出与恢复。
          </span>
          <button className="btn btn-primary" type="button" onClick={() => onSelect(nextBenchId)}>
            继续 · {WORKBENCH_NAV_LABELS[nextBenchId] ?? labById(nextBenchId).phase}
            <ArrowRight size={15} />
          </button>
        </div>
      </article>
    ) : (
      <>
    <article className="card stack-md">
      <div className="flex-between flex-wrap">
        <span className="badge badge-accent">实训 {index + 1} · {lab.minutes} 分钟</span>
        <div className="flex-row flex-wrap">
          {lab.id === 'ate-channel-cal' && onMsa && <button type="button" className="btn btn-sm" onClick={onMsa}>交叉 GR&amp;R 实验</button>}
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
    {status[lab.id] === 'read' && LAB_ADDITIONS.has(lab.id) && (
      <p className="callout callout-amber">本关已补充{LAB_ADDITIONS.get(lab.id)}题。原答案已保留，补答后请重新核对。</p>
    )}
    {revealed && <>
    <form className="card stack-md" onSubmit={event => {
      event.preventDefault();
      setChecked(true);
      if (allDone && status[lab.id] !== 'guided') onPass(lab.id);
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
        {checked && <button className="btn" type="button" onClick={() => {
          setChecked(false);
          setRevealed(!investigation);
          // Keep the current slot count so a v48 retry isn't mistaken for v47 progress.
          onAnswers(lab.id, LAB_ADDITIONS.has(lab.id) ? answers.map(() => '') : []);
        }}><RotateCcw size={14}/>重新练习</button>}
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
    </>
    )}
  </div>;
}
