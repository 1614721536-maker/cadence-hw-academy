import { CheckCircle2, Clock, Download, RotateCcw, Target, TrendingUp } from 'lucide-react';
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
import { downloadRecord, type StudioTab } from '../data/studio';

function RadarChart({ axes }: { axes: RadarAxis[] }) {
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
  goTab,
  openLab,
  openQuiz,
}: {
  progress: UserProgress;
  srsRaw: string[];
  saveSrs: (next: string[]) => void;
  goTab: (tab: StudioTab, rev?: 'A' | 'B', round?: number) => void;
  openQuiz: (id: string) => void;
  openLab: (id: string, ref?: string) => void;
}) {
  const today = todayDay();
  const profile = computeMasteryProfile(progress, today);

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
    downloadRecord(
      'Cadence-个人硬件研发能力档案-' + today,
      [
        `Cadence 高级硬件研发工程师 · 个人能力与作品档案（${today}）`,
        `站内综合进度：${profile.overallReadiness}%`,
        '【八维能力评估】',
        ...profile.radar.map(a => `- ${a.label}：${a.score}%（${a.detail}）`),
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
      <section className="card stack-md">
        <div className="st-bar">
          <div>
            <h2>个人硬件研发能力档案与长期掌握系统</h2>
            <p className="text-muted" style={{ fontSize: '13.5px', marginTop: '4px' }}>
              分数来自课程打卡、练习与提交记录，仅反映站内学习进度。答辩须用自己的 Rev B 并完成可行性证明。
            </p>
          </div>
          <div className="flex-row flex-wrap" style={{ gap: '8px' }}>
            <span className="badge badge-accent">站内综合进度 {profile.overallReadiness}%</span>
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
            <h3>各维度明细</h3>
            {profile.radar.map(axis => (
              <div key={axis.id} style={{ padding: '6px 0', borderBottom: '1px solid var(--border)' }}>
                <div className="flex-between" style={{ fontSize: '13.5px' }}>
                  <strong>{axis.label}</strong>
                  <span className="mono text-accent">{axis.score}%</span>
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
