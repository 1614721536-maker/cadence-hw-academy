import React from 'react';
import type { SeniorTopicId } from '../../types';
import { ELEV, GND_COL, MUTED, PANEL, PWR, SIG, WARN, WIRE } from './SchematicPrimitives';

export const SeniorTopicDiagram: React.FC<{ topicId: SeniorTopicId }> = ({ topicId }) => {
  switch (topicId) {
    /* SR-01: Bode Plot (Gain / Phase Margin + RHPZ) */
    case 'sr-bode-stability':
      return (
        <svg viewBox="0 0 920 310" role="img" aria-label="Bode 环路增益与相位裕度图解">
          {/* Gain Panel */}
          <rect x={24} y={18} width={872} height={128} rx={8} fill={PANEL} stroke={MUTED} strokeWidth={1.1} />
          <text x={38} y={36} fill={SIG} fontSize={10.5} fontFamily="var(--font-mono)" fontWeight={700}>
            幅频曲线 |T(jω)| (dB) — 穿越 0 dB 斜率须 ≈ −20 dB/dec
          </text>
          {/* 0 dB reference line */}
          <line x1={74} y1={98} x2={866} y2={98} stroke={MUTED} strokeWidth={1.2} strokeDasharray="5 4" />
          <text x={66} y={102} textAnchor="end" fill={WIRE} fontSize={9.5} fontFamily="var(--font-mono)">0 dB</text>
          <text x={66} y={56} textAnchor="end" fill={MUTED} fontSize={9} fontFamily="var(--font-mono)">+40</text>
          <text x={66} y={136} textAnchor="end" fill={MUTED} fontSize={9} fontFamily="var(--font-mono)">−40</text>
          {/* Stable -20 dB/dec curve */}
          <path d="M 88 46 L 260 66 L 510 98 L 690 120 L 840 138" fill="none" stroke={SIG} strokeWidth={2.6} />
          {/* RHPZ uplift (dashed warn) */}
          <path d="M 510 98 Q 610 104 710 94 L 830 116" fill="none" stroke={WARN} strokeWidth={1.8} strokeDasharray="5 3" />
          <text x={732} y={84} fill={WARN} fontSize={9} fontFamily="var(--font-mono)" fontWeight={700}>RHPZ 增益上翘!</text>
          <text x={190} y={54} fill={SIG} fontSize={9} fontFamily="var(--font-mono)">高直流增益 (稳压准)</text>
          <text x={356} y={72} fill={SIG} fontSize={9} fontFamily="var(--font-mono)">−20 dB/dec 黄金区</text>

          {/* Phase Panel */}
          <rect x={24} y={160} width={872} height={132} rx={8} fill={PANEL} stroke={MUTED} strokeWidth={1.1} />
          <text x={38} y={178} fill={GND_COL} fontSize={10.5} fontFamily="var(--font-mono)" fontWeight={700}>
            相频曲线 ∠T(jω) (deg) — f_c 处距 −180° 须留 PM ≥ 45°（推荐 50°~65°）
          </text>
          {/* Shared vertical frequency markers (drawn above both panel backgrounds) */}
          <line x1={510} y1={42} x2={510} y2={282} stroke={GND_COL} strokeWidth={1.3} strokeDasharray="4 3" />
          <circle cx={510} cy={98} r={4.5} fill={GND_COL} />
          <text x={510} y={84} textAnchor="middle" fill={GND_COL} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>穿越 f_c</text>
          <line x1={690} y1={42} x2={690} y2={282} stroke={PWR} strokeWidth={1.3} strokeDasharray="4 3" />
          <line x1={690} y1={98} x2={690} y2={120} stroke={PWR} strokeWidth={3} />
          <text x={700} y={114} fill={PWR} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>GM ≥ 10 dB</text>
          {/* -180 deg red dashed line */}
          <line x1={74} y1={258} x2={866} y2={258} stroke={WARN} strokeWidth={1.4} strokeDasharray="6 4" />
          <text x={66} y={262} textAnchor="end" fill={WARN} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>−180°</text>
          <text x={66} y={208} textAnchor="end" fill={MUTED} fontSize={9} fontFamily="var(--font-mono)">−90°</text>
          {/* Stable phase curve */}
          <path d="M 88 206 C 240 206, 310 226, 400 218 C 460 214, 520 222, 690 258 L 840 278" fill="none" stroke={GND_COL} strokeWidth={2.6} />
          {/* RHPZ phase crash */}
          <path d="M 480 218 C 560 232, 620 264, 710 284" fill="none" stroke={WARN} strokeWidth={1.8} strokeDasharray="5 3" />
          <text x={524} y={282} fill={WARN} fontSize={8.8} fontFamily="var(--font-mono)" fontWeight={700}>RHPZ 倒扣 −90° (不可抵消!)</text>
          {/* PM arrow at fc */}
          <circle cx={510} cy={222} r={4.5} fill={GND_COL} />
          <line x1={510} y1={222} x2={510} y2={258} stroke={GND_COL} strokeWidth={3.2} />
          <text x={518} y={248} fill={GND_COL} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>PM ≥ 45°</text>
          <circle cx={690} cy={258} r={4.5} fill={PWR} />
          <text x={700} y={252} fill={PWR} fontSize={9} fontFamily="var(--font-mono)">f_−180°</text>
          <text x={352} y={200} fill={GND_COL} fontSize={8.8} fontFamily="var(--font-mono)">Type II/III 零点相位抬升峰</text>
          <text x={854} y={284} textAnchor="end" fill={MUTED} fontSize={9} fontFamily="var(--font-mono)">频率 f (对数轴) →</text>
        </svg>
      );

    /* SR-02: DDR3/4 Fly-by + Via Stub Backdrill */
    case 'sr-highspeed-ddr-serdes':
      return (
        <svg viewBox="0 0 920 310" role="img" aria-label="DDR Fly-by 拓扑与过孔残桩背钻图解">
          {/* Left: DDR Fly-by */}
          <rect x={20} y={18} width={508} height={274} rx={8} fill={PANEL} stroke={SIG} strokeWidth={1.3} />
          <text x={36} y={40} fill={SIG} fontSize={11} fontFamily="var(--font-mono)" fontWeight={700}>
            DDR3/4 Fly-by 菊花链 + 末端 VTT (Source/Sink)
          </text>
          {/* SoC */}
          <rect x={36} y={84} width={78} height={154} rx={6} fill={ELEV} stroke={SIG} strokeWidth={2} />
          <text x={75} y={156} textAnchor="middle" fill={WIRE} fontSize={10.5} fontFamily="var(--font-mono)" fontWeight={700}>SoC</text>
          <text x={75} y={172} textAnchor="middle" fill={SIG} fontSize={8.2} fontFamily="var(--font-mono)">写均衡</text>
          {/* Fly-by ADD/CMD/CK bus */}
          <line x1={114} y1={108} x2={446} y2={108} stroke={WARN} strokeWidth={2.6} />
          <text x={268} y={96} textAnchor="middle" fill={WARN} fontSize={8.8} fontFamily="var(--font-mono)" fontWeight={700}>
            ADD / CMD / CK (Fly-by 一条龙 · 短分支)
          </text>
          {/* 4 DRAM chips */}
          {[150, 224, 298, 372].map((dx, i) => (
            <g key={dx}>
              <line x1={dx + 24} y1={108} x2={dx + 24} y2={126} stroke={WARN} strokeWidth={1.8} />
              <circle cx={dx + 24} cy={108} r={3} fill={WARN} />
              <rect x={dx} y={126} width={48} height={46} rx={4} fill={ELEV} stroke={GND_COL} strokeWidth={1.6} />
              <text x={dx + 24} y={152} textAnchor="middle" fill={WIRE} fontSize={8.8} fontFamily="var(--font-mono)" fontWeight={700}>
                U{i + 1}
              </text>
              {/* Point-to-point DQ/DQS */}
              <path
                d={`M 114 ${194 + i * 11} L ${dx + 24} ${194 + i * 11} L ${dx + 24} 172`}
                fill="none"
                stroke={GND_COL}
                strokeWidth={1.5}
              />
            </g>
          ))}
          <text x={290} y={248} textAnchor="middle" fill={GND_COL} fontSize={8.8} fontFamily="var(--font-mono)">
            DQ / DQS 点对点短距 + ODT 片内终结 (开机 Write Leveling 对齐 CK)
          </text>
          {/* VTT Termination */}
          <rect x={446} y={96} width={22} height={24} rx={3} fill={ELEV} stroke={PWR} strokeWidth={1.6} />
          <text x={457} y={111} textAnchor="middle" fill={PWR} fontSize={7.2} fontFamily="var(--font-mono)">R_T</text>
          <line x1={468} y1={108} x2={492} y2={108} stroke={PWR} strokeWidth={2} />
          <text x={488} y={90} textAnchor="end" fill={PWR} fontSize={9} fontFamily="var(--font-mono)" fontWeight={700}>VTT</text>
          <text x={498} y={134} textAnchor="end" fill={MUTED} fontSize={7.8} fontFamily="var(--font-mono)">须能灌能拉!</text>
          <text x={274} y={274} textAnchor="middle" fill={MUTED} fontSize={8.3} fontFamily="var(--font-mono)">
            绝不用普通 LDO 供 VTT（推荐 TPS51200 双向稳压）
          </text>

          {/* Right: Via Stub vs Backdrill */}
          <rect x={546} y={18} width={354} height={274} rx={8} fill={PANEL} stroke={WARN} strokeWidth={1.3} />
          <text x={562} y={40} fill={WARN} fontSize={11} fontFamily="var(--font-mono)" fontWeight={700}>
            过孔残桩 (Via Stub) vs 背钻 (Backdrill)
          </text>
          {/* PCB stackup layers */}
          {[
            [76, 'L1'],
            [114, 'L3'],
            [152, 'L5'],
            [190, 'L8'],
            [228, 'L10'],
          ].map(([ly, lbl]) => (
            <g key={String(lbl)}>
              <line x1={572} y1={Number(ly)} x2={876} y2={Number(ly)} stroke={MUTED} strokeWidth={1} strokeOpacity={0.5} />
              <text x={567} y={Number(ly) + 3} textAnchor="end" fill={MUTED} fontSize={7.6} fontFamily="var(--font-mono)">
                {lbl}
              </text>
            </g>
          ))}
          {/* Bad through-hole stub */}
          <line x1={584} y1={76} x2={648} y2={76} stroke={SIG} strokeWidth={3} />
          <rect x={644} y={72} width={10} height={160} fill={WARN} fillOpacity={0.35} stroke={WARN} strokeWidth={1.8} />
          <line x1={654} y1={114} x2={704} y2={114} stroke={SIG} strokeWidth={3} />
          <text x={649} y={64} textAnchor="middle" fill={WARN} fontSize={8.5} fontFamily="var(--font-mono)" fontWeight={700}>未背钻 (危险)</text>
          <text x={662} y={176} fill={WARN} fontSize={8.3} fontFamily="var(--font-mono)">长悬空 Stub</text>
          <text x={662} y={190} fill={MUTED} fontSize={7.6} fontFamily="var(--font-mono)">λ/4 谐振陷波</text>
          {/* Good backdrilled via */}
          <line x1={742} y1={76} x2={804} y2={76} stroke={SIG} strokeWidth={3} />
          <rect x={800} y={72} width={10} height={54} fill={GND_COL} fillOpacity={0.4} stroke={GND_COL} strokeWidth={1.8} />
          <rect x={797} y={128} width={16} height={106} fill={ELEV} stroke={MUTED} strokeWidth={1.2} strokeDasharray="3 2" />
          <line x1={810} y1={114} x2={866} y2={114} stroke={SIG} strokeWidth={3} />
          <text x={805} y={64} textAnchor="middle" fill={GND_COL} fontSize={8.5} fontFamily="var(--font-mono)" fontWeight={700}>背钻切除</text>
          <text x={820} y={176} fill={GND_COL} fontSize={8.3} fontFamily="var(--font-mono)">钻掉铜柱</text>
          <text x={820} y={190} fill={MUTED} fontSize={7.6} fontFamily="var(--font-mono)">Stub ≤ 10mil</text>
          <text x={723} y={266} textAnchor="middle" fill={WIRE} fontSize={8.5} fontFamily="var(--font-mono)">
            省钱技巧：优先把 ≥5Gbps 换到靠近底层的 L8/L10 走线!
          </text>
        </svg>
      );

    /* SR-03: PDN Target Impedance + Thermal Resistance Ladder */
    case 'sr-pdn-thermal':
      return (
        <svg viewBox="0 0 920 310" role="img" aria-label="PDN 目标阻抗反谐振峰与热阻网络图解">
          {/* Left: PDN Impedance */}
          <rect x={20} y={18} width={500} height={274} rx={8} fill={PANEL} stroke={SIG} strokeWidth={1.3} />
          <text x={36} y={40} fill={SIG} fontSize={11} fontFamily="var(--font-mono)" fontWeight={700}>
            PDN 目标阻抗 Z_target 与反谐振峰陷阱
          </text>
          {/* Z_target line */}
          <line x1={68} y1={144} x2={496} y2={144} stroke={GND_COL} strokeWidth={2} strokeDasharray="6 4" />
          <text x={76} y={136} textAnchor="start" fill={GND_COL} fontSize={9.2} fontFamily="var(--font-mono)" fontWeight={700}>
            Z_target = (V_DD·Ripple%) / ΔI
          </text>
          {/* Axes */}
          <line x1={68} y1={62} x2={68} y2={252} stroke={MUTED} strokeWidth={1.4} />
          <line x1={68} y1={252} x2={496} y2={252} stroke={MUTED} strokeWidth={1.4} />
          <text x={58} y={70} textAnchor="end" fill={MUTED} fontSize={8.2} fontFamily="var(--font-mono)">100mΩ</text>
          <text x={58} y={148} textAnchor="end" fill={GND_COL} fontSize={8.5} fontFamily="var(--font-mono)">10mΩ</text>
          <text x={58} y={248} textAnchor="end" fill={MUTED} fontSize={8.5} fontFamily="var(--font-mono)">1mΩ</text>
          {/* Smooth flat well-damped curve */}
          <path d="M 74 220 C 120 200, 150 164, 210 176 C 260 186, 300 168, 360 178 C 410 186, 450 164, 490 154" fill="none" stroke={SIG} strokeWidth={2.6} />
          {/* Anti-resonance peak */}
          <path d="M 278 176 L 316 88 L 352 178" fill="none" stroke={WARN} strokeWidth={2.2} strokeDasharray="4 3" />
          <text x={316} y={78} textAnchor="middle" fill={WARN} fontSize={8.8} fontFamily="var(--font-mono)" fontWeight={700}>
            反谐振尖峰! (乱混超低 ESR)
          </text>
          {/* Frequency labels */}
          <text x={108} y={268} textAnchor="middle" fill={MUTED} fontSize={8} fontFamily="var(--font-mono)">VRM (kHz)</text>
          <text x={200} y={268} textAnchor="middle" fill={MUTED} fontSize={8} fontFamily="var(--font-mono)">Bulk (阻尼)</text>
          <text x={316} y={268} textAnchor="middle" fill={MUTED} fontSize={8} fontFamily="var(--font-mono)">MLCC 阵 (MHz)</text>
          <text x={442} y={268} textAnchor="middle" fill={MUTED} fontSize={8} fontFamily="var(--font-mono)">平面/片上 (100M+)</text>

          {/* Right: Thermal Ladder */}
          <rect x={540} y={18} width={360} height={274} rx={8} fill={PANEL} stroke={PWR} strokeWidth={1.3} />
          <text x={556} y={40} fill={PWR} fontSize={11} fontFamily="var(--font-mono)" fontWeight={700}>
            定量热阻网络 (等效欧姆定律)
          </text>
          {[
            { y: 66, label: 'T_J (芯片结温 · 核心红线)', col: WARN },
            { y: 122, label: 'T_C (底部壳温 / 焊盘)', col: PWR },
            { y: 178, label: 'T_S (散热器 / PCB 铜皮)', col: SIG },
            { y: 234, label: 'T_A (最高环境温度 · 非 25°C!)', col: GND_COL },
          ].map((n, i) => (
            <g key={n.label}>
              <rect x={574} y={n.y} width={220} height={32} rx={5} fill={ELEV} stroke={n.col} strokeWidth={1.7} />
              <text x={684} y={n.y + 20} textAnchor="middle" fill={WIRE} fontSize={8.8} fontFamily="var(--font-mono)" fontWeight={700}>
                {n.label}
              </text>
              {i < 3 && (
                <>
                  <line x1={684} y1={n.y + 32} x2={684} y2={n.y + 56} stroke={MUTED} strokeWidth={2.2} />
                  <text x={696} y={n.y + 48} fill={PWR} fontSize={8.5} fontFamily="var(--font-mono)" fontWeight={700}>
                    {i === 0 ? 'θ_JC' : i === 1 ? 'θ_CS (硅脂/过孔)' : 'θ_SA (散热器/风道)'}
                  </text>
                </>
              )}
            </g>
          ))}
          <rect x={808} y={66} width={78} height={68} rx={5} fill={ELEV} stroke={GND_COL} strokeWidth={1.5} strokeDasharray="3 2" />
          <text x={847} y={90} textAnchor="middle" fill={GND_COL} fontSize={8.2} fontFamily="var(--font-mono)" fontWeight={700}>实板测温</text>
          <text x={847} y={104} textAnchor="middle" fill={WIRE} fontSize={7.8} fontFamily="var(--font-mono)">用 Ψ_JT</text>
          <text x={847} y={118} textAnchor="middle" fill={MUTED} fontSize={7.4} fontFamily="var(--font-mono)">勿用 θ_JC!</text>
          <line x1={794} y1={82} x2={808} y2={82} stroke={GND_COL} strokeWidth={1.5} />
        </svg>
      );

    /* SR-04: EMC Spectrum Root-Cause Map */
    case 'sr-emc-debug-sop':
      return (
        <svg viewBox="0 0 920 310" role="img" aria-label="EMC 传导与辐射超标频点反推频谱图">
          <rect x={20} y={18} width={880} height={274} rx={8} fill={PANEL} stroke={MUTED} strokeWidth={1.2} />
          <text x={38} y={40} fill={WARN} fontSize={11} fontFamily="var(--font-mono)" fontWeight={700}>
            EMC 频谱指纹反推图 (150 kHz → 1 GHz) · 宽带查电源 / 窄带查时钟 / 30~200MHz 查线缆
          </text>
          {/* Zone divider CE vs RE */}
          <rect x={60} y={56} width={280} height={192} fill={SIG} fillOpacity={0.05} />
          <rect x={340} y={56} width={530} height={192} fill={PWR} fillOpacity={0.04} />
          <line x1={340} y1={52} x2={340} y2={252} stroke={MUTED} strokeWidth={1.4} strokeDasharray="5 4" />
          <text x={200} y={72} textAnchor="middle" fill={SIG} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>传导 CE (150k~30MHz)</text>
          <text x={486} y={69} textAnchor="middle" fill={PWR} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>辐射 RE (30MHz~1GHz)</text>
          {/* Limit line + 6dB margin line */}
          <line x1={60} y1={116} x2={870} y2={116} stroke={WARN} strokeWidth={2} />
          <text x={866} y={110} textAnchor="end" fill={WARN} fontSize={8.5} fontFamily="var(--font-mono)" fontWeight={700}>认证红线 Limit</text>
          <line x1={60} y1={142} x2={870} y2={142} stroke={GND_COL} strokeWidth={1.3} strokeDasharray="4 3" />
          <text x={866} y={136} textAnchor="end" fill={GND_COL} fontSize={8.2} fontFamily="var(--font-mono)">−6 dB 量产安全线</text>
          {/* Baseline + features */}
          <path d="M 66 230 L 90 124 L 104 220 L 122 142 L 138 222 L 178 216 C 218 96, 274 96, 318 222 L 368 218 C 414 66, 488 66, 536 218 L 586 226 L 590 88 L 594 226 L 638 226 L 642 96 L 646 226 L 690 226 L 694 104 L 698 226 L 742 226 L 746 112 L 750 226 L 860 230" fill="none" stroke={SIG} strokeWidth={2.2} />
          {/* Callout labels */}
          <text x={112} y={102} textAnchor="middle" fill={WIRE} fontSize={8.2} fontFamily="var(--font-mono)">DM 开关基波</text>
          <text x={246} y={102} textAnchor="middle" fill={WIRE} fontSize={8.2} fontFamily="var(--font-mono)">CM 共模 (L_CM/CY)</text>
          <text x={452} y={92} textAnchor="middle" fill={WARN} fontSize={8.6} fontFamily="var(--font-mono)" fontWeight={700}>宽带鼓包: SW振铃+线缆</text>
          <text x={668} y={82} textAnchor="middle" fill={WARN} fontSize={8.6} fontFamily="var(--font-mono)" fontWeight={700}>等距窄带: 时钟 3f/5f/7f/9f</text>
          {/* Bottom freq axis */}
          <line x1={60} y1={248} x2={870} y2={248} stroke={MUTED} strokeWidth={1.4} />
          {[
            [68, '150kHz'],
            [180, '2MHz'],
            [340, '30MHz'],
            [452, '100MHz'],
            [590, '150M'],
            [642, '250M'],
            [694, '350M'],
            [746, '450M'],
            [854, '1GHz'],
          ].map(([x, lbl]) => (
            <text key={String(lbl)} x={Number(x)} y={266} textAnchor="middle" fill={MUTED} fontSize={8.2} fontFamily="var(--font-mono)">
              {lbl}
            </text>
          ))}
        </svg>
      );

    /* SR-05: Multi-Stage Surge Protection Cascade */
    case 'sr-ems-surge-esd':
      return (
        <svg viewBox="0 0 920 310" role="img" aria-label="三级协同防雷与安规爬电距离图解">
          <rect x={20} y={18} width={880} height={274} rx={8} fill={PANEL} stroke={WARN} strokeWidth={1.3} />
          <text x={38} y={40} fill={WARN} fontSize={11} fontFamily="var(--font-mono)" fontWeight={700}>
            三级协同防雷（粗防护 GDT → 退耦 → 精防护 TVS）与零残桩 ESD 直通
          </text>
          {/* J1 */}
          <rect x={44} y={100} width={76} height={82} rx={6} fill={ELEV} stroke={PWR} strokeWidth={2} />
          <text x={82} y={136} textAnchor="middle" fill={WIRE} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>J1 端口</text>
          <text x={82} y={154} textAnchor="middle" fill={WARN} fontSize={8} fontFamily="var(--font-mono)">±4kV 浪涌</text>
          {/* Main line */}
          <line x1={120} y1={140} x2={756} y2={140} stroke={PWR} strokeWidth={2.8} />
          {/* Stage 1: GDT */}
          <circle cx={230} cy={140} r={4} fill={WARN} />
          <line x1={230} y1={140} x2={230} y2={238} stroke={WARN} strokeWidth={3} />
          <rect x={182} y={168} width={96} height={42} rx={6} fill={ELEV} stroke={WARN} strokeWidth={2} />
          <text x={230} y={188} textAnchor="middle" fill={WARN} fontSize={9.2} fontFamily="var(--font-mono)" fontWeight={700}>1. GDT / MOV</text>
          <text x={230} y={202} textAnchor="middle" fill={MUTED} fontSize={7.6} fontFamily="var(--font-mono)">泄放 90% 大电流</text>
          {/* Decouple */}
          <rect x={346} y={118} width={126} height={44} rx={6} fill={ELEV} stroke={SIG} strokeWidth={2} />
          <text x={409} y={138} textAnchor="middle" fill={SIG} fontSize={9.2} fontFamily="var(--font-mono)" fontWeight={700}>2. 退耦 PTC / R / L</text>
          <text x={409} y={153} textAnchor="middle" fill={MUTED} fontSize={7.6} fontFamily="var(--font-mono)">建立压差点燃 GDT!</text>
          {/* Stage 2: TVS */}
          <circle cx={586} cy={140} r={4} fill={GND_COL} />
          <line x1={586} y1={140} x2={586} y2={238} stroke={GND_COL} strokeWidth={2.8} />
          <rect x={534} y={168} width={104} height={42} rx={6} fill={ELEV} stroke={GND_COL} strokeWidth={2} />
          <text x={586} y={188} textAnchor="middle" fill={GND_COL} fontSize={9.2} fontFamily="var(--font-mono)" fontWeight={700}>3. TVS / ESD</text>
          <text x={586} y={202} textAnchor="middle" fill={MUTED} fontSize={7.6} fontFamily="var(--font-mono)">ps 响应精钳位</text>
          {/* Protected IC */}
          <rect x={756} y={100} width={114} height={82} rx={6} fill={ELEV} stroke={SIG} strokeWidth={2} />
          <text x={813} y={136} textAnchor="middle" fill={SIG} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>受保护 IC</text>
          <text x={813} y={154} textAnchor="middle" fill={GND_COL} fontSize={8} fontFamily="var(--font-mono)">残压安全可控</text>
          {/* Wide PE return bus */}
          <line x1={160} y1={238} x2={640} y2={238} stroke={WARN} strokeWidth={5} />
          <text x={400} y={260} textAnchor="middle" fill={WARN} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>
            宽粗短直 PE 机壳泄放铜皮 (≥2~3mm · 绝不穿越 MCU 下方地平面!)
          </text>
          <text x={409} y={96} textAnchor="middle" fill={WIRE} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>
            协同条件：V_TVS + I_TVS · R_decouple ≥ V_spark(GDT)
          </text>
        </svg>
      );

    /* SR-06: WCCA Distribution + EVT/DVT/PVT/MP Gate */
    case 'sr-wcca-reliability':
      return (
        <svg viewBox="0 0 920 310" role="img" aria-label="WCCA 容差分布与量产门禁图解">
          {/* Top: WCCA Gaussian vs EVA */}
          <rect x={20} y={18} width={880} height={172} rx={8} fill={PANEL} stroke={SIG} strokeWidth={1.3} />
          <text x={38} y={40} fill={SIG} fontSize={11} fontFamily="var(--font-mono)" fontWeight={700}>
            WCCA 容差分布：为什么“Typ 典型值合格”量产依然必坏一批？
          </text>
          {/* Spec limits */}
          <line x1={130} y1={56} x2={130} y2={166} stroke={WARN} strokeWidth={2.2} />
          <line x1={790} y1={56} x2={790} y2={166} stroke={WARN} strokeWidth={2.2} />
          <text x={130} y={180} textAnchor="middle" fill={WARN} fontSize={8.5} fontFamily="var(--font-mono)" fontWeight={700}>规格下限 LSL</text>
          <text x={790} y={180} textAnchor="middle" fill={WARN} fontSize={8.5} fontFamily="var(--font-mono)" fontWeight={700}>规格上限 USL</text>
          {/* EVA walls (always strictly wider than RSS) */}
          <line x1={230} y1={66} x2={230} y2={166} stroke={PWR} strokeWidth={1.5} strokeDasharray="5 3" />
          <line x1={690} y1={66} x2={690} y2={166} stroke={PWR} strokeWidth={1.5} strokeDasharray="5 3" />
          <text x={230} y={180} textAnchor="middle" fill={PWR} fontSize={8} fontFamily="var(--font-mono)">EVA 最坏下限</text>
          <text x={690} y={180} textAnchor="middle" fill={PWR} fontSize={8} fontFamily="var(--font-mono)">EVA 最坏上限</text>
          {/* RSS Gaussian bell (strictly inside EVA envelope) */}
          <path d="M 290 164 C 356 164, 398 68, 460 68 C 522 68, 564 164, 630 164" fill={SIG} fillOpacity={0.14} stroke={SIG} strokeWidth={2.6} />
          <line x1={460} y1={62} x2={460} y2={166} stroke={GND_COL} strokeWidth={1.6} strokeDasharray="3 3" />
          <text x={460} y={180} textAnchor="middle" fill={GND_COL} fontSize={8.5} fontFamily="var(--font-mono)" fontWeight={700}>Typ 典型值 (5台样机集中区)</text>
          <line x1={68} y1={164} x2={852} y2={164} stroke={MUTED} strokeWidth={1.3} />
          <text x={460} y={122} textAnchor="middle" fill={WIRE} fontSize={8.8} fontFamily="var(--font-mono)">RSS / 蒙特卡洛 (±3σ~6σ)</text>
          <text x={460} y={138} textAnchor="middle" fill={MUTED} fontSize={7.8} fontFamily="var(--font-mono)">初始容差 + 温漂 TCR + 老化 + DC Bias + 失调</text>

          {/* Bottom: EVT -> DVT -> PVT -> MP */}
          {[
            { x: 20, title: 'EVT · 工程验证', sub: '原理可行 / 功能全通 / 首板排雷', col: SIG },
            { x: 245, title: 'DVT · 设计验证', sub: '四角拉偏 / EMC认证 / WCCA / 热像', col: PWR },
            { x: 470, title: 'PVT · 试产验证', sub: '正式产线 / ATE 治具 / DFM良率', col: WARN },
            { x: 695, title: 'MP · 签字量产', sub: 'ECN 管控 / 8D 闭环 / 第二货源', col: GND_COL },
          ].map((g, i) => (
            <g key={g.title}>
              <rect x={g.x} y={208} width={204} height={78} rx={7} fill={PANEL} stroke={g.col} strokeWidth={1.8} />
              <text x={g.x + 102} y={240} textAnchor="middle" fill={g.col} fontSize={10.5} fontFamily="var(--font-mono)" fontWeight={700}>
                {g.title}
              </text>
              <text x={g.x + 102} y={260} textAnchor="middle" fill={MUTED} fontSize={8.2} fontFamily="var(--font-mono)">
                {g.sub}
              </text>
              {i < 3 && (
                <text x={g.x + 214.5} y={252} textAnchor="middle" fill={WIRE} fontSize={14} fontWeight={700}>→</text>
              )}
            </g>
          ))}
        </svg>
      );
  }
};
