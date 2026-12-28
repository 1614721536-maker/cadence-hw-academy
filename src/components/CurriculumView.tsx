import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  Clock,
  Layers,
  MessageCircleQuestion,
  NotebookPen,
  PanelLeftClose,
  PanelLeftOpen,
  Target,
  Wrench,
} from 'lucide-react';
import type { CalcTab, CircuitBlockId, CompositeCircuitId, SeniorTopicId, UserProgress } from '../types';
import { CORE_STAGES, LESSONS, STAGES, mainCourseProgress } from '../data/curriculum';
import { CIRCUIT_BLOCKS } from '../data/circuitBlocks';
import { COMPOSITE_CIRCUITS } from '../data/compositeCircuits';
import { SENIOR_TOPICS } from '../data/seniorTopics';
import { simulationsForLesson } from '../data/simulations';
import { LESSON_DEEP_DIVES } from '../data/lessonDeepDives';
import { EngineeringDiagram } from './diagrams/EngineeringDiagrams';
import { RichText } from './RichText';

interface CurriculumViewProps {
  selectedLessonId: string;
  progress: UserProgress;
  onSelectLesson: (lessonId: string) => void;
  onToggleComplete: (lessonId: string) => void;
  onUpdateNote: (lessonId: string, note: string) => void;
  onOpenCalculator: (tab: CalcTab) => void;
  onOpenCircuitBlock?: (blockId: CircuitBlockId) => void;
  onOpenCompositeCircuit?: (compositeId: CompositeCircuitId) => void;
  onOpenSeniorTopic?: (topicId: SeniorTopicId) => void;
  onAskTutor?: (prompt: string) => void;
  onOpenSimulation?: (id: string) => void;
  startCollapsed?: boolean;
}

const CALC_LABELS: Record<CalcTab, string> = {
  trace: '线宽与压降计算器',
  impedance: '阻抗估算计算器',
  via: '过孔载流计算器',
  dcdc: 'DC-DC 分压计算器',
  rc: 'RC 滤波计算器',
  led: 'LED 限流计算器',
};

