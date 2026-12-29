import React from 'react';
import {
  CapH,
  CapV,
  DiodeV,
  Dot,
  ELEV,
  GND_COL,
  Gnd,
  MUTED,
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
 * Part 2: Analog & Op-Amp (5) + MCU Core (4) + Bus & Interfaces (5) = 14 real-symbol schematics.
 */
export function renderCircuitSchematicPart2(blockId: string): React.ReactNode | null {
  switch (blockId) {
    /* 12. Op-Amp Non-Inverting Amplifier & Voltage Follower */
    case 'opamp-amp-buffer':
      return (
        <svg viewBox="0 0 740 285" role="img" aria-label="运放同相比例放大与电压跟随器原理图">
          {/* Left: Non-Inverting Amplifier + V+ Decoupling C_BYP1/C_BYP2 */}
          <text x={186} y={22} textAnchor="middle" fill={SIG} fontSize={12} fontWeight={700}>
            同相比例放大：Vout = Vin × (1 + Rf / Rg)
          </text>
          {/* V+ Supply & Dual Decoupling Caps (C_BYP1 0.1uF + C_BYP2 1uF) */}
          <Vcc x={180} y={56} label="+5V (V+)" />
          <Dot x={180} y={56} color={PWR} />
          <line x1={180} y1={56} x2={180} y2={120} stroke={PWR} strokeWidth={1.6} />
          <line x1={180} y1={56} x2={316} y2={56} stroke={PWR} strokeWidth={1.6} />
          <Dot x={248} y={56} color={PWR} />
          <line x1={248} y1={56} x2={248} y2={66} stroke={WIRE} strokeWidth={1.5} />
          <CapV cx={248} cy={82} refDes="C_BYP1" val="0.1µF" labelLeft={true} color={SIG} />
          <line x1={248} y1={98} x2={248} y2={104} stroke={GND_COL} strokeWidth={1.5} />
          <Gnd x={248} y={104} />
          <line x1={316} y1={56} x2={316} y2={66} stroke={WIRE} strokeWidth={1.5} />
          <CapV cx={316} cy={82} refDes="C_BYP2" val="1µF" color={GND_COL} />
          <line x1={316} y1={98} x2={316} y2={104} stroke={GND_COL} strokeWidth={1.5} />
          <Gnd x={316} y={104} />

          <text x={24} y={124} fill={PWR} fontSize={11} fontFamily="var(--font-mono)" fontWeight={700}>Vin</text>
          <line x1={54} y1={120} x2={150} y2={120} stroke={PWR} strokeWidth={2} />
          <OpAmpSym x={150} cy={136} plusOnTop={true} label="U1A" />
          <line x1={180} y1={152} x2={180} y2={164} stroke={GND_COL} strokeWidth={1.4} />
          <Gnd x={180} y={164} />
          <line x1={212} y1={136} x2={330} y2={136} stroke={GND_COL} strokeWidth={2.2} />
          <text x={336} y={140} fill={GND_COL} fontSize={11} fontFamily="var(--font-mono)" fontWeight={700}>Vout</text>
          {/* Feedback loop */}
          <Dot x={274} y={136} color={GND_COL} />
          <path d="M 274 136 L 274 196 L 236 196" fill="none" stroke={WIRE} strokeWidth={1.8} />
          <ResH cx={214} cy={196} refDes="Rf" val="30kΩ 1%" color={GND_COL} />
          <path d="M 192 196 L 116 196 L 116 152 L 150 152" fill="none" stroke={WIRE} strokeWidth={1.8} />
          <Dot x={116} y={196} />
          <line x1={116} y1={196} x2={116} y2={206} stroke={WIRE} strokeWidth={1.8} />
          <ResV cx={116} cy={228} refDes="Rg" val="10kΩ 1%" labelLeft={true} />
          <Gnd x={116} y={250} />

          {/* Divider line */}
          <line x1={386} y1={18} x2={386} y2={266} stroke={MUTED} strokeWidth={1} strokeDasharray="4 4" />

          {/* Right: Voltage Follower (Buffer) */}
          <text x={560} y={22} textAnchor="middle" fill={GND_COL} fontSize={12} fontWeight={700}>
            电压跟随器（高阻缓冲）：Vout = Vin
          </text>
          <text x={410} y={124} fill={PWR} fontSize={11} fontFamily="var(--font-mono)" fontWeight={700}>高阻源</text>
          <line x1={454} y1={120} x2={520} y2={120} stroke={PWR} strokeWidth={2} />
          <OpAmpSym x={520} cy={136} plusOnTop={true} label="U1B" />
          <line x1={582} y1={136} x2={682} y2={136} stroke={GND_COL} strokeWidth={2.2} />
          <text x={688} y={140} fill={GND_COL} fontSize={11} fontFamily="var(--font-mono)" fontWeight={700}>低阻出</text>
          <Dot x={636} y={136} color={GND_COL} />
          <path d="M 636 136 L 636 194 L 496 194 L 496 152 L 520 152" fill="none" stroke={GND_COL} strokeWidth={1.8} />
          <text x={564} y={224} textAnchor="middle" fill={MUTED} fontSize={10}>
            输入阻抗 &gt;100MΩ，输出阻抗 &lt;1Ω
          </text>
          <text x={564} y={242} textAnchor="middle" fill={MUTED} fontSize={10}>
            常用于高阻分压后直接驱动 MCU ADC 采样电容
          </text>
        </svg>
      );

    /* 13. ADC Front-End: Divider + RC Anti-Aliasing + Schottky Clamp */
    case 'adc-conditioning':
      return (
        <svg viewBox="0 0 740 260" role="img" aria-label="ADC 高压分压滤波与钳位保护前端原理图">
          <text x={18} y={104} fill={PWR} fontSize={11.5} fontFamily="var(--font-mono)" fontWeight={700}>V_BAT (0~24V)</text>
          <line x1={116} y1={100} x2={154} y2={100} stroke={PWR} strokeWidth={2.2} />
          <ResH cx={176} cy={100} refDes="R1" val="100kΩ 1%" color={PWR} />
          <line x1={198} y1={100} x2={304} y2={100} stroke={SIG} strokeWidth={2} />

          {/* Lower divider R2 */}
          <Dot x={242} y={100} color={SIG} />
          <line x1={242} y1={100} x2={242} y2={132} stroke={WIRE} strokeWidth={1.8} />
          <ResV cx={242} cy={154} refDes="R2" val="12.1kΩ 1%" labelLeft={true} />
          <line x1={242} y1={176} x2={242} y2={212} stroke={WIRE} strokeWidth={1.8} />
          <Gnd x={242} y={212} />

          {/* RC Anti-aliasing filter */}
          <ResH cx={326} cy={100} refDes="R_F" val="1kΩ" color={SIG} />
          <line x1={348} y1={100} x2={570} y2={100} stroke={SIG} strokeWidth={2.2} />
          <Dot x={392} y={100} color={SIG} />
          <line x1={392} y1={100} x2={392} y2={138} stroke={WIRE} strokeWidth={1.8} />
          <CapV cx={392} cy={154} refDes="C_F" val="10nF C0G" />
          <line x1={392} y1={170} x2={392} y2={212} stroke={WIRE} strokeWidth={1.8} />
          <Gnd x={392} y={212} />

          {/* Dual Schottky Clamp (BAT54S) to 3.3V and GND */}
          <Vcc x={496} y={42} label="+3.3V_ANA" />
          <line x1={496} y1={42} x2={496} y2={52} stroke={PWR} strokeWidth={1.8} />
          <DiodeV cx={496} cy={70} kind="schottky" up={true} refDes="D1A" val="BAT54S" color={WARN} />
          <line x1={496} y1={88} x2={496} y2={100} stroke={WIRE} strokeWidth={1.8} />
          <Dot x={496} y={100} color={SIG} />
          <line x1={496} y1={100} x2={496} y2={126} stroke={WIRE} strokeWidth={1.8} />
          <DiodeV cx={496} cy={144} kind="schottky" up={true} refDes="D1B" val="防负压" color={WARN} />
          <line x1={496} y1={162} x2={496} y2={212} stroke={WIRE} strokeWidth={1.8} />
          <Gnd x={496} y={212} />

          {/* MCU ADC Pin */}
          <rect x={570} y={76} width={144} height={50} rx={8} fill={PANEL} stroke={SIG} strokeWidth={1.8} />
          <text x={642} y={98} textAnchor="middle" fill={SIG} fontSize={11.5} fontWeight={700}>MCU ADC_IN</text>
          <text x={642} y={116} textAnchor="middle" fill={MUTED} fontSize={9.5}>24 V 输入时约 2.59 V</text>
        </svg>
      );

    /* 14. High-Side Current Sensing with Kelvin 4-Wire Shunt */
    case 'current-sense-highside':
      return (
        <svg viewBox="0 0 740 255" role="img" aria-label="高边差分电流采样与Kelvin四线法原理图">
          <text x={18} y={54} fill={PWR} fontSize={11.5} fontFamily="var(--font-mono)" fontWeight={700}>VBUS_24V</text>
          <line x1={88} y1={50} x2={228} y2={50} stroke={PWR} strokeWidth={3} />
          <ResH cx={250} cy={50} refDes="R_SHUNT (4线)" val="20mΩ 1% 1W" color={WARN} />
          <line x1={272} y1={50} x2={580} y2={50} stroke={PWR} strokeWidth={3} />
          <text x={588} y={54} fill={PWR} fontSize={11.5} fontFamily="var(--font-mono)" fontWeight={700}>→ LOAD (0~5A)</text>

          {/* Kelvin Sense Differential Pair (strictly inner pad taps) */}
          <Dot x={226} y={50} color={SIG} />
          <Dot x={274} y={50} color={GND_COL} />
          <path d="M 226 50 L 226 130 L 340 130" fill="none" stroke={SIG} strokeWidth={1.8} />
          <path d="M 274 50 L 274 162 L 340 162" fill="none" stroke={GND_COL} strokeWidth={1.8} />
          <text x={156} y={118} fill={SIG} fontSize={9.5} fontWeight={700}>Kelvin 采样对（内侧引出）</text>
          <text x={156} y={134} fill={MUTED} fontSize={9.5}>避开大电流焊盘铜皮压降</text>

          {/* INA240 / INA180 High-Side Amp */}
          <OpAmpSym x={340} cy={146} plusOnTop={true} label="INA180" />
          <Vcc x={370} y={108} label="3.3V" />
          <line x1={370} y1={108} x2={370} y2={125} stroke={PWR} strokeWidth={1.6} />
          <line x1={370} y1={167} x2={370} y2={208} stroke={GND_COL} strokeWidth={1.6} />
          <Gnd x={370} y={208} />

          {/* Gain & Output */}
          <line x1={402} y1={146} x2={528} y2={146} stroke={GND_COL} strokeWidth={2.2} />
          <ResH cx={466} cy={146} refDes="R_F" val="100Ω" color={SIG} />
          <Dot x={516} y={146} color={GND_COL} />
          <CapV cx={516} cy={180} refDes="C_F" val="10nF" />
          <line x1={516} y1={146} x2={516} y2={164} stroke={WIRE} strokeWidth={1.6} />
          <line x1={516} y1={196} x2={516} y2={208} stroke={WIRE} strokeWidth={1.6} />
          <Gnd x={516} y={208} />

          <rect x={556} y={118} width={162} height={58} rx={8} fill={PANEL} stroke={GND_COL} strokeWidth={1.6} />
          <text x={637} y={142} textAnchor="middle" fill={GND_COL} fontSize={11} fontWeight={700}>VOUT = I × R × Gain</text>
          <text x={637} y={160} textAnchor="middle" fill={MUTED} fontSize={9.5} fontFamily="var(--font-mono)">5A×20mΩ×20 = 2.00V</text>
        </svg>
      );

    /* 15. Hysteresis Comparator (Schmitt Trigger OV/UV Monitor) */
    case 'hysteresis-comparator':
      return (
        <svg viewBox="0 0 720 260" role="img" aria-label="迟滞比较器施密特触发防抖监控原理图">
          <Vcc x={560} y={44} label="+3.3V" />
          <text x={20} y={96} fill={PWR} fontSize={11.5} fontFamily="var(--font-mono)" fontWeight={700}>V_REF (2.0V)</text>
          <line x1={112} y1={92} x2={158} y2={92} stroke={PWR} strokeWidth={2} />
          <ResH cx={180} cy={92} refDes="R1" val="10kΩ" color={SIG} />
          <line x1={202} y1={92} x2={300} y2={92} stroke={SIG} strokeWidth={2} />

          <text x={20} y={134} fill={WARN} fontSize={11.5} fontFamily="var(--font-mono)" fontWeight={700}>V_SENSE</text>
          <line x1={88} y1={130} x2={300} y2={130} stroke={WARN} strokeWidth={2} />

          {/* Comparator LM393 (Open Collector) */}
          <OpAmpSym x={300} cy={111} plusOnTop={true} label="LM393" />
          <line x1={362} y1={111} x2={610} y2={111} stroke={GND_COL} strokeWidth={2.2} />
          <text x={616} y={115} fill={GND_COL} fontSize={11.5} fontFamily="var(--font-mono)" fontWeight={700}>OV_FAULT_L</text>

          {/* Pull-up Resistor for Open-Collector Output */}
          <line x1={560} y1={44} x2={560} y2={56} stroke={PWR} strokeWidth={1.8} />
          <ResV cx={560} cy={78} refDes="R_PU" val="4.7kΩ" color={PWR} />
          <line x1={560} y1={100} x2={560} y2={111} stroke={PWR} strokeWidth={1.8} />
          <Dot x={560} y={111} color={GND_COL} />

          {/* Positive Feedback Hysteresis Resistor R_HYS (Output -> + Input!) */}
          <Dot x={460} y={111} color={GND_COL} />
          <Dot x={246} y={92} color={SIG} />
          <path d="M 460 111 L 460 186 L 382 186" fill="none" stroke={SIG} strokeWidth={1.8} />
          <ResH cx={360} cy={186} refDes="R_HYS (正反馈)" val="100kΩ" color={SIG} />
          <path d="M 338 186 L 246 186 L 246 92" fill="none" stroke={SIG} strokeWidth={1.8} />

          <text x={360} y={232} textAnchor="middle" fill={MUTED} fontSize={10.5}>
            正反馈 R_HYS 制造约 ±0.15V 迟滞窗口（上阈值 2.12V / 下阈值 1.82V），彻底消除边界毛刺反复翻转！
          </text>
        </svg>
      );

    /* 16. TL431 Programmable 2.5V Precision Reference */
    case 'tl431-reference':
      return (
        <svg viewBox="0 0 720 250" role="img" aria-label="TL431 精密电压基准源原理图">
          <Vcc x={110} y={48} label="+5V_IN" />
          <line x1={110} y1={48} x2={110} y2={70} stroke={PWR} strokeWidth={2} />
          <line x1={110} y1={70} x2={180} y2={70} stroke={PWR} strokeWidth={2} />
          <ResH cx={202} cy={70} refDes="R_S (偏置限流)" val="470Ω" color={PWR} />
          <line x1={224} y1={70} x2={580} y2={70} stroke={GND_COL} strokeWidth={2.2} />
          <text x={588} y={74} fill={GND_COL} fontSize={12} fontFamily="var(--font-mono)" fontWeight={700}>VREF_OUT</text>

          {/* TL431 Zener-like 3-pin symbol */}
          <Dot x={340} y={70} color={GND_COL} />
          <line x1={340} y1={70} x2={340} y2={112} stroke={WIRE} strokeWidth={1.8} />
          <DiodeV cx={340} cy={130} kind="zener" up={true} refDes="U1 TL431" val="Vref=2.495V" labelLeft={true} color={SIG} />
          <line x1={340} y1={148} x2={340} y2={204} stroke={GND_COL} strokeWidth={2} />
          <Gnd x={340} y={204} />

          {/* Divider R1 / R2 setting Vout = 2.495 * (1 + R1/R2) */}
          <Dot x={460} y={70} color={GND_COL} />
          <line x1={460} y1={70} x2={460} y2={88} stroke={WIRE} strokeWidth={1.8} />
          <ResV cx={460} cy={110} refDes="R1" val="10.0k 0.1%" color={SIG} />
          <line x1={460} y1={132} x2={460} y2={150} stroke={WIRE} strokeWidth={1.8} />
          <Dot x={460} y={140} color={SIG} />
          <path d="M 460 140 L 368 140 L 348 130" fill="none" stroke={SIG} strokeWidth={1.8} />
          <text x={392} y={134} fill={SIG} fontSize={9.5} fontFamily="var(--font-mono)">REF</text>
          <ResV cx={460} cy={172} refDes="R2" val="10.0k 0.1%" color={SIG} />
          <line x1={460} y1={194} x2={460} y2={204} stroke={WIRE} strokeWidth={1.8} />
          <Gnd x={460} y={204} />

          {/* Stability cap */}
          <Dot x={546} y={70} color={GND_COL} />
          <line x1={546} y1={70} x2={546} y2={122} stroke={WIRE} strokeWidth={1.8} />
          <CapV cx={546} cy={138} refDes="C1" val="0.1µF/10µF" />
          <line x1={546} y1={154} x2={546} y2={204} stroke={WIRE} strokeWidth={1.8} />
          <Gnd x={546} y={204} />
        </svg>
      );

    /* 17. MCU Reset + Passive Crystal Circuit */
    case 'mcu-reset-xtal':
      return (
        <svg viewBox="0 0 740 250" role="img" aria-label="MCU 上电复位与无源晶振起振原理图">
          {/* Left: RC Reset */}
          <text x={170} y={24} textAnchor="middle" fill={GND_COL} fontSize={12} fontWeight={700}>① 低有效上电复位（NRST）</text>
          <Vcc x={120} y={54} label="+3.3V" />
          <line x1={120} y1={54} x2={120} y2={66} stroke={PWR} strokeWidth={1.8} />
          <ResV cx={120} cy={88} refDes="R_RST" val="10kΩ" labelLeft={true} />
          <line x1={120} y1={110} x2={120} y2={148} stroke={WIRE} strokeWidth={1.8} />
          <Dot x={120} y={124} color={GND_COL} />
          <line x1={120} y1={124} x2={266} y2={124} stroke={GND_COL} strokeWidth={2.2} />
          <text x={274} y={128} fill={GND_COL} fontSize={11} fontFamily="var(--font-mono)" fontWeight={700}>→ NRST</text>
          <CapV cx={120} cy={164} refDes="C_RST" val="0.1µF" labelLeft={true} />
          <line x1={120} y1={180} x2={120} y2={204} stroke={WIRE} strokeWidth={1.8} />
          <Gnd x={120} y={204} />
          {/* Reset button */}
          <Dot x={200} y={124} color={GND_COL} />
          <line x1={200} y1={124} x2={200} y2={150} stroke={WIRE} strokeWidth={1.8} />
          <line x1={200} y1={150} x2={184} y2={174} stroke={PWR} strokeWidth={2.2} />
          <line x1={200} y1={174} x2={200} y2={204} stroke={WIRE} strokeWidth={1.8} />
          <Gnd x={200} y={204} />
          <text x={212} y={168} fill={PWR} fontSize={9.5} fontWeight={700}>SW_RST</text>

          <line x1={354} y1={20} x2={354} y2={232} stroke={MUTED} strokeWidth={1} strokeDasharray="4 4" />

          {/* Right: Pierce Crystal Oscillator */}
          <text x={548} y={24} textAnchor="middle" fill={SIG} fontSize={12} fontWeight={700}>② 无源晶振皮尔斯振荡回路</text>
          <text x={378} y={96} fill={SIG} fontSize={10.5} fontFamily="var(--font-mono)" fontWeight={700}>OSC_IN</text>
          <text x={718} y={96} textAnchor="end" fill={SIG} fontSize={10.5} fontFamily="var(--font-mono)" fontWeight={700}>OSC_OUT</text>
          <line x1={426} y1={92} x2={526} y2={92} stroke={SIG} strokeWidth={2} />
          <line x1={570} y1={92} x2={662} y2={92} stroke={SIG} strokeWidth={2} />
          {/* Standard Crystal Symbol */}
          <g data-schematic-part="Y1">
            <line x1={526} y1={78} x2={526} y2={106} stroke={PWR} strokeWidth={2} />
            <rect x={534} y={74} width={28} height={36} fill={ELEV} stroke={PWR} strokeWidth={2} />
            <line x1={570} y1={78} x2={570} y2={106} stroke={PWR} strokeWidth={2} />
            <text x={548} y={64} textAnchor="middle" fill={WIRE} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>Y1 8MHz/25MHz</text>
          </g>
          {/* Load caps C1 / C2 */}
          <Dot x={476} y={92} color={SIG} />
          <line x1={476} y1={92} x2={476} y2={140} stroke={WIRE} strokeWidth={1.8} />
          <CapV cx={476} cy={156} refDes="C1" val="18pF C0G" labelLeft={true} />
          <line x1={476} y1={172} x2={476} y2={204} stroke={WIRE} strokeWidth={1.8} />
          <Gnd x={476} y={204} />

          <Dot x={620} y={92} color={SIG} />
          <line x1={620} y1={92} x2={620} y2={140} stroke={WIRE} strokeWidth={1.8} />
          <CapV cx={620} cy={156} refDes="C2" val="18pF C0G" />
          <line x1={620} y1={172} x2={620} y2={204} stroke={WIRE} strokeWidth={1.8} />
          <Gnd x={620} y={204} />
        </svg>
      );

    /* 18. Multi-Rail Power Sequencing (PGOOD -> EN Cascade) */
    case 'power-sequencing':
      return (
        <svg viewBox="0 0 740 240" role="img" aria-label="FPGA 多电源轨 PGOOD 级联上电时序原理图">
          {/* Rail 1: 1.0V Core */}
          <g data-schematic-part="Buck1">
            <rect x={24} y={54} width={150} height={82} rx={8} fill={PANEL} stroke={PWR} strokeWidth={1.8} />
            <text x={99} y={78} textAnchor="middle" fill={PWR} fontSize={11.5} fontWeight={700}>① Buck1 (1.0V INT)</text>
            <text x={99} y={98} textAnchor="middle" fill={MUTED} fontSize={9.5}>最先起电（核心电压）</text>
            <text x={164} y={124} textAnchor="end" fill={GND_COL} fontSize={9.5} fontFamily="var(--font-mono)">PGOOD1</text>
          </g>

          {/* RC delay 1 -> Rail 2 EN */}
          <line x1={174} y1={120} x2={220} y2={120} stroke={GND_COL} strokeWidth={2} />
          <ResH cx={242} cy={120} refDes="R1" val="10kΩ" color={SIG} />
          <line x1={264} y1={120} x2={300} y2={120} stroke={SIG} strokeWidth={2} />
          <Dot x={276} y={120} color={SIG} />
          <line x1={276} y1={120} x2={276} y2={150} stroke={WIRE} strokeWidth={1.6} />
          <CapV cx={276} cy={166} refDes="C1" val="0.47µF" />
          <line x1={276} y1={182} x2={276} y2={198} stroke={WIRE} strokeWidth={1.6} />
          <Gnd x={276} y={198} />
          <Vcc x={206} y={76} label="3.3V上拉" />
          <line x1={206} y1={76} x2={206} y2={120} stroke={PWR} strokeWidth={1.4} strokeDasharray="3 2" />

          {/* Rail 2: 1.8V AUX */}
          <g data-schematic-part="Buck2">
            <rect x={300} y={54} width={150} height={82} rx={8} fill={PANEL} stroke={SIG} strokeWidth={1.8} />
            <text x={375} y={78} textAnchor="middle" fill={SIG} fontSize={11.5} fontWeight={700}>② Buck2 (1.8V AUX)</text>
            <text x={375} y={98} textAnchor="middle" fill={MUTED} fontSize={9.5}>延时 ~5ms 后开启</text>
            <text x={310} y={124} fill={SIG} fontSize={9.5} fontFamily="var(--font-mono)">EN2</text>
            <text x={440} y={124} textAnchor="end" fill={GND_COL} fontSize={9.5} fontFamily="var(--font-mono)">PGOOD2</text>
          </g>

          {/* RC delay 2 -> Rail 3 EN */}
          <line x1={450} y1={120} x2={490} y2={120} stroke={GND_COL} strokeWidth={2} />
          <ResH cx={512} cy={120} refDes="R2" val="10kΩ" color={SIG} />
          <line x1={534} y1={120} x2={566} y2={120} stroke={SIG} strokeWidth={2} />
          <Dot x={546} y={120} color={SIG} />
          <CapV cx={546} cy={166} refDes="C2" val="0.47µF" />
          <line x1={546} y1={120} x2={546} y2={150} stroke={WIRE} strokeWidth={1.6} />
          <line x1={546} y1={182} x2={546} y2={198} stroke={WIRE} strokeWidth={1.6} />
          <Gnd x={546} y={198} />

          {/* Rail 3: 3.3V IO */}
          <g data-schematic-part="Buck3">
            <rect x={566} y={54} width={152} height={82} rx={8} fill={PANEL} stroke={GND_COL} strokeWidth={1.8} />
            <text x={642} y={78} textAnchor="middle" fill={GND_COL} fontSize={11.5} fontWeight={700}>③ Buck3 (3.3V IO)</text>
            <text x={642} y={98} textAnchor="middle" fill={MUTED} fontSize={9.5}>最后起电防 Latch-up</text>
            <text x={576} y={124} fill={SIG} fontSize={9.5} fontFamily="var(--font-mono)">EN3</text>
          </g>
        </svg>
      );

    /* 19. Key Pull-Up + RC Debounce + ESD */
    case 'key-rc-debounce':
      return (
        <svg viewBox="0 0 720 250" role="img" aria-label="按键上拉与RC硬件消抖保护原理图">
          <Vcc x={156} y={46} label="+3.3V" />
          <line x1={156} y1={46} x2={156} y2={58} stroke={PWR} strokeWidth={2} />
          <ResV cx={156} cy={80} refDes="R1" val="10kΩ" labelLeft={true} />
          <line x1={156} y1={102} x2={156} y2={136} stroke={WIRE} strokeWidth={2} />
          {/* Tact Switch */}
          <line x1={156} y1={136} x2={136} y2={166} stroke={PWR} strokeWidth={2.4} />
          <line x1={156} y1={166} x2={156} y2={204} stroke={GND_COL} strokeWidth={2} />
          <Gnd x={156} y={204} />
          <text x={122} y={156} textAnchor="end" fill={PWR} fontSize={10.5} fontWeight={700}>SW1</text>

          {/* Series R2 + Cap C1 + ESD */}
          <Dot x={156} y={118} color={SIG} />
          <line x1={156} y1={118} x2={256} y2={118} stroke={SIG} strokeWidth={2} />
          <ResH cx={278} cy={118} refDes="R2" val="1kΩ 限流" color={SIG} />
          <line x1={300} y1={118} x2={520} y2={118} stroke={SIG} strokeWidth={2.2} />

          <Dot x={374} y={118} color={SIG} />
          <line x1={374} y1={118} x2={374} y2={148} stroke={WIRE} strokeWidth={1.8} />
          <CapV cx={374} cy={164} refDes="C1" val="0.1µF" />
          <line x1={374} y1={180} x2={374} y2={204} stroke={WIRE} strokeWidth={1.8} />
          <Gnd x={374} y={204} />

          <Dot x={462} y={118} color={SIG} />
          <line x1={462} y1={118} x2={462} y2={146} stroke={WIRE} strokeWidth={1.8} />
          <DiodeV cx={462} cy={164} kind="tvs" refDes="D1" val="ESD 5V" color={WARN} />
          <line x1={462} y1={182} x2={462} y2={204} stroke={WIRE} strokeWidth={1.8} />
          <Gnd x={462} y={204} />

          <rect x={520} y={94} width={164} height={48} rx={8} fill={PANEL} stroke={SIG} strokeWidth={1.8} />
          <text x={602} y={116} textAnchor="middle" fill={SIG} fontSize={11.5} fontWeight={700}>MCU GPIO_IN</text>
          <text x={602} y={133} textAnchor="middle" fill={MUTED} fontSize={9.5}>按下=0V / 松开=3.3V</text>
        </svg>
      );

    /* 20. LED Low-Side vs High-Side Drive & Bench Debug Model */
    case 'led-drive-debug':
      return (
        <svg viewBox="0 0 740 250" role="img" aria-label="LED 低边驱动与 SI-V300 Debug 电压诊断原理图">
          <Vcc x={180} y={44} label="+3.3V" />
          <line x1={180} y1={44} x2={180} y2={56} stroke={PWR} strokeWidth={2} />
          <ResV cx={180} cy={78} refDes="R1" val="330Ω" labelLeft={true} />
          <line x1={180} y1={100} x2={180} y2={116} stroke={WIRE} strokeWidth={2} />
          <Dot x={180} y={108} color={PWR} />
          <text x={200} y={112} fill={PWR} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>点 A (阳极)</text>
          <DiodeV cx={180} cy={134} kind="led" up={false} refDes="CF3_LED" val="Vf≈1.8V" labelLeft={true} color={WARN} />
          <line x1={180} y1={152} x2={180} y2={182} stroke={WIRE} strokeWidth={2} />
          <Dot x={180} y={168} color={SIG} />
          <text x={200} y={172} fill={SIG} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>点 K (阴极)</text>
          <rect x={118} y={182} width={124} height={40} rx={6} fill={PANEL} stroke={SIG} strokeWidth={1.6} />
          <text x={180} y={206} textAnchor="middle" fill={SIG} fontSize={10.5} fontWeight={700}>低边驱动 (MCU/ULN)</text>

          {/* Diagnostic Truth Table Box */}
          <rect x={312} y={32} width={406} height={192} rx={10} fill={ELEV} stroke={SIG} strokeWidth={1.4} />
          <text x={332} y={58} fill={SIG} fontSize={12} fontWeight={700}>SI-V300 万用表节点电压秒判故障对照表：</text>
          <text x={332} y={84} fill={GND_COL} fontSize={10.5} fontFamily="var(--font-mono)">① 正常点亮 ON ：VA ≈ 1.8~2.0V, VK ≈ 0.0~0.2V</text>
          <text x={332} y={108} fill={WIRE} fontSize={10.5} fontFamily="var(--font-mono)">② 正常熄灭 OFF：VA ≈ 3.30V,    VK ≈ 3.30V</text>
          <text x={332} y={132} fill={WARN} fontSize={10.5} fontFamily="var(--font-mono)">③ VA=3.30V 且 VK=0.00V 却不亮 → LED 焊反/开路铁证！</text>
          <text x={332} y={156} fill={PWR} fontSize={10.5} fontFamily="var(--font-mono)">④ VA=3.30V 且 VK=3.30V 不亮  → 驱动脚未拉低(查逻辑)</text>
          <text x={332} y={184} fill={MUTED} fontSize={10}>注意：断电在路用二极管档测到 0.64V 往往是芯片内部</text>
          <text x={332} y={202} fill={MUTED} fontSize={10}>ESD 保护二极管旁路导通，不可单独作为 LED 完好依据！</text>
        </svg>
      );

    /* 21. I2C Open-Drain Bus with Pull-ups */
    case 'i2c-pullup':
      return (
        <svg viewBox="0 0 720 245" role="img" aria-label="I2C 开漏总线与上拉电阻原理图">
          <Vcc x={300} y={42} label="+3.3V" />
          <Vcc x={410} y={42} label="+3.3V" />
          <line x1={300} y1={42} x2={300} y2={54} stroke={PWR} strokeWidth={1.8} />
          <ResV cx={300} cy={76} refDes="R_SCL" val="4.7k / 2.2k" labelLeft={true} />
          <line x1={300} y1={98} x2={300} y2={128} stroke={SIG} strokeWidth={1.8} />

          <line x1={410} y1={42} x2={410} y2={54} stroke={PWR} strokeWidth={1.8} />
          <ResV cx={410} cy={76} refDes="R_SDA" val="4.7k / 2.2k" />
          <line x1={410} y1={98} x2={410} y2={166} stroke={GND_COL} strokeWidth={1.8} />

          <rect x={24} y={108} width={132} height={80} rx={8} fill={PANEL} stroke={SIG} strokeWidth={1.8} />
          <text x={90} y={142} textAnchor="middle" fill={SIG} fontSize={11.5} fontWeight={700}>MCU 主机</text>
          <text x={90} y={162} textAnchor="middle" fill={MUTED} fontSize={9.5}>开漏 OD 输出</text>

          <rect x={546} y={108} width={150} height={80} rx={8} fill={PANEL} stroke={GND_COL} strokeWidth={1.8} />
          <text x={621} y={142} textAnchor="middle" fill={GND_COL} fontSize={11.5} fontWeight={700}>多从机挂接</text>
          <text x={621} y={162} textAnchor="middle" fill={MUTED} fontSize={9.5}>EEPROM / 传感器</text>

          <line x1={156} y1={128} x2={546} y2={128} stroke={SIG} strokeWidth={2.2} />
          <Dot x={300} y={128} color={SIG} />
          <text x={182} y={122} fill={SIG} fontSize={10.5} fontFamily="var(--font-mono)" fontWeight={700}>SCL</text>

          <line x1={156} y1={166} x2={546} y2={166} stroke={GND_COL} strokeWidth={2.2} />
          <Dot x={410} y={166} color={GND_COL} />
          <text x={182} y={160} fill={GND_COL} fontSize={10.5} fontFamily="var(--font-mono)" fontWeight={700}>SDA</text>

          <text x={360} y={218} textAnchor="middle" fill={MUTED} fontSize={10.5}>
            总线电容 Cb ≤ 400pF；Rp(min) = (VDD - 0.4V) / 3mA ≈ 1kΩ，Rp(max) ≈ Tr / (0.8473 × Cb)
          </text>
        </svg>
      );

    /* 22. USB-C 24Pin Full-Featured Receptacle: CC + Flow-Through ESD + SuperSpeed & SBU */
    case 'usbc-cc':
      return (
        <svg viewBox="0 0 740 328" role="img" aria-label="USB-C 24Pin 全功能母座独立双5.1k CC下拉、直通ESD与高速差分原理图">
          <g data-schematic-part="J1">
            <rect x={16} y={22} width={168} height={268} rx={8} fill={PANEL} stroke={SIG} strokeWidth={1.8} />
            <text x={100} y={44} textAnchor="middle" fill={SIG} fontSize={11} fontWeight={700}>J1 · USB-C 24Pin</text>
            <text x={100} y={58} textAnchor="middle" fill={MUTED} fontSize={8.2} fontFamily="var(--font-mono)">全功能母座 (A1~12 / B1~12)</text>
            <text x={176} y={80} textAnchor="end" fill={PWR} fontSize={8.8} fontFamily="var(--font-mono)">VBUS (A4/A9/B4/B9)</text>
            <text x={176} y={108} textAnchor="end" fill={SIG} fontSize={8.8} fontFamily="var(--font-mono)">D+ (A6=B6)</text>
            <text x={176} y={128} textAnchor="end" fill={SIG} fontSize={8.8} fontFamily="var(--font-mono)">D- (A7=B7)</text>
            <text x={176} y={158} textAnchor="end" fill={GND_COL} fontSize={8.8} fontFamily="var(--font-mono)">CC1 (A5)</text>
            <text x={176} y={188} textAnchor="end" fill={GND_COL} fontSize={8.8} fontFamily="var(--font-mono)">CC2 (B5)</text>
            <text x={176} y={228} textAnchor="end" fill={WARN} fontSize={8.5} fontFamily="var(--font-mono)">TX1/2 (A2/3, B2/3)</text>
            <text x={176} y={264} textAnchor="end" fill={SIG} fontSize={8.5} fontFamily="var(--font-mono)">RX1/2 (B11/10, A11/10)</text>
            <text x={176} y={284} textAnchor="end" fill={MUTED} fontSize={8.5} fontFamily="var(--font-mono)">SBU1/2 (A8/B8)</text>
          </g>
          <line x1={100} y1={290} x2={100} y2={302} stroke={GND_COL} strokeWidth={1.8} />
          <Gnd x={100} y={302} />
          <text x={118} y={314} fill={GND_COL} fontSize={8.4} fontFamily="var(--font-mono)">GND (A1/A12/B1/B12 + 4 金属壳固定脚)</text>

          {/* VBUS -> PPTC -> 5V */}
          <line x1={184} y1={76} x2={232} y2={76} stroke={PWR} strokeWidth={2.2} />
          <g data-schematic-part="F1">
            <rect x={232} y={67} width={54} height={18} rx={4} fill={ELEV} stroke={WARN} strokeWidth={1.6} />
            <text x={259} y={61} textAnchor="middle" fill={WARN} fontSize={9.2} fontFamily="var(--font-mono)">F1 1.5A PPTC</text>
          </g>
          <line x1={286} y1={76} x2={618} y2={76} stroke={PWR} strokeWidth={2.2} />
          <text x={626} y={80} fill={PWR} fontSize={11} fontFamily="var(--font-mono)" fontWeight={700}>5V_USB</text>

          {/* D+/D- through USBLC6 */}
          <line x1={184} y1={104} x2={618} y2={104} stroke={SIG} strokeWidth={2} />
          <line x1={184} y1={124} x2={618} y2={124} stroke={SIG} strokeWidth={2} />
          <g data-schematic-part="U_ESD">
            <rect x={374} y={64} width={152} height={74} rx={8} fill={PANEL} stroke={WARN} strokeWidth={1.6} />
            <text x={450} y={96} textAnchor="middle" fill={WARN} fontSize={10.5} fontWeight={700}>U_ESD · USBLC6-2SC6</text>
            <text x={450} y={114} textAnchor="middle" fill={MUTED} fontSize={9}>90Ω 差分直通无分叉</text>
          </g>
          <text x={626} y={118} fill={SIG} fontSize={10.5} fontFamily="var(--font-mono)" fontWeight={700}>→ USB2 PHY</text>

          {/* Independent CC1 & CC2 5.1k */}
          <line x1={184} y1={154} x2={236} y2={154} stroke={GND_COL} strokeWidth={1.8} />
          <ResH cx={258} cy={154} refDes="R_CC1" val="5.1kΩ 1%" color={GND_COL} />
          <line x1={280} y1={154} x2={326} y2={154} stroke={GND_COL} strokeWidth={1.8} />

          <line x1={184} y1={184} x2={236} y2={184} stroke={GND_COL} strokeWidth={1.8} />
          <ResH cx={258} cy={184} refDes="R_CC2" val="5.1kΩ 1%" labelBelow={true} color={GND_COL} />
          <line x1={280} y1={184} x2={326} y2={184} stroke={GND_COL} strokeWidth={1.8} />
          <line x1={326} y1={154} x2={326} y2={200} stroke={GND_COL} strokeWidth={1.8} />
          <Gnd x={326} y={200} />

          {/* SuperSpeed TX1/2 & RX1/2 -> USB 3.x MUX / PHY / Redriver */}
          <line x1={184} y1={224} x2={404} y2={224} stroke={WARN} strokeWidth={1.8} strokeDasharray="4 2" />
          <CapH cx={420} cy={224} refDes="C_TX" val="按手册" color={WARN} />
          <line x1={436} y1={224} x2={514} y2={224} stroke={WARN} strokeWidth={1.8} strokeDasharray="4 2" />
          <line x1={184} y1={260} x2={514} y2={260} stroke={SIG} strokeWidth={1.8} strokeDasharray="4 2" />
          <rect x={514} y={214} width={206} height={60} rx={7} fill={PANEL} stroke={SIG} strokeWidth={1.5} strokeDasharray="4 2" />
          <text x={617} y={233} textAnchor="middle" fill={SIG} fontSize={10} fontWeight={700}>USB 3.x PHY / MUX / Redriver</text>
          <text x={617} y={249} textAnchor="middle" fill={WARN} fontSize={8.2}>AC 耦合与端接按具体芯片手册定</text>
          <text x={617} y={264} textAnchor="middle" fill={MUTED} fontSize={8.2}>仅用 USB 2.0 时 SS 脚全部置 NC (X)</text>

          {/* SBU1 / SBU2 */}
          <line x1={184} y1={280} x2={358} y2={280} stroke={MUTED} strokeWidth={1.4} strokeDasharray="3 3" />
          <text x={364} y={284} fill={MUTED} fontSize={8.4} fontFamily="var(--font-mono)">Alt-Mode / 调试用（不用时置 NC）</text>
        </svg>
      );

    /* 23. Isolated RS485 Complete Industrial Schematic */
    case 'rs485-isolated':
      return (
        <svg viewBox="0 0 740 255" role="img" aria-label="隔离 RS485 半双工完整工业原理图">
          <line x1={226} y1={18} x2={226} y2={236} stroke={PWR} strokeWidth={2} strokeDasharray="6 4" />
          <text x={226} y={248} textAnchor="middle" fill={PWR} fontSize={9.5} fontWeight={700}>隔离带按安规核算</text>

          {/* ADM2483 */}
          <g data-schematic-part="U1">
            <rect x={156} y={64} width={140} height={122} rx={8} fill={PANEL} stroke={SIG} strokeWidth={1.8} />
            <text x={226} y={92} textAnchor="middle" fill={SIG} fontSize={11.5} fontFamily="var(--font-mono)" fontWeight={700}>ADM2483</text>
            <text x={166} y={116} fill={SIG} fontSize={9.5} fontFamily="var(--font-mono)">TX/RX</text>
            <text x={166} y={142} fill={PWR} fontSize={9.5} fontFamily="var(--font-mono)">DE/RE#</text>
            <text x={286} y={110} textAnchor="end" fill={GND_COL} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>A</text>
            <text x={286} y={156} textAnchor="end" fill={SIG} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>B</text>
          </g>

          {/* MCU side + DE pull-down */}
          <line x1={62} y1={112} x2={156} y2={112} stroke={SIG} strokeWidth={1.8} />
          <text x={16} y={116} fill={SIG} fontSize={10} fontFamily="var(--font-mono)">UART</text>
          <line x1={62} y1={138} x2={156} y2={138} stroke={PWR} strokeWidth={1.8} />
          <Dot x={106} y={138} color={PWR} />
          <ResV cx={106} cy={172} refDes="R_DE" val="10k 下拉" labelLeft={true} />
          <line x1={106} y1={138} x2={106} y2={150} stroke={WIRE} strokeWidth={1.6} />
          <Gnd x={106} y={194} label="GND_MCU" />

          {/* Failsafe bias A pull-up 4.7k, B pull-down 4.7k */}
          <line x1={296} y1={106} x2={644} y2={106} stroke={GND_COL} strokeWidth={2.2} />
          <line x1={296} y1={152} x2={644} y2={152} stroke={SIG} strokeWidth={2.2} />
          <Vcc x={364} y={44} label="5V_485" />
          <ResV cx={364} cy={72} refDes="R_PU" val="4.7k" />
          <line x1={364} y1={44} x2={364} y2={50} stroke={PWR} strokeWidth={1.6} />
          <line x1={364} y1={94} x2={364} y2={106} stroke={GND_COL} strokeWidth={1.6} />
          <Dot x={364} y={106} color={GND_COL} />

          <Dot x={364} y={152} color={SIG} />
          <ResV cx={364} cy={180} refDes="R_PD" val="4.7k" />
          <line x1={364} y1={152} x2={364} y2={158} stroke={SIG} strokeWidth={1.6} />
          <Gnd x={364} y={202} label="GND_485" />

          {/* 120 Ohm termination resistor between A & B */}
          <Dot x={462} y={106} color={GND_COL} />
          <Dot x={462} y={152} color={SIG} />
          <ResV cx={462} cy={129} refDes="RT" val="120Ω(跳线)" color={PWR} />

          {/* SM712 TVS + Output Terminal */}
          <Dot x={568} y={106} color={GND_COL} />
          <Dot x={568} y={152} color={SIG} />
          <DiodeV cx={568} cy={186} kind="tvs" refDes="SM712" val="RS485 TVS" color={WARN} />
          <line x1={568} y1={106} x2={568} y2={168} stroke={WARN} strokeWidth={1.4} strokeDasharray="3 2" />
          <Gnd x={568} y={204} />

          <text x={652} y={110} fill={GND_COL} fontSize={11.5} fontFamily="var(--font-mono)" fontWeight={700}>RS485_A</text>
          <text x={652} y={156} fill={SIG} fontSize={11.5} fontFamily="var(--font-mono)" fontWeight={700}>RS485_B</text>
        </svg>
      );

    /* 24. CAN Bus Transceiver with Split Termination, CMC & 3-Pin SOT-23 PESD1CAN */
    case 'can-transceiver':
      return (
        <svg viewBox="0 0 760 295" role="img" aria-label="CAN 总线收发器分裂终端、共模扼流圈与三端 PESD1CAN 防护原理图">
          <g data-schematic-part="U1">
            <rect x={36} y={64} width={160} height={124} rx={8} fill={PANEL} stroke={SIG} strokeWidth={1.8} />
            <text x={116} y={98} textAnchor="middle" fill={SIG} fontSize={11} fontFamily="var(--font-mono)" fontWeight={700}>U1 · TJA1051</text>
            <text x={116} y={118} textAnchor="middle" fill={MUTED} fontSize={9.5}>CAN 收发器 (TX/RX)</text>
            <text x={186} y={88} textAnchor="end" fill={PWR} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>CANH</text>
            <text x={186} y={176} textAnchor="end" fill={SIG} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>CANL</text>
          </g>

          {/* Differential Bus Rails */}
          <line x1={196} y1={84} x2={680} y2={84} stroke={PWR} strokeWidth={2.2} />
          <line x1={196} y1={172} x2={680} y2={172} stroke={SIG} strokeWidth={2.2} />

          {/* True Split Termination: R1 (60.4Ω) + midpoint tap C_SPLIT (4.7nF) + R2 (60.4Ω) */}
          <Dot x={286} y={84} color={PWR} />
          <Dot x={286} y={172} color={SIG} />
          <ResV cx={286} cy={106} refDes="R1" val="60.4Ω" labelLeft={true} color={GND_COL} />
          <Dot x={286} y={128} color={GND_COL} />
          <ResV cx={286} cy={150} refDes="R2" val="60.4Ω" labelLeft={true} color={GND_COL} />
          <line x1={286} y1={128} x2={346} y2={128} stroke={GND_COL} strokeWidth={1.6} />
          <line x1={346} y1={128} x2={346} y2={192} stroke={GND_COL} strokeWidth={1.6} />
          <CapV cx={346} cy={208} refDes="C_SPLIT" val="4.7nF/50V" />
          <line x1={346} y1={224} x2={346} y2={266} stroke={GND_COL} strokeWidth={1.6} />
          <Gnd x={346} y={266} />

          {/* Common-Mode Choke */}
          <g data-schematic-part="L_CMC">
            <rect x={422} y={70} width={104} height={116} rx={8} fill={ELEV} stroke={PWR} strokeWidth={1.6} />
            <text x={474} y={118} textAnchor="middle" fill={PWR} fontSize={10.5} fontFamily="var(--font-mono)" fontWeight={700}>L_CMC</text>
            <text x={474} y={136} textAnchor="middle" fill={WIRE} fontSize={9.5}>共模扼流圈</text>
            <text x={474} y={154} textAnchor="middle" fill={MUTED} fontSize={9}>51µH (滤共模EMI)</text>
          </g>

          {/* D1 · PESD1CAN (SOT-23 3-Pin: Pin1->CAN_H, Pin2->CAN_L, Pin3->GND, per Nexperia datasheet p.7) */}
          <Dot x={566} y={84} color={PWR} />
          <path d="M 566 84 L 566 166 A 6 6 0 0 1 566 178 L 566 196" fill="none" stroke={PWR} strokeWidth={1.8} />
          <Dot x={614} y={172} color={SIG} />
          <line x1={614} y1={172} x2={614} y2={196} stroke={SIG} strokeWidth={1.8} />

          <g data-schematic-part="D1">
            <rect x={546} y={196} width={88} height={62} rx={6} fill={PANEL} stroke={WARN} strokeWidth={1.5} strokeDasharray="4 2" />
            {/* Pin 1 -> Bidirectional TVS 1 */}
            <text x={555} y={207} fill={PWR} fontSize={8.5} fontFamily="var(--font-mono)" fontWeight={700}>1</text>
            <line x1={566} y1={196} x2={566} y2={209} stroke={WARN} strokeWidth={1.5} />
            <polygon points="560,209 572,209 566,220" fill="none" stroke={WARN} strokeWidth={1.4} />
            <path d="M 559 221 L 561 223 L 571 223 L 573 225" fill="none" stroke={WARN} strokeWidth={1.5} />
            <polygon points="560,237 572,237 566,226" fill="none" stroke={WARN} strokeWidth={1.4} />
            <line x1={566} y1={237} x2={566} y2={248} stroke={WARN} strokeWidth={1.5} />

            {/* Pin 2 -> Bidirectional TVS 2 */}
            <text x={621} y={207} fill={SIG} fontSize={8.5} fontFamily="var(--font-mono)" fontWeight={700}>2</text>
            <line x1={614} y1={196} x2={614} y2={209} stroke={WARN} strokeWidth={1.5} />
            <polygon points="608,209 620,209 614,220" fill="none" stroke={WARN} strokeWidth={1.4} />
            <path d="M 607 221 L 609 223 L 619 223 L 621 225" fill="none" stroke={WARN} strokeWidth={1.5} />
            <polygon points="608,237 620,237 614,226" fill="none" stroke={WARN} strokeWidth={1.4} />
            <line x1={614} y1={237} x2={614} y2={248} stroke={WARN} strokeWidth={1.5} />

            {/* Common Pin 3 -> GND */}
            <line x1={566} y1={248} x2={614} y2={248} stroke={GND_COL} strokeWidth={1.6} />
            <Dot x={590} y={248} color={GND_COL} />
            <text x={598} y={256} fill={GND_COL} fontSize={8.5} fontFamily="var(--font-mono)" fontWeight={700}>3</text>
            <line x1={590} y1={248} x2={590} y2={266} stroke={GND_COL} strokeWidth={1.6} />

            <text x={642} y={214} fill={WARN} fontSize={9.8} fontFamily="var(--font-mono)" fontWeight={700}>D1 · PESD1CAN</text>
            <text x={642} y={229} fill={MUTED} fontSize={8.6}>SOT-23 双路双向 TVS</text>
            <text x={642} y={244} fill={MUTED} fontSize={8.3} fontFamily="var(--font-mono)">1:CANH 2:CANL 3:GND</text>
          </g>
          <Gnd x={590} y={266} />

          <text x={688} y={88} fill={PWR} fontSize={11.5} fontFamily="var(--font-mono)" fontWeight={700}>CAN_H</text>
          <text x={688} y={176} fill={SIG} fontSize={11.5} fontFamily="var(--font-mono)" fontWeight={700}>CAN_L</text>
        </svg>
      );

    /* 25. Optocoupler Isolation & Multi-Channel Wired-OR Interlock */
    case 'opto-iso':
      return (
        <svg viewBox="0 0 740 250" role="img" aria-label="光耦隔离输入输出与线或联锁原理图">
          <line x1={372} y1={18} x2={372} y2={232} stroke={PWR} strokeWidth={2} strokeDasharray="6 4" />
          <text x={372} y={244} textAnchor="middle" fill={PWR} fontSize={9.5} fontWeight={700}>光隔离边界（两地彻底隔离）</text>

          {/* Left: Input + Current Limit Resistor + Internal LED */}
          <text x={20} y={84} fill={PWR} fontSize={11.5} fontFamily="var(--font-mono)" fontWeight={700}>IN_24V</text>
          <line x1={76} y1={80} x2={140} y2={80} stroke={PWR} strokeWidth={2} />
          <ResH cx={162} cy={80} refDes="R_IN" val="2.4kΩ 0.5W" color={PWR} />
          <line x1={184} y1={80} x2={292} y2={80} stroke={WIRE} strokeWidth={2} />

          {/* Opto Package */}
          <rect x={262} y={54} width={220} height={116} rx={10} fill={PANEL} stroke={SIG} strokeWidth={1.8} />
          <DiodeV cx={292} cy={112} kind="led" up={false} refDes="LED" val="Vf≈1.2V" labelLeft={true} color={WARN} />
          <line x1={292} y1={80} x2={292} y2={94} stroke={WIRE} strokeWidth={1.8} />
          <line x1={292} y1={130} x2={292} y2={150} stroke={WIRE} strokeWidth={1.8} />
          <line x1={292} y1={150} x2={120} y2={150} stroke={GND_COL} strokeWidth={1.8} />
          <Gnd x={120} y={150} label="GND_24V" />

          {/* Optical arrows */}
          <line x1={334} y1={100} x2={394} y2={100} stroke={PWR} strokeWidth={1.6} strokeDasharray="4 2" />
          <line x1={334} y1={120} x2={394} y2={120} stroke={PWR} strokeWidth={1.6} strokeDasharray="4 2" />

          {/* Phototransistor / PhotoMOS */}
          <line x1={436} y1={80} x2={436} y2={150} stroke={GND_COL} strokeWidth={2} />
          <rect x={412} y={96} width={50} height={34} rx={5} fill={ELEV} stroke={GND_COL} strokeWidth={1.5} />
          <text x={437} y={117} textAnchor="middle" fill={GND_COL} fontSize={9.5} fontWeight={700}>NO/NC</text>

          {/* Right: Output Pull-Up & Wired-OR TB_PG */}
          <Vcc x={556} y={44} label="+3.3V_MCU" />
          <ResV cx={556} cy={66} refDes="R_PU" val="4.7kΩ" />
          <line x1={436} y1={80} x2={644} y2={80} stroke={SIG} strokeWidth={2.2} />
          <Dot x={556} y={80} color={SIG} />
          <text x={652} y={84} fill={SIG} fontSize={11} fontFamily="var(--font-mono)" fontWeight={700}>TB_PG</text>
          <line x1={436} y1={150} x2={556} y2={150} stroke={GND_COL} strokeWidth={1.8} />
          <Gnd x={556} y={150} label="GND_MCU" />

          <text x={580} y={196} textAnchor="middle" fill={MUTED} fontSize={9.5}>
            SI-V300 联锁：多路并联输出 + 每路 0Ω 排查电阻
          </text>
          <text x={580} y={212} textAnchor="middle" fill={WARN} fontSize={9.5} fontWeight={700}>
            严格区分 TLP4176G(常闭NC) vs TLP3215(常开NO)
          </text>
        </svg>
      );

    default:
      return null;
  }
}
