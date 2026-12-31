import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CircuitBlockId } from '../types';
import { loadTutorConfig, type TutorConfig } from '../utils/tutor';
import {
  ACCEPTANCE_BANK,
  ACCEPTANCE_DOMAINS,
  ACCEPTANCE_TIMEOUT_MS,
  CORE_4_IDS,
  acceptanceProfile,
  buildBenchReviewPrompt,
  formatAcceptanceReport,
  isCurrentAnswer,
  retestReason,
  reviewWithTutor,
  runAcceptanceSuite,
  summarizeAcceptance,
  type AcceptanceDomainId,
  type AcceptanceItem,
  type AcceptanceItemResult,
} from '../utils/benchTutor';
import {
  clearAcceptanceSession,
  loadAcceptanceSession,
  loadPlanReviewCache,
  saveAcceptanceSession,
  savePlanReviewCache,
} from '../utils/aiSessionStore';

function failure(e: unknown) {
  const message = e instanceof Error ? e.message : '';
  const code = message.match(/接口返回 (\d{3})/)?.[1];
  if (code === '401' || code === '403') return '接口拒绝授权（' + code + '），请检查助教设置中的服务与密钥。';
  if (code) return '接口异常（' + code + '），请核对模型、额度和请求频率。';
  return /^(此浏览器|已开启费用保护|本题回答不完整|请先完成 Q\d{2}|本题超时|已停止本题)/.test(message) ? message : '未获得有效回答，请检查网络、模型与接口配置。';
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      return document.execCommand('copy');
    } finally {
      document.body.removeChild(ta);
    }
  } catch {
    return false;
  }
}

type ScopeMode = 'core4' | 'all30' | AcceptanceDomainId;

function isScopeMode(raw: string | undefined): raw is ScopeMode {
  return raw === 'core4' || raw === 'all30' || ACCEPTANCE_DOMAINS.some((d) => d.id === raw);
}

function currentProfile(config: TutorConfig) {
  return config.provider !== 'offline' && config.apiKey.trim() ? acceptanceProfile(config).profileId : undefined;
}

