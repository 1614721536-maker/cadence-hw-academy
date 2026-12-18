import React from 'react';
import type { CompositeCircuitId } from '../../types';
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
import { ZoneBox } from './CompositeZoneBox';

type Part2CompositeId =
  | 'comp-plc-dido-isolated'
  | 'comp-redundancy-efuse-wdt'
  | 'comp-precision-ccs-eload'
  | 'comp-usbpdbuckboost-wide'
  | 'comp-eth-rmii-qspi'
  | 'comp-acdc-flyback-iso';

interface Part2Props {
  compositeId: Part2CompositeId;
  activeBlockIds: string[];
  showZones: boolean;
  onSelectBlock?: (blockId: string) => void;
}

export const isPart2Composite = (id: CompositeCircuitId): id is Part2CompositeId =>
  id === 'comp-plc-dido-isolated' ||
  id === 'comp-redundancy-efuse-wdt' ||
  id === 'comp-precision-ccs-eload' ||
  id === 'comp-usbpdbuckboost-wide' ||
  id === 'comp-eth-rmii-qspi' ||
  id === 'comp-acdc-flyback-iso';

export const CompositeSchematicPart2: React.FC<Part2Props> = ({
  compositeId,
  activeBlockIds,
  showZones,
  onSelectBlock,
}) => {
  const hasFocus = activeBlockIds.length > 0;
  const isActive = (id: string) => activeBlockIds.includes(id);
  const gProps = (id: string) => ({
    'data-subblock': id,
    style: {
      opacity: hasFocus ? (isActive(id) ? 1 : 0.22) : 1,
      transition: 'opacity 180ms ease',
      cursor: onSelectBlock ? 'pointer' : 'default',
    } as React.CSSProperties,
    onClick: onSelectBlock ? () => onSelectBlock(id) : undefined,
  });

  switch (compositeId) {
    /* =====================================================================
     * SYS-07: Industrial PLC / ATE Isolated DI-DO & Inductive Load Driver
     * ===================================================================== */
    case 'comp-plc-dido-isolated':
      return (
        <svg viewBox="0 0 980 385" role="img" aria-label="工业隔离 DI-DO 开关量与感性驱动通道联合原理图">
          {/* Vertical Isolation Barrier */}
          <rect x={346} y={16} width={38} height={352} fill={WARN} fillOpacity={0.09} />
          <line x1={365} y1={14} x2={365} y2={370} stroke={WARN} strokeWidth={2.2} strokeDasharray="7 5" />
          <text x={365} y={12} textAnchor="middle" fill={WARN} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>
            光耦电气隔离带 (GND ‖ FLD_GND)
          </text>

          {/* Module B: Opto + Schmitt Trigger (DI Left) */}
          <g {...gProps('blk-di-opto')}>
            <ZoneBox show={showZones} x={14} y={26} w={432} h={160} label="B · 双向光耦隔离 & 施密特整形" color={SIG} active={isActive('blk-di-opto')} />
            <rect x={28} y={76} width={76} height={60} rx={6} fill={ELEV} stroke={SIG} strokeWidth={1.8} />
            <text x={66} y={102} textAnchor="middle" fill={SIG} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>MCU</text>
            <text x={66} y={118} textAnchor="middle" fill={GND_COL} fontSize={8} fontFamily="var(--font-mono)">DI_IN</text>
            <line x1={104} y1={106} x2={136} y2={106} stroke={SIG} strokeWidth={1.8} />
            <rect x={136} y={80} width={86} height={52} rx={6} fill={PANEL} stroke={SIG} strokeWidth={1.8} />
            <text x={179} y={102} textAnchor="middle" fill={SIG} fontSize={9} fontFamily="var(--font-mono)" fontWeight={700}>U2 · 施密特</text>
            <text x={179} y={117} textAnchor="middle" fill={MUTED} fontSize={7.8} fontFamily="var(--font-mono)">74LVC1G14</text>
            <line x1={222} y1={106} x2={304} y2={106} stroke={SIG} strokeWidth={1.8} />
            <Vcc x={256} y={54} label="+3V3" />
            <line x1={256} y1={54} x2={256} y2={58} stroke={GND_COL} strokeWidth={1.5} />
            <ResV cx={256} cy={80} refDes="R2" labelLeft={true} />
            <line x1={256} y1={102} x2={256} y2={106} stroke={SIG} strokeWidth={1.5} />
            <Dot x={256} y={106} color={SIG} />
            <Dot x={286} y={106} color={SIG} />
            <line x1={286} y1={106} x2={286} y2={120} stroke={WIRE} strokeWidth={1.4} />
            <CapV cx={286} cy={136} refDes="C2" labelLeft={true} />
            <line x1={286} y1={152} x2={286} y2={162} stroke={GND_COL} strokeWidth={1.4} />
            <Gnd x={286} y={162} />
            <rect x={304} y={66} width={126} height={82} rx={7} fill={PANEL} stroke={SIG} strokeWidth={2} />
            <text x={367} y={96} textAnchor="middle" fill={SIG} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>U1 · PC814</text>
            <text x={367} y={112} textAnchor="middle" fill={MUTED} fontSize={8} fontFamily="var(--font-mono)">双向反并 LED 光耦</text>
            <text x={367} y={128} textAnchor="middle" fill={GND_COL} fontSize={7.8} fontFamily="var(--font-mono)">兼容 NPN / PNP</text>
            <line x1={332} y1={148} x2={332} y2={162} stroke={GND_COL} strokeWidth={1.5} />
            <Gnd x={332} y={162} label="GND" />
          </g>

          {/* Module A: 24V Bidirectional DI Input (Right) */}
          <g {...gProps('blk-di-in')}>
            <ZoneBox show={showZones} x={456} y={26} w={508} h={160} label="A · 24V 双向输入限流、滤波与浪涌防护 (信号 ← 右进)" color={PWR} active={isActive('blk-di-in')} />
            <line x1={430} y1={88} x2={548} y2={88} stroke={PWR} strokeWidth={2} />
            <ResH cx={570} cy={88} refDes="R1" val="限流" color={PWR} />
            <line x1={592} y1={88} x2={862} y2={88} stroke={PWR} strokeWidth={2} />
            <line x1={430} y1={132} x2={862} y2={132} stroke={WIRE} strokeWidth={2} />
            <Dot x={662} y={88} color={PWR} />
            <Dot x={662} y={132} color={WIRE} />
            <line x1={662} y1={88} x2={662} y2={94} stroke={WIRE} strokeWidth={1.5} />
            <CapV cx={662} cy={110} refDes="C1" val="无极性" color={GND_COL} />
            <line x1={662} y1={126} x2={662} y2={132} stroke={WIRE} strokeWidth={1.5} />
            <Dot x={766} y={88} color={WARN} />
            <Dot x={766} y={132} color={WARN} />
            <line x1={766} y1={88} x2={766} y2={92} stroke={WARN} strokeWidth={1.6} />
            <DiodeV cx={766} cy={110} kind="tvs" refDes="D1" val="双向 TVS" color={WARN} />
            <line x1={766} y1={128} x2={766} y2={132} stroke={WARN} strokeWidth={1.6} />
            <rect x={862} y={64} width={82} height={92} rx={6} fill={ELEV} stroke={PWR} strokeWidth={2} />
            <text x={903} y={96} textAnchor="middle" fill={WIRE} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>J1 · DI</text>
            <text x={903} y={114} textAnchor="middle" fill={PWR} fontSize={8.2} fontFamily="var(--font-mono)">24V / COM</text>
            <text x={903} y={130} textAnchor="middle" fill={MUTED} fontSize={7.8} fontFamily="var(--font-mono)">现场开关量</text>
          </g>

          {/* Module C: Isolated DO Driver + Low-Side NMOS */}
          <g {...gProps('blk-do-drv')}>
            <ZoneBox show={showZones} x={14} y={198} w={576} h={168} label="C · 隔离驱动与防误吸合低边开关 (指令 → 右出)" color={GND_COL} active={isActive('blk-do-drv')} />
            <rect x={28} y={248} width={76} height={60} rx={6} fill={ELEV} stroke={SIG} strokeWidth={1.8} />
            <text x={66} y={274} textAnchor="middle" fill={SIG} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>MCU</text>
            <text x={66} y={290} textAnchor="middle" fill={GND_COL} fontSize={8} fontFamily="var(--font-mono)">DO_OUT</text>
            <line x1={104} y1={278} x2={166} y2={278} stroke={SIG} strokeWidth={1.8} />
            <ResH cx={188} cy={278} refDes="R_LED" />
            <line x1={210} y1={278} x2={304} y2={278} stroke={SIG} strokeWidth={1.8} />
            <rect x={304} y={238} width={126} height={78} rx={7} fill={PANEL} stroke={GND_COL} strokeWidth={2} />
            <text x={367} y={268} textAnchor="middle" fill={GND_COL} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>U3 · 隔离驱动</text>
            <text x={367} y={284} textAnchor="middle" fill={MUTED} fontSize={8} fontFamily="var(--font-mono)">光耦 / PhotoMOS</text>
            <line x1={332} y1={316} x2={332} y2={336} stroke={GND_COL} strokeWidth={1.5} />
            <Gnd x={332} y={336} label="GND" />
            <Vcc x={402} y={224} label="+12/24V" />
            <line x1={402} y1={224} x2={402} y2={238} stroke={PWR} strokeWidth={1.5} />
            <line x1={430} y1={296} x2={446} y2={296} stroke={SIG} strokeWidth={1.8} />
            <ResH cx={468} cy={296} refDes="R3" />
            <line x1={490} y1={296} x2={520} y2={296} stroke={SIG} strokeWidth={1.8} />
            <Dot x={506} y={296} color={SIG} />
            <ResV cx={506} cy={318} refDes="R4" labelLeft={true} />
            <Gnd x={506} y={340} label="FLD_GND" />
            <NmosSym cx={546} cy={288} refDes="Q1" part="低边" />
            <line x1={554} y1={314} x2={554} y2={342} stroke={GND_COL} strokeWidth={1.8} />
            <Gnd x={554} y={342} />
          </g>

          {/* Module D: Relay Coil + Fast-Decay Zener Clamp */}
          <g {...gProps('blk-do-relay')}>
            <ZoneBox show={showZones} x={598} y={198} w={172} h={168} label="D · 线圈快断续流钳位" color={WARN} active={isActive('blk-do-relay')} labelPos="bottom-left" />
            <Vcc x={644} y={224} label="+24V_FLD" />
            <line x1={644} y1={224} x2={644} y2={244} stroke={PWR} strokeWidth={2} />
            <Dot x={644} y={232} color={PWR} />
            <line x1={644} y1={232} x2={722} y2={232} stroke={WARN} strokeWidth={1.6} />
            <rect x={622} y={244} width={44} height={58} rx={5} fill={PANEL} stroke={WARN} strokeWidth={2} />
            <text x={644} y={270} textAnchor="middle" fill={WIRE} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>K1</text>
            <text x={644} y={284} textAnchor="middle" fill={MUTED} fontSize={7.8} fontFamily="var(--font-mono)">线圈</text>
            <line x1={644} y1={302} x2={644} y2={316} stroke={PWR} strokeWidth={2} />
            <Dot x={644} y={316} color={WARN} />
            <path d="M 554 262 L 554 248 L 606 248 L 606 316 L 722 316" fill="none" stroke={PWR} strokeWidth={2} />
            <line x1={722} y1={232} x2={722} y2={236} stroke={WARN} strokeWidth={1.6} />
            <DiodeV cx={722} cy={254} kind="standard" up={true} refDes="D3" color={WARN} />
            <line x1={722} y1={272} x2={722} y2={276} stroke={WARN} strokeWidth={1.6} />
            <DiodeV cx={722} cy={294} kind="zener" up={false} refDes="D4" color={WARN} />
            <line x1={722} y1={312} x2={722} y2={316} stroke={WARN} strokeWidth={1.6} />
            <text x={684} y={334} textAnchor="middle" fill={WARN} fontSize={8} fontFamily="var(--font-mono)">反向串联加速释放</text>
          </g>

          {/* Module E: Contact RC Snubber + Fuse + J2 */}
          <g {...gProps('blk-do-snub')}>
            <ZoneBox show={showZones} x={778} y={198} w={186} h={168} label="E · 触点 RC 灭弧 & 端口" color={PWR} active={isActive('blk-do-snub')} />
            <line x1={794} y1={252} x2={826} y2={252} stroke={PWR} strokeWidth={2.2} />
            <line x1={826} y1={252} x2={858} y2={236} stroke={PWR} strokeWidth={2.2} />
            <line x1={862} y1={252} x2={870} y2={252} stroke={PWR} strokeWidth={2.2} />
            <rect x={870} y={246} width={22} height={12} rx={2} fill={PANEL} stroke={WARN} strokeWidth={1.4} />
            <text x={881} y={241} textAnchor="middle" fill={WARN} fontSize={7.5} fontFamily="var(--font-mono)" fontWeight={700}>F1</text>
            <line x1={892} y1={252} x2={910} y2={252} stroke={PWR} strokeWidth={2.2} />
            <Dot x={808} y={252} color={PWR} />
            <Dot x={900} y={252} color={PWR} />
            <path d="M 808 252 L 808 292 L 814 292" fill="none" stroke={SIG} strokeWidth={1.5} />
            <ResH cx={836} cy={292} refDes="R_SN" labelBelow={false} color={SIG} />
            <line x1={858} y1={292} x2={862} y2={292} stroke={SIG} strokeWidth={1.5} />
            <CapH cx={878} cy={292} refDes="C_SN" color={GND_COL} />
            <path d="M 894 292 L 900 292 L 900 252" fill="none" stroke={SIG} strokeWidth={1.5} />
            <text x={844} y={338} textAnchor="middle" fill={MUTED} fontSize={7.8} fontFamily="var(--font-mono)">F1 + RC (X2) 灭弧</text>
            <rect x={910} y={230} width={44} height={96} rx={6} fill={ELEV} stroke={PWR} strokeWidth={2} />
            <text x={932} y={274} textAnchor="middle" fill={WIRE} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>J2</text>
            <text x={932} y={290} textAnchor="middle" fill={PWR} fontSize={8} fontFamily="var(--font-mono)">DO 触点</text>
            <path d="M 794 252 L 794 316 L 910 316" fill="none" stroke={PWR} strokeWidth={1.8} />
            <Dot x={794} y={252} color={PWR} />
            <text x={818} y={356} textAnchor="middle" fill={PWR} fontSize={7.6} fontFamily="var(--font-mono)">COM / NO (F1 串接)</text>
          </g>
        </svg>
      );

    /* =====================================================================
     * SYS-08: Dual-Redundant OR-ing + eFuse + Window Supervisor & WDT
     * ===================================================================== */
    case 'comp-redundancy-efuse-wdt':
      return (
        <svg viewBox="0 0 980 385" role="img" aria-label="双电源冗余热切、电子保险丝 eFuse 与窗口监控看门狗联合原理图">
          {/* Module A: Dual Ideal Diode OR-ing */}
          <g {...gProps('blk-oring')}>
            <ZoneBox show={showZones} x={14} y={20} w={422} h={176} label="A · 双路理想二极管冗余 OR-ing (无感热切)" color={PWR} active={isActive('blk-oring')} />
            <rect x={28} y={54} width={68} height={38} rx={5} fill={ELEV} stroke={PWR} strokeWidth={1.8} />
            <text x={62} y={77} textAnchor="middle" fill={PWR} fontSize={9} fontFamily="var(--font-mono)" fontWeight={700}>PSU_A</text>
            <rect x={28} y={130} width={68} height={38} rx={5} fill={ELEV} stroke={SIG} strokeWidth={1.8} />
            <text x={62} y={153} textAnchor="middle" fill={SIG} fontSize={9} fontFamily="var(--font-mono)" fontWeight={700}>PSU_B</text>
            <line x1={96} y1={73} x2={156} y2={73} stroke={PWR} strokeWidth={2.4} />
            <rect x={156} y={56} width={108} height={34} rx={5} fill={PANEL} stroke={PWR} strokeWidth={1.8} />
            <text x={210} y={77} textAnchor="middle" fill={PWR} fontSize={8.5} fontFamily="var(--font-mono)" fontWeight={700}>U1+Q1 (S→D)</text>
            <line x1={264} y1={73} x2={364} y2={73} stroke={PWR} strokeWidth={2.4} />
            <line x1={96} y1={149} x2={156} y2={149} stroke={SIG} strokeWidth={2.4} />
            <rect x={156} y={132} width={108} height={34} rx={5} fill={PANEL} stroke={SIG} strokeWidth={1.8} />
            <text x={210} y={153} textAnchor="middle" fill={SIG} fontSize={8.5} fontFamily="var(--font-mono)" fontWeight={700}>U2+Q2 (S→D)</text>
            <path d="M 264 149 L 364 149 L 364 73" fill="none" stroke={SIG} strokeWidth={2.4} />
            <Dot x={364} y={108} color={PWR} />
            <line x1={364} y1={108} x2={458} y2={108} stroke={PWR} strokeWidth={2.8} />
            <text x={402} y={96} textAnchor="middle" fill={PWR} fontSize={9} fontFamily="var(--font-mono)" fontWeight={700}>V_OR</text>
            <text x={210} y={114} textAnchor="middle" fill={MUTED} fontSize={8} fontFamily="var(--font-mono)">LM74700 亚微秒阻逆</text>
          </g>

          {/* Module B: eFuse + Soft-Start */}
          <g {...gProps('blk-efuse')}>
            <ZoneBox show={showZones} x={448} y={20} w={516} h={176} label="B · 电子保险丝 eFuse (缓启动 / 精准限流 / 感性保护)" color={WARN} active={isActive('blk-efuse')} />
            <line x1={458} y1={108} x2={590} y2={108} stroke={PWR} strokeWidth={2.8} />
            <Dot x={498} y={108} color={WARN} />
            <line x1={498} y1={108} x2={498} y2={120} stroke={WARN} strokeWidth={1.5} />
            <DiodeV cx={498} cy={138} kind="tvs" refDes="TVS" labelLeft={true} color={WARN} />
            <line x1={498} y1={156} x2={498} y2={166} stroke={GND_COL} strokeWidth={1.5} />
            <Gnd x={498} y={166} />
            <rect x={590} y={58} width={160} height={88} rx={7} fill={PANEL} stroke={WARN} strokeWidth={2} />
            <text x={670} y={88} textAnchor="middle" fill={WARN} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>U3 · eFuse</text>
            <text x={670} y={105} textAnchor="middle" fill={MUTED} fontSize={8.2} fontFamily="var(--font-mono)">TPS25982 (缓启/快断)</text>
            <text x={670} y={122} textAnchor="middle" fill={GND_COL} fontSize={7.8} fontFamily="var(--font-mono)">R_ILIM / C_DVDT / FLT#</text>
            <line x1={750} y1={108} x2={934} y2={108} stroke={GND_COL} strokeWidth={2.8} />
            <Dot x={796} y={108} color={WARN} />
            <line x1={796} y1={108} x2={796} y2={120} stroke={WARN} strokeWidth={1.5} />
            <DiodeV cx={796} cy={138} kind="schottky" up={true} refDes="D_FW" color={WARN} />
            <line x1={796} y1={156} x2={796} y2={166} stroke={GND_COL} strokeWidth={1.5} />
            <Gnd x={796} y={166} />
            <Dot x={868} y={108} color={GND_COL} />
            <line x1={868} y1={108} x2={868} y2={122} stroke={WIRE} strokeWidth={1.5} />
            <CapV cx={868} cy={138} polarized={true} refDes="C_OUT" />
            <line x1={868} y1={154} x2={868} y2={166} stroke={GND_COL} strokeWidth={1.5} />
            <Gnd x={868} y={166} />
            <text x={916} y={96} textAnchor="middle" fill={GND_COL} fontSize={9.2} fontFamily="var(--font-mono)" fontWeight={700}>V_BUS_SAFE</text>
          </g>

          {/* Sense tap from V_BUS_SAFE down to Window Comparator */}
          <Dot x={908} y={108} color={SIG} />
          <path d="M 908 108 L 908 202 L 62 202 L 62 228" fill="none" stroke={SIG} strokeWidth={1.5} strokeDasharray="5 3" />

          {/* Module C: OV/UV Window Comparator */}
          <g {...gProps('blk-win')}>
            <ZoneBox show={showZones} x={14} y={210} w={322} h={154} label="C · 过压/欠压窗口比较器 (开漏线与)" color={SIG} active={isActive('blk-win')} />
            <ResV cx={62} cy={250} refDes="R1" labelLeft={true} />
            <ResV cx={62} cy={292} refDes="R2" labelLeft={true} />
            <ResV cx={62} cy={334} refDes="R3" labelLeft={true} />
            <Gnd x={62} y={356} />
            <Dot x={62} y={271} color={SIG} />
            <Dot x={62} y={313} color={SIG} />
            <rect x={122} y={244} width={118} height={38} rx={5} fill={PANEL} stroke={SIG} strokeWidth={1.6} />
            <text x={181} y={267} textAnchor="middle" fill={SIG} fontSize={8.5} fontFamily="var(--font-mono)" fontWeight={700}>U4A · OV 比较器</text>
            <rect x={122} y={294} width={118} height={38} rx={5} fill={PANEL} stroke={SIG} strokeWidth={1.6} />
            <text x={181} y={317} textAnchor="middle" fill={SIG} fontSize={8.5} fontFamily="var(--font-mono)" fontWeight={700}>U4B · UV 比较器</text>
            <line x1={62} y1={271} x2={122} y2={263} stroke={SIG} strokeWidth={1.4} />
            <line x1={62} y1={313} x2={122} y2={313} stroke={SIG} strokeWidth={1.4} />
            <path d="M 240 263 L 284 263 L 284 313 L 240 313" fill="none" stroke={GND_COL} strokeWidth={1.8} />
            <Dot x={284} y={288} color={GND_COL} />
            <line x1={284} y1={288} x2={364} y2={288} stroke={GND_COL} strokeWidth={1.8} />
            <text x={308} y={278} textAnchor="middle" fill={GND_COL} fontSize={8} fontFamily="var(--font-mono)" fontWeight={700}>POK+R_PU</text>
          </g>

          {/* Module D: Multi-Rail Sequencing & Discharge */}
          <g {...gProps('blk-seq3')}>
            <ZoneBox show={showZones} x={348} y={210} w={292} h={154} label="D · 多轨时序与掉电主动泄放" color={GND_COL} active={isActive('blk-seq3')} />
            <rect x={364} y={248} width={128} height={74} rx={6} fill={PANEL} stroke={GND_COL} strokeWidth={1.8} />
            <text x={428} y={274} textAnchor="middle" fill={GND_COL} fontSize={9.2} fontFamily="var(--font-mono)" fontWeight={700}>U5 · 时序联锁</text>
            <text x={428} y={291} textAnchor="middle" fill={MUTED} fontSize={7.8} fontFamily="var(--font-mono)">EN1 → EN2 → EN3</text>
            <text x={428} y={307} textAnchor="middle" fill={WARN} fontSize={7.6} fontFamily="var(--font-mono)">R_DLY / C_DLY</text>
            <rect x={516} y={258} width={108} height={54} rx={6} fill={ELEV} stroke={WARN} strokeWidth={1.6} />
            <text x={570} y={282} textAnchor="middle" fill={WARN} fontSize={8.5} fontFamily="var(--font-mono)" fontWeight={700}>Q3 + R_DIS</text>
            <text x={570} y={298} textAnchor="middle" fill={MUTED} fontSize={7.6} fontFamily="var(--font-mono)">掉电快抽残压</text>
            <line x1={492} y1={285} x2={516} y2={285} stroke={WARN} strokeWidth={1.6} />
            <line x1={570} y1={312} x2={570} y2={342} stroke={GND_COL} strokeWidth={1.5} />
            <Gnd x={570} y={342} />
          </g>

          {/* Module E: External Hardware Watchdog */}
          <g {...gProps('blk-wdt')}>
            <ZoneBox show={showZones} x={652} y={210} w={312} h={154} label="E · 独立外部硬件看门狗 (调试可跳线断开)" color={PWR} active={isActive('blk-wdt')} />
            <rect x={672} y={250} width={128} height={74} rx={6} fill={PANEL} stroke={PWR} strokeWidth={1.8} />
            <text x={736} y={276} textAnchor="middle" fill={PWR} fontSize={9.2} fontFamily="var(--font-mono)" fontWeight={700}>U6 · TPS3823</text>
            <text x={736} y={293} textAnchor="middle" fill={MUTED} fontSize={7.8} fontFamily="var(--font-mono)">WDI 喂狗超时监控</text>
            <text x={736} y={309} textAnchor="middle" fill={GND_COL} fontSize={7.6} fontFamily="var(--font-mono)">开漏 WDT_RST#</text>
            <line x1={800} y1={286} x2={834} y2={286} stroke={WARN} strokeWidth={1.8} />
            <rect x={834} y={270} width={52} height={32} rx={4} fill={ELEV} stroke={WARN} strokeWidth={1.6} />
            <text x={860} y={290} textAnchor="middle" fill={WARN} fontSize={8} fontFamily="var(--font-mono)" fontWeight={700}>JP_WDT</text>
            <line x1={886} y1={286} x2={916} y2={286} stroke={WARN} strokeWidth={1.8} />
            <text x={936} y={282} textAnchor="middle" fill={WIRE} fontSize={8.2} fontFamily="var(--font-mono)" fontWeight={700}>MCU</text>
            <text x={936} y={296} textAnchor="middle" fill={WARN} fontSize={7.8} fontFamily="var(--font-mono)">NRST</text>
            <text x={808} y={342} textAnchor="middle" fill={MUTED} fontSize={7.8} fontFamily="var(--font-mono)">烧录/断点时拔掉 JP_WDT 防误重启</text>
          </g>
        </svg>
      );

    /* =====================================================================
     * SYS-09: Precision Constant Current Source / E-Load + Compensation
     * ===================================================================== */
    case 'comp-precision-ccs-eload':
      return (
        <svg viewBox="0 0 980 380" role="img" aria-label="精密恒流源与电子负载双反馈补偿联合原理图">
          {/* Module A: Precision REF + DAC Attenuation */}
          <g {...gProps('blk-set')}>
            <ZoneBox show={showZones} x={14} y={24} w={254} h={194} label="A · 精密基准 & DAC 设定衰减" color={SIG} active={isActive('blk-set')} />
            <rect x={28} y={88} width={104} height={68} rx={6} fill={PANEL} stroke={SIG} strokeWidth={1.8} />
            <text x={80} y={116} textAnchor="middle" fill={SIG} fontSize={9.2} fontFamily="var(--font-mono)" fontWeight={700}>U1/U2 · REF+DAC</text>
            <text x={80} y={132} textAnchor="middle" fill={MUTED} fontSize={7.8} fontFamily="var(--font-mono)">精密电流设定源</text>
            <line x1={132} y1={124} x2={156} y2={124} stroke={SIG} strokeWidth={1.8} />
            <ResH cx={178} cy={124} refDes="R1" />
            <line x1={200} y1={124} x2={346} y2={124} stroke={SIG} strokeWidth={1.8} />
            <Dot x={218} y={124} color={SIG} />
            <ResV cx={218} cy={146} refDes="R2" labelLeft={true} />
            <line x1={218} y1={168} x2={218} y2={188} stroke={GND_COL} strokeWidth={1.5} />
            <Gnd x={218} y={188} />
            <Dot x={248} y={124} color={SIG} />
            <line x1={248} y1={124} x2={248} y2={140} stroke={WIRE} strokeWidth={1.4} />
            <CapV cx={248} cy={156} refDes="C1" />
            <line x1={248} y1={172} x2={248} y2={188} stroke={GND_COL} strokeWidth={1.4} />
            <Gnd x={248} y={188} />
            <text x={294} y={114} textAnchor="middle" fill={SIG} fontSize={8.5} fontFamily="var(--font-mono)" fontWeight={700}>V_SET</text>
          </g>

          {/* Module B: Error Op-Amp + Dual-Feedback Compensation */}
          <g {...gProps('blk-loop')}>
            <ZoneBox show={showZones} x={278} y={24} w={316} h={194} label="B · 误差运放 & 双反馈容性补偿 (防自激)" color={GND_COL} active={isActive('blk-loop')} />
            <OpAmpSym x={346} cy={140} plusOnTop={true} label="U3" />
            <line x1={408} y1={140} x2={466} y2={140} stroke={SIG} strokeWidth={2} />
            <Dot x={442} y={140} color={GND_COL} />
            <ResH cx={488} cy={140} refDes="R_ISO" val="隔离护U3" color={WARN} />
            <line x1={510} y1={140} x2={692} y2={140} stroke={SIG} strokeWidth={2} />
            {/* Local HF compensation capacitor C_F */}
            <path d="M 442 140 L 442 78 L 404 78" fill="none" stroke={GND_COL} strokeWidth={1.6} />
            <CapH cx={388} cy={78} refDes="C_F (C0G)" color={GND_COL} />
            <path d="M 372 78 L 322 78 L 322 156 L 346 156" fill="none" stroke={GND_COL} strokeWidth={1.6} />
            <Dot x={322} y={156} color={GND_COL} />
            {/* Outer DC feedback isolation resistor R_FB */}
            <path d="M 322 156 L 322 194 L 406 194" fill="none" stroke={SIG} strokeWidth={1.6} />
            <ResH cx={428} cy={194} refDes="R_FB (必留)" labelBelow={true} color={WARN} />
            <line x1={450} y1={194} x2={590} y2={194} stroke={SIG} strokeWidth={1.6} />
          </g>

          {/* Module C: Linear Power MOSFET + DUT Port */}
          <g {...gProps('blk-pass')}>
            <ZoneBox show={showZones} x={604} y={24} w={360} h={194} label="C · 线性功率 MOSFET (查 DC SOA) & 端口" color={PWR} active={isActive('blk-pass')} />
            <Dot x={650} y={140} color={SIG} />
            <ResV cx={650} cy={162} refDes="R_GS" labelLeft={true} />
            <line x1={650} y1={184} x2={650} y2={194} stroke={GND_COL} strokeWidth={1.4} />
            <Gnd x={650} y={194} />
            <NmosSym cx={718} cy={132} refDes="Q1" part="线性管" />
            <path d="M 726 106 L 726 78 L 780 78" fill="none" stroke={PWR} strokeWidth={2.4} />
            <rect x={780} y={70} width={34} height={16} rx={3} fill={PANEL} stroke={WARN} strokeWidth={1.6} />
            <text x={797} y={64} textAnchor="middle" fill={WIRE} fontSize={8} fontFamily="var(--font-mono)" fontWeight={700}>F1</text>
            <line x1={814} y1={78} x2={874} y2={78} stroke={PWR} strokeWidth={2.4} />
            <Dot x={844} y={78} color={WARN} />
            <line x1={844} y1={78} x2={844} y2={112} stroke={WARN} strokeWidth={1.5} />
            <DiodeV cx={844} cy={130} kind="tvs" refDes="D1" color={WARN} />
            <line x1={844} y1={148} x2={844} y2={194} stroke={GND_COL} strokeWidth={1.5} />
            <Gnd x={844} y={194} />
            <rect x={874} y={56} width={76} height={82} rx={6} fill={ELEV} stroke={PWR} strokeWidth={2} />
            <text x={912} y={92} textAnchor="middle" fill={WIRE} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>J_DUT</text>
            <text x={912} y={108} textAnchor="middle" fill={PWR} fontSize={8} fontFamily="var(--font-mono)">被测电源+</text>
            <line x1={726} y1={158} x2={726} y2={252} stroke={WIRE} strokeWidth={2.4} />
          </g>

          {/* Module D: Low-Side 4-Wire Kelvin Power Sense */}
          <g {...gProps('blk-kelvin')}>
            <ZoneBox show={showZones} x={604} y={228} w={360} h={132} label="D · 四线 Kelvin 无感采样 & ADC 回读" color={WARN} active={isActive('blk-kelvin')} />
            <Dot x={726} y={252} color={WARN} />
            <ResV cx={726} cy={274} refDes="R_SENSE" val="合金" color={WARN} />
            <line x1={726} y1={296} x2={726} y2={326} stroke={GND_COL} strokeWidth={2} />
            <Gnd x={726} y={326} label="PGND" />
            {/* Kelvin DC feedback back to R_FB */}
            <path d="M 726 252 L 590 252 L 590 194" fill="none" stroke={SIG} strokeWidth={1.6} />
            <rect x={806} y={262} width={140} height={54} rx={6} fill={PANEL} stroke={SIG} strokeWidth={1.6} />
            <text x={876} y={286} textAnchor="middle" fill={SIG} fontSize={9} fontFamily="var(--font-mono)" fontWeight={700}>U4 · INA 回读</text>
            <text x={876} y={302} textAnchor="middle" fill={MUTED} fontSize={7.8} fontFamily="var(--font-mono)">四线 Kelvin → ADC</text>
            <line x1={734} y1={256} x2={806} y2={278} stroke={GND_COL} strokeWidth={1.3} strokeDasharray="3 2" />
            <line x1={734} y1={292} x2={806} y2={298} stroke={GND_COL} strokeWidth={1.3} strokeDasharray="3 2" />
          </g>

          {/* Module E: OTP NTC Hysteresis Shutdown */}
          <g {...gProps('blk-otp')}>
            <ZoneBox show={showZones} x={14} y={228} w={580} h={132} label="E · 过温 NTC 迟滞保护 & 硬件关断 (防空载积分饱和)" color={WARN} active={isActive('blk-otp')} labelX={116} />
            <Vcc x={84} y={256} label="+5V" />
            <ResV cx={84} cy={278} refDes="R3" labelLeft={true} />
            <ResV cx={84} cy={322} refDes="RT1" val="NTC" labelLeft={true} color={WARN} />
            <Gnd x={84} y={344} />
            <Dot x={84} y={300} color={WARN} />
            <line x1={84} y1={300} x2={176} y2={300} stroke={WARN} strokeWidth={1.6} />
            <rect x={176} y={272} width={150} height={54} rx={6} fill={PANEL} stroke={WARN} strokeWidth={1.8} />
            <text x={251} y={295} textAnchor="middle" fill={WARN} fontSize={9} fontFamily="var(--font-mono)" fontWeight={700}>U5 · 滞回比较器</text>
            <text x={251} y={311} textAnchor="middle" fill={MUTED} fontSize={7.8} fontFamily="var(--font-mono)">或 MCU_EN 待机封锁</text>
            <line x1={326} y1={298} x2={446} y2={298} stroke={WARN} strokeWidth={1.8} />
            <NmosSym cx={472} cy={290} refDes="Q2" part="急停" />
            <line x1={480} y1={316} x2={480} y2={342} stroke={GND_COL} strokeWidth={1.6} />
            <Gnd x={480} y={342} />
            {/* Q2 drain pulls Q1.G low AFTER R_ISO to protect U3 */}
            <path d="M 480 264 L 480 242 L 560 242 L 560 140" fill="none" stroke={WARN} strokeWidth={1.8} />
            <Dot x={560} y={140} color={WARN} />
            <text x={552} y={236} textAnchor="end" fill={WARN} fontSize={7.6} fontFamily="var(--font-mono)">拉低 Q1.G (R_ISO 右侧!)</text>
          </g>
        </svg>
      );

    /* =====================================================================
     * SYS-10: Wide-Range 4-Switch Buck-Boost + USB-PD Power Stage
     * ===================================================================== */
    case 'comp-usbpdbuckboost-wide':
      return (
        <svg viewBox="0 0 980 385" role="img" aria-label="宽压四开关 Buck-Boost 与 USB-PD 双向升降压电源联合原理图">
          {/* Module A: USB-PD + Entry Switch */}
          <g {...gProps('blk-pd')}>
            <ZoneBox show={showZones} x={14} y={20} w={206} h={210} label="A · USB-PD 协商 & 入口" color={SIG} active={isActive('blk-pd')} />
            <rect x={26} y={62} width={54} height={68} rx={5} fill={ELEV} stroke={PWR} strokeWidth={1.8} />
            <text x={53} y={92} textAnchor="middle" fill={WIRE} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>J1</text>
            <text x={53} y={108} textAnchor="middle" fill={PWR} fontSize={7.8} fontFamily="var(--font-mono)">USB-C</text>
            <line x1={80} y1={76} x2={122} y2={76} stroke={PWR} strokeWidth={2.4} />
            <rect x={122} y={62} width={78} height={28} rx={4} fill={PANEL} stroke={WARN} strokeWidth={1.6} />
            <text x={161} y={80} textAnchor="middle" fill={WARN} fontSize={8.2} fontFamily="var(--font-mono)" fontWeight={700}>Q_IN 阻断</text>
            <line x1={200} y1={76} x2={244} y2={76} stroke={PWR} strokeWidth={2.4} />
            <rect x={44} y={156} width={154} height={54} rx={6} fill={PANEL} stroke={SIG} strokeWidth={1.8} />
            <text x={121} y={179} textAnchor="middle" fill={SIG} fontSize={9} fontFamily="var(--font-mono)" fontWeight={700}>U1 · PD 协议芯片</text>
            <text x={121} y={195} textAnchor="middle" fill={MUTED} fontSize={7.6} fontFamily="var(--font-mono)">CC1/2 (耐高压) + I2C</text>
            <path d="M 80 114 L 100 114 L 100 156" fill="none" stroke={SIG} strokeWidth={1.5} />
            <line x1={161} y1={90} x2={161} y2={156} stroke={WARN} strokeWidth={1.4} strokeDasharray="3 2" />
          </g>

          {/* Module B: Left Buck Leg (Q1/Q2) */}
          <g {...gProps('blk-leg-l')}>
            <ZoneBox show={showZones} x={230} y={20} w={196} h={210} label="B · 左 Buck 臂 (左热环)" color={PWR} active={isActive('blk-leg-l')} />
            <ResH cx={266} cy={76} refDes="R_SNS1" color={WARN} />
            <line x1={288} y1={76} x2={384} y2={76} stroke={PWR} strokeWidth={2.4} />
            <Dot x={314} y={76} color={PWR} />
            <line x1={314} y1={76} x2={314} y2={116} stroke={WIRE} strokeWidth={1.6} />
            <CapV cx={314} cy={132} polarized={true} refDes="C_IN" labelLeft={true} />
            <line x1={314} y1={148} x2={314} y2={198} stroke={GND_COL} strokeWidth={1.6} />
            <Gnd x={314} y={198} label="PGND" />
            <NmosSym cx={376} cy={102} refDes="Q1" part="高边" />
            <line x1={384} y1={128} x2={384} y2={140} stroke={PWR} strokeWidth={2.4} />
            <Dot x={384} y={134} color={PWR} />
            <NmosSym cx={376} cy={166} refDes="Q2" part="低边" />
            <line x1={384} y1={192} x2={384} y2={198} stroke={GND_COL} strokeWidth={1.8} />
            <Gnd x={384} y={198} />
            <text x={408} y={126} textAnchor="middle" fill={WARN} fontSize={8} fontFamily="var(--font-mono)" fontWeight={700}>SW1</text>
          </g>

          {/* Module C: Shared Center Inductor L1 */}
          <g {...gProps('blk-ind')}>
            <ZoneBox show={showZones} x={436} y={20} w={108} h={210} label="C · 共享电感" color={WARN} active={isActive('blk-ind')} />
            <line x1={384} y1={134} x2={464} y2={134} stroke={PWR} strokeWidth={2.8} />
            <InductorH cx={490} cy={134} refDes="L1" />
            <line x1={516} y1={134} x2={598} y2={134} stroke={PWR} strokeWidth={2.8} />
            <text x={490} y={170} textAnchor="middle" fill={MUTED} fontSize={7.8} fontFamily="var(--font-mono)">按最低压升压</text>
            <text x={490} y={182} textAnchor="middle" fill={WARN} fontSize={7.8} fontFamily="var(--font-mono)">校核 I_sat!</text>
          </g>

          {/* Module D: Right Boost Leg (Q3/Q4) + Output */}
          <g {...gProps('blk-leg-r')}>
            <ZoneBox show={showZones} x={554} y={20} w={410} h={210} label="D · 右 Boost 臂 (右热环) & 输出隔离" color={GND_COL} active={isActive('blk-leg-r')} />
            <NmosSym cx={590} cy={102} refDes="Q3" part="高边" />
            <line x1={598} y1={128} x2={598} y2={140} stroke={PWR} strokeWidth={2.4} />
            <Dot x={598} y={134} color={PWR} />
            <NmosSym cx={590} cy={166} refDes="Q4" part="低边" />
            <line x1={598} y1={192} x2={598} y2={198} stroke={GND_COL} strokeWidth={1.8} />
            <Gnd x={598} y={198} label="PGND" />
            <text x={572} y={126} textAnchor="middle" fill={WARN} fontSize={8} fontFamily="var(--font-mono)" fontWeight={700}>SW2</text>
            <line x1={598} y1={76} x2={724} y2={76} stroke={GND_COL} strokeWidth={2.4} />
            <Dot x={668} y={76} color={GND_COL} />
            <line x1={668} y1={76} x2={668} y2={116} stroke={WIRE} strokeWidth={1.6} />
            <CapV cx={668} cy={132} polarized={true} refDes="C_OUT" />
            <line x1={668} y1={148} x2={668} y2={198} stroke={GND_COL} strokeWidth={1.6} />
            <Gnd x={668} y={198} />
            <ResH cx={746} cy={76} refDes="R_SNS2" color={WARN} />
            <line x1={768} y1={76} x2={804} y2={76} stroke={GND_COL} strokeWidth={2.4} />
            <rect x={804} y={62} width={82} height={28} rx={4} fill={PANEL} stroke={WARN} strokeWidth={1.6} />
            <text x={845} y={80} textAnchor="middle" fill={WARN} fontSize={8} fontFamily="var(--font-mono)" fontWeight={700}>Q_OUT 隔离</text>
            <line x1={886} y1={76} x2={934} y2={76} stroke={GND_COL} strokeWidth={2.6} />
            <text x={922} y={64} textAnchor="middle" fill={GND_COL} fontSize={9.2} fontFamily="var(--font-mono)" fontWeight={700}>V_OUT</text>
            <text x={922} y={96} textAnchor="middle" fill={MUTED} fontSize={7.8} fontFamily="var(--font-mono)">电池 / 母线</text>
          </g>

          {/* Module E: 4-Switch Controller + Dual Bootstrap + I2C */}
          <g {...gProps('blk-bb-ctrl')}>
            <ZoneBox show={showZones} x={14} y={244} w={950} h={120} label="E · 四开关控制器、双路自举刷新与输入/输出双电流环 (I2C 联动)" color={SIG} active={isActive('blk-bb-ctrl')} />
            <rect x={312} y={276} width={356} height={68} rx={8} fill={PANEL} stroke={SIG} strokeWidth={2} />
            <text x={490} y={302} textAnchor="middle" fill={SIG} fontSize={10.5} fontFamily="var(--font-mono)" fontWeight={700}>U2 · 四开关 Buck-Boost 控制器</text>
            <text x={490} y={320} textAnchor="middle" fill={MUTED} fontSize={8.2} fontFamily="var(--font-mono)">SC8815 / BQ25792 · 4 路驱动 + C_BT1/C_BT2 + I_INDPM / CC-CV</text>
            <text x={490} y={335} textAnchor="middle" fill={GND_COL} fontSize={7.8} fontFamily="var(--font-mono)">降压 (Q3 常通)  ↔  过渡 (四管协同)  ↔  升压 (Q1 常通)</text>
            {/* Dashed I2C link from U1 to U2 */}
            <path d="M 121 210 L 121 310 L 312 310" fill="none" stroke={SIG} strokeWidth={1.6} strokeDasharray="5 3" />
            <text x={216} y={302} textAnchor="middle" fill={SIG} fontSize={8} fontFamily="var(--font-mono)">I2C 动态设 V/I</text>
            {/* Drive / sense dashed ties */}
            <line x1={376} y1={276} x2={376} y2={230} stroke={WARN} strokeWidth={1.5} strokeDasharray="3 2" />
            <line x1={590} y1={276} x2={590} y2={230} stroke={WARN} strokeWidth={1.5} strokeDasharray="3 2" />
            <path d="M 668 310 L 746 310 L 746 230" fill="none" stroke={GND_COL} strokeWidth={1.4} strokeDasharray="3 2" />
            <text x={820} y={308} textAnchor="middle" fill={GND_COL} fontSize={8} fontFamily="var(--font-mono)">R_SNS1/2 Kelvin 检流</text>
            <text x={820} y={324} textAnchor="middle" fill={WARN} fontSize={7.8} fontFamily="var(--font-mono)">支持双向反向 PD 输出</text>
          </g>
        </svg>
      );

    /* =====================================================================
     * SYS-11: High-Speed QSPI Flash & Ethernet RMII PHY Subsystem
     * ===================================================================== */
    case 'comp-eth-rmii-qspi':
      return (
        <svg viewBox="0 0 980 385" role="img" aria-label="高速 QSPI 存储与以太网 RMII PHY 子系统联合原理图">
          {/* 1500Vrms Ethernet Isolation Barrier */}
          <rect x={656} y={16} width={38} height={352} fill={WARN} fillOpacity={0.09} />
          <line x1={675} y1={14} x2={675} y2={370} stroke={WARN} strokeWidth={2.2} strokeDasharray="7 5" />
          <text x={675} y={12} textAnchor="middle" fill={WARN} fontSize={9} fontFamily="var(--font-mono)" fontWeight={700}>
            1500Vrms 隔离缝 (全层净空)
          </text>

          {/* Module A: SoC + QSPI Flash */}
          <g {...gProps('blk-soc')}>
            <ZoneBox show={showZones} x={14} y={26} w={236} h={338} label="A · SoC & QSPI 高速 Flash" color={SIG} active={isActive('blk-soc')} />
            <rect x={54} y={56} width={144} height={58} rx={6} fill={PANEL} stroke={GND_COL} strokeWidth={1.8} />
            <text x={126} y={80} textAnchor="middle" fill={GND_COL} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>U2 · QSPI Flash</text>
            <text x={126} y={96} textAnchor="middle" fill={MUTED} fontSize={7.8} fontFamily="var(--font-mono)">CS#上拉 · IO2/3弱上拉!</text>
            <line x1={126} y1={114} x2={126} y2={132} stroke={SIG} strokeWidth={2} />
            <ResV cx={126} cy={154} refDes="R_SER" val="源端" color={WARN} />
            <line x1={126} y1={176} x2={126} y2={198} stroke={SIG} strokeWidth={2} />
            <rect x={36} y={198} width={186} height={138} rx={8} fill={ELEV} stroke={SIG} strokeWidth={2} />
            <text x={129} y={248} textAnchor="middle" fill={WIRE} fontSize={10.5} fontFamily="var(--font-mono)" fontWeight={700}>U1 · MCU / SoC</text>
            <text x={129} y={268} textAnchor="middle" fill={SIG} fontSize={8.2} fontFamily="var(--font-mono)">内置 QSPI + MAC</text>
            <text x={129} y={286} textAnchor="middle" fill={MUTED} fontSize={7.8} fontFamily="var(--font-mono)">RMII + MDIO/MDC</text>
          </g>

          {/* Module B: 50MHz Shared Clock */}
          <g {...gProps('blk-clk')}>
            <ZoneBox show={showZones} x={262} y={8} w={248} h={160} label="B · 50MHz 同源时钟 & 源端匹配" color={WARN} active={isActive('blk-clk')} />
            <Vcc x={386} y={54} label="+3V3 (经FB1)" />
            <line x1={386} y1={54} x2={386} y2={62} stroke={GND_COL} strokeWidth={1.5} />
            <rect x={316} y={62} width={140} height={46} rx={6} fill={PANEL} stroke={WARN} strokeWidth={1.8} />
            <text x={386} y={82} textAnchor="middle" fill={WARN} fontSize={9.2} fontFamily="var(--font-mono)" fontWeight={700}>Y1 · 50MHz 有源</text>
            <text x={386} y={97} textAnchor="middle" fill={MUTED} fontSize={7.8} fontFamily="var(--font-mono)">总频偏 ≤ ±50ppm</text>
            <line x1={386} y1={108} x2={386} y2={132} stroke={WARN} strokeWidth={1.8} />
            <Dot x={386} y={132} color={WARN} />
            <line x1={386} y1={132} x2={342} y2={132} stroke={WARN} strokeWidth={1.6} />
            <ResH cx={320} cy={132} refDes="R_T1" labelBelow={true} color={WARN} />
            <path d="M 298 132 L 268 132 L 268 220 L 222 220" fill="none" stroke={WARN} strokeWidth={1.6} />
            <line x1={386} y1={132} x2={426} y2={132} stroke={WARN} strokeWidth={1.6} />
            <ResH cx={448} cy={132} refDes="R_T2" labelBelow={true} color={WARN} />
            <path d="M 470 132 L 486 132 L 486 196 L 404 196 L 404 214" fill="none" stroke={WARN} strokeWidth={1.6} />
          </g>

          {/* Module C: RMII PHY + Straps + R_BIAS */}
          <g {...gProps('blk-phy')}>
            <ZoneBox show={showZones} x={262} y={178} w={248} h={186} label="C · 以太网 RMII PHY & 配置脚" color={SIG} active={isActive('blk-phy')} />
            <line x1={222} y1={254} x2={326} y2={254} stroke={SIG} strokeWidth={2} />
            <text x={274} y={246} textAnchor="middle" fill={SIG} fontSize={7.8} fontFamily="var(--font-mono)">TX/RXD (RMII)</text>
            <line x1={222} y1={284} x2={326} y2={284} stroke={GND_COL} strokeWidth={1.6} />
            <text x={274} y={276} textAnchor="middle" fill={GND_COL} fontSize={7.8} fontFamily="var(--font-mono)">MDIO + 上拉</text>
            <rect x={326} y={214} width={154} height={92} rx={7} fill={PANEL} stroke={SIG} strokeWidth={2} />
            <text x={403} y={244} textAnchor="middle" fill={SIG} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>U3 · LAN8720A</text>
            <text x={403} y={261} textAnchor="middle" fill={MUTED} fontSize={7.8} fontFamily="var(--font-mono)">复位锁存 Bootstrap</text>
            <text x={403} y={277} textAnchor="middle" fill={WARN} fontSize={7.6} fontFamily="var(--font-mono)">VDDCR→电容下地!</text>
            <line x1={372} y1={306} x2={372} y2={310} stroke={SIG} strokeWidth={1.5} />
            <ResV cx={372} cy={328} refDes="R_BIAS" labelLeft={true} color={WARN} />
            <Gnd x={372} y={350} />
            <line x1={436} y1={306} x2={436} y2={312} stroke={WIRE} strokeWidth={1.5} />
            <CapV cx={436} cy={328} refDes="C_CR" color={GND_COL} />
            <Gnd x={436} y={344} />
          </g>

          {/* Module D: 1:1 Magnetics + Center-Tap */}
          <g {...gProps('blk-mag')}>
            <ZoneBox show={showZones} x={522} y={26} w={228} h={338} label="D · 网络变压器 (1:1 + CMC)" color={PWR} active={isActive('blk-mag')} />
            <line x1={480} y1={236} x2={610} y2={236} stroke={PWR} strokeWidth={2} />
            <line x1={480} y1={264} x2={610} y2={264} stroke={SIG} strokeWidth={2} />
            <text x={552} y={226} textAnchor="middle" fill={PWR} fontSize={8} fontFamily="var(--font-mono)">TD± (100Ω)</text>
            <text x={552} y={280} textAnchor="middle" fill={SIG} fontSize={8} fontFamily="var(--font-mono)">RD± (100Ω)</text>
            <Vcc x={562} y={134} label="AVDD (电流型)" />
            <line x1={562} y1={134} x2={562} y2={150} stroke={PWR} strokeWidth={1.5} />
            <ResV cx={562} cy={172} refDes="49.9Ω×4" labelLeft={true} color={PWR} />
            <line x1={562} y1={194} x2={562} y2={236} stroke={PWR} strokeWidth={1.4} />
            <Dot x={562} y={236} color={PWR} />
            <rect x={610} y={120} width={126} height={176} rx={8} fill={PANEL} stroke={PWR} strokeWidth={2} />
            <text x={673} y={192} textAnchor="middle" fill={PWR} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>T1 · 1:1</text>
            <text x={673} y={210} textAnchor="middle" fill={MUTED} fontSize={8} fontFamily="var(--font-mono)">隔离变压器 + CMC</text>
            <text x={673} y={228} textAnchor="middle" fill={GND_COL} fontSize={7.6} fontFamily="var(--font-mono)">C_CT 去耦</text>
            <line x1={636} y1={296} x2={636} y2={330} stroke={GND_COL} strokeWidth={1.4} />
            <Gnd x={636} y={330} label="GND" />
          </g>

          {/* Module E: Bob Smith Termination + RJ45 + ESD */}
          <g {...gProps('blk-rj45')}>
            <ZoneBox show={showZones} x={762} y={26} w={202} h={338} label="E · Bob Smith & RJ45" color={GND_COL} active={isActive('blk-rj45')} />
            <line x1={736} y1={174} x2={870} y2={174} stroke={PWR} strokeWidth={2} />
            <line x1={736} y1={210} x2={870} y2={210} stroke={SIG} strokeWidth={2} />
            <rect x={870} y={136} width={78} height={114} rx={6} fill={ELEV} stroke={PWR} strokeWidth={2} />
            <text x={909} y={184} textAnchor="middle" fill={WIRE} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>J1</text>
            <text x={909} y={200} textAnchor="middle" fill={PWR} fontSize={8.2} fontFamily="var(--font-mono)">RJ45 网口</text>
            <text x={909} y={216} textAnchor="middle" fill={MUTED} fontSize={7.6} fontFamily="var(--font-mono)">D_ESD ≤3pF</text>
            <path d="M 736 258 L 814 258" fill="none" stroke={WARN} strokeWidth={1.5} />
            <ResV cx={814} cy={280} refDes="75Ω×4" labelLeft={true} color={WARN} />
            <CapV cx={814} cy={318} refDes="C_HV 2kV" color={WARN} />
            <Gnd x={814} y={334} label="CHASSIS" color={WARN} />
            <text x={896} y={286} textAnchor="middle" fill={MUTED} fontSize={7.6} fontFamily="var(--font-mono)">Bob Smith</text>
            <text x={896} y={300} textAnchor="middle" fill={WARN} fontSize={7.6} fontFamily="var(--font-mono)">共模泄放</text>
          </g>
        </svg>
      );

    /* =====================================================================
     * SYS-12: Offline Isolated AC-DC Flyback Power Supply
     * ===================================================================== */
    case 'comp-acdc-flyback-iso':
      return (
        <svg viewBox="0 0 980 390" role="img" aria-label="离线式 AC-DC 反激开关电源完整联合原理图">
          {/* Reinforced 4kVac Isolation Barrier */}
          <rect x={552} y={18} width={44} height={358} fill={WARN} fillOpacity={0.12} />
          <line x1={574} y1={16} x2={574} y2={378} stroke={WARN} strokeWidth={2.6} strokeDasharray="8 5" />
          <text x={574} y={13} textAnchor="middle" fill={WARN} fontSize={9.2} fontFamily="var(--font-mono)" fontWeight={700}>
            4kVac 强化绝缘带 (爬电≥6.4~8mm · 左侧热地致命高压！)
          </text>

          {/* Module A: AC Entry + EMI */}
          <g {...gProps('blk-emi')}>
            <ZoneBox show={showZones} x={10} y={26} w={206} h={210} label="A · AC 入口 & EMI 滤波" color={WARN} active={isActive('blk-emi')} />
            <text x={24} y={84} fill={WARN} fontSize={8.5} fontFamily="var(--font-mono)" fontWeight={700}>AC L</text>
            <text x={24} y={156} fill={WIRE} fontSize={8.5} fontFamily="var(--font-mono)" fontWeight={700}>AC N</text>
            <line x1={48} y1={80} x2={60} y2={80} stroke={WARN} strokeWidth={2.2} />
            <rect x={60} y={72} width={30} height={16} rx={3} fill={PANEL} stroke={WARN} strokeWidth={1.6} />
            <text x={75} y={66} textAnchor="middle" fill={WARN} fontSize={7.8} fontFamily="var(--font-mono)" fontWeight={700}>F1</text>
            <line x1={90} y1={80} x2={152} y2={80} stroke={WARN} strokeWidth={2.2} />
            <line x1={48} y1={152} x2={152} y2={152} stroke={WIRE} strokeWidth={2.2} />
            <Dot x={106} y={80} color={WARN} />
            <Dot x={106} y={152} color={WIRE} />
            <line x1={106} y1={80} x2={106} y2={98} stroke={WARN} strokeWidth={1.4} />
            <DiodeV cx={106} cy={116} kind="tvs" refDes="MOV1" labelLeft={true} color={WARN} />
            <line x1={106} y1={134} x2={106} y2={152} stroke={WARN} strokeWidth={1.4} />
            <Dot x={136} y={80} color={SIG} />
            <Dot x={136} y={152} color={WIRE} />
            <line x1={136} y1={80} x2={136} y2={100} stroke={SIG} strokeWidth={1.4} />
            <CapV cx={136} cy={116} refDes="CX1" color={SIG} />
            <line x1={136} y1={132} x2={136} y2={152} stroke={SIG} strokeWidth={1.4} />
            <rect x={152} y={68} width={54} height={96} rx={6} fill={PANEL} stroke={SIG} strokeWidth={1.8} />
            <text x={179} y={110} textAnchor="middle" fill={SIG} fontSize={8.5} fontFamily="var(--font-mono)" fontWeight={700}>L_CM</text>
            <text x={179} y={126} textAnchor="middle" fill={MUTED} fontSize={7.4} fontFamily="var(--font-mono)">+NTC1</text>
            <text x={110} y={196} textAnchor="middle" fill={MUTED} fontSize={7.5} fontFamily="var(--font-mono)">F1 在前 · CX1 配泄放</text>
          </g>

          {/* Module B: Rectifier Bridge + Bulk Cap */}
          <g {...gProps('blk-rect')}>
            <ZoneBox show={showZones} x={222} y={26} w={116} h={210} label="B · 整流 & 母线" color={PWR} active={isActive('blk-rect')} />
            <line x1={206} y1={80} x2={236} y2={80} stroke={WARN} strokeWidth={2} />
            <line x1={206} y1={152} x2={236} y2={152} stroke={WIRE} strokeWidth={2} />
            <rect x={236} y={70} width={48} height={92} rx={6} fill={ELEV} stroke={PWR} strokeWidth={1.8} />
            <text x={260} y={112} textAnchor="middle" fill={PWR} fontSize={9} fontFamily="var(--font-mono)" fontWeight={700}>DB1</text>
            <text x={260} y={128} textAnchor="middle" fill={MUTED} fontSize={7.5} fontFamily="var(--font-mono)">整流桥</text>
            <line x1={284} y1={80} x2={346} y2={80} stroke={WARN} strokeWidth={2.4} />
            <line x1={284} y1={152} x2={312} y2={152} stroke={GND_COL} strokeWidth={2} />
            <Dot x={312} y={152} color={GND_COL} />
            <Dot x={312} y={80} color={WARN} />
            <line x1={312} y1={80} x2={312} y2={100} stroke={WIRE} strokeWidth={1.6} />
            <CapV cx={312} cy={116} polarized={true} refDes="C_BLK" labelLeft={true} color={WARN} />
            <line x1={312} y1={132} x2={312} y2={188} stroke={GND_COL} strokeWidth={1.6} />
            <Gnd x={312} y={188} label="PGND" />
            <text x={312} y={66} textAnchor="middle" fill={WARN} fontSize={8} fontFamily="var(--font-mono)" fontWeight={700}>HV+</text>
          </g>

          {/* Module C: PWM Controller + High-Voltage MOS + RCD Clamp */}
          <g {...gProps('blk-pri')}>
            <ZoneBox show={showZones} x={344} y={26} w={164} h={210} label="C · PWM + MOS + RCD" color={WARN} active={isActive('blk-pri')} />
            <line x1={346} y1={80} x2={528} y2={80} stroke={WARN} strokeWidth={2.4} />
            <Dot x={410} y={80} color={WARN} />
            <rect x={368} y={96} width={86} height={34} rx={5} fill={PANEL} stroke={WARN} strokeWidth={1.6} />
            <text x={411} y={117} textAnchor="middle" fill={WARN} fontSize={8} fontFamily="var(--font-mono)" fontWeight={700}>RCD 漏感钳位</text>
            <line x1={410} y1={80} x2={410} y2={96} stroke={WARN} strokeWidth={1.5} />
            <line x1={454} y1={113} x2={474} y2={113} stroke={WARN} strokeWidth={1.5} />
            <Dot x={474} y={113} color={WARN} />
            <line x1={474} y1={113} x2={528} y2={113} stroke={WARN} strokeWidth={2.2} />
            <NmosSym cx={466} cy={156} refDes="Q1" part="650V" />
            <line x1={474} y1={113} x2={474} y2={130} stroke={WARN} strokeWidth={2.2} />
            <ResV cx={474} cy={204} refDes="R_CS" labelLeft={true} />
            <Gnd x={474} y={226} />
            <rect x={354} y={142} width={66} height={62} rx={6} fill={PANEL} stroke={SIG} strokeWidth={1.8} />
            <text x={387} y={168} textAnchor="middle" fill={SIG} fontSize={9} fontFamily="var(--font-mono)" fontWeight={700}>U1 PWM</text>
            <text x={387} y={184} textAnchor="middle" fill={MUTED} fontSize={7.4} fontFamily="var(--font-mono)">FB / CS / G</text>
            <line x1={420} y1={164} x2={440} y2={164} stroke={SIG} strokeWidth={1.6} />
          </g>

          {/* Module D: Flyback Transformer T1 + Aux + Y1 Cap */}
          <g {...gProps('blk-tx')}>
            <ZoneBox show={showZones} x={516} y={26} w={116} h={258} label="D · 反激 T1 & Y1" color={PWR} active={isActive('blk-tx')} />
            <rect x={528} y={62} width={92} height={146} rx={7} fill={PANEL} stroke={PWR} strokeWidth={2} />
            {/* Opposite polarity phase dots (Flyback signature!) */}
            <circle cx={542} cy={78} r={3.5} fill={WARN} />
            <circle cx={606} cy={132} r={3.5} fill={GND_COL} />
            <text x={574} y={108} textAnchor="middle" fill={PWR} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>T1 · 反激</text>
            <text x={574} y={124} textAnchor="middle" fill={MUTED} fontSize={7.5} fontFamily="var(--font-mono)">Np / Ns 同名反</text>
            <text x={574} y={148} textAnchor="middle" fill={SIG} fontSize={7.5} fontFamily="var(--font-mono)">Naux→U1.VCC</text>
            <text x={574} y={166} textAnchor="middle" fill={WARN} fontSize={7.2} fontFamily="var(--font-mono)">开气隙储能</text>
            <text x={574} y={184} textAnchor="middle" fill={GND_COL} fontSize={7.2} fontFamily="var(--font-mono)">TIW 三层绝缘</text>
            {/* Cross-isolation Y1 safety cap */}
            <CapH cx={574} cy={250} refDes="C_Y (Y1)" color={WARN} />
            <line x1={526} y1={250} x2={558} y2={250} stroke={GND_COL} strokeWidth={1.5} />
            <line x1={526} y1={250} x2={526} y2={260} stroke={GND_COL} strokeWidth={1.5} />
            <line x1={590} y1={250} x2={624} y2={250} stroke={GND_COL} strokeWidth={1.5} />
            <line x1={624} y1={250} x2={624} y2={260} stroke={GND_COL} strokeWidth={1.5} />
            <Gnd x={526} y={260} label="PGND" color={WARN} />
            <Gnd x={624} y={260} label="SGND" color={GND_COL} />
          </g>

          {/* Module E: Secondary Rectifier + pi Filter */}
          <g {...gProps('blk-sec')}>
            <ZoneBox show={showZones} x={642} y={26} w={324} h={178} label="E · 次级整流 & π 型滤波 (安全冷地)" color={GND_COL} active={isActive('blk-sec')} />
            <line x1={620} y1={86} x2={676} y2={86} stroke={GND_COL} strokeWidth={2.4} />
            <DiodeH cx={694} cy={86} kind="schottky" refDes="D_SEC" color={GND_COL} />
            <line x1={712} y1={86} x2={790} y2={86} stroke={GND_COL} strokeWidth={2.4} />
            <Dot x={752} y={86} color={GND_COL} />
            <line x1={752} y1={86} x2={752} y2={106} stroke={WIRE} strokeWidth={1.6} />
            <CapV cx={752} cy={122} polarized={true} refDes="C_O1" />
            <line x1={752} y1={138} x2={752} y2={162} stroke={GND_COL} strokeWidth={1.6} />
            <Gnd x={752} y={162} label="SGND" />
            <InductorH cx={816} cy={86} refDes="L_F" />
            <line x1={842} y1={86} x2={932} y2={86} stroke={GND_COL} strokeWidth={2.6} />
            <Dot x={878} y={86} color={GND_COL} />
            <line x1={878} y1={86} x2={878} y2={106} stroke={WIRE} strokeWidth={1.6} />
            <CapV cx={878} cy={122} refDes="C_O2" />
            <line x1={878} y1={138} x2={878} y2={162} stroke={GND_COL} strokeWidth={1.6} />
            <Gnd x={878} y={162} />
            <line x1={620} y1={138} x2={668} y2={138} stroke={GND_COL} strokeWidth={1.8} />
            <line x1={668} y1={138} x2={668} y2={162} stroke={GND_COL} strokeWidth={1.8} />
            <Gnd x={668} y={162} />
            <text x={922} y={74} textAnchor="middle" fill={GND_COL} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>V_OUT</text>
            <text x={922} y={102} textAnchor="middle" fill={MUTED} fontSize={7.6} fontFamily="var(--font-mono)">安全低压直流</text>
          </g>

          {/* Module F: TL431 + Optocoupler Isolated Feedback */}
          <g {...gProps('blk-fb')}>
            <ZoneBox show={showZones} x={410} y={294} w={556} h={78} label="F · TL431 + 光耦跨隔离负反馈闭环 (V_OUT↑ → FB↓ → 占空比↓)" color={SIG} active={isActive('blk-fb')} />
            <rect x={516} y={316} width={116} height={42} rx={6} fill={PANEL} stroke={SIG} strokeWidth={1.8} />
            <text x={574} y={335} textAnchor="middle" fill={SIG} fontSize={8.8} fontFamily="var(--font-mono)" fontWeight={700}>U3 · PC817 光耦</text>
            <text x={574} y={349} textAnchor="middle" fill={MUTED} fontSize={7.3} fontFamily="var(--font-mono)">宽距 ≥7.62mm + 并 1kΩ</text>
            <rect x={684} y={316} width={140} height={42} rx={6} fill={PANEL} stroke={GND_COL} strokeWidth={1.8} />
            <text x={754} y={335} textAnchor="middle" fill={GND_COL} fontSize={8.8} fontFamily="var(--font-mono)" fontWeight={700}>U2 · TL431 (2.5V)</text>
            <text x={754} y={349} textAnchor="middle" fill={MUTED} fontSize={7.3} fontFamily="var(--font-mono)">R_COMP / C_COMP 补偿</text>
            <line x1={632} y1={337} x2={684} y2={337} stroke={SIG} strokeWidth={1.6} />
            <rect x={852} y={318} width={98} height={38} rx={5} fill={ELEV} stroke={GND_COL} strokeWidth={1.5} />
            <text x={901} y={335} textAnchor="middle" fill={GND_COL} fontSize={8.2} fontFamily="var(--font-mono)" fontWeight={700}>R_TOP / R_BOT</text>
            <text x={901} y={348} textAnchor="middle" fill={MUTED} fontSize={7.2} fontFamily="var(--font-mono)">采样 V_OUT</text>
            <line x1={824} y1={337} x2={852} y2={337} stroke={GND_COL} strokeWidth={1.6} />
            {/* Feedback loop lines */}
            <Dot x={918} y={86} color={SIG} />
            <path d="M 918 86 L 950 86 L 950 282 L 901 282 L 901 318" fill="none" stroke={SIG} strokeWidth={1.5} strokeDasharray="4 3" />
            <path d="M 516 337 L 387 337 L 387 204" fill="none" stroke={SIG} strokeWidth={1.6} strokeDasharray="4 3" />
            <text x={454} y={330} textAnchor="middle" fill={SIG} fontSize={7.8} fontFamily="var(--font-mono)">→ U1.FB 闭环</text>
          </g>
        </svg>
      );
  }
};
