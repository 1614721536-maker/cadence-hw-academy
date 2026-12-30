import { useEffect, useMemo, useRef, useState } from 'react';
import type { CircuitBlockId } from '../types';
import { loadTutorConfig, type TutorConfig } from '../utils/tutor';
import {
  ACCEPTANCE_BANK,
  ACCEPTANCE_DOMAINS,
  CORE_4_IDS,
  buildBenchReviewPrompt,
  formatAcceptanceReport,
  reviewWithTutor,
  runAcceptanceItem,
  runAcceptanceSuite,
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
  return /^(此浏览器|已开启费用保护)/.test(message) ? message : '未获得有效回答，请检查网络、模型与接口配置。';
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
    document.execCommand('copy');
    document.body.removeChild(ta);
    return true;
  } catch {
    return false;
  }
}

type ScopeMode = 'core4' | 'all30' | AcceptanceDomainId;

function isScopeMode(raw: string | undefined): raw is ScopeMode {
  return raw === 'core4' || raw === 'all30' || ACCEPTANCE_DOMAINS.some((d) => d.id === raw);
}

export function TutorAcceptance() {
  const [scope, setScope] = useState<ScopeMode>(() => {
    const check=typeof window==='undefined'?'':new URLSearchParams(window.location.search).get('check');
    if(check==='ai30')return 'all30';
    if(check==='ai')return 'core4';
    const saved = loadAcceptanceSession();
    return isScopeMode(saved?.scope) ? saved.scope : 'core4';
  });
  const [results, setResults] = useState<Record<string, AcceptanceItemResult>>(
    () => loadAcceptanceSession()?.results ?? {}
  );
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [activeItemId, setActiveItemId] = useState('');
  const [copied, setCopied] = useState(false);
  const [cfg, setCfg] = useState<TutorConfig>(() => loadTutorConfig());
  const stop = useRef(false);

  useEffect(() => {
    saveAcceptanceSession(scope, results);
  }, [scope, results]);

  useEffect(() => {
    const syncCfg = () => setCfg(loadTutorConfig());
    window.addEventListener('focus', syncCfg);
    window.addEventListener('storage', syncCfg);
    return () => {
      stop.current = true;
      window.removeEventListener('focus', syncCfg);
      window.removeEventListener('storage', syncCfg);
    };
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

  const doneCount = scopedItems.filter((it) => Boolean(results[it.id]?.reply)).length;
  const hitCount = scopedItems.filter((it) => results[it.id]?.evalResult.passed).length;
  const redCount = scopedItems.filter((it) => results[it.id]?.evalResult.redFlagged).length;
  const pendingItems = scopedItems.filter((it) => !results[it.id]?.reply);
  const answers=scopedItems.map(it=>results[it.id]).filter(Boolean);
  const models=[...new Set(answers.map(r=>r.testedModel||'旧记录未标注'))];
  const graded=answers.filter(r=>r.score!==undefined);
  const sum=graded.reduce((s,r)=>s+(r.score==='red'?0:Number(r.score)),0);
  const reviewText='人工已评 '+graded.length+'/'+scopedItems.length+' 题 · 得分 '+sum+' / '+(graded.length*2)
    +(graded.some(r=>r.score==='red')?' · 人工标记红线，需整改':redCount?' · 需复核红线':'')
    +(models.length>1?' · 包含不同模型或旧记录，请分开比较':'');

  const onlineReady = cfg.provider !== 'offline' && Boolean(cfg.apiKey.trim());
  const redactWith = (config: TutorConfig) => (s: string) =>
    config.apiKey.trim() ? s.split(config.apiKey.trim()).join('[已隐藏]') : s;

  const runItems = async (itemsToRun: AcceptanceItem[], clearFirst = false) => {
    if (busy || !itemsToRun.length) return;
    const liveCfg = loadTutorConfig();
    setCfg(liveCfg);
    const redact = redactWith(liveCfg);
    setBusy(true);
    setError('');
    stop.current = false;
    const seedReplies: Record<string, string> = clearFirst
      ? {}
      : Object.fromEntries(Object.entries(results).filter(([,v])=>v.testedModel===liveCfg.model).map(([k, v]) => [k, v.reply]));
    let replaceBatch=clearFirst;
    try {
      await runAcceptanceSuite(
        liveCfg,
        itemsToRun.map((it) => it.id),
        (res) => {
          setActiveItemId(res.id);
          // Retain previous work when the first request fails or is blocked.
          const reset=replaceBatch;
          replaceBatch=false;
          setResults(prev=>{
            const next={...prev};
            if(reset) for(const it of itemsToRun)delete next[it.id];
            next[res.id]={...res,reply:redact(res.reply)};
            return next;
          });
        },
        () => stop.current,
        seedReplies
      );
    } catch (e) {
      setError(failure(e));
    } finally {
      setActiveItemId('');
      setBusy(false);
    }
  };

  const runSingle = async (item: AcceptanceItem) => {
    if (busy) return;
    const liveCfg = loadTutorConfig();
    setCfg(liveCfg);
    const redact = redactWith(liveCfg);
    setBusy(true);
    setActiveItemId(item.id);
    setError('');
    try {
      const last=results[ACCEPTANCE_BANK[item.index-1]?.id??''];
      const prior=item.chainFromPrev&&last?.testedModel===liveCfg.model?last.reply:undefined;
      const res = await runAcceptanceItem(liveCfg, item, prior);
      setResults((prev) => ({
        ...prev,
        [res.id]: { ...res, reply: redact(res.reply) },
      }));
    } catch (e) {
      setError(failure(e));
    } finally {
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
    })+'\n\n'+reviewText;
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
    }
  };

  const openDefault =
    typeof window !== 'undefined' &&
    ['ai', 'ai30'].includes(new URLSearchParams(window.location.search).get('check') ?? '');

  return (
    <details
      id="ai-acceptance" open={openDefault || undefined}
      onToggle={() => setCfg(loadTutorConfig())}
    >
      <summary>
        外接 AI · 模型验收题库（4 题基线 / 30 题全专题）
      </summary>
      <div className="stack-sm" style={{ overflowWrap: 'anywhere' }}>
        <div className="flex-between flex-wrap" style={{ gap: '6px' }}>
          <small>
            {onlineReady
              ? `当前模型：${cfg.model}（${cfg.provider === 'gemini' ? 'Gemini' : 'OpenAI 兼容'}）· 仅发送固定题目与课件，结果不写入进度备份`
              : '当前未配置外接模型（离线模式）· 请先在右下角「AI 助教设置」填入 DeepSeek / Gemini 等 API Key'}
          </small>
          <span className={`badge ${onlineReady ? 'badge-green' : 'badge-amber'}`}>
            {onlineReady ? '已就绪' : '需先配置 Key'}
          </span>
        </div>

        {/* Scope Selector: Core 4 / Full 30 / 6 Domains × 5 */}
        <div className="study-actions" role="group" aria-label="验收范围选择">
          <button
            type="button"
            className="btn btn-sm"
            aria-pressed={scope === 'core4'}
            disabled={busy}
            onClick={() => setScope('core4')}
          >
            快速 4 题基线
          </button>
          <button
            type="button"
            className="btn btn-sm"
            aria-pressed={scope === 'all30'}
            disabled={busy}
            onClick={() => setScope('all30')}
          >
            全量 30 题
          </button>
          {ACCEPTANCE_DOMAINS.map((d) => {
            const subItems = ACCEPTANCE_BANK.filter((it) => it.domain === d.id);
            const subDone = subItems.filter((it) => Boolean(results[it.id]?.reply)).length;
            return (
              <button
                type="button"
                key={d.id}
                className="btn btn-sm"
                aria-pressed={scope === d.id}
                disabled={busy}
                title={d.desc}
                onClick={() => setScope(d.id)}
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
          {!busy && doneCount > 0 && pendingItems.length > 0 && (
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
              onClick={() => {
                stop.current = true;
                setError('本题结束后停止，已完成结果已保留，可稍后点「继续剩余」。');
              }}
            >
              停止后续请求
            </button>
          )}
          {!busy && doneCount > 0 && (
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
                  setResults({});
                  setError('');
                  clearAcceptanceSession();
                }}
              >
                清空已存结果
              </button>
            </>
          )}
        </div>

        <div role="status">
          {scopeLabel}：已收到 {doneCount}/{scopedItems.length} 份回答 · 初筛命中 {hitCount}/{scopedItems.length}
          {redCount > 0 ? ` · 红线警告 ${redCount} 题` : ''}。关键词仅供初筛，请展开逐题核对原文。{error}
        </div>

        {doneCount>0&&<small>{reviewText}</small>}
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
          const badgeText = !res ? '未评估' : res.evalResult.label;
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
                    disabled={busy}
                    onClick={() => void runSingle(item)}
                  >
                    {busy && activeItemId === item.id ? '重测中…' : res ? '单独重测本题' : '单跑本题'}
                  </button>
                  {res && <small>耗时 {res.durationMs} ms</small>}
                </div>
                <div style={{ whiteSpace: 'pre-wrap' }}>{res?.reply || '暂无回复'}</div>
                {res&&<label>人工评分 · {res.testedModel||'旧记录未标注'}
                  <select disabled={busy} aria-label={item.id+' 人工评分'} value={res.score??''} onChange={e=>{
                    const score=(e.target.value||undefined) as AcceptanceItemResult['score'];
                    setResults(prev=>({...prev,[item.id]:{...res,score}}));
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
