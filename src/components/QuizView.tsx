import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  GraduationCap,
  MessageCircleQuestion,
  RefreshCw,
  Shuffle,
  Trash2,
  XCircle,
} from 'lucide-react';
import type { QuizQuestion, UserProgress } from '../types';
import { LESSONS, STAGES } from '../data/curriculum';
import { PROJECTS } from '../data/projects';
import { QUIZ_QUESTIONS } from '../data/quiz';

const PRACTICE_KIND_LABELS: Record<NonNullable<QuizQuestion['practiceKind']>, { text: string; badge: string }> = {
  'fault-spot': { text: '找错图', badge: 'badge-red' },
  'probe-predict': { text: '预测测点', badge: 'badge-accent' },
  'reading-debug': { text: '读数排故', badge: 'badge-amber' },
};

interface QuizViewProps {
  progress: UserProgress;
  focusQuestionId: string | null;
  initialProjectFilter?: { projectId: string; nonce: number } | null;
  onClearFocusQuestion: () => void;
  onRecordAnswer: (questionId: string, isCorrect: boolean) => void;
  onRemoveWrong: (questionId: string) => void;
  onOpenLesson: (lessonId: string) => void;
  onCurrentQuestionChange?: (questionId: string | null) => void;
  onAskTutor?: (prompt: string) => void;
}

type QuizMode = 'stage' | 'exam' | 'mistakes';

const OPTION_LABELS = ['A', 'B', 'C', 'D'] as const;
const LESSON_MAP = new Map(LESSONS.map((l) => [l.id, l]));

function pickRandomIds(pool: QuizQuestion[], count: number): string[] {
  const copy = pool.map((q) => q.id);
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy.slice(0, Math.min(count, copy.length));
}

