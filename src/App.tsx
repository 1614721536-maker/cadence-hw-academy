import React, { useCallback, useEffect, useState } from 'react';
import { Cpu, Menu, Search } from 'lucide-react';
import type {
  CalcTab,
  CheatCategory,
  CircuitBlockId,
  CompositeCircuitId,
  NavSection,
  SeniorTopicId,
  UserProgress,
} from './types';
import { createDefaultProgress, loadProgress, saveProgress } from './utils/storage';
import { Sidebar } from './components/Sidebar';
import { SearchModal } from './components/SearchModal';
import { Dashboard } from './components/Dashboard';
import { CurriculumView } from './components/CurriculumView';
import { CircuitBlocksView } from './components/CircuitBlocksView';
import { CompositeCircuitsView } from './components/CompositeCircuitsView';
import { SeniorTopicsView } from './components/SeniorTopicsView';
import { ProjectsLab } from './components/ProjectsLab';
import { CheatsheetView } from './components/CheatsheetView';
import { CalculatorsView } from './components/CalculatorsView';
import { AutomationView, type AutomationTab } from './components/AutomationView';
import { QuizView } from './components/QuizView';
import { TutorDrawer } from './components/TutorDrawer';

export const App: React.FC = () => {
  const [progress, setProgress] = useState<UserProgress>(() => loadProgress());
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [selectedLessonId, setSelectedLessonId] = useState<string>('s0-1');
  const [selectedCircuitBlockId, setSelectedCircuitBlockId] = useState<CircuitBlockId | null>(
    'pmos-reverse'
  );
  const [selectedCompositeId, setSelectedCompositeId] =
    useState<CompositeCircuitId>('comp-power-tree-24v');
  const [selectedSeniorTopicId, setSelectedSeniorTopicId] =
    useState<SeniorTopicId>('sr-bode-stability');
  const [selectedProjectId, setSelectedProjectId] = useState<string>('proj-l0');
  const [activeCalcTab, setActiveCalcTab] = useState<CalcTab>('trace');
  const [automationTab, setAutomationTab] = useState<AutomationTab>('auditor');
  const [cheatsheetTab, setCheatsheetTab] = useState<CheatCategory>('selection');
  const [cheatsheetQuery, setCheatsheetQuery] = useState<string>('');
  const [focusQuestionId, setFocusQuestionId] = useState<string | null>(null);
  const [activeQuizQuestionId, setActiveQuizQuestionId] = useState<string | null>(null);
  const [pendingTutorPrompt, setPendingTutorPrompt] = useState<{ id: number; text: string } | null>(
    null
  );
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Persist progress and synchronize document theme attribute
  useEffect(() => {
    saveProgress(progress);
    document.documentElement.setAttribute('data-theme', progress.theme);
  }, [progress]);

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
    setProgress((prev) => ({
      ...updater(prev),
      updatedAt: new Date().toISOString(),
    }));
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
    setProgress({
      ...data,
      updatedAt: new Date().toISOString(),
    });
  }, []);

  const handleResetProgress = useCallback(() => {
    const fresh = createDefaultProgress();
    setProgress(fresh);
  }, []);

  const handleNavigate = useCallback((section: NavSection) => {
    setActiveSection(section);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenLesson = useCallback((lessonId: string) => {
    setSelectedLessonId(lessonId);
    setActiveSection('curriculum');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenCircuitBlock = useCallback((blockId: CircuitBlockId) => {
    setSelectedCircuitBlockId(blockId);
    setActiveSection('circuits');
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

  const handleOpenProject = useCallback((projectId: string) => {
    setSelectedProjectId(projectId);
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
    setFocusQuestionId(questionId);
    setActiveSection('quiz');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleClearFocusQuestion = useCallback(() => {
    setFocusQuestionId(null);
  }, []);

  return (
    <div className="app-shell">
      <Sidebar
        activeSection={activeSection}
        progress={progress}
        mobileOpen={mobileMenuOpen}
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
          {activeSection === 'dashboard' && (
            <Dashboard
              progress={progress}
              onNavigate={handleNavigate}
              onOpenLesson={handleOpenLesson}
              onOpenProject={handleOpenProject}
              onImportProgress={handleImportProgress}
              onResetProgress={handleResetProgress}
            />
          )}

          {activeSection === 'curriculum' && (
            <CurriculumView
              selectedLessonId={selectedLessonId}
              progress={progress}
              onSelectLesson={setSelectedLessonId}
              onToggleComplete={handleToggleLessonComplete}
              onUpdateNote={handleUpdateLessonNote}
              onOpenCalculator={handleOpenCalculator}
              onOpenCircuitBlock={handleOpenCircuitBlock}
              onOpenCompositeCircuit={handleOpenCompositeCircuit}
              onOpenSeniorTopic={handleOpenSeniorTopic}
              onAskTutor={handleAskTutor}
            />
          )}

          {activeSection === 'circuits' && (
            <CircuitBlocksView
              selectedBlockId={selectedCircuitBlockId}
              masteredCircuits={progress.masteredCircuits ?? []}
              onSelectBlock={setSelectedCircuitBlockId}
              onToggleMastered={handleToggleCircuitMastered}
              onOpenCalculator={handleOpenCalculator}
              onOpenCompositeSection={() => handleNavigate('composite')}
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

          {activeSection === 'projects' && (
            <ProjectsLab
              selectedProjectId={selectedProjectId}
              progress={progress}
              onSelectProject={setSelectedProjectId}
              onToggleCheck={handleToggleProjectCheck}
              onOpenCircuitBlock={handleOpenCircuitBlock}
              onOpenCalculator={handleOpenCalculator}
              onAskTutor={handleAskTutor}
            />
          )}

          {activeSection === 'cheatsheet' && (
            <CheatsheetView
              activeTab={cheatsheetTab}
              searchQuery={cheatsheetQuery}
              onTabChange={setCheatsheetTab}
              onSearchChange={setCheatsheetQuery}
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
            />
          )}

          {activeSection === 'quiz' && (
            <QuizView
              progress={progress}
              focusQuestionId={focusQuestionId}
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
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onOpenLesson={handleOpenLesson}
        onOpenCircuitBlock={handleOpenCircuitBlock}
        onOpenCompositeCircuit={handleOpenCompositeCircuit}
        onOpenSeniorTopic={handleOpenSeniorTopic}
        onOpenProject={handleOpenProject}
        onOpenCheatsheet={handleOpenCheatsheet}
        onOpenAutomation={handleOpenAutomation}
        onOpenQuizQuestion={handleOpenQuizQuestion}
      />

      <TutorDrawer
        studyContext={{
          section: activeSection,
          lessonId: selectedLessonId,
          circuitBlockId: selectedCircuitBlockId,
          compositeCircuitId: selectedCompositeId,
          seniorTopicId: selectedSeniorTopicId,
          projectId: selectedProjectId,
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
