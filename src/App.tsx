import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, Cpu, Download, Menu, Search } from 'lucide-react';
import type {
  CalcTab,
  CheatCategory,
  CircuitBlockId,
  CompositeCircuitId,
  FaultCaseProgress,
  NavSection,
  SeniorTopicId,
  StepProgressStatus,
  UserProgress,
} from './types';
import {
  STORAGE_KEY,
  clearRollbackSnapshot,
  createDefaultProgress,
  exportProgressJson,
  loadLastVisited,
  loadProgress,
  loadRollbackSnapshot,
  loadSidebarCollapsed,
  parseProgressBackup,
  saveLastVisited,
  saveProgress,
  saveRollbackSnapshot,
  saveSidebarCollapsed,
  updateProgressInStorage,
  hasUnsavedProgress,
  type LastVisitedState,
} from './utils/storage';
import { Sidebar } from './components/Sidebar';
import { SearchModal } from './components/SearchModal';
import { Dashboard } from './components/Dashboard';
import { DailyStudy } from './components/DailyStudy';
import { Path70, caseChunks } from './components/Path70';
import { Fault100 } from './components/Fault100';
import { reviewTarget } from './data/masteryProfile';
import { recordKey, type StudyLaunch, type StudySave } from './data/dailyStudy';
import { CurriculumView } from './components/CurriculumView';
import { CircuitBlocksView } from './components/CircuitBlocksView';
import { CompositeCircuitsView } from './components/CompositeCircuitsView';
import { SeniorTopicsView } from './components/SeniorTopicsView';
import { EngineeringLabs } from './components/EngineeringLabs';
import { independentMode, masteryKey } from './utils/independentProgress';
import { EngineerStudio } from './components/EngineerStudio';
import { studioKey } from './data/studio';
import { openPartMastery, PART_EXPERIMENTS } from './data/partBench';
import { LAB_GROUP, resolveLabTaskId } from './data/engineeringLabs';
import { ProjectsLab, type ProjectTab } from './components/ProjectsLab';
import { PROJECTS } from './data/projects';
import { LESSONS } from './data/curriculum';
import { simulationById, normalizeValues } from './data/simulations';
import type { SimulationValues } from './data/simulationTypes';
import { SimulationsView } from './components/SimulationsView';
import { CheatsheetView } from './components/CheatsheetView';
import { CalculatorsView } from './components/CalculatorsView';
import {
  AutomationView,
  type AutomationTab,
  type ExternalNetlistPayload,
} from './components/AutomationView';
import { QuizView } from './components/QuizView';
import { TutorDrawer } from './components/TutorDrawer';

