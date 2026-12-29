import { AlertTriangle, CheckCircle2, ClipboardCheck, Download, ShieldAlert } from 'lucide-react';
import {
  REVIEW_CHECKLIST,
  computeDesignReview,
  designReviewReport,
  type DesignReviewInput,
} from '../data/designReview';
import { downloadRecord, type StudioTab } from '../data/studio';

export function DesignReview({
  input,
  save,
  goTab,
  preview,
}: {
  input: DesignReviewInput;
  save: (next: string[]) => void;
  goTab: (tab: StudioTab, rev?: 'A' | 'B') => void;
  preview: (prompt: string) => void;
}) {
  const rv = computeDesignReview(input);
  const toneClass =
    rv.verdictMeta.tone === 'green'
      ? 'callout-green'
      : rv.verdictMeta.tone === 'red'
        ? 'callout-red'
        : rv.verdictMeta.tone === 'amber'
          ? 'callout-amber'
          : 'st-callout';

  const directorPrompt = [
    '【硬件总监级设计评审挑战（Rev A → Rev B）】',
    designReviewReport(input),
    '',
    '请站在严格硬件总监/主任工程师的立场审查这份评审纪要：重点挑出其中最薄弱的一个论据（例如 85 °C 漏电边界、二供替代、EMC 泄放或放行条件不够量化），提出 1 个尖锐的工程追问，要求我补充量化依据，不要替我补写答案。',
  ].join('\n');

  const readyHint = rv.duplicateNotes
    ? '有评审说明重复。请针对各项分别给出判断依据、数据或复验方法。'
    : !rv.chosen.every(Boolean) ? '请先完成上方 4 项评审判断。'
    : !rv.risk
      ? '请在下方明确勾选“无阻塞项 / 存在阻塞项 / 已复验关闭”状态声明后再提交。'
      : rv.risk === 'open'
        ? '登记未关闭阻塞项须同时选择风险等级、填写有效整改期限（YYYY-MM-DD）、责任人及全部 6 项说明（每项 ≥ 12 字）。'
        : rv.risk === 'closed'
          ? '关闭阻塞项须填齐风险等级、整改期限、独立整改与复验凭证（≥ 12 字且与问题描述不同）、复核人（≥ 2 字）并勾选确认关闭。'
          : '请完成责任人（≥ 2 字）及全部 6 项说明（每项 ≥ 12 字）后再提交。';

  return (
    <div className="stack-md">
      <section className="card stack-md">
        <div className="st-bar">
          <div>
            <h2>高级工程师综合设计评审（Rev A → Rev B 放行门禁）</h2>
            <p className="text-muted" style={{ fontSize: '13.5px', marginTop: '4px' }}>
              围绕同一块四层工业控制板，将 BOM 成本与二供、WCCA 容差、−40~+85 °C 降额、EMC/回流、否决备选方案理由、网表/DRC 复验、实测波形与阻塞项关闭凭证纳入统一放行门禁。
            </p>
          </div>
          <div className="flex-row flex-wrap" style={{ gap: '8px' }}>
            <span className={`badge ${rv.verdict === 'approved_pvt' ? 'badge-green' : 'badge-accent'}`}>
              {rv.verdictMeta.label}
            </span>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => downloadRecord('HW-RevA-to-RevB-设计评审纪要', designReviewReport(input))}
            >
              <Download size={14} /> 导出评审纪要
            </button>
          </div>
        </div>

        {/* Verdict Banner */}
        <div className={`callout ${toneClass} stack-sm`} role="status" aria-label="设计评审放行结论">
          <div className="flex-row" style={{ gap: '8px', alignItems: 'center' }}>
            {rv.verdict === 'approved_pvt' ? (
              <CheckCircle2 size={18} className="text-green" />
            ) : rv.verdict === 'blocked' ? (
              <ShieldAlert size={18} />
            ) : (
              <AlertTriangle size={18} />
            )}
            <strong>当前门禁结论：{rv.verdictMeta.label}</strong>
          </div>
          <p style={{ margin: 0, fontSize: '13.5px' }}>{rv.verdictMeta.summary}</p>
          {rv.hardBlockers.length > 0 && (
            <div style={{ fontSize: '13px' }}>
              <b>阻塞项（须清零）：</b>
              {rv.hardBlockers.join('；')}
            </div>
          )}
          {rv.pendingItems.length > 0 && (
            <div style={{ fontSize: '13px' }}>
              <b>待补齐项：</b>
              {rv.pendingItems.join('；')}
            </div>
          )}
        </div>

        {rv.overBudget && <div className="st-callout">
          <strong>室温核算通过，全温预算超限</strong>
          <p>在手册选型中对照冷端、室温和热端的误差，再回到 Rev B 调整阻容。</p>
          <div className="st-switch">
            <button className="btn" onClick={()=>goTab('selection')}>查看温度角点</button>
            <button className="btn" onClick={()=>goTab('design','B')}>调整 Rev B</button>
          </div>
        </div>}
        {rv.stale && (
          <div className="callout callout-amber" role="alert">
            <strong>评审依据已变更：</strong>
            Rev A 基线、工程报告、实测或整板核对发生变化，或旧记录缺少对应依据。请复核本轮资料后再提交。
          </div>
        )}

        {/* 1. Same-board Rev A -> Rev B Delta Table */}
        <div className="stack-sm">
          <h3>01　同板 Rev A → Rev B 改版核心差异矩阵</h3>
          <div className="st-table">
            <table aria-label="Rev A 到 Rev B 改版差异对比表">
              <thead>
                <tr>
                  <th>评审维度</th>
                  <th>Rev A（12 V 基线）</th>
                  <th>Rev B（15 V 升级版）</th>
                  <th>工程影响与审查重点</th>
                </tr>
              </thead>
              <tbody>
                {rv.deltaRows.map(row => (
                  <tr key={row.item}>
                    <td style={{ textAlign: 'left' }}><strong>{row.item}</strong></td>
                    <td style={{ textAlign: 'left', fontSize: '12.5px' }}>{row.revA}</td>
                    <td style={{ textAlign: 'left', fontSize: '12.5px' }}>{row.revB}</td>
                    <td style={{ textAlign: 'left', fontSize: '12.5px' }}>{row.impact}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* 2. Live 5-Pillar Same-Board Evidence Gate */}
        <div className="stack-sm">
          <h3>02　同板五大证据门禁联动检查（板号：{input.spec.board || '未设置'}）</h3>
          <div className="stack-sm">
            {rv.pillars.map(p => (
              <div key={p.id} className="st-block flex-between flex-wrap" style={{ gap: '10px' }}>
                <div style={{ flex: 1, minWidth: 'min(220px, 100%)' }}>
                  <div className="flex-row flex-wrap" style={{ gap: '8px' }}>
                    <strong>{p.title}</strong>
                    <span
                      className={`badge ${
                        p.status === 'pass' ? 'badge-green' : p.status === 'block' ? 'badge-accent' : ''
                      }`}
                    >
                      {p.status === 'pass' ? '已闭环 ✓' : p.status === 'block' ? '阻塞 ✗' : '待补齐'}
                    </span>
                  </div>
                  <small style={{ display: 'block', marginTop: '4px' }}>{p.detail}</small>
                </div>
                {p.actionTab !== 'review' && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => goTab(p.actionTab, p.actionTab === 'design' ? (rv.baseline ? 'B' : 'A') : undefined)}
                  >
                    {p.actionLabel}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* 3. Senior Design Review Technical Checklist */}
        <div className="stack-sm">
          <h3>03　设计评审硬核审查单（4 项必过判断）</h3>
          {rv.fresh && (
            <div className="callout callout-amber">
              检测到板卡号或 Rev B 参数已变更，原评审记录已解锁，请按当前版本重新复核并提交。
            </div>
          )}
          {REVIEW_CHECKLIST.map((q, idx) => (
            <div key={q.id} className="st-block stack-sm">
              <strong>{idx + 1}. [{q.dimension}] {q.prompt}</strong>
              <div className="stack-sm">
                {q.options.map((opt, optIdx) => (
                  <label key={opt} className="flex-row" style={{ gap: '8px', cursor: 'pointer', fontSize: '13.5px' }}>
                    <input
                      type="radio"
                      name={`rv-${q.id}`}
                      checked={rv.chosen[idx] === String(optIdx)}
                      onChange={() => save(rv.update(1 + idx, String(optIdx)))}
                    />
                    <span>{opt}</span>
                  </label>
                ))}
              </div>
              {rv.submitted && !rv.stale && (
                <div className={`callout ${rv.marks[idx] ? 'callout-green' : 'callout-amber'}`} style={{ marginTop: '4px' }}>
                  <b>{rv.marks[idx] ? '审查通过' : '需修正'}：</b>{q.why}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* 4. Mandatory Rationale for Rejected Alternatives + Tradeoffs + Open Issues & Release Gate */}
        <div className="stack-sm">
          <h3>04　否决备选方案理由、多维权衡与遗留问题闭环</h3>
          <div className="st-grid">
            <label className="st-field">
              为何否决方案 A（单纯调阻直采）？（≥ 12 字）
              <textarea
                rows={3}
                maxLength={400}
                placeholder="写出 15 V / 180 µA 下 R_total,min 与 R_th,min=13.13 kΩ > 12 kΩ 的定量不可行结论"
                value={rv.rejectSchemeA}
                onChange={e => save(rv.update(5, e.target.value))}
              />
            </label>
            <label className="st-field">
              为何暂不选方案 C（外置高阻 PGA/Σ-Δ ADC）？（≥ 12 字）
              <textarea
                rows={3}
                maxLength={400}
                placeholder="从 BOM 成本、独立基准、通信接口复杂度、采样延迟与本场景精度需求对比说明"
                value={rv.rejectSchemeC}
                onChange={e => save(rv.update(6, e.target.value))}
              />
            </label>
            <label className="st-field">
              BOM 成本、二供与 −40~+85 °C 降额/温漂复核（≥ 12 字）
              <textarea
                rows={3}
                maxLength={400}
                placeholder="写出运放二供料号策略、R1 0805 耐压、C1 C0G 温漂及 85 °C 漏电对终值影响"
                value={rv.costDeratingNote}
                onChange={e => save(rv.update(7, e.target.value))}
              />
            </label>
            <label className="st-field">
              EMC / ESD 与四层板回流风险控制（≥ 12 字）
              <textarea
                rows={3}
                maxLength={400}
                placeholder="写出 D_AIN 18V 入口泄放、远离 Buck/RS485 布局、L2 完整地与 +3V3_ANA 磁珠隔离"
                value={rv.emcNote}
                onChange={e => save(rv.update(8, e.target.value))}
              />
            </label>
          </div>

          <div className="st-grid st-three">
            <label className="st-field">
              当前遗留问题与剩余风险（≥ 12 字）
              <textarea
                rows={3}
                maxLength={400}
                placeholder="列出尚未实板验证的项或存在的阻塞风险（如 85 °C 温漂、短路/过温等）"
                value={rv.openIssues}
                onChange={e => save(rv.update(9, e.target.value))}
              />
            </label>
            <label className="st-field">
              整改责任人 / 评审角色（≥ 2 字）
              <input
                type="text"
                maxLength={80}
                placeholder="如 模拟前端 Owner · 张工"
                value={rv.owner}
                onChange={e => save(rv.update(10, e.target.value))}
              />
              <small>明确归口责任人，避免遗留问题悬空</small>
            </label>
            <label className="st-field">
              明确放行条件与签核门禁（≥ 12 字）
              <textarea
                rows={3}
                maxLength={400}
                placeholder="写出放行红线：网表 0 严重、DRC=0、TP_SENSE 阶跃 6 项在限值内且高低温不越 2.90–3.10 V"
                value={rv.releaseGate}
                onChange={e => save(rv.update(11, e.target.value))}
              />
            </label>
          </div>

          {/* 5. Explicit Blocker Declaration & Closure Gate (slots 14..19) */}
          <div className="st-block stack-sm" aria-label="阻塞项状态声明与关闭闭环">
            <div className="st-bar">
              <strong>05　阻塞项状态声明与整改关闭门禁</strong>
              <span className={`badge ${rv.riskBlocked ? 'badge-accent' : rv.risk === 'clear' || rv.risk === 'closed' ? 'badge-green' : ''}`}>
                {rv.risk === 'clear'
                  ? '已声明无阻塞'
                  : rv.risk === 'open'
                    ? '存在未关闭阻塞（暂缓放行）'
                    : rv.risk === 'closed'
                      ? rv.confirmed && rv.closureReady
                        ? '已复验确认关闭'
                        : '待补齐关闭凭证与确认'
                      : '待声明风险状态'}
              </span>
            </div>
            <small>
              遗留问题是否含严重/主要阻塞必须由工程师显式定级；一旦登记阻塞项，不可直接改回“无阻塞”，须经整改复验凭证与复核人确认关闭。
            </small>

            <div className="st-switch" role="group" aria-label="阻塞项状态选择">
              <button
                type="button"
                className="btn btn-sm"
                disabled={rv.tracked}
                aria-pressed={rv.risk === 'clear'}
                onClick={() => save(rv.update(14, 'clear'))}
              >
                无阻塞项（仅余非阻塞待测项）
              </button>
              <button
                type="button"
                className="btn btn-sm"
                aria-pressed={rv.risk === 'open'}
                onClick={() => save(rv.update(14, 'open'))}
              >
                存在未关闭阻塞项（暂缓放行）
              </button>
              <button
                type="button"
                className="btn btn-sm"
                aria-pressed={rv.risk === 'closed'}
                onClick={() => save(rv.update(14, 'closed'))}
              >
                阻塞项已整改并复验关闭
              </button>
            </div>

            {rv.conflict && <p className="text-amber" role="alert">风险栏写明禁止试产或问题未解决，和“无阻塞项”冲突。请登记未关闭阻塞项，或说明当前情况并核对原文。</p>}

            {rv.tracked && (
              <div className="stack-sm" style={{ marginTop: '6px' }}>
                <div className="st-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(220px, 100%), 1fr))' }}>
                  <label className="st-field">
                    阻塞等级
                    <select
                      aria-label="阻塞等级"
                      value={rv.severity}
                      onChange={e => save(rv.update(15, e.target.value))}
                    >
                      <option value="">请选择风险等级</option>
                      <option value="critical">严重（CRITICAL · 短路/过温/功能失效）</option>
                      <option value="major">主要（MAJOR · 裕量越界/EMC/合规缺口）</option>
                    </select>
                  </label>
                  <label className="st-field">
                    整改期限（YYYY-MM-DD）
                    <input
                      type="date"
                      aria-label="整改期限"
                      value={rv.due}
                      onChange={e => save(rv.update(16, e.target.value))}
                    />
                  </label>
                </div>

                {rv.risk === 'closed' && (
                  <div className="stack-sm">
                    <div className="st-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(220px, 100%), 1fr))' }}>
                      <label className="st-field">
                        整改与复验凭证（≥ 12 字，须与遗留问题不同）
                        <textarea
                          rows={3}
                          maxLength={400}
                          placeholder="写明改板版本、重跑网表/DRC 结果、实测波形复测数据及对比结论"
                          value={rv.proof}
                          onChange={e => save(rv.update(17, e.target.value))}
                        />
                      </label>
                      <label className="st-field">
                        独立复核人（≥ 2 字）
                        <input
                          type="text"
                          maxLength={80}
                          placeholder="如 硬件主任工程师 · 李工"
                          value={rv.reviewer}
                          onChange={e => save(rv.update(18, e.target.value))}
                        />
                        {rv.sameReviewer
                          ? <small role="alert" className="text-amber">复核人和整改责任人相同。请填写独立复核人的姓名。</small>
                          : <small>由另一人核对整改凭证。姓名由学员填写，网站不核验身份。</small>}
                      </label>
                    </div>
                    {!rv.closureEvidence && <p role="status" className="text-amber">请先补齐上方第 1–4 项同版证据。补交材料后需重新记录复验依据和复核人。</p>}
                    <label className="flex-row" style={{ gap: '8px', cursor: 'pointer', fontSize: '13.5px' }}>
                      <input
                        type="checkbox"
                        checked={rv.confirmed}
                        disabled={!rv.closureReady}
                        onChange={e => save(rv.update(19, e.target.checked ? 'verified' : ''))}
                      />
                      <span>
                        我已核对最新同版工程验收报告、示波器实测记录与整改凭证一致，确认关闭上述阻塞项（变更上游证据将自动撤销本确认）
                      </span>
                    </label>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="st-bar">
            <div className="flex-row flex-wrap" style={{ gap: '8px' }}>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!rv.formReady}
                onClick={() => save(rv.submit())}
              >
                <ClipboardCheck size={15} />
                {rv.submitted && !rv.stale ? '重新提交评审结论' : '提交高级工程师设计评审'}
              </button>
              <button type="button" className="btn" onClick={() => preview(directorPrompt)}>
                预览 AI 总监级评审追问
              </button>
            </div>
            {!rv.formReady && !rv.conflict && <small>{readyHint}</small>}
          </div>
        </div>
      </section>
    </div>
  );
}
