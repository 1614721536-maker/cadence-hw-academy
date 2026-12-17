import React, { useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Calculator,
  CheckCircle2,
  CircuitBoard,
  Download,
  GitBranch,
  GraduationCap,
  Layers,
  RotateCcw,
  ShieldAlert,
  Terminal,
  Upload,
} from 'lucide-react';
import type { NavSection, UserProgress } from '../types';
import { LESSONS, STAGES } from '../data/curriculum';
import { CIRCUIT_BLOCKS } from '../data/circuitBlocks';
import { COMPOSITE_CIRCUITS } from '../data/compositeCircuits';
import { SENIOR_TOPICS } from '../data/seniorTopics';
import { PROJECTS } from '../data/projects';
import { QUIZ_QUESTIONS } from '../data/quiz';
import { exportProgressJson, parseProgressBackup } from '../utils/storage';

interface DashboardProps {
  progress: UserProgress;
  onNavigate: (section: NavSection) => void;
  onOpenLesson: (lessonId: string) => void;
  onOpenProject: (projectId: string) => void;
  onImportProgress: (data: UserProgress) => void;
  onResetProgress: () => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  progress,
  onNavigate,
  onOpenLesson,
  onOpenProject,
  onImportProgress,
  onResetProgress,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const completedSet = new Set(progress.completedLessons);
  const completedLessonsCount = LESSONS.filter((l) => completedSet.has(l.id)).length;
  const totalLessons = LESSONS.length;

  const masteredCircuitSet = new Set(progress.masteredCircuits ?? []);
  const masteredCircuitsCount = CIRCUIT_BLOCKS.filter((b) => masteredCircuitSet.has(b.id)).length;
  const masteredCompositeSet = new Set(progress.masteredComposites ?? []);
  const masteredCompositesCount = COMPOSITE_CIRCUITS.filter((c) =>
    masteredCompositeSet.has(c.id)
  ).length;
  const masteredSeniorSet = new Set(progress.masteredSeniorTopics ?? []);
  const masteredSeniorCount = SENIOR_TOPICS.filter((t) => masteredSeniorSet.has(t.id)).length;

  const totalProjectChecks = PROJECTS.reduce((sum, p) => sum + p.checklist.length, 0);
  const completedProjectChecks = PROJECTS.reduce((sum, p) => {
    const valid = new Set(p.checklist.map((c) => c.id));
    return sum + (progress.projectChecks[p.id] ?? []).filter((id) => valid.has(id)).length;
  }, 0);

  const accuracyPct =
    progress.quizHistory.totalAnswered > 0
      ? Math.round((progress.quizHistory.totalCorrect / progress.quizHistory.totalAnswered) * 100)
      : 0;

  const nextLesson = LESSONS.find((l) => !completedSet.has(l.id)) ?? LESSONS[LESSONS.length - 1];

  const activeProject =
    PROJECTS.find((p) => {
      const done = (progress.projectChecks[p.id] ?? []).length;
      return done < p.checklist.length;
    }) ?? PROJECTS[PROJECTS.length - 1];

  const activeProjectDone = (progress.projectChecks[activeProject.id] ?? []).length;

