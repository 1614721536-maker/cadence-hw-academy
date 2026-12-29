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
        <svg viewBox="0 0 1084 390" role="img" aria-label="24V 双级电源树六模块联合原理图">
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
            <ZoneBox show={showZones} x={314} y={32} w={332} h={286} label="C · 同步 Buck (+5V)" color={PWR} active={isActive('blk-buck')} />
            <line x1={316} y1={100} x2={448} y2={100} stroke={PWR} strokeWidth={2.4} />
            {/* C1 (10uF) + C2 (100nF) Input Decoupling */}
            <Dot x={330} y={100} color={PWR} />
            <line x1={330} y1={100} x2={330} y2={120} stroke={WIRE} strokeWidth={1.6} />
            <CapV cx={330} cy={136} refDes="C1" val="10µF" />
            <line x1={330} y1={152} x2={330} y2={266} stroke={GND_COL} strokeWidth={1.6} />
            <Gnd x={330} y={266} label="PGND" />
            <Dot x={378} y={100} color={PWR} />
            <line x1={378} y1={100} x2={378} y2={190} stroke={WIRE} strokeWidth={1.6} />
            <CapV cx={378} cy={206} refDes="C2" val="100n" labelLeft={true} />
            <line x1={378} y1={222} x2={378} y2={266} stroke={GND_COL} strokeWidth={1.6} />
            <Gnd x={378} y={266} />
            {/* UVLO Divider R2/R3 -> EN */}
            <Dot x={422} y={100} color={PWR} />
            <line x1={422} y1={100} x2={422} y2={116} stroke={SIG} strokeWidth={1.5} />
            <ResV cx={422} cy={138} refDes="R2" val="130k" labelLeft={true} />
            <line x1={422} y1={160} x2={422} y2={198} stroke={SIG} strokeWidth={1.5} />
            <Dot x={422} y={178} color={SIG} />
            <line x1={422} y1={178} x2={448} y2={178} stroke={SIG} strokeWidth={1.5} />
            <ResV cx={422} cy={220} refDes="R3" val="10k" labelLeft={true} />
            <line x1={422} y1={242} x2={422} y2={266} stroke={GND_COL} strokeWidth={1.5} />
            <Gnd x={422} y={266} />

            {/* Buck IC U1 */}
            <g data-schematic-part="U1">
              <rect x={448} y={76} width={90} height={148} rx={7} fill={PANEL} stroke={PWR} strokeWidth={2} />
              <text x={488} y={138} textAnchor="middle" fill={PWR} fontSize={10.5} fontFamily="var(--font-mono)" fontWeight={700}>U1</text>
              <text x={488} y={152} textAnchor="middle" fill={PWR} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>BUCK</text>
              <text className="svg-part-val" x={488} y={165} textAnchor="middle" fill={MUTED} fontSize={7.2} fontFamily="var(--font-mono)">LMR36015</text>
              <text x={456} y={104} fill={PWR} fontSize={8.5} fontFamily="var(--font-mono)">VIN</text>
              <text x={456} y={182} fill={SIG} fontSize={8.5} fontFamily="var(--font-mono)">EN</text>
              <text x={530} y={98} textAnchor="end" fill={WARN} fontSize={8.5} fontFamily="var(--font-mono)">BST</text>
              <text x={530} y={128} textAnchor="end" fill={PWR} fontSize={8.5} fontFamily="var(--font-mono)">SW</text>
              <text x={530} y={174} textAnchor="end" fill={SIG} fontSize={8.5} fontFamily="var(--font-mono)">FB</text>
              <text x={530} y={210} textAnchor="end" fill={GND_COL} fontSize={8.5} fontFamily="var(--font-mono)">PG</text>
            </g>
            <line x1={493} y1={224} x2={493} y2={266} stroke={GND_COL} strokeWidth={1.8} />
            <Gnd x={493} y={266} label="PGND" />

            {/* Bootstrap Cap C3 across BST-SW */}
            <path d="M 538 94 L 556 94 L 556 96" fill="none" stroke={WARN} strokeWidth={1.5} />
            <CapV cx={556} cy={110} refDes="C3" color={WARN} />
            <text className="svg-part-val" x={556} y={88} textAnchor="middle" fill={WARN} fontSize={7.2} fontFamily="var(--font-mono)">100n</text>
            <path d="M 556 126 L 556 124" fill="none" stroke={WARN} strokeWidth={1.5} />
            <Dot x={556} y={124} color={PWR} />

            {/* SW -> L1 -> +5V_MAIN */}
            <line x1={538} y1={124} x2={568} y2={124} stroke={PWR} strokeWidth={2.4} />
            <InductorH cx={594} cy={124} refDes="L1" val="10µH" />
            <line x1={620} y1={124} x2={656} y2={124} stroke={PWR} strokeWidth={2.4} />
            <Dot x={632} y={124} color={PWR} />
            {/* COUT + FB Divider */}
            <line x1={632} y1={124} x2={632} y2={134} stroke={WIRE} strokeWidth={1.6} />
            <CapV cx={632} cy={150} refDes="C4/C5" val="22µF×2" />
            <line x1={632} y1={166} x2={632} y2={266} stroke={GND_COL} strokeWidth={1.6} />
            <Gnd x={632} y={266} />
            {/* FB Divider R4/R5 sampled AFTER L1 from +5V_MAIN */}
            <line x1={620} y1={124} x2={620} y2={140} stroke={SIG} strokeWidth={1.4} />
            <Dot x={620} y={124} color={SIG} />
            <ResV cx={620} cy={162} refDes="R4" val="40.2k" labelLeft={true} />
            <line x1={620} y1={184} x2={620} y2={204} stroke={SIG} strokeWidth={1.4} />
            <Dot x={620} y={194} color={SIG} />
            <path d="M 620 194 L 560 194 L 560 170 L 538 170" fill="none" stroke={SIG} strokeWidth={1.4} />
            <ResV cx={620} cy={226} refDes="R5" val="10k" labelLeft={true} />
            <line x1={620} y1={248} x2={620} y2={266} stroke={GND_COL} strokeWidth={1.4} />
            <Gnd x={620} y={266} />
            <text x={650} y={110} textAnchor="middle" fill={PWR} fontSize={8.5} fontFamily="var(--font-mono)" fontWeight={700}>+5V_MAIN</text>
          </g>

          {/* Module D: PG -> EN Delay Interlock */}
          <g {...gProps('blk-seq')}>
            <ZoneBox show={showZones} x={654} y={150} w={118} h={168} label="D · PG→EN 联锁" color={GND_COL} active={isActive('blk-seq')} labelPos="bottom-left" />
            <line x1={538} y1={206} x2={698} y2={206} stroke={GND_COL} strokeWidth={1.8} />
            <Dot x={684} y={206} color={GND_COL} />
            <line x1={684} y1={124} x2={684} y2={156} stroke={PWR} strokeWidth={1.5} />
            <Dot x={684} y={124} color={PWR} />
            <ResV cx={684} cy={178} refDes="R6" val="10k" labelLeft={true} color={GND_COL} />
            <line x1={684} y1={200} x2={684} y2={206} stroke={GND_COL} strokeWidth={1.5} />
            <ResH cx={720} cy={206} refDes="R7" val="100k" color={GND_COL} />
            <line x1={742} y1={206} x2={778} y2={206} stroke={GND_COL} strokeWidth={1.8} />
            <Dot x={754} y={206} color={GND_COL} />
            <line x1={754} y1={206} x2={754} y2={226} stroke={WIRE} strokeWidth={1.5} />
            <CapV cx={754} cy={242} refDes="C6" val="100n" labelLeft={true} color={GND_COL} />
            <line x1={754} y1={258} x2={754} y2={266} stroke={GND_COL} strokeWidth={1.5} />
            <Gnd x={754} y={266} label="GND" />
          </g>

          {/* Module E: LDO (+3V3) + 0R Debug Jumper */}
          <g {...gProps('blk-ldo')}>
            <ZoneBox show={showZones} x={778} y={32} w={118} h={286} label="E · LDO (+3V3)" color={SIG} active={isActive('blk-ldo')} />
            <line x1={656} y1={124} x2={790} y2={124} stroke={PWR} strokeWidth={2.4} />
            <g data-schematic-part="U2">
              <rect x={790} y={96} width={66} height={124} rx={7} fill={PANEL} stroke={SIG} strokeWidth={2} />
              <text x={823} y={118} textAnchor="middle" fill={SIG} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>U2 LDO</text>
              <text className="svg-part-val" x={823} y={158} textAnchor="middle" fill={MUTED} fontSize={7.2} fontFamily="var(--font-mono)">RT9013-33</text>
              <text x={798} y={128} fill={PWR} fontSize={8.5} fontFamily="var(--font-mono)">IN</text>
              <text x={798} y={210} fill={GND_COL} fontSize={8.5} fontFamily="var(--font-mono)">EN</text>
              <text x={848} y={128} textAnchor="end" fill={GND_COL} fontSize={8.5} fontFamily="var(--font-mono)">OUT</text>
            </g>
            <line x1={778} y1={206} x2={790} y2={206} stroke={GND_COL} strokeWidth={1.8} />
            <line x1={823} y1={220} x2={823} y2={266} stroke={GND_COL} strokeWidth={1.8} />
            <Gnd x={823} y={266} label="GND" />
            <line x1={856} y1={124} x2={872} y2={124} stroke={GND_COL} strokeWidth={2.4} />
            <Dot x={866} y={124} color={GND_COL} />
            <line x1={866} y1={124} x2={866} y2={156} stroke={WIRE} strokeWidth={1.6} />
            <CapV cx={866} cy={172} refDes="C7" val="10µF" />
            <line x1={866} y1={188} x2={866} y2={266} stroke={GND_COL} strokeWidth={1.6} />
            <Gnd x={866} y={266} />
            <ResH cx={894} cy={124} refDes="R8" val="0Ω 断开" color={WARN} />
          </g>

          {/* Module F: Ferrite Bead pi-Filter -> AVDD_3V3 (C8 + C9 explicit) */}
          <g {...gProps('blk-filt')}>
            <ZoneBox show={showZones} x={904} y={32} w={170} h={286} label="F · 模拟滤波" color={GND_COL} active={isActive('blk-filt')} />
            <line x1={916} y1={124} x2={936} y2={124} stroke={GND_COL} strokeWidth={2.2} />
            <Dot x={926} y={124} color={GND_COL} />
            <line x1={926} y1={124} x2={926} y2={76} stroke={GND_COL} strokeWidth={2} />
            <text x={926} y={66} textAnchor="middle" fill={GND_COL} fontSize={9} fontFamily="var(--font-mono)" fontWeight={700}>+3V3_DIG</text>
            <InductorH cx={962} cy={124} refDes="FB1" val="600Ω" core={false} />
            <line x1={988} y1={124} x2={1064} y2={124} stroke={SIG} strokeWidth={2.2} />
            <Dot x={1002} y={124} color={SIG} />
            <line x1={1002} y1={124} x2={1002} y2={156} stroke={WIRE} strokeWidth={1.6} />
            <CapV cx={1002} cy={172} refDes="C8" val="10µF" labelLeft={true} />
            <line x1={1002} y1={188} x2={1002} y2={266} stroke={SIG} strokeWidth={1.6} />
            <Gnd x={1002} y={266} label="AGND" color={SIG} />
            <Dot x={1032} y={124} color={SIG} />
            <line x1={1032} y1={124} x2={1032} y2={156} stroke={WIRE} strokeWidth={1.6} />
            <CapV cx={1032} cy={172} refDes="C9" val="100n" />
            <line x1={1032} y1={188} x2={1032} y2={266} stroke={SIG} strokeWidth={1.6} />
            <Gnd x={1032} y={266} color={SIG} />
            <text x={1032} y={108} textAnchor="middle" fill={SIG} fontSize={8.5} fontFamily="var(--font-mono)" fontWeight={700}>AVDD_3V3</text>
          </g>

          {/* Bottom Ground Domain Star-Tie Footer */}
          <rect x={212} y={332} width={660} height={36} rx={6} fill={ELEV} stroke={MUTED} strokeWidth={1.2} />
          <text x={542} y={354} textAnchor="middle" fill={WIRE} fontSize={10} fontFamily="var(--font-mono)">
            接地分域星型汇合：PGND (大脉冲开关地) ──[ 0Ω R9 单点 ]── GND (数字地) ──[ 0Ω 单点 ]── AGND (模拟地)
          </text>
        </svg>
      );

    /* =====================================================================
     * SYS-02: USB-C + Li-Ion Power Path + STM32F407VGT6 Minimum System (32 parts)
     * ===================================================================== */
    case 'comp-mcu-usbc-powerpath':
      return (
        <svg viewBox="0 0 1160 460" role="img" aria-label="USB-C 路径管理与 STM32F407VGT6 最小系统联合原理图">
          {/* A: 24-Pin Full-Featured USB-C Entry + D2 ESD + VBUS Sense */}
          <g {...gProps('blk-usbc')}>
            <ZoneBox show={showZones} x={10} y={24} w={254} h={360} label="A · 24P USB-C / ESD / 检测" color={PWR} active={isActive('blk-usbc')} />
            <g data-schematic-part="J1">
              <rect x={16} y={48} width={72} height={228} rx={5} fill={ELEV} stroke={PWR} strokeWidth={1.8} />
              <text x={52} y={63} textAnchor="middle" fill={WIRE} fontSize={9} fontFamily="var(--font-mono)" fontWeight={700}>J1 · 24P</text>
              <text className="svg-part-val" x={52} y={75} textAnchor="middle" fill={PWR} fontSize={6.8} fontFamily="var(--font-mono)">全功能 USB-C</text>
              <text x={84} y={96} textAnchor="end" fill={PWR} fontSize={6.7} fontFamily="var(--font-mono)">VBUS ×4</text>
              <text x={84} y={136} textAnchor="end" fill={SIG} fontSize={6.7} fontFamily="var(--font-mono)">D+ A6=B6</text>
              <text x={84} y={156} textAnchor="end" fill={SIG} fontSize={6.7} fontFamily="var(--font-mono)">D- A7=B7</text>
              <text x={84} y={192} textAnchor="end" fill={SIG} fontSize={6.7} fontFamily="var(--font-mono)">CC1 A5</text>
              <text x={84} y={208} textAnchor="end" fill={SIG} fontSize={6.7} fontFamily="var(--font-mono)">CC2 B5</text>
              <text x={84} y={228} textAnchor="end" fill={MUTED} fontSize={6.6} fontFamily="var(--font-mono)">TX1/2 NC</text>
              <text x={84} y={241} textAnchor="end" fill={MUTED} fontSize={6.6} fontFamily="var(--font-mono)">RX1/2 NC</text>
              <text x={84} y={254} textAnchor="end" fill={MUTED} fontSize={6.6} fontFamily="var(--font-mono)">SBU1/2 NC</text>
              <text x={84} y={268} textAnchor="end" fill={GND_COL} fontSize={6.6} fontFamily="var(--font-mono)">GND×4+壳</text>
            </g>
            <line x1={52} y1={276} x2={52} y2={294} stroke={GND_COL} strokeWidth={1.5} />
            <Gnd x={52} y={294} />

            {/* VBUS main feed */}
            <line x1={88} y1={92} x2={270} y2={92} stroke={PWR} strokeWidth={2.4} />
            <text x={172} y={82} textAnchor="middle" fill={PWR} fontSize={7.4} fontFamily="var(--font-mono)" fontWeight={700}>VBUS (A4/9·B4/9)</text>

            {/* D2 ESD on D+/D- */}
            <line x1={88} y1={132} x2={116} y2={132} stroke={SIG} strokeWidth={1.6} />
            <line x1={88} y1={152} x2={116} y2={152} stroke={SIG} strokeWidth={1.6} />
            <Dot x={152} y={92} color={PWR} />
            <line x1={152} y1={92} x2={152} y2={118} stroke={PWR} strokeWidth={1.4} />
            <g data-schematic-part="D2">
              <rect x={116} y={118} width={72} height={54} rx={5} fill={PANEL} stroke={SIG} strokeWidth={1.7} />
              <text x={152} y={134} textAnchor="middle" fill={SIG} fontSize={8.5} fontFamily="var(--font-mono)" fontWeight={700}>D2 · ESD</text>
              <text className="svg-part-val" x={152} y={147} textAnchor="middle" fill={WIRE} fontSize={6.8} fontFamily="var(--font-mono)">USBLC6-2SC6</text>
              <text x={152} y={161} textAnchor="middle" fill={MUTED} fontSize={6.5} fontFamily="var(--font-mono)">D±→PA12/11</text>
            </g>
            <line x1={188} y1={132} x2={203} y2={132} stroke={SIG} strokeWidth={1.6} />
            <line x1={188} y1={152} x2={203} y2={152} stroke={SIG} strokeWidth={1.6} />
            <text x={195} y={126} fill={SIG} fontSize={6}>DP</text>
            <text x={195} y={146} fill={SIG} fontSize={6}>DM</text>
            <line x1={180} y1={172} x2={180} y2={182} stroke={GND_COL} strokeWidth={1.4} />
            <Gnd x={180} y={182} />

            {/* R10 / R11 VBUS Sense Divider -> PA9 */}
            <Dot x={220} y={92} color={PWR} />
            <line x1={220} y1={92} x2={220} y2={114} stroke={PWR} strokeWidth={1.5} />
            <ResV cx={220} cy={136} refDes="R10" val="10k" labelLeft={false} />
            <line x1={220} y1={158} x2={220} y2={200} stroke={SIG} strokeWidth={1.5} />
            <Dot x={220} y={178} color={SIG} />
            <line x1={220} y1={178} x2={234} y2={178} stroke={SIG} strokeWidth={1.5} />
            <text x={237} y={181} textAnchor="start" fill={SIG} fontSize={7.4} fontFamily="var(--font-mono)" fontWeight={700}>PA9</text>
            <ResV cx={220} cy={222} refDes="R11" val="15k" labelLeft={false} />
            <line x1={220} y1={244} x2={220} y2={294} stroke={GND_COL} strokeWidth={1.5} />
            <Gnd x={220} y={294} />

            {/* CC1 / CC2 independent 5.1k Rd */}
            <line x1={88} y1={188} x2={108} y2={188} stroke={SIG} strokeWidth={1.6} />
            <line x1={108} y1={188} x2={108} y2={212} stroke={SIG} strokeWidth={1.6} />
            <ResV cx={108} cy={234} refDes="R1" val="5.1k" labelLeft={false} />
            <line x1={108} y1={256} x2={108} y2={294} stroke={GND_COL} strokeWidth={1.5} />
            <Gnd x={108} y={294} />

            <path d="M 88 204 H 103 Q 108 196 113 204 H 162" fill="none" stroke={SIG} strokeWidth={1.6} />
            <line x1={162} y1={204} x2={162} y2={224} stroke={SIG} strokeWidth={1.6} />
            <ResV cx={162} cy={246} refDes="R2" val="5.1k" labelLeft={false} />
            <line x1={162} y1={268} x2={162} y2={294} stroke={GND_COL} strokeWidth={1.5} />
            <Gnd x={162} y={294} />

            <text x={137} y={350} textAnchor="middle" fill={SIG} fontSize={7.2} fontFamily="var(--font-mono)">D±→D2(1↔6/3↔4)→PA12/11</text>
            <text x={137} y={366} textAnchor="middle" fill={MUTED} fontSize={6.8} fontFamily="var(--font-mono)">R10/R11 分压→PA9(≈3V) · SS 置NC</text>
          </g>

          {/* B: Power Path + Charger */}
          <g {...gProps('blk-path')}>
            <ZoneBox show={showZones} x={270} y={24} w={194} h={360} label="B · 路径管理 & 充电" color={WARN} active={isActive('blk-path')} />
            <line x1={270} y1={92} x2={324} y2={92} stroke={PWR} strokeWidth={2.4} />
            <Dot x={294} y={92} color={PWR} />
            <DiodeH cx={342} cy={92} kind="schottky" refDes="D1" val="B5819W" color={PWR} />
            <line x1={360} y1={92} x2={470} y2={92} stroke={PWR} strokeWidth={2.4} />
            <text x={440} y={82} textAnchor="middle" fill={PWR} fontSize={8.5} fontFamily="var(--font-mono)" fontWeight={700}>VSYS</text>
            {/* PMOS Q1 from VBAT to VSYS */}
            <PmosH cx={406} cy={156} leftIsDrain={true} refDes="Q1" part="AO3401A" />
            <path d="M 434 156 L 448 156 L 448 92" fill="none" stroke={PWR} strokeWidth={2} />
            <Dot x={448} y={92} color={PWR} />
            {/* Gate tied to VBUS + R3 pulldown */}
            <path d="M 294 92 L 294 214 L 406 214 L 406 184" fill="none" stroke={WARN} strokeWidth={1.6} />
            <Dot x={294} y={214} color={WARN} />
            <line x1={294} y1={214} x2={294} y2={244} stroke={PWR} strokeWidth={1.6} />
            <Dot x={368} y={214} color={WARN} />
            <line x1={368} y1={214} x2={368} y2={232} stroke={WARN} strokeWidth={1.5} />
            <ResV cx={368} cy={254} refDes="R3" val="10k" labelLeft={false} />
            <line x1={368} y1={276} x2={368} y2={294} stroke={GND_COL} strokeWidth={1.5} />
            <Gnd x={368} y={294} />
            {/* Charger U1 + BAT J2 */}
            <g data-schematic-part="U1">
              <rect x={278} y={244} width={58} height={40} rx={5} fill={PANEL} stroke={SIG} strokeWidth={1.6} />
              <text x={307} y={261} textAnchor="middle" fill={SIG} fontSize={9} fontFamily="var(--font-mono)" fontWeight={700}>U1 CHG</text>
              <text className="svg-part-val" x={307} y={274} textAnchor="middle" fill={MUTED} fontSize={7.2} fontFamily="var(--font-mono)">TP4056</text>
            </g>
            <path d="M 336 264 H 348 V 220 Q 358 214 348 208 V 156 H 378" fill="none" stroke={GND_COL} strokeWidth={1.8} />
            <Dot x={348} y={264} color={GND_COL} />
            <path d="M 348 264 L 348 332 L 431 332 L 431 284" fill="none" stroke={GND_COL} strokeWidth={1.6} />
            <text x={348} y={145} textAnchor="middle" fill={GND_COL} fontSize={8} fontFamily="var(--font-mono)">VBAT</text>
            <g data-schematic-part="J2">
              <rect x={408} y={246} width={46} height={38} rx={4} fill={ELEV} stroke={GND_COL} strokeWidth={1.6} />
              <text x={431} y={263} textAnchor="middle" fill={GND_COL} fontSize={8.5} fontFamily="var(--font-mono)" fontWeight={700}>J2 BAT</text>
              <text className="svg-part-val" x={431} y={276} textAnchor="middle" fill={MUTED} fontSize={7} fontFamily="var(--font-mono)">3.7V 1S</text>
            </g>
          </g>

          {/* C: LDO 3V3 + C2 + FB1 + C3 VDDA */}
          <g {...gProps('blk-ldo33')}>
            <ZoneBox show={showZones} x={470} y={24} w={240} h={188} label="C · LDO (+3V3) & VDDA" color={SIG} active={isActive('blk-ldo33')} />
            <line x1={470} y1={92} x2={524} y2={92} stroke={PWR} strokeWidth={2.4} />
            <Dot x={486} y={92} color={PWR} />
            <line x1={486} y1={92} x2={486} y2={116} stroke={WIRE} strokeWidth={1.5} />
            <CapV cx={486} cy={132} refDes="C1" val="10µF" labelLeft={false} />
            <line x1={486} y1={148} x2={486} y2={178} stroke={GND_COL} strokeWidth={1.5} />
            <Gnd x={486} y={178} />

            <g data-schematic-part="U2">
              <rect x={524} y={70} width={50} height={46} rx={6} fill={PANEL} stroke={SIG} strokeWidth={1.8} />
              <text x={549} y={91} textAnchor="middle" fill={SIG} fontSize={9} fontFamily="var(--font-mono)" fontWeight={700}>U2 LDO</text>
              <text className="svg-part-val" x={549} y={105} textAnchor="middle" fill={MUTED} fontSize={6.8} fontFamily="var(--font-mono)">RT9013</text>
            </g>
            <line x1={549} y1={116} x2={549} y2={178} stroke={GND_COL} strokeWidth={1.5} />
            <Gnd x={549} y={178} />

            <line x1={574} y1={92} x2={722} y2={92} stroke={GND_COL} strokeWidth={2.4} />
            <text x={656} y={82} textAnchor="middle" fill={GND_COL} fontSize={8.2} fontFamily="var(--font-mono)" fontWeight={700}>+3V3 (VDD)</text>

            {/* C2 LDO Output Cap */}
            <Dot x={588} y={92} color={GND_COL} />
            <line x1={588} y1={92} x2={588} y2={116} stroke={GND_COL} strokeWidth={1.5} />
            <CapV cx={588} cy={132} refDes="C2" val="10µF" labelLeft={false} color={GND_COL} />
            <line x1={588} y1={148} x2={588} y2={178} stroke={GND_COL} strokeWidth={1.5} />
            <Gnd x={588} y={178} />

            {/* FB1 + C3 -> VDDA */}
            <Dot x={628} y={92} color={GND_COL} />
            <line x1={628} y1={92} x2={628} y2={122} stroke={GND_COL} strokeWidth={1.6} />
            <InductorH cx={654} cy={122} refDes="FB1" val="600Ω" core={false} />
            <line x1={680} y1={122} x2={722} y2={122} stroke={SIG} strokeWidth={1.8} />
            <text x={693} y={113} textAnchor="middle" fill={SIG} fontSize={7.4} fontFamily="var(--font-mono)">VDDA</text>
            <Dot x={694} y={122} color={SIG} />
            <line x1={694} y1={122} x2={694} y2={146} stroke={SIG} strokeWidth={1.5} />
            <CapV cx={694} cy={162} refDes="C3" val="1µF" labelLeft={true} color={SIG} />
            <line x1={694} y1={178} x2={694} y2={182} stroke={GND_COL} strokeWidth={1.5} />
            <Gnd x={694} y={182} />
          </g>

          {/* D: Reset + Debounce (R4 / C4 / R5 / SW1) */}
          <g {...gProps('blk-rst')}>
            <ZoneBox show={showZones} x={470} y={220} w={240} h={164} label="D · 复位与按键消抖" color={WARN} active={isActive('blk-rst')} />
            <line x1={514} y1={246} x2={530} y2={246} stroke={GND_COL} strokeWidth={1.8} />
            <text x={534} y={250} fill={GND_COL} fontSize={7.4} fontFamily="var(--font-mono)" fontWeight={700}>+3V3</text>
            <line x1={522} y1={246} x2={522} y2={254} stroke={GND_COL} strokeWidth={1.5} />
            <ResV cx={522} cy={276} refDes="R4" val="10k" labelLeft={true} />
            <line x1={522} y1={298} x2={522} y2={316} stroke={WARN} strokeWidth={1.5} />
            <Dot x={522} y={306} color={WARN} />
            <line x1={522} y1={306} x2={722} y2={306} stroke={WARN} strokeWidth={1.8} />
            <text x={644} y={297} textAnchor="middle" fill={WARN} fontSize={7.8} fontFamily="var(--font-mono)" fontWeight={700}>NRST</text>
            <CapV cx={522} cy={332} refDes="C4" val="100n" labelLeft={true} />
            <line x1={522} y1={348} x2={522} y2={356} stroke={GND_COL} strokeWidth={1.5} />
            <Gnd x={522} y={356} />

            {/* R5 + SW1 reset switch branch */}
            <Dot x={568} y={306} color={WARN} />
            <path d="M 568 306 L 568 334 L 578 334" fill="none" stroke={WARN} strokeWidth={1.5} />
            <ResH cx={600} cy={334} refDes="R5" val="100Ω" color={WARN} />
            <line x1={622} y1={334} x2={644} y2={334} stroke={WARN} strokeWidth={1.5} />
            <g data-schematic-part="SW1">
              <rect x={644} y={322} width={36} height={24} fill="transparent" stroke="none" />
              <circle cx={648} cy={334} r={2.4} fill={WARN} />
              <circle cx={676} cy={334} r={2.4} fill={WARN} />
              <line x1={650} y1={332} x2={674} y2={323} stroke={WIRE} strokeWidth={1.8} />
              <line x1={662} y1={319} x2={662} y2={327} stroke={WARN} strokeWidth={1.5} />
              <line x1={655} y1={319} x2={669} y2={319} stroke={WARN} strokeWidth={1.8} />
              <text x={662} y={313} textAnchor="middle" fill={WIRE} fontSize={8.5} fontFamily="var(--font-mono)" fontWeight={700}>SW1</text>
              <text className="svg-part-val" x={662} y={354} textAnchor="middle" fill={WARN} fontSize={7.2} fontFamily="var(--font-mono)">NO 复位</text>
            </g>
            <path d="M 678 334 L 694 334 L 694 356" fill="none" stroke={GND_COL} strokeWidth={1.5} />
            <Gnd x={694} y={356} />
          </g>

          {/* Central MCU Body: STM32F407VGT6 */}
          <g data-schematic-part="U3">
            <rect x={722} y={42} width={160} height={282} rx={8} fill={PANEL} stroke={SIG} strokeWidth={2.2} />
            <text x={802} y={60} textAnchor="middle" fill={WIRE} fontSize={10.2} fontFamily="var(--font-mono)" fontWeight={700}>U3 · STM32F407VGT6</text>
            <text className="svg-part-val" x={802} y={73} textAnchor="middle" fill={MUTED} fontSize={7.2} fontFamily="var(--font-mono)">LQFP100 · 内部稳压开启</text>
            <text x={730} y={96} fill={GND_COL} fontSize={8.2} fontFamily="var(--font-mono)">VDD (+3V3)</text>
            <text x={730} y={126} fill={SIG} fontSize={8.2} fontFamily="var(--font-mono)">VDDA</text>
            <text x={730} y={154} fill={SIG} fontSize={7.8} fontFamily="var(--font-mono)">PA12 (71) · DP</text>
            <text x={730} y={170} fill={SIG} fontSize={7.8} fontFamily="var(--font-mono)">PA11 (70) · DM</text>
            <text x={730} y={186} fill={PWR} fontSize={7.8} fontFamily="var(--font-mono)">PA9 (68) · VBUS 检测</text>
            <text x={730} y={310} fill={WARN} fontSize={8.2} fontFamily="var(--font-mono)">NRST</text>
            <text x={874} y={106} textAnchor="end" fill={SIG} fontSize={8.2} fontFamily="var(--font-mono)">OSC_IN</text>
            <text x={874} y={136} textAnchor="end" fill={SIG} fontSize={8.2} fontFamily="var(--font-mono)">OSC_OUT</text>
            <text x={874} y={202} textAnchor="end" fill={WARN} fontSize={8.2} fontFamily="var(--font-mono)">VCAP1 (49)</text>
            <text x={874} y={222} textAnchor="end" fill={WARN} fontSize={8.2} fontFamily="var(--font-mono)">VCAP2 (73)</text>
            <text x={874} y={282} textAnchor="end" fill={MUTED} fontSize={8.2} fontFamily="var(--font-mono)">BOOT0</text>
            <text x={874} y={310} textAnchor="end" fill={SIG} fontSize={7.8} fontFamily="var(--font-mono)">PD12</text>
            <text x={808} y={318} textAnchor="middle" fill={GND_COL} fontSize={7.6} fontFamily="var(--font-mono)">SWDIO</text>
            <text x={846} y={318} textAnchor="middle" fill={GND_COL} fontSize={7.6} fontFamily="var(--font-mono)">SWCLK</text>
          </g>

          {/* E: Crystal + C5/C6 + Dual VCAP (C7/C8) + BOOT0 (R6) */}
          <g {...gProps('blk-xtal')}>
            <ZoneBox show={showZones} x={894} y={24} w={256} h={300} label="E · 晶振 / 双 VCAP / BOOT0" color={SIG} active={isActive('blk-xtal')} />
            <line x1={882} y1={102} x2={1048} y2={102} stroke={SIG} strokeWidth={1.6} />
            <line x1={882} y1={132} x2={1048} y2={132} stroke={SIG} strokeWidth={1.6} />
            <g data-schematic-part="Y1">
              <rect x={1048} y={95} width={16} height={44} rx={2} fill={ELEV} stroke={SIG} strokeWidth={1.8} />
              <text x={1072} y={114} fill={WIRE} fontSize={9.2} fontFamily="var(--font-mono)" fontWeight={700}>Y1 晶振</text>
              <text className="svg-part-val" x={1072} y={128} fill={SIG} fontSize={7.4} fontFamily="var(--font-mono)">8MHz</text>
            </g>
            {/* C5 on OSC_IN */}
            <Dot x={918} y={102} color={SIG} />
            <line x1={918} y1={102} x2={918} y2={136} stroke={WIRE} strokeWidth={1.4} />
            <CapV cx={918} cy={152} refDes="C5" val="18pF" labelLeft={false} color={SIG} />
            <Gnd x={918} y={168} />
            {/* C6 on OSC_OUT */}
            <Dot x={984} y={132} color={SIG} />
            <line x1={984} y1={132} x2={984} y2={136} stroke={WIRE} strokeWidth={1.4} />
            <CapV cx={984} cy={152} refDes="C6" val="18pF" labelLeft={false} color={SIG} />
            <Gnd x={984} y={168} />

            {/* VCAP1 -> C7 */}
            <line x1={882} y1={198} x2={1054} y2={198} stroke={WARN} strokeWidth={1.8} />
            <line x1={1054} y1={198} x2={1054} y2={204} stroke={WARN} strokeWidth={1.6} />
            <CapV cx={1054} cy={220} refDes="C7" val="2.2µF" labelLeft={false} color={WARN} />
            <Gnd x={1054} y={236} />

            {/* VCAP2 -> C8 */}
            <line x1={882} y1={218} x2={934} y2={218} stroke={WARN} strokeWidth={1.8} />
            <line x1={934} y1={218} x2={934} y2={224} stroke={WARN} strokeWidth={1.6} />
            <CapV cx={934} cy={240} refDes="C8" val="2.2µF" labelLeft={false} color={WARN} />
            <Gnd x={934} y={256} />

            {/* BOOT0 pulldown R6 */}
            <line x1={882} y1={278} x2={982} y2={278} stroke={MUTED} strokeWidth={1.6} />
            <ResH cx={1004} cy={278} refDes="R6" val="10k" color={MUTED} />
            <path d="M 1026 278 L 1054 278 L 1054 294" fill="none" stroke={GND_COL} strokeWidth={1.5} />
            <Gnd x={1054} y={294} />
          </g>

          {/* F: SWD (J3 + R7 + R8) + Heartbeat LED (R9 + LED1) */}
          <g {...gProps('blk-swd')}>
            <ZoneBox show={showZones} x={718} y={334} w={432} h={114} label="F · SWD & LED" color={GND_COL} active={isActive('blk-swd')} />
            {/* SWDIO -> R7 -> J3 */}
            <line x1={808} y1={324} x2={808} y2={346} stroke={GND_COL} strokeWidth={1.6} />
            <ResV cx={808} cy={368} refDes="R7" val="33Ω" labelLeft={true} color={GND_COL} />
            <line x1={808} y1={390} x2={808} y2={404} stroke={GND_COL} strokeWidth={1.6} />
            {/* SWCLK -> R8 -> J3 */}
            <line x1={846} y1={324} x2={846} y2={346} stroke={GND_COL} strokeWidth={1.6} />
            <ResV cx={846} cy={368} refDes="R8" val="33Ω" labelLeft={false} color={GND_COL} />
            <line x1={846} y1={390} x2={846} y2={404} stroke={GND_COL} strokeWidth={1.6} />
            {/* J3 SWD 5P */}
            <g data-schematic-part="J3">
              <rect x={732} y={404} width={174} height={36} rx={5} fill={ELEV} stroke={GND_COL} strokeWidth={1.8} />
              <text x={819} y={419} textAnchor="middle" fill={GND_COL} fontSize={8.8} fontFamily="var(--font-mono)" fontWeight={700}>J3 · SWD 5P</text>
              <text className="svg-part-val" x={819} y={432} textAnchor="middle" fill={MUTED} fontSize={6.8} fontFamily="var(--font-mono)">VTref / DIO / CLK / GND / NRST</text>
            </g>
            {/* PD12 -> R9 -> LED1 -> GND */}
            <path d="M 882 308 L 912 308 L 912 378 L 932 378" fill="none" stroke={SIG} strokeWidth={1.6} />
            <ResH cx={954} cy={378} refDes="R9" val="1k" />
            <line x1={976} y1={378} x2={1004} y2={378} stroke={SIG} strokeWidth={1.6} />
            <DiodeH cx={1022} cy={378} kind="led" refDes="LED1" val="绿" color={WARN} />
            <path d="M 1040 378 L 1066 378 L 1066 396" fill="none" stroke={GND_COL} strokeWidth={1.5} />
            <Gnd x={1066} y={396} />
            <text x={1018} y={436} textAnchor="middle" fill={MUTED} fontSize={7.4} fontFamily="var(--font-mono)">PD12 高电平点亮 (~1.3mA)</text>
          </g>

          {/* 24-Pin Full-Featured USB-C Pinout Legend */}
          <g>
            <rect x={10} y={394} width={698} height={54} rx={6} fill={ELEV} stroke={SIG} strokeWidth={1} strokeOpacity={0.45} />
            <text x={22} y={414} fill={WIRE} fontSize={8} fontFamily="var(--font-mono)">
              24P 全功能座：VBUS(A4/A9/B4/B9) · GND(A1/A12/B1/B12+壳) · CC1(A5)/CC2(B5) 独立 5.1kΩ · D+(A6=B6)/D-(A7=B7)→D2→PA12/11
            </text>
            <text x={22} y={434} fill={MUTED} fontSize={7.8} fontFamily="var(--font-mono)">
              高速/辅助：TX1±(A2/A3)·RX1±(B11/B10)·TX2±(B2/B3)·RX2±(A11/A10)·SBU1/2(A8/B8) — 本板仅 USB2.0 置 NC，USB3 按具体 PHY/MUX/Redriver 手册定 AC 耦合与端接
            </text>
          </g>
        </svg>
      );

    /* =====================================================================
     * SYS-03: ATE Programmable Anti-Backfeed Supply + Level-Shifted IO
     * ===================================================================== */
    case 'comp-ate-prog-port':
      return (
        <svg viewBox="0 0 980 400" role="img" aria-label="ATE 可编程防倒灌供电与显式方向 IO 通道联合原理图">
          {/* A: I2C DAC */}
          <g {...gProps('blk-dac')}>
            <ZoneBox show={showZones} x={14} y={24} w={216} h={192} label="A · I2C DAC 偏置注入" color={SIG} active={isActive('blk-dac')} />
            <g data-schematic-part="U1">
              <rect x={28} y={118} width={104} height={68} rx={7} fill={PANEL} stroke={SIG} strokeWidth={2} />
              <text x={80} y={144} textAnchor="middle" fill={SIG} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>U1 · DAC</text>
              <text x={80} y={159} textAnchor="middle" fill={MUTED} fontSize={8.5} fontFamily="var(--font-mono)">I2C 控偏置</text>
              <text className="svg-part-val" x={80} y={173} textAnchor="middle" fill={SIG} fontSize={7.2} fontFamily="var(--font-mono)">MCP4725</text>
            </g>
            <line x1={132} y1={152} x2={164} y2={152} stroke={SIG} strokeWidth={1.8} />
            <ResH cx={186} cy={152} refDes="R3" val="12k" color={SIG} />
            <path d="M 208 152 H 272 V 142 H 298 Q 302 135 306 142 H 336 V 152 H 374" fill="none" stroke={SIG} strokeWidth={1.8} />
          </g>

          {/* B: Anti-Backfeed LDO + C1/C2 + R_EN default pull-down */}
          <g {...gProps('blk-ldodut')}>
            <ZoneBox show={showZones} x={234} y={24} w={274} h={192} label="B · 防倒灌可调 LDO" color={PWR} active={isActive('blk-ldodut')} labelPos="top-right" />
            <Vcc x={258} y={54} label="+5V_IN" />
            <line x1={258} y1={54} x2={258} y2={82} stroke={PWR} strokeWidth={2} />
            <line x1={258} y1={82} x2={322} y2={82} stroke={PWR} strokeWidth={2} />
            <Dot x={258} y={82} color={PWR} />
            <line x1={258} y1={82} x2={258} y2={90} stroke={PWR} strokeWidth={1.6} />
            <CapV cx={258} cy={106} refDes="C1" val="1µF" />
            <Gnd x={258} y={122} />

            {/* MCU_EN + R_EN default pull-down */}
            <text x={318} y={108} textAnchor="end" fill={WARN} fontSize={7.8} fontFamily="var(--font-mono)">MCU_EN</text>
            <line x1={286} y1={118} x2={322} y2={118} stroke={WARN} strokeWidth={1.6} />
            <Dot x={302} y={118} color={WARN} />
            <line x1={302} y1={118} x2={302} y2={146} stroke={WARN} strokeWidth={1.5} />
            <ResV cx={302} cy={168} refDes="R_EN" val="100k" labelLeft={true} color={WARN} />
            <Gnd x={302} y={190} />

            <g data-schematic-part="U2">
              <rect x={322} y={66} width={104} height={72} rx={7} fill={PANEL} stroke={PWR} strokeWidth={2} />
              <text x={382} y={79} textAnchor="middle" fill={PWR} fontSize={9.2} fontFamily="var(--font-mono)" fontWeight={700}>U2 · 防倒灌 LDO</text>
              <text x={374} y={102} textAnchor="middle" fill={MUTED} fontSize={8}>TPS73101</text>
              <text x={328} y={90} fill={PWR} fontSize={8} fontFamily="var(--font-mono)">IN</text>
              <text x={328} y={122} fill={WARN} fontSize={8} fontFamily="var(--font-mono)">EN</text>
              <text x={374} y={133} textAnchor="middle" fill={SIG} fontSize={8} fontFamily="var(--font-mono)">FB</text>
              <text x={420} y={100} textAnchor="end" fill={GND_COL} fontSize={8.5} fontFamily="var(--font-mono)">OUT</text>
            </g>

            {/* FB star node (R3 + R1 + R2) */}
            <line x1={374} y1={138} x2={374} y2={152} stroke={SIG} strokeWidth={1.6} />
            <Dot x={374} y={152} color={SIG} />
            <line x1={374} y1={152} x2={374} y2={154} stroke={SIG} strokeWidth={1.5} />
            <ResV cx={374} cy={174} refDes="R2" val="8.2k" labelLeft={true} />
            <Gnd x={374} y={196} />

            <line x1={426} y1={96} x2={512} y2={96} stroke={PWR} strokeWidth={2.6} />
            <Dot x={448} y={96} color={PWR} />
            <line x1={448} y1={96} x2={448} y2={152} stroke={SIG} strokeWidth={1.4} />
            <line x1={374} y1={152} x2={392} y2={152} stroke={SIG} strokeWidth={1.4} />
            <ResH cx={414} cy={152} refDes="R1" val="10k" labelBelow={true} />
            <line x1={436} y1={152} x2={448} y2={152} stroke={SIG} strokeWidth={1.4} />

            {/* Output decoupling C2 */}
            <Dot x={494} y={96} color={PWR} />
            <line x1={494} y1={96} x2={494} y2={126} stroke={PWR} strokeWidth={1.6} />
            <CapV cx={494} cy={142} refDes="C2" val="2.2µF" labelLeft />
            <Gnd x={494} y={158} />
          </g>

          {/* C: High-Side Kelvin Current Sense */}
          <g {...gProps('blk-csense')}>
            <ZoneBox show={showZones} x={512} y={24} w={226} h={192} label="C · 高边电流采样" color={GND_COL} active={isActive('blk-csense')} />
            <line x1={512} y1={96} x2={582} y2={96} stroke={PWR} strokeWidth={2.6} />
            <ResH cx={604} cy={96} refDes="R_SHUNT" val="100mΩ" color={WARN} />
            <line x1={626} y1={96} x2={750} y2={96} stroke={PWR} strokeWidth={2.6} />
            <text x={706} y={84} textAnchor="middle" fill={PWR} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>V_DUT</text>
            <g data-schematic-part="U3">
              <rect x={552} y={136} width={116} height={46} rx={6} fill={PANEL} stroke={GND_COL} strokeWidth={1.8} />
              <text x={610} y={158} textAnchor="middle" fill={GND_COL} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>U3 · INA180 → ADC</text>
              <text className="svg-part-val" x={610} y={172} textAnchor="middle" fill={MUTED} fontSize={7.2} fontFamily="var(--font-mono)">INA180A3 (100×)</text>
            </g>
            <line x1={584} y1={96} x2={584} y2={136} stroke={GND_COL} strokeWidth={1.3} strokeDasharray="3 2" />
            <line x1={624} y1={96} x2={624} y2={136} stroke={GND_COL} strokeWidth={1.3} strokeDasharray="3 2" />
          </g>

          {/* Tracking rail tie V_DUT -> U4.VCCB */}
          <Dot x={696} y={96} color={PWR} />
          <path d="M 696 96 L 696 254 L 626 254" fill="none" stroke={PWR} strokeWidth={1.8} strokeDasharray="5 3" />
          <text x={690} y={244} textAnchor="end" fill={PWR} fontSize={8} fontFamily="var(--font-mono)">跟踪供电 VCCB</text>

          {/* D: Explicit DIR + I_off Level Shifter + CA / CB decoupling */}
          <g {...gProps('blk-shift')}>
            <ZoneBox show={showZones} x={234} y={224} w={504} h={162} label="D · 显式 DIR + I_off 电平转换 (1.2V 档换 AXC1T45)" color={SIG} active={isActive('blk-shift')} />
            <text x={248} y={272} fill={SIG} fontSize={9.2} fontFamily="var(--font-mono)" fontWeight={700}>MCU_IO</text>
            <line x1={302} y1={268} x2={446} y2={268} stroke={SIG} strokeWidth={2} />
            <text x={248} y={296} fill={WARN} fontSize={8.8} fontFamily="var(--font-mono)" fontWeight={700}>MCU_DIR</text>
            <line x1={302} y1={292} x2={446} y2={292} stroke={WARN} strokeWidth={1.6} />

            {/* VCCA (+3V3) + CA decoupling */}
            <text x={352} y={322} textAnchor="end" fill={SIG} fontSize={9} fontFamily="var(--font-mono)" fontWeight={700}>+3V3</text>
            <line x1={358} y1={318} x2={446} y2={318} stroke={SIG} strokeWidth={1.8} />
            <Dot x={410} y={318} color={SIG} />
            <line x1={410} y1={318} x2={410} y2={324} stroke={SIG} strokeWidth={1.5} />
            <CapV cx={410} cy={340} refDes="CA" val="100nF" labelLeft={true} />
            <Gnd x={410} y={356} />

            <g data-schematic-part="U4">
              <rect x={446} y={244} width={180} height={88} rx={7} fill={PANEL} stroke={SIG} strokeWidth={2} />
              <text x={536} y={270} textAnchor="middle" fill={SIG} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>U4 · 74LVC1T45</text>
              <text x={536} y={286} textAnchor="middle" fill={GND_COL} fontSize={8} fontFamily="var(--font-mono)">≥1.65V · 1.2V 档改 AXC1T45</text>
              <text x={454} y={272} fill={SIG} fontSize={8.2} fontFamily="var(--font-mono)">A</text>
              <text x={454} y={296} fill={WARN} fontSize={8} fontFamily="var(--font-mono)">DIR</text>
              <text x={454} y={322} fill={SIG} fontSize={7.5} fontFamily="var(--font-mono)">VCCA</text>
              <text x={618} y={258} textAnchor="end" fill={PWR} fontSize={7.5} fontFamily="var(--font-mono)">VCCB</text>
              <text x={618} y={322} textAnchor="end" fill={PWR} fontSize={8.5} fontFamily="var(--font-mono)">B</text>
            </g>

            {/* VCCB tracking decoupling CB */}
            <Dot x={662} y={254} color={PWR} />
            <line x1={662} y1={254} x2={662} y2={258} stroke={PWR} strokeWidth={1.5} />
            <CapV cx={662} cy={274} refDes="CB" val="100nF" />
            <Gnd x={662} y={290} />

            <line x1={626} y1={318} x2={750} y2={318} stroke={PWR} strokeWidth={2} />
          </g>

          {/* E: Contention Series Resistor + ESD + DUT Connector */}
          <g {...gProps('blk-prot')}>
            <ZoneBox show={showZones} x={748} y={24} w={218} h={362} label="E · 防顶牛 & ESD & 端口" color={WARN} active={isActive('blk-prot')} />
            <line x1={750} y1={96} x2={896} y2={96} stroke={PWR} strokeWidth={2.6} />
            <line x1={750} y1={318} x2={766} y2={318} stroke={PWR} strokeWidth={2} />
            <ResH cx={788} cy={318} refDes="R4" val="330Ω" color={WARN} />
            <line x1={810} y1={318} x2={896} y2={318} stroke={PWR} strokeWidth={2} />
            <Dot x={852} y={318} color={WARN} />
            <line x1={852} y1={318} x2={852} y2={326} stroke={WARN} strokeWidth={1.6} />
            <DiodeV cx={852} cy={344} kind="tvs" refDes="D1" val="5V" labelLeft={true} color={WARN} />
            <Gnd x={852} y={362} />
            <g data-schematic-part="J1">
              <rect x={896} y={64} width={54} height={278} rx={6} fill={ELEV} stroke={PWR} strokeWidth={2} />
              <text x={923} y={196} textAnchor="middle" fill={WIRE} fontSize={10.5} fontFamily="var(--font-mono)" fontWeight={700}>J1</text>
              <text x={923} y={212} textAnchor="middle" fill={PWR} fontSize={8.5} fontFamily="var(--font-mono)">DUT</text>
              <text x={923} y={226} textAnchor="middle" fill={MUTED} fontSize={8} fontFamily="var(--font-mono)">接插件</text>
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
            <ZoneBox show={showZones} x={674} y={8} w={298} h={234} label="B · 半桥功率管 & 母线双电容" color={PWR} active={isActive('blk-bridge')} />
            <Vcc x={754} y={54} label="+VBUS" color={WARN} />
            <line x1={754} y1={54} x2={754} y2={90} stroke={WARN} strokeWidth={2.4} />
            <NmosSym cx={746} cy={116} refDes="Q1" part="高边" />
            <line x1={754} y1={142} x2={754} y2={162} stroke={PWR} strokeWidth={2.4} />
            <Dot x={754} y={154} color={PWR} />
            <line x1={754} y1={154} x2={904} y2={154} stroke={PWR} strokeWidth={2.6} />
            <text x={910} y={158} fill={PWR} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>SW→LOAD</text>
            <NmosSym cx={746} cy={188} refDes="Q2" part="低边" />
            <line x1={754} y1={214} x2={754} y2={270} stroke={WIRE} strokeWidth={2.4} />
            {/* Parallel bus decoupling: C_HF (1uF X7R ceramic closest to Q1.D) + C_BUS (470uF/50V electrolytic) */}
            <Dot x={754} y={66} color={WARN} />
            <line x1={754} y1={66} x2={896} y2={66} stroke={WARN} strokeWidth={1.8} />
            <Dot x={820} y={66} color={WARN} />
            <line x1={820} y1={66} x2={820} y2={78} stroke={WARN} strokeWidth={1.6} />
            <CapV cx={820} cy={94} refDes="C_HF" val="1µF/50V" color={SIG} />
            <line x1={820} y1={110} x2={820} y2={120} stroke={GND_COL} strokeWidth={1.6} />
            <Gnd x={820} y={120} />
            <line x1={896} y1={66} x2={896} y2={78} stroke={WARN} strokeWidth={1.6} />
            <CapV cx={896} cy={94} polarized={true} refDes="C_BUS" val="470µF/50V" color={PWR} />
            <line x1={896} y1={110} x2={896} y2={120} stroke={GND_COL} strokeWidth={1.6} />
            <Gnd x={896} y={120} />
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
            <text x={246} y={315} textAnchor="end" fill={SIG} fontSize={7.4} fontFamily="var(--font-mono)">120mV</text>
            <ResH cx={274} cy={312} refDes="R_REF" val="10k" color={SIG} />
            <line x1={296} y1={312} x2={346} y2={312} stroke={SIG} strokeWidth={1.6} />
            {/* Sense signal enters inverting (-) input. R_PU supplies the open collector output. */}
            <path d="M 504 270 L 504 260 L 310 260 L 310 280 L 346 280" fill="none" stroke={WARN} strokeWidth={1.6} />
            <path d="M 408 296 L 444 296 L 444 358 L 210 358 L 210 178 L 264 178" fill="none" stroke={WARN} strokeWidth={2} />
            <text x={202} y={222} textAnchor="end" fill={WARN} fontSize={8.5} fontFamily="var(--font-mono)" fontWeight={700}>OCP_TRIP#</text>
            <text x={59} y={280} fill={SIG} fontSize={8.5} fontFamily="var(--font-mono)">+3V3</text>
            <line x1={92} y1={284} x2={108} y2={284} stroke={SIG} strokeWidth={1.6} />
            <ResH cx={130} cy={284} refDes="R_PU" val="10k" color={SIG} />
            <line x1={152} y1={284} x2={210} y2={284} stroke={WARN} strokeWidth={1.6} />
            <Dot x={210} y={284} color={WARN} />
            {/* Positive feedback for hysteresis only; no latch. */}
            <ResH cx={372} cy={336} refDes="R_H" val="1M" color={SIG} />
            <path d="M 350 336 L 316 336 L 316 312" fill="none" stroke={SIG} strokeWidth={1.5} />
            <Dot x={316} y={312} color={SIG} />
            <line x1={394} y1={336} x2={444} y2={336} stroke={WARN} strokeWidth={1.5} />
            <Dot x={444} y={336} color={WARN} />
            <text x={60} y={342} fill={MUTED} fontSize={8}>迟滞 · 无锁存</text>
          </g>
        </svg>
      );

    /* =====================================================================
     * SYS-05: Precision Sensor Analog AFE Chain (5 blocks)
     * ===================================================================== */
    case 'comp-sensor-afe-chain':
      return (
        <svg viewBox="0 0 980 435" role="img" aria-label="微弱传感器精密模拟采集全链路联合原理图">
          {/* E: Top Clean AVDD Cap Multiplier */}
          <g {...gProps('blk-avdd')}>
            <ZoneBox show={showZones} x={180} y={14} w={620} h={144} label="E · 电容倍增低噪模拟供电（教学示意）" color={GND_COL} active={isActive('blk-avdd')} />
            <text x={198} y={39} fill={PWR} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>+5V_SW</text>
            <path d="M 250 35 L 524 35 L 524 49" fill="none" stroke={PWR} strokeWidth={2} />
            <Dot x={290} y={35} color={PWR} />
            <path d="M 290 35 L 290 73 L 310 73" fill="none" stroke={PWR} strokeWidth={1.5} />
            <ResH cx={332} cy={73} refDes="R_B" val="1k" />
            <line x1={354} y1={73} x2={428} y2={73} stroke={SIG} strokeWidth={1.5} />
            <Dot x={385} y={73} color={SIG} />
            <line x1={385} y1={73} x2={385} y2={89} stroke={SIG} strokeWidth={1.5} />
            <CapV cx={385} cy={105} refDes="C_B" val="47µF" labelLeft={true} />
            <Gnd x={385} y={121} />
            <ResH cx={450} cy={73} refDes="R_STOP" val="100Ω" />
            <line x1={472} y1={73} x2={490} y2={73} stroke={SIG} strokeWidth={1.5} />
            <NpnSym cx={514} cy={73} refDes="Q1" part="BC847C" />
            <line x1={524} y1={97} x2={636} y2={97} stroke={GND_COL} strokeWidth={2} />
            <Dot x={590} y={97} color={GND_COL} />
            <CapV cx={590} cy={113} refDes="C_OUT" val="10µF" />
            <Gnd x={590} y={129} />
            <rect x={636} y={74} width={80} height={46} rx={5} fill={PANEL} stroke={SIG} strokeWidth={1.5}/>
            <text x={676} y={93} textAnchor="middle" fill={WIRE} fontSize={8.5}>低噪 LDO</text>
            <text x={676} y={108} textAnchor="middle" fill={MUTED} fontSize={7}>另选型</text>
            <line x1={716} y1={97} x2={745} y2={97} stroke={GND_COL} strokeWidth={1.5} />
            <text x={748} y={101} fill={GND_COL} fontSize={8}>AVDD</text>
          </g>

          {/* A–D: signal chain displaced down to leave room for the supply circuit. */}
          <g transform="translate(0 55)">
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
            <CapV cx={208} cy={231} refDes="C_DIFF" val="10nF" labelLeft={true} color={GND_COL} />
            <line x1={208} y1={196} x2={208} y2={215} stroke={GND_COL} strokeWidth={1.4} />
            <line x1={208} y1={247} x2={208} y2={254} stroke={GND_COL} strokeWidth={1.4} />
            {/* Matched common-mode capacitors return to analog ground. */}
            <Dot x={236} y={196} color={SIG} />
            <line x1={236} y1={196} x2={236} y2={190} stroke={WIRE} strokeWidth={1.4} />
            <CapV cx={236} cy={174} refDes="C_CM1" val="1nF" labelLeft={true} />
            <g transform="rotate(180 236 158)"><Gnd x={236} y={158} /></g>
            <Dot x={236} y={254} color={SIG} />
            <line x1={236} y1={254} x2={236} y2={262} stroke={WIRE} strokeWidth={1.4} />
            <CapV cx={236} cy={278} refDes="C_CM2" val="1nF" labelLeft={true} />
            <Gnd x={236} y={294} />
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
            {/* BAT54S contains a second diode, anode at GND, cathode at ADC. */}
            <line x1={872} y1={240} x2={872} y2={256} stroke={WARN} strokeWidth={1.5} />
            <g data-schematic-part="D1">
              <DiodeV cx={872} cy={274} kind="schottky" up={true} color={WARN} />
            </g>
            <line x1={872} y1={292} x2={872} y2={304} stroke={GND_COL} strokeWidth={1.5} />
            <Gnd x={872} y={304} />
            <rect x={896} y={206} width={60} height={68} rx={6} fill={ELEV} stroke={SIG} strokeWidth={2} />
            <text x={926} y={236} textAnchor="middle" fill={SIG} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>MCU</text>
            <text x={926} y={252} textAnchor="middle" fill={GND_COL} fontSize={8.5} fontFamily="var(--font-mono)">ADC_IN</text>
          </g>
          </g>
        </svg>
      );

    /* =====================================================================
     * SYS-06: High-Voltage Isolated SPI / RS485 Communication Channel
     * ===================================================================== */
    case 'comp-isolated-comm-ch':
      return (
        <svg viewBox="0 0 980 422" role="img" aria-label="高压跨隔离供电与 RS485 通信通道联合原理图">
          {/* Isolation barrier, with distinct primary and secondary returns */}
          <rect x={338} y={16} width={44} height={390} fill={WARN} fillOpacity={0.09} />
          <line x1={360} y1={14} x2={360} y2={408} stroke={WARN} strokeWidth={2.4} strokeDasharray="8 5" />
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
              <rect x={252} y={66} width={216} height={116} rx={8} fill={PANEL} stroke={SIG} strokeWidth={2.2} />
              <text x={360} y={111} textAnchor="middle" fill={SIG} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>U1 · ISO7741</text>
              <text x={360} y={129} textAnchor="middle" fill={MUTED} fontSize={8.5} fontFamily="var(--font-mono)">数字隔离</text>
            </g>
            <Vcc x={276} y={100} label="+3V3_PRI" color={SIG} />
            <line x1={276} y1={100} x2={276} y2={106} stroke={SIG} strokeWidth={1.5} />
            <CapV cx={276} cy={122} refDes="C4" val="100nF" />
            <Gnd x={276} y={138} label="GND1" />
            <text x={288} y={101} fill={SIG} fontSize={8} fontFamily="var(--font-mono)">VCC1</text>
            <Vcc x={442} y={100} label="+3V3_ISO" color={PWR} />
            <line x1={442} y1={100} x2={442} y2={106} stroke={PWR} strokeWidth={1.5} />
            <CapV cx={442} cy={122} refDes="C5" val="100nF" labelLeft />
            <Gnd x={442} y={138} label="GND_ISO" />
            <text x={430} y={101} textAnchor="end" fill={PWR} fontSize={8} fontFamily="var(--font-mono)">VCC2</text>
            <line x1={468} y1={118} x2={546} y2={118} stroke={PWR} strokeWidth={2} />
          </g>

          {/* A: Isolated DC-DC + Post LDO */}
          <g {...gProps('blk-isopwr')}>
            <ZoneBox show={showZones} x={18} y={208} w={704} h={196} label="A · 隔离 DC-DC + 后级 LDO (防轻载过压)" color={PWR} active={isActive('blk-isopwr')} />
            <text x={40} y={278} fill={SIG} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>+5V_PRI</text>
            <line x1={102} y1={274} x2={258} y2={274} stroke={SIG} strokeWidth={2} />
            <Dot x={180} y={274} color={SIG} />
            <line x1={180} y1={274} x2={180} y2={286} stroke={SIG} strokeWidth={1.6} />
            <CapV cx={180} cy={302} refDes="C1" val="4.7µF" />
            <Gnd x={180} y={318} label="GND1" />
            <g data-schematic-part="U2">
              <rect x={258} y={244} width={156} height={58} rx={7} fill={PANEL} stroke={PWR} strokeWidth={2} />
              <text x={336} y={270} textAnchor="middle" fill={PWR} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>U2 · B0505S</text>
              <text x={336} y={286} textAnchor="middle" fill={MUTED} fontSize={8} fontFamily="var(--font-mono)">隔离电源模块</text>
            </g>
            <line x1={414} y1={274} x2={466} y2={274} stroke={PWR} strokeWidth={2} />
            <text x={440} y={242} textAnchor="middle" fill={PWR} fontSize={8.5} fontFamily="var(--font-mono)">+5V_ISO_RAW</text>
            <Dot x={440} y={274} color={PWR} />
            <line x1={440} y1={274} x2={440} y2={300} stroke={PWR} strokeWidth={1.6} />
            <CapV cx={440} cy={316} refDes="C2" val="10µF" labelLeft />
            <Gnd x={440} y={332} label="GND_ISO" />
            <g data-schematic-part="U3">
              <rect x={466} y={248} width={88} height={50} rx={6} fill={PANEL} stroke={GND_COL} strokeWidth={1.8} />
              <text x={510} y={271} textAnchor="middle" fill={GND_COL} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>U3 · LDO</text>
              <text className="svg-part-val" x={510} y={285} textAnchor="middle" fill={MUTED} fontSize={7.2} fontFamily="var(--font-mono)">SPX3819-33</text>
            </g>
            <line x1={554} y1={274} x2={610} y2={274} stroke={GND_COL} strokeWidth={2} />
            <Dot x={578} y={274} color={GND_COL} />
            <line x1={578} y1={274} x2={578} y2={286} stroke={GND_COL} strokeWidth={1.6} />
            <CapV cx={578} cy={302} refDes="C3" val="2.2µF" polarized />
            <Gnd x={578} y={318} label="GND_ISO" />
            <text x={614} y={278} fill={GND_COL} fontSize={8.5} fontFamily="var(--font-mono)" fontWeight={700}>+3V3_ISO</text>
            {/* Cross-isolation Y cap C_Y */}
            <CapH cx={360} cy={380} refDes="C_Y" val="1nF Y1" color={WARN} />
            <line x1={274} y1={380} x2={344} y2={380} stroke={GND_COL} strokeWidth={1.5} />
            <line x1={376} y1={380} x2={446} y2={380} stroke={WARN} strokeWidth={1.5} />
            <text x={268} y={384} textAnchor="end" fill={GND_COL} fontSize={8.5} fontFamily="var(--font-mono)">GND1</text>
            <text x={452} y={384} fill={WARN} fontSize={8.5} fontFamily="var(--font-mono)">GND_ISO</text>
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
            <text x={671} y={96} fill={PWR} fontSize={9} fontFamily="var(--font-mono)">A</text>
            <text x={671} y={155} fill={SIG} fontSize={9} fontFamily="var(--font-mono)">B</text>
            <Vcc x={692} y={58} label="+3V3_ISO" />
            <ResV cx={692} cy={80} refDes="R_PU" val="390Ω" color={PWR} />
            <Dot x={692} y={102} color={PWR} />
            <Dot x={692} y={142} color={SIG} />
            <ResV cx={692} cy={164} refDes="R_PD" val="390Ω" color={SIG} />
            <line x1={692} x2={701} y1={186} y2={186} stroke={GND_COL} strokeWidth={1.6} />
            <text x={704} y={189} fill={GND_COL} fontSize={9.5} fontFamily="var(--font-mono)" fontWeight={700}>GND_ISO</text>
          </g>

          {/* D: 120R Termination via JP1 + Dual-Line SM712 to GND_ISO + PTC */}
          <g {...gProps('blk-term')}>
            <ZoneBox show={showZones} x={762} y={28} w={204} h={318} label="D · 终端跳线 & SM712 & 端子" color={WARN} active={isActive('blk-term')} />
            <line x1={766} y1={102} x2={820} y2={102} stroke={PWR} strokeWidth={2} />
            <line x1={864} y1={102} x2={902} y2={102} stroke={PWR} strokeWidth={2} />
            <line x1={766} y1={142} x2={820} y2={142} stroke={SIG} strokeWidth={2} />
            <line x1={864} y1={142} x2={902} y2={142} stroke={SIG} strokeWidth={2} />

            {/* JP1 + R_TERM (120R) series branch across A and B */}
            <Dot x={786} y={102} color={PWR} />
            <Dot x={808} y={142} color={SIG} />
            <path d="M 786 102 V 138 Q 794 142 786 146 V 182" fill="none" stroke={PWR} strokeWidth={1.6} />
            <g data-schematic-part="JP1">
              <rect x={773} y={182} width={26} height={30} rx={4} fill={PANEL} stroke={SIG} strokeWidth={1.8} />
              <circle cx={786} cy={190} r={2.6} fill={SIG} />
              <circle cx={786} cy={204} r={2.6} fill={SIG} />
              <line x1={786} y1={190} x2={786} y2={204} stroke={SIG} strokeWidth={2} />
              <text x={769} y={199} textAnchor="end" fill={WIRE} fontSize={8.5} fontFamily="var(--font-mono)" fontWeight={700}>JP1</text>
            </g>
            <line x1={786} y1={212} x2={786} y2={232} stroke={SIG} strokeWidth={1.6} />
            <ResV cx={786} cy={254} refDes="R_TERM" val="120Ω" labelLeft={true} />
            <path d="M 786 276 L 786 292 L 808 292 L 808 142" fill="none" stroke={SIG} strokeWidth={1.6} />

            <ResH cx={842} cy={102} refDes="PTC1" val="100mA" color={WARN} />
            <ResH cx={842} cy={142} refDes="PTC2" val="100mA" labelBelow={true} color={WARN} />

            {/* Dual-branch SM712 protecting BOTH A and B referenced to GND_ISO */}
            <Dot x={872} y={102} color={WARN} />
            <Dot x={890} y={142} color={WARN} />
            <path d="M 872 102 V 138 Q 880 142 872 146 V 200" fill="none" stroke={WARN} strokeWidth={1.5} />
            <line x1={890} y1={142} x2={890} y2={200} stroke={WARN} strokeWidth={1.5} />
            <g data-schematic-part="SM712">
              <rect x={854} y={200} width={54} height={54} rx={5} fill={PANEL} stroke={WARN} strokeWidth={1.8} />
              <text x={881} y={217} textAnchor="middle" fill={WARN} fontSize={8.8} fontFamily="var(--font-mono)" fontWeight={700}>SM712</text>
              <text x={881} y={230} textAnchor="middle" fill={MUTED} fontSize={7.2} fontFamily="var(--font-mono)">A/B 双路</text>
              <text className="svg-part-val" x={881} y={244} textAnchor="middle" fill={WARN} fontSize={7.2} fontFamily="var(--font-mono)">-7/+12V</text>
            </g>
            <line x1={881} y1={254} x2={881} y2={292} stroke={WARN} strokeWidth={1.6} />
            <Gnd x={881} y={292} label="GND_ISO" color={WARN} />

            <g data-schematic-part="J1">
              <rect x={902} y={76} width={52} height={106} rx={6} fill={ELEV} stroke={PWR} strokeWidth={2} />
              <text x={928} y={118} textAnchor="middle" fill={WIRE} fontSize={10} fontFamily="var(--font-mono)" fontWeight={700}>J1</text>
              <text x={928} y={134} textAnchor="middle" fill={PWR} fontSize={8.5} fontFamily="var(--font-mono)">A / B</text>
              <text x={928} y={149} textAnchor="middle" fill={MUTED} fontSize={7.2} fontFamily="var(--font-mono)">GND_ISO</text>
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
