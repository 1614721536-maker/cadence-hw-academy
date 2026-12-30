import { useState } from 'react';
import { CheckCircle2, Clock, Download, Layers, RefreshCw, RotateCcw, Target, TrendingUp } from 'lucide-react';
import type { UserProgress } from '../types';
import {
  SRS_INTERVALS,
  computeMasteryProfile,
  enqueueSrsItem,
  removeSrsItem,
  reviewSrsItem,
  reviewTarget,
  todayDay,
  type RadarAxis,
} from '../data/masteryProfile';
import {
  RETEST_DRILLS,
  discardRetestDraft,
  restoreRetestBestPass,
  startFreshRetestSet,
  submitRetestSet,
  updateRetestAnswer,
  updateRetestVerdict,
  type RetestSetId,
} from '../data/retestDrills';
import { downloadRecord, type StudioTab } from '../data/studio';

export function RadarChart({ axes }: { axes: RadarAxis[] }) {
  const cx = 220;
  const cy = 158;
  const radius = 94;
  const labels: Record<string, string> = {
    analog: '模拟器件', power: '电源保护', embedded: '嵌入接口', highspeed: '高速互连',
    cadence: 'Cadence', emc: '可靠性', debug: '波形排障', review: '量产评审',
  };
  const n = axes.length;
  const pt = (idx: number, frac: number): [number, number] => {
    const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / n;
    return [cx + Math.cos(angle) * radius * frac, cy + Math.sin(angle) * radius * frac];
  };
  const ring = (frac: number) =>
    axes.map((_, i) => pt(i, frac).map(v => v.toFixed(1)).join(',')).join(' ');
  const dataPoly = axes
    .map((a, i) => pt(i, a.score / 100).map(v => v.toFixed(1)).join(','))
    .join(' ');

  return (
    <svg
      viewBox="0 0 440 316"
      role="img"
      aria-label="8 维硬件研发能力雷达图"
      style={{ width: '100%', maxWidth: '440px', height: 'auto', display: 'block', margin: '0 auto' }}
    >
      {[0.25, 0.5, 0.75, 1].map(f => (
        <polygon key={f} points={ring(f)} fill="none" stroke="var(--border-strong)" strokeWidth={1} />
      ))}
      {axes.map((a, i) => {
        const [ex, ey] = pt(i, 1);
        const [lx, ly] = pt(i, 1.22);
        const anchor = Math.abs(lx - cx) < 12 ? 'middle' : lx > cx ? 'start' : 'end';
        return (
          <g key={a.id}>
            <line x1={cx} y1={cy} x2={ex} y2={ey} stroke="var(--border-strong)" strokeWidth={1} />
            <text x={lx} y={ly} textAnchor={anchor} fill="var(--text)" fontSize="16" fontWeight="600">
              {labels[a.id] ?? a.label}
            </text>
            <text x={lx} y={ly + 18} textAnchor={anchor} fill="var(--accent)" fontSize="15">
              {a.score}%
            </text>
          </g>
        );
      })}
      <polygon points={dataPoly} fill="rgba(56, 189, 248, 0.24)" stroke="#38bdf8" strokeWidth={2.2} />
      {axes.map((a, i) => {
        const [dx, dy] = pt(i, a.score / 100);
        return <circle key={a.id} cx={dx} cy={dy} r={3.6} fill="#38bdf8" />;
      })}
    </svg>
  );
}

