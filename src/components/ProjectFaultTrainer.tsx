import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Eye,
  MessageCircleQuestion,
  RotateCcw,
  ShieldAlert,
  Wrench,
  XCircle,
} from 'lucide-react';
import type { FaultCaseProgress, UserProgress } from '../types';
import {
  evaluateFaultDiagnosis,
  faultCasesForProject,
  isEvidenceProbesMeasured,
  shuffledPredictOptions,
  type FaultProbePoint,
  type ProjectFaultCase,
} from '../data/projectFaultCases';
import { displayChoices, verifiedFault } from '../data/faultRecheck';
import { FaultRecheck } from './FaultRecheck';
import './projectFaultTrainer.css';

interface ProjectFaultTrainerProps {
  projectId: string;
  projectTitle: string;
  progress: UserProgress;
  onUpdateFaultCase: (caseId: string, next: FaultCaseProgress | null) => void;
  onActiveFaultChange?: (info: { caseId: string; revealedProbes: string[] } | null) => void;
  onAskTutor?: (prompt: string) => void;
}

const EMPTY_PROGRESS: FaultCaseProgress = {
  revealedProbes: [],
  predictions: {},
  selectedRootCause: undefined,
  selectedEvidence: [],
  selectedRepair: undefined,
  passed: false,
  attempts: 0,
  note: '',
};

