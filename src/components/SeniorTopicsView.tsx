import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  HelpCircle,
  Layers,
  Lightbulb,
  MessageCircleQuestion,
  Sigma,
  Table2,
  Wrench,
} from 'lucide-react';
import type { CompositeCircuitId, SeniorTopicId } from '../types';
import { SENIOR_TOPICS } from '../data/seniorTopics';
import { COMPOSITE_CIRCUITS } from '../data/compositeCircuits';
import { SeniorTopicDiagram } from './diagrams/SeniorTopicDiagrams';
import { RichText } from './RichText';

export type SeniorStudyTab = 'theory' | 'sop' | 'signoff';

interface SeniorTopicsViewProps {
  selectedTopicId: SeniorTopicId;
  masteredTopics?: string[];
  onSelectTopic: (id: SeniorTopicId) => void;
  onToggleMastered?: (id: SeniorTopicId) => void;
  onOpenCompositeCircuit: (id: CompositeCircuitId) => void;
  onBackToComposite?: () => void;
  onAskTutor?: (prompt: string) => void;
  initialTab?: SeniorStudyTab;
}

export const SeniorTopicsView: React.FC<SeniorTopicsViewProps> = ({
  selectedTopicId,
  masteredTopics = [],
  onSelectTopic,
  onToggleMastered,
  onOpenCompositeCircuit,
  onBackToComposite,
  onAskTutor,
  initialTab = 'theory',
}) => {
  const [showDirectory, setShowDirectory] = useState(true);
  const [studyTab, setStudyTab] = useState<SeniorStudyTab>(initialTab);
  const [shownHints, setShownHints] = useState<Record<number, boolean>>({});
  const [shownAnswers, setShownAnswers] = useState<Record<number, boolean>>({});
  const prevTopicIdRef = useRef<SeniorTopicId>(selectedTopicId);
  const tabBarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setShownHints({});
    setShownAnswers({});
    if (prevTopicIdRef.current !== selectedTopicId) {
      prevTopicIdRef.current = selectedTopicId;
      setStudyTab('theory');
    }
  }, [selectedTopicId]);

  const activeIndex = useMemo(() => {
    const idx = SENIOR_TOPICS.findIndex((t) => t.id === selectedTopicId);
    return idx >= 0 ? idx : 0;
  }, [selectedTopicId]);

  const active = SENIOR_TOPICS[activeIndex];
  const prevTopic = activeIndex > 0 ? SENIOR_TOPICS[activeIndex - 1] : null;
  const nextTopic = activeIndex < SENIOR_TOPICS.length - 1 ? SENIOR_TOPICS[activeIndex + 1] : null;

  const masteredSet = useMemo(() => new Set(masteredTopics), [masteredTopics]);
  const masteredCount = SENIOR_TOPICS.filter((t) => masteredSet.has(t.id)).length;
  const isMastered = masteredSet.has(active.id);

  const relatedComposites = useMemo(
    () =>
      active.relatedCompositeIds
        .map((id) => COMPOSITE_CIRCUITS.find((c) => c.id === id))
        .filter((c): c is NonNullable<typeof c> => Boolean(c)),
    [active.relatedCompositeIds]
  );

  const handleSwitchTopic = (id: SeniorTopicId, scrollTop = false) => {
    onSelectTopic(id);
    setStudyTab('theory');
    if (scrollTop && typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleAdvanceTab = (tab: SeniorStudyTab) => {
    setStudyTab(tab);
    tabBarRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="stack-lg">
      {/* Page Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">
            高级专题与整改（{SENIOR_TOPICS.length} 篇 5～10 年签字级硬核必修）
          </h1>
          <p className="page-subtitle">
            专为“独立单板 → 高级硬件工程师”跃迁打造：Bode 环路稳定性 · 超高速 SI · PDN 与热设计 · EMC 暗室整改 · ESD/EFT/Surge · WCCA 与 8D 量产签字
          </p>
        </div>
        <div className="flex-row flex-wrap">
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setShowDirectory((prev) => !prev)}
          >
            {showDirectory ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            <span>{showDirectory ? '收起专题目录' : `展开全部 ${SENIOR_TOPICS.length} 篇专题`}</span>
          </button>
          {onBackToComposite && (
            <button type="button" className="btn btn-sm" onClick={onBackToComposite}>
              <Layers size={14} />
              <span>去 12 套进阶整图</span>
            </button>
          )}
          <span className="badge badge-green mono">
            已吃透 {masteredCount} / {SENIOR_TOPICS.length} 篇
          </span>
        </div>
      </div>

      {/* 6-Topic Selector Grid */}
      {showDirectory && (
        <div className="grid-3">
          {SENIOR_TOPICS.map((topic) => {
            const isSel = topic.id === active.id;
            const done = masteredSet.has(topic.id);
            return (
              <button
                key={topic.id}
                type="button"
                onClick={() => handleSwitchTopic(topic.id)}
                className={`card-elevated card-part-interactive stack-sm${
                  isSel ? ' card-part-selected' : ''
                }`}
                style={{ textAlign: 'left', gap: '5px', padding: '12px 14px' }}
              >
                <div className="flex-between" style={{ gap: '6px' }}>
                  <span className="badge badge-amber mono">{topic.code}</span>
                  {done ? (
                    <span className="badge badge-green" style={{ fontSize: '11px' }}>
                      <CheckCircle2 size={11} />
                      已吃透
                    </span>
                  ) : (
                    <span className="badge" style={{ fontSize: '11px' }}>
                      {topic.domain}
                    </span>
                  )}
                </div>
                <div
                  style={{
                    fontWeight: 700,
                    fontSize: '13px',
                    color: 'var(--text)',
                    lineHeight: 1.4,
                    textWrap: 'balance',
                  }}
                >
                  {topic.title.replace(/（[^）]*）/g, '')}
                </div>
                <div className="text-muted" style={{ fontSize: '11.5px', lineHeight: 1.45 }}>
                  {topic.levelTag}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Active Topic Hero Card */}
      <div className="card stack-md">
        <div className="flex-between flex-wrap" style={{ gap: '8px' }}>
          <div className="flex-row flex-wrap" style={{ gap: '6px' }}>
            <span className="badge badge-amber mono">{active.code} · {active.levelTag}</span>
            <span className="badge badge-accent">{active.domain}</span>
          </div>
          <div className="flex-row flex-wrap" style={{ gap: '8px' }}>
            {onToggleMastered && (
              <button
                type="button"
                className={`btn btn-sm ${isMastered ? 'btn-success' : ''}`}
                onClick={() => onToggleMastered(active.id)}
              >
                <CheckCircle2 size={14} />
                <span>{isMastered ? '已吃透（点击取消）' : '标记为已吃透'}</span>
              </button>
            )}
            {onAskTutor && (
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() =>
                  onAskTutor(
                    `我正在学习高级硬件专题【${active.code} ${active.title}】，请站在 10 年资深硬件评审专家角度，结合物理本质（不硬塞算术代入），把本专题最容易导致量产翻车的 2 个底层机理与实板验证方法彻底讲透。`
                  )
                }
              >
                <MessageCircleQuestion size={14} />
                <span>问 AI：按高级标准深度拆解</span>
              </button>
            )}
          </div>
        </div>
        <div className="stack-sm">
          <h2 style={{ fontSize: '20px', fontWeight: 700 }}>{active.title}</h2>
          <p className="text-muted" style={{ fontSize: '13.5px', lineHeight: 1.7 }}>
            <RichText text={active.summary} />
          </p>
        </div>
        <div className="callout callout-amber" style={{ fontSize: '13px', lineHeight: 1.7 }}>
          <strong style={{ color: 'var(--amber)' }}>
            <Award size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: '4px' }} />
            为什么这是“高级工程师”的分水岭：
          </strong>
          <span><RichText text={active.whySeniorMatters} /></span>
        </div>
        {relatedComposites.length > 0 && (
          <div className="flex-row flex-wrap" style={{ gap: '6px' }}>
            <span className="text-muted" style={{ fontSize: '12px' }}>对照进阶整图实战：</span>
            {relatedComposites.map((c) => (
              <button
                key={c.id}
                type="button"
                className="btn btn-sm"
                onClick={() => onOpenCompositeCircuit(c.id)}
              >
                <Layers size={13} />
                <span>{c.code} · {c.domain}</span>
                <ArrowRight size={12} />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Conceptual Engineering Diagram */}
      <div className="card stack-sm">
        <div className="diagram-box">
          <SeniorTopicDiagram topicId={active.id} />
        </div>
      </div>

      {/* 3 Focused Study Tabs */}
      <div ref={tabBarRef} className="tabs" role="tablist" aria-label="高级专题学习视角">
        <button
          type="button"
          role="tab"
          aria-selected={studyTab === 'theory'}
          className={`tab-btn ${studyTab === 'theory' ? 'active' : ''}`}
          onClick={() => setStudyTab('theory')}
        >
          <BookOpen size={15} />
          <span>① 底层原理与核心公式 ({active.deepSections.length} 章)</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={studyTab === 'sop'}
          className={`tab-btn ${studyTab === 'sop' ? 'active' : ''}`}
          onClick={() => setStudyTab('sop')}
        >
          <Wrench size={15} />
          <span>② 决策矩阵与实测/仿真 SOP</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={studyTab === 'signoff'}
          className={`tab-btn ${studyTab === 'signoff' ? 'active' : ''}`}
          onClick={() => setStudyTab('signoff')}
        >
          <ClipboardCheck size={15} />
          <span>③ 签字清单与高级自检题</span>
        </button>
      </div>

      {/* TAB 1: Equations + Deep Sections */}
      {studyTab === 'theory' && (
        <div className="stack-lg">
          <div className="card stack-md">
            <h3 className="card-title text-accent">
              <Sigma size={16} />
              <span>核心物理方程与工程判据红线</span>
            </h3>
            <div className="grid-2">
              {active.coreEquations.map((eq) => (
                <div key={eq.name} className="card-elevated stack-sm" style={{ gap: '6px' }}>
                  <div style={{ fontWeight: 700, fontSize: '14px', color: 'var(--text)' }}>
                    {eq.name}
                  </div>
                  <div
                    className="mono"
                    style={{
                      fontSize: '12px',
                      padding: '7px 10px',
                      borderRadius: 'var(--radius-sm)',
                      background: 'var(--panel)',
                      border: '1px solid var(--border)',
                      color: 'var(--accent)',
                      overflowWrap: 'anywhere',
                    }}
                  >
                    {eq.expr}
                  </div>
                  <div style={{ fontSize: '13px', lineHeight: 1.65 }}>
                    <strong className="text-green">物理含义：</strong>
                    <RichText text={eq.meaning} />
                  </div>
                  <div style={{ fontSize: '12.5px', lineHeight: 1.6, color: 'var(--muted)' }}>
                    <strong className="text-amber">工程红线：</strong>
                    <RichText text={eq.threshold} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="stack-md">
            {active.deepSections.map((sec) => (
              <div key={sec.title} className="card stack-sm" style={{ gap: '10px', borderLeft: '3px solid var(--accent)' }}>
                <h3 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text)' }}>
                  <RichText text={sec.title} />
                </h3>
                <p style={{ fontSize: '13.5px', lineHeight: 1.75 }}>
                  <RichText text={sec.principle} />
                </p>
                <ul style={{ margin: 0, paddingLeft: '20px' }} className="stack-sm">
                  {sec.bullets.map((b, bi) => (
                    <li key={bi} style={{ fontSize: '13.5px', lineHeight: 1.75 }}>
                      <RichText text={b} />
                    </li>
                  ))}
                </ul>
                <div className="callout callout-red" style={{ fontSize: '13px', padding: '8px 12px' }}>
                  <strong className="text-red">
                    <AlertTriangle size={13} style={{ display: 'inline', verticalAlign: '-2px', marginRight: '4px' }} />
                    高级易踩暗坑：
                  </strong>
                  <span><RichText text={sec.trap} /></span>
                </div>
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-primary" onClick={() => handleAdvanceTab('sop')}>
              <span>下一步：② 决策矩阵与实测/仿真 SOP</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: Decision Matrix + Lab/Sim SOP */}
      {studyTab === 'sop' && (
        <div className="stack-lg">
          <div className="card stack-md">
            <h3 className="card-title text-amber">
              <Table2 size={16} />
              <span>{active.decisionMatrix.title}</span>
            </h3>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    {active.decisionMatrix.headers.map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {active.decisionMatrix.rows.map((row, ri) => (
                    <tr key={ri}>
                      {row.map((cell, ci) => (
                        <td
                          key={ci}
                          style={{
                            fontWeight: ci === 0 ? 700 : 400,
                            color: ci === 0 ? 'var(--accent)' : undefined,
                            lineHeight: 1.6,
                          }}
                        >
                          <RichText text={cell} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card stack-md">
            <h3 className="card-title text-green">
              <Wrench size={16} />
              <span>仿真与实验室实测闭环 SOP</span>
            </h3>
            <div className="step-list">
              {active.labAndSimWorkflow.map((w, idx) => (
                <div key={w.step} className="step-item">
                  <span
                    className="step-num"
                    style={{
                      background: 'var(--green-soft)',
                      borderColor: 'var(--green)',
                      color: 'var(--green)',
                    }}
                  >
                    {idx + 1}
                  </span>
                  <div className="stack-sm" style={{ gap: '3px' }}>
                    <div style={{ fontWeight: 700, fontSize: '14px', color: 'var(--text)' }}>
                      {w.step}
                    </div>
                    <div style={{ fontSize: '13.5px', lineHeight: 1.75 }}>
                      <RichText text={w.detail} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-primary" onClick={() => handleAdvanceTab('signoff')}>
              <span>下一步：③ 签字清单与高级自检题</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      )}

      {/* TAB 3: Review Checklist + Interview Challenges */}
      {studyTab === 'signoff' && (
        <div className="stack-lg">
          <div className="card stack-md" style={{ borderColor: 'rgba(16, 185, 129, 0.4)' }}>
            <h3 className="card-title text-green">
              <ClipboardCheck size={16} />
              <span>投板 / 量产评审必签清单（{active.reviewChecklist.length} 项）</span>
            </h3>
            <ul style={{ margin: 0, paddingLeft: '20px' }} className="stack-sm">
              {active.reviewChecklist.map((item, i) => (
                <li key={i} style={{ fontSize: '13.5px', lineHeight: 1.75 }}>
                  <RichText text={item} />
                </li>
              ))}
            </ul>
          </div>

          <div className="card stack-md">
            <h3 className="card-title text-accent">
              <HelpCircle size={16} />
              <span>高级工程师面试 / 评审自检题（{active.interviewChallenges.length} 题）</span>
            </h3>
            <div className="stack-md">
              {active.interviewChallenges.map((ch, idx) => {
                const hintOpen = Boolean(shownHints[idx]);
                const ansOpen = Boolean(shownAnswers[idx]);
                return (
                  <div key={`${active.id}-q-${idx}`} className="card-elevated stack-sm" style={{ gap: '8px' }}>
                    <div style={{ fontWeight: 700, fontSize: '14px', lineHeight: 1.65 }}>
                      <span className="badge badge-amber mono" style={{ marginRight: '8px' }}>
                        Q{idx + 1}
                      </span>
                      <RichText text={ch.scenario} />
                    </div>
                    <div className="flex-row flex-wrap" style={{ gap: '8px' }}>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => setShownHints((p) => ({ ...p, [idx]: !p[idx] }))}
                      >
                        <Lightbulb size={13} />
                        <span>{hintOpen ? '收起思路提示' : '看思路提示'}</span>
                      </button>
                      <button
                        type="button"
                        className={`btn btn-sm ${ansOpen ? 'btn-success' : 'btn-primary'}`}
                        onClick={() => setShownAnswers((p) => ({ ...p, [idx]: !p[idx] }))}
                      >
                        {ansOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                        <span>{ansOpen ? '收起参考解答' : '展开资深工程师解答'}</span>
                      </button>
                    </div>
                    {hintOpen && (
                      <div className="callout callout-amber" style={{ fontSize: '13px', padding: '8px 12px' }}>
                        <strong style={{ color: 'var(--amber)' }}>思路提示：</strong>
                        <span><RichText text={ch.hint} /></span>
                      </div>
                    )}
                    {ansOpen && (
                      <div className="callout callout-green" style={{ fontSize: '13.5px', lineHeight: 1.75, padding: '10px 12px' }}>
                        <strong style={{ color: 'var(--green)' }}>参考解答：</strong>
                        <span><RichText text={ch.answer} /></span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Prev / Next Topic Navigation */}
      <div className="flex-between flex-wrap" style={{ gap: '8px' }}>
        <button
          type="button"
          className="btn"
          disabled={!prevTopic}
          onClick={() => prevTopic && handleSwitchTopic(prevTopic.id, true)}
        >
          <ArrowLeft size={15} />
          <span>{prevTopic ? `上一篇：${prevTopic.code} ${prevTopic.domain}` : '已是第一篇'}</span>
        </button>
        <button
          type="button"
          className="btn btn-primary"
          disabled={!nextTopic}
          onClick={() => nextTopic && handleSwitchTopic(nextTopic.id, true)}
        >
          <span>{nextTopic ? `下一篇：${nextTopic.code} ${nextTopic.domain}` : '已是最后一篇'}</span>
          <ArrowRight size={15} />
        </button>
      </div>
    </div>
  );
};
