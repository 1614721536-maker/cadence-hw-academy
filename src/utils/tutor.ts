import type {
  CheatCategory,
  CircuitBlockId,
  CompositeCircuitId,
  NavSection,
  SeniorTopicId,
} from '../types';
import { LESSONS, STAGES } from '../data/curriculum';
import { CIRCUIT_BLOCKS } from '../data/circuitBlocks';
import { COMPOSITE_CIRCUITS } from '../data/compositeCircuits';
import { COMPOSITE_DESIGN_GUIDES } from '../data/compositeDesignGuides';
import { SENIOR_TOPICS } from '../data/seniorTopics';
import { labById } from '../data/engineeringLabs';
import { PROJECTS } from '../data/projects';
import { ALLEGRO_CHEATS, DRC_ERRORS, ORCAD_CHEATS } from '../data/cheatsheet';
import { BRINGUP_GUIDES } from '../data/bringup';
import { COMPONENT_SELECTION_GUIDES } from '../data/componentSelection';
import { QUIZ_QUESTIONS } from '../data/quiz';

export type TutorProvider = 'offline' | 'gemini' | 'openai-compat';
export type TutorDepth = 'practical' | 'deep';

export interface TutorConfig {
  provider: TutorProvider;
  apiKey: string;
  baseUrl: string;
  model: string;
  depth?: TutorDepth;
}

export interface TutorMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  sourceLabel?: string;
  createdAt: string;
}

export interface StudyContext {
  section: NavSection;
  labId?: string;
  lessonId: string;
  circuitBlockId: CircuitBlockId | null;
  compositeCircuitId?: CompositeCircuitId;
  seniorTopicId?: SeniorTopicId;
  projectId: string;
  quizQuestionId?: string | null;
  cheatsheetTab?: CheatCategory;
}

export interface ResolvedStudyContext {
  title: string;
  badge: string;
  summaryText: string;
  quickPrompts: string[];
}

/** Stored separately from UserProgress so exported JSON backups NEVER leak API keys */
export const TUTOR_CONFIG_KEY = 'cadence-hw-academy:tutor-config:v1';

export const DEFAULT_TUTOR_CONFIG: TutorConfig = {
  provider: 'offline',
  apiKey: '',
  baseUrl: 'https://api.siliconflow.cn/v1',
  model: 'Qwen/Qwen2.5-7B-Instruct',
  depth: 'practical',
};

export const AI_PROVIDER_PRESETS: {
  id: string;
  shortLabel: string;
  label: string;
  provider: TutorProvider;
  baseUrl: string;
  model: string;
  hint: string;
}[] = [
  {
    id: 'siliconflow-free',
    shortLabel: '硅基流动(免费)',
    label: '硅基流动免费模型（国内直连首选）',
    provider: 'openai-compat',
    baseUrl: 'https://api.siliconflow.cn/v1',
    model: 'Qwen/Qwen2.5-7B-Instruct',
    hint: '推荐！国内免代理直连 + 支持 iPad 浏览器跨域（CORS）。去 cloud.siliconflow.cn 注册后创建 API Key（sk-...），该模型常年免费或用赠送额度即可调用。',
  },
  {
    id: 'siliconflow-ds',
    shortLabel: '硅基DeepSeek',
    label: '硅基流动 DeepSeek-V3（国内直连）',
    provider: 'openai-compat',
    baseUrl: 'https://api.siliconflow.cn/v1',
    model: 'deepseek-ai/DeepSeek-V3',
    hint: '推荐！通过硅基流动调用满血版 DeepSeek-V3，国内直连且原生支持浏览器跨域，可用新注册赠送余额直接体验。',
  },
  {
    id: 'gemini',
    shortLabel: 'Gemini(免费)',
    label: 'Google Gemini（官方免费层 · 需代理）',
    provider: 'gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    model: 'gemini-flash-latest',
    hint: 'Google AI Studio（aistudio.google.com/apikey）免费领 Key（AIza...），原生支持浏览器直连；需开美/日/新等非香港节点代理。',
  },
  {
    id: 'deepseek',
    shortLabel: 'DeepSeek官方',
    label: 'DeepSeek 官方（OpenAI 兼容）',
    provider: 'openai-compat',
    baseUrl: 'https://api.deepseek.com/v1',
    model: 'deepseek-chat',
    hint: 'DeepSeek 官方需先少量充值；注意：若在 Safari 纯网页遇到浏览器 CORS 跨域拦截，建议直接改用上面的「硅基DeepSeek」预设。',
  },
  {
    id: 'qwen',
    shortLabel: '阿里云百炼',
    label: '通义千问 DashScope（OpenAI 兼容）',
    provider: 'openai-compat',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    model: 'qwen-plus',
    hint: '阿里云百炼新人送免费额度；若纯网页浏览器遇到 CORS 跨域拦截，建议改用上面的「硅基流动」预设。',
  },
  {
    id: 'openai',
    shortLabel: '自定义中转',
    label: 'OpenAI / 自定义兼容中转',
    provider: 'openai-compat',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
    hint: '可自由修改 Base URL 和 Model 为任意支持浏览器 CORS 的 OpenAI 兼容地址。',
  },
];

export function loadTutorConfig(): TutorConfig {
  try {
    const raw = globalThis.localStorage?.getItem(TUTOR_CONFIG_KEY);
    if (!raw) return { ...DEFAULT_TUTOR_CONFIG };
    const parsed = JSON.parse(raw) as Partial<TutorConfig>;
    const provider: TutorProvider =
      parsed.provider === 'gemini' || parsed.provider === 'openai-compat'
        ? parsed.provider
        : 'offline';
    return {
      provider,
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : '',
      baseUrl:
        typeof parsed.baseUrl === 'string' && parsed.baseUrl.trim()
          ? parsed.baseUrl.trim()
          : DEFAULT_TUTOR_CONFIG.baseUrl,
      model:
        typeof parsed.model === 'string' && parsed.model.trim()
          ? parsed.model.trim()
          : provider === 'gemini'
            ? 'gemini-flash-latest'
            : DEFAULT_TUTOR_CONFIG.model,
      depth: parsed.depth === 'deep' ? 'deep' : 'practical',
    };
  } catch {
    return { ...DEFAULT_TUTOR_CONFIG };
  }
}

export function saveTutorConfig(cfg: TutorConfig): void {
  try {
    globalThis.localStorage?.setItem(TUTOR_CONFIG_KEY, JSON.stringify(cfg));
  } catch {
    // Ignore private mode / quota errors
  }
}

