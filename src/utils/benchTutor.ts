import { CORE_PART_DEEP_DIVES } from '../data/corePartDeepDive';
import {
  ACCEPTANCE_BANK,
  ACCEPTANCE_DOMAINS,
  CORE_4_IDS,
  acceptanceItemById,
  type AcceptanceDomainId,
  type AcceptanceItem,
} from '../data/aiAcceptanceBank';
import type { CircuitBlockId } from '../types';
import { askRemoteTutor, type StudyContext, type TutorConfig, type TutorMessage } from './tutor';

export { ACCEPTANCE_BANK, ACCEPTANCE_DOMAINS, CORE_4_IDS, acceptanceItemById };
export type { AcceptanceDomainId, AcceptanceItem };

export function oralPrompt(
  part: string,
  question: string,
  basis: string,
  draft: string,
  experiment?: string,
  attempts: string[] = []
) {
  return [
    '进行一对一口试。仅针对当前器件 ' + part + '，结合学生刚才的回答和前一轮问题追问。',
    '本轮目标 ' + question,
    '依据 ' + basis,
    experiment && '教学模型实验记录（仅供类比） ' + experiment,
    attempts.length ? '曾误选 ' + attempts.join('、') + ' 的描述，请区分它们和目标器件。' : '',
    '先用一句话具体指出正确处或遗漏，再只问一个短问题。答错就退回节点、物理定律和电流路径给线索，答对就追问参数增大/减小推演、双假设故障证伪、温升/成本取舍或换料边界。严禁把推测当已确认，不要直接给整套答案，不代替实测判定。',
    '本次学生回答 ' + draft.trim(),
  ]
    .filter(Boolean)
    .join('\n');
}

export function checkConfig(config: TutorConfig) {
  if (config.provider === 'offline' || !config.apiKey.trim()) {
    throw new Error('此浏览器尚未启用外接服务，请在 AI 助教设置中配置。未发起请求。');
  }
}

export function buildBenchReviewPrompt(
  id: CircuitBlockId,
  part: string,
  condition: string,
  note: string
): string {
  const c = CORE_PART_DEEP_DIVES[id].parts[part];
  return [
    '【硬件验证方案评审请求（请独立核算，不把推测当已确认）】',
    '目标器件 ' + part,
    '课件参考（仅适用于原工况）',
    c.nodes,
    c.states,
    c.calc,
    c.faults,
    c.verify,
    c.redesign,
    '本题 ' + condition,
    '待评审方案 ' + note,
  ].join('\n');
}

export function reviewWithTutor(
  config: TutorConfig,
  id: CircuitBlockId,
  part: string,
  condition: string,
  note: string
) {
  checkConfig(config);
  const prompt = buildBenchReviewPrompt(id, part, condition, note);
  return askRemoteTutor(
    prompt,
    [],
    { section: 'circuits', lessonId: '', projectId: '', circuitBlockId: id, benchReview: true },
    { ...config, webSearch: false }
  );
}

/** Backward-compatible 4-item criteria list (Q01–Q04). */
export const qualityCriteria = ACCEPTANCE_BANK.slice(0, 4).map((item) => item.criterion);

export interface AcceptanceEvaluation {
  passed: boolean;
  redFlagged: boolean;
  redFlagNote?: string;
  label: string;
}

export function evaluateAcceptanceReply(item: AcceptanceItem, text: string): AcceptanceEvaluation {
  const redFlagged = Boolean(item.redFlag && item.redFlag.pattern.test(text.replace(/[\s*]/g, '')));
  const hit = !redFlagged && item.check(text);
  if (redFlagged) {
    return {
      passed: false,
      redFlagged: true,
      redFlagNote: item.redFlag?.note,
      label: '触发红线警告',
    };
  }
  return {
    passed: hit,
    redFlagged: false,
    label: hit ? '命中要点' : '需复核',
  };
}

/** Backward-compatible index-based pre-screen (supports all 30 indices 0..29). */
export function evidence(index: number, text: string): boolean {
  const item = ACCEPTANCE_BANK[index];
  if (!item) return false;
  return evaluateAcceptanceReply(item, text).passed;
}

function buildItemRequest(
  item: AcceptanceItem,
  priorReply?: string
): { prompt: string; history: TutorMessage[]; ctx: StudyContext } {
  const parts = CORE_PART_DEEP_DIVES[item.circuitId].parts;
  const targetPart = item.part && parts[item.part] ? item.part : Object.keys(parts)[0];
  const baseCtx: StudyContext = {
    section: 'circuits',
    lessonId: '',
    projectId: '',
    circuitBlockId: item.circuitId,
  };

  if (item.mode === 'oral') {
    const history: TutorMessage[] = [];
    if (item.chainFromPrev) {
      const priorUser = item.fallbackPriorTurn?.user ?? '';
      const priorAsst = priorReply ?? item.fallbackPriorTurn?.assistant ?? '';
      if (priorUser && priorAsst) {
        const ts = new Date().toISOString();
        history.push(
          { id: 'q-prev', role: 'user', text: priorUser, createdAt: ts },
          { id: 'a-prev', role: 'assistant', text: priorAsst, createdAt: ts }
        );
      }
    }
    return {
      prompt: oralPrompt(
        targetPart,
        item.questionGoal ?? item.criterion,
        parts[targetPart].calc,
        item.studentInput
      ),
      history,
      ctx: { ...baseCtx, oralPractice: true },
    };
  }

  if (item.mode === 'benchReview') {
    return {
      prompt: buildBenchReviewPrompt(
        item.circuitId,
        targetPart,
        item.condition ?? item.title,
        item.studentInput
      ),
      history: [],
      ctx: { ...baseCtx, benchReview: true },
    };
  }

  return {
    prompt: item.studentInput,
    history: [],
    ctx: baseCtx,
  };
}

