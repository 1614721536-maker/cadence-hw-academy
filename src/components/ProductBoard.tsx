import { CheckCircle2, Cpu, Download, Layers } from 'lucide-react';
import type { ProductSpec } from '../data/productSpec';
import {
  BOARD_AFE_PARTS,
  BOARD_TEST_POINTS,
  PRODUCT_CHECKS,
  productBoardState,
  productDeliverableText,
} from '../data/productBoard';
import { downloadRecord, fmt } from '../data/studio';

function BoardZoneMap({ spec }: { spec: ProductSpec }) {
  return (
    <figure className="st-wave-scope">
      <figcaption style={{ fontSize: '12.5px', color: 'var(--muted)', marginBottom: '6px' }}>
        Level 2 四层工业控制板（L1 信号 / L2 完整 GND / L3 电源分割 / L4 补地）— 0–15 V 模拟采集通道分区与回流示意
      </figcaption>
      <svg
        viewBox="0 0 720 286"
        role="img"
        aria-label="四层工业控制板分区与 0-15V 模拟采集通道回流布局图"
        style={{ width: '100%', height: 'auto', display: 'block', background: '#0b1420', borderRadius: '8px' }}
      >
        {/* Board outline */}
        <rect x="14" y="14" width="692" height="258" rx="10" fill="#0f1d2e" stroke="#2c4966" strokeWidth="2" />
        {/* Top-left: 24V->5V Buck noisy zone */}
        <rect x="28" y="28" width="205" height="92" rx="6" fill="rgba(245,158,11,0.12)" stroke="#f59e0b" strokeDasharray="5 3" />
        <text x="40" y="49" fill="#fbbf24" fontSize="13" fontWeight="700">强噪区 · 24V→5V→3.3V Buck</text>
        <text x="40" y="70" fill="#cbd5e1" fontSize="11.5">SW 开关节点紧凑，功率地 PGND</text>
        <text x="40" y="88" fill="#cbd5e1" fontSize="11.5">严禁模拟走线穿行电感下方</text>
        <text x="40" y="106" fill="#94a3b8" fontSize="11">L3 分割：+24V / +5V / +3V3_SYS</text>

        {/* Top-center: STM32 MCU */}
        <rect x="255" y="28" width="195" height="106" rx="6" fill="rgba(56,189,248,0.12)" stroke="#38bdf8" />
        <text x="352" y="50" textAnchor="middle" fill="#38bdf8" fontSize="13" fontWeight="700">中央主控 · STM32F407</text>
        <text x="352" y="70" textAnchor="middle" fill="#e2e8f0" fontSize="11.5">PA0 (ADC1_IN0) 面向左下模拟区</text>
        <text x="352" y="88" textAnchor="middle" fill="#cbd5e1" fontSize="10.2">VDDA/VREF+ 经磁珠接 +3V3_ANA</text>
        <text x="352" y="106" textAnchor="middle" fill="#94a3b8" fontSize="11">L2 完整连续 GND，无割槽跨缝</text>
        <text x="352" y="123" textAnchor="middle" fill="#94a3b8" fontSize="10.5">0.1µF 去耦：先过焊盘再入引脚</text>

        {/* Right-top: Ethernet */}
        <rect x="472" y="28" width="220" height="106" rx="6" fill="rgba(99,102,241,0.12)" stroke="#818cf8" />
        <text x="484" y="49" fill="#a5b4fc" fontSize="13" fontWeight="700">高速区 · LAN8720A + RJ45</text>
        <text x="484" y="70" fill="#cbd5e1" fontSize="11.5">RMII 50MHz 等长 · 100Ω 差分 MDI</text>
        <text x="484" y="88" fill="#cbd5e1" fontSize="11">49.9Ω 端接 + 12.1kΩ RBIAS</text>
        <text x="484" y="106" fill="#94a3b8" fontSize="11">网变下方四层挖空 + PGND 隔离</text>

        {/* Bottom-right: Isolated RS485 */}
        <rect x="472" y="150" width="220" height="108" rx="6" fill="rgba(239,68,68,0.12)" stroke="#f87171" strokeDasharray="5 3" />
        <text x="484" y="172" fill="#fca5a5" fontSize="13" fontWeight="700">浪涌隔离区 · ADM2483 RS485</text>
        <text x="484" y="193" fill="#cbd5e1" fontSize="11.5">端子→GDT→PTC→SM712→芯片</text>
        <text x="484" y="211" fill="#cbd5e1" fontSize="11">四层净空 ≥ 2.5mm 隔离槽</text>
        <text x="484" y="229" fill="#94a3b8" fontSize="11">GND_485 独立浮地，严禁跨接</text>

        {/* Bottom-left: NEW 0-15V Analog AFE Channel */}
        <rect x="28" y="146" width="422" height="112" rx="8" fill="rgba(16,185,129,0.13)" stroke="#10b981" strokeWidth="2" />
        <text x="40" y="166" fill="#34d399" fontSize="12" fontWeight="700">
          新增模拟前端 · 0–15 V 通道（{spec.r1}k / {spec.r2}k / {spec.c1}nF + 1× 缓冲）
        </text>
        {/* Signal flow boxes */}
        {[
          { x: 40, w: 62, t1: 'J_AIN', t2: 'D_AIN' },
          { x: 118, w: 68, t1: `R1 ${spec.r1}k`, t2: 'TP_VIN' },
          { x: 202, w: 72, t1: `R2 ${spec.r2}k`, t2: `C1 ${spec.c1}nF` },
          { x: 290, w: 72, t1: 'U_BUF', t2: 'TP_SENSE' },
          { x: 376, w: 62, t1: '49.9Ω', t2: '1nF→PA0' },
        ].map((b, idx, arr) => (
          <g key={b.t1}>
            <rect x={b.x} y="182" width={b.w} height="44" rx="5" fill="#0b1420" stroke="#34d399" />
            <text x={b.x + b.w / 2} y="200" textAnchor="middle" fill="#e2e8f0" fontSize="11" fontWeight="700">{b.t1}</text>
            <text x={b.x + b.w / 2} y="216" textAnchor="middle" fill="#6ee7b7" fontSize="10">{b.t2}</text>
            {idx < arr.length - 1 && (
              <line x1={b.x + b.w} y1="204" x2={arr[idx + 1].x} y2="204" stroke="#34d399" strokeWidth="2" />
            )}
          </g>
        ))}
        {/* Connection from R_ISO/C_ADC up into STM32 PA0 */}
        <path d="M 438 204 L 444 204 L 444 134" stroke="#34d399" strokeWidth="2" strokeDasharray="4 2" fill="none" />
        <circle cx="444" cy="134" r="4" fill="#34d399" />
        <text x="40" y="246" fill="#a7f3d0" fontSize="10.2">
          一字流向远离 Buck/RS485；L2 完整地直接回流，L3 +3V3_ANA 磁珠单点馈电
        </text>
      </svg>
    </figure>
  );
}

