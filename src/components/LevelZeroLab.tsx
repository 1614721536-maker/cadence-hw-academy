import { useState } from 'react';
import { Download, RotateCcw, ShieldCheck } from 'lucide-react';
import {
  LEVEL_ZERO_BOM,
  LEVEL_ZERO_NETLIST_SAMPLE,
  levelZeroCsv,
  levelZeroDrcSampleText,
  levelZeroNetlistBundleText,
} from '../data/levelZeroBom';
import type { ExternalNetlistPayload } from './AutomationView';
import './levelZeroLab.css';

const csvHref = 'data:text/csv;charset=utf-8,' + encodeURIComponent(levelZeroCsv());
const netlistHref = 'data:text/plain;charset=utf-8,' + encodeURIComponent(levelZeroNetlistBundleText());
const drcHref = 'data:text/plain;charset=utf-8,' + encodeURIComponent(levelZeroDrcSampleText());

const STANDALONE_LAYOUT_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 430" width="600" height="430">
  <rect width="600" height="430" fill="#0f172a"/>
  <rect x="50" y="40" width="500" height="350" rx="10" fill="#132238" stroke="#38bdf8" stroke-width="2.5"/>
  <rect x="58" y="48" width="484" height="334" rx="6" fill="none" stroke="#334155" stroke-dasharray="5 4"/>
  <g fill="#0f172a" stroke="#94a3b8" stroke-width="2">
    <circle cx="85" cy="75" r="14"/><circle cx="515" cy="75" r="14"/>
    <circle cx="85" cy="355" r="14"/><circle cx="515" cy="355" r="14"/>
  </g>
  <rect x="252" y="84" width="76" height="52" rx="5" fill="#422006" fill-opacity="0.6" stroke="#f59e0b" stroke-dasharray="4 3"/>
  <g stroke="#f59e0b" stroke-width="4" fill="none" opacity="0.65">
    <path d="M100 196 H114 M156 196 H168 M214 196 H236"/>
    <path d="M290 176 V204 H356"/>
  </g>
  <g fill="#1e293b" stroke="#38bdf8" stroke-width="1.8">
    <rect x="64" y="168" width="36" height="94" rx="3"/>
    <rect x="114" y="184" width="42" height="24" rx="2"/>
    <rect x="168" y="182" width="46" height="28" rx="2"/>
    <rect x="272" y="114" width="36" height="18" rx="2" fill="#78350f"/>
    <rect x="260" y="134" width="60" height="36" rx="3"/>
    <rect x="236" y="208" width="34" height="22" rx="2"/>
    <rect x="236" y="248" width="34" height="22" rx="2"/>
    <rect x="286" y="204" width="44" height="28" rx="2"/>
    <rect x="286" y="248" width="34" height="22" rx="2"/>
    <rect x="368" y="108" width="56" height="56" rx="4"/>
    <circle cx="396" cy="136" r="14" fill="#0f172a"/>
    <rect x="356" y="198" width="34" height="22" rx="2"/>
    <rect x="404" y="198" width="34" height="22" rx="2"/>
    <rect x="356" y="248" width="34" height="22" rx="2"/>
    <rect x="404" y="244" width="38" height="30" rx="2"/>
    <rect x="448" y="118" width="42" height="22" rx="2"/>
    <rect x="448" y="152" width="42" height="22" rx="2"/>
    <rect x="448" y="258" width="42" height="22" rx="2"/>
    <rect x="448" y="292" width="42" height="22" rx="2"/>
    <rect x="498" y="148" width="44" height="134" rx="3"/>
  </g>
  <line x1="208" y1="184" x2="208" y2="208" stroke="#f59e0b" stroke-width="3"/>
  <line x1="485" y1="154" x2="485" y2="172" stroke="#ef4444" stroke-width="3"/>
  <line x1="485" y1="294" x2="485" y2="312" stroke="#22c55e" stroke-width="3"/>
  <g font-family="monospace" font-size="11" fill="#e2e8f0" text-anchor="middle">
    <text x="300" y="24">50 mm (Top Silkscreen Reference)</text>
    <text x="290" y="105" fill="#fbbf24">3V3 Tab</text>
    <text x="82" y="158">J1</text><text x="82" y="200">1:5V</text><text x="82" y="242">2:G</text>
    <text x="135" y="200">F1</text><text x="188" y="200">D1</text>
    <text x="290" y="156">U1</text>
    <text x="253" y="223">C1</text><text x="253" y="263">C2</text>
    <text x="309" y="222">C3</text><text x="292" y="222" fill="#fbbf24">+</text><text x="303" y="263">C4</text>
    <text x="396" y="140">SW1</text>
    <text x="373" y="213">R2</text><text x="421" y="213">C5</text>
    <text x="373" y="263">R1</text><text x="423" y="263">Q1</text>
    <text x="469" y="133">R3</text><text x="465" y="167">LED1</text>
    <text x="469" y="273">R4</text><text x="465" y="307">LED2</text>
    <text x="520" y="138">J2</text><text x="520" y="178">1:5V</text><text x="520" y="218">2:3V3</text><text x="520" y="258">3:G</text>
    <text x="300" y="370" fill="#94a3b8">L2 Bottom: Solid GND Dynamic Shape (12/24 mil vias near GND pads)</text>
    <text x="300" y="414" fill="#94a3b8">Level 0 Reference Layout (50 mm x 35 mm, 18 RefDes, 4x M3)</text>
  </g>