export function resolveStudyContext(ctx: StudyContext): ResolvedStudyContext {
  if (ctx.section === 'senior') {
    const topic =
      (ctx.seniorTopicId ? SENIOR_TOPICS.find((t) => t.id === ctx.seniorTopicId) : null) ??
      SENIOR_TOPICS[0];
    const summaryLines = [
      `【当前高级专题】${topic.code} ${topic.title}（${topic.domain} / ${topic.levelTag}）`,
      `【专题概要】${topic.summary}`,
      `【为什么是高级工程师分水岭】${topic.whySeniorMatters}`,
      `【核心定量公式与红线】${topic.coreEquations.map((e) => `${e.name}: ${e.expr}（红线：${e.threshold}；含义：${e.meaning}）`).join('；')}`,
      `【核心底层机理】${topic.deepSections.map((s) => `${s.title}：${s.principle}｜常见误区：${s.trap}`).join('；')}`,
      `【工程决策矩阵】${topic.decisionMatrix.title}：${topic.decisionMatrix.rows.map((r) => r.join(' | ')).join('；')}`,
      `【实测与仿真 SOP】${topic.labAndSimWorkflow.map((w) => `${w.step}：${w.detail}`).join('；')}`,
      `【量产签字自查清单】${topic.reviewChecklist.join('；')}`,
    ];
    return {
      title: `${topic.code} · ${topic.domain}`,
      badge: '高级专题 · 架构与整改',
      summaryText: summaryLines.join('\n'),
      quickPrompts: [
        '从物理本质透彻拆解本专题最核心的机理与因果链',
        '这些核心公式和工程红线在实际审图与调试中怎么落地？',
        '在实验室或仿真里按什么 SOP 一步步定位与验证本专题？',
        '本专题最容易踩雷的 3 个量产签字审查项是什么？',
      ],
    };
  }

  if (ctx.section === 'composite') {
    const comp =
      (ctx.compositeCircuitId
        ? COMPOSITE_CIRCUITS.find((c) => c.id === ctx.compositeCircuitId)
        : null) ?? COMPOSITE_CIRCUITS[0];
    const guide = COMPOSITE_DESIGN_GUIDES[comp.id];
    const summaryLines = [
      `【当前进阶整图】${comp.code} ${comp.title}（${comp.domain} / ${comp.sheetName}）`,
      `【独立设计目标】${guide.designGoal}`,
      `【子模块组成】${comp.subBlocks.map((b) => `${b.tag} ${b.title}（${b.refdes.join(', ')}）：${b.role}`).join('；')}`,
      `【架构取舍要点】${guide.architectureWhy.map((a) => `${a.naiveIdea} -> 不可行原因：${a.whyItFails}`).join('；')}`,
      `【核心器件清单】${guide.componentMatrix.map((p) => `${p.refDes}(${p.name})：${p.whyHere} | 删掉后果：${p.ifRemoved}`).join('；')}`,
      `【交界处隐藏坑】${comp.interfaceTraps.map((t) => `${t.boundary}[${t.glueParts}]：${t.ifIgnored}`).join('；')}`,
      `【从零设计步骤】${guide.designFromScratch.map((s) => `${s.stepTitle}（约束：${s.keyConstraint}）`).join('；')}`,
    ];
    return {
      title: `${comp.code} · ${comp.domain}`,
      badge: '进阶整图 · 独立设计',
      summaryText: summaryLines.join('\n'),
      quickPrompts: [
        '透彻拆解这张整图各模块之间的联锁与信号因果链',
        '如果我从空白 OrCAD 原理图独立画这张图，最先定哪 3 个关键参数？',
        '这套架构为什么不能画得更简单？省掉关键模块会怎么翻车？',
        '模块交界处最容易踩坑的胶水器件是哪几颗？',
      ],
    };
  }

  if (ctx.section === 'circuits') {
    const block =
      (ctx.circuitBlockId ? CIRCUIT_BLOCKS.find((b) => b.id === ctx.circuitBlockId) : null) ??
      CIRCUIT_BLOCKS[0];
    const beg = block.beginnerGuide;
    const summaryLines = [
      `【当前核心电路】${block.title}（${block.category} / ${block.difficulty}）`,
      `【电路定位】${block.summary}`,
      `【核心器件清单】${block.keyParts.map((p) => `${p.part}（典型值 ${p.value}）：${p.role}`).join('；')}`,
      `【工程工作原理】\n${block.howItWorks.map((s, i) => `${i + 1}. ${s}`).join('\n')}`,
      beg ? `【核心作用与直觉】${beg.plainRole}（参考直觉：${beg.analogy}）` : '',
      `【关键计算公式与算例】${block.formulas.map((f) => `${f.name}: ${f.expr}（算例：${f.example}）`).join('；')}`,
      `【删件/画错后果】${block.ifWrong.join('；')}`,
      `【工程设计规范】${block.designSpecs.join('；')}`,
      `【OrCAD / PCB 提示】${block.orcadTip}`,
    ].filter(Boolean);

    return {
      title: block.title,
      badge: `电路 · ${block.category}`,
      summaryText: summaryLines.join('\n'),
      quickPrompts: [
        '透彻拆解这套电路的完整工作原理与因果链条',
        '每个器件为什么放这？逐个讲作用和删掉的后果',
        '电路导通/截止或状态切换的本质触发条件是什么？',
        '拿到实板，万用表测哪几个关键点判断好坏？',
      ],
    };
  }

  if (ctx.section === 'curriculum') {
    const lesson = LESSONS.find((l) => l.id === ctx.lessonId) ?? LESSONS[0];
    const stage = STAGES.find((s) => s.id === lesson.stageId);
    const summaryLines = [
      `【当前课程】${lesson.code} ${lesson.title}（${stage?.title ?? ''}）`,
      `【课程简介】${lesson.summary}`,
      `【学习目标】${lesson.objectives.join('；')}`,
      `【核心概念】\n${lesson.concepts.map((c) => `• ${c.title}：${c.body}`).join('\n')}`,
      `【Cadence 实操步骤】${lesson.cadenceSteps.map((s) => `${s.menuPath}: ${s.detail}`).join('；')}`,
      `【工程常见踩坑】${lesson.pitfalls.join('；')}`,
      `【课后实战任务】${lesson.practiceTask}`,
    ];
    return {
      title: `${lesson.code} ${lesson.title}`,
      badge: `课程 · S${stage?.number ?? 0}`,
      summaryText: summaryLines.join('\n'),
      quickPrompts: [
        '透彻讲清这节最底层的物理机制与工作原理',
        '这些电路结构为什么必须这么设计？删掉关键器件会怎样？',
        '新手画板最容易踩的坑和排查思路',
        '在 Cadence 里具体怎么一步步操作？',
      ],
    };
  }

  if (ctx.section === 'labs') {
    const lab = labById(ctx.labId);
    return { title: lab.title, badge: '工程实训 · ' + lab.phase,
      summaryText: [lab.task, lab.headers.join(' / '), ...lab.rows.map(r => r.join(' / ')), ...lab.steps, lab.handoff].join('\n'),
      quickPrompts: ['第一步怎么做？', '检查时容易漏掉什么？', '我该交付哪些证据？'],
    };
  }
  if (ctx.section === 'projects') {
    const project = PROJECTS.find((p) => p.id === ctx.projectId) ?? PROJECTS[0];
    const debugChecks = project.checklist.filter((c) => c.phase === '上电Debug').map((c) => c.text);
    const summaryLines = [
      `【当前实战项目】Level ${project.level}：${project.title}`,
      `【项目简介】${project.summary}`,
      `【原理图分块】${project.schematicBlocks
        .map((b) => `${b.title}（作用：${b.role}；易错：${b.beginnerTrap}）`)
        .join('；')}`,
      `【关键布板规则】${project.cmRules.map((r) => `${r.rule}=${r.value}`).join('；')}`,
      debugChecks.length > 0 ? `【上电排错清单】${debugChecks.join('；')}` : '',
    ].filter(Boolean);
    return {
      title: `Level ${project.level} · ${project.title}`,
      badge: `实战工坊`,
      summaryText: summaryLines.join('\n'),
      quickPrompts: [
        '按信号与电源流拆解原理图设计思路',
        '最容易画错导致烧板的地方有哪些？',
        '关键布线规则和回流路径怎么控制？',
        '回板后怎么用万用表安全上电排错？',
      ],
    };
  }

  if (ctx.section === 'quiz') {
    const q =
      (ctx.quizQuestionId ? QUIZ_QUESTIONS.find((item) => item.id === ctx.quizQuestionId) : null) ??
      QUIZ_QUESTIONS[0];
    const optLabels = ['A', 'B', 'C', 'D'];
    const summaryLines = [
      `【当前自测题】${q.tag}`,
      `【题干】${q.question}`,
      `【选项】${q.options.map((o, i) => `${optLabels[i]}. ${o}`).join('；')}`,
      `【正确答案】${optLabels[q.answerIndex]}. ${q.options[q.answerIndex]}`,
      `【官方解析】${q.explanation}`,
    ];
    return {
      title: q.question,
      badge: `自测题 · ${q.tag}`,
      summaryText: summaryLines.join('\n'),
      quickPrompts: [
        '从底层电路原理透彻讲清这道题为什么选这个答案',
        '另外 3 个错误选项分别违背了什么电路规律？',
        '实际画板和修板时怎么应用这条原理？',
        '类似场景怎么用万用表快速定位故障？',
      ],
    };
  }

  if (ctx.section === 'automation') {
    return {
      title: '硬件自动化工坊（14 规则审图 · 改版 Diff · E96 选阻 · Tcl/SKILL/SCPI）',
      badge: '硬件自动化',
      summaryText: [
        '【当前模块】硬件自动化工坊（100% 浏览器本地执行）',
        '1. OrCAD 网表自动审图器：解析 pstchip.dat / pstxprt.dat / pstxnet.dat，内置 14 类防呆规则（R01 非法封装防 ALG0036、R02 单端死网、R03 VCAP 误接电源或漏电容、R04 I2C 漏上拉或阻值越界、R05 电源轨漏去耦电容、R06 Glasgow ATE 自动方向电平转换自激预警、R07 Glasgow 无防倒灌 LDO 直连外部端口预警、R08 Libre Solar 半桥自举电容 BOOT-SW 漏接或误接地、R09 atopile 约束反解 FB 分压比与电源轨电压不匹配、R10 无源晶振漏接对地负载电容、R11 NRST/RESET_N 复位网缺少上拉与滤波电容、R12 电源轨电容耐压超标/降额不足、R13 非隔离器件误短接原边地与隔离地 GND_ISO、R14 RS485/CAN 工业差分总线缺少 120Ω 终端电阻）。',
        '2. Rev A / B 改版网表一键 Diff：对比改版前后两套 pst*.dat，秒列增删改器件与网络引脚变化，防手抖改坏老功能。',
        '3. E96 反馈分压约束求解器与 OrCAD Tcl / Allegro SKILL / ATE SCPI 脚本生成器。默认仅离线模拟，不能据此判定实板通过，缺少测量数据时须标为未测。',
      ].join('\n'),
      quickPrompts: [
        '为什么 24V 电源轨上的 MLCC 电容不能只选 25V 耐压？必须选 50V 吗？',
        '跨隔离域 GND 与 GND_ISO 之间能接 0Ω 电阻或普通电容吗？',
        '为什么 RS485 / CAN 总线末端必须并一颗 120Ω 终端电阻？',
        '怎么在 OrCAD 里导出 pstchip / pstxprt / pstxnet 三件套来自动审图或做改版 Diff？',
      ],
    };
  }

  if (ctx.section === 'cheatsheet' && ctx.cheatsheetTab === 'selection') {
    const summaryLines = [
      '【当前模块】硬件工程师器件选型实战手册（10 大核心品类：电阻/电容/电感磁珠/二极管/MOS与三极管/电源IC/运放与比较器/防护TVS/接口隔离/晶振接插件）',
      ...COMPONENT_SELECTION_GUIDES.map(
        (g) =>
          `• ${g.title}：${g.decisionRule}｜黄金料号：${g.goldenParts.map((p) => p.partNumber).join(' / ')}`
      ),
    ];
    return {
      title: '器件选型实战手册（10 大品类 BOM 降额与黄金料号）',
      badge: '速查 · 器件选型',
      summaryText: summaryLines.join('\n'),
      quickPrompts: [
        '24V 电源轨上的贴片电容应该选多少耐压、什么材质？为什么不能用 0402 X5R？',
        '3.3V 单片机直驱 MOSFET 为什么不能只看 Vgs(th)？推荐哪颗现货料号？',
        'Buck 功率电感的 Isat 和 Irms 分别怎么算？磁珠为什么会直流饱和？',
        '给 24V 工业口选 TVS 和后级 Buck 芯片时，V_RWM 和 V_C 怎么配合防烧板？',
      ],
    };
  }

  if (ctx.section === 'cheatsheet' && ctx.cheatsheetTab === 'bringup') {
    const summaryLines = [
      '【当前模块】硬件工程师最小嵌入式 Bring-up 自测速查（10 套核心测板卡）',
      ...BRINGUP_GUIDES.map(
        (g) =>
          `• ${g.title}（${g.badge}）：${g.whenToUse}｜实板验证：${g.benchCheck}｜硬件锅：${g.hwVsSw.hwSide}｜软件锅：${g.hwVsSw.swSide}`
      ),
    ];
    return {
      title: '嵌入式 Bring-up 最小自测速查（10 套）',
      badge: '速查 · Bring-up',
      summaryText: summaryLines.join('\n'),
      quickPrompts: [
        'C 语言里的 |=、&=~、1<<n 和 volatile 到底对应什么硬件动作？',
        'I2C 7位地址为什么必须左移 1 位？示波器怎么看 ACK/NACK？',
        'ST-Link 连不上目标板，万用表按什么顺序排查？',
        '板子串口收乱码或继电器一开就复位，怎么用示波器定界谁的锅？',
      ],
    };
  }

  return {
    title: 'Cadence 硬件学习平台全站知识',
    badge: '全局问答',
    summaryText:
      '用户正在浏览 Cadence 硬件工程师学习平台（包含阶段 0-6 共 30 节课程、50 套核心电路、12 套进阶整图与设计、6 篇高级专题与整改、10 大品类器件选型、4 级实战项目、68 条速查/DRC 与 6 合 1 计算器）。',
    quickPrompts: [
      '从原理透彻对比 LDO 和 Buck 降压的选型边界',
      '为什么 I2C 必须接上拉电阻？阻值过大/过小会怎样？',
      'ALG0036 网表报错怎么一步步排查？',
      '新板首次上电怎么用万用表防烧板？',
    ],
  };
}

