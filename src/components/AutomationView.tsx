import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileCode2,
  FolderOpen,
  GitCompareArrows,
  MessageCircleQuestion,
  ShieldAlert,
  Sigma,
  Sparkles,
  Terminal,
  Upload,
} from 'lucide-react';
import {
  SAMPLE_BUGGY_ORCAD_TRIPLE,
  SAMPLE_CLEAN_ORCAD_TRIPLE,
  auditOrcadDesign,
  diffOrcadDesigns,
  generateAllegroPrefabSkill,
  generateAteScpiTestScript,
  generateOrcadBatchTcl,
  getOrcadAuditScope,
  getOrcadRuleStatuses,
  parseOrcadNetlist,
  solveE96FeedbackDivider,
  type RuleCheckStatus,
} from '../utils/orcadAuditor';

export type AutomationTab = 'auditor' | 'diff' | 'solver' | 'scripts';

const emptyNetlist = { pstchip: '', pstxprt: '', pstxnet: '' };

async function readNetlistFiles(list: FileList) {
  const files: Partial<typeof emptyNetlist> = {};
  const names: string[] = [];
  for (const file of Array.from(list)) {
    const lower = file.name.toLowerCase();
    const content = await file.text();
    if (lower.includes('pstchip') || /FILE_TYPE\s*=\s*LIBRARY_PARTS/i.test(content)) {
      files.pstchip = content;
    } else if (lower.includes('pstxprt') || /FILE_TYPE\s*=\s*EXPANDEDPARTLIST/i.test(content)) {
      files.pstxprt = content;
    } else if (lower.includes('pstxnet') || /FILE_TYPE\s*=\s*EXPANDEDNETLIST/i.test(content)) {
      files.pstxnet = content;
    } else {
      continue;
    }
    names.push(file.name);
  }
  return { files, names };
}

export interface ExternalNetlistPayload {
  pstchip: string;
  pstxprt: string;
  pstxnet: string;
  label: string;
  nonce: number;
}

const RULE_STATUS_META: Record<RuleCheckStatus, { text: string; badge: string }> = {
  checked: { text: '已检查', badge: 'badge-green' },
  flagged: { text: '发现异常', badge: 'badge-red' },
  not_applicable: { text: '不适用', badge: '' },
  not_checked: { text: '未检查', badge: 'badge-amber' },
};

interface AutomationViewProps {
  activeTab?: AutomationTab;
  onTabChange?: (tab: AutomationTab) => void;
  onAskTutor?: (prompt: string) => void;
  externalNetlist?: ExternalNetlistPayload | null;
}

