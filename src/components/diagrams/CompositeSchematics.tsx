import React, { useEffect, useRef } from 'react';
import type { CompositeCircuitId } from '../../types';
import {
  applyCompositePartHighlight,
  resolveCompositeClick,
  type SvgPartBounds,
} from '../../utils/compositeHighlight';
import { CompositeSchematicPart2, isPart2Composite } from './CompositeSchematicsPart2';
import { ZoneBox } from './CompositeZoneBox';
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

interface CompositeSchematicProps {
  compositeId: CompositeCircuitId;
  activeBlockIds: string[];
  showZones: boolean;
  showValues?: boolean;
  highlightedRefDes?: string | null;
  onSelectBlock?: (blockId: string) => void;
  onSelectPart?: (refDes: string) => void;
  onHighlightBounds?: (bounds: SvgPartBounds | null) => void;
  ignoreClickRef?: React.MutableRefObject<boolean>;
}

export const CompositeSchematic: React.FC<CompositeSchematicProps> = ({
  compositeId,
  activeBlockIds,
  showZones,
  showValues = true,
  highlightedRefDes = null,
  onSelectBlock,
  onSelectPart,
  onHighlightBounds,
  ignoreClickRef,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const boundsCbRef = useRef(onHighlightBounds);
  boundsCbRef.current = onHighlightBounds;

  const hasPartFocus = Boolean(highlightedRefDes && highlightedRefDes.trim());
  const hasFocus = activeBlockIds.length > 0 && !hasPartFocus;
  const isActive = (id: string) => !hasPartFocus && activeBlockIds.includes(id);
  const gProps = (id: string) => ({
    'data-subblock': id,
    style: {
      opacity: hasFocus ? (isActive(id) ? 1 : 0.22) : 1,
      transition: 'opacity 180ms ease',
      cursor: onSelectBlock || onSelectPart ? 'pointer' : 'default',
    } as React.CSSProperties,
  });

  useEffect(() => {
    const svgEl = containerRef.current?.querySelector('svg');
    if (!svgEl) return;
    const bounds = applyCompositePartHighlight(svgEl, highlightedRefDes);
    boundsCbRef.current?.(bounds);
  }, [compositeId, highlightedRefDes, showValues]);

  const handleContainerClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (ignoreClickRef?.current) return;
    const svgEl = containerRef.current?.querySelector('svg');
    if (!svgEl) return;
    const hit = resolveCompositeClick(e.target, svgEl);
    if (!hit) return;
    if (hit.kind === 'part' && onSelectPart) {
      onSelectPart(hit.refDes);
    } else if (hit.kind === 'block' && onSelectBlock) {
      onSelectBlock(hit.blockId);
    }
  };

  const renderSvg = (): React.ReactNode => {
    if (isPart2Composite(compositeId)) {
      return (
        <CompositeSchematicPart2
          compositeId={compositeId}
          activeBlockIds={activeBlockIds}
          showZones={showZones}
          hasPartFocus={hasPartFocus}
          interactive={Boolean(onSelectBlock || onSelectPart)}
        />
      );
    }

  switch (compositeId) {
    /* =====================================================================
     * SYS-01: 24V Dual-Stage Power Tree (6 combined blocks, ~24 parts)
     * ===================================================================== */
    case 'comp-power-tree-24v':
      return (
        <svg viewBox="0 0 980 390" role="img" aria-label="24V 双级电源树六模块联合原理图">
          {/* Module A: Entry Protection */}
          <g {...gProps('blk-entry')}>
            <ZoneBox show={showZones} x={10} y={32} w={156} h={286} label="A · 入口防护" color={WARN} active={isActive('blk-entry')} />
            <g data-schematic-part="J1">
              <rect x={22} y={84} width={34} height={58} rx={4} fill={ELEV} stroke={PWR} strokeWidth={1.8} />
              <text x={39} y={108} textAnchor="middle" fill={WIRE} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>J1</text>
              <text x={39} y={122} textAnchor="middle" fill={PWR} fontSize={8} fontFamily="var(--font-mono)">24V</text>
            </g>
            <line x1={56} y1={100} x2={76} y2={100} stroke={PWR} strokeWidth={2.4} />
            {/* F1 Fuse */}
            <g data-schematic-part="F1">
              <rect x={76} y={92} width={36} height={16} rx={3} fill={PANEL} stroke={WARN} strokeWidth={1.8} />
              <path d="M 81 100 Q 87 94 94 100 Q 101 106 107 100" fill="none" stroke={WARN} strokeWidth={1.5} />
              <text x={94} y={84} textAnchor="middle" fill={WIRE} fontSize={9} fontFamily="var(--font-mono)" fontWeight={700}>F1</text>
              <text className="svg-part-val" x={94} y={118} textAnchor="middle" fill={WARN} fontSize={7.4} fontFamily="var(--font-mono)">2A/60V</text>
            </g>
            <line x1={112} y1={100} x2={166} y2={100} stroke={PWR} strokeWidth={2.4} />
            <Dot x={136} y={100} color={PWR} />
            <line x1={136} y1={100} x2={136} y2={156} stroke={WARN} strokeWidth={1.8} />
            <DiodeV cx={136} cy={174} kind="tvs" refDes="D1" val="SMBJ28A" labelLeft={true} color={WARN} />
            <line x1={136} y1={192} x2={136} y2={266} stroke={GND_COL} strokeWidth={1.8} />
            <Gnd x={136} y={266} label="PGND" />
            <line x1={39} y1={142} x2={39} y2={266} stroke={GND_COL} strokeWidth={1.8} />
            <Gnd x={39} y={266} />
          </g>

          {/* Module B: PMOS Reverse Polarity */}
          <g {...gProps('blk-rev')}>
            <ZoneBox show={showZones} x={174} y={32} w={132} h={286} label="B · 防反接" color={SIG} active={isActive('blk-rev')} />
            <line x1={166} y1={100} x2={208} y2={100} stroke={PWR} strokeWidth={2.4} />
            <PmosH cx={236} cy={100} leftIsDrain={true} refDes="Q1" part="AOD417" />
            <line x1={264} y1={100} x2={316} y2={100} stroke={PWR} strokeWidth={2.4} />
            <Dot x={284} y={100} color={PWR} />
            {/* Zener D2 across G-S */}
            <line x1={236} y1={128} x2={236} y2={182} stroke={SIG} strokeWidth={1.8} />
            <Dot x={236} y={156} color={SIG} />
            <path d="M 284 100 L 284 114" fill="none" stroke={WARN} strokeWidth={1.6} />
            <DiodeV cx={284} cy={132} kind="zener" up={true} refDes="D2" val="12V" labelLeft={true} color={WARN} />
            <path d="M 284 150 L 284 156 L 236 156" fill="none" stroke={WARN} strokeWidth={1.6} />
            {/* Pull-down R1 */}
            <ResV cx={236} cy={204} refDes="R1" val="10k" labelLeft={true} />
            <line x1={236} y1={226} x2={236} y2={266} stroke={GND_COL} strokeWidth={1.8} />
            <Gnd x={236} y={266} />
            <text x={294} y={76} fill={PWR} fontSize={8.5} fontFamily="var(--font-mono)" fontWeight={700}>24V_PROT</text>
          </g>

          {/* Module C: Sync Buck (+5V) with UVLO + BST + FB */}
          <g {...gProps('blk-buck')}>
            <ZoneBox show={showZones} x={314} y={32} w={278} h={286} label="C · 同步 Buck (+5V)" color={PWR} active={isActive('blk-buck')} />
            <line x1={316} y1={100} x2={394} y2={100} stroke={PWR} strokeWidth={2.4} />
            {/* C1/C2 Input Decoupling */}
            <Dot x={338} y={100} color={PWR} />
            <line x1={338} y1={100} x2={338} y2={140} stroke={WIRE} strokeWidth={1.6} />
            <CapV cx={338} cy={156} refDes="C1/C2" val="10µF/50V" labelLeft={true} />
            <line x1={338} y1={172} x2={338} y2={266} stroke={GND_COL} strokeWidth={1.6} />
            <Gnd x={338} y={266} label="PGND" />
            {/* UVLO Divider R2/R3 -> EN */}
            <Dot x={368} y={100} color={PWR} />
            <line x1={368} y1={100} x2={368} y2={116} stroke={SIG} strokeWidth={1.5} />
            <ResV cx={368} cy={138} refDes="R2" val="130k" labelLeft={true} />
            <line x1={368} y1={160} x2={368} y2={198} stroke={SIG} strokeWidth={1.5} />
            <Dot x={368} y={178} color={SIG} />
            <line x1={368} y1={178} x2={394} y2={178} stroke={SIG} strokeWidth={1.5} />
            <ResV cx={368} cy={220} refDes="R3" val="10k" labelLeft={true} />
            <line x1={368} y1={242} x2={368} y2={266} stroke={GND_COL} strokeWidth={1.5} />
            <Gnd x={368} y={266} />

            {/* Buck IC U1 */}
            <g data-schematic-part="U1">
              <rect x={394} y={76} width={90} height={148} rx={7} fill={PANEL} stroke={PWR} strokeWidth={2} />
              <text x={434} y={138} textAnchor="middle" fill={PWR} fontSize={10.5} fontFamily="var(--font-mono)" fontWeight={700}>U1</text>
              <text x={434} y={152} textAnchor="middle" fill={PWR} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>BUCK</text>
              <text className="svg-part-val" x={434} y={165} textAnchor="middle" fill={MUTED} fontSize={7.2} fontFamily="var(--font-mono)">LMR36015</text>
              <text x={402} y={104} fill={PWR} fontSize={8.5} fontFamily="var(--font-mono)">VIN</text>
              <text x={402} y={182} fill={SIG} fontSize={8.5} fontFamily="var(--font-mono)">EN</text>
              <text x={476} y={98} textAnchor="end" fill={WARN} fontSize={8.5} fontFamily="var(--font-mono)">BST</text>
              <text x={476} y={128} textAnchor="end" fill={PWR} fontSize={8.5} fontFamily="var(--font-mono)">SW</text>
              <text x={476} y={174} textAnchor="end" fill={SIG} fontSize={8.5} fontFamily="var(--font-mono)">FB</text>
              <text x={476} y={210} textAnchor="end" fill={GND_COL} fontSize={8.5} fontFamily="var(--font-mono)">PG</text>
            </g>
            <line x1={439} y1={224} x2={439} y2={266} stroke={GND_COL} strokeWidth={1.8} />
            <Gnd x={439} y={266} label="PGND" />

            {/* Bootstrap Cap C3 across BST-SW */}
            <path d="M 484 94 L 502 94 L 502 96" fill="none" stroke={WARN} strokeWidth={1.5} />
            <CapV cx={502} cy={110} refDes="C3" color={WARN} />
            <text className="svg-part-val" x={502} y={88} textAnchor="middle" fill={WARN} fontSize={7.2} fontFamily="var(--font-mono)">100n</text>
            <path d="M 502 126 L 502 124" fill="none" stroke={WARN} strokeWidth={1.5} />
            <Dot x={502} y={124} color={PWR} />

            {/* SW -> L1 -> +5V_MAIN */}
            <line x1={484} y1={124} x2={514} y2={124} stroke={PWR} strokeWidth={2.4} />
            <InductorH cx={540} cy={124} refDes="L1" val="10µH" />
            <line x1={566} y1={124} x2={602} y2={124} stroke={PWR} strokeWidth={2.4} />
            <Dot x={578} y={124} color={PWR} />
            {/* COUT + FB Divider */}
            <line x1={578} y1={124} x2={578} y2={134} stroke={WIRE} strokeWidth={1.6} />
            <CapV cx={578} cy={150} refDes="C4/C5" val="22µF×2" />
            <line x1={578} y1={166} x2={578} y2={266} stroke={GND_COL} strokeWidth={1.6} />
            <Gnd x={578} y={266} />
            {/* FB Divider R4/R5 sampled AFTER L1 from +5V_MAIN */}
            <line x1={566} y1={124} x2={566} y2={140} stroke={SIG} strokeWidth={1.4} />
            <Dot x={566} y={124} color={SIG} />
            <ResV cx={566} cy={162} refDes="R4" val="40.2k" labelLeft={true} />
            <line x1={566} y1={184} x2={566} y2={204} stroke={SIG} strokeWidth={1.4} />
            <Dot x={566} y={194} color={SIG} />
            <path d="M 566 194 L 506 194 L 506 170 L 484 170" fill="none" stroke={SIG} strokeWidth={1.4} />
            <ResV cx={566} cy={226} refDes="R5" val="10k" labelLeft={true} />
            <line x1={566} y1={248} x2={566} y2={266} stroke={GND_COL} strokeWidth={1.4} />
            <Gnd x={566} y={266} />
            <text x={596} y={110} textAnchor="middle" fill={PWR} fontSize={8.5} fontFamily="var(--font-mono)" fontWeight={700}>+5V_MAIN</text>
          </g>

          {/* Module D: PG -> EN Delay Interlock */}
          <g {...gProps('blk-seq')}>
            <ZoneBox show={showZones} x={600} y={150} w={118} h={168} label="D · PG→EN 联锁" color={GND_COL} active={isActive('blk-seq')} labelPos="bottom-left" />
            <line x1={484} y1={206} x2={644} y2={206} stroke={GND_COL} strokeWidth={1.8} />
            <Dot x={630} y={206} color={GND_COL} />
            <line x1={630} y1={124} x2={630} y2={156} stroke={PWR} strokeWidth={1.5} />
            <Dot x={630} y={124} color={PWR} />
            <ResV cx={630} cy={178} refDes="R6" val="10k" labelLeft={true} color={GND_COL} />
            <line x1={630} y1={200} x2={630} y2={206} stroke={GND_COL} strokeWidth={1.5} />
            <ResH cx={666} cy={206} refDes="R7" val="100k" color={GND_COL} />
            <line x1={688} y1={206} x2={724} y2={206} stroke={GND_COL} strokeWidth={1.8} />
            <Dot x={700} y={206} color={GND_COL} />
            <line x1={700} y1={206} x2={700} y2={226} stroke={WIRE} strokeWidth={1.5} />
            <CapV cx={700} cy={242} refDes="C6" val="100n" labelLeft={true} color={GND_COL} />
            <line x1={700} y1={258} x2={700} y2={266} stroke={GND_COL} strokeWidth={1.5} />
            <Gnd x={700} y={266} label="GND" />
          </g>

          {/* Module E: LDO (+3V3) + 0R Debug Jumper */}
          <g {...gProps('blk-ldo')}>
            <ZoneBox show={showZones} x={724} y={32} w={118} h={286} label="E · LDO (+3V3)" color={SIG} active={isActive('blk-ldo')} />
            <line x1={602} y1={124} x2={736} y2={124} stroke={PWR} strokeWidth={2.4} />
            <g data-schematic-part="U2">
              <rect x={736} y={96} width={66} height={124} rx={7} fill={PANEL} stroke={SIG} strokeWidth={2} />
              <text x={769} y={118} textAnchor="middle" fill={SIG} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>U2 LDO</text>
              <text className="svg-part-val" x={769} y={158} textAnchor="middle" fill={MUTED} fontSize={7.2} fontFamily="var(--font-mono)">RT9013-33</text>
              <text x={744} y={128} fill={PWR} fontSize={8.5} fontFamily="var(--font-mono)">IN</text>
              <text x={744} y={210} fill={GND_COL} fontSize={8.5} fontFamily="var(--font-mono)">EN</text>
              <text x={794} y={128} textAnchor="end" fill={GND_COL} fontSize={8.5} fontFamily="var(--font-mono)">OUT</text>
            </g>
            <line x1={724} y1={206} x2={736} y2={206} stroke={GND_COL} strokeWidth={1.8} />
            <line x1={769} y1={220} x2={769} y2={266} stroke={GND_COL} strokeWidth={1.8} />
            <Gnd x={769} y={266} label="GND" />
            <line x1={802} y1={124} x2={818} y2={124} stroke={GND_COL} strokeWidth={2.4} />
            <Dot x={812} y={124} color={GND_COL} />
            <line x1={812} y1={124} x2={812} y2={156} stroke={WIRE} strokeWidth={1.6} />
            <CapV cx={812} cy={172} refDes="C7" val="10µF" />
            <line x1={812} y1={188} x2={812} y2={266} stroke={GND_COL} strokeWidth={1.6} />
            <Gnd x={812} y={266} />
            <ResH cx={840} cy={124} refDes="R8" val="0Ω 断开" color={WARN} />
          </g>

          {/* Module F: Ferrite Bead pi-Filter -> AVDD_3V3 */}
          <g {...gProps('blk-filt')}>
            <ZoneBox show={showZones} x={850} y={32} w={120} h={286} label="F · 模拟滤波" color={GND_COL} active={isActive('blk-filt')} />
            <line x1={862} y1={124} x2={882} y2={124} stroke={GND_COL} strokeWidth={2.2} />
            <Dot x={872} y={124} color={GND_COL} />
            <line x1={872} y1={124} x2={872} y2={76} stroke={GND_COL} strokeWidth={2} />
            <text x={872} y={66} textAnchor="middle" fill={GND_COL} fontSize={9} fontFamily="var(--font-mono)" fontWeight={700}>+3V3_DIG</text>
            <InductorH cx={908} cy={124} refDes="FB1" val="600Ω" core={false} />
            <line x1={934} y1={124} x2={966} y2={124} stroke={SIG} strokeWidth={2.2} />
            <Dot x={946} y={124} color={SIG} />
            <line x1={946} y1={124} x2={946} y2={156} stroke={WIRE} strokeWidth={1.6} />
            <CapV cx={946} cy={172} refDes="C8/C9" val="10µF+0.1µF" labelLeft={true} />
            <line x1={946} y1={188} x2={946} y2={266} stroke={SIG} strokeWidth={1.6} />
            <Gnd x={946} y={266} label="AGND" color={SIG} />
            <text x={946} y={108} textAnchor="middle" fill={SIG} fontSize={8.5} fontFamily="var(--font-mono)" fontWeight={700}>AVDD_3V3</text>
          </g>

          {/* Bottom Ground Domain Star-Tie Footer */}
          <rect x={160} y={332} width={660} height={36} rx={6} fill={ELEV} stroke={MUTED} strokeWidth={1.2} />
          <text x={490} y={354} textAnchor="middle" fill={WIRE} fontSize={10} fontFamily="var(--font-mono)">
            接地分域星型汇合：PGND (大脉冲开关地) ──[ 0Ω R9 单点 ]── GND (数字地) ──[ 0Ω 单点 ]── AGND (模拟地)
          </text>
        </svg>
      );

    /* =====================================================================
     * SYS-02: USB-C + Li-Ion Power Path + STM32 Minimum System (6 blocks)
     * ===================================================================== */
    case 'comp-mcu-usbc-powerpath':
      return (
        <svg viewBox="0 0 980 390" role="img" aria-label="USB-C 路径管理与 STM32 最小系统联合原理图">
          {/* A: 24-Pin Full-Featured USB-C Entry */}
          <g {...gProps('blk-usbc')}>
            <ZoneBox show={showZones} x={10} y={28} w={158} h={298} label="A · 24P 全功能 USB-C" color={PWR} active={isActive('blk-usbc')} />
            <g data-schematic-part="J1">
              <rect x={16} y={54} width={64} height={196} rx={5} fill={ELEV} stroke={PWR} strokeWidth={1.8} />
              <text x={48} y={69} textAnchor="middle" fill={WIRE} fontSize={9} fontFamily="var(--font-mono)" fontWeight={700}>J1 · 24P</text>
              <text className="svg-part-val" x={48} y={80} textAnchor="middle" fill={PWR} fontSize={6.8} fontFamily="var(--font-mono)">全功能 USB-C</text>
              <text x={77} y={97} textAnchor="end" fill={PWR} fontSize={6.7} fontFamily="var(--font-mono)">VBUS ×4</text>
              <text x={77} y={124} textAnchor="end" fill={SIG} fontSize={6.7} fontFamily="var(--font-mono)">CC1 A5</text>
              <text x={77} y={142} textAnchor="end" fill={SIG} fontSize={6.7} fontFamily="var(--font-mono)">CC2 B5</text>
              <text x={77} y={166} textAnchor="end" fill={SIG} fontSize={6.7} fontFamily="var(--font-mono)">D+ A6=B6</text>
              <text x={77} y={179} textAnchor="end" fill={SIG} fontSize={6.7} fontFamily="var(--font-mono)">D- A7=B7</text>
              <text x={77} y={198} textAnchor="end" fill={MUTED} fontSize={6.6} fontFamily="var(--font-mono)">TX1/2 NC</text>
              <text x={77} y={211} textAnchor="end" fill={MUTED} fontSize={6.6} fontFamily="var(--font-mono)">RX1/2 NC</text>
              <text x={77} y={224} textAnchor="end" fill={MUTED} fontSize={6.6} fontFamily="var(--font-mono)">SBU1/2 NC</text>
              <text x={77} y={240} textAnchor="end" fill={GND_COL} fontSize={6.6} fontFamily="var(--font-mono)">GND×4+壳</text>
            </g>
            <line x1={48} y1={250} x2={48} y2={266} stroke={GND_COL} strokeWidth={1.5} />
            <Gnd x={48} y={266} />
            <line x1={80} y1={94} x2={168} y2={94} stroke={PWR} strokeWidth={2.4} />
            <text x={124} y={84} textAnchor="middle" fill={PWR} fontSize={7.2} fontFamily="var(--font-mono)" fontWeight={700}>VBUS (A4/9·B4/9)</text>
            <line x1={80} y1={122} x2={96} y2={122} stroke={SIG} strokeWidth={1.6} />
            <line x1={96} y1={122} x2={96} y2={142} stroke={SIG} strokeWidth={1.6} />
            <ResV cx={96} cy={164} refDes="R1" val="5.1k" labelLeft={false} />
            <line x1={96} y1={186} x2={96} y2={266} stroke={GND_COL} strokeWidth={1.5} />
            <Gnd x={96} y={266} />
            <line x1={80} y1={140} x2={134} y2={140} stroke={SIG} strokeWidth={1.6} />
            <line x1={134} y1={140} x2={134} y2={180} stroke={SIG} strokeWidth={1.6} />
            <ResV cx={134} cy={202} refDes="R2" val="5.1k" labelLeft={false} />
            <line x1={134} y1={224} x2={134} y2={266} stroke={GND_COL} strokeWidth={1.5} />
            <Gnd x={134} y={266} />
            <text x={89} y={298} textAnchor="middle" fill={SIG} fontSize={6.8} fontFamily="var(--font-mono)">D±→ESD→MCU PA11/12</text>
            <text x={89} y={311} textAnchor="middle" fill={MUTED} fontSize={6.6} fontFamily="var(--font-mono)">SS/SBU 本板置 NC(X)</text>
          </g>

          {/* B: Power Path + Charger */}
          <g {...gProps('blk-path')}>
            <ZoneBox show={showZones} x={170} y={28} w={204} h={298} label="B · 路径管理 & 充电" color={WARN} active={isActive('blk-path')} />
            <line x1={168} y1={94} x2={228} y2={94} stroke={PWR} strokeWidth={2.4} />
            <Dot x={198} y={94} color={PWR} />
            <DiodeH cx={246} cy={94} kind="schottky" refDes="D1" val="B5819W" color={PWR} />
            <line x1={264} y1={94} x2={382} y2={94} stroke={PWR} strokeWidth={2.4} />
            <text x={352} y={84} textAnchor="middle" fill={PWR} fontSize={8.5} fontFamily="var(--font-mono)" fontWeight={700}>VSYS</text>
            {/* PMOS Q1 from VBAT to VSYS */}
            <PmosH cx={312} cy={154} leftIsDrain={true} refDes="Q1" part="AO3401A" />
            <path d="M 340 154 L 354 154 L 354 94" fill="none" stroke={PWR} strokeWidth={2} />
            <Dot x={354} y={94} color={PWR} />
            {/* Gate tied to VBUS + R3 pulldown */}
            <path d="M 198 94 L 198 206 L 312 206 L 312 182" fill="none" stroke={WARN} strokeWidth={1.6} />
            <Dot x={198} y={206} color={WARN} />
            <line x1={198} y1={206} x2={198} y2={232} stroke={PWR} strokeWidth={1.6} />
            <Dot x={274} y={206} color={WARN} />
            <line x1={274} y1={206} x2={274} y2={222} stroke={WARN} strokeWidth={1.5} />
            <ResV cx={274} cy={244} refDes="R3" val="10k" labelLeft={false} />
            <Gnd x={274} y={266} />
            {/* Charger U1 + BAT J2 */}
            <g data-schematic-part="U1">
              <rect x={182} y={232} width={58} height={38} rx={5} fill={PANEL} stroke={SIG} strokeWidth={1.6} />
              <text x={211} y={248} textAnchor="middle" fill={SIG} fontSize={9} fontFamily="var(--font-mono)" fontWeight={700}>U1 CHG</text>
              <text className="svg-part-val" x={211} y={261} textAnchor="middle" fill={MUTED} fontSize={7.2} fontFamily="var(--font-mono)">TP4056</text>
            </g>
            <path d="M 240 250 L 252 250 L 252 154 L 284 154" fill="none" stroke={GND_COL} strokeWidth={1.8} />
            <Dot x={252} y={250} color={GND_COL} />
            <path d="M 252 250 L 252 288 L 338 288 L 338 268" fill="none" stroke={GND_COL} strokeWidth={1.6} />
            <text x={252} y={144} textAnchor="middle" fill={GND_COL} fontSize={8} fontFamily="var(--font-mono)">VBAT</text>
            <g data-schematic-part="J2">
              <rect x={316} y={232} width={44} height={36} rx={4} fill={ELEV} stroke={GND_COL} strokeWidth={1.6} />
              <text x={338} y={249} textAnchor="middle" fill={GND_COL} fontSize={8.5} fontFamily="var(--font-mono)" fontWeight={700}>J2 BAT</text>
              <text className="svg-part-val" x={338} y={261} textAnchor="middle" fill={MUTED} fontSize={7} fontFamily="var(--font-mono)">3.7V</text>
            </g>
          </g>

          {/* C: LDO 3V3 + VDDA */}
          <g {...gProps('blk-ldo33')}>
            <ZoneBox show={showZones} x={382} y={28} w={156} h={298} label="C · LDO & VDDA" color={SIG} active={isActive('blk-ldo33')} />
            <line x1={382} y1={94} x2={410} y2={94} stroke={PWR} strokeWidth={2.4} />
            <CapV cx={396} cy={140} refDes="C1" val="10µF" />
            <line x1={396} y1={94} x2={396} y2={124} stroke={WIRE} strokeWidth={1.5} />
            <line x1={396} y1={156} x2={396} y2={266} stroke={GND_COL} strokeWidth={1.5} />
            <Gnd x={396} y={266} />
            <g data-schematic-part="U2">
              <rect x={410} y={76} width={54} height={54} rx={6} fill={PANEL} stroke={SIG} strokeWidth={1.8} />
              <text x={437} y={100} textAnchor="middle" fill={SIG} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>U2 LDO</text>
              <text className="svg-part-val" x={437} y={114} textAnchor="middle" fill={MUTED} fontSize={7} fontFamily="var(--font-mono)">RT9013</text>
            </g>
            <line x1={437} y1={130} x2={437} y2={266} stroke={GND_COL} strokeWidth={1.5} />
            <Gnd x={437} y={266} />
            <line x1={464} y1={94} x2={618} y2={94} stroke={GND_COL} strokeWidth={2.4} />
            <Dot x={488} y={94} color={GND_COL} />
            <text x={556} y={84} textAnchor="middle" fill={GND_COL} fontSize={8.5} fontFamily="var(--font-mono)" fontWeight={700}>+3V3 (VDD)</text>
            <line x1={488} y1={94} x2={488} y2={140} stroke={GND_COL} strokeWidth={1.6} />
            <InductorH cx={514} cy={140} refDes="FB1" val="600Ω" core={false} />
            <line x1={540} y1={140} x2={618} y2={140} stroke={SIG} strokeWidth={1.8} />
            <text x={578} y={132} textAnchor="middle" fill={SIG} fontSize={8} fontFamily="var(--font-mono)">VDDA</text>
          </g>

          {/* D: Reset + Debounce */}
          <g {...gProps('blk-rst')}>
            <ZoneBox show={showZones} x={544} y={168} w={66} h={158} label="D · 复位" color={WARN} active={isActive('blk-rst')} />
            <line x1={570} y1={188} x2={586} y2={188} stroke={GND_COL} strokeWidth={1.8} />
            <text x={589} y={193} fill={GND_COL} fontSize={7} fontFamily="var(--font-mono)" fontWeight={700}>3V3</text>
            <ResV cx={578} cy={210} refDes="R4" val="10k" labelLeft={true} />
            <line x1={578} y1={230} x2={578} y2={242} stroke={WARN} strokeWidth={1.5} />
            <Dot x={578} y={236} color={WARN} />
            <line x1={578} y1={236} x2={618} y2={236} stroke={WARN} strokeWidth={1.8} />
            <CapV cx={578} cy={258} refDes="C4" val="100n" labelLeft={true} />
            <line x1={578} y1={274} x2={578} y2={288} stroke={GND_COL} strokeWidth={1.5} />
            <Gnd x={578} y={288} />
            <text x={598} y={228} textAnchor="middle" fill={WARN} fontSize={7.5} fontFamily="var(--font-mono)">NRST</text>
          </g>

          {/* Central MCU Body */}
          <g data-schematic-part="U3">
            <rect x={618} y={70} width={156} height={214} rx={8} fill={PANEL} stroke={SIG} strokeWidth={2.2} />
            <text x={696} y={94} textAnchor="middle" fill={WIRE} fontSize={11.5} fontFamily="var(--font-mono)" fontWeight={700}>U3 · STM32 MCU</text>
            <text className="svg-part-val" x={696} y={108} textAnchor="middle" fill={MUTED} fontSize={7.4} fontFamily="var(--font-mono)">STM32F407 / F411</text>
            <text x={626} y={98} fill={GND_COL} fontSize={8.5} fontFamily="var(--font-mono)">VDD</text>
            <text x={626} y={144} fill={SIG} fontSize={8.5} fontFamily="var(--font-mono)">VDDA</text>
            <text x={626} y={240} fill={WARN} fontSize={8.5} fontFamily="var(--font-mono)">NRST</text>
            <text x={766} y={120} textAnchor="end" fill={SIG} fontSize={8.5} fontFamily="var(--font-mono)">OSC_IN</text>
            <text x={766} y={154} textAnchor="end" fill={SIG} fontSize={8.5} fontFamily="var(--font-mono)">OSC_OUT</text>
            <text x={766} y={200} textAnchor="end" fill={WARN} fontSize={8.5} fontFamily="var(--font-mono)">VCAP</text>
            <text x={766} y={246} textAnchor="end" fill={MUTED} fontSize={8.5} fontFamily="var(--font-mono)">BOOT0</text>
            <text x={696} y={274} textAnchor="middle" fill={GND_COL} fontSize={8.5} fontFamily="var(--font-mono)">SWDIO / SWCLK / PA</text>
          </g>

          {/* E: Crystal + VCAP + BOOT0 */}
          <g {...gProps('blk-xtal')}>
            <ZoneBox show={showZones} x={782} y={28} w={188} h={246} label="E · 晶振 / VCAP / BOOT" color={SIG} active={isActive('blk-xtal')} />
            <line x1={774} y1={116} x2={836} y2={116} stroke={SIG} strokeWidth={1.6} />
            <line x1={774} y1={150} x2={836} y2={150} stroke={SIG} strokeWidth={1.6} />
            <g data-schematic-part="Y1">
              <rect x={836} y={108} width={16} height={50} rx={2} fill={ELEV} stroke={SIG} strokeWidth={1.8} />
              <text x={858} y={132} fill={WIRE} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>Y1 晶振</text>
              <text className="svg-part-val" x={858} y={144} fill={SIG} fontSize={7.4} fontFamily="var(--font-mono)">8MHz</text>
            </g>
            <Dot x={798} y={116} color={SIG} />
            <Dot x={824} y={150} color={SIG} />
            <line x1={798} y1={116} x2={798} y2={152} stroke={WIRE} strokeWidth={1.3} />
            <g data-schematic-part="C5">
              <CapV cx={798} cy={168} color={SIG} />
            </g>
            <Gnd x={798} y={184} />
            <line x1={824} y1={150} x2={824} y2={152} stroke={WIRE} strokeWidth={1.3} />
            <CapV cx={824} cy={168} refDes="C5/C6" val="18pF" color={SIG} />
            <Gnd x={824} y={184} />
            {/* VCAP cap to GND */}
            <line x1={774} y1={196} x2={902} y2={196} stroke={WARN} strokeWidth={1.8} />
            <CapV cx={902} cy={214} refDes="C7" val="2.2µF" color={WARN} />
            <line x1={902} y1={230} x2={902} y2={244} stroke={GND_COL} strokeWidth={1.5} />
            <Gnd x={902} y={244} />
            {/* BOOT0 pulldown */}
            <line x1={774} y1={242} x2={822} y2={242} stroke={MUTED} strokeWidth={1.6} />
            <ResH cx={844} cy={242} refDes="R6" val="10k" color={MUTED} />
            <path d="M 866 242 L 878 242 L 878 250" fill="none" stroke={GND_COL} strokeWidth={1.5} />
            <Gnd x={878} y={250} />
          </g>

          {/* F: SWD + Heartbeat LED */}
          <g {...gProps('blk-swd')}>
            <ZoneBox show={showZones} x={614} y={292} w={356} h={78} label="F · SWD 调试 & 心跳 LED" color={GND_COL} active={isActive('blk-swd')} />
            <line x1={696} y1={284} x2={696} y2={318} stroke={GND_COL} strokeWidth={1.8} />
            <g data-schematic-part="J3">
              <rect x={636} y={318} width={156} height={38} rx={5} fill={ELEV} stroke={GND_COL} strokeWidth={1.8} />
              <text x={714} y={341} textAnchor="middle" fill={GND_COL} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>J3 · SWD (VTref/DIO/CLK/GND)</text>
            </g>
            <path d="M 742 284 L 742 308 L 814 308 L 814 336 L 832 336" fill="none" stroke={SIG} strokeWidth={1.6} />
            <ResH cx={854} cy={336} refDes="R9" val="1k" />
            <line x1={876} y1={336} x2={894} y2={336} stroke={SIG} strokeWidth={1.6} />
            <DiodeH cx={912} cy={336} kind="led" refDes="LED1" val="绿" color={WARN} />
            <path d="M 930 336 L 942 336 L 942 348" fill="none" stroke={GND_COL} strokeWidth={1.5} />
            <Gnd x={942} y={348} />
          </g>

          {/* 24-Pin Full-Featured USB-C Pinout Legend */}
          <g>
            <rect x={10} y={334} width={596} height={42} rx={6} fill={ELEV} stroke={SIG} strokeWidth={1} strokeOpacity={0.45} />
            <text x={22} y={351} fill={WIRE} fontSize={7.8} fontFamily="var(--font-mono)">
              24P 全功能座：VBUS(A4/A9/B4/B9) · GND(A1/A12/B1/B12+壳) · CC1(A5)/CC2(B5) 独立 5.1kΩ · D+(A6=B6)/D-(A7=B7)→ESD→MCU
            </text>
            <text x={22} y={367} fill={MUTED} fontSize={7.6} fontFamily="var(--font-mono)">
              高速/辅助：TX1±(A2/A3)·RX1±(B11/B10)·TX2±(B2/B3)·RX2±(A11/A10)·SBU1/2(A8/B8) — 本板仅 USB2.0 置 NC，USB3 须配 MUX+100nF
            </text>
          </g>
        </svg>
      );

    /* =====================================================================
     * SYS-03: ATE Programmable Anti-Backfeed Supply + Level-Shifted IO
     * ===================================================================== */
    case 'comp-ate-prog-port':
      return (
        <svg viewBox="0 0 980 370" role="img" aria-label="ATE 可编程防倒灌供电与显式方向 IO 通道联合原理图">
          {/* A: I2C DAC */}
          <g {...gProps('blk-dac')}>
            <ZoneBox show={showZones} x={14} y={28} w={218} h={168} label="A · I2C DAC 偏置注入" color={SIG} active={isActive('blk-dac')} />
            <g data-schematic-part="U1">
              <rect x={30} y={82} width={104} height={68} rx={7} fill={PANEL} stroke={SIG} strokeWidth={2} />
              <text x={82} y={108} textAnchor="middle" fill={SIG} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>U1 · DAC</text>
              <text x={82} y={123} textAnchor="middle" fill={MUTED} fontSize={8.5} fontFamily="var(--font-mono)">I2C 控偏置</text>
              <text className="svg-part-val" x={82} y={137} textAnchor="middle" fill={SIG} fontSize={7.2} fontFamily="var(--font-mono)">MCP4725</text>
            </g>
            <line x1={134} y1={116} x2={166} y2={116} stroke={SIG} strokeWidth={1.8} />
            <ResH cx={188} cy={116} refDes="R3" val="12k" color={SIG} />
            <line x1={210} y1={116} x2={252} y2={116} stroke={SIG} strokeWidth={1.8} />
          </g>

          {/* B: Anti-Backfeed LDO */}
          <g {...gProps('blk-ldodut')}>
            <ZoneBox show={showZones} x={235} y={28} w={255} h={168} label="B · 防倒灌可调 LDO" color={PWR} active={isActive('blk-ldodut')} labelPos="top-right" />
            <Vcc x={338} y={56} label="+5V_IN" />
            <line x1={338} y1={56} x2={338} y2={68} stroke={PWR} strokeWidth={2} />
            <g data-schematic-part="U2">
              <rect x={286} y={68} width={114} height={84} rx={7} fill={PANEL} stroke={PWR} strokeWidth={2} />
              <text x={343} y={84} textAnchor="middle" fill={PWR} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>U2 · 防倒灌 LDO</text>
              <text x={343} y={110} textAnchor="middle" fill={MUTED} fontSize={8}>TPS73101</text>
              <text x={294} y={120} fill={SIG} fontSize={8.5} fontFamily="var(--font-mono)">FB</text>
              <text x={392} y={100} textAnchor="end" fill={GND_COL} fontSize={8.5} fontFamily="var(--font-mono)">OUT</text>
            </g>
            <line x1={252} y1={116} x2={286} y2={116} stroke={SIG} strokeWidth={1.8} />
            <Dot x={264} y={116} color={SIG} />
            <line x1={400} y1={96} x2={498} y2={96} stroke={PWR} strokeWidth={2.6} />
            <Dot x={442} y={96} color={PWR} />
            <line x1={442} y1={96} x2={442} y2={132} stroke={SIG} strokeWidth={1.4} />
            <ResH cx={420} cy={132} refDes="R1" val="10k" labelBelow={true} />
            <path d="M 398 132 L 264 132 L 264 116" fill="none" stroke={SIG} strokeWidth={1.4} />
            <Dot x={264} y={132} color={SIG} />
            <ResV cx={264} cy={154} refDes="R2" val="8.2k" labelLeft={true} />
            <Gnd x={264} y={176} />
          </g>

          {/* C: High-Side Kelvin Current Sense */}
          <g {...gProps('blk-csense')}>
            <ZoneBox show={showZones} x={500} y={28} w={236} h={168} label="C · 高边电流采样" color={GND_COL} active={isActive('blk-csense')} />
            <line x1={498} y1={96} x2={582} y2={96} stroke={PWR} strokeWidth={2.6} />
            <ResH cx={604} cy={96} refDes="R_SHUNT" val="100mΩ" color={WARN} />
            <line x1={626} y1={96} x2={750} y2={96} stroke={PWR} strokeWidth={2.6} />
            <text x={706} y={84} textAnchor="middle" fill={PWR} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>V_DUT</text>
            <g data-schematic-part="U3">
              <rect x={552} y={132} width={116} height={46} rx={6} fill={PANEL} stroke={GND_COL} strokeWidth={1.8} />
              <text x={610} y={154} textAnchor="middle" fill={GND_COL} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>U3 · INA180 → ADC</text>
              <text className="svg-part-val" x={610} y={168} textAnchor="middle" fill={MUTED} fontSize={7.2} fontFamily="var(--font-mono)">INA180A3 (100×)</text>
            </g>
            <line x1={584} y1={96} x2={584} y2={132} stroke={GND_COL} strokeWidth={1.3} strokeDasharray="3 2" />
            <line x1={624} y1={96} x2={624} y2={132} stroke={GND_COL} strokeWidth={1.3} strokeDasharray="3 2" />
          </g>

          {/* Tracking rail tie V_DUT -> U4.VCCB */}
          <Dot x={696} y={96} color={PWR} />
          <path d="M 696 96 L 696 248 L 626 248" fill="none" stroke={PWR} strokeWidth={1.8} strokeDasharray="5 3" />
          <text x={688} y={238} textAnchor="end" fill={PWR} fontSize={8} fontFamily="var(--font-mono)">跟踪供电 VCCB</text>

          {/* D: Explicit DIR + I_off Level Shifter */}
          <g {...gProps('blk-shift')}>
            <ZoneBox show={showZones} x={242} y={208} w={494} h={138} label="D · 显式 DIR + I_off 电平转换" color={SIG} active={isActive('blk-shift')} />
            <text x={260} y={278} fill={SIG} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>MCU_IO (+3V3)</text>
            <line x1={352} y1={274} x2={446} y2={274} stroke={SIG} strokeWidth={2} />
            <g data-schematic-part="U4">
              <rect x={446} y={232} width={180} height={82} rx={7} fill={PANEL} stroke={SIG} strokeWidth={2} />
              <text x={536} y={260} textAnchor="middle" fill={SIG} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>U4 · 74LVC1T45</text>
              <text x={536} y={278} textAnchor="middle" fill={GND_COL} fontSize={8.5} fontFamily="var(--font-mono)">显式 DIR + I_off 掉电隔离</text>
              <text x={456} y={278} fill={SIG} fontSize={8.5} fontFamily="var(--font-mono)">A</text>
              <text x={616} y={252} textAnchor="end" fill={PWR} fontSize={7.5} fontFamily="var(--font-mono)">VCCB</text>
              <text x={616} y={278} textAnchor="end" fill={PWR} fontSize={8.5} fontFamily="var(--font-mono)">B</text>
              <text x={456} y={302} fill={WARN} fontSize={8} fontFamily="var(--font-mono)">DIR</text>
            </g>
            <line x1={352} y1={298} x2={446} y2={298} stroke={WARN} strokeWidth={1.6} />
            <line x1={626} y1={274} x2={750} y2={274} stroke={PWR} strokeWidth={2} />
          </g>

          {/* E: Contention Series Resistor + ESD + DUT Connector */}
          <g {...gProps('blk-prot')}>
            <ZoneBox show={showZones} x={748} y={28} w={218} h={318} label="E · 防顶牛 & ESD & 端口" color={WARN} active={isActive('blk-prot')} />
            <line x1={750} y1={96} x2={896} y2={96} stroke={PWR} strokeWidth={2.6} />
            <line x1={750} y1={274} x2={766} y2={274} stroke={PWR} strokeWidth={2} />
            <ResH cx={788} cy={274} refDes="R4" val="330Ω" color={WARN} />
            <line x1={810} y1={274} x2={896} y2={274} stroke={PWR} strokeWidth={2} />
            <Dot x={852} y={274} color={WARN} />
            <line x1={852} y1={274} x2={852} y2={288} stroke={WARN} strokeWidth={1.6} />
            <DiodeV cx={852} cy={306} kind="tvs" refDes="D1" val="5V" labelLeft={true} color={WARN} />
            <Gnd x={852} y={324} />
            <g data-schematic-part="J1">
              <rect x={896} y={64} width={54} height={252} rx={6} fill={ELEV} stroke={PWR} strokeWidth={2} />
              <text x={923} y={180} textAnchor="middle" fill={WIRE} fontSize={10.5} fontFamily="var(--font-mono)" fontWeight={700}>J1</text>
              <text x={923} y={196} textAnchor="middle" fill={PWR} fontSize={8.5} fontFamily="var(--font-mono)">DUT</text>
              <text x={923} y={210} textAnchor="middle" fill={MUTED} fontSize={8} fontFamily="var(--font-mono)">接插件</text>
            </g>
          </g>
        </svg>
      );

    /* =====================================================================
     * SYS-04: Half-Bridge Bootstrap + Low-Side Shunt Hardware OCP Latch
     * ===================================================================== */
    case 'comp-halfbridge-ocp-drive':
      return (
        <svg viewBox="0 0 980 380" role="img" aria-label="半桥自举驱动与硬件过流关断联锁联合原理图">
          {/* A: Driver + Bootstrap */}
          <g {...gProps('blk-drv')}>
            <ZoneBox show={showZones} x={240} y={8} w={420} h={222} label="A · 半桥驱动 + 自举升压 + 快关网络" color={SIG} active={isActive('blk-drv')} />
            <Vcc x={330} y={58} label="+12V_DRV" />
            <Dot x={330} y={58} color={PWR} />
            <line x1={330} y1={58} x2={330} y2={76} stroke={PWR} strokeWidth={1.8} />
            <line x1={330} y1={58} x2={420} y2={58} stroke={PWR} strokeWidth={1.8} />
            <DiodeH cx={438} cy={58} kind="schottky" refDes="D_BOOT" val="ES1D" color={WARN} />
            <line x1={456} y1={58} x2={494} y2={58} stroke={WARN} strokeWidth={1.8} />
            <g data-schematic-part="U1">
              <rect x={264} y={76} width={132} height={134} rx={7} fill={PANEL} stroke={SIG} strokeWidth={2} />
              <text x={330} y={102} textAnchor="middle" fill={SIG} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>U1 · IR2104</text>
              <text x={272} y={134} fill={SIG} fontSize={8.5} fontFamily="var(--font-mono)">PWM</text>
              <text x={272} y={182} fill={WARN} fontSize={8.5} fontFamily="var(--font-mono)">SD#</text>
              <text x={388} y={102} textAnchor="end" fill={WARN} fontSize={8.5} fontFamily="var(--font-mono)">VB</text>
              <text x={388} y={128} textAnchor="end" fill={SIG} fontSize={8.5} fontFamily="var(--font-mono)">HO</text>
              <text x={388} y={158} textAnchor="end" fill={PWR} fontSize={8.5} fontFamily="var(--font-mono)">VS</text>
              <text x={388} y={196} textAnchor="end" fill={SIG} fontSize={8.5} fontFamily="var(--font-mono)">LO</text>
            </g>
            <line x1={396} y1={98} x2={494} y2={98} stroke={WARN} strokeWidth={1.6} />
            <Dot x={494} y={98} color={WARN} />
            <line x1={494} y1={58} x2={494} y2={120} stroke={WARN} strokeWidth={1.6} />
            <CapV cx={494} cy={136} refDes="C_BOOT" val="470n/25V" labelLeft={true} color={WARN} />
            <line x1={494} y1={152} x2={494} y2={154} stroke={PWR} strokeWidth={1.6} />
            <Dot x={494} y={154} color={PWR} />
            <line x1={396} y1={154} x2={754} y2={154} stroke={PWR} strokeWidth={2.2} />
            <line x1={396} y1={124} x2={562} y2={124} stroke={SIG} strokeWidth={1.8} />
            <ResH cx={584} cy={124} refDes="R_G1" labelBelow={true} />
            <text className="svg-part-val" x={604} y={144} textAnchor="start" fill={SIG} fontSize={7.2} fontFamily="var(--font-mono)">10Ω</text>
            <Dot x={552} y={124} color={WARN} />
            <path d="M 552 124 L 552 94 L 566 94" fill="none" stroke={WARN} strokeWidth={1.4} />
            <DiodeH cx={584} cy={94} reverse={true} refDes="D_OFF" color={WARN} />
            <text className="svg-part-val" x={584} y={69} textAnchor="middle" fill={WARN} fontSize={7.2} fontFamily="var(--font-mono)">1N4148W</text>
            <path d="M 602 94 L 616 94 L 616 124" fill="none" stroke={WARN} strokeWidth={1.4} />
            <Dot x={616} y={124} color={WARN} />
            <line x1={606} y1={124} x2={720} y2={124} stroke={SIG} strokeWidth={1.8} />
            <line x1={396} y1={196} x2={562} y2={196} stroke={SIG} strokeWidth={1.8} />
            <ResH cx={584} cy={196} refDes="R_G2" val="10Ω" />
            <line x1={606} y1={196} x2={720} y2={196} stroke={SIG} strokeWidth={1.8} />
            <line x1={182} y1={130} x2={264} y2={130} stroke={SIG} strokeWidth={1.8} />
            <text x={176} y={134} textAnchor="end" fill={SIG} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>MCU_PWM</text>
          </g>

          {/* B: Power Half-Bridge */}
          <g {...gProps('blk-bridge')}>
            <ZoneBox show={showZones} x={674} y={8} w={290} h={234} label="B · 半桥功率管 & 母线储能" color={PWR} active={isActive('blk-bridge')} />
            <Vcc x={754} y={54} label="+VBUS" color={WARN} />
            <line x1={754} y1={54} x2={754} y2={90} stroke={WARN} strokeWidth={2.4} />
            <NmosSym cx={746} cy={116} refDes="Q1" part="高边" />
            <line x1={754} y1={142} x2={754} y2={162} stroke={PWR} strokeWidth={2.4} />
            <Dot x={754} y={154} color={PWR} />
            <line x1={754} y1={154} x2={904} y2={154} stroke={PWR} strokeWidth={2.6} />
            <text x={910} y={158} fill={PWR} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>SW→LOAD</text>
            <NmosSym cx={746} cy={188} refDes="Q2" part="低边" />
            <line x1={754} y1={214} x2={754} y2={270} stroke={WIRE} strokeWidth={2.4} />
            <Dot x={754} y={66} color={WARN} />
            <line x1={754} y1={66} x2={862} y2={66} stroke={WARN} strokeWidth={1.8} />
            <CapV cx={862} cy={104} polarized={true} refDes="C_BUS" val="470µF/50V" color={PWR} />
            <line x1={862} y1={66} x2={862} y2={88} stroke={WARN} strokeWidth={1.6} />
            <line x1={862} y1={120} x2={862} y2={136} stroke={GND_COL} strokeWidth={1.6} />
            <Gnd x={862} y={136} />
          </g>

          {/* C: Low-Side Shunt + LEB Filter */}
          <g {...gProps('blk-shunt')}>
            <ZoneBox show={showZones} x={526} y={248} w={280} h={118} label="C · 低边采样 & 消隐滤波" color={WARN} active={isActive('blk-shunt')} labelPos="bottom-left" />
            <Dot x={754} y={270} color={WARN} />
            <ResV cx={754} cy={292} refDes="R_S" val="10mΩ" color={WARN} />
            <line x1={754} y1={314} x2={754} y2={332} stroke={GND_COL} strokeWidth={2} />
            <Gnd x={754} y={332} label="PGND" />
            <line x1={754} y1={270} x2={682} y2={270} stroke={WARN} strokeWidth={1.6} />
            <ResH cx={660} cy={270} refDes="R_F" val="100Ω" color={WARN} />
            <line x1={638} y1={270} x2={504} y2={270} stroke={WARN} strokeWidth={1.6} />
            <Dot x={592} y={270} color={WARN} />
            <CapV cx={592} cy={302} refDes="C_F" val="1nF" labelLeft={true} />
            <line x1={592} y1={270} x2={592} y2={286} stroke={WIRE} strokeWidth={1.5} />
            <line x1={592} y1={318} x2={592} y2={332} stroke={GND_COL} strokeWidth={1.5} />
            <Gnd x={592} y={332} />
          </g>

          {/* D: Hysteresis Comparator Hardware OCP -> SD# */}
          <g {...gProps('blk-ocp')}>
            <ZoneBox show={showZones} x={24} y={240} w={486} h={126} label="D · 比较器硬件过流保护 → 拉低 SD# 关断" color={WARN} active={isActive('blk-ocp')} />
            <OpAmpSym x={346} cy={296} plusOnTop={false} label="U2" />
            <text x={320} y={316} textAnchor="end" fill={SIG} fontSize={9} fontFamily="var(--font-mono)">V_REF</text>
            <line x1={326} y1={312} x2={346} y2={312} stroke={SIG} strokeWidth={1.6} />
            {/* Sense signal enters inverting (-) input at (346, 280) */}
            <path d="M 504 270 L 504 260 L 310 260 L 310 280 L 346 280" fill="none" stroke={WARN} strokeWidth={1.6} />
            {/* Output drives U1.SD# low when OCP trips */}
            <path d="M 408 296 L 444 296 L 444 344 L 210 344 L 210 178 L 264 178" fill="none" stroke={WARN} strokeWidth={2} />
            <text x={202} y={222} textAnchor="end" fill={WARN} fontSize={8.5} fontFamily="var(--font-mono)" fontWeight={700}>OCP_TRIP#</text>
          </g>
        </svg>
      );

    /* =====================================================================
     * SYS-05: Precision Sensor Analog AFE Chain (5 blocks)
     * ===================================================================== */
    case 'comp-sensor-afe-chain':
      return (
        <svg viewBox="0 0 980 370" role="img" aria-label="微弱传感器精密模拟采集全链路联合原理图">
          {/* E: Top Clean AVDD Cap Multiplier */}
          <g {...gProps('blk-avdd')}>
            <ZoneBox show={showZones} x={180} y={14} w={620} h={92} label="E · 电容倍增低噪模拟供电 (+5V_SW → 洁净 AVDD)" color={GND_COL} active={isActive('blk-avdd')} />
            <text x={198} y={66} fill={PWR} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>+5V_SW</text>
            <line x1={250} y1={62} x2={482} y2={62} stroke={PWR} strokeWidth={2} />
            <Dot x={290} y={62} color={PWR} />
            <ResH cx={332} cy={80} refDes="R_B" val="1k" labelBelow={false} />
            <path d="M 290 62 L 290 80 L 310 80" fill="none" stroke={PWR} strokeWidth={1.5} />
            <line x1={354} y1={80} x2={448} y2={80} stroke={SIG} strokeWidth={1.5} />
            <text data-schematic-part="C_B / R_STOP" x={400} y={96} textAnchor="middle" fill={GND_COL} fontSize={8} fontFamily="var(--font-mono)">C_B<tspan className="svg-part-val"> 47µF</tspan> + R_STOP</text>
            <NpnSym cx={472} cy={70} refDes="Q1" part="BC847C" />
            <line x1={482} y1={94} x2={610} y2={94} stroke={GND_COL} strokeWidth={2} />
            <text x={678} y={70} textAnchor="middle" fill={GND_COL} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>→ 低噪 LDO → AVDD</text>
          </g>

          {/* A: Bridge + RFI */}
          <g {...gProps('blk-bridge')}>
            <ZoneBox show={showZones} x={12} y={120} w={236} h={226} label="A · 电桥 & RFI 滤波" color={PWR} active={isActive('blk-bridge')} labelPos="top-right" />
            <Vcc x={74} y={160} label="V_EXC" />
            <line x1={74} y1={160} x2={74} y2={174} stroke={PWR} strokeWidth={1.6} />
            <g data-schematic-part="BRIDGE">
              <polygon points="74,174 114,224 74,274 34,224" fill={PANEL} stroke={PWR} strokeWidth={2} />
              <text x={74} y={228} textAnchor="middle" fill={WIRE} fontSize={9} fontFamily="var(--font-mono)" fontWeight={700}>BRIDGE</text>
            </g>
            <line x1={74} y1={274} x2={74} y2={304} stroke={GND_COL} strokeWidth={1.6} />
            <Gnd x={74} y={304} />
            <path d="M 114 224 L 136 224 L 136 196 L 150 196" fill="none" stroke={SIG} strokeWidth={1.6} />
            <path d="M 34 224 L 22 224 L 22 292 L 136 292 L 136 254 L 150 254" fill="none" stroke={SIG} strokeWidth={1.6} />
            <ResH cx={172} cy={196} refDes="R_F1" val="1k" />
            <ResH cx={172} cy={254} refDes="R_F2" val="1k" labelBelow={true} />
            <line x1={194} y1={196} x2={264} y2={196} stroke={SIG} strokeWidth={1.6} />
            <line x1={194} y1={254} x2={264} y2={254} stroke={SIG} strokeWidth={1.6} />
            <Dot x={208} y={196} color={GND_COL} />
            <Dot x={208} y={254} color={GND_COL} />
            <CapV cx={208} cy={225} refDes="C_DIFF" val="10nF" color={GND_COL} />
            <line x1={208} y1={196} x2={208} y2={209} stroke={GND_COL} strokeWidth={1.4} />
            <line x1={208} y1={241} x2={208} y2={254} stroke={GND_COL} strokeWidth={1.4} />
          </g>

          {/* B: InAmp + REF Buffer */}
          <g {...gProps('blk-ina')}>
            <ZoneBox show={showZones} x={256} y={120} w={224} h={226} label="B · 仪表放大 + REF 缓冲" color={SIG} active={isActive('blk-ina')} />
            <g data-schematic-part="U1">
              <rect x={264} y={172} width={132} height={106} rx={7} fill={PANEL} stroke={SIG} strokeWidth={2} />
              <text x={330} y={208} textAnchor="middle" fill={SIG} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>U1 · INA333</text>
              <text x={330} y={224} textAnchor="middle" fill={MUTED} fontSize={8.5} fontFamily="var(--font-mono)">高 CMRR 差分</text>
              <text x={272} y={200} fill={PWR} fontSize={8.5} fontFamily="var(--font-mono)">IN+</text>
              <text x={272} y={258} fill={SIG} fontSize={8.5} fontFamily="var(--font-mono)">IN−</text>
              <text x={388} y={228} textAnchor="end" fill={GND_COL} fontSize={8.5} fontFamily="var(--font-mono)">OUT</text>
            </g>
            <ResH cx={316} cy={306} refDes="R_G" val="499Ω" labelBelow={true} color={WARN} />
            <path d="M 294 306 L 288 306 L 288 278" fill="none" stroke={WARN} strokeWidth={1.5} />
            <path d="M 338 306 L 344 306 L 344 278" fill="none" stroke={WARN} strokeWidth={1.5} />
            <OpAmpSym x={402} cy={306} label="U2" />
            <text x={392} y={294} textAnchor="end" fill={PWR} fontSize={7.5} fontFamily="var(--font-mono)">VREF/2</text>
            <line x1={394} y1={290} x2={402} y2={290} stroke={PWR} strokeWidth={1.4} />
            <path d="M 464 306 L 464 334 L 392 334 L 392 322 L 402 322" fill="none" stroke={PWR} strokeWidth={1.3} />
            <Dot x={464} y={306} color={PWR} />
            <path d="M 464 306 L 472 306 L 472 288 L 372 288 L 372 278" fill="none" stroke={PWR} strokeWidth={1.5} />
            <text x={432} y={268} textAnchor="middle" fill={PWR} fontSize={8} fontFamily="var(--font-mono)">REF 跟随</text>
            <line x1={396} y1={224} x2={492} y2={224} stroke={GND_COL} strokeWidth={2} />
          </g>

          {/* C: Sallen-Key LPF */}
          <g {...gProps('blk-lpf')}>
            <ZoneBox show={showZones} x={488} y={120} w={252} h={226} label="C · Sallen-Key 二阶滤波" color={GND_COL} active={isActive('blk-lpf')} />
            <line x1={492} y1={224} x2={504} y2={224} stroke={GND_COL} strokeWidth={1.8} />
            <ResH cx={526} cy={224} refDes="R1" val="10k" />
            <line x1={548} y1={224} x2={572} y2={224} stroke={GND_COL} strokeWidth={1.8} />
            <ResH cx={594} cy={224} refDes="R2" val="10k" />
            <line x1={616} y1={224} x2={654} y2={224} stroke={GND_COL} strokeWidth={1.8} />
            <Dot x={560} y={224} color={GND_COL} />
            <Dot x={632} y={224} color={GND_COL} />
            <CapV cx={632} cy={262} refDes="C2" val="10nF" labelLeft={true} />
            <line x1={632} y1={224} x2={632} y2={246} stroke={WIRE} strokeWidth={1.5} />
            <line x1={632} y1={278} x2={632} y2={304} stroke={GND_COL} strokeWidth={1.5} />
            <Gnd x={632} y={304} />
            <OpAmpSym x={654} cy={240} label="U3" />
            <line x1={716} y1={240} x2={754} y2={240} stroke={GND_COL} strokeWidth={2} />
            <path d="M 732 240 L 732 290 L 644 290 L 644 256 L 654 256" fill="none" stroke={GND_COL} strokeWidth={1.4} />
            <path d="M 560 224 L 560 166 L 624 166" fill="none" stroke={SIG} strokeWidth={1.5} />
            <CapH cx={640} cy={166} refDes="C1" val="22nF" color={SIG} />
            <path d="M 656 166 L 732 166 L 732 240" fill="none" stroke={SIG} strokeWidth={1.5} />
            <Dot x={732} y={240} color={GND_COL} />
          </g>

          {/* D: ADC Clamp */}
          <g {...gProps('blk-adc')}>
            <ZoneBox show={showZones} x={748} y={120} w={220} h={226} label="D · 隔离钳位 & ADC" color={WARN} active={isActive('blk-adc')} />
            <line x1={754} y1={240} x2={766} y2={240} stroke={GND_COL} strokeWidth={2} />
            <ResH cx={788} cy={240} refDes="R_ISO" val="47Ω" color={WARN} />
            <line x1={810} y1={240} x2={896} y2={240} stroke={GND_COL} strokeWidth={2} />
            <Dot x={834} y={240} color={GND_COL} />
            <CapV cx={834} cy={272} refDes="C_ADC" val="1nF" labelLeft={true} />
            <line x1={834} y1={240} x2={834} y2={256} stroke={WIRE} strokeWidth={1.5} />
            <line x1={834} y1={288} x2={834} y2={304} stroke={GND_COL} strokeWidth={1.5} />
            <Gnd x={834} y={304} />
            <Vcc x={872} y={178} label="AVDD" />
            <line x1={872} y1={178} x2={872} y2={186} stroke={PWR} strokeWidth={1.5} />
            <DiodeV cx={872} cy={204} kind="schottky" up={true} refDes="D1" val="BAT54S" labelLeft={true} color={WARN} />
            <line x1={872} y1={222} x2={872} y2={240} stroke={WARN} strokeWidth={1.5} />
            <Dot x={872} y={240} color={WARN} />
            <rect x={896} y={206} width={60} height={68} rx={6} fill={ELEV} stroke={SIG} strokeWidth={2} />
            <text x={926} y={236} textAnchor="middle" fill={SIG} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>MCU</text>
            <text x={926} y={252} textAnchor="middle" fill={GND_COL} fontSize={8.5} fontFamily="var(--font-mono)">ADC_IN</text>
          </g>
        </svg>
      );

    /* =====================================================================
     * SYS-06: High-Voltage Isolated SPI / RS485 Communication Channel
     * ===================================================================== */
    case 'comp-isolated-comm-ch':
      return (
        <svg viewBox="0 0 980 370" role="img" aria-label="高压跨隔离供电与 RS485 通信通道联合原理图">
          {/* Vertical 5kV Isolation Barrier */}
          <rect x={338} y={16} width={44} height={338} fill={WARN} fillOpacity={0.09} />
          <line x1={360} y1={14} x2={360} y2={356} stroke={WARN} strokeWidth={2.4} strokeDasharray="8 5" />
          <text x={360} y={12} textAnchor="middle" fill={WARN} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>
            安规隔离沟槽 (全层净空 · 严禁同名地跨接)
          </text>

          {/* B: Digital Isolator U1 */}
          <g {...gProps('blk-isoic')}>
            <ZoneBox show={showZones} x={18} y={28} w={506} h={168} label="B · 高速数字隔离器 (3+1 通道)" color={SIG} active={isActive('blk-isoic')} />
            <rect x={34} y={76} width={96} height={86} rx={6} fill={ELEV} stroke={SIG} strokeWidth={1.8} />
            <text x={82} y={114} textAnchor="middle" fill={SIG} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>MCU (原边)</text>
            <text x={82} y={130} textAnchor="middle" fill={GND_COL} fontSize={8} fontFamily="var(--font-mono)">TX / RX / DE</text>
            <line x1={130} y1={118} x2={166} y2={118} stroke={SIG} strokeWidth={1.8} />
            <ResH cx={188} cy={118} refDes="R_S1" val="33Ω" />
            <line x1={210} y1={118} x2={252} y2={118} stroke={SIG} strokeWidth={1.8} />
            <g data-schematic-part="U1">
              <rect x={252} y={66} width={216} height={106} rx={8} fill={PANEL} stroke={SIG} strokeWidth={2.2} />
              <text x={360} y={96} textAnchor="middle" fill={SIG} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>U1 · ISO7741 (宽体)</text>
              <text x={360} y={114} textAnchor="middle" fill={MUTED} fontSize={8.5} fontFamily="var(--font-mono)">容耦/磁耦跨缝传输</text>
              <text x={264} y={142} fill={SIG} fontSize={8.5} fontFamily="var(--font-mono)">GND1 侧</text>
              <text x={456} y={142} textAnchor="end" fill={PWR} fontSize={8.5} fontFamily="var(--font-mono)">GND_ISO 侧</text>
            </g>
            <line x1={468} y1={118} x2={546} y2={118} stroke={PWR} strokeWidth={2} />
          </g>

          {/* A: Isolated DC-DC + Post LDO */}
          <g {...gProps('blk-isopwr')}>
            <ZoneBox show={showZones} x={18} y={208} w={576} h={138} label="A · 隔离 DC-DC + 后级 LDO (防轻载过压)" color={PWR} active={isActive('blk-isopwr')} />
            <text x={40} y={278} fill={SIG} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>+5V_PRI</text>
            <line x1={102} y1={274} x2={258} y2={274} stroke={SIG} strokeWidth={2} />
            <g data-schematic-part="U2">
              <rect x={258} y={244} width={156} height={58} rx={7} fill={PANEL} stroke={PWR} strokeWidth={2} />
              <text x={336} y={270} textAnchor="middle" fill={PWR} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>U2 · B0505S</text>
              <text x={336} y={286} textAnchor="middle" fill={MUTED} fontSize={8} fontFamily="var(--font-mono)">隔离电源模块</text>
            </g>
            <line x1={414} y1={274} x2={466} y2={274} stroke={PWR} strokeWidth={2} />
            <g data-schematic-part="U3">
              <rect x={466} y={248} width={88} height={50} rx={6} fill={PANEL} stroke={GND_COL} strokeWidth={1.8} />
              <text x={510} y={271} textAnchor="middle" fill={GND_COL} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>U3 · LDO</text>
              <text className="svg-part-val" x={510} y={285} textAnchor="middle" fill={MUTED} fontSize={7.2} fontFamily="var(--font-mono)">SPX3819-33</text>
            </g>
            <line x1={554} y1={274} x2={610} y2={274} stroke={GND_COL} strokeWidth={2} />
            <text x={614} y={278} fill={GND_COL} fontSize={8.5} fontFamily="var(--font-mono)" fontWeight={700}>+3V3_ISO</text>
            {/* Cross-isolation Y cap C_Y */}
            <CapH cx={360} cy={320} refDes="C_Y" val="1nF Y1" color={WARN} />
            <line x1={274} y1={320} x2={344} y2={320} stroke={GND_COL} strokeWidth={1.5} />
            <line x1={376} y1={320} x2={446} y2={320} stroke={WARN} strokeWidth={1.5} />
            <text x={268} y={324} textAnchor="end" fill={GND_COL} fontSize={8.5} fontFamily="var(--font-mono)">GND1</text>
            <text x={452} y={324} fill={WARN} fontSize={8.5} fontFamily="var(--font-mono)">GND_ISO</text>
          </g>

          {/* C: RS485 Transceiver + Bias */}
          <g {...gProps('blk-rs485')}>
            <ZoneBox show={showZones} x={536} y={28} w={218} h={168} label="C · RS485 & 偏置" color={GND_COL} active={isActive('blk-rs485')} />
            <g data-schematic-part="U4">
              <rect x={548} y={76} width={116} height={86} rx={7} fill={PANEL} stroke={GND_COL} strokeWidth={2} />
              <text x={606} y={110} textAnchor="middle" fill={GND_COL} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>U4 · RS485</text>
              <text x={606} y={125} textAnchor="middle" fill={MUTED} fontSize={8} fontFamily="var(--font-mono)">DE/RE# 半双工</text>
              <text className="svg-part-val" x={606} y={139} textAnchor="middle" fill={GND_COL} fontSize={7.2} fontFamily="var(--font-mono)">SN65HVD72</text>
            </g>
            <line x1={664} y1={102} x2={766} y2={102} stroke={PWR} strokeWidth={2} />
            <line x1={664} y1={142} x2={766} y2={142} stroke={SIG} strokeWidth={2} />
            <g data-schematic-part="R_PU">
              <text x={706} y={92} textAnchor="middle" fill={PWR} fontSize={8.2} fontFamily="var(--font-mono)">R_PU→VCC_ISO (A)</text>
              <text className="svg-part-val" x={706} y={82} textAnchor="middle" fill={PWR} fontSize={7.2} fontFamily="var(--font-mono)">390Ω</text>
            </g>
            <g data-schematic-part="R_PD">
              <text x={706} y={160} textAnchor="middle" fill={SIG} fontSize={8.2} fontFamily="var(--font-mono)">R_PD→GND_ISO (B)</text>
              <text className="svg-part-val" x={706} y={170} textAnchor="middle" fill={SIG} fontSize={7.2} fontFamily="var(--font-mono)">390Ω</text>
            </g>
          </g>

          {/* D: 120R Termination + SM712 + PTC + PE */}
          <g {...gProps('blk-term')}>
            <ZoneBox show={showZones} x={762} y={28} w={204} h={318} label="D · 终端 & 防雷 & 端子" color={WARN} active={isActive('blk-term')} />
            <line x1={766} y1={102} x2={818} y2={102} stroke={PWR} strokeWidth={2} />
            <line x1={862} y1={102} x2={896} y2={102} stroke={PWR} strokeWidth={2} />
            <line x1={766} y1={142} x2={818} y2={142} stroke={SIG} strokeWidth={2} />
            <line x1={862} y1={142} x2={896} y2={142} stroke={SIG} strokeWidth={2} />
            <Dot x={792} y={102} color={PWR} />
            <Dot x={792} y={142} color={SIG} />
            <ResV cx={792} cy={122} refDes="R_TERM" val="120Ω" labelLeft={true} />
            <ResH cx={840} cy={102} refDes="PTC1" val="100mA" color={WARN} />
            <ResH cx={840} cy={142} refDes="PTC2" val="100mA" labelBelow={true} color={WARN} />
            <Dot x={874} y={142} color={WARN} />
            <DiodeV cx={874} cy={222} kind="tvs" refDes="SM712" val="-7/+12V" color={WARN} />
            <line x1={874} y1={142} x2={874} y2={204} stroke={WARN} strokeWidth={1.6} />
            <line x1={874} y1={240} x2={874} y2={292} stroke={WARN} strokeWidth={1.6} />
            <Gnd x={874} y={292} label="PE 机壳" color={WARN} />
            <g data-schematic-part="J1">
              <rect x={896} y={76} width={54} height={106} rx={6} fill={ELEV} stroke={PWR} strokeWidth={2} />
              <text x={923} y={122} textAnchor="middle" fill={WIRE} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>J1</text>
              <text x={923} y={138} textAnchor="middle" fill={PWR} fontSize={8.5} fontFamily="var(--font-mono)">A / B</text>
            </g>
          </g>
        </svg>
      );
  }
  };

  return (
    <div
      ref={containerRef}
      className={`composite-svg${showValues ? '' : ' svg-hide-values'}`}
      onClick={handleContainerClick}
    >
      {renderSvg()}
    </div>
  );
};
