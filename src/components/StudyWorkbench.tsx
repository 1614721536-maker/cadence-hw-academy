import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PartQuestions, SweepLab } from './ParamLab';
import type { CircuitBlock } from '../types';
import { CORE_PART_DEEP_DIVES } from '../data/corePartDeepDive';
import { todayDay } from '../data/masteryProfile';
import {
  buildCircuitRecord,
  layerOf,
  layers,
  linkedControl,
  modes,
  parseStudyState,
  recordKey,
  savedBenchNotes,
  slot,

  type CircuitStudyState,
  type CoachProgressState,
  type SimProgressState,
  type StudyAttemptStatus,
  type StudyMode,
  type StudySave,
} from '../data/dailyStudy';
import { simulationsForCircuit } from '../data/simulations';
import type { SimulationValues } from '../data/simulationTypes';
import { resolveCoreDeepPartKey } from '../utils/schematicHighlight';
import { CircuitBlockDiagram } from './diagrams/CircuitBlockDiagrams';
import { LinkedExperiment } from './LinkedExperiment';
import { PartCoach } from './PartCoach';
import './dailyStudy.css';
import {
  benchCases,
  recommendedBenchIndex,
  reviewPlan,
  totalBenchmarkCoverage,
} from '../data/benchReview';
import { getLastOralPart } from '../utils/aiSessionStore';
import { TutorPlanReview } from './TutorAcceptance';

export interface StudyTools {
  mode?: StudyMode;
  record: string[];
  save: StudySave;
  back: () => void;
  open: (model: string, values: SimulationValues) => void;
}

const BENCH_STATUS_LABEL: Record<StudyAttemptStatus, { label: string; cls: string }> = {
  idle: { label: '未开始', cls: '' },
  attempted: { label: '已尝试（待补全）', cls: 'badge-accent' },
  needs_correction: { label: '待纠错或补充依据', cls: 'badge-amber' },
  passed: { label: '主读数符合算例', cls: 'badge-green' },
};