export const AutomationView: React.FC<AutomationViewProps> = ({
  activeTab,
  onTabChange,
  onAskTutor,
  externalNetlist,
}) => {
  const [internalTab, setInternalTab] = useState<AutomationTab>('auditor');
  const tab = activeTab ?? internalTab;
  const setTab = (next: AutomationTab) => {
    setInternalTab(next);
    onTabChange?.(next);
  };

  // --- Tab 1: OrCAD Netlist Offline Auditor State ---
  const [pstchip, setPstchip] = useState<string>(SAMPLE_BUGGY_ORCAD_TRIPLE.pstchip);
  const [pstxprt, setPstxprt] = useState<string>(SAMPLE_BUGGY_ORCAD_TRIPLE.pstxprt);
  const [pstxnet, setPstxnet] = useState<string>(SAMPLE_BUGGY_ORCAD_TRIPLE.pstxnet);
  const [isSampleData, setIsSampleData] = useState<boolean>(true);
  const [datasetLabel, setDatasetLabel] = useState<string>(
    '当前加载：内置缺陷教学网表（预埋 8 处典型烧板与投板隐患）'
  );
  const [showRawEditors, setShowRawEditors] = useState<boolean>(false);
  const [dragActive, setDragActive] = useState<boolean>(false);

  useEffect(() => {
    if (!externalNetlist) return;
    setPstchip(externalNetlist.pstchip);
    setPstxprt(externalNetlist.pstxprt);
    setPstxnet(externalNetlist.pstxnet);
    setIsSampleData(true);
    setDatasetLabel(externalNetlist.label);
    setInternalTab('auditor');
  }, [externalNetlist]);

  // --- Tab 2: Rev A vs Rev B Netlist Diff State ---
  const [revAFiles, setRevAFiles] = useState<{ pstchip: string; pstxprt: string; pstxnet: string }>(
    SAMPLE_BUGGY_ORCAD_TRIPLE
  );
  const [revBFiles, setRevBFiles] = useState<{ pstchip: string; pstxprt: string; pstxnet: string }>(
    SAMPLE_CLEAN_ORCAD_TRIPLE
  );
  const [revALabel, setRevALabel] = useState<string>('样例 Rev A（改版前：缺陷版）');
  const [revBLabel, setRevBLabel] = useState<string>('样例 Rev B（改版后：修正良品版）');
  const [revAIsSample, setRevAIsSample] = useState<boolean>(true);
  const [revBIsSample, setRevBIsSample] = useState<boolean>(true);

  // --- Tab 2: E96 Declarative Divider Constraint Solver State ---
  const [vTarget, setVTarget] = useState<number>(3.3);
  const [vRef, setVRef] = useState<number>(0.596);
  const [iMinUa, setIMinUa] = useState<number>(35);
  const [iMaxUa, setIMaxUa] = useState<number>(350);

  // --- Tab 3: OrCAD Tcl & Allegro SKILL Script Generator State ---
  const [requiredPropsInput, setRequiredPropsInput] = useState<string>('MPN, Voltage');
  const [trimFpSpaces, setTrimFpSpaces] = useState<boolean>(false);
  const [skillCmdName, setSkillCmdName] = useState<string>('prefab_check');
  const [powerNetsInput, setPowerNetsInput] = useState<string>('+24V, +12V, +5V, +3V3, +1V8');
  const [ateBoardModel, setAteBoardModel] = useState<string>('ATE_24V_SUBCARD');
  // Keep the raw values until validated. Clearing an input must never restore a setpoint.
  const [ateVinVolts, setAteVinVolts] = useState('24');
  const [ateCurrentLimitMa, setAteCurrentLimitMa] = useState('150');
  const [ateComPort, setAteComPort] = useState<string>('COM3');
  const [ateRailsCsv, setAteRailsCsv] = useState<string>('+24V_PROT=24.0, +5V=5.0, +3V3=3.3, +1V8=1.8');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const parsedDesign = useMemo(
    () => parseOrcadNetlist({ pstchip, pstxprt, pstxnet }),
    [pstchip, pstxprt, pstxnet]
  );

  const findings = useMemo(() => auditOrcadDesign(parsedDesign), [parsedDesign]);
  const scope = useMemo(() => getOrcadAuditScope(parsedDesign), [parsedDesign]);
  const ruleStatuses = useMemo(
    () => getOrcadRuleStatuses(parsedDesign, findings),
    [parsedDesign, findings]
  );
  const ruleSummary = useMemo(
    () => ({
      checked: ruleStatuses.filter((r) => r.status === 'checked').length,
      flagged: ruleStatuses.filter((r) => r.status === 'flagged').length,
      notApplicable: ruleStatuses.filter((r) => r.status === 'not_applicable').length,
      notChecked: ruleStatuses.filter((r) => r.status === 'not_checked').length,
    }),
    [ruleStatuses]
  );
  const needsReview = scope.limitations.length > 0 || findings.some((f) => f.ruleId === 'R09-FB-REFERENCE-UNKNOWN');
  const criticalCount = findings.filter((f) => f.severity === 'CRITICAL').length;
  const warningCount = findings.filter((f) => f.severity === 'WARNING').length;
  const partCount = Object.keys(parsedDesign.parts).length;
  const netCount = Object.keys(parsedDesign.nets).length;

  const netlistDiff = useMemo(() => {
    const oldD = parseOrcadNetlist(revAFiles);
    const newD = parseOrcadNetlist(revBFiles);
    if (revAIsSample !== revBIsSample || !getOrcadAuditScope(oldD).ready || !getOrcadAuditScope(newD).ready) return null;
    return diffOrcadDesigns(oldD, newD);
  }, [revAFiles, revBFiles, revAIsSample, revBIsSample]);

  const loadRevFiles = async (which: 'A' | 'B', fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const { files, names } = await readNetlistFiles(fileList);
    const label = names.join(' + ') || '未识别文件，请重新选择';
    if (which === 'A') {
      setRevAFiles((prev) => ({ ...(revAIsSample || !names.length ? emptyNetlist : prev), ...files }));
      setRevAIsSample(false);
      setRevALabel(`本地 Rev A · ${label}`);
    } else {
      setRevBFiles((prev) => ({ ...(revBIsSample || !names.length ? emptyNetlist : prev), ...files }));
      setRevBIsSample(false);
      setRevBLabel(`本地 Rev B · ${label}`);
    }
  };

  const dividerCandidates = useMemo(
    () => solveE96FeedbackDivider(vTarget, vRef, iMinUa, iMaxUa, 6),
    [vTarget, vRef, iMinUa, iMaxUa]
  );

  const tclScript = useMemo(() => {
    const props = requiredPropsInput
      .split(/[,，\s]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    return generateOrcadBatchTcl({
      requiredProps: props,
      trimFootprintSpaces: trimFpSpaces,
    });
  }, [requiredPropsInput, trimFpSpaces]);

  const skillScript = useMemo(() => {
    const rails = powerNetsInput
      .split(/[,，\s]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    return generateAllegroPrefabSkill({
      cmdName: skillCmdName,
      powerNets: rails,
    });
  }, [skillCmdName, powerNetsInput]);

  const atePreview = useMemo(() => {
    try {
      const script = generateAteScpiTestScript({
        boardModel: ateBoardModel,
        vinVolts: ateVinVolts,
        currentLimitMa: ateCurrentLimitMa,
        comPort: ateComPort,
        railsCsv: ateRailsCsv,
      });
      return { script, error: '' };
    } catch (error) {
      return { script: '', error: error instanceof RangeError ? error.message : '无法生成脚本。' };
    }
  }, [ateBoardModel, ateVinVolts, ateCurrentLimitMa, ateComPort, ateRailsCsv]);
  const ateCopied = !!atePreview.script && copiedId === atePreview.script;

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const { files, names } = await readNetlistFiles(fileList);
    // An explicitly empty file replaces the old content. Never fill local gaps with demo data.
    const base = isSampleData || !names.length ? emptyNetlist : { pstchip, pstxprt, pstxnet };
    const next = { ...base, ...files };
    setPstchip(next.pstchip);
    setPstxprt(next.pstxprt);
    setPstxnet(next.pstxnet);
    setIsSampleData(false);
    setDatasetLabel(names.length ? `本次导入 · ${names.join(' + ')}` : '未识别文件，请选择 OrCAD 导出的 pst*.dat。');
  };

  const clearNetlist = () => {
    setPstchip('');
    setPstxprt('');
    setPstxnet('');
    setIsSampleData(false);
    setDatasetLabel('空白网表 · 请导入或粘贴同一版设计的文件');
    setShowRawEditors(true);
  };

  const copyText = async (key: string, text: string) => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopiedId(key);
      setTimeout(() => setCopiedId((prev) => (prev === key ? null : prev)), 2200);
    } catch {
      setCopiedId(null);
    }
  };

  const downloadScript = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <h1 className="page-title">硬件自动化工坊（OrCAD 自动审图 · 约束算参 · SKILL/Tcl 生成）</h1>
          <p className="page-subtitle">
            吸收 Glasgow revC3、Libre Solar MPPT 与 atopile 开源进化成果：100% 浏览器本地离线运行，网表绝不外传
          </p>
        </div>
        <span className="badge badge-green">纯本地离线执行 · 零隐私泄露</span>
      </div>

      <div className="tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'auditor'}
          className={`tab-btn ${tab === 'auditor' ? 'active' : ''}`}
          onClick={() => setTab('auditor')}
        >
          <ShieldAlert size={15} />
          <span>OrCAD 网表自动审图器 (14 类规则)</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'diff'}
          className={`tab-btn ${tab === 'diff' ? 'active' : ''}`}
          onClick={() => setTab('diff')}
        >
          <GitCompareArrows size={15} />
          <span>Rev A / B 改版网表 Diff</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'solver'}
          className={`tab-btn ${tab === 'solver' ? 'active' : ''}`}
          onClick={() => setTab('solver')}
        >
          <Sigma size={15} />
          <span>E96 约束自动选阻器 (atopile 思路)</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'scripts'}
          className={`tab-btn ${tab === 'scripts' ? 'active' : ''}`}
          onClick={() => setTab('scripts')}
        >
          <Terminal size={15} />
          <span>Tcl / SKILL 脚本与 ATE 模拟</span>
        </button>
      </div>

      {/* =====================================================================
          TAB 1: Pure Browser Offline OrCAD Netlist Auto-Auditor
          ===================================================================== */}
      {tab === 'auditor' && (
        <div className="stack-md">
          <div
            className="card stack-md"
            style={{
              borderColor: dragActive ? 'var(--accent)' : undefined,
              background: dragActive ? 'var(--accent-soft)' : undefined,
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              void handleFilesSelected(e.dataTransfer.files);
            }}
          >
            <div className="flex-between flex-wrap" style={{ gap: '10px' }}>
              <div className="stack-sm" style={{ gap: '4px' }}>
                <div className="flex-row flex-wrap" style={{ gap: '8px' }}>
                  <Upload size={17} className="text-accent" />
                  <strong style={{ fontSize: '15px' }}>
                    把 OrCAD 导出的 allegro 网表三件套拖进来（pstchip.dat / pstxprt.dat / pstxnet.dat）
                  </strong>
                </div>
                <span className="text-muted" style={{ fontSize: '12.5px' }}>
                  {datasetLabel}
                </span>
              </div>

              <div className="flex-row flex-wrap" style={{ gap: '8px' }}>
                <label className="btn btn-primary btn-sm" style={{ cursor: 'pointer' }}>
                  <FolderOpen size={14} />
                  <span>选择本地 pst*.dat 文件</span>
                  <input
                    type="file"
                    multiple
                    accept=".dat,.txt"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      void handleFilesSelected(e.target.files);
                      e.target.value = '';
                    }}
                  />
                </label>

                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    setPstchip(SAMPLE_BUGGY_ORCAD_TRIPLE.pstchip);
                    setPstxprt(SAMPLE_BUGGY_ORCAD_TRIPLE.pstxprt);
                    setPstxnet(SAMPLE_BUGGY_ORCAD_TRIPLE.pstxnet);
                    setIsSampleData(true);
                    setDatasetLabel('当前加载：内置缺陷教学网表（预埋 8 处典型烧板与投板隐患）');
                  }}
                >
                  <AlertTriangle size={13} className="text-amber" />
                  <span>加载缺陷网表样例</span>
                </button>

                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    setPstchip(SAMPLE_CLEAN_ORCAD_TRIPLE.pstchip);
                    setPstxprt(SAMPLE_CLEAN_ORCAD_TRIPLE.pstxprt);
                    setPstxnet(SAMPLE_CLEAN_ORCAD_TRIPLE.pstxnet);
                    setIsSampleData(true);
                    setDatasetLabel('修正教学样例 · INA226 仅展示供电和 I²C 引脚，省略地址与测量连接，不可直接投板。');
                  }}
                >
                  <CheckCircle2 size={13} className="text-green" />
                  <span>加载良品网表样例</span>
                </button>

                <button
                  type="button"
                  className="btn btn-sm btn-ghost"
                  onClick={() => setShowRawEditors((v) => !v)}
                >
                  <FileCode2 size={14} />
                  <span>{showRawEditors ? '收起网表源码' : '查看/粘贴网表源码'}</span>
                </button>
                <button type="button" className="btn btn-sm btn-ghost" onClick={clearNetlist}>
                  清空并粘贴
                </button>
              </div>
            </div>

            {showRawEditors && (
              <div className="grid-3">
                <label className="field">
                  <span className="field-label">pstchip.dat（器件原语与封装）</span>
                  <textarea
                    className="textarea mono"
                    style={{ minHeight: '150px', fontSize: '11.5px' }}
                    value={pstchip}
                    onChange={(e) => { setPstchip(e.target.value); setDatasetLabel(isSampleData ? '正在编辑教学样例' : '正在编辑本地网表'); }}
                  />
                </label>
                <label className="field">
                  <span className="field-label">pstxprt.dat（位号实例清单）</span>
                  <textarea
                    className="textarea mono"
                    style={{ minHeight: '150px', fontSize: '11.5px' }}
                    value={pstxprt}
                    onChange={(e) => { setPstxprt(e.target.value); setDatasetLabel(isSampleData ? '正在编辑教学样例' : '正在编辑本地网表'); }}
                  />
                </label>
                <label className="field">
                  <span className="field-label">pstxnet.dat（电气连接网表 · 必填）</span>
                  <textarea
                    className="textarea mono"
                    style={{ minHeight: '150px', fontSize: '11.5px' }}
                    value={pstxnet}
                    onChange={(e) => { setPstxnet(e.target.value); setDatasetLabel(isSampleData ? '正在编辑教学样例' : '正在编辑本地网表'); }}
                  />
                </label>
              </div>
            )}
          </div>

          {/* KPI Metrics */}
          <div className="grid-4">
            <div className="kpi-card">
              <span className="kpi-label">解析器件实例</span>
              <span className="kpi-value">{partCount}</span>
              <span className="kpi-sub">含由连接表识别的位号</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">电气网络总数</span>
              <span className="kpi-value text-accent">{netCount}</span>
              <span className="kpi-sub">来自 pstxnet.dat</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">CRITICAL 致命隐患</span>
              <span className={`kpi-value ${criticalCount > 0 ? 'text-red' : ''}`}>
                {scope.ready ? criticalCount : '—'}
              </span>
              <span className="kpi-sub">优先核实的高风险项</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">WARNING 工程警告</span>
              <span className={`kpi-value ${scope.ready && warningCount > 0 ? 'text-amber' : ''}`}>
                {scope.ready ? warningCount : '—'}
              </span>
              <span className="kpi-sub">死网 / 退耦 / ATE 端口隐患</span>
            </div>
          </div>

          <div className={`callout ${needsReview ? 'callout-amber' : 'callout-accent'} stack-sm`} role="status">
            <strong>
              {!scope.ready ? '未检查 · 没有可解析的电气连接'
                : `${needsReview ? '检查范围受限' : '已检查可识别的连接'} · ${findings.length ? `发现 ${findings.length} 项需复核` : '在已检查范围内未发现异常'}`}
            </strong>
            {scope.limitations.map((note) => <div key={note}>{note}</div>)}
            {scope.ready && (
              <div>只对可识别的器件和参数执行适用规则。未覆盖的连接、额定值和实际封装仍需按手册复核。</div>
            )}
          </div>

          <details className="card stack-sm" open data-testid="rule-status-matrix">
            <summary
              className="flex-between flex-wrap"
              style={{ cursor: 'pointer', gap: '8px', listStyle: 'none' }}
            >
              <strong style={{ fontSize: '14px' }}>14 类规则逐项检查状态（R01–R14）</strong>
              <span className="flex-row flex-wrap" style={{ gap: '6px', fontSize: '12px' }}>
                <span className="badge badge-green">已检查 {ruleSummary.checked}</span>
                <span className="badge badge-red">发现异常 {ruleSummary.flagged}</span>
                <span className="badge badge-amber">未检查 {ruleSummary.notChecked}</span>
                <span className="badge">不适用 {ruleSummary.notApplicable}</span>
              </span>
            </summary>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
                gap: '8px',
                marginTop: '6px',
              }}
            >
              {ruleStatuses.map((rule) => {
                const meta =
                  rule.status === 'flagged' && rule.criticalCount === 0
                    ? { text: '需复核', badge: 'badge-amber' }
                    : RULE_STATUS_META[rule.status];
                return (
                  <div
                    key={rule.code}
                    data-rule-code={rule.code}
                    data-rule-status={rule.status}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '4px',
                      padding: '8px 10px',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--border)',
                      background: 'var(--surface-2)',
                    }}
                  >
                    <div className="flex-between" style={{ gap: '6px' }}>
                      <span style={{ fontSize: '12.5px', fontWeight: 600 }}>
                        <span className="mono">{rule.code}</span> · {rule.label}
                      </span>
                      <span className={`badge ${meta.badge}`} style={{ flexShrink: 0 }}>
                        {meta.text}
                      </span>
                    </div>
                    <span className="text-muted" style={{ fontSize: '11.5px' }}>
                      {rule.note}
                    </span>
                  </div>
                );
              })}
            </div>
          </details>
          {scope.ready && findings.length > 0 && (
            <div className="stack-md">
              {findings.map((f, idx) => (
                <article
                  key={`${f.ruleId}-${f.target}-${idx}`}
                  className="card stack-sm"
                  style={{
                    borderColor:
                      f.severity === 'CRITICAL'
                        ? 'rgba(239, 68, 68, 0.5)'
                        : 'rgba(245, 158, 11, 0.45)',
                  }}
                >
                  <div className="flex-between flex-wrap" style={{ gap: '8px' }}>
                    <div className="flex-row flex-wrap" style={{ gap: '6px' }}>
                      <span
                        className={`badge ${f.severity === 'CRITICAL' ? 'badge-red' : 'badge-amber'}`}
                      >
                        {f.severity === 'CRITICAL' ? 'CRITICAL 致命' : 'WARNING 警告'}
                      </span>
                      <span className="badge mono">{f.ruleId}</span>
                      <span className="badge badge-accent">{f.sourceTag}</span>
                      <span className="inline-code">定位：{f.target}</span>
                    </div>

                    {onAskTutor && (
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() =>
                          onAskTutor(
                            `网表自动审图器检出了 [${f.ruleId}]「${f.title}」（对象：${f.target}，详情：${f.detail}）。请结合真实电路节点电压讲清楚为什么这样画会出事，以及在 OrCAD 原理图里具体怎么改对？`
                          )
                        }
                      >
                        <MessageCircleQuestion size={13} />
                        <span>问 AI 原理与改图细节</span>
                      </button>
                    )}
                  </div>

                  <div style={{ fontWeight: 700, fontSize: '15px' }}>{f.title}</div>
                  <div style={{ fontSize: '13.5px', lineHeight: 1.65 }}>{f.detail}</div>
                  <div className="callout callout-green" style={{ fontSize: '13px' }}>
                    <strong className="text-green">改图修复步骤：</strong>
                    <span>{f.fix}</span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          TAB 2 (New): Rev A vs Rev B Revision Netlist Diff (KiBot CI Idea)
          ===================================================================== */}
      {tab === 'diff' && (
        <div className="stack-md">
          <div className="callout callout-accent">
            <strong className="text-accent">改版防误伤门禁（借鉴 KiBot 硬件 CI Diff）：</strong>
            <span>
              原理图改版最怕“改 A 功能时手抖改错了 B 电源的阻值或碰断了老网络”。分别拖入改版前（Rev A）与改版后（Rev B）的 <span className="inline-code">pst*.dat</span> 三件套，0.1 秒列出全部器件与网络连接变更！
            </span>
          </div>

          <div className="grid-2">
            <div className="card stack-sm">
              <div className="flex-between flex-wrap" style={{ gap: '8px' }}>
                <strong style={{ fontSize: '14px' }}>改版前 · Rev A</strong>
                <label className="btn btn-sm btn-primary" style={{ cursor: 'pointer' }}>
                  <FolderOpen size={13} />
                  <span>选入 Rev A 网表</span>
                  <input
                    type="file"
                    multiple
                    accept=".dat,.txt"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      void loadRevFiles('A', e.target.files);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
              <span className="text-muted" style={{ fontSize: '12px' }}>
                {revALabel}
              </span>
            </div>

            <div className="card stack-sm">
              <div className="flex-between flex-wrap" style={{ gap: '8px' }}>
                <strong style={{ fontSize: '14px' }}>改版后 · Rev B</strong>
                <label className="btn btn-sm btn-primary" style={{ cursor: 'pointer' }}>
                  <FolderOpen size={13} />
                  <span>选入 Rev B 网表</span>
                  <input
                    type="file"
                    multiple
                    accept=".dat,.txt"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      void loadRevFiles('B', e.target.files);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
              <span className="text-muted" style={{ fontSize: '12px' }}>
                {revBLabel}
              </span>
            </div>
          </div>

          {!netlistDiff ? (
            <div className="callout callout-amber" role="status">
              未对比 · 请为两个版本分别导入可解析的 pstxnet.dat，本地网表不会与教学样例混合比较。
            </div>
          ) : (
          <>
          <div className="grid-4">
            <div className="kpi-card">
              <span className="kpi-label">新增器件</span>
              <span className="kpi-value text-green">+{netlistDiff.addedParts.length}</span>
              <span className="kpi-sub">Rev B 新放位号</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">删除器件</span>
              <span className="kpi-value text-red">-{netlistDiff.removedParts.length}</span>
              <span className="kpi-sub">Rev B 移除位号</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">改值 / 换封装器件</span>
              <span className="kpi-value text-amber">{netlistDiff.changedParts.length}</span>
              <span className="kpi-sub">重点核对防手抖</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">连接变动网络</span>
              <span className="kpi-value text-accent">
                {netlistDiff.changedNets.length + netlistDiff.addedNets.length + netlistDiff.removedNets.length}
              </span>
              <span className="kpi-sub">增/删/引脚改动网</span>
            </div>
          </div>

          <div className="grid-2">
            <div className="card stack-sm">
              <h3 className="card-title">器件清单变更（BOM Diff）</h3>
              {netlistDiff.addedParts.length > 0 && (
                <div className="callout callout-green" style={{ fontSize: '12.5px' }}>
                  <strong className="text-green">新增位号：</strong>
                  <span className="mono">{netlistDiff.addedParts.join(', ')}</span>
                </div>
              )}
              {netlistDiff.removedParts.length > 0 && (
                <div className="callout callout-red" style={{ fontSize: '12.5px' }}>
                  <strong className="text-red">移除位号：</strong>
                  <span className="mono">{netlistDiff.removedParts.join(', ')}</span>
                </div>
              )}
              {netlistDiff.changedParts.length > 0 && (
                <div className="stack-sm">
                  {netlistDiff.changedParts.map((cp) => (
                    <div key={cp.refdes} className="callout callout-amber" style={{ fontSize: '12.5px' }}>
                      <strong className="mono">{cp.refdes}</strong>：{cp.oldValue} ({cp.oldFootprint}) →{' '}
                      <strong className="text-amber">
                        {cp.newValue} ({cp.newFootprint})
                      </strong>
                    </div>
                  ))}
                </div>
              )}
              {netlistDiff.addedParts.length === 0 &&
                netlistDiff.removedParts.length === 0 &&
                netlistDiff.changedParts.length === 0 && (
                  <div className="text-muted" style={{ fontSize: '13px' }}>
                    两版器件清单完全一致，无增删改。
                  </div>
                )}
            </div>

            <div className="card stack-sm">
              <h3 className="card-title">电气网络变更（Netlist Diff）</h3>
              {netlistDiff.addedNets.length > 0 && (
                <div className="callout callout-green" style={{ fontSize: '12.5px' }}>
                  <strong className="text-green">新增网络：</strong>
                  <span className="mono">{netlistDiff.addedNets.join(', ')}</span>
                </div>
              )}
              {netlistDiff.removedNets.length > 0 && (
                <div className="callout callout-red" style={{ fontSize: '12.5px' }}>
                  <strong className="text-red">删除网络：</strong>
                  <span className="mono">{netlistDiff.removedNets.join(', ')}</span>
                </div>
              )}
              {netlistDiff.changedNets.length > 0 && (
                <div className="stack-sm" style={{ maxHeight: '260px', overflowY: 'auto' }}>
                  {netlistDiff.changedNets.map((cn) => (
                    <div key={cn.net} className="card-elevated" style={{ fontSize: '12px', padding: '8px 10px' }}>
                      <div className="mono" style={{ fontWeight: 700, color: 'var(--accent)' }}>
                        {cn.net}
                      </div>
                      {cn.addedPins.length > 0 && (
                        <div className="text-green mono">+ 接入：{cn.addedPins.join(', ')}</div>
                      )}
                      {cn.removedPins.length > 0 && (
                        <div className="text-red mono">- 断开：{cn.removedPins.join(', ')}</div>
                      )}
                    </div>
                  ))}
                </div>
              )}
              {netlistDiff.addedNets.length === 0 &&
                netlistDiff.removedNets.length === 0 &&
                netlistDiff.changedNets.length === 0 && (
                  <div className="text-muted" style={{ fontSize: '13px' }}>
                    两版网络连接拓扑完全一致。
                  </div>
                )}
            </div>
          </div>
          </>
          )}
        </div>
      )}

      {/* =====================================================================
          TAB 3: atopile-Style Declarative E96 Feedback Divider Solver
          ===================================================================== */}
      {tab === 'solver' && (
        <div className="stack-md">
          <div className="callout callout-accent">
            <strong className="text-accent">自动化选阻思路（借鉴 atopile 约束求解）：</strong>
            <span>
              不再手工凑阻值——直接给定<strong>目标输出电压</strong>、<strong>芯片 FB 基准电压</strong>与<strong>允许的静态分压电流窗口</strong>，求解器自动遍历全系列 E96 (1%) 标准电阻库，筛出精度最高且满足功耗与抗噪约束的真实阻值组合。
            </span>
          </div>

          <div className="card stack-md">
            <div className="flex-row flex-wrap" style={{ gap: '6px' }}>
              <span className="text-muted" style={{ fontSize: '12px' }}>
                常用芯片一键带入：
              </span>
              {[
                { label: 'TPS54302 → 3.3V (Vref=0.596V)', vo: 3.3, vr: 0.596 },
                { label: 'TPS54302 → 5.0V (Vref=0.596V)', vo: 5.0, vr: 0.596 },
                { label: 'MP2315 / 通用 Buck → 3.3V (Vref=0.8V)', vo: 3.3, vr: 0.8 },
                { label: '通用 Buck → 12.0V (Vref=0.8V)', vo: 12.0, vr: 0.8 },
                { label: 'TPS73101 防倒灌 LDO → 3.3V (Vref=1.20V)', vo: 3.3, vr: 1.2 },
                { label: 'LM317 / 1117-ADJ → 5.0V (Vref=1.25V)', vo: 5.0, vr: 1.25 },
              ].map((p) => (
                <button
                  key={p.label}
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    setVTarget(p.vo);
                    setVRef(p.vr);
                  }}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="grid-4">
              <label className="field">
                <span className="field-label">目标输出电压 Vout (V)</span>
                <input
                  type="number"
                  step="0.05"
                  className="input mono"
                  value={vTarget}
                  onChange={(e) => setVTarget(parseFloat(e.target.value) || 0)}
                />
              </label>
              <label className="field">
                <span className="field-label">芯片反馈基准 V_FB (V)</span>
                <input
                  type="number"
                  step="0.001"
                  className="input mono"
                  value={vRef}
                  onChange={(e) => setVRef(parseFloat(e.target.value) || 0)}
                />
              </label>
              <label className="field">
                <span className="field-label">最小分压电流 I_min (μA)</span>
                <input
                  type="number"
                  step="5"
                  className="input mono"
                  value={iMinUa}
                  onChange={(e) => setIMinUa(parseFloat(e.target.value) || 0)}
                />
              </label>
              <label className="field">
                <span className="field-label">最大分压电流 I_max (μA)</span>
                <input
                  type="number"
                  step="10"
                  className="input mono"
                  value={iMaxUa}
                  onChange={(e) => setIMaxUa(parseFloat(e.target.value) || 0)}
                />
              </label>
            </div>

            {dividerCandidates.length === 0 ? (
              <div className="callout callout-amber">
                当前约束窗口内无匹配的 E96 组合（请确认 Vout &gt; V_FB，并适当放宽最小/最大分压电流范围，例如 20μA ~ 600μA）。
              </div>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>推荐排序</th>
                      <th>上分压 R_top (接 Vout)</th>
                      <th>下分压 R_bot (接 GND)</th>
                      <th>实算输出电压</th>
                      <th>理论偏差</th>
                      <th>分压支路电流</th>
                      <th>R_top 功耗</th>
                      <th>复制注释</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dividerCandidates.map((c, i) => {
                      const note = `VOUT=${c.vOutActual}V (VFB=${vRef}V, R_TOP=${c.rTopLabel} 1%, R_BOT=${c.rBotLabel} 1%)`;
                      const key = `div-${i}`;
                      return (
                        <tr key={`${c.rTopOhms}-${c.rBotOhms}`}>
                          <td>
                            <span className={`badge ${i === 0 ? 'badge-green' : ''}`}>
                              {i === 0 ? '★ 最优解' : `候选 #${i + 1}`}
                            </span>
                          </td>
                          <td className="mono" style={{ fontWeight: 700, color: 'var(--accent)' }}>
                            {c.rTopLabel} (1%)
                          </td>
                          <td className="mono" style={{ fontWeight: 700, color: 'var(--green)' }}>
                            {c.rBotLabel} (1%)
                          </td>
                          <td className="mono">{c.vOutActual.toFixed(4)} V</td>
                          <td className="mono">
                            {c.errorPct > 0 ? '+' : ''}
                            {c.errorPct.toFixed(3)}%
                          </td>
                          <td className="mono">{c.dividerCurrentUa} μA</td>
                          <td className="mono">{c.rTopPowerMw} mW</td>
                          <td>
                            <button
                              type="button"
                              className={`btn btn-sm ${copiedId === key ? 'btn-success' : ''}`}
                              onClick={() => void copyText(key, note)}
                            >
                              {copiedId === key ? <Check size={12} /> : <Copy size={12} />}
                              <span>{copiedId === key ? '已复制' : '复制原理图标注'}</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 3: OrCAD Tcl, Allegro SKILL & L4 ATE SCPI Batch Script Generator
          ===================================================================== */}
      {tab === 'scripts' && (
        <div className="stack-md">
          <div className="grid-2">
            {/* OrCAD Tcl Generator */}
            <div className="card stack-md">
              <div className="flex-between flex-wrap">
                <div className="stack-sm" style={{ gap: '2px' }}>
                  <h2 className="card-title">
                    <Sparkles size={16} className="text-accent" />
                    <span>OrCAD Capture Tcl 封装清洗与属性审查脚本</span>
                  </h2>
                  <span className="text-muted" style={{ fontSize: '12px' }}>
                    遍历原理图页，检查封装名与器件属性。勾选自动修复后会修改当前工程，建议先备份。
                  </span>
                </div>
              </div>

              <label className="field">
                <span className="field-label">必填 BOM 属性检查列（逗号分隔）</span>
                <input
                  type="text"
                  className="input mono"
                  value={requiredPropsInput}
                  onChange={(e) => setRequiredPropsInput(e.target.value)}
                  placeholder="MPN, Voltage, Tolerance"
                />
              </label>

              <label className="checklist-item" style={{ padding: '8px 12px' }}>
                <input
                  type="checkbox"
                  checked={trimFpSpaces}
                  onChange={(e) => setTrimFpSpaces(e.target.checked)}
                />
                <span style={{ fontSize: '13px' }}>
                  自动原地修复（Trim）器件 PCB Footprint 属性中的首尾多余空格
                </span>
              </label>

              <div className="flex-row flex-wrap" style={{ gap: '8px' }}>
                <button
                  type="button"
                  className={`btn btn-sm ${copiedId === 'tcl' ? 'btn-success' : 'btn-primary'}`}
                  onClick={() => void copyText('tcl', tclScript)}
                >
                  {copiedId === 'tcl' ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copiedId === 'tcl' ? '已复制 Tcl 脚本' : '复制 Tcl 脚本'}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => downloadScript('orcad_batch_audit.tcl', tclScript)}
                >
                  <Download size={14} />
                  <span>下载 orcad_batch_audit.tcl</span>
                </button>
              </div>

              <pre className="code-block" style={{ maxHeight: '340px', overflowY: 'auto' }}>
                {tclScript}
              </pre>
            </div>

            {/* Allegro SKILL Generator */}
            <div className="card stack-md">
              <div className="stack-sm" style={{ gap: '2px' }}>
                <h2 className="card-title">
                  <Terminal size={16} className="text-green" />
                  <span>Allegro SKILL 投板前“四零门禁”与电源高亮脚本</span>
                </h2>
                <span className="text-muted" style={{ fontSize: '12px' }}>
                  注册自定义命令一键弹窗核验 Unplaced / Unrouted / DRC / 过期动态铜皮，并一键高亮主干电源轨
                </span>
              </div>

              <label className="field">
                <span className="field-label">自定义四零终检命令名</span>
                <input
                  type="text"
                  className="input mono"
                  value={skillCmdName}
                  onChange={(e) => setSkillCmdName(e.target.value)}
                  placeholder="prefab_check"
                />
              </label>

              <label className="field">
                <span className="field-label">一键高亮主干电源网络名（逗号分隔）</span>
                <input
                  type="text"
                  className="input mono"
                  value={powerNetsInput}
                  onChange={(e) => setPowerNetsInput(e.target.value)}
                  placeholder="+24V, +12V, +5V, +3V3, +1V8"
                />
              </label>

              <div className="flex-row flex-wrap" style={{ gap: '8px' }}>
                <button
                  type="button"
                  className={`btn btn-sm ${copiedId === 'skill' ? 'btn-success' : 'btn-primary'}`}
                  onClick={() => void copyText('skill', skillScript)}
                >
                  {copiedId === 'skill' ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copiedId === 'skill' ? '已复制 SKILL 脚本' : '复制 SKILL 脚本'}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => downloadScript('allegro_prefab_check.il', skillScript)}
                >
                  <Download size={14} />
                  <span>下载 allegro_prefab_check.il</span>
                </button>
              </div>

              <pre className="code-block" style={{ maxHeight: '340px', overflowY: 'auto' }}>
                {skillScript}
              </pre>
            </div>
          </div>

          {/* ATE script generator. Command-line runs never access connected devices. */}
          <div className="card stack-md" data-testid="ate-generator">
            <div className="flex-between flex-wrap" style={{ gap: '10px' }}>
              <div className="stack-sm" style={{ gap: '2px' }}>
                <h2 className="card-title">
                  <ShieldAlert size={16} className="text-amber" />
                  <span>ATE 上电模拟实验 · Python 与 SCPI</span>
                  <span className="badge badge-accent">离线模拟</span>
                </h2>
                <span className="text-muted" style={{ fontSize: '12px' }}>
                  直接运行只使用模拟读数，无需驱动。练习判断输入异常、电源轨偏差和串口标志，缺测会单独标记。
                </span>
              </div>
              <div className="flex-row flex-wrap" style={{ gap: '8px' }}>
                <button
                  type="button"
                  className={`btn btn-sm ${ateCopied ? 'btn-success' : 'btn-primary'}`}
                  disabled={!atePreview.script}
                  onClick={() => void copyText(atePreview.script, atePreview.script)}
                >
                  {ateCopied ? <Check size={14} /> : <Copy size={14} />}
                  <span>{ateCopied ? '已复制 Python 脚本' : '复制 Python 脚本'}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={!atePreview.script}
                  onClick={() => downloadScript('ate_bringup_test.py', atePreview.script)}
                >
                  <Download size={14} />
                  <span>下载 ate_bringup_test.py</span>
                </button>
              </div>
            </div>

            <div className="callout callout-amber">
              练习参数只用于模拟。脚本不会自动连接仪器，也不会验证实板的 I2C 或 SPI 通信。
              若要接入真实台架，需另行核对板卡额定值、仪器命令与硬件保护，并提供测量适配器。
            </div>

            <div className="grid-4">
              <label className="field">
                <span className="field-label">被测板型号</span>
                <input
                  type="text"
                  className="input mono"
                  value={ateBoardModel}
                  onChange={(e) => setAteBoardModel(e.target.value)}
                />
              </label>
              <label className="field">
                <span className="field-label">输入电压 (V)</span>
                <input
                  type="text"
                  inputMode="decimal"
                  className="input mono"
                  value={ateVinVolts}
                  onChange={(e) => setAteVinVolts(e.target.value)}
                  placeholder="0.001–30 V"
                />
                <span className="text-muted" style={{ fontSize: '12px' }}>0.001–30 V，最多 3 位小数</span>
              </label>
              <label className="field">
                <span className="field-label">限流值 (mA)</span>
                <input
                  type="text"
                  inputMode="numeric"
                  className="input mono"
                  value={ateCurrentLimitMa}
                  onChange={(e) => setAteCurrentLimitMa(e.target.value)}
                  placeholder="1–3000 mA"
                />
                <span className="text-muted" style={{ fontSize: '12px' }}>1–3000 mA，整数</span>
              </label>
              <label className="field">
                <span className="field-label">Bring-up 串口号</span>
                <input
                  type="text"
                  className="input mono"
                  value={ateComPort}
                  onChange={(e) => setAteComPort(e.target.value)}
                />
              </label>
            </div>

            <label className="field">
              <span className="field-label">电源树目标电压清单（格式：网名=标称电压，逗号分隔）</span>
              <input
                type="text"
                className="input mono"
                value={ateRailsCsv}
                onChange={(e) => setAteRailsCsv(e.target.value)}
              />
            </label>

            {atePreview.error ? (
              <div className="callout callout-red" role="alert">
                {atePreview.error} 修正后才能生成、复制或下载脚本。
              </div>
            ) : (
              <>
                <div className="callout callout-accent stack-sm">
                  <strong>模拟设定 · CH1 输入 {ateVinVolts.trim()} V，限流 {ateCurrentLimitMa.trim()} mA</strong>
                  <span>下载后用 Python 3 运行以下命令。第一条模拟正常读数，第二条模拟首条电源轨低于标称值 10%，观察 ±3% 判定和关断指令。</span>
                  <code style={{ overflowWrap: 'anywhere' }}>python ate_bringup_test.py</code>
                  <code style={{ overflowWrap: 'anywhere' }}>python ate_bringup_test.py --case low-rail</code>
                </div>
                <pre className="code-block" style={{ maxHeight: '340px', overflowY: 'auto' }}>
                  {atePreview.script}
                </pre>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