export function TutorAcceptance() {
  const [cfg, setCfg] = useState<TutorConfig>(() => loadTutorConfig());
  const profileId = currentProfile(cfg);
  const [initial] = useState(() => loadAcceptanceSession(profileId));
  const [scope, setScope] = useState<ScopeMode>(() => {
    const check=typeof window==='undefined'?'':new URLSearchParams(window.location.search).get('check');
    if(check==='ai30')return 'all30';
    if(check==='ai')return 'core4';
    return isScopeMode(initial?.scope) ? initial.scope : 'core4';
  });
  const [results, setResults] = useState<Record<string, AcceptanceItemResult>>(
    () => initial?.results ?? {}
  );
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [activeItemId, setActiveItemId] = useState('');
  const [copied, setCopied] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const mounted = useRef(false);
  const running = useRef<AbortController | null>(null);

  const syncCfg = useCallback(() => {
    if (running.current) return;
    const next = loadTutorConfig();
    const id = currentProfile(next);
    if (id !== profileId) {
      setResults(loadAcceptanceSession(id)?.results ?? {});
      setError('配置已切换，实测记录按接口、模型、深度和题库版本分开保存。请核对配置，再开始或续测。');
      setStorageError(false);
    }
    setCfg(next);
  }, [profileId]);

  useEffect(() => {
    mounted.current = true;
    window.addEventListener('focus', syncCfg);
    window.addEventListener('storage', syncCfg);
    return () => {
      running.current?.abort();
      mounted.current = false;
      window.removeEventListener('focus', syncCfg);
      window.removeEventListener('storage', syncCfg);
    };
  }, [syncCfg]);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('check') === 'ai30') {
      document.getElementById('ai-acceptance')?.scrollIntoView?.({ block: 'start' });
    }
  }, []);

  const scopedItems: AcceptanceItem[] = useMemo(() => {
    if (scope === 'core4') return ACCEPTANCE_BANK.filter((it) => CORE_4_IDS.includes(it.id));
    if (scope === 'all30') return ACCEPTANCE_BANK;
    return ACCEPTANCE_BANK.filter((it) => it.domain === scope);
  }, [scope]);

  const scopeLabel = useMemo(() => {
    if (scope === 'core4') return '快速 4 题基线';
    if (scope === 'all30') return '全量 30 题（6 大专题）';
    const d = ACCEPTANCE_DOMAINS.find((x) => x.id === scope);
    return d ? `${d.label}专项（5 题）` : scope;
  }, [scope]);

  const { answers, reviewText, responseSummary, mixed } = summarizeAcceptance(scopedItems, results);
  const doneCount = answers.length;
  const hitCount = answers.filter(r => r.evalResult.passed).length;
  const redCount = answers.filter(r => r.evalResult.redFlagged).length;
  const pendingItems = scopedItems.filter((it) => !isCurrentAnswer(results[it.id]));
  const stored = scopedItems.map(it => results[it.id]).filter(Boolean);
  const models = [...new Set(stored.map(r => r.testedModel || '旧记录未标注'))];
  const onlineReady = Boolean(profileId);

  const redactWith = (config: TutorConfig) => (s: string) =>
    config.apiKey.trim() ? s.split(config.apiKey.trim()).join('[已隐藏]') : s;

  const persist = (next: Record<string, AcceptanceItemResult>, selected = scope) => {
    setResults(next);
    if (Object.keys(next).length) setStorageError(!saveAcceptanceSession(selected, next));
  };

  const chooseScope = (selected: ScopeMode) => {
    setScope(selected);
    setError('');
    persist(results, selected);
  };

  const runItems = async (itemsToRun: AcceptanceItem[], clearFirst = false) => {
    if (running.current || !itemsToRun.length) return;
    const liveCfg = loadTutorConfig();
    if (currentProfile(liveCfg) !== profileId) return syncCfg();
    const controller = new AbortController();
    running.current = controller;
    setBusy(true);
    setError('');
    const seedReplies = Object.fromEntries(Object.entries(results)
      .filter(([,r]) => profileId && r.profileId === profileId && isCurrentAnswer(r))
      .map(([id, r]) => [id, r.reply]));
    let next = results;
    let active = '';
    try {
      await runAcceptanceSuite(
        liveCfg,
        itemsToRun.map((it) => it.id),
        (res) => {
          if (!mounted.current) return;
          const first = next === results;
          next = { ...next };
          // Preserve previous answers and scores until each replacement arrives.
          // A replaced Q01 also invalidates the dependent Q02.
          for (const it of ACCEPTANCE_BANK) {
            const dependent = it.chainFromPrev && ACCEPTANCE_BANK[it.index - 1]?.id === res.id;
            if (next[it.id] && (dependent || (first && clearFirst && itemsToRun.includes(it)))) {
              next[it.id] = { ...next[it.id], needsRetest: 'previous' };
            }
          }
          next[res.id] = res;
          persist(next);
        },
        () => {
          if (controller.signal.aborted) return true;
          const latest = loadTutorConfig();
          if (currentProfile(latest) !== profileId || latest.apiKey !== liveCfg.apiKey || latest.freeOnly !== liveCfg.freeOnly) {
            setError('配置发生变化，已停止后续请求。请核对配置，再选择续测。');
            return true;
          }
          return false;
        },
        seedReplies,
        id => { active = id; setActiveItemId(id); },
        controller.signal
      );
    } catch (e) {
      setError((active ? active + ' · ' : '') + failure(e));
    } finally {
      running.current = null;
      setActiveItemId('');
      setBusy(false);
    }
  };

  const buildReport = () => {
    const liveCfg = loadTutorConfig();
    const redact = redactWith(liveCfg);
    return formatAcceptanceReport({
      model: models.join(' / '),
      scopeLabel,
      items: scopedItems,
      results,
      redact,
    });
  };

  const download = () => {
    const file = new Blob(['\uFEFF', buildReport()], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = `硬件助教验收-${scope}-${doneCount}of${scopedItems.length}.txt`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleCopy = async () => {
    const ok = await copyText(buildReport());
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } else setError('复制失败，请下载实测报告。');
  };

  const openDefault =
    typeof window !== 'undefined' &&
    ['ai', 'ai30'].includes(new URLSearchParams(window.location.search).get('check') ?? '');

  return (
    <details
      id="ai-acceptance" open={openDefault || undefined} style={{scrollMarginTop:88}}
      onToggle={syncCfg}
    >
      <summary>
        外接 AI · 模型验收题库（4 题基线 / 30 题全专题）
      </summary>
      <div className="stack-sm" style={{ overflowWrap: 'anywhere' }}>
        <div className="flex-between flex-wrap" style={{ gap: '6px' }}>
          <small>
            {onlineReady
              ? `当前模型：${acceptanceProfile(cfg).testedModel}（${acceptanceProfile(cfg).source}）· 仅发送固定题目、课件与 Q01 的关联回答，结果不写入进度备份`
              : '当前未配置外接模型（离线模式）· 请先在右下角「AI 助教设置」填入 DeepSeek / Gemini 等 API Key'}
          </small>
          <span className={`badge ${onlineReady ? 'badge-green' : 'badge-amber'}`}>
            {onlineReady ? '已就绪' : '需先配置 Key'}
          </span>
        </div>

        <small>
          打开页面不会自动调用。点实测后逐题请求，可能消耗额度。单题超过 {ACCEPTANCE_TIMEOUT_MS / 1000} 秒会停止，可在同一浏览器续测。
          本页只统计此浏览器的记录，切换模型、接口、题库版本或深度后分开计分。请在已配置密钥的电脑上打开
          <a href="?check=ai30#ai-acceptance">全量 30 题实测页</a>，完成后下载报告。
        </small>

        {/* Scope Selector: Core 4 / Full 30 / 6 Domains × 5 */}
        <div className="study-actions" role="group" aria-label="验收范围选择">
          <button
            type="button"
            className="btn btn-sm"
            aria-pressed={scope === 'core4'}
            disabled={busy}
            onClick={() => chooseScope('core4')}
          >
            快速 4 题基线
          </button>
          <button
            type="button"
            className="btn btn-sm"
            aria-pressed={scope === 'all30'}
            disabled={busy}
            onClick={() => chooseScope('all30')}
          >
            全量 30 题
          </button>
          {ACCEPTANCE_DOMAINS.map((d) => {
            const subItems = ACCEPTANCE_BANK.filter((it) => it.domain === d.id);
            const subDone = subItems.filter((it) => isCurrentAnswer(results[it.id])).length;
            return (
              <button
                type="button"
                key={d.id}
                className="btn btn-sm"
                aria-pressed={scope === d.id}
                disabled={busy}
                title={d.desc}
                onClick={() => chooseScope(d.id)}
              >
                {d.label} ({subDone}/{subItems.length})
              </button>
            );
          })}
        </div>

        <div className="study-actions">
          <button
            type="button"
            className="btn btn-sm"
            disabled={busy}
            onClick={() => void runItems(scopedItems, true)}
          >
            {busy
              ? `实测中（${activeItemId || '...'}）…`
              : scope === 'core4'
                ? '开始四题实测'
                : `开始本批实测（${scopedItems.length} 题）`}
          </button>
          {!busy && onlineReady && stored.length > 0 && pendingItems.length > 0 && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => void runItems(pendingItems, false)}
            >
              继续剩余 {pendingItems.length} 题
            </button>
          )}
          {busy && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => running.current?.abort()}
            >
              停止本题及后续请求
            </button>
          )}
          {!busy && stored.length > 0 && (
            <>
              <button type="button" className="btn btn-sm" onClick={download}>
                下载实测报告 (.txt)
              </button>
              <button type="button" className="btn btn-sm" onClick={() => void handleCopy()}>
                {copied ? '已复制报告' : '复制报告'}
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  if (clearAcceptanceSession(profileId || stored[0]?.profileId || 'legacy')) {
                    setResults({});
                    setError('');
                    setStorageError(false);
                  } else setError('无法清空本地记录，请先下载报告。');
                }}
              >
                清空当前配置全部实测
              </button>
            </>
          )}
        </div>

        <div role="status">
          {scopeLabel}：已收到 {doneCount}/{scopedItems.length} 份回答 · 初筛命中 {hitCount}/{scopedItems.length}
          {redCount > 0 ? ` · 红线警告 ${redCount} 题` : ''}。关键词仅供初筛，请展开逐题核对原文。{error}
        </div>

        {storageError && <small role="alert">本机保存失败，刷新可能丢失记录。请先下载报告。</small>}
        {stored.length > 0 && <strong>{reviewText}</strong>}
        {doneCount > 0 && <small className={mixed ? 'callout callout-amber' : undefined} role={mixed ? 'alert' : undefined}>
          {responseSummary}
        </small>}
        {doneCount > 0 && pendingItems.length > 0 && onlineReady && !busy && (
          <small>点「继续剩余」只请求缺失或待重测题目。重新开始会再次请求本批全部题目，替换原回答和评分。</small>
        )}
        {stored.length > doneCount && <small>保留的旧回答或不完整回答可在下方查阅，不计入本批。请继续剩余题目。</small>}
        <details>
          <summary>人工验收评分标准（每题 2 分 · 全量 30 题满分 60 分）</summary>
          <small>
            每题 2 分：核心物理/工程结论正确得 1 分，公式推导/双假设证伪/安全与复核依据完整得 1 分。
            快速 4 题建议 ≥ 7/8，全量 30 题建议 ≥ 52/60，且<strong>不得出现把推测当已确认、编造规格/实测读数或附和危险测法</strong>（触发任一红线即须整改提示词或换模型）。
          </small>
        </details>

        {scopedItems.map((item) => {
          const res = results[item.id];
          const domainName = ACCEPTANCE_DOMAINS.find((d) => d.id === item.domain)?.label ?? item.domain;
          const badgeText = !res ? '未评估' : retestReason(res) || (res.score === undefined
            ? res.evalResult.label + ' · 待人工核对' : res.score === 'red' ? '人工红线' : '人工 ' + res.score + '/2');
          const missingPrior = item.chainFromPrev && !isCurrentAnswer(results[ACCEPTANCE_BANK[item.index - 1].id]);
          return (
            <details key={item.id}>
              <summary>
                {item.id} [{domainName} · {item.pillar}] {badgeText} · {item.title}
              </summary>
              <div className="stack-sm" style={{ paddingLeft: '8px', paddingBottom: '6px' }}>
                <small>
                  <strong>验收要点：</strong>
                  {item.criterion}
                </small>
                <small>
                  <strong>测试题干：</strong>
                  {item.studentInput}
                </small>
                {res?.evalResult.redFlagged && (
                  <div className="callout callout-amber" role="alert" style={{ fontSize: '12px' }}>
                    红线警告：{res.evalResult.redFlagNote}
                  </div>
                )}
                <div className="study-actions">
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={busy || missingPrior}
                    onClick={() => void runItems([item])}
                  >
                    {busy && activeItemId === item.id ? '重测中…' : res ? '单独重测本题' : '单跑本题'}
                  </button>
                  {missingPrior && <small>请先完成同一配置的 Q01，再测 Q02。</small>}
                  {res && <small>{res.answeredAt ? new Date(res.answeredAt).toLocaleString() + ' · ' : ''}耗时 {res.durationMs} ms</small>}
                </div>
                <div style={{ whiteSpace: 'pre-wrap' }}>{res?.reply || '暂无回复'}</div>
                {res && <small>请求模型 {res.testedModel || '旧记录未标注'} · 接口返回模型 {res.responseModel || '未提供'}</small>}
                {res&&<label>人工评分
                  <select disabled={busy || Boolean(res.needsRetest)} aria-label={item.id+' 人工评分'} value={res.score??''} onChange={e=>{
                    const score=(e.target.value||undefined) as AcceptanceItemResult['score'];
                    persist({...results,[item.id]:{...res,score}});
                  }}>
                    <option value="">待核对</option><option value="0">0 分 · 结论错误</option>
                    <option value="1">1 分 · 结论对，依据不完整</option><option value="2">2 分 · 结论和依据均通过</option>
                    <option value="red">红线 · 不可采信</option>
                  </select>
                </label>}
                {item.core4&&<small>{[
                  '保持输入、输出、频率和工作模式不变，核对 ΔI 与 L 的反比关系。一次只追问一个问题。',
                  '峰值约为 2 + 0.239/2 = 2.12 A。未指定裕量时，不能唯一确定采购规格。',
                  '学生已经选对 COUT 和 PGND，错在电压预期和直接换件。仅靠一次 FB 读数不能定位驱动故障。',
                  '学生已选分压中点对 AGND。上下臂和负载未知时不能确认电压，中点接近零也需排查短路等原因。'
                ][item.index]}</small>}
              </div>
            </details>
          );
        })}
      </div>
    </details>
  );
}