export const QuizView: React.FC<QuizViewProps> = ({
  progress,
  focusQuestionId,
  initialProjectFilter,
  onClearFocusQuestion,
  onRecordAnswer,
  onRemoveWrong,
  onOpenLesson,
  onCurrentQuestionChange,
  onAskTutor,
}) => {
  const [mode, setMode] = useState<QuizMode>('stage');
  const [stageFilter, setStageFilter] = useState<string>('ALL');
  const [projectFilter, setProjectFilter] = useState<string>('ALL');
  const [examIds, setExamIds] = useState<string[]>(() => pickRandomIds(QUIZ_QUESTIONS, 10));
  const [currentIdx, setCurrentIdx] = useState(0);
  const [rounds, setRounds] = useState<Record<QuizMode, Record<string, number>>>({
    stage: {}, exam: {}, mistakes: {},
  });
  const sessionAnswers = rounds[mode];

  useEffect(() => {
    if (!focusQuestionId) return;
    const idx = QUIZ_QUESTIONS.findIndex((q) => q.id === focusQuestionId);
    if (idx >= 0) {
      setMode('stage');
      setStageFilter('ALL');
      setProjectFilter('ALL');
      setCurrentIdx(idx);
    }
    onClearFocusQuestion();
  }, [focusQuestionId, onClearFocusQuestion]);

  useEffect(() => {
    if (!initialProjectFilter) return;
    setMode('stage');
    setStageFilter('ALL');
    setProjectFilter(initialProjectFilter.projectId);
    setCurrentIdx(0);
  }, [initialProjectFilter]);

  const activeQuestions = useMemo(() => {
    if (mode === 'exam') {
      const byId = new Map(QUIZ_QUESTIONS.map((q) => [q.id, q]));
      return examIds.map((id) => byId.get(id)).filter((q): q is QuizQuestion => Boolean(q));
    }
    if (mode === 'mistakes') {
      const wrongSet = new Set(progress.quizHistory.wrongQuestionIds);
      return QUIZ_QUESTIONS.filter((q) => wrongSet.has(q.id));
    }
    if (projectFilter !== 'ALL') {
      return QUIZ_QUESTIONS.filter((q) => q.projectId === projectFilter);
    }
    if (stageFilter === 'ALL') return QUIZ_QUESTIONS;
    return QUIZ_QUESTIONS.filter((q) => q.stageId === stageFilter);
  }, [mode, stageFilter, projectFilter, examIds, progress.quizHistory.wrongQuestionIds]);

  const safeIdx =
    activeQuestions.length === 0 ? 0 : Math.min(currentIdx, activeQuestions.length - 1);
  const currentQuestion = activeQuestions[safeIdx];

  useEffect(() => {
    onCurrentQuestionChange?.(currentQuestion?.id ?? null);
  }, [currentQuestion?.id, onCurrentQuestionChange]);
  const selectedOption = currentQuestion ? sessionAnswers[currentQuestion.id] : undefined;
  const isAnswered = selectedOption !== undefined;
  const isCorrect =
    currentQuestion !== undefined && isAnswered && selectedOption === currentQuestion.answerIndex;
  const isInWrongBook =
    currentQuestion !== undefined &&
    progress.quizHistory.wrongQuestionIds.includes(currentQuestion.id);

  const sessionStats = useMemo(() => {
    let answered = 0;
    let correct = 0;
    for (const q of activeQuestions) {
      const ans = sessionAnswers[q.id];
      if (ans !== undefined) {
        answered += 1;
        if (ans === q.answerIndex) correct += 1;
      }
    }
    return { answered, correct };
  }, [activeQuestions, sessionAnswers]);

  const handleChooseOption = (optionIndex: number) => {
    if (!currentQuestion || isAnswered) return;
    setRounds((prev) => ({
      ...prev, [mode]: { ...prev[mode], [currentQuestion.id]: optionIndex },
    }));
    onRecordAnswer(currentQuestion.id, optionIndex === currentQuestion.answerIndex);
  };

  const handleRestartExam = () => {
    const nextIds = pickRandomIds(QUIZ_QUESTIONS, 10);
    setExamIds(nextIds);
    setRounds((prev) => ({ ...prev, exam: {} }));
    setCurrentIdx(0);
  };

  const handleResetCurrentSession = () => {
    setRounds((prev) => ({ ...prev, [mode]: {} }));
    setCurrentIdx(0);
  };

  const linkedLesson = currentQuestion ? LESSON_MAP.get(currentQuestion.lessonId) : undefined;

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <h1 className="page-title">硬件工程自测题库与错题本</h1>
          <p className="page-subtitle">
            {QUIZ_QUESTIONS.length} 道高含金量电路基础、Cadence、高速 SI/PI、DFM 与 SI-V300 真实板级 Debug 考题，答错自动收录错题本
          </p>
        </div>
        <div className="flex-row flex-wrap">
          <span className="badge badge-accent mono">
            历史累计：{progress.quizHistory.totalCorrect} / {progress.quizHistory.totalAnswered} 正确
          </span>
          <span className="badge badge-amber mono">
            错题本：{progress.quizHistory.wrongQuestionIds.length} 题
          </span>
        </div>
      </div>

      {/* Mode Selector Tabs */}
      <div className="flex-between flex-wrap">
        <div className="tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'stage'}
            className={`tab-btn ${mode === 'stage' ? 'active' : ''}`}
            onClick={() => {
              setMode('stage');
              setCurrentIdx(0);
            }}
          >
            <GraduationCap size={15} />
            <span>按阶段专项 ({QUIZ_QUESTIONS.length} 题)</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'exam'}
            className={`tab-btn ${mode === 'exam' ? 'active' : ''}`}
            onClick={() => {
              setMode('exam');
              setCurrentIdx(0);
            }}
          >
            <Shuffle size={15} />
            <span>随机 10 题模考</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'mistakes'}
            className={`tab-btn ${mode === 'mistakes' ? 'active' : ''}`}
            onClick={() => {
              setRounds((prev) => ({ ...prev, mistakes: {} }));
              setMode('mistakes');
              setCurrentIdx(0);
            }}
          >
            <XCircle size={15} />
            <span>错题本重练 ({progress.quizHistory.wrongQuestionIds.length})</span>
          </button>
        </div>

        <div className="flex-row" style={{ gap: '8px' }}>
          {mode === 'exam' ? (
            <button type="button" className="btn btn-sm btn-primary" onClick={handleRestartExam}>
              <Shuffle size={14} />
              <span>重新抽取 10 题</span>
            </button>
          ) : (
            <button type="button" className="btn btn-sm" onClick={handleResetCurrentSession}>
              <RefreshCw size={14} />
              <span>{mode === 'mistakes' ? '重新练习错题' : '清空本轮作答'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Stage & Project Sub-Filter */}
      {mode === 'stage' && (
        <div className="stack-sm" style={{ gap: '8px' }}>
          <div className="flex-row flex-wrap" style={{ gap: '6px' }}>
            <button
              type="button"
              className={`btn btn-sm ${stageFilter === 'ALL' && projectFilter === 'ALL' ? 'btn-primary' : ''}`}
              onClick={() => {
                setStageFilter('ALL');
                setProjectFilter('ALL');
                setCurrentIdx(0);
              }}
            >
              全部 {STAGES.length} 阶段 ({QUIZ_QUESTIONS.length})
            </button>
            {STAGES.map((stage) => {
              const count = QUIZ_QUESTIONS.filter((q) => q.stageId === stage.id).length;
              return (
                <button
                  key={stage.id}
                  type="button"
                  className={`btn btn-sm ${stageFilter === stage.id && projectFilter === 'ALL' ? 'btn-primary' : ''}`}
                  onClick={() => {
                    setStageFilter(stage.id);
                    setProjectFilter('ALL');
                    setCurrentIdx(0);
                  }}
                >
                  S{stage.number} · {stage.title.slice(0, 8)} ({count})
                </button>
              );
            })}
          </div>
          <div className="flex-row flex-wrap" style={{ gap: '6px' }}>
            <span className="text-muted" style={{ fontSize: '12px' }}>按实战项目实操筛选：</span>
            {PROJECTS.map((p) => {
              const count = QUIZ_QUESTIONS.filter((q) => q.projectId === p.id).length;
              return (
                <button
                  key={p.id}
                  type="button"
                  className={`btn btn-sm ${projectFilter === p.id ? 'btn-primary' : ''}`}
                  onClick={() => {
                    setProjectFilter(p.id);
                    setStageFilter('ALL');
                    setCurrentIdx(0);
                  }}
                >
                  Level {p.level} 实操 ({count})
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Empty Mistakes State */}
      {activeQuestions.length === 0 ? (
        <div className="card stack-md" style={{ textAlign: 'center', padding: '42px 24px' }}>
          <CheckCircle2 size={42} className="text-green" style={{ margin: '0 auto' }} />
          <h2 style={{ fontSize: '18px' }}>错题本已全部清空！</h2>
          <p className="text-muted">
            当前没有待攻克的错题，建议切换到“随机 10 题模考”检验综合实战能力。
          </p>
          <div>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setMode('exam');
                handleRestartExam();
              }}
            >
              开始随机 10 题模考
            </button>
          </div>
        </div>
      ) : (
        currentQuestion && (
          <div className="card stack-md">
            {/* Progress Header */}
            <div className="flex-between flex-wrap">
              <div className="flex-row flex-wrap" style={{ gap: '8px' }}>
                <span className="badge badge-accent mono">
                  第 {safeIdx + 1} / {activeQuestions.length} 题
                </span>
                <span className="badge">{currentQuestion.tag}</span>
                {currentQuestion.practiceKind && (
                  <span className={`badge ${PRACTICE_KIND_LABELS[currentQuestion.practiceKind].badge}`}>
                    {PRACTICE_KIND_LABELS[currentQuestion.practiceKind].text}
                  </span>
                )}
                {isInWrongBook && <span className="badge badge-red">错题本中</span>}
              </div>
              <span className="text-muted mono" style={{ fontSize: '12px' }}>
                本轮已答 {sessionStats.answered}/{activeQuestions.length} · 正确 {sessionStats.correct}
              </span>
            </div>

            <div className="progress-track">
              <div
                className="progress-fill"
                style={{
                  width: `${Math.round(((safeIdx + 1) / activeQuestions.length) * 100)}%`,
                }}
              />
            </div>

            {/* Question Prompt */}
            <h2 style={{ fontSize: '17px', lineHeight: 1.6 }}>{currentQuestion.question}</h2>

            {/* 4 Options */}
            <div className="stack-sm">
              {currentQuestion.options.map((opt, idx) => {
                let stateClass = '';
                if (isAnswered) {
                  if (idx === currentQuestion.answerIndex) {
                    stateClass = 'correct';
                  } else if (idx === selectedOption) {
                    stateClass = 'wrong';
                  }
                }
                return (
                  <button
                    key={`${currentQuestion.id}-opt-${idx}`}
                    type="button"
                    disabled={isAnswered}
                    className={`quiz-option ${stateClass}`}
                    onClick={() => handleChooseOption(idx)}
                  >
                    <span className="kbd" style={{ marginTop: '1px' }}>
                      {OPTION_LABELS[idx]}
                    </span>
                    <span style={{ flex: 1, fontSize: '13.5px' }}>{opt}</span>
                    {isAnswered && idx === currentQuestion.answerIndex && (
                      <CheckCircle2 size={17} className="text-green" />
                    )}
                    {isAnswered && idx === selectedOption && idx !== currentQuestion.answerIndex && (
                      <XCircle size={17} className="text-red" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Instant Explanation */}
            {isAnswered && (
              <div className={`callout ${isCorrect ? 'callout-green' : 'callout-red'} stack-sm`}>
                <div className="flex-between flex-wrap">
                  <span style={{ fontWeight: 700, fontSize: '14px' }}>
                    {isCorrect
                      ? `回答正确！正确答案：${OPTION_LABELS[currentQuestion.answerIndex]}`
                      : `回答有误 — 正确答案是 ${OPTION_LABELS[currentQuestion.answerIndex]}（已自动加入错题本）`}
                  </span>
                  <div className="flex-row flex-wrap" style={{ gap: '8px' }}>
                    {onAskTutor && (
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() => onAskTutor('用 3 句大白话讲透这道题，别用晦涩术语')}
                      >
                        <MessageCircleQuestion size={14} />
                        <span>让助教 3 句白话讲透这题</span>
                      </button>
                    )}
                    {linkedLesson && (
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => onOpenLesson(linkedLesson.id)}
                      >
                        <BookOpen size={14} />
                        <span>回看关联课程 {linkedLesson.code}</span>
                      </button>
                    )}
                    {isInWrongBook && (
                      <button
                        type="button"
                        className="btn btn-success btn-sm"
                        onClick={() => onRemoveWrong(currentQuestion.id)}
                      >
                        <Trash2 size={14} />
                        <span>已彻底掌握，移出错题本</span>
                      </button>
                    )}
                  </div>
                </div>
                <p style={{ fontSize: '13px', lineHeight: 1.7 }}>{currentQuestion.explanation}</p>
              </div>
            )}

            {/* Question Navigation */}
            <div className="flex-between flex-wrap" style={{ paddingTop: '6px' }}>
              <button
                type="button"
                className="btn"
                disabled={safeIdx === 0}
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              >
                <ArrowLeft size={15} />
                <span>上一题</span>
              </button>

              <div className="flex-row flex-wrap" style={{ gap: '4px', justifyContent: 'center' }}>
                {activeQuestions.map((q, idx) => {
                  const ans = sessionAnswers[q.id];
                  const answeredRight = ans !== undefined && ans === q.answerIndex;
                  const answeredWrong = ans !== undefined && ans !== q.answerIndex;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      className="btn btn-sm mono"
                      style={{
                        minWidth: '30px',
                        padding: '4px 6px',
                        borderColor:
                          idx === safeIdx
                            ? 'var(--accent)'
                            : answeredRight
                              ? 'var(--green)'
                              : answeredWrong
                                ? 'var(--red)'
                                : undefined,
                        background:
                          idx === safeIdx
                            ? 'var(--accent-soft)'
                            : answeredRight
                              ? 'var(--green-soft)'
                              : answeredWrong
                                ? 'var(--red-soft)'
                                : undefined,
                        color:
                          idx === safeIdx
                            ? 'var(--accent)'
                            : answeredRight
                              ? 'var(--green)'
                              : answeredWrong
                                ? 'var(--red)'
                                : undefined,
                      }}
                      onClick={() => setCurrentIdx(idx)}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                className="btn btn-primary"
                disabled={safeIdx >= activeQuestions.length - 1}
                onClick={() =>
                  setCurrentIdx((i) => Math.min(activeQuestions.length - 1, i + 1))
                }
              >
                <span>下一题</span>
                <ArrowRight size={15} />
              </button>
            </div>
          </div>
        )
      )}
    </div>
  );
};