export function StudyWorkbench({
  block,
  tools,
  source,
  active,
  setActive,
}: {
  block: CircuitBlock;
  tools: StudyTools;
  source: string;
  active?: StudyMode;
  setActive: (m?: StudyMode) => void;
}) {
  const { id } = block;
  const { record, save } = tools;
  const parts = CORE_PART_DEEP_DIVES[id].parts;
  const keys = Object.keys(parts);
  const stages = useMemo(
    () =>
      layers
        .map((_, i) => keys.filter((k) => layerOf(id, k) === i))
        .map((items, i) => ({ items, i }))
        .filter((s) => s.items.length),
    [id, keys]
  );
  const hasSim = simulationsForCircuit(id).length > 0;
  const firstLinked = keys.find((k) => linkedControl(id, k));
  const persisted = useMemo(() => parseStudyState(record), [record]);

  const initialStep =
    persisted.read && persisted.read.step >= 0 && persisted.read.step < stages.length
      ? persisted.read.step
      : 0;
  const [step, setStep] = useState<number>(initialStep);
  const [seen, setSeen] = useState<number[]>(() =>
    persisted.read && (!record[0] || record[0] === todayDay()) ? persisted.read.seen.filter((n) => n >= 0 && n < stages.length) : []
  );
  const [whole, setWhole] = useState(false);
  const [zoom, setZoom] = useState(false);
  const [peekDiagram, setPeekDiagram] = useState(false);
  const [selectNonce, setSelectNonce] = useState(0);
  const [simBound, setSimBound] = useState(true);
  const [detectedRefs, setDetectedRefsRaw] = useState<string[]>([]);
  const setDetectedRefs = useCallback((next: string[]) => {
    setDetectedRefsRaw((prev) =>
      prev.length === next.length && prev.every((v, i) => v === next[i]) ? prev : next
    );
  }, []);

  const pending = [record[4], ...(record[5] || '').split('\n')].filter((k) => keys.includes(k));
  const recent = [record[9], record[8]].find((k) => keys.includes(k));

  const pickInitialPart = (mode?: StudyMode): string => {
    if (mode === 'sim') {
      if (persisted.sim?.part && keys.includes(persisted.sim.part)) {
        return persisted.sim.part;
      }
      if (firstLinked) return firstLinked;
    }
    if (mode === 'coach') {
      const oralPart = getLastOralPart(id);
      if (oralPart && keys.includes(oralPart)) {
        return oralPart;
      }
      if (persisted.coach?.part && keys.includes(persisted.coach.part) && persisted.coach.queue.length > 0) {
        return persisted.coach.part;
      }
      return pending[0] || (keys.includes(record[8]) && record[1] === todayDay() ? record[8] : recent) || keys[0];
    }
    if (mode === 'bench') {
      return (keys.includes(record[7]) ? record[7] : recent) || keys[0];
    }
    if (mode === 'read') {
      if (persisted.read?.part && stages[initialStep]?.items.includes(persisted.read.part)) {
        return persisted.read.part;
      }
      return stages[initialStep]?.items[0] ?? stages[0].items[0];
    }
    return keys[0];
  };

  const [part, setPart] = useState<string>(() => pickInitialPart(active));
  const [warning, setWarning] = useState('');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [benchAlert, setBenchAlert] = useState('');
  type BenchFields = {condition:string; probeRef:string; expected:string; troubleshoot:string};
  const [forms,setForms] = useState<Record<string,BenchFields>>({});

  const notesList = savedBenchNotes(record);
  const prefix = part + '\n';
  const savedNote = notesList.find((line) => line.startsWith(prefix))?.slice(prefix.length);
  const note = notes[part] ?? savedNote ?? '';
  const fromNote = (label:string) => (note.split('；').find(s=>s.startsWith(label+'：')) ?? '').slice(label.length+1);
  const benchFields = forms[part] ?? {
    condition:fromNote('工况'),probeRef:fromNote('测点与参考点'),
    expected:fromNote('预期读数'),troubleshoot:fromNote('异常排查'),
  };
  const [selections,setSelections] = useState<Record<string,number>>({});
  const tasks=benchCases[id] ?? [];
  const previous=persisted.bench?.part===part ? persisted.bench.caseIndex : undefined;
  const chosen=selections[part] ?? previous ?? (tasks.length ? 0 : -1);
  const task=tasks[chosen];
  const review=useMemo(()=>reviewPlan(id,note,task),[id,note,task]);
  const benchCheck=review.form;
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    if (active) root.current?.scrollIntoView?.({ block: 'start' });
  }, [active]);

  const stage = stages[step] ?? stages[0];
  const layered = active === 'read' && !whole;

  const resolve = useCallback(
    (ref: string, labels: string[] = []) => resolveCoreDeepPartKey(ref, keys, labels, block.keyParts).key,
    [keys, block.keyParts]
  );

  // Detect which deep-dive keys actually appear as `<g data-schematic-part="...">` on this SVG
  const drawnKeys = useMemo(() => {
    const set = new Set<string>();
    for (const ref of detectedRefs) {
      const k = resolve(ref);
      if (k) set.add(k);
    }
    return set;
  }, [detectedRefs, resolve]);

  const stageHasDrawnSymbol = useMemo(() => {
    if (detectedRefs.length === 0) return true;
    return stage.items.some((k) => drawnKeys.has(k));
  }, [detectedRefs.length, stage.items, drawnKeys]);

  const isPartOffDiagram = (k: string) => detectedRefs.length > 0 && !drawnKeys.has(k);

  const update = (
    fields: Record<number, string>,
    statePatch?: Partial<CircuitStudyState>,
    entries?: string[]
  ) => {
    const next = buildCircuitRecord(record, fields, statePatch, entries);
    save(recordKey(id), next);
  };

  const select = (key: string, persistRead = false) => {
    setWarning('');
    setBenchAlert('');
    setPart(key);
    setSelectNonce((n) => n + 1);
    const nextStep = stages.findIndex((s) => s.items.includes(key));
    const resolvedStep = nextStep >= 0 ? nextStep : step;
    setStep(resolvedStep);
    if (persistRead) {
      update({}, { read: { step: resolvedStep, seen, part: key } });
    }
  };

  const handleCoachProgress = (coachState: CoachProgressState) => {
    const remaining = pending.filter((k) => k !== coachState.part);
    const fields: Record<number, string> = { 9: coachState.part };
    if (coachState.status === 'needs_correction') {
      remaining.unshift(coachState.part);
      fields[2] = '';
      fields[4] = remaining[0] ?? '';
      fields[5] = remaining.slice(1).join('\n');
    } else if (coachState.status === 'passed') {
      fields[2] = remaining.length ? '' : todayDay();
      fields[4] = remaining[0] ?? '';
      fields[5] = remaining.slice(1).join('\n');
    }
    update(fields, { coach: coachState });
  };

  const handleSimStateChange = (simState: SimProgressState) => {
    update({ 8: simState.part }, { sim: simState });
  };

  const handleSimFinish = (
    resultNote: string,
    resultStatus: 'passed' | 'needs_correction',
    simState: SimProgressState
  ) => {
    // Coach retries belong to the oral quiz only. A model run must never clear a missed question.
    update({1:resultStatus==='passed'?todayDay():'', 6:resultNote, 8:part}, {sim:simState});
  };

  const handleSaveBench = (manual=false) => {
    const updatedNotes = [prefix + note, ...notesList.filter((line) => !line.startsWith(prefix))];
    const selfChecked=manual && chosen===-1 && review.kind==='unknown' && review.form.ok;
    const complete=review.kind==='consistent' || selfChecked;
    setBenchAlert(complete?'':review.reason);
    update(
      { 3: complete?todayDay():'', 7: part },
      { bench: { part, caseIndex:chosen, status:complete?'passed':review.kind==='unknown'?'attempted':'needs_correction' } },
      updatedNotes
    );
  };

  const applyStructuredBench = (patch: Partial<typeof benchFields>) => {
    const next = { ...benchFields, ...patch };
    setForms(prev=>({...prev,[part]:next}));
    const assembled = [
      next.condition.trim() ? `工况：${next.condition.trim()}` : '',
      next.probeRef.trim() ? `测点与参考点：${next.probeRef.trim()}` : '',
      next.expected.trim() ? `预期读数：${next.expected.trim()}` : '',
      next.troubleshoot.trim() ? `异常排查：${next.troubleshoot.trim()}` : '',
    ]
      .filter(Boolean)
      .join('；');
    setNotes((prev) => ({ ...prev, [part]: assembled.slice(0, 360) }));
    setBenchAlert('');
  };

  const day = todayDay();

  const changeMode = (m?: StudyMode) => {
    setBenchAlert('');
    setWarning('');
    if (!m) {
      setWhole(false);
      setActive(undefined);
      return;
    }
    if (m === 'read') {
      const targetStep =
        persisted.read && persisted.read.step >= 0 && persisted.read.step < stages.length
          ? persisted.read.step
          : step;
      const targetPart =
        persisted.read?.part && stages[targetStep]?.items.includes(persisted.read.part)
          ? persisted.read.part
          : stages[targetStep]?.items[0] ?? stages[0].items[0];
      setStep(targetStep);
      setPart(targetPart);
      setWhole(false);
      setActive(m);
      return;
    }
    if (m === 'coach') {
      const oralPart = getLastOralPart(id);
      const resumePart =
        oralPart && keys.includes(oralPart)
          ? oralPart
          : persisted.coach?.part && keys.includes(persisted.coach.part) && persisted.coach.queue.length > 0
            ? persisted.coach.part
            : active
              ? part
              : pending[0] || (keys.includes(source) ? source : keys[0]);
      select(resumePart);
      setWhole(false);
      setActive(m);
      return;
    }
    const target = active ? part : keys.includes(source) ? source : pickInitialPart(m);
    select(target);
    setWhole(false);
    setActive(m);
  };

  const layerStateFn = useMemo(() => {
    if (!layered) return undefined;
    return (ref: string): 'current' | 'past' | 'future' | undefined => {
      const key = resolve(ref);
      if (!key) return undefined;
      if (!stageHasDrawnSymbol) return 'past';
      const i = layerOf(id, key);
      return i === stage.i ? 'current' : i < stage.i ? 'past' : 'future';
    };
  }, [layered, resolve, stageHasDrawnSymbol, id, stage.i]);

  const benchStatus: StudyAttemptStatus =
    savedNote === note && previous===chosen && persisted.bench?.part===part &&
    (persisted.bench.status!=='passed' || (task ? review.kind==='consistent' : review.kind==='unknown')) &&
    (record[3]===day || persisted.bench.status==='needs_correction')
      ? persisted.bench.status : note.trim() ? 'attempted' : 'idle';
  const benchBadge = BENCH_STATUS_LABEL[benchStatus];

  return (
    <section ref={root} className="card stack-sm study61" aria-label="电路学习训练">
      <div className="study-actions">
        <button type="button" className="btn btn-sm" aria-pressed={!active} onClick={() => changeMode()}>
          原图
        </button>
        {(Object.keys(modes) as StudyMode[]).map((m) =>
          m === 'sim' && !hasSim ? null : (
            <button
              type="button"
              className="btn btn-sm"
              key={m}
              aria-pressed={active === m}
              onClick={() => active !== m && changeMode(m)}
            >
              {record[slot[m]] === day ? '✓ ' : ''}
              {modes[m]}
            </button>
          )
        )}
      </div>
      {active && (
        <>
          {active === 'read' && (
            <>
              <div className="study-actions">
                {stages.map((s, n) => {
                  const stageOffDiagram =
                    detectedRefs.length > 0 && !s.items.some((k) => drawnKeys.has(k));
                  return (
                    <button
                      type="button"
                      key={s.i}
                      className="btn btn-sm"
                      aria-pressed={layered && step === n}
                      onClick={() => {
                        setStep(n);
                        setPart(s.items[0]);
                        setWhole(false);
                        update({}, { read: { step: n, seen, part: s.items[0] } });
                      }}
                    >
                      {seen.includes(n) ? '✓ ' : ''}
                      {n + 1} {layers[s.i][0]}
                      {stageOffDiagram ? '（拓展）' : ''}
                    </button>
                  );
                })}
                <button type="button" className="btn btn-sm" aria-pressed={whole} onClick={() => setWhole(!whole)}>
                  全图对照
                </button>
              </div>
              <b>{layers[stage.i][1]}</b>
              <small>
                {stageHasDrawnSymbol
                  ? '按功能逐层叠加。当前层高亮，后续器件淡显。连线与未单独标注的符号保留作定位，淡显不代表断路。'
                  : '本层为「拓展说明，图中未画出」：原理图未绘制该独立符号，请结合下方文字与全图对应节点理解。'}
              </small>
            </>
          )}
          {(active === 'coach' || active === 'bench') && (
            <div className="study-actions">
              <button
                type="button"
                className="btn btn-sm"
                aria-pressed={peekDiagram}
                onClick={() => setPeekDiagram((v) => !v)}
              >
                {peekDiagram ? '收起对照原理图' : '对照看原理图（不丢失当前对话）'}
              </button>
              {peekDiagram && (
                <button type="button" className="btn btn-sm" aria-pressed={zoom} onClick={() => setZoom(!zoom)}>
                  {zoom ? '适应屏幕' : '放大看图'}
                </button>
              )}
            </div>
          )}
          {(active === 'read' || active === 'sim' || ((active === 'coach' || active === 'bench') && peekDiagram)) && (
            <>
              {(active === 'read' || active === 'sim') && (
                <button type="button" className="btn btn-sm" aria-pressed={zoom} onClick={() => setZoom(!zoom)}>
                  {zoom ? '适应屏幕' : '放大看图'}
                </button>
              )}
              <div className={zoom ? 'study-zoom' : ''}>
                <CircuitBlockDiagram
                  blockId={id}
                  keyParts={block.keyParts}
                  onDetectedRefs={setDetectedRefs}
                  highlightedPart={
                    layered || (active === 'sim' && !simBound)
                      ? null
                      : { part, exactRef: part.split(' / ')[0] }
                  }
                  layerState={layerStateFn}
                  onSelectPart={(selection) => {
                    const ref = selection.rawRef || selection.part;
                    const key = resolve(ref, selection.labels);
                    if (key) select(key, active === 'read');
                    else setWarning('未匹配独立器件卡，请从下方选择具体位号。');
                  }}
                />
              </div>
            </>
          )}
          {warning && <small role="status">{warning}</small>}
          {active === 'sim' && (
            <small>点图中器件或下方位号切换实验。↗ 表示有对应模型参数，每次点击已映射位号都会重新定位到该器件的模型与参数。</small>
          )}
          <div className="study-actions">
            {(layered ? stage.items : keys).map((k) => (
              <button
                type="button"
                className="btn btn-sm"
                key={k}
                aria-pressed={k === part && (active !== 'sim' || simBound)}
                onClick={() => select(k, active === 'read')}
              >
                {k}
                {active === 'sim' && linkedControl(id, k) ? ' ↗' : ''}
                {active === 'read' && isPartOffDiagram(k) ? '（图中未画）' : ''}
              </button>
            ))}
          </div>
          {active === 'read' && (
            <>
              <div className="flex-between flex-wrap" style={{ gap: '6px' }}>
                <h3>
                  {part} · {layers[stage.i][0]}
                </h3>
                {isPartOffDiagram(part) && (
                  <span className="badge badge-amber" data-testid="off-diagram-badge">
                    拓展说明，图中未画出
                  </span>
                )}
              </div>
              <p>{parts[part].nodes}</p>
              <p>{parts[part].states}</p>
              <details>
                <summary>改值、漏装会怎样？怎样验证？</summary>
                <p>{parts[part].calc}</p>
                <p>{parts[part].faults}</p>
                <p>{parts[part].verify}</p>
              </details>
              <div className="study-deep-panel">
                <span className="study-deep-title">深度自测与改参推演（选做）</span>
                <PartQuestions key={part} block={block} part={part}/>
                <details className="hw70"><summary>本电路 · 改参数算读数</summary><SweepLab key={id} id={id}/></details>
              </div>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  const completed = Array.from(new Set([...seen, step]));
                  setSeen(completed);
                  const next = stages.findIndex((_, i) => !completed.includes(i));
                  if (next >= 0) {
                    const nextPart = stages[next].items[0];
                    setStep(next);
                    setPart(nextPart);
                    setWhole(false);
                    update({}, { read: { step: next, seen: completed, part: nextPart } });
                  } else {
                    update({ 0: day }, { read: { step, seen: completed, part } });
                    setWhole(true);
                  }
                }}
              >
                {seen.length === stages.length
                  ? '已完成分层读图'
                  : '已理清本层 · ' +
                    (seen.length + Number(!seen.includes(step)) === stages.length ? '完成读图' : '继续下一层')}
              </button>
            </>
          )}
          {active === 'sim' && hasSim && (
            <LinkedExperiment
              key={id}
              id={id}
              part={part}
              focusNonce={selectNonce}
              savedSim={persisted.sim}
              onBindChange={setSimBound}
              onStateChange={handleSimStateChange}
              open={tools.open}
              finish={handleSimFinish}
            />
          )}
          {active === 'coach' && (
            <PartCoach
              key={`${id}-${part}`}
              id={id}
              part={part}
              savedCoach={persisted.coach?.part===part ? persisted.coach : persisted.otherCoaches?.find(c=>c.part===part)}
              onProgress={handleCoachProgress}
              experiment={record[6]}
              miss={() => {}}
              finish={() => {}}
            />
          )}
          {active === 'coach' && record[4] && record[4] !== part && (
            <small>请回到 {record[4]} 完成错题复测，才能记入今日计划。</small>
          )}
          {active === 'bench' && (
            <>
              <div className="flex-between flex-wrap" style={{ gap: '8px' }}>
                <h3>为 {part} 写一份可复现的验证方案</h3>
                <div className="study-actions">
                  <span className="badge" data-testid="bench-coverage-badge">
                    {`全库 ${totalBenchmarkCoverage().circuits}/50 电路 · 本电路 ${tasks.length} 道算例`}
                  </span>
                  <span className={`badge ${benchBadge.cls}`} data-testid="bench-attempt-status">
                    {benchStatus==='passed' && !task ? '已自行对照课件' : benchBadge.label}
                  </span>
                </div>
              </div>
              {record[6] && <small>上次实验 · {record[6]}</small>}
              <div className="study-actions">
                <label>校验方式　<select aria-label="校验方式" value={chosen} onChange={e=>{
                  setSelections({...selections,[part]:Number(e.target.value)});
                  setBenchAlert('');
                }}>
                  {tasks.map((t,i)=><option key={i} value={i}>{t.title}</option>)}
                  <option value={-1}>自由方案 · 自行对照</option>
                </select></label>
                {tasks.length > 1 && recommendedBenchIndex(id, part) !== chosen && recommendedBenchIndex(id, part) >= 0 && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      setSelections({ ...selections, [part]: recommendedBenchIndex(id, part) });
                      setBenchAlert('');
                    }}
                  >
                    切至 {part} 对应算例：{tasks[recommendedBenchIndex(id, part)].title}
                  </button>
                )}
              </div>
              {task ? <div className="callout">
                <strong>{task.condition}</strong>
                <p>
                  {task.cold
                    ? `按上述离线/核算工况填写（不可带电测阻值），写明测点与参考点，用“预期”引出一个标称读数（${task.unit}），再说明异常如何排查。`
                    : task.input !== undefined
                      ? `按上述工况填写，以 ${task.input} V 开头，写出测点和参考点，用“预期”引出一个标称读数（${task.unit}），再说明异常如何排查。`
                      : `按上述工况填写关键条件，写出测点和参考点，用“预期”引出一个标称读数（${task.unit}），再说明异常如何排查。`}
                </p>
                <small>
                  只核对本题的主要条件、测点、参考点和主读数。±2% 用于教学舍入，不代表实板公差。
                  {task.mains || task.isolated ? ' 本题涉及高压/隔离安全边界，严禁违规跨接或普通地夹碰热地。' : ' 其他读数、排查步骤和操作安全需另行核实。'}
                </small>
                <div className="study-actions" style={{ marginTop: '6px' }}>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      applyStructuredBench({
                        condition: task.condition,
                        probeRef: benchFields.probeRef,
                        expected: benchFields.expected,
                        troubleshoot: benchFields.troubleshoot,
                      });
                    }}
                  >
                    填入本题工况模板（不含答案）
                  </button>
                </div>
              </div> : <p>写明工况、测点与参考点、预期读数或波形、异常排查动作。自由方案保存为草稿，需自行核算后确认。</p>}
              {benchStatus==='passed' && task && <p role="status">{review.reason}</p>}
              <div className="study-actions" aria-label="验证方案五维检查">
                <span className={`badge ${review.stages.safety ? 'badge-green' : 'badge-amber'}`}>
                  {review.stages.safety ? '✓ ' : '! '}安全合规
                </span>
                <span className={`badge ${task ? (review.stages.condition ? 'badge-green' : '') : (benchCheck.checks.condition ? 'badge-green' : '')}`}>
                  {(task ? review.stages.condition : benchCheck.checks.condition) ? '✓ ' : '○ '}工况条件
                </span>
                <span className={`badge ${task ? (review.stages.probeRef ? 'badge-green' : '') : (benchCheck.checks.probeRef ? 'badge-green' : '')}`}>
                  {(task ? review.stages.probeRef : benchCheck.checks.probeRef) ? '✓ ' : '○ '}测点与参考点
                </span>
                <span className={`badge ${task ? (review.stages.reading ? 'badge-green' : '') : (benchCheck.checks.expected ? 'badge-green' : '')}`}>
                  {(task ? review.stages.reading : benchCheck.checks.expected) ? '✓ ' : '○ '}{task ? `主读数(${task.unit} ±2%)` : '预期读数范围'}
                </span>
                <span className={`badge ${benchCheck.checks.troubleshoot ? 'badge-green' : ''}`}>
                  {benchCheck.checks.troubleshoot ? '✓ ' : '○ '}异常排查动作
                </span>
              </div>
              <details>
                <summary>按四要素分栏填写（自动拼入下方方案）</summary>
                <div className="grid-2" style={{ gap: '8px', marginTop: '6px' }}>
                  <input
                    aria-label="工况条件"
                    placeholder="如：12V 限流上电，带载 2A"
                    value={benchFields.condition}
                    onChange={(e) => applyStructuredBench({ condition: e.target.value })}
                  />
                  <input
                    aria-label="测点与参考点"
                    placeholder="如：短地弹簧接本地 PGND，测 COUT 焊盘"
                    value={benchFields.probeRef}
                    onChange={(e) => applyStructuredBench({ probeRef: e.target.value })}
                  />
                  <input
                    aria-label="预期读数范围"
                    placeholder="如：VOUT 3.30V ±2%，纹波 < 30mVpp"
                    value={benchFields.expected}
                    onChange={(e) => applyStructuredBench({ expected: e.target.value })}
                  />
                  <input
                    aria-label="异常排查动作"
                    placeholder="如：若无输出则断电排查 L1 虚焊与 EN 分压"
                    value={benchFields.troubleshoot}
                    onChange={(e) => applyStructuredBench({ troubleshoot: e.target.value })}
                  />
                </div>
              </details>
              <textarea
                maxLength={360}
                value={note}
                aria-label="验证方案笔记"
                placeholder="在……工况下，以……为参考点，测……节点。预计读数/波形在……范围；若偏离则检查……"
                onChange={(e) => {
                  setForms(prev=>{const copy={...prev};delete copy[part];return copy;});
                  setNotes({ ...notes, [part]: e.target.value });
                  setBenchAlert('');
                }}
              />
              {benchAlert && (
                <div className="callout callout-amber" role="alert" style={{ fontSize: '12.5px' }}>
                  {benchAlert}
                </div>
              )}
              <details>
                <summary>对照课件验证方法</summary>
                <p>{parts[part].nodes}</p>
                <p>{parts[part].calc}</p>
                <p>{parts[part].faults}</p>
                <p>{parts[part].verify}</p>
                <p>{parts[part].redesign}</p>
                {chosen===-1 && benchCheck.ok && review.kind==='unknown' && benchStatus!=='passed' &&
                  <button type="button" className="btn btn-sm" onClick={()=>handleSaveBench(true)}>已自行核算并核对测法，记录自查</button>}
              </details>
              <button
                type="button"
                className="btn btn-sm"
                disabled={!note.trim()}
                onClick={()=>handleSaveBench()}
              >
                {benchStatus === 'passed' ? '已保存 · ' + part : '保存方案并检查'}
              </button>
              <TutorPlanReview key={JSON.stringify([id,part,chosen])} id={id} part={part} caseIndex={chosen}
                condition={task ? task.title+'，'+task.condition : '自由方案，以学生提供的工况为准'} note={note} />
            </>
          )}
          <div className="study-actions">
            <button type="button" className="btn btn-sm" onClick={tools.back}>
              返回今日计划
            </button>
            {record[slot[active]] === day && (active!=='bench' || benchStatus==='passed') && <strong>✓ 今日已记录</strong>}
          </div>
        </>
      )}
    </section>
  );
}
