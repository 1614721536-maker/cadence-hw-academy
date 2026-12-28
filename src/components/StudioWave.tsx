import { useState } from 'react';
import { Activity, CheckCircle2, RotateCcw, Sliders } from 'lucide-react';
import {
  WAVE_SCENES,
  designParamsForWave,
  waveState,
  type WaveEvaluation,
} from '../data/studioWave';
import { SettlingLab } from './SettlingLab';

function WaveScope({ ev }: { ev: WaveEvaluation }) {
  const [yMin, yMax] = ev.yRange;
  const xMin = ev.xTicks[0];
  const xMax = ev.xTicks[ev.xTicks.length - 1];
  const x = (val: number) => 52 + ((val - xMin) / Math.max(1e-6, xMax - xMin)) * 520;
  const y = (val: number) => 18 + ((yMax - val) / Math.max(1e-6, yMax - yMin)) * 168;
  const yTicks = [yMax, (yMax + yMin) / 2, yMin];

  return (
    <figure className="st-wave-scope">
      <figcaption className="flex-row flex-wrap" style={{ gap: '14px', fontSize: '12.5px', marginBottom: '6px' }}>
        {ev.series.map(s => (
          <span key={s.label} style={{ color: s.color, fontWeight: 600 }}>
            ━ {s.label} ({s.unit})
          </span>
        ))}
        {ev.refLine && (
          <span style={{ color: '#f87171', fontWeight: 600 }}>┄ {ev.refLine.label}</span>
        )}
      </figcaption>
      <svg
        viewBox="0 0 600 222"
        role="img"
        aria-label={ev.series.map(s => s.label).join(' 与 ') + ' 动态波形图'}
        style={{ width: '100%', height: 'auto', display: 'block', background: '#0b1420', borderRadius: '8px' }}
      >
        {ev.xTicks.map(t => (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1={18} y2={186} stroke="#1f3247" strokeWidth={1} />
            <text x={x(t)} y={202} textAnchor="middle" fill="#8ea4be" fontSize="11">{t}</text>
          </g>
        ))}
        {yTicks.map((v, idx) => (
          <g key={idx}>
            <line x1={52} x2={572} y1={y(v)} y2={y(v)} stroke="#1f3247" strokeWidth={1} />
            <text x={46} y={y(v) + 4} textAnchor="end" fill="#8ea4be" fontSize="11">{Number(v.toFixed(2))}</text>
          </g>
        ))}
        {ev.event && (
          <g>
            <line x1={x(ev.event.time)} x2={x(ev.event.time)} y1={18} y2={186} stroke="#fbbf24" strokeDasharray="4 4" />
            <text x={x(ev.event.time) + 5} y={175} fill="#fbbf24" fontSize="11">{ev.event.label}</text>
          </g>
        )}
        {ev.refLine && ev.refLine.value >= yMin && ev.refLine.value <= yMax && (
          <g>
            <line
              x1={52}
              x2={572}
              y1={y(ev.refLine.value)}
              y2={y(ev.refLine.value)}
              stroke="#f87171"
              strokeWidth={1.4}
              strokeDasharray="6 4"
            />
            <text x={568} y={Math.max(30, y(ev.refLine.value) - 5)} textAnchor="end" fill="#fca5a5" fontSize="11">
              {ev.refLine.label}
            </text>
          </g>
        )}
        <text x={312} y={217} textAnchor="middle" fill="#9fb3c8" fontSize="11">{ev.xLabel}</text>
        <text x={14} y={102} textAnchor="middle" fill="#9fb3c8" fontSize="11" transform="rotate(-90 14 102)">
          {ev.yLabel}
        </text>
        {ev.series.map((s, idx) => (
          <polyline
            key={s.label}
            fill="none"
            stroke={s.color}
            strokeWidth={idx === 0 ? 2.6 : 1.7}
            strokeDasharray={idx === 0 ? undefined : '5 4'}
            points={s.points.map(([px, py]) => `${x(px).toFixed(1)},${y(Math.max(yMin, Math.min(yMax, py))).toFixed(1)}`).join(' ')}
          />
        ))}
      </svg>
    </figure>
  );
}