</svg>`;
const layoutSvgHref = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(STANDALONE_LAYOUT_SVG);

interface LevelZeroPartsProps {
  onOpenInAuditor?: (payload: ExternalNetlistPayload) => void;
}

export function LevelZeroParts({ onOpenInAuditor }: LevelZeroPartsProps) {
  return (
    <div className="l0-parts card-elevated">
      <div className="l0-parts-actions">
        <a href={csvHref} download="Level0-BOM.csv" className="btn btn-sm">
          <Download size={14} /> 下载 BOM · CSV
        </a>
        <a href={netlistHref} download="Level0-orcad-netlist-sample.txt" className="btn btn-sm">
          <Download size={14} /> 下载 OrCAD 网表示例
        </a>
        <a href={layoutSvgHref} download="Level0-layout-reference.svg" className="btn btn-sm">
          <Download size={14} /> 下载布局对照图 · SVG
        </a>
        <a href={drcHref} download="Level0-DRC-template.txt" className="btn btn-sm">
          <Download size={14} /> 下载 DRC 核对样本
        </a>
        {onOpenInAuditor && (
          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={() =>
              onOpenInAuditor({
                ...LEVEL_ZERO_NETLIST_SAMPLE,
                label:
                  'Level 0 参考网表（18 个位号）· 预期 0 条致命错；R07 提示用于提醒切勿断电时从 J2.2 倒灌外部 3.3 V。',
                nonce: Date.now(),
              })
            }
          >
            <ShieldCheck size={14} /> 在审图器中打开 Level 0 网表
          </button>
        )}
      </div>
      <details>
        <summary>参考物料表 · {LEVEL_ZERO_BOM.length} 个位号（与原理图/网表/布局图同源）</summary>
        <p className="text-muted">
          每行一件。封装栏是参考规格，画板前须与实物、器件手册和本地封装库核对。
          本版 C3 采用 3528 B 固体钽，已有 0805 焊盘的设计须重新核对。
        </p>
        <div className="table-wrap">
          <table className="data-table" aria-label="Level 0 参考物料表">
            <thead>
              <tr><th>位号</th><th>型号或规格</th><th>参考封装</th><th>连线核对</th></tr>
            </thead>
            <tbody>
              {LEVEL_ZERO_BOM.map(p => (
                <tr key={p.ref}>
                  <td className="text-accent mono">{p.ref}</td>
                  <td>{p.value}</td>
                  <td>{p.pkg}</td>
                  <td>{p.wiring}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

type EntryNet = 'ALL' | 'VIN_5V_RAW' | 'FUSE_OUT' | '5V_IN' | 'GND';
const ENTRY_NETS: { id: EntryNet; label: string }[] = [
  { id: 'ALL', label: '全部网络' },
  { id: 'VIN_5V_RAW', label: 'VIN_5V_RAW' },
  { id: 'FUSE_OUT', label: 'FUSE_OUT' },
  { id: '5V_IN', label: '5V_IN' },
  { id: 'GND', label: 'GND' },
];

export function PowerEntryDrawing() {
  const [focusNet, setFocusNet] = useState<EntryNet>('ALL');
  const netColor = (net: Exclude<EntryNet, 'ALL'>) =>
    focusNet === 'ALL' ? 'var(--accent)' : focusNet === net ? 'var(--amber)' : 'var(--border)';
  const netWidth = (net: Exclude<EntryNet, 'ALL'>) => (focusNet === net ? 3.5 : 2);

  return (
    <figure className="l0-drawing">
      <div className="l0-net-bar">
        <span>突出当前网络：</span>
        {ENTRY_NETS.map((n) => (
          <button
            key={n.id}
            type="button"
            className={`btn btn-sm ${focusNet === n.id ? 'btn-primary' : 'btn-ghost'}`}
            style={{ padding: '2px 8px', fontSize: '11.5px' }}
            onClick={() => setFocusNet(n.id)}
          >
            {n.label}
          </button>
        ))}
      </div>
      <svg viewBox="0 0 424 125" role="img" aria-label="本板 5 V 入口，J1 的 1 脚经 F1 和 D1 阳极到阴极，输出为 5V_IN。2 脚接地。">
        <g stroke="var(--accent)" strokeWidth="2" fill="none">
          <rect x="12" y="30" width="54" height="82" rx="6" />
          <path d="M66 49 H118" stroke={netColor('VIN_5V_RAW')} strokeWidth={netWidth('VIN_5V_RAW')} />
          <path d="M174 49 H216" stroke={netColor('FUSE_OUT')} strokeWidth={netWidth('FUSE_OUT')} />
          <path d="M240 49 H397" stroke={netColor('5V_IN')} strokeWidth={netWidth('5V_IN')} />
          <rect x="118" y="40" width="56" height="18" rx="2" />
          <path d="M216 33 V65 L240 49 Z" fill="var(--accent-soft)" />
          <path d="M249 36 V31 H240 V67 H231 V62" stroke="var(--amber)" strokeWidth="3" />
          <circle cx="397" cy="49" r="3" fill={netColor('5V_IN')} stroke={netColor('5V_IN')} />
          <path
            d="M66 92 H100 V101 M88 101 H112 M92 106 H108 M96 111 H104"
            stroke={netColor('GND')}
            strokeWidth={netWidth('GND')}
          />
        </g>
        <text x="39" y="20">J1</text>
        <text x="39" y="54">1</text><text x="39" y="97">2</text>
        <text x="92" y="37" fill={focusNet === 'VIN_5V_RAW' ? 'var(--amber)' : undefined}>5 V</text>
        <text x="146" y="28">F1</text>
        <text x="146" y="78">500 mA</text>
        <text x="230" y="20">D1 · SS14</text>
        <text x="203" y="40">A</text>
        <text x="263" y="40" fill="var(--amber)">K</text>
        <text x="353" y="38" fill={focusNet === '5V_IN' ? 'var(--amber)' : 'var(--accent)'}>5V_IN</text>
        <text x="146" y="107" fill={focusNet === 'GND' ? 'var(--amber)' : undefined}>GND</text>
        <text x="288" y="93" fill="var(--amber)">阴极色带朝向输出</text>
      </svg>
      <figcaption>
        以 J1.2 为参考地。若 J1.1 有 5 V 而 5V_IN 接近 0 V，先比较 F1 两端，再核对 D1 方向和后级负载。
        （当前仅画 5 V 本板入口；24 V 系统才需改看上方可选的 PMOS 防反接对比方案。）
      </figcaption>
    </figure>
  );
}

export function LevelZeroLayoutDrawing() {
  return (
    <figure className="l0-drawing l0-drawing--wide" data-testid="l0-layout-drawing">
      <svg
        viewBox="0 0 600 430"
        role="img"
        aria-label="Level 0 50mm 乘 35mm 双层板 Allegro 布局参考图，包含全部 18 个位号和四角 M3 定位孔。"
      >
        <rect x="50" y="40" width="500" height="350" rx="10" fill="var(--surface-2)" stroke="var(--accent)" strokeWidth="2.2" />
        <rect x="58" y="48" width="484" height="334" rx="6" fill="none" stroke="var(--border)" strokeDasharray="5 4" />
        {/* Corner M3 mounting holes */}
        <g fill="var(--panel)" stroke="var(--muted)" strokeWidth="1.8">
          <circle cx="85" cy="75" r="14" />
          <circle cx="515" cy="75" r="14" />
          <circle cx="85" cy="355" r="14" />
          <circle cx="515" cy="355" r="14" />
        </g>
        <text x="122" y="79" fill="var(--muted)">M3</text>
        <text x="478" y="79" fill="var(--muted)">M3</text>
        {/* U1 Tab 3V3 thermal pour */}
        <rect
          x="252"
          y="84"
          width="76"
          height="52"
          rx="5"
          fill="var(--accent-soft)"
          stroke="var(--amber)"
          strokeDasharray="4 3"
        />
        <text x="290" y="102" fill="var(--amber)">3V3 Tab</text>
        {/* 25 mil power path hints */}
        <g stroke="var(--amber)" strokeWidth="3.5" fill="none" opacity="0.55">
          <path d="M100 196 H114 M156 196 H168 M214 196 H236" />
          <path d="M290 176 V204 M290 190 H356" />
        </g>
        {/* 18 RefDes footprints */}
        <g fill="var(--panel)" stroke="var(--accent)" strokeWidth="1.6">
          <rect x="64" y="168" width="36" height="94" rx="3" />
          <rect x="114" y="184" width="42" height="24" rx="2" />
          <rect x="168" y="182" width="46" height="28" rx="2" />
          <rect x="272" y="114" width="36" height="18" rx="2" fill="var(--accent-soft)" />
          <rect x="260" y="134" width="60" height="36" rx="3" />
          <rect x="236" y="208" width="34" height="22" rx="2" />
          <rect x="236" y="248" width="34" height="22" rx="2" />
          <rect x="286" y="204" width="44" height="28" rx="2" />
          <rect x="286" y="248" width="34" height="22" rx="2" />
          <rect x="368" y="108" width="56" height="56" rx="4" />
          <circle cx="396" cy="136" r="14" fill="var(--surface-2)" />
          <rect x="356" y="198" width="34" height="22" rx="2" />
          <rect x="404" y="198" width="34" height="22" rx="2" />
          <rect x="356" y="248" width="34" height="22" rx="2" />
          <rect x="404" y="244" width="38" height="30" rx="2" />
          <rect x="448" y="118" width="42" height="22" rx="2" />
          <rect x="448" y="152" width="42" height="22" rx="2" />
          <rect x="448" y="258" width="42" height="22" rx="2" />
          <rect x="448" y="292" width="42" height="22" rx="2" />
          <rect x="498" y="148" width="44" height="134" rx="3" />
        </g>
        {/* Polarity stripes */}
        <line x1="208" y1="184" x2="208" y2="208" stroke="var(--amber)" strokeWidth="3" />
        <line x1="485" y1="154" x2="485" y2="172" stroke="var(--red)" strokeWidth="3" />
        <line x1="485" y1="294" x2="485" y2="312" stroke="var(--green)" strokeWidth="3" />
        {/* Labels */}
        <text x="300" y="25" fill="var(--muted)">← 50 mm →</text>
        <text x="26" y="215" fill="var(--muted)" transform="rotate(-90 26 215)">← 35 mm →</text>
        <text x="82" y="158">J1</text>
        <text x="82" y="199">1:5V</text>
        <text x="82" y="242">2:G</text>
        <text x="135" y="200">F1</text>
        <text x="188" y="200">D1</text>
        <text x="208" y="175" fill="var(--amber)">K</text>
        <text x="290" y="156">U1</text>
        <text x="253" y="223">C1</text>
        <text x="253" y="263">C2</text>
        <text x="311" y="222">C3</text>
        <text x="293" y="222" fill="var(--amber)">+</text>
        <text x="303" y="263">C4</text>
        <text x="396" y="140">SW1</text>
        <text x="373" y="213">R2</text>
        <text x="421" y="213">C5</text>
        <text x="373" y="263">R1</text>
        <text x="423" y="263">Q1</text>
        <text x="469" y="133">R3</text>
        <text x="465" y="167">LED1</text>
        <text x="469" y="273">R4</text>
        <text x="465" y="307">LED2</text>
        <text x="520" y="138">J2</text>
        <text x="520" y="178">1:5V</text>
        <text x="520" y="218">2:3V3</text>
        <text x="520" y="258">3:G</text>
        <text x="150" y="330" fill="var(--muted)">1. 入口保护</text>
        <text x="275" y="330" fill="var(--muted)">2. 3.3V 稳压</text>
        <text x="385" y="330" fill="var(--muted)">3. 按键开关</text>
        <text x="468" y="330" fill="var(--muted)">4. 指示</text>
        <text x="300" y="370" fill="var(--muted)">L2 底层完整铺设 GND 动态铜皮（GND 焊盘就近打 12/24 mil 过孔）</text>
        <text x="300" y="414" fill="var(--muted)">布局示意图（仅用于分区与流向对照，实际封装焊盘以本地库为准）</text>
      </svg>
      <figcaption>
        全部 {LEVEL_ZERO_BOM.length} 个位号按信号流从左到右排列；注意 C1/C2 紧贴 U1.3、C3/C4 紧贴 U1.2，
        U1 顶部 Tab 散热铜皮必须赋网 3V3，严禁连到 GND。
      </figcaption>
    </figure>
  );
}

const probes = ['J2.2 · 3V3', 'KEY_SIG', 'Q1.1 · G'];
const cases = [
  {
    readings: ['3.30', '3.30', '0.00'],
    answer: 1,
    needsR1Circle: true,
    explanation:
      'KEY_SIG 为 3.30 V，Q1.G 为 0.00 V。先断电、确认放电、松开 SW1，再用电阻档测量，每次等读数稳定。① 测 R1 两焊盘，正常约 100 Ω，OL 提示电阻开路或虚焊。② 测 Q1.G 对 GND，只有 SW1 断开且其他并联通路可忽略时，正常板才约为 R1 + R2 = 10.1 kΩ。若 R1 正常而栅极对地接近表笔短接读数，查栅源短路或连锡。本组模拟 R1 开路，栅极经电压表内阻放电。',
  },
  {
    readings: ['3.30', '0.00', '0.00'],
    answer: 0,
    needsR1Circle: false,
    explanation:
      '3V3 正常，按住 SW1 后 KEY_SIG 仍为低电平。先确认 SW1 输入端是否有 3.3 V，再断电并确认放电，按器件引脚图核对按下和松开时的触点通断。四脚按键要区分内部常通脚与按下才接通的脚。本组模拟 SW1 触点开路，R2 将 KEY_SIG 拉低。',
  },
  {
    readings: ['3.30', '3.30', '3.30'],
    answer: 2,
    needsR1Circle: false,
    explanation:
      '栅极相对源极已有 3.3 V，前级驱动正常。继续比较 5V_IN、R4 两端和 Q1 漏极电位，区分供电、灯路（LED2 反贴/开路）与开关管异常。仅凭这三个读数，不能断定 LED2 损坏。',
  },
];

const choices = ['先查 SW1 供电与触点', '先查 R1 与栅极通路', '继续查 LED2 支路和 Q1 漏源回路'];

function DriveDrawing({
  active,
  canProbe,
  onProbe,
  highlightR1,
  canCircleR1,
  onToggleR1,
}: {
  active: number;
  canProbe: boolean;
  onProbe: (index: number) => void;
  highlightR1: boolean;
  canCircleR1: boolean;
  onToggleR1: () => void;
}) {
  return (
    <figure className="l0-drawing">
      <svg viewBox="0 0 424 156" role="img" aria-label="按住 SW1，3V3 接通 KEY_SIG，经 R1 驱动 Q1。R2 和 C5 从 KEY_SIG 并联到地。">
        <g stroke="var(--accent)" strokeWidth="2" fill="none">
          <path d="M38 49 H214 M267 49 H338 M137 49 V82 M137 114 V132 H372 V97 M184 49 V94 M184 102 V132" />
          <path d="M174 94 H194 M174 102 H194 M245 132 V138 M233 138 H257 M237 143 H253 M241 148 H249" />
          <rect x="214" y="41" width="53" height="16" />
          <rect x="129" y="82" width="16" height="32" />
          <rect x="338" y="31" width="68" height="66" rx="5" />
          <path d="M372 31 V21" />
          <circle cx="184" cy="49" r="3" fill="var(--accent)" />
          <circle cx="184" cy="132" r="3" fill="var(--accent)" />
          <path d="M71 49 H107" strokeWidth="4" stroke="var(--green)" />
        </g>
        {highlightR1 && (
          <g data-testid="r1-circle-ring">
            <path d="M137 49 H338" stroke="var(--amber)" strokeWidth="4" fill="none" opacity="0.65" />
            <ellipse
              cx="241"
              cy="49"
              rx="42"
              ry="15"
              fill="none"
              stroke="var(--amber)"
              strokeWidth="2.5"
              strokeDasharray="5 3"
            />
          </g>
        )}
        {canCircleR1 && (
          <rect
            x="195"
            y="28"
            width="92"
            height="42"
            fill="transparent"
            style={{ cursor: 'pointer' }}
            onClick={onToggleR1}
          >
            <title>点击圈出或取消圈出 R1 与连接路径</title>
          </rect>
        )}
        <text x="38" y="29">3V3</text>
        <text x="89" y="29">SW1</text>
        <text x="155" y="29">KEY_SIG</text>
        <text x="241" y="25" fill={highlightR1 ? 'var(--amber)' : undefined}>R1</text>
        <text x="241" y="79">100 Ω</text>
        <text x="309" y="29">Q1.G</text>
        <text x="365" y="14">LED2.K</text>
        <text x="372" y="51">G · D</text>
        <text x="372" y="70" fill="var(--accent)">Q1</text>
        <text x="372" y="89">S</text>
        <text x="76" y="104">R2 · 10 kΩ</text>
        <text x="244" y="104">C5 · 0.1 µF</text>
        <text x="316" y="149">GND</text>
        {[38, 137, 309].map((x, i) => (
          <g
            key={x}
            className={canProbe ? 'l0-probe-dot' : undefined}
            onClick={() => canProbe && onProbe(i)}
          >
            <circle cx={x} cy="49" r="14" fill="transparent" />
            <circle
              cx={x}
              cy="49"
              r={active === i ? 8 : 5}
              stroke="var(--panel)"
              strokeWidth="1.5"
              fill={active === i ? 'var(--amber)' : 'var(--accent)'}
            />
          </g>
        ))}
      </svg>
    </figure>
  );
}

export function ProbePractice() {
  const [caseIndex, setCaseIndex] = useState(0);
  const [prediction, setPrediction] = useState('');
  const [measured, setMeasured] = useState<number[]>([]);
  const [r1Circled, setR1Circled] = useState(false);
  const [choice, setChoice] = useState<number | null>(null);
  const exercise = cases[caseIndex];
  const ready = prediction === '3.3 V';
  const complete = choice === exercise.answer;
  const allMeasured = measured.length === probes.length;

  function start(index: number) {
    setCaseIndex(index);
    setMeasured([]);
    setPrediction('');
    setR1Circled(false);
    setChoice(null);
  }

  function recordProbe(i: number) {
    setMeasured((prev) => [...prev.filter((p) => p !== i), i]);
  }

  function pickChoice(i: number) {
    setChoice(i);
    if (i === exercise.answer && exercise.needsR1Circle) {
      setR1Circled(true);
    }
  }

  return (
    <div className="l0-practice stack-md">
      <div className="flex-between flex-wrap">
        <h3 className="card-title">按住 SW1，LED1 亮，LED2 不亮</h3>
        <span className="badge badge-accent">模拟排故 {caseIndex + 1} / {cases.length}</span>
      </div>
      <p className="text-muted">虚拟万用表置直流电压档，黑表笔接 J2.3（GND）。已知 Q1 源极接地正常，所有读数均为模拟数据。</p>
      <DriveDrawing
        active={measured[measured.length - 1]}
        canProbe={ready}
        onProbe={recordProbe}
        highlightR1={r1Circled}
        canCircleR1={allMeasured && exercise.needsR1Circle}
        onToggleR1={() => setR1Circled((v) => !v)}
      />
      <strong>1 · 正常板按住 SW1 后，Q1 栅极稳态电压约为多少？</strong>
      <div className="flex-row flex-wrap">
        {['0 V', '3.3 V', '5 V'].map(v => (
          <button key={v} type="button" className={prediction === v ? 'btn btn-primary' : 'btn'}
            aria-pressed={prediction === v} disabled={ready && prediction !== v}
            onClick={() => setPrediction(v)}>{v}</button>
        ))}
      </div>
      <div role="status">
        {prediction && (ready
          ? '正确。按住 SW1 时，R1 中的稳态栅极电流很小，压降接近零。'
          : '再看 SW1 左侧的电源网。5V_IN 给灯路供电，松开按键后 R2 才将栅极拉低。')}
      </div>
      {ready && (
        <>
          <strong>2 · 点击下方按钮或直接点击图上蓝点，测量故障板三处电压</strong>
          <div className="l0-probes" aria-live="polite">
            {probes.map((name, i) => (
              <button key={name} type="button" className="btn"
                aria-pressed={measured[measured.length - 1] === i}
                onClick={() => recordProbe(i)}>
                {name}
                <b className="mono">{measured.includes(i) ? exercise.readings[i] + ' V' : '点按测量'}</b>
              </button>
            ))}
          </div>
          {allMeasured && (
            <>
              {exercise.needsR1Circle && (
                <div className="flex-row flex-wrap" style={{ gap: '8px' }}>
                  <button
                    type="button"
                    className={`btn btn-sm ${r1Circled ? 'btn-success' : 'btn-primary'}`}
                    onClick={() => setR1Circled((v) => !v)}
                  >
                    {r1Circled ? '已圈出 R1 及 KEY_SIG → Q1.G 路径' : '在图上圈出 R1 及连接路径'}
                  </button>
                  <span className="text-muted" style={{ fontSize: '12px' }}>
                    也可直接点击上方原理图中的 R1 电阻区域。
                  </span>
                </div>
              )}
              <strong>3 · 根据这些读数，下一步查哪里？</strong>
              <div className="flex-row flex-wrap">
                {choices.map((label, i) => (
                  <button key={label} type="button" disabled={complete && choice !== i}
                    className={choice === i ? (complete ? 'btn btn-success' : 'btn btn-primary') : 'btn'}
                    onClick={() => pickChoice(i)}>{label}</button>
                ))}
              </div>
              {choice !== null && (
                <div role="status" className={complete ? 'callout callout-green' : 'callout callout-amber'}>
                  {complete ? exercise.explanation : '沿 3V3 → KEY_SIG → Q1.G 比较，哪个位置开始偏离正常电压？若三点都正常，再检查负载回路。'}
                </div>
              )}
            </>
          )}
        </>
      )}
      <div className="flex-between flex-wrap">
        <button type="button" className="btn" onClick={() => start(caseIndex)}><RotateCcw size={14} /> 重做本题</button>
        {complete && <button type="button" className="btn btn-primary" onClick={() => start((caseIndex + 1) % cases.length)}>
          {caseIndex + 1 === cases.length ? '完成练习 · 再来一轮' : '下一组读数'}
        </button>}
      </div>
    </div>
  );
}