export function StudioProfile({
  progress,
  srsRaw,
  saveSrs,
  retestRaw = [],
  saveRetest,
  goTab,
  openLab,
  openQuiz,
}: {
  progress: UserProgress;
  srsRaw: string[];
  saveSrs: (next: string[]) => void;
  retestRaw?: string[];
  saveRetest?: (next: string[]) => void;
  goTab: (tab: StudioTab, rev?: 'A' | 'B', round?: number) => void;
  openQuiz: (id: string) => void;
  openLab: (id: string, ref?: string) => void;
}) {
  const today = todayDay();
  const profile = computeMasteryProfile(progress, today);
  const [activeRetestSet, setActiveRetestSet] = useState<RetestSetId>(profile.retest.recommendedSet);
  const currentSetStatus = activeRetestSet === 'A' ? profile.retest.setA : profile.retest.setB;

  function actionFor(id: string) {
    const target = reviewTarget(id);
    if (!target) return;
    switch (target.kind) {
      case 'quiz': return () => openQuiz(target.id);
      case 'part': return () => openLab(target.id, target.ref);
      case 'wave': return () => goTab('wave', undefined, target.index);
      case 'defense': return () => goTab('defense', 'B', target.index);
      case 'design': return () => goTab('design', 'B');
      case 'board': return () => goTab('board');
      case 'product': return () => goTab('product');
      case 'scope': return () => goTab('scope');
      case 'review': return () => goTab('review');
    }
  }

  const exportPortfolio = () => {
    const effA = profile.retest.setA.bestPass ?? profile.retest.setA;
    const effB = profile.retest.setB.bestPass ?? profile.retest.setB;
    downloadRecord(
      'Cadence-个人硬件研发能力档案-' + today,
      [
        `Cadence 高级硬件研发工程师 · 个人能力与作品档案（${today}）`,
        `当前实证分层：${profile.evidenceLevelLabel}`,
        `站内综合进度：${profile.overallReadiness}% ｜ 客观实证均值：${profile.verifiedReadiness}%`,
        '【五层能力实证阶梯（阅读与实证分离）】',
        ...profile.evidenceLayers.map(
          (l) => `- ${l.tier} ${l.title}：${l.status}（${l.count}/${l.total}，${l.summary}）`
        ),
        `【隔周换参复测】数值通过 ${profile.retest.passedSets}/2 组（A 组数值 ${effA.passedCount}/4·判断 ${effA.verdictPassedCount}/4；B 组数值 ${effB.passedCount}/4·判断 ${effB.verdictPassedCount}/4）｜隔周综合达标：${profile.retest.spacedMastered ? `已达标（间隔 ${profile.retest.dayGap} 天）` : profile.retest.strictBothPassed ? `尚缺间隔天数（当前仅间隔 ${profile.retest.dayGap ?? 0} 天，须满 7 天开空白卷复测）` : profile.retest.bothPassed ? '仅数值复测通过（工程判断未全过）' : '待完成'}`,
        '【八维能力评估】',
        ...profile.radar.map(a => `- ${a.label}：站内进度 ${a.score}%｜${a.evidenceTag}（${a.detail}）`),
        '【错题与待练器件 Top 8】',
        ...profile.weakItems.slice(0, 8).map((w, i) => `${i + 1}. ${w.title} — ${w.reason}`),
        '【1/3/7/15/30 天间隔复习队列】',
        ...(profile.srsEntries.length
          ? profile.srsEntries.map(
              e => `- ${e.label}｜阶段 ${SRS_INTERVALS[e.stage]} 天｜下次复习 ${e.dueDate}｜失误 ${e.misses} 次`
            )
          : ['当前无待复习条目']),
        '【独立工程作品档案】',
        ...profile.portfolio.map(p => `- ${p.name}：${p.status}`),
      ].join('\n')
    );
  };

  return (
    <div className="stack-md">
      {/* Five-Tier Evidence Ladder (v57): explicitly separates reading coverage from verified engineering capability */}
      <section className="card stack-md" aria-label="五层能力实证阶梯" data-testid="evidence-ladder">
        <div className="st-bar">
          <div>
            <h2>
              <Layers size={17} style={{ verticalAlign: '-3px', marginRight: '6px' }} />
              能力证据分层（已阅读 vs 实证能力严格分离）
            </h2>
            <p className="text-muted" style={{ fontSize: '13.5px', marginTop: '4px' }}>
              勾选专题或看图只推进「L1 已阅读」，绝不冒充实测或复核能力；每一层技能状态均由对应客观证据推进。
            </p>
          </div>
          <span className="badge badge-accent" data-testid="evidence-level-badge">
            {profile.evidenceLevelLabel}
          </span>
        </div>

        <div className="st-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))' }}>
          {profile.evidenceLayers.map((layer) => (
            <div key={layer.id} className="st-block stack-sm" data-testid={`evidence-layer-${layer.id}`}>
              <div className="flex-between" style={{ gap: '6px' }}>
                <strong style={{ fontSize: '13.5px' }}>{layer.tier}</strong>
                <span
                  className={`badge ${
                    layer.status === '已达标'
                      ? 'badge-green'
                      : layer.status === '进行中'
                        ? 'badge-accent'
                        : ''
                  }`}
                >
                  {layer.status}
                </span>
              </div>
              <div style={{ fontSize: '13px', fontWeight: 600 }}>{layer.title}</div>
              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${layer.pct}%` }} />
              </div>
              <small>{layer.summary}</small>
              <small style={{ color: 'var(--muted)' }}>{layer.note}</small>
            </div>
          ))}
        </div>
      </section>

      <section className="card stack-md">
        <div className="st-bar">
          <div>
            <h2>个人硬件研发能力档案与长期掌握系统</h2>
            <p className="text-muted" style={{ fontSize: '13.5px', marginTop: '4px' }}>
              下方保留「站内综合进度」用于跟踪打卡，同时在每项维度单列「实证状态」以暴露纯阅读无实证的真实短板。
            </p>
          </div>
          <div className="flex-row flex-wrap" style={{ gap: '8px' }}>
            <span className="badge badge-accent">站内综合进度 {profile.overallReadiness}%</span>
            <span className="badge badge-green">客观实证均值 {profile.verifiedReadiness}%</span>
            <button type="button" className="btn btn-sm" onClick={exportPortfolio}>
              <Download size={14} /> 导出个人成长档案
            </button>
          </div>
        </div>

        <div className="st-grid">
          <div className="st-block">
            <h3 style={{ marginBottom: '8px' }}>
              <TrendingUp size={16} style={{ verticalAlign: '-2px', marginRight: '6px' }} />
              八维硬件研发能力雷达图
            </h3>
            <RadarChart axes={profile.radar} />
          </div>
          <div className="st-block stack-sm">
            <h3>各维度明细（站内进度 vs 实证状态）</h3>
            {profile.radar.map(axis => (
              <div key={axis.id} style={{ padding: '6px 0', borderBottom: '1px solid var(--border)' }}>
                <div className="flex-between flex-wrap" style={{ fontSize: '13.5px', gap: '6px' }}>
                  <strong>{axis.label}</strong>
                  <span className="flex-row" style={{ gap: '6px' }}>
                    <span
                      className={`badge ${
                        axis.verifiedPct > 0
                          ? 'badge-green'
                          : axis.readingPct > 0
                            ? 'badge-amber'
                            : ''
                      }`}
                    >
                      {axis.evidenceTag}
                    </span>
                    <span className="mono text-accent">{axis.score}%</span>
                  </span>
                </div>
                <div className="progress-track" style={{ margin: '4px 0' }}>
                  <div className="progress-fill" style={{ width: `${axis.score}%` }} />
                </div>
                <small>{axis.detail}</small>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Different-Parameter Retest (隔周换参复测 · v60) */}
      <section className="card stack-md" aria-label="隔周换参复测" data-testid="retest-drills">
        <div className="st-bar">
          <div>
            <h3>
              <RefreshCw size={16} style={{ verticalAlign: '-2px', marginRight: '6px' }} />
              隔周换参复测（数值与工程判断双达标 · 正式复测须开空白卷且间隔 ≥ 7 天）
            </h3>
            <p className="text-muted" style={{ fontSize: '13px', marginTop: '4px' }}>
              同一工程原理配置 A/B 两套参数并按周轮换（本周推荐：{profile.retest.recommendedSet} 组）。已提交历史记录与本轮重测草稿分开保存：开空白卷、切组、刷新或备份恢复均不会覆盖既有通过成绩，未提交草稿也不充作新成绩。
            </p>
          </div>
          <div className="flex-row flex-wrap" style={{ gap: '6px' }}>
            <span
              className={`badge ${
                profile.retest.spacedMastered
                  ? 'badge-green'
                  : profile.retest.bothPassed
                    ? 'badge-amber'
                    : ''
              }`}
              data-testid="retest-spaced-badge"
            >
              {profile.retest.spacedMastered
                ? `隔周复测综合达标（间隔 ${profile.retest.dayGap} 天）`
                : profile.retest.strictBothPassed
                  ? `双组数值与判断已通过（当前仅间隔 ${profile.retest.dayGap ?? 0} 天，满 7 天开空白卷重测后达标）`
                  : profile.retest.bothPassed
                    ? `仅数值复测通过（工程判断 ${(profile.retest.setA.bestPass?.verdictPassedCount ?? profile.retest.setA.verdictPassedCount) + (profile.retest.setB.bestPass?.verdictPassedCount ?? profile.retest.setB.verdictPassedCount)}/${RETEST_DRILLS.length * 2} 未全过）`
                    : '隔周复测：待完成'}
            </span>
            {(['A', 'B'] as const).map((sid) => {
              const st = sid === 'A' ? profile.retest.setA : profile.retest.setB;
              const shown = st.submittedAt ? st : st.bestPass ?? st.history ?? st;
              return (
                <button
                  key={sid}
                  type="button"
                  className={`btn btn-sm ${activeRetestSet === sid ? 'btn-primary' : ''}`}
                  data-testid={`retest-set-${sid}`}
                  onClick={() => setActiveRetestSet(sid)}
                >
                  参数组 {sid}（{st.isDraft && (st.bestPass || st.history) ? '草稿中 · 历史 ' : ''}数 {shown.passedCount}/4 · 判 {shown.verdictPassedCount}/4）
                  {st.effectiveStrictPassed ? ' ✓' : ''}
                </button>
              );
            })}
          </div>
        </div>

        {/* Preserved historical record vs active draft / failed retry banner */}
        {currentSetStatus.isDraft && (currentSetStatus.bestPass || currentSetStatus.history) && (
          <div
            className="callout callout-accent flex-between flex-wrap"
            style={{ gap: '8px', fontSize: '12.5px' }}
            data-testid="retest-draft-banner"
          >
            <div>
              <strong>本轮重测草稿进行中（草稿不充作新成绩）：</strong>
              {currentSetStatus.bestPass ? (
                <span>
                  历史通过记录已独立保留（{currentSetStatus.bestPass.submittedAt} · 数值 {currentSetStatus.bestPass.passedCount}/4 · 判断 {currentSetStatus.bestPass.verdictPassedCount}/4）。
                </span>
              ) : (
                <span>
                  上次提交记录已独立保留（{currentSetStatus.history?.submittedAt} · 数值 {currentSetStatus.history?.passedCount}/4 · 判断 {currentSetStatus.history?.verdictPassedCount}/4）。
                </span>
              )}
            </div>
            <button
              type="button"
              className="btn btn-sm"
              data-testid="retest-discard-btn"
              disabled={!saveRetest}
              onClick={() => saveRetest && saveRetest(discardRetestDraft(retestRaw, activeRetestSet))}
            >
              放弃草稿（恢复上次记录）
            </button>
          </div>
        )}

        {Boolean(currentSetStatus.submittedAt) &&
          !currentSetStatus.strictWithVerdictsPassed &&
          currentSetStatus.bestPass && (
            <div
              className="callout callout-amber flex-between flex-wrap"
              style={{ gap: '8px', fontSize: '12.5px' }}
              data-testid="retest-failed-retry-banner"
            >
              <div>
                <strong>本轮尝试未通过（{currentSetStatus.submittedAt} · 数值 {currentSetStatus.passedCount}/4 · 判断 {currentSetStatus.verdictPassedCount}/4）</strong>
                <span>
                  {' '}｜ 历史通过记录已分列保留（{currentSetStatus.bestPass.submittedAt} · 数值 {currentSetStatus.bestPass.passedCount}/4 · 判断 {currentSetStatus.bestPass.verdictPassedCount}/4）
                </span>
              </div>
              <button
                type="button"
                className="btn btn-sm"
                data-testid="retest-restore-best-btn"
                disabled={!saveRetest}
                onClick={() => saveRetest && saveRetest(restoreRetestBestPass(retestRaw, activeRetestSet))}
              >
                查看历史通过记录
              </button>
            </div>
          )}

        <div className="grid-2" style={{ gap: '10px' }}>
          {RETEST_DRILLS.map((drill, idx) => {
            const v = drill.sets[activeRetestSet];
            const val = currentSetStatus.answers[idx] ?? '';
            const ok = currentSetStatus.results[idx];
            const selectedVerdict = currentSetStatus.verdicts[idx] ?? '';
            const verdictOk = currentSetStatus.verdictResults[idx];
            const submitted = Boolean(currentSetStatus.submittedAt);
            return (
              <div key={`${drill.id}-${activeRetestSet}`} className="st-block stack-sm">
                <div className="flex-between flex-wrap" style={{ gap: '6px' }}>
                  <strong style={{ fontSize: '13.5px' }}>{drill.title}</strong>
                  {submitted && (
                    <span className="flex-row" style={{ gap: '4px' }}>
                      <span className={`badge ${ok ? 'badge-green' : 'badge-amber'}`}>
                        {ok ? '数值通过' : '数值超差'}
                      </span>
                      <span className={`badge ${verdictOk ? 'badge-green' : 'badge-amber'}`}>
                        {verdictOk ? '判断正确' : selectedVerdict ? '判断有误' : '判断未作答'}
                      </span>
                    </span>
                  )}
                </div>
                <div className="mono" style={{ fontSize: '12px', color: 'var(--accent)' }}>
                  {drill.formulaHint}
                </div>
                <div style={{ fontSize: '12.5px', lineHeight: 1.55 }}>{v.params}</div>
                <label className="stack-sm" style={{ gap: '4px' }}>
                  <small>① 数值核算：{v.question}</small>
                  <div className="flex-row" style={{ gap: '6px' }}>
                    <input
                      type="text"
                      inputMode="decimal"
                      className="input mono"
                      data-testid={`retest-input-${activeRetestSet}-${idx}`}
                      placeholder="只填数值"
                      value={val}
                      disabled={submitted}
                      onChange={(e) =>
                        saveRetest && saveRetest(updateRetestAnswer(retestRaw, activeRetestSet, idx, e.target.value))
                      }
                    />
                    <span className="mono" style={{ flexShrink: 0, whiteSpace: 'nowrap' }}>
                      {v.unit}
                    </span>
                  </div>
                </label>
                <div className="stack-sm" style={{ gap: '4px', paddingTop: '2px' }}>
                  <small>② 工程判断：{v.verdictPrompt}</small>
                  <div className="flex-row flex-wrap" style={{ gap: '6px' }}>
                    {v.verdictOptions.map((opt) => (
                      <label
                        key={opt.id}
                        style={{ display: 'flex', gap: '4px', alignItems: 'center', fontSize: '12px', cursor: submitted ? 'default' : 'pointer' }}
                      >
                        <input
                          type="radio"
                          name={`retest-verdict-${activeRetestSet}-${idx}`}
                          value={opt.id}
                          checked={selectedVerdict === opt.id}
                          disabled={submitted}
                          onChange={() =>
                            saveRetest &&
                            saveRetest(updateRetestVerdict(retestRaw, activeRetestSet, idx, opt.id))
                          }
                        />
                        <span>{opt.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
                {submitted && (
                  <small className={ok && verdictOk ? 'text-green' : 'text-amber'}>
                    {ok && verdictOk
                      ? `✓ ${v.takeaway}`
                      : !ok
                        ? v.integerOnly
                          ? `数值不符合要求：本题定时器仅支持整微秒，须按 ${drill.formulaHint} 向上取整至最小整数微秒（严禁小数或向下截断）。`
                          : v.acceptedValues
                            ? `数值不符合要求：须按 ${drill.formulaHint} 精确给出保留 1 位小数的理论值或向上取整的最小整微秒。`
                            : `数值未落在不跨门限的最小合格区间（请严格按 ${drill.formulaHint} 验算，严禁向下截断）。`
                        : '数值通过，但工程判断尚未正确；请点下方「开空白卷重测」重新独立作答。'}
                  </small>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex-between flex-wrap" style={{ gap: '8px' }}>
          <small>
            历史记录：A 组（{profile.retest.setA.bestPass?.submittedAt || profile.retest.setA.submittedAt || profile.retest.setA.history?.submittedAt || '未提交'}
            {profile.retest.setA.isDraft && (profile.retest.setA.bestPass || profile.retest.setA.history) ? ' · 草稿未交' : ''}）· B 组（
            {profile.retest.setB.bestPass?.submittedAt || profile.retest.setB.submittedAt || profile.retest.setB.history?.submittedAt || '未提交'}
            {profile.retest.setB.isDraft && (profile.retest.setB.bestPass || profile.retest.setB.history) ? ' · 草稿未交' : ''}）
            {profile.retest.dayGap !== null ? ` · 间隔 ${profile.retest.dayGap} 天` : ''}
          </small>
          <div className="flex-row flex-wrap" style={{ gap: '6px' }}>
            {currentSetStatus.submittedAt && (
              <button
                type="button"
                className="btn btn-sm"
                data-testid="retest-fresh-btn"
                disabled={!saveRetest}
                onClick={() => saveRetest && saveRetest(startFreshRetestSet(retestRaw, activeRetestSet))}
              >
                <RotateCcw size={13} /> 开空白卷重测（参数组 {activeRetestSet}）
              </button>
            )}
            <button
              type="button"
              className="btn btn-sm btn-primary"
              data-testid="retest-submit-btn"
              disabled={!saveRetest || Boolean(currentSetStatus.submittedAt) || currentSetStatus.isBlank}
              onClick={() => saveRetest && saveRetest(submitRetestSet(retestRaw, activeRetestSet, today))}
            >
              {currentSetStatus.submittedAt
                ? `参数组 ${activeRetestSet} 已提交（请开空白卷重测）`
                : currentSetStatus.isBlank
                  ? `请先作答后再提交（空卷不可提交）`
                  : `核对参数组 ${activeRetestSet} 计算与结论`}
            </button>
          </div>
        </div>
      </section>

      <section className="card stack-md" aria-label="1-3-7-15-30 天间隔复习系统">
        <div className="st-bar">
          <div>
            <h3>
              <Clock size={16} style={{ verticalAlign: '-2px', marginRight: '6px' }} />
              1 / 3 / 7 / 15 / 30 天间隔复习队列
            </h3>
            <p className="text-muted" style={{ fontSize: '13px', marginTop: '4px' }}>
              答错波形或答辩题会自动加入。随时可回原题练习，到期后自评一次，记住则延长间隔，遗忘则次日再练。
            </p>
          </div>
          <span className={`badge ${profile.dueSrs.length > 0 ? 'badge-accent' : 'badge-green'}`}>
            今日到期 {profile.dueSrs.length} / 队列共 {profile.srsEntries.length} 项
          </span>
        </div>

        {profile.srsEntries.length === 0 ? (
          <div className="st-callout">
            <p style={{ margin: 0 }}>
              队列为空。你可以从下方「错题与待练器件」一键加入，或在「原理与波形 / 技术答辩」中做题自动捕获薄弱点。
            </p>
          </div>
        ) : (
          <div className="stack-sm">
            {profile.srsEntries.map(entry => {
              const due = entry.dueDate <= today;
              const review = actionFor(entry.id);
              const curDays = SRS_INTERVALS[entry.stage];
              const nextDays = SRS_INTERVALS[Math.min(SRS_INTERVALS.length - 1, entry.stage + 1)];
              return (
                <div key={entry.id} className="st-row">
                  <div>
                    <strong className={due ? 'text-amber' : 'text-green'}>
                      {due ? '今日到期' : `计划 ${entry.dueDate}`}
                    </strong>
                    <div>
                      <small>
                        当前间隔 {curDays} 天 · 累计失误 {entry.misses} 次
                      </small>
                    </div>
                  </div>
                  <div className="flex-between flex-wrap" style={{ gap: '8px' }}>
                    <span>{entry.label}</span>
                    <div className="flex-row flex-wrap" style={{ gap: '6px' }}>
                      {review && <button type="button" className="btn btn-sm" onClick={review}>回到原题</button>}
                      {due && <>
                        <button
                          type="button"
                          className="btn btn-sm btn-primary"
                          onClick={() => saveSrs(reviewSrsItem(srsRaw, entry.id, true, today))}
                        >
                          <CheckCircle2 size={14} /> 能独立复述（{nextDays} 天后）
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => saveSrs(reviewSrsItem(srsRaw, entry.id, false, today))}
                        >
                          <RotateCcw size={14} /> 仍模糊（重置 1 天）
                        </button>
                      </>}
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => saveSrs(removeSrsItem(srsRaw, entry.id))}
                      >
                        移出
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <div className="st-grid">
        <section className="card stack-sm" aria-label="薄弱器件与知识点排行">
          <h3>
            <Target size={16} style={{ verticalAlign: '-2px', marginRight: '6px' }} />
            错题与待练器件
          </h3>
          <small>待练表示尚未通过独立练习，不计入错误次数。</small>
          {profile.weakItems.length === 0 && <p>当前没有错题或待练器件，可进入每周抽考。</p>}
          {profile.weakItems.slice(0, 8).map((item, idx) => {
            const queued = profile.srsEntries.some(entry => entry.id === item.id);
            const practice = actionFor(item.id);
            return (
              <div key={item.id} className="st-block stack-sm">
                <div className="flex-between flex-wrap" style={{ gap: '6px' }}>
                  <strong>
                    #{idx + 1} {item.title}
                  </strong>
                  <div className="flex-row flex-wrap" style={{ gap: '6px' }}>
                    <button
                      type="button"
                      className="btn btn-sm"
                      disabled={queued}
                      onClick={() => saveSrs(enqueueSrsItem(srsRaw, item.id, item.title, today, false))}
                    >
                      {queued ? '已在复习队列' : '+ 加入间隔复习'}
                    </button>
                    {practice && (
                      <button type="button" className="btn btn-sm btn-primary" onClick={practice}>
                        {item.kind === 'quiz' ? '重做错题' : item.kind === 'part' ? '练习器件' : '去补强'}
                      </button>
                    )}
                  </div>
                </div>
                <small>{item.reason}</small>
              </div>
            );
          })}
        </section>

        <section className="card stack-sm" aria-label="错误原因归因分析与每周抽考">
          <h3>错误原因归因分析</h3>
          {profile.errorPatterns.map(pat => (
            <div key={pat.category} className="st-block">
              <div className="flex-between">
                <strong>{pat.category}</strong>
                <span className={`badge ${pat.count > 0 ? 'badge-accent' : 'badge-green'}`}>
                  {pat.count > 0 ? `记录 ${pat.count} 项` : '暂未暴露'}
                </span>
              </div>
              <small style={{ display: 'block', marginTop: '4px' }}>{pat.advice}</small>
            </div>
          ))}

          <h3 style={{ marginTop: '12px' }}>{profile.weeklyExam.weekTag}</h3>
          <small>每周一轮换。勾选表示已有合格记录，可重新抽练，不代表本周已重考。</small>
          {profile.weeklyExam.tasks.map(t => (
            <div key={t.title} className="flex-between flex-wrap" style={{ gap: '8px', padding: '6px 0', borderBottom: '1px solid var(--border)' }}>
              <span style={{ fontSize: '13.5px' }}>
                <b className={t.done ? 'text-green' : 'text-amber'}>{t.done ? '✓ ' : '○ '}</b>
                {t.title}
              </span>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  if (t.actionKind === 'part' && t.labId) openLab(t.labId, t.partRef);
                  else if (t.actionKind === 'wave') goTab('wave', undefined, t.sceneIdx);
                  else if (t.actionKind === 'defense') goTab('defense', 'B', t.roundIdx ?? 0);
                  else if (t.needsDesign) goTab('design', 'B');
                  else goTab('board');
                }}
              >
                {t.done ? '复盘' : '开始抽考'}
              </button>
            </div>
          ))}
        </section>
      </div>

      <section className="card stack-sm" aria-label="独立工程作品档案">
        <h3>独立工程作品档案（可导出作为评审记录）</h3>
        <div className="st-grid">
          {profile.portfolio.map(item => (
            <div key={item.name} className="st-block flex-between flex-wrap" style={{ gap: '8px' }}>
              <div>
                <strong>{item.name}</strong>
                <div>
                  <small className={item.done ? 'text-green' : ''}>{item.status}</small>
                </div>
              </div>
              <button type="button" className="btn btn-sm" onClick={() => goTab(item.tab, item.rev, item.tab === 'wave' ? profile.nextWave : 0)}>
                打开
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
