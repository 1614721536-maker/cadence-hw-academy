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
  MUTED,
  NmosSym,
  NpnSym,
  OpAmpSym,
  PANEL,
  PWR,
  ResH,
  ResV,
  SIG,
  Vcc,
  WARN,
  WIRE,
} from './SchematicPrimitives';

/**
 * Part 4: 10 essential universal hardware engineer circuits (bringing total to 50).
 * Every schematic uses exact pin-aligned IEEE/IEC primitives and matches all keyParts refdes
 * for bidirectional card <-> SVG highlight and click navigation.
 */
export function renderCircuitSchematicPart4(blockId: string): React.ReactNode | null {
  switch (blockId) {
    /* 41. Half-Bridge NMOS Bootstrap Gate Driver + Dead-Time */
    case 'halfbridge-bootstrap':
      return (
        <svg viewBox="0 0 740 285" role="img" aria-label="半桥 NMOS 自举栅极驱动与死区控制原理图">
          {/* 12V Gate Drive Supply */}
          <Vcc x={156} y={42} label="+12V_DRV" />
          <line x1={156} y1={42} x2={156} y2={62} stroke={PWR} strokeWidth={2} />
          <Dot x={156} y={62} color={PWR} />
          {/* Bootstrap Diode D_BOOT */}
          <line x1={156} y1={62} x2={252} y2={62} stroke={PWR} strokeWidth={2} />
          <DiodeH cx={270} cy={62} kind="schottky" refDes="D_BOOT" val="ES1D" color={WARN} />
          <line x1={288} y1={62} x2={342} y2={62} stroke={WARN} strokeWidth={2} />
          <Dot x={342} y={62} color={WARN} />
          <text x={342} y={48} textAnchor="middle" fill={WARN} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>
            VB (浮升至 60V)
          </text>

          {/* Driver IC U1 */}
          <rect x={92} y={76} width={142} height={148} rx={8} fill={PANEL} stroke={SIG} strokeWidth={2} />
          <text x={163} y={100} textAnchor="middle" fill={SIG} fontSize={11} fontFamily="var(--font-mono)" fontWeight={700}>
            U1 (IR2104)
          </text>
          <text x={163} y={114} textAnchor="middle" fill={MUTED} fontSize={8.5} fontFamily="var(--font-mono)">
            内置死区 + UVLO
          </text>
          <text x={100} y={142} fill={SIG} fontSize={9} fontFamily="var(--font-mono)">PWM_IN</text>
          <text x={100} y={172} fill={SIG} fontSize={9} fontFamily="var(--font-mono)">SD#</text>
          <line x1={38} y1={138} x2={92} y2={138} stroke={SIG} strokeWidth={1.8} />
          <text x={32} y={142} textAnchor="end" fill={SIG} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>MCU</text>
          <line x1={52} y1={168} x2={92} y2={168} stroke={MUTED} strokeWidth={1.6} />

          {/* Driver Right Pins: VB, HO, VS, LO */}
          <text x={226} y={96} textAnchor="end" fill={WARN} fontSize={9} fontFamily="var(--font-mono)">VB</text>
          <text x={226} y={128} textAnchor="end" fill={SIG} fontSize={9} fontFamily="var(--font-mono)">HO</text>
          <text x={226} y={162} textAnchor="end" fill={PWR} fontSize={9} fontFamily="var(--font-mono)">VS</text>
          <text x={226} y={206} textAnchor="end" fill={SIG} fontSize={9} fontFamily="var(--font-mono)">LO</text>
          <line x1={156} y1={62} x2={156} y2={76} stroke={PWR} strokeWidth={2} />
          <line x1={163} y1={224} x2={163} y2={244} stroke={GND_COL} strokeWidth={1.8} />
          <Gnd x={163} y={244} />

          {/* VB connection to U1 & C_BOOT */}
          <path d="M 342 62 L 342 92 L 234 92" fill="none" stroke={WARN} strokeWidth={1.8} />
          <line x1={342} y1={92} x2={342} y2={108} stroke={WARN} strokeWidth={1.8} />
          <Dot x={342} y={92} color={WARN} />
          <CapV cx={342} cy={124} refDes="C_BOOT" val="1µF/25V" labelLeft={true} color={WARN} />
          <line x1={342} y1={140} x2={342} y2={158} stroke={PWR} strokeWidth={1.8} />
          <Dot x={342} y={158} color={PWR} />
          {/* VS line from U1 to SW */}
          <line x1={234} y1={158} x2={582} y2={158} stroke={PWR} strokeWidth={2.2} />
          <Dot x={582} y={158} color={PWR} />
          <line x1={582} y1={158} x2={682} y2={158} stroke={PWR} strokeWidth={2.4} />
          <text x={688} y={162} fill={PWR} fontSize={11} fontFamily="var(--font-mono)" fontWeight={700}>SW</text>
          <text x={688} y={175} fill={MUTED} fontSize={8.5} fontFamily="var(--font-mono)">0V/48V</text>

          {/* HO -> R_G1 + parallel fast-off D_OFF -> Q1 Gate */}
          <line x1={234} y1={124} x2={432} y2={124} stroke={SIG} strokeWidth={1.8} />
          <Dot x={412} y={124} color={SIG} />
          <ResH cx={454} cy={124} refDes="R_G1" val="10Ω" labelBelow={true} />
          <line x1={476} y1={124} x2={502} y2={124} stroke={SIG} strokeWidth={1.8} />
          <Dot x={502} y={124} color={SIG} />
          {/* Fast turn-off diode D_OFF parallel above R_G1 */}
          <path d="M 412 124 L 412 94 L 436 94" fill="none" stroke={WARN} strokeWidth={1.5} />
          <DiodeH cx={454} cy={94} reverse={true} refDes="D_OFF" val="1N4148" color={WARN} />
          <path d="M 472 94 L 502 94 L 502 124" fill="none" stroke={WARN} strokeWidth={1.5} />
          <line x1={502} y1={124} x2={548} y2={124} stroke={SIG} strokeWidth={1.8} />

          {/* High-side NMOS Q1 (Drain to +48V, Source to SW) */}
          <Vcc x={582} y={42} label="+48V_BUS" color={WARN} />
          <line x1={582} y1={42} x2={582} y2={90} stroke={WARN} strokeWidth={2.2} />
          <NmosSym cx={574} cy={116} refDes="Q1" part="高边 NMOS" />
          <line x1={582} y1={142} x2={582} y2={158} stroke={PWR} strokeWidth={2.2} />

          {/* Low-side NMOS Q2 (Drain to SW, Source to PGND) */}
          <line x1={582} y1={158} x2={582} y2={176} stroke={PWR} strokeWidth={2.2} />
          <NmosSym cx={574} cy={202} refDes="Q2" part="低边 NMOS" />
          <line x1={582} y1={228} x2={582} y2={244} stroke={GND_COL} strokeWidth={2.2} />
          <Gnd x={582} y={244} label="PGND" />

          {/* LO -> R_G2 -> Q2 Gate */}
          <line x1={234} y1={210} x2={432} y2={210} stroke={SIG} strokeWidth={1.8} />
          <ResH cx={454} cy={210} refDes="R_G2" val="10Ω" />
          <line x1={476} y1={210} x2={548} y2={210} stroke={SIG} strokeWidth={1.8} />

          <text x={370} y={276} textAnchor="middle" fill={MUTED} fontSize={9.5}>
            Q2导通(SW=0V)→12V经D_BOOT给C_BOOT充11.3V；Q1导通(SW=48V)→VB浮升至59.3V锁死Vgs≈11.3V，死区防直通！
          </text>
        </svg>
      );

    /* 42. Relay / Inductive Load Driver + Zener Fast-Decay + RC Snubber + PhotoMOS */
    case 'relay-snubber-photomos':
      return (
        <svg viewBox="0 0 740 275" role="img" aria-label="继电器稳压管快泄与触点 RC 灭弧原理图">
          {/* Coil side +24V */}
          <Vcc x={236} y={40} label="+24V_COIL" />
          <line x1={236} y1={40} x2={236} y2={62} stroke={PWR} strokeWidth={2.2} />
          <Dot x={236} y={62} color={PWR} />

          {/* Relay Coil K1 */}
          <g>
            <rect x={216} y={84} width={40} height={64} rx={5} fill={PANEL} stroke={PWR} strokeWidth={2} />
            <line x1={216} y1={140} x2={256} y2={92} stroke={PWR} strokeWidth={1.5} strokeDasharray="3 2" />
            <text x={208} y={112} textAnchor="end" fill={WIRE} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>K1</text>
            <text x={208} y={125} textAnchor="end" fill={PWR} fontSize={9} fontFamily="var(--font-mono)">24V 线圈</text>
          </g>
          <line x1={236} y1={62} x2={236} y2={84} stroke={PWR} strokeWidth={2} />
          <line x1={236} y1={148} x2={236} y2={166} stroke={WIRE} strokeWidth={2} />
          <Dot x={236} y={166} color={WIRE} />

          {/* Zener Fast-Decay branch: D1 (up) + DZ1 (down/zener) across coil */}
          <line x1={236} y1={62} x2={316} y2={62} stroke={WARN} strokeWidth={1.8} />
          <line x1={316} y1={62} x2={316} y2={76} stroke={WARN} strokeWidth={1.8} />
          <DiodeV cx={316} cy={94} kind="zener" up={false} refDes="DZ1" val="18V 稳压" color={WARN} />
          <line x1={316} y1={112} x2={316} y2={120} stroke={WARN} strokeWidth={1.8} />
          <DiodeV cx={316} cy={138} kind="standard" up={true} refDes="D1" val="1N4148" color={SIG} />
          <line x1={316} y1={156} x2={316} y2={166} stroke={WARN} strokeWidth={1.8} />
          <line x1={236} y1={166} x2={316} y2={166} stroke={WARN} strokeWidth={1.8} />
          <text x={324} y={56} fill={WARN} fontSize={8.5} fontFamily="var(--font-mono)">标称平台约 42.7V</text>

          {/* Low-side Driver Q1 */}
          <line x1={236} y1={166} x2={236} y2={176} stroke={WIRE} strokeWidth={2} />
          <NmosSym cx={228} cy={202} refDes="Q1" part="2N7002/60V" />
          <line x1={236} y1={228} x2={236} y2={242} stroke={GND_COL} strokeWidth={2} />
          <Gnd x={236} y={242} />
          {/* MCU drive */}
          <text x={24} y={214} fill={SIG} fontSize={10.5} fontFamily="var(--font-mono)" fontWeight={700}>MCU_IO</text>
          <line x1={76} y1={210} x2={112} y2={210} stroke={SIG} strokeWidth={1.8} />
          <ResH cx={134} cy={210} refDes="R_G" val="100Ω" />
          <line x1={156} y1={210} x2={202} y2={208} stroke={SIG} strokeWidth={1.8} />

          {/* Isolation Divider */}
          <line x1={418} y1={26} x2={418} y2={244} stroke={MUTED} strokeWidth={1.6} strokeDasharray="6 5" />
          <text x={418} y={20} textAnchor="middle" fill={MUTED} fontSize={9}>K1 机械触点与抑弧网络</text>

          {/* Contact + RC Snubber */}
          <text x={450} y={76} fill={PWR} fontSize={10.5} fontFamily="var(--font-mono)" fontWeight={700}>LOAD_PWR</text>
          <line x1={520} y1={72} x2={560} y2={72} stroke={PWR} strokeWidth={2.2} />
          <Dot x={546} y={72} color={PWR} />
          {/* Contact symbol */}
          <circle cx={564} cy={72} r={3.5} fill={PANEL} stroke={PWR} strokeWidth={2} />
          <line x1={567} y1={70} x2={606} y2={54} stroke={PWR} strokeWidth={2.2} />
          <circle cx={612} cy={72} r={3.5} fill={PANEL} stroke={PWR} strokeWidth={2} />
          <line x1={616} y1={72} x2={682} y2={72} stroke={PWR} strokeWidth={2.2} />
          <Dot x={636} y={72} color={PWR} />
          <text x={688} y={76} fill={GND_COL} fontSize={10.5} fontFamily="var(--font-mono)" fontWeight={700}>LOAD</text>

          {/* RC Snubber across contact */}
          <path d="M 546 72 L 546 132 L 552 132" fill="none" stroke={SIG} strokeWidth={1.8} />
          <ResH cx={574} cy={132} refDes="R_SNUB" val="47Ω/0.5W" labelBelow={true} />
          <line x1={596} y1={132} x2={604} y2={132} stroke={SIG} strokeWidth={1.8} />
          <CapH cx={620} cy={132} refDes="C_SNUB" val="0.1µF/250V" color={GND_COL} />
          <path d="M 636 132 L 636 72" fill="none" stroke={SIG} strokeWidth={1.8} />

          {/* PhotoMOS alternative callout box */}
          <rect x={452} y={178} width={258} height={60} rx={7} fill={ELEV} stroke={SIG} strokeWidth={1.5} />
          <text x={581} y={197} textAnchor="middle" fill={SIG} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>
            ATE 光继电器示例 · TLP4176G（常闭）
          </text>
          <text x={581} y={214} textAnchor="middle" fill={WIRE} fontSize={9}>
            LED 无电流 → 导通，驱动达标 → 断开
          </text>
          <text x={581} y={228} textAnchor="middle" fill={MUTED} fontSize={8.5}>
            25°C、120mA 时 R_on 典型 15Ω，最大 25Ω
          </text>

          <text x={370} y={266} textAnchor="middle" fill={MUTED} fontSize={9.5}>
            D1 与 DZ1 反向串联加速退磁。R_SNUB 限制触点闭合时 C_SNUB 的放电电流。
          </text>
        </svg>
      );

    /* 43. Multi-Channel Explicit-Direction Level Shifter & I_off Isolation */
    case 'level-shift-dir-ioff':
      return (
        <svg viewBox="0 0 740 265" role="img" aria-label="多通道显式方向电平转换与 I_off 掉电隔离原理图">
          {/* Domain A: 1.8V */}
          <Vcc x={244} y={40} label="+1V8 (VCCA)" color={SIG} />
          <line x1={244} y1={40} x2={244} y2={62} stroke={SIG} strokeWidth={2} />
          <Dot x={244} y={54} color={SIG} />
          <line x1={180} y1={54} x2={244} y2={54} stroke={SIG} strokeWidth={1.8} />
          <line x1={180} y1={54} x2={180} y2={76} stroke={SIG} strokeWidth={1.8} />
          <CapV cx={180} cy={92} refDes="CA" val="0.1µF" labelLeft={true} color={SIG} />
          <line x1={180} y1={108} x2={180} y2={128} stroke={GND_COL} strokeWidth={1.8} />
          <Gnd x={180} y={128} />

          {/* Domain B: 3.3V */}
          <Vcc x={436} y={40} label="+3V3 (VCCB)" color={PWR} />
          <line x1={436} y1={40} x2={436} y2={62} stroke={PWR} strokeWidth={2} />
          <Dot x={436} y={54} color={PWR} />
          <line x1={436} y1={54} x2={502} y2={54} stroke={PWR} strokeWidth={1.8} />
          <line x1={502} y1={54} x2={502} y2={76} stroke={PWR} strokeWidth={1.8} />
          <CapV cx={502} cy={92} refDes="CB" val="0.1µF" color={PWR} />
          <line x1={502} y1={108} x2={502} y2={128} stroke={GND_COL} strokeWidth={1.8} />
          <Gnd x={502} y={128} />

          {/* Central IC: U1 (74LVC8T245 / 74LVC1T45) */}
          <g data-schematic-part="U1">
            <rect x={224} y={62} width={232} height={154} rx={8} fill={PANEL} stroke={SIG} strokeWidth={2} />
            <line x1={340} y1={62} x2={340} y2={216} stroke={MUTED} strokeWidth={1.4} strokeDasharray="5 4" />
            <text x={340} y={84} textAnchor="middle" fill={SIG} fontSize={11} fontFamily="var(--font-mono)" fontWeight={700}>
              U1 (74LVC8T245 / 1T45)
            </text>
            <text x={340} y={100} textAnchor="middle" fill={GND_COL} fontSize={9} fontFamily="var(--font-mono)" fontWeight={700}>
              支持 I_off 局部掉电高阻隔离
            </text>

            {/* Left side pins */}
            <text x={234} y={128} fill={SIG} fontSize={9.5} fontFamily="var(--font-mono)">A1..A8 (1.8V)</text>
            <text x={234} y={162} fill={WARN} fontSize={9.5} fontFamily="var(--font-mono)">DIR (高=A→B)</text>
            <text x={234} y={194} fill={WARN} fontSize={9.5} fontFamily="var(--font-mono)">OE# (低使能)</text>
            {/* Right side pins */}
            <text x={446} y={128} textAnchor="end" fill={PWR} fontSize={9.5} fontFamily="var(--font-mono)">B1..B8 (3.3V)</text>
            <text x={446} y={164} textAnchor="end" fill={MUTED} fontSize={9} fontFamily="var(--font-mono)">强推挽 24mA</text>
            <text x={446} y={194} textAnchor="end" fill={GND_COL} fontSize={9} fontFamily="var(--font-mono)">VCCA=0→高阻!</text>
          </g>

          {/* Left Signal Wire */}
          <line x1={60} y1={124} x2={224} y2={124} stroke={SIG} strokeWidth={2} />
          <text x={54} y={128} textAnchor="end" fill={SIG} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>SPI_1V8</text>

          {/* DIR tied to VCCA */}
          <path d="M 224 158 L 136 158 L 136 54 L 180 54" fill="none" stroke={SIG} strokeWidth={1.6} />
          <Dot x={180} y={54} color={SIG} />
          <text x={130} y={154} textAnchor="end" fill={SIG} fontSize={8.5} fontFamily="var(--font-mono)">固定A→B</text>

          {/* OE# line with true vertical pull-up R_OE to VCCA */}
          <line x1={72} y1={190} x2={224} y2={190} stroke={WARN} strokeWidth={1.8} />
          <Dot x={112} y={190} color={WARN} />
          <line x1={112} y1={190} x2={112} y2={166} stroke={WARN} strokeWidth={1.6} />
          <ResV cx={112} cy={144} refDes="R_OE" val="10kΩ" labelLeft={true} color={WARN} />
          <path d="M 112 122 L 112 54 L 180 54" fill="none" stroke={SIG} strokeWidth={1.5} />
          <text x={66} y={194} textAnchor="end" fill={WARN} fontSize={9} fontFamily="var(--font-mono)">MCU_EN#</text>

          {/* Right Signal Wire + series damping R_S */}
          <line x1={456} y1={124} x2={546} y2={124} stroke={PWR} strokeWidth={2} />
          <ResH cx={568} cy={124} refDes="R_S" val="33Ω" />
          <line x1={590} y1={124} x2={658} y2={124} stroke={PWR} strokeWidth={2} />
          <text x={664} y={128} fill={PWR} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>SPI_3V3</text>

          {/* GND */}
          <line x1={340} y1={216} x2={340} y2={232} stroke={GND_COL} strokeWidth={2} />
          <Gnd x={340} y={232} />

          <text x={370} y={258} textAnchor="middle" fill={MUTED} fontSize={9.5}>
            实测铁律：拔掉1.8V、保持右侧3.3V高电平，测VCCA必须&lt;0.05V！告别自动方向芯片自激与跨板倒灌死机。
          </text>
        </svg>
      );

    /* 44. High-Speed Digital Isolator (SPI) + Isolated DC-DC Power */
    case 'digital-isolator-spi':
      return (
        <svg viewBox="0 0 740 280" role="img" aria-label="高速数字隔离器 SPI 隔离与隔离电源原理图">
          {/* Isolation Barrier */}
          <rect x={352} y={20} width={36} height={236} fill={WARN} fillOpacity={0.08} />
          <line x1={370} y1={18} x2={370} y2={258} stroke={WARN} strokeWidth={2.2} strokeDasharray="7 5" />
          <text x={370} y={14} textAnchor="middle" fill={WARN} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>
            5kVrms 隔离沟槽 (PCB 全层净空 ≥ 8mm)
          </text>

          {/* Primary VCC1 + C1 */}
          <Vcc x={256} y={40} label="+3V3_PRI" color={SIG} />
          <line x1={256} y1={40} x2={256} y2={62} stroke={SIG} strokeWidth={2} />
          <Dot x={256} y={50} color={SIG} />
          <line x1={206} y1={50} x2={256} y2={50} stroke={SIG} strokeWidth={1.8} />
          <line x1={206} y1={50} x2={206} y2={62} stroke={SIG} strokeWidth={1.8} />
          <CapV cx={206} cy={78} refDes="C1" val="0.1µF" labelLeft={true} color={SIG} />
          <line x1={206} y1={94} x2={206} y2={106} stroke={GND_COL} strokeWidth={1.6} />
          <Gnd x={206} y={106} label="GND1" />

          {/* Secondary VCC2 + C2 */}
          <Vcc x={484} y={40} label="+3V3_ISO" color={PWR} />
          <line x1={484} y1={40} x2={484} y2={62} stroke={PWR} strokeWidth={2} />
          <Dot x={484} y={50} color={PWR} />
          <line x1={484} y1={50} x2={534} y2={50} stroke={PWR} strokeWidth={1.8} />
          <line x1={534} y1={50} x2={534} y2={62} stroke={PWR} strokeWidth={1.8} />
          <CapV cx={534} cy={78} refDes="C2" val="0.1µF" color={PWR} />
          <line x1={534} y1={94} x2={534} y2={106} stroke={WARN} strokeWidth={1.6} />
          <Gnd x={534} y={106} label="GND2" color={WARN} />

          {/* U1 Digital Isolator (3+1 channels) */}
          <g data-schematic-part="U1">
            <rect x={236} y={62} width={268} height={110} rx={8} fill={PANEL} stroke={SIG} strokeWidth={2} />
            <text x={370} y={80} textAnchor="middle" fill={SIG} fontSize={10.5} fontFamily="var(--font-mono)" fontWeight={700}>
              U1 (ISO7741 / ADuM1401 · 3+1通道)
            </text>
            {/* 3 Forward SPI arrows + 1 Return arrow */}
            <text x={246} y={102} fill={SIG} fontSize={9} fontFamily="var(--font-mono)">SCLK →</text>
            <text x={246} y={120} fill={SIG} fontSize={9} fontFamily="var(--font-mono)">MOSI →</text>
            <text x={246} y={138} fill={SIG} fontSize={9} fontFamily="var(--font-mono)">CS#  →</text>
            <text x={246} y={158} fill={GND_COL} fontSize={9} fontFamily="var(--font-mono)">MISO ←</text>

            <text x={494} y={102} textAnchor="end" fill={PWR} fontSize={9} fontFamily="var(--font-mono)">→ SCLK_ISO</text>
            <text x={494} y={120} textAnchor="end" fill={PWR} fontSize={9} fontFamily="var(--font-mono)">→ MOSI_ISO</text>
            <text x={494} y={138} textAnchor="end" fill={PWR} fontSize={9} fontFamily="var(--font-mono)">→ CS_ISO</text>
            <text x={494} y={158} textAnchor="end" fill={GND_COL} fontSize={9} fontFamily="var(--font-mono)">← MISO_ISO</text>
          </g>

          {/* Left SPI + R_S1 */}
          <line x1={46} y1={116} x2={104} y2={116} stroke={SIG} strokeWidth={2} />
          <ResH cx={126} cy={116} refDes="R_S1" val="33Ω×4" />
          <line x1={148} y1={116} x2={236} y2={116} stroke={SIG} strokeWidth={2} />
          <text x={40} y={120} textAnchor="end" fill={SIG} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>MCU</text>

          {/* Right SPI to Isolated ADC/Slave */}
          <line x1={504} y1={116} x2={618} y2={116} stroke={PWR} strokeWidth={2} />
          <rect x={618} y={84} width={104} height={68} rx={7} fill={ELEV} stroke={PWR} strokeWidth={1.8} />
          <text x={670} y={114} textAnchor="middle" fill={PWR} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>
            隔离从机
          </text>
          <text x={670} y={130} textAnchor="middle" fill={MUTED} fontSize={8.5}>
            隔离ADC / 驱动
          </text>

          {/* Isolated Power Module U2 */}
          <g data-schematic-part="U2">
            <rect x={274} y={188} width={192} height={46} rx={7} fill={PANEL} stroke={PWR} strokeWidth={1.8} />
            <text x={370} y={208} textAnchor="middle" fill={PWR} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>
              U2 (B0505S / SN6501+LDO)
            </text>
            <text x={370} y={224} textAnchor="middle" fill={MUTED} fontSize={8.5} fontFamily="var(--font-mono)">
              +5V_PRI/GND1 → +3V3_ISO/GND2
            </text>
          </g>
          <line x1={182} y1={211} x2={274} y2={211} stroke={SIG} strokeWidth={1.8} />
          <text x={176} y={215} textAnchor="end" fill={SIG} fontSize={9.5} fontFamily="var(--font-mono)">+5V_PRI</text>
          <line x1={466} y1={211} x2={560} y2={211} stroke={PWR} strokeWidth={1.8} />
          <text x={566} y={215} fill={PWR} fontSize={9.5} fontFamily="var(--font-mono)">+3V3_ISO</text>

          {/* Cross-isolation EMI Y-Cap C_Y */}
          <line x1={270} y1={250} x2={354} y2={250} stroke={GND_COL} strokeWidth={1.6} />
          <text x={264} y={254} textAnchor="end" fill={GND_COL} fontSize={9} fontFamily="var(--font-mono)" fontWeight={700}>GND1</text>
          <CapH cx={370} cy={250} refDes="C_Y" val="470pF/3kV" color={WARN} />
          <line x1={386} y1={250} x2={470} y2={250} stroke={WARN} strokeWidth={1.6} />
          <text x={476} y={254} fill={WARN} fontSize={9} fontFamily="var(--font-mono)" fontWeight={700}>GND2</text>
        </svg>
      );

    /* 45. Window Comparator & OVP/UVLO Wired-AND Latch */
    case 'window-comparator-latch':
      return (
        <svg viewBox="0 0 740 280" role="img" aria-label="窗比较器与过压欠压监控原理图">
          {/* Reference V_REF ladder R1 / R2 / R3 */}
          <Vcc x={156} y={36} label="V_REF (2.50V)" color={PWR} />
          <line x1={156} y1={36} x2={156} y2={52} stroke={PWR} strokeWidth={2} />
          <ResV cx={156} cy={74} refDes="R1" val="3.01k" labelLeft={true} />
          <line x1={156} y1={96} x2={156} y2={116} stroke={WIRE} strokeWidth={1.8} />
          <Dot x={156} y={104} color={WARN} />
          <text x={170} y={98} fill={WARN} fontSize={9} fontFamily="var(--font-mono)" fontWeight={700}>V_HIGH (2.20V)</text>

          <ResV cx={156} cy={138} refDes="R2" val="4.02k" labelLeft={true} />
          <line x1={156} y1={160} x2={156} y2={180} stroke={WIRE} strokeWidth={1.8} />
          <Dot x={156} y={172} color={SIG} />
          <text x={170} y={166} fill={SIG} fontSize={9} fontFamily="var(--font-mono)" fontWeight={700}>V_LOW (1.80V)</text>

          <ResV cx={156} cy={202} refDes="R3" val="18.0k" labelLeft={true} />
          <line x1={156} y1={224} x2={156} y2={240} stroke={GND_COL} strokeWidth={1.8} />
          <Gnd x={156} y={240} />

          {/* Monitored Input V_MON + C_FILT (left of ladder, zero wire crossings) */}
          <text x={18} y={142} fill={PWR} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>V_MON</text>
          <text x={18} y={154} fill={MUTED} fontSize={8.5} fontFamily="var(--font-mono)">(12V÷6)</text>
          <line x1={68} y1={138} x2={278} y2={138} stroke={PWR} strokeWidth={2} />
          <Dot x={94} y={138} color={PWR} />
          <line x1={94} y1={138} x2={94} y2={196} stroke={WIRE} strokeWidth={1.6} />
          <CapV cx={94} cy={212} refDes="C_FILT" val="10nF" labelLeft={true} />
          <line x1={94} y1={228} x2={94} y2={240} stroke={GND_COL} strokeWidth={1.6} />
          <Gnd x={94} y={240} />

          {/* Upper Comparator U1A (OVP): + gets V_HIGH, - gets V_MON (zero crossing) */}
          <OpAmpSym x={346} cy={88} plusOnTop={true} label="U1A" />
          <text x={378} y={48} textAnchor="middle" fill={WARN} fontSize={9} fontFamily="var(--font-mono)">OVP 上限监控</text>
          <path d="M 156 104 L 246 104 L 246 72 L 346 72" fill="none" stroke={WARN} strokeWidth={1.8} />
          <path d="M 278 138 L 278 104 L 346 104" fill="none" stroke={PWR} strokeWidth={1.8} />
          <Dot x={278} y={138} color={PWR} />

          {/* Lower Comparator U1B (UVLO): + gets V_MON, - gets V_LOW */}
          <OpAmpSym x={346} cy={186} plusOnTop={true} label="U1B" />
          <text x={378} y={232} textAnchor="middle" fill={SIG} fontSize={9} fontFamily="var(--font-mono)">UVLO 下限监控</text>
          <path d="M 278 138 L 278 170 L 346 170" fill="none" stroke={PWR} strokeWidth={1.8} />
          <path d="M 156 172 L 264 172 L 264 202 L 346 202" fill="none" stroke={SIG} strokeWidth={1.8} />

          {/* Wired-AND Open-Drain Outputs + R_PU */}
          <path d="M 408 88 L 486 88 L 486 186 L 408 186" fill="none" stroke={GND_COL} strokeWidth={2.2} />
          <Dot x={486} y={138} color={GND_COL} />
          <line x1={486} y1={138} x2={598} y2={138} stroke={GND_COL} strokeWidth={2.4} />
          <Dot x={542} y={138} color={GND_COL} />
          <Vcc x={542} y={54} label="+3V3" color={SIG} />
          <line x1={542} y1={54} x2={542} y2={74} stroke={SIG} strokeWidth={1.8} />
          <ResV cx={542} cy={96} refDes="R_PU" val="10kΩ" />
          <line x1={542} y1={118} x2={542} y2={138} stroke={GND_COL} strokeWidth={1.8} />

          {/* Output Box */}
          <rect x={598} y={108} width={124} height={62} rx={7} fill={ELEV} stroke={GND_COL} strokeWidth={1.8} />
          <text x={660} y={132} textAnchor="middle" fill={GND_COL} fontSize={10.5} fontFamily="var(--font-mono)" fontWeight={700}>
            PG_OK (线与)
          </text>
          <text x={660} y={148} textAnchor="middle" fill={WIRE} fontSize={8.5} fontFamily="var(--font-mono)">
            10.8~13.2V → 3.3V
          </text>
          <text x={660} y={162} textAnchor="middle" fill={WARN} fontSize={8.5} fontFamily="var(--font-mono)">
            越界 → 0V 封锁
          </text>

          <text x={370} y={268} textAnchor="middle" fill={MUTED} fontSize={9.5}>
            U1A/U1B 必须为开漏比较器（LM393/TLV1702）才可直接线与并联；严禁换用推挽运放，否则输出顶牛烧毁！
          </text>
        </svg>
      );

    /* 46. 3-OpAmp Instrumentation Amplifier + Wheatstone Bridge */
    case 'instrumentation-amp-bridge':
      return (
        <svg viewBox="0 0 740 280" role="img" aria-label="三运放精密仪表放大器与惠斯通电桥原理图">
          {/* Wheatstone Bridge */}
          <Vcc x={92} y={42} label="+5V_EXC" />
          <line x1={92} y1={42} x2={92} y2={62} stroke={PWR} strokeWidth={2} />
          <g>
            <polygon points="92,62 142,116 92,170 42,116" fill={PANEL} stroke={PWR} strokeWidth={2} />
            <text x={92} y={112} textAnchor="middle" fill={WIRE} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>BRIDGE</text>
            <text x={92} y={126} textAnchor="middle" fill={PWR} fontSize={8.5} fontFamily="var(--font-mono)">350Ω 电桥</text>
          </g>
          <line x1={92} y1={170} x2={92} y2={208} stroke={GND_COL} strokeWidth={1.8} />
          <Gnd x={92} y={208} />
          <Dot x={142} y={116} color={SIG} />
          <Dot x={42} y={116} color={SIG} />

          {/* Differential wires + RFI filter R_F1, R_F2, C_DIFF, C_CM */}
          <path d="M 142 116 L 166 116 L 166 86 L 188 86" fill="none" stroke={SIG} strokeWidth={1.8} />
          <path d="M 42 116 L 26 116 L 26 184 L 166 184 L 166 154 L 188 154" fill="none" stroke={SIG} strokeWidth={1.8} />
          <ResH cx={210} cy={86} refDes="R_F1" val="1kΩ" />
          <ResH cx={210} cy={154} refDes="R_F2" val="1kΩ" labelBelow={true} />
          <line x1={232} y1={86} x2={346} y2={86} stroke={SIG} strokeWidth={1.8} />
          <line x1={232} y1={154} x2={346} y2={154} stroke={SIG} strokeWidth={1.8} />
          {/* C_DIFF across differential lines */}
          <Dot x={274} y={86} color={SIG} />
          <Dot x={274} y={154} color={SIG} />
          <line x1={274} y1={86} x2={274} y2={104} stroke={GND_COL} strokeWidth={1.6} />
          <CapV cx={274} cy={120} refDes="C_DIFF" val="10nF" color={GND_COL} />
          <line x1={274} y1={136} x2={274} y2={154} stroke={GND_COL} strokeWidth={1.6} />
          {/* C_CM to GND */}
          <Dot x={312} y={154} color={SIG} />
          <line x1={312} y1={154} x2={312} y2={176} stroke={MUTED} strokeWidth={1.5} />
          <CapV cx={312} cy={192} refDes="C_CM" val="1nF×2" labelLeft={true} color={MUTED} />
          <line x1={312} y1={208} x2={312} y2={220} stroke={GND_COL} strokeWidth={1.5} />
          <Gnd x={312} y={220} />

          {/* Instrumentation Amplifier U1 (INA333 / AD620) */}
          <rect x={346} y={56} width={196} height={134} rx={8} fill={PANEL} stroke={SIG} strokeWidth={2.2} />
          <text x={444} y={80} textAnchor="middle" fill={SIG} fontSize={11} fontFamily="var(--font-mono)" fontWeight={700}>
            U1 (INA333 / AD620)
          </text>
          <text x={444} y={96} textAnchor="middle" fill={MUTED} fontSize={8.5} fontFamily="var(--font-mono)">
            三运放架构 · CMRR &gt; 100dB
          </text>
          <text x={356} y={90} fill={PWR} fontSize={9.5} fontFamily="var(--font-mono)">IN+</text>
          <text x={356} y={158} fill={SIG} fontSize={9.5} fontFamily="var(--font-mono)">IN−</text>
          <text x={444} y={128} textAnchor="middle" fill={WIRE} fontSize={9.5} fontFamily="var(--font-mono)">
            G = 1 + 100k / R_G
          </text>
          <text x={534} y={124} textAnchor="end" fill={GND_COL} fontSize={9.5} fontFamily="var(--font-mono)">V_OUT</text>
          <text x={496} y={182} textAnchor="middle" fill={PWR} fontSize={9} fontFamily="var(--font-mono)">REF</text>

          {/* External Gain Resistor R_G */}
          <path d="M 384 190 L 384 218 L 396 218" fill="none" stroke={WARN} strokeWidth={1.8} />
          <ResH cx={418} cy={218} refDes="R_G" val="1.00k (0.1%)" labelBelow={true} color={WARN} />
          <path d="M 440 218 L 452 218 L 452 190" fill="none" stroke={WARN} strokeWidth={1.8} />

          {/* Low-impedance REF Buffer U2 */}
          <OpAmpSym x={558} cy={218} plusOnTop={true} label="U2" />
          <text x={534} y={206} textAnchor="end" fill={PWR} fontSize={9} fontFamily="var(--font-mono)">1.65V</text>
          <line x1={538} y1={202} x2={558} y2={202} stroke={PWR} strokeWidth={1.6} />
          <path d="M 620 218 L 634 218 L 634 252 L 548 252 L 548 234 L 558 234" fill="none" stroke={SIG} strokeWidth={1.5} />
          <path d="M 634 218 L 634 198 L 496 198 L 496 190" fill="none" stroke={PWR} strokeWidth={1.8} />
          <Dot x={634} y={218} color={PWR} />

          {/* Final Output */}
          <line x1={542} y1={120} x2={652} y2={120} stroke={GND_COL} strokeWidth={2.4} />
          <text x={658} y={116} fill={GND_COL} fontSize={10.5} fontFamily="var(--font-mono)" fontWeight={700}>TO_ADC</text>
          <text x={658} y={130} fill={MUTED} fontSize={8.5} fontFamily="var(--font-mono)">2.155V (G=101)</text>

          <text x={370} y={272} textAnchor="middle" fill={MUTED} fontSize={9.5}>
            C_DIFF≥10×C_CM防止共模转差模；REF脚必须由低阻跟随器U2驱动，严禁直接电阻分压否则CMRR瞬间崩塌！
          </text>
        </svg>
      );

    /* 47. Transimpedance Amplifier (TIA) + Phase Compensation C_f */
    case 'tia-photodiode':
      return (
        <svg viewBox="0 0 740 265" role="img" aria-label="跨阻放大器 TIA 光电二极管与相位补偿电容原理图">
          {/* Photodiode D_PD (cathode to inverting node, anode to GND) */}
          <DiodeV cx={176} cy={166} kind="standard" up={true} refDes="D_PD" val="光电二极管" labelLeft={true} color={PWR} />
          {/* Incoming light arrows */}
          <g stroke={WARN} strokeWidth={1.5}>
            <line x1={122} y1={148} x2={150} y2={160} />
            <polygon points="150,160 142,154 145,161" fill={WARN} />
            <line x1={122} y1={164} x2={150} y2={176} />
            <polygon points="150,176 142,170 145,177" fill={WARN} />
          </g>
          <text x={116} y={150} textAnchor="end" fill={WARN} fontSize={8.5} fontFamily="var(--font-mono)">入射光</text>
          <text x={192} y={182} fill={MUTED} fontSize={8.5} fontFamily="var(--font-mono)">结电容 C_d≈30pF</text>
          <line x1={176} y1={184} x2={176} y2={216} stroke={GND_COL} strokeWidth={1.8} />
          <Gnd x={176} y={216} />

          {/* High-Z SUM node */}
          <line x1={176} y1={148} x2={176} y2={132} stroke={SIG} strokeWidth={2} />
          <line x1={176} y1={132} x2={340} y2={132} stroke={SIG} strokeWidth={2} />
          <Dot x={256} y={132} color={SIG} />
          <text x={256} y={152} textAnchor="middle" fill={WARN} fontSize={8.5} fontFamily="var(--font-mono)" fontWeight={700}>
            SUM 虚地节点 (加保护环)
          </text>

          {/* Op-Amp U1 (CMOS / FET low I_B) */}
          <OpAmpSym x={340} cy={148} plusOnTop={false} label="U1" />
          <text x={372} y={194} textAnchor="middle" fill={SIG} fontSize={9} fontFamily="var(--font-mono)">OPA380 (I_B&lt;10pA)</text>
          {/* Non-inverting + to GND / V_REF */}
          <path d="M 340 164 L 296 164 L 296 216" fill="none" stroke={GND_COL} strokeWidth={1.8} />
          <Gnd x={296} y={216} label="AGND/VREF" />

          {/* Feedback loop: R_F + parallel C_f */}
          <path d="M 256 132 L 256 84 L 352 84" fill="none" stroke={SIG} strokeWidth={1.8} />
          <ResH cx={374} cy={84} refDes="R_F" val="100kΩ (1%)" labelBelow={true} />
          <path d="M 396 84 L 468 84 L 468 148" fill="none" stroke={SIG} strokeWidth={1.8} />
          <Dot x={468} y={148} color={GND_COL} />

          {/* Phase compensation C_f parallel above R_F */}
          <Dot x={312} y={84} color={WARN} />
          <Dot x={436} y={84} color={WARN} />
          <path d="M 312 84 L 312 42 L 358 42" fill="none" stroke={WARN} strokeWidth={1.9} />
          <CapH cx={374} cy={42} refDes="C_f" val="2.2pF C0G (消振!)" color={WARN} />
          <path d="M 390 42 L 436 42 L 436 84" fill="none" stroke={WARN} strokeWidth={1.9} />

          {/* Output */}
          <line x1={402} y1={148} x2={560} y2={148} stroke={GND_COL} strokeWidth={2.4} />
          <rect x={560} y={118} width={156} height={60} rx={7} fill={ELEV} stroke={GND_COL} strokeWidth={1.8} />
          <text x={638} y={140} textAnchor="middle" fill={GND_COL} fontSize={10.5} fontFamily="var(--font-mono)" fontWeight={700}>
            V_OUT = I_pd × R_F
          </text>
          <text x={638} y={156} textAnchor="middle" fill={WIRE} fontSize={8.5} fontFamily="var(--font-mono)">
            10µA × 100kΩ = +1.00V
          </text>
          <text x={638} y={170} textAnchor="middle" fill={MUTED} fontSize={8.5}>
            零偏高线性 · 无结电容拖尾
          </text>

          <text x={370} y={256} textAnchor="middle" fill={MUTED} fontSize={9.5}>
            经典必考：结电容 C_d 与 R_F 构成滞后极点，不并 C_f 几乎 100% 自激振荡！C_f ≈ √[C_tot / (2π·R_F·GBW)]
          </text>
        </svg>
      );

    /* 48. Class-AB Push-Pull Booster + Dual-Feedback Capacitive Load Isolation (R_iso) */
    case 'classab-cap-load-drive':
      return (
        <svg viewBox="0 0 740 285" role="img" aria-label="推挽扩流与运放容性负载双反馈隔离补偿原理图">
          {/* Input */}
          <text x={24} y={140} fill={SIG} fontSize={10.5} fontFamily="var(--font-mono)" fontWeight={700}>V_IN</text>
          <line x1={62} y1={136} x2={122} y2={136} stroke={SIG} strokeWidth={2} />

          {/* Core Op-Amp U1 */}
          <OpAmpSym x={122} cy={152} plusOnTop={true} label="U1" />
          <line x1={184} y1={152} x2={252} y2={152} stroke={SIG} strokeWidth={2} />
          <Dot x={252} y={152} color={SIG} />

          {/* Bias diodes D1, D2 */}
          <Vcc x={252} y={40} label="+12V" />
          <line x1={252} y1={40} x2={252} y2={50} stroke={PWR} strokeWidth={1.8} />
          <ResV cx={252} cy={72} refDes="R_B1" val="2.2k" labelLeft={true} />
          <line x1={252} y1={94} x2={252} y2={104} stroke={WIRE} strokeWidth={1.8} />
          <Dot x={252} y={100} color={WARN} />
          <DiodeV cx={252} cy={122} up={false} refDes="D1" labelLeft={true} color={WARN} />
          <line x1={252} y1={140} x2={252} y2={164} stroke={WIRE} strokeWidth={1.8} />
          <DiodeV cx={252} cy={182} up={false} refDes="D2" labelLeft={true} color={WARN} />
          <Dot x={252} y={204} color={WARN} />
          <line x1={252} y1={200} x2={252} y2={208} stroke={WIRE} strokeWidth={1.8} />
          <ResV cx={252} cy={230} refDes="R_B2" val="2.2k" labelLeft={true} />
          <text x={252} y={266} textAnchor="middle" fill={SIG} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>-12V</text>

          {/* Push-Pull Q1 (NPN) + Q2 (PNP) */}
          <line x1={252} y1={100} x2={316} y2={100} stroke={WIRE} strokeWidth={1.8} />
          <Vcc x={350} y={44} label="+12V" />
          <line x1={350} y1={44} x2={350} y2={76} stroke={PWR} strokeWidth={2} />
          <NpnSym cx={340} cy={100} refDes="Q1" part="NPN" />
          <line x1={350} y1={124} x2={350} y2={180} stroke={WIRE} strokeWidth={2} />
          <Dot x={350} y={152} color={SIG} />

          {/* Q2 PNP simplified symbol aligned to Q1 */}
          <line x1={252} y1={204} x2={316} y2={204} stroke={WIRE} strokeWidth={1.8} />
          <g>
            <circle cx={340} cy={204} r={20} fill={PANEL} stroke={SIG} strokeWidth={1.4} />
            <line x1={316} y1={204} x2={333} y2={204} stroke={WIRE} strokeWidth={1.8} />
            <line x1={333} y1={193} x2={333} y2={215} stroke={SIG} strokeWidth={2.4} />
            <line x1={333} y1={199} x2={350} y2={189} stroke={WIRE} strokeWidth={1.8} />
            <line x1={350} y1={189} x2={350} y2={180} stroke={WIRE} strokeWidth={1.8} />
            <line x1={333} y1={209} x2={350} y2={219} stroke={WIRE} strokeWidth={1.8} />
            <line x1={350} y1={219} x2={350} y2={236} stroke={WIRE} strokeWidth={1.8} />
            <polygon points="334,199 341,199 338,193" fill={SIG} />
            <text x={364} y={202} fill={WIRE} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>Q2</text>
            <text x={364} y={214} fill={SIG} fontSize={9.5} fontFamily="var(--font-mono)">PNP</text>
          </g>
          <text x={350} y={250} textAnchor="middle" fill={SIG} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>-12V</text>

          {/* Isolation Resistor R_iso before C_L */}
          <line x1={350} y1={152} x2={468} y2={152} stroke={SIG} strokeWidth={2.2} />
          <Dot x={432} y={152} color={WARN} />
          <ResH cx={490} cy={152} refDes="R_iso" val="10Ω~47Ω" labelBelow={true} color={WARN} />
          <line x1={512} y1={152} x2={644} y2={152} stroke={GND_COL} strokeWidth={2.4} />
          <Dot x={576} y={152} color={GND_COL} />
          <Dot x={614} y={152} color={GND_COL} />
          <text x={650} y={156} fill={GND_COL} fontSize={11} fontFamily="var(--font-mono)" fontWeight={700}>V_OUT</text>

          {/* Heavy Capacitive Load C_L */}
          <line x1={614} y1={152} x2={614} y2={186} stroke={WIRE} strokeWidth={1.8} />
          <CapV cx={614} cy={202} refDes="C_L" val="1µF~10µF" color={PWR} />
          <line x1={614} y1={218} x2={614} y2={236} stroke={GND_COL} strokeWidth={1.8} />
          <Gnd x={614} y={236} />

          {/* Dual Feedback (zero crossings): DC via R_F after R_iso; HF via vertical C_F before R_iso */}
          <path d="M 576 152 L 576 22 L 538 22" fill="none" stroke={GND_COL} strokeWidth={1.8} />
          <ResH cx={516} cy={22} refDes="R_F" val="10kΩ (直流)" labelBelow={true} color={GND_COL} />
          <path d="M 494 22 L 96 22 L 96 168 L 122 168" fill="none" stroke={GND_COL} strokeWidth={1.8} />
          <Dot x={432} y={22} color={WARN} />
          <line x1={432} y1={152} x2={432} y2={104} stroke={WARN} strokeWidth={1.8} />
          <CapV cx={432} cy={88} refDes="C_F" val="10nF (高频)" color={WARN} />
          <line x1={432} y1={72} x2={432} y2={22} stroke={WARN} strokeWidth={1.8} />

          <text x={370} y={278} textAnchor="middle" fill={MUTED} fontSize={9.5}>
            高频反馈走 C_F 避开 C_L 相位滞后保稳定；直流反馈走 R_F 从 R_iso 后采回，彻底消除带载压降与 V_BE 误差！
          </text>
        </svg>
      );

    /* 49. AC-DC Full-Bridge Rectifier Front-End + NTC + X/Y Safety */
    case 'acdc-rectifier-front':
      return (
        <svg viewBox="0 0 740 275" role="img" aria-label="AC-DC 全桥整流前端与浪涌安规滤波原理图">
          {/* AC Input L & N */}
          <text x={16} y={76} fill={WARN} fontSize={10.5} fontFamily="var(--font-mono)" fontWeight={700}>AC_L (220V)</text>
          <text x={16} y={196} fill={SIG} fontSize={10.5} fontFamily="var(--font-mono)" fontWeight={700}>AC_N</text>
          <line x1={96} y1={72} x2={122} y2={72} stroke={WARN} strokeWidth={2.2} />
          <line x1={62} y1={192} x2={394} y2={192} stroke={SIG} strokeWidth={2.2} />

          {/* Fuse F1 (MUST be before MOV!) */}
          <g data-schematic-part="F1">
            <rect x={122} y={62} width={44} height={20} rx={4} fill={PANEL} stroke={WARN} strokeWidth={1.9} />
            <path d="M 128 72 Q 136 65 144 72 Q 152 79 160 72" fill="none" stroke={WARN} strokeWidth={1.7} />
            <text x={144} y={54} textAnchor="middle" fill={WIRE} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>F1</text>
            <text x={144} y={95} textAnchor="middle" fill={WARN} fontSize={8.5} fontFamily="var(--font-mono)">T2A 慢熔</text>
          </g>
          <line x1={166} y1={72} x2={332} y2={72} stroke={WARN} strokeWidth={2.2} />

          {/* MOV Varistor across L-N (after F1!) */}
          <Dot x={196} y={72} color={WARN} />
          <Dot x={196} y={192} color={SIG} />
          <line x1={196} y1={72} x2={196} y2={108} stroke={WARN} strokeWidth={1.8} />
          <g data-schematic-part="MOV">
            <rect x={182} y={108} width={28} height={46} rx={4} fill={PANEL} stroke={WARN} strokeWidth={1.8} />
            <line x1={178} y1={146} x2={212} y2={116} stroke={WARN} strokeWidth={1.6} />
            <text x={216} y={128} fill={WIRE} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>MOV</text>
            <text x={216} y={140} fill={WARN} fontSize={8.5} fontFamily="var(--font-mono)">14D471K</text>
          </g>
          <line x1={196} y1={154} x2={196} y2={192} stroke={SIG} strokeWidth={1.8} />

          {/* X2 Safety Cap CX1 + Bleeder R_BLEED */}
          <Dot x={274} y={72} color={WARN} />
          <Dot x={274} y={192} color={SIG} />
          <line x1={274} y1={72} x2={274} y2={116} stroke={WIRE} strokeWidth={1.8} />
          <CapV cx={274} cy={132} refDes="CX1" val="0.22µF X2" labelLeft={true} color={SIG} />
          <line x1={274} y1={148} x2={274} y2={192} stroke={WIRE} strokeWidth={1.8} />

          <Dot x={312} y={72} color={WARN} />
          <Dot x={312} y={192} color={SIG} />
          <line x1={312} y1={72} x2={312} y2={110} stroke={WIRE} strokeWidth={1.6} />
          <ResV cx={312} cy={132} refDes="R_BLEED" val="1M×2" color={MUTED} />
          <line x1={312} y1={154} x2={312} y2={192} stroke={WIRE} strokeWidth={1.6} />

          {/* NTC1 Inrush Limiter */}
          <ResH cx={354} cy={72} refDes="NTC1" val="5D-11 抑浪涌" color={PWR} />
          <line x1={376} y1={72} x2={394} y2={72} stroke={WARN} strokeWidth={2.2} />

          {/* Full-Bridge Rectifier BR1 */}
          <g data-schematic-part="BR1">
            <rect x={394} y={56} width={104} height={152} rx={8} fill={PANEL} stroke={PWR} strokeWidth={2.2} />
            <polygon points="446,74 476,132 446,190 416,132" fill="none" stroke={PWR} strokeWidth={1.6} />
            <text x={446} y={128} textAnchor="middle" fill={WIRE} fontSize={10.5} fontFamily="var(--font-mono)" fontWeight={700}>BR1</text>
            <text x={446} y={142} textAnchor="middle" fill={PWR} fontSize={8.5} fontFamily="var(--font-mono)">全桥 1000V</text>
            <text x={402} y={78} fill={WARN} fontSize={9} fontFamily="var(--font-mono)">AC~</text>
            <text x={402} y={196} fill={SIG} fontSize={9} fontFamily="var(--font-mono)">AC~</text>
            <text x={490} y={78} textAnchor="end" fill={WARN} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>+</text>
            <text x={490} y={196} textAnchor="end" fill={GND_COL} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>−</text>
          </g>

          {/* DC Bus ~310V + C_BULK */}
          <line x1={498} y1={72} x2={636} y2={72} stroke={WARN} strokeWidth={2.4} />
          <line x1={498} y1={192} x2={636} y2={192} stroke={GND_COL} strokeWidth={2.4} />
          <Dot x={562} y={72} color={WARN} />
          <Dot x={562} y={192} color={GND_COL} />
          <line x1={562} y1={72} x2={562} y2={116} stroke={WARN} strokeWidth={2} />
          <CapV cx={562} cy={132} polarized={true} refDes="C_BULK" val="68µF/450V" color={PWR} />
          <line x1={562} y1={148} x2={562} y2={192} stroke={GND_COL} strokeWidth={2} />

          <text x={642} y={76} fill={WARN} fontSize={11} fontFamily="var(--font-mono)" fontWeight={700}>+310V_BUS</text>
          <text x={642} y={90} fill={MUTED} fontSize={8.5} fontFamily="var(--font-mono)">(最高 373V!)</text>
          <text x={642} y={196} fill={WARN} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>HOT_GND</text>
          <text x={642} y={210} fill={WARN} fontSize={8.5} fontFamily="var(--font-mono)">带电禁夹示波器!</text>

          <text x={370} y={260} textAnchor="middle" fill={MUTED} fontSize={9.5}>
            F1必须在MOV之前；R_BLEED用两颗1206串联防爬电击穿；热地HOT_GND严禁直接夹接地示波器探头！
          </text>
        </svg>
      );

    /* 50. Capacitance Multiplier Low-Noise Power & VREF Buffer */
    case 'cap-multiplier-refbuf':
      return (
        <svg viewBox="0 0 756 278" role="img" aria-label="电容倍增器低噪电源滤噪原理图">
          {/* Noisy Buck Input */}
          <text x={18} y={62} fill={PWR} fontSize={10.5} fontFamily="var(--font-mono)" fontWeight={700}>+5V_BUCK</text>
          <text x={18} y={76} fill={WARN} fontSize={8.5} fontFamily="var(--font-mono)">含 50mV 纹波</text>
          <line x1={96} y1={58} x2={346} y2={58} stroke={PWR} strokeWidth={2.4} />
          <Dot x={160} y={58} color={PWR} />

          {/* Base RC Filter: R_B + C_B */}
          <path d="M 160 58 L 160 132 L 172 132" fill="none" stroke={PWR} strokeWidth={1.8} />
          <ResH cx={194} cy={132} refDes="R_B" val="1kΩ" />
          <line x1={216} y1={132} x2={258} y2={132} stroke={SIG} strokeWidth={1.8} />
          <Dot x={240} y={132} color={SIG} />
          <line x1={240} y1={132} x2={240} y2={162} stroke={SIG} strokeWidth={1.8} />
          <CapV cx={240} cy={178} refDes="C_B" val="22µF (fc=7Hz)" labelLeft={true} color={GND_COL} />
          <line x1={240} y1={194} x2={240} y2={216} stroke={GND_COL} strokeWidth={1.8} />
          <Gnd x={240} y={216} />

          {/* Base anti-oscillation resistor R_STOP */}
          <ResH cx={280} cy={132} refDes="R_STOP" val="22Ω 止振" labelBelow={true} color={WARN} />
          <line x1={302} y1={132} x2={312} y2={132} stroke={SIG} strokeWidth={1.8} />

          {/* NPN Emitter Follower Q1 */}
          <line x1={346} y1={58} x2={346} y2={108} stroke={PWR} strokeWidth={2.2} />
          <NpnSym cx={336} cy={132} refDes="Q1" part="BC847C (β=200)" />
          <line x1={346} y1={156} x2={346} y2={176} stroke={GND_COL} strokeWidth={2.2} />
          <line x1={346} y1={176} x2={562} y2={176} stroke={GND_COL} strokeWidth={2.4} />
          <Dot x={444} y={176} color={GND_COL} />
          <Dot x={486} y={176} color={GND_COL} />

          {/* Reverse-bias Protection Diode D_PROT (Emitter -> Base) */}
          <path d="M 414 176 L 414 114" fill="none" stroke={MUTED} strokeWidth={1.4} strokeDasharray="3 2" />
          <Dot x={414} y={176} color={MUTED} />
          <DiodeH cx={392} cy={96} reverse={true} refDes="D_PROT" val="1N4148" color={MUTED} />
          <path d="M 374 96 L 240 96 L 240 132" fill="none" stroke={MUTED} strokeWidth={1.4} strokeDasharray="3 2" />
          <path d="M 410 96 L 414 96 L 414 114" fill="none" stroke={MUTED} strokeWidth={1.4} strokeDasharray="3 2" />

          {/* Output Decoupling C_OUT (10uF) + C_OUT_HF (0.1uF) */}
          <line x1={444} y1={176} x2={444} y2={192} stroke={WIRE} strokeWidth={1.8} />
          <CapV cx={444} cy={208} refDes="C_OUT" val="10µF" labelLeft={true} color={GND_COL} />
          <line x1={444} y1={224} x2={444} y2={236} stroke={GND_COL} strokeWidth={1.8} />
          <Gnd x={444} y={236} />

          <line x1={486} y1={176} x2={486} y2={192} stroke={WIRE} strokeWidth={1.8} />
          <CapV cx={486} cy={208} refDes="C_OUT_HF" val="0.1µF" color={SIG} />
          <line x1={486} y1={224} x2={486} y2={236} stroke={GND_COL} strokeWidth={1.8} />
          <Gnd x={486} y={236} />

          {/* Post-stage LDO Golden Combo */}
          <rect x={562} y={144} width={180} height={64} rx={8} fill={ELEV} stroke={GND_COL} strokeWidth={1.8} />
          <text x={652} y={166} textAnchor="middle" fill={GND_COL} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>
            4.05V 超净轨 → 3.3V LDO
          </text>
          <text x={652} y={182} textAnchor="middle" fill={WIRE} fontSize={8.2} fontFamily="var(--font-mono)">
            500kHz 纹波暴降 50dB (&lt;1mVpp)
          </text>
          <text x={652} y={196} textAnchor="middle" fill={MUTED} fontSize={8.2}>
            等效输出滤波电容 = β × C_B ≈ 4400µF
          </text>

          <text x={378} y={270} textAnchor="middle" fill={MUTED} fontSize={9.5}>
            电容倍增器滤纹波极强但不稳压；与后级 LDO 串用，兼得 500kHz 超深纹波抑制与 0.5% 直流高精度！
          </text>
        </svg>
      );

    default:
      return null;
  }
}
