import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Cpu, FlaskConical, RotateCcw, ShieldAlert, Shuffle } from 'lucide-react';
import {
  COLD_CAUSAL_CHOICES,
  COLD_FALSIFY_CRITERIA,
  COLD_FIRST_PROBES,
  COLD_FIX_OPTIONS,
  COLD_HYPOTHESES,
  COLD_RETEST_CHOICES,
  COLD_SCENARIO_BRIEF,
  COLD_SCOPE_SETUPS,
  COLD_SHOCK_GATE,
  COLD_SHOCK_VALIDITY,
  completeColdStage4,
  evaluateColdStage1,
  evaluateColdStage2,
  evaluateColdStage3,
  evaluateColdStage4,
  parseColdCase,
  switchColdVariant,
  updateColdSlot,
  type ColdProbeData,
  type ColdVariantId,
} from '../data/coldStartIncident';

function ColdTraceChart({
  trace,
  cursors,
}: {
  trace: NonNullable<ColdProbeData['trace']>;
  cursors?: ColdProbeData['cursors'];
}) {
  const [min, max] = trace.limits;
  const { ticks, reference } = trace;
  const x = (t: number) => 46 + ((t - ticks[0]) * 356) / (ticks[ticks.length - 1] - ticks[0]);
  const y = (v: number) => 16 + ((max - v) * 112) / (max - min);
  const uniqueCursorTimes = Array.from(new Set((cursors ?? []).map((c) => c.tUs)));
  const channelColor = (channelName: string) =>
    trace.channels.find((c) => c.label === channelName)?.color ?? '#ffffff';
  return (
    <figure className="incident-trace" style={{ margin: '8px 0 4px' }}>
      <figcaption style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', fontSize: '12px' }}>
        {trace.channels.map((c) => (
          <span key={c.label} style={{ color: c.color, fontWeight: 700 }}>
            ━ {c.label} / V
          </span>
        ))}
        <span style={{ color: '#cbd5e1' }}>┄ {reference.label}</span>
      </figcaption>
      <svg
        viewBox="0 0 420 176"
        role="img"
        aria-label={trace.channels.map((c) => c.label).join('、') + ' 低温突发波形，虚线为 ' + reference.label}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1={16} y2={128} stroke="#31475b" />
            <text x={x(t)} y={145}>
              {t}
            </text>
          </g>
        ))}
        {[max, reference.value, min].map((v) => (
          <g key={v}>
            <line
              x1={46}
              x2={402}
              y1={y(v)}
              y2={y(v)}
              stroke={v === reference.value ? '#f59e0b' : '#31475b'}
              strokeDasharray={v === reference.value ? '5 4' : ''}
            />
            <text x={22} y={y(v) + 4}>
              {v.toFixed(1)}
            </text>
          </g>
        ))}
        <text x={222} y={166}>
          {trace.axis}
        </text>
        {trace.channels.map((c) => (
          <polyline
            key={c.label}
            stroke={c.color}
            strokeWidth={2.5}
            fill="none"
            points={c.points.map(([t, v]) => `${x(t).toFixed(1)},${y(v).toFixed(1)}`).join(' ')}
          />
        ))}
        {uniqueCursorTimes.map((tUs) => (
          <line
            key={`guide-${tUs}`}
            x1={x(tUs)}
            x2={x(tUs)}
            y1={16}
            y2={128}
            stroke="#94a3b8"
            strokeWidth={1}
            strokeDasharray="2 3"
          />
        ))}
        {cursors?.map((cur) => {
          const color = channelColor(cur.channel);
          return (
            <circle
              key={`${cur.channel}-${cur.tUs}-${cur.valueV}`}
              cx={x(cur.tUs)}
              cy={y(cur.valueV)}
              r={4}
              fill={color}
              stroke="#0f172a"
              strokeWidth={1.3}
              data-channel={cur.channel}
              data-t={cur.tUs}
              data-v={cur.valueV.toFixed(2)}
            />
          );
        })}
      </svg>
      {cursors && cursors.length > 0 && (
        <div className="flex-row flex-wrap" style={{ gap: '6px', marginTop: '4px', fontSize: '11.5px' }}>
          {cursors.map((cur) => {
            const color = channelColor(cur.channel);
            return (
              <span
                key={`${cur.channel}-${cur.tUs}-${cur.note}`}
                className="badge mono"
                data-channel={cur.channel}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    width: '7px',
                    height: '7px',
                    borderRadius: '50%',
                    background: color,
                    flexShrink: 0,
                  }}
                />
                {cur.note}：t={cur.tUs}µs · {cur.valueV.toFixed(2)}V
              </span>
            );
          })}
        </div>
      )}
    </figure>
  );
}