export function StudioWave({
  answers,
  sceneIndex,
  pick,
  openLayout,
  designA,
  designB,
  save,
  onGaps,
  preview,
}: {
  answers: string[];
  sceneIndex: number;
  pick: (index: number) => void;
  openLayout: () => void;
  designA: string[];
  designB: string[];
  save: (next: string[]) => void;
  onGaps?: (items: { id: string; label: string }[]) => void;
  preview: (prompt: string) => void;
}) {
  const sceneIdx = WAVE_SCENES[sceneIndex] ? sceneIndex : 0;
  const [paramMap, setParamMap] = useState<Record<string, Record<string, number>>>({});
  const state = waveState(answers, sceneIdx);
  const scene = state.scene;
  const designs = scene.syncDesign ? [designParamsForWave(designA, []), designParamsForWave([], designB)] : [];

  const defaults = Object.fromEntries(scene.params.map(p => [p.key, p.initial]));
  const current = { ...defaults, ...(paramMap[scene.id] ?? {}) };
  const ev = scene.evaluate(current);

  const setVal = (key: string, val: number) => {
    setParamMap(prev => ({
      ...prev,
      [scene.id]: { ...current, [key]: val },
    }));
  };

  const applyPreset = (vals: Record<string, number>) => {
    setParamMap(prev => ({ ...prev, [scene.id]: { ...vals } }));
  };

  const handleGrade = () => {
    const next = state.update(2, 'checked');
    save(next);
    if (onGaps) {
      const checked = waveState(next, sceneIdx);
      const missed: { id: string; label: string }[] = [];
      if (!checked.ok0) missed.push({ id: `wave-${scene.id}-0`, label: `${scene.code} 第 1 题 · ${scene.questions[0].gapTag}` });
      if (!checked.ok1) missed.push({ id: `wave-${scene.id}-1`, label: `${scene.code} 第 2 题 · ${scene.questions[1].gapTag}` });
      if (missed.length) onGaps(missed);
    }
  };

  const coachPrompt = [
    `【原理推导与动态波形深挖 · ${scene.code} ${scene.title}】`,
    `当前参数：${scene.params.map(p => `${p.label}=${current[p.key]}${p.unit}`).join('，')}`,
    `当前判读：${ev.verdict}`,
    `电流回路：${ev.currentPath}`,
    '请顺着底层物理方程逐步拆解：1）为什么电流路径与波形会呈现这个形状？2）如果把最关键器件改大或改小 3 倍，波形会出现什么新风险？3）再给我出一道实板示波器测点判别追问，等我回答不要直接给答案。',
  ].join('\n');

  return (
    <div className="stack-md">
      <section className="card stack-md">
        <div className="st-bar">
          <div>
            <h2>电路底层原理推导与动态波形分析</h2>
            <p className="text-muted" style={{ fontSize: '13.5px', marginTop: '4px' }}>
              看见原理图就能推导电流路径、预测节点电压、在脑中画出动态瞬态波形，并用示波器证伪异常。
            </p>
          </div>
          <span className="badge badge-accent">
            已通过 {WAVE_SCENES.filter((_, idx) => waveState(answers, idx).passed).length} / {WAVE_SCENES.length} 组波形推导
          </span>
        </div>

        <div className="st-switch" role="group" aria-label="波形推导场景">
          {WAVE_SCENES.map((sc, idx) => {
            const passed = waveState(answers, idx).passed;
            return (
              <button
                key={sc.id}
                type="button"
                className="btn"
                aria-pressed={idx === sceneIdx}
                onClick={() => pick(idx)}
              >
                {sc.code} · {sc.title.split('：')[0]}
                {passed ? ' ✓' : ''}
              </button>
            );
          })}
        </div>

        <div className="st-callout">
          <div className="st-bar">
            <strong>{scene.code} · {scene.title}</strong>
            <span className="badge">{scene.domain}</span>
          </div>
          <p>{scene.subtitle}</p>
          {designs.map(sync => sync && (
            <div key={sync.rev} className="flex-row flex-wrap" style={{ gap: '8px', marginTop: '8px' }}>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() => applyPreset(sync.values)}
              >
                载入我的 Rev {sync.rev} 参数 ({sync.values.r1}k / {sync.values.r2}k / {sync.values.c1}nF)
              </button>
              <small>直采源阻上限 {sync.values.directLimit} kΩ · {sync.passed ? '设计已通过' : '草稿，仅载入器件值和输入级'}</small>
            </div>
          ))}
        </div>

        <div className="stack-sm">
          <h3>01　底层物理方程与因果链推导</h3>
          <div className="st-grid st-three">
            {scene.derivations.map(d => (
              <div key={d.step} className="st-block">
                <strong>{d.step}</strong>
                <div className="mono" style={{ fontSize: '12.5px', color: 'var(--accent)', margin: '6px 0' }}>
                  {d.formula}
                </div>
                <p style={{ fontSize: '13px', margin: 0 }}>{d.physicalMeaning}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="stack-sm">
          <div className="st-bar">
            <h3><Sliders size={16} style={{ verticalAlign: '-2px', marginRight: '6px' }} />02　参数调节、故障注入与实时示波器</h3>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => applyPreset(defaults)}
            >
              <RotateCcw size={14} /> 恢复默认工况
            </button>
          </div>
          <div className="st-switch">
            {scene.presets.map(pr => (
              <button
                key={pr.id}
                type="button"
                className="btn btn-sm"
                title={pr.note}
                onClick={() => applyPreset(pr.values)}
              >
                {pr.label}
              </button>
            ))}
          </div>
          <div className="st-grid st-three">
            {scene.params.map(p => (
              <label key={p.key} className="st-field">
                <span className="flex-between">
                  <span>{p.label}</span>
                  <span className="mono text-accent">{current[p.key]} {p.unit}</span>
                </span>
                <input
                  type="range"
                  min={p.min}
                  max={p.max}
                  step={Number.isInteger(Number(((current[p.key] - p.min) / p.step).toFixed(8))) ? p.step : 'any'}
                  value={current[p.key]}
                  aria-label={p.label}
                  onChange={e => setVal(p.key, Number(e.target.value))}
                />
              </label>
            ))}
          </div>

          <WaveScope ev={ev} />

          <div className={`callout ${ev.alert ? 'callout-amber' : 'callout-green'}`} role="status">
            <strong><Activity size={15} style={{ verticalAlign: '-2px', marginRight: '5px' }} />{ev.verdict}</strong>
            <div style={{ fontSize: '13px', marginTop: '6px' }}>
              <div><b>电流回路：</b>{ev.currentPath}</div>
              <div><b>示波器台架复核：</b>{ev.benchMethod}</div>
              {ev.reference && <a href={ev.reference.url} target="_blank" rel="noreferrer">{ev.reference.title}（联网）</a>}
            </div>
          </div>

          <div className="st-metrics">
            {ev.metrics.map(m => (
              <div key={m.label}>
                <small>{m.label}</small>
                <strong className={m.status === 'bad' ? 'text-amber' : m.status === 'warn' ? 'text-amber' : 'text-accent'}>
                  {m.value}
                </strong>
                <small style={{ display: 'block', marginTop: '4px' }}>{m.detail}</small>
              </div>
            ))}
          </div>
        </div>

        {scene.id === 'afe-step' && <SettlingLab input={ev.precharge} openLayout={openLayout} />}

        <div className="stack-sm">
          <h3>03　定量推导与波形判读考核</h3>
          <p className="text-muted" style={{ fontSize: '13px' }}>
            以下题目按题干给定的工况计算，与上方滑杆独立。先手工列式，错题会加入「能力档案」复习队列。
          </p>
          {scene.questions.map((q, qIdx) => {
            const val = qIdx === 0 ? state.a0 : state.a1;
            const ok = qIdx === 0 ? state.ok0 : state.ok1;
            return (
              <div key={q.prompt} className="st-block stack-sm">
                <strong>第 {qIdx + 1} 题 · {q.prompt}</strong>
                {q.kind === 'number' ? (
                  <label className="st-field" style={{ maxWidth: '280px' }}>
                    <span>你的推导结果（{q.unit}）</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      aria-label={q.prompt}
                      value={val}
                      placeholder="输入数值"
                      onChange={e => save(state.update(qIdx as 0 | 1, e.target.value))}
                    />
                  </label>
                ) : (
                  <div className="stack-sm">
                    {q.options?.map((opt, optIdx) => (
                      <label key={opt} className="flex-row" style={{ gap: '8px', cursor: 'pointer', fontSize: '14px' }}>
                        <input
                          type="radio"
                          name={`wave-${scene.id}-q${qIdx}`}
                          checked={val === String(optIdx)}
                          onChange={() => save(state.update(qIdx as 0 | 1, String(optIdx)))}
                        />
                        <span>{opt}</span>
                      </label>
                    ))}
                  </div>
                )}
                {state.submitted && (
                  <div className={`callout ${ok ? 'callout-green' : 'callout-amber'}`} style={{ marginTop: '6px' }}>
                    <b>{ok ? '通过' : `需补强 · 漏洞标签：${q.gapTag}`}</b>
                    <div>{ok ? q.explanation : `思路提示：${q.hint}`}</div>
                    {!ok && (
                      <details style={{ marginTop: '4px' }}>
                        <summary>展开完整推导</summary>
                        <p>{q.explanation}</p>
                      </details>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          <div className="st-bar">
            <div className="flex-row flex-wrap" style={{ gap: '8px' }}>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!state.ready || state.submitted}
                onClick={handleGrade}
              >
                {state.passed ? <><CheckCircle2 size={15} /> 本场景推导已通过</> : state.submitted ? '修改答案后再提交' : '提交波形推导核对'}
              </button>
              <button type="button" className="btn" onClick={() => preview(coachPrompt)}>
                预览 AI 底层追问
              </button>
            </div>
            <small>答错项将自动推送至「能力档案」的 1/3/7/15/30 天间隔复习列表</small>
          </div>
        </div>
      </section>
    </div>
  );
}
