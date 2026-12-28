import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Award,
  BookOpen,
  CircuitBoard,
  Cpu,
  GraduationCap,
  Layers,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Terminal,
  X,
} from 'lucide-react';
import type { CheatCategory, CircuitBlockId, CompositeCircuitId, SeniorTopicId } from '../types';
import { LESSONS, STAGES } from '../data/curriculum';
import { CIRCUIT_BLOCKS } from '../data/circuitBlocks';
import { COMPOSITE_CIRCUITS } from '../data/compositeCircuits';
import { COMPOSITE_DESIGN_GUIDES } from '../data/compositeDesignGuides';
import { SENIOR_TOPICS } from '../data/seniorTopics';
import { LABS } from '../data/engineeringLabs';
import { WAVE_SCENES } from '../data/studioWave';
import { studioTabs } from '../data/studio';
import { DIFFERENTIAL } from '../data/differentialLab';
import { PART_EXPERIMENTS } from '../data/partBench';
import { SHEET_TASKS } from '../data/datasheetLab';
import { DESIGN_EXAMS } from '../data/designExam';
import { SIMULATIONS } from '../data/simulations';
import { PROJECTS } from '../data/projects';
import { PROJECT_FAULT_CASES } from '../data/projectFaultCases';
import { ALLEGRO_CHEATS, DRC_ERRORS, ORCAD_CHEATS } from '../data/cheatsheet';
import { BRINGUP_GUIDES } from '../data/bringup';
import { COMPONENT_SELECTION_GUIDES } from '../data/componentSelection';
import { QUIZ_QUESTIONS } from '../data/quiz';

interface SearchResult {
  id: string;
  kind:
    | 'lesson'
    | 'circuit'
    | 'composite'
    | 'senior'
    | 'studio'
    | 'lab'
    | 'simulation'
    | 'project'
    | 'fault-case'
    | 'selection'
    | 'orcad'
    | 'allegro'
    | 'drc'
    | 'bringup'
    | 'automation'
    | 'quiz';
  badge: string;
  title: string;
  subtitle: string;
  targetId: string;
  sceneIndex?: number;
  searchHint?: string;
}

interface SearchModalProps {
  open: boolean;
  onClose: () => void;
  onOpenLesson: (lessonId: string) => void;
  onOpenCircuitBlock: (blockId: CircuitBlockId) => void;
  onOpenCompositeCircuit?: (compositeId: CompositeCircuitId) => void;
  onOpenSeniorTopic?: (topicId: SeniorTopicId) => void;
  onOpenStudio?: (id: string, sceneIndex?: number) => void;
  onOpenLab?: (id: string) => void;
  onOpenSimulation?: (id: string) => void;
  onOpenProject: (projectId: string, tab?: 'arch' | 'schematic' | 'stackup' | 'layout' | 'checklist' | 'practice') => void;
  onOpenCheatsheet: (tab: CheatCategory, query?: string) => void;
  onOpenAutomation?: (tab?: 'auditor' | 'diff' | 'solver' | 'scripts') => void;
  onOpenQuizQuestion: (questionId: string) => void;
}

const STAGE_TITLE_MAP = new Map(STAGES.map((s) => [s.id, `阶段 ${s.number} · ${s.title}`]));

