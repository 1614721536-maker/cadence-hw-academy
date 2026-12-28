import {
  defenseLabels,
  defenseProbesState,
  defenseRound,
  prompts,
} from '../data/defense';
import { fmt } from '../data/studio';

export function StudioDefense({
  b,
  a,
  probes = [],
  proofPassed = false,
  i,
  save,
  saveProbes,
  pick,
  preview,
  design,
  onGaps,
}: {
  b: string[];
  a: string[];
  probes?: string[];
  proofPassed?: boolean;
  i: number;
  save: (v: string[]) => void;
  saveProbes?: (v: string[]) => void;
  pick: (i: number) => void;
  preview: (s: string) => void;
  design: () => void;
  onGaps?: (items: { id: string; label: string }[]) => void;
}) {
  const all = defenseLabels.map((_, n) => defenseRound(b, a, n));
  const allProbes = all.map((round, n) => defenseProbesState(probes, n, round));
  const r = all[i];
  const p = allProbes[i];
  const weak = all
    .map((q, k) => (q.issue || (allProbes[k].submitted && !allProbes[k].passed) ? k : -1))
    .filter(n => n >= 0);
  const update = (patch: Record<number, string>) => {
    save(r.update(patch));
    if (patch[6] === 'repeat' || (patch[4] === 'review' && !r.math)) {
      onGaps?.([{ id: 'def-math-' + i, label: '答辩 · ' + defenseLabels[i] + '定量推演' }]);
    }
  };
  const next = all.findIndex((q, k) => !(q.passed && allProbes[k].passed));

  const strictPassCount = all.filter((q, k) => q.passed && allProbes[k].passed).length;

  const submitProbes = () => {
    if (!saveProbes) return;
    const nextProbes = p.update(3, 'checked');
    saveProbes(nextProbes);
    if (onGaps) {
      const evaluated = defenseProbesState(nextProbes, i, r);
      if (evaluated.missedGaps.length) {
        onGaps(evaluated.missedGaps.map(g => ({ id: 'def-' + g.id, label: `答辩 · ${g.tag}` })));
      }
    }
  };

  const fullPrompt = [
    r.prompt,
    p.missedGaps.length
      ? '我在连续追问中暴露的薄弱点：' + p.missedGaps.map(g => g.tag).join('、') + '，请重点从这些漏洞切入追问。'
      : p.passed
        ? '我已通过本地三连追问，请提高难度追问一个极端温度、降本 20% 或示波器证伪工况。'
        : '本轮本地追问尚未完成，请先核对我的推演依据。',
  ].join('\n');

  return (
    <div className="stack-md">
      <section className="card stack-md">
        <div className="st-bar">
          <div>
            <h2>严格技术答辩（定量推演 + 三连深度追问）</h2>
            <p className="text-muted" style={{ fontSize: '13px', marginTop: '4px' }}>
              不再仅靠“算对 + 自查”过关：每轮须同时通过定量推演和 3 道连续工程追问（选型取舍、换参后果、高温漏电、示波器证伪、降本重构）。
            </p>
          </div>
          <div className="flex-row flex-wrap" style={{ gap: '6px' }}>
            <span className="badge badge-accent">定量自查 {all.filter(q => q.passed).length}/4</span>
            <span className="badge badge-green">{!r.actual ? '示例演练' : proofPassed ? '正式通过' : '方案练习'} {strictPassCount}/4</span>
          </div>
        </div>
        <p>{r.header}</p>
        {r.actual && !proofPassed && (
          <div className="st-callout">
            已载入你的 Rev B 参数。完成可行性证明后，合格轮次才计入能力档案。
            <button className="btn btn-sm" onClick={design}>补充证明</button>
          </div>
        )}
        {!r.actual && (
          <div className="st-callout">
            示例演练单独保存，不计入正式成绩。通过 B 版客观检查后，答辩会改用你的参数重新出题。
            <button className="btn btn-sm" onClick={design}>
              去设计
            </button>
          </div>
        )}
        <div className="st-switch">
          {defenseLabels.map((label, k) => {
            const fullDone = all[k].passed && allProbes[k].passed;
            const hasWeak = all[k].issue || (allProbes[k].submitted && !allProbes[k].passed);
            return (
              <button key={label} className="btn" aria-pressed={k === i} onClick={() => pick(k)}>
                {label}
                {fullDone ? ' ✓✓' : all[k].passed ? ' ✓(待追问)' : hasWeak ? ' · 待练' : ''}
              </button>
            );
          })}
        </div>

        <h3>第 {i + 1} 轮 · 第一关：定量推演与工程依据</h3>
        <p style={{ fontWeight: 600 }}>{r.q.text}</p>
        <label className="st-field">
          你的计算 / {r.q.unit}
          <input
            value={r.value}
            disabled={r.submitted}
            maxLength={16}
            inputMode="decimal"
            onChange={e => update({ 2: e.target.value })}
          />
          <small>允许误差 ±0.01 {r.q.unit}，只填非负数值。</small>
        </label>
        <label className="st-field">
          {prompts[i]}
          <textarea
            rows={4}
            maxLength={400}
            value={r.text}
            disabled={r.submitted}
            placeholder="写出依据、风险和复测方法，至少 12 字"
            onChange={e => update({ 3: e.target.value })}
          />
        </label>
        <div className="st-switch">
          {!r.submitted && !r.issue && (
            <button className="btn" onClick={() => update({ 6: 'repeat' })}>
              暂时不会，加入复习
            </button>
          )}
          {!r.submitted && (
            <button className="btn btn-primary" disabled={!r.ready} onClick={() => update({ 4: 'review' })}>
              锁定本轮并核对
            </button>
          )}
        </div>
        {r.submitted && (
          <div className="st-callout" role="status">
            <strong>
              {r.math ? '计算通过' : '计算需复习'} · {fmt(r.q.expected)} {r.q.unit}
            </strong>
            <p>{r.q.reason}</p>
            <p>
              本地只判计算。请对照上面的要点检查自己的解释，未覆盖风险或复测时选“换条件重练”，随后完成下方 3 道连续追问。
            </p>
            <div className="st-switch">
              {r.math && !r.passed && (
                <button className="btn btn-primary" onClick={() => update({ 5: 'confirmed' })}>
                  已自查理由与复测
                </button>
              )}
              {!r.passed && (
                <button className="btn" onClick={() => save(r.retry())}>
                  换条件重练
                </button>
              )}
              {r.passed && <b>第一关已通过</b>}
            </div>
          </div>
        )}

        {saveProbes && !r.passed && <p className="text-muted">完成第一关计算与自查后，解锁本轮三道追问。</p>}
        {saveProbes && r.passed && (
          <div className="stack-sm" style={{ borderTop: '1px solid var(--border)', paddingTop: '14px' }}>
            <div className="st-bar">
              <h3>第 {i + 1} 轮 · 第二关：严格连续技术追问（3 题全对才算过关）</h3>
              <span className={`badge ${p.passed ? 'badge-green' : 'badge-accent'}`}>
                {p.passed
                  ? '追问 3/3 全过 ✓'
                  : p.submitted
                    ? `追问 ${p.marks.filter(Boolean).length}/3 · 有知识漏洞`
                    : '待完成 3 连追问'}
              </span>
            </div>
            {p.legacy && <p>旧版追问没有记录方案参数，已保留原选项。请按当前方案复核并重新提交。</p>}
            {p.list.map((item, idx) => (
              <div key={item.id} className="st-block stack-sm">
                <strong>{item.question}</strong>
                <div className="stack-sm">
                  {[0, 1, 2].map(n => (n + i + idx) % 3).map(optIdx => (
                    <label key={optIdx} className="flex-row" style={{ gap: '8px', cursor: 'pointer', fontSize: '14px' }}>
                      <input
                        type="radio"
                        name={`def-probe-${i}-${idx}`}
                        disabled={p.submitted}
                        checked={p.chosen[idx] === String(optIdx)}
                        onChange={() => saveProbes(p.update(idx as 0 | 1 | 2, String(optIdx)))}
                      />
                      <span>{item.options[optIdx]}</span>
                    </label>
                  ))}
                </div>
                {p.submitted && (
                  <div className={`callout ${p.marks[idx] ? 'callout-green' : 'callout-amber'}`} style={{ marginTop: '6px' }}>
                    <b>{p.marks[idx] ? '追问通过' : `发现知识漏洞 · 【${item.gapTag}】`}</b>
                    <div>{item.why}</div>
                    {!p.marks[idx] && <small>针对性复习：{item.remediationHint}</small>}
                  </div>
                )}
              </div>
            ))}
            <div className="st-switch">
              <button
                type="button"
                className="btn btn-primary"
                disabled={!p.ready || p.submitted}
                onClick={submitProbes}
              >
                {p.passed ? '本轮三连追问已通过 ✓' : '提交三连追问核对'}
              </button>
              {p.submitted && !p.passed && (
                <button type="button" className="btn" onClick={() => saveProbes(p.reset())}>
                  清空本轮追问重答
                </button>
              )}
              {r.passed && p.passed && next >= 0 && (
                <button type="button" className="btn" onClick={() => pick(next)}>
                  下一轮答辩 →
                </button>
              )}
            </div>
          </div>
        )}

        <div className="st-bar">
          <button className="btn" disabled={!r.ready} onClick={() => preview(fullPrompt)}>
            预览 AI 评审与连续追问
          </button>
          <small>预览仅写入助教草稿。核对后手动发送，外接模型需在助教中配置。不会附带工程文件。</small>
        </div>
      </section>

      <section className="card stack-md">
        <h3>薄弱点与针对性复习计划</h3>
        {!weak.length && (
          <p>计算有误、解释待补或三连追问暴露知识漏洞时，这里会自动列出对应练习并同步到「能力档案」间隔复习队列。</p>
        )}
        {weak.map(k => (
          <div className="st-row" key={k}>
            <button className="btn" onClick={() => pick(k)}>
              {defenseLabels[k]}
            </button>
            <div>
              <p style={{ margin: 0 }}>{all[k].q.hint}</p>
              {allProbes[k].missedGaps.length > 0 && (
                <small>
                  漏洞标签：{allProbes[k].missedGaps.map(g => `${g.tag}（${g.hint}）`).join('；')}
                </small>
              )}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
