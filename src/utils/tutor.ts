import type { CircuitBlockId, NavSection } from '../types';
import { LESSONS, STAGES } from '../data/curriculum';
import { CIRCUIT_BLOCKS } from '../data/circuitBlocks';
import { PROJECTS } from '../data/projects';
import { ALLEGRO_CHEATS, DRC_ERRORS, ORCAD_CHEATS } from '../data/cheatsheet';
import { QUIZ_QUESTIONS } from '../data/quiz';

export type TutorProvider = 'offline' | 'gemini' | 'openai-compat';

export interface TutorConfig {
  provider: TutorProvider;
  apiKey: string;
  baseUrl: string;
  model: string;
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
  lessonId: string;
  circuitBlockId: CircuitBlockId | null;
  projectId: string;
  quizQuestionId?: string | null;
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
  if (ctx.section === 'circuits') {
    const block =
      (ctx.circuitBlockId ? CIRCUIT_BLOCKS.find((b) => b.id === ctx.circuitBlockId) : null) ??
      CIRCUIT_BLOCKS[0];
    const beg = block.beginnerGuide;
    const summaryLines = [
      `【当前核心电路】${block.title}（${block.category} / ${block.difficulty}）`,
      `【核心作用】${beg?.plainRole ?? block.summary}`,
      beg ? `【生活类比】${beg.analogy}` : '',
      `【白话步骤】${(beg?.stepByStep ?? block.howItWorks).join(' ')}`,
      `【关键公式】${block.formulas.map((f) => `${f.name}: ${f.expr}（例：${f.example}）`).join('；')}`,
      `【画错后果】${block.ifWrong.join('；')}`,
      `【OrCAD 提示】${block.orcadTip}`,
    ].filter(Boolean);

    return {
      title: block.title,
      badge: `电路 · ${block.category}`,
      summaryText: summaryLines.join('\n'),
      quickPrompts: [
        '用大白话 3 步讲懂它',
        '不加这个电路会怎样？',
        '最关键的电阻电容怎么选？',
        '画图最容易踩啥坑？',
      ],
    };
  }

  if (ctx.section === 'curriculum') {
    const lesson = LESSONS.find((l) => l.id === ctx.lessonId) ?? LESSONS[0];
    const stage = STAGES.find((s) => s.id === lesson.stageId);
    const summaryLines = [
      `【当前课程】${lesson.code} ${lesson.title}（${stage?.title ?? ''}）`,
      `【课程简介】${lesson.summary}`,
      `【核心概念】${lesson.concepts.map((c) => `${c.title}：${c.body}`).join('\n')}`,
      `【Cadence 操作】${lesson.cadenceSteps.map((s) => `${s.menuPath}: ${s.detail}`).join('；')}`,
      `【常见踩坑】${lesson.pitfalls.join('；')}`,
    ];
    return {
      title: `${lesson.code} ${lesson.title}`,
      badge: `课程 · S${stage?.number ?? 0}`,
      summaryText: summaryLines.join('\n'),
      quickPrompts: [
        '一句话总结这节学什么',
        '这节的专业词帮我翻译成白话',
        '最容易犯的 2 个错是什么？',
        '学完推荐去看哪套核心电路？',
      ],
    };
  }

  if (ctx.section === 'projects') {
    const project = PROJECTS.find((p) => p.id === ctx.projectId) ?? PROJECTS[0];
    const summaryLines = [
      `【当前实战项目】Level ${project.level}：${project.title}`,
      `【项目简介】${project.summary}`,
      `【原理图分块】${project.schematicBlocks
        .map((b) => `${b.title}（${b.role}；易错：${b.beginnerTrap}）`)
        .join('；')}`,
    ];
    return {
      title: `Level ${project.level} · ${project.title}`,
      badge: `实战工坊`,
      summaryText: summaryLines.join('\n'),
      quickPrompts: [
        '按什么顺序下手画原理图？',
        '最容易画错的地方有哪些？',
        '布板最关键的规则是啥？',
        '回板怎么上电才不烧板？',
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
        '用 3 句大白话讲透这道题',
        '为什么正确答案是这个？',
        '实际画板怎么避开这个坑？',
        '我还是没懂，换个生活比喻',
      ],
    };
  }