export const SearchModal: React.FC<SearchModalProps> = ({
  open,
  onClose,
  onOpenLesson,
  onOpenCircuitBlock,
  onOpenCompositeCircuit,
  onOpenSeniorTopic,
  onOpenProject,
  onOpenStudio,
  onOpenLab,
  onOpenSimulation,
  onOpenCheatsheet,
  onOpenAutomation,
  onOpenQuizQuestion,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const allItems = useMemo(() => {
    const items: { result: SearchResult; haystack: string }[] = [];

    for (const lesson of LESSONS) {
      const stageLabel = STAGE_TITLE_MAP.get(lesson.stageId) ?? lesson.stageId;
      items.push({
        result: {
          id: `lesson:${lesson.id}`,
          kind: 'lesson',
          badge: `课程 ${lesson.code}`,
          title: lesson.title,
          subtitle: `${stageLabel} — ${lesson.summary}`,
          targetId: lesson.id,
        },
        haystack: [
          lesson.code,
          lesson.title,
          lesson.summary,
          stageLabel,
          ...lesson.objectives,
          ...lesson.concepts.map((c) => `${c.title} ${c.body}`),
          ...lesson.cadenceSteps.map((s) => `${s.menuPath} ${s.detail}`),
          ...lesson.pitfalls,
        ]
          .join(' ')
          .toLowerCase(),
      });
    }

    for (const block of CIRCUIT_BLOCKS) {
      items.push({
        result: {
          id: `circuit:${block.id}`,
          kind: 'circuit',
          badge: `核心电路 · ${block.category}`,
          title: block.title,
          subtitle: block.subtitle,
          targetId: block.id,
        },
        haystack: [
          block.title,
          block.subtitle,
          block.summary,
          block.whenToUse,
          block.category,
          block.difficulty,
          ...(block.beginnerGuide
            ? [
                block.beginnerGuide.plainRole,
                block.beginnerGuide.analogy,
                ...block.beginnerGuide.stepByStep,
                ...block.beginnerGuide.glossary.map((g) => `${g.term} ${g.plain}`),
              ]
            : []),
          ...block.howItWorks,
          ...block.formulas.map((f) => `${f.name} ${f.expr} ${f.example}`),
          ...block.keyParts.map((p) => `${p.part} ${p.value} ${p.role}`),
        ]
          .join(' ')
          .toLowerCase(),
      });
    }

    for (const comp of COMPOSITE_CIRCUITS) {
      const guide = COMPOSITE_DESIGN_GUIDES[comp.id];
      items.push({
        result: {
          id: `composite:${comp.id}`,
          kind: 'composite',
          badge: `进阶整图 · ${comp.code}`,
          title: comp.title,
          subtitle: `${comp.sheetName} · ${comp.combinedCount} 模块合体 — ${comp.subtitle}`,
          targetId: comp.id,
        },
        haystack: [
          comp.code,
          comp.sheetName,
          comp.domain,
          comp.title,
          comp.subtitle,
          comp.summary,
          ...comp.subBlocks.map((b) => `${b.title} ${b.refdes.join(' ')} ${b.role}`),
          guide.designGoal,
          ...guide.architectureWhy.map((a) => `${a.naiveIdea} ${a.whyItFails}`),
          ...guide.componentMatrix.map((p) => `${p.refDes} ${p.name} ${p.keySpec}`),
          ...guide.designFromScratch.map((s) => `${s.stepTitle} ${s.keyConstraint}`),
          ...guide.pcbLayoutRules.map((r) => r.rule),
          '进阶 合图 联合 整图 拆图 独立设计',
        ]
          .join(' ')
          .toLowerCase(),
      });
    }

    for (const topic of SENIOR_TOPICS) {
      items.push({
        result: {
          id: `senior:${topic.id}`,
          kind: 'senior',
          badge: `高级专题 · ${topic.code}`,
          title: topic.title,
          subtitle: `${topic.domain} · ${topic.levelTag} — ${topic.subtitle}`,
          targetId: topic.id,
        },
        haystack: [
          topic.code,
          topic.domain,
          topic.levelTag,
          topic.title,
          topic.subtitle,
          topic.summary,
          topic.whySeniorMatters,
          ...topic.coreEquations.map((e) => `${e.name} ${e.expr} ${e.meaning} ${e.threshold}`),
          ...topic.deepSections.map((ds) => `${ds.title} ${ds.principle} ${ds.bullets.join(' ')} ${ds.trap}`),
          topic.decisionMatrix.title,
          ...topic.decisionMatrix.rows.map((r) => r.join(' ')),
          ...topic.labAndSimWorkflow.map((w) => `${w.step} ${w.detail}`),
          ...topic.reviewChecklist,
          '高级 专题 整改',
        ]
          .join(' ')
          .toLowerCase(),
      });
    }

    WAVE_SCENES.forEach((scene, sceneIndex) => {
      const title = scene.code + ' · ' + scene.title;
      const subtitle = scene.id === 'afe-step' ? 'ADC 采样前建立误差 · t90 与 12 位半 LSB 预算' : scene.subtitle;
      items.push({
        result: { id: 'wave:' + scene.id, kind: 'studio', badge: '原理与波形', title, subtitle, targetId: 'wave', sceneIndex },
        haystack: [title, subtitle, '原理与波形', ...scene.questions.map(q => q.gapTag),
          ...scene.presets.map(p => p.label)].join(' ').toLowerCase(),
      });
    });
    for(const [id,title,subtitle] of studioTabs){
      const extra = id==='msa' ? ' ate 选修 grr 再现性 测量系统'
        : id==='wave' ? ' 波形 示波器 瞬态 米勒 相位裕度 振铃 反射 串阻 底层推导'
        : id==='design' ? ' 不可行性证明 多方案对比 13.13 架构权衡'
        : id==='selection' ? ' 手册选型 opa376 mcp6001 温漂 失调 静态电流 iq 裕量 数据手册'
        : id==='product' ? ' 整板实战 四层板 工业控制板 bom 回流 测点 tp_sense tp_amp tp_adc 0-15v 故障盲测'
        : id==='scope' ? ' 示波器实测 csv 阶跃 波形 上升时间 t10 t90 过冲 建立时间 复测'
        : id==='board' ? ' 五态 验收 改版对比 整改 复验 drc'
        : id==='review' ? ' 设计评审 rev a rev b 成本 二供 wcca 降额 emc 否决方案 放行门禁 pvt 阻塞关闭'
        : id==='delivery' ? ' 独立项目 交付 归档 eco-01 380 客户变更 工程变更 里程碑'
        : id==='profile' ? ' 雷达图 薄弱器件 间隔复习 1 3 7 15 30 错因分析 作品档案'
        : '';
      items.push({result:{id:'studio:'+id,kind:'studio',badge:'高级硬件研发训练',title,subtitle,targetId:id},
        haystack:('高级工程师训练 高级硬件研发训练 '+title+' '+subtitle+extra).toLowerCase()});
    }
    for (const lab of LABS) {
      const guideText = lab.designGuide
        ? [
            lab.designGuide.scope,
            lab.designGuide.path,
            ...(lab.designGuide.nodeTable?.map((n) => `${n.node} ${n.signal}`) ?? []),
            ...lab.designGuide.parts.map((p) => `${p.ref} ${p.role}`),
          ].join(' ')
        : '';
      items.push({
        result: {
          id: 'lab:' + lab.id, kind: 'lab', badge: '实训 · ' + lab.phase,
          title: lab.title, subtitle: lab.task, targetId: lab.id,
        },
        haystack: ['独立工程实训', lab.title, lab.phase, lab.task, lab.keywords, guideText, ...lab.steps].join(' ').toLowerCase(),
      });
    }
    for (const d of DIFFERENTIAL) {
      const model = d.build(0);
      items.push({
        result: { id: 'lab:' + d.id, kind: 'lab', badge: '同症状排故', title: d.title, subtitle: model.symptom, targetId: d.id },
        haystack: ['同症状排故 一症多因 独立复验', d.title, model.route, model.symptom].join(' ').toLowerCase(),
      });
    }
    for (const exp of PART_EXPERIMENTS) {
      items.push({
        result: {
          id: 'lab:' + exp.id,
          kind: 'lab',
          badge: '拆改实验',
          title: exp.title,
          subtitle: `${exp.subtitle} — ${exp.path}`,
          targetId: exp.id,
        },
        haystack: [
          '逐器件拆改实验 一颗器件吃透 独立复验 拆件 改值 开路 预测',
          exp.title,
          exp.subtitle,
          exp.keywords,
          exp.scope,
          exp.path,
          ...exp.parts.map(p => `${p.ref} ${p.role}`),
        ]
          .join(' ')
          .toLowerCase(),
      });
    }
    for (const sheet of SHEET_TASKS) {
      items.push({
        result: {
          id: 'lab:' + sheet.id,
          kind: 'lab',
          badge: '手册查表',
          title: sheet.title,
          subtitle: `${sheet.subtitle} — ${sheet.brief}`,
          targetId: sheet.id,
        },
        haystack: [
          '数据手册查表 datasheet 原厂 pdf 选型 替代料',
          sheet.title,
          sheet.subtitle,
          sheet.keywords,
          sheet.brief,
          ...sheet.sources.map(s => `${s.model} ${s.revision}`),
          ...sheet.questions.map(q => `${q.skill} ${q.prompt}`),
        ]
          .join(' ')
          .toLowerCase(),
      });
    }
    for (const exam of DESIGN_EXAMS) {
      items.push({
        result: {
          id: 'lab:' + exam.id,
          kind: 'lab',
          badge: '独立设计考',
          title: exam.title,
          subtitle: `${exam.subtitle} — ${exam.requirements[0]}`,
          targetId: exam.id,
        },
        haystack: [
          '独立设计闭卷考 独立复考 换卷 连线表 选型 容差 器差 验算',
          exam.title,
          exam.subtitle,
          exam.keywords,
          ...exam.requirements,
          ...exam.devices.map(d => d.ref),
          ...exam.nodes,
        ]
          .join(' ')
          .toLowerCase(),
      });
    }
    for (const sim of SIMULATIONS) {
      items.push({
        result: { id: 'sim:' + sim.id, kind: 'simulation', badge: '交互仿真 · ' + sim.category,
          title: sim.title, subtitle: sim.summary, targetId: sim.id },
        haystack: ['交互仿真 仿真 波形 电路', sim.title, sim.category, sim.summary,
          ...sim.parameters.map(p => p.label), ...sim.formula].join(' ').toLowerCase(),
      });
    }
    for (const project of PROJECTS) {
      items.push({
        result: {
          id: `project:${project.id}`,
          kind: 'project',
          badge: `Level ${project.level} 实战`,
          title: project.title,
          subtitle: `${project.layers} — ${project.subtitle}`,
          targetId: project.id,
        },
        haystack: [
          project.title,
          project.subtitle,
          project.summary,
          project.layers,
          ...project.keyChips.map((c) => `${c.part} ${c.role}`),
          ...project.cmRules.map((r) => `${r.rule} ${r.value}`),
        ]
          .join(' ')
          .toLowerCase(),
      });
    }

    for (const fc of PROJECT_FAULT_CASES) {
      const proj = PROJECTS.find((p) => p.id === fc.projectId);
      // Intentionally index ONLY symptom/title/level (never hidden root cause) to avoid answer leak in search!
      items.push({
        result: {
          id: `fault:${fc.id}`,
          kind: 'fault-case',
          badge: `未知故障 · ${fc.code}`,
          title: fc.title,
          subtitle: `Level ${proj?.level ?? ''} 模拟排故 — ${fc.symptom}`,
          targetId: fc.projectId,
        },
        haystack: [
          '未知故障 排故 模拟 故障训练',
          fc.code,
          fc.title,
          fc.symptom,
          fc.testCondition,
          proj ? `level ${proj.level} ${proj.title}` : '',
        ]
          .join(' ')
          .toLowerCase(),
      });
    }

    for (const c of ORCAD_CHEATS) {
      items.push({
        result: {
          id: `orcad:${c.id}`,
          kind: 'orcad',
          badge: 'OrCAD',
          title: `${c.title}（${c.shortcut}）`,
          subtitle: `${c.command} — ${c.detail}`,
          targetId: c.id,
          searchHint: c.title,
        },
        haystack: `${c.title} ${c.shortcut} ${c.command} ${c.detail} ${c.group} orcad`.toLowerCase(),
      });
    }

    for (const c of ALLEGRO_CHEATS) {
      items.push({
        result: {
          id: `allegro:${c.id}`,
          kind: 'allegro',
          badge: 'Allegro',
          title: `${c.title}（${c.shortcut}）`,
          subtitle: `${c.command} — ${c.detail}`,
          targetId: c.id,
          searchHint: c.command,
        },
        haystack: `${c.title} ${c.shortcut} ${c.command} ${c.detail} ${c.group} allegro`.toLowerCase(),
      });
    }

    for (const d of DRC_ERRORS) {
      items.push({
        result: {
          id: `drc:${d.id}`,
          kind: 'drc',
          badge: `DRC · ${d.code}`,
          title: `${d.code} — ${d.meaning}`,
          subtitle: `${d.cause}｜修复：${d.fix}`,
          targetId: d.id,
          searchHint: d.code,
        },
        haystack: `${d.code} ${d.source} ${d.meaning} ${d.cause} ${d.fix} drc`.toLowerCase(),
      });
    }

    for (const s of COMPONENT_SELECTION_GUIDES) {
      items.push({
        result: {
          id: `selection:${s.id}`,
          kind: 'selection',
          badge: `器件选型 · ${s.badge}`,
          title: s.title,
          subtitle: `${s.group} — ${s.decisionRule}`,
          targetId: s.id,
          searchHint: s.badge,
        },
        haystack: [
          s.title,
          s.badge,
          s.group,
          s.decisionRule,
          ...s.keySpecs.map((k) => `${k.param} ${k.deratingFloor} ${k.whyMatters}`),
          ...s.goldenParts.map((p) => `${p.scenario} ${p.partNumber} ${p.pkg} ${p.keyVal}`),
          ...s.selectionSteps,
          ...s.traps,
          s.benchVerify,
          '器件选型 选型 bom 降额 料号',
        ]
          .join(' ')
          .toLowerCase(),
      });
    }

    for (const b of BRINGUP_GUIDES) {
      items.push({
        result: {
          id: `bringup:${b.id}`,
          kind: 'bringup',
          badge: `Bring-up · ${b.badge}`,
          title: b.title,
          subtitle: `${b.group} — ${b.whenToUse}`,
          targetId: b.id,
          searchHint: b.badge,
        },
        haystack: [
          b.title,
          b.badge,
          b.group,
          b.whenToUse,
          ...b.plainDecode,
          b.codeTitle,
          b.code,
          b.benchCheck,
          b.hwVsSw.hwSide,
          b.hwVsSw.swSide,
          'bringup 嵌入式 测板',
        ]
          .join(' ')
          .toLowerCase(),
      });
    }

    for (const q of QUIZ_QUESTIONS) {
      items.push({
        result: {
          id: `quiz:${q.id}`,
          kind: 'quiz',
          badge: `题库 · ${q.tag}`,
          title: q.question,
          subtitle: q.explanation,
          targetId: q.id,
        },
        haystack: `${q.tag} ${q.question} ${q.options.join(' ')} ${q.explanation}`.toLowerCase(),
      });
    }

    const automationEntries = [
      {
        id: 'auto-auditor',
        badge: '自动化 · 网表审图',
        title: 'OrCAD 物理网表自动防呆审图器（14 类规则与检查范围）',
        subtitle: '本地解析 pstchip/pstxprt/pstxnet：自动拦截耐压降额不足、跨隔离域短接、RS485/CAN 缺120Ω、自举电容接地与 ALG0036',
        kw: 'orcad 网表 自动审图 pstxnet pstxprt pstchip vcap 自举 fb 分压 i2c alg0036 晶振 xtal nrst 复位 耐压 降额 隔离 rs485 can 120 硬件自动化',
      },
      {
        id: 'auto-diff',
        badge: '自动化 · 改版 Diff',
        title: 'OrCAD Rev A / B 改版网表与 BOM 一键 Diff 对比（防手抖改坏老电路）',
        subtitle: '对比新旧两版 pst*.dat，秒级列出新增/删除/改值器件与引脚连接变动网络',
        kw: 'diff 对比 改版 rev bom 网表 差异 kibot 硬件自动化',
      },
      {
        id: 'auto-solver',
        badge: '自动化 · E96 求解',
        title: 'E96 反馈分压电阻自动约束求解器（atopile 思路）',
        subtitle: '输入目标 Vout、芯片 V_FB 与静态分压电流窗口，自动遍历 1% E96 标准电阻库输出最优组合',
        kw: 'atopile e96 分压 自动选阻 求解器 vfb buck ldo 硬件自动化',
      },
      {
        id: 'auto-scripts',
        badge: '自动化 · Tcl/SKILL/SCPI',
        title: 'OrCAD Tcl 封装清洗 · Allegro SKILL 四零门禁 · ATE SCPI 上电模拟',
        subtitle: '一键定制下载 .tcl（防 ALG0036）、.il（prefab_check 四零终检）与 .py（离线预演电源指令、串口标志与电源轨判读）',
        kw: 'orcad tcl allegro skill 脚本 批处理 四零 prefab_check hilite_pwr scpi pyvisa openhtf ate 程控电源 硬件自动化',
      },
    ];
    for (const a of automationEntries) {
      items.push({
        result: {
          id: `automation:${a.id}`,
          kind: 'automation',
          badge: a.badge,
          title: a.title,
          subtitle: a.subtitle,
          targetId: a.id,
        },
        haystack: `${a.title} ${a.subtitle} ${a.kw}`.toLowerCase(),
      });
    }

    return items;
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      // Show curated quick-start suggestions
      return [
        ...allItems.filter((item) => item.result.kind === 'lesson').slice(0, 3),
        ...allItems.filter((item) => item.result.kind === 'circuit').slice(0, 3),
        ...allItems.filter((item) => item.result.kind === 'project'),
      ].map((item) => item.result);
    }

    const tokens = q.split(/\s+/).filter(Boolean);
    const rankItem = (item: { result: SearchResult; haystack: string }) => {
      const titleLower = item.result.title.toLowerCase();
      const badgeLower = item.result.badge.toLowerCase();
      let score = 0;
      if (titleLower.includes(q) || badgeLower.includes(q)) score += 6;
      for (const tok of tokens) {
        if (titleLower.includes(tok)) score += 3;
        else if (badgeLower.includes(tok)) score += 2;
      }
      return score;
    };
    return allItems
      .filter((item) => tokens.every((token) => item.haystack.includes(token)))
      .sort((a, b) => rankItem(b) - rankItem(a))
      .slice(0, 28)
      .map((item) => item.result);
  }, [allItems, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const handleSelect = (item: SearchResult) => {
    switch (item.kind) {
      case 'lesson':
        onOpenLesson(item.targetId);
        break;
      case 'circuit':
        onOpenCircuitBlock(item.targetId as CircuitBlockId);
        break;
      case 'composite':
        onOpenCompositeCircuit?.(item.targetId as CompositeCircuitId);
        break;
      case 'senior':
        onOpenSeniorTopic?.(item.targetId as SeniorTopicId);
        break;
      case 'studio':
        onOpenStudio?.(item.targetId, item.sceneIndex);
        break;
      case 'lab':
        onOpenLab?.(item.targetId);
        break;
      case 'simulation':
        onOpenSimulation?.(item.targetId);
        break;
      case 'project':
        onOpenProject(item.targetId);
        break;
      case 'fault-case':
        onOpenProject(item.targetId, 'practice');
        break;
      case 'selection':
        onOpenCheatsheet('selection', item.searchHint ?? query);
        break;
      case 'orcad':
        onOpenCheatsheet('orcad', item.searchHint ?? query);
        break;
      case 'allegro':
        onOpenCheatsheet('allegro', item.searchHint ?? query);
        break;
      case 'drc':
        onOpenCheatsheet('drc', item.searchHint ?? query);
        break;
      case 'bringup':
        onOpenCheatsheet('bringup', item.searchHint ?? query);
        break;
      case 'automation': {
        const targetTab =
          item.targetId === 'auto-diff'
            ? 'diff'
            : item.targetId === 'auto-solver'
              ? 'solver'
              : item.targetId === 'auto-scripts'
                ? 'scripts'
                : 'auditor';
        onOpenAutomation?.(targetTab);
        break;
      }
      case 'quiz':
        onOpenQuizQuestion(item.targetId);
        break;
    }
    onClose();
  };

  if (!open) return null;

  const renderIcon = (kind: SearchResult['kind']) => {
    switch (kind) {
      case 'lesson':
        return <BookOpen size={15} className="text-accent" />;
      case 'circuit':
        return <CircuitBoard size={15} className="text-green" />;
      case 'composite':
        return <Layers size={15} className="text-amber" />;
      case 'senior':
        return <Award size={15} className="text-amber" />;
      case 'simulation':
      case 'fault-case':
        return <Activity size={15} className="text-accent" />;
      case 'studio':
      case 'lab':
      case 'project':
        return <Layers size={15} className="text-green" />;
      case 'selection':
        return <SlidersHorizontal size={15} className="text-accent" />;
      case 'drc':
        return <AlertTriangle size={15} className="text-amber" />;
      case 'bringup':
        return <Cpu size={15} className="text-green" />;
      case 'automation':
        return <ShieldAlert size={15} className="text-accent" />;
      case 'quiz':
        return <GraduationCap size={15} className="text-accent" />;
      default:
        return <Terminal size={15} className="text-muted" />;
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="全局搜索"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-dialog">
        <div className="modal-search-header">
          <Search size={18} className="text-accent" />
          <input
            ref={inputRef}
            type="text"
            className="modal-search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索课程、PE/DCL、DPS、PMU、Buck仿真、未知故障、ALG0036、LTM4657…"
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIndex((prev) => (filtered.length > 0 ? (prev + 1) % filtered.length : 0));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIndex((prev) =>
                  filtered.length > 0 ? (prev - 1 + filtered.length) % filtered.length : 0
                );
              } else if (e.key === 'Enter' && filtered[activeIndex]) {
                e.preventDefault();
                handleSelect(filtered[activeIndex]);
              } else if (e.key === 'Escape') {
                onClose();
              }
            }}
          />
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label="关闭搜索">
            <X size={16} />
          </button>
        </div>

        <div className="modal-search-results">
          {filtered.length === 0 ? (
            <div style={{ padding: '28px 16px', textAlign: 'center', color: 'var(--muted)' }}>
              未找到与 “{query}” 匹配的内容，建议尝试更短的关键词（如 BGA、DRC、差分、光耦）。
            </div>
          ) : (
            filtered.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                className={`search-result-item ${idx === activeIndex ? 'active' : ''}`}
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => handleSelect(item)}
              >
                <div className="flex-row" style={{ alignItems: 'flex-start', minWidth: 0, flex: 1 }}>
                  <span style={{ marginTop: '2px', flexShrink: 0 }}>{renderIcon(item.kind)}</span>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div
                      style={{
                        fontWeight: 600,
                        fontSize: '13.5px',
                        color: 'var(--text)',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {item.title}
                    </div>
                    <div
                      style={{
                        fontSize: '12px',
                        color: 'var(--muted)',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        marginTop: '2px',
                      }}
                    >
                      {item.subtitle}
                    </div>
                  </div>
                </div>
                <span className="badge badge-accent">{item.badge}</span>
              </button>
            ))
          )}
        </div>

        <div
          className="flex-between"
          style={{
            padding: '10px 16px',
            borderTop: '1px solid var(--border)',
            fontSize: '11.5px',
            color: 'var(--muted)',
          }}
        >
          <span>
            共检索 {LESSONS.length} 节课程 · {CIRCUIT_BLOCKS.length} 套核心电路 · {SIMULATIONS.length} 套仿真 · {LABS.length + DIFFERENTIAL.length + PART_EXPERIMENTS.length + SHEET_TASKS.length + DESIGN_EXAMS.length} 项实训 · {PROJECT_FAULT_CASES.length} 例排故 · {QUIZ_QUESTIONS.length} 道工程题
          </span>
          <span className="flex-row" style={{ gap: '6px' }}>
            <span className="kbd">↑↓</span>
            <span className="kbd">Enter</span>
            <span className="kbd">Esc</span>
          </span>
        </div>
      </div>
    </div>
  );
};
