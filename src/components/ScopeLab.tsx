import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Activity, CheckCircle2, Download, FileSpreadsheet, Upload } from 'lucide-react';
import { validBoard, type ProductSpec } from '../data/productSpec';
import {
  SCOPE_LIMITS,
  ScopeObservationError,
  analyzeScope,
  makeScopeCsv,
  parseScopeCsv,
  readScopeFile,
  type ScopeIssue,
  type ScopeResult,
  type ScopeSelection,
  type ScopeTable,
  type TimeUnit,
  type VoltageUnit,
} from '../data/scopeCsv';
import {
  completeCapture,
  completeScopeNotes,
  pendingScope,
  saveScopeRecord,
  scopeCaptureText,
  scopeComparison,
  scopeDiff,
  scopeHistory,
  scopeIssues,
  scopeStatus,
  scopeVerdict,
  type ScopeCapture,
  type ScopeRecord,
} from '../data/scopeRecord';
import { downloadRecord, fmt } from '../data/studio';

const captureFields = [
  ['probe', '探头与接地方式', '10× 探头 + 短地弹簧'],
  ['channel', '通道与耦合限宽', 'CH1 · DC 耦合 · 20 MHz 限宽'],
  ['scale', '垂直 / 时基档位', '1 V/div · 200 µs/div'],
  ['rate', '采样率 / 存储深度', '50 MSa/s · 200 kpts'],
] as const;
const blankCapture: ScopeCapture = { probe: '', channel: '', scale: '', rate: '' };

const ISSUE_HINTS: Record<ScopeIssue, string> = {
  offset: '起跳前基线偏移超 ±2%：核对示波器通道零点、探头接地回路压降或外部信号源零位残压。',
  gain: '稳态终值越界（超 ±2% 或超出 2.90–3.10 V）：核对 R1/R2 阻值、15 V 输入端压降、TVS 漏电或 R2 虚焊。',
  slow: '上升时间偏长时，先验证分压支路电流。15 V 下若 R1、R2 同时翻倍，电流会减半；仅 C1 翻倍则直流值不变。再核对探头输入电容和错料。',
  fast: '上升时间 t10–t90 快于理论 −20%：排查 C1 虚焊/开路、误贴小容值，或 X5R/Y5V 电容在直流偏压下容值大幅衰减。',
  overshoot: '先用短地弹簧排除探头地线造成的振铃，再比较 TP_VIN、TP_SENSE 和运放输出。仅缓冲级之后出现振铃时，检查 R_ISO 与 C_ADC 负载。',
  settle: '2% 建立时间超 5·τ：核对时间常数异常增大或尾部振铃阻尼不足，避免在未建立前触发 ADC 采样。',
};

function ObservationPlot({ failure }: { failure: ScopeObservationError }) {
  const { points, highlight } = failure;
  const start = points[0][0], end = points[points.length - 1][0];
  const volts = [...points, ...highlight].map(p => p[1]);
  const low = Math.min(0, ...volts), high = Math.max(...volts);
  const x = (t: number) => 65 + 470 * (t - start) / (end - start);
  const y = (v: number) => 152 - 132 * (v - low) / (high - low);
  return (
    <figure className="st-wave-scope">
      <figcaption>原始采样点预览（长记录抽点显示） · 红圈标出需复核的位置</figcaption>
      <svg viewBox="0 0 550 190" role="img" aria-label="不能判定的波形采样点"
        style={{ width: '100%', display: 'block', background: '#0b1420', borderRadius: 8 }}>
        <rect x="65" y="20" width="470" height="132" fill="none" stroke="#475569" />
        <g fontSize="13" fill="#cbd5e1">
          <text x="58" y="24" textAnchor="end">{fmt(high, 2)} V</text>
          <text x="58" y="156" textAnchor="end">{fmt(low, 2)} V</text>
          <text x="65" y="178">{fmt(start, 2)} µs</text>
          <text x="535" y="178" textAnchor="end">{fmt(end, 2)} µs</text>
        </g>
        {points.map(([t, v]) => <circle key={t} cx={x(t)} cy={y(v)} r="2" fill="#38bdf8" />)}
        {highlight.map(([t, v]) => <circle key={t} cx={x(t)} cy={y(v)} r="6" fill="none" stroke="#ff8c8c" strokeWidth="3" />)}
      </svg>
      <small>{highlight.map(([t, v]) => `${fmt(t, 2)} µs 时为 ${fmt(v, 3)} V`).join('　→　')}</small>
    </figure>
  );
}