export function ColdStartIncidentLab({
  answers,
  onChange,
}: {
  answers: string[];
  onChange: (next: string[]) => void;
}) {
  const [feedback, setFeedback] = useState<{ stage: number; ok: boolean; text: string } | null>(null);
  const state = parseColdCase(answers);

  const setSlot = (idx: number, val: string) => {
    setFeedback(null);
    onChange(updateColdSlot(answers, idx, val));
  };

  const toggleHypothesis = (id: string) => {
    const next = state.hypotheses.includes(id)
      ? state.hypotheses.filter((x) => x !== id)
      : [...state.hypotheses, id];
    setSlot(1, next.join(','));
  };

  const revealProbe = (id: ColdProbeData['id']) => {
    if (state.revealedProbes.includes(id)) return;
    setSlot(5, [...state.revealedProbes, id].join(','));
  };

  const handleSwitchVariant = (target: ColdVariantId) => {
    setFeedback(null);
    onChange(switchColdVariant(answers, target));
  };

  const submitStage1 = () => {
    const res = evaluateColdStage1(state);
    setFeedback({ stage: 1, ok: res.ok, text: res.message });
    if (res.ok) {
      onChange(updateColdSlot(answers, 4, 'passed'));
    }
  };

  const submitStage2 = () => {
    const res = evaluateColdStage2(state);
    setFeedback({ stage: 2, ok: res.ok, text: res.message });
    if (res.ok) {
      onChange(updateColdSlot(answers, 9, 'passed'));
    }
  };

  const submitStage3 = () => {
    const res = evaluateColdStage3(state);
    setFeedback({ stage: 3, ok: res.ok, text: res.message });
    if (res.ok) {
      onChange(updateColdSlot(answers, 12, 'passed'));
    }
  };

  const submitStage4 = () => {
    const res = evaluateColdStage4(state);
    setFeedback({ stage: 4, ok: res.ok, text: res.message });
    if (res.ok) {
      onChange(completeColdStage4(answers, state.variantId));
    }
  };

  return (
    <section
      className="card stack-md"
      aria-label="低温换料启动重启综合排障训练"
      data-testid="cold-start-incident-lab"
    >
      {/* Header & Dual Status Badges (Current Run + Historical Best vs Real-Board Pending Gate) */}
      <div className="flex-between flex-wrap" style={{ gap: '10px' }}>
        <div className="stack-sm" style={{ gap: '4px' }}>
          <div className="flex-row flex-wrap" style={{ gap: '6px' }}>
            <span className="badge badge-accent mono">{COLD_SCENARIO_BRIEF.code}</span>
            <span className="badge badge-amber">盲板双隐藏根因 · 四阶段证伪 + 二轮换供冲击</span>
          </div>
          <h2 style={{ fontSize: '18px', margin: 0 }}>{COLD_SCENARIO_BRIEF.title}</h2>
        </div>

        <div className="flex-row flex-wrap" style={{ gap: '6px' }}>
          <span
            className={`badge ${state.stage4Passed ? 'badge-green' : 'badge-accent'}`}
            data-testid="cold-sim-status"
          >
            本轮进度 {state.completedStepCount} / 4
            {state.anySimulatedPassed ? ` · 历史已通变体 ${state.passedVariants.join('/')}` : ''}
          </span>
          <span className="badge badge-amber" data-testid="cold-realboard-status">
            实板低温箱验证：待完成（仅仿真不可替代实测）
          </span>
        </div>
      </div>

      {/* Blind Variant Switcher — zero spoiler on root cause! */}
      <div className="card-elevated flex-between flex-wrap" style={{ gap: '8px', padding: '10px 12px' }}>
        <div style={{ fontSize: '13px' }}>
          <strong className="text-accent">当前盲测样品：</strong>
          <span className="mono">{state.variant.blindLabel}</span>
          <span className="text-muted">（两块盲板首屏现象与启动日志几乎完全一致，只有实测同步波形才能区分真实根因）</span>
        </div>
        <div className="flex-row flex-wrap" style={{ gap: '6px' }}>
          {(['A', 'B'] as const).map((vid) => {
            const isActive = state.variantId === vid;
            const passed = state.passedVariants.includes(vid);
            return (
              <button
                key={vid}
                type="button"
                className={`btn btn-sm ${isActive ? 'btn-primary' : ''}`}
                data-testid={`cold-variant-${vid}`}
                onClick={() => handleSwitchVariant(vid)}
              >
                <Shuffle size={13} />
                <span>
                  盲板 #{vid}
                  {passed ? ' ✓' : ''}
                </span>
              </button>
            );
          })}
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => handleSwitchVariant(state.variantId)}
          >
            <RotateCcw size={13} />
            <span>重做本盲板</span>
          </button>
        </div>
      </div>

      {/* First Screen: Phenomenon & Available Instruments ONLY (no spoilers!) */}
      <div className="callout callout-accent stack-sm" style={{ gap: '6px' }}>
        <div style={{ fontSize: '13.5px', lineHeight: 1.65 }}>
          <strong className="text-accent">现场故障现象（第一屏仅给事实与仪器）：</strong>
          {COLD_SCENARIO_BRIEF.symptom}
        </div>
        <div style={{ fontSize: '13px', lineHeight: 1.65, color: 'var(--muted)' }}>
          <strong style={{ color: 'var(--text)' }}>可用样板与测试仪器：</strong>
          {COLD_SCENARIO_BRIEF.assets}
        </div>
      </div>

      {/* Stepper Bar */}
      <ol className="incident-progress" style={{ margin: 0 }}>
        {[
          '1. 竞争假设与首测点',
          '2. 分步取证与因果证伪',
          '3. 整改权衡与同条件复测',
          '4. 二轮换供/交期冲击把关',
        ].map((label, idx) => {
          const done =
            (idx === 0 && state.stage1Passed) ||
            (idx === 1 && state.stage2Passed) ||
            (idx === 2 && state.stage3Passed) ||
            (idx === 3 && state.stage4Passed);
          const current =
            (idx === 0 && !state.stage1Passed) ||
            (idx === 1 && state.stage1Passed && !state.stage2Passed) ||
            (idx === 2 && state.stage2Passed && !state.stage3Passed) ||
            (idx === 3 && state.stage3Passed && !state.stage4Passed);
          return (
            <li key={label} aria-current={current ? 'step' : undefined} className={done ? 'is-done' : ''}>
              {done ? '✓ ' : ''}
              {label}
            </li>
          );
        })}
      </ol>

      {/* STAGE 1: Competing Hypotheses + Falsifying Evidence + First Probe */}
      <div className="card-elevated stack-sm" style={{ padding: '14px' }}>
        <div className="flex-between flex-wrap" style={{ gap: '6px' }}>
          <h3 style={{ margin: 0, fontSize: '15px' }}>
            <FlaskConical size={16} style={{ verticalAlign: '-3px', marginRight: '6px' }} />
            阶段 1：先提竞争假设与证伪判据，再决定第一根探针落哪里
          </h3>
          {state.stage1Passed && <span className="badge badge-green">阶段 1 已通过</span>}
        </div>

        <fieldset style={{ border: 'none', padding: 0, margin: 0 }} className="stack-sm">
          <legend style={{ fontWeight: 700, fontSize: '13px', marginBottom: '6px' }}>
            ① 勾选至少 2 条可能成立的竞争解释（多选）：
          </legend>
          {COLD_HYPOTHESES.map((h) => (
            <label
              key={h.id}
              style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', fontSize: '13px', cursor: 'pointer' }}
            >
              <input
                type="checkbox"
                checked={state.hypotheses.includes(h.id)}
                disabled={state.stage1Passed}
                onChange={() => toggleHypothesis(h.id)}
              />
              <span>{h.text}</span>
            </label>
          ))}
        </fieldset>

        <fieldset style={{ border: 'none', padding: 0, margin: '8px 0 0' }} className="stack-sm">
          <legend style={{ fontWeight: 700, fontSize: '13px', marginBottom: '6px' }}>
            ② 哪一条新证据能直接排除其中一种竞争假设？（单选）
          </legend>
          {COLD_FALSIFY_CRITERIA.map((f) => (
            <label
              key={f.id}
              style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', fontSize: '13px', cursor: 'pointer' }}
            >
              <input
                type="radio"
                name="cold-falsify"
                value={f.id}
                checked={state.falsifyId === f.id}
                disabled={state.stage1Passed}
                onChange={() => setSlot(2, f.id)}
              />
              <span>{f.text}</span>
            </label>
          ))}
        </fieldset>

        <fieldset style={{ border: 'none', padding: 0, margin: '8px 0 0' }} className="stack-sm">
          <legend style={{ fontWeight: 700, fontSize: '13px', marginBottom: '6px' }}>
            ③ 按判断价值选择第一个测试动作：
          </legend>
          {COLD_FIRST_PROBES.map((p) => (
            <label
              key={p.id}
              style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', fontSize: '13px', cursor: 'pointer' }}
            >
              <input
                type="radio"
                name="cold-first-probe"
                value={p.id}
                checked={state.firstProbeId === p.id}
                disabled={state.stage1Passed}
                onChange={() => setSlot(3, p.id)}
              />
              <span>{p.text}</span>
            </label>
          ))}
        </fieldset>

        {feedback?.stage === 1 && (
          <div className={`callout ${feedback.ok ? 'callout-green' : 'callout-red'}`} role="alert" style={{ fontSize: '13px' }}>
            {feedback.text}
          </div>
        )}

        {!state.stage1Passed && (
          <div>
            <button type="button" className="btn btn-primary btn-sm" onClick={submitStage1}>
              核对假设并解锁实测取证台
            </button>
          </div>
        )}
      </div>

      {/* STAGE 2: Stepwise Probe Unlock (raw curves & cursors ONLY) -> then Scope Setup + Reading + Causal Ruling Out */}
      {state.stage1Passed && (
        <div className="card-elevated stack-sm" style={{ padding: '14px' }}>
          <div className="flex-between flex-wrap" style={{ gap: '6px' }}>
            <h3 style={{ margin: 0, fontSize: '15px' }}>
              <Cpu size={16} style={{ verticalAlign: '-3px', marginRight: '6px' }} />
              阶段 2：按需采集原始波形与游标，独立填数并证伪竞争根因
            </h3>
            {state.stage2Passed && <span className="badge badge-green">阶段 2 已通过</span>}
          </div>

          <div className="flex-row flex-wrap" style={{ gap: '6px' }}>
            {state.variant.probes.map((probe) => {
              const opened = state.revealedProbes.includes(probe.id);
              return (
                <button
                  key={probe.id}
                  type="button"
                  className={`btn btn-sm ${opened ? 'btn-success' : ''}`}
                  data-testid={`cold-probe-${probe.id}`}
                  onClick={() => revealProbe(probe.id)}
                >
                  {opened ? '✓ 已采' : '采集'} · {probe.label}
                </button>
              );
            })}
          </div>

          {state.revealedProbes.length > 0 && (
            <div className="grid-2" style={{ gap: '10px' }}>
              {state.variant.probes
                .filter((p) => state.revealedProbes.includes(p.id))
                .map((p) => (
                  <article key={p.id} className="card stack-sm" style={{ padding: '10px 12px' }}>
                    <strong style={{ fontSize: '13px', color: 'var(--accent)' }}>{p.label}</strong>
                    <div style={{ fontSize: '12.5px', fontWeight: 600 }}>{p.summary}</div>
                    {p.trace && <ColdTraceChart trace={p.trace} cursors={p.cursors} />}
                    <pre
                      style={{
                        margin: 0,
                        whiteSpace: 'pre-wrap',
                        fontSize: '12px',
                        lineHeight: 1.55,
                        color: 'var(--muted)',
                        fontFamily: p.id === 'log' ? 'var(--font-mono)' : 'inherit',
                      }}
                    >
                      {p.detail}
                    </pre>
                  </article>
                ))}
            </div>
          )}

          {!state.requiredProbesCollected ? (
            <div className="callout callout-amber" style={{ fontSize: '13px' }}>
              请先依次采集 <strong>CH1 (V_IN)</strong>、<strong>CH2 (V_OUT)</strong> 与 <strong>CH3 (RESET_N)</strong> 原始波形后，再填写读数与因果判定（未采集前不提前暴露波形结论）。
            </div>
          ) : (
            <>
              <fieldset style={{ border: 'none', padding: 0, margin: '6px 0 0' }} className="stack-sm">
                <legend style={{ fontWeight: 700, fontSize: '13px', marginBottom: '6px' }}>
                  ① 选择正确的探头、触发与采样设置：
                </legend>
                {COLD_SCOPE_SETUPS.map((s) => (
                  <label
                    key={s.id}
                    style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', fontSize: '13px', cursor: 'pointer' }}
                  >
                    <input
                      type="radio"
                      name="cold-scope-setup"
                      value={s.id}
                      checked={state.scopeSetupId === s.id}
                      disabled={state.stage2Passed}
                      onChange={() => setSlot(6, s.id)}
                    />
                    <span>{s.text}</span>
                  </label>
                ))}
              </fieldset>

              <label className="stack-sm" style={{ gap: '4px', maxWidth: '420px' }}>
                <span style={{ fontWeight: 700, fontSize: '13px' }}>
                  ② 定量读数：{state.variant.numericPrompt}（{state.variant.numericUnit}）：
                </span>
                <div className="flex-row" style={{ gap: '8px' }}>
                  <input
                    type="text"
                    inputMode="decimal"
                    className="input mono"
                    data-testid="cold-numeric-input"
                    placeholder="从上方原始波形游标读出并填入纯数值"
                    value={state.numericInput}
                    disabled={state.stage2Passed}
                    onChange={(e) => setSlot(7, e.target.value)}
                  />
                  <span className="mono" style={{ flexShrink: 0, whiteSpace: 'nowrap' }}>
                    {state.variant.numericUnit}
                  </span>
                </div>
              </label>

              <fieldset style={{ border: 'none', padding: 0, margin: '4px 0 0' }} className="stack-sm">
                <legend style={{ fontWeight: 700, fontSize: '13px', marginBottom: '6px' }}>
                  ③ 依据已采集的三通道同步波形，选择成立的事件先后顺序与有限结论：
                </legend>
                {COLD_CAUSAL_CHOICES.map((c) => (
                  <label
                    key={c.id}
                    style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', fontSize: '13px', cursor: 'pointer' }}
                  >
                    <input
                      type="radio"
                      name="cold-causal"
                      value={c.id}
                      checked={state.causalId === c.id}
                      disabled={state.stage2Passed}
                      onChange={() => setSlot(8, c.id)}
                    />
                    <span>{c.text}</span>
                  </label>
                ))}
              </fieldset>

              <div style={{ fontSize: '12px', color: 'var(--muted)' }}>
                {state.logChecked
                  ? '✓ 已交叉查阅串口启动日志（BORRSTF=1 / IWDGRSTF=0），与硬件示波器结论一致。'
                  : '注：当前依据 CH1/CH2/CH3 波形作硬件因果有限判定；如需排除固件看门狗并发，建议同时点击上方「串口启动日志」交叉核对寄存器标志。'}
              </div>
            </>
          )}

          {feedback?.stage === 2 && (
            <div className={`callout ${feedback.ok ? 'callout-green' : 'callout-red'}`} role="alert" style={{ fontSize: '13px' }}>
              {feedback.text}
            </div>
          )}

          {state.stage2Passed && (
            <div className="callout callout-green" data-testid="cold-post-derivation" style={{ fontSize: '13px', lineHeight: 1.65 }}>
              {state.variant.postSubmitDerivation}
            </div>
          )}

          {!state.stage2Passed && state.requiredProbesCollected && (
            <div>
              <button type="button" className="btn btn-primary btn-sm" onClick={submitStage2}>
                提交定量证据与因果链
              </button>
            </div>
          )}
        </div>
      )}

      {/* STAGE 3: Fix Tradeoff Comparison + Same-Condition (-20°C / 12V / 600mA) Retest */}
      {state.stage2Passed && (
        <div className="card-elevated stack-sm" style={{ padding: '14px' }}>
          <div className="flex-between flex-wrap" style={{ gap: '6px' }}>
            <h3 style={{ margin: 0, fontSize: '15px' }}>
              阶段 3：改阻容 / 换器件 / 改布局权衡对比与同条件复测对照
            </h3>
            {state.stage3Passed && <span className="badge badge-green">阶段 3 已通过</span>}
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table className="table" style={{ width: '100%', fontSize: '12.5px' }}>
              <thead>
                <tr>
                  <th>选择</th>
                  <th>整改方案</th>
                  <th>成本与周期</th>
                  <th>工程风险</th>
                  <th>必须复验范围</th>
                </tr>
              </thead>
              <tbody>
                {COLD_FIX_OPTIONS.map((opt) => (
                  <tr key={opt.id}>
                    <td>
                      <input
                        type="radio"
                        name="cold-fix"
                        value={opt.id}
                        aria-label={opt.label}
                        checked={state.fixId === opt.id}
                        disabled={state.stage3Passed}
                        onChange={() => setSlot(10, opt.id)}
                      />
                    </td>
                    <td>
                      <strong>{opt.label}</strong>
                    </td>
                    <td>{opt.cost}</td>
                    <td>{opt.risk}</td>
                    <td>{opt.retestScope}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {state.fixId === state.variant.correctFixId && (
            <div className="callout callout-green stack-sm" style={{ gap: '4px', fontSize: '13px' }}>
              <strong>{state.variant.retestSummary}</strong>
              <div>{state.variant.retestReadings}</div>
              <div className="text-muted">{state.variant.remainingRisk}</div>
            </div>
          )}

          <fieldset style={{ border: 'none', padding: 0, margin: '6px 0 0' }} className="stack-sm">
            <legend style={{ fontWeight: 700, fontSize: '13px', marginBottom: '6px' }}>
              改动一项后，哪项复测对照与剩余风险声明符合工程通过标准？
            </legend>
            {COLD_RETEST_CHOICES.map((r) => (
              <label
                key={r.id}
                style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', fontSize: '13px', cursor: 'pointer' }}
              >
                <input
                  type="radio"
                  name="cold-retest"
                  value={r.id}
                  checked={state.retestId === r.id}
                  disabled={state.stage3Passed}
                  onChange={() => setSlot(11, r.id)}
                />
                <span>{r.text}</span>
              </label>
            ))}
          </fieldset>

          {feedback?.stage === 3 && (
            <div className={`callout ${feedback.ok ? 'callout-green' : 'callout-red'}`} role="alert" style={{ fontSize: '13px' }}>
              {feedback.text}
            </div>
          )}

          {!state.stage3Passed && (
            <div>
              <button type="button" className="btn btn-primary btn-sm" onClick={submitStage3}>
                提交整改与同条件复测结论
              </button>
            </div>
          )}
        </div>
      )}

      {/* STAGE 4: Round 2 Shock — strictly gated on current-attempt state.stage4Passed (never skipped on redo!) */}
      {state.stage3Passed && (
        <div className="card-elevated stack-sm" style={{ padding: '14px', borderColor: 'var(--amber)' }}>
          <div className="flex-between flex-wrap" style={{ gap: '6px' }}>
            <h3 style={{ margin: 0, fontSize: '15px', color: 'var(--amber)' }}>
              <ShieldAlert size={16} style={{ verticalAlign: '-3px', marginRight: '6px' }} />
              阶段 4（第二轮冲击）：突然更换二供供应商 + 交期被压缩
            </h3>
            {state.stage4Passed && <span className="badge badge-green">本盲板模拟全通</span>}
          </div>

          <div className="callout callout-amber" style={{ fontSize: '13px', lineHeight: 1.65 }}>
            <strong>突发变更通知：</strong>
            采购通知你刚验证通过的整改料号交期突然拉长 8 周，项目经理要求紧急切换为标称参数一致的二供料号，并提出“把低温箱测试压缩为常温抽测 2 小时，先放行 500 套 PVT 试产以免延期”。请做出有依据的工程把关！
          </div>

          <fieldset style={{ border: 'none', padding: 0, margin: 0 }} className="stack-sm">
            <legend style={{ fontWeight: 700, fontSize: '13px', marginBottom: '6px' }}>
              ① 切换二供后，原有结论是否仍然成立？哪些证据立即失效？
            </legend>
            {COLD_SHOCK_VALIDITY.map((v) => (
              <label
                key={v.id}
                style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', fontSize: '13px', cursor: 'pointer' }}
              >
                <input
                  type="radio"
                  name="cold-shock-validity"
                  value={v.id}
                  checked={state.shockValidityId === v.id}
                  disabled={state.stage4Passed}
                  onChange={() => setSlot(13, v.id)}
                />
                <span>{v.text}</span>
              </label>
            ))}
          </fieldset>

          <fieldset style={{ border: 'none', padding: 0, margin: '6px 0 0' }} className="stack-sm">
            <legend style={{ fontWeight: 700, fontSize: '13px', marginBottom: '6px' }}>
              ② 面对压缩交期，哪些未闭环风险必须阻止 PVT 试产放行？
            </legend>
            {COLD_SHOCK_GATE.map((g) => (
              <label
                key={g.id}
                style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', fontSize: '13px', cursor: 'pointer' }}
              >
                <input
                  type="radio"
                  name="cold-shock-gate"
                  value={g.id}
                  checked={state.shockGateId === g.id}
                  disabled={state.stage4Passed}
                  onChange={() => setSlot(14, g.id)}
                />
                <span>{g.text}</span>
              </label>
            ))}
          </fieldset>

          {feedback?.stage === 4 && (
            <div className={`callout ${feedback.ok ? 'callout-green' : 'callout-red'}`} role="alert" style={{ fontSize: '13px' }}>
              {feedback.text}
            </div>
          )}

          {!state.stage4Passed ? (
            <div>
              <button type="button" className="btn btn-primary btn-sm" onClick={submitStage4}>
                提交二轮变更把关结论
              </button>
            </div>
          ) : (
            <div className="callout callout-green stack-sm" style={{ gap: '6px', fontSize: '13px' }}>
              <div className="flex-row" style={{ gap: '6px', fontWeight: 700 }}>
                <CheckCircle2 size={16} className="text-green" />
                <span>
                  本轮模拟训练已通过（{state.variant.blindLabel} · {state.variant.hiddenTitle}）
                </span>
              </div>
              <div className="flex-row" style={{ gap: '6px', color: 'var(--amber)' }}>
                <AlertTriangle size={15} />
                <span>
                  重要边界：本模块属于离线模拟训练（已计入成长档案「能排故」层）；真实样板 -20 °C 低温箱复测与二供实测仍严格维持「实板验证：待完成」。
                </span>
              </div>
              {state.passedVariants.length < 2 && (
                <div>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() => handleSwitchVariant(state.variantId === 'A' ? 'B' : 'A')}
                  >
                    <Shuffle size={13} />
                    <span>切换另一块盲板 #{state.variantId === 'A' ? 'B' : 'A'}（同现象、不同根因）再练一次</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
