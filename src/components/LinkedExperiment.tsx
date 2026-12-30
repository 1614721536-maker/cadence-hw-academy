import { useEffect, useMemo, useRef, useState } from 'react';
import type { CircuitBlockId } from '../types';
import {
  buildCorrectionQuestion,
  evaluatePrediction,
  parseMetricQuantity,
  inferPredictionDirection,
  linkedControl,
  textbookExperiment,
  type PredictionBand,
  type PredictionDirection,
  type SimProgressState,
  type StudyAttemptStatus,
} from '../data/dailyStudy';
import { normalizeValues, simulationsForCircuit } from '../data/simulations';
import type { SimulationValues } from '../data/simulationTypes';
import { ParameterControl, PlotCard } from './SimulationsView';

// Start on the output most sensitive to the selected part, while leaving every readout selectable.
const preferredMetric: Record<string, Record<string, number>> = {
  buck: { L: 4, C: 5, duty: 1, vin: 1, freq: 4, load: 2 },
  'buck-loop': { l: 3, c: 1, esr: 1, rTop: 0, rBot: 0, vref: 0 },
  mosfet: { rg: 1, cgate: 1, rds: 4, load: 2 },
  ldo: { cout: 4, esr: 4, thetaJa: 3, vdo: 0 },
  'pmos-highside': { orientation: 0, cGs: 4, rDrive: 4, rPull: 4, rLoad: 3, vZener: 0 },
  'power-seq': { rc1: 0, rc2: 1 },
  comparator: { rPull: 3, rFb: 2, rRef: 0 },
  opamp: { gbw: 1, rf: 0, rg: 0 },
  divider: { rTop: 0, rBottom: 0 },
  'adc-sh': { rFilt: 0, cFilt: 2 },
  rc: { r: 0, c: 0 },
  rl: { l: 0 },
  pmu: { rLoad: 0 },
};

// Keep the full display in the lab. Here the graded quantity must be unambiguous.
function practiceMetric<T extends {label:string;value:string;detail:string}>(item:T) {
  const pair = item.value.split(' / ');
  if (pair.length !== 2) return item;
  const label = item.label === '栅极 τ / 10–90% 边沿' ? '10–90% 边沿时间'
    : item.label === '稳态输出 / 电流' ? '稳态输出电流'
    : item.label === '过渡峰值 / 稳态损耗' ? '稳态损耗' : '';
  return label ? {...item, label, value:pair[1], detail:item.label+' '+item.value+'。'+item.detail} : item;
}

const STATUS_BADGE: Record<StudyAttemptStatus, { label: string; cls: string }> = {
  idle: { label: '未开始', cls: '' },
  attempted: { label: '已尝试（待验证）', cls: 'badge-accent' },
  needs_correction: { label: '待纠错（须定位原因并换参复测）', cls: 'badge-amber' },
  passed: { label: '独立通过', cls: 'badge-green' },
};

