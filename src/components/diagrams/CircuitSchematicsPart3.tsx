import React from 'react';
import {
  CapH,
  CapV,
  DiodeH,
  Dot,
  ELEV,
  GND_COL,
  Gnd,
  InductorH,
  MUTED,
  NmosSym,
  OpAmpSym,
  PANEL,
  PmosH,
  PWR,
  ResH,
  ResV,
  SIG,
  Vcc,
  WARN,
  WIRE,
} from './SchematicPrimitives';

/**
 * Part 3: 15 mandatory hardware engineer circuits (bringing total to 40).
 */
export function renderCircuitSchematicPart3(blockId: string): React.ReactNode | null {
  switch (blockId) {
    /* 26. 4-Switch Buck-Boost Converter */
    case 'buck-boost-4sw':
      return (
        <svg viewBox="0 0 760 265" role="img" aria-label="四开关升降压 Buck-Boost 拓扑原理图">
          <text x={14} y={64} fill={PWR} fontSize={11} fontFamily="var(--font-mono)" fontWeight={700}>VIN (3~36V)</text>
          <line x1={96} y1={60} x2={206} y2={60} stroke={PWR} strokeWidth={2.2} />
          {/* CIN (Left Buck Hot-Loop Input Cap) */}
          <Dot x={148} y={60} color={PWR} />
          <line x1={148} y1={60} x2={148} y2={124} stroke={WIRE} strokeWidth={1.8} />
          <CapV cx={148} cy={140} refDes="CIN" val="22µF×2" labelLeft={true} color={PWR} />
          <line x1={148} y1={156} x2={148} y2={212} stroke={WIRE} strokeWidth={1.8} />
          <Gnd x={148} y={212} />
          <PmosH cx={234} cy={60} leftIsDrain={false} refDes="Q1" part="Buck 上管" />
          <line x1={262} y1={60} x2={342} y2={60} stroke={WARN} strokeWidth={2.4} />
          <Dot x={300} y={60} color={WARN} />
          <text x={300} y={46} textAnchor="middle" fill={WARN} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>SW1</text>

          {/* Q2 Buck Low-Side */}
          <line x1={300} y1={60} x2={300} y2={122} stroke={WIRE} strokeWidth={1.8} />
          <NmosSym cx={292} cy={148} refDes="Q2" part="Buck 下管" />
          <line x1={300} y1={174} x2={300} y2={212} stroke={GND_COL} strokeWidth={1.8} />
          <Gnd x={300} y={212} />

          {/* Shared Power Inductor */}
          <InductorH cx={368} cy={60} refDes="L1" val="4.7µH~10µH" />
          <line x1={394} y1={60} x2={474} y2={60} stroke={WARN} strokeWidth={2.4} />
          <Dot x={436} y={60} color={WARN} />
          <text x={436} y={46} textAnchor="middle" fill={WARN} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>SW2</text>

          {/* Q3 Boost Low-Side */}
          <line x1={436} y1={60} x2={436} y2={122} stroke={WIRE} strokeWidth={1.8} />
          <NmosSym cx={428} cy={148} refDes="Q3" part="Boost 下管" />
          <line x1={436} y1={174} x2={436} y2={212} stroke={GND_COL} strokeWidth={1.8} />
          <Gnd x={436} y={212} />

          {/* Q4 Boost High-Side -> VOUT */}
          <PmosH cx={502} cy={60} leftIsDrain={true} refDes="Q4" part="Boost 上管" />
          <line x1={530} y1={60} x2={650} y2={60} stroke={GND_COL} strokeWidth={2.4} />
          <text x={656} y={64} fill={GND_COL} fontSize={11.5} fontFamily="var(--font-mono)" fontWeight={700}>VOUT 3.3V/12V</text>

          {/* COUT */}
          <Dot x={604} y={60} color={GND_COL} />
          <line x1={604} y1={60} x2={604} y2={124} stroke={WIRE} strokeWidth={1.8} />
          <CapV cx={604} cy={140} refDes="COUT" val="22µF×2" />
          <line x1={604} y1={156} x2={604} y2={212} stroke={WIRE} strokeWidth={1.8} />
          <Gnd x={604} y={212} />

          <text x={370} y={248} textAnchor="middle" fill={MUTED} fontSize={10}>
            Vin&gt;Vout 时 Q4常通(Buck模式)；Vin&lt;Vout 时 Q1常通(Boost模式)；Vin≈Vout 时四管交替无缝过渡！
          </text>
        </svg>
      );

    /* 27. Charge Pump Inverting Negative Rail (-5V / -3.3V) */
    case 'charge-pump-neg':
      return (
        <svg viewBox="0 0 720 245" role="img" aria-label="电荷泵无电感负压发生器原理图">
          <text x={24} y={74} fill={PWR} fontSize={12} fontFamily="var(--font-mono)" fontWeight={700}>+5V_IN</text>
          <line x1={82} y1={70} x2={236} y2={70} stroke={PWR} strokeWidth={2.2} />
          <Dot x={148} y={70} color={PWR} />
          <CapV cx={148} cy={130} refDes="CIN" val="10µF" labelLeft={true} />
          <line x1={148} y1={70} x2={148} y2={114} stroke={WIRE} strokeWidth={1.8} />
          <line x1={148} y1={146} x2={148} y2={194} stroke={WIRE} strokeWidth={1.8} />
          <Gnd x={148} y={194} />

          {/* Charge Pump IC (LM2776 / ICL7660 / TPS60403) */}
          <rect x={236} y={44} width={174} height={116} rx={8} fill={PANEL} stroke={SIG} strokeWidth={2} />
          <text x={323} y={70} textAnchor="middle" fill={SIG} fontSize={11.5} fontFamily="var(--font-mono)" fontWeight={700}>TPS60403 / LM2776</text>
          <text x={246} y={74} fill={PWR} fontSize={9.5} fontFamily="var(--font-mono)">VIN</text>
          <text x={246} y={110} fill={SIG} fontSize={9.5} fontFamily="var(--font-mono)">C_FLY+</text>
          <text x={246} y={144} fill={SIG} fontSize={9.5} fontFamily="var(--font-mono)">C_FLY-</text>
          <text x={400} y={74} textAnchor="end" fill={WARN} fontSize={9.5} fontFamily="var(--font-mono)">VOUT (-5V)</text>
          <text x={323} y={150} textAnchor="middle" fill={GND_COL} fontSize={9.5} fontFamily="var(--font-mono)">GND</text>
          <line x1={323} y1={160} x2={323} y2={194} stroke={GND_COL} strokeWidth={2} />
          <Gnd x={323} y={194} />

          {/* Flying capacitor C_FLY */}
          <path d="M 236 106 L 204 106 L 204 114" fill="none" stroke={SIG} strokeWidth={1.8} />
          <CapV cx={204} cy={126} refDes="C_FLY" val="1µF" labelLeft={true} color={SIG} />
          <path d="M 204 138 L 204 140 L 236 140" fill="none" stroke={SIG} strokeWidth={1.8} />

          {/* Negative output + COUT */}
          <line x1={410} y1={70} x2={590} y2={70} stroke={WARN} strokeWidth={2.4} />
          <text x={598} y={74} fill={WARN} fontSize={12} fontFamily="var(--font-mono)" fontWeight={700}>-5V_OUT</text>
          <Dot x={496} y={70} color={WARN} />
          <line x1={496} y1={70} x2={496} y2={114} stroke={WIRE} strokeWidth={1.8} />
          <CapV cx={496} cy={130} refDes="COUT" val="10µF X7R" />
          <line x1={496} y1={146} x2={496} y2={194} stroke={WIRE} strokeWidth={1.8} />
          <Gnd x={496} y={194} />

          <text x={360} y={232} textAnchor="middle" fill={MUTED} fontSize={10}>
            无电感低 EMI 造负压：先给飞跨电容 C_FLY 充 +5V，再将其正极接地 → 负极瞬间翻转为 -5V（适合 &lt; 200mA 运放/模拟开关）
          </text>
        </svg>
      );

    /* 28. Isolated Flyback Converter with RCD Snubber + TL431 Opto Feedback */
    case 'flyback-isolated':
      return (
        <svg viewBox="0 0 740 270" role="img" aria-label="反激隔离开关电源 Flyback 完整闭环原理图">
          {/* Isolation Boundary */}
          <line x1={356} y1={18} x2={356} y2={252} stroke={WARN} strokeWidth={2} strokeDasharray="7 5" />
          <text x={356} y={264} textAnchor="middle" fill={WARN} fontSize={9.5} fontWeight={700}>强弱电隔离带（安规爬电 ≥ 6mm）</text>

          {/* Primary Input */}
          <text x={16} y={54} fill={PWR} fontSize={11} fontFamily="var(--font-mono)" fontWeight={700}>HV_DC / 24V</text>
          <line x1={104} y1={50} x2={296} y2={50} stroke={PWR} strokeWidth={2.2} />

          {/* RCD Snubber across primary winding */}
          <g data-schematic-part="RCD">
            <rect x={144} y={64} width={96} height={46} rx={6} fill={ELEV} stroke={WARN} strokeWidth={1.4} />
            <text x={192} y={84} textAnchor="middle" fill={WARN} fontSize={10} fontWeight={700}>RCD 钳位吸收</text>
            <text x={192} y={100} textAnchor="middle" fill={MUTED} fontSize={9}>吃掉漏感尖峰防炸管</text>
            <line x1={192} y1={50} x2={192} y2={64} stroke={WARN} strokeWidth={1.6} />
            <line x1={192} y1={110} x2={192} y2={126} stroke={WARN} strokeWidth={1.6} />
            <line x1={192} y1={126} x2={296} y2={126} stroke={WARN} strokeWidth={1.6} />
          </g>

          {/* Coupled Transformer T1 */}
          <g data-schematic-part="T1">
            <rect x={296} y={42} width={120} height={96} rx={8} fill={PANEL} stroke={PWR} strokeWidth={2} />
            <text x={356} y={66} textAnchor="middle" fill={PWR} fontSize={11} fontWeight={700}>高频反激变压器</text>
            <text x={324} y={92} textAnchor="middle" fill={WIRE} fontSize={10} fontFamily="var(--font-mono)">Np ●</text>
            <text x={388} y={116} textAnchor="middle" fill={SIG} fontSize={10} fontFamily="var(--font-mono)">● Ns</text>
            <text x={356} y={130} textAnchor="middle" fill={MUTED} fontSize={8.5}>同名端反相(储能)</text>
          </g>

          {/* Primary Switch Q1 + Current Sense Rcs */}
          <line x1={296} y1={126} x2={296} y2={140} stroke={WIRE} strokeWidth={2} />
          <NmosSym cx={288} cy={166} refDes="Q1" part="高压MOS" />
          <line x1={296} y1={192} x2={296} y2={224} stroke={WIRE} strokeWidth={1.8} />
          <Gnd x={296} y={224} label="GND_PRI" color={WARN} />

          {/* Secondary Rectifier D1 + COUT */}
          <line x1={416} y1={60} x2={474} y2={60} stroke={SIG} strokeWidth={2.2} />
          <DiodeH cx={492} cy={60} kind="schottky" refDes="D1" val="快恢复整流" color={SIG} />
          <line x1={510} y1={60} x2={668} y2={60} stroke={GND_COL} strokeWidth={2.4} />
          <text x={674} y={64} fill={GND_COL} fontSize={11.5} fontFamily="var(--font-mono)" fontWeight={700}>+12V_ISO</text>
          <line x1={416} y1={126} x2={560} y2={126} stroke={GND_COL} strokeWidth={2} />
          <CapV cx={560} cy={93} refDes="COUT" val="470µF" polarized={true} />
          <line x1={560} y1={60} x2={560} y2={77} stroke={WIRE} strokeWidth={1.8} />
          <line x1={560} y1={109} x2={560} y2={126} stroke={WIRE} strokeWidth={1.8} />
          <Gnd x={560} y={126} label="GND_ISO" />

          {/* TL431 + Opto Feedback Loop crossing Isolation */}
          <g data-schematic-part="U2 / U3">
            <rect x={442} y={178} width={170} height={46} rx={8} fill={ELEV} stroke={SIG} strokeWidth={1.5} />
            <text x={527} y={198} textAnchor="middle" fill={SIG} fontSize={10.5} fontWeight={700}>TL431 + PC817 光耦闭环</text>
            <text x={527} y={214} textAnchor="middle" fill={MUTED} fontSize={9}>跨隔离带调节 PWM 占空比</text>
          </g>
          <path d="M 632 60 L 632 201 L 612 201" fill="none" stroke={SIG} strokeWidth={1.6} />
          <path d="M 442 201 L 122 201 L 122 174 L 262 174" fill="none" stroke={SIG} strokeWidth={1.6} strokeDasharray="5 3" />
          <rect x={42} y={154} width={144} height={40} rx={6} fill={PANEL} stroke={SIG} strokeWidth={1.5} />
          <text x={114} y={178} textAnchor="middle" fill={SIG} fontSize={10.5} fontWeight={700}>PWM IC (UC3842/VIPer)</text>
        </svg>
      );

    /* 29. LC / Pi Filter & Ferrite Bead Anti-Resonance Damping */
    case 'pi-lc-filter':
      return (
        <svg viewBox="0 0 720 250" role="img" aria-label="电源 π 型 LC 滤波与磁珠防谐振原理图">
          <text x={16} y={74} fill={PWR} fontSize={11.5} fontFamily="var(--font-mono)" fontWeight={700}>3V3_BUCK (带纹波)</text>
          <line x1={144} y1={70} x2={278} y2={70} stroke={PWR} strokeWidth={2.2} />
          {/* C1 input */}
          <Dot x={200} y={70} color={PWR} />
          <line x1={200} y1={70} x2={200} y2={116} stroke={WIRE} strokeWidth={1.8} />
          <CapV cx={200} cy={132} refDes="C1" val="10µF X7R" labelLeft={true} />
          <line x1={200} y1={148} x2={200} y2={198} stroke={WIRE} strokeWidth={1.8} />
          <Gnd x={200} y={198} />

          {/* Ferrite Bead / Inductor FB1 */}
          <InductorH cx={304} cy={70} refDes="FB1 / L1" val="600Ω@100MHz (2A)" />
          <line x1={330} y1={70} x2={590} y2={70} stroke={GND_COL} strokeWidth={2.4} />
          <text x={598} y={74} fill={GND_COL} fontSize={11.5} fontFamily="var(--font-mono)" fontWeight={700}>3V3_VDDA</text>

          {/* C2A (1uF) + C2B (0.1uF) output ceramics */}
          <Dot x={384} y={70} color={GND_COL} />
          <line x1={384} y1={70} x2={384} y2={116} stroke={WIRE} strokeWidth={1.8} />
          <CapV cx={384} cy={132} refDes="C2A" val="1µF" labelLeft={true} />
          <line x1={384} y1={148} x2={384} y2={198} stroke={WIRE} strokeWidth={1.8} />
          <Gnd x={384} y={198} />

          <Dot x={436} y={70} color={GND_COL} />
          <line x1={436} y1={70} x2={436} y2={116} stroke={WIRE} strokeWidth={1.8} />
          <CapV cx={436} cy={132} refDes="C2B" val="0.1µF" color={SIG} />
          <line x1={436} y1={148} x2={436} y2={198} stroke={WIRE} strokeWidth={1.8} />
          <Gnd x={436} y={198} />

          {/* Anti-Resonance RC Damping Branch (Rd + Cd) */}
          <Dot x={520} y={70} color={GND_COL} />
          <line x1={520} y1={70} x2={520} y2={84} stroke={SIG} strokeWidth={1.8} />
          <ResV cx={520} cy={106} refDes="R_d (阻尼)" val="1Ω~2.2Ω" color={SIG} />
          <line x1={520} y1={128} x2={520} y2={140} stroke={SIG} strokeWidth={1.8} />
          <CapV cx={520} cy={156} refDes="C_d" val="22µF (≥4×C2)" color={SIG} />
          <line x1={520} y1={172} x2={520} y2={198} stroke={SIG} strokeWidth={1.8} />
          <Gnd x={520} y={198} />

          <text x={360} y={236} textAnchor="middle" fill={MUTED} fontSize={10}>
            高 Q 磁珠/电感 + 超低 ESR 陶瓷电容极易在几百 kHz 发生 LC 串联谐振反而把纹波放大 10dB！并联 R_d + C_d（或钽电容）完美消峰
          </text>
        </svg>
      );

    /* 30. Li-Ion Charger + Power Path Management */
    case 'liion-charger-path':
      return (
        <svg viewBox="0 0 740 255" role="img" aria-label="锂电池充电管理与 Power Path 路径管理原理图">
          <text x={18} y={64} fill={PWR} fontSize={11.5} fontFamily="var(--font-mono)" fontWeight={700}>USB_5V</text>
          <line x1={76} y1={60} x2={166} y2={60} stroke={PWR} strokeWidth={2.2} />
          {/* Schottky D1 directly feeds SYS when USB plugged */}
          <Dot x={120} y={60} color={PWR} />
          <DiodeH cx={366} cy={60} kind="schottky" refDes="D1 (USB优先直供)" val="SS34" color={PWR} />
          <line x1={166} y1={60} x2={348} y2={60} stroke={PWR} strokeWidth={2} />
          <line x1={384} y1={60} x2={610} y2={60} stroke={GND_COL} strokeWidth={2.4} />
          <text x={618} y={64} fill={GND_COL} fontSize={11.5} fontFamily="var(--font-mono)" fontWeight={700}>VSYS → Buck/LDO</text>

          {/* Charger IC (TP4056 / BQ24075) */}
          <line x1={120} y1={60} x2={120} y2={132} stroke={PWR} strokeWidth={2} />
          <line x1={120} y1={132} x2={166} y2={132} stroke={PWR} strokeWidth={2} />
          <g data-schematic-part="U1">
            <rect x={166} y={102} width={150} height={74} rx={8} fill={PANEL} stroke={SIG} strokeWidth={1.8} />
            <text x={241} y={126} textAnchor="middle" fill={SIG} fontSize={11.5} fontFamily="var(--font-mono)" fontWeight={700}>TP4056 / BQ24075</text>
            <text x={241} y={146} textAnchor="middle" fill={MUTED} fontSize={9.5}>预充→恒流CC→恒压4.2V</text>
            <text x={241} y={166} textAnchor="middle" fill={GND_COL} fontSize={9} fontFamily="var(--font-mono)">PROG 脚外接定流电阻</text>
          </g>
          <line x1={241} y1={176} x2={241} y2={192} stroke={GND_COL} strokeWidth={1.6} />
          <ResV cx={241} cy={214} refDes="R_PROG" val="1.2k (1A)" labelLeft={true} color={GND_COL} />
          <line x1={241} y1={236} x2={241} y2={242} stroke={GND_COL} strokeWidth={1.6} />
          <Gnd x={241} y={242} />

          {/* Battery + Power-Path PMOS Q1 */}
          <line x1={316} y1={146} x2={468} y2={146} stroke={SIG} strokeWidth={2.2} />
          <Dot x={392} y={146} color={SIG} />
          <rect x={354} y={180} width={78} height={38} rx={6} fill={ELEV} stroke={GND_COL} strokeWidth={1.6} />
          <text x={393} y={203} textAnchor="middle" fill={GND_COL} fontSize={10.5} fontWeight={700}>Li-Ion 3.7V</text>
          <line x1={392} y1={146} x2={392} y2={180} stroke={SIG} strokeWidth={2} />

          {/* PMOS connecting Battery -> VSYS when USB unplugged */}
          <PmosH cx={496} cy={146} leftIsDrain={false} refDes="Q1 (路径切管)" part="AO3401" />
          <path d="M 524 146 L 560 146 L 560 60" fill="none" stroke={GND_COL} strokeWidth={2.2} />
          <Dot x={560} y={60} color={GND_COL} />
          {/* Gate pulled up by USB_5V (turns Q1 OFF when USB present!) and pulled down by 100k to GND */}
          <path d="M 496 174 L 496 206 L 452 206" fill="none" stroke={PWR} strokeWidth={1.5} strokeDasharray="3 2" />
          <text x={510} y={200} fill={PWR} fontSize={9.5}>G 接 USB_5V + 100k下拉</text>
          <text x={510} y={216} fill={MUTED} fontSize={9.5}>插USB断开电池独立充电，拔USB秒切电池！</text>
        </svg>
      );

    /* 31. eFuse / Back-to-Back MOSFET Hot-Swap & Bidirectional Isolation */
    case 'ideal-diode-efuse':
      return (
        <svg viewBox="0 0 740 245" role="img" aria-label="背靠背双MOS电子保险丝与热插拔限流原理图">
          <text x={18} y={74} fill={PWR} fontSize={11.5} fontFamily="var(--font-mono)" fontWeight={700}>BACKPLANE_24V</text>
          <line x1={128} y1={70} x2={192} y2={70} stroke={PWR} strokeWidth={2.2} />
          <PmosH cx={220} cy={70} leftIsDrain={true} refDes="Q1" part="防反灌 PMOS" />
          <line x1={248} y1={70} x2={332} y2={70} stroke={WARN} strokeWidth={2.2} />
          <PmosH cx={360} cy={70} leftIsDrain={false} refDes="Q2" part="限流/背靠背" />
          <line x1={388} y1={70} x2={446} y2={70} stroke={GND_COL} strokeWidth={2.2} />
          <ResH cx={468} cy={70} refDes="R_SNS" val="10mΩ 1%" color={WARN} />
          <line x1={490} y1={70} x2={620} y2={70} stroke={GND_COL} strokeWidth={2.4} />
          <text x={628} y={74} fill={GND_COL} fontSize={11.5} fontFamily="var(--font-mono)" fontWeight={700}>CARD_24V</text>

          {/* Generic external MOSFET controller, separate from the SYS-08 integrated eFuse */}
          <g data-schematic-part="U1">
            <rect x={210} y={142} width={286} height={68} rx={8} fill={PANEL} stroke={SIG} strokeWidth={1.8} />
            <text x={353} y={168} textAnchor="middle" fill={SIG} fontSize={11.5} fontFamily="var(--font-mono)" fontWeight={700}>外置双 PMOS 热插拔控制器（原理示意）</text>
            <text x={353} y={188} textAnchor="middle" fill={MUTED} fontSize={9.5}>检测 R_SNS 压差，控制栅极斜率与过流关断</text>
          </g>
          <line x1={220} y1={98} x2={220} y2={142} stroke={SIG} strokeWidth={1.6} />
          <line x1={360} y1={98} x2={360} y2={142} stroke={SIG} strokeWidth={1.6} />
          <line x1={448} y1={70} x2={448} y2={142} stroke={WARN} strokeWidth={1.4} strokeDasharray="3 2" />
          <line x1={488} y1={70} x2={488} y2={142} stroke={WARN} strokeWidth={1.4} strokeDasharray="3 2" />
        </svg>
      );

    /* 32. H-Bridge DC Motor Driver with Dead-Time & Bootstrap */
    case 'h-bridge-motor':
      return (
        <svg viewBox="0 0 740 270" role="img" aria-label="H桥直流电机正反转驱动与防直通原理图">
          <Vcc x={250} y={40} label="+12V / +24V 电机母线" />
          <Vcc x={490} y={40} label="+12V / +24V" />
          <line x1={122} y1={40} x2={490} y2={40} stroke={PWR} strokeWidth={2.2} />

          {/* Bus Bulk & HF Decoupling Capacitor Bank */}
          <Dot x={122} y={40} color={PWR} />
          <line x1={122} y1={40} x2={122} y2={116} stroke={PWR} strokeWidth={1.8} />
          <CapV cx={122} cy={132} refDes="母线储能电容" val="470µF+10µF" polarized={true} labelLeft={true} color={GND_COL} />
          <line x1={122} y1={148} x2={122} y2={226} stroke={GND_COL} strokeWidth={1.8} />
          <Gnd x={122} y={226} />

          {/* Left Half-Bridge Q1 (HS) + Q2 (LS) */}
          <line x1={250} y1={40} x2={250} y2={62} stroke={PWR} strokeWidth={2} />
          <NmosSym cx={242} cy={88} refDes="Q1" part="左上 HS1" />
          <line x1={250} y1={114} x2={250} y2={156} stroke={SIG} strokeWidth={2.2} />
          <Dot x={250} y={134} color={SIG} />
          <NmosSym cx={242} cy={182} refDes="Q2" part="左下 LS1" />
          <line x1={250} y1={208} x2={250} y2={226} stroke={GND_COL} strokeWidth={2} />
          <Gnd x={250} y={226} />

          {/* Right Half-Bridge Q3 (HS) + Q4 (LS) */}
          <line x1={490} y1={40} x2={490} y2={62} stroke={PWR} strokeWidth={2} />
          <NmosSym cx={482} cy={88} refDes="Q3" part="右上 HS2" />
          <line x1={490} y1={114} x2={490} y2={156} stroke={SIG} strokeWidth={2.2} />
          <Dot x={490} y={134} color={SIG} />
          <NmosSym cx={482} cy={182} refDes="Q4" part="右下 LS2" />
          <line x1={490} y1={208} x2={490} y2={226} stroke={GND_COL} strokeWidth={2} />
          <Gnd x={490} y={226} />

          {/* Motor in Center */}
          <line x1={250} y1={134} x2={336} y2={134} stroke={SIG} strokeWidth={2.4} />
          <circle cx={370} cy={134} r={30} fill={PANEL} stroke={PWR} strokeWidth={2.2} />
          <text x={370} y={139} textAnchor="middle" fill={PWR} fontSize={14} fontWeight={700} fontFamily="var(--font-mono)">M</text>
          <line x1={404} y1={134} x2={490} y2={134} stroke={SIG} strokeWidth={2.4} />

          {/* Dead-time warning */}
          <text x={370} y={258} textAnchor="middle" fill={WARN} fontSize={10.5} fontWeight={700}>
            铁律：正转开 Q1+Q4，反转开 Q3+Q2；绝不可同侧 Q1+Q2 或 Q3+Q4 同时导通（直通短路炸管，必设死区时间！）
          </text>
        </svg>
      );

    /* 33. Inverting Amplifier (Single-Supply Virtual Ground) & 4-Resistor Difference Amp */
    case 'opamp-inverting-diff':
      return (
        <svg viewBox="0 0 740 260" role="img" aria-label="运放反相放大与经典四电阻差分放大原理图">
          {/* Left: Single-Supply Inverting Amp */}
          <text x={176} y={24} textAnchor="middle" fill={SIG} fontSize={11.5} fontWeight={700}>① 单电源反相放大（Vcc/2 虚地偏置）</text>
          <text x={16} y={102} fill={PWR} fontSize={10.5} fontFamily="var(--font-mono)" fontWeight={700}>Vin</text>
          <line x1={46} y1={98} x2={64} y2={98} stroke={PWR} strokeWidth={1.8} />
          <ResH cx={86} cy={98} refDes="Rin" val="10k" />
          <line x1={108} y1={98} x2={166} y2={98} stroke={WIRE} strokeWidth={1.8} />
          <Dot x={136} y={98} />
          {/* Feedback Rf */}
          <path d="M 136 98 L 136 52 L 176 52" fill="none" stroke={GND_COL} strokeWidth={1.8} />
          <ResH cx={198} cy={52} refDes="Rf" val="20k" color={GND_COL} />
          <path d="M 220 52 L 266 52 L 266 114" fill="none" stroke={GND_COL} strokeWidth={1.8} />
          <OpAmpSym x={166} cy={114} plusOnTop={false} label="U1A" />
          <line x1={228} y1={114} x2={310} y2={114} stroke={GND_COL} strokeWidth={2.2} />
          <Dot x={266} y={114} color={GND_COL} />
          <text x={316} y={118} fill={GND_COL} fontSize={10.5} fontFamily="var(--font-mono)" fontWeight={700}>Vout</text>
          {/* + Input biased at Vcc/2 */}
          <path d="M 166 130 L 136 130 L 136 178" fill="none" stroke={PWR} strokeWidth={1.8} />
          <text x={136} y={196} textAnchor="middle" fill={PWR} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>V_MID = Vcc/2</text>
          <text x={176} y={222} textAnchor="middle" fill={MUTED} fontSize={9.5}>Vout = V_MID - (Vin - V_MID)×(Rf/Rin)</text>

          <line x1={368} y1={18} x2={368} y2={242} stroke={MUTED} strokeWidth={1} strokeDasharray="4 4" />

          {/* Right: 4-Resistor Differential Amp */}
          <text x={556} y={24} textAnchor="middle" fill={GND_COL} fontSize={11.5} fontWeight={700}>② 经典四电阻差分放大器</text>
          <text x={380} y={102} fill={SIG} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>V1(-)</text>
          <ResH cx={444} cy={98} refDes="R1" val="10k" />
          <line x1={414} y1={98} x2={422} y2={98} stroke={WIRE} strokeWidth={1.8} />
          <line x1={466} y1={98} x2={528} y2={98} stroke={WIRE} strokeWidth={1.8} />
          <Dot x={496} y={98} />
          <path d="M 496 98 L 496 52 L 542 52" fill="none" stroke={GND_COL} strokeWidth={1.8} />
          <ResH cx={564} cy={52} refDes="R2" val="20k" color={GND_COL} />
          <path d="M 586 52 L 636 52 L 636 114" fill="none" stroke={GND_COL} strokeWidth={1.8} />

          <text x={380} y={134} fill={PWR} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>V2(+)</text>
          <ResH cx={444} cy={130} refDes="R3" val="10k" color={PWR} />
          <line x1={414} y1={130} x2={422} y2={130} stroke={WIRE} strokeWidth={1.8} />
          <line x1={466} y1={130} x2={528} y2={130} stroke={WIRE} strokeWidth={1.8} />
          <Dot x={496} y={130} />
          <ResV cx={496} cy={166} refDes="R4" val="20k" labelLeft={true} />
          <line x1={496} y1={130} x2={496} y2={144} stroke={WIRE} strokeWidth={1.8} />
          <Gnd x={496} y={188} />

          <OpAmpSym x={528} cy={114} plusOnTop={false} label="U1B" />
          <line x1={590} y1={114} x2={680} y2={114} stroke={GND_COL} strokeWidth={2.2} />
          <Dot x={636} y={114} color={GND_COL} />
          <text x={686} y={118} fill={GND_COL} fontSize={10.5} fontFamily="var(--font-mono)" fontWeight={700}>Vout</text>
          <text x={556} y={232} textAnchor="middle" fill={MUTED} fontSize={9.5}>当 R1=R3 且 R2=R4 时：Vout = (V2 - V1) × (R2 / R1)</text>
        </svg>
      );

    /* 34. Sallen-Key 2nd-Order Active Low-Pass Filter */
    case 'opamp-sallen-key':
      return (
        <svg viewBox="0 0 720 255" role="img" aria-label="Sallen-Key 二阶有源低通滤波器原理图">
          <text x={24} y={116} fill={PWR} fontSize={11.5} fontFamily="var(--font-mono)" fontWeight={700}>V_IN</text>
          <line x1={62} y1={112} x2={122} y2={112} stroke={PWR} strokeWidth={2} />
          <ResH cx={144} cy={112} refDes="R1" val="10kΩ 1%" />
          <line x1={166} y1={112} x2={266} y2={112} stroke={SIG} strokeWidth={2} />
          <Dot x={222} y={112} color={SIG} />

          <ResH cx={288} cy={112} refDes="R2" val="10kΩ 1%" />
          <line x1={310} y1={112} x2={420} y2={112} stroke={SIG} strokeWidth={2} />
          <Dot x={368} y={112} color={SIG} />
          {/* C2 to GND */}
          <line x1={368} y1={112} x2={368} y2={148} stroke={WIRE} strokeWidth={1.8} />
          <CapV cx={368} cy={164} refDes="C2" val="10nF C0G" />
          <line x1={368} y1={180} x2={368} y2={204} stroke={WIRE} strokeWidth={1.8} />
          <Gnd x={368} y={204} />

          {/* Op-Amp in unity gain follower */}
          <OpAmpSym x={420} cy={128} plusOnTop={true} label="U1" />
          <line x1={482} y1={128} x2={610} y2={128} stroke={GND_COL} strokeWidth={2.2} />
          <text x={618} y={132} fill={GND_COL} fontSize={11.5} fontFamily="var(--font-mono)" fontWeight={700}>V_OUT</text>
          <Dot x={534} y={128} color={GND_COL} />
          {/* Unity feedback */}
          <path d="M 534 128 L 534 192 L 398 192 L 398 144 L 420 144" fill="none" stroke={GND_COL} strokeWidth={1.8} />

          {/* Feedback Cap C1 from output back to node between R1 & R2 */}
          <path d="M 534 128 L 534 52 L 396 52" fill="none" stroke={SIG} strokeWidth={1.8} />
          <CapH cx={380} cy={52} refDes="C1 (2×C2 巴特沃斯)" val="22nF C0G" color={SIG} />
          <path d="M 364 52 L 222 52 L 222 112" fill="none" stroke={SIG} strokeWidth={1.8} />

          <text x={360} y={242} textAnchor="middle" fill={MUTED} fontSize={10}>
            二阶滚降速率 -40dB/十倍频程（陡峭度是一阶 RC 的两倍！），R1=R2 且 C1≈2×C2 时呈最平坦巴特沃斯响应
          </text>
        </svg>
      );

    /* 35. Precision Voltage-Controlled Constant Current Source (Op-Amp + NMOS) */
    case 'constant-current-source':
      return (
        <svg viewBox="0 0 720 265" role="img" aria-label="运放加NMOS精密压控恒流源原理图">
          <Vcc x={430} y={40} label="+12V 负载供电" />
          <ResV cx={430} cy={70} refDes="LOAD" val="LED串/激光/电子负载" color={PWR} />
          <line x1={430} y1={40} x2={430} y2={48} stroke={PWR} strokeWidth={2} />
          <line x1={430} y1={92} x2={430} y2={108} stroke={WIRE} strokeWidth={2} />

          {/* Pass NMOS Q1 */}
          <NmosSym cx={422} cy={134} refDes="Q1" part="AO3400 / IRLZ44N" />
          <line x1={430} y1={160} x2={430} y2={176} stroke={SIG} strokeWidth={2} />
          <Dot x={430} y={168} color={SIG} />
          <ResV cx={430} cy={198} refDes="R_SET" val="1.0Ω 1% 1W" color={WARN} />
          <line x1={430} y1={220} x2={430} y2={228} stroke={GND_COL} strokeWidth={2} />
          <Gnd x={430} y={228} />

          {/* Op-Amp controlling Gate */}
          <text x={24} y={128} fill={SIG} fontSize={11.5} fontFamily="var(--font-mono)" fontWeight={700}>V_DAC (0~1V)</text>
          <line x1={118} y1={124} x2={196} y2={124} stroke={SIG} strokeWidth={2} />
          <OpAmpSym x={196} cy={140} plusOnTop={true} label="U1" />
          <line x1={258} y1={140} x2={302} y2={140} stroke={SIG} strokeWidth={2} />
          <ResH cx={324} cy={140} refDes="R_G" val="100Ω" />
          <line x1={346} y1={140} x2={396} y2={140} stroke={SIG} strokeWidth={2} />

          {/* Feedback from R_SET top back to Op-Amp (-) */}
          <path d="M 430 168 L 164 168 L 164 156 L 196 156" fill="none" stroke={GND_COL} strokeWidth={1.8} />
          <text x={292} y={184} textAnchor="middle" fill={GND_COL} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>
            虚短锁定：V(R_SET) = V_DAC ⇒ I_LOAD = V_DAC / R_SET（恒流！）
          </text>
        </svg>
      );

    /* 36. PWM-to-DAC (2nd-Order RC + Op-Amp Buffer) */
    case 'pwm-to-dac':
      return (
        <svg viewBox="0 0 740 245" role="img" aria-label="PWM 转模拟电压二阶滤波低成本 DAC 原理图">
          <text x={18} y={96} fill={SIG} fontSize={11} fontFamily="var(--font-mono)" fontWeight={700}>MCU_PWM (3.3V)</text>
          <line x1={126} y1={92} x2={156} y2={92} stroke={SIG} strokeWidth={2} />
          <ResH cx={178} cy={92} refDes="R1" val="10kΩ" />
          <line x1={200} y1={92} x2={290} y2={92} stroke={SIG} strokeWidth={2} />
          <Dot x={246} y={92} color={SIG} />
          <CapV cx={246} cy={146} refDes="C1" val="0.1µF" />
          <line x1={246} y1={92} x2={246} y2={130} stroke={WIRE} strokeWidth={1.8} />
          <line x1={246} y1={162} x2={246} y2={196} stroke={WIRE} strokeWidth={1.8} />
          <Gnd x={246} y={196} />

          <ResH cx={312} cy={92} refDes="R2" val="10kΩ" />
          <line x1={334} y1={92} x2={446} y2={92} stroke={SIG} strokeWidth={2} />
          <Dot x={390} y={92} color={SIG} />
          <CapV cx={390} cy={146} refDes="C2" val="0.1µF" />
          <line x1={390} y1={92} x2={390} y2={130} stroke={WIRE} strokeWidth={1.8} />
          <line x1={390} y1={162} x2={390} y2={196} stroke={WIRE} strokeWidth={1.8} />
          <Gnd x={390} y={196} />

          {/* Buffer Op-Amp */}
          <OpAmpSym x={446} cy={108} plusOnTop={true} label="U1" />
          <line x1={508} y1={108} x2={624} y2={108} stroke={GND_COL} strokeWidth={2.2} />
          <Dot x={560} y={108} color={GND_COL} />
          <path d="M 560 108 L 560 166 L 424 166 L 424 124 L 446 124" fill="none" stroke={GND_COL} strokeWidth={1.8} />
          <text x={630} y={112} fill={GND_COL} fontSize={11.5} fontFamily="var(--font-mono)" fontWeight={700}>V_DAC (0~3.3V)</text>
          <text x={370} y={232} textAnchor="middle" fill={MUTED} fontSize={10}>
            输出直流电压 V_DAC = Duty × VDD（例：f_pwm = 20kHz，两级 RC fc ≈ 160Hz → 纹波 &lt; 2mVpp！）
          </text>
        </svg>
      );

    /* 37. High-Speed Signal Termination 4-in-1 Comparison */
    case 'highspeed-termination':
      return (
        <svg viewBox="0 0 740 278" role="img" aria-label="高速信号四大端接匹配原理图">
          {/* 1. Source Series */}
          <rect x={16} y={16} width={346} height={108} rx={8} fill={PANEL} stroke={SIG} strokeWidth={1.5} />
          <text x={30} y={36} fill={SIG} fontSize={11} fontWeight={700}>① 源端串联端接（SPI / RMII / 时钟最常用）</text>
          <text x={30} y={76} fill={WIRE} fontSize={10} fontFamily="var(--font-mono)">TX(20Ω)</text>
          <line x1={82} y1={72} x2={108} y2={72} stroke={SIG} strokeWidth={2} />
          <ResH cx={130} cy={72} refDes="Rs" val="33Ω(紧靠TX)" color={SIG} />
          <line x1={152} y1={72} x2={292} y2={72} stroke={SIG} strokeWidth={2.2} />
          <text x={222} y={64} textAnchor="middle" fill={MUTED} fontSize={9.5}>Z0 = 50Ω</text>
          <text x={300} y={76} fill={GND_COL} fontSize={10} fontFamily="var(--font-mono)">RX</text>
          <text x={30} y={112} fill={MUTED} fontSize={9.5}>Rs + R_out ≈ Z0 (50Ω)，零直流功耗，仅适合点对点</text>

          {/* 2. End Parallel / Thevenin */}
          <rect x={378} y={16} width={346} height={108} rx={8} fill={PANEL} stroke={PWR} strokeWidth={1.5} />
          <text x={392} y={36} fill={PWR} fontSize={11} fontWeight={700}>② 终端并联 / 戴维南匹配（多负载高速总线）</text>
          <text x={392} y={76} fill={WIRE} fontSize={10} fontFamily="var(--font-mono)">TX</text>
          <line x1={414} y1={72} x2={644} y2={72} stroke={PWR} strokeWidth={2.2} />
          <text x={516} y={64} textAnchor="middle" fill={MUTED} fontSize={9.5}>Z0 = 50Ω</text>
          <Dot x={604} y={72} color={PWR} />
          <text x={614} y={58} fill={PWR} fontSize={9} fontFamily="var(--font-mono)">Rt=100Ω到VTT/VCC</text>
          <text x={614} y={96} fill={GND_COL} fontSize={9} fontFamily="var(--font-mono)">Rt=100Ω到GND</text>
          <text x={652} y={76} fill={GND_COL} fontSize={10} fontFamily="var(--font-mono)">RX</text>
          <text x={392} y={112} fill={MUTED} fontSize={9.5}>等效 R1||R2 = 50Ω 吸收全部反射，适合 DDR/总线末端</text>

          {/* 3. Differential 100Ω + AC Coupling */}
          <rect x={16} y={138} width={708} height={128} rx={8} fill={PANEL} stroke={GND_COL} strokeWidth={1.5} />
          <text x={30} y={158} fill={GND_COL} fontSize={11} fontWeight={700}>③ 高速差分 AC 耦合与终端 100Ω 跨接（PCIe / SATA / LVDS / CDCDB800）</text>
          <text x={30} y={190} fill={SIG} fontSize={10} fontFamily="var(--font-mono)">TX+</text>
          <text x={30} y={240} fill={SIG} fontSize={10} fontFamily="var(--font-mono)">TX-</text>
          <line x1={58} y1={186} x2={220} y2={186} stroke={SIG} strokeWidth={2} />
          <line x1={58} y1={236} x2={220} y2={236} stroke={SIG} strokeWidth={2} />
          <CapH cx={236} cy={186} refDes="C_AC1" val="0.1µF 0402" color={PWR} />
          <CapH cx={236} cy={236} refDes="C_AC2" val="0.1µF 0402" color={PWR} />
          <line x1={252} y1={186} x2={640} y2={186} stroke={GND_COL} strokeWidth={2.2} />
          <line x1={252} y1={236} x2={640} y2={236} stroke={GND_COL} strokeWidth={2.2} />
          <text x={420} y={215} textAnchor="middle" fill={MUTED} fontSize={10}>Z_diff = 100Ω（PCIe Gen3 85Ω），组内等长 ±5mil</text>
          <Dot x={568} y={186} color={GND_COL} />
          <Dot x={568} y={236} color={GND_COL} />
          <line x1={568} y1={186} x2={568} y2={236} stroke={WARN} strokeWidth={2.2} />
          <text x={580} y={215} fill={WARN} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>100Ω(紧贴RX)</text>
          <text x={650} y={190} fill={GND_COL} fontSize={10} fontFamily="var(--font-mono)">RX+</text>
          <text x={650} y={240} fill={GND_COL} fontSize={10} fontFamily="var(--font-mono)">RX-</text>
        </svg>
      );

    /* 38. QSPI Flash + SWD & Daisy-Chained JTAG */
    case 'spi-flash-jtag':
      return (
        <svg viewBox="0 0 740 250" role="img" aria-label="QSPI Flash 启动配置与串联 JTAG 调试链原理图">
          {/* Left: QSPI Flash */}
          <rect x={16} y={24} width={350} height={206} rx={8} fill={PANEL} stroke={SIG} strokeWidth={1.6} />
          <text x={32} y={46} fill={SIG} fontSize={11.5} fontWeight={700}>① Quad-SPI 启动 Flash（MT25QL256 / W25Q128）</text>
          <rect x={28} y={76} width={86} height={116} rx={6} fill={ELEV} stroke={SIG} />
          <text x={71} y={136} textAnchor="middle" fill={WIRE} fontSize={11} fontWeight={700}>FPGA/MCU</text>
          <g data-schematic-part="U_FLASH">
            <rect x={242} y={76} width={110} height={116} rx={6} fill={ELEV} stroke={GND_COL} />
            <text x={297} y={128} textAnchor="middle" fill={GND_COL} fontSize={10.5} fontWeight={700}>QSPI Flash</text>
            <text x={297} y={148} textAnchor="middle" fill={MUTED} fontSize={9}>SOIC-8 / WSON-8</text>
          </g>
          <line x1={114} y1={92} x2={156} y2={92} stroke={SIG} strokeWidth={1.8} />
          <ResH cx={178} cy={92} refDes="R_CLK" val="33Ω" />
          <line x1={200} y1={92} x2={242} y2={92} stroke={SIG} strokeWidth={1.8} />
          <line x1={114} y1={134} x2={242} y2={134} stroke={GND_COL} strokeWidth={1.8} />
          <text x={168} y={128} textAnchor="middle" fill={GND_COL} fontSize={9.2} fontFamily="var(--font-mono)">D0~D3 (WP/HOLD)</text>
          <line x1={114} y1={178} x2={242} y2={178} stroke={PWR} strokeWidth={1.8} />
          <text x={152} y={172} textAnchor="middle" fill={PWR} fontSize={9.2} fontFamily="var(--font-mono)">CS_n</text>
          <Dot x={212} y={178} color={PWR} />
          <line x1={212} y1={178} x2={212} y2={170} stroke={PWR} strokeWidth={1.5} />
          <ResV cx={212} cy={156} refDes="R_CS" val="10k" labelLeft={true} color={PWR} />
          <text x={212} y={143} textAnchor="middle" fill={PWR} fontSize={7.8} fontFamily="var(--font-mono)">3.3V</text>
          <text x={32} y={216} fill={MUTED} fontSize={9.5}>单线模式时 WP_n / HOLD_n 必须 10kΩ 上拉到 3.3V，防误锁死！</text>

          {/* Right: Daisy-Chained JTAG */}
          <rect x={382} y={24} width={342} height={206} rx={8} fill={PANEL} stroke={PWR} strokeWidth={1.6} />
          <text x={398} y={46} fill={PWR} fontSize={11.5} fontWeight={700}>② 多片 FPGA 串联 JTAG 链（SI-V300 实战）</text>
          <rect x={398} y={84} width={66} height={80} rx={6} fill={ELEV} stroke={PWR} />
          <text x={431} y={128} textAnchor="middle" fill={PWR} fontSize={10} fontWeight={700}>JTAG座</text>
          <rect x={508} y={84} width={78} height={80} rx={6} fill={ELEV} stroke={SIG} />
          <text x={547} y={128} textAnchor="middle" fill={SIG} fontSize={10} fontWeight={700}>FPGA #1</text>
          <rect x={630} y={84} width={78} height={80} rx={6} fill={ELEV} stroke={GND_COL} />
          <text x={669} y={128} textAnchor="middle" fill={GND_COL} fontSize={10} fontWeight={700}>FPGA #2</text>

          {/* TDI -> TDO -> TDI -> TDO loop */}
          <line x1={464} y1={104} x2={508} y2={104} stroke={SIG} strokeWidth={1.8} />
          <text x={486} y={98} textAnchor="middle" fill={SIG} fontSize={8.5} fontFamily="var(--font-mono)">TDI</text>
          <line x1={586} y1={104} x2={630} y2={104} stroke={PWR} strokeWidth={1.8} />
          <text x={608} y={98} textAnchor="middle" fill={PWR} fontSize={8.5} fontFamily="var(--font-mono)">TDO→TDI</text>
          <path d="M 708 104 L 718 104 L 718 184 L 431 184 L 431 164" fill="none" stroke={GND_COL} strokeWidth={1.8} />
          <text x={574} y={198} textAnchor="middle" fill={GND_COL} fontSize={9.5} fontFamily="var(--font-mono)">末级 TDO 返回下载器 TDO（TMS/TCK 并联）</text>
          <text x={398} y={218} fill={MUTED} fontSize={9.5}>TMS/TDI/TDO 加 4.7k 上拉；TCK 走线单调无回勾！</text>
        </svg>
      );

    /* 39. Ethernet RMII PHY + Magnetics CT + Bob-Smith Termination */
    case 'ethernet-rmii-phy':
      return (
        <svg viewBox="0 0 740 265" role="img" aria-label="以太网 PHY 变压器中心抽头与 Bob-Smith 端接原理图">
          <g data-schematic-part="U1">
            <rect x={18} y={56} width={144} height={132} rx={8} fill={PANEL} stroke={SIG} strokeWidth={1.8} />
            <text x={90} y={84} textAnchor="middle" fill={SIG} fontSize={11.5} fontFamily="var(--font-mono)" fontWeight={700}>LAN8720A PHY</text>
            <text x={152} y={104} textAnchor="end" fill={PWR} fontSize={9.5} fontFamily="var(--font-mono)">TXP / TXN</text>
            <text x={152} y={162} textAnchor="end" fill={GND_COL} fontSize={9.5} fontFamily="var(--font-mono)">RXP / RXN</text>
          </g>

          {/* 49.9 Ohm 1% Pull-ups to 3.3V */}
          <Vcc x={238} y={38} label="+3.3V_ETH" />
          <ResV cx={238} cy={66} refDes="49.9Ω 1%" val="×4 上拉" color={PWR} />
          <line x1={238} y1={38} x2={238} y2={44} stroke={PWR} strokeWidth={1.6} />
          <line x1={238} y1={88} x2={238} y2={100} stroke={PWR} strokeWidth={1.6} />

          {/* MDI Diff lines to Magnetics */}
          <line x1={162} y1={100} x2={344} y2={100} stroke={PWR} strokeWidth={2.2} />
          <Dot x={238} y={100} color={PWR} />
          <line x1={162} y1={158} x2={344} y2={158} stroke={GND_COL} strokeWidth={2.2} />
          <text x={256} y={146} textAnchor="middle" fill={MUTED} fontSize={9.5}>MDI 100Ω 差分 ±5mil</text>

          {/* Integrated RJ45 Magnetics (HR911105A) */}
          <g data-schematic-part="J1">
            <rect x={344} y={46} width={196} height={154} rx={8} fill={PANEL} stroke={GND_COL} strokeWidth={2} />
            <text x={442} y={70} textAnchor="middle" fill={GND_COL} fontSize={11.5} fontFamily="var(--font-mono)" fontWeight={700}>HR911105A 集成网变</text>
            <text x={442} y={96} textAnchor="middle" fill={PWR} fontSize={9.5}>原边中心抽头 CT → 3.3V + 0.1µF</text>
            <text x={442} y={124} textAnchor="middle" fill={SIG} fontSize={9.5}>1:1 隔离变压器 + 共模扼流圈</text>
            <text x={442} y={152} textAnchor="middle" fill={WARN} fontSize={9.5} fontWeight={700}>变压器正下方四层全挖空！</text>
            <text x={442} y={180} textAnchor="middle" fill={MUTED} fontSize={9}>副边 Bob-Smith：75Ω × 4 汇合</text>
          </g>

          {/* Bob-Smith 1000pF/2kV -> PGND & Chassis Bridge */}
          <line x1={540} y1={124} x2={610} y2={124} stroke={WARN} strokeWidth={2} />
          <CapV cx={610} cy={156} refDes="C_HV" val="1000pF/2kV" color={WARN} />
          <line x1={610} y1={124} x2={610} y2={140} stroke={WARN} strokeWidth={1.8} />
          <line x1={610} y1={172} x2={610} y2={204} stroke={WARN} strokeWidth={1.8} />
          <Gnd x={610} y={204} label="PGND(机壳)" color={WARN} />

          <text x={370} y={252} textAnchor="middle" fill={MUTED} fontSize={10}>
            注意区分电流驱动型 PHY（如 LAN8720A：CT 接 3.3V）vs 电压驱动型 PHY（CT 仅经 0.1µF 接地，严禁接 3.3V！）
          </text>
        </svg>
      );

    /* 40. Power Entry EMI Filter (X/Y Safety Caps + Common-Mode Choke) */
    case 'emc-common-mode':
      return (
        <svg viewBox="0 0 740 255" role="img" aria-label="电源入口 EMI 共模差模滤波网络原理图">
          <text x={16} y={74} fill={PWR} fontSize={11} fontFamily="var(--font-mono)" fontWeight={700}>VIN+ / L</text>
          <text x={16} y={166} fill={SIG} fontSize={11} fontFamily="var(--font-mono)" fontWeight={700}>VIN- / N</text>
          <line x1={82} y1={70} x2={644} y2={70} stroke={PWR} strokeWidth={2.2} />
          <line x1={82} y1={162} x2={644} y2={162} stroke={SIG} strokeWidth={2.2} />

          {/* X-Cap (Differential Mode Filtering) */}
          <Dot x={166} y={70} color={PWR} />
          <Dot x={166} y={162} color={SIG} />
          <CapV cx={166} cy={116} refDes="CX1 (差模)" val="0.1~0.47µF" labelLeft={true} color={PWR} />
          <line x1={166} y1={70} x2={166} y2={100} stroke={WIRE} strokeWidth={1.8} />
          <line x1={166} y1={132} x2={166} y2={162} stroke={WIRE} strokeWidth={1.8} />

          {/* Common-Mode Choke */}
          <g data-schematic-part="CMC">
            <rect x={262} y={50} width={144} height={132} rx={10} fill={PANEL} stroke={SIG} strokeWidth={2} />
            <text x={334} y={96} textAnchor="middle" fill={SIG} fontSize={11.5} fontWeight={700}>共模电感 CMC</text>
            <text x={334} y={118} textAnchor="middle" fill={MUTED} fontSize={9.5}>双线同向绕制磁芯</text>
            <text x={334} y={140} textAnchor="middle" fill={GND_COL} fontSize={9.5}>差模磁通抵消(低阻)</text>
            <text x={334} y={158} textAnchor="middle" fill={WARN} fontSize={9.5}>共模磁通叠加(高阻)</text>
          </g>

          {/* Y-Caps CY1 / CY2 to PGND */}
          <Dot x={496} y={70} color={PWR} />
          <Dot x={496} y={162} color={SIG} />
          <CapV cx={496} cy={96} refDes="CY1" val="2.2nF Y2" color={WARN} />
          <CapV cx={496} cy={136} refDes="CY2" val="2.2nF Y2" color={WARN} />
          <line x1={496} y1={70} x2={496} y2={80} stroke={WIRE} strokeWidth={1.8} />
          <line x1={496} y1={152} x2={496} y2={162} stroke={WIRE} strokeWidth={1.8} />
          <Dot x={496} y={116} color={WARN} />
          <path d="M 496 116 L 566 116 L 566 196" fill="none" stroke={WARN} strokeWidth={2} />
          <Gnd x={566} y={196} label="PGND(机壳大地)" color={WARN} />

          <text x={652} y={74} fill={GND_COL} fontSize={11} fontFamily="var(--font-mono)" fontWeight={700}>TO_SYS+</text>
          <text x={652} y={166} fill={GND_COL} fontSize={11} fontFamily="var(--font-mono)" fontWeight={700}>TO_SYS-</text>
        </svg>
      );

    default:
      return null;
  }
}