/**
 * Clean raw Markdown / LaTeX noise from LLM outputs so iPad chat bubbles stay crisp and readable.
 */
export function cleanTutorReplyText(raw: string): string {
  return raw
    // Unwrap fenced code blocks while preserving content
    .replace(/```[a-zA-Z0-9_-]*\n?([\s\S]*?)```/g, '$1')
    // Remove horizontal rules
    .replace(/^\s*([-*_]){3,}\s*$/gm, '')
    // Strip Markdown heading markers (### Title -> Title)
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    // Convert simple LaTeX fractions \frac{a}{b} -> a / b
    .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '$1 / $2')
    // Replace common LaTeX operators & Greek letters
    .replace(/\\times/g, '×')
    .replace(/\\cdot/g, '·')
    .replace(/\\div/g, '÷')
    .replace(/\\approx/g, '≈')
    .replace(/\\leq?/g, '≤')
    .replace(/\\geq?/g, '≥')
    .replace(/\\pm/g, '±')
    .replace(/\\Omega/g, 'Ω')
    .replace(/\\mu/g, 'μ')
    .replace(/\\beta/g, 'β')
    .replace(/\\Delta/g, 'Δ')
    .replace(/\\(?:right)?arrow|\\to\b/g, '→')
    .replace(/\\text\{([^{}]+)\}/g, '$1')
    // Simplify _{sub} and ^{sup}
    .replace(/_\{([^{}]+)\}/g, '$1')
    .replace(/\^\{([^{}]+)\}/g, '^$1')
    // Strip math delimiters $$, $, \(, \), \[, \]
    .replace(/\$\$/g, '')
    .replace(/\$/g, '')
    .replace(/\\[()[\]]/g, '')
    // Strip Markdown bold / italic / inline code markers
    .replace(/\*\*([^*\n]+)\*\*/g, '$1')
    .replace(/__([^_\n]+)__/g, '$1')
    .replace(/`([^`\n]+)`/g, '$1')
    // Normalize markdown list markers (- or *) to neat bullets
    .replace(/^\s*[-*]\s+/gm, '• ')
    // Collapse excess blank lines
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Pure offline knowledge-base assistant: works 100% locally with ZERO API key or network.
 */
export function answerOfflineQuestion(question: string, ctx: StudyContext): string {
  return answerOfflineQuestionRaw(question, ctx)
    .replace(/\*\*([^*\n]+)\*\*/g, '$1')
    .replace(/`([^`\n]+)`/g, '$1');
}

