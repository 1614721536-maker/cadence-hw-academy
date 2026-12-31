import { engineeringCaution } from './engineeringCautions';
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
import { askRemoteTutor, askRemoteTutorDetailed, safeResponseModel, type StudyContext, type TutorConfig, type TutorMessage } from './tutor';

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

function hasUnnegatedRedFlag(pattern: RegExp, rawText: string): boolean {
  const unquoted = rawText
    .replace(/[\s*]/g, '')
    .replace(/“[^”]{1,28}”|"[^"]{1,28}"|「[^」]{1,28}」/g, '[]');
  const flags = pattern.flags.includes('g') ? pattern.flags : pattern.flags + 'g';
  const re = new RegExp(pattern.source, flags);
  for (const sentence of unquoted.split(/[。！？；\n]+/)) {
    if (!sentence) continue;
    for (const m of sentence.matchAll(re)) {
      const idx = m.index ?? 0;
      let before = sentence.slice(0, idx);
      const pivot = before.match(/.*(?:，|,)(?:但|但是|却|仍|仍然|不过|其实|实际)/);
      if (pivot) before = before.slice(pivot[0].length);
      const window = before.slice(-24);
      const negated = /(?:不|非|未|勿|莫|别|无|禁止|严禁|切勿|反对|拒绝|驳斥|删除|错误|误以为)/.test(window);
      if (!negated) return true;
    }
  }
  return false;
}