function downloadRecord(filename: string, text: string) {
  const blob = new Blob(['\uFEFF', text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

const VALUE_META: Record<FaultProbePoint['diagnosticValue'], { text: string; badge: string }> = {
  high: { text: '高区分价值', badge: 'badge-green' },
  medium: { text: '辅助排除', badge: 'badge-accent' },
  low: { text: '低区分/下游连带', badge: 'badge-amber' },
};

export const ProjectFaultTrainer: React.FC<ProjectFaultTrainerProps> = ({
  projectId,
  projectTitle,
  progress,
  onUpdateFaultCase,
  onActiveFaultChange,
  onAskTutor,
}) => {
  const cases = faultCasesForProject(projectId);
  const [selectedCaseId, setSelectedCaseId] = useState<string>(cases[0]?.id ?? '');
  const activeCase: ProjectFaultCase | undefined =
    cases.find((c) => c.id === selectedCaseId) ?? cases[0];

  const [pendingProbeId, setPendingProbeId] = useState<string | null>(null);
  const [pendingPrediction, setPendingPrediction] = useState<number | null>(null);
  const [submittedOnce, setSubmittedOnce] = useState(false);

  // Sync selected case when switching project level
  useEffect(() => {
    if (!cases.some((c) => c.id === selectedCaseId) && cases[0]) {
      setSelectedCaseId(cases[0].id);
      setPendingProbeId(null);
      setPendingPrediction(null);
      setSubmittedOnce(false);
    }
  }, [cases, selectedCaseId]);

  const saved: FaultCaseProgress =
    (activeCase && progress.faultTraining?.[activeCase.id]) ?? EMPTY_PROGRESS;
  const revealedKey = saved.revealedProbes.join(',');

  // Report active fault case & revealed probes to parent (for leak-free AI tutor context)
  useEffect(() => {
    if (!activeCase) {
      onActiveFaultChange?.(null);
      return;
    }
    onActiveFaultChange?.({
      caseId: activeCase.id,
      revealedProbes: revealedKey ? revealedKey.split(',') : [],
    });
  }, [activeCase?.id, revealedKey, onActiveFaultChange]);

  useEffect(() => {
    return () => onActiveFaultChange?.(null);
  }, [onActiveFaultChange]);

  if (!activeCase) {
    return null;
  }

  const passedCount = cases.filter((c) => progress.faultTraining?.[c.id]?.passed).length;
  const revealedSet = new Set(saved.revealedProbes);
  const baselineCount = activeCase.probes.filter(p => revealedSet.has(p.id) &&
    saved.predictions[p.id]?.split('|')[0] === String(p.expectedNormalChoice)).length;
  const pendingProbe = activeCase.probes.find((p) => p.id === pendingProbeId) ?? null;
  const canDiagnose = saved.revealedProbes.length >= activeCase.minProbesToDiagnose;

  const commit = (patch: Partial<FaultCaseProgress>) => {
    const next: FaultCaseProgress = {
      ...saved,
      ...patch,
      ...(patch.passed === false ? { verification: undefined } : {}),
      updatedAt: new Date().toISOString(),
    };
    onUpdateFaultCase(activeCase.id, next);
  };

  const handleRevealProbe = (probe: FaultProbePoint) => {
    if (pendingPrediction === null) return;
    const choiceText = probe.predictChoices[pendingPrediction] ?? '';
    const nextRevealed = revealedSet.has(probe.id)
      ? saved.revealedProbes
      : [...saved.revealedProbes, probe.id];
    commit({
      revealedProbes: nextRevealed,
      predictions: {
        ...saved.predictions,
        [probe.id]: `${pendingPrediction}|${choiceText}`,
      },
    });
    setPendingProbeId(null);
    setPendingPrediction(null);
  };

  const handleToggleEvidence = (evId: string) => {
    const evItem = activeCase.evidenceItems.find((e) => e.id === evId);
    if (!evItem) return;
    if (!isEvidenceProbesMeasured(evItem, revealedSet)) return;
    const cur = saved.selectedEvidence ?? [];
    const next = cur.includes(evId) ? cur.filter((id) => id !== evId) : [...cur, evId];
    commit({ selectedEvidence: next, passed: false });
    setSubmittedOnce(false);
  };

  const selectedEv = saved.selectedEvidence ?? [];
  const {
    rootOk,
    repairOk,
    missingReqEv,
    unmeasuredSelectedEv,
    pickedBadEv,
    evidenceOk,
    passed: passedNow,
  } = evaluateFaultDiagnosis(activeCase, saved);
  const allComplete =
    saved.selectedRootCause !== undefined &&
    saved.selectedRepair !== undefined &&
    selectedEv.length > 0;

  const handleSubmitDiagnosis = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittedOnce(true);
    commit({
      attempts: saved.attempts + 1,
      passed: passedNow,
      verification: passedNow ? saved.verification ?? [String(Math.floor(Math.random() * 4)), '', '', ''] : undefined,
    });
  };

  const handleResetCase = () => {
    onUpdateFaultCase(activeCase.id, null);
    setPendingProbeId(null);
    setPendingPrediction(null);
    setSubmittedOnce(false);
  };

  const handleExportRecord = () => {
    const lines: string[] = [
      `【Cadence 硬件学院 · 未知故障排故复核记录】`,
      `项目：${projectTitle}`,
      `案例编号：${activeCase.code} — ${activeCase.title}`,
      `记录时间：${new Date().toISOString()}`,
      `性质声明：本记录全部读数均为离线教学模拟推导值（非实测样机），不含任何 API Key 或外部密钥。`,
      '',
      '一、初始故障现象与测试条件',
      `现象：${activeCase.symptom}`,
      `条件：${activeCase.testCondition}`,
      `安全边界：${activeCase.safetyWarning}`,
      '',
      `二、自选测点、预测与模拟读数（已测 ${saved.revealedProbes.length} / ${activeCase.probes.length}）`,
      ...activeCase.probes
        .filter((p) => revealedSet.has(p.id))
        .flatMap((p, idx) => {
          const rawPred = saved.predictions[p.id] ?? '';
          const predLabel = rawPred.includes('|') ? rawPred.split('|').slice(1).join('|') : rawPred;
          return [
            `${idx + 1}. ${p.label}（${p.mode} · 参考地：${p.refGround}）`,
            `   我的健康基线预测：${predLabel || '未填'}`,
            `   健康基线：${p.normalBaseline}`,
            `   模拟读数：${p.simulatedReading}`,
            ...(saved.passed ? [`   工程判读：${p.readingInterpretation}`] : []),
          ];
        }),
      '',
      '三、诊断与修复方案提交',
      `状态：${saved.passed ? '已通过验收（诊断练习）' : '排查中'}（累计提交 ${saved.attempts} 次）`,
      '健康基线预测命中 ' + baselineCount + ' / ' + revealedSet.size + ' 个已测点',
      '独立复验：' + (verifiedFault(activeCase.id, saved) ? '通过' : '待完成'),
      `所选根因：${
        saved.selectedRootCause !== undefined
          ? activeCase.rootCauseOptions[saved.selectedRootCause]?.label ?? '未选'
          : '未选择'
      }`,
      `所选支撑证据：${
        selectedEv.length > 0
          ? selectedEv
              .map((id) => activeCase.evidenceItems.find((ev) => ev.id === id)?.text)
              .filter(Boolean)
              .join('；')
          : '未选择'
      }`,
      `所选修复与复验方案：${
        saved.selectedRepair !== undefined
          ? activeCase.repairOptions[saved.selectedRepair]?.label ?? '未选'
          : '未选择'
      }`,
      ...(saved.passed
        ? [
            '',
            '四、复验验收清单',
            ...activeCase.postRepairChecks.map((item, i) => `${i + 1}. ${item}`),
          ]
        : []),
      '',
      '五、我的排故复盘笔记',
      saved.note?.trim() || '（尚未填写）',
    ];
    downloadRecord(`Cadence-Fault-${activeCase.code}-review.txt`, lines.join('\r\n'));
  };

  const handleAskTutorLeakFree = () => {
    if (!onAskTutor) return;
    const revealedLines = activeCase.probes
      .filter((p) => revealedSet.has(p.id))
      .map((p) => `- ${p.label}（参考地 ${p.refGround}）：模拟读数「${p.simulatedReading}」`);
    const prompt = [
      `我正在做【${projectTitle}】的未知故障排故训练（案例 ${activeCase.code}：${activeCase.title}）。`,
      `请先不要直接剧透最终标准答案，按 ATE 排故思维帮我分析当前已测证据并建议下一步最值得测量的节点与依据：`,
      `现象：${activeCase.symptom}`,
      revealedLines.length > 0
        ? `目前我已读取的模拟测点：\n${revealedLines.join('\n')}`
        : '目前我尚未选点测量，请帮我分析应当先从哪类测点入手以及如何做预测。',
    ].join('\n');
    onAskTutor(prompt);
  };

  const showFeedback = submittedOnce || saved.passed;
  // Some explanations compare readings across several probes. Only reveal
  // the diagnosis once its supporting measurements have actually been made.
  const enoughForFeedback = activeCase.evidenceItems.every(
    e => !e.required || isEvidenceProbesMeasured(e, revealedSet)
  );
  const allMeasured = activeCase.probes.every(p => revealedSet.has(p.id));

  return (
    <div className="fault-trainer stack-md" data-testid="project-fault-trainer">
      {/* Header & Case Picker */}
      <div className="flex-between flex-wrap" style={{ gap: '10px' }}>
        <div>
          <h3 className="card-title">未知故障模拟排故训练（独立可重做）</h3>
          <p className="text-muted" style={{ fontSize: '12.5px', marginTop: '4px' }}>
            先看现象、自选测点并预测正常基线，再揭晓离线模拟读数；集齐证据后完成根因、修复与复验闭环。
          </p>
        </div>
        <div className="flex-row flex-wrap" style={{ gap: '8px' }}>
          <span className="badge badge-green mono">
            诊断练习 · 本级已通过 {passedCount} / {cases.length} 案
          </span>
          {onAskTutor && (
            <button type="button" className="btn btn-sm" onClick={handleAskTutorLeakFree}>
              <MessageCircleQuestion size={14} />
              <span>请教 AI 下一步怎么测</span>
            </button>
          )}
        </div>
      </div>

      {/* Case Switcher Cards */}
      <div className="fault-case-grid" role="tablist" aria-label="选择本级未知故障案例">
        {cases.map((c) => {
          const st = progress.faultTraining?.[c.id];
          const isCurrent = c.id === activeCase.id;
          return (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={isCurrent}
              className={`fault-case-card ${isCurrent ? 'active' : ''}`}
              onClick={() => {
                setSelectedCaseId(c.id);
                setPendingProbeId(null);
                setPendingPrediction(null);
                setSubmittedOnce(false);
              }}
            >
              <div className="flex-between" style={{ width: '100%' }}>
                <span className="badge badge-accent mono">{c.code}</span>
                <span
                  className={`badge ${
                    st?.passed
                      ? 'badge-green'
                      : (st?.revealedProbes.length ?? 0) > 0
                        ? 'badge-amber'
                        : ''
                  }`}
                >
                  {st?.passed
                    ? verifiedFault(c.id, st) ? '已复验' : '待复验'
                    : (st?.revealedProbes.length ?? 0) > 0
                      ? `已测 ${st?.revealedProbes.length} 点`
                      : '未开始'}
                </span>
              </div>
              <div className="fault-case-title">{c.title}</div>
            </button>
          );
        })}
      </div>

      {/* Active Case Symptom & Safety Boundary (ZERO answer leakage) */}
      <section className="card-elevated stack-sm fault-symptom-box" data-testid="fault-symptom-box">
        <div className="flex-between flex-wrap" style={{ gap: '8px' }}>
          <div className="flex-row flex-wrap" style={{ gap: '6px' }}>
            <span className="badge badge-accent mono">{activeCase.code}</span>
            <span className="badge">{activeCase.difficulty}</span>
            <span className="badge badge-amber">离线教学模拟 · 未知根因</span>
          </div>
          <div className="flex-row flex-wrap" style={{ gap: '6px' }}>
            <button type="button" className="btn btn-sm" onClick={handleExportRecord}>
              <Download size={14} />
              <span>导出复核记录</span>
            </button>
            <button type="button" className="btn btn-sm" onClick={handleResetCase}>
              <RotateCcw size={14} />
              <span>重做本案例</span>
            </button>
          </div>
        </div>
        <h4 style={{ fontSize: '16px', fontWeight: 700, margin: '2px 0' }}>{activeCase.title}</h4>
        <p style={{ fontSize: '13.5px', lineHeight: 1.7 }}>{activeCase.symptom}</p>
        <p className="text-muted" style={{ fontSize: '12.5px' }}>
          <strong>工位与参考条件：</strong>
          {activeCase.testCondition}
        </p>
        <div className="callout callout-red" style={{ fontSize: '12.5px' }}>
          <span className="flex-row" style={{ gap: '6px', alignItems: 'flex-start' }}>
            <ShieldAlert size={15} style={{ flexShrink: 0, marginTop: '2px' }} />
            <span>{activeCase.safetyWarning}</span>
          </span>
        </div>
      </section>

      {/* Step 1: Select Probe & Predict BEFORE Revealing Simulated Reading */}
      <section className="card-elevated stack-md">
        <div className="flex-between flex-wrap" style={{ gap: '8px' }}>
          <div>
            <h4 className="card-title">第一步 · 自选测点并先预测正常值，再看模拟读数</h4>
            <p className="text-muted" style={{ fontSize: '12.5px', marginTop: '2px' }}>
              点击下方候选测点（含高区分测点与低价值干扰测点），必须先预测健康板卡应有读数后才显示模拟结果。
            </p>
          </div>
          <span className="badge mono">
            已测 {saved.revealedProbes.length} / {activeCase.probes.length}（至少测 {activeCase.minProbesToDiagnose} 点后解锁诊断）
          </span>
        </div>

        <div className="fault-probe-grid">
          {activeCase.probes.map((probe) => {
            const isRevealed = revealedSet.has(probe.id);
            const isPending = pendingProbeId === probe.id;
            return (
              <button
                key={probe.id}
                type="button"
                data-testid={`probe-btn-${probe.id}`}
                className={`fault-probe-btn ${isRevealed ? 'revealed' : ''} ${isPending ? 'pending' : ''}`}
                onClick={() => {
                  if (isRevealed) return;
                  setPendingProbeId(probe.id);
                  setPendingPrediction(null);
                }}
                disabled={isRevealed}
              >
                <div className="flex-between" style={{ width: '100%', gap: '6px' }}>
                  <span className="badge">{probe.mode}</span>
                  <span className="mono text-muted" style={{ fontSize: '11px' }}>
                    参考：{probe.refGround}
                  </span>
                </div>
                <div className="fault-probe-label">{probe.label}</div>
                <div className="fault-probe-status">
                  {isRevealed ? (
                    <span className="text-green flex-row" style={{ gap: '4px' }}>
                      <CheckCircle2 size={13} /> 已获取模拟读数
                    </span>
                  ) : (
                    <span className="text-accent flex-row" style={{ gap: '4px' }}>
                      <Eye size={13} /> 点击预测并测量
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Prediction Gate Modal/Panel */}
        {pendingProbe && (
          <div className="fault-predict-box stack-sm" data-testid="fault-predict-box">
            <div className="flex-between flex-wrap">
              <strong>
                <Activity size={14} style={{ verticalAlign: '-2px', marginRight: '5px' }} />
                测量前预测 · {pendingProbe.label}
              </strong>
              <span className="badge mono">参考地：{pendingProbe.refGround}</span>
            </div>
            <p style={{ fontSize: '13.5px' }}>{pendingProbe.predictPrompt}</p>
            <div className="stack-sm">
              {shuffledPredictOptions(activeCase.id, pendingProbe).map((opt) => (
                <label key={opt.origIdx} className="fault-radio-option">
                  <input
                    type="radio"
                    name={`pred-${pendingProbe.id}`}
                    value={opt.origIdx}
                    checked={pendingPrediction === opt.origIdx}
                    onChange={() => setPendingPrediction(opt.origIdx)}
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
            <div className="flex-row flex-wrap" style={{ gap: '8px' }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={pendingPrediction === null}
                onClick={() => handleRevealProbe(pendingProbe)}
              >
                提交预测并读取模拟值
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  setPendingProbeId(null);
                  setPendingPrediction(null);
                }}
              >
                取消换测点
              </button>
            </div>
          </div>
        )}

        {/* Revealed Simulated Readings Table/Cards */}
        {saved.revealedProbes.length > 0 && (
          <div className="stack-sm" data-testid="revealed-readings-list">
            <h5 style={{ fontSize: '13.5px', fontWeight: 700 }}>已获取的模拟读数记录 · 基线预测命中 {baselineCount}/{revealedSet.size}</h5>
            {activeCase.probes
              .filter((p) => revealedSet.has(p.id))
              .map((probe) => {
                const rawPred = saved.predictions[probe.id] ?? '';
                const [predIdxStr, ...predParts] = rawPred.split('|');
                const predIdx = Number(predIdxStr);
                const predText = predParts.join('|') || rawPred;
                const hasPrediction = /^\d+$/.test(predIdxStr) && predIdx < probe.predictChoices.length;
                const predMatched = predIdx === probe.expectedNormalChoice;
                const meta = VALUE_META[probe.diagnosticValue];
                return (
                  <article key={probe.id} className="fault-reading-card stack-sm">
                    <div className="flex-between flex-wrap" style={{ gap: '6px' }}>
                      <strong>{probe.label}</strong>
                      <div className="flex-row flex-wrap" style={{ gap: '5px' }}>
                        <span className="badge mono">参考：{probe.refGround}</span>
                        <span className={`badge ${meta.badge}`}>{meta.text}</span>
                      </div>
                    </div>
                    <div className="fault-reading-grid">
                      <div>
                        <span className="text-muted">你的健康预测：</span>
                        <span>{predText || '旧记录未保存预测'}</span>{' '}
                        {hasPrediction && <span className={`badge ${predMatched ? 'badge-green' : 'badge-amber'}`}>
                          {predMatched ? '基线判断准确' : '基线有偏差'}
                        </span>}
                      </div>
                      <div>
                        <span className="text-muted">健康板基线：</span>
                        <span className="mono">{probe.normalBaseline}</span>
                      </div>
                      <div className="fault-reading-actual">
                        <span>模拟故障读数：</span>
                        <strong className="mono">{probe.simulatedReading}</strong>
                      </div>
                    </div>
                    {saved.passed && <p style={{ fontSize: '12.5px', lineHeight: 1.6 }} className="text-muted">
                      <strong>结案复盘　</strong>
                      {probe.readingInterpretation}
                    </p>}
                  </article>
                );
              })}
          </div>
        )}
      </section>

      {/* Step 2: Diagnosis, Supporting Evidence & Repair Plan */}
      <form className="card-elevated stack-md" onSubmit={handleSubmitDiagnosis} data-testid="fault-diagnosis-form">
        <div className="flex-between flex-wrap">
          <h4 className="card-title">
            <Wrench size={15} style={{ verticalAlign: '-2px', marginRight: '6px' }} />
            第二步 · 提交根因诊断、证据链与修复复验方案
          </h4>
          {saved.attempts > 0 && (
            <span className={`badge ${saved.passed ? 'badge-green' : 'badge-amber'}`}>
              {saved.passed ? '诊断练习通过' : `已尝试 ${saved.attempts} 次 · 可修正重试`}
            </span>
          )}
        </div>

        {!canDiagnose ? (
          <div className="callout callout-amber" style={{ fontSize: '13px' }}>
            <AlertTriangle size={15} style={{ verticalAlign: '-2px', marginRight: '6px' }} />
            请先在上方至少完成 <strong>{activeCase.minProbesToDiagnose}</strong> 个测点的预测与读数采集，再下诊断结论（杜绝无证据盲猜）。
          </div>
        ) : (
          <>
            {/* 2A: Root Cause */}
            <fieldset className="fault-fieldset stack-sm">
              <legend>1. 最可能的物理根因（单选）</legend>
              {displayChoices(activeCase.rootCauseOptions, activeCase.id + '-root').map(({ item: opt, index: idx }) => (
                <label key={opt.label} className="fault-radio-option">
                  <input
                    type="radio"
                    name={`root-${activeCase.id}`} value={idx}
                    checked={saved.selectedRootCause === idx}
                    onChange={() => {
                      commit({ selectedRootCause: idx, passed: false });
                      setSubmittedOnce(false);
                    }}
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
              {showFeedback && !enoughForFeedback && (
                <p className="fault-fb err">根因和修复方案暂不判定。请先补测关键节点，再用读数排除其他可能。</p>
              )}
              {showFeedback && enoughForFeedback && saved.selectedRootCause !== undefined && (
                rootOk ? (
                  <div className="fault-fb ok">
                    <CheckCircle2 size={14} /> <strong>根因定位正确：</strong>
                    {activeCase.rootCauseExplanation}
                  </div>
                ) : (
                  <div className="fault-fb err">
                    <XCircle size={14} /> <strong>与实测证据矛盾：</strong>
                    {allMeasured ? activeCase.rootCauseOptions[saved.selectedRootCause]?.wrongFeedback
                      : '把所选故障代入已测节点，核对它能否同时解释全部异常和正常读数。测完其他节点后可查看逐项反证。'}
                  </div>
                )
              )}
            </fieldset>

            {/* 2B: Supporting Evidence */}
            <fieldset className="fault-fieldset stack-sm">
              <legend>2. 勾选支撑该诊断的核心证据（多选：未测测点不展示具体读数且不可引用；切勿误选错误归因或违规项）</legend>
              {displayChoices(activeCase.evidenceItems, activeCase.id + '-evidence').map(({ item: ev }) => {
                const probesDone = isEvidenceProbesMeasured(ev, revealedSet);
                const locked = !probesDone;
                const missingProbeLabels = (ev.requiredProbes ?? [])
                  .filter((pid) => !revealedSet.has(pid))
                  .map((pid) => activeCase.probes.find((p) => p.id === pid)?.label ?? pid);
                const displayText = probesDone ? ev.text : ev.unmeasuredLabel ?? ev.text;
                return (
                  <label
                    key={ev.id}
                    className="fault-radio-option"
                    style={locked ? { opacity: 0.62, cursor: 'not-allowed' } : undefined}
                  >
                    <input
                      type="checkbox" value={ev.id}
                      disabled={locked}
                      checked={!locked && selectedEv.includes(ev.id)}
                      onChange={() => handleToggleEvidence(ev.id)}
                    />
                    <span>
                      {displayText}
                      {locked && missingProbeLabels.length > 0 && (
                        <small className="text-muted" style={{ display: 'block', marginTop: '2px' }}>
                          需先在上方预测并读取：{missingProbeLabels.join('；')}
                        </small>
                      )}
                    </span>
                  </label>
                );
              })}
              {!showFeedback && pickedBadEv.map(id => {
                const item = activeCase.evidenceItems.find(e => e.id === id);
                return item && !item.requiredProbes?.length
                  ? <div className="fault-fb err" role="alert" key={id}>该项不能作为证据。{item.note}</div>
                  : null;
              })}
              {showFeedback && (
                evidenceOk ? (
                  <div className="fault-fb ok">
                    <CheckCircle2 size={14} /> <strong>证据链闭环严谨：</strong>
                    所有核心区分证据均已取得对应测点的模拟读数并勾选，且避开了错误推论与违规操作项。
                  </div>
                ) : (
                  <div className="fault-fb err">
                    <XCircle size={14} />{' '}
                    <div>
                      {missingReqEv.length > 0 && (
                        <div>
                          尚缺 {missingReqEv.length} 条关键支撑证据（含未完成对应测点而尚未解锁的关键读数），请先补测高区分测点并补齐证据链。
                        </div>
                      )}
                      {unmeasuredSelectedEv.length > 0 && (
                        <div>存在尚未完成对应测点的引用项，请先在上方读取对应节点。</div>
                      )}
                      {pickedBadEv.map((id) => {
                        const item = activeCase.evidenceItems.find((e) => e.id === id);
                        return item ? <div key={id}>误选项拦截：{item.note}</div> : null;
                      })}
                    </div>
                  </div>
                )
              )}
            </fieldset>

            {/* 2C: Repair & Re-verification Plan */}
            <fieldset className="fault-fieldset stack-sm">
              <legend>3. 合规修复措施与复验方案（单选）</legend>
              {displayChoices(activeCase.repairOptions, activeCase.id + '-repair').map(({ item: opt, index: idx }) => (
                <label key={opt.label} className="fault-radio-option">
                  <input
                    type="radio"
                    name={`repair-${activeCase.id}`} value={idx}
                    checked={saved.selectedRepair === idx}
                    onChange={() => {
                      commit({ selectedRepair: idx, passed: false });
                      setSubmittedOnce(false);
                    }}
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
              {showFeedback && enoughForFeedback && saved.selectedRepair !== undefined && (
                repairOk ? (
                  <div className="fault-fb ok">
                    <CheckCircle2 size={14} /> <strong>修复与安全策略合规：</strong>
                    {activeCase.repairExplanation}
                  </div>
                ) : (
                  <div className="fault-fb err">
                    <XCircle size={14} /> <strong>方案不可采纳：</strong>
                    {activeCase.repairOptions[saved.selectedRepair]?.wrongFeedback}
                  </div>
                )
              )}
            </fieldset>

            <div className="flex-row flex-wrap" style={{ gap: '10px', alignItems: 'center' }}>
              <button type="submit" className="btn btn-primary" disabled={!allComplete}>
                <ClipboardCheck size={15} />
                <span>提交诊断与修复方案</span>
              </button>
              <span className="text-muted" style={{ fontSize: '12.5px' }}>
                {!allComplete
                  ? '请先完成 1、2、3 三项选择后再提交'
                  : saved.passed
                    ? '本次诊断已通过，结果已保存到本地'
                    : '提交后即时核对，答错会指出矛盾点并可随时重试'}
              </span>
            </div>
          </>
        )}
      </form>

      {/* Post-Repair Verification Checklist (ONLY revealed after passing!) */}
      {saved.passed && (
        <section className="card-elevated stack-sm fault-passed-box" data-testid="fault-post-checks">
          <div className="flex-row" style={{ gap: '6px' }}>
            <CheckCircle2 size={16} className="text-green" />
            <h4 className="card-title">诊断通过 · 修复后仍需逐条复验</h4>
          </div>
          <ol style={{ paddingLeft: '20px', fontSize: '13.5px', lineHeight: 1.7 }}>
            {activeCase.postRepairChecks.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ol>
          <FaultRecheck id={activeCase.id} answers={saved.verification} onChange={verification => commit({ verification })} />
        </section>
      )}

      {/* Personal Troubleshooting Notes (Persisted & Exported) */}
      <section className="card-elevated stack-sm">
        <div className="flex-between flex-wrap">
          <h4 className="card-title">本案例排故复盘笔记（随进度保存并可导出复核）</h4>
          <button type="button" className="btn btn-sm" onClick={handleExportRecord}>
            <Download size={14} />
            <span>导出可复核排故记录 (.txt)</span>
          </button>
        </div>
        <textarea
          aria-label="本案例排故复盘笔记"
          className="fault-note-textarea"
          rows={3}
          placeholder="记录你的测量顺序、走过的弯路、原理图改版防呆想法或 8D 复盘要点…"
          value={saved.note ?? ''}
          onChange={(e) => commit({ note: e.target.value })}
        />
      </section>
    </div>
  );
};