export function LinkedExperiment({
  id,
  part,
  focusNonce = 0,
  savedSim,
  onBindChange,
  onStateChange,
  finish,
  open,
}: {
  id: CircuitBlockId;
  part: string;
  focusNonce?: number;
  savedSim?: SimProgressState;
  onBindChange?: (bound: boolean) => void;
  onStateChange?: (state: SimProgressState) => void;
  finish: (note: string, status: 'passed' | 'needs_correction', state: SimProgressState) => void;
  open?: (model: string, values: SimulationValues) => void;
}) {
  const models = simulationsForCircuit(id);
  const link = linkedControl(id, part);

  const resume = savedSim?.part === part && models.some(m => m.id === savedSim.model)
    ? savedSim : undefined;
  const defaultModelId = resume?.model ?? link?.[0] ?? models[0].id;
  const [target, setTarget] = useState(defaultModelId);
  const model = models.find((m) => m.id === target) ?? models[0];
  const [key, setKey] = useState<string | undefined>(resume?.param ?? link?.[1]);
  const param = model.parameters.find((p) => p.key === key) ?? model.parameters[0];

  const profile = useMemo(() => textbookExperiment(id, model.id), [id, model.id]);
  const [presetMode, setPresetMode] = useState<'example' | 'textbook'>(() =>
    savedSim?.model === defaultModelId && savedSim.presetMode === 'textbook' && textbookExperiment(id, defaultModelId).aligned
      ? 'textbook'
      : 'example'
  );

  const savedPresets = useRef<Record<string,'example'|'textbook'>>({[target]:presetMode});
  const switchPreset = (modelId:string) => {
    const mode = savedPresets.current[modelId] ?? presetMode;
    setPresetMode(mode==='textbook' && textbookExperiment(id,modelId).aligned ? 'textbook':'example');
  };

  const modelBaseValues = useMemo(() => {
    if (presetMode === 'textbook' && profile.aligned && profile.values) {
      return normalizeValues(model, profile.values);
    }
    return normalizeValues(model, id === 'pmos-reverse' ? { orientation: 1 } : {});
  }, [model, id, presetMode, profile]);

  const [settings, setSettings] = useState<Record<string, SimulationValues>>(() => {
    if (savedSim && models.some((m) => m.id === savedSim.model) && Object.keys(savedSim.values).length > 0) {
      const m = models.find((item) => item.id === savedSim.model)!;
      return { [savedSim.model]: normalizeValues(m, savedSim.values) };
    }
    return {};
  });

  const values = settings[target] ?? modelBaseValues;
  const result = useMemo(() => model.evaluate(values), [model, values]);
  const [cursor, setCursor] = useState(0.5);
  const [metric, setMetric] = useState<number>(() => resume?.metricIndex ?? preferredMetric[target]?.[param.key] ?? 0);
  const [mustRelock,setMustRelock] = useState(false);

  const [predDir, setPredDir] = useState<PredictionDirection | ''>('');
  const [predBand, setPredBand] = useState<PredictionBand | ''>('');
  const [estimate, setEstimate] = useState('');
  const [base, setBase] = useState<SimulationValues | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'good' | 'warn'; text: string } | null>(null);

  const [status, setStatus] = useState<StudyAttemptStatus>(() => savedSim?.status ?? 'idle');
  const [correction, setCorrection] = useState<{
    modelId: string;
    paramKey: string;
    paramLabel: string;
    metricLabel: string;
    failedValue: number;
    paramIncreased: boolean;
    actualDir: PredictionDirection | null;
    causeSolved: boolean;
    pickedOption: string;
  } | null>(() => {
    if (savedSim?.status === 'needs_correction' && savedSim.failedParam && savedSim.failedValue !== undefined) {
      const m = models.find((item) => item.id === (savedSim.failedModel || savedSim.model)) ?? model;
      const p = m.parameters.find((item) => item.key === savedSim.failedParam) ?? param;
      return {
        modelId: m.id,
        paramKey: p.key,
        paramLabel: p.label,
        metricLabel: (() => {
          const metrics = m.evaluate(normalizeValues(m)).metrics.map(practiceMetric);
          return metrics.find(v=>v.label===savedSim.failedMetric && parseMetricQuantity(v.value)!==null)?.label
            ?? metrics[preferredMetric[m.id]?.[p.key] ?? -1]?.label
            ?? metrics.find(v=>parseMetricQuantity(v.value)!==null)!.label;
        })(),
        failedValue: savedSim.failedValue,
        paramIncreased: savedSim.failedIncrease ?? true,
        actualDir: savedSim.failedActualDir ?? null,
        causeSolved: Boolean(savedSim.causeSolved),
        pickedOption: '',
      };
    }
    return null;
  });

  const clearPrediction = () => {
    setBase(null);
    setMustRelock(false);
    setEstimate('');
    setPredDir('');
    setPredBand('');
    setFeedback(null);
  };

  // Compare actual focus events so a Strict Mode remount does not overwrite restored controls.
  const lastFocus = useRef({ id, part, focusNonce });
  useEffect(() => {
    const last = lastFocus.current;
    if (last.id === id && last.part === part && last.focusNonce === focusNonce) return;
    lastFocus.current = {id, part, focusNonce};
    clearPrediction();
    const mapped = linkedControl(id, part);
    if (mapped) {
      const [mId, pKey] = mapped;
      setTarget(mId);
      setKey(pKey);
      setMetric(preferredMetric[mId]?.[pKey] ?? 0);
      if (mId !== target) {
        switchPreset(mId);
      }
      onBindChange?.(true);
    } else {
      onBindChange?.(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, part, focusNonce]);

  const match = Boolean(link && link[0] === target && link[1] === param.key);

  useEffect(() => {
    onBindChange?.(match);
  }, [match, onBindChange]);

  const before = useMemo(() => model.evaluate(base ?? modelBaseValues), [model, base, modelBaseValues]);
  const changed = Boolean(base && base[param.key] !== values[param.key]);
  const output = practiceMetric(result.metrics[metric] ?? result.metrics[0]);
  const old = before.metrics.map(practiceMetric).find((m) => m.label === output.label);
  const scalar = parseMetricQuantity(output.value) !== null;
  const gradable = scalar && (!base || (!!old && parseMetricQuantity(old.value) !== null));

  const canLock = Boolean(base || (scalar && (estimate.trim() || predDir)));
  const inferredDir = inferPredictionDirection(estimate);
  const effectivePredictedDir = predDir || inferredDir;

  const correctionQ = useMemo(() => {
    if (!correction) return null;
    const cm = models.find((m) => m.id === correction.modelId) ?? model;
    return buildCorrectionQuestion({
      modelId: correction.modelId,
      paramKey: correction.paramKey,
      paramLabel: correction.paramLabel,
      metricLabel: correction.metricLabel,
      paramIncreased: correction.paramIncreased,
      actualDir: correction.actualDir,
      formulaHint: cm.formula[0] ?? '',
    });
  }, [correction, models, model]);

  const buildCurrentSimState = (
    nextStatus: StudyAttemptStatus,
    nextVals: SimulationValues = values,
    nextCorr = correction,
    nextPresetMode = presetMode
  ): SimProgressState => ({
    part,
    model: target,
    param: param.key,
    presetMode: nextPresetMode,
    values: nextVals,
    metricIndex: metric,
    status: nextStatus,
    ...(nextStatus === 'needs_correction' && nextCorr
      ? {
          failedValue: nextCorr.failedValue,
          failedIncrease: nextCorr.paramIncreased,
          failedParam: nextCorr.paramKey,
          failedModel: nextCorr.modelId,
          failedMetric: nextCorr.metricLabel,
          failedActualDir: nextCorr.actualDir ?? undefined,
          causeSolved: nextCorr.causeSolved,
        }
      : {}),
  });

  const applyPresetMode = (nextMode: 'example' | 'textbook') => {
    const nextProf = textbookExperiment(id, model.id);
    const resolvedMode = nextMode === 'textbook' && nextProf.aligned && nextProf.values ? 'textbook' : 'example';
    const nextVals =
      resolvedMode === 'textbook' && nextProf.values
        ? normalizeValues(model, nextProf.values)
        : normalizeValues(model, id === 'pmos-reverse' ? { orientation: 1 } : {});
    savedPresets.current[target] = resolvedMode;
    setPresetMode(resolvedMode);
    setSettings((prev) => ({ ...prev, [target]: nextVals }));
    clearPrediction();
    onStateChange?.(buildCurrentSimState(status === 'idle' ? 'attempted' : status, nextVals, correction, resolvedMode));
  };

  const handleModelChange = (nextModelId: string) => {
    const selected = models.find((m) => m.id === nextModelId)!;
    setTarget(selected.id);
    switchPreset(selected.id);
    if (link && link[0] === selected.id) {
      setKey(link[1]);
      setMetric(preferredMetric[selected.id]?.[link[1]] ?? 0);
      onBindChange?.(true);
    } else {
      const firstKey = selected.parameters[0].key;
      setKey(firstKey);
      setMetric(preferredMetric[selected.id]?.[firstKey] ?? 0);
      onBindChange?.(false);
    }
    clearPrediction();
  };

  const handleParamChange = (nextParamKey: string) => {
    setKey(nextParamKey);
    setMetric(preferredMetric[target]?.[nextParamKey] ?? 0);
    onBindChange?.(Boolean(link && link[0] === target && link[1] === nextParamKey));
    clearPrediction();
  };

  const handleRecord = () => {
    if (!base || !old) return;
    if (correction && (target !== correction.modelId || param.key !== correction.paramKey ||
        output.label !== correction.metricLabel)) {
      setFeedback({tone:'warn',text:'请回到原来的参数和预测指标复测，其他实验不能抵消这次错题。'});
      return;
    }
    if (mustRelock) {
      setFeedback({tone:'warn',text:'需要先点击「重新预测」，再锁定新的预测并换值复测。'});
      return;
    }

    // Enforce retesting with a DIFFERENT value after a failed prediction on the same (model, param)
    if (
      correction &&
      !correction.causeSolved
    ) {
      setFeedback({
        tone: 'warn',
        text: '当前处于「待纠错」状态：请先完成下方原因追问，再换一组新参数复测。',
      });
      return;
    }

    if (
      correction &&
      correction.causeSolved &&
      correction.modelId === target &&
      correction.paramKey === param.key &&
      Math.abs(values[param.key] - correction.failedValue) < 1e-9
    ) {
      setFeedback({
        tone: 'warn',
        text: `复测须更换新参数值：请不要沿用刚才出错的 ${correction.failedValue}${param.unit}，换一个新数值重新预测并验证。`,
      });
      return;
    }

    const evalRes = evaluatePrediction({
      selectedDir: predDir,
      selectedBand: predBand,
      estimate,
      oldValue: old.value,
      newValue: output.value,
    });

    const summaryText = [
      model.title,
      presetMode === 'textbook' ? '跟随课件' : '模型示例',
      match ? part : '独立参数',
      param.label,
      `${base[param.key]} → ${values[param.key]}${param.unit}`,
      `预测 ${estimate.trim() || (effectivePredictedDir === 'up' ? '增大' : effectivePredictedDir === 'down' ? '减小' : '不变')}`,
      output.label,
      `${old.value} → ${output.value}`,
      evalRes.verdict === 'passed' ? '独立通过' : '待纠错',
    ]
      .join(' · ')
      .slice(0, 400);

    if (evalRes.verdict === 'needs_correction') {
      const nextCorr = {
        modelId: target,
        paramKey: param.key,
        paramLabel: param.label,
        metricLabel: output.label,
        failedValue: values[param.key],
        paramIncreased: values[param.key] > base[param.key],
        actualDir: evalRes.actualDir,
        causeSolved: false,
        pickedOption: '',
      };
      setStatus('needs_correction');
      setCorrection(nextCorr);
      setFeedback({ tone: 'warn', text: evalRes.reason });
      finish(summaryText, 'needs_correction', buildCurrentSimState('needs_correction', values, nextCorr));
      return;
    }

    setStatus('passed');
    setCorrection(null);
    setFeedback({ tone: 'good', text: evalRes.reason });
    finish(summaryText, 'passed', buildCurrentSimState('passed', values, null));
  };

  const badge = STATUS_BADGE[status];
  const returnToCorrection = () => {
    if (!correction) return;
    const m = models.find(item=>item.id===correction.modelId);
    if (!m) return;
    const idx = m.evaluate(normalizeValues(m)).metrics.map(practiceMetric).findIndex(v=>v.label===correction.metricLabel);
    setTarget(m.id);
    setKey(correction.paramKey);
    setMetric(Math.max(0,idx));
    if (m.id !== target) switchPreset(m.id);
    clearPrediction();
  };

  return (
    <div className="stack-sm">
      <div className="flex-between flex-wrap" style={{ gap: '8px' }}>
        <strong>
          {match
            ? `${part} → ${param.label}`
            : `独立模型实验 · ${model.title}（未绑定 ${part}）`}
        </strong>
        <span className={`badge ${badge.cls}`} data-testid="sim-attempt-status">
          {badge.label}
        </span>
      </div>

      {!match && (
        <small role="status">
          {link
            ? `已取消与 ${part} 的绑定，当前为独立实验；再点图上 ${part} 或其他带 ↗ 位号可重新定位到对应参数。`
            : `${part} 在教学模型中没有直接映射参数，当前为独立对比实验；可点击图上带 ↗ 的位号切换。`}
        </small>
      )}

      {/* Operating Condition Toggle: 跟随课件 vs 模型示例 */}
      {!gradable && <small role="status">当前为多项读数或工作状态，仅供观察。请改选单一数值指标进行定量预测。</small>}
      <div className="study-actions">
        {profile.aligned ? (
          <>
            <button
              type="button"
              className="btn btn-sm"
              aria-pressed={presetMode === 'textbook'}
              onClick={() => applyPresetMode('textbook')}
            >
              跟随课件
            </button>
            <button
              type="button"
              className="btn btn-sm"
              aria-pressed={presetMode === 'example'}
              onClick={() => applyPresetMode('example')}
            >
              模型示例
            </button>
            <small>{presetMode === 'textbook' ? profile.summary : '当前使用教学模型默认示例值；点「跟随课件」可直接复核本课算例。'}</small>
          </>
        ) : (
          <small>
            <strong>对比实验：</strong>
            {profile.summary}
          </small>
        )}
      </div>

      <div className="callout callout-accent" style={{ fontSize: '12.5px', padding: '8px 10px' }}>
        <div>
          <strong>不参与计算的实际器件：</strong>
          {profile.excludedParts}
        </div>
        <div>
          <strong>模型假设：</strong>
          {profile.assumptions}
        </div>
      </div>

      <div className="study-actions">
        <select aria-label="关联模型" value={target} onChange={(e) => handleModelChange(e.target.value)}>
          {models.map((m) => (
            <option key={m.id} value={m.id}>
              {m.title}
            </option>
          ))}
        </select>
        <select aria-label="改动参数" value={param.key} onChange={(e) => handleParamChange(e.target.value)}>
          {model.parameters.map((p) => (
            <option key={p.key} value={p.key}>
              {p.label}
            </option>
          ))}
        </select>
      </div>
      <small>{model.scope}</small>

      {/* Prediction Controls: Target Metric + Direction + Magnitude Band + Free-text Reasoning */}
      <div className="study-actions">
        <select
          aria-label="预测指标"
          value={metric}
          onChange={(e) => {
            setMetric(Number(e.target.value));
            clearPrediction();
          }}
        >
          {result.metrics.map(practiceMetric).map((m, i) => (
            <option key={m.label} value={i}>
              {m.label}{parseMetricQuantity(m.value)===null?'（观察）':''}
            </option>
          ))}
        </select>
        <select
          aria-label="预测方向"
          value={predDir}
          disabled={Boolean(base)}
          onChange={(e) => setPredDir(e.target.value as PredictionDirection | '')}
        >
          <option value="">选择变化方向（或写入右侧）</option>
          <option value="up">增大 / 升高</option>
          <option value="down">减小 / 降低</option>
          <option value="flat">基本不变（小于 2%）</option>
        </select>
        <select
          aria-label="预测幅度范围"
          value={predBand}
          disabled={Boolean(base)}
          onChange={(e) => setPredBand(e.target.value as PredictionBand | '')}
        >
          <option value="">选择幅度范围（可选）</option>
          <option value="flat">几乎不变（&lt; 2%）</option>
          <option value="small">小幅变化（2% 至不足 15%）</option>
          <option value="medium">明显变化（15%～60%）</option>
          <option value="large">大幅变化（&gt; 60%）</option>
        </select>
      </div>
      <div className="study-actions">
        <input
          aria-label="我的预测"
          placeholder="写清变化方向与理由（如：电感增大，电流纹波约减半）"
          maxLength={90}
          value={estimate}
          readOnly={Boolean(base)}
          onChange={(e) => setEstimate(e.target.value)}
        />
        <button
          type="button"
          className="btn btn-sm"
          disabled={!canLock}
          onClick={() => {
            if (base) {
              clearPrediction();
            } else {
              setBase(values);
              if (status === 'idle') {
                setStatus('attempted');
                onStateChange?.(buildCurrentSimState('attempted', values));
              }
            }
          }}
        >
          {base ? '重新预测' : '锁定预测'}
        </button>
      </div>

      <ParameterControl
        key={target + param.key}
        parameter={param}
        prefix="study-"
        value={values[param.key]}
        onChange={(v) => {
          const nextVals = normalizeValues(model, { ...values, [param.key]: v });
          savedPresets.current[target] = presetMode;
          setSettings((prev) => ({ ...prev, [target]: nextVals }));
          setFeedback(null);
          onStateChange?.(buildCurrentSimState(status === 'idle' ? 'attempted' : status, nextVals));
        }}
      />

      <div className="study-output" aria-live="polite">
        <small>
          {output.label} · {base ? '锁定时' : presetMode === 'textbook' ? '课件基准' : '默认值'} → 当前
        </small>
        <h3>
          {old?.value ?? '工况变化'} → {output.value}
        </h3>
        <p>{output.detail}</p>
        <b className={result.alert ? 'study-alert' : ''}>{result.status}</b>
      </div>

      {/* Follow-up Correction Loop when Prediction Contradicts Simulation */}
      {correction && correctionQ && (
        <div className="callout callout-amber stack-sm" role="region" aria-label="预测纠错追问" data-testid="sim-correction-box">
          <button className="btn btn-sm" onClick={returnToCorrection}>回到错题 · {correction.paramLabel} / {correction.metricLabel}</button>
          <strong>{correctionQ.prompt}</strong>
          <div className="stack-sm">
            {correctionQ.options.map((opt, idx) => (
              <button
                key={opt.id}
                type="button"
                className="study-option"
                disabled={correction.causeSolved}
                aria-pressed={correction.pickedOption === opt.id}
                onClick={() => {
                  const solved = opt.correct;
                  const nextCorr = { ...correction, pickedOption: opt.id, causeSolved: solved };
                  setCorrection(nextCorr);
                  if (solved) {
                    setMustRelock(Boolean(base));
                    setFeedback({
                      tone: 'good',
                      text: `原因正确！${correctionQ.explanation} 现在请换一个新的参数值（不能沿用 ${correction.failedValue}${param.unit}）重新锁定预测并复测。`,
                    });
                    onStateChange?.(buildCurrentSimState('needs_correction', values, nextCorr));
                  } else {
                    setFeedback({
                      tone: 'warn',
                      text: '该解释与模型公式不符，请对照下方「展开计算依据」重新选择原因。',
                    });
                  }
                }}
              >
                {String.fromCharCode(65 + idx)}　{opt.text}
              </button>
            ))}
          </div>
          {correction.causeSolved && (
            <small className="text-green">
              ✓ 已定位原因，请把「{correction.paramLabel}」改到不同于 {correction.failedValue} 的新数值，重新预测并点击「记录预测与结果」完成复测。
            </small>
          )}
        </div>
      )}

      <div className="study-actions">
        <button type="button" className="btn btn-sm" disabled={!changed || !old || !gradable} onClick={handleRecord}>
          记录预测与结果
        </button>
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => {
            onStateChange?.(buildCurrentSimState(status, modelBaseValues));
            setSettings((prev) => ({ ...prev, [target]: modelBaseValues }));
            clearPrediction();
          }}
        >
          {presetMode === 'textbook' ? '恢复课件值' : '恢复示例值'}
        </button>
        {open && (
          <button type="button" className="btn btn-sm" onClick={() => open(target, values)}>
            带入完整实验室
          </button>
        )}
      </div>

      <small role={feedback?.tone === 'warn' ? 'alert' : 'status'}>
        {feedback
          ? feedback.text
          : base
            ? '已锁定预测基线。调整参数观察曲线变化后，点击「记录预测与结果」进行自动核对。'
            : '可以直接调参观察。要完成今日任务，请先选择变化方向或写明预测并锁定。'}
      </small>

      {result.plots.map((plot) => (
        <PlotCard key={plot.title} plot={plot} cursor={cursor} onCursor={setCursor} />
      ))}

      <details>
        <summary>展开计算依据与验证方法</summary>
        {model.formula.map((f) => (
          <p key={f}>{f}</p>
        ))}
        {result.explanations.map((f) => (
          <p key={f}>{f}</p>
        ))}
        <p>{model.benchCheck}</p>
      </details>
    </div>
  );
}
