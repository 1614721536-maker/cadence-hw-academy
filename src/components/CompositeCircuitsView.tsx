import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CircuitBoard,
  Compass,
  Cpu,
  Crosshair,
  Eye,
  EyeOff,
  GitBranch,
  HelpCircle,
  Layers,
  Lightbulb,
  Maximize2,
  MessageCircleQuestion,
  Pin,
  PinOff,
  RotateCcw,
  Scale,
  Tag,
  Wrench,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { CircuitBlockId, CompositeCircuitId, CompositeFlowTrace } from '../types';
import { COMPOSITE_CIRCUITS } from '../data/compositeCircuits';
import { COMPOSITE_DESIGN_GUIDES } from '../data/compositeDesignGuides';
import {
  COMPOSITE_CARD_VALUES,
  COMPOSITE_REF_CONDITIONS,
  COMPOSITE_SINGLE_PARTS,
  findOwningCardRefDes,
  lookupCompositeSinglePart,
  normalizeCompositeRefDes,
  splitCompositeRefDes,
} from '../data/compositePartValues';
import { buildCompositeQueryTokens, type SvgPartBounds } from '../utils/compositeHighlight';
import { getCompositePartDeepInfo } from '../utils/compositeTutor';
import { WORKBENCH_NAV_LABELS } from '../data/engineeringLabs';
import { COMPOSITE_SOURCES } from '../data/compositeTutorNotes';
import { CompositeSchematic } from './diagrams/CompositeSchematics';
import { RichText } from './RichText';

export type CompositeStudyTab = 'overview' | 'deep' | 'design' | 'verify';

interface CompositeCircuitsViewProps {
  selectedCompositeId: CompositeCircuitId;
  masteredComposites?: string[];
  onSelectComposite: (id: CompositeCircuitId) => void;
  onToggleMastered?: (id: CompositeCircuitId) => void;
  onOpenUnitCircuit: (id: CircuitBlockId) => void;
  onBackToUnitCircuits?: () => void;
  onOpenLab?: (id: string, ref?: string) => void;
  onAskTutor?: (prompt: string) => void;
  initialTab?: CompositeStudyTab;
}

// The same refdes can serve a completely different purpose on another sheet.
const PART_EXERCISES: Partial<Record<CompositeCircuitId, Record<string, string>>> = {
  'comp-mcu-usbc-powerpath': {
    R3: 'part-sys02', R10: 'part-sys02', R11: 'part-sys02', Q1: 'sheet-pmos',
  },
  'comp-ate-prog-port': {
    U2: 'sheet-ldo', R_SHUNT: 'part-ate', U3: 'sheet-sense', U4: 'sheet-shift',
  },
  'comp-isolated-comm-ch': {
    R_PU: 'part-rs485', R_PD: 'part-rs485', JP1: 'part-rs485', R_TERM: 'part-rs485',
  },
};

const TRACE_BADGE: Record<CompositeFlowTrace['kind'], { label: string; cls: string }> = {
  power: { label: '电源流', cls: 'badge-amber' },
  control: { label: '控制/信号流', cls: 'badge-accent' },
  feedback: { label: '反馈/闭环', cls: 'badge-green' },
  fault: { label: '故障传播', cls: 'badge-red' },
};

const clampZoom = (s: number) => Math.min(3.5, Math.max(0.5, Math.round(s * 100) / 100));