  const handleExport = () => {
    try {
      const json = exportProgressJson(progress);
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const dateStr = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `cadence-hw-academy-backup-${dateStr}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setStatusMessage({
        type: 'success',
        text: `学习进度与笔记已导出为 cadence-hw-academy-backup-${dateStr}.json。`,
      });
    } catch {
      setStatusMessage({
        type: 'error',
        text: '导出 JSON 备份文件失败，请检查浏览器下载权限。',
      });
    }
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const parsed = parseProgressBackup(content);
      if (parsed.ok) {
        onImportProgress(parsed.data);
        setStatusMessage({
          type: 'success',
          text: `成功导入进度备份：已完成 ${parsed.data.completedLessons.length} 节课程，记录 ${Object.keys(parsed.data.lessonNotes).length} 篇笔记。`,
        });
      } else {
        setStatusMessage({
          type: 'error',
          text: `导入失败：${parsed.error}`,
        });
      }
    };
    reader.onerror = () => {
      setStatusMessage({
        type: 'error',
        text: '读取备份文件失败，请确认文件未被占用或损坏。',
      });
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <h1 className="page-title">Cadence 硬件工程师全配套学习平台</h1>
          <p className="page-subtitle">
            从零上手 OrCAD Capture + Allegro PCB + {CIRCUIT_BLOCKS.length} 套单元电路 + {COMPOSITE_CIRCUITS.length} 套进阶整图与设计 + {SENIOR_TOPICS.length} 篇高级专题 + 10 大品类器件选型 + 4 级硬件实战
          </p>
        </div>
        <div className="flex-row flex-wrap">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onOpenLesson(nextLesson.id)}
          >
            <BookOpen size={15} />
            <span>继续学习 {nextLesson.code}</span>
          </button>
          <button type="button" className="btn" onClick={() => onNavigate('circuits')}>
            <CircuitBoard size={15} />
            <span>{CIRCUIT_BLOCKS.length} 套核心电路大全</span>
          </button>
          <button type="button" className="btn" onClick={() => onNavigate('composite')}>
            <GitBranch size={15} className="text-green" />
            <span>进阶整图与设计 ({COMPOSITE_CIRCUITS.length})</span>
          </button>
          <button type="button" className="btn" onClick={() => onNavigate('senior')}>
            <Award size={15} className="text-amber" />
            <span>高级专题与整改 ({SENIOR_TOPICS.length})</span>
          </button>
          <button type="button" className="btn" onClick={() => onNavigate('calculators')}>
            <Calculator size={15} />
            <span>硬件计算器</span>
          </button>
          <button type="button" className="btn" onClick={() => onNavigate('automation')}>
            <ShieldAlert size={15} className="text-accent" />
            <span>硬件自动化工坊</span>
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid-4">
        <div className="kpi-card">
          <div className="kpi-label">
            <span>系统课程进度</span>
            <BookOpen size={15} className="text-accent" />
          </div>
          <div className="kpi-value text-accent">
            {completedLessonsCount} / {totalLessons}
          </div>
          <div className="progress-track">
            <div
              className="progress-fill"
              style={{ width: `${Math.round((completedLessonsCount / totalLessons) * 100)}%` }}
            />
          </div>
          <div className="kpi-sub">
            {STAGES.length} 大阶段 · 核心电路 {masteredCircuitsCount}/{CIRCUIT_BLOCKS.length} · 进阶整图 {masteredCompositesCount}/{COMPOSITE_CIRCUITS.length} · 高级 {masteredSeniorCount}/{SENIOR_TOPICS.length}
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>4 级实战验收项</span>
            <Layers size={15} className="text-green" />
          </div>
          <div className="kpi-value text-green">
            {completedProjectChecks} / {totalProjectChecks}
          </div>
          <div className="progress-track">
            <div
              className="progress-fill"
              style={{
                width: `${Math.round((completedProjectChecks / totalProjectChecks) * 100)}%`,
              }}
            />
          </div>
          <div className="kpi-sub">Level 0 热身小板 → 2 层 USB-C → 4 层 STM32 → 6 层 FPGA</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>工程题库正确率</span>
            <GraduationCap size={15} className="text-amber" />
          </div>
          <div className="kpi-value text-amber">
            {progress.quizHistory.totalAnswered > 0 ? `${accuracyPct}%` : '--'}
          </div>
          <div className="kpi-sub">
            累计作答 {progress.quizHistory.totalAnswered} 次 · 答对 {progress.quizHistory.totalCorrect} 题（共 {QUIZ_QUESTIONS.length} 题）
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>待攻克错题 & 笔记</span>
            <CheckCircle2 size={15} className="text-accent" />
          </div>
          <div className="kpi-value">
            {progress.quizHistory.wrongQuestionIds.length} /{' '}
            {Object.values(progress.lessonNotes).filter((n) => n.trim().length > 0).length}
          </div>
          <div className="kpi-sub">错题本待复习数 / 已记录课程笔记篇数</div>
        </div>
      </div>

      {/* Recommended Next Actions */}
      <div className="grid-2">
        <div className="card stack-md">
          <div className="flex-between">
            <span className="badge badge-accent">推荐下一节课程</span>
            <span className="badge">{nextLesson.difficulty} · {nextLesson.durationMin} 分钟</span>
          </div>
          <div className="stack-sm">
            <h2 style={{ fontSize: '17px' }}>
              {nextLesson.code} {nextLesson.title}
            </h2>
            <p className="text-muted" style={{ fontSize: '13px' }}>
              {nextLesson.summary}
            </p>
          </div>
          <div className="flex-between flex-wrap" style={{ marginTop: 'auto' }}>
            <span style={{ fontSize: '12px', color: 'var(--muted)' }}>
              包含 {nextLesson.cadenceSteps.length} 步 Cadence 操作指南与 {nextLesson.pitfalls.length} 个避坑要点
            </span>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onOpenLesson(nextLesson.id)}
            >
              <span>开始阅读</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>

        <div className="card stack-md">
          <div className="flex-between">
            <span className="badge badge-green">当前推荐实战项目 · Level {activeProject.level}</span>
            <span className="badge mono">
              {activeProjectDone} / {activeProject.checklist.length} 验收项
            </span>
          </div>
          <div className="stack-sm">
            <h2 style={{ fontSize: '17px' }}>{activeProject.title}</h2>
            <p className="text-muted" style={{ fontSize: '13px' }}>
              {activeProject.summary}
            </p>
          </div>
          <div className="flex-between flex-wrap" style={{ marginTop: 'auto' }}>
            <span style={{ fontSize: '12px', color: 'var(--muted)' }}>{activeProject.layers}</span>
            <button
              type="button"
              className="btn btn-success btn-sm"
              onClick={() => onOpenProject(activeProject.id)}
            >
              <span>进入项目工坊</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* 7-Stage Learning Roadmap */}
      <div className="card stack-md">
        <div className="flex-between flex-wrap">
          <div>
            <h2 className="card-title">{STAGES.length} 阶段 Cadence 硬件成长路线图（含阶段 0 电路原理基石）</h2>
            <p className="text-muted" style={{ fontSize: '12.5px', marginTop: '4px' }}>
              建议先通读阶段 0 电路基础与电路积木图鉴，再从 Level 0 热身小板起步，逐步攻克高速板卡与上电 Debug
            </p>
          </div>
          <button type="button" className="btn btn-sm" onClick={() => onNavigate('cheatsheet')}>
            <Terminal size={14} />
            <span>打开 Allegro 速查 & DRC 辞典</span>
          </button>
        </div>

        <div className="grid-3">
          {STAGES.map((stage) => {
            const stageLessons = LESSONS.filter((l) => l.stageId === stage.id);
            const stageDone = stageLessons.filter((l) => completedSet.has(l.id)).length;
            const pct = Math.round((stageDone / stageLessons.length) * 100);
            const targetLesson =
              stageLessons.find((l) => !completedSet.has(l.id)) ?? stageLessons[0];

            return (
              <div
                key={stage.id}
                role="button"
                tabIndex={0}
                className="card-elevated card-interactive stack-sm"
                onClick={() => onOpenLesson(targetLesson.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onOpenLesson(targetLesson.id);
                  }
                }}
              >
                <div className="flex-between">
                  <span className="badge badge-accent">阶段 {stage.number}</span>
                  <span className={`badge ${pct === 100 ? 'badge-green' : ''}`}>
                    {stageDone}/{stageLessons.length} 节
                  </span>
                </div>
                <div style={{ fontWeight: 600, fontSize: '14px' }}>{stage.title}</div>
                <p style={{ fontSize: '12px', color: 'var(--muted)', flex: 1 }}>{stage.subtitle}</p>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Offline Backup & Progress Persistence */}
      <div className="card stack-md">
        <div className="flex-between flex-wrap">
          <div>
            <h2 className="card-title">本地离线进度存储与 JSON 备份迁移</h2>
            <p className="text-muted" style={{ fontSize: '12.5px', marginTop: '4px' }}>
              所有课程打卡、个人笔记、项目验收与错题本自动保存在本地浏览器；更换电脑或清理缓存前建议导出 JSON 备份。
            </p>
          </div>
          <div className="flex-row flex-wrap">
            <button type="button" className="btn btn-sm" onClick={handleExport}>
              <Download size={14} />
              <span>导出进度 JSON</span>
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={14} />
              <span>导入进度 JSON</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              style={{ display: 'none' }}
              onChange={handleFileImport}
            />
            {!confirmReset ? (
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => setConfirmReset(true)}
              >
                <RotateCcw size={14} />
                <span>重置学习进度</span>
              </button>
            ) : (
              <div className="flex-row" style={{ gap: '6px' }}>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() => {
                    onResetProgress();
                    setConfirmReset(false);
                    setStatusMessage({
                      type: 'success',
                      text: '已清空本地学习进度与笔记，恢复为初始状态。',
                    });
                  }}
                >
                  确认清空
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setConfirmReset(false)}
                >
                  取消
                </button>
              </div>
            )}
          </div>
        </div>

        {statusMessage && (
          <div
            className={`callout ${statusMessage.type === 'success' ? 'callout-green' : 'callout-red'}`}
          >
            {statusMessage.text}
          </div>
        )}
      </div>
    </div>
  );
};
