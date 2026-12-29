import React from 'react';
import {
  CapH,
  CapV,
  DiodeH,
  DiodeV,
  Dot,
  ELEV,
  GND_COL,
  Gnd,
  InductorH,
  MUTED,
  NmosSym,
  NpnSym,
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
 * Part 1: Power & Protection (7) + Switches & Drivers (4) = 11 real-symbol schematics.
 */
export function renderCircuitSchematicPart1(blockId: string): React.ReactNode | null {
  switch (blockId) {
    /* 1. PMOS Reverse Polarity Protection (24V full Zener clamped) */
    case 'pmos-reverse':
      return (
        <svg viewBox="0 0 720 260" role="img" aria-label="PMOS 防反接保护完整原理图">
          {/* Input Rail */}
          <text x={24} y={84} fill={PWR} fontSize={12} fontFamily="var(--font-mono)" fontWeight={700}>VIN_24V</text>
          <line x1={90} y1={80} x2={150} y2={80} stroke={PWR} strokeWidth={2.2} />
          {/* Fuse F1 */}
          <rect x={150} y={71} width={44} height={18} rx={4} fill={PANEL} stroke={WARN} strokeWidth={1.6} />
          <line x1={150} y1={80} x2={194} y2={80} stroke={WARN} strokeWidth={1.2} />
          <text x={172} y={64} textAnchor="middle" fill={WIRE} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>F1 PPTC</text>
          <line x1={194} y1={80} x2={292} y2={80} stroke={PWR} strokeWidth={2.2} />
          {/* PMOS Q1 (D left, S right) */}
          <PmosH cx={320} cy={80} leftIsDrain={true} refDes="Q1" part="AOD4185 (-40V)" />
          {/* Output rail */}
          <line x1={348} y1={80} x2={610} y2={80} stroke={GND_COL} strokeWidth={2.2} />
          <text x={618} y={84} fill={GND_COL} fontSize={12} fontFamily="var(--font-mono)" fontWeight={700}>VOUT_24V</text>
          {/* Node S -> Zener D1 -> Node G -> R1 -> GND */}
          <Dot x={410} y={80} color={GND_COL} />
          <line x1={410} y1={80} x2={410} y2={106} stroke={WIRE} strokeWidth={1.8} />
          <DiodeV cx={410} cy={124} kind="zener" up={true} refDes="D1" val="10V Zener" color={SIG} />
          <line x1={410} y1={142} x2={410} y2={152} stroke={WIRE} strokeWidth={1.8} />
          <line x1={320} y1={108} x2={320} y2={152} stroke={WIRE} strokeWidth={1.8} />
          <line x1={320} y1={152} x2={410} y2={152} stroke={WIRE} strokeWidth={1.8} />
          <Dot x={320} y={152} />
          {/* R1 to GND */}
          <line x1={320} y1={152} x2={320} y2={164} stroke={WIRE} strokeWidth={1.8} />
          <ResV cx={320} cy={186} refDes="R1" val="10kΩ 0.25W" labelLeft={true} />
          <line x1={320} y1={208} x2={320} y2={218} stroke={WIRE} strokeWidth={1.8} />
          <Gnd x={320} y={218} />
          {/* Input Bulk Cap */}
          <Dot x={520} y={80} color={GND_COL} />
          <line x1={520} y1={80} x2={520} y2={132} stroke={WIRE} strokeWidth={1.8} />
          <CapV cx={520} cy={148} refDes="C1" val="47µF/50V" polarized={true} />
          <line x1={520} y1={164} x2={520} y2={218} stroke={WIRE} strokeWidth={1.8} />
          <Gnd x={520} y={218} />
          {/* Node voltage callouts */}
          <rect x={28} y={142} width={218} height={74} rx={8} fill={ELEV} stroke={SIG} strokeWidth={1.2} />
          <text x={40} y={162} fill={SIG} fontSize={10.5} fontWeight={700}>稳态节点电位（+24V 正接）：</text>
          <text x={40} y={180} fill={WIRE} fontSize={10} fontFamily="var(--font-mono)">VS ≈ 24.0V, VG ≈ 14.0V</text>
          <text x={40} y={196} fill={GND_COL} fontSize={10} fontFamily="var(--font-mono)">Vgs = -10V → 彻底导通</text>
          <text x={40} y={210} fill={MUTED} fontSize={9.5}>反接时体二极管反偏，Vgs=0 截止</text>
        </svg>
      );

    /* 2. High-Side PMOS Switch + Soft-Start (3.3V MCU -> 24V rail) */
    case 'pmos-highside-softstart':
      return (
        <svg viewBox="0 0 720 275" role="img" aria-label="3.3V控24V高边PMOS缓启动开关原理图">
          <text x={20} y={64} fill={PWR} fontSize={11.5} fontFamily="var(--font-mono)" fontWeight={700}>+24V_IN</text>
          <line x1={82} y1={60} x2={262} y2={60} stroke={PWR} strokeWidth={2.2} />
          {/* PMOS S left, D right */}
          <PmosH cx={290} cy={60} leftIsDrain={false} refDes="Q1" part="AOD4185" />
          <line x1={318} y1={60} x2={610} y2={60} stroke={GND_COL} strokeWidth={2.2} />
          <text x={618} y={64} fill={GND_COL} fontSize={11.5} fontFamily="var(--font-mono)" fontWeight={700}>+24V_SW</text>

          {/* R_GS Pull-up (100k) + Soft-Start Cap C_GS (100nF) + Zener D1 (12V) */}
          <Dot x={170} y={60} color={PWR} />
          <line x1={170} y1={60} x2={170} y2={76} stroke={WIRE} strokeWidth={1.8} />
          <ResV cx={170} cy={98} refDes="R1" val="100kΩ" labelLeft={true} />
          <line x1={170} y1={120} x2={170} y2={132} stroke={WIRE} strokeWidth={1.8} />

          <Dot x={224} y={60} color={PWR} />
          <line x1={224} y1={60} x2={224} y2={82} stroke={WIRE} strokeWidth={1.8} />
          <CapV cx={224} cy={98} refDes="C_ss" val="100nF" labelLeft={false} color={SIG} />
          <line x1={224} y1={114} x2={224} y2={132} stroke={WIRE} strokeWidth={1.8} />

          <line x1={170} y1={132} x2={376} y2={132} stroke={WIRE} strokeWidth={1.8} />
          <line x1={290} y1={88} x2={290} y2={132} stroke={WIRE} strokeWidth={1.8} />
          <Dot x={290} y={132} />
          <Dot x={224} y={132} />

          {/* R2 Divider / Current limit to Q2 NMOS */}
          <ResV cx={376} cy={154} refDes="R2" val="100kΩ" />
          <line x1={376} y1={176} x2={376} y2={182} stroke={WIRE} strokeWidth={1.8} />
          <NmosSym cx={368} cy={208} refDes="Q2" part="2N7002" />
          <Gnd x={376} y={234} />

          {/* MCU Gate drive for Q2 */}
          <text x={32} y={220} fill={SIG} fontSize={11} fontFamily="var(--font-mono)" fontWeight={700}>MCU_EN (3.3V)</text>
          <line x1={138} y1={216} x2={176} y2={216} stroke={SIG} strokeWidth={1.8} />
          <ResH cx={198} cy={216} refDes="R3" val="1kΩ" />
          <line x1={220} y1={216} x2={342} y2={216} stroke={SIG} strokeWidth={1.8} />
          <Dot x={256} y={216} />
          <ResV cx={256} cy={238} refDes="R4" val="47k" labelLeft={true} />
          <line x1={256} y1={260} x2={256} y2={266} stroke={GND_COL} strokeWidth={1.8} />
          <text x={274} y={266} fill={GND_COL} fontSize={9.5} fontFamily="var(--font-mono)">GND</text>

          {/* Load Cap showing inrush limitation */}
          <Dot x={544} y={60} color={GND_COL} />
          <line x1={544} y1={60} x2={544} y2={114} stroke={WIRE} strokeWidth={1.8} />
          <CapV cx={544} cy={130} refDes="C_LOAD" val="470µF" polarized={true} />
          <line x1={544} y1={146} x2={544} y2={234} stroke={WIRE} strokeWidth={1.8} />
          <Gnd x={544} y={234} />

          <text x={556} y={196} fill={PWR} fontSize={10} fontWeight={700}>C_ss + R1/R2 延缓栅压下降</text>
          <text x={556} y={212} fill={MUTED} fontSize={9.5}>将上电浪涌限制在 1~2A 内</text>
        </svg>
      );

    /* 3. Dual Power OR-ing Seamless Switchover */
    case 'power-oring':
      return (
        <svg viewBox="0 0 720 245" role="img" aria-label="双电源自动切换OR-ing合路原理图">
          {/* Path 1: Main 12V */}
          <text x={22} y={64} fill={PWR} fontSize={11.5} fontFamily="var(--font-mono)" fontWeight={700}>MAIN_12V</text>
          <line x1={96} y1={60} x2={182} y2={60} stroke={PWR} strokeWidth={2.2} />
          <DiodeH cx={200} cy={60} kind="schottky" refDes="D1" val="SS34 (40V/3A)" color={PWR} />
          <line x1={218} y1={60} x2={410} y2={60} stroke={PWR} strokeWidth={2.2} />

          {/* Path 2: UPS 12V */}
          <text x={22} y={144} fill={SIG} fontSize={11.5} fontFamily="var(--font-mono)" fontWeight={700}>UPS_12V</text>
          <line x1={96} y1={140} x2={182} y2={140} stroke={SIG} strokeWidth={2.2} />
          <DiodeH cx={200} cy={140} kind="schottky" refDes="D2" val="SS34 (40V/3A)" color={SIG} />
          <line x1={218} y1={140} x2={410} y2={140} stroke={SIG} strokeWidth={2.2} />

          {/* Join node */}
          <line x1={410} y1={60} x2={410} y2={140} stroke={GND_COL} strokeWidth={2.2} />
          <Dot x={410} y={100} color={GND_COL} />
          <line x1={410} y1={100} x2={606} y2={100} stroke={GND_COL} strokeWidth={2.4} />
          <text x={614} y={104} fill={GND_COL} fontSize={12} fontFamily="var(--font-mono)" fontWeight={700}>SYS_12V</text>

          {/* Hold-up Electrolytic + High-Frequency Ceramic Capacitors */}
          <Dot x={466} y={100} color={GND_COL} />
          <line x1={466} y1={100} x2={466} y2={144} stroke={WIRE} strokeWidth={1.8} />
          <CapV cx={466} cy={160} refDes="C_HOLD" val="220µF/25V" polarized={true} labelLeft={true} />
          <line x1={466} y1={176} x2={466} y2={204} stroke={WIRE} strokeWidth={1.8} />
          <Gnd x={466} y={204} />

          <Dot x={544} y={100} color={GND_COL} />
          <line x1={544} y1={100} x2={544} y2={144} stroke={WIRE} strokeWidth={1.8} />
          <CapV cx={544} cy={160} refDes="C_HF" val="10µF X7R" color={SIG} />
          <line x1={544} y1={176} x2={544} y2={204} stroke={WIRE} strokeWidth={1.8} />
          <Gnd x={544} y={204} />

          {/* Voltage sense divider */}
          <Dot x={130} y={60} color={PWR} />
          <line x1={130} y1={60} x2={130} y2={172} stroke={MUTED} strokeWidth={1.4} strokeDasharray="4 2" />
          <rect x={30} y={176} width={280} height={54} rx={8} fill={ELEV} stroke={SIG} strokeWidth={1.2} />
          <text x={42} y={196} fill={SIG} fontSize={10.5} fontWeight={700}>工作原理：高电压优先供电 + 零倒灌</text>
          <text x={42} y={214} fill={MUTED} fontSize={9.5}>大电流(&gt;2A)场景将 D1/D2 换为理想二极管控制器</text>
          <text x={42} y={226} fill={MUTED} fontSize={9.5}>（如 LM74700 + NMOS）可将压降从 0.45V 降至 20mV</text>
        </svg>
      );

    /* 4. LDO Linear Regulator Complete Peripheral */
    case 'ldo-basic':
      return (
        <svg viewBox="0 0 720 245" role="img" aria-label="LDO 线性稳压完整原理图">
          <text x={18} y={74} fill={PWR} fontSize={12} fontFamily="var(--font-mono)" fontWeight={700}>5V_IN</text>
          <line x1={70} y1={70} x2={250} y2={70} stroke={PWR} strokeWidth={2.2} />
          {/* CIN1 + CIN2 */}
          <Dot x={122} y={70} color={PWR} />
          <line x1={122} y1={70} x2={122} y2={114} stroke={WIRE} strokeWidth={1.8} />
          <CapV cx={122} cy={130} refDes="C1" val="10µF" labelLeft={true} />
          <line x1={122} y1={146} x2={122} y2={194} stroke={WIRE} strokeWidth={1.8} />
          <Gnd x={122} y={194} />

          <Dot x={190} y={70} color={PWR} />
          <line x1={190} y1={70} x2={190} y2={114} stroke={WIRE} strokeWidth={1.8} />
          <CapV cx={190} cy={130} refDes="C2" val="0.1µF" />
          <line x1={190} y1={146} x2={190} y2={194} stroke={WIRE} strokeWidth={1.8} />
          <Gnd x={190} y={194} />

          {/* LDO IC Symbol */}
          <g data-schematic-part="U1">
            <rect x={250} y={44} width={166} height={96} rx={6} fill={PANEL} stroke={GND_COL} strokeWidth={2} />
            <text x={333} y={70} textAnchor="middle" fill={GND_COL} fontSize={12} fontFamily="var(--font-mono)" fontWeight={700}>U1 AMS1117-3.3</text>
            <text x={260} y={74} fill={PWR} fontSize={9.5} fontFamily="var(--font-mono)">3 IN</text>
            <text x={406} y={74} textAnchor="end" fill={SIG} fontSize={9.5} fontFamily="var(--font-mono)">OUT 2</text>
            <text x={406} y={96} textAnchor="end" fill={SIG} fontSize={9.5} fontFamily="var(--font-mono)">TAB 4</text>
            <text x={333} y={130} textAnchor="middle" fill={GND_COL} fontSize={9.5} fontFamily="var(--font-mono)">1 GND / ADJ</text>
          </g>
          <line x1={333} y1={140} x2={333} y2={194} stroke={GND_COL} strokeWidth={2} />
          <Gnd x={333} y={194} />

          {/* Pin 2 + Pin 4 tied to 3V3 */}
          <line x1={416} y1={70} x2={610} y2={70} stroke={SIG} strokeWidth={2.2} />
          <path d="M 416 92 L 444 92 L 444 70" fill="none" stroke={SIG} strokeWidth={2} />
          <Dot x={444} y={70} color={SIG} />
          <text x={618} y={74} fill={SIG} fontSize={12} fontFamily="var(--font-mono)" fontWeight={700}>3V3_OUT</text>

          {/* COUT1 + COUT2 */}
          <Dot x={496} y={70} color={SIG} />
          <line x1={496} y1={70} x2={496} y2={114} stroke={WIRE} strokeWidth={1.8} />
          <CapV cx={496} cy={130} refDes="C3" val="22µF" polarized={true} />
          <line x1={496} y1={146} x2={496} y2={194} stroke={WIRE} strokeWidth={1.8} />
          <Gnd x={496} y={194} />

          <Dot x={576} y={70} color={SIG} />
          <line x1={576} y1={70} x2={576} y2={114} stroke={WIRE} strokeWidth={1.8} />
          <CapV cx={576} cy={130} refDes="C4" val="0.1µF" />
          <line x1={576} y1={146} x2={576} y2={194} stroke={WIRE} strokeWidth={1.8} />
          <Gnd x={576} y={194} />
        </svg>
      );

    /* 5. Synchronous Buck Converter Full Production Schematic */
    case 'buck-basic':
      return (
        <svg viewBox="0 0 780 285" role="img" aria-label="同步 Buck 开关降压完整原理图">
          <text x={14} y={64} fill={PWR} fontSize={11.5} fontFamily="var(--font-mono)" fontWeight={700}>VIN_12V</text>
          <line x1={74} y1={60} x2={266} y2={60} stroke={PWR} strokeWidth={2.2} />
          {/* CIN (10uF x2) + C_HF (0.1uF) */}
          <Dot x={102} y={60} color={PWR} />
          <line x1={102} y1={60} x2={102} y2={114} stroke={WIRE} strokeWidth={1.8} />
          <CapV cx={102} cy={130} refDes="CIN" val="10µF×2" labelLeft={true} />
          <line x1={102} y1={146} x2={102} y2={232} stroke={WIRE} strokeWidth={1.8} />
          <Gnd x={102} y={232} label="PGND" />

          <Dot x={146} y={60} color={PWR} />
          <line x1={146} y1={60} x2={146} y2={114} stroke={WIRE} strokeWidth={1.8} />
          <CapV cx={146} cy={130} refDes="C_HF" val="0.1µF" color={SIG} />
          <line x1={146} y1={146} x2={146} y2={232} stroke={WIRE} strokeWidth={1.8} />
          <Gnd x={146} y={232} />

          {/* EN UVLO divider */}
          <Dot x={214} y={60} color={PWR} />
          <ResV cx={214} cy={88} refDes="R_EN1" val="100k" />
          <line x1={214} y1={60} x2={214} y2={66} stroke={WIRE} strokeWidth={1.8} />
          <line x1={214} y1={110} x2={214} y2={132} stroke={WIRE} strokeWidth={1.8} />
          <Dot x={214} y={118} />
          <line x1={214} y1={118} x2={266} y2={118} stroke={SIG} strokeWidth={1.8} />
          <ResV cx={214} cy={154} refDes="R_EN2" val="20k" />
          <line x1={214} y1={176} x2={214} y2={232} stroke={WIRE} strokeWidth={1.8} />
          <Gnd x={214} y={232} />

          {/* Buck IC */}
          <rect x={266} y={40} width={138} height={140} rx={6} fill={PANEL} stroke={SIG} strokeWidth={2} />
          <text x={335} y={82} textAnchor="middle" fill={SIG} fontSize={10.5} fontFamily="var(--font-mono)" fontWeight={700}>U1 · TPS54202</text>
          <text x={274} y={64} fill={PWR} fontSize={9.5} fontFamily="var(--font-mono)">VIN</text>
          <text x={274} y={122} fill={SIG} fontSize={9.5} fontFamily="var(--font-mono)">EN</text>
          <text x={396} y={64} textAnchor="end" fill={WARN} fontSize={9.5} fontFamily="var(--font-mono)">SW</text>
          <text x={396} y={102} textAnchor="end" fill={PWR} fontSize={9.5} fontFamily="var(--font-mono)">BST</text>
          <text x={396} y={152} textAnchor="end" fill={GND_COL} fontSize={9.5} fontFamily="var(--font-mono)">FB</text>
          <text x={335} y={172} textAnchor="middle" fill={GND_COL} fontSize={9.5} fontFamily="var(--font-mono)">GND</text>
          <line x1={335} y1={180} x2={335} y2={232} stroke={GND_COL} strokeWidth={2} />
          <Gnd x={335} y={232} />

          {/* SW -> BST Cap -> Inductor L1 -> VOUT */}
          <line x1={404} y1={60} x2={492} y2={60} stroke={WARN} strokeWidth={2.4} />
          <Dot x={448} y={60} color={WARN} />
          <line x1={404} y1={98} x2={418} y2={98} stroke={PWR} strokeWidth={1.8} />
          <CapH cx={434} cy={98} refDes="C_BST" val="0.1µF" color={PWR} />
          <path d="M 450 98 L 448 98 L 448 60" fill="none" stroke={PWR} strokeWidth={1.8} />

          <InductorH cx={518} cy={60} refDes="L1" val="10µH / 3A" />
          <line x1={544} y1={60} x2={714} y2={60} stroke={SIG} strokeWidth={2.4} />
          <text x={720} y={64} fill={SIG} fontSize={11.5} fontFamily="var(--font-mono)" fontWeight={700}>3.3V</text>

          {/* COUT */}
          <Dot x={588} y={60} color={SIG} />
          <line x1={588} y1={60} x2={588} y2={114} stroke={WIRE} strokeWidth={1.8} />
          <CapV cx={588} cy={130} refDes="COUT" val="22µF×2" />
          <line x1={588} y1={146} x2={588} y2={232} stroke={WIRE} strokeWidth={1.8} />
          <Gnd x={588} y={232} />

          {/* FB Divider Rtop / Rbot */}
          <Dot x={668} y={60} color={SIG} />
          <line x1={668} y1={60} x2={668} y2={94} stroke={WIRE} strokeWidth={1.8} />
          <ResV cx={668} cy={116} refDes="Rtop" val="45.3k 1%" color={GND_COL} />
          <line x1={668} y1={138} x2={668} y2={164} stroke={WIRE} strokeWidth={1.8} />
          <Dot x={668} y={148} color={GND_COL} />
          <line x1={404} y1={148} x2={668} y2={148} stroke={GND_COL} strokeWidth={1.8} />
          <ResV cx={668} cy={186} refDes="Rbot" val="10.0k 1%" color={GND_COL} />
          <line x1={668} y1={208} x2={668} y2={232} stroke={WIRE} strokeWidth={1.8} />
          <Gnd x={668} y={232} label="AGND" />
        </svg>
      );

    /* 6. Boost Step-Up Converter (24V -> 31V, SI-V300 LTM4656 topology) */
    case 'boost-basic':
      return (
        <svg viewBox="0 0 760 260" role="img" aria-label="Boost 升压转换器核心拓扑原理图">
          <text x={18} y={74} fill={PWR} fontSize={12} fontFamily="var(--font-mono)" fontWeight={700}>VIN 24V</text>
          <line x1={82} y1={70} x2={164} y2={70} stroke={PWR} strokeWidth={2.2} />
          <Dot x={118} y={70} color={PWR} />
          <line x1={118} y1={70} x2={118} y2={120} stroke={WIRE} strokeWidth={1.8} />
          <CapV cx={118} cy={136} refDes="CIN" val="22µF/50V" labelLeft={true} />
          <line x1={118} y1={152} x2={118} y2={212} stroke={WIRE} strokeWidth={1.8} />
          <Gnd x={118} y={212} />

          {/* Boost Inductor L1 */}
          <InductorH cx={190} cy={70} refDes="L1" val="15µH / 6A" />
          <line x1={216} y1={70} x2={372} y2={70} stroke={WARN} strokeWidth={2.4} />
          <text x={294} y={56} textAnchor="middle" fill={WARN} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>SW 高压开关节点</text>

          {/* Low-side Power Switch Q1 */}
          <Dot x={294} y={70} color={WARN} />
          <line x1={294} y1={70} x2={294} y2={116} stroke={WIRE} strokeWidth={2} />
          <NmosSym cx={286} cy={142} refDes="Q1" part="PWM 开关管" />
          <line x1={294} y1={168} x2={294} y2={212} stroke={WIRE} strokeWidth={2} />
          <Gnd x={294} y={212} />
          <text x={218} y={154} textAnchor="end" fill={SIG} fontSize={9.5} fontFamily="var(--font-mono)">PWM_DRV</text>
          <line x1={224} y1={150} x2={260} y2={150} stroke={SIG} strokeWidth={1.8} />

          {/* Catch Schottky Diode D1 -> VOUT */}
          <DiodeH cx={390} cy={70} kind="schottky" refDes="D1" val="SS56 (60V)" color={PWR} />
          <line x1={408} y1={70} x2={660} y2={70} stroke={SIG} strokeWidth={2.4} />
          <text x={666} y={74} fill={SIG} fontSize={12} fontFamily="var(--font-mono)" fontWeight={700}>VOUT 31V</text>

          {/* COUT1 (22uF x2 MLCC closest to D1) + COUT2 (47uF/50V Electrolytic) */}
          <Dot x={456} y={70} color={SIG} />
          <line x1={456} y1={70} x2={456} y2={120} stroke={WIRE} strokeWidth={1.8} />
          <CapV cx={456} cy={136} refDes="COUT1" val="22µF×2" color={SIG} />
          <line x1={456} y1={152} x2={456} y2={212} stroke={WIRE} strokeWidth={1.8} />
          <Gnd x={456} y={212} />

          <Dot x={536} y={70} color={SIG} />
          <line x1={536} y1={70} x2={536} y2={120} stroke={WIRE} strokeWidth={1.8} />
          <CapV cx={536} cy={136} refDes="COUT2" val="47µF/50V" polarized={true} />
          <line x1={536} y1={152} x2={536} y2={212} stroke={WIRE} strokeWidth={1.8} />
          <Gnd x={536} y={212} />

          {/* FB Divider */}
          <Dot x={622} y={70} color={SIG} />
          <line x1={622} y1={70} x2={622} y2={84} stroke={WIRE} strokeWidth={1.8} />
          <ResV cx={622} cy={106} refDes="R1" val="50.5k" color={GND_COL} />
          <line x1={622} y1={128} x2={622} y2={148} stroke={WIRE} strokeWidth={1.8} />
          <Dot x={622} y={138} color={GND_COL} />
          <text x={652} y={142} fill={GND_COL} fontSize={9.5} fontFamily="var(--font-mono)">→ FB</text>
          <ResV cx={622} cy={170} refDes="R2" val="1.0k" color={GND_COL} />
          <line x1={622} y1={192} x2={622} y2={212} stroke={WIRE} strokeWidth={1.8} />
          <Gnd x={622} y={212} />
        </svg>
      );

    /* 7. Three-Stage Industrial ESD / Surge Protection */
    case 'esd-tvs-protect':
      return (
        <svg viewBox="0 0 720 250" role="img" aria-label="外部接口三级防雷浪涌与ESD保护原理图">
          <text x={18} y={74} fill={WARN} fontSize={11.5} fontFamily="var(--font-mono)" fontWeight={700}>EXT_LINE+</text>
          <line x1={94} y1={70} x2={244} y2={70} stroke={WARN} strokeWidth={2.2} />
          {/* Stage 1: GDT */}
          <Dot x={160} y={70} color={WARN} />
          <line x1={160} y1={70} x2={160} y2={106} stroke={WIRE} strokeWidth={1.8} />
          <circle cx={160} cy={126} r={18} fill={PANEL} stroke={WARN} strokeWidth={1.8} />
          <polygon points="154,116 166,116 160,124" fill={WARN} />
          <polygon points="154,136 166,136 160,128" fill={WARN} />
          <text x={184} y={122} fill={WIRE} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>GDT1</text>
          <text x={184} y={134} fill={WARN} fontSize={9.5} fontFamily="var(--font-mono)">90V 泄大浪涌</text>
          <line x1={160} y1={144} x2={160} y2={198} stroke={WARN} strokeWidth={2} />
          <Gnd x={160} y={198} label="PGND(机壳)" color={WARN} />

          {/* Stage 2: PTC / Decoupling Resistor */}
          <ResH cx={266} cy={70} refDes="PTC1 / 10Ω" val="二级退耦限流" color={PWR} />
          <line x1={288} y1={70} x2={520} y2={70} stroke={SIG} strokeWidth={2.2} />

          {/* Stage 3: Bidirectional TVS */}
          <Dot x={390} y={70} color={SIG} />
          <line x1={390} y1={70} x2={390} y2={108} stroke={WIRE} strokeWidth={1.8} />
          <DiodeV cx={390} cy={126} kind="tvs" refDes="TVS1" val="SMBJ24CA" color={GND_COL} />
          <line x1={390} y1={144} x2={390} y2={198} stroke={GND_COL} strokeWidth={2} />
          <Gnd x={390} y={198} label="GND(板内)" />

          {/* Protected IC */}
          <rect x={520} y={44} width={154} height={58} rx={8} fill={PANEL} stroke={SIG} strokeWidth={1.8} />
          <text x={597} y={70} textAnchor="middle" fill={SIG} fontSize={11.5} fontWeight={700}>受保护内部芯片</text>
          <text x={597} y={88} textAnchor="middle" fill={MUTED} fontSize={9.5}>浪涌路径直线经过保护件</text>
        </svg>
      );

    /* 8. NPN BJT Deep-Saturation Switch */
    case 'bjt-switch':
      return (
        <svg viewBox="0 0 720 255" role="img" aria-label="NPN 三极管饱和开关电路原理图">
          <Vcc x={384} y={46} label="+12V" />
          {/* Load + Freewheel diode */}
          <ResV cx={384} cy={78} refDes="RL / 继电器" val="120Ω (100mA)" labelLeft={true} color={PWR} />
          <line x1={384} y1={46} x2={384} y2={56} stroke={PWR} strokeWidth={2} />
          <line x1={384} y1={100} x2={384} y2={132} stroke={WIRE} strokeWidth={2} />

          {/* Freewheel diode parallel to coil */}
          <Dot x={384} y={52} color={PWR} />
          <Dot x={384} y={108} />
          <line x1={384} y1={52} x2={466} y2={52} stroke={WARN} strokeWidth={1.6} />
          <line x1={466} y1={52} x2={466} y2={62} stroke={WARN} strokeWidth={1.6} />
          <DiodeV cx={466} cy={80} kind="standard" up={true} refDes="D1" val="1N4148/SS14" color={WARN} />
          <line x1={466} y1={98} x2={466} y2={108} stroke={WARN} strokeWidth={1.6} />
          <line x1={384} y1={108} x2={466} y2={108} stroke={WARN} strokeWidth={1.6} />

          {/* NPN Q1 */}
          <NpnSym cx={374} cy={156} refDes="Q1" part="S8050 (β≥100)" />
          <line x1={384} y1={180} x2={384} y2={208} stroke={GND_COL} strokeWidth={2} />
          <Gnd x={384} y={208} />

          {/* Base drive */}
          <text x={32} y={160} fill={SIG} fontSize={11.5} fontFamily="var(--font-mono)" fontWeight={700}>MCU_IO (3.3V)</text>
          <line x1={134} y1={156} x2={182} y2={156} stroke={SIG} strokeWidth={2} />
          <ResH cx={204} cy={156} refDes="R1 (基极限流)" val="260Ω→270Ω" />
          <line x1={226} y1={156} x2={350} y2={156} stroke={SIG} strokeWidth={2} />
          <Dot x={274} y={156} />
          <ResV cx={274} cy={180} refDes="R2" val="10kΩ" labelLeft={true} />
          <line x1={274} y1={202} x2={274} y2={208} stroke={GND_COL} strokeWidth={1.8} />
          <Gnd x={274} y={208} />
        </svg>
      );

    /* 9. NMOS Low-Side Switch with Inductive Freewheel */
    case 'nmos-lowside':
      return (
        <svg viewBox="0 0 720 260" role="img" aria-label="NMOS 低边开关与感性续流原理图">
          <Vcc x={386} y={46} label="+12V / +24V" />
          <line x1={386} y1={46} x2={386} y2={58} stroke={PWR} strokeWidth={2} />
          <ResV cx={386} cy={80} refDes="LOAD" val="继电器/电机/LED" labelLeft={true} color={PWR} />
          <line x1={386} y1={102} x2={386} y2={132} stroke={WIRE} strokeWidth={2} />

          <Dot x={386} y={52} color={PWR} />
          <Dot x={386} y={110} />
          <line x1={386} y1={52} x2={474} y2={52} stroke={WARN} strokeWidth={1.6} />
          <DiodeV cx={474} cy={81} kind="schottky" up={true} refDes="D1" val="SS14 续流" color={WARN} />
          <line x1={474} y1={52} x2={474} y2={63} stroke={WARN} strokeWidth={1.6} />
          <line x1={474} y1={99} x2={474} y2={110} stroke={WARN} strokeWidth={1.6} />
          <line x1={386} y1={110} x2={474} y2={110} stroke={WARN} strokeWidth={1.6} />

          <NmosSym cx={378} cy={158} refDes="Q1" part="AO3400 (Vgs_th≈1V)" />
          <line x1={386} y1={184} x2={386} y2={212} stroke={GND_COL} strokeWidth={2} />
          <Gnd x={386} y={212} />

          <text x={32} y={170} fill={SIG} fontSize={11.5} fontFamily="var(--font-mono)" fontWeight={700}>MCU_IO (3.3V)</text>
          <line x1={134} y1={166} x2={198} y2={166} stroke={SIG} strokeWidth={2} />
          <Dot x={166} y={166} />
          <ResV cx={166} cy={190} refDes="R2" val="10k 下拉" labelLeft={true} />
          <Gnd x={166} y={212} />
          <ResH cx={220} cy={166} refDes="R1" val="100Ω" />
          <line x1={242} y1={166} x2={352} y2={166} stroke={SIG} strokeWidth={2} />
        </svg>
      );

    /* 10. ULN2803 Darlington Sink Array */
    case 'uln2803-driver':
      return (
        <svg viewBox="0 0 720 250" role="img" aria-label="ULN2803 达林顿阵列多路驱动原理图">
          <Vcc x={526} y={42} label="+24V (继电器供电)" />
          {/* ULN2803 IC */}
          <g data-schematic-part="U1">
            <rect x={210} y={56} width={174} height={138} rx={6} fill={PANEL} stroke={SIG} strokeWidth={2} />
            <text x={297} y={80} textAnchor="middle" fill={SIG} fontSize={12} fontFamily="var(--font-mono)" fontWeight={700}>ULN2803A</text>
            <text x={297} y={98} textAnchor="middle" fill={MUTED} fontSize={9.5}>8 路集电极开路灌电流</text>
            <text x={220} y={120} fill={SIG} fontSize={9.5} fontFamily="var(--font-mono)">IN1..8 (内置2.7k)</text>
            <text x={374} y={120} textAnchor="end" fill={PWR} fontSize={9.5} fontFamily="var(--font-mono)">OUT1..8</text>
            <text x={374} y={154} textAnchor="end" fill={WARN} fontSize={9.5} fontFamily="var(--font-mono)">COM (Pin10)</text>
            <text x={297} y={184} textAnchor="middle" fill={GND_COL} fontSize={9.5} fontFamily="var(--font-mono)">GND (Pin9)</text>
          </g>
          <line x1={297} y1={194} x2={297} y2={212} stroke={GND_COL} strokeWidth={2} />
          <Gnd x={297} y={212} />

          {/* Input */}
          <text x={26} y={120} fill={SIG} fontSize={11} fontFamily="var(--font-mono)" fontWeight={700}>FPGA/MCU 3.3V</text>
          <line x1={134} y1={116} x2={210} y2={116} stroke={SIG} strokeWidth={2} />

          {/* Output -> Relay Coil -> +24V */}
          <line x1={384} y1={116} x2={526} y2={116} stroke={WIRE} strokeWidth={2} />
          <line x1={526} y1={42} x2={526} y2={58} stroke={PWR} strokeWidth={2} />
          <ResV cx={526} cy={80} refDes="K1 线圈" val="24V / 30mA" color={PWR} />
          <line x1={526} y1={102} x2={526} y2={116} stroke={WIRE} strokeWidth={2} />

          {/* COM pin -> +24V for internal freewheel diodes! */}
          <g data-schematic-part="COM">
            <path d="M 384 150 L 636 150 L 636 42 L 526 42" fill="none" stroke={WARN} strokeWidth={1.8} strokeDasharray="5 3" />
            <Dot x={526} y={42} color={PWR} />
            <text x={516} y={170} textAnchor="middle" fill={WARN} fontSize={10} fontWeight={700}>
              COM (Pin 10) 必须接 +24V 以启用内部 8 路续流二极管！
            </text>
          </g>
        </svg>
      );

    /* 11. Single-MOSFET Bidirectional Level Shifter (BSS138) */
    case 'level-shift-mos':
      return (
        <svg viewBox="0 0 720 250" role="img" aria-label="BSS138 单MOS双向电平转换原理图">
          <Vcc x={196} y={44} label="+3.3V (低压侧)" color={SIG} />
          <Vcc x={500} y={44} label="+5.0V (高压侧)" color={PWR} />

          {/* Pull-up R1 (3.3V) & R2 (5V) */}
          <line x1={196} y1={44} x2={196} y2={62} stroke={SIG} strokeWidth={2} />
          <ResV cx={196} cy={84} refDes="R1" val="4.7kΩ" labelLeft={true} color={SIG} />
          <line x1={196} y1={106} x2={196} y2={150} stroke={SIG} strokeWidth={2} />

          <line x1={500} y1={44} x2={500} y2={62} stroke={PWR} strokeWidth={2} />
          <ResV cx={500} cy={84} refDes="R2" val="4.7kΩ" color={PWR} />
          <line x1={500} y1={106} x2={500} y2={150} stroke={PWR} strokeWidth={2} />

          {/* Horizontal NMOS Q1 (Source left=LV, Drain right=HV, Gate tied to 3.3V!) */}
          <g data-schematic-part="Q1">
            <rect x={286} y={118} width={126} height={64} rx={32} fill={PANEL} stroke={SIG} strokeWidth={1.6} />
            <text x={349} y={145} textAnchor="middle" fill={SIG} fontSize={11} fontFamily="var(--font-mono)" fontWeight={700}>Q1 BSS138</text>
            <text x={349} y={163} textAnchor="middle" fill={MUTED} fontSize={9.5} fontFamily="var(--font-mono)">S(左) ←─|─→ D(右)</text>
            {/* Gate up to +3.3V */}
            <path d="M 349 118 L 349 44 L 196 44" fill="none" stroke={SIG} strokeWidth={1.8} />
            <Dot x={196} y={44} color={SIG} />
            <text x={358} y={108} fill={SIG} fontSize={9.5} fontFamily="var(--font-mono)">G 接 3.3V</text>
          </g>

          {/* LV & HV signal rails */}
          <line x1={76} y1={150} x2={286} y2={150} stroke={SIG} strokeWidth={2.2} />
          <Dot x={196} y={150} color={SIG} />
          <text x={22} y={154} fill={SIG} fontSize={11.5} fontFamily="var(--font-mono)" fontWeight={700}>SDA_3V3</text>

          <line x1={412} y1={150} x2={610} y2={150} stroke={PWR} strokeWidth={2.2} />
          <Dot x={500} y={150} color={PWR} />
          <text x={618} y={154} fill={PWR} fontSize={11.5} fontFamily="var(--font-mono)" fontWeight={700}>SDA_5V</text>

          <text x={360} y={214} textAnchor="middle" fill={MUTED} fontSize={10.5}>
            双向免方向脚原理：左拉低→Vgs=+3.3V 导通拉低右侧；右拉低→体二极管先拉低左侧至0.7V→Vgs=+2.6V 彻底导通！
          </text>
        </svg>
      );

    default:
      return null;
  }
}
