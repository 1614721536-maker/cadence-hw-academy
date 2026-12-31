import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { CircuitBlockId, DiagramId } from './types';
import { CIRCUIT_BLOCKS } from './data/circuitBlocks';
import { createDefaultProgress } from './utils/storage';
import { App } from './App';
import { Dashboard } from './components/Dashboard';
import { CurriculumView } from './components/CurriculumView';
import { CircuitBlocksView } from './components/CircuitBlocksView';
import { CompositeCircuitsView } from './components/CompositeCircuitsView';
import { SeniorTopicsView } from './components/SeniorTopicsView';
import { RichText } from './components/RichText';
import { CompositeSchematic } from './components/diagrams/CompositeSchematics';
import { COMPOSITE_CIRCUITS } from './data/compositeCircuits';
import { SENIOR_TOPICS } from './data/seniorTopics';
import { LESSONS } from './data/curriculum';
import { QUIZ_QUESTIONS } from './data/quiz';
import { ProjectsLab } from './components/ProjectsLab';
import { CheatsheetView } from './components/CheatsheetView';
import { CalculatorsView } from './components/CalculatorsView';
import { AutomationView } from './components/AutomationView';
import { QuizView } from './components/QuizView';
import { SearchModal } from './components/SearchModal';
import {
  EngineeringDiagram,
  ImpedanceSectionDiagram,
} from './components/diagrams/EngineeringDiagrams';
import { CircuitBlockDiagram } from './components/diagrams/CircuitBlockDiagrams';

const noop = () => {};