function ScopeWavePlot({ result, spec }: { result: ScopeResult; spec: ProductSpec }) {
  const W = 640;
  const H = 256;
  const padL = 56;
  const padR = 20;
  const padT = 30;
  const padB = 36;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const tMin = result.points[0]?.[0] ?? 0;
  const tMax = result.points[result.points.length - 1]?.[0] ?? 1;
  const tSpan = Math.max(1e-6, tMax - tMin);

  const allY = [
    0,
    spec.finalV * 1.15,
    SCOPE_LIMITS.maxFinalV + 0.25,
    result.peakV * 1.08,
    result.baselineV - 0.1,
  ];
  const yMin = Math.min(-0.2, ...allY);
  const yMax = Math.max(3.6, ...allY);
  const ySpan = Math.max(0.5, yMax - yMin);

  const sx = (t: number) => padL + ((t - tMin) / tSpan) * plotW;
  const sy = (v: number) => padT + (1 - (v - yMin) / ySpan) * plotH;

  const poly = (pts: [number, number][]) =>
    pts.map(([t, v]) => `${sx(t).toFixed(1)},${sy(v).toFixed(1)}`).join(' ');

  const yTicks = [0, 1, 2, 3, Math.ceil(yMax * 2) / 2].filter(v => v >= yMin && v <= yMax);
  const xTicks = [0, 0.25, 0.5, 0.75, 1].map(f => {
    const tAbs = tMin + f * tSpan;
    return { x: sx(tAbs), label: `${fmt(tAbs - result.t0Us, 0)} µs` };
  });

  const x10 = sx(result.t10Us);
  const x90 = sx(result.t90Us);
  const yWinLow = sy(SCOPE_LIMITS.minFinalV);
  const yWinHigh = sy(SCOPE_LIMITS.maxFinalV);

  return (
    <figure className="st-wave-scope">
      <figcaption className="flex-between flex-wrap" style={{ fontSize: '12.5px', color: 'var(--muted)', marginBottom: '6px', gap: '8px' }}>
        <span>TP_SENSE 导入波形与理论一阶 RC 模型（横轴以起跳时刻 t0 为 0 µs）</span>
        <span className="mono">采样点：{result.count.toLocaleString()} pts</span>
      </figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label="示波器阶跃实测波形与理论一阶 RC 模型对照图"
        style={{ width: '100%', height: 'auto', display: 'block', background: '#0b1420', borderRadius: '8px' }}
      >
        {/* Legend */}
        <g fontSize="11.5" fill="#cbd5e1">
          <line x1="56" y1="15" x2="76" y2="15" stroke="#38bdf8" strokeWidth="2.4" />
          <text x="82" y="19">导入 CSV</text>
          <line x1="154" y1="15" x2="174" y2="15" stroke="#f59e0b" strokeWidth="2" strokeDasharray="5 3" />
          <text x="180" y="19">理论 RC（τ={fmt(spec.tauUs, 1)} µs）</text>
          <line x1="336" y1="15" x2="356" y2="15" stroke="#f87171" strokeWidth="1.2" strokeDasharray="3 3" />
          <text x="362" y="19">2.90–3.10 V 窗</text>
          <line x1="472" y1="15" x2="492" y2="15" stroke="#34d399" strokeWidth="1.4" strokeDasharray="2 3" />
          <text x="498" y="19">t10 / t90 边沿</text>
        </g>

        {/* Tolerance band */}
        <rect
          x={padL}
          y={yWinHigh}
          width={plotW}
          height={Math.max(1, yWinLow - yWinHigh)}
          fill="rgba(248, 113, 113, 0.08)"
        />
        <line x1={padL} y1={yWinHigh} x2={W - padR} y2={yWinHigh} stroke="#f87171" strokeWidth="1" strokeDasharray="3 3" />
        <line x1={padL} y1={yWinLow} x2={W - padR} y2={yWinLow} stroke="#f87171" strokeWidth="1" strokeDasharray="3 3" />

        {/* Horizontal grid & Y labels */}
        {yTicks.map(v => {
          const y = sy(v);
          return (
            <g key={v}>
              <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="#1e293b" strokeWidth="1" />
              <text x={padL - 8} y={y + 4} textAnchor="end" fill="#94a3b8" fontSize="11">
                {v.toFixed(1)}V
              </text>
            </g>
          );
        })}

        {/* Vertical grid & X labels */}
        {xTicks.map((tk, idx) => (
          <g key={idx}>
            <line x1={tk.x} y1={padT} x2={tk.x} y2={H - padB} stroke="#1e293b" strokeWidth="1" />
            <text
              x={tk.x}
              y={H - 12}
              textAnchor={idx === 0 ? 'start' : idx === xTicks.length - 1 ? 'end' : 'middle'}
              fill="#94a3b8"
              fontSize="11"
            >
              {tk.label}
            </text>
          </g>
        ))}

        {/* t10 and t90 vertical markers */}
        <line x1={x10} y1={padT} x2={x10} y2={H - padB} stroke="#34d399" strokeWidth="1.2" strokeDasharray="2 3" />
        <line x1={x90} y1={padT} x2={x90} y2={H - padB} stroke="#34d399" strokeWidth="1.2" strokeDasharray="2 3" />

        {/* Plot border */}
        <rect x={padL} y={padT} width={plotW} height={plotH} fill="none" stroke="#334155" strokeWidth="1.2" />

        {/* Theoretical RC model */}
        <polyline points={poly(result.model)} fill="none" stroke="#f59e0b" strokeWidth="2" strokeDasharray="5 3" />

        {/* Measured CSV trace */}
        <polyline points={poly(result.points)} fill="none" stroke="#38bdf8" strokeWidth="2.2" />
      </svg>
    </figure>
  );
}