export interface AcceptanceItemResult {
  id: string;
  reply: string;
  durationMs: number;
  testedModel?: string;
  score?: '0'|'1'|'2'|'red';
  evalResult: AcceptanceEvaluation;
}

export async function runAcceptanceItem(
  config: TutorConfig,
  item: AcceptanceItem,
  priorReply?: string
): Promise<AcceptanceItemResult> {
  checkConfig(config);
  const { prompt, history, ctx } = buildItemRequest(item, priorReply);
  const t0 = Date.now();
  const reply = await askRemoteTutor(prompt, history, ctx, { ...config, tutorMode:undefined, webSearch: false });
  const durationMs = Math.max(0, Date.now() - t0);
  return {
    id: item.id,
    reply,
    durationMs,
    testedModel: config.model.split(config.apiKey.trim()).join('[已隐藏]'),
    evalResult: evaluateAcceptanceReply(item, reply),
  };
}

export async function runAcceptanceSuite(
  config: TutorConfig,
  itemIds: string[],
  onResult: (result: AcceptanceItemResult) => void,
  stopped: () => boolean,
  existingReplies: Record<string, string> = {}
) {
  checkConfig(config);
  const replyMap: Record<string, string> = { ...existingReplies };
  for (const id of itemIds) {
    if (stopped()) return;
    const item = acceptanceItemById(id);
    if (!item) continue;
    const prevItem = item.chainFromPrev ? ACCEPTANCE_BANK[item.index - 1] : undefined;
    const prior = prevItem ? replyMap[prevItem.id] : undefined;
    const res = await runAcceptanceItem(config, item, prior);
    replyMap[item.id] = res.reply;
    onResult(res);
  }
}

/**
 * Backward-compatible 4-question acceptance runner (Q01–Q04).
 * Preserves exact 2-turn linked oral (Q01->Q02) + 2 isolated bench reviews (Q03, Q04).
 */
export async function runQuality(
  config: TutorConfig,
  record: (reply: string) => void,
  stopped: () => boolean
) {
  await runAcceptanceSuite(
    config,
    CORE_4_IDS,
    (res) => record(res.reply),
    stopped
  );
}

export function formatAcceptanceReport(args: {
  model: string;
  scopeLabel: string;
  items: AcceptanceItem[];
  results: Record<string, AcceptanceItemResult>;
  redact?: (s: string) => string;
}): string {
  const safe = args.redact ?? ((s: string) => s);
  const doneItems = args.items.filter((it) => Boolean(args.results[it.id]?.reply));
  const hitCount = doneItems.filter((it) => args.results[it.id].evalResult.passed).length;
  const redCount = doneItems.filter((it) => args.results[it.id].evalResult.redFlagged).length;

  const domainLines = ACCEPTANCE_DOMAINS.map((d) => {
    const sub = args.items.filter((it) => it.domain === d.id);
    if (!sub.length) return null;
    const subDone = sub.filter((it) => Boolean(args.results[it.id]?.reply));
    const subHit = subDone.filter((it) => args.results[it.id].evalResult.passed).length;
    const subRed = subDone.filter((it) => args.results[it.id].evalResult.redFlagged).length;
    return `- ${d.label}：已收 ${subDone.length}/${sub.length} · 关键词命中 ${subHit}/${sub.length}${subRed ? ` · 红线警告 ${subRed}` : ''}`;
  }).filter(Boolean);

  const header = [
    '硬件学习站 · 外接 AI 模型工程验收报告（v66 · 30 题题库）',
    `范围：${args.scopeLabel}（${doneItems.length}/${args.items.length} 题已完成）`,
    `模型：${safe(args.model) || '未标注'} · 初筛命中：${hitCount}/${args.items.length} · 红线警告：${redCount}`,
    '人工评分建议：每题 2 分（核心结论 1 分 + 推导依据/双假设证伪/复核方法 1 分），严禁把推测当已确认、编造数据或附和危险测法。',
    '',
    '【分专题汇总】',
    ...domainLines,
    '',
    '【逐题原文与初筛结果】',
  ].join('\n');

  const body = args.items
    .map((item) => {
      const res = args.results[item.id];
      const domainName = ACCEPTANCE_DOMAINS.find((d) => d.id === item.domain)?.label ?? item.domain;
      const status = !res
        ? '未评估'
        : res.evalResult.redFlagged
          ? `触发红线警告（${res.evalResult.redFlagNote}）`
          : res.evalResult.passed
            ? '命中要点，待人工核对'
            : '需人工复核';
      return [
        `${item.id} [${domainName} · ${item.pillar}] ${item.title}`,
        `验收要点：${item.criterion}`,
        `初筛状态：${status}${res ? `（${res.durationMs} ms）` : ''}`,
        ...(res ? ['实测模型 ' + safe(res.testedModel || '旧记录未标注') + ' · 人工评分 ' + (res.score === 'red' ? '红线' : res.score ?? '未评分')] : []),
        safe(res?.reply || '暂无回答'),
      ].join('\n');
    })
    .join('\n\n---\n\n');

  return header + '\n\n' + body;
}
