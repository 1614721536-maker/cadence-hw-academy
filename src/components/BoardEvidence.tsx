import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ClipboardCheck, Download, FileImage, FileSearch, GitCompare, Network } from 'lucide-react';
import {
  BOARD_PIPELINE,
  BOARD_STAGE_LABELS,
  appendBoardHistory,
  diffBoardRevisions,
  evidenceFields,
  evidenceReport,
  evidenceStatus,
  inspectNetlist,
  missingNotes,
  parseBoardHistory,
  readDrawing,
  readDrc,
  readNetlist,
  sameBoard,
} from '../data/boardEvidence';
import { SAMPLE_BUGGY_ORCAD_TRIPLE } from '../utils/orcadAuditor';
import './boardEvidence.css';

type Drawing = Awaited<ReturnType<typeof readDrawing>>;
type Netlist = ReturnType<typeof inspectNetlist>;
type Report = Awaited<ReturnType<typeof readDrc>>;

function DrawingPreview({ drawing }: { drawing: Drawing }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    const link = URL.createObjectURL(drawing.blob);
    setUrl(link);
    return () => URL.revokeObjectURL(link);
  }, [drawing]);
  return url && <div className="be-preview">
    <a href={url} target="_blank" rel="noopener noreferrer">在新窗口放大查看原理图 ↗</a>
    {drawing.format === 'PDF'
      ? <iframe title="本机原理图 PDF" src={url} />
      : <img src={url} alt="本机原理图" />}
  </div>;
}

function NetResults({ data }: { data: Netlist }) {
  return <>
    <strong>{data.summary}</strong>
    <details>
      <summary>查看 14 条规则的适用性与检查范围</summary>
      {data.rules.map(r => <p key={r.code}>{r.code} {r.label} · {{
        not_checked: '未检查', not_applicable: '未识别适用对象', checked: '已检查', flagged: '有提示',
      }[r.status]}　{r.note}</p>)}
    </details>
    {data.findings.length === 0
      ? <p>已覆盖的规则未报异常。仍需核对引脚映射、额定值、回流与布局。</p>
      : <div className="be-findings">{data.findings.map((finding, index) =>
        <details key={index}>
          <summary><b>{finding.severity === 'CRITICAL' ? '严重' : '警告'}</b>　{finding.ruleId} · {finding.target} · {finding.title}</summary>
          <p>{finding.detail}</p><p>{finding.fix}</p>
        </details>)}</div>}
  </>;
}

function ReportResults({ report }: { report: Report }) {
  return <>
    <strong>{report.summary}</strong>
    {!report.recognized ? <p className="be-alert">未识别出有效报告，不能提交。请重新导出包含 DRC 标识和检查明细或总数的文本。</p>
      : report.count == null && <p className="be-alert">没有唯一明确的总数。请在 Allegro 核实，未知不能按 0 项处理（状态将停在「存在待整改问题」）。</p>}
    <p>这里只摘录报告数字，未运行 Allegro。即使总数为 0，也要单独核实未布线、禁用规则和豁免项。</p>
    {report.excerpts.length > 0 && <details open>
      <summary>相关行摘录（最多 20 行，行号在左）</summary>
      <pre>{report.excerpts.join('\n')}</pre>
    </details>}
    <details><summary>查看本机报告全文</summary><pre>{report.text}</pre></details>
  </>;
}

function Example() {
  const [demo] = useState(() => inspectNetlist(SAMPLE_BUGGY_ORCAD_TRIPLE));
  return <aside className="be-note">
    <strong>教学示例 · 不写入真实记录</strong>
    <p>先在下方找到 R03，再核对 U1.49 的 VCAP_1。样板把内部稳压输出接到 +3V3，可能造成反灌。修订时移除这条连接，按对应器件手册核实 2.2 µF 对地电容及回流路径。</p>
    <p>重新导出三件套，核对 U1.49 只接专用电容的一端。实板断电、放电后用万用表核对该点与 +3V3 无直连，电容另一端通 GND。示例没有实测数据。</p>
    <NetResults data={demo} />
  </aside>;
}