function RecordTrack({
  title,
  badge,
  rows,
  spec,
}: {
  title: string;
  badge: string;
  rows: ScopeRecord[];
  spec: ProductSpec;
}) {
  if (!rows.length) return null;
  const latest = rows[0];
  const prev = rows[1];
  return (
    <div className="st-block stack-sm">
      <div className="st-bar">
        <strong>{title}</strong>
        <span className="badge badge-accent">{badge} · {rows.length} 条</span>
      </div>
      {prev && (
        <div className="callout callout-green" style={{ fontSize: '13px' }}>
          <strong>整改前后复测对照：</strong>
          {scopeComparison(latest, prev)}
        </div>
      )}
      <div className="st-table">
        <table>
          <thead>
            <tr>
              <th>序号</th>
              <th>板卡 / 参数</th>
              <th>终值 (V)</th>
              <th>上升 t10–t90 (µs)</th>
              <th>过冲 (%)</th>
              <th>建立 (µs)</th>
              <th>结论</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, idx) => (
              <tr key={r.date + idx}>
                <td>{idx === 0 ? '最新' : '上次'}</td>
                <td className="mono" style={{ fontSize: '12px' }}>{r.board}</td>
                <td className="mono">{fmt(r.finalV, 3)}</td>
                <td className="mono">{fmt(r.riseUs, 2)}</td>
                <td className="mono">{fmt(r.overshootPct, 2)}</td>
                <td className="mono">{fmt(r.settleUs, 2)}</td>
                <td><strong>{scopeVerdict(r, spec)}</strong></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div style={{ fontSize: '13px' }}>
        {rows.map((r, i) => (
          <details key={r.date + i}>
            <summary>{i ? '上次' : '最新'}采集设置 · {new Date(r.date).toLocaleString('zh-CN')}</summary>
            <p>{scopeCaptureText(r)}</p>
          </details>
        ))}
        <div><b>最新诊断：</b>{latest.diagnosis}</div>
        <div><b>复测动作：</b>{latest.retest}</div>
      </div>
    </div>
  );
}