export const CompositeCircuitsView: React.FC<CompositeCircuitsViewProps> = ({
  selectedCompositeId,
  masteredComposites = [],
  onSelectComposite,
  onToggleMastered,
  onOpenUnitCircuit,
  onBackToUnitCircuits,
  onOpenLab,
  onAskTutor,
  initialTab = 'overview',
}) => {
  const [showDirectory, setShowDirectory] = useState(true);
  const [showZones, setShowZones] = useState(true);
  const [showValues, setShowValues] = useState(true);
  const [stickyDock, setStickyDock] = useState(true);
  const [focusedBlockId, setFocusedBlockId] = useState<string | null>(null);
  const [activeTraceId, setActiveTraceId] = useState<string | null>(null);
  const [focusedPartRef, setFocusedPartRef] = useState<string | null>(null);
  const [partBounds, setPartBounds] = useState<SvgPartBounds | null>(null);
  const [zoomPartBounds, setZoomPartBounds] = useState<SvgPartBounds | null>(null);
  const [studyTab, setStudyTab] = useState<CompositeStudyTab>(initialTab);
  const [shownHints, setShownHints] = useState<Record<number, boolean>>({});
  const [shownAnswers, setShownAnswers] = useState<Record<number, boolean>>({});

  const partCardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const pendingScrollCardRef = useRef<string | null>(null);

  // Fullscreen pan & wheel-zoom modal state
  const [zoomOpen, setZoomOpen] = useState(false);
  const [zoomScale, setZoomScale] = useState(1);
  const [zoomPan, setZoomPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const panStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);
  const ignoreZoomClickRef = useRef(false);
  const pendingAutoCenterRef = useRef(false);
  const zoomStageRef = useRef<HTMLDivElement>(null);
  const zoomCanvasRef = useRef<HTMLDivElement>(null);

  const resetZoomView = () => {
    setZoomScale(1);
    setZoomPan({ x: 0, y: 0 });
  };

  const centerZoomOnBounds = (bounds: SvgPartBounds | null) => {
    const canvas = zoomCanvasRef.current;
    if (!canvas || !bounds || bounds.matchCount === 0 || bounds.width <= 0 || bounds.height <= 0) {
      return;
    }
    const cw = canvas.offsetWidth || canvas.clientWidth;
    const ch = canvas.offsetHeight || (cw * bounds.vbH) / bounds.vbW;
    if (cw <= 0 || ch <= 0) return;

    const targetScale = clampZoom(
      Math.min(
        2.35,
        Math.max(1.65, Math.min(bounds.vbW / (bounds.width * 3.6), bounds.vbH / (bounds.height * 3.6)))
      )
    );
    const dx = (bounds.x + bounds.width / 2) / bounds.vbW - 0.5;
    const dy = (bounds.y + bounds.height / 2) / bounds.vbH - 0.5;
    setZoomScale(targetScale);
    setZoomPan({
      x: Math.round(-dx * cw * targetScale),
      y: Math.round(-dy * ch * targetScale),
    });
  };

  useEffect(() => {
    setFocusedBlockId(null);
    setActiveTraceId(null);
    setFocusedPartRef(null);
    setPartBounds(null);
    setZoomPartBounds(null);
    setShownHints({});
    setShownAnswers({});
    setZoomOpen(false);
    partCardRefs.current = {};
    pendingScrollCardRef.current = null;
  }, [selectedCompositeId]);

  useEffect(() => {
    if (zoomOpen && !pendingAutoCenterRef.current) {
      resetZoomView();
    } else if (!zoomOpen) {
      setZoomPartBounds(null);
      pendingAutoCenterRef.current = false;
    }
  }, [zoomOpen]);

  useEffect(() => {
    if (!zoomOpen || !pendingAutoCenterRef.current || !zoomPartBounds) return;
    if (zoomPartBounds.matchCount > 0 && zoomPartBounds.width > 0) {
      pendingAutoCenterRef.current = false;
      requestAnimationFrame(() => centerZoomOnBounds(zoomPartBounds));
    }
  }, [zoomOpen, zoomPartBounds]);

  useEffect(() => {
    if (studyTab !== 'deep' || !pendingScrollCardRef.current) return;
    const targetRef = pendingScrollCardRef.current;
    pendingScrollCardRef.current = null;
    requestAnimationFrame(() => {
      const cardEl = partCardRefs.current[targetRef];
      if (cardEl && typeof cardEl.scrollIntoView === 'function') {
        cardEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
  }, [studyTab, selectedCompositeId, focusedPartRef]);

  useEffect(() => {
    const el = zoomStageRef.current;
    if (!zoomOpen || !el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.18 : -0.18;
      setZoomScale((prev) => clampZoom(prev + delta));
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setZoomOpen(false);
      } else if (e.key === '+' || e.key === '=') {
        setZoomScale((prev) => clampZoom(prev + 0.25));
      } else if (e.key === '-') {
        setZoomScale((prev) => clampZoom(prev - 0.25));
      } else if (e.key === '0') {
        resetZoomView();
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    return () => {
      el.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [zoomOpen]);

  const activeIndex = useMemo(() => {
    const idx = COMPOSITE_CIRCUITS.findIndex((c) => c.id === selectedCompositeId);
    return idx >= 0 ? idx : 0;
  }, [selectedCompositeId]);

  const active = COMPOSITE_CIRCUITS[activeIndex];
  const prevComposite = activeIndex > 0 ? COMPOSITE_CIRCUITS[activeIndex - 1] : null;
  const nextComposite =
    activeIndex < COMPOSITE_CIRCUITS.length - 1 ? COMPOSITE_CIRCUITS[activeIndex + 1] : null;

  const guide = COMPOSITE_DESIGN_GUIDES[active.id];
  const cardValues = COMPOSITE_CARD_VALUES[active.id];
  const singleParts = COMPOSITE_SINGLE_PARTS[active.id];
  const partExercise = focusedPartRef && PART_EXERCISES[active.id]?.[focusedPartRef];
  const refCondition = COMPOSITE_REF_CONDITIONS[active.id];

  const focusedSinglePart = useMemo(
    () => (focusedPartRef ? lookupCompositeSinglePart(active.id, focusedPartRef) : null),
    [active.id, focusedPartRef]
  );

  const focusedOwningCard = useMemo(
    () => (focusedPartRef ? findOwningCardRefDes(guide.componentMatrix, focusedPartRef) : null),
    [guide.componentMatrix, focusedPartRef]
  );

  const focusedQueryTokens = useMemo(
    () => (focusedPartRef ? new Set(buildCompositeQueryTokens(focusedPartRef)) : null),
    [focusedPartRef]
  );

  const isPillActive = (pillRef: string): boolean => {
    if (!focusedPartRef) return false;
    if (normalizeCompositeRefDes(focusedPartRef).toUpperCase() === pillRef.toUpperCase()) return true;
    if (!focusedQueryTokens) return false;
    return buildCompositeQueryTokens(pillRef).some((t) => focusedQueryTokens.has(t));
  };

  const masteredSet = useMemo(() => new Set(masteredComposites), [masteredComposites]);
  const masteredCount = COMPOSITE_CIRCUITS.filter((c) => masteredSet.has(c.id)).length;
  const isMastered = masteredSet.has(active.id);

  const activeTrace = useMemo(
    () => (activeTraceId ? active.traces.find((t) => t.id === activeTraceId) ?? null : null),
    [active, activeTraceId]
  );

  const activeBlockIds = useMemo(() => {
    if (activeTrace) return activeTrace.highlightBlockIds;
    if (focusedBlockId) return [focusedBlockId];
    return [];
  }, [activeTrace, focusedBlockId]);

  const focusedBlock = useMemo(
    () => (focusedBlockId ? active.subBlocks.find((b) => b.id === focusedBlockId) ?? null : null),
    [active, focusedBlockId]
  );

  const handleSwitchComposite = (id: CompositeCircuitId, scrollTop = false) => {
    onSelectComposite(id);
    setStudyTab('overview');
    if (scrollTop && typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleToggleBlock = (blockId: string) => {
    setActiveTraceId(null);
    setFocusedPartRef(null);
    setFocusedBlockId((prev) => (prev === blockId ? null : blockId));
  };

  const handleToggleTrace = (traceId: string) => {
    setFocusedBlockId(null);
    setFocusedPartRef(null);
    setActiveTraceId((prev) => (prev === traceId ? null : traceId));
  };

  const handleFocusPart = (refDes: string, toggle = true, autoCenterZoom = false) => {
    const clean = normalizeCompositeRefDes(refDes);
    if (!clean) return;
    setFocusedBlockId(null);
    setActiveTraceId(null);
    setFocusedPartRef((prev) => {
      const same = prev !== null && normalizeCompositeRefDes(prev).toUpperCase() === clean.toUpperCase();
      if (toggle && same) {
        return null;
      }
      if (autoCenterZoom) {
        pendingAutoCenterRef.current = true;
      }
      return clean;
    });
  };

  const handleClearFocus = () => {
    setFocusedBlockId(null);
    setActiveTraceId(null);
    setFocusedPartRef(null);
  };

  const handleJumpToPartCard = (cardRefDes: string) => {
    setZoomOpen(false);
    pendingScrollCardRef.current = cardRefDes;
    if (studyTab !== 'deep') {
      setStudyTab('deep');
    } else {
      requestAnimationFrame(() => {
        const cardEl = partCardRefs.current[cardRefDes];
        if (cardEl && typeof cardEl.scrollIntoView === 'function') {
          cardEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      });
    }
  };

  const handleOpenZoomFocused = () => {
    if (focusedPartRef) {
      pendingAutoCenterRef.current = true;
    }
    setZoomOpen(true);
  };

  return (
    <div className="stack-lg">
      {/* Dedicated Top-Level Page Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">
            进阶 · 联合整图拆解与独立设计（{COMPOSITE_CIRCUITS.length} 套工程整图）
          </h1>
          <p className="page-subtitle">
            专为“单模块能看懂、一合起来就发懵”与“想独立画板成为硬件工程师”打造：架构取舍 → 全工况原理 → 逐器件手册 → 从零设计 6 步法 → PCB 死线法则
          </p>
        </div>
        <div className="flex-row flex-wrap">
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setShowDirectory((prev) => !prev)}
          >
            {showDirectory ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            <span>
              {showDirectory
                ? `收起 ${COMPOSITE_CIRCUITS.length} 套目录`
                : `展开全部 ${COMPOSITE_CIRCUITS.length} 套目录`}
            </span>
          </button>
          {onBackToUnitCircuits && (
            <button type="button" className="btn btn-sm" onClick={onBackToUnitCircuits}>
              <ArrowLeft size={14} />
              <span>返回新手 50 套核心电路</span>
            </button>
          )}
          <span className="badge badge-green mono">
            已吃透 {masteredCount} / {COMPOSITE_CIRCUITS.length} 套
          </span>
        </div>
      </div>

      {/* Study Roadmap Banner */}
      <div className="callout callout-accent">
        <strong style={{ color: 'var(--accent)' }}>进阶学习四步法（建议按下方 4 个标签页顺序吃透）：</strong>
        <span>
          <strong>① 拆图与架构取舍</strong>（先点“盲看练眼力”自己切块，再懂为什么不能更简单）→{' '}
          <strong>② 全工况与逐器件精讲</strong>（顺着上电/稳态/瞬态/故障推演，吃透每颗器件）→{' '}
          <strong>③ 从零独立设计</strong>（拿到空白 OrCAD 页的 6 步选型定参法 + PCB 法则）→{' '}
          <strong>④ 交界坑·排障·自检</strong>（闭卷答出 3 道审图题即算真正过关）。
        </span>
      </div>

      {/* Collapsible 12 Integrated Sheet Selector Grid */}
      {showDirectory && (
        <div className="grid-3">
          {COMPOSITE_CIRCUITS.map((comp) => {
            const isSelected = comp.id === active.id;
            const compMastered = masteredSet.has(comp.id);
            return (
              <button
                key={comp.id}
                type="button"
                onClick={() => handleSwitchComposite(comp.id)}
                className={`card-elevated card-part-interactive stack-sm${
                  isSelected ? ' card-part-selected' : ''
                }`}
                style={{ textAlign: 'left', gap: '5px', padding: '12px 14px' }}
              >
                <div className="flex-between" style={{ gap: '6px' }}>
                  <span className="badge badge-accent mono">{comp.code}</span>
                  <div className="flex-row" style={{ gap: '4px' }}>
                    {compMastered && (
                      <span className="badge badge-green" style={{ fontSize: '11px' }}>
                        <CheckCircle2 size={11} />
                        已吃透
                      </span>
                    )}
                    <span className="badge mono" style={{ fontSize: '11px' }}>
                      {comp.combinedCount} 模块
                    </span>
                  </div>
                </div>
                <div style={{ fontWeight: 700, fontSize: '13.5px', color: 'var(--text)', lineHeight: 1.4 }}>
                  {comp.domain}
                </div>
                <div className="text-muted mono" style={{ fontSize: '11px' }}>
                  {comp.sheetName} · ~{comp.partCount} 器件
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Active Sheet Header */}
      <div className="card stack-sm">
        <div className="flex-between flex-wrap" style={{ gap: '8px' }}>
          <div className="flex-row flex-wrap" style={{ gap: '6px' }}>
            <span className="badge badge-accent mono">
              {active.code} · {active.sheetName}
            </span>
            <span className="badge badge-amber">{active.difficulty}</span>
            <span className="badge">{active.combinedCount} 个单元电路联合</span>
            <span className="badge badge-green">{guide.componentMatrix.length} 颗核心器件精讲</span>
          </div>
          <div className="flex-row flex-wrap" style={{ gap: '8px' }}>
            {onToggleMastered && (
              <button
                type="button"
                className={`btn btn-sm ${isMastered ? 'btn-success' : ''}`}
                onClick={() => onToggleMastered(active.id)}
              >
                <CheckCircle2 size={14} />
                <span>{isMastered ? '已吃透（点击取消）' : '标记为已吃透'}</span>
              </button>
            )}
            <button
              type="button"
              className={`btn btn-sm ${showValues ? 'btn-success' : ''}`}
              onClick={() => setShowValues((prev) => !prev)}
            >
              <Tag size={14} />
              <span>{showValues ? '显示参考值：开' : '显示参考值：关'}</span>
            </button>
            <button
              type="button"
              className={`btn btn-sm ${!showZones ? 'btn-primary' : ''}`}
              onClick={() => setShowZones((prev) => !prev)}
            >
              {showZones ? <EyeOff size={14} /> : <Eye size={14} />}
              <span>{showZones ? '盲看练眼力（隐藏分区框）' : '显示模块分区框'}</span>
            </button>
            <button
              type="button"
              className={`btn btn-sm ${stickyDock ? 'btn-success' : ''}`}
              onClick={() => setStickyDock((prev) => !prev)}
            >
              {stickyDock ? <Pin size={14} /> : <PinOff size={14} />}
              <span>{stickyDock ? '整图吸顶对照：开' : '开启整图吸顶'}</span>
            </button>
            <button type="button" className="btn btn-sm" onClick={handleOpenZoomFocused}>
              <Maximize2 size={14} />
              <span>全屏放大看图</span>
            </button>
            {onOpenLab && active.id === 'comp-mcu-usbc-powerpath' && (
              <>
                <button type="button" className="btn btn-sm" onClick={() => onOpenLab('part-sys02')}>
                  <Activity size={14} />
                  <span>练：拔线栅压拆改</span>
                </button>
                <button type="button" className="btn btn-sm" onClick={() => onOpenLab('sheet-pmos')}>
                  <BookOpen size={14} />
                  <span>练：AO3401A 手册查表</span>
                </button>
              </>
            )}
            {onOpenLab && active.id === 'comp-ate-prog-port' && (
              <>
                <button type="button" className="btn btn-sm" onClick={() => onOpenLab('part-ate')}>
                  <Activity size={14} />
                  <span>练：分流检流拆改</span>
                </button>
                <button type="button" className="btn btn-sm" onClick={() => onOpenLab('sheet-ldo')}>
                  <BookOpen size={14} />
                  <span>练：TPS73101 手册查表</span>
                </button>
                <button type="button" className="btn btn-sm" onClick={() => onOpenLab('sheet-shift')}>
                  <BookOpen size={14} />
                  <span>练：1.2 V 电平转换查表</span>
                </button>
                <button type="button" className="btn btn-sm" onClick={() => onOpenLab('exam-ate')}>
                  <CircuitBoard size={14} />
                  <span>考：高边检流闭卷设计</span>
                </button>
              </>
            )}
            {onOpenLab && active.id === 'comp-isolated-comm-ch' && (
              <button type="button" className="btn btn-sm" onClick={() => onOpenLab('part-rs485')}>
                <Activity size={14} />
                <span>练：RS-485 偏置拆改</span>
              </button>
            )}
            {onAskTutor && (
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() =>
                  onAskTutor(
                    '请讲清整张图的工作原理，按工况说明回路怎么切换，再逐个讲每个器件的作用、取值、删掉的后果和测法。'
                  )
                }
              >
                <MessageCircleQuestion size={14} />
                <span>让助教逐件讲全图</span>
              </button>
            )}
          </div>
        </div>
        <h2 style={{ fontSize: '19px', fontWeight: 700, paddingTop: '2px' }}>{active.title}</h2>
        <p className="text-muted" style={{ fontSize: '13.5px', lineHeight: 1.65 }}>
          <RichText text={active.summary} />
        </p>
      </div>

      {/* Sticky Interactive Integrated Schematic Dock */}
      <div
        className={stickyDock ? 'card stack-sm schematic-sticky-dock' : 'card stack-sm'}
        data-testid="composite-schematic-dock"
      >
        {/* Fixed-height status bar (zero hover/click layout shift) */}
        <div
          className="flex-between"
          style={{
            height: '36px',
            flexShrink: 0,
            padding: '0 12px',
            borderRadius: 'var(--radius-sm)',
            background:
              focusedPartRef || activeBlockIds.length > 0 ? 'var(--accent-soft)' : 'var(--elevated)',
            border:
              focusedPartRef || activeBlockIds.length > 0
                ? '1px solid var(--accent)'
                : '1px solid var(--border)',
            fontSize: '12.5px',
            gap: '8px',
            overflow: 'hidden',
          }}
        >
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>
            {focusedPartRef ? (
              <>
                <strong className="text-accent">精准定位器件：</strong>
                <span className="mono" style={{ fontWeight: 700, color: 'var(--text)' }}>
                  {focusedPartRef}
                </span>
                {(focusedSinglePart?.name || focusedOwningCard?.name) && (
                  <span> · {focusedSinglePart?.name ?? focusedOwningCard?.name}</span>
                )}
                {(focusedSinglePart?.shortVal ||
                  (focusedOwningCard && cardValues[focusedOwningCard.refDes])) && (
                  <span className="mono text-amber" style={{ marginLeft: '6px', fontWeight: 600 }}>
                    [参考值：{focusedSinglePart?.shortVal ?? cardValues[focusedOwningCard!.refDes]}]
                  </span>
                )}
                {partBounds && partBounds.matchCount === 0 && (
                  <span className="text-muted" style={{ marginLeft: '6px' }}>
                    （示意图简略未单独画出）
                  </span>
                )}
              </>
            ) : activeTrace ? (
              <>
                <strong className="text-accent">正在追踪链路：</strong>
                <span>
                  {activeTrace.label}（{activeTrace.summary}）
                </span>
              </>
            ) : focusedBlock ? (
              <>
                <strong className="text-accent">正在透视子模块：</strong>
                <span className="mono" style={{ fontWeight: 700 }}>
                  {focusedBlock.tag} · {focusedBlock.title}
                </span>
              </>
            ) : (
              <span className="text-muted">
                全景视角：直接点图上任意单颗器件可精准锁定，点空白分区框透视模块（点「全屏放大看图」可自动居中聚焦）
              </span>
            )}
          </span>
          <div className="flex-row" style={{ gap: '4px', flexShrink: 0 }}>
            {focusedPartRef && onAskTutor && (
              <button
                type="button"
                className="btn btn-sm"
                style={{ padding: '2px 8px', fontSize: '11.5px' }}
                onClick={() => onAskTutor('请讲清 ' + focusedPartRef + ' 的作用、取值、删掉的后果和测法。')}
              >
                讲解 {focusedPartRef}
              </button>
            )}
            {focusedPartRef && focusedOwningCard && (
              <button
                type="button"
                className="btn btn-sm"
                style={{ padding: '2px 8px', fontSize: '11.5px' }}
                onClick={() => handleJumpToPartCard(focusedOwningCard.refDes)}
              >
                看精讲卡片
              </button>
            )}
            {focusedPartRef && (
              <button
                type="button"
                className="btn btn-sm"
                style={{ padding: '2px 8px', fontSize: '11.5px' }}
                onClick={handleOpenZoomFocused}
              >
                <Crosshair size={12} />
                <span>放大聚焦</span>
              </button>
            )}
            {(focusedPartRef || activeBlockIds.length > 0) && (
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                style={{ flexShrink: 0, padding: '2px 8px' }}
                onClick={handleClearFocus}
              >
                恢复全景
              </button>
            )}
          </div>
        </div>

        {/* Flow Trace Switcher */}
        <div className="flex-row flex-wrap" style={{ gap: '6px' }}>
          <span className="text-muted flex-row" style={{ fontSize: '12px', gap: '4px' }}>
            <GitBranch size={13} />
            追踪链路：
          </span>
          {active.traces.map((tr) => {
            const isSel = activeTraceId === tr.id;
            return (
              <button
                key={tr.id}
                type="button"
                className={`btn btn-sm ${isSel ? 'btn-primary' : ''}`}
                onClick={() => handleToggleTrace(tr.id)}
              >
                <span>{tr.label}</span>
              </button>
            );
          })}
        </div>

        {/* Exact Single-Part Quick-Locate Strip (single scrollable row) */}
        <div className="composite-part-strip" aria-label="单颗器件精准定位栏">
          <span className="text-muted flex-row" style={{ fontSize: '12px', gap: '4px', flexShrink: 0 }}>
            <Crosshair size={13} />
            精准定位：
          </span>
          {singleParts.map((sp) => (
            <button
              key={`${active.id}-pill-${sp.refDes}`}
              type="button"
              className={`composite-part-pill${isPillActive(sp.refDes) ? ' active' : ''}`}
              title={`${sp.refDes} · ${sp.name}（典型参考值：${sp.shortVal}）`}
              onClick={() => handleFocusPart(sp.refDes)}
            >
              {sp.refDes}
            </button>
          ))}
        </div>

        <div className="diagram-box diagram-box-clickable">
          <CompositeSchematic
            compositeId={active.id}
            activeBlockIds={activeBlockIds}
            showZones={showZones}
            showValues={showValues}
            highlightedRefDes={focusedPartRef}
            onSelectBlock={handleToggleBlock}
            onSelectPart={(refDes) => handleFocusPart(refDes)}
            onHighlightBounds={setPartBounds}
          />
        </div>

        {/* Single-Source Interactive Per-Footprint Deep Inspector (synced with SVG & AI tutor) */}
        {focusedPartRef && (() => {
          const deepInfos = getCompositePartDeepInfo(active, focusedPartRef);
          if (!deepInfos.length) return null;
          return (
            <div
              className="card-elevated stack-sm"
              data-testid="composite-single-part-deep-dive"
              style={{ padding: '12px 14px', borderColor: 'var(--accent)' }}
            >
              <div className="flex-between flex-wrap" style={{ gap: '8px' }}>
                <div style={{ fontWeight: 700, fontSize: '13px', color: 'var(--accent)' }}>
                  单颗位号深度剖析（与离线/在线 AI 同源）
                </div>
                {partExercise && onOpenLab && (
                  <button type="button" className="btn btn-sm" onClick={() => onOpenLab(partExercise, focusedPartRef)}>
                    <BookOpen size={13} />
                    <span>配套练习 · {WORKBENCH_NAV_LABELS[partExercise]}</span>
                  </button>
                )}
                {onAskTutor && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() =>
                      onAskTutor(
                        '请讲清 ' + focusedPartRef + ' 的作用、取值、删掉的后果和测法。'
                      )
                    }
                  >
                    <MessageCircleQuestion size={13} />
                    <span>向 AI 深挖 {focusedPartRef}</span>
                  </button>
                )}
              </div>
              <div className="stack-sm">
                {deepInfos.map((info) => (
                  <div
                    key={`${active.id}-deep-${info.ref}`}
                    className="stack-sm"
                    style={{
                      gap: '6px',
                      paddingTop: deepInfos.length > 1 ? '6px' : 0,
                      borderTop: deepInfos.length > 1 ? '1px solid var(--border)' : 'none',
                    }}
                  >
                    <div className="flex-row flex-wrap" style={{ gap: '6px', alignItems: 'center' }}>
                      <span className="badge badge-accent mono" style={{ fontWeight: 700 }}>
                        {info.ref}
                      </span>
                      <strong style={{ fontSize: '13px' }}>{info.name}</strong>
                      <span className="badge badge-green mono">{info.value}</span>
                      {info.blockTag && (
                        <span className="badge mono">
                          {info.blockTag} · {info.blockTitle}
                        </span>
                      )}
                    </div>
                    <div className="grid-2" style={{ gap: '6px', fontSize: '12.5px', lineHeight: 1.6 }}>
                      <div>
                        <strong className="text-green">连接与工况：</strong>
                        <span>{info.role}</span>
                      </div>
                      <div>
                        <strong className="text-red">漏装 / 开路与故障后果：</strong>
                        <span>{info.open}</span>
                      </div>
                      <div>
                        <strong className="text-amber">选型计算与错值后果：</strong>
                        <span>{info.change}</span>
                      </div>
                      <div>
                        <strong className="text-accent">测点与预期值：</strong>
                        <span>{info.observe}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })()}
      </div>

      {/* Active Trace Breakdown (visible across all tabs when a trace is selected) */}
      {activeTrace && (
        <div className="card stack-md" style={{ borderColor: 'var(--accent)' }}>
          <div className="flex-between flex-wrap" style={{ gap: '8px' }}>
            <div className="flex-row" style={{ gap: '8px' }}>
              <span className={`badge ${TRACE_BADGE[activeTrace.kind].cls}`}>
                {TRACE_BADGE[activeTrace.kind].label}
              </span>
              <h3 className="card-title">{activeTrace.label}</h3>
            </div>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setActiveTraceId(null)}
            >
              关闭链路追踪
            </button>
          </div>
          <div className="flex-row flex-wrap" style={{ gap: '6px', alignItems: 'center' }}>
            {activeTrace.pathChain.map((node, i) => (
              <React.Fragment key={`${activeTrace.id}-n-${i}`}>
                <span className="badge badge-accent mono">{node}</span>
                {i < activeTrace.pathChain.length - 1 && (
                  <ArrowRight size={13} className="text-muted" />
                )}
              </React.Fragment>
            ))}
          </div>
          <div className="step-list">
            {activeTrace.steps.map((st, idx) => (
              <div key={`${activeTrace.id}-s-${idx}`} className="step-item">
                <span className="step-num">{idx + 1}</span>
                <div style={{ fontSize: '13.5px', lineHeight: 1.7 }}>
                  <RichText text={st} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4 Deep Study Tabs */}
      <div className="tabs" role="tablist" aria-label="进阶整图学习视角">
        <button
          type="button"
          role="tab"
          aria-selected={studyTab === 'overview'}
          className={`tab-btn ${studyTab === 'overview' ? 'active' : ''}`}
          onClick={() => setStudyTab('overview')}
        >
          <Layers size={15} />
          <span>① 拆图与架构取舍</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={studyTab === 'deep'}
          className={`tab-btn ${studyTab === 'deep' ? 'active' : ''}`}
          onClick={() => setStudyTab('deep')}
        >
          <Activity size={15} />
          <span>② 全工况与逐器件精讲 ({guide.componentMatrix.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={studyTab === 'design'}
          className={`tab-btn ${studyTab === 'design' ? 'active' : ''}`}
          onClick={() => setStudyTab('design')}
        >
          <Compass size={15} />
          <span>③ 从零独立设计 ({guide.designFromScratch.length} 步)</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={studyTab === 'verify'}
          className={`tab-btn ${studyTab === 'verify' ? 'active' : ''}`}
          onClick={() => setStudyTab('verify')}
        >
          <Wrench size={15} />
          <span>④ 交界坑·排障·自检</span>
        </button>
      </div>

      {/* TAB 1: Blind-Read Strategy + Sub-Blocks + Architecture Trade-offs */}
      {studyTab === 'overview' && (
        <div className="stack-lg">
          <div className="card stack-md">
            <h3 className="card-title text-green">
              <Eye size={16} />
              <span>老工程师拿到这张陌生整图，怎么一步步切块看懂？</span>
            </h3>
            <div className="step-list">
              {active.blindReadStrategy.map((step, idx) => (
                <div key={`${active.id}-br-${idx}`} className="step-item">
                  <span
                    className="step-num"
                    style={{
                      background: 'var(--green-soft)',
                      borderColor: 'var(--green)',
                      color: 'var(--green)',
                    }}
                  >
                    {idx + 1}
                  </span>
                  <div style={{ fontSize: '13.5px', lineHeight: 1.75 }}>
                    <RichText text={step} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="card stack-md">
            <h3 className="card-title text-accent">
              <Layers size={16} />
              <span>整图拆出的 {active.subBlocks.length} 个子模块（点卡片透视上方对应区域）</span>
            </h3>
            <div className="grid-2">
              {active.subBlocks.map((blk) => {
                const isSel = activeBlockIds.includes(blk.id);
                return (
                  <div
                    key={blk.id}
                    role="button"
                    tabIndex={0}
                    className={`card-elevated card-part-interactive stack-sm${
                      isSel ? ' card-part-selected' : ''
                    }`}
                    style={{ gap: '8px', justifyContent: 'space-between' }}
                    onClick={() => handleToggleBlock(blk.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleToggleBlock(blk.id);
                      }
                    }}
                  >
                    <div className="stack-sm" style={{ gap: '6px' }}>
                      <div className="flex-between flex-wrap" style={{ gap: '6px' }}>
                        <span className="badge badge-accent mono">{blk.tag}</span>
                        <span style={{ fontWeight: 700, fontSize: '14px', color: 'var(--text)' }}>
                          {blk.title}
                        </span>
                      </div>
                      <div className="flex-row flex-wrap" style={{ gap: '4px' }}>
                        {blk.refdes.map((r) => {
                          const sp = lookupCompositeSinglePart(active.id, r);
                          if (!sp) {
                            return (
                              <span
                                key={r}
                                className="badge mono"
                                style={{ fontSize: '11px', opacity: 0.78 }}
                                title="示意图简略未单独画出，请看 Tab ② 精讲卡片"
                              >
                                {r}
                              </span>
                            );
                          }
                          const isHit = isPillActive(sp.refDes);
                          return (
                            <button
                              key={r}
                              type="button"
                              className={`composite-part-pill${isHit ? ' active' : ''}`}
                              style={{ fontSize: '11px', padding: '1px 7px' }}
                              title={`点击精准定位 ${sp.refDes}（${sp.shortVal}）`}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleFocusPart(sp.refDes);
                              }}
                            >
                              {r}
                            </button>
                          );
                        })}
                      </div>
                      <div style={{ fontSize: '13px', lineHeight: 1.65 }}>
                        <strong className="text-green">职责：</strong>
                        <RichText text={blk.role} />
                      </div>
                      <div style={{ fontSize: '13px', lineHeight: 1.7, color: 'var(--muted)' }}>
                        <strong style={{ color: 'var(--text)' }}>在整图里的联动原理：</strong>
                        <RichText text={blk.principle} />
                      </div>
                    </div>
                    <div className="flex-row flex-wrap" style={{ justifyContent: 'flex-end', gap: '6px' }}>
                      {onAskTutor && (
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost"
                          onClick={(e) => {
                            e.stopPropagation();
                            onAskTutor(
                              `在进阶整图【${active.code}】中，请深度拆解子模块【${blk.tag} ${blk.title}】（器件：${blk.refdes.join('、')}）的底层工作原理，以及它和前后级模块是如何互相牵制的。`
                            );
                          }}
                        >
                          <MessageCircleQuestion size={13} />
                          <span>问 AI</span>
                        </button>
                      )}
                      {blk.linkedCircuitId && (
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (blk.linkedCircuitId) onOpenUnitCircuit(blk.linkedCircuitId);
                          }}
                        >
                          <span>去单看单元电路</span>
                          <ArrowRight size={13} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="card stack-md">
            <h3 className="card-title text-amber">
              <Scale size={16} />
              <span>架构取舍：为什么必须这样搭？换个更简单的方案为什么会翻车？</span>
            </h3>
            <div className="stack-md">
              {guide.architectureWhy.map((item, idx) => (
                <div
                  key={`${active.id}-arch-${idx}`}
                  className="card-elevated stack-sm"
                  style={{ gap: '8px', borderLeft: '3px solid var(--amber)' }}
                >
                  <div style={{ fontWeight: 700, fontSize: '14.5px', color: 'var(--text)' }}>
                    {idx + 1}. <RichText text={item.naiveIdea} />
                  </div>
                  <div style={{ fontSize: '13.5px', lineHeight: 1.7 }}>
                    <strong className="text-red">为什么会翻车：</strong>
                    <RichText text={item.whyItFails} />
                  </div>
                  <div style={{ fontSize: '13.5px', lineHeight: 1.7 }}>
                    <strong className="text-green">本整图如何解决：</strong>
                    <RichText text={item.howThisSolvesIt} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-primary" onClick={() => setStudyTab('deep')}>
              <span>下一步：② 全工况与逐器件精讲</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: Full-State Physics Walkthrough + Per-Component Role Matrix */}
      {studyTab === 'deep' && (
        <div className="stack-lg">
          <div className="card stack-md">
            <h3 className="card-title text-accent">
              <Activity size={16} />
              <span>全工况逐态原理推演（冷态 → 上电 → 稳态 → 瞬态 → 故障/掉电）</span>
            </h3>
            <div className="stack-md">
              {guide.stateWalkthrough.map((st, idx) => (
                <div key={`${active.id}-st-${idx}`} className="card-elevated stack-sm" style={{ gap: '8px' }}>
                  <div className="flex-between flex-wrap" style={{ gap: '6px' }}>
                    <span style={{ fontWeight: 700, fontSize: '14.5px', color: 'var(--accent)' }}>
                      {st.phase}
                    </span>
                    <span className="badge" style={{ fontSize: '11.5px' }}>
                      触发：<RichText text={st.trigger} />
                    </span>
                  </div>
                  <div className="step-list">
                    {st.causalChain.map((line, li) => (
                      <div key={`${active.id}-st-${idx}-l-${li}`} className="step-item">
                        <span className="step-num">{li + 1}</span>
                        <div style={{ fontSize: '13.5px', lineHeight: 1.75 }}>
                          <RichText text={line} />
                        </div>
                      </div>
                    ))}
                  </div>
                  <div
                    className="mono"
                    style={{
                      fontSize: '12px',
                      padding: '8px 10px',
                      borderRadius: 'var(--radius-sm)',
                      background: 'var(--panel)',
                      border: '1px solid var(--border)',
                      color: 'var(--green)',
                    }}
                  >
                    关键节点状态：<RichText text={st.keyNodeState} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="card stack-md">
            <h3 className="card-title text-green">
              <Cpu size={16} />
              <span>逐颗核心器件设计手册（点击卡片或单个位号，在上方整图精准定位）</span>
            </h3>
            <div className="callout callout-amber" style={{ fontSize: '12.5px', padding: '8px 12px', lineHeight: 1.6 }}>
              <strong style={{ color: 'var(--amber)' }}>典型参考值说明：</strong>
              <span>
                {refCondition}。下方与图上标注的阻容/型号仅为<strong>一组自洽的典型参考 BOM</strong>，便于对照学习；实际画板须按你的电压、电流与 Datasheet 重新核算（顶部可随时关闭「显示参考值」恢复纯拓扑视角）。
              </span>
            </div>
            <div className="grid-2">
              {guide.componentMatrix.map((part) => {
                const subRefs = splitCompositeRefDes(part.refDes);
                const cardVal = cardValues[part.refDes];
                const isCardSelected = Boolean(
                  focusedOwningCard && focusedOwningCard.refDes === part.refDes
                );
                return (
                  <div
                    key={`${active.id}-part-${part.refDes}`}
                    ref={(el) => {
                      partCardRefs.current[part.refDes] = el;
                    }}
                    role="button"
                    tabIndex={0}
                    className={`card-elevated card-part-interactive stack-sm${
                      isCardSelected ? ' card-part-selected' : ''
                    }`}
                    style={{ gap: '7px', justifyContent: 'space-between' }}
                    onClick={() => handleFocusPart(part.refDes)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleFocusPart(part.refDes);
                      }
                    }}
                  >
                    <div className="stack-sm" style={{ gap: '6px' }}>
                      <div className="flex-between flex-wrap" style={{ gap: '6px' }}>
                        <div className="flex-row flex-wrap" style={{ gap: '4px' }}>
                          <span className="badge badge-accent mono" style={{ fontWeight: 700 }}>
                            {part.refDes}
                          </span>
                          {subRefs.length > 1 &&
                            subRefs.map((sr) => {
                              const sp = lookupCompositeSinglePart(active.id, sr);
                              if (!sp) return null;
                              const subActive =
                                focusedPartRef !== null &&
                                normalizeCompositeRefDes(focusedPartRef).toUpperCase() ===
                                  sr.toUpperCase();
                              return (
                                <button
                                  key={`${part.refDes}-sub-${sr}`}
                                  type="button"
                                  className={`composite-part-pill${subActive ? ' active' : ''}`}
                                  style={{ fontSize: '10.5px', padding: '1px 6px' }}
                                  title={`只定位单颗 ${sr}（${sp.shortVal}）`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleFocusPart(sr);
                                  }}
                                >
                                  <Crosshair size={10} style={{ display: 'inline', verticalAlign: '-1px', marginRight: '2px' }} />
                                  {sr}
                                </button>
                              );
                            })}
                        </div>
                        <span style={{ fontWeight: 700, fontSize: '13.5px', color: 'var(--text)' }}>
                          {part.name}
                        </span>
                      </div>
                      {cardVal && (
                        <div className="composite-val-row mono">
                          <span style={{ fontWeight: 700, flexShrink: 0 }}>典型参考值：</span>
                          <span style={{ color: 'var(--text)', overflowWrap: 'anywhere' }}>
                            {cardVal}
                          </span>
                        </div>
                      )}
                      <div style={{ fontSize: '13px', lineHeight: 1.65 }}>
                        <strong className="text-green">为什么放这：</strong>
                        <RichText text={part.whyHere} />
                      </div>
                      <div style={{ fontSize: '13px', lineHeight: 1.65 }}>
                        <strong className="text-accent">选型必抓参数：</strong>
                        <RichText text={part.keySpec} />
                      </div>
                      <div style={{ fontSize: '13px', lineHeight: 1.65 }}>
                        <strong className="text-red">删掉会怎样：</strong>
                        <RichText text={part.ifRemoved} />
                      </div>
                      <div style={{ fontSize: '13px', lineHeight: 1.65, color: 'var(--muted)' }}>
                        <strong className="text-amber">参数替错会怎样：</strong>
                        <RichText text={part.ifWrongPart} />
                      </div>
                    </div>
                    <div
                      className="flex-row flex-wrap"
                      style={{ justifyContent: 'flex-end', gap: '6px', paddingTop: '2px' }}
                    >
                      <button
                        type="button"
                        className={`btn btn-sm ${isCardSelected ? 'btn-primary' : 'btn-ghost'}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleFocusPart(part.refDes);
                        }}
                      >
                        <Crosshair size={13} />
                        <span>{isCardSelected ? '已在图上锁定' : '在图上定位'}</span>
                      </button>
                      {onAskTutor && (
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            onAskTutor(
                              '请讲清 ' + (isCardSelected && focusedPartRef ? focusedPartRef : part.refDes) +
                                ' 的作用、取值、删掉的后果和测法。'
                            );
                          }}
                        >
                          <MessageCircleQuestion size={13} />
                          <span>讲解 {isCardSelected && focusedPartRef ? focusedPartRef : part.refDes} 的原理和测法</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            {COMPOSITE_SOURCES[active.id]?.length > 0 && (
              <div
                style={{
                  fontSize: '12px',
                  color: 'var(--muted)',
                  paddingTop: '10px',
                  borderTop: '1px solid var(--border)',
                  lineHeight: 1.65,
                }}
              >
                <strong style={{ color: 'var(--text)' }}>原厂参考资料与型号边界：</strong>
                {COMPOSITE_SOURCES[active.id].join(' ｜ ')}
              </div>
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-primary" onClick={() => setStudyTab('design')}>
              <span>下一步：③ 从零独立设计</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      )}

      {/* TAB 3: Design From Scratch + PCB Layout Rules */}
      {studyTab === 'design' && (
        <div className="stack-lg">
          <div className="callout callout-green">
            <strong style={{ color: 'var(--green)' }}>本页独立设计达标目标：</strong>
            <span><RichText text={guide.designGoal} /></span>
          </div>

          <div className="card stack-md">
            <h3 className="card-title text-accent">
              <Compass size={16} />
              <span>拿到一张空白 OrCAD 原理图：从零独立设计 {guide.designFromScratch.length} 步法</span>
            </h3>
            <div className="stack-md">
              {guide.designFromScratch.map((ds, idx) => (
                <div
                  key={`${active.id}-ds-${idx}`}
                  className="card-elevated stack-sm"
                  style={{ gap: '8px', borderLeft: '3px solid var(--accent)' }}
                >
                  <div style={{ fontWeight: 700, fontSize: '15px', color: 'var(--text)' }}>
                    <RichText text={ds.stepTitle} />
                  </div>
                  <div style={{ fontSize: '13.5px', lineHeight: 1.7 }}>
                    <strong className="text-accent">1. 先锁死哪些指标：</strong>
                    <RichText text={ds.specToConfirm} />
                  </div>
                  <div style={{ fontSize: '13.5px', lineHeight: 1.75 }}>
                    <strong className="text-green">2. 设计原理与工程判据：</strong>
                    <RichText text={ds.principleAndRule} />
                  </div>
                  <div
                    className="mono"
                    style={{
                      fontSize: '12.5px',
                      padding: '8px 10px',
                      borderRadius: 'var(--radius-sm)',
                      background: 'var(--panel)',
                      border: '1px solid var(--border)',
                      color: 'var(--accent)',
                    }}
                  >
                    核心约束 / 关系式：<RichText text={ds.keyConstraint} />
                  </div>
                  <div style={{ fontSize: '13px', lineHeight: 1.65 }}>
                    <strong style={{ color: 'var(--text)' }}>
                      <BookOpen size={13} style={{ display: 'inline', verticalAlign: '-2px', marginRight: '4px' }} />
                      Datasheet 必查章节与曲线：
                    </strong>
                    <RichText text={ds.datasheetFocus} />
                  </div>
                  <div style={{ fontSize: '13px', lineHeight: 1.65 }}>
                    <strong className="text-red">新手最常犯的错：</strong>
                    <RichText text={ds.commonMistake} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="card stack-md">
            <h3 className="card-title text-amber">
              <CircuitBoard size={16} />
              <span>Allegro PCB Layout 必须守死的 {guide.pcbLayoutRules.length} 条物理法则</span>
            </h3>
            <div className="step-list">
              {guide.pcbLayoutRules.map((lr, idx) => (
                <div key={`${active.id}-pcb-${idx}`} className="step-item">
                  <span
                    className="step-num"
                    style={{
                      background: 'var(--amber-soft)',
                      borderColor: 'var(--amber)',
                      color: 'var(--amber)',
                    }}
                  >
                    {idx + 1}
                  </span>
                  <div className="stack-sm" style={{ gap: '3px' }}>
                    <div style={{ fontWeight: 700, fontSize: '13.5px', color: 'var(--text)' }}>
                      <RichText text={lr.rule} />
                    </div>
                    <div className="text-muted" style={{ fontSize: '13px', lineHeight: 1.7 }}>
                      物理原因：<RichText text={lr.reason} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-primary" onClick={() => setStudyTab('verify')}>
              <span>下一步：④ 交界坑·排障·自检</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      )}

      {/* TAB 4: Interface Traps + Debug Order + Self-Design Challenges */}
      {studyTab === 'verify' && (
        <div className="stack-lg">
          <div className="card stack-md" style={{ borderColor: 'rgba(239, 68, 68, 0.4)' }}>
            <h3 className="card-title text-red">
              <AlertTriangle size={16} />
              <span>模块交界处隐藏坑（单学单元电路看不到，合起来必踩！）</span>
            </h3>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th style={{ width: '24%' }}>交界位置</th>
                    <th style={{ width: '20%' }}>关键胶水器件</th>
                    <th>为什么合起来必须有它</th>
                    <th>忽略 / 画错后果</th>
                  </tr>
                </thead>
                <tbody>
                  {active.interfaceTraps.map((trap) => (
                    <tr key={trap.boundary}>
                      <td style={{ fontWeight: 700 }}><RichText text={trap.boundary} /></td>
                      <td className="mono" style={{ color: 'var(--accent)', fontWeight: 600 }}>
                        <RichText text={trap.glueParts} />
                      </td>
                      <td style={{ lineHeight: 1.65 }}><RichText text={trap.whyNeeded} /></td>
                      <td className="text-red" style={{ lineHeight: 1.65 }}>
                        <RichText text={trap.ifIgnored} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card stack-md">
            <h3 className="card-title text-green">
              <Wrench size={16} />
              <span>拿到这块整板，按什么顺序分段排障？</span>
            </h3>
            <div className="step-list">
              {active.debugOrder.map((d, idx) => (
                <div key={`${active.id}-dbg-${idx}`} className="step-item">
                  <span className="step-num">{idx + 1}</span>
                  <div style={{ fontSize: '13.5px', lineHeight: 1.75 }}>
                    <RichText text={d} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="card stack-md">
            <h3 className="card-title text-accent">
              <HelpCircle size={16} />
              <span>独立设计审图自检题（不看答案能讲清这 {guide.selfDesignChallenges.length} 题才算真吃透）</span>
            </h3>
            <div className="stack-md">
              {guide.selfDesignChallenges.map((ch, idx) => {
                const hintOpen = Boolean(shownHints[idx]);
                const ansOpen = Boolean(shownAnswers[idx]);
                return (
                  <div key={`${active.id}-ch-${idx}`} className="card-elevated stack-sm" style={{ gap: '8px' }}>
                    <div style={{ fontWeight: 700, fontSize: '14px', lineHeight: 1.65, color: 'var(--text)' }}>
                      <span className="badge badge-accent mono" style={{ marginRight: '8px' }}>
                        Q{idx + 1}
                      </span>
                      <RichText text={ch.scenario} />
                    </div>
                    <div className="flex-row flex-wrap" style={{ gap: '8px' }}>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => setShownHints((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                      >
                        <Lightbulb size={13} />
                        <span>{hintOpen ? '收起思路提示' : '看思路提示'}</span>
                      </button>
                      <button
                        type="button"
                        className={`btn btn-sm ${ansOpen ? 'btn-success' : 'btn-primary'}`}
                        onClick={() => setShownAnswers((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                      >
                        {ansOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                        <span>{ansOpen ? '收起参考解答' : '展开工程师参考解答'}</span>
                      </button>
                    </div>
                    {hintOpen && (
                      <div className="callout callout-amber" style={{ fontSize: '13px', padding: '8px 12px' }}>
                        <strong style={{ color: 'var(--amber)' }}>思路提示：</strong>
                        <span><RichText text={ch.hint} /></span>
                      </div>
                    )}
                    {ansOpen && (
                      <div className="callout callout-green" style={{ fontSize: '13.5px', lineHeight: 1.75, padding: '10px 12px' }}>
                        <strong style={{ color: 'var(--green)' }}>参考解答：</strong>
                        <span><RichText text={ch.answer} /></span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Prev / Next Composite Sheet Navigation */}
      <div className="flex-between flex-wrap" style={{ gap: '8px' }}>
        <button
          type="button"
          className="btn"
          disabled={!prevComposite}
          onClick={() => prevComposite && handleSwitchComposite(prevComposite.id, true)}
        >
          <ArrowLeft size={15} />
          <span>
            {prevComposite ? `上一套：${prevComposite.code} ${prevComposite.domain}` : '已是第一套'}
          </span>
        </button>
        <button
          type="button"
          className="btn btn-primary"
          disabled={!nextComposite}
          onClick={() => nextComposite && handleSwitchComposite(nextComposite.id, true)}
        >
          <span>
            {nextComposite ? `下一套：${nextComposite.code} ${nextComposite.domain}` : '已是最后一套'}
          </span>
          <ArrowRight size={15} />
        </button>
      </div>

      {/* Fullscreen Interactive Pan & Wheel-Zoom Modal */}
      {zoomOpen && (
        <div
          className="modal-backdrop"
          style={{ padding: '3vh 16px' }}
          role="dialog"
          aria-modal="true"
          aria-label="进阶整图全屏放大查看"
          onClick={(e) => {
            if (e.target === e.currentTarget) setZoomOpen(false);
          }}
        >
          <div className="modal-dialog" style={{ maxWidth: '1320px', maxHeight: '94vh', height: '90vh' }}>
            <div className="modal-search-header flex-wrap" style={{ justifyContent: 'space-between', gap: '10px' }}>
              <div className="flex-row flex-wrap" style={{ gap: '8px', minWidth: 0 }}>
                <span className="badge badge-accent mono">{active.code}</span>
                <div style={{ fontWeight: 700, fontSize: '15px' }}>{active.domain}</div>
                <span className="badge">滚轮缩放 · 按住拖拽 · 双击复位</span>
              </div>
              <div className="flex-row flex-wrap" style={{ gap: '6px' }}>
                <button
                  type="button"
                  className={`btn btn-sm ${showValues ? 'btn-success' : ''}`}
                  onClick={() => setShowValues((prev) => !prev)}
                >
                  <Tag size={14} />
                  <span>{showValues ? '参考值：开' : '参考值：关'}</span>
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${!showZones ? 'btn-primary' : ''}`}
                  onClick={() => setShowZones((prev) => !prev)}
                >
                  {showZones ? <EyeOff size={14} /> : <Eye size={14} />}
                  <span>{showZones ? '隐藏分区框' : '显示分区框'}</span>
                </button>
                {focusedPartRef && (
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() => centerZoomOnBounds(zoomPartBounds)}
                  >
                    <Crosshair size={14} />
                    <span>聚焦 {focusedPartRef}</span>
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setZoomScale((s) => clampZoom(s - 0.25))}
                  aria-label="缩小整图"
                >
                  <ZoomOut size={14} />
                </button>
                <button type="button" className="btn btn-sm mono" onClick={resetZoomView}>
                  {Math.round(zoomScale * 100)}%
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setZoomScale((s) => clampZoom(s + 0.25))}
                  aria-label="放大整图"
                >
                  <ZoomIn size={14} />
                </button>
                <button type="button" className="btn btn-sm" onClick={resetZoomView}>
                  <RotateCcw size={14} />
                  <span>复位</span>
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={() => setZoomOpen(false)}
                  aria-label="关闭放大视图"
                >
                  <X size={15} />
                  <span>关闭</span>
                </button>
              </div>
            </div>

            {/* Quick-locate pill strip inside fullscreen modal */}
            <div
              className="composite-part-strip"
              style={{
                padding: '6px 14px',
                borderBottom: '1px solid var(--border)',
                background: 'var(--elevated)',
              }}
            >
              <span className="text-muted flex-row" style={{ fontSize: '11.5px', gap: '4px', flexShrink: 0 }}>
                <Crosshair size={12} />
                点位号居中聚焦：
              </span>
              {singleParts.map((sp) => (
                <button
                  key={`${active.id}-zpill-${sp.refDes}`}
                  type="button"
                  className={`composite-part-pill${isPillActive(sp.refDes) ? ' active' : ''}`}
                  onClick={() => handleFocusPart(sp.refDes, true, true)}
                >
                  {sp.refDes}
                </button>
              ))}
              {focusedPartRef && (
                <button
                  type="button"
                  className="btn btn-sm btn-ghost"
                  style={{ flexShrink: 0, padding: '1px 8px', fontSize: '11px' }}
                  onClick={() => {
                    handleClearFocus();
                    resetZoomView();
                  }}
                >
                  清除聚焦
                </button>
              )}
            </div>

            <div
              ref={zoomStageRef}
              className={`schematic-zoom-stage${isPanning ? ' panning' : ''}`}
              onDoubleClick={resetZoomView}
              onPointerDown={(e) => {
                if (e.pointerType === 'mouse' && e.button !== 0) return;
                panStateRef.current = {
                  pointerId: e.pointerId,
                  startX: e.clientX,
                  startY: e.clientY,
                  originX: zoomPan.x,
                  originY: zoomPan.y,
                  moved: false,
                };
              }}
              onPointerMove={(e) => {
                const st = panStateRef.current;
                if (!st || st.pointerId !== e.pointerId) return;
                const dx = e.clientX - st.startX;
                const dy = e.clientY - st.startY;
                if (!st.moved && Math.hypot(dx, dy) > 4) {
                  st.moved = true;
                  setIsPanning(true);
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // Ignore environments without pointer capture
                  }
                }
                if (st.moved) {
                  setZoomPan({
                    x: Math.round(st.originX + dx),
                    y: Math.round(st.originY + dy),
                  });
                }
              }}
              onPointerUp={(e) => {
                const st = panStateRef.current;
                if (!st || st.pointerId !== e.pointerId) return;
                if (st.moved) {
                  ignoreZoomClickRef.current = true;
                  requestAnimationFrame(() => {
                    ignoreZoomClickRef.current = false;
                  });
                }
                try {
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                } catch {
                  // Ignore
                }
                panStateRef.current = null;
                setIsPanning(false);
              }}
              onPointerCancel={() => {
                panStateRef.current = null;
                setIsPanning(false);
              }}
            >
              <div
                ref={zoomCanvasRef}
                className="schematic-zoom-canvas"
                style={{
                  maxWidth: '1200px',
                  transform: `translate(${zoomPan.x}px, ${zoomPan.y}px) scale(${zoomScale})`,
                }}
              >
                <CompositeSchematic
                  compositeId={active.id}
                  activeBlockIds={activeBlockIds}
                  showZones={showZones}
                  showValues={showValues}
                  highlightedRefDes={focusedPartRef}
                  onSelectBlock={handleToggleBlock}
                  onSelectPart={(refDes) => handleFocusPart(refDes)}
                  onHighlightBounds={setZoomPartBounds}
                  ignoreClickRef={ignoreZoomClickRef}
                />
              </div>
            </div>

            {focusedPartRef && (
              <div
                className="flex-between flex-wrap"
                style={{
                  padding: '8px 16px',
                  borderTop: '1px solid var(--border)',
                  background: 'var(--elevated)',
                  fontSize: '12.5px',
                  gap: '8px',
                }}
              >
                <div style={{ minWidth: 0, flex: 1 }}>
                  <span className="badge badge-accent mono" style={{ marginRight: '8px' }}>
                    {focusedPartRef}
                  </span>
                  <strong>{focusedSinglePart?.name ?? focusedOwningCard?.name ?? ''}</strong>
                  {(focusedOwningCard
                    ? cardValues[focusedOwningCard.refDes]
                    : focusedSinglePart?.shortVal) && (
                    <span className="mono text-amber" style={{ marginLeft: '8px', fontSize: '12px' }}>
                      {focusedOwningCard
                        ? cardValues[focusedOwningCard.refDes]
                        : focusedSinglePart?.shortVal}
                    </span>
                  )}
                  {focusedOwningCard?.whyHere && (
                    <div className="text-muted" style={{ fontSize: '12px', marginTop: '2px' }}>
                      <RichText text={focusedOwningCard.whyHere} />
                    </div>
                  )}
                </div>
                {onAskTutor && (
                  <button type="button" className="btn btn-sm" onClick={() => {
                    setZoomOpen(false);
                    onAskTutor('请讲清 ' + focusedPartRef + ' 的作用、取值、删掉的后果和测法。');
                  }}>
                    讲解 {focusedPartRef}
                  </button>
                )}
                {focusedOwningCard && (
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() => handleJumpToPartCard(focusedOwningCard.refDes)}
                  >
                    跳到 Tab ② 精讲卡片
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