export const CurriculumView: React.FC<CurriculumViewProps> = ({
  selectedLessonId,
  progress,
  onSelectLesson,
  onToggleComplete,
  onUpdateNote,
  onOpenCalculator,
  onOpenCircuitBlock,
  onOpenCompositeCircuit,
  onOpenSeniorTopic,
  onOpenSimulation,
  onAskTutor,
  startCollapsed = false,
}) => {
  const [showToc, setShowToc] = useState<boolean>(() =>
    startCollapsed ? false : typeof window === 'undefined' ? true : window.innerWidth > 1080
  );
  useEffect(() => {
    if (startCollapsed) {
      setShowToc(false);
    }
  }, [startCollapsed]);
  const articleRef = useRef<HTMLElement>(null);
  const currentIndex = Math.max(
    0,
    LESSONS.findIndex((l) => l.id === selectedLessonId)
  );
  const selectLessonAndScroll = (lessonId: string) => {
    onSelectLesson(lessonId);
    if (typeof window !== 'undefined') {
      if (window.innerWidth <= 1080 && articleRef.current) {
        articleRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  };
  const lesson = LESSONS[currentIndex] ?? LESSONS[0];
  const currentStage = STAGES.find((s) => s.id === lesson.stageId) ?? STAGES[0];
  const completedSet = new Set(progress.completedLessons);
  const course = mainCourseProgress(progress.completedLessons);
  const isCompleted = completedSet.has(lesson.id);

  const [expandedStages, setExpandedStages] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const s of STAGES) {
      initial[s.id] = s.id === lesson.stageId;
    }
    return initial;
  });

  useEffect(() => {
    setExpandedStages((prev) =>
      prev[lesson.stageId] ? prev : { ...prev, [lesson.stageId]: true }
    );
  }, [lesson.stageId]);

  const toggleStage = (stageId: string) => {
    setExpandedStages((prev) => ({ ...prev, [stageId]: !prev[stageId] }));
  };

  const allStagesExpanded = STAGES.every((s) => expandedStages[s.id]);
  const handleToggleAllStages = () => {
    const next: Record<string, boolean> = {};
    for (const s of STAGES) {
      next[s.id] = allStagesExpanded ? s.id === lesson.stageId : true;
    }
    setExpandedStages(next);
  };

  const prevLesson = currentIndex > 0 ? LESSONS[currentIndex - 1] : null;
  const nextLesson = currentIndex < LESSONS.length - 1 ? LESSONS[currentIndex + 1] : null;
  const noteText = progress.lessonNotes[lesson.id] ?? '';

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <h1 className="page-title">系统化 Cadence 硬件课程体系</h1>
          <p className="page-subtitle">
            {CORE_STAGES.length} 个主线阶段 · {course.total} 节硬件研发课程 · 另有 {course.electiveTotal} 节 ATE 选修
          </p>
        </div>
        <div className="flex-row flex-wrap">
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setShowToc((prev) => !prev)}
          >
            {showToc ? <PanelLeftClose size={14} /> : <PanelLeftOpen size={14} />}
            <span>{showToc ? '收起目录（全宽阅读）' : '展开课程目录'}</span>
          </button>
          <span className="badge badge-green mono">
            主线 {course.completed}/{course.total} · 选修 {course.electiveDone}/{course.electiveTotal}
          </span>
        </div>
      </div>

      <div
        className={showToc ? 'split-layout' : 'stack-md'}
      >
        {/* Left Stage & Lesson Directory */}
        {showToc && (
        <aside className="card stack-sm toc-panel" style={{ padding: '14px' }} aria-label="课程目录">
          <div className="flex-between" style={{ padding: '2px 4px 8px', flexShrink: 0 }}>
            <span style={{ fontWeight: 700, fontSize: '13.5px' }}>
              课程目录{' '}
              <span className="text-muted mono" style={{ fontSize: '11.5px', fontWeight: 500 }}>
                主线 {Math.round((course.completed / course.total) * 100)}%
              </span>
            </span>
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              style={{ padding: '2px 6px', fontSize: '11.5px' }}
              onClick={handleToggleAllStages}
            >
              {allStagesExpanded ? '仅看当前' : '全部展开'}
            </button>
          </div>

          {STAGES.map((stage) => {
            const stageLessons = LESSONS.filter((l) => l.stageId === stage.id);
            const stageDone = stageLessons.filter((l) => completedSet.has(l.id)).length;
            const open = expandedStages[stage.id] ?? false;

            return (
              <div
                key={stage.id}
                style={{
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius-md)',
                  overflow: 'hidden',
                  background: 'var(--elevated)',
                  flexShrink: 0,
                }}
              >
                <button
                  type="button"
                  onClick={() => toggleStage(stage.id)}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    padding: '9px 10px',
                    border: 'none',
                    background: 'transparent',
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  <span className="flex-row" style={{ gap: '6px', minWidth: 0 }}>
                    {open ? (
                      <ChevronDown size={14} className="text-muted" />
                    ) : (
                      <ChevronRight size={14} className="text-muted" />
                    )}
                    <span
                      style={{
                        fontSize: '12.5px',
                        fontWeight: 700,
                        color: 'var(--text)',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      S{stage.number} · {stage.title}
                    </span>
                  </span>
                  <span className="badge mono" style={{ fontSize: '10.5px' }}>
                    {stageDone}/{stageLessons.length}
                  </span>
                </button>

                {open && (
                  <div
                    className="stack-sm"
                    style={{
                      padding: '4px 6px 8px',
                      gap: '4px',
                      borderTop: '1px solid var(--border)',
                      background: 'var(--panel)',
                    }}
                  >
                    {stageLessons.map((item) => {
                      const active = item.id === lesson.id;
                      const done = completedSet.has(item.id);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => selectLessonAndScroll(item.id)}
                          style={{
                            width: '100%',
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: '8px',
                            padding: '7px 8px',
                            borderRadius: 'var(--radius-sm)',
                            border: active
                              ? '1px solid var(--accent)'
                              : '1px solid transparent',
                            background: active ? 'var(--accent-soft)' : 'transparent',
                            color: active ? 'var(--accent)' : 'var(--text)',
                            textAlign: 'left',
                            cursor: 'pointer',
                            fontSize: '12.5px',
                            lineHeight: 1.4,
                          }}
                        >
                          <span style={{ marginTop: '2px', flexShrink: 0 }}>
                            {done ? (
                              <CheckCircle2 size={14} className="text-green" />
                            ) : (
                              <Circle size={14} className="text-muted" />
                            )}
                          </span>
                          <span>
                            <span className="mono" style={{ fontWeight: 700, marginRight: '5px' }}>
                              {item.code}
                            </span>
                            <span>{item.title}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </aside>
        )}

        {/* Right Main Lesson Reader */}
        <article ref={articleRef} className="stack-md">
          {/* Lesson Header */}
          <div className="card stack-md">
            <div className="flex-between flex-wrap">
              <div className="flex-row flex-wrap" style={{ gap: '8px' }}>
                <span className="badge badge-accent">
                  阶段 {currentStage.number} · {currentStage.title}
                </span>
                <span className="badge mono">{lesson.code}</span>
                <span
                  className={`badge ${
                    lesson.difficulty === '实战'
                      ? 'badge-amber'
                      : lesson.difficulty === '进阶'
                        ? 'badge-accent'
                        : 'badge-green'
                  }`}
                >
                  {lesson.difficulty}
                </span>
                <span className="badge">
                  <Clock size={12} /> {lesson.durationMin} 分钟
                </span>
              </div>

              <div className="flex-row flex-wrap" style={{ gap: '8px' }}>
                {onAskTutor && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() =>
                      onAskTutor(
                        `请按工作原理、器件作用、取值依据和实测方法讲解【${lesson.code} ${lesson.title}】，说明每一步怎样影响下一步。`
                      )
                    }
                  >
                    <MessageCircleQuestion size={14} className="text-accent" />
                    <span>问 AI：讲透本节</span>
                  </button>
                )}
                {onOpenSimulation && simulationsForLesson(lesson.id).map(model => (
                  <button className="btn btn-primary btn-sm" type="button" key={model.id} onClick={() => onOpenSimulation(model.id)}>
                    <Activity size={14}/><span>交互仿真 · {model.title}</span>
                  </button>
                ))}
                {lesson.recommendedCalc && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() =>
                      lesson.recommendedCalc && onOpenCalculator(lesson.recommendedCalc)
                    }
                  >
                    <Calculator size={14} />
                    <span>打开{CALC_LABELS[lesson.recommendedCalc]}</span>
                  </button>
                )}
                <button
                  type="button"
                  className={`btn btn-sm ${isCompleted ? 'btn-success' : 'btn-primary'}`}
                  onClick={() => onToggleComplete(lesson.id)}
                >
                  <CheckCircle2 size={15} />
                  <span>{isCompleted ? '已掌握（点击取消）' : '标记本节已掌握'}</span>
                </button>
              </div>
            </div>

            <div className="stack-sm">
              <h2 style={{ fontSize: '20px', fontWeight: 700 }}>{lesson.title}</h2>
              <p className="text-muted" style={{ fontSize: '13.5px' }}>
                <RichText text={lesson.summary} />
              </p>
            </div>

            {/* Learning Objectives */}
            <div className="callout callout-accent stack-sm">
              <div className="flex-row" style={{ gap: '6px', fontWeight: 700, color: 'var(--accent)' }}>
                <Target size={15} />
                <span>本节学习目标</span>
              </div>
              <ul style={{ margin: 0, paddingLeft: '20px' }} className="stack-sm">
                {lesson.objectives.map((obj) => (
                  <li key={obj} style={{ fontSize: '13px' }}>
                    {obj}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Optional Engineering Diagram */}
          {lesson.diagramId && <EngineeringDiagram diagramId={lesson.diagramId} />}

          {/* Core Engineering Concepts */}
          <div className="card stack-md">
            <h3 className="card-title">
              <BookOpen size={16} className="text-accent" />
              <span>核心工程原理与实战精讲</span>
            </h3>
            <div className="stack-md">
              {lesson.concepts.map((concept, idx) => (
                <div key={concept.title} className="card-elevated stack-sm">
                  <div className="flex-between flex-wrap" style={{ gap: '8px' }}>
                    <div style={{ fontWeight: 700, fontSize: '14.5px', color: 'var(--text)' }}>
                      {idx + 1}. {concept.title}
                    </div>
                    {onAskTutor && (
                      <button
                        type="button"
                        className="tutor-chip"
                        onClick={() =>
                          onAskTutor(
                            `在课程【${lesson.code} ${lesson.title}】里，知识点「${concept.title}」我还不够透彻，请把它的底层物理原理、因果逻辑和画错时的失效机理彻底讲清楚，用课件给出的条件验证`
                          )
                        }
                      >
                        问 AI：讲透底层原理
                      </button>
                    )}
                  </div>
                  <p style={{ fontSize: '13.5px', whiteSpace: 'pre-line', color: 'var(--text)', lineHeight: 1.75 }}>
                    {concept.body}
                  </p>
                  {concept.mechanism && concept.mechanism.length > 0 && (
                    <div className="step-list" style={{ marginTop: '4px' }}>
                      {concept.mechanism.map((m, mIdx) => (
                        <div key={`${concept.title}-m-${mIdx}`} className="step-item">
                          <span className="step-num">{mIdx + 1}</span>
                          <div style={{ fontSize: '13px', lineHeight: 1.75, color: 'var(--text)' }}>
                            {m}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  {(concept.whyNotSimple || concept.inRealSchematic || concept.benchCheck) && (
                    <div className="stack-sm" style={{ gap: '6px', marginTop: '4px' }}>
                      {concept.whyNotSimple && (
                        <div className="callout callout-red" style={{ fontSize: '12.5px', lineHeight: 1.65 }}>
                          <strong className="text-red">为什么不能省 / 失效机理：</strong>
                          <span>{concept.whyNotSimple}</span>
                        </div>
                      )}
                      {concept.inRealSchematic && (
                        <div className="callout callout-accent" style={{ fontSize: '12.5px', lineHeight: 1.65 }}>
                          <strong style={{ color: 'var(--accent)' }}>在真实复杂整图里怎么认：</strong>
                          <span>{concept.inRealSchematic}</span>
                        </div>
                      )}
                      {concept.benchCheck && (
                        <div className="callout callout-green" style={{ fontSize: '12.5px', lineHeight: 1.65 }}>
                          <strong className="text-green">实板万用表 / 示波器验证：</strong>
                          <span>{concept.benchCheck}</span>
                        </div>
                      )}
                    </div>
                  )}
                  {concept.code && <pre className="code-block">{concept.code}</pre>}
                </div>
              ))}
            </div>
          </div>

          {/* Structured Lesson Deep-Dive Supplement (all 30 lessons) */}
          {(() => {
            const deep = LESSON_DEEP_DIVES[lesson.id];
            if (!deep) return null;
            const targetCompositeId = deep.relatedCompositeId ?? lesson.relatedCompositeId;
            const targetComposite = targetCompositeId
              ? COMPOSITE_CIRCUITS.find((c) => c.id === targetCompositeId)
              : null;
            const relatedUnits = (deep.relatedCircuitIds ?? lesson.relatedCircuitIds ?? [])
              .map((id) => CIRCUIT_BLOCKS.find((b) => b.id === id))
              .filter((b): b is NonNullable<typeof b> => Boolean(b));
            const targetSenior = deep.relatedSeniorTopicId
              ? SENIOR_TOPICS.find((t) => t.id === deep.relatedSeniorTopicId)
              : undefined;
            return (
              <div
                className="card stack-md"
                style={{ borderColor: 'rgba(56, 189, 248, 0.4)' }}
                data-testid="lesson-deep-dive"
              >
                <div className="flex-between flex-wrap" style={{ gap: '8px' }}>
                  <h3 className="card-title text-accent">
                    <Layers size={16} />
                    <span>深度原理追问 · 整板实战关联与验收清单</span>
                  </h3>
                  <span className="badge badge-accent">吃透底层逻辑</span>
                </div>
                <div className="callout callout-accent" style={{ fontSize: '13.5px', lineHeight: 1.7 }}>
                  <strong style={{ color: 'var(--accent)' }}>本节底层本质：</strong>
                  <span><RichText text={deep.coreMechanism} /></span>
                </div>
                <div className="stack-sm">
                  {deep.keyQuestions.map((kq, i) => (
                    <div key={`${lesson.id}-kq-${i}`} className="card-elevated stack-sm" style={{ gap: '4px' }}>
                      <div style={{ fontWeight: 700, fontSize: '13.5px', color: 'var(--amber)' }}>
                        问 {i + 1}：<RichText text={kq.q} />
                      </div>
                      <div style={{ fontSize: '13px', lineHeight: 1.7, color: 'var(--text)' }}>
                        <RichText text={kq.a} />
                      </div>
                    </div>
                  ))}
                </div>
                <div className="grid-2">
                  <div className="callout callout-green stack-sm" style={{ gap: '4px', fontSize: '12.5px', lineHeight: 1.65 }}>
                    <strong className="text-green">真板与整图落地：</strong>
                    <span><RichText text={deep.inRealBoard} /></span>
                  </div>
                  <div className="callout callout-amber stack-sm" style={{ gap: '4px', fontSize: '12.5px', lineHeight: 1.65 }}>
                    <strong className="text-amber">本节验收自查点：</strong>
                    <ul style={{ margin: 0, paddingLeft: '16px' }}>
                      {deep.benchChecklist.map((bc, i) => (
                        <li key={`${lesson.id}-bc-${i}`}><RichText text={bc} /></li>
                      ))}
                    </ul>
                  </div>
                </div>
                {deep.seniorInsight && (
                  <div className="callout callout-amber" style={{ fontSize: '13px', lineHeight: 1.7 }}>
                    <strong className="text-amber">高级工程师视角：</strong>
                    <span><RichText text={deep.seniorInsight} /></span>
                  </div>
                )}
                {(targetSenior || targetComposite || relatedUnits.length > 0) && (
                  <div className="flex-row flex-wrap" style={{ gap: '8px' }}>
                    <span className="text-muted" style={{ fontSize: '12px' }}>
                      直达配套图解与专题：
                    </span>
                    {targetSenior && onOpenSeniorTopic && (
                      <button
                        type="button"
                        className="btn btn-sm btn-success"
                        onClick={() => onOpenSeniorTopic(targetSenior.id)}
                      >
                        <Layers size={13} />
                        <span>高级专题：{targetSenior.code} {targetSenior.domain}</span>
                      </button>
                    )}
                    {targetComposite && onOpenCompositeCircuit && (
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() => onOpenCompositeCircuit(targetComposite.id)}
                      >
                        <Layers size={13} />
                        <span>进阶整图：{targetComposite.code} {targetComposite.domain}</span>
                      </button>
                    )}
                    {relatedUnits.map(
                      (u) =>
                        onOpenCircuitBlock && (
                          <button
                            key={u.id}
                            type="button"
                            className="btn btn-sm"
                            onClick={() => onOpenCircuitBlock(u.id)}
                          >
                            <span>{u.title.split(/[（(]/)[0]}</span>
                          </button>
                        )
                    )}
                  </div>
                )}
              </div>
            );
          })()}

          {/* Cadence Step-by-Step Procedures */}
          <div className="card stack-md">
            <h3 className="card-title">
              <Wrench size={16} className="text-green" />
              <span>Cadence OrCAD / Allegro 标准实操步骤</span>
            </h3>
            <div className="step-list">
              {lesson.cadenceSteps.map((step, idx) => (
                <div key={`${lesson.id}-step-${idx}`} className="step-item">
                  <span className="step-num">{idx + 1}</span>
                  <div className="stack-sm" style={{ gap: '4px', minWidth: 0, flex: 1 }}>
                    <div
                      className="mono"
                      style={{
                        fontSize: '12.5px',
                        fontWeight: 700,
                        color: 'var(--accent)',
                        wordBreak: 'break-word',
                      }}
                    >
                      {step.menuPath}
                    </div>
                    <div style={{ fontSize: '13px', color: 'var(--text)' }}>{step.detail}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Common Pitfalls & Hands-on Practice */}
          <div className="grid-2">
            <div className="card stack-sm" style={{ borderColor: 'rgba(245, 158, 11, 0.4)' }}>
              <h3 className="card-title text-amber">
                <AlertTriangle size={16} />
                <span>新人高频踩坑与排雷指南</span>
              </h3>
              <ul style={{ margin: 0, paddingLeft: '18px' }} className="stack-sm">
                {lesson.pitfalls.map((pit) => (
                  <li key={pit} style={{ fontSize: '13px' }}>
                    {pit}
                  </li>
                ))}
              </ul>
            </div>

            <div className="card stack-sm" style={{ borderColor: 'rgba(16, 185, 129, 0.4)' }}>
              <h3 className="card-title text-green">
                <CheckCircle2 size={16} />
                <span>课后动手实战任务</span>
              </h3>
              <p style={{ fontSize: '13.5px', lineHeight: 1.7 }}>{lesson.practiceTask}</p>
            </div>
          </div>

          {!!lesson.references?.length && (
            <div className="card stack-sm">
              <h3 className="card-title">
                <BookOpen size={16} className="text-accent" />
                <span>参考原厂与应用资料</span>
              </h3>
              <ul style={{ margin: 0, paddingLeft: '18px' }} className="stack-sm">
                {lesson.references.map((ref) => (
                  <li key={ref.url} style={{ fontSize: '13px' }}>
                    <a
                      href={ref.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ color: 'var(--accent)', overflowWrap: 'anywhere' }}
                    >
                      {ref.title} ↗
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Personal Auto-Saved Notes */}
          <div className="card stack-sm">
            <div className="flex-between flex-wrap">
              <h3 className="card-title">
                <NotebookPen size={16} className="text-accent" />
                <span>本节个人学习笔记与项目心得</span>
              </h3>
              <span className="badge badge-green">输入即自动保存到本地</span>
            </div>
            <textarea
              className="textarea"
              value={noteText}
              onChange={(e) => onUpdateNote(lesson.id, e.target.value)}
              placeholder={`记录你在 ${lesson.code} 中遇到的 Cadence 操作细节、公式换算或板级调试经验…`}
            />
          </div>

          {/* Footer Navigation */}
          <div className="flex-between flex-wrap">
            <button
              type="button"
              className="btn"
              disabled={!prevLesson}
              onClick={() => prevLesson && selectLessonAndScroll(prevLesson.id)}
            >
              <ArrowLeft size={15} />
              <span>{prevLesson ? `上一节：${prevLesson.code}` : '已是第一节'}</span>
            </button>

            <button
              type="button"
              className={`btn ${isCompleted ? 'btn-success' : 'btn-primary'}`}
              onClick={() => onToggleComplete(lesson.id)}
            >
              <CheckCircle2 size={15} />
              <span>{isCompleted ? '本节已阅读打卡' : '读完打卡（实战能力另计）'}</span>
            </button>

            <button
              type="button"
              className="btn"
              disabled={!nextLesson}
              onClick={() => nextLesson && selectLessonAndScroll(nextLesson.id)}
            >
              <span>{nextLesson ? `${nextLesson.stageId === 'stage-7' ? '选修' : '下一节'}：${nextLesson.code}` : '已是最后一节'}</span>
              <ArrowRight size={15} />
            </button>
          </div>
        </article>
      </div>
    </div>
  );
};