export function ScopeLab({
  spec,
  boardInput,
  onBoardChange,
  answers,
  save,
  goDesign,
  goProduct,
  goReview,
  preview,
}: {
  spec: ProductSpec;
  boardInput: string;
  onBoardChange: (value: string) => void;
  answers: string[];
  save: (next: string[]) => void;
  goDesign: () => void;
  goProduct: () => void;
  goReview: () => void;
  preview: (prompt: string) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const readId = useRef(0);
  const [fileLabel, setFileLabel] = useState('');
  const [table, setTable] = useState<ScopeTable | null>(null);
  const [selection, setSelection] = useState<ScopeSelection>({});
  const [loadError, setLoadError] = useState('');
  const [declaredBench, setDeclaredBench] = useState(false);

  const [capture, setCapture] = useState<ScopeCapture>(blankCapture);

  const [diagnosis, setDiagnosis] = useState('');
  const [retest, setRetest] = useState('');
  const [saveMsg, setSaveMsg] = useState('');

  const status = scopeStatus(answers, spec);
  const history = scopeHistory(answers);
  const latest = history.declared[0];
  const sameBoard = latest?.key === spec.key;
  const hasSettings = completeCapture(capture);

  const clearPreview = useCallback(() => {
    readId.current++;
    setTable(null);
    setFileLabel('');
    setLoadError('');
    setSaveMsg('');
    setDeclaredBench(false);
    setDiagnosis('');
    setRetest('');
  }, []);

  // Reset stale previews even if the board changes outside this form.
  useEffect(() => {
    clearPreview();
    return () => { readId.current++; };
  }, [boardInput, spec.key, clearPreview]);
  const savedCapture = sameBoard && completeCapture(latest?.capture) ? latest.capture : undefined;
  const { probe, channel, scale, rate } = savedCapture ?? blankCapture;
  useEffect(() => {
    setCapture({ probe, channel, scale, rate });
  }, [boardInput, spec.key, probe, channel, scale, rate]);

  const startRetest = () => {
    const pending = pendingScope(answers, spec);
    if (pending !== answers) save(pending);
  };

  const reviseSelection = (change: ScopeSelection) => {
    setDeclaredBench(false);
    setSaveMsg('');
    setSelection(prev => ({ ...prev, ...change }));
  };

  const analysis = useMemo(() => {
    if (!table) return { result: null as ScopeResult | null, error: '' };
    try {
      return { result: analyzeScope(table, spec, selection), error: '' };
    } catch (err) {
      return { result: null, error: err instanceof Error ? err.message : '波形解析失败。',
        observation: err instanceof ScopeObservationError ? err : undefined };
    }
  }, [table, spec, selection]);

  const loadSample = (mode: 'normal' | 'fault') => {
    clearPreview();
    const csv = makeScopeCsv(spec, mode);
    const parsed = parseScopeCsv(csv);
    setTable(parsed);
    setSelection(parsed.defaults);
    setFileLabel(mode === 'normal' ? '内置教学样例 · 正常阶跃（合成数据）' : '内置教学样例 · 慢上升 2×τ 故障（合成数据）');
  };

  const handleFile = async (file?: File) => {
    if (!file) return;
    clearPreview();
    const request = readId.current;
    try {
      const parsed = await readScopeFile(file);
      if (request !== readId.current) return;
      setTable(parsed);
      setSelection(parsed.defaults);
      setFileLabel(parsed.sample ? `${file.name}（识别到教学合成标签）` : file.name);
    } catch (err) {
      if (request !== readId.current) return;
      setLoadError(err instanceof Error ? err.message : '读取 CSV 失败。');
    }
  };

  const downloadSampleCsv = () => {
    const csv = makeScopeCsv(spec, 'normal');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'TP_SENSE-step-template.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const effectiveSource: 'declared' | 'sample' =
    table && !table.sample && declaredBench && spec.ready ? 'declared' : 'sample';
  const notesReady = completeScopeNotes(diagnosis, retest);
  const needsSettings = effectiveSource === 'declared' && !hasSettings;
  const canSave = Boolean(analysis.result && notesReady && !needsSettings && !saveMsg);

  const handleSave = () => {
    if (!analysis.result || !canSave) return;
    const next = saveScopeRecord(answers, spec, analysis.result, effectiveSource, diagnosis, retest,
      !table?.sample && hasSettings ? capture : undefined);
    if (next === answers) {
      setLoadError('保存未生效。请核对板号、档位、实测声明和记录内容后重试。');
      return;
    }
    setLoadError('');
    save(next);
    setSaveMsg(
      effectiveSource === 'declared'
        ? `已保存「学员声明实测」记录（${spec.board} · ${analysis.result.pass ? '限值内' : '实测超差'}），并自动同步至设计评审证据链。`
        : '已保存「教学样例」演练记录（不替代真实板卡实测放行条件）。'
    );
  };

  const tutorPrompt = analysis.result
    ? [
        `【TP_SENSE 示波器阶跃波形排障复核】`,
        `板卡与目标：${spec.ready ? spec.board : '参考设计'}（R1=${spec.r1}kΩ / R2=${spec.r2}kΩ / C1=${spec.c1}nF，理论终值 ${fmt(spec.finalV, 3)} V，理论 t10–t90=${fmt(analysis.result.expectedRiseUs, 2)} µs，5τ=${fmt(5 * spec.tauUs, 1)} µs）`,
        `采集条件：${table?.sample ? '教学合成数据' : captureFields.map(([k, label]) => label + ' ' + (capture[k] || '未填')).join('｜')}`,
        `数据来源：${effectiveSource === 'declared' ? '学员声明实测 CSV' : table?.sample ? '教学样例合成数据' : '外部 CSV，未经实测确认'}（${fileLabel || '未命名'}，${analysis.result.count} 点）`,
        `实测指标：基线 ${fmt(analysis.result.baselineV, 3)} V，终值 ${fmt(analysis.result.finalV, 3)} V（${scopeDiff(analysis.result.finalErrorPct, 2)}%），t10–t90=${fmt(analysis.result.riseUs, 2)} µs（${scopeDiff(analysis.result.riseErrorPct, 2)}%），过冲 ${fmt(analysis.result.overshootPct, 2)}%，2% 建立 ${fmt(analysis.result.settleUs, 2)} µs`,
        `异常项：${analysis.result.issues.length ? analysis.result.issues.map(i => scopeIssues[i]).join('、') : '无（全部在限值内）'}`,
        `我的诊断：${diagnosis || '未填'}`,
        `我的复测计划：${retest || '未填'}`,
        '请检查我的故障定位推理是否遗漏替代假设（如探头负载、电阻/电容错料或运放摆幅），并追问下一步最具区分度的实测点。',
      ].join('\n')
    : '请指导我如何用 10× 探头与短地弹簧抓取 TP_SENSE 0→15 V 阶跃波形，并从 t10–t90、终值偏差和过冲区分电阻、电容与探头问题。';

  const exportReport = () => {
    downloadRecord('TP_SENSE-示波器实测分析记录', status.report);
  };

  return (
    <div className="stack-md">
      <section className="card stack-md">
        <div className="st-bar">
          <div>
            <h2>真实示波器波形分析与故障定位</h2>
            <p className="text-muted" style={{ fontSize: '13.5px', marginTop: '4px' }}>
              本地导入 Rigol / Tektronix / Keysight 示波器 CSV/TXT 阶跃波形，自动与当前 Rev B 理论一阶 RC 模型叠加对比，量化定位终值、上升时间、过冲与建立时间异常并保留整改前后复测记录。
            </p>
          </div>
          <div className="flex-row flex-wrap" style={{ gap: '8px' }}>
            <span role="status" className={`badge ${status.passed && !(table && !saveMsg) ? 'badge-green' : 'badge-accent'}`}>
              {table && !saveMsg && !status.pending ? '本次预览 · 未保存' : status.summary}
            </span>
            <button type="button" className="btn btn-sm" disabled={!status.practiced} onClick={exportReport}>
              <Download size={14} /> 导出已保存的波形记录
            </button>
          </div>
        </div>

        {/* Board ID + Target Spec */}
        <div className="st-callout stack-sm">
          <div className="st-grid">
            <label className="st-field">
              当前实测板卡代号与版本（须与工程验收一致）
              <input
                type="text"
                maxLength={40}
                value={boardInput}
                placeholder="例如 CTRL-MAIN Rev B"
                onChange={e => { clearPreview(); onBoardChange(e.target.value); }}
              />
              {!validBoard(boardInput) && (
                <small className="text-amber">请输入带版本的板号，例如 CTRL-MAIN Rev B，Rev A 仅供历史对比。</small>
              )}
            </label>
            <div className="st-metrics" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
              <div><small>理论终值 / 窗口</small><strong>{fmt(spec.finalV, 3)} V（2.90–3.10 V）</strong></div>
              <div><small>理论 t10–t90 / 5τ</small><strong>{fmt(Math.log(9) * spec.tauUs, 1)} / {fmt(5 * spec.tauUs, 1)} µs</strong></div>
            </div>
          </div>
          {!spec.ready && (
            <div className="callout callout-amber flex-between flex-wrap" style={{ gap: '8px' }}>
              <span>
                当前尚未满足「学员声明实测」绑定条件（需有效板号 + 通过 Rev B 缓冲方案与可行性证明）。现在可先用「教学样例」演练完整流程；完成后即可锁定同板实测放行。
              </span>
              <button type="button" className="btn btn-sm" onClick={goDesign}>
                去完成 Rev B 方案与证明
              </button>
            </div>
          )}
        </div>

        {/* Oscilloscope Metadata */}
        <div className="stack-sm">
          <h3>01　记录示波器档位、探头与采样率</h3>
          <small>{savedCapture ? '已恢复本板上次实测设置，请按本次采集条件核对。' : '灰色文字仅供示例，保存为实测前请填写实际设置。'}</small>
          <div className="st-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))' }}>
            {captureFields.map(([key, label, placeholder]) => (
              <label className="st-field" key={key}>
                {label}
                <input value={capture[key]} placeholder={placeholder} maxLength={80} onChange={e => {
                  setCapture({ ...capture, [key]: e.target.value });
                  setSaveMsg('');
                  setDeclaredBench(false);
                }} />
              </label>
            ))}
          </div>
        </div>

        {/* File Import & Sample Loaders */}
        <div className="stack-sm">
          <h3>02　导入本地示波器 CSV 或加载教学样例</h3>
          {sameBoard && (
            <div className="st-callout stack-sm">
                <strong>{status.pending ? '本轮复测' : '上次已保存'} · {status.summary}</strong>
                <span>导入仅供预览。开始复测或确认实测声明后，旧的通过结论暂停，已知超差仍保留。请保存同版本的新实测来完成复测。</span>
              {!status.pending && <div><button type="button" className="btn btn-sm" onClick={() => {
                if (saveMsg) clearPreview();
                startRetest();
              }}>开始复测</button></div>}
            </div>
          )}
          <details>
            <summary>查看本练习的采样与建立判定规则</summary>
            <p>至少 32 点，阶跃前保留 5 点。10% 至 90% 上升沿内至少 5 个采样点，间隔不超过上升时间的 1/4。起跳后相邻点间隔不超过 0.5τ（{fmt(spec.tauUs / 2, 1)} µs）。</p>
            <p>2% 误差带以终值为中心，半宽为阶跃幅度的 2%。最后一次进入带内后，需连续观测至少 5 点且保持至少 0.5τ。末点出带或观测不足时请延长采集，不能据此认定已经建立。</p>
          </details>
          <div className="flex-row flex-wrap" style={{ gap: '8px' }}>
            <button type="button" className="btn btn-primary" onClick={() => fileRef.current?.click()}>
              <Upload size={15} /> 导入示波器 CSV / TXT（本地解析）
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.txt,.tsv,text/csv,text/plain"
              style={{ display: 'none' }}
              onChange={e => {
                void handleFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <button type="button" className="btn" onClick={() => loadSample('normal')}>
              <Activity size={15} /> 载入正常阶跃样例（合成）
            </button>
            <button type="button" className="btn" onClick={() => loadSample('fault')}>
              <Activity size={15} /> 载入慢上升 2×τ 故障样例（合成）
            </button>
            <button type="button" className="btn btn-sm" onClick={downloadSampleCsv}>
              <FileSpreadsheet size={14} /> 下载示例 CSV 格式
            </button>
          </div>
          {fileLabel && (
            <div className="flex-row flex-wrap" style={{ gap: '8px', fontSize: '13px' }}>
              <span className="badge badge-accent">
                {table?.sample ? '教学样例 · 合成数据（非实测）' : '本地 CSV 文件'}
              </span>
              <span className="mono">{fileLabel}</span>
            </div>
          )}
          {loadError && <div role="alert" className="callout callout-red">{loadError}</div>}
        </div>

        {/* Column & Unit Override */}
        {table && (
          <div className="st-block stack-sm">
            <div className="st-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
              <label className="st-field">
                时间列
                <select
                  value={selection.timeColumn ?? table.defaults.timeColumn ?? 0}
                  onChange={e => reviseSelection({ timeColumn: Number(e.target.value) })}
                >
                  {table.columns.map((c, idx) => (
                    <option key={idx} value={idx}>{c}{table.units[idx] ? ` (${table.units[idx]})` : ''}</option>
                  ))}
                </select>
              </label>
              <label className="st-field">
                时间单位
                <select
                  value={selection.timeUnit ?? table.defaults.timeUnit ?? 'us'}
                  onChange={e => reviseSelection({ timeUnit: e.target.value as TimeUnit })}
                >
                  <option value="s">s</option>
                  <option value="ms">ms</option>
                  <option value="us">µs</option>
                  <option value="ns">ns</option>
                </select>
              </label>
              <label className="st-field">
                电压列
                <select
                  value={selection.voltageColumn ?? table.defaults.voltageColumn ?? 1}
                  onChange={e => reviseSelection({ voltageColumn: Number(e.target.value) })}
                >
                  {table.columns.map((c, idx) => (
                    <option key={idx} value={idx}>{c}{table.units[idx] ? ` (${table.units[idx]})` : ''}</option>
                  ))}
                </select>
              </label>
              <label className="st-field">
                电压单位
                <select
                  value={selection.voltageUnit ?? table.defaults.voltageUnit ?? 'V'}
                  onChange={e => reviseSelection({ voltageUnit: e.target.value as VoltageUnit })}
                >
                  <option value="V">V</option>
                  <option value="mV">mV</option>
                  <option value="uV">µV</option>
                </select>
              </label>
            </div>
            {analysis.error && <div role="alert" className="callout callout-red"><strong>无法判为合格。</strong>{analysis.error}</div>}
            {analysis.observation && <ObservationPlot failure={analysis.observation} />}
          </div>
        )}

        {/* Plot + Metrics + Diagnosis */}
        {analysis.result && (
          <div className="stack-md">
            <ScopeWavePlot result={analysis.result} spec={spec} />

            <div className="st-metrics">
              <div>
                <small>波形终值（±2% · 2.90–3.10 V）</small>
                <strong>{fmt(analysis.result.finalV, 3)} V</strong>
                <small>偏差 {scopeDiff(analysis.result.finalErrorPct, 2)}% · 基线 {fmt(analysis.result.baselineV, 3)} V</small>
              </div>
              <div>
                <small>上升时间 t10–t90（±20%）</small>
                <strong>{fmt(analysis.result.riseUs, 2)} µs</strong>
                <small>理论 {fmt(analysis.result.expectedRiseUs, 2)} µs（{scopeDiff(analysis.result.riseErrorPct, 2)}%）</small>
              </div>
              <div>
                <small>阶跃过冲（≤ 5%）</small>
                <strong>{fmt(analysis.result.overshootPct, 2)}%</strong>
                <small>峰值 {fmt(analysis.result.peakV, 3)} V</small>
              </div>
              <div>
                <small>2% 建立时间（≤ 5τ）</small>
                <strong>{fmt(analysis.result.settleUs, 2)} µs</strong>
                <small>限值 ≤ {fmt(5 * spec.tauUs, 1)} µs</small>
              </div>
            </div>

            {analysis.result.pass ? (
              <div className="callout callout-green">
                <strong>波形对比结果：限值内（6 项指标全部合格）。</strong>
                仍请写清本次波形读数依据与下一步环境/边界复测计划（如 85 °C 高温漏电或短地弹簧复核）。
              </div>
            ) : (
              <div className="callout callout-amber stack-sm">
                <strong>
                  波形发现 {analysis.result.issues.length} 项超差：
                  {analysis.result.issues.map(i => scopeIssues[i]).join('、')}
                </strong>
                {analysis.result.issues.map(i => (
                  <div key={i} style={{ fontSize: '13px' }}>• <b>{scopeIssues[i]}：</b>{ISSUE_HINTS[i]}</div>
                ))}
              </div>
            )}

            <div className="stack-sm">
              <h3>03　填写根因诊断与区分性复测方案</h3>
              {!table?.sample && (
                <label className="flex-row" style={{ gap: '8px', cursor: 'pointer', fontSize: '13.5px' }}>
                  <input
                    type="checkbox"
                    checked={declaredBench}
                    disabled={!spec.ready}
                    onChange={e => {
                      if (e.target.checked) startRetest();
                      setDeclaredBench(e.target.checked);
                      setSaveMsg('');
                    }}
                  />
                  <span>
                    我确认该 CSV 为板卡 <b>{spec.board || '—'}</b> 上 TP_SENSE 的真实示波器采集数据，采集设置已核对。{sameBoard && '确认后暂停上次通过结论，需保存实测才能完成复测。'}
                  </span>
                </label>
              )}
              <div className="st-grid">
                <label className="st-field">
                  波形异常/正常归因诊断（≥ 12 字）
                  <textarea
                    rows={3}
                    maxLength={400}
                    placeholder="结合实测终值、t10–t90 与过冲数据，写出最可能器件或探头机理及排除依据"
                    value={diagnosis}
                    onChange={e => { setSaveMsg(''); setDiagnosis(e.target.value); }}
                  />
                </label>
                <label className="st-field">
                  整改或区分性复测方案（≥ 12 字，不得与诊断雷同）
                  <textarea
                    rows={3}
                    maxLength={400}
                    placeholder="写出下一步改动动作（换件/改探头/量分界点）及预期复测合格线"
                    value={retest}
                    onChange={e => { setSaveMsg(''); setRetest(e.target.value); }}
                  />
                </label>
              </div>
              <div className="st-bar">
                <div className="flex-row flex-wrap" style={{ gap: '8px' }}>
                  <button type="button" className="btn btn-primary" disabled={!canSave} onClick={handleSave}>
                    <CheckCircle2 size={15} />
                    {effectiveSource === 'declared' ? '保存为「学员声明实测」记录' : '保存为「教学样例」演练记录'}
                  </button>
                  <button type="button" className="btn" onClick={() => preview(tutorPrompt)}>
                    预览 AI 波形排障追问
                  </button>
                  <button type="button" className="btn" onClick={goProduct}>
                    返回整板测点表
                  </button>
                  <button type="button" className="btn" onClick={goReview}>
                    下一步：进入设计评审 →
                  </button>
                </div>
                {!notesReady && <small>诊断与复测须各满 12 字且内容不同，才可保存记录</small>}
                {needsSettings && <small>请先填写第 01 步的四项仪器设置，核对后重新确认实测声明。</small>}
              </div>
              {saveMsg && <div role="status" className={`callout ${analysis.result.pass ? 'callout-green' : 'callout-amber'}`}>{saveMsg}</div>}
            </div>
          </div>
        )}

        {/* Saved History & Retest Delta */}
        {(history.declared.length > 0 || history.sample.length > 0) && (
          <div className="stack-sm">
            <h3>04　已保存波形记录与整改前后复测对照</h3>
            <RecordTrack title="学员声明实测记录" badge="实测通道" rows={history.declared} spec={spec} />
            <RecordTrack title="教学演练记录" badge="样例或未确认实测的文件" rows={history.sample} spec={spec} />
          </div>
        )}
      </section>
    </div>
  );
}