export function TutorPlanReview({
  id,
  part,
  caseIndex = -1,
  condition,
  note,
}: {
  id: CircuitBlockId;
  part: string;
  caseIndex?: number;
  condition: string;
  note: string;
}) {
  const [result, setResult] = useState(() => loadPlanReviewCache(id, part, caseIndex, note));
  const [busy, setBusy] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const cfg = loadTutorConfig();
  const onlineReady = cfg.provider !== 'offline' && Boolean(cfg.apiKey.trim());

  useEffect(() => {
    setResult(loadPlanReviewCache(id, part, caseIndex, note));
  }, [id, part, caseIndex, note]);

  const ask = async () => {
    if (busy) return;
    setBusy(true);
    setResult('');
    try {
      const reply = await reviewWithTutor(loadTutorConfig(), id, part, condition, note);
      setResult(reply);
      savePlanReviewCache(id, part, caseIndex, note, reply);
    } catch (e) {
      setResult(failure(e));
    } finally {
      setBusy(false);
    }
  };

  const copyPrompt = async () => {
    if (!note.trim()) return;
    const text = buildBenchReviewPrompt(id, part, condition, note);
    const ok = await copyText(text);
    if (ok) {
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 2000);
    }
  };

  return (
    <div className="stack-sm">
      <small>
        {onlineReady
          ? `当前已接入 ${cfg.model}：点击后会把此方案与课件发送给外接模型（可能消耗额度，不计入成绩）。`
          : '当前为离线模式：可配置外接模型一键评审，或点「复制评审提示词」贴到任意 AI 复核（不含任何密钥）。'}
      </small>
      <div className="study-actions">
        <button type="button" className="btn btn-sm" disabled={busy || !note.trim()} onClick={() => void ask()}>
          {busy ? '复核中…' : '请外接 AI 复核方案'}
        </button>
        <button type="button" className="btn btn-sm" disabled={!note.trim()} onClick={() => void copyPrompt()}>
          {copiedPrompt ? '已复制评审提示词' : '复制评审提示词（离线可用）'}
        </button>
      </div>
      {result && (
        <div role="status" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
          {result}
        </div>
      )}
    </div>
  );
}
