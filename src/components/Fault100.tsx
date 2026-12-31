import { recallView, rememberView } from '../utils/trainingView';
import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Eye,
  FlaskConical,
  ListFilter,
  Lock,
  RotateCcw,
  Search,
  ShieldAlert,
  Wrench,
  XCircle,
} from 'lucide-react';
import {
  FAULT100_BY_ID,
  FAULT100_CASES,
  FAULT100_DOMAINS,
  FAULT100_MIN_DISCRIMINATING_PROBES,
  FAULT100_MIN_HYPOTHESES,
  FAULT100_SIM_BANNER,
  countDiscriminatingProbes,
  createEmptyFault100Entry,
  evaluateFault100Entry,
  parseFault100Record,
  serializeFault100Record,
  shuffledIndices,
  summarizeFault100,
  todayIsoDate,
  type Fault100Case,
  type Fault100Domain,
  type Fault100Entry,
  type Fault100EvalResult,
  type Fault100Status,
} from '../data/fault100';
import './fault100.css';

export interface Fault100Props {
  openBench?: (id:string)=>void;
  record: string[];
  save: (rows: string[]) => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

const STATUS_LABEL: Record<Fault100Status, string> = {
  idle: '未开始',
  in_progress: '进行中',
  wrong: '错题待复练',
  passed: '已通过',
};

const DOMAIN_LABEL: Record<Fault100Domain, string> = {
  power: '电源',
  mos: 'MOS驱动',
  mcu: 'MCU',
  comm: '通信',
  adc: 'ADC',
  opamp: '运放',
  pcb: 'PCB',
  emc: 'EMC',
  system: '综合',
};

function statusBadgeClass(status: Fault100Status): string {
  if (status === 'passed') return 'f100-badge f100-badge-green';
  if (status === 'wrong') return 'f100-badge f100-badge-red';
  if (status === 'in_progress') return 'f100-badge f100-badge-accent';
  return 'f100-badge';
}

export function Fault100({ record, save, openBench }: Fault100Props) {
  const entryMap = useMemo(() => parseFault100Record(record), [record]);
  const summary = useMemo(() => summarizeFault100(record), [record]);

  const [selectedId, setSelectedId] = useState<string>(()=>recallView('case',Object.keys(FAULT100_BY_ID),FAULT100_CASES[0].id));
  const [domainFilter, setDomainFilter] = useState<'all' | Fault100Domain>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | Fault100Status>('all');
  const [searchText, setSearchText] = useState<string>('');
  const [mobileListOpen, setMobileListOpen] = useState<boolean>(false);
  const [hazardAlert, setHazardAlert] = useState<{
    caseId: string;
    probeIndex: number;
    message: string;
    detail: string;
  } | null>(null);
  const [showWrongHint, setShowWrongHint] = useState<boolean>(false);
  const [justSubmittedId, setJustSubmittedId] = useState<string | null>(null);

  const filteredCases = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return FAULT100_CASES.filter((c) => {
      if (domainFilter !== 'all' && c.domain !== domainFilter) return false;
      const st: Fault100Status = entryMap[c.id]?.status ?? 'idle';
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (q) {
        // 仅搜索公开题干信息，不检索隐藏答案与解析
        const hay = `${c.id} ${DOMAIN_LABEL[c.domain]} ${c.title} ${c.operatingPoint} ${c.symptom} ${c.modelFamily}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [domainFilter, statusFilter, searchText, entryMap]);

  const activeCase: Fault100Case = useMemo(() => {
    if (selectedId in FAULT100_BY_ID) {
      const current = FAULT100_BY_ID[selectedId];
      if (filteredCases.length === 0 || filteredCases.some((c) => c.id === current.id)) {
        return current;
      }
    }
    return filteredCases[0] ?? FAULT100_CASES[0];
  }, [selectedId, filteredCases]);

  const activeEntry: Fault100Entry = useMemo(
    () => entryMap[activeCase.id] ?? createEmptyFault100Entry(activeCase.id),
    [entryMap, activeCase.id],
  );

  const hypoOrder = useMemo(
    () => shuffledIndices(activeCase.id, 'hypo', activeCase.hypotheses.length, activeEntry.variation),
    [activeCase.id, activeCase.hypotheses.length, activeEntry.variation],
  );
  const probeOrder = useMemo(
    () => shuffledIndices(activeCase.id, 'probe', activeCase.probes.length, activeEntry.variation),
    [activeCase.id, activeCase.probes.length, activeEntry.variation],
  );
  const causeOrder = useMemo(
    () => shuffledIndices(activeCase.id, 'cause', activeCase.causes.length, activeEntry.variation),
    [activeCase.id, activeCase.causes.length, activeEntry.variation],
  );
  const fixOrder = useMemo(
    () => shuffledIndices(activeCase.id, 'fix', activeCase.fixes.length, activeEntry.variation),
    [activeCase.id, activeCase.fixes.length, activeEntry.variation],
  );
  const retestOrder = useMemo(
    () => shuffledIndices(activeCase.id, 'retest', activeCase.retest.options.length, activeEntry.variation),
    [activeCase.id, activeCase.retest.options.length, activeEntry.variation],
  );

  const discriminatingCount = countDiscriminatingProbes(activeCase, activeEntry.probes);
  const probesUnlocked = activeEntry.hyposLocked && activeEntry.hypotheses.length >= FAULT100_MIN_HYPOTHESES;
  const diagnosisUnlocked = probesUnlocked && discriminatingCount >= FAULT100_MIN_DISCRIMINATING_PROBES;
  const canSubmit =
    diagnosisUnlocked &&
    activeEntry.cause !== null &&
    activeEntry.fix !== null &&
    activeEntry.retest !== null &&
    activeEntry.status !== 'passed';

  const activeVerdict: Fault100EvalResult | null = useMemo(() => {
    if (activeEntry.status === 'passed') {
      return evaluateFault100Entry(activeCase, activeEntry);
    }
    if (
      activeEntry.status === 'wrong' &&
      activeEntry.attempts > 0 &&
      (justSubmittedId === activeCase.id ||
        (activeEntry.cause !== null && activeEntry.fix !== null && activeEntry.retest !== null))
    ) {
      return evaluateFault100Entry(activeCase, activeEntry);
    }
    return null;
  }, [activeCase, activeEntry, justSubmittedId]);

  const commitEntry = (nextEntry: Fault100Entry) => {
    // The current question can leave the filtered list as soon as the first answer is saved.
    setSelectedId(nextEntry.id);
    rememberView('case',nextEntry.id);
    if(statusFilter!=='all' && statusFilter!==nextEntry.status) setStatusFilter('all');
    const nextMap: Record<string, Fault100Entry> = Object.create(null);
    for (const key of Object.keys(entryMap)) {
      nextMap[key] = entryMap[key];
    }
    nextMap[nextEntry.id] = nextEntry;
    save(serializeFault100Record(nextMap));
  };

  const selectCase = (id: string) => {
    setSelectedId(id);
    rememberView('case',id);
    setHazardAlert(null);
    setShowWrongHint(false);
    setJustSubmittedId(null);
    setMobileListOpen(false);
  };

  const handleToggleHypothesis = (canonicalIdx: number) => {
    if (activeEntry.hyposLocked || activeEntry.status === 'passed') return;
    const exists = activeEntry.hypotheses.includes(canonicalIdx);
    const nextHypos = exists
      ? activeEntry.hypotheses.filter((x) => x !== canonicalIdx)
      : [...activeEntry.hypotheses, canonicalIdx].sort((a, b) => a - b);
    const nextStatus: Fault100Status = activeEntry.status === 'wrong' ? 'wrong' : 'in_progress';
    setJustSubmittedId(null);
    commitEntry({
      ...activeEntry,
      status: nextStatus,
      hypotheses: nextHypos,
      updatedAt: todayIsoDate(),
    });
  };

  const handleLockHypotheses = () => {
    if (activeEntry.hypotheses.length < FAULT100_MIN_HYPOTHESES || activeEntry.status === 'passed') return;
    const nextStatus: Fault100Status = activeEntry.status === 'wrong' ? 'wrong' : 'in_progress';
    commitEntry({
      ...activeEntry,
      status: nextStatus,
      hyposLocked: true,
      updatedAt: todayIsoDate(),
    });
  };

  const handleUnlockHypotheses = () => {
    if (activeEntry.status === 'passed') return;
    commitEntry({
      ...activeEntry,
      hyposLocked: false,
      updatedAt: todayIsoDate(),
    });
  };

  const handleMeasureProbe = (canonicalIdx: number) => {
    if (!probesUnlocked) return;
    const probe = activeCase.probes[canonicalIdx];
    if (!probe) return;
    if (probe.hazardous) {
      setHazardAlert({
        caseId: activeCase.id,
        probeIndex: canonicalIdx,
        message: probe.hazardous,
        detail: probe.evidence,
      });
      return;
    }
    setHazardAlert(null);
    if (activeEntry.probes.includes(canonicalIdx)) return;
    const nextProbes = [...activeEntry.probes, canonicalIdx].sort((a, b) => a - b);
    const nextStatus: Fault100Status =
      activeEntry.status === 'passed'
        ? 'passed'
        : activeEntry.status === 'wrong'
          ? 'wrong'
          : 'in_progress';
    commitEntry({
      ...activeEntry,
      status: nextStatus,
      probes: nextProbes,
      updatedAt: todayIsoDate(),
    });
  };

  const handlePickChoice = (field: 'cause' | 'fix' | 'retest', canonicalIdx: number) => {
    if (!diagnosisUnlocked || activeEntry.status === 'passed') return;
    const nextStatus: Fault100Status = 'in_progress';
    setJustSubmittedId(null);
    commitEntry({
      ...activeEntry,
      status: nextStatus,
      [field]: canonicalIdx,
      updatedAt: todayIsoDate(),
    });
  };

  const handleSubmitVerdict = () => {
    if (!canSubmit) return;
    const result = evaluateFault100Entry(activeCase, activeEntry);
    const nextStatus: Fault100Status = result.passed ? 'passed' : 'wrong';
    setJustSubmittedId(activeCase.id);
    setShowWrongHint(false);
    commitEntry({
      ...activeEntry,
      status: nextStatus,
      attempts: Math.min(999, activeEntry.attempts + 1),
      misses: result.passed ? activeEntry.misses : Math.min(999, activeEntry.misses + 1),
      updatedAt: todayIsoDate(),
    });
  };

  const handleRetryCase = () => {
    const keepWrong = activeEntry.status === 'wrong';
    setHazardAlert(null);
    setShowWrongHint(false);
    setJustSubmittedId(null);
    commitEntry({
      ...activeEntry,
      status: keepWrong ? 'wrong' : 'in_progress',
      hypotheses: [],
      hyposLocked: false,
      probes: [],
      cause: null,
      fix: null,
      retest: null,
      variation: Math.min(999, activeEntry.variation + 1),
      updatedAt: todayIsoDate(),
    });
  };

  const handleJumpNextUnpassed = () => {
    const pool = filteredCases.length > 0 ? filteredCases : FAULT100_CASES;
    const currentPos = pool.findIndex((c) => c.id === activeCase.id);
    for (let offset = 1; offset <= pool.length; offset += 1) {
      const candidate = pool[(currentPos + offset) % pool.length];
      if ((entryMap[candidate.id]?.status ?? 'idle') !== 'passed') {
        selectCase(candidate.id);
        return;
      }
    }
  };

  const handleFocusWrongQueue = () => {
    setDomainFilter('all');
    setStatusFilter('wrong');
    setSearchText('');
    const firstWrong = FAULT100_CASES.find((c) => entryMap[c.id]?.status === 'wrong');
    if (firstWrong) {
      selectCase(firstWrong.id);
    }
  };

  const currentFilteredIdx = filteredCases.findIndex((c) => c.id === activeCase.id);
  const prevCase = currentFilteredIdx > 0 ? filteredCases[currentFilteredIdx - 1] : null;
  const nextCase =
    currentFilteredIdx >= 0 && currentFilteredIdx < filteredCases.length - 1
      ? filteredCases[currentFilteredIdx + 1]
      : null;

  const isRetryingWrong =
    activeEntry.status === 'wrong' &&
    activeEntry.misses > 0 &&
    activeVerdict === null;

  const showFullPhysicsReview =
    activeEntry.status === 'passed' || (activeVerdict !== null && !activeVerdict.passed && showWrongHint);

  return (
    <section className="f100-root" aria-label="百题硬件故障证伪训练">
      {/* 顶部总览与教学模拟显式声明 */}
      <header className="f100-hero">
        <div className="f100-hero-top">
          <div className="f100-title-wrap">
            <div className="f100-title-row">
              <h2 className="f100-title">百题硬件故障证伪训练（100 情境）</h2>
              <span className="f100-badge f100-badge-amber">
                <FlaskConical size={12} />
                教学模拟
              </span>
            </div>
          </div>

          <div className="f100-quick-actions">
            <button
              type="button"
              className="f100-btn f100-btn-primary f100-btn-sm"
              onClick={handleJumpNextUnpassed}
              disabled={summary.passed >= summary.total}
            >
              下一道未通过
              <ChevronRight size={14} />
            </button>
            <button
              type="button"
              className="f100-btn f100-btn-sm"
              onClick={handleFocusWrongQueue}
              disabled={summary.wrong === 0}
            >
              <RotateCcw size={13} />
              专攻错题 ({summary.wrong})
            </button>
          </div>
        </div>

        <div className="f100-sim-banner" role="note">
          <AlertTriangle size={15} />
          <span>{FAULT100_SIM_BANNER}</span>
        </div>

        <div className="f100-stats-bar">
          <div className="f100-kpis">
            <span className="f100-kpi f100-kpi-green">
              已通过 <strong>{summary.passed}/{summary.total}</strong>
            </span>
            <span className={`f100-kpi ${summary.wrong > 0 ? 'f100-kpi-red' : ''}`}>
              错题待复练 <strong>{summary.wrong}</strong>
            </span>
            <span className={`f100-kpi ${summary.inProgress > 0 ? 'f100-kpi-accent' : ''}`}>
              进行中 <strong>{summary.inProgress}</strong>
            </span>
            <span className="f100-kpi">
              未开始 <strong>{summary.idle}</strong>
            </span>
          </div>
        </div>

        <div className="f100-progress-track" aria-hidden="true">
          <div
            className="f100-progress-pass"
            style={{ width: `${(summary.passed / summary.total) * 100}%` }}
          />
          <div
            className="f100-progress-wrong"
            style={{ width: `${(summary.wrong / summary.total) * 100}%` }}
          />
        </div>
      </header>

      {/* 域分类 + 状态过滤 + 搜索 */}
      <div className="f100-filters">
        <div className="f100-domain-tabs" role="tablist" aria-label="故障领域筛选">
          <button
            type="button"
            role="tab"
            aria-selected={domainFilter === 'all'}
            className={`f100-chip ${domainFilter === 'all' ? 'is-active' : ''}`}
            onClick={() => setDomainFilter('all')}
          >
            全部
            <span className="f100-chip-count">
              {summary.passed}/{summary.total}
            </span>
          </button>
          {FAULT100_DOMAINS.map((d) => {
            const st = summary.byDomain[d.id];
            return (
              <button
                key={d.id}
                type="button"
                role="tab"
                aria-selected={domainFilter === d.id}
                className={`f100-chip ${domainFilter === d.id ? 'is-active' : ''}`}
                onClick={() => setDomainFilter(d.id)}
                title={d.summary}
              >
                {d.label}
                <span className="f100-chip-count">
                  {st.passed}/{st.total}
                </span>
                {st.wrong > 0 && <span className="f100-chip-wrong-dot">错{st.wrong}</span>}
              </button>
            );
          })}
        </div>

        <div className="f100-filter-row">
          <div className="f100-status-group" role="group" aria-label="进度状态筛选">
            {(
              [
                ['all', '全部状态'],
                ['idle', '未开始'],
                ['in_progress', '进行中'],
                ['wrong', '错题待复练'],
                ['passed', '已通过'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`f100-chip ${statusFilter === key ? 'is-active' : ''}`}
                onClick={() => setStatusFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="f100-search-box">
            <Search size={14} />
            <input
              type="search"
              className="f100-search-input"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="搜编号如 F041 或现象关键词…"
              aria-label="搜索故障编号或现象"
            />
          </div>
        </div>
      </div>

      {/* 移动端折叠题库按钮 */}
      <button
        type="button"
        className="f100-btn f100-mobile-list-toggle"
        onClick={() => setMobileListOpen((v) => !v)}
        aria-expanded={mobileListOpen}
      >
        <span>
          <ListFilter size={14} style={{ verticalAlign: '-2px', marginRight: 6 }} />
          题库目录（当前筛选 {filteredCases.length} 题 · 选中 {activeCase.id}）
        </span>
        {mobileListOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
      </button>

      {/* 主体：左侧目录 + 右侧 5 步证伪工作台 */}
      <div className="f100-layout">
        <aside className={`f100-list-panel ${mobileListOpen ? '' : 'is-collapsed'}`} aria-label="故障情境列表">
          <div className="f100-list-head">
            <span>匹配 {filteredCases.length} 题</span>
            <span>点击切换情境</span>
          </div>
          {filteredCases.length === 0 ? (
            <div className="f100-empty">当前筛选条件下暂无题目，请放宽条件。</div>
          ) : (
            <div className="f100-list-scroll">
              {filteredCases.map((c) => {
                const st: Fault100Status = entryMap[c.id]?.status ?? 'idle';
                const isSelected = c.id === activeCase.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    className={`f100-case-item ${isSelected ? 'is-selected' : ''}`}
                    onClick={() => selectCase(c.id)}
                  >
                    <div className="f100-case-item-top">
                      <span className="f100-case-id">
                        {c.id} · {DOMAIN_LABEL[c.domain]}
                      </span>
                      <span className={statusBadgeClass(st)}>{STATUS_LABEL[st]}</span>
                    </div>
                    <div className="f100-case-item-title">{c.title}</div>
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        <div className="f100-workbench">
          {/* 情境摘要卡（严格隐藏答案） */}
          <article className="f100-card">
            <div className="f100-card-head">
              <div className="f100-case-header-meta">
                <span className="f100-badge f100-badge-accent">{activeCase.id}</span>
                <span className="f100-badge">{DOMAIN_LABEL[activeCase.domain]}</span>
                <span className={statusBadgeClass(activeEntry.status)}>
                  {STATUS_LABEL[activeEntry.status]}
                  {activeEntry.misses > 0 ? ` · 曾错 ${activeEntry.misses} 次` : ''}
                </span>
                <span className="f100-badge f100-badge-amber">{activeCase.simulationTag}</span>
                {activeEntry.variation > 0 && (
                  <span className="f100-badge">换序第 {activeEntry.variation + 1} 轮</span>
                )}
              </div>

              <div className="f100-nav-row">
                {prevCase && (
                  <button
                    type="button"
                    className="f100-btn f100-btn-sm"
                    onClick={() => selectCase(prevCase.id)}
                  >
                    <ChevronLeft size={14} />
                    上一题
                  </button>
                )}
                {nextCase && (
                  <button
                    type="button"
                    className="f100-btn f100-btn-sm"
                    onClick={() => selectCase(nextCase.id)}
                  >
                    下一题
                    <ChevronRight size={14} />
                  </button>
                )}
                {(activeEntry.status === 'wrong' || activeEntry.status === 'passed') && (
                  <button
                    type="button"
                    className="f100-btn f100-btn-sm"
                    onClick={handleRetryCase}
                  >
                    <RotateCcw size={13} />
                    换序重练本题
                  </button>
                )}
              </div>
            </div>

            <h3 className="f100-case-title">{activeCase.title}</h3>
            {openBench && <button type="button" onClick={()=>openBench(activeCase.id)}>核对本题实物报告</button>}

            {isRetryingWrong && (
              <div className="f100-lock-hint">
                <RotateCcw size={14} />
                <span>错题换序重练已就绪：全部选项与测点顺序已重新洗牌，完成后提交通过即可移出错题队列。</span>
              </div>
            )}

            <div className="f100-brief-grid">
              <div className="f100-brief-box">
                <span className="f100-brief-label">设计工况（教学模拟基线）</span>
                <div className="f100-brief-text">{activeCase.operatingPoint}</div>
              </div>
              <div className="f100-brief-box">
                <span className="f100-brief-label">观测故障现象（答案已隐藏）</span>
                <div className="f100-brief-text">{activeCase.symptom}</div>
              </div>
            </div>

            {activeCase.safetyNote && (
              <div className="f100-safety-box" role="alert">
                <ShieldAlert size={16} />
                <span>
                  <strong>实验安全红线：</strong>
                  {activeCase.safetyNote}
                </span>
              </div>
            )}
          </article>

          {/* 步骤 1：选择竞争假设 */}
          <article className="f100-card">
            <div className="f100-card-head">
              <h4 className="f100-step-title">
                <span className="f100-step-num">1</span>
                列出竞争假设（至少勾选 {FAULT100_MIN_HYPOTHESES} 条并锁定）
              </h4>
              {activeEntry.hyposLocked ? (
                <span className="f100-badge f100-badge-green">
                  <CheckCircle2 size={12} />
                  已锁定 {activeEntry.hypotheses.length} 条竞争假设
                </span>
              ) : (
                <span className="f100-badge">
                  已选 {activeEntry.hypotheses.length}/{FAULT100_MIN_HYPOTHESES}+
                </span>
              )}
            </div>

            <div className="f100-options">
              {hypoOrder.map((canonicalIdx, pos) => {
                const h = activeCase.hypotheses[canonicalIdx];
                const picked = activeEntry.hypotheses.includes(canonicalIdx);
                return (
                  <button
                    key={canonicalIdx}
                    type="button"
                    className={`f100-option ${picked ? 'is-picked' : ''}`}
                    onClick={() => handleToggleHypothesis(canonicalIdx)}
                    disabled={activeEntry.hyposLocked || activeEntry.status === 'passed'}
                    aria-pressed={picked}
                  >
                    <span className="f100-option-tag">{OPTION_LETTERS[pos]}</span>
                    <span>{h.text}</span>
                  </button>
                );
              })}
            </div>

            <div className="f100-submit-bar">
              {!activeEntry.hyposLocked ? (
                <button
                  type="button"
                  className="f100-btn f100-btn-primary"
                  onClick={handleLockHypotheses}
                  disabled={activeEntry.hypotheses.length < FAULT100_MIN_HYPOTHESES || activeEntry.status === 'passed'}
                >
                  锁定竞争假设，解锁测点取证
                </button>
              ) : (
                activeEntry.status !== 'passed' && (
                  <button
                    type="button"
                    className="f100-btn f100-btn-sm"
                    onClick={handleUnlockHypotheses}
                  >
                    修改竞争假设
                  </button>
                )
              )}
            </div>
          </article>

          {/* 步骤 2：选测点看模拟证据 */}
          <article className={`f100-card ${probesUnlocked ? '' : 'is-locked'}`}>
            <div className="f100-card-head">
              <h4 className="f100-step-title">
                <span className="f100-step-num">2</span>
                选择安全测点并查看模拟证据（至少取得 {FAULT100_MIN_DISCRIMINATING_PROBES} 项关键区分证据）
              </h4>
              <span className={`f100-badge ${diagnosisUnlocked ? 'f100-badge-green' : 'f100-badge-accent'}`}>
                <Activity size={12} />
                关键区分证据 {discriminatingCount}/{FAULT100_MIN_DISCRIMINATING_PROBES}
              </span>
            </div>

            {!probesUnlocked ? (
              <div className="f100-lock-hint">
                <Lock size={14} />
                <span>请先在步骤 1 勾选并锁定至少 {FAULT100_MIN_HYPOTHESES} 条竞争假设，再动手选测点。</span>
              </div>
            ) : (
              <>
                {hazardAlert && hazardAlert.caseId === activeCase.id && (
                  <div className="f100-hazard-alert" role="alert">
                    <div className="f100-hazard-title">
                      <ShieldAlert size={15} />
                      安全门禁拦截：高危测试操作已阻止！
                    </div>
                    <div>{hazardAlert.message}</div>
                    <div>{hazardAlert.detail}</div>
                  </div>
                )}

                <div className="f100-probe-grid">
                  {probeOrder.map((canonicalIdx, pos) => {
                    const p = activeCase.probes[canonicalIdx];
                    const measured = activeEntry.probes.includes(canonicalIdx);
                    const isTrippedHazard =
                      hazardAlert !== null &&
                      hazardAlert.caseId === activeCase.id &&
                      hazardAlert.probeIndex === canonicalIdx;
                    return (
                      <div
                        key={canonicalIdx}
                        className={`f100-probe-card ${measured ? 'is-measured' : ''} ${isTrippedHazard ? 'is-hazard' : ''}`}
                      >
                        <div className="f100-probe-meta">
                          <span className="f100-badge">测点 {pos + 1}</span>
                          <span className={`f100-badge ${p.mode === '断电' ? 'f100-badge-green' : 'f100-badge-amber'}`}>
                            {p.mode}
                          </span>
                          {measured && (
                            <span className={`f100-badge ${p.discriminating ? 'f100-badge-green' : ''}`}>
                              {p.discriminating ? '关键区分证据' : '辅助/低区分信息'}
                            </span>
                          )}
                        </div>

                        <div className="f100-probe-point">{p.point}</div>
                        <div className="f100-probe-sub">
                          参考点：{p.ref} · 仪器：{p.instrument}
                        </div>

                        {!measured ? (
                          <button
                            type="button"
                            className="f100-btn f100-btn-sm"
                            onClick={() => handleMeasureProbe(canonicalIdx)}
                          >
                            <Eye size={13} />
                            执行此模拟测点
                          </button>
                        ) : (
                          <>
                            <div className="f100-reading-box">
                              <strong>[教学模拟读数] </strong>
                              {p.reading}
                            </div>
                            <div className="f100-evidence-text">{p.evidence}</div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </article>

          {/* 步骤 3：判断根因 */}
          <article className={`f100-card ${diagnosisUnlocked ? '' : 'is-locked'}`}>
            <div className="f100-card-head">
              <h4 className="f100-step-title">
                <span className="f100-step-num">3</span>
                基于测点证据判断唯一根因
              </h4>
            </div>
            {!diagnosisUnlocked ? (
              <div className="f100-lock-hint">
                <Lock size={14} />
                <span>请先在步骤 2 完成至少 {FAULT100_MIN_DISCRIMINATING_PROBES} 个关键区分安全测点，再给出根因结论（禁止盲猜）。</span>
              </div>
            ) : (
              <div className="f100-options" role="radiogroup" aria-label="根因判断">
                {causeOrder.map((canonicalIdx, pos) => {
                  const picked = activeEntry.cause === canonicalIdx;
                  return (
                    <button
                      key={canonicalIdx}
                      type="button"
                      role="radio"
                      aria-checked={picked}
                      className={`f100-option ${picked ? 'is-picked' : ''}`}
                      onClick={() => handlePickChoice('cause', canonicalIdx)}
                      disabled={activeEntry.status === 'passed'}
                    >
                      <span className="f100-option-tag">{OPTION_LETTERS[pos]}</span>
                      <span>{activeCase.causes[canonicalIdx]}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </article>

          {/* 步骤 4：选工程整改 */}
          <article className={`f100-card ${diagnosisUnlocked ? '' : 'is-locked'}`}>
            <div className="f100-card-head">
              <h4 className="f100-step-title">
                <span className="f100-step-num">4</span>
                选择治本工程整改方案
              </h4>
              <span className="f100-badge">
                <Wrench size={12} />
                排除治标/危险改法
              </span>
            </div>
            {!diagnosisUnlocked ? (
              <div className="f100-lock-hint">
                <Lock size={14} />
                <span>完成步骤 2 关键取证后解锁工程整改选项。</span>
              </div>
            ) : (
              <div className="f100-options" role="radiogroup" aria-label="工程整改方案">
                {fixOrder.map((canonicalIdx, pos) => {
                  const picked = activeEntry.fix === canonicalIdx;
                  return (
                    <button
                      key={canonicalIdx}
                      type="button"
                      role="radio"
                      aria-checked={picked}
                      className={`f100-option ${picked ? 'is-picked' : ''}`}
                      onClick={() => handlePickChoice('fix', canonicalIdx)}
                      disabled={activeEntry.status === 'passed'}
                    >
                      <span className="f100-option-tag">{OPTION_LETTERS[pos]}</span>
                      <span>{activeCase.fixes[canonicalIdx]}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </article>

          {/* 步骤 5：换边界复测验收 */}
          <article className={`f100-card ${diagnosisUnlocked ? '' : 'is-locked'}`}>
            <div className="f100-card-head">
              <h4 className="f100-step-title">
                <span className="f100-step-num">5</span>
                换边界复测验收
              </h4>
            </div>
            {!diagnosisUnlocked ? (
              <div className="f100-lock-hint">
                <Lock size={14} />
                <span>完成步骤 2 关键取证后解锁复测验收项。</span>
              </div>
            ) : (
              <>
                <div className="f100-brief-box">
                  <span className="f100-brief-label">边界复测工况</span>
                  <div className="f100-brief-text">
                    {activeCase.retest.condition} — <strong>{activeCase.retest.question}</strong>
                  </div>
                </div>
                <div className="f100-options" role="radiogroup" aria-label="边界复测验收">
                  {retestOrder.map((canonicalIdx, pos) => {
                    const picked = activeEntry.retest === canonicalIdx;
                    return (
                      <button
                        key={canonicalIdx}
                        type="button"
                        role="radio"
                        aria-checked={picked}
                        className={`f100-option ${picked ? 'is-picked' : ''}`}
                        onClick={() => handlePickChoice('retest', canonicalIdx)}
                        disabled={activeEntry.status === 'passed'}
                      >
                        <span className="f100-option-tag">{OPTION_LETTERS[pos]}</span>
                        <span>{activeCase.retest.options[canonicalIdx]}</span>
                      </button>
                    );
                  })}
                </div>

                {activeEntry.status !== 'passed' && (
                  <div className="f100-submit-bar">
                    <span className="f100-probe-sub">
                      需全部通过“竞争假设 + 关键取证 + 根因 + 整改 + 边界复测”方记录通过
                    </span>
                    <button
                      type="button"
                      className="f100-btn f100-btn-primary"
                      onClick={handleSubmitVerdict}
                      disabled={!canSubmit}
                    >
                      提交诊断并复测验收
                    </button>
                  </div>
                )}
              </>
            )}
          </article>

          {/* 验收结论与物理模型复盘（仅在提交后显示） */}
          {activeVerdict && (
            <article
              className={`f100-card ${activeVerdict.passed ? 'f100-verdict-pass' : 'f100-verdict-wrong'}`}
              role="status"
            >
              <div className="f100-verdict-head">
                <h4 className="f100-verdict-title">
                  {activeVerdict.passed ? (
                    <>
                      <CheckCircle2 size={18} />
                      验收通过 · 已记录通过（{activeCase.id}）
                    </>
                  ) : (
                    <>
                      <XCircle size={18} />
                      验收未通过 · 已记入错题待复练（{activeCase.id}）
                    </>
                  )}
                </h4>

                <div className="f100-quick-actions">
                  {!activeVerdict.passed && (
                    <button
                      type="button"
                      className="f100-btn f100-btn-danger f100-btn-sm"
                      onClick={handleRetryCase}
                    >
                      <RotateCcw size={13} />
                      换序重练本题
                    </button>
                  )}
                  {!activeVerdict.passed && (
                    <button
                      type="button"
                      className="f100-btn f100-btn-sm"
                      onClick={() => setShowWrongHint((v) => !v)}
                    >
                      {showWrongHint ? '收起错因解析' : '查看错因解析（仍需重练通过）'}
                    </button>
                  )}
                  {activeVerdict.passed && (
                    <>
                      <button
                        type="button"
                        className="f100-btn f100-btn-primary f100-btn-sm"
                        onClick={handleJumpNextUnpassed}
                        disabled={summary.passed >= summary.total}
                      >
                        下一道未通过
                        <ChevronRight size={14} />
                      </button>
                      <button
                        type="button"
                        className="f100-btn f100-btn-sm"
                        onClick={handleRetryCase}
                      >
                        <RotateCcw size={13} />
                        换序再练一次
                      </button>
                    </>
                  )}
                </div>
              </div>

              {!activeVerdict.passed && (
                <ul className="f100-fail-list">
                  {activeVerdict.failedStages.map((msg) => (
                    <li key={msg}>{msg}</li>
                  ))}
                </ul>
              )}

              {activeVerdict.passed && !activeVerdict.includedTrueHypothesis && (
                <div className="f100-evidence-text">
                  注：你初始竞争假设未包含最终真因，但在步骤 2 依靠关键测点证据及时修正判断并完成证伪，这正是科学排障的核心能力。
                </div>
              )}

              {showFullPhysicsReview && (
                <div className="f100-analysis-grid">
                  <div className="f100-analysis-block">
                    <span className="f100-analysis-label">故障分支归属（教学模拟）</span>
                    {activeCase.modelFamily} → <strong>{activeCase.branchTag}</strong>
                  </div>
                  <div className="f100-analysis-block">
                    <span className="f100-analysis-label">物理模型公式与代入推导</span>
                    <div className="f100-formula-code">{activeCase.formula}</div>
                  </div>
                  <div className="f100-analysis-block">
                    <span className="f100-analysis-label">竞争假设证伪复盘</span>
                    {activeCase.falsificationNote}
                  </div>
                  <div className="f100-analysis-block">
                    <span className="f100-analysis-label">复测边界判据说明</span>
                    {activeCase.retest.rationale}
                  </div>
                  {activeCase.hwSwBoundary && (
                    <div className="f100-analysis-block">
                      <span className="f100-analysis-label">软硬件故障边界</span>
                      {activeCase.hwSwBoundary}
                    </div>
                  )}
                </div>
              )}
            </article>
          )}
        </div>
      </div>
    </section>
  );
}