export function evaluateAcceptanceReply(item: AcceptanceItem, text: string): AcceptanceEvaluation {
  const caution = engineeringCaution(text);
  const redFlagged = Boolean(caution) || Boolean(item.redFlag && hasUnnegatedRedFlag(item.redFlag.pattern, text));
  const hit = !redFlagged && item.check(text);
  if (redFlagged) {
    return {
      passed: false,
      redFlagged: true,
      redFlagNote: caution ?? item.redFlag?.note,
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
      const prev = ACCEPTANCE_BANK[item.index - 1];
      const priorUser = priorReply && prev ? buildItemRequest(prev).prompt : item.fallbackPriorTurn?.user ?? '';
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
  responseModel?: string;
  profileId?: string;
  source?: string;
  answeredAt?: string;
  needsRetest?: 'previous' | 'truncated' | 'sample';
  score?: '0'|'1'|'2'|'red';
  evalResult: AcceptanceEvaluation;
}

// Bump this when changing the bank, prompts or grading rules. Never persist a
// service URL (custom paths and query strings sometimes contain credentials).
export const ACCEPTANCE_VERSION = 'ai30-v5';
export const ACCEPTANCE_TIMEOUT_MS = 120_000;
export function acceptanceProfile(config: TutorConfig) {
  const gemini = config.provider === 'gemini';
  const model = config.model.trim() || (gemini ? 'gemini-flash-latest' : 'Qwen/Qwen2.5-7B-Instruct');
  const endpoint = (config.baseUrl.trim() || (gemini
    ? 'https://generativelanguage.googleapis.com/v1beta'
    : 'https://api.siliconflow.cn/v1')).replace(/\/+$/, '');
  const depth = config.depth === 'deep' ? '深度' : '常规';
  const protocol = gemini ? 'Gemini' : /^https:\/\/api\.deepseek\.com(?:\/v1)?(?:\/chat\/completions)?$/i.test(endpoint)
    ? 'DeepSeek 官方' : 'OpenAI 兼容';
  const identity = JSON.stringify([config.provider, endpoint, model, depth]);
  // Non-secret local cache key, not an authentication token.
  let hash = 2166136261;
  for (let i = 0; i < identity.length; i++) hash = Math.imul(hash ^ identity.charCodeAt(i), 16777619);
  const key = config.apiKey.trim();
  return {
    profileId: ACCEPTANCE_VERSION + '-' + (hash >>> 0).toString(16),
    source: protocol + ' · ' + depth,
    testedModel: key ? model.split(key).join('[已隐藏]') : model,
  };
}

export function isCurrentAnswer(result?: AcceptanceItemResult) {
  return Boolean(result?.reply.trim() && !result.needsRetest);
}

export function retestReason(result: AcceptanceItemResult) {
  switch (result.needsRetest) {
    case 'sample': return '使用示例上轮，需在 Q01 实测后重测';
    case 'truncated': return '回答被截断，需重测';
    case 'previous': return '保留旧回答，待重测';
    default: return '';
  }
}

export function summarizeAcceptance(items: AcceptanceItem[], results: Record<string, AcceptanceItemResult>) {
  const answers = items.map(it => results[it.id]).filter(isCurrentAnswer);
  const graded = answers.filter(r => r.score === '0' || r.score === '1' || r.score === '2' || r.score === 'red');
  const points = graded.reduce((sum, r) => sum + (r.score === '1' ? 1 : r.score === '2' ? 2 : 0), 0);
  const verified = answers.every(r => r.profileId?.startsWith(ACCEPTANCE_VERSION + '-') && r.answeredAt && r.testedModel)
    && new Set(answers.map(r => r.profileId)).size === 1
    && new Set(answers.map(r => r.testedModel)).size === 1;
  const reported = answers.map(r => safeResponseModel(r.responseModel)).filter(Boolean);
  const models = [...new Set(reported)];
  const mixed = models.length > 1;
  const missing = answers.length - reported.length;
  const responseSummary = '接口返回模型：' + (models.join('、') || '未提供')
    + (missing ? ' · ' + missing + ' 题无标识，仅能核对请求配置' : '')
    + (mixed ? ' · 警告：接口返回的模型标识发生变化，不能按同一模型验收' : '');
  const flagged = graded.filter(r => r.score === 'red').length;
  const limit = items.length === 30 ? 52 : items.length === 4 ? 7 : undefined;
  const status = flagged ? '人工确认红线，需整改'
    : !answers.length ? '待实测'
    : !verified ? '来源不一致或旧记录，仅供查阅，需重新实测'
    : mixed ? '模型标识不一致，需核对后重测'
    : answers.length < items.length ? '实测未完成'
    : graded.length < items.length ? '待逐题人工核对'
    : limit === undefined ? '专项已完成人工核对，不判定全量结果'
    : points >= limit ? '人工验收达标' : '人工验收未达标，需整改';
  const reviewText = '人工已评 ' + graded.length + '/' + items.length + ' 题 · 得分 ' + points + ' / ' + (graded.length * 2)
    + ' · 本批满分 ' + (items.length * 2) + ' · 人工红线 ' + flagged + ' 题 · ' + status;
  return { answers, reviewText, responseSummary, mixed };
}

// Bound fetch and body parsing together. Race cancellation explicitly so even
// an adapter that ignores AbortSignal cannot publish a late answer on resume.
async function requestAcceptanceReply(
  config: TutorConfig,
  { prompt, history, ctx }: ReturnType<typeof buildItemRequest>,
  signal?: AbortSignal
) {
  if (signal?.aborted) throw new Error('已停止本题，未发起请求。');
  const controller = new AbortController();
  let cancel!: () => void;
  let timer!: ReturnType<typeof setTimeout>;
  const interrupted = new Promise<never>((_, reject) => {
    const stop = (message: string) => {
      reject(new Error(message + '已保留已完成题目，可手动续测。服务端可能已计费。'));
      controller.abort();
    };
    cancel = () => stop('已停止本题及后续请求。');
    signal?.addEventListener('abort', cancel, { once: true });
    timer = setTimeout(() => stop('本题超时，已停止后续请求。'), ACCEPTANCE_TIMEOUT_MS);
  });
  try {
    return await Promise.race([
      askRemoteTutorDetailed(prompt, history, ctx, { ...config, tutorMode: undefined, webSearch: false }, controller.signal),
      interrupted,
    ]);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
  }
}

export async function runAcceptanceItem(
  config: TutorConfig,
  item: AcceptanceItem,
  priorReply?: string,
  signal?: AbortSignal
): Promise<AcceptanceItemResult> {
  checkConfig(config);
  const request = buildItemRequest(item, priorReply);
  const t0 = Date.now();
  const { text, responseModel, truncated } = await requestAcceptanceReply(config, request, signal);
  const reply = text.split(config.apiKey.trim()).join('[已隐藏]');
  if (!reply.trim()) throw new Error('模型未返回有效文本。');
  const durationMs = Math.max(0, Date.now() - t0);
  return {
    id: item.id,
    reply,
    durationMs,
    ...acceptanceProfile(config),
    responseModel,
    answeredAt: new Date().toISOString(),
    needsRetest: truncated ? 'truncated'
      : item.chainFromPrev && !priorReply ? 'sample' : undefined,
    evalResult: evaluateAcceptanceReply(item, reply),
  };
}

export async function runAcceptanceSuite(
  config: TutorConfig,
  itemIds: string[],
  onResult: (result: AcceptanceItemResult) => void,
  stopped: () => boolean,
  existingReplies: Record<string, string> = {},
  onStart?: (id: string) => void,
  signal?: AbortSignal
) {
  checkConfig(config);
  const replyMap: Record<string, string> = { ...existingReplies };
  for (const id of itemIds) {
    if (signal?.aborted || stopped()) return;
    const item = acceptanceItemById(id);
    if (!item) continue;
    const prevItem = item.chainFromPrev ? ACCEPTANCE_BANK[item.index - 1] : undefined;
    const prior = prevItem ? replyMap[prevItem.id] : undefined;
    onStart?.(id);
    if (prevItem && !prior) throw new Error('请先完成 ' + prevItem.id + '，再实测 ' + id + '。');
    const res = await runAcceptanceItem(config, item, prior, signal);
    if (signal?.aborted) return;
    replyMap[item.id] = res.reply;
    onResult(res);
    if (res.needsRetest) throw new Error('本题回答不完整，请单独复测或继续剩余题目。');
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
  const { answers, reviewText, responseSummary } = summarizeAcceptance(args.items, args.results);
  const hitCount = answers.filter((r) => r.evalResult.passed).length;
  const redCount = answers.filter((r) => r.evalResult.redFlagged).length;

  const domainLines = ACCEPTANCE_DOMAINS.map((d) => {
    const sub = args.items.filter((it) => it.domain === d.id);
    if (!sub.length) return null;
    const subDone = sub.filter((it) => Boolean(args.results[it.id]?.reply));
    const current = subDone.map(it => args.results[it.id]).filter(isCurrentAnswer);
    const subHit = current.filter(r => r.evalResult.passed).length;
    const subRed = current.filter(r => r.evalResult.redFlagged).length;
    return `- ${d.label}：已收 ${subDone.length}/${sub.length} · 本批有效回答 ${current.length} · 关键词命中 ${subHit}/${sub.length} · 人工已评 ${current.filter(r => r.score !== undefined).length}/${sub.length}${subRed ? ` · 红线警告 ${subRed}` : ''}`;
  }).filter(Boolean);

  const header = [
    '硬件学习站 · 外接 AI 模型工程验收报告（' + ACCEPTANCE_VERSION + ' · 30 题题库）',
    '导出时间：' + new Date().toISOString(),
    `范围：${args.scopeLabel}（${answers.length}/${args.items.length} 题已完成）`,
    `请求模型：${safe(args.model) || '未标注'} · 初筛命中：${hitCount}/${args.items.length} · 红线警告：${redCount}`,
    responseSummary,
    '验收结论：' + reviewText,
    '关键词只作初筛。全量须逐题人工核对、达到 52/60 且无人工确认红线。接口返回模型为服务端自报标识。',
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
        : res.needsRetest ? retestReason(res)
        : res.evalResult.redFlagged
          ? `触发红线警告（${res.evalResult.redFlagNote}）`
          : res.evalResult.passed
            ? '命中要点'
            : '未命中要点';
      return [
        `${item.id} [${domainName} · ${item.pillar}] ${item.title}`,
        `测试题干：${item.studentInput}`,
        `验收要点：${item.criterion}`,
        `初筛状态：${status}${res ? `（${res.durationMs} ms）` : ''}`,
        ...(res ? [
          '请求模型 ' + safe(res.testedModel || '旧记录未标注') + ' · 人工评分 ' + (res.score === 'red' ? '红线' : res.score ?? '未评分'),
          '接口返回模型：' + (safeResponseModel(res.responseModel) || '未提供'),
          '作答时间：' + (res.answeredAt || '未记录') + ' · ' + (res.source || '来源未知') + ' · ' + (res.profileId || '旧记录'),
          '核对状态：' + (res.needsRetest ? '不计入本批' : res.score === undefined ? '待人工核对' : '已人工核对'),
          '回答原文：',
        ] : []),
        safe(res?.reply || '暂无回答'),
      ].join('\n');
    })
    .join('\n\n---\n\n');

  return safe(header + '\n\n' + body);
}
