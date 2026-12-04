import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { DiagramId } from './types';
import { createDefaultProgress } from './utils/storage';
import { App } from './App';
import { Dashboard } from './components/Dashboard';
import { CurriculumView } from './components/CurriculumView';
import { ProjectsLab } from './components/ProjectsLab';
import { CheatsheetView } from './components/CheatsheetView';
import { CalculatorsView } from './components/CalculatorsView';
import { QuizView } from './components/QuizView';
import { SearchModal } from './components/SearchModal';
import {
  EngineeringDiagram,
  ImpedanceSectionDiagram,
} from './components/diagrams/EngineeringDiagrams';

const noop = () => {};

describe('UI views and diagrams smoke rendering', () => {
  it('renders App root shell and Dashboard cleanly', () => {
    const html = renderToStaticMarkup(<App />);
    expect(html).toContain('Cadence 硬件工程师全配套学习平台');
    expect(html).toContain('系统课程进度');
    expect(html).toContain('6 阶段 Cadence 硬件成长路线图');
    expect(html).not.toContain('NaN');
  });

  it('renders Dashboard with backup controls', () => {
    const html = renderToStaticMarkup(
      <Dashboard
        progress={createDefaultProgress()}
        onNavigate={noop}
        onOpenLesson={noop}
        onOpenProject={noop}
        onImportProgress={noop}
        onResetProgress={noop}
      />
    );
    expect(html).toContain('导出进度 JSON');
    expect(html).toContain('导入进度 JSON');
    expect(html).toContain('重置学习进度');
  });

  it('renders CurriculumView with lesson content, SVG diagram, and notes', () => {
    const html = renderToStaticMarkup(
      <CurriculumView
        selectedLessonId="s1-1"
        progress={createDefaultProgress()}
        onSelectLesson={noop}
        onToggleComplete={noop}
        onUpdateNote={noop}
      />
    );
    expect(html).toContain('1.1');
    expect(html).toContain('Cadence 17.4/22.1/23.1 工具链文件体系与工程目录规范');
    expect(html).toContain('Cadence OrCAD / Allegro 标准实操步骤');
    expect(html).toContain('<svg');
    expect(html).toContain('本节个人学习笔记与项目心得');
  });

  it('renders ProjectsLab for Level 3 Artix-7 / SI-V300 project', () => {
    const html = renderToStaticMarkup(
      <ProjectsLab
        selectedProjectId="proj-l3"
        progress={createDefaultProgress()}
        onSelectProject={noop}
        onToggleCheck={noop}
      />
    );
    expect(html).toContain('Artix-7');
    expect(html).toContain('CDCDB800');
    expect(html).toContain('实战验收打卡清单');
    expect(html).toContain('<svg');
  });

  it('renders CheatsheetView across OrCAD, Allegro, env, and DRC tabs', () => {
    const orcadHtml = renderToStaticMarkup(
      <CheatsheetView
        activeTab="orcad"
        searchQuery=""
        onTabChange={noop}
        onSearchChange={noop}
      />
    );
    expect(orcadHtml).toContain('OrCAD 快捷键');

    const envHtml = renderToStaticMarkup(
      <CheatsheetView
        activeTab="env"
        searchQuery=""
        onTabChange={noop}
        onSearchChange={noop}
      />
    );
    expect(envHtml).toContain('一键复制 env 模板');
    expect(envHtml).toContain('funckey');

    const drcHtml = renderToStaticMarkup(
      <CheatsheetView
        activeTab="drc"
        searchQuery="ALG0036"
        onTabChange={noop}
        onSearchChange={noop}
      />
    );
    expect(drcHtml).toContain('ALG0036');
  });

  it('renders CalculatorsView without NaN values', () => {
    const html = renderToStaticMarkup(<CalculatorsView />);
    expect(html).toContain('6 合 1 离线硬件工程计算工作台');
    expect(html).toContain('mil');
    expect(html).not.toContain('NaN');
  });

  it('renders QuizView and SearchModal cleanly', () => {
    const quizHtml = renderToStaticMarkup(
      <QuizView
        progress={createDefaultProgress()}
        focusQuestionId={null}
        onClearFocusQuestion={noop}
        onRecordAnswer={noop}
        onRemoveWrong={noop}
        onOpenLesson={noop}
      />
    );
    expect(quizHtml).toContain('第 1 / 30 题');
    expect(quizHtml).toContain('随机 10 题模考');

    const modalHtml = renderToStaticMarkup(
      <SearchModal
        open={true}
        onClose={noop}
        onOpenLesson={noop}
        onOpenProject={noop}
        onOpenCheatsheet={noop}
        onOpenQuizQuestion={noop}
      />
    );
    expect(modalHtml).toContain('共检索 24 节课程');
  });

  it('renders all 7 EngineeringDiagrams and both ImpedanceSectionDiagrams cleanly', () => {
    const ids: DiagramId[] = [
      'cadence-flow',
      'stackup-4-6',
      'buck-loop',
      'tb-pg-chain',
      'proj-l1',
      'proj-l2',
      'proj-l3',
    ];
    for (const id of ids) {
      const html = renderToStaticMarkup(<EngineeringDiagram diagramId={id} />);
      expect(html).toContain('<svg');
      expect(html).not.toContain('NaN');
    }

    const msHtml = renderToStaticMarkup(
      <ImpedanceSectionDiagram topology="microstrip" er={4.3} hMil={4} wMil={6.5} tMil={1.4} sMil={6} />
    );
    expect(msHtml).toContain('Microstrip');

    const slHtml = renderToStaticMarkup(
      <ImpedanceSectionDiagram topology="stripline" er={4.2} hMil={12} wMil={4.2} tMil={0.7} sMil={5.5} />
    );
    expect(slHtml).toContain('Stripline');
  });
});
