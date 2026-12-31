import { independentProgress } from '../utils/independentProgress';
import React from 'react';
import {
  Activity,
  Award,
  BookOpen,
  Calculator,
  CheckCircle2,
  CircuitBoard,
  Cpu,
  GitBranch,
  GraduationCap,
  ClipboardCheck,
  Layers,
  LayoutDashboard,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  ShieldAlert,
  Sun,
  Terminal,
  X,
} from 'lucide-react';
import type { NavSection, UserProgress } from '../types';
import { mainCourseProgress } from '../data/curriculum';
import { CIRCUIT_BLOCKS } from '../data/circuitBlocks';
import { COMPOSITE_CIRCUITS } from '../data/compositeCircuits';
import { SENIOR_TOPICS } from '../data/seniorTopics';
import { LABS, LAB_GROUP, WORKBENCH_IDS } from '../data/engineeringLabs';
import { PROJECT_FAULT_CASES } from '../data/projectFaultCases';
import { SIMULATIONS } from '../data/simulations';
import { PROJECTS } from '../data/projects';
import { QUIZ_QUESTIONS } from '../data/quiz';

interface SidebarProps {
  activeSection: NavSection;
  progress: UserProgress;
  mobileOpen: boolean;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  onCloseMobile: () => void;
  onNavigate: (section: NavSection) => void;
  onOpenSearch: () => void;
  onToggleTheme: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  progress,
  mobileOpen,
  collapsed = false,
  onToggleCollapse,
  onCloseMobile,
  onNavigate,
  onOpenSearch,
  onToggleTheme,
}) => {
  const { total: totalLessons, completed: completedLessonsCount } = mainCourseProgress(progress.completedLessons);
  const masteredCircuitsCount = CIRCUIT_BLOCKS.filter((b) =>
    (progress.masteredCircuits ?? []).includes(b.id)
  ).length;
  const masteredCompositesCount = COMPOSITE_CIRCUITS.filter((c) =>
    (progress.masteredComposites ?? []).includes(c.id)
  ).length;
  const masteredSeniorCount = SENIOR_TOPICS.filter((t) =>
    (progress.masteredSeniorTopics ?? []).includes(t.id)
  ).length;
  const totalProjectChecks = PROJECTS.reduce((sum, p) => sum + p.checklist.length, 0);
  const completedChecksCount = PROJECTS.reduce((sum, p) => {
    const validIds = new Set(p.checklist.map((item) => item.id));
    const checked = (progress.projectChecks[p.id] ?? []).filter((id) => validIds.has(id));
    return sum + checked.length;
  }, 0);

  const overallPercent = Math.round(
    ((completedLessonsCount +
      masteredCircuitsCount +
      masteredCompositesCount +
      masteredSeniorCount +
      completedChecksCount) /
      (totalLessons +
        CIRCUIT_BLOCKS.length +
        COMPOSITE_CIRCUITS.length +
        SENIOR_TOPICS.length +
        totalProjectChecks)) *
      100
  );

  const labStatusMap = progress.projectStepStatus?.[LAB_GROUP] ?? {};
  const passedLabsCount = LABS.filter((l) => labStatusMap[l.id] === 'guided').length;
  const passedBenchesCount = WORKBENCH_IDS.filter((id) => labStatusMap[id] === 'guided').length;
  const passedFaultsCount = PROJECT_FAULT_CASES.filter((c) => progress.faultTraining?.[c.id]?.passed).length;
  const verifiedCapCount = passedLabsCount + passedBenchesCount + passedFaultsCount;
  const independent = independentProgress(progress);
  const totalCapCount = LABS.length + WORKBENCH_IDS.length + PROJECT_FAULT_CASES.length;

  type SidebarNavItem = {
    id: NavSection;
    label: string;
    icon: React.ReactNode;
    badge: string;
  };

  const overviewItem: SidebarNavItem = {
    id: 'dashboard',
    label: '学习总览',
    icon: <LayoutDashboard size={17} />,
    badge: `${overallPercent}%`,
  };

  const navGroups: { title: string; items: SidebarNavItem[] }[] = [
    {
      title: '一、打基础主线',
      items: [
        {
          id: 'curriculum',
          label: '系统课程',
          icon: <BookOpen size={17} />,
          badge: `${completedLessonsCount}/${totalLessons}`,
        },
        {
          id: 'circuits',
          label: '核心电路',
          icon: <CircuitBoard size={17} />,
          badge: `${masteredCircuitsCount}/${CIRCUIT_BLOCKS.length}`,
        },
        {
          id: 'simulations',
          label: '交互式电路仿真',
          icon: <Activity size={17} />,
          badge: SIMULATIONS.length + ' 套',
        },
      ],
    },
    {
      title: '二、进阶与画板实战',
      items: [
        {
          id: 'composite',
          label: '进阶整图与设计',
          icon: <GitBranch size={17} />,
          badge: `${masteredCompositesCount}/${COMPOSITE_CIRCUITS.length} 进阶`,
        },
        {
          id: 'senior',
          label: '高级专题与整改',
          icon: <Award size={17} />,
          badge: `${masteredSeniorCount}/${SENIOR_TOPICS.length} 高级`,
        },
        {
          id: 'projects',
          label: '4 级实战工坊',
          icon: <Layers size={17} />,
          badge: `${completedChecksCount}/${totalProjectChecks}`,
        },
        {
          id: 'studio',
          label: '高级工程师训练',
          icon: <GraduationCap size={17} />,
          badge: 'L1–L5',
        },
        {
          id: 'labs',
          label: '独立工程实训',
          icon: <ClipboardCheck size={17} />,
          badge: `${passedLabsCount + passedBenchesCount + independent.differential}/${LABS.length + WORKBENCH_IDS.length + independent.differentialTotal}`,
        },
      ],
    },
    {
      title: '三、随手工具箱',
      items: [
        {
          id: 'cheatsheet',
          label: '选型·速查·测板',
          icon: <Terminal size={17} />,
          badge: '选型/DRC',
        },
        {
          id: 'calculators',
          label: '硬件计算器',
          icon: <Calculator size={17} />,
          badge: '6 合 1',
        },
        {
          id: 'automation',
          label: '硬件自动化工坊',
          icon: <ShieldAlert size={17} />,
          badge: '自动审图',
        },
        {
          id: 'quiz',
          label: '自测与错题本',
          icon: <GraduationCap size={17} />,
          badge:
            progress.quizHistory.wrongQuestionIds.length > 0
              ? `错 ${progress.quizHistory.wrongQuestionIds.length}`
              : `${QUIZ_QUESTIONS.length} 题`,
        },
      ],
    },
  ];

  const renderNavItem = (item: SidebarNavItem) => (
    <button
      key={item.id}
      type="button"
      className={`nav-item ${activeSection === item.id ? 'active' : ''}`}
      title={`${item.label}（${item.badge}）`}
      aria-label={item.label}
      onClick={() => handleSelect(item.id)}
    >
      {item.icon}
      <span className="nav-item-label">{item.label}</span>
      <span className="nav-item-badge">{item.badge}</span>
    </button>
  );

  const handleSelect = (id: NavSection) => {
    onNavigate(id);
    onCloseMobile();
  };

  return (
    <>
      <div
        className={`mobile-drawer-backdrop ${mobileOpen ? 'open' : ''}`}
        onClick={onCloseMobile}
        aria-hidden="true"
      />
      <aside className={`sidebar ${mobileOpen ? 'open' : ''} ${collapsed ? 'collapsed' : ''}`} aria-label="主导航">
        <div className="sidebar-header">
          <div className="sidebar-brand">
            <span className="sidebar-brand-icon">
              <Cpu size={19} />
            </span>
            <div className="sidebar-brand-text">
              <div className="sidebar-brand-title">Cadence 硬件学院</div>
              <div className="sidebar-brand-sub">OrCAD · Allegro · SI-V300</div>
            </div>
          </div>
          {onToggleCollapse && (
            <button
              type="button"
              className="btn btn-sm sidebar-collapse-btn"
              onClick={onToggleCollapse}
              aria-label={collapsed ? '展开左侧导航栏' : '收起左侧导航栏'}
              aria-expanded={!collapsed}
              title={collapsed ? '展开左侧导航栏' : '收起左侧导航栏，放大右侧原理图'}
            >
              {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={16} />}
            </button>
          )}
          {mobileOpen && (
            <button
              type="button"
              className="btn btn-ghost btn-sm sidebar-mobile-close-btn"
              onClick={onCloseMobile}
              aria-label="关闭导航"
            >
              <X size={16} />
            </button>
          )}
        </div>

        <button
          type="button"
          className="sidebar-search-btn"
          title="搜索课程 / 电路 (Ctrl+K)"
          aria-label="全局搜索"
          onClick={() => {
            onCloseMobile();
            onOpenSearch();
          }}
        >
          <span className="flex-row" style={{ gap: '6px', minWidth: 0 }}>
            <Search size={14} style={{ flexShrink: 0 }} />
            <span className="sidebar-search-label" style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
              搜索课程 / 电路…
            </span>
          </span>
          <span className="kbd">Ctrl K</span>
        </button>

        <nav className="sidebar-nav">
          {renderNavItem(overviewItem)}
          {navGroups.map((group) => (
            <div key={group.title} className="nav-group">
              <div className="nav-group-label">{group.title}</div>
              {group.items.map(renderNavItem)}
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div
            className="stack-sm sidebar-progress-full"
            style={{ gap: '4px' }}
            title={`阅读与清单进度 ${overallPercent}% · 练习通过 ${verifiedCapCount}/${totalCapCount} · 独立复验 ${independent.earned}/${independent.total}（实训 ${passedLabsCount}/${LABS.length} · 实战台 ${passedBenchesCount}/${WORKBENCH_IDS.length} · 盲测排故 ${passedFaultsCount}/${PROJECT_FAULT_CASES.length}）`}
          >
            <div className="flex-between" style={{ fontSize: '12px' }}>
              <span className="text-muted flex-row" style={{ gap: '5px' }}>
                <CheckCircle2 size={13} className="text-green" />
                阅读·清单进度
              </span>
              <span className="mono" style={{ fontWeight: 700, color: 'var(--accent)' }}>
                {overallPercent}%
              </span>
            </div>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${overallPercent}%` }} />
            </div>
            <div className="flex-between" style={{ fontSize: '11.5px', paddingTop: '1px' }}>
              <span className="text-muted">独立复验</span>
              <span className="mono" title={independent.detail}>{independent.earned}/{independent.total}</span>
            </div>
            <div className="flex-between" style={{ fontSize: '11.5px' }}>
              <span className="text-muted">练习通过（含选修）</span>
              <span className="mono" style={{ fontWeight: 700, color: 'var(--green)' }}>
                {verifiedCapCount}/{totalCapCount}
              </span>
            </div>
          </div>

          <div
            className="sidebar-collapsed-pct mono"
            title={`阅读与清单进度 ${overallPercent}% · 练习通过 ${verifiedCapCount}/${totalCapCount} · 独立复验 ${independent.earned}/${independent.total}`}
            aria-label={`阅读与清单进度 ${overallPercent}% · 练习通过 ${verifiedCapCount}/${totalCapCount} · 独立复验 ${independent.earned}/${independent.total}`}
          >
            {overallPercent}%
          </div>

          <button
            type="button"
            className="btn sidebar-theme-btn"
            onClick={onToggleTheme}
            title={progress.theme === 'dark' ? '切换浅色文档主题' : '切换深色 EDA 主题'}
            aria-label={progress.theme === 'dark' ? '切换浅色文档主题' : '切换深色 EDA 主题'}
          >
            {progress.theme === 'dark' ? (
              <>
                <Sun size={15} />
                <span className="sidebar-theme-label">切换浅色文档主题</span>
              </>
            ) : (
              <>
                <Moon size={15} />
                <span className="sidebar-theme-label">切换深色 EDA 主题</span>
              </>
            )}
          </button>

          <div
            className="flex-between text-muted mono sidebar-version-row"
            style={{ fontSize: '11px', opacity: 0.75, paddingTop: '2px' }}
          >
            <span className="sidebar-offline-label">
              {typeof location !== 'undefined' && location.protocol === 'file:' ? '本地单文件' : '支持离线学习'}
            </span>
            <span>v74</span>
          </div>
        </div>
      </aside>
    </>
  );
};
