import { PART_EXPERIMENTS } from '../data/partBench';
import { independentProgress } from '../utils/independentProgress';
import { SIMULATIONS, simulationById } from "../data/simulations";
import React, { useRef, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Award,
  BookOpen,
  Calculator,
  CircuitBoard,
  ClipboardCheck,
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
import { CORE_LESSONS, CORE_STAGES, LESSONS, STAGES, mainCourseProgress } from '../data/curriculum';
import { CIRCUIT_BLOCKS } from '../data/circuitBlocks';
import { COMPOSITE_CIRCUITS } from '../data/compositeCircuits';
import { SENIOR_TOPICS } from '../data/seniorTopics';
import { LABS, LAB_GROUP, WORKBENCH_IDS, describeLabTask } from '../data/engineeringLabs';
import { PROJECT_FAULT_CASES } from '../data/projectFaultCases';
import { PROJECTS } from '../data/projects';
import { QUIZ_QUESTIONS } from '../data/quiz';
import {
  diffProgressBackup,
  exportProgressJson,
  parseProgressBackup,
  type LastVisitedState,
  type ProgressDiffSummary,
} from '../utils/storage';

const PROJECT_TAB_LABELS: Record<NonNullable<LastVisitedState['projectTab']>, string> = {
  arch: '系统架构与选型',
  schematic: '原理图逐块拆解',
  stackup: '叠层与 CM 规则',
  layout: 'Layout 分步要点',
  checklist: '实战验收清单',
  practice: '模拟排故练习',
};

function describeLastVisited(last: LastVisitedState): { badge: string; title: string; detail: string } {
  switch (last.section) {
    case 'curriculum': {
      const lesson = LESSONS.find((l) => l.id === last.lessonId) ?? LESSONS[0];
      return {
        badge: '接着上次学 · 课程',
        title: `${lesson.code} ${lesson.title}`,
        detail: `直接回到该节正文并默认折叠目录（预计 ${lesson.durationMin} 分钟），随时可点击展开目录。`,
      };
    }
    case 'studio':
      return {badge: '高级工程师训练', title: '继续工程项目', detail: '接着上次的方案、记录和答辩继续练习。'};
    case 'labs': {
      const info = describeLabTask(last.labId);
      return { badge: info.badge, title: info.title, detail: info.detail };
    }
    case 'projects': {
      const proj = PROJECTS.find((p) => p.id === last.projectId) ?? PROJECTS[0];
      const tabLabel = last.projectTab ? PROJECT_TAB_LABELS[last.projectTab] : '项目工作区';
      return {
        badge: `接着上次学 · Level ${proj.level}`,
        title: `${proj.title}`,
        detail: `恢复到「${tabLabel}」标签页及上次阅读位置。`,
      };
    }
    case 'simulations': {
      const model = simulationById(last.simulationId);
      return { badge: '接着上次学 · 交互式电路仿真', title: model.title, detail: '继续调整器件参数，核对电压、电流与波形。' };
    }
    case 'circuits': {
      const blk = CIRCUIT_BLOCKS.find((b) => b.id === last.circuitBlockId) ?? CIRCUIT_BLOCKS[0];
      return {
        badge: '接着上次学 · 核心电路',
        title: blk.title,
        detail: '返回上次查看的单元电路原理图与器件拆解。',
      };
    }
    case 'composite': {
      const comp = COMPOSITE_CIRCUITS.find((c) => c.id === last.compositeId) ?? COMPOSITE_CIRCUITS[0];
      return {
        badge: '接着上次学 · 进阶整图',
        title: comp.title,
        detail: '返回上次查看的联合子系统整图与设计指南。',
      };
    }
    case 'senior': {
      const topic = SENIOR_TOPICS.find((t) => t.id === last.seniorTopicId) ?? SENIOR_TOPICS[0];
      return {
        badge: '接着上次学 · 高级专题',
        title: topic.title,
        detail: '返回上次研读的高级工程专题与整改清单。',
      };
    }
    case 'automation':
      return { badge: '接着上次学 · 自动化工坊', title: 'OrCAD 审图器与脚本工坊', detail: '返回硬件自动化工坊。' };
    case 'quiz':
      return { badge: '接着上次学 · 自测题库', title: '硬件工程自测题库与错题本', detail: '返回刷题与错题重练。' };
    case 'calculators':
      return { badge: '接着上次学 · 计算器', title: '6 合 1 硬件工程计算器', detail: '返回离线工程计算工作台。' };
    case 'cheatsheet':
      return { badge: '接着上次学 · 速查辞典', title: '速查、选型与 DRC 辞典', detail: '返回速查工具页。' };
    default:
      return { badge: '接着上次学', title: '学习首页', detail: '' };
  }
}

interface DashboardProps {
  progress: UserProgress;
  trainingHub?: React.ReactNode;
  dailyPlan?: React.ReactNode;
  lastVisited?: LastVisitedState | null;
  onResumeLastVisited?: () => void;
  hasRollback?: boolean;
  onRollbackImport?: () => void;
  onNavigate: (section: NavSection) => void;
  onOpenLesson: (lessonId: string) => void;
  onOpenProject: (projectId: string) => void;
  onOpenLab?: (labId: string, ref?: string) => void;
  onImportProgress: (data: UserProgress) => void;
  onResetProgress: () => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  progress,
  trainingHub,
  dailyPlan,
  lastVisited,
  onResumeLastVisited,
  hasRollback = false,
  onRollbackImport,
  onNavigate,
  onOpenLesson,
  onOpenProject,
  onOpenLab,
  onImportProgress,
  onResetProgress,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [pendingImport, setPendingImport] = useState<{
    fileName: string;
    data: UserProgress;
    diff: ProgressDiffSummary;
  } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const canResume = Boolean(lastVisited && lastVisited.section !== 'dashboard' && onResumeLastVisited);
  const resumeInfo = canResume && lastVisited ? describeLastVisited(lastVisited) : null;

  const completedSet = new Set(progress.completedLessons);
  const course = mainCourseProgress(progress.completedLessons);
  const { completed: completedLessonsCount, total: totalLessons } = course;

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

  const labStatusMap = progress.projectStepStatus?.[LAB_GROUP] ?? {};
  const passedLabsCount = LABS.filter((l) => labStatusMap[l.id] === 'guided').length;
  const passedBenchesCount = WORKBENCH_IDS.filter((id) => labStatusMap[id] === 'guided').length;
  const passedFaultsCount = PROJECT_FAULT_CASES.filter((c) => progress.faultTraining?.[c.id]?.passed).length;
  const verifiedCapCount = passedLabsCount + passedBenchesCount + passedFaultsCount;
  const independent = independentProgress(progress);
  const totalCapCount = LABS.length + WORKBENCH_IDS.length + PROJECT_FAULT_CASES.length;

  const accuracyPct =
    progress.quizHistory.totalAnswered > 0
      ? Math.round((progress.quizHistory.totalCorrect / progress.quizHistory.totalAnswered) * 100)
      : 0;

  const nextLesson = course.next ?? CORE_LESSONS[CORE_LESSONS.length - 1];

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
        setPendingImport({
          fileName: file.name,
          data: parsed.data,
          diff: diffProgressBackup(progress, parsed.data),
        });
        setStatusMessage(null);
      } else {
        setPendingImport(null);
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
          <h1 className="page-title">Cadence 高级硬件研发工程师学习平台</h1>
          <p className="page-subtitle">
            从底层电路原理与动态波形起步，再进入 OrCAD/Allegro 整板实战；按下方主线逐步推进，随时按自己的节奏学习。
          </p>
        </div>
        <div className="flex-row flex-wrap">
          <button
            type="button"
            className={`btn ${canResume ? '' : 'btn-primary'}`}
            onClick={() => onOpenLesson(nextLesson.id)}
          >
            <BookOpen size={15} />
            <span>{course.next ? '推荐下一课' : '主线已完成 · 复盘'} {nextLesson.code}</span>
          </button>
          <button type="button" className="btn" onClick={() => onNavigate('studio')}>
            <CircuitBoard size={16} className="text-accent" />
            <span>高级硬件研发训练</span>
          </button>
        </div>
      </div>

      {/* Single compact resume strip (shown only when returning from another section — no duplicate buttons) */}
      {resumeInfo && onResumeLastVisited && (
        <div className="dash-resume-bar" data-testid="dashboard-resume-bar">
          <div className="dash-resume-info">
            <span className="badge badge-accent">{resumeInfo.badge}</span>
            <strong className="dash-resume-title">{resumeInfo.title}</strong>
            <span className="dash-resume-detail">{resumeInfo.detail}</span>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            data-testid="resume-last-btn"
            onClick={onResumeLastVisited}
          >
            <span>接着上次学</span>
            <ArrowRight size={14} />
          </button>
        </div>
      )}

      {/* Primary Interactive Training Hub (Path70: 24-Week / 50 Sweeps / Math / 100 Faults / Review / Profile) */}
      {trainingHub}

      {/* Focused Single-Circuit 4-Step Drill (No fixed minute pressure) */}
      {dailyPlan}

      {/* Collapsible Secondary Utility Drawers (Keep initial viewport calm and scannable) */}
      <div className="stack-sm">
        <details className="dash-shortcuts">
          <summary>
            <span>更多专项快捷入口</span>
            <span className="dash-shortcuts-meta">
              独立实训 · {CIRCUIT_BLOCKS.length} 套核心电路 · {SIMULATIONS.length} 套仿真 · 自动化工坊
            </span>
          </summary>
          <div className="dash-shortcuts-grid">
            <div className="dash-shortcut-group">
              <span className="dash-shortcut-label">独立实训与闭卷考</span>
              <div className="dash-shortcut-btns">
                <button type="button" className="btn btn-sm" onClick={() => onNavigate('labs')}>
                  <ClipboardCheck size={14} className="text-green" />
                  <span>独立工程实训 · {LABS.length} 关</span>
                </button>
                {onOpenLab && (
                  <>
                    <button type="button" className="btn btn-sm" onClick={() => onOpenLab('part-sys02', 'R3')}>
                      <CircuitBoard size={14} className="text-accent" />
                      <span>一颗器件吃透 · {PART_EXPERIMENTS.reduce((sum, t) => sum + t.parts.length, 0)} 颗</span>
                    </button>
                    <button type="button" className="btn btn-sm" onClick={() => onOpenLab('compare-gate')}>
                      <CircuitBoard size={14} className="text-accent" />
                      <span>同症状排故 · 4 组</span>
                    </button>
                    <button type="button" className="btn btn-sm" onClick={() => onOpenLab('part-sys02')}>
                      <CircuitBoard size={14} className="text-accent" />
                      <span>逐件拆改实验 · {PART_EXPERIMENTS.length} 组</span>
                    </button>
                    <button type="button" className="btn btn-sm" onClick={() => onOpenLab('sheet-ldo')}>
                      <BookOpen size={14} className="text-green" />
                      <span>原厂手册查表 · 4 组</span>
                    </button>
                    <button type="button" className="btn btn-sm" onClick={() => onOpenLab('exam-led')}>
                      <Award size={14} className="text-amber" />
                      <span>独立设计闭卷考 · 3 场</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="dash-shortcut-group">
              <span className="dash-shortcut-label">电路库与高级专题</span>
              <div className="dash-shortcut-btns">
                <button type="button" className="btn btn-sm" onClick={() => onNavigate('circuits')}>
                  <CircuitBoard size={14} />
                  <span>{CIRCUIT_BLOCKS.length} 套核心电路大全</span>
                </button>
                <button type="button" className="btn btn-sm" onClick={() => onNavigate('composite')}>
                  <GitBranch size={14} className="text-green" />
                  <span>进阶整图与设计 ({COMPOSITE_CIRCUITS.length})</span>
                </button>
                <button type="button" className="btn btn-sm" onClick={() => onNavigate('senior')}>
                  <Award size={14} className="text-amber" />
                  <span>高级专题与整改 ({SENIOR_TOPICS.length})</span>
                </button>
              </div>
            </div>

            <div className="dash-shortcut-group">
              <span className="dash-shortcut-label">仿真、计算与自动化</span>
              <div className="dash-shortcut-btns">
                <button type="button" className="btn btn-sm" onClick={() => onNavigate('simulations')}>
                  <Activity size={14} className="text-accent" />
                  <span>交互式电路仿真 · {SIMULATIONS.length} 套</span>
                </button>
                <button type="button" className="btn btn-sm" onClick={() => onNavigate('calculators')}>
                  <Calculator size={14} />
                  <span>硬件计算器</span>
                </button>
                <button type="button" className="btn btn-sm" onClick={() => onNavigate('automation')}>
                  <ShieldAlert size={14} className="text-accent" />
                  <span>硬件自动化工坊</span>
                </button>
              </div>
            </div>
          </div>
        </details>

        <details className="dash-shortcuts">
          <summary>
            <span>完整进度统计与 7 阶段成长路线图</span>
            <span className="dash-shortcuts-meta">
              主线 {completedLessonsCount}/{totalLessons} 节 · 实战验收 {completedProjectChecks}/{totalProjectChecks} · 练习通过 {verifiedCapCount}/{totalCapCount}
            </span>
          </summary>
          <div className="dash-drawer-body stack-md">
            <div className="grid-2" data-testid="dashboard-primary-tasks">
              <div className="card-elevated stack-md" style={{ padding: '14px' }}>
                <div className="flex-between flex-wrap" style={{ gap: '6px' }}>
                  <span className="badge badge-accent">{course.next ? '推荐下一课' : '主线已完成 · 复盘最后一课'}</span>
                  <span className="badge">{nextLesson.difficulty}</span>
                </div>
                <div className="stack-sm">
                  <h2 style={{ fontSize: '16px' }}>
                    {nextLesson.code} {nextLesson.title}
                  </h2>
                  <p className="text-muted" style={{ fontSize: '13px' }}>
                    {nextLesson.summary}
                  </p>
                </div>
                <div className="flex-between flex-wrap" style={{ marginTop: 'auto', gap: '8px' }}>
                  <span style={{ fontSize: '12px', color: 'var(--muted)' }}>
                    产出：{nextLesson.cadenceSteps.length} 步 Cadence 操作指南 · {nextLesson.pitfalls.length} 个避坑要点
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

              <div className="card-elevated stack-md" style={{ padding: '14px' }}>
                <div className="flex-between flex-wrap" style={{ gap: '6px' }}>
                  <span className="badge badge-green">当前推荐实战项目 · Level {activeProject.level}</span>
                  <span className="badge mono">
                    {activeProjectDone} / {activeProject.checklist.length} 验收项
                  </span>
                </div>
                <div className="stack-sm">
                  <h2 style={{ fontSize: '16px' }}>{activeProject.title}</h2>
                  <p className="text-muted" style={{ fontSize: '13px' }}>
                    {activeProject.summary}
                  </p>
                </div>
                <div className="flex-between flex-wrap" style={{ marginTop: 'auto', gap: '8px' }}>
                  <span style={{ fontSize: '12px', color: 'var(--muted)' }}>
                    产出：{activeProject.layers} · 原理图 + 布局 + 验收清单
                  </span>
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

            {/* 4 KPI Cards */}
            <div className="grid-4" data-testid="dashboard-kpi-grid">
              <div className="kpi-card">
                <div className="kpi-label">
                  <span>系统课程进度 · 主线</span>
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
                  {CORE_STAGES.length} 个主线阶段 · ATE 选修 {course.electiveDone}/{course.electiveTotal} · 核心电路 {masteredCircuitsCount}/{CIRCUIT_BLOCKS.length} · 进阶整图 {masteredCompositesCount}/{COMPOSITE_CIRCUITS.length} · 高级 {masteredSeniorCount}/{SENIOR_TOPICS.length}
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
                  <span>练习通过（含选修）</span>
                  <ClipboardCheck size={15} className="text-green" />
                </div>
                <div className="kpi-value text-green">
                  {verifiedCapCount} / {totalCapCount}
                </div>
                <div className="progress-track">
                  <div
                    className="progress-fill"
                    style={{ width: `${Math.round((verifiedCapCount / totalCapCount) * 100)}%` }}
                  />
                </div>
                <div className="kpi-sub">
                  <strong className="text-accent">独立复验 {independent.earned}/{independent.total}</strong>
                  <div>{independent.detail}</div>
                  实训 {passedLabsCount}/{LABS.length} · 拆改/查表/闭卷 {passedBenchesCount}/{WORKBENCH_IDS.length} · 未知排故 {passedFaultsCount}/{PROJECT_FAULT_CASES.length}（错题 {progress.quizHistory.wrongQuestionIds.length} / 笔记 {Object.values(progress.lessonNotes).filter((n) => n.trim().length > 0).length}）
                </div>
              </div>
            </div>

            {/* 7-Stage Learning Roadmap */}
            <div className="stack-md">
              <div className="flex-between flex-wrap">
                <div>
                  <h2 className="card-title">Cadence 硬件成长路线图 · {CORE_STAGES.length} 个主线阶段与 ATE 选修</h2>
                  <p className="text-muted" style={{ fontSize: '12.5px', marginTop: '4px' }}>
                    建议先通读阶段 0 电路基础与核心电路，再从 Level 0 热身小板起步，逐步攻克高速板卡与上电 Debug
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
          </div>
        </details>

        {/* Offline Backup & Progress Persistence (Quiet collapsible utility drawer) */}
        <details className="dash-shortcuts">
          <summary>
            <span>离线进度备份与迁移</span>
            <span className="dash-shortcuts-meta">
              本地自动保存 · JSON 导出 / 导入 / 重置{hasRollback ? ' · 可撤销导入' : ''}
            </span>
          </summary>
          <div className="dash-drawer-body stack-md">
            <div className="flex-between flex-wrap" style={{ gap: '10px' }}>
              <p className="text-muted" style={{ fontSize: '12.5px', margin: 0 }}>
                所有课程打卡、个人笔记、项目验收与错题本自动保存在本地浏览器；更换电脑或清理缓存前建议导出 JSON 备份。
              </p>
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
                {hasRollback && onRollbackImport && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    data-testid="rollback-import-btn"
                    onClick={() => {
                      onRollbackImport();
                      setStatusMessage({
                        type: 'success',
                        text: '已撤销上一次导入，恢复为导入前的本地学习进度与笔记。',
                      });
                    }}
                  >
                    <RotateCcw size={14} />
                    <span>撤销导入（恢复原进度）</span>
                  </button>
                )}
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

            {pendingImport && (
              <div className="callout callout-amber stack-sm" data-testid="import-diff-preview" role="region" aria-label="导入备份差异预览">
                <strong>确认导入「{pendingImport.fileName}」？请先核对变化：</strong>
                <div className="flex-row flex-wrap" style={{ gap: '8px', fontSize: '12.5px' }}>
                  <span className="badge mono">
                    已完成课程：{pendingImport.diff.lessonsBefore} → {pendingImport.diff.lessonsAfter}
                  </span>
                  <span className="badge mono">
                    非空笔记：{pendingImport.diff.notesBefore} → {pendingImport.diff.notesAfter}
                  </span>
                  <span className="badge mono">
                    项目验收：{pendingImport.diff.checksBefore} → {pendingImport.diff.checksAfter}
                  </span>
                  <span className="badge mono">
                    测验作答：{pendingImport.diff.quizBefore} → {pendingImport.diff.quizAfter}（错题 {pendingImport.diff.wrongBefore} → {pendingImport.diff.wrongAfter}）
                  </span>
                </div>
                {pendingImport.diff.notesOverwritten > 0 && (
                  <div style={{ fontSize: '12.5px' }}>
                    注意：当前有 {pendingImport.diff.notesOverwritten} 篇笔记与备份不同或将被清空。确认后系统会自动保留一份导入前副本，可一键撤销。
                  </div>
                )}
                <div className="flex-row flex-wrap" style={{ gap: '8px' }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    data-testid="confirm-import-btn"
                    onClick={() => {
                      const chosen = pendingImport.data;
                      onImportProgress(chosen);
                      setPendingImport(null);
                      setStatusMessage({
                        type: 'success',
                        text: `已导入备份（已完成 ${chosen.completedLessons.length} 节课程，${Object.values(chosen.lessonNotes).filter((v) => v.trim().length > 0).length} 篇非空笔记）。如需恢复请点“撤销导入”。`,
                      });
                    }}
                  >
                    确认导入并覆盖（保留回退副本）
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setPendingImport(null)}
                  >
                    取消导入
                  </button>
                </div>
              </div>
            )}

            {statusMessage && (
              <div
                className={`callout ${statusMessage.type === 'success' ? 'callout-green' : 'callout-red'}`}
              >
                {statusMessage.text}
              </div>
            )}
          </div>
        </details>
      </div>
    </div>
  );
};
