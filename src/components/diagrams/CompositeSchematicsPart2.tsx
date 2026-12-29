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
  hasPartFocus?: boolean;
  interactive?: boolean;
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
  hasPartFocus = false,
  interactive = false,
}) => {
  const hasFocus = activeBlockIds.length > 0 && !hasPartFocus;
  const isActive = (id: string) => !hasPartFocus && activeBlockIds.includes(id);
  const gProps = (id: string) => ({
    'data-subblock': id,
    style: {
      opacity: hasFocus ? (isActive(id) ? 1 : 0.22) : 1,
      transition: 'opacity 180ms ease',
      cursor: interactive ? 'pointer' : 'default',
    } as React.CSSProperties,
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
            <g data-schematic-part="U2">
              <rect x={136} y={80} width={86} height={52} rx={6} fill={PANEL} stroke={SIG} strokeWidth={1.8} />
              <text x={179} y={102} textAnchor="middle" fill={SIG} fontSize={9} fontFamily="var(--font-mono)" fontWeight={700}>U2 · 施密特</text>
              <text x={179} y={117} textAnchor="middle" fill={MUTED} fontSize={7.8} fontFamily="var(--font-mono)">74LVC1G14</text>
            </g>
            <line x1={222} y1={106} x2={304} y2={106} stroke={SIG} strokeWidth={1.8} />
            <Vcc x={256} y={54} label="+3V3" />
            <line x1={256} y1={54} x2={256} y2={58} stroke={GND_COL} strokeWidth={1.5} />
            <ResV cx={256} cy={80} refDes="R2" val="10k" labelLeft={true} />
            <line x1={256} y1={102} x2={256} y2={106} stroke={SIG} strokeWidth={1.5} />
            <Dot x={256} y={106} color={SIG} />
            <Dot x={286} y={106} color={SIG} />
            <line x1={286} y1={106} x2={286} y2={120} stroke={WIRE} strokeWidth={1.4} />
            <CapV cx={286} cy={136} refDes="C2" val="10n" labelLeft={true} />
            <line x1={286} y1={152} x2={286} y2={162} stroke={GND_COL} strokeWidth={1.4} />
            <Gnd x={286} y={162} />
            <g data-schematic-part="U1">
              <rect x={304} y={66} width={126} height={82} rx={7} fill={PANEL} stroke={SIG} strokeWidth={2} />
              <text x={367} y={96} textAnchor="middle" fill={SIG} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>U1 · PC814</text>
              <text x={367} y={112} textAnchor="middle" fill={MUTED} fontSize={8} fontFamily="var(--font-mono)">双向反并 LED 光耦</text>
              <text x={367} y={128} textAnchor="middle" fill={GND_COL} fontSize={7.8} fontFamily="var(--font-mono)">兼容 NPN / PNP</text>
            </g>
            <line x1={332} y1={148} x2={332} y2={162} stroke={GND_COL} strokeWidth={1.5} />
            <Gnd x={332} y={162} label="GND" />
          </g>

          {/* Module A: 24V Bidirectional DI Input (Right) */}
          <g {...gProps('blk-di-in')}>
            <ZoneBox show={showZones} x={456} y={26} w={508} h={160} label="A · 24V 双向输入限流、滤波与浪涌防护 (信号 ← 右进)" color={PWR} active={isActive('blk-di-in')} />
            <line x1={430} y1={88} x2={548} y2={88} stroke={PWR} strokeWidth={2} />
            <ResH cx={570} cy={88} refDes="R1" val="4.7k/0.5W" color={PWR} />
            <line x1={592} y1={88} x2={862} y2={88} stroke={PWR} strokeWidth={2} />
            <line x1={430} y1={132} x2={862} y2={132} stroke={WIRE} strokeWidth={2} />
            <Dot x={488} y={88} color={PWR} />
            <Dot x={488} y={132} color={WIRE} />
            <line x1={488} y1={88} x2={488} y2={94} stroke={WIRE} strokeWidth={1.5} />
            <CapV cx={488} cy={110} refDes="C1" val="100n/100V" color={GND_COL} />
            <line x1={488} y1={126} x2={488} y2={132} stroke={WIRE} strokeWidth={1.5} />
            <Dot x={766} y={88} color={WARN} />
            <Dot x={766} y={132} color={WARN} />
            <line x1={766} y1={88} x2={766} y2={92} stroke={WARN} strokeWidth={1.6} />
            <DiodeV cx={766} cy={110} kind="tvs" refDes="D1" val="SMBJ33CA" color={WARN} />
            <line x1={766} y1={128} x2={766} y2={132} stroke={WARN} strokeWidth={1.6} />
            <g data-schematic-part="J1">
              <rect x={862} y={64} width={82} height={92} rx={6} fill={ELEV} stroke={PWR} strokeWidth={2} />
              <text x={903} y={96} textAnchor="middle" fill={WIRE} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>J1 · DI</text>
              <text x={903} y={114} textAnchor="middle" fill={PWR} fontSize={8.2} fontFamily="var(--font-mono)">DI / COM</text>
              <text x={903} y={130} textAnchor="middle" fill={MUTED} fontSize={7.8} fontFamily="var(--font-mono)">|ΔV| = 24V</text>
            </g>
          </g>

          {/* Module C: Isolated DO Driver + Low-Side NMOS */}
          <g {...gProps('blk-do-drv')}>
            <ZoneBox show={showZones} x={14} y={198} w={576} h={168} label="C · 隔离驱动与防误吸合低边开关 (指令 → 右出)" color={GND_COL} active={isActive('blk-do-drv')} />
            <rect x={28} y={248} width={76} height={60} rx={6} fill={ELEV} stroke={SIG} strokeWidth={1.8} />
            <text x={66} y={274} textAnchor="middle" fill={SIG} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>MCU</text>
            <text x={66} y={290} textAnchor="middle" fill={GND_COL} fontSize={8} fontFamily="var(--font-mono)">DO_OUT</text>
            <line x1={104} y1={278} x2={166} y2={278} stroke={SIG} strokeWidth={1.8} />
            <ResH cx={188} cy={278} refDes="R_LED" val="330Ω" />
            <line x1={210} y1={278} x2={304} y2={278} stroke={SIG} strokeWidth={1.8} />
            <g data-schematic-part="U3">
              <rect x={304} y={238} width={126} height={78} rx={7} fill={PANEL} stroke={GND_COL} strokeWidth={2} />
              <text x={367} y={266} textAnchor="middle" fill={GND_COL} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>U3 · 隔离驱动</text>
              <text x={367} y={282} textAnchor="middle" fill={MUTED} fontSize={8} fontFamily="var(--font-mono)">晶体管光耦</text>
              <text className="svg-part-val" x={367} y={297} textAnchor="middle" fill={GND_COL} fontSize={7.2} fontFamily="var(--font-mono)">PC817</text>
            </g>
            <line x1={332} y1={316} x2={332} y2={336} stroke={GND_COL} strokeWidth={1.5} />
            <Gnd x={332} y={336} label="GND" />
            <Vcc x={402} y={224} label="+12V_DRV" />
            <line x1={402} y1={224} x2={402} y2={238} stroke={PWR} strokeWidth={1.5} />
            <line x1={430} y1={296} x2={446} y2={296} stroke={SIG} strokeWidth={1.8} />
            <ResH cx={468} cy={296} refDes="R3" val="100Ω" />
            <path d="M 490 296 H 514 V 294 H 520" fill="none" stroke={SIG} strokeWidth={1.8} />
            <Dot x={506} y={296} color={SIG} />
            <ResV cx={506} cy={318} refDes="R4" val="20k" labelLeft={true} />
            <Gnd x={506} y={340} label="FLD_GND" />
            <NmosSym cx={546} cy={288} refDes="Q1" part="BSS123" labelPos="top-left" />
            <line x1={554} y1={314} x2={554} y2={342} stroke={GND_COL} strokeWidth={1.8} />
            <Gnd x={554} y={342} label="FLD_GND" />
          </g>

          {/* Module D: Relay Coil + Fast-Decay Zener Clamp */}
          <g {...gProps('blk-do-relay')}>
            <ZoneBox show={showZones} x={598} y={198} w={172} h={168} label="D · 线圈快断续流钳位" color={WARN} active={isActive('blk-do-relay')} labelPos="bottom-left" />
            <Vcc x={644} y={224} label="+24V_FLD" />
            <line x1={644} y1={224} x2={644} y2={244} stroke={PWR} strokeWidth={2} />
            <Dot x={644} y={232} color={PWR} />
            <line x1={644} y1={232} x2={722} y2={232} stroke={WARN} strokeWidth={1.6} />
            <g data-schematic-part="K1">
              <rect x={622} y={244} width={44} height={58} rx={5} fill={PANEL} stroke={WARN} strokeWidth={2} />
              <text x={644} y={266} textAnchor="middle" fill={WIRE} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>K1</text>
              <text x={644} y={280} textAnchor="middle" fill={MUTED} fontSize={7.8} fontFamily="var(--font-mono)">线圈</text>
              <text className="svg-part-val" x={644} y={293} textAnchor="middle" fill={WARN} fontSize={6.8} fontFamily="var(--font-mono)">DC24V</text>
            </g>
            <line x1={644} y1={302} x2={644} y2={316} stroke={PWR} strokeWidth={2} />
            <Dot x={644} y={316} color={WARN} />
            <path d="M 554 262 L 554 248 L 606 248 L 606 316 L 722 316" fill="none" stroke={PWR} strokeWidth={2} />
            <line x1={722} y1={232} x2={722} y2={236} stroke={WARN} strokeWidth={1.6} />
            <DiodeV cx={722} cy={254} kind="zener" up={false} refDes="D4" val="24V" color={WARN} />
            <line x1={722} y1={272} x2={722} y2={276} stroke={WARN} strokeWidth={1.6} />
            <DiodeV cx={722} cy={294} kind="standard" up={true} refDes="D3" val="1N4148W" color={WARN} />
            <line x1={722} y1={312} x2={722} y2={316} stroke={WARN} strokeWidth={1.6} />
            <text x={684} y={334} textAnchor="middle" fill={WARN} fontSize={8} fontFamily="var(--font-mono)">反向串联加速释放</text>
          </g>

          {/* Module E: Contact RC Snubber + Fuse + J2 */}
          <g {...gProps('blk-do-snub')}>
            <ZoneBox show={showZones} x={778} y={198} w={186} h={168} label="E · 触点 RC 灭弧 & 端口" color={PWR} active={isActive('blk-do-snub')} />
            <line x1={794} y1={252} x2={826} y2={252} stroke={PWR} strokeWidth={2.2} />
            <line x1={826} y1={252} x2={858} y2={236} stroke={PWR} strokeWidth={2.2} />
            <line x1={862} y1={252} x2={870} y2={252} stroke={PWR} strokeWidth={2.2} />
            <g data-schematic-part="F1">
              <rect x={870} y={246} width={22} height={12} rx={2} fill={PANEL} stroke={WARN} strokeWidth={1.4} />
              <text x={881} y={241} textAnchor="middle" fill={WARN} fontSize={7.5} fontFamily="var(--font-mono)" fontWeight={700}>F1</text>
              <text className="svg-part-val" x={881} y={231} textAnchor="middle" fill={WARN} fontSize={6.6} fontFamily="var(--font-mono)">3A</text>
            </g>
            <line x1={892} y1={252} x2={910} y2={252} stroke={PWR} strokeWidth={2.2} />
            <Dot x={808} y={252} color={PWR} />
            <Dot x={900} y={252} color={PWR} />
            <path d="M 808 252 L 808 292 L 814 292" fill="none" stroke={SIG} strokeWidth={1.5} />
            <ResH cx={836} cy={292} refDes="R_SN" val="100Ω" labelBelow={false} color={SIG} />
            <line x1={858} y1={292} x2={862} y2={292} stroke={SIG} strokeWidth={1.5} />
            <CapH cx={878} cy={292} refDes="C_SN" val="0.1µF" color={GND_COL} />
            <path d="M 894 292 L 900 292 L 900 252" fill="none" stroke={SIG} strokeWidth={1.5} />
            <text x={844} y={338} textAnchor="middle" fill={MUTED} fontSize={7.8} fontFamily="var(--font-mono)">F1 + RC (X2) 灭弧</text>
            <g data-schematic-part="J2">
              <rect x={910} y={230} width={44} height={96} rx={6} fill={ELEV} stroke={PWR} strokeWidth={2} />
              <text x={932} y={274} textAnchor="middle" fill={WIRE} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>J2</text>
              <text x={932} y={290} textAnchor="middle" fill={PWR} fontSize={8} fontFamily="var(--font-mono)">DO 触点</text>
            </g>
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
            <ZoneBox show={showZones} x={14} y={20} w={422} h={176} label="A · 双路 12V 冗余 OR-ing" color={PWR} active={isActive('blk-oring')} />
            <rect x={28} y={54} width={68} height={38} rx={5} fill={ELEV} stroke={PWR} strokeWidth={1.8} />
            <text x={62} y={77} textAnchor="middle" fill={PWR} fontSize={9} fontFamily="var(--font-mono)" fontWeight={700}>PSU_A</text>
            <rect x={28} y={130} width={68} height={38} rx={5} fill={ELEV} stroke={SIG} strokeWidth={1.8} />
            <text x={62} y={153} textAnchor="middle" fill={SIG} fontSize={9} fontFamily="var(--font-mono)" fontWeight={700}>PSU_B</text>
            <line x1={96} y1={73} x2={156} y2={73} stroke={PWR} strokeWidth={2.4} />
            <g data-schematic-part="U1 / Q1">
              <rect x={156} y={56} width={108} height={34} rx={5} fill={PANEL} stroke={PWR} strokeWidth={1.8} />
              <text x={210} y={71} textAnchor="middle" fill={PWR} fontSize={8.5} fontFamily="var(--font-mono)" fontWeight={700}>U1+Q1 (S→D)</text>
              <text className="svg-part-val" x={210} y={83} textAnchor="middle" fill={MUTED} fontSize={6.8} fontFamily="var(--font-mono)">LM74700 + 40V MOS</text>
            </g>
            <line x1={264} y1={73} x2={364} y2={73} stroke={PWR} strokeWidth={2.4} />
            <line x1={96} y1={149} x2={156} y2={149} stroke={SIG} strokeWidth={2.4} />
            <g data-schematic-part="U2 / Q2">
              <rect x={156} y={132} width={108} height={34} rx={5} fill={PANEL} stroke={SIG} strokeWidth={1.8} />
              <text x={210} y={147} textAnchor="middle" fill={SIG} fontSize={8.5} fontFamily="var(--font-mono)" fontWeight={700}>U2+Q2 (S→D)</text>
              <text className="svg-part-val" x={210} y={159} textAnchor="middle" fill={MUTED} fontSize={6.8} fontFamily="var(--font-mono)">LM74700 + 40V MOS</text>
            </g>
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
            <DiodeV cx={498} cy={138} kind="zener" up={true} refDes="TVS" val="SMBJ13A" labelLeft={true} color={WARN} />
            <line x1={498} y1={156} x2={498} y2={166} stroke={GND_COL} strokeWidth={1.5} />
            <Gnd x={498} y={166} />
            <g data-schematic-part="U3">
              <rect x={590} y={58} width={160} height={88} rx={7} fill={PANEL} stroke={WARN} strokeWidth={2} />
              <text x={670} y={84} textAnchor="middle" fill={WARN} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>U3 · eFuse</text>
              <text x={670} y={100} textAnchor="middle" fill={MUTED} fontSize={8.2} fontFamily="var(--font-mono)">TPS259824LNRGE</text>
              <text data-schematic-part="R_ILIM / C_DVDT" x={670} y={118} textAnchor="middle" fill={GND_COL} fontSize={7.8} fontFamily="var(--font-mono)">
                R_ILIM / C_DVDT / PG
              </text>
              <text className="svg-part-val" x={670} y={133} textAnchor="middle" fill={GND_COL} fontSize={7} fontFamily="var(--font-mono)">
                301Ω(≈5A) · 10nF
              </text>
            </g>
            <line x1={750} y1={108} x2={934} y2={108} stroke={GND_COL} strokeWidth={2.8} />
            <Dot x={796} y={108} color={WARN} />
            <line x1={796} y1={108} x2={796} y2={120} stroke={WARN} strokeWidth={1.5} />
            <DiodeV cx={796} cy={138} kind="schottky" up={true} refDes="D_FW" val="SS34" color={WARN} />
            <line x1={796} y1={156} x2={796} y2={166} stroke={GND_COL} strokeWidth={1.5} />
            <Gnd x={796} y={166} />
            <Dot x={868} y={108} color={GND_COL} />
            <line x1={868} y1={108} x2={868} y2={122} stroke={WIRE} strokeWidth={1.5} />
            <CapV cx={868} cy={138} polarized={true} refDes="C_OUT" val="220µF/25V" />
            <line x1={868} y1={154} x2={868} y2={166} stroke={GND_COL} strokeWidth={1.5} />
            <Gnd x={868} y={166} />
            <text x={916} y={96} textAnchor="middle" fill={GND_COL} fontSize={9.2} fontFamily="var(--font-mono)" fontWeight={700}>V_BUS_SAFE</text>
          </g>

          {/* Sense tap from V_BUS_SAFE down to Window Comparator */}
          <Dot x={930} y={108} color={SIG} />
          <path d="M 930 108 L 930 202 L 62 202 L 62 228" fill="none" stroke={SIG} strokeWidth={1.5} strokeDasharray="5 3" />

          {/* Module C: OV/UV Window Comparator */}
          <g {...gProps('blk-win')}>
            <ZoneBox show={showZones} x={14} y={210} w={322} h={154} label="C · 窗口比较器 · V_REF = 2.500V" color={SIG} active={isActive('blk-win')} />
            <ResV cx={62} cy={250} refDes="R1" val="76.8k" labelLeft={true} />
            <ResV cx={62} cy={292} refDes="R2" val="4.22k" labelLeft={true} />
            <ResV cx={62} cy={334} refDes="R3" val="19.1k" labelLeft={true} />
            <Gnd x={62} y={356} />
            <Dot x={62} y={271} color={SIG} />
            <text x={68} y={265} fill={SIG} fontSize={8} fontFamily="var(--font-mono)">V_H</text>
            <Dot x={62} y={313} color={WARN} />
            <text x={68} y={325} fill={WARN} fontSize={8} fontFamily="var(--font-mono)">V_L</text>
            <g data-schematic-part="U4A">
              <rect x={122} y={294} width={118} height={38} rx={5} fill={PANEL} stroke={WARN} strokeWidth={1.6} />
              <text x={181} y={311} textAnchor="middle" fill={WARN} fontSize={8.5} fontFamily="var(--font-mono)" fontWeight={700}>U4A · OV 比较器</text>
              <text className="svg-part-val" x={181} y={323} textAnchor="middle" fill={MUTED} fontSize={7.2} fontFamily="var(--font-mono)">V_L(−) &gt; V_REF(+) 时拉低</text>
            </g>
            <g data-schematic-part="U4B">
              <rect x={122} y={244} width={118} height={38} rx={5} fill={PANEL} stroke={SIG} strokeWidth={1.6} />
              <text x={181} y={261} textAnchor="middle" fill={SIG} fontSize={8.5} fontFamily="var(--font-mono)" fontWeight={700}>U4B · UV 比较器</text>
              <text className="svg-part-val" x={181} y={273} textAnchor="middle" fill={MUTED} fontSize={7.2} fontFamily="var(--font-mono)">V_H(+) &lt; V_REF(−) 时拉低</text>
            </g>
            {/* V_H (upper tap) -> U4B (UV); V_L (lower tap) -> U4A (OV) so V_H > V_REF > V_L */}
            <path d="M 62 271 H 96 V 263 H 122" fill="none" stroke={SIG} strokeWidth={1.4} />
            <path d="M 62 313 H 122" fill="none" stroke={WARN} strokeWidth={1.4} />
            <path d="M 240 263 L 264 263 L 264 313 L 240 313" fill="none" stroke={GND_COL} strokeWidth={1.8} />
            <Dot x={264} y={288} color={GND_COL} />
            <line x1={264} y1={288} x2={364} y2={288} stroke={GND_COL} strokeWidth={1.8} />
            <Dot x={314} y={288} color={GND_COL} />
            <Vcc x={314} y={240} label="V_PU" />
            <ResV cx={314} cy={262} refDes="R_PU" val="10k" labelLeft={true} color={GND_COL} />
            <line x1={314} y1={284} x2={314} y2={288} stroke={GND_COL} strokeWidth={1.5} />
            <text x={320} y={282} fill={GND_COL} fontSize={8} fontFamily="var(--font-mono)">POK</text>
          </g>

          {/* Module D: Multi-Rail Sequencing & Discharge */}
          <g {...gProps('blk-seq3')}>
            <ZoneBox show={showZones} x={348} y={210} w={292} h={154} label="D · 多轨时序与掉电主动泄放" color={GND_COL} active={isActive('blk-seq3')} />
            <g data-schematic-part="U5">
              <rect x={364} y={248} width={128} height={74} rx={6} fill={PANEL} stroke={GND_COL} strokeWidth={1.8} />
              <text x={428} y={274} textAnchor="middle" fill={GND_COL} fontSize={9.2} fontFamily="var(--font-mono)" fontWeight={700}>U5 · 时序联锁</text>
              <text x={428} y={291} textAnchor="middle" fill={MUTED} fontSize={7.8} fontFamily="var(--font-mono)">EN1 → EN2 → EN3</text>
              <text x={428} y={307} textAnchor="middle" fill={WARN} fontSize={7.6} fontFamily="var(--font-mono)">R_DLY / C_DLY</text>
            </g>
            <g data-schematic-part="Q3 / R_DIS">
              <rect x={516} y={258} width={108} height={54} rx={6} fill={ELEV} stroke={WARN} strokeWidth={1.6} />
              <text x={570} y={279} textAnchor="middle" fill={WARN} fontSize={8.5} fontFamily="var(--font-mono)" fontWeight={700}>Q3 + R_DIS</text>
              <text x={570} y={294} textAnchor="middle" fill={MUTED} fontSize={7.6} fontFamily="var(--font-mono)">掉电快抽残压</text>
              <text className="svg-part-val" x={570} y={306} textAnchor="middle" fill={WARN} fontSize={6.8} fontFamily="var(--font-mono)">2N7002 + 47Ω</text>
            </g>
            <line x1={492} y1={285} x2={516} y2={285} stroke={WARN} strokeWidth={1.6} />
            <line x1={570} y1={312} x2={570} y2={342} stroke={GND_COL} strokeWidth={1.5} />
            <Gnd x={570} y={342} />
          </g>

          {/* Module E: External Hardware Watchdog */}
          <g {...gProps('blk-wdt')}>
            <ZoneBox show={showZones} x={652} y={210} w={312} h={154} label="E · 独立外部硬件看门狗 (调试可跳线断开)" color={PWR} active={isActive('blk-wdt')} />
            <g data-schematic-part="U6">
              <rect x={672} y={250} width={128} height={74} rx={6} fill={PANEL} stroke={PWR} strokeWidth={1.8} />
              <text x={736} y={276} textAnchor="middle" fill={PWR} fontSize={9.2} fontFamily="var(--font-mono)" fontWeight={700}>U6 · TPS3823</text>
              <text x={736} y={293} textAnchor="middle" fill={MUTED} fontSize={7.8} fontFamily="var(--font-mono)">WDI 喂狗超时监控</text>
              <text x={736} y={309} textAnchor="middle" fill={GND_COL} fontSize={7.6} fontFamily="var(--font-mono)">WDT_RST# (线与用3828)</text>
            </g>
            <line x1={800} y1={286} x2={834} y2={286} stroke={WARN} strokeWidth={1.8} />
            <g data-schematic-part="JP_WDT">
              <rect x={834} y={270} width={52} height={32} rx={4} fill={ELEV} stroke={WARN} strokeWidth={1.6} />
              <text x={860} y={290} textAnchor="middle" fill={WARN} fontSize={8} fontFamily="var(--font-mono)" fontWeight={700}>JP_WDT</text>
            </g>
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
        <svg viewBox="0 0 980 476" role="img" aria-label="精密恒流电子负载、独立回读与开集电极过温钳位原理图">
          {/* Module A: External reference and gain-1 DAC */}
          <g {...gProps('blk-set')}>
            <ZoneBox show={showZones} x={14} y={24} w={254} h={194} label="A · 精密基准与 DAC 设定衰减" color={SIG} active={isActive('blk-set')} />
            <g data-schematic-part="U1">
              <rect x={28} y={51} width={104} height={32} rx={4} fill={PANEL} stroke={SIG} strokeWidth={1.6} />
              <text x={80} y={64} textAnchor="middle" fill={SIG} fontSize={10} fontWeight={700}>U1 · 2.5V 基准</text>
              <text className="svg-part-val" x={80} y={76} textAnchor="middle" fill={WIRE} fontSize={9}>REF3025 · +5V</text>
            </g>
            <line x1={80} y1={83} x2={80} y2={102} stroke={SIG} strokeWidth={1.8} />
            <text x={88} y={96} fill={SIG} fontSize={9}>VREF</text>
            <g data-schematic-part="U2">
              <rect x={28} y={102} width={104} height={46} rx={4} fill={PANEL} stroke={SIG} strokeWidth={1.6} />
              <text x={80} y={119} textAnchor="middle" fill={SIG} fontSize={10} fontWeight={700}>U2 · SPI DAC ×1</text>
              <text className="svg-part-val" x={80} y={136} textAnchor="middle" fill={WIRE} fontSize={9}>MCP4921 · +5V</text>
            </g>
            <text className="svg-part-val" x={28} y={178} fill={SIG} fontSize={10}>满码 V_SET ≈ 0.248V</text>

            <line x1={132} y1={124} x2={156} y2={124} stroke={SIG} strokeWidth={1.8} />
            <ResH cx={178} cy={124} refDes="R1" val="90.9k" />
            <line x1={200} y1={124} x2={346} y2={124} stroke={SIG} strokeWidth={1.8} />
            <Dot x={218} y={124} color={SIG} />
            <ResV cx={218} cy={146} refDes="R2" val="10k" labelLeft={true} />
            <line x1={218} y1={168} x2={218} y2={188} stroke={GND_COL} strokeWidth={1.5} />
            <Gnd x={218} y={188} />
            <Dot x={248} y={124} color={SIG} />
            <line x1={248} y1={124} x2={248} y2={140} stroke={WIRE} strokeWidth={1.4} />
            <CapV cx={248} cy={156} refDes="C1" val="100n" />
            <line x1={248} y1={172} x2={248} y2={188} stroke={GND_COL} strokeWidth={1.4} />
            <Gnd x={248} y={188} />
            <text x={294} y={114} textAnchor="middle" fill={SIG} fontSize={8.5} fontFamily="var(--font-mono)" fontWeight={700}>V_SET</text>
          </g>

          {/* Module B: Error Op-Amp + Dual-Feedback Compensation */}
          <g {...gProps('blk-loop')}>
            <ZoneBox show={showZones} x={278} y={24} w={316} h={194} label="B · 误差运放 & 双反馈容性补偿 (防自激)" color={GND_COL} active={isActive('blk-loop')} />
            <OpAmpSym x={346} cy={140} plusOnTop={true} label="U3" />
            <text className="svg-part-val" x={394} y={166} fill={MUTED} fontSize={9}>OPA188 · +12V</text>
            <line x1={408} y1={140} x2={466} y2={140} stroke={SIG} strokeWidth={2} />
            <Dot x={442} y={140} color={GND_COL} />
            <ResH cx={488} cy={140} refDes="R_ISO" val="100Ω" color={WARN} />
            <line x1={510} y1={140} x2={692} y2={140} stroke={SIG} strokeWidth={2} />
            {/* Local HF compensation capacitor C_F */}
            <path d="M 442 140 L 442 78 L 404 78" fill="none" stroke={GND_COL} strokeWidth={1.6} />
            <CapH cx={388} cy={78} refDes="C_F" val="2.2nF C0G" color={GND_COL} />
            <path d="M 372 78 H 322 V 119 a 5 5 0 0 1 0 10 V 156 H 346" fill="none" stroke={GND_COL} strokeWidth={1.6} />
            <Dot x={322} y={156} color={GND_COL} />
            {/* Outer DC feedback isolation resistor R_FB */}
            <path d="M 322 156 L 322 194 L 406 194" fill="none" stroke={SIG} strokeWidth={1.6} />
            <ResH cx={428} cy={194} refDes="R_FB" val="10k" labelBelow={false} color={WARN} />
            <line x1={450} y1={194} x2={590} y2={194} stroke={SIG} strokeWidth={1.6} />
          </g>

          {/* Module C: Linear Power MOSFET + DUT Port */}
          <g {...gProps('blk-pass')}>
            <ZoneBox show={showZones} x={604} y={24} w={360} h={194} label="C · 线性功率 MOSFET (查 DC SOA) & 端口" color={PWR} active={isActive('blk-pass')} />
            <Dot x={650} y={140} color={SIG} />
            <ResV cx={650} cy={162} refDes="R_GS" val="100k" labelLeft={true} />
            <path d="M650 184 V194 H726" fill="none" stroke={WIRE} strokeWidth={1.5} />
            <Dot x={726} y={194} />
            <NmosSym cx={718} cy={132} refDes="Q1" part="线性 L2" />
            <path d="M726 106 V78 H814" fill="none" stroke={PWR} strokeWidth={2.4} />
            <g data-schematic-part="F1">
              <rect x={814} y={70} width={34} height={16} rx={3} fill={PANEL} stroke={WARN} strokeWidth={1.6} />
              <text x={831} y={64} textAnchor="middle" fill={WIRE} fontSize={9} fontWeight={700}>F1</text>
              <text className="svg-part-val" x={831} y={98} textAnchor="middle" fill={WARN} fontSize={9}>5A/60V</text>
            </g>
            <line x1={848} y1={78} x2={874} y2={78} stroke={PWR} strokeWidth={2.4} />
            <Dot x={790} y={78} color={WARN} />
            <line x1={790} y1={78} x2={790} y2={112} stroke={WARN} strokeWidth={1.5} />
            <DiodeV cx={790} cy={130} kind="zener" refDes="D1" val="TVS 36V" color={WARN} />
            <line x1={790} y1={148} x2={790} y2={170} stroke={GND_COL} strokeWidth={1.5} />
            <Gnd x={790} y={170} label="PGND" />
            <g data-schematic-part="J_DUT">
              <rect x={874} y={56} width={76} height={94} rx={6} fill={ELEV} stroke={PWR} strokeWidth={2} />
              <text x={882} y={82} fill={PWR} fontSize={12}>+</text>
              <text x={912} y={105} textAnchor="middle" fill={WIRE} fontSize={10} fontWeight={700}>J_DUT</text>
              <text x={882} y={134} fill={GND_COL} fontSize={12}>−</text>
            </g>
            <path d="M874 130 H862 V170" fill="none" stroke={GND_COL} strokeWidth={1.8} />
            <Gnd x={862} y={170} label="PGND" />
            <line x1={726} y1={158} x2={726} y2={292} stroke={WIRE} strokeWidth={2.4} />
          </g>


          {/* Module D: Separate Kelvin taps for current feedback and readback */}
          <g {...gProps('blk-kelvin')}>
            <ZoneBox show={showZones} x={604} y={238} w={360} h={222} label="D · 四线 Kelvin 采样与 3.3V 回读" color={WARN} active={isActive('blk-kelvin')} />
            <path d="M726 292 H590 V194" fill="none" stroke={SIG} strokeWidth={1.6} />
            <text x={620} y={284} fill={SIG} fontSize={10}>V_SENSE</text>
            <Dot x={726} y={292} color={WARN} />
            <ResV cx={726} cy={314} refDes="R_SENSE" val="100mΩ" labelLeft={true} color={WARN} />
            <Dot x={726} y={336} color={WARN} />
            <line x1={726} y1={336} x2={726} y2={354} stroke={GND_COL} strokeWidth={2} />
            <Gnd x={726} y={354} label="PGND" />
            <text x={617} y={347} fill={GND_COL} fontSize={9}>设定地取低端</text>
            <g data-schematic-part="U4">
              <rect x={776} y={275} width={170} height={78} rx={6} fill={PANEL} stroke={SIG} strokeWidth={1.6} />
              <text x={784} y={296} fill={SIG} fontSize={10}>IN+</text>
              <text x={784} y={340} fill={SIG} fontSize={10}>IN−</text>
              <text x={872} y={296} textAnchor="middle" fill={SIG} fontSize={10} fontWeight={700}>U4 · +3.3V</text>
              <text className="svg-part-val" x={872} y={317} textAnchor="middle" fill={WIRE} fontSize={10}>INA180A1 ×20</text>
              <text x={872} y={338} textAnchor="middle" fill={SIG} fontSize={10}>OUT → 3.3V ADC</text>
            </g>
            <path d="M726 292 H776 M726 336 H776" fill="none" stroke={GND_COL} strokeWidth={1.5} />
            <text className="svg-part-val" x={617} y={411} fill={SIG} fontSize={10}>0.10A → 10mV → 0.20V</text>
            <text className="svg-part-val" x={617} y={430} fill={WARN} fontSize={10}>2.48A 理想需 4.96V，U4 会先饱和</text>
            <text x={617} y={447} fill={WIRE} fontSize={9.5}>回读削顶不会限制 Q1 电流</text>
          </g>

          {/* Module E: LM393 sinks in the cool state. R_H feeds back the loaded output. */}
          <g {...gProps('blk-otp')}>
            <ZoneBox show={showZones} x={14} y={238} w={560} h={222} label="E · NTC 过温钳位（未画待机联锁）" color={WARN} active={isActive('blk-otp')} />
            <Vcc x={80} y={280} label="+5V" />
            <ResV cx={80} cy={302} refDes="R3" val="10k" labelLeft />
            <Dot x={80} y={324} color={WARN} />
            <ResV cx={80} cy={346} refDes="RT1" val="10k NTC" labelLeft color={WARN} />
            <Gnd x={80} y={368} />
            <line x1={80} y1={324} x2={258} y2={324} stroke={WARN} strokeWidth={1.6} />
            <text x={101} y={314} fill={WARN} fontSize={10}>V_NTC · 升温时下降</text>
            <Vcc x={124} y={357} label="+5V" />
            <line x1={124} y1={357} x2={144} y2={357} stroke={SIG} strokeWidth={1.5} />
            <ResH cx={166} cy={357} refDes="R_TOP" val="82k" />
            <line x1={188} y1={357} x2={258} y2={357} stroke={SIG} strokeWidth={1.6} />
            <Dot x={205} y={357} color={SIG} />
            <ResV cx={205} cy={379} refDes="R_BOT" val="10k" labelLeft />
            <Gnd x={205} y={401} />
            <text x={213} y={347} fill={SIG} fontSize={10}>V_TH</text>
            <g data-schematic-part="U5">
              <rect x={258} y={302} width={106} height={77} rx={6} fill={PANEL} stroke={WARN} strokeWidth={1.7} />
              <text x={266} y={328} fill={WARN} fontSize={14}>−</text>
              <text x={266} y={361} fill={SIG} fontSize={14}>+</text>
              <text x={313} y={322} textAnchor="middle" fill={WIRE} fontSize={10} fontWeight={700}>U5 · LM393</text>
              <text x={357} y={344} textAnchor="end" fill={WARN} fontSize={10}>开集电极</text>
              <text x={313} y={367} textAnchor="middle" fill={MUTED} fontSize={9}>比较器</text>
              <Vcc x={311} y={302} label="+12V" />
              <Gnd x={311} y={379} />
            </g>
            <Vcc x={406} y={296} label="+5V" />
            <ResV cx={406} cy={318} refDes="R_PU" val="4.7k" color={WARN} />
            <line x1={364} y1={340} x2={460} y2={340} stroke={WARN} strokeWidth={1.8} />
            <Dot x={406} y={340} color={WARN} />
            <text x={416} y={361} fill={WARN} fontSize={9}>Q2.G</text>
            <path d="M406 340 V423 H332 M288 423 H236 V357" stroke={SIG} fill="none" strokeWidth={1.6} />
            <ResH cx={310} cy={423} refDes="R_H" val="100k" />
            <Dot x={236} y={357} color={SIG} />
            <NmosSym cx={486} cy={332} refDes="Q2" part="2N7002" />
            <Gnd x={494} y={358} />
            <path d="M494 306 V266 H560 V199 a 5 5 0 0 1 0 -10 V140" fill="none" stroke={WARN} strokeWidth={1.8} />
            <Dot x={560} y={140} color={WARN} />
            <text x={548} y={256} textAnchor="end" fill={WARN} fontSize={9.5}>过温拉低 Q1.G</text>
            <text x={31} y={440} fill={MUTED} fontSize={9.5}>下臂 RT1 接地</text>
            <text x={426} y={411} fill={WIRE} fontSize={9.5}>常温 U5 灌电流</text>
            <text x={426} y={429} fill={WARN} fontSize={9.5}>过温释放，R_PU 上拉</text>
            <text x={426} y={447} fill={MUTED} fontSize={9.5}>带迟滞，无锁存</text>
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
            <g data-schematic-part="J1">
              <rect x={26} y={62} width={54} height={68} rx={5} fill={ELEV} stroke={PWR} strokeWidth={1.8} />
              <text x={53} y={92} textAnchor="middle" fill={WIRE} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>J1</text>
              <text x={53} y={108} textAnchor="middle" fill={PWR} fontSize={7.8} fontFamily="var(--font-mono)">USB-C</text>
            </g>
            <line x1={80} y1={76} x2={122} y2={76} stroke={PWR} strokeWidth={2.4} />
            <g data-schematic-part="Q_IN">
              <rect x={122} y={62} width={78} height={28} rx={4} fill={PANEL} stroke={WARN} strokeWidth={1.6} />
              <text x={161} y={80} textAnchor="middle" fill={WARN} fontSize={8.2} fontFamily="var(--font-mono)" fontWeight={700}>Q_IN 阻断</text>
            </g>
            <line x1={200} y1={76} x2={244} y2={76} stroke={PWR} strokeWidth={2.4} />
            <g data-schematic-part="U1">
              <rect x={44} y={156} width={154} height={54} rx={6} fill={PANEL} stroke={SIG} strokeWidth={1.8} />
              <text x={121} y={176} textAnchor="middle" fill={SIG} fontSize={9} fontFamily="var(--font-mono)" fontWeight={700}>U1 · PD 协议芯片</text>
              <text x={121} y={191} textAnchor="middle" fill={MUTED} fontSize={7.6} fontFamily="var(--font-mono)">CC1/2 + I2C（保护另画）</text>
              <text className="svg-part-val" x={121} y={204} textAnchor="middle" fill={SIG} fontSize={6.8} fontFamily="var(--font-mono)">FUSB302B · BMC PHY</text>
            </g>
            <path d="M 80 114 L 100 114 L 100 156" fill="none" stroke={SIG} strokeWidth={1.5} />
            <path d="M 161 90 L 161 102 L 214 102 L 214 284" fill="none" stroke={WARN} strokeWidth={1.4} strokeDasharray="3 2" />
          </g>

          {/* Module B: Left Buck Leg (Q1/Q2) + C_IN_B (100uF solid) + C_IN (22uF x4 MLCC) */}
          <g {...gProps('blk-leg-l')}>
            <ZoneBox show={showZones} x={230} y={20} w={204} h={210} label="B · 左 Buck 臂 (左热环)" color={PWR} active={isActive('blk-leg-l')} />
            <ResH cx={256} cy={76} refDes="R_SNS1" val="10mΩ" color={WARN} />
            <line x1={278} y1={76} x2={394} y2={76} stroke={PWR} strokeWidth={2.4} />
            <Dot x={282} y={76} color={PWR} />
            <line x1={282} y1={76} x2={282} y2={138} stroke={WIRE} strokeWidth={1.6} />
            <CapV cx={282} cy={154} polarized={true} refDes="C_IN_B" val="100µF" labelLeft={true} color={PWR} />
            <line x1={282} y1={170} x2={282} y2={198} stroke={GND_COL} strokeWidth={1.6} />
            <Gnd x={282} y={198} label="PGND" />
            <Dot x={338} y={76} color={PWR} />
            <line x1={338} y1={76} x2={338} y2={98} stroke={WIRE} strokeWidth={1.6} />
            <CapV cx={338} cy={114} refDes="C_IN" val="22µF×4" labelLeft={true} />
            <line x1={338} y1={130} x2={338} y2={198} stroke={GND_COL} strokeWidth={1.6} />
            <Gnd x={338} y={198} />
            <NmosSym cx={386} cy={102} refDes="Q1" part="高边" />
            <line x1={394} y1={128} x2={394} y2={140} stroke={PWR} strokeWidth={2.4} />
            <Dot x={394} y={134} color={PWR} />
            <NmosSym cx={386} cy={166} refDes="Q2" part="低边" />
            <line x1={394} y1={192} x2={394} y2={198} stroke={GND_COL} strokeWidth={1.8} />
            <Gnd x={394} y={198} />
            <text x={418} y={126} textAnchor="middle" fill={WARN} fontSize={8} fontFamily="var(--font-mono)" fontWeight={700}>SW1</text>
          </g>

          {/* Module C: Shared Center Inductor L1 */}
          <g {...gProps('blk-ind')}>
            <ZoneBox show={showZones} x={442} y={20} w={104} h={210} label="C · 共享电感" color={WARN} active={isActive('blk-ind')} />
            <line x1={394} y1={134} x2={468} y2={134} stroke={PWR} strokeWidth={2.8} />
            <InductorH cx={494} cy={134} refDes="L1" val="4.7µH/15A" />
            <line x1={520} y1={134} x2={598} y2={134} stroke={PWR} strokeWidth={2.8} />
            <text x={494} y={170} textAnchor="middle" fill={MUTED} fontSize={7.8} fontFamily="var(--font-mono)">按最低压升压</text>
            <text x={494} y={182} textAnchor="middle" fill={WARN} fontSize={7.8} fontFamily="var(--font-mono)">校核 I_sat!</text>
          </g>

          {/* Module D: Right Boost Leg (Q3/Q4) + C_OUT (22uF x4 MLCC) + C_OUT_B (100uF solid) + Output */}
          <g {...gProps('blk-leg-r')}>
            <ZoneBox show={showZones} x={554} y={20} w={410} h={210} label="D · 右 Boost 臂 (右热环) & 输出隔离" color={GND_COL} active={isActive('blk-leg-r')} />
            <NmosSym cx={590} cy={102} refDes="Q3" part="高边" />
            <line x1={598} y1={128} x2={598} y2={140} stroke={PWR} strokeWidth={2.4} />
            <Dot x={598} y={134} color={PWR} />
            <NmosSym cx={590} cy={166} refDes="Q4" part="低边" />
            <line x1={598} y1={192} x2={598} y2={198} stroke={GND_COL} strokeWidth={1.8} />
            <Gnd x={598} y={198} label="PGND" />
            <text x={572} y={126} textAnchor="middle" fill={WARN} fontSize={8} fontFamily="var(--font-mono)" fontWeight={700}>SW2</text>
            <line x1={598} y1={76} x2={764} y2={76} stroke={GND_COL} strokeWidth={2.4} />
            <Dot x={656} y={76} color={GND_COL} />
            <line x1={656} y1={76} x2={656} y2={116} stroke={WIRE} strokeWidth={1.6} />
            <CapV cx={656} cy={132} refDes="C_OUT" val="22µF×4" />
            <line x1={656} y1={148} x2={656} y2={198} stroke={GND_COL} strokeWidth={1.6} />
            <Gnd x={656} y={198} />
            <Dot x={726} y={76} color={GND_COL} />
            <line x1={726} y1={76} x2={726} y2={116} stroke={WIRE} strokeWidth={1.6} />
            <CapV cx={726} cy={132} polarized={true} refDes="C_OUT_B" val="100µF" color={PWR} />
            <line x1={726} y1={148} x2={726} y2={198} stroke={GND_COL} strokeWidth={1.6} />
            <Gnd x={726} y={198} />
            <ResH cx={786} cy={76} refDes="R_SNS2" val="10mΩ" color={WARN} />
            <line x1={808} y1={76} x2={826} y2={76} stroke={GND_COL} strokeWidth={2.4} />
            <g data-schematic-part="Q_OUT">
              <rect x={826} y={62} width={76} height={28} rx={4} fill={PANEL} stroke={WARN} strokeWidth={1.6} />
              <text x={864} y={80} textAnchor="middle" fill={WARN} fontSize={8} fontFamily="var(--font-mono)" fontWeight={700}>Q_OUT 隔离</text>
            </g>
            <line x1={902} y1={76} x2={944} y2={76} stroke={GND_COL} strokeWidth={2.6} />
            <text x={934} y={64} textAnchor="middle" fill={GND_COL} fontSize={9.2} fontFamily="var(--font-mono)" fontWeight={700}>V_OUT</text>
            <text x={934} y={96} textAnchor="middle" fill={MUTED} fontSize={7.8} fontFamily="var(--font-mono)">电池 / 母线</text>
          </g>

          {/* Module E: 4-Switch Controller + Dual Bootstrap + I2C */}
          <g {...gProps('blk-bb-ctrl')}>
            <ZoneBox show={showZones} x={14} y={244} w={950} h={120} label="E · 四开关控制器、双路自举刷新与输入/输出双电流环 (I2C 联动)" color={SIG} active={isActive('blk-bb-ctrl')} />
            <g data-schematic-part="U2">
              <rect x={312} y={276} width={356} height={68} rx={8} fill={PANEL} stroke={SIG} strokeWidth={2} />
              <text x={490} y={300} textAnchor="middle" fill={SIG} fontSize={10.5} fontFamily="var(--font-mono)" fontWeight={700}>U2 · 四开关 Buck-Boost 控制器</text>
              <text data-schematic-part="C_BT1 / C_BT2" x={490} y={318} textAnchor="middle" fill={MUTED} fontSize={8.2} fontFamily="var(--font-mono)">
                SC8815 · 外置4路驱动 + C_BT1/C_BT2<tspan className="svg-part-val"> (100nF)</tspan>
              </text>
              <text x={490} y={334} textAnchor="middle" fill={GND_COL} fontSize={7.8} fontFamily="var(--font-mono)">降压 (Q3 常通)  ↔  过渡 (四管协同)  ↔  升压 (Q1 常通)</text>
            </g>
            {/* U1 and U2 communicate with a host policy controller, not directly with each other. */}
            <path d="M 121 210 L 121 310 L 174 310" fill="none" stroke={SIG} strokeWidth={1.6} strokeDasharray="5 3" />
            <rect x={174} y={284} width={126} height={52} rx={5} fill={PANEL} stroke={SIG} strokeWidth={1.4} />
            <text x={237} y={304} textAnchor="middle" fill={SIG} fontSize={8.8}>主控 MCU / PD 策略</text>
            <text x={237} y={320} textAnchor="middle" fill={MUTED} fontSize={7.4}>I2C · 配置 V/I 与开关</text>
            <line x1={300} y1={310} x2={312} y2={310} stroke={SIG} strokeWidth={1.6} strokeDasharray="5 3" />
            {/* Drive / sense dashed ties */}
            <line x1={386} y1={276} x2={386} y2={230} stroke={WARN} strokeWidth={1.5} strokeDasharray="3 2" />
            <line x1={590} y1={276} x2={590} y2={230} stroke={WARN} strokeWidth={1.5} strokeDasharray="3 2" />
            <path d="M 668 310 L 786 310 L 786 230" fill="none" stroke={GND_COL} strokeWidth={1.4} strokeDasharray="3 2" />
            <text x={852} y={308} textAnchor="middle" fill={GND_COL} fontSize={8} fontFamily="var(--font-mono)">R_SNS1/2 Kelvin 检流</text>
            <text x={852} y={324} textAnchor="middle" fill={WARN} fontSize={7.8} fontFamily="var(--font-mono)">双向需主控策略及隔离保护</text>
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
            <g data-schematic-part="U2">
              <rect x={54} y={56} width={144} height={58} rx={6} fill={PANEL} stroke={GND_COL} strokeWidth={1.8} />
              <text x={126} y={76} textAnchor="middle" fill={GND_COL} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>U2 · QSPI Flash</text>
              <text x={126} y={92} textAnchor="middle" fill={MUTED} fontSize={7.8} fontFamily="var(--font-mono)">CS#上拉 · IO2/3弱上拉!</text>
              <text className="svg-part-val" x={126} y={105} textAnchor="middle" fill={GND_COL} fontSize={7} fontFamily="var(--font-mono)">W25Q128JV</text>
            </g>
            <line x1={126} y1={114} x2={126} y2={132} stroke={SIG} strokeWidth={2} />
            <ResV cx={126} cy={154} refDes="R_SER" val="33Ω" color={WARN} />
            <line x1={126} y1={176} x2={126} y2={198} stroke={SIG} strokeWidth={2} />
            <g data-schematic-part="U1">
              <rect x={36} y={198} width={186} height={138} rx={8} fill={ELEV} stroke={SIG} strokeWidth={2} />
              <text x={129} y={248} textAnchor="middle" fill={WIRE} fontSize={10.5} fontFamily="var(--font-mono)" fontWeight={700}>U1 · MCU / SoC</text>
              <text x={129} y={268} textAnchor="middle" fill={SIG} fontSize={8.2} fontFamily="var(--font-mono)">内置 QSPI + MAC</text>
              <text x={129} y={286} textAnchor="middle" fill={MUTED} fontSize={7.8} fontFamily="var(--font-mono)">RMII + MDIO/MDC</text>
            </g>
          </g>

          {/* Module B: 50MHz Shared Clock */}
          <g {...gProps('blk-clk')}>
            <ZoneBox show={showZones} x={262} y={8} w={248} h={160} label="B · 50MHz 同源时钟 & 源端匹配" color={WARN} active={isActive('blk-clk')} />
            <Vcc x={386} y={54} label="+3V3 (经FB1)" />
            <line x1={386} y1={54} x2={386} y2={62} stroke={GND_COL} strokeWidth={1.5} />
            <g data-schematic-part="Y1">
              <rect x={316} y={62} width={140} height={46} rx={6} fill={PANEL} stroke={WARN} strokeWidth={1.8} />
              <text x={386} y={82} textAnchor="middle" fill={WARN} fontSize={9.2} fontFamily="var(--font-mono)" fontWeight={700}>Y1 · 50MHz 有源</text>
              <text x={386} y={97} textAnchor="middle" fill={MUTED} fontSize={7.8} fontFamily="var(--font-mono)">总频偏 ≤ ±50ppm</text>
            </g>
            <line x1={386} y1={108} x2={386} y2={132} stroke={WARN} strokeWidth={1.8} />
            <Dot x={386} y={132} color={WARN} />
            <line x1={386} y1={132} x2={342} y2={132} stroke={WARN} strokeWidth={1.6} />
            <ResH cx={320} cy={132} refDes="R_T1" val="33Ω" labelBelow={true} color={WARN} />
            <path d="M 298 132 L 268 132 L 268 220 L 222 220" fill="none" stroke={WARN} strokeWidth={1.6} />
            <line x1={386} y1={132} x2={426} y2={132} stroke={WARN} strokeWidth={1.6} />
            <ResH cx={448} cy={132} refDes="R_T2" val="33Ω" labelBelow={true} color={WARN} />
            <path d="M 470 132 L 486 132 L 486 196 L 404 196 L 404 214" fill="none" stroke={WARN} strokeWidth={1.6} />
          </g>

          {/* Module C: RMII PHY + Straps + R_BIAS */}
          <g {...gProps('blk-phy')}>
            <ZoneBox show={showZones} x={262} y={178} w={248} h={186} label="C · 以太网 RMII PHY & 配置脚" color={SIG} active={isActive('blk-phy')} />
            <line x1={222} y1={254} x2={326} y2={254} stroke={SIG} strokeWidth={2} />
            <text x={274} y={246} textAnchor="middle" fill={SIG} fontSize={7.8} fontFamily="var(--font-mono)">TX/RXD (RMII)</text>
            <line x1={222} y1={284} x2={326} y2={284} stroke={GND_COL} strokeWidth={1.6} />
            <g data-schematic-part="R_MDIO">
              <text x={274} y={276} textAnchor="middle" fill={GND_COL} fontSize={7.8} fontFamily="var(--font-mono)">MDIO + R_MDIO</text>
              <text className="svg-part-val" x={274} y={296} textAnchor="middle" fill={GND_COL} fontSize={7} fontFamily="var(--font-mono)">1.5k</text>
            </g>
            <g data-schematic-part="U3">
              <rect x={326} y={214} width={154} height={92} rx={7} fill={PANEL} stroke={SIG} strokeWidth={2} />
              <text x={403} y={244} textAnchor="middle" fill={SIG} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>U3 · LAN8720A</text>
              <text x={403} y={261} textAnchor="middle" fill={MUTED} fontSize={7.8} fontFamily="var(--font-mono)">复位锁存 Bootstrap</text>
              <text x={403} y={277} textAnchor="middle" fill={WARN} fontSize={7.6} fontFamily="var(--font-mono)">VDDCR→电容下地!</text>
            </g>
            <line x1={372} y1={306} x2={372} y2={310} stroke={SIG} strokeWidth={1.5} />
            <ResV cx={372} cy={328} refDes="R_BIAS" val="12.1k 1%" labelLeft={true} color={WARN} />
            <Gnd x={372} y={350} />
            <line x1={436} y1={306} x2={436} y2={312} stroke={WIRE} strokeWidth={1.5} />
            <CapV cx={436} cy={328} refDes="C_CR" val="1µF" color={GND_COL} />
            <Gnd x={436} y={344} />
          </g>

          {/* Module D: 1:1 Magnetics + Center-Tap */}
          <g {...gProps('blk-mag')}>
            <ZoneBox show={showZones} x={522} y={26} w={228} h={338} label="D · 网络变压器 (1:1 + CMC)" color={PWR} active={isActive('blk-mag')} />
            <line x1={480} y1={236} x2={610} y2={236} stroke={PWR} strokeWidth={2} />
            <line x1={480} y1={264} x2={610} y2={264} stroke={SIG} strokeWidth={2} />
            <text x={552} y={226} textAnchor="middle" fill={PWR} fontSize={8} fontFamily="var(--font-mono)">TD± (100Ω)</text>
            <text x={552} y={280} textAnchor="middle" fill={SIG} fontSize={8} fontFamily="var(--font-mono)">RD± (100Ω)</text>
            <Vcc x={574} y={134} label="AVDD (电流型)" />
            <line x1={574} y1={134} x2={574} y2={150} stroke={PWR} strokeWidth={1.5} />
            <ResV cx={574} cy={172} refDes="R_PU1~4" val="49.9Ω×4" labelLeft={true} color={PWR} />
            <line x1={574} y1={194} x2={574} y2={236} stroke={PWR} strokeWidth={1.4} />
            <Dot x={574} y={236} color={PWR} />
            <g data-schematic-part="T1">
              <rect x={610} y={120} width={126} height={176} rx={8} fill={PANEL} stroke={PWR} strokeWidth={2} />
              <text x={673} y={188} textAnchor="middle" fill={PWR} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>T1 · 1:1</text>
              <text x={673} y={206} textAnchor="middle" fill={MUTED} fontSize={8} fontFamily="var(--font-mono)">隔离变压器 + CMC</text>
              <text x={673} y={224} textAnchor="middle" fill={GND_COL} fontSize={7.6} fontFamily="var(--font-mono)">C_CT 去耦</text>
              <text className="svg-part-val" x={673} y={240} textAnchor="middle" fill={PWR} fontSize={7} fontFamily="var(--font-mono)">H1102NL</text>
            </g>
            <line x1={636} y1={296} x2={636} y2={330} stroke={GND_COL} strokeWidth={1.4} />
            <Gnd x={636} y={330} label="GND" />
          </g>

          {/* Module E: Bob Smith Termination + RJ45 + ESD */}
          <g {...gProps('blk-rj45')}>
            <ZoneBox show={showZones} x={762} y={26} w={202} h={338} label="E · Bob Smith & RJ45" color={GND_COL} active={isActive('blk-rj45')} />
            <line x1={736} y1={174} x2={870} y2={174} stroke={PWR} strokeWidth={2} />
            <line x1={736} y1={210} x2={870} y2={210} stroke={SIG} strokeWidth={2} />
            <g data-schematic-part="J1">
              <rect x={870} y={136} width={78} height={114} rx={6} fill={ELEV} stroke={PWR} strokeWidth={2} />
              <text x={909} y={180} textAnchor="middle" fill={WIRE} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>J1</text>
              <text x={909} y={196} textAnchor="middle" fill={PWR} fontSize={8.2} fontFamily="var(--font-mono)">RJ45 网口</text>
              <text data-schematic-part="D_ESD" x={909} y={213} textAnchor="middle" fill={MUTED} fontSize={7.6} fontFamily="var(--font-mono)">D_ESD ≤3pF</text>
              <text className="svg-part-val" x={909} y={226} textAnchor="middle" fill={SIG} fontSize={6.8} fontFamily="var(--font-mono)">SRV05-4</text>
            </g>
            <path d="M 736 258 L 814 258" fill="none" stroke={WARN} strokeWidth={1.5} />
            <ResV cx={814} cy={280} refDes="R_BS" val="75Ω×4" labelLeft={true} color={WARN} />
            <CapV cx={814} cy={318} refDes="C_HV" val="1nF/2kV" color={WARN} />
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
            <g data-schematic-part="F1">
              <rect x={60} y={72} width={30} height={16} rx={3} fill={PANEL} stroke={WARN} strokeWidth={1.6} />
              <text x={75} y={66} textAnchor="middle" fill={WARN} fontSize={7.8} fontFamily="var(--font-mono)" fontWeight={700}>F1</text>
              <text className="svg-part-val" x={75} y={98} textAnchor="middle" fill={WARN} fontSize={6.6} fontFamily="var(--font-mono)">T2A</text>
            </g>
            <line x1={90} y1={80} x2={152} y2={80} stroke={WARN} strokeWidth={2.2} />
            <line x1={48} y1={152} x2={152} y2={152} stroke={WIRE} strokeWidth={2.2} />
            <Dot x={106} y={80} color={WARN} />
            <Dot x={106} y={152} color={WIRE} />
            <line x1={106} y1={80} x2={106} y2={98} stroke={WARN} strokeWidth={1.4} />
            <DiodeV cx={106} cy={116} kind="tvs" refDes="MOV1" val="471K" labelLeft={true} color={WARN} />
            <line x1={106} y1={134} x2={106} y2={152} stroke={WARN} strokeWidth={1.4} />
            <Dot x={136} y={80} color={SIG} />
            <Dot x={136} y={152} color={WIRE} />
            <line x1={136} y1={80} x2={136} y2={100} stroke={SIG} strokeWidth={1.4} />
            <g data-schematic-part="CX1">
              <CapV cx={136} cy={116} color={SIG} />
              <text x={136} y={168} textAnchor="middle" fill={WIRE} fontSize={9.2} fontFamily="var(--font-mono)" fontWeight={700}>CX1</text>
              <text className="svg-part-val" x={136} y={178} textAnchor="middle" fill={SIG} fontSize={7.2} fontFamily="var(--font-mono)">0.22µF</text>
            </g>
            <line x1={136} y1={132} x2={136} y2={152} stroke={SIG} strokeWidth={1.4} />
            <g data-schematic-part="L_CM / NTC1">
              <rect x={152} y={68} width={54} height={96} rx={6} fill={PANEL} stroke={SIG} strokeWidth={1.8} />
              <text x={179} y={104} textAnchor="middle" fill={SIG} fontSize={8.5} fontFamily="var(--font-mono)" fontWeight={700}>L_CM</text>
              <text className="svg-part-val" x={179} y={116} textAnchor="middle" fill={SIG} fontSize={6.8} fontFamily="var(--font-mono)">10mH</text>
              <text x={179} y={131} textAnchor="middle" fill={MUTED} fontSize={7.4} fontFamily="var(--font-mono)">+NTC1</text>
              <text className="svg-part-val" x={179} y={142} textAnchor="middle" fill={MUTED} fontSize={6.6} fontFamily="var(--font-mono)">5D-9</text>
            </g>
            <text x={110} y={196} textAnchor="middle" fill={MUTED} fontSize={7.5} fontFamily="var(--font-mono)">F1 在前 · CX1 配泄放</text>
          </g>

          {/* Module B: Rectifier Bridge + Bulk Cap */}
          <g {...gProps('blk-rect')}>
            <ZoneBox show={showZones} x={222} y={26} w={116} h={210} label="B · 整流 & 母线" color={PWR} active={isActive('blk-rect')} />
            <line x1={206} y1={80} x2={236} y2={80} stroke={WARN} strokeWidth={2} />
            <line x1={206} y1={152} x2={236} y2={152} stroke={WIRE} strokeWidth={2} />
            <g data-schematic-part="DB1">
              <rect x={236} y={70} width={48} height={92} rx={6} fill={ELEV} stroke={PWR} strokeWidth={1.8} />
              <text x={260} y={108} textAnchor="middle" fill={PWR} fontSize={9} fontFamily="var(--font-mono)" fontWeight={700}>DB1</text>
              <text x={260} y={122} textAnchor="middle" fill={MUTED} fontSize={7.5} fontFamily="var(--font-mono)">整流桥</text>
              <text className="svg-part-val" x={260} y={135} textAnchor="middle" fill={PWR} fontSize={6.8} fontFamily="var(--font-mono)">KBP206</text>
            </g>
            <line x1={284} y1={80} x2={346} y2={80} stroke={WARN} strokeWidth={2.4} />
            <line x1={284} y1={152} x2={312} y2={152} stroke={GND_COL} strokeWidth={2} />
            <Dot x={312} y={152} color={GND_COL} />
            <Dot x={312} y={80} color={WARN} />
            <line x1={312} y1={80} x2={312} y2={100} stroke={WIRE} strokeWidth={1.6} />
            <g data-schematic-part="C_BULK">
              <CapV cx={312} cy={116} polarized={true} color={WARN} />
              <text x={304} y={174} textAnchor="end" fill={WIRE} fontSize={9} fontFamily="var(--font-mono)" fontWeight={700}>C_BULK</text>
              <text className="svg-part-val" x={304} y={184} textAnchor="end" fill={WARN} fontSize={7.2} fontFamily="var(--font-mono)">68µF/400V</text>
            </g>
            <line x1={312} y1={132} x2={312} y2={188} stroke={GND_COL} strokeWidth={1.6} />
            <Gnd x={312} y={188} label="PGND" />
            <text x={312} y={66} textAnchor="middle" fill={WARN} fontSize={8} fontFamily="var(--font-mono)" fontWeight={700}>HV+</text>
          </g>

          {/* Module C: PWM Controller + High-Voltage MOS + RCD Clamp */}
          <g {...gProps('blk-pri')}>
            <ZoneBox show={showZones} x={344} y={26} w={164} h={210} label="C · PWM + MOS + RCD" color={WARN} active={isActive('blk-pri')} />
            <line x1={346} y1={80} x2={528} y2={80} stroke={WARN} strokeWidth={2.4} />
            <Dot x={410} y={80} color={WARN} />
            <g data-schematic-part="R_C / C_C / D_C">
              <rect x={368} y={96} width={86} height={34} rx={5} fill={PANEL} stroke={WARN} strokeWidth={1.6} />
              <text x={411} y={111} textAnchor="middle" fill={WARN} fontSize={8} fontFamily="var(--font-mono)" fontWeight={700}>RCD 漏感钳位</text>
              <text className="svg-part-val" x={411} y={123} textAnchor="middle" fill={MUTED} fontSize={6.5} fontFamily="var(--font-mono)">47k / 2.2n / FR107</text>
            </g>
            <line x1={410} y1={80} x2={410} y2={96} stroke={WARN} strokeWidth={1.5} />
            <line x1={454} y1={113} x2={474} y2={113} stroke={WARN} strokeWidth={1.5} />
            <Dot x={474} y={113} color={WARN} />
            <line x1={474} y1={113} x2={528} y2={113} stroke={WARN} strokeWidth={2.2} />
            <NmosSym cx={466} cy={156} refDes="Q1" part="650V" />
            <line x1={474} y1={113} x2={474} y2={130} stroke={WARN} strokeWidth={2.2} />
            <ResV cx={474} cy={204} refDes="R_CS" val="0.56Ω" labelLeft={true} />
            <Gnd x={474} y={226} />
            <g data-schematic-part="U1">
              <rect x={354} y={142} width={66} height={62} rx={6} fill={PANEL} stroke={SIG} strokeWidth={1.8} />
              <text x={387} y={163} textAnchor="middle" fill={SIG} fontSize={9} fontFamily="var(--font-mono)" fontWeight={700}>U1 PWM</text>
              <text x={387} y={177} textAnchor="middle" fill={MUTED} fontSize={7.4} fontFamily="var(--font-mono)">FB / CS / G</text>
              <text className="svg-part-val" x={387} y={191} textAnchor="middle" fill={SIG} fontSize={6.8} fontFamily="var(--font-mono)">UC3842B</text>
            </g>
            <line x1={420} y1={164} x2={440} y2={164} stroke={SIG} strokeWidth={1.6} />
          </g>

          {/* Module D: Flyback Transformer T1 + Aux + Y1 Cap */}
          <g {...gProps('blk-tx')}>
            <ZoneBox show={showZones} x={516} y={26} w={116} h={258} label="D · 反激 T1 & Y1" color={PWR} active={isActive('blk-tx')} />
            <g data-schematic-part="T1">
              <rect x={528} y={62} width={92} height={146} rx={7} fill={PANEL} stroke={PWR} strokeWidth={2} />
              {/* Opposite polarity phase dots (Flyback signature!) */}
              <circle cx={542} cy={78} r={3.5} fill={WARN} />
              <circle cx={606} cy={132} r={3.5} fill={GND_COL} />
              <text x={574} y={104} textAnchor="middle" fill={PWR} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>T1 · 反激</text>
              <text className="svg-part-val" x={574} y={117} textAnchor="middle" fill={PWR} fontSize={6.8} fontFamily="var(--font-mono)">EE25 · 6:1</text>
              <text x={574} y={132} textAnchor="middle" fill={MUTED} fontSize={7.5} fontFamily="var(--font-mono)">Np / Ns 同名反</text>
              <text x={574} y={150} textAnchor="middle" fill={SIG} fontSize={7.5} fontFamily="var(--font-mono)">Naux→U1.VCC</text>
              <text x={574} y={168} textAnchor="middle" fill={WARN} fontSize={7.2} fontFamily="var(--font-mono)">开气隙储能</text>
              <text x={574} y={186} textAnchor="middle" fill={GND_COL} fontSize={7.2} fontFamily="var(--font-mono)">TIW 三层绝缘</text>
            </g>
            {/* Cross-isolation Y1 safety cap */}
            <CapH cx={574} cy={250} refDes="C_Y" val="2.2nF Y1" color={WARN} />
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
            <DiodeH cx={694} cy={86} kind="schottky" refDes="D_SEC" val="SB5100" color={GND_COL} />
            <line x1={712} y1={86} x2={790} y2={86} stroke={GND_COL} strokeWidth={2.4} />
            <Dot x={752} y={86} color={GND_COL} />
            <line x1={752} y1={86} x2={752} y2={106} stroke={WIRE} strokeWidth={1.6} />
            <CapV cx={752} cy={122} polarized={true} refDes="C_O1" val="1000µF" />
            <line x1={752} y1={138} x2={752} y2={162} stroke={GND_COL} strokeWidth={1.6} />
            <Gnd x={752} y={162} label="SGND" />
            <InductorH cx={816} cy={86} refDes="L_F" val="4.7µH" />
            <line x1={842} y1={86} x2={932} y2={86} stroke={GND_COL} strokeWidth={2.6} />
            <Dot x={878} y={86} color={GND_COL} />
            <line x1={878} y1={86} x2={878} y2={106} stroke={WIRE} strokeWidth={1.6} />
            <CapV cx={878} cy={122} polarized={true} refDes="C_O2" val="470µF" />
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
            <g data-schematic-part="U3">
              <rect x={516} y={316} width={116} height={42} rx={6} fill={PANEL} stroke={SIG} strokeWidth={1.8} />
              <text x={574} y={335} textAnchor="middle" fill={SIG} fontSize={8.8} fontFamily="var(--font-mono)" fontWeight={700}>U3 · PC817 光耦</text>
              <text x={574} y={349} textAnchor="middle" fill={MUTED} fontSize={7.3} fontFamily="var(--font-mono)">宽距 ≥7.62mm + 并 1kΩ</text>
            </g>
            <g data-schematic-part="U2">
              <rect x={684} y={316} width={140} height={42} rx={6} fill={PANEL} stroke={GND_COL} strokeWidth={1.8} />
              <text x={754} y={335} textAnchor="middle" fill={GND_COL} fontSize={8.8} fontFamily="var(--font-mono)" fontWeight={700}>U2 · TL431 (2.5V)</text>
              <text x={754} y={349} textAnchor="middle" fill={MUTED} fontSize={7.3} fontFamily="var(--font-mono)">R_COMP / C_COMP 补偿</text>
            </g>
            <line x1={632} y1={337} x2={684} y2={337} stroke={SIG} strokeWidth={1.6} />
            <g data-schematic-part="R_TOP / R_BOT">
              <rect x={852} y={318} width={98} height={38} rx={5} fill={ELEV} stroke={GND_COL} strokeWidth={1.5} />
              <text x={901} y={334} textAnchor="middle" fill={GND_COL} fontSize={8.2} fontFamily="var(--font-mono)" fontWeight={700}>R_TOP / R_BOT</text>
              <text x={901} y={347} textAnchor="middle" fill={MUTED} fontSize={7} fontFamily="var(--font-mono)">
                采样 V_OUT<tspan className="svg-part-val"> 38.3k/10k</tspan>
              </text>
            </g>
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