export const App: React.FC = () => {
  const [progress, setProgress] = useState<UserProgress>(() => loadProgress());
  const progressRef = useRef<UserProgress>(progress);
  progressRef.current = progress;
  const [saveFailed, setSaveFailed] = useState(false);
  const [rollbackSnapshot, setRollbackSnapshot] = useState<UserProgress | null>(() =>
    loadRollbackSnapshot()
  );
  const [lastVisited, setLastVisited] = useState<LastVisitedState | null>(() => loadLastVisited());
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [launch,setLaunch] = useState<StudyLaunch>();
  useEffect(()=>{ if (activeSection !== 'circuits') setLaunch(undefined); },[activeSection]);
  const [selectedLessonId, setSelectedLessonId] = useState<string>(LESSONS[0].id);
  const [curriculumCollapseToc, setCurriculumCollapseToc] = useState(false);
  const [selectedCircuitBlockId, setSelectedCircuitBlockId] = useState<CircuitBlockId | null>(
    'pmos-reverse'
  );
  const [selectedCompositeId, setSelectedCompositeId] =
    useState<CompositeCircuitId>('comp-power-tree-24v');
  const [selectedSeniorTopicId, setSelectedSeniorTopicId] =
    useState<SeniorTopicId>('sr-bode-stability');
  const [labId, setLabId] = useState(() => resolveLabTaskId(lastVisited?.labId));
  const [simulationId, setSimulationId] = useState(() => simulationById(lastVisited?.simulationId).id);
  const [simulationSettings, setSimulationSettings] = useState<Record<string, SimulationValues>>({});
  const activeSimulation = simulationById(simulationId);
  const simulationValues = normalizeValues(activeSimulation, simulationSettings[simulationId]);

  const [selectedProjectId, setSelectedProjectId] = useState<string>('proj-l0');
  const [projectTab, setProjectTab] = useState<ProjectTab>('arch');
  const [activeFaultInfo, setActiveFaultInfo] = useState<{
    caseId: string;
    revealedProbes: string[];
  } | null>(null);
  const handleActiveFaultChange = useCallback(
    (next: { caseId: string; revealedProbes: string[] } | null) => {
      setActiveFaultInfo((prev) => {
        if (prev === next) return prev;
        if (!prev || !next) return next;
        if (
          prev.caseId === next.caseId &&
          prev.revealedProbes.length === next.revealedProbes.length &&
          prev.revealedProbes.every((p, idx) => p === next.revealedProbes[idx])
        ) {
          return prev;
        }
        return next;
      });
    },
    []
  );
  const [projectReturnCtx, setProjectReturnCtx] = useState<{
    projectId: string;
    tab: ProjectTab;
    scrollY: number;
  } | null>(null);
  const [activeCalcTab, setActiveCalcTab] = useState<CalcTab>('trace');
  const [automationTab, setAutomationTab] = useState<AutomationTab>('auditor');
  const [externalNetlist, setExternalNetlist] = useState<ExternalNetlistPayload | null>(null);
  const [cheatsheetTab, setCheatsheetTab] = useState<CheatCategory>('selection');
  const [cheatsheetQuery, setCheatsheetQuery] = useState<string>('');
  const [focusQuestionId, setFocusQuestionId] = useState<string | null>(null);
  const [quizProjectFilter, setQuizProjectFilter] = useState<{
    projectId: string;
    nonce: number;
  } | null>(null);
  const [activeQuizQuestionId, setActiveQuizQuestionId] = useState<string | null>(null);
  const [pendingTutorPrompt, setPendingTutorPrompt] = useState<{
    id: number;
    text: string;
    previewOnly?: boolean;
  } | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => loadSidebarCollapsed());
  const pendingRestoreScrollRef = useRef<number | null>(null);

  const handleToggleSidebarCollapse = useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      saveSidebarCollapsed(next);
      return next;
    });
  }, []);

  // Synchronize document theme attribute (persistence happens inside updateProgress/import/reset
  // to avoid overwriting concurrent edits from another tab on mount or focus).
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', progress.theme);
  }, [progress.theme]);

  // Hydrate concurrent progress updates made in other browser tabs
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY || !e.newValue || hasUnsavedProgress(progressRef.current)) return;
      const parsed = parseProgressBackup(e.newValue);
      if (parsed.ok) {
        progressRef.current = parsed.data;
        setProgress(parsed.data);
        setSaveFailed(false);
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  // Track last visited study location separately from UserProgress (keeps backups clean)
  const buildLastVisited = useCallback(
    (scrollOverride?: number): LastVisitedState => ({
      section: activeSection,
      labId,
      simulationId,
      lessonId: selectedLessonId,
      projectId: selectedProjectId,
      projectTab,
      circuitBlockId: selectedCircuitBlockId ?? undefined,
      compositeId: selectedCompositeId,
      seniorTopicId: selectedSeniorTopicId,
      scrollY:
        scrollOverride !== undefined
          ? Math.max(0, Math.round(scrollOverride))
          : typeof window !== 'undefined'
            ? Math.round(window.scrollY)
            : 0,
      updatedAt: new Date().toISOString(),
    }),
    [
      activeSection,
      labId,
      simulationId,
      selectedLessonId,
      selectedProjectId,
      projectTab,
      selectedCircuitBlockId,
      selectedCompositeId,
      selectedSeniorTopicId,
    ]
  );

  useEffect(() => {
    if (activeSection === 'dashboard') return;
    const entry = buildLastVisited();
    setLastVisited(entry);
    saveLastVisited(entry);
  }, [activeSection, buildLastVisited]);

  useEffect(() => {
    if (activeSection === 'dashboard') return;
    const persistScroll = () => {
      const entry = buildLastVisited(window.scrollY);
      saveLastVisited(entry);
    };
    window.addEventListener('pagehide', persistScroll);
    return () => window.removeEventListener('pagehide', persistScroll);
  }, [activeSection, buildLastVisited]);

  // Restore saved scroll position after returning from a linked circuit block or resuming
  useEffect(() => {
    if (pendingRestoreScrollRef.current === null) return;
    const y = pendingRestoreScrollRef.current;
    pendingRestoreScrollRef.current = null;
    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      const frame = window.requestAnimationFrame(() => window.scrollTo({ top: y, behavior: 'auto' }));
      return () => window.cancelAnimationFrame(frame);
    }
  }, [activeSection, projectTab, selectedProjectId, selectedLessonId]);

  // Global Ctrl+K / Cmd+K search modal shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const updateProgress = useCallback((updater: (prev: UserProgress) => UserProgress) => {
    const { next, saved } = updateProgressInStorage(updater, progressRef.current);
    progressRef.current = next;
    setProgress(next);
    setSaveFailed(!saved);
  }, []);

  const handleEmergencyExport = useCallback(() => {
    try {
      const json = exportProgressJson(progressRef.current);
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cadence-hw-academy-unsaved-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      // Ignore download errors in constrained environments
    }
  }, []);

  const handleToggleTheme = useCallback(() => {
    updateProgress((prev) => ({
      ...prev,
      theme: prev.theme === 'dark' ? 'light' : 'dark',
    }));
  }, [updateProgress]);

  const handleToggleLessonComplete = useCallback(
    (lessonId: string) => {
      updateProgress((prev) => {
        const exists = prev.completedLessons.includes(lessonId);
        return {
          ...prev,
          completedLessons: exists
            ? prev.completedLessons.filter((id) => id !== lessonId)
            : [...prev.completedLessons, lessonId],
        };
      });
    },
    [updateProgress]
  );

  const handleToggleCircuitMastered = useCallback(
    (circuitId: CircuitBlockId) => {
      updateProgress((prev) => {
        const current = prev.masteredCircuits ?? [];
        const exists = current.includes(circuitId);
        return {
          ...prev,
          masteredCircuits: exists
            ? current.filter((id) => id !== circuitId)
            : [...current, circuitId],
        };
      });
    },
    [updateProgress]
  );

  const handleToggleCompositeMastered = useCallback(
    (compositeId: CompositeCircuitId) => {
      updateProgress((prev) => {
        const current = prev.masteredComposites ?? [];
        const exists = current.includes(compositeId);
        return {
          ...prev,
          masteredComposites: exists
            ? current.filter((id) => id !== compositeId)
            : [...current, compositeId],
        };
      });
    },
    [updateProgress]
  );

  const handleToggleSeniorMastered = useCallback(
    (topicId: SeniorTopicId) => {
      updateProgress((prev) => {
        const current = prev.masteredSeniorTopics ?? [];
        const exists = current.includes(topicId);
        return {
          ...prev,
          masteredSeniorTopics: exists
            ? current.filter((id) => id !== topicId)
            : [...current, topicId],
        };
      });
    },
    [updateProgress]
  );

  const handleAskTutor = useCallback((prompt: string) => {
    setPendingTutorPrompt({ id: Date.now(), text: prompt });
  }, []);

  const handlePreviewTutor = useCallback((prompt: string) => {
    setPendingTutorPrompt({ id: Date.now(), text: prompt, previewOnly: true });
  }, []);

  const handleConsumePendingTutorPrompt = useCallback(() => {
    setPendingTutorPrompt(null);
  }, []);

  const handleUpdateLessonNote = useCallback(
    (lessonId: string, note: string) => {
      updateProgress((prev) => ({
        ...prev,
        lessonNotes: {
          ...prev.lessonNotes,
          [lessonId]: note,
        },
      }));
    },
    [updateProgress]
  );

  const handleToggleProjectCheck = useCallback(
    (projectId: string, checkId: string) => {
      updateProgress((prev) => {
        const current = prev.projectChecks[projectId] ?? [];
        const exists = current.includes(checkId);
        return {
          ...prev,
          projectChecks: {
            ...prev.projectChecks,
            [projectId]: exists
              ? current.filter((id) => id !== checkId)
              : [...current, checkId],
          },
        };
      });
    },
    [updateProgress]
  );

  const handleUpdateProjectStepStatus = useCallback(
    (projectId: string, stepId: string, status: StepProgressStatus | null) => {
      updateProgress((prev) => {
        const all = { ...(prev.projectStepStatus ?? {}) };
        const projMap = { ...(all[projectId] ?? {}) };
        if (status === null) {
          delete projMap[stepId];
        } else {
          projMap[stepId] = status;
        }
        if (Object.keys(projMap).length === 0) {
          delete all[projectId];
        } else {
          all[projectId] = projMap;
        }
        return {
          ...prev,
          projectStepStatus: Object.keys(all).length > 0 ? all : undefined,
        };
      });
    },
    [updateProgress]
  );

  const handleUpdateFaultCase = useCallback(
    (caseId: string, next: FaultCaseProgress | null) => {
      updateProgress((prev) => {
        const all = { ...(prev.faultTraining ?? {}) };
        if (next === null) {
          delete all[caseId];
        } else {
          all[caseId] = next;
        }
        return {
          ...prev,
          faultTraining: Object.keys(all).length > 0 ? all : undefined,
        };
      });
    },
    [updateProgress]
  );

  const handleRecordQuizAnswer = useCallback(
    (questionId: string, isCorrect: boolean) => {
      updateProgress((prev) => {
        const wrongSet = new Set(prev.quizHistory.wrongQuestionIds);
        if (!isCorrect) {
          wrongSet.add(questionId);
        }
        return {
          ...prev,
          quizHistory: {
            totalAnswered: prev.quizHistory.totalAnswered + 1,
            totalCorrect: prev.quizHistory.totalCorrect + (isCorrect ? 1 : 0),
            wrongQuestionIds: Array.from(wrongSet),
          },
        };
      });
    },
    [updateProgress]
  );

  const handleRemoveWrongQuestion = useCallback(
    (questionId: string) => {
      updateProgress((prev) => ({
        ...prev,
        quizHistory: {
          ...prev.quizHistory,
          wrongQuestionIds: prev.quizHistory.wrongQuestionIds.filter((id) => id !== questionId),
        },
      }));
    },
    [updateProgress]
  );

  const handleImportProgress = useCallback((data: UserProgress) => {
    const before = progressRef.current;
    saveRollbackSnapshot(before);
    setRollbackSnapshot(before);
    const next: UserProgress = {
      ...data,
      updatedAt: new Date().toISOString(),
    };
    const saved = saveProgress(next);
    progressRef.current = next;
    setProgress(next);
    setSaveFailed(!saved);
  }, []);

  const handleRollbackImport = useCallback(() => {
    const snap = rollbackSnapshot ?? loadRollbackSnapshot();
    if (!snap) return;
    const restored: UserProgress = {
      ...snap,
      updatedAt: new Date().toISOString(),
    };
    const saved = saveProgress(restored);
    progressRef.current = restored;
    setProgress(restored);
    setSaveFailed(!saved);
    if (saved) {
      clearRollbackSnapshot();
      setRollbackSnapshot(null);
    }
  }, [rollbackSnapshot]);

  const handleResetProgress = useCallback(() => {
    const fresh = createDefaultProgress();
    const saved = saveProgress(fresh);
    progressRef.current = fresh;
    setProgress(fresh);
    setSaveFailed(!saved);
  }, []);

  const handleNavigate = useCallback((section: NavSection) => {
    if (activeSection !== 'dashboard' && section === 'dashboard' && typeof window !== 'undefined') {
      const entry = buildLastVisited(window.scrollY);
      setLastVisited(entry);
      saveLastVisited(entry);
    }
    if (section === 'curriculum') {
      setCurriculumCollapseToc(false);
    }
    if (section !== 'circuits') {
      setProjectReturnCtx(null);
    }
    setActiveSection(section);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeSection, buildLastVisited]);

  const handleOpenLesson = useCallback((lessonId: string, collapseToc = false) => {
    setSelectedLessonId(lessonId);
    setCurriculumCollapseToc(collapseToc);
    setActiveSection('curriculum');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenLessonFromDashboard = useCallback(
    (lessonId: string) => handleOpenLesson(lessonId, true),
    [handleOpenLesson]
  );

  const handleResumeLastVisited = useCallback(() => {
    if (!lastVisited || lastVisited.section === 'dashboard') return;
    if (lastVisited.labId) setLabId(resolveLabTaskId(lastVisited.labId));
    if (lastVisited.simulationId) setSimulationId(simulationById(lastVisited.simulationId).id);
    if (lastVisited.lessonId) setSelectedLessonId(lastVisited.lessonId);
    if (lastVisited.projectId) setSelectedProjectId(lastVisited.projectId);
    if (lastVisited.projectTab) setProjectTab(lastVisited.projectTab);
    if (lastVisited.circuitBlockId) setSelectedCircuitBlockId(lastVisited.circuitBlockId);
    if (lastVisited.compositeId) setSelectedCompositeId(lastVisited.compositeId);
    if (lastVisited.seniorTopicId) setSelectedSeniorTopicId(lastVisited.seniorTopicId);
    if (lastVisited.section === 'curriculum') {
      setCurriculumCollapseToc(true);
    }
    if (typeof lastVisited.scrollY === 'number') {
      pendingRestoreScrollRef.current = lastVisited.scrollY;
    }
    setActiveSection(lastVisited.section);
  }, [lastVisited]);

  const handleOpenCircuitBlock = useCallback((blockId: CircuitBlockId) => {
    setProjectReturnCtx(null);
    setSelectedCircuitBlockId(blockId);
    setActiveSection('circuits');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenCircuitBlockFromProject = useCallback(
    (blockId: CircuitBlockId) => {
      setProjectReturnCtx({
        projectId: selectedProjectId,
        tab: projectTab,
        scrollY: typeof window !== 'undefined' ? Math.round(window.scrollY) : 0,
      });
      setSelectedCircuitBlockId(blockId);
      setActiveSection('circuits');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [selectedProjectId, projectTab]
  );

  const handleReturnToProject = useCallback(() => {
    if (!projectReturnCtx) return;
    setSelectedProjectId(projectReturnCtx.projectId);
    setProjectTab(projectReturnCtx.tab);
    pendingRestoreScrollRef.current = projectReturnCtx.scrollY;
    setProjectReturnCtx(null);
    setActiveSection('projects');
  }, [projectReturnCtx]);

  const handleOpenNetlistInAuditor = useCallback((payload: ExternalNetlistPayload) => {
    setExternalNetlist(payload);
    setAutomationTab('auditor');
    setActiveSection('automation');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenProjectQuiz = useCallback((projectId: string) => {
    setQuizProjectFilter({ projectId, nonce: Date.now() });
    setActiveSection('quiz');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenCompositeCircuit = useCallback((compositeId: CompositeCircuitId) => {
    setSelectedCompositeId(compositeId);
    setActiveSection('composite');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenSeniorTopic = useCallback((topicId: SeniorTopicId) => {
    setSelectedSeniorTopicId(topicId);
    setActiveSection('senior');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenCalculator = useCallback((tab: CalcTab) => {
    setActiveCalcTab(tab);
    setActiveSection('calculators');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenSimulation = useCallback((id: string) => {
    setSimulationId(simulationById(id).id);
    setActiveSection('simulations');
    setProjectReturnCtx(null);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const saveStudy: StudySave = (key,answers) => updateProgress(prev=>({
    ...prev,labResponses:{...prev.labResponses,[key]:answers},
  }));
  const saveStudio = (key:string,answers:string[]) => updateProgress(prev => ({
    ...prev, labResponses:{ ...prev.labResponses, [studioKey(key)]: answers },
  }));
  const studioView = progress.labResponses?.[studioKey('view')] ?? [];
  const handleOpenLab = useCallback((id: string, ref?: string) => {
    if (ref && PART_EXPERIMENTS.find(p => p.id === id)?.parts.some(p => p.ref === ref)) {
      const key = masteryKey(id);
      updateProgress(prev => ({ ...prev, labResponses: {
        ...prev.labResponses, [key]: openPartMastery(id, ref, prev.labResponses?.[key] ?? []),
      } }));
    }
    setLabId(resolveLabTaskId(id));
    setActiveSection('labs');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [updateProgress]);

  const handleOpenProject = useCallback((projectId: string, tab?: ProjectTab) => {
    setSelectedProjectId(projectId);
    if (tab) setProjectTab(tab);
    setActiveSection('projects');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenCheatsheet = useCallback((tab: CheatCategory, query = '') => {
    setCheatsheetTab(tab);
    setCheatsheetQuery(query);
    setActiveSection('cheatsheet');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenAutomation = useCallback((tab: AutomationTab = 'auditor') => {
    setAutomationTab(tab);
    setActiveSection('automation');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenQuizQuestion = useCallback((questionId: string) => {
    setQuizProjectFilter(null);
    setFocusQuestionId(questionId);
    setActiveSection('quiz');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleClearFocusQuestion = useCallback(() => {
    setFocusQuestionId(null);
  }, []);

  return (
    <div className={`app-shell${sidebarCollapsed ? ' sidebar-collapsed' : ''}`}>
      <Sidebar
        activeSection={activeSection}
        progress={progress}
        mobileOpen={mobileMenuOpen}
        collapsed={sidebarCollapsed}
        onToggleCollapse={handleToggleSidebarCollapse}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onNavigate={handleNavigate}
        onOpenSearch={() => setSearchOpen(true)}
        onToggleTheme={handleToggleTheme}
      />

      <div className="main-area">
        {/* Mobile Top Navigation Bar */}
        <header className="mobile-topbar">
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="打开导航菜单"
          >
            <Menu size={16} />
          </button>
          <div className="flex-row" style={{ gap: '8px', fontWeight: 700 }}>
            <Cpu size={17} className="text-accent" />
            <span>Cadence 硬件学院</span>
          </div>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setSearchOpen(true)}
            aria-label="全局搜索"
          >
            <Search size={16} />
          </button>
        </header>

        <main className="main-content">
          {saveFailed && (
            <div
              className="callout callout-red flex-between flex-wrap"
              role="alert"
              data-testid="save-failed-banner"
              style={{ marginBottom: '12px', gap: '8px' }}
            >
              <span className="flex-row" style={{ gap: '8px', fontSize: '13px' }}>
                <AlertTriangle size={16} />
                <strong>未保存：本地浏览器存储写入失败（可能是空间不足或无痕模式）。请及时导出备份以防进度丢失。</strong>
              </span>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={handleEmergencyExport}
              >
                <Download size={14} />
                <span>导出当前进度 JSON</span>
              </button>
            </div>
          )}

          {activeSection === 'dashboard' && (
            <Dashboard
              progress={progress}
              trainingHub={
                <Path70
                  progress={progress}
                  save={saveStudy}
                  go={handleNavigate}
                  faults={(rows, openBench) => (
                    <Fault100
                      openBench={openBench}
                      record={rows}
                      save={(next: string[]) =>
                        updateProgress((prev) => ({
                          ...prev,
                          labResponses: { ...prev.labResponses, ...caseChunks(next) },
                        }))
                      }
                    />
                  )}
                  read={(id) => {
                    setLaunch({ id, mode: 'read' });
                    handleOpenCircuitBlock(id);
                  }}
                  project={(id) => handleOpenProject(id)}
                  system={handleOpenCompositeCircuit}
                  lesson={handleOpenLessonFromDashboard}
                  sim={handleOpenSimulation}
                />
              }
              dailyPlan={
                <DailyStudy
                  progress={progress}
                  save={saveStudy}
                  start={(target) => {
                    setLaunch(target);
                    handleOpenCircuitBlock(target.id);
                  }}
                  review={(id) => {
                    const target = reviewTarget(id ?? '');
                    if (target?.kind === 'quiz') handleOpenQuizQuestion(target.id);
                    else if (target?.kind === 'part') handleOpenLab(target.id, target.ref);
                    else {
                      const tab = target?.kind ?? 'profile';
                      const rev = tab === 'defense' || tab === 'design' ? 'B' : studioView[1] ?? 'A';
                      const scene = target && 'index' in target ? target.index : 0;
                      saveStudio('view', [tab, rev, String(scene)]);
                      handleNavigate('studio');
                    }
                  }}
                />
              }
              lastVisited={lastVisited}
              onResumeLastVisited={handleResumeLastVisited}
              hasRollback={rollbackSnapshot !== null}
              onRollbackImport={handleRollbackImport}
              onNavigate={handleNavigate}
              onOpenLesson={handleOpenLessonFromDashboard}
              onOpenProject={handleOpenProject}
              onOpenLab={handleOpenLab}
              onImportProgress={handleImportProgress}
              onResetProgress={handleResetProgress}
            />
          )}

          {activeSection === 'curriculum' && (
            <CurriculumView
              selectedLessonId={selectedLessonId}
              progress={progress}
              startCollapsed={curriculumCollapseToc}
              onSelectLesson={setSelectedLessonId}
              onToggleComplete={handleToggleLessonComplete}
              onUpdateNote={handleUpdateLessonNote}
              onOpenCalculator={handleOpenCalculator}
              onOpenCircuitBlock={handleOpenCircuitBlock}
              onOpenCompositeCircuit={handleOpenCompositeCircuit}
              onOpenSeniorTopic={handleOpenSeniorTopic}
              onOpenSimulation={handleOpenSimulation}
              onAskTutor={handleAskTutor}
            />
          )}

          {activeSection === 'circuits' && (
            <CircuitBlocksView
              study={id=>({
                mode:launch?.id===id?launch.mode:undefined,
                record:progress.labResponses?.[recordKey(id)] ?? [],
                save:saveStudy,back:()=>handleNavigate('dashboard'),
                open:(model,values)=>{
                  setSimulationSettings(prev=>({...prev,[model]:values}));
                  handleOpenSimulation(model);
                },
              })}
              selectedBlockId={selectedCircuitBlockId}
              masteredCircuits={progress.masteredCircuits ?? []}
              onSelectBlock={setSelectedCircuitBlockId}
              onToggleMastered={handleToggleCircuitMastered}
              onOpenCalculator={handleOpenCalculator}
              onOpenCompositeSection={() => handleNavigate('composite')}
              onOpenSimulation={handleOpenSimulation}
              onAskTutor={handleAskTutor}
              returnLabel={
                projectReturnCtx
                  ? `返回 Level ${PROJECTS.find((p) => p.id === projectReturnCtx.projectId)?.level ?? 0} 项目`
                  : undefined
              }
              onReturn={projectReturnCtx ? handleReturnToProject : undefined}
            />
          )}

          {activeSection === 'simulations' && (
            <SimulationsView
              key={simulationId}
              model={activeSimulation}
              values={simulationValues}
              onSelect={handleOpenSimulation}
              onChange={values => setSimulationSettings(prev => ({ ...prev, [simulationId]: values }))}
              onOpenCircuit={handleOpenCircuitBlock}
              onOpenLesson={handleOpenLessonFromDashboard}
              onAskTutor={handleAskTutor}
            />
          )}

          {activeSection === 'composite' && (
            <CompositeCircuitsView
              selectedCompositeId={selectedCompositeId}
              masteredComposites={progress.masteredComposites ?? []}
              onSelectComposite={setSelectedCompositeId}
              onToggleMastered={handleToggleCompositeMastered}
              onOpenUnitCircuit={handleOpenCircuitBlock}
              onBackToUnitCircuits={() => handleNavigate('circuits')}
              onOpenLab={handleOpenLab}
              onAskTutor={handleAskTutor}
            />
          )}

          {activeSection === 'senior' && (
            <SeniorTopicsView
              selectedTopicId={selectedSeniorTopicId}
              masteredTopics={progress.masteredSeniorTopics ?? []}
              onSelectTopic={setSelectedSeniorTopicId}
              onToggleMastered={handleToggleSeniorMastered}
              onOpenCompositeCircuit={handleOpenCompositeCircuit}
              onBackToComposite={() => handleNavigate('composite')}
              onAskTutor={handleAskTutor}
            />
          )}

          {activeSection === 'studio' && <EngineerStudio progress={progress} save={saveStudio}
            open={handleOpenLab} openLayout={() => handleOpenProject('proj-l2', 'layout')} openQuiz={handleOpenQuizQuestion} preview={handlePreviewTutor} />}
          {activeSection === 'labs' && (
            <EngineeringLabs
              key={labId}
              labId={labId}
              progress={progress}
              onSelect={handleOpenLab}
              onMsa={() => {saveStudio('view',['msa',...studioView.slice(1)]);handleNavigate('studio');}}
              onOpenLesson={handleOpenLessonFromDashboard}
              onOpenSimulation={handleOpenSimulation}
              onOpenComposite={handleOpenCompositeCircuit}
              onOpenCircuit={handleOpenCircuitBlock}
              onOpenProject={handleOpenProject}
              onAskTutor={handleAskTutor}
              onPreviewTutor={handlePreviewTutor}
              onNote={handleUpdateLessonNote}
              onAnswers={(id, answers) => updateProgress(prev => ({
                ...prev, labResponses: { ...prev.labResponses, [id]: answers },
              }))}
              onPass={id => handleUpdateProjectStepStatus(LAB_GROUP, id, 'guided')}
            />
          )}

          {activeSection === 'projects' && (
            <ProjectsLab
              selectedProjectId={selectedProjectId}
              activeTab={projectTab}
              onTabChange={setProjectTab}
              progress={progress}
              onSelectProject={setSelectedProjectId}
              onToggleCheck={handleToggleProjectCheck}
              onUpdateStepStatus={handleUpdateProjectStepStatus}
              onUpdateFaultCase={handleUpdateFaultCase}
              onActiveFaultChange={handleActiveFaultChange}
              onOpenCircuitBlock={handleOpenCircuitBlockFromProject}
              onOpenCalculator={handleOpenCalculator}
              onOpenNetlistInAuditor={handleOpenNetlistInAuditor}
              onOpenProjectQuiz={handleOpenProjectQuiz}
              onAskTutor={handleAskTutor}
            />
          )}

          {activeSection === 'cheatsheet' && (
            <CheatsheetView
              activeTab={cheatsheetTab}
              searchQuery={cheatsheetQuery}
              onTabChange={setCheatsheetTab}
              onSearchChange={setCheatsheetQuery}
              onOpenLab={handleOpenLab}
              onAskTutor={handleAskTutor}
            />
          )}

          {activeSection === 'calculators' && (
            <CalculatorsView activeTab={activeCalcTab} onTabChange={setActiveCalcTab} />
          )}

          {activeSection === 'automation' && (
            <AutomationView
              activeTab={automationTab}
              onTabChange={setAutomationTab}
              onAskTutor={handleAskTutor}
              externalNetlist={externalNetlist}
            />
          )}

          {activeSection === 'quiz' && (
            <QuizView
              progress={progress}
              focusQuestionId={focusQuestionId}
              initialProjectFilter={quizProjectFilter}
              onClearFocusQuestion={handleClearFocusQuestion}
              onRecordAnswer={handleRecordQuizAnswer}
              onRemoveWrong={handleRemoveWrongQuestion}
              onOpenLesson={handleOpenLesson}
              onCurrentQuestionChange={setActiveQuizQuestionId}
              onAskTutor={handleAskTutor}
            />
          )}
        </main>
      </div>

      <SearchModal
        onOpenStudio={(id, scene) => {
          saveStudio('view', [id, studioView[1] ?? 'A', String(scene ?? 0)]);
          handleNavigate('studio');
        }}
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onOpenLesson={handleOpenLesson}
        onOpenCircuitBlock={handleOpenCircuitBlock}
        onOpenCompositeCircuit={handleOpenCompositeCircuit}
        onOpenSeniorTopic={handleOpenSeniorTopic}
        onOpenProject={handleOpenProject}
        onOpenLab={handleOpenLab}
        onOpenSimulation={handleOpenSimulation}
        onOpenCheatsheet={handleOpenCheatsheet}
        onOpenAutomation={handleOpenAutomation}
        onOpenQuizQuestion={handleOpenQuizQuestion}
      />

      <TutorDrawer
        studyContext={{
          section: activeSection,
          ...(activeSection === 'studio' ? {studioView} : {}),
          labId,
          ...(activeSection === 'labs' ? {
            labAnswers: progress.labResponses?.[labId],
            independent: independentMode(labId, progress),
            partGuideRef: progress.labResponses?.[masteryKey(labId)]?.[2] === 'learn'
              ? progress.labResponses[masteryKey(labId)][1] : undefined,
          } : {}),
          ...(activeSection === 'simulations' ? { simulationId, simulationValues } : {}),
          lessonId: selectedLessonId,
          circuitBlockId: selectedCircuitBlockId,
          compositeCircuitId: selectedCompositeId,
          seniorTopicId: selectedSeniorTopicId,
          projectId: selectedProjectId,
          projectTab,
          ...(activeSection === 'projects' && projectTab === 'practice' && activeFaultInfo
            ? { faultCaseId: activeFaultInfo.caseId, revealedFaultProbes: activeFaultInfo.revealedProbes }
            : {}),
          quizQuestionId: activeQuizQuestionId,
          cheatsheetTab,
        }}
        pendingPrompt={pendingTutorPrompt}
        onConsumePendingPrompt={handleConsumePendingTutorPrompt}
      />
    </div>
  );
};

export default App;