export function ProductBoard({
  spec,
  answers,
  save,
  openLevel2,
  goDesign,
  goScope,
  goReview,
  preview,
}: {
  spec: ProductSpec;
  answers: string[];
  save: (next: string[]) => void;
  openLevel2: () => void;
  goDesign: () => void;
  goScope: () => void;
  goReview: () => void;
  preview: (prompt: string) => void;
}) {
  const st = productBoardState(answers, spec);

  const reviewPrompt = [
    `【四层工业控制板 · 0–15 V 采集通道整板评审】`,
    `板卡：${spec.board || '参考设计'}（R1=${spec.r1}kΩ / R2=${spec.r2}kΩ / C1=${spec.c1}nF + 1× RRIO 缓冲）`,
    `我的四层回流说明：${st.layoutNote || '未填'}`,
    `我的 BOM 降额说明：${st.bomNote || '未填'}`,
    `我的测点验收步骤：${st.benchNote || '未填'}`,
    '请以高级硬件经理视角审核我的四层板接入方案：指出模拟/数字回流、器件降额或首板上电测点中最容易忽略的一个工程隐患，并追问我如何用实测验证，不要代答。',
  ].join('\n');

  return (
    <div className="stack-md">
      <section className="card stack-md">
        <div className="st-bar">
          <div>
            <h2>完整产品研发实战 · 将 0–15 V 采集通道接入四层工业控制板</h2>
            <p className="text-muted" style={{ fontSize: '13.5px', marginTop: '4px' }}>
              以 Level 2 四层 STM32 工业控制板为整板载体，落地 Rev B 模拟采集前端的原理图位号、BOM 选型依据、四层 PCB 回流标注与上电测点表。
            </p>
          </div>
          <div className="flex-row flex-wrap" style={{ gap: '8px' }}>
            <span className={`badge ${st.passed ? 'badge-green' : 'badge-accent'}`}>
              {st.passed ? '整板核对 5/5 通过 ✓' : `整板核对 ${st.score}/5`}
            </span>
            <button type="button" className="btn btn-sm" onClick={openLevel2}>
              <Layers size={14} /> 打开 Level 2 整板工坊
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => downloadRecord('HW-4L-AFE-交付包', productDeliverableText(answers, spec))}
            >
              <Download size={14} /> 导出整板交付清单
            </button>
          </div>
        </div>

        <div className="st-callout">
          <div className="st-bar">
            <strong>
              <Cpu size={15} style={{ verticalAlign: '-2px', marginRight: '6px' }} />
              当前绑定整板参数：{spec.ready ? spec.board : '参考设计（待完成 Rev B 与板号设置）'}
            </strong>
            {!spec.ready && (
              <button type="button" className="btn btn-sm" onClick={goDesign}>
                去完成 Rev B 方案与证明
              </button>
            )}
          </div>
          <div className="st-metrics" style={{ marginTop: '8px' }}>
            <div><small>输入量程</small><strong>0 – {spec.vin} V</strong></div>
            <div><small>分压电阻 R1 / R2</small><strong>{spec.r1} / {spec.r2} kΩ</strong></div>
            <div><small>滤波电容 C1</small><strong>{spec.c1} nF (C0G)</strong></div>
            <div><small>理论终值 / τ</small><strong>{fmt(spec.finalV, 3)} V / {fmt(spec.tauUs, 1)} µs</strong></div>
          </div>
        </div>

        <BoardZoneMap spec={spec} />

        <div className="stack-sm">
          <h3>01　关键器件 BOM 选型依据与删件/改值/失效判别表</h3>
          <div className="st-table">
            <table aria-label="0-15V 采集通道关键器件 BOM 与失效判别表">
              <thead>
                <tr>
                  <th>位号 / 封装</th>
                  <th>规格值</th>
                  <th>选型依据</th>
                  <th>删件 / 改值后果</th>
                  <th>实板失效判别</th>
                </tr>
              </thead>
              <tbody>
                {BOARD_AFE_PARTS.map(p => (
                  <tr key={p.ref}>
                    <td style={{ textAlign: 'left' }}>
                      <strong>{p.ref}</strong>
                      <div style={{ fontSize: '12px', color: 'var(--muted)' }}>{p.name} · {p.pkg}</div>
                    </td>
                    <td className="mono" style={{ fontSize: '12.5px' }}>{p.value(spec)}</td>
                    <td style={{ textAlign: 'left', fontSize: '12.5px' }}>{p.selectionBasis}</td>
                    <td style={{ textAlign: 'left', fontSize: '12.5px' }}>
                      <div><b>删件：</b>{p.ifRemoved}</div>
                      <div><b>改值：</b>{p.ifChanged}</div>
                    </td>
                    <td style={{ textAlign: 'left', fontSize: '12.5px' }}>{p.faultCheck}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="stack-sm">
          <h3>02　上电调试与示波器测点验收表</h3>
          <div className="st-table">
            <table aria-label="实板测点验收表">
              <thead>
                <tr>
                  <th>测点</th>
                  <th>网络 / 参考地</th>
                  <th>预期读数（随 Rev B 联动）</th>
                  <th>推荐仪表与方法</th>
                  <th>排障目的</th>
                </tr>
              </thead>
              <tbody>
                {BOARD_TEST_POINTS.map(tp => (
                  <tr key={tp.tp}>
                    <td className="mono"><strong>{tp.tp}</strong></td>
                    <td className="mono" style={{ fontSize: '12.5px' }}>{tp.net} / {tp.refGnd}</td>
                    <td style={{ textAlign: 'left', fontSize: '13px' }}>{tp.expected(spec)}</td>
                    <td style={{ textAlign: 'left', fontSize: '12.5px' }}>{tp.tool}</td>
                    <td style={{ textAlign: 'left', fontSize: '12.5px' }}>{tp.purpose}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="stack-sm">
          <h3>03　整板设计独立自检（5 项硬件机制 + 交付说明）</h3>
          {st.fresh && (
            <div className="callout callout-amber">
              检测到 Rev B 参数或板卡号已更新，请重新核对并提交与新参数对应的整板说明。
            </div>
          )}
          {PRODUCT_CHECKS.map((q, idx) => (
            <div key={q.id} className="st-block stack-sm">
              <strong>{idx + 1}. {q.title}：{q.prompt}</strong>
              <div className="stack-sm">
                {q.options.map((opt, optIdx) => (
                  <label key={opt} className="flex-row" style={{ gap: '8px', cursor: 'pointer', fontSize: '13.5px' }}>
                    <input
                      type="radio"
                      name={`prod-${q.id}`}
                      checked={st.chosen[idx] === String(optIdx)}
                      onChange={() => save(st.update(1 + idx, String(optIdx)))}
                    />
                    <span>{opt}</span>
                  </label>
                ))}
              </div>
              {st.submitted && (
                <div className={`callout ${st.marks[idx] ? 'callout-green' : 'callout-amber'}`} style={{ marginTop: '4px' }}>
                  <b>{st.marks[idx] ? '通过' : '请复核'}：</b>{q.why}
                </div>
              )}
            </div>
          ))}

          <div className="st-grid st-three">
            <label className="st-field">
              四层板回流与分区说明（≥ 12 字）
              <textarea
                rows={3}
                maxLength={400}
                placeholder="写出 L2 地平面策略、+3V3_ANA 隔离位置及与 Buck SW/RS485 间距"
                value={st.layoutNote}
                onChange={e => save(st.update(6, e.target.value))}
              />
            </label>
            <label className="st-field">
              BOM 降额与替代料说明（≥ 12 字）
              <textarea
                rows={3}
                maxLength={400}
                placeholder="写出 R1/R2 精度温漂、C1 为何选 C0G 及运放 RRIO 备选料"
                value={st.bomNote}
                onChange={e => save(st.update(7, e.target.value))}
              />
            </label>
            <label className="st-field">
              首板上电与测点验证计划（≥ 12 字）
              <textarea
                rows={3}
                maxLength={400}
                placeholder="写出冷态阻值复核顺序、限流值及 TP_SENSE/TP_BUF 合格线"
                value={st.benchNote}
                onChange={e => save(st.update(8, e.target.value))}
              />
            </label>
          </div>

          <div className="st-bar">
            <div className="flex-row flex-wrap" style={{ gap: '8px' }}>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!st.ready}
                onClick={() => save(st.update(9, 'checked'))}
              >
                {st.passed ? <><CheckCircle2 size={15} /> 整板核对已通过</> : '提交整板设计自检'}
              </button>
              <button type="button" className="btn" onClick={() => preview(reviewPrompt)}>
                预览 AI 整板审图追问
              </button>
              <button type="button" className="btn" onClick={goScope}>
                下一步：导入示波器 CSV →
              </button>
              <button type="button" className="btn" onClick={goReview}>
                进入设计评审 →
              </button>
            </div>
            <small>整板自检通过后将自动汇入「高级工程师设计评审」证据链</small>
          </div>
        </div>
      </section>
    </div>
  );
}