function downloadReport(answers: string[]) {
  const content = evidenceReport(answers);
  if (!content) return;
  const url = URL.createObjectURL(new Blob(['\uFEFF', content], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'Cadence-板卡复核-' + answers[9].slice(0, 10) + '.txt';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

type Material = 'drawing' | 'netlist' | 'report';
type Files = { drawing?: Drawing; netlist?: Netlist; report?: Report };
interface Props {
  answers: string[];
  onChange: (next: string[]) => void;
  history?: string[];
  onHistoryChange?: (next: string[]) => void;
}

export function BoardEvidence({ answers, onChange, history = [], onHistoryChange }: Props) {
  const [files, setFiles] = useState<Files>({});
  const [messages, setMessages] = useState<Partial<Record<Material, string>>>({});
  const ticket = useRef({ drawing: 0, netlist: 0, report: 0 });
  const materialVersion = useRef('');
  const [confirmed, setConfirmed] = useState(false);
  const [showDemo, setShowDemo] = useState(false);
  const { drawing, netlist, report } = files;
  const st = evidenceStatus(answers);
  const { complete, verifiedPass, stage, stageLabel, blockers, summary } = st;
  const draft = evidenceFields.map((_, i) => answers[i] ?? '');
  const missing = missingNotes(draft);
  const ready = drawing && netlist && report?.recognized && !missing.length;
  const present = [drawing, netlist, report?.recognized].filter(Boolean).length;
  const revisions = parseBoardHistory(history);
  const latest = revisions[revisions.length - 1];
  const previous = latest && revisions.slice(0, -1).reverse().find(r => sameBoard(r.revCode, latest.revCode));
  const latestDiff = previous && diffBoardRevisions(previous, latest);
  const prior = revisions.slice().reverse().find(r => sameBoard(r.revCode, draft[0]));
  const reviewed = present === 3 && !missing.some(item => evidenceFields.indexOf(item) <= 3);
  const corrected = prior?.stage === 'action_required' && ready && confirmed &&
    report?.count === 0 && !netlist?.findings.some(f => f.severity === 'CRITICAL');
  // File previews and the intermediate review steps only exist in this session.
  const currentStage = complete ? stage : corrected ? 'remediated' : reviewed ? 'reviewed'
    : present === 3 ? 'submitted' : 'draft';
  const wasCorrected = verifiedPass && latest?.timestamp === answers[9] && latestDiff?.remediated;

  const lastAnswers = useRef(JSON.stringify(answers));
  const save = (next: string[]) => {
    lastAnswers.current = JSON.stringify(next);
    onChange(next);
  };
  const clearMaterials = () => {
    materialVersion.current = '';
    ticket.current.drawing++;
    ticket.current.netlist++;
    ticket.current.report++;
    setFiles({});
    setMessages({});
    setConfirmed(false);
  };
  useLayoutEffect(() => {
    // Backup restore and cross-tab changes must not inherit local files or a
    // previously checked confirmation, including reads still in flight.
    const incoming = JSON.stringify(answers);
    if (lastAnswers.current !== incoming) clearMaterials();
    lastAnswers.current = incoming;
  }, [answers]);

  const read = async (kind: Material, selection: File[]) => {
    if (!selection.length) return;
    materialVersion.current = draft[0].trim();
    const id = ++ticket.current[kind];
    // Invalidate any old receipt before starting I/O, including failed replacements.
    setFiles(prev => ({ ...prev, [kind]: undefined }));
    setMessages(prev => ({ ...prev, [kind]: '正在本机读取…' }));
    setConfirmed(false);
    if (complete) save(draft);
    try {
      const result = kind === 'drawing' ? await readDrawing(selection[0])
        : kind === 'netlist' ? await readNetlist(selection) : await readDrc(selection[0]);
      if (ticket.current[kind] !== id) return;
      setFiles(prev => ({ ...prev, [kind]: result }));
      setMessages(prev => ({ ...prev, [kind]: '本次已读取 · ' + selection.map(file => file.name).join('、') }));
    } catch (error) {
      if (ticket.current[kind] === id) {
        setMessages(prev => ({ ...prev, [kind]: error instanceof Error ? error.message : '读取失败，请重新导出。' }));
      }
    }
  };

  const choose = (kind: Material, label: string, accept: string) => <>
    <label className="be-picker">
      <span>{label}</span>
      <input type="file" accept={accept} multiple={kind === 'netlist'} onChange={event => {
        const selection = Array.from(event.currentTarget.files ?? []);
        event.currentTarget.value = '';
        void read(kind, selection);
      }} />
    </label>
    <span role="status" className={files[kind] ? 'be-file' : 'be-alert'}>{messages[kind]}</span>
  </>;

  const field = (index: number) => {
    const [title, hint] = evidenceFields[index];
    const props = {
      value: draft[index], placeholder: hint, maxLength: index ? 400 : 80,
      onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        const next = [...draft];
        next[index] = event.currentTarget.value.slice(0, index ? 400 : 80);
        setConfirmed(false);
        if (index === 0 && materialVersion.current && materialVersion.current !== next[0].trim()) clearMaterials();
        save(next);
      },
    };
    return <label className="be-field"><span>{title}</span>
      {index ? <textarea rows={3} {...props} /> : <input type="text" {...props} />}
    </label>;
  };

  return <div className="board-evidence stack-md">
    <section className="card stack-sm">
      <div className="be-line">
        <h3>我的板卡工程验收（五态闭环与改版对比）</h3>
        <button className="btn btn-sm" aria-expanded={showDemo} onClick={() => setShowDemo(!showDemo)}>{showDemo ? '收起示例' : '看一次网表审查示例'}</button>
      </div>
      <div className="st-switch" aria-label="工程验收五态流水线">
        {BOARD_PIPELINE.map((step, idx) => {
          const isCurrent = step.id === currentStage;
          const isReached = step.id === 'submitted' ? currentStage !== 'draft'
            : step.id === 'reviewed' ? reviewed || complete
              : step.id === 'remediated' && wasCorrected;
          return (
            <span
              key={step.id}
              aria-current={isCurrent ? 'step' : undefined}
              className={`badge ${
                isCurrent
                  ? verifiedPass
                    ? 'badge-green'
                    : 'badge-accent'
                  : isReached
                    ? 'badge-green'
                    : ''
              }`}
            >
              {idx + 1}. {step.label}
              {isCurrent ? '（当前）' : ''}
            </span>
          );
        })}
      </div>
      <p>选齐三类材料后填写第 01 至 03 项审查记录。提交时，只有网表<strong>严重违规 = 0</strong>且 Allegro <strong>DRC 报告总数 = 0</strong>才通过本次练习。首版达标可跳过整改，待整改板卡需补齐证据或修订后再提交。</p>
      {showDemo && <Example />}
      {complete && <div className={`be-note ${verifiedPass ? '' : 'be-note-warn'}`}>
        <strong>状态：{stageLabel}　|　{summary}</strong>
        {blockers.length > 0 && (
          <ul style={{ margin: '6px 0', paddingLeft: '18px' }}>
            {blockers.map(b => <li key={b}>{b}</li>)}
          </ul>
        )}
        <details><summary>查看已提交的复核摘要</summary><pre>{evidenceReport(answers)}</pre></details>
        <button className="btn" onClick={() => downloadReport(answers)}><Download size={16} />导出复核摘要</button>
      </div>}
      <p>换文件或改文字会回到草稿，提交前的文件与审查状态仅在本页有效。历史保留最近 12 次提交的计数与整改摘要。请先填写板卡代号和版本，修改此项需重选材料。同板改版可写 CTRL-MAIN Rev A、CTRL-MAIN Rev B。</p>
      {field(0)}
    </section>

    {revisions.length > 0 && (
      <section className="card stack-sm" aria-label="改版前后对比与问题记录">
        <h3><GitCompare size={17} />改版前后对比与问题关闭轨迹（共 {revisions.length} 次提交）</h3>
        {latestDiff && previous && (
          <div className={`be-note ${latest.stage === 'action_required' ? 'be-note-warn' : ''}`}>
            <strong>
              同板最近两次提交（{previous.revCode} → {latest.revCode}）
            </strong>
            <span>
              {' '}器件 {latestDiff.deltaParts >= 0 ? '+' : ''}{latestDiff.deltaParts} ·
              网络 {latestDiff.deltaNets >= 0 ? '+' : ''}{latestDiff.deltaNets} ·
              严重违规 {previous.critical} → {latest.critical} ·
              警告 {previous.warnings} → {latest.warnings} ·
              未检查规则 {previous.unchecked} → {latest.unchecked} ·
              DRC {previous.drcCount ?? '未知'} → {latest.drcCount ?? '未知'}
              {latestDiff.remediated ? ' · 本次复验已达标' : ''}
            </span>
            <p>计数变化无法证明某条问题已关闭。请按规则编号、位号和网络逐条对照原报告，核实检查范围是否变化。</p>
          </div>
        )}
        <div className="st-table">
          <table>
            <thead>
              <tr>
                <th>版次</th>
                <th>提交时间 (UTC)</th>
                <th>器件 / 网络</th>
                <th>严重 / 警告 / 未查</th>
                <th>DRC 总数</th>
                <th>验收状态</th>
                <th>整改说明</th>
              </tr>
            </thead>
            <tbody>
              {revisions.map((rev, idx) => (
                <tr key={rev.timestamp + idx}>
                  <td><strong>{rev.revCode}</strong></td>
                  <td>{rev.timestamp.slice(0, 16).replace('T', ' ')}</td>
                  <td>{rev.parts} / {rev.nets}</td>
                  <td>{rev.critical} / {rev.warnings} / {rev.unchecked}</td>
                  <td>{rev.drcCount ?? '未知'}</td>
                  <td>{BOARD_STAGE_LABELS[rev.stage]}</td>
                  <td style={{ textAlign: 'left', fontSize: '12.5px' }}>{rev.fixNote}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    )}

    <section className="card">
      <h3><FileImage size={18} />01　原理图 · 人工读图</h3>
      <p>从 Capture 导出 PDF 或清晰截图。核对图签、器件脚号和网络别名，预览不会自动判读电路。</p>
      {choose('drawing', '选择原理图（PDF / PNG / JPEG，≤ 30 MB）', '.pdf,.png,.jpg,.jpeg')}
      {drawing && <><strong>{drawing.summary}</strong><DrawingPreview drawing={drawing} /></>}
      {field(1)}
    </section>
    <section className="card">
      <h3><Network size={18} />02　OrCAD 网表 · 离线初筛</h3>
      <p>用 Capture 的 PCB Editor 网表输出，同时选择同一目录的 pstchip.dat、pstxprt.dat、pstxnet.dat。每次重选会替换整组。</p>
      {choose('netlist', '选择三个 DAT 文件（UTF-8，每个 ≤ 10 MB）', '.dat')}
      {netlist && <NetResults data={netlist} />}
      {field(2)}
    </section>
    <section className="card">
      <h3><FileSearch size={18} />03　PCB · 核对 Allegro 检查报告</h3>
      <p>在 Allegro 更新 DRC，导出带标题、规则和总数的纯文本报告。回到板图逐项定位，检查间距、回流与未布线。</p>
      {choose('report', '选择 DRC 报告（UTF-8 文本，≤ 10 MB）', '.txt,.rpt,.log,.drc,.rep,.csv')}
      {report && <ReportResults report={report} />}
      {field(3)}
    </section>
    <section className="card">
      <h3><ClipboardCheck size={18} />04　整改与复核记录</h3>
      {field(4)}{field(5)}
      <p>提交将根据网表严重违规数与 DRC 总数自动判定状态。风险项仍需逐项处理，本记录不能替代正式投板签核。</p>
      {complete ? <strong role="status">{summary} · 可在页首导出</strong> : <>
        <p role="status">本次材料 {present}/3　{missing.length > 0 && '待填写 ' + missing.map(([label]) => label).join('、') + '（板卡代号至少 2 字，其余各至少 6 字）'}</p>
        <label className="be-check">
          <input type="checkbox" checked={confirmed} disabled={!ready} onChange={e => setConfirmed(e.target.checked)} />
          已确认三类材料版本一致，逐项核对并记录未解决的问题。
        </label>
        <button className="btn btn-primary" disabled={!ready || !confirmed} onClick={() => {
          if (ready && confirmed && drawing && netlist && report) {
            const nextSubmission = [...draft, drawing.summary, netlist.summary, report.summary, new Date().toISOString()];
            materialVersion.current = draft[0].trim();
            save(nextSubmission);
            if (onHistoryChange) {
              onHistoryChange(appendBoardHistory(history, nextSubmission));
            }
            setConfirmed(false);
          }
        }}>提交本机复核记录</button>
      </>}
    </section>
  </div>;
}