  return {
    title: 'Cadence 硬件学习平台全站知识',
    badge: '全局问答',
    summaryText:
      '用户正在浏览 Cadence 硬件工程师学习平台（包含阶段 0-6 共 30 节课程、40 套核心电路、4 级实战项目、68 条速查/DRC 与 6 合 1 计算器）。',
    quickPrompts: [
      'LDO 和 Buck 降压什么时候用哪个？',
      '为什么 I2C 必须接上拉电阻？',
      'ALG0036 网表报错怎么修？',
      '零基础怎么一步步学硬件？',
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
  const q = question.trim();
  const qLower = q.toLowerCase();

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
      '📌 一句话路线：先懂电路直觉 → 刷熟常用电路 → 从小板照画 → 练熟 Cadence。',
      '🔍 按这 4 步走最不迷路：\n1. 先看「系统课程」阶段 0（6 节）：弄懂电压电流、电阻电容和 5 大接口。\n2. 再看「核心电路」标「基础必备」的电路，开着「零基础白话模式」记住作用和选值。\n3. 去「实战工坊」从 Level 0（最简单的串口小板）照着画第一块板子。\n4. 最后顺着阶段 1-6 练熟 OrCAD/Allegro 建库、布线和上电排错。',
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
  ];
  const matchedTerms = knownTerms.filter((t) => qLower.includes(t));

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
      /这(个|套|里|边|电路)|当前|再讲|大白话|不懂|没听懂|简单|比喻|通俗|原理|作用|干啥|没它|不加|怎么算|怎么选|数值|例子|公式|电阻|电容|坑|画错|烧板|注意|术语|黑话/.test(
        q
      );

    if (asksCurrentCircuit) {
      if (/没听懂|更简单|再简单|比喻|通俗/.test(q)) {
        const steps = (beg?.stepByStep ?? block.howItWorks).slice(0, 2);
        return [
          `📌 扔掉专业词，只记【${block.title}】这个生活类比：\n${beg?.analogy ?? block.summary}`,
          `🔍 你只需要记住这 2 步：\n${steps.map((s, i) => `${i + 1}. ${s}`).join('\n')}`,
          `💡 记住结果就行：${beg?.plainRole ?? block.summary}`,
        ].join('\n\n');
      }

      if (/作用|干啥|没它|不加/.test(q)) {
        return [
          `📌 一句话说白【${block.title}】的作用：\n${beg?.plainRole ?? block.summary}`,
          beg ? `💡 生活类比：\n${beg.analogy}` : '',
          `⚠️ 不加或画错最直接后果：\n• ${block.ifWrong[0]}`,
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
          .slice(0, 2)
          .map((p) => `• ${p.part} → 常用 ${p.value}（${p.role}）`)
          .join('\n');
        return [
          `📌 【${block.title}】最核心的计算与选值：`,
          `📐 核心公式与例子：\n${formulaText}`,
          `💡 直接抄作业参考值：\n${topParts}`,
        ].join('\n\n');
      }

      if (/坑|画错|烧板|注意|orcad|pcb|layout/i.test(q)) {
        return [
          `📌 【${block.title}】新手最容易踩的 2 个坑：\n${block.ifWrong
            .slice(0, 2)
            .map((w, i) => `${i + 1}. ${w}`)
            .join('\n')}`,
          `💡 画图记住这一条：\n${block.orcadTip}`,
        ].join('\n\n');
      }

      // Default: crisp 3-step plain explanation
      const shortSteps = (beg?.stepByStep ?? block.howItWorks).slice(0, 3);
      return [
        `📌 一句话说白【${block.title}】：\n${beg?.plainRole ?? block.summary}`,
        beg ? `💡 生活类比：\n${beg.analogy}` : '',
        `🔍 拆成 ${shortSteps.length} 步看懂：\n${shortSteps.map((s, i) => `${i + 1}. ${s}`).join('\n')}`,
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
        return `💡 学完 ${lesson.code} 建议去左侧「核心电路」点「基础必备」筛出入门电路（电源先看 LDO/Buck，单片机先看去耦/复位/晶振，接口先看 I2C/USB-C），开着白话模式对着图看最省力！`;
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

  // 4. Global Knowledge-Base Retrieval across all 40 circuits, 30 lessons, 18 DRC, 50 cheats, 36 quizzes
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

  // Search 40 Core Circuits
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

  if (bestCircuit && bestCircuit.score >= 3 && bestCircuit.score >= (bestLesson?.score ?? 0)) {
    const b = bestCircuit.block;
    const beg = b.beginnerGuide;
    return [
      `📌 一句话说白【${b.title}】：\n${beg?.plainRole ?? b.summary}`,
      beg ? `💡 生活类比：\n${beg.analogy}` : '',
      `🔍 核心 2 步：\n${(beg?.stepByStep ?? b.howItWorks).slice(0, 2).map((s, i) => `${i + 1}. ${s}`).join('\n')}`,
      `💡 最关键公式：${b.formulas[0]?.name} → ${b.formulas[0]?.expr}`,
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

  const resolved = resolveStudyContext(ctx);
  const asksDetail = /详细|展开|推导|完整|所有|全部/.test(question);
  const systemPrompt = [
    '你是专带零基础小白的硬件电路私教。你的唯一目标：让零基础的人 15 秒内彻底听懂，绝不啰嗦！',
    '必须严格遵守的硬性规则：',
    asksDetail
      ? '1. 学生明确要求展开讲，可以多讲一步，但仍保持短句分段、条理清楚，不超过 350 字。'
      : '1. 极度精简：整段回复严格控制在 120～180 字以内！严禁长篇大论，严禁把整个电路从头背到尾，只直接回答学生问的那一个点。',
    '2. 全程说大白话：能用“水阀、水流、蓄水池、开关打开/关上”讲清，就绝不蹦专业术语；万一绕不开 1 个词，括号里用 5 个字翻译。',
    '3. 严禁输出任何 Markdown 符号（不要写 **、###、---、```）和 LaTeX 数学代码（不要写 $、$$、\\frac、\\times），公式直接用普通字符写（如 Vout = Vin × D）。',
    '4. 固定用这 3 个短块排版（每块之间空一行）：',
    '📌 一句话说白：（不超过 25 字，直接给核心答案）',
    '🔍 2～3 步看懂：（用 1. 2. 3. 编号，每步只有 1 句大白话）',
    '💡 就记这一句：（1 句最实用的选型或防踩坑结论）',
    '',
    '=== 学生当前正在看的页面背景（仅作参考，不要照抄） ===',
    resolved.summaryText,
  ].join('\n');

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
          generationConfig: { temperature: 0.3, maxOutputTokens: asksDetail ? 900 : 520 },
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
        temperature: 0.3,
        max_tokens: asksDetail ? 900 : 520,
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
  const q = question.trim() || '请用零基础大白话再帮我拆解一下当前这部分原理，哪里没懂我继续追问。';
  return `【来自 Cadence 硬件学习平台的提问】\n当前学习位置：${resolved.badge} — ${resolved.title}\n我的问题：${q}`;
}
