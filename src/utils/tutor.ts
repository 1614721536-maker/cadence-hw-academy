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
        '再用更简单的大白话讲一遍工作原理',
        '不加这个电路会出什么问题？',
        '这里面最关键的电阻/电容怎么算？',
        '画原理图和 PCB 最容易踩什么坑？',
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
        '总结这节课最核心的 3 个重点',
        '这节课里提到的专业名词帮我翻译一下',
        '实操时最容易犯什么错？',
        '学完这节建议去看哪套核心电路？',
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
        '这个项目我该按什么顺序下手画原理图？',
        '项目里最容易画错的地方有哪些？',
        'Layout 布板最关键的规则是什么？',
        '首板回板怎么安全上电防止烧板？',
      ],
    };
  }

  return {
    title: 'Cadence 硬件学习平台全站知识',
    badge: '全局问答',
    summaryText:
      '用户正在浏览 Cadence 硬件工程师学习平台（包含阶段 0-6 共 30 节课程、40 套核心电路、4 级实战项目、68 条速查/DRC 与 6 合 1 计算器）。',
    quickPrompts: [
      'LDO 和 Buck 降压到底什么时候用哪个？',
      '为什么 I2C 总线必须接上拉电阻？',
      'ALG0036 网表报错怎么修？',
      '零基础怎么一步步成为合格硬件工程师？',
    ],
  };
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
      '一句话分清 LDO 和 Buck（降压 DC-DC）什么时候用：',
      '• 选 LDO（线性稳压）：压差小（如 5V→3.3V）、电流小（≤300~500mA），或者给 ADC/运放/射频等怕干扰的模拟电路供电。优点是电路超简单（就 2 颗电容）、输出纹波极低；缺点是多余电压全变热量，大压差大电流会烫手。',
      '• 选 Buck（开关降压）：压差大（如 24V→5V、12V→3.3V）或电流大（>500mA）。优点是效率高达 85%~95% 不发烫；缺点是需要电感+二极管/同步管+反馈电阻，Layout 必须控制功率热环路和纹波。',
      '💡 工业板卡经典黄金搭档：先用 Buck 把 24V/12V 高效降到 5V/3.8V，后面再挂 LDO 降到干净的 3.3V 给 MCU 和模拟电路！',
      '（提示：可在「核心电路」里直接对比《LDO 线性稳压》和《Buck 同步降压》，或到「工程计算器」算 LDO 温升。）',
    ].join('\n\n');
  }

  if (/零基础|怎么学|路线|合格.*硬件工程师|学习顺序/.test(q)) {
    return [
      '零基础成长为合格硬件工程师的 4 步实战路线（本平台已按此编排）：',
      '1. 先补齐底层直觉（阶段 0 共 6 节）：彻底搞懂电压/电流/电阻电容、电源选型、MCU 最小系统、5 大接口和看 Datasheet。',
      '2. 吃透 40 套高频核心电路（左侧「核心电路」）：先刷完标有「基础必备」的 20+ 套电路，默认打开「零基础白话模式」，记住每套电路的作用、类比和选值公式。',
      '3. 从最简单板子开始照画（左侧「实战工坊」Level 0 → Level 3）：先画 Type-C 转串口小板找手感，再进阶 STM32 最小系统、工业 Modbus 采集板，最后挑战高速多电源主板。',
      '4. 熟练 Cadence 工具与排错（阶段 1-6 + 速查/DRC）：掌握 OrCAD 建库画图、出网表修 DRC、Allegro 叠层/布线/出 Gerber，以及首板限流上电 Debug。',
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
      /这(个|套|里|边|电路)|当前|再讲|大白话|不懂|原理|作用|干啥|没它|不加|怎么算|公式|电阻|电容|坑|画错|注意|术语|黑话/.test(
        q
      );

    if (asksCurrentCircuit) {
      if (/作用|干啥|没它|不加/.test(q)) {
        return [
          `关于【${block.title}】的作用：`,
          `• 核心作用：${beg?.plainRole ?? block.summary}`,
          beg ? `• 生活类比：${beg.analogy}` : '',
          `• 如果省掉或画错会怎样：\n${block.ifWrong.map((w, i) => `  ${i + 1}. ${w}`).join('\n')}`,
        ]
          .filter(Boolean)
          .join('\n\n');
      }

      if (/公式|怎么算|阻值|多大|电阻|电容|参数|选型/.test(q)) {
        const formulaText = block.formulas
          .map((f) => `• ${f.name}\n  公式：${f.expr}\n  算例：${f.example}`)
          .join('\n\n');
        const partsText = block.keyParts
          .map((p) => `• ${p.part}：推荐 ${p.value}（${p.role}）`)
          .join('\n');
        return `【${block.title}】关键参数计算与选型：\n\n${formulaText}\n\n常用选值参考：\n${partsText}`;
      }

      if (/坑|画错|注意|orcad|pcb|layout/i.test(q)) {
        return [
          `【${block.title}】最容易踩的坑与落地规范：`,
          block.ifWrong.map((w, i) => `${i + 1}. ${w}`).join('\n'),
          `选型底线：\n${block.designSpecs.map((s) => `• ${s}`).join('\n')}`,
          `OrCAD / Allegro 建议：${block.orcadTip}`,
        ].join('\n\n');
      }

      // Default: slow-motion plain explanation + glossary
      return [
        `我用最通俗的方式再带你过一遍【${block.title}】：`,
        beg ? `💡 先记一个类比：${beg.analogy}` : '',
        `🔍 电流/信号慢镜头：\n${(beg?.stepByStep ?? block.howItWorks).map((s, i) => `${i + 1}. ${s}`).join('\n')}`,
        beg
          ? `📖 关键名词翻译：\n${beg.glossary.map((g) => `• ${g.term}：${g.plain}`).join('\n')}`
          : '',
      ]
        .filter(Boolean)
        .join('\n\n');
    }
  }

  // 2. Check context-specific quick intents when viewing a Lesson
  if (ctx.section === 'curriculum') {
    const lesson = LESSONS.find((l) => l.id === ctx.lessonId);
    if (lesson && /这节|本节|重点|总结|踩坑|错|实操|步骤|名词|翻译|核心电路/.test(q)) {
      if (/坑|错/.test(q)) {
        return `【${lesson.code} ${lesson.title}】高频踩坑清单：\n\n${lesson.pitfalls
          .map((p, i) => `${i + 1}. ${p}`)
          .join('\n')}`;
      }
      if (/名词|术语|翻译/.test(q)) {
        return `【${lesson.code} ${lesson.title}】核心概念白话拆解：\n\n${lesson.concepts
          .map((c, i) => `${i + 1}. ${c.title}\n   ${c.body}`)
          .join('\n\n')}`;
      }
      if (/核心电路|看哪套/.test(q)) {
        return `学完【${lesson.code} ${lesson.title}】后，建议切到左侧「核心电路」里筛「基础必备」优先精读相关电路（比如电源类先看 LDO / Buck / PMOS防反接，MCU 类先看去耦 / 复位 / 晶振，接口类先看 I2C / USB-C / RS485），并打开顶部的「零基础白话模式」对着原理图逐个元件过一遍！`;
      }
      return [
        `【${lesson.code} ${lesson.title}】核心提炼：`,
        `🎯 学习目标：\n${lesson.objectives.map((o) => `• ${o}`).join('\n')}`,
        `🔧 Cadence 实操主线：\n${lesson.cadenceSteps.map((s, i) => `${i + 1}. ${s.menuPath} — ${s.detail}`).join('\n')}`,
        `🧪 课后练习：${lesson.practiceTask}`,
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
      `为你匹配到核心电路【${b.title}】：`,
      `🎯 核心作用：${beg?.plainRole ?? b.summary}`,
      beg ? `💡 类比理解：${beg.analogy}` : '',
      `🔍 工作原理慢镜头：\n${(beg?.stepByStep ?? b.howItWorks).slice(0, 3).map((s, i) => `${i + 1}. ${s}`).join('\n')}`,
      `📐 关键公式：${b.formulas[0]?.name} → ${b.formulas[0]?.expr}`,
      `（提示：如需针对具体数字或自定义电路自由追问，可点右上角 ⚙ 配置你的 Gemini / DeepSeek API Key 开启真 AI 对话！）`,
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
  const systemPrompt = [
    '你是一位极有耐心、擅长带零基础硬件新人的资深板级硬件工程师与 Cadence（OrCAD / Allegro）导师。',
    '教学原则：',
    '1. 先用大白话和生活化类比让新人 10 秒听懂“作用和直觉”，绝不一开始就堆晦涩术语；',
    '2. 遇到任何专业名词（如 Vgs、虚短、占空比、开漏、ESR、续流、共模等）顺手用括号给一句白话翻译；',
    '3. 结合学生当前正在阅读的页面内容直接回答，给出具体的阻容数值例子和新手易踩坑提醒；',
    '4. 回复条理清晰、简洁友好，纯中文输出。',
    '',
    '=== 学生当前正在学习的页面上下文 ===',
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
          generationConfig: { temperature: 0.4 },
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
    return reply;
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
        temperature: 0.4,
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
  return reply;
}

export function buildCopyableHandoffPrompt(question: string, ctx: StudyContext): string {
  const resolved = resolveStudyContext(ctx);
  const q = question.trim() || '请用零基础大白话再帮我拆解一下当前这部分原理，哪里没懂我继续追问。';
  return `【来自 Cadence 硬件学习平台的提问】\n当前学习位置：${resolved.badge} — ${resolved.title}\n我的问题：${q}`;
}