function answerOfflineQuestionRaw(question: string, ctx: StudyContext): string {
  const q = question.trim();
  const qLower = q.toLowerCase();

  if (ctx.section === 'labs') {
    const lab = labById(ctx.labId);
    if (/交付|证据|记录/.test(q)) return lab.handoff + '\n追加任务 · ' + lab.challenge;
    if (/漏掉|易错|提示/.test(q)) return lab.checks.map(c => c.hint).join('\n');
    return [lab.title, ...lab.steps, '先写下你的依据，再用“核对答案”检查计算和判断。'].join('\n');
  }

  // 0. High-frequency beginner comparison & roadmap questions
  if (/ldo/i.test(q) && /buck|dcdc|dc-dc|开关电源/i.test(q)) {
    return [
      '📌 一句话分清：小压差小电流用 LDO，大压差大电流用 Buck。',
      '🔍 选型直觉：\n1. LDO（线性降压）：比如 5V 降 3.3V、电流 ≤300mA。好处是电路超简单、电源干净；缺点是降掉的电压全变热量，电流一大就烫手。\n2. Buck（开关降压）：比如 24V/12V 降 5V 或电流 >500mA。好处是省电不发烫（效率约 90%）；缺点是外围多了电感和二极管，画板要讲究走线。',
      '💡 就记这一句：先用 Buck 把高压高效降到 5V，再用 LDO 降到干净的 3.3V 给单片机，这就是最经典的工业板黄金搭档。',
    ].join('\n\n');
  }

  if (/零基础|怎么学|路线|合格.*硬件工程师|学习顺序/.test(q)) {
    return [
      '📌 一句话路线：夯实底层原理 → 吃透单模块 → 打通联合整图 → 独立画板与实战 Debug。',
      '🔍 按这 6 步走最不迷路：\n1. 先看「系统课程」阶段 0（6 节）：吃透阻容感、MOSFET、电源树、MCU 最小系统与 5 大接口。\n2. 再看「核心电路」标「基础必备」的 50 套单元电路，开着「电流路径精讲」掌握每个器件的作用与删件后果。\n3. 进入「进阶整图与设计」板块（12 套），按「拆图取舍 → 全工况逐器件 → 从零独立设计 → 交界坑自检」打通多模块联锁。\n4. 去「4 级实战工坊」从 Level 0（热身小板）亲手在 OrCAD/Allegro 画出并打样你的第一块真板。\n5. 同步顺着阶段 1-6 掌握建库、高速布线、DFM 审图（14 规则自动审图器）与上电排障。\n6. 独立画板后攻克「高级专题与整改」（6 篇）：Bode 环路稳定性、超高速 SI、PDN 与热设计、EMC 暗室整改、ESD/EFT/Surge 与 WCCA/8D 量产签字。',
      '💡 就记这一句：别等把所有书背完再画板，先照着 Level 0 画出第一块小板，进步最快！',
    ].join('\n\n');
  }

  // Known technical terms used for both cross-topic detection and global retrieval
  const knownTerms = [
    'ldo', 'buck-boost', 'buck', 'boost', 'pmos', 'nmos', 'mos', 'bjt', '三极管', '运放',
    '虚短', '虚断', '恒流', '比较器', '迟滞', 'tl431', 'adc', 'dac', 'pwm', 'i2c', 'spi',
    'qspi', 'jtag', 'swd', 'uart', 'usb-c', 'usbc', 'rs485', '485', 'can', '以太网',
    'rmii', 'phy', '光耦', '防反接', '缓启动', '反激', 'flyback', '电荷泵', '磁珠', '滤波',
    '锂电池', '热插拔', 'efuse', 'h桥', '电机', '电平转换', '去耦', '晶振', '复位', '时序',
    '端接', '阻抗', 'emc', 'emi', 'esd', 'tvs', 'gdt', 'drc', 'alg0036', 'orcap', 'bga',
    'nsmd', 'si-v300', 'tb_pg', 'led', 'uln2803', 'ltm4657', 'kelvin', 'bob-smith',
    '网表', '封装', '焊盘', '差分', '等长', '上拉', '下拉', '续流', '死区', 'datasheet',
    '开漏', '推挽', '肖特基', '稳压管', '自举', '仪表放大', '看门狗', '继电器', '共模',
    'volatile', 'st-link', 'stlink', 'cpol', 'cpha', 'cubemx', 'boot0', 'vcap',
    'bringup', 'bring-up', '位操作', '波特率', '乱码', 'hal', '测板',
    'spirito', 'soa', 'bob smith', 'rcd', 'photomos', 'sm712', 'epr', 'usb-pd',
    'cmti', 'tiw', 'wdt', 'or-ing', 'lan8720', 'tlv431', 'rhpz', '漏感', '爬电',
    '打嗝', '窗口比较器', '理想二极管', '四开关', '双向光耦', '施密特', '积分饱和',
    'bode', '波特图', '相位裕度', '增益裕度', 'fly-by', 'odt', 'ddr', 'ddr3', 'ddr4',
    'serdes', 'pdn', '目标阻抗', '反谐振', 'wcca', 'dfmea', '8d', 'eft', 'surge',
    '浪涌', 's参数', '背钻', 'backdrill', '热阻', '斜坡补偿', '近场探头',
    'write leveling', 'vtt', 'rgmii', '降额', '安规', '蒙特卡洛', '暗室', '整改',
    's21', 's11', 'tdr', 'esl', 'esr', 'srf', 'eva', 'rss', 'ψ_jt', 'θ_ja', 'θ_jc',
    'mov', 'snubber', 'hi-pot', 'clearance', 'creepage', '电气间隙', '爬电距离', '次谐波', '结温',
    '抗扰度', '退耦', '安规绝缘', 'gdt续流',
  ];
  const matchedTerms = knownTerms.filter((t) => {
    if (/^[a-z0-9_+-]+$/.test(t)) {
      const escaped = t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return new RegExp(`(?:^|[^a-z0-9_])${escaped}(?:$|[^a-z0-9_])`).test(qLower);
    }
    return qLower.includes(t);
  });

  // 0a. Check context-specific quick intents when viewing a Senior Engineering Topic
  if (ctx.section === 'senior') {
    const topic =
      (ctx.seniorTopicId ? SENIOR_TOPICS.find((t) => t.id === ctx.seniorTopicId) : null) ??
      SENIOR_TOPICS[0];
    const topicTextLower = [
      topic.code,
      topic.domain,
      topic.title,
      topic.summary,
      ...topic.coreEquations.map((e) => `${e.name} ${e.expr}`),
      ...topic.deepSections.map((s) => s.title),
    ]
      .join(' ')
      .toLowerCase();
    const asksOtherTopic =
      matchedTerms.length > 0 &&
      !matchedTerms.some((t) => topicTextLower.includes(t)) &&
      !/这(个|篇|套|里|些|专题)|本专题|当前/.test(q);

    if (!asksOtherTopic) {
      if (/公式|红线|方程|阈值|计算|定量|裕度/.test(q)) {
        return [
          `📌 【${topic.code} 核心定量公式与工程红线】`,
          ...topic.coreEquations.map(
            (e, i) => `${i + 1}. ${e.name}：${e.expr}\n   • 物理含义：${e.meaning}\n   • 硬红线：${e.threshold}`
          ),
        ].join('\n\n');
      }
      if (/矩阵|选型|对比|怎么选|取舍|方案/.test(q)) {
        return [
          `📌 【${topic.code} 决策矩阵 · ${topic.decisionMatrix.title}】`,
          `表头：${topic.decisionMatrix.headers.join(' ｜ ')}`,
          ...topic.decisionMatrix.rows.map((r, i) => `${i + 1}. ${r.join(' ｜ ')}`),
        ].join('\n\n');
      }
      if (/sop|步骤|仿真|实测|实验室|暗室|验证|排查|定位|怎么测|流程/i.test(q)) {
        return [
          `📌 【${topic.code} 实测与仿真 SOP】`,
          ...topic.labAndSimWorkflow.map((w, i) => `${i + 1}. ${w.step}\n   ${w.detail}`),
        ].join('\n\n');
      }
      if (/签字|清单|checklist|审查|踩雷|量产|门禁/i.test(q)) {
        return [
          `📌 【${topic.code} 量产签字前必查清单】`,
          ...topic.reviewChecklist.map((item, i) => `${i + 1}. ${item}`),
        ].join('\n\n');
      }
      if (/面试|追问|自检|挑战|题/.test(q)) {
        return [
          `📌 【${topic.code} 高级自检与追问】`,
          ...topic.interviewChallenges.map(
            (c, i) => `${i + 1}. 场景：${c.scenario}\n   • 提示：${c.hint}\n   • 拆解：${c.answer}`
          ),
        ].join('\n\n');
      }
      if (/本专题|这个专题|当前|原理|机理|本质|总结|分水岭|因果/.test(q)) {
        return [
          `📌 【${topic.code} · ${topic.title}】\n${topic.summary}`,
          `🎯 为什么是高级工程师分水岭：\n${topic.whySeniorMatters}`,
          `🔍 核心底层机理：\n${topic.deepSections.map((s, i) => `${i + 1}. ${s.title}：${s.principle}`).join('\n')}`,
        ].join('\n\n');
      }
    }
  }

  // 0. Check context-specific quick intents when viewing an Advanced Composite Schematic
  if (ctx.section === 'composite') {
    const comp =
      (ctx.compositeCircuitId
        ? COMPOSITE_CIRCUITS.find((c) => c.id === ctx.compositeCircuitId)
        : null) ?? COMPOSITE_CIRCUITS[0];
    const guide = COMPOSITE_DESIGN_GUIDES[comp.id];
    const matchedPart = guide.componentMatrix.find((p) =>
      p.refDes
        .toLowerCase()
        .split(/[\s/,]+/)
        .some((tok) => {
          if (tok.length < 2) return false;
          const escaped = tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          return new RegExp(`(?:^|[^a-z0-9_])${escaped}(?:$|[^a-z0-9_])`).test(qLower);
        })
    );
    if (matchedPart) {
      return [
        `📌 ${comp.code} 核心器件 · ${matchedPart.refDes}（${matchedPart.name}）`,
        `🧩 为什么必须放在这里：\n${matchedPart.whyHere}`,
        `📐 独立选型必抓参数：\n${matchedPart.keySpec}`,
        `⚠️ 删掉会怎样：\n${matchedPart.ifRemoved}`,
        `🔧 参数替错会怎样：\n${matchedPart.ifWrongPart}`,
      ].join('\n\n');
    }
    if (/从零|独立设计|空白|选型|步骤|怎么画/.test(q)) {
      return [
        `📌 ${comp.code} 从零独立设计路径：\n${guide.designGoal}`,
        ...guide.designFromScratch.map(
          (s) => `${s.stepTitle}\n- 先定指标：${s.specToConfirm}\n- 核心约束：${s.keyConstraint}\n- 避坑：${s.commonMistake}`
        ),
      ].join('\n\n');
    }
    if (/交界|胶水|踩坑|隐藏坑/.test(q)) {
      return [
        `⚠️ ${comp.code} 模块交界处必避隐藏坑：`,
        ...comp.interfaceTraps.map(
          (t, i) => `${i + 1}. ${t.boundary}（${t.glueParts}）\n   原因：${t.whyNeeded}\n   后果：${t.ifIgnored}`
        ),
      ].join('\n\n');
    }
    if (/简单|架构|为什么这样|联锁|原理|讲透/.test(q)) {
      return [
        `📌 ${comp.code} · ${comp.title}\n${comp.summary}`,
        `🔍 架构取舍（为什么不能更简单）：\n${guide.architectureWhy.map((a, i) => `${i + 1}. ${a.naiveIdea}\n   → ${a.whyItFails}`).join('\n')}`,
        `🧩 拆出的子模块：\n${comp.subBlocks.map((b) => `- ${b.tag} ${b.title}：${b.role}`).join('\n')}`,
      ].join('\n\n');
    }
  }

  // 1. Check context-specific quick intents when viewing a Core Circuit
  if (ctx.section === 'circuits') {
    const block =
      (ctx.circuitBlockId ? CIRCUIT_BLOCKS.find((b) => b.id === ctx.circuitBlockId) : null) ??
      CIRCUIT_BLOCKS[0];
    const beg = block.beginnerGuide;
    const blockTextLower = `${block.title} ${block.subtitle} ${block.summary}`.toLowerCase();
    const mentionsOtherTopic =
      matchedTerms.length > 0 &&
      !matchedTerms.some((t) => blockTextLower.includes(t)) &&
      !/这(个|套|里|边|电路)|当前/.test(q);

    const asksCurrentCircuit =
      !mentionsOtherTopic &&
      /这(个|套|里|边|电路)|当前|再讲|大白话|不懂|没听懂|简单|比喻|通俗|原理|作用|干啥|没它|不加|去掉|删|怎么算|怎么选|数值|例子|公式|电阻|电容|坑|画错|烧板|烧哪|注意|术语|黑话|电压|节点|万用表|实板|测哪|每个器件|逐个|放这|放在这/.test(
        q
      );

    if (asksCurrentCircuit) {
      if (/每个器件|逐个|为什么.*放|放这|放在这/.test(q)) {
        const allParts = block.keyParts
          .map((p, i) => `${i + 1}. ${p.part}（常用 ${p.value}）\n   作用：${p.role}`)
          .join('\n');
        return [
          `🧩 【${block.title}】每个器件为什么放在这里（逐个拆解）：\n${allParts}`,
          `⚠️ 删掉或画错最直接后果：\n${block.ifWrong.slice(0, 3).map((w) => `• ${w}`).join('\n')}`,
          `🔍 合起来的工作流程：\n${block.howItWorks.slice(0, 2).map((s, i) => `${i + 1}. ${s}`).join('\n')}`,
        ].join('\n\n');
      }
      if (/万用表|实板|测哪|判断好坏/.test(q)) {
        const partChecks = block.keyParts
          .slice(0, 3)
          .map((p, i) => `${i + 1}. 查 ${p.part}（典型值 ${p.value}）：确认未虚焊、未反接，关注其作用——${p.role}`)
          .join('\n');
        return [
          `📌 【${block.title}】实板万用表排查要点：`,
          `🔧 重点核对节点与器件：\n${partChecks}`,
          `⚠️ 最常见失效现象：\n${block.ifWrong.slice(0, 2).map((w) => `• ${w}`).join('\n')}`,
          `💡 工程规范与测量提示：${block.designSpecs[0] ?? block.orcadTip}`,
        ].join('\n\n');
      }

      if (/没听懂|更简单|再简单|比喻|通俗/.test(q)) {
        const steps = block.howItWorks.slice(0, 2);
        const topPart = block.keyParts[0];
        return [
          `📌 【${block.title}】直觉与生活类比：\n${beg?.analogy ?? block.summary}`,
          `🔍 落回真实电路 2 步看懂：\n${steps.map((s, i) => `${i + 1}. ${s}`).join('\n')}`,
          topPart
            ? `💡 关键器件记住它：${topPart.part}（${topPart.value}）→ ${topPart.role}`
            : `💡 记住结果就行：${beg?.plainRole ?? block.summary}`,
        ].join('\n\n');
      }

      if (/作用|干啥|没它|不加|去掉|删/.test(q)) {
        return [
          `📌 【${block.title}】核心作用：\n${beg?.plainRole ?? block.summary}`,
          beg ? `💡 生活类比：\n${beg.analogy}` : '',
          `⚠️ 去掉或画错的真实后果：\n${block.ifWrong.slice(0, 2).map((w) => `• ${w}`).join('\n')}`,
          `🔧 关键器件不可省：\n${block.keyParts.slice(0, 2).map((p) => `• ${p.part}（${p.value}）：${p.role}`).join('\n')}`,
        ]
          .filter(Boolean)
          .join('\n\n');
      }

      if (/公式|怎么算|怎么选|数值|例子|阻值|多大|电阻|电容|参数|选型/.test(q)) {
        const topFormulas = block.formulas.slice(0, 2);
        const formulaText = topFormulas
          .map((f) => `• ${f.name}：${f.expr}\n  算例：${f.example}`)
          .join('\n\n');
        const topParts = block.keyParts
          .slice(0, 3)
          .map((p) => `• ${p.part} → 常用 ${p.value}（${p.role}）`)
          .join('\n');
        return [
          `📌 【${block.title}】工程计算与选型参考：`,
          `📐 核心公式与算例：\n${formulaText}`,
          `🔧 关键器件取值：\n${topParts}`,
        ].join('\n\n');
      }

      if (/坑|画错|烧板|烧哪|注意|orcad|pcb|layout/i.test(q)) {
        return [
          `📌 【${block.title}】画板最容易烧板的坑：\n${block.ifWrong
            .slice(0, 3)
            .map((w, i) => `${i + 1}. ${w}`)
            .join('\n')}`,
          `🔧 OrCAD 与设计规范：\n• 原理图：${block.orcadTip}\n• 关键规范：${block.designSpecs[0] ?? ''}`,
        ].join('\n\n');
      }

      // Default: grounded circuit walk-through with real steps + key parts + formula
      const steps = block.howItWorks.slice(0, 3);
      return [
        `📌 核心结论【${block.title}】：\n${beg?.plainRole ?? block.summary}`,
        `🔍 带器件走一遍电路：\n${steps.map((s, i) => `${i + 1}. ${s}`).join('\n')}`,
        block.formulas[0]
          ? `📐 关键数值参考：${block.formulas[0].name} → ${block.formulas[0].expr}（${block.formulas[0].example}）`
          : '',
        `⚠️ 画错后果：${block.ifWrong[0]}`,
      ]
        .filter(Boolean)
        .join('\n\n');
    }
  }

  // 2. Check context-specific quick intents when viewing a Lesson
  if (ctx.section === 'curriculum') {
    const lesson = LESSONS.find((l) => l.id === ctx.lessonId);
    if (lesson && /这节|本节|重点|总结|学什么|踩坑|错|实操|步骤|名词|专业词|翻译|核心电路/.test(q)) {
      if (/坑|错/.test(q)) {
        return `📌 【${lesson.code}】最容易犯的 2 个错：\n${lesson.pitfalls
          .slice(0, 2)
          .map((p, i) => `${i + 1}. ${p}`)
          .join('\n')}`;
      }
      if (/名词|专业词|术语|翻译/.test(q)) {
        return `📌 【${lesson.code}】核心概念一句话白话：\n${lesson.concepts
          .slice(0, 3)
          .map((c, i) => `${i + 1}. ${c.title}：${c.body.slice(0, 68)}…`)
          .join('\n\n')}`;
      }
      if (/核心电路|看哪套/.test(q)) {
        return `💡 学完 ${lesson.code} 建议去左侧「核心电路」点「基础必备」筛出入门电路（电源先看 LDO/Buck，单片机先看去耦/复位/晶振，接口先看 I2C/USB-C），开着「电流路径精讲」对着图看最省力！`;
      }
      return [
        `📌 一句话看懂【${lesson.code} ${lesson.title}】：\n${lesson.summary}`,
        `🔍 本节最重要的 2 个目标：\n${lesson.objectives.slice(0, 2).map((o, i) => `${i + 1}. ${o}`).join('\n')}`,
        `💡 课后练手：${lesson.practiceTask}`,
      ].join('\n\n');
    }
  }

  // 3. Check context-specific quick intents when viewing a Project
  if (ctx.section === 'projects') {
    const project = PROJECTS.find((p) => p.id === ctx.projectId);
    if (project && /这个项目|项目里|怎么画|顺序|画错|坑|layout|布板|上电|调试|烧板/i.test(q)) {
      if (/上电|调试|烧板/.test(q)) {
        const debugItems = project.checklist.filter((c) => c.phase === '上电Debug');
        return `【Level ${project.level}】安全上电与 Debug 检查清单：\n\n${debugItems
          .map((c, i) => `${i + 1}. ${c.text}`)
          .join('\n')}`;
      }
      if (/layout|布板|规则/i.test(q)) {
        return `【Level ${project.level}】Allegro 布板关键规则与步骤：\n\n${project.cmRules
          .slice(0, 4)
          .map((r) => `• ${r.rule}：${r.value}`)
          .join('\n')}\n\n执行步骤前 4 步：\n${project.layoutSteps
          .slice(0, 4)
          .map((s, i) => `${i + 1}. ${s}`)
          .join('\n')}`;
      }
      if (/画错|坑/.test(q)) {
        return `【Level ${project.level} ${project.title}】新手最容易画错的防踩坑重点：\n\n${project.schematicBlocks
          .map((b, i) => `${i + 1}. ${b.title}：${b.beginnerTrap}`)
          .join('\n\n')}`;
      }
      return `【Level ${project.level} ${project.title}】原理图分块照画顺序：\n\n${project.schematicBlocks
        .map((b, i) => `${i + 1}. ${b.title}\n   作用：${b.role}\n   防踩坑：${b.beginnerTrap}`)
        .join('\n\n')}`;
    }
  }

  // 3.5 Check context-specific quick intents when viewing a Quiz question
  if (ctx.section === 'quiz' && ctx.quizQuestionId) {
    const quizItem = QUIZ_QUESTIONS.find((item) => item.id === ctx.quizQuestionId);
    if (quizItem && /这题|这道题|为什么|大白话|讲透|解析|比喻|不懂|避坑|画板/.test(q)) {
      const optLabels = ['A', 'B', 'C', 'D'];
      const correctText = `${optLabels[quizItem.answerIndex]}. ${quizItem.options[quizItem.answerIndex]}`;
      return [
        `📌 一句话说白答案：\n选 ${correctText}`,
        `🔍 核心原理解析：\n${quizItem.explanation}`,
        `💡 记住这一条：遇到「${quizItem.tag}」类问题，回头核对这个底层逻辑就不容易踩坑！`,
      ].join('\n\n');
    }
  }

  // 4. Global Knowledge-Base Retrieval across all 50 circuits, 30 lessons, 18 DRC, 50 cheats, 36 quizzes
  const stopWords = new Set([
    '为什么', '怎么', '什么', '到底', '时候', '哪个', '如何', '可以', '必须', '需要', '请问',
    '一下', '这个', '那个', '是不是', '有没有', '哪些', '哪里', '报错', '怎么修', '作用', '原理',
  ]);
  const keywords = qLower
    .replace(/[？?！!，,。.、：:（）()“”"']/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !stopWords.has(t));
  const tokens = Array.from(new Set([...matchedTerms, ...keywords]));

  const scoreText = (haystack: string, titleBonus = ''): number => {
    const lower = haystack.toLowerCase();
    const titleLower = titleBonus.toLowerCase();
    let score = 0;
    for (const tok of tokens) {
      if (titleLower && titleLower.includes(tok)) {
        score += tok.length >= 3 ? 6 : 4;
      } else if (lower.includes(tok)) {
        score += tok.length >= 3 ? 3 : 2;
      }
    }
    if (qLower.length >= 2 && lower.includes(qLower)) score += 6;
    return score;
  };

  // Search DRC errors first for exact error-code questions
  let bestDrc: { score: number; text: string } | null = null;
  for (const d of DRC_ERRORS) {
    const s = scoreText(`${d.code} ${d.meaning} ${d.cause} ${d.fix}`, d.code);
    if (s > (bestDrc?.score ?? 0)) {
      bestDrc = {
        score: s,
        text: `排查到匹配的 Cadence 报错【${d.code}】（${d.source}）：\n• 含义：${d.meaning}\n• 常见原因：${d.cause}\n• 修复方法：${d.fix}`,
      };
    }
  }
  if (bestDrc && bestDrc.score >= 4 && /报错|错误|drc|alg|orcap|netlist|网表|l-l|p-p|acid/i.test(q)) {
    return bestDrc.text;
  }

  // Search 6 Senior Engineering Topics
  let bestSenior: { score: number; topic: (typeof SENIOR_TOPICS)[number] } | null = null;
  for (const t of SENIOR_TOPICS) {
    const s = scoreText(
      [
        t.code,
        t.domain,
        t.title,
        t.subtitle,
        t.summary,
        t.whySeniorMatters,
        ...t.coreEquations.map((e) => `${e.name} ${e.expr} ${e.meaning} ${e.threshold}`),
        ...t.deepSections.map((ds) => `${ds.title} ${ds.principle} ${ds.bullets.join(' ')} ${ds.trap}`),
        t.decisionMatrix.title,
        ...t.decisionMatrix.rows.map((r) => r.join(' ')),
        ...t.labAndSimWorkflow.map((w) => `${w.step} ${w.detail}`),
        ...t.reviewChecklist,
      ].join(' '),
      `${t.code} ${t.domain} ${t.title}`
    );
    if (s > (bestSenior?.score ?? 0)) {
      bestSenior = { score: s, topic: t };
    }
  }

  // Search 12 Advanced Composite Schematics & Deep Design Guides
  let bestComposite: { score: number; comp: (typeof COMPOSITE_CIRCUITS)[number] } | null = null;
  for (const comp of COMPOSITE_CIRCUITS) {
    const g = COMPOSITE_DESIGN_GUIDES[comp.id];
    const s = scoreText(
      [
        comp.code,
        comp.sheetName,
        comp.domain,
        comp.title,
        comp.summary,
        ...comp.subBlocks.map((b) => `${b.title} ${b.role} ${b.refdes.join(' ')}`),
        ...g.architectureWhy.map((a) => `${a.naiveIdea} ${a.whyItFails}`),
        ...g.componentMatrix.map((p) => `${p.refDes} ${p.name} ${p.whyHere}`),
        ...g.designFromScratch.map((st) => `${st.stepTitle} ${st.keyConstraint}`),
      ].join(' '),
      `${comp.code} ${comp.domain} ${comp.title}`
    );
    if (s > (bestComposite?.score ?? 0)) {
      bestComposite = { score: s, comp };
    }
  }

  // Search 50 Core Circuits
  let bestCircuit: { score: number; block: (typeof CIRCUIT_BLOCKS)[number] } | null = null;
  for (const b of CIRCUIT_BLOCKS) {
    const s = scoreText(
      [
        b.title,
        b.subtitle,
        b.summary,
        b.beginnerGuide?.plainRole ?? '',
        b.beginnerGuide?.analogy ?? '',
        ...(b.beginnerGuide?.glossary.map((g) => `${g.term} ${g.plain}`) ?? []),
        ...b.keyParts.map((p) => p.part),
      ].join(' '),
      `${b.title} ${b.subtitle}`
    );
    if (s > (bestCircuit?.score ?? 0)) {
      bestCircuit = { score: s, block: b };
    }
  }

  // Search 30 Lessons
  let bestLesson: { score: number; lesson: (typeof LESSONS)[number] } | null = null;
  for (const l of LESSONS) {
    const s = scoreText(`${l.title} ${l.summary} ${l.objectives.join(' ')}`, l.title);
    if (s > (bestLesson?.score ?? 0)) {
      bestLesson = { score: s, lesson: l };
    }
  }

  // Search Cheatsheet & Quiz as fallback
  let bestCheat: { score: number; text: string } | null = null;
  for (const c of [...ORCAD_CHEATS, ...ALLEGRO_CHEATS]) {
    const s = scoreText(`${c.title} ${c.shortcut} ${c.command} ${c.detail}`, c.title);
    if (s > (bestCheat?.score ?? 0)) {
      bestCheat = {
        score: s,
        text: `查到相关 Cadence 命令【${c.title}】：\n• 快捷键：${c.shortcut}\n• 命令/路径：${c.command}\n• 说明：${c.detail}`,
      };
    }
  }

  let bestQuiz: { score: number; text: string } | null = null;
  for (const qz of QUIZ_QUESTIONS) {
    const s = scoreText(`${qz.tag} ${qz.question} ${qz.explanation}`, qz.tag);
    if (s > (bestQuiz?.score ?? 0)) {
      bestQuiz = {
        score: s,
        text: `在工程题库中查到高度相关的解析（${qz.tag}）：\n• 题目：${qz.question}\n• 详解：${qz.explanation}`,
      };
    }
  }

  let bestBringup: { score: number; guide: (typeof BRINGUP_GUIDES)[number] } | null = null;
  for (const bg of BRINGUP_GUIDES) {
    const s = scoreText(
      [
        bg.title,
        bg.badge,
        bg.group,
        bg.whenToUse,
        ...bg.plainDecode,
        bg.codeTitle,
        bg.code,
        bg.benchCheck,
        bg.hwVsSw.hwSide,
        bg.hwVsSw.swSide,
      ].join(' '),
      `${bg.title} ${bg.badge}`
    );
    if (s > (bestBringup?.score ?? 0)) {
      bestBringup = { score: s, guide: bg };
    }
  }

  if (
    bestBringup &&
    bestBringup.score >= 4 &&
    (ctx.cheatsheetTab === 'bringup' ||
      (bestBringup.score > (bestCircuit?.score ?? 0) &&
        bestBringup.score > (bestComposite?.score ?? 0) &&
        bestBringup.score > (bestSenior?.score ?? 0)) ||
      /volatile|位操作|st-link|stlink|cpol|cpha|cubemx|boot0|vcap|hal_|bring-?up|乱码|波特率|左移|软件锅|硬件锅/i.test(
        q
      ))
  ) {
    const g = bestBringup.guide;
    return [
      `📌 【Bring-up 速查 · ${g.title}】`,
      `🔍 核心对应关系：\n${g.plainDecode.slice(0, 3).map((d, i) => `${i + 1}. ${d}`).join('\n')}`,
      `🔧 实板万用表/示波器验证：${g.benchCheck}`,
      `⚠️ 软硬件定界：\n• 查硬件锅：${g.hwVsSw.hwSide}\n• 查软件锅：${g.hwVsSw.swSide}`,
    ].join('\n\n');
  }

  let bestSelection: { score: number; guide: (typeof COMPONENT_SELECTION_GUIDES)[number] } | null =
    null;
  for (const sg of COMPONENT_SELECTION_GUIDES) {
    const s = scoreText(
      [
        sg.title,
        sg.badge,
        sg.group,
        sg.decisionRule,
        ...sg.keySpecs.map((k) => `${k.param} ${k.deratingFloor} ${k.whyMatters}`),
        ...sg.goldenParts.map((p) => `${p.scenario} ${p.partNumber} ${p.pkg} ${p.keyVal}`),
        ...sg.selectionSteps,
        ...sg.traps,
      ].join(' '),
      `${sg.title} ${sg.badge}`
    );
    if (s > (bestSelection?.score ?? 0)) {
      bestSelection = { score: s, guide: sg };
    }
  }

  if (
    bestSelection &&
    bestSelection.score >= 4 &&
    (ctx.cheatsheetTab === 'selection' ||
      (bestSelection.score >= (bestComposite?.score ?? 0) &&
        bestSelection.score > (bestSenior?.score ?? 0) &&
        /选型|怎么选|挑料|降额|料号|封装|dc bias|偏压|isat|irms|vrwm/i.test(q)))
  ) {
    const g = bestSelection.guide;
    return [
      `📌 【器件选型实战 · ${g.title}】`,
      `⚡ 核心铁律：${g.decisionRule}`,
      `📏 必看降额红线：\n${g.keySpecs.slice(0, 3).map((k) => `• ${k.param}：${k.deratingFloor}`).join('\n')}`,
      `🛒 推荐现货黄金料号：\n${g.goldenParts.slice(0, 3).map((p) => `• ${p.scenario} → ${p.partNumber}（${p.pkg}）`).join('\n')}`,
      `🔧 实板验收：${g.benchVerify}`,
    ].join('\n\n');
  }

  if (
    bestSenior &&
    bestSenior.score >= 4 &&
    bestSenior.score >= (bestComposite?.score ?? 0) &&
    bestSenior.score > (bestCircuit?.score ?? 0) &&
    bestSenior.score >= (bestLesson?.score ?? 0)
  ) {
    const t = bestSenior.topic;
    return [
      `📌 【高级专题 · ${t.code} ${t.domain}】\n${t.summary}`,
      `🎯 核心工程红线：\n${t.coreEquations.slice(0, 2).map((e) => `• ${e.name}：${e.expr}（${e.threshold}）`).join('\n')}`,
      `🔍 关键机理要点：\n${t.deepSections.slice(0, 2).map((s, i) => `${i + 1}. ${s.title}：${s.principle}`).join('\n')}`,
      `💡 建议切到左侧「高级专题与整改」打开 ${t.code}，查看完整图解、决策矩阵、实测 SOP 与量产签字清单。`,
    ].join('\n\n');
  }

  if (
    bestComposite &&
    bestComposite.score >= 4 &&
    bestComposite.score > (bestCircuit?.score ?? 0) &&
    bestComposite.score >= (bestLesson?.score ?? 0)
  ) {
    const c = bestComposite.comp;
    const g = COMPOSITE_DESIGN_GUIDES[c.id];
    return [
      `📌 【进阶整图 · ${c.code} ${c.domain}】\n${c.summary}`,
      `🎯 独立设计目标：${g.designGoal}`,
      `🔍 架构关键取舍：\n${g.architectureWhy.slice(0, 2).map((a, i) => `${i + 1}. ${a.naiveIdea}\n   → ${a.whyItFails}`).join('\n')}`,
      `💡 建议切到左侧「进阶整图与设计」打开 ${c.code}，查看完整交互整图与 4 层独立设计精讲。`,
    ].join('\n\n');
  }

  if (bestCircuit && bestCircuit.score >= 3 && bestCircuit.score >= (bestLesson?.score ?? 0)) {
    const b = bestCircuit.block;
    const beg = b.beginnerGuide;
    return [
      `📌 核心作用【${b.title}】：\n${beg?.plainRole ?? b.summary}`,
      beg ? `⚡ 核心机制与节点电压：\n${beg.analogy}` : '',
      `🔍 核心 2 步：\n${(beg?.stepByStep ?? b.howItWorks).slice(0, 2).map((s, i) => `${i + 1}. ${s}`).join('\n')}`,
      `📐 最关键公式：${b.formulas[0]?.name} → ${b.formulas[0]?.expr}`,
    ]
      .filter(Boolean)
      .join('\n\n');
  }

  if (bestLesson && bestLesson.score >= 3) {
    const l = bestLesson.lesson;
    return [
      `为你匹配到系统课程【${l.code} ${l.title}】：`,
      `• 概要：${l.summary}`,
      `• 核心要点：\n${l.concepts.map((c) => `  - ${c.title}：${c.body.slice(0, 95)}…`).join('\n')}`,
      `• 建议到左侧「系统课程」打开 ${l.code} 查看完整图解与操作步骤。`,
    ].join('\n\n');
  }

  if (bestDrc && bestDrc.score >= 3) return bestDrc.text;
  if (bestCheat && bestCheat.score >= 3) return bestCheat.text;
  if (bestQuiz && bestQuiz.score >= 3) return bestQuiz.text;

  return [
    `离线知识库暂时没有直接命中“${q}”的精确词条，给你 3 个最快解决途径：`,
    `1. 换个核心词再问（例如：LDO、Buck、PMOS、运放、虚短、I2C、RS485、晶振、ALG0036、恒流源）；`,
    `2. 点右上角 ⚙ 填入你自己的 Gemini / DeepSeek / 通义千问 API Key，即可开启真正的大模型一对一自由追问；`,
    `3. 点下方「复制带上下文提问」，直接发回 Antigravity 对话里问我！`,
  ].join('\n');
}

/**
 * Build the system prompt for live LLM tutoring: deeply focused on explaining
 * circuit working principles, causal signal/current flow, per-component roles,
 * and failure mechanisms (without forcing artificial numeric substitution).
 */
export function buildTutorSystemPrompt(
  question: string,
  ctx: StudyContext,
  depth: TutorDepth = 'practical'
): string {
  const resolved = resolveStudyContext(ctx);
  const isDeep = depth === 'deep' || /详细|展开|推导|深入|选型|功耗|计算|边界|所有/.test(question);

  return [
    '你是一位拥有 15 年画板与修板实战经验的资深硬件工程师导师，正在一对一指导正在系统吃透电路原理与调试实板的工程师。',
    '核心教学准则（必须严格遵守）：',
    '1. 讲人话，但必须直击物理本质——严禁只用“水库/溢洪道/水龙头”这类空洞生活比喻敷衍了事！把全部精力放在透彻解析电路本身的工作原理：信号与电流如何流动、各节点电位高低变化趋势、开关/器件导通与截止的触发条件、反馈环路如何建立平衡。',
    '2. 必须交代“每个器件为什么放这里”：只要涉及电路原理或器件提问，必须把关键器件（电阻、电容、二极管、稳压管、MOS/三极管、运放等）逐个点名，说清①它在电路里起什么本质作用、②为什么非放在这个拓扑位置不可、③删掉它或接错极性会引发什么具体失效机理！',
    '3. 不强行代入一堆数字算术（除非学生明确追问具体参数计算或选型）：不要为了凑数而大段代入假想数字把原理解析冲散，优先用清晰的因果逻辑把“为什么会这样工作、前因后果怎么一步步联动”彻底讲明白！',
    '4. 直击学生追问的具体问题：学生问哪一颗器件、哪一条回路或哪个现象，就围绕那个点深挖讲透，不要机械复读整页背景。',
    isDeep
      ? '5. 深度原理模式（约 500～850 字）：把底层半导体/电磁机理、各工作阶段状态切换、环路稳定性或器件极限边界彻底展开讲透（学生问选型/计算时再展开公式）。'
      : '5. 原理拆解模式（约 320～550 字）：逻辑严密、短句分段、层层递进，先讲清核心机制，再拆清每个器件和完整工作阶段，绝不敷衍。',
    '6. 排版干净：不要输出 Markdown 标记（不要写 **、###、---、```）和 LaTeX 数学语法（不要写 $、$$、\\frac、\\times），符号直接用易读纯文本写（如 Vgs = VG - VS）。',
    '7. 按需采用以下实战分段（每段之间空一行，与问题无关的段可省略）：',
    '📌 核心结论：（1～2 句直接点破问题背后的电路本质）',
    '🧩 每个器件为什么放这：（用 1. 2. 3. 逐个列出关键器件：本质作用 + 为什么非放这里不可 + 删掉会怎样）',
    '🔍 工作原理透彻拆解：（用 1. 2. 3. 按时间/因果顺序讲清电流流向、各节点电位变化趋势、器件导通/截止与反馈平衡过程）',
    isDeep
      ? '⚙️ 边界条件与失效机理：（讲清工作临界点、寄生参数影响、选型关键指标与常见画错后果）'
      : '🔧 实板排查要点：（拿到真板子测哪几个关键点、正常状态与故障现象怎么区分）',
    '',
    '=== 学生当前正在看的电路/课程参考资料（请结合其中的真实器件和拓扑回答） ===',
    resolved.summaryText,
  ].join('\n');
}

/**
 * Call user-configured live LLM API (Gemini or OpenAI-compatible) directly from browser.
 */
export async function askRemoteTutor(
  question: string,
  history: TutorMessage[],
  ctx: StudyContext,
  config: TutorConfig
): Promise<string> {
  const apiKey = config.apiKey.trim();
  if (!apiKey) {
    throw new Error('尚未填写 API Key，请点右上角 ⚙ 填入你的 Key，或切回“离线助教模式”。');
  }

  const depth: TutorDepth = config.depth === 'deep' ? 'deep' : 'practical';
  const isDeep = depth === 'deep' || /详细|展开|推导|深入|选型|功耗|计算|边界|所有/.test(question);
  const systemPrompt = buildTutorSystemPrompt(question, ctx, depth);

  // Drop synthetic welcome/clear messages and ensure history starts with a user turn (required by Gemini API)
  const cleanHistory = history
    .filter((m) => !m.id.startsWith('welcome') && !m.id.startsWith('clear-'))
    .slice(-8);
  const firstUserIdx = cleanHistory.findIndex((m) => m.role === 'user');
  const recentHistory = firstUserIdx >= 0 ? cleanHistory.slice(firstUserIdx) : [];

  if (config.provider === 'gemini') {
    const model = config.model.trim() || 'gemini-flash-latest';
    const base = (config.baseUrl.trim() || 'https://generativelanguage.googleapis.com/v1beta').replace(
      /\/+$/,
      ''
    );
    const url = `${base}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const rawTurns = [
      ...recentHistory.map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        text: m.text,
      })),
      { role: 'user', text: question },
    ];
    // Merge adjacent same-role turns so Gemini never rejects consecutive user/model messages
    const contents: { role: string; parts: { text: string }[] }[] = [];
    for (const turn of rawTurns) {
      const prev = contents[contents.length - 1];
      if (prev && prev.role === turn.role) {
        prev.parts[0].text += `\n\n${turn.text}`;
      } else {
        contents.push({ role: turn.role, parts: [{ text: turn.text }] });
      }
    }

    let res: Response;
    try {
      res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: systemPrompt }] },
          contents,
          generationConfig: { temperature: 0.35, maxOutputTokens: isDeep ? 1800 : 1200 },
        }),
      });
    } catch {
      throw new Error('无法连接 Gemini（请确认已开美/日/新等非香港节点代理，或改用国内直连的「硅基流动」预设）。');
    }

    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      throw new Error(`Gemini 接口返回 ${res.status}：${errBody.slice(0, 180) || res.statusText}`);
    }

    const data = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const reply = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('').trim();
    if (!reply) throw new Error('Gemini 未返回有效文本内容，请重试。');
    return cleanTutorReplyText(reply);
  }

  // OpenAI-compatible protocol (SiliconFlow / DeepSeek / Qwen / OpenAI / custom)
  const base = (config.baseUrl.trim() || 'https://api.siliconflow.cn/v1').replace(/\/+$/, '');
  const url = base.endsWith('/chat/completions') ? base : `${base}/chat/completions`;
  const model = config.model.trim() || 'Qwen/Qwen2.5-7B-Instruct';

  const messages = [
    { role: 'system', content: systemPrompt },
    ...recentHistory.map((m) => ({ role: m.role, content: m.text })),
    { role: 'user', content: question },
  ];

  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.35,
        max_tokens: isDeep ? 1800 : 1200,
      }),
    });
  } catch {
    throw new Error(
      '浏览器请求被网络或跨域（CORS）拦截。纯静态网页国内直连请优先点选「硅基流动(免费)」或「硅基DeepSeek」预设！'
    );
  }

  if (!res.ok) {
    const errBody = await res.text().catch(() => '');
    throw new Error(`API 接口返回 ${res.status}：${errBody.slice(0, 180) || res.statusText}`);
  }

  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const reply = data.choices?.[0]?.message?.content?.trim();
  if (!reply) throw new Error('模型未返回有效文本内容，请重试。');
  return cleanTutorReplyText(reply);
}

export function buildCopyableHandoffPrompt(question: string, ctx: StudyContext): string {
  const resolved = resolveStudyContext(ctx);
  const q = question.trim() || '请从底层原理帮我透彻拆解一下当前这部分内容，哪里没懂我继续追问。';
  return `【来自 Cadence 硬件学习平台的提问】\n当前学习位置：${resolved.badge} — ${resolved.title}\n我的问题：${q}`;
}