describe('UI views and diagrams smoke rendering', () => {
  it('renders App root shell and Dashboard cleanly', () => {
    const html = renderToStaticMarkup(<App />);
    expect(html).toContain('Cadence 高级硬件研发工程师学习平台');
    expect(html).toContain('系统课程进度');
    expect(html).toContain('核心电路大全');
    expect(html).toContain('进阶整图与设计');
    expect(html).toContain('高级专题与整改');
    expect(html).toContain('0/50');
    expect(html).toContain('0/12 进阶');
    expect(html).toContain('0/6 高级');
    expect(html).toContain('哪里不懂问我');
    expect(html).not.toContain('NaN');
  });

  it('renders Dashboard with backup controls and 7-stage roadmap', () => {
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
    expect(html).toContain('Cadence 硬件成长路线图 · 7 个主线阶段与 ATE 选修');
  });

  it('renders CurriculumView for Stage 0 lesson with calculator link and TOC toggle', () => {
    const html = renderToStaticMarkup(
      <CurriculumView
        selectedLessonId="s0-1"
        progress={createDefaultProgress()}
        onSelectLesson={noop}
        onToggleComplete={noop}
        onUpdateNote={noop}
        onOpenCalculator={noop}
      />
    );
    expect(html).toContain('0.1');
    expect(html).toContain('收起目录（全宽阅读）');
    expect(html).toContain('打开RC 滤波计算器');
    expect(html).toContain('<svg');
  });

  it('renders CircuitBlocksView and all 50 CircuitBlockDiagrams cleanly', () => {
    const html = renderToStaticMarkup(
      <CircuitBlocksView
        selectedBlockId="buck-boost-4sw"
        masteredCircuits={['pmos-reverse']}
        onSelectBlock={noop}
        onToggleMastered={noop}
        onOpenCalculator={noop}
      />
    );
    expect(html).toContain('四开关自动升降压');
    expect(html).toContain('按成长阶梯学习');
    expect(html).toContain('已学懂 1 / 50 套');
    expect(html).toContain('对照原理图：电流路径、节点电压与实板验证');
    expect(html).toContain('本电路关键工程术语速查：');
    expect(html).toContain('核心设计公式与真实数值计算范例');
    expect(html).toContain('原理图吸顶对照：开');
    expect(html).toContain('全屏放大原理图');
    expect(html).toContain('data-testid="schematic-dock"');
    expect(html).toContain('data-testid="schematic-highlight-bar"');
    expect(html).toContain('<svg');

    expect(CIRCUIT_BLOCKS).toHaveLength(50);
    for (const block of CIRCUIT_BLOCKS) {
      const id: CircuitBlockId = block.id;
      const svgHtml = renderToStaticMarkup(<CircuitBlockDiagram blockId={id} />);
      expect(svgHtml).toContain('<svg');
      expect(svgHtml).not.toContain('NaN');
    }

    // Verify CircuitBlocksView stays pure beginner-friendly unit library (no embedded composite tab)
    expect(html).not.toContain('联合子系统整图拆解');
  });

  it('renders dedicated CompositeCircuitsView across all 4 study tabs and all 12 SVGs with exact subblock IDs', () => {
    for (const tab of ['overview', 'deep', 'design', 'verify'] as const) {
      const compHtml = renderToStaticMarkup(
        <CompositeCircuitsView
          selectedCompositeId="comp-power-tree-24v"
          masteredComposites={['comp-power-tree-24v']}
          onSelectComposite={noop}
          onToggleMastered={noop}
          onOpenUnitCircuit={noop}
          onBackToUnitCircuits={noop}
          initialTab={tab}
        />
      );
      expect(compHtml).toContain('进阶 · 联合整图拆解与独立设计');
      expect(compHtml).toContain('已吃透 1 / 12 套');
      expect(compHtml).toContain('显示参考值：开');
      expect(compHtml).toContain('精准定位：');
      if (tab === 'deep') {
        expect(compHtml).toContain('典型参考值：');
        expect(compHtml).toContain('在图上定位');
      }
      expect(compHtml).not.toContain('NaN');
    }

    expect(COMPOSITE_CIRCUITS).toHaveLength(12);
    for (const comp of COMPOSITE_CIRCUITS) {
      const compSvg = renderToStaticMarkup(
        <CompositeSchematic compositeId={comp.id} activeBlockIds={[]} showZones={true} />
      );
      expect(compSvg).toContain('<svg');
      expect(compSvg).not.toContain('NaN');
      for (const sb of comp.subBlocks) {
        expect(compSvg, `${comp.id} SVG missing data-subblock="${sb.id}"`).toContain(
          `data-subblock="${sb.id}"`
        );
      }
      // Verify zero raw ** or ` markdown syntax leaks into rendered HTML across all 4 study tabs
      for (const tab of ['overview', 'deep', 'design', 'verify'] as const) {
        const rendered = renderToStaticMarkup(
          <CompositeCircuitsView
            selectedCompositeId={comp.id}
            onSelectComposite={noop}
            onOpenUnitCircuit={noop}
            initialTab={tab}
          />
        );
        expect(rendered, `${comp.id} (${tab}) leaked raw **`).not.toContain('**');
        expect(rendered, `${comp.id} (${tab}) leaked raw backtick`).not.toContain('`');
      }
    }

    // Verify zero raw ** or ` leaks in CircuitBlocksView across all 50 unit circuits
    for (const block of CIRCUIT_BLOCKS) {
      const rendered = renderToStaticMarkup(
        <CircuitBlocksView
          selectedBlockId={block.id}
          masteredCircuits={[]}
          onSelectBlock={noop}
          onToggleMastered={noop}
          onOpenCalculator={noop}
        />
      );
      expect(rendered, `circuit ${block.id} leaked raw **`).not.toContain('**');
      expect(rendered, `circuit ${block.id} leaked raw backtick`).not.toContain('`');
    }
  });

  it('renders SeniorTopicsView across all 6 topics and 3 tabs cleanly without raw markdown leaks', () => {
    expect(SENIOR_TOPICS).toHaveLength(6);
    for (const topic of SENIOR_TOPICS) {
      for (const tab of ['theory', 'sop', 'signoff'] as const) {
        const rendered = renderToStaticMarkup(
          <SeniorTopicsView
            selectedTopicId={topic.id}
            masteredTopics={['sr-bode-stability']}
            onSelectTopic={noop}
            onToggleMastered={noop}
            onOpenCompositeCircuit={noop}
            onBackToComposite={noop}
            onAskTutor={noop}
            initialTab={tab}
          />
        );
        expect(rendered, `${topic.id} (${tab}) missing SVG`).toContain('<svg');
        expect(rendered, `${topic.id} (${tab}) contains NaN`).not.toContain('NaN');
        expect(rendered, `${topic.id} (${tab}) leaked raw **`).not.toContain('**');
        expect(rendered, `${topic.id} (${tab}) leaked raw backtick`).not.toContain('`');
      }
      // Also verify collapsed interview hints/answers render cleanly via RichText (including nested **`code`**)
      for (const ch of topic.interviewChallenges) {
        const qaHtml = renderToStaticMarkup(
          <>
            <RichText text={ch.hint} />
            <RichText text={ch.answer} />
          </>
        );
        expect(qaHtml, `${topic.id} Q&A leaked raw **`).not.toContain('**');
        expect(qaHtml, `${topic.id} Q&A leaked raw backtick`).not.toContain('`');
      }
    }

    // Verify all enriched lessons render cleanly without raw ** or ` markdown leaks
    expect(LESSONS).toHaveLength(42);
    for (const lesson of LESSONS) {
      const lessonHtml = renderToStaticMarkup(
        <CurriculumView
          selectedLessonId={lesson.id}
          progress={createDefaultProgress()}
          onSelectLesson={noop}
          onToggleComplete={noop}
          onUpdateNote={noop}
          onOpenCalculator={noop}
          onOpenSeniorTopic={noop}
        />
      );
      expect(lessonHtml, `${lesson.id} contains NaN`).not.toContain('NaN');
      expect(lessonHtml, `${lesson.id} leaked raw **`).not.toContain('**');
      expect(lessonHtml, `${lesson.id} leaked raw backtick`).not.toContain('`');
    }

    for (const lessonId of ['s4-1', 's6-4']) {
      const lessonHtml = renderToStaticMarkup(
        <CurriculumView
          selectedLessonId={lessonId}
          progress={createDefaultProgress()}
          onSelectLesson={noop}
          onToggleComplete={noop}
          onUpdateNote={noop}
          onOpenCalculator={noop}
          onOpenSeniorTopic={noop}
        />
      );
      expect(lessonHtml, `${lessonId} missing senior insight`).toContain('高级工程师视角');
      expect(lessonHtml, `${lessonId} missing senior topic jump button`).toContain('高级专题：');
    }
  });

  it('renders ProjectsLab for Level 0 warm-up board and Level 3 Artix-7 project', () => {
    const l0Html = renderToStaticMarkup(
      <ProjectsLab
        selectedProjectId="proj-l0"
        progress={createDefaultProgress()}
        onSelectProject={noop}
        onToggleCheck={noop}
        onOpenCircuitBlock={noop}
        onOpenCalculator={noop}
      />
    );
    expect(l0Html).toContain('Level 0');
    expect(l0Html).toContain('原理图逐块拆解（照着画）');
    expect(l0Html).toContain('AMS1117-3.3');

    const l3Html = renderToStaticMarkup(
      <ProjectsLab
        selectedProjectId="proj-l3"
        progress={createDefaultProgress()}
        onSelectProject={noop}
        onToggleCheck={noop}
        onOpenCircuitBlock={noop}
        onOpenCalculator={noop}
      />
    );
    expect(l3Html).toContain('Artix-7');
    expect(l3Html).toContain('CDCDB800');
  });

  it('renders CheatsheetView across OrCAD, env, and DRC tabs', () => {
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

    const drcHtml = renderToStaticMarkup(
      <CheatsheetView
        activeTab="drc"
        searchQuery="ALG0036"
        onTabChange={noop}
        onSearchChange={noop}
      />
    );
    expect(drcHtml).toContain('ALG0036');

    const bringupHtml = renderToStaticMarkup(
      <CheatsheetView
        activeTab="bringup"
        searchQuery=""
        onTabChange={noop}
        onSearchChange={noop}
        onAskTutor={noop}
      />
    );
    expect(bringupHtml).toContain('嵌入式 Bring-up 自测');
    expect(bringupHtml).toContain('HAL_I2C_IsDeviceReady');
    expect(bringupHtml).toContain('优先查硬件锅');
    expect(bringupHtml).toContain('问 AI：逐行讲透 + 实板排查');

    const selectionHtml = renderToStaticMarkup(
      <CheatsheetView
        activeTab="selection"
        searchQuery=""
        onTabChange={noop}
        onSearchChange={noop}
        onAskTutor={noop}
      />
    );
    expect(selectionHtml).toContain('器件选型实战');
    expect(selectionHtml).toContain('常用现货黄金料号速查表');
    expect(selectionHtml).toContain('AO3400A');
    expect(selectionHtml).toContain('问 AI：按我的工况帮我选一颗');
  });

  it('renders CalculatorsView without NaN values', () => {
    const html = renderToStaticMarkup(<CalculatorsView activeTab="dcdc" onTabChange={noop} />);
    expect(html).toContain('6 合 1 离线硬件工程计算工作台');
    expect(html).toContain('45.3 kΩ');
    expect(html).not.toContain('NaN');

    const autoHtml = renderToStaticMarkup(<AutomationView onAskTutor={noop} />);
    expect(autoHtml).toContain('硬件自动化工坊');
    expect(autoHtml).toContain('OrCAD 网表自动审图器');
    expect(autoHtml).toContain('R09-FB-DIVIDER-MISMATCH');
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
    expect(quizHtml).toContain('第 1 / ' + QUIZ_QUESTIONS.length + ' 题');
    expect(quizHtml).toContain('随机 10 题模考');

    const modalHtml = renderToStaticMarkup(
      <SearchModal
        open={true}
        onClose={noop}
        onOpenLesson={noop}
        onOpenCircuitBlock={noop}
        onOpenProject={noop}
        onOpenCheatsheet={noop}
        onOpenQuizQuestion={noop}
      />
    );
    expect(modalHtml).toContain('共检索 ' + LESSONS.length + ' 节课程');
  });

  it('renders all 12 EngineeringDiagrams and both ImpedanceSectionDiagrams cleanly', () => {
    const ids: DiagramId[] = [
      'rc-decouple',
      'mosfet-switch',
      'ldo-vs-buck',
      'mcu-min-sys',
      'cadence-flow',
      'stackup-4-6',
      'buck-loop',
      'tb-pg-chain',
      'proj-l0',
      'proj-l1',
      'proj-l2',
      'proj-l3',
    ];
    for (const id of ids) {
      const html = renderToStaticMarkup(<EngineeringDiagram diagramId={id} />);
      expect(html).toContain('<svg');
      expect(html).not.toContain('NaN');
      expect(html).not.toContain('水池');
      expect(html).not.toContain('水库');
      expect(html).not.toContain('溢洪道');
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

  it('renders desktop sidebar collapse control, 3-stage groups, and current release version', () => {
    const html = renderToStaticMarkup(<App />);
    expect(html).toContain('收起左侧导航栏');
    expect(html).toContain('一、打基础主线');
    expect(html).toContain('二、进阶与画板实战');
    expect(html).toContain('三、随手工具箱');
    expect(html).toContain('单电路四步精练');
    expect(html).not.toContain('30 分钟');
    expect(html).not.toContain('120 分钟');
    expect(html).toContain('v75');
  });
});
