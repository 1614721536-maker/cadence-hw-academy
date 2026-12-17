import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Cpu,
  GraduationCap,
  Layers,
  Lightbulb,
  Maximize2,
  MessageCircleQuestion,
  PanelLeftClose,
  PanelLeftOpen,
  Pin,
  PinOff,
  RotateCcw,
  Search,
  Sigma,
  Wrench,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { CalcTab, CircuitBlock, CircuitBlockId, CompositeCircuitId } from '../types';
import { CIRCUIT_BLOCKS } from '../data/circuitBlocks';
import { COMPOSITE_CIRCUITS } from '../data/compositeCircuits';
import { CircuitBlockDiagram } from './diagrams/CircuitBlockDiagrams';
import { CompositeCircuitsView } from './CompositeCircuitsView';
import { extractStepHighlightRef } from '../utils/schematicHighlight';

interface CircuitBlocksViewProps {
  selectedBlockId: CircuitBlockId | null;
  masteredCircuits: string[];
  onSelectBlock: (id: CircuitBlockId | null) => void;
  onToggleMastered: (id: CircuitBlockId) => void;
  onOpenCalculator: (tab: CalcTab) => void;
  onAskTutor?: (prompt: string) => void;
  viewMode?: 'unit' | 'composite';
  onViewModeChange?: (mode: 'unit' | 'composite') => void;
  selectedCompositeId?: CompositeCircuitId;
  onSelectComposite?: (id: CompositeCircuitId) => void;
}

const CATEGORIES: ('ALL' | CircuitBlock['category'])[] = [
  'ALL',
  '电源与保护',
  '开关与驱动',
  '模拟与运放',
  'MCU核心',
  '总线与接口',
];

const DIFFICULTIES: ('ALL' | CircuitBlock['difficulty'])[] = [
  'ALL',
  '基础必备',
  '进阶实战',
  '工业高频',
];

const CALC_LABELS: Record<CalcTab, string> = {
  trace: '线宽与压降计算器',
  impedance: '阻抗估算计算器',
  via: '过孔载流计算器',
  dcdc: 'DC-DC 分压计算器',
  rc: 'RC 滤波计算器',
  led: 'LED 限流计算器',
};

export const CircuitBlocksView: React.FC<CircuitBlocksViewProps> = ({
  selectedBlockId,
  masteredCircuits,
  onSelectBlock,
  onToggleMastered,
  onOpenCalculator,
  onAskTutor,
  viewMode,
  onViewModeChange,
  selectedCompositeId,
  onSelectComposite,
}) => {
  const [internalMode, setInternalMode] = useState<'unit' | 'composite'>('unit');
  const [internalCompositeId, setInternalCompositeId] =
    useState<CompositeCircuitId>('comp-power-tree-24v');
  const activeMode = viewMode ?? internalMode;
  const setActiveMode = (m: 'unit' | 'composite') => {
    setInternalMode(m);
    onViewModeChange?.(m);
  };
  const activeCompositeId = selectedCompositeId ?? internalCompositeId;
  const setActiveCompositeId = (id: CompositeCircuitId) => {
    setInternalCompositeId(id);
    onSelectComposite?.(id);
  };
  const [category, setCategory] = useState<'ALL' | CircuitBlock['category']>('ALL');
  const [difficulty, setDifficulty] = useState<'ALL' | CircuitBlock['difficulty']>('ALL');
  const [onlyUnmastered, setOnlyUnmastered] = useState(false);
  const [beginnerMode, setBeginnerMode] = useState(true);
  const [showAdvanced, setShowAdvanced] = useState(true);
  const [stickyDiagram, setStickyDiagram] = useState(true);
  const [query, setQuery] = useState('');
  const [showList, setShowList] = useState(true);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [hoveredPart, setHoveredPart] = useState<{ part: string; value: string } | null>(null);
  const [pinnedPart, setPinnedPart] = useState<{ part: string; value: string } | null>(null);
  const [zoomScale, setZoomScale] = useState(1);
  const [zoomPan, setZoomPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const panStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);
  const zoomStageRef = useRef<HTMLDivElement>(null);
  const articleRef = useRef<HTMLElement>(null);
  const partCardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const handleSelectPartFromDiagram = (part: { part: string; value: string }) => {
    setPinnedPart(part);
    setHoveredPart(null);
    const cardEl = partCardRefs.current[part.part];
    if (cardEl && typeof cardEl.scrollIntoView === 'function') {
      cardEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  const clampZoom = (s: number) => Math.min(3.5, Math.max(0.5, Math.round(s * 100) / 100));

  const resetZoomView = () => {
    setZoomScale(1);
    setZoomPan({ x: 0, y: 0 });
  };

  useEffect(() => {
    setHoveredPart(null);
    setPinnedPart(null);
  }, [selectedBlockId]);

  useEffect(() => {
    if (zoomOpen) {
      resetZoomView();
    }
  }, [zoomOpen, selectedBlockId]);

  const activeHighlightPart = hoveredPart ?? pinnedPart;

  // Attach non-passive wheel listener + keyboard shortcuts (Esc / + / - / 0) when zoom modal is open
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

  const masteredSet = useMemo(() => new Set(masteredCircuits), [masteredCircuits]);
  const masteredCount = useMemo(
    () => CIRCUIT_BLOCKS.filter((b) => masteredSet.has(b.id)).length,
    [masteredSet]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CIRCUIT_BLOCKS.filter((block) => {
      if (category !== 'ALL' && block.category !== category) return false;
      if (difficulty !== 'ALL' && block.difficulty !== difficulty) return false;
      if (onlyUnmastered && masteredSet.has(block.id)) return false;
      if (!q) return true;
      const text = [
        block.title,
        block.subtitle,
        block.summary,
        block.whenToUse,
        block.orcadTip,
        ...block.howItWorks,
        ...(block.beginnerGuide
          ? [
              block.beginnerGuide.plainRole,
              block.beginnerGuide.analogy,
              ...block.beginnerGuide.stepByStep,
              ...block.beginnerGuide.glossary.map((g) => `${g.term} ${g.plain}`),
            ]
          : []),
        ...block.designSpecs,
        ...block.formulas.map((f) => `${f.name} ${f.expr} ${f.example}`),
        ...block.keyParts.map((p) => `${p.part} ${p.value} ${p.role}`),
      ]
        .join(' ')
        .toLowerCase();
      return text.includes(q);
    });
  }, [category, difficulty, onlyUnmastered, masteredSet, query]);

  const activeBlock =
    (selectedBlockId ? filtered.find((b) => b.id === selectedBlockId) : null) ??
    filtered[0] ??
    (selectedBlockId ? CIRCUIT_BLOCKS.find((b) => b.id === selectedBlockId) : null) ??
    CIRCUIT_BLOCKS[0];

  const navList = filtered.length > 0 ? filtered : CIRCUIT_BLOCKS;
  const navIndex = navList.findIndex((b) => b.id === activeBlock.id);
  const globalIndex = CIRCUIT_BLOCKS.findIndex((b) => b.id === activeBlock.id);
  const prevBlock = navIndex > 0 ? navList[navIndex - 1] : null;
  const nextBlock = navIndex >= 0 && navIndex < navList.length - 1 ? navList[navIndex + 1] : null;
  const isMastered = masteredSet.has(activeBlock.id);

  const selectBlockAndScroll = (id: CircuitBlockId) => {
    onSelectBlock(id);
    if (typeof window !== 'undefined') {
      if (window.innerWidth <= 1080 && articleRef.current) {
        articleRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  };

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <h1 className="page-title">
            合格硬件工程师核心电路大全（{CIRCUIT_BLOCKS.length} 套标准原理图）
          </h1>
          <p className="page-subtitle">
            覆盖 LDO / Buck / Boost / Buck-Boost / 反激 / 电荷泵 / 运放 / 恒流源 / H 桥 / 高速端接 / 以太网 / EMC 全谱系必修电路
          </p>
        </div>
        <div className="flex-row flex-wrap">
          {activeMode === 'unit' && (
            <>
              <button
                type="button"
                className={`btn btn-sm ${beginnerMode ? 'btn-success' : ''}`}
                onClick={() => setBeginnerMode((prev) => !prev)}
              >
                <GraduationCap size={14} />
                <span>{beginnerMode ? '电流路径精讲：已开启' : '开启电流路径精讲'}</span>
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setShowList((prev) => !prev)}
              >
                {showList ? <PanelLeftClose size={14} /> : <PanelLeftOpen size={14} />}
                <span>{showList ? '收起目录（全宽看图）' : '展开电路目录'}</span>
              </button>
            </>
          )}
          <span className="badge badge-green mono">
            已学懂 {masteredCount} / {CIRCUIT_BLOCKS.length} 套
          </span>
        </div>
      </div>

      {/* Mode Switcher: Isolated Unit Circuits vs Integrated Multi-Module Sheets */}
      <div className="tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeMode === 'unit'}
          className={`tab-btn ${activeMode === 'unit' ? 'active' : ''}`}
          onClick={() => setActiveMode('unit')}
        >
          <Cpu size={15} />
          <span>单元基础电路 ({CIRCUIT_BLOCKS.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeMode === 'composite'}
          className={`tab-btn ${activeMode === 'composite' ? 'active' : ''}`}
          onClick={() => setActiveMode('composite')}
        >
          <Layers size={15} />
          <span>联合子系统整图拆解 ({COMPOSITE_CIRCUITS.length} 套合图)</span>
        </button>
      </div>

      {activeMode === 'composite' ? (
        <CompositeCircuitsView
          selectedCompositeId={activeCompositeId}
          onSelectComposite={setActiveCompositeId}
          onOpenUnitCircuit={(id) => {
            onSelectBlock(id);
            setActiveMode('unit');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onAskTutor={onAskTutor}
        />
      ) : (
        <>
      {/* Category & Search Bar */}
      <div className="card stack-sm" style={{ padding: '14px 16px' }}>
        <div className="flex-between flex-wrap">
          <div className="flex-row" style={{ flex: 1, minWidth: '220px', maxWidth: '420px' }}>
            <Search size={16} className="text-muted" />
            <input
              type="text"
              className="input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜电路、芯片或公式（如 运放、INA180、缓启动、Boost、CAN、TL431、迟滞）…"
            />
            {query && (
              <button type="button" className="btn btn-sm" onClick={() => setQuery('')}>
                清除
              </button>
            )}
          </div>
          <div className="flex-row flex-wrap" style={{ gap: '6px' }}>
            {CATEGORIES.map((cat) => {
              const count =
                cat === 'ALL'
                  ? CIRCUIT_BLOCKS.length
                  : CIRCUIT_BLOCKS.filter((b) => b.category === cat).length;
              return (
                <button
                  key={cat}
                  type="button"
                  className={`btn btn-sm ${category === cat ? 'btn-primary' : ''}`}
                  onClick={() => setCategory(cat)}
                >
                  {cat === 'ALL' ? `全部 (${count})` : `${cat} (${count})`}
                </button>
              );
            })}
          </div>
        </div>
        <div className="flex-row flex-wrap" style={{ gap: '6px', paddingTop: '6px', borderTop: '1px solid var(--border)' }}>
          <span className="text-muted" style={{ fontSize: '12px', marginRight: '4px' }}>
            按成长阶梯学习：
          </span>
          {DIFFICULTIES.map((diff) => {
            const count =
              diff === 'ALL'
                ? CIRCUIT_BLOCKS.length
                : CIRCUIT_BLOCKS.filter((b) => b.difficulty === diff).length;
            return (
              <button
                key={diff}
                type="button"
                className={`btn btn-sm ${difficulty === diff ? 'btn-success' : ''}`}
                onClick={() => setDifficulty(diff)}
              >
                {diff === 'ALL' ? `全部阶梯 (${count})` : `${diff} (${count})`}
              </button>
            );
          })}
          <button
            type="button"
            className={`btn btn-sm ${onlyUnmastered ? 'btn-primary' : ''}`}
            onClick={() => setOnlyUnmastered((prev) => !prev)}
          >
            <CheckCircle2 size={13} />
            <span>{onlyUnmastered ? '只看未学懂：已开启' : `只看未学懂 (${CIRCUIT_BLOCKS.length - masteredCount})`}</span>
          </button>
        </div>
      </div>

      <div className={showList ? 'split-layout' : 'stack-md'}>
        {/* Left Selector List */}
        {showList && (
          <aside
            className="card stack-sm toc-panel"
            style={{ padding: '12px' }}
            aria-label="核心电路目录"
          >
            {filtered.length === 0 ? (
              <div style={{ padding: '20px 10px', textAlign: 'center', color: 'var(--muted)' }}>
                未找到匹配的电路，请尝试放宽筛选或缩短关键字。
              </div>
            ) : (
              filtered.map((block) => {
                const isSelected = block.id === activeBlock.id;
                const blockMastered = masteredSet.has(block.id);
                const num = CIRCUIT_BLOCKS.findIndex((b) => b.id === block.id) + 1;
                return (
                  <button
                    key={block.id}
                    type="button"
                    onClick={() => selectBlockAndScroll(block.id)}
                    style={{
                      width: '100%',
                      textAlign: 'left',
                      padding: '10px 12px',
                      borderRadius: 'var(--radius-md)',
                      border: isSelected ? '1px solid var(--accent)' : '1px solid var(--border)',
                      background: isSelected ? 'var(--accent-soft)' : 'var(--elevated)',
                      cursor: 'pointer',
                    }}
                    className="stack-sm"
                  >
                    <div className="flex-between">
                      <span className="badge badge-accent">
                        #{String(num).padStart(2, '0')} · {block.category}
                      </span>
                      <span className="flex-row" style={{ gap: '4px' }}>
                        {blockMastered && <CheckCircle2 size={14} className="text-green" />}
                        <span
                          className={`badge ${
                            block.difficulty === '工业高频'
                              ? 'badge-amber'
                              : block.difficulty === '进阶实战'
                                ? 'badge-accent'
                                : 'badge-green'
                          }`}
                        >
                          {block.difficulty}
                        </span>
                      </span>
                    </div>
                    <div
                      style={{
                        fontWeight: 700,
                        fontSize: '13px',
                        color: isSelected ? 'var(--accent)' : 'var(--text)',
                      }}
                    >
                      {block.title}
                    </div>
                  </button>
                );
              })
            )}
          </aside>
        )}

        {/* Right Detailed Engineer-Grade Schematic & Guide */}
        <article ref={articleRef} className="stack-md">
          <div className="card stack-md">
            <div className="flex-between flex-wrap">
              <div className="flex-row flex-wrap">
                <span className="badge badge-accent mono">
                  电路 #{String(globalIndex + 1).padStart(2, '0')} / {CIRCUIT_BLOCKS.length}
                </span>
                <span className="badge">{activeBlock.category}</span>
                <span
                  className={`badge ${
                    activeBlock.difficulty === '工业高频'
                      ? 'badge-amber'
                      : activeBlock.difficulty === '进阶实战'
                        ? 'badge-accent'
                        : 'badge-green'
                  }`}
                >
                  {activeBlock.difficulty}
                </span>
              </div>
              <div className="flex-row flex-wrap" style={{ gap: '8px' }}>
                <button
                  type="button"
                  className={`btn btn-sm ${isMastered ? 'btn-success' : ''}`}
                  onClick={() => onToggleMastered(activeBlock.id)}
                >
                  <CheckCircle2 size={14} />
                  <span>{isMastered ? '已学懂（点击取消）' : '标记已学懂'}</span>
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${stickyDiagram ? 'btn-success' : ''}`}
                  onClick={() => setStickyDiagram((prev) => !prev)}
                >
                  {stickyDiagram ? <Pin size={14} /> : <PinOff size={14} />}
                  <span>{stickyDiagram ? '原理图吸顶对照：开' : '开启原理图吸顶对照'}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setZoomOpen(true)}
                >
                  <Maximize2 size={14} />
                  <span>全屏放大原理图</span>
                </button>
                {activeBlock.recommendedCalc && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() =>
                      activeBlock.recommendedCalc && onOpenCalculator(activeBlock.recommendedCalc)
                    }
                  >
                    <Calculator size={14} />
                    <span>打开{CALC_LABELS[activeBlock.recommendedCalc]}</span>
                  </button>
                )}
              </div>
            </div>

            <div className="stack-sm">
              <h2 style={{ fontSize: '20px', fontWeight: 700 }}>{activeBlock.title}</h2>
              <p className="text-muted" style={{ fontSize: '13.5px' }}>
                {activeBlock.summary}
              </p>
            </div>

            <div className="callout callout-accent">
              <strong style={{ color: 'var(--accent)' }}>典型应用场景：</strong>
              <span>{activeBlock.whenToUse}</span>
            </div>
          </div>

          {/* Sticky Schematic Dock: stays pinned while reading component cards, steps, and formulas */}
          <div
            className={stickyDiagram ? 'card stack-sm schematic-sticky-dock' : 'card stack-sm'}
            data-testid="schematic-dock"
          >
            {/* Fixed-height status bar above schematic (prevents hover layout-shift oscillation) */}
            <div
              className="flex-between"
              data-testid="schematic-highlight-bar"
              style={{
                height: '36px',
                flexShrink: 0,
                padding: '0 12px',
                borderRadius: 'var(--radius-sm)',
                background: activeHighlightPart ? 'var(--accent-soft)' : 'var(--elevated)',
                border: activeHighlightPart
                  ? '1px solid var(--accent)'
                  : '1px solid var(--border)',
                fontSize: '12.5px',
                gap: '8px',
                overflow: 'hidden',
                transition: 'background-color var(--transition), border-color var(--transition)',
              }}
            >
              <span
                style={{
                  minWidth: 0,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {activeHighlightPart ? (
                  <>
                    <strong className="text-accent">原理图已高亮定位：</strong>
                    <span className="mono" style={{ fontWeight: 700 }}>
                      {activeHighlightPart.part}
                    </span>
                    {pinnedPart?.part === activeHighlightPart.part && (
                      <span className="text-muted">（已点击锁定）</span>
                    )}
                  </>
                ) : (
                  <span className="text-muted">
                    联动提示：悬停/点击下方器件卡片或讲解步骤，上方原理图实时高亮对应器件
                  </span>
                )}
              </span>
              {activeHighlightPart && (
                <button
                  type="button"
                  className="btn btn-sm btn-ghost"
                  style={{ flexShrink: 0, padding: '2px 8px' }}
                  onClick={() => {
                    setHoveredPart(null);
                    setPinnedPart(null);
                  }}
                >
                  取消高亮
                </button>
              )}
            </div>
            <CircuitBlockDiagram
              blockId={activeBlock.id}
              highlightedPart={activeHighlightPart}
              keyParts={activeBlock.keyParts}
              onSelectPart={handleSelectPartFromDiagram}
            />
          </div>

          {/* Front-and-center Per-Component Role Breakdown right under the schematic */}
          <div className="card stack-md">
            <div className="stack-sm">
              <div className="flex-between flex-wrap" style={{ gap: '8px' }}>
                <div
                  className="flex-row flex-wrap"
                  style={{ gap: '6px', fontWeight: 700, fontSize: '14px', color: 'var(--accent)' }}
                >
                  <Cpu size={16} />
                  <span>对照上图：每个器件为什么放在这？（点卡片高亮图，点图上器件也能定位卡片）</span>
                </div>
                {onAskTutor && (
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() =>
                      onAskTutor(
                        `请逐个说明【${activeBlock.title}】里每个器件为什么要放在这里、起什么本质作用、删掉会怎样，并把整套电路的工作原理按因果顺序透彻讲清`
                      )
                    }
                  >
                    <MessageCircleQuestion size={13} />
                    <span>让 AI 逐个拆解所有器件</span>
                  </button>
                )}
              </div>

              <div className="grid-2">
                {activeBlock.keyParts.map((item) => {
                  const isHighlighted = activeHighlightPart?.part === item.part;
                  const isPinned = pinnedPart?.part === item.part;
                  return (
                    <div
                      key={item.part}
                      ref={(el) => {
                        partCardRefs.current[item.part] = el;
                      }}
                      role="button"
                      tabIndex={0}
                      className={`card-elevated card-part-interactive stack-sm${
                        isHighlighted ? ' card-part-selected' : ''
                      }`}
                      style={{ gap: '6px', justifyContent: 'space-between' }}
                      onMouseEnter={() => setHoveredPart({ part: item.part, value: item.value })}
                      onMouseLeave={() => setHoveredPart(null)}
                      onClick={() =>
                        setPinnedPart((prev) =>
                          prev?.part === item.part
                            ? null
                            : { part: item.part, value: item.value }
                        )
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setPinnedPart((prev) =>
                            prev?.part === item.part
                              ? null
                              : { part: item.part, value: item.value }
                          );
                        }
                      }}
                    >
                      <div className="stack-sm" style={{ gap: '4px' }}>
                        <div className="flex-between flex-wrap" style={{ gap: '6px' }}>
                          <span style={{ fontWeight: 700, fontSize: '13.5px', color: 'var(--text)' }}>
                            {item.part}
                          </span>
                          <span className="flex-row" style={{ gap: '4px' }}>
                            {isPinned && <span className="badge badge-accent">图上已锁定</span>}
                            <span className="badge badge-green mono">{item.value}</span>
                          </span>
                        </div>
                        <div style={{ fontSize: '13px', color: 'var(--text)', lineHeight: 1.65 }}>
                          <strong className="text-accent">为什么放这：</strong>
                          {item.role}
                        </div>
                      </div>
                      {onAskTutor && (
                        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                          <button
                            type="button"
                            className="tutor-chip"
                            onClick={(e) => {
                              e.stopPropagation();
                              onAskTutor(
                                `在【${activeBlock.title}】里，${item.part}（常用值 ${item.value}）具体起什么本质作用？为什么非放在这个位置不可？如果删掉它或接错，电路工作状态和电流回路会怎么失效？`
                              );
                            }}
                          >
                            问 AI：删掉 {item.part.split(/[（( ]/)[0]} 会怎样？
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Hardcore Step-by-Step Current Path, Node Voltages & Bench Verification */}
          {beginnerMode && activeBlock.beginnerGuide && (
            <div
              className="card stack-md"
              style={{ borderColor: 'rgba(16, 185, 129, 0.45)' }}
            >
              <div className="flex-between flex-wrap">
                <h3 className="card-title text-green">
                  <Lightbulb size={17} />
                  <span>对照原理图：电流路径、节点电压与实板验证</span>
                </h3>
                <div className="flex-row flex-wrap" style={{ gap: '6px' }}>
                  {onAskTutor && (
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() =>
                        onAskTutor(
                          '请不用代入一堆数字，直接把这套电路的完整工作原理、各阶段电流走向、每个器件为什么放在这里以及删掉后的失效机理透彻讲清楚'
                        )
                      }
                    >
                      <MessageCircleQuestion size={13} />
                      <span>还是模糊？让 AI 透彻拆解工作原理</span>
                    </button>
                  )}
                  <span className="badge badge-green">电流路径 + 节点电压 + 实测法</span>
                </div>
              </div>

              <div className="grid-2">
                <div className="callout callout-green stack-sm" style={{ gap: '4px' }}>
                  <div style={{ fontWeight: 700, color: 'var(--green)', fontSize: '13px' }}>
                    🎯 核心作用（没有它会怎样？）
                  </div>
                  <p style={{ fontSize: '13.5px', lineHeight: 1.7 }}>
                    {activeBlock.beginnerGuide.plainRole}
                  </p>
                </div>

                <div className="callout callout-amber stack-sm" style={{ gap: '4px' }}>
                  <div style={{ fontWeight: 700, color: 'var(--amber)', fontSize: '13px' }}>
                    ⚡ 核心物理机制与关键节点电压速览
                  </div>
                  <p style={{ fontSize: '13.5px', lineHeight: 1.7 }}>
                    {activeBlock.beginnerGuide.analogy}
                  </p>
                </div>
              </div>

              <div className="stack-sm">
                <div style={{ fontWeight: 700, fontSize: '13.5px', color: 'var(--text)' }}>
                  🔍 逐步走完电流路径、节点电压与实板验证（悬停/点击步骤同步高亮上方原理图器件）：
                </div>
                <div className="step-list">
                  {activeBlock.beginnerGuide.stepByStep.map((step, idx) => {
                    const stepRef = extractStepHighlightRef(step, activeBlock.keyParts);
                    const isStepActive = Boolean(
                      stepRef && activeHighlightPart?.part === stepRef.part
                    );
                    return (
                      <div
                        key={`${activeBlock.id}-beg-${idx}`}
                        className={`step-item${stepRef ? ' step-item-interactive' : ''}${
                          isStepActive ? ' step-item-active' : ''
                        }`}
                        onMouseEnter={() => {
                          if (stepRef) setHoveredPart({ part: stepRef.part, value: '' });
                        }}
                        onMouseLeave={() => {
                          if (stepRef) setHoveredPart(null);
                        }}
                        onClick={() => {
                          if (!stepRef) return;
                          setPinnedPart((prev) =>
                            prev?.part === stepRef.part ? null : { part: stepRef.part, value: '' }
                          );
                        }}
                      >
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
                        <div className="stack-sm" style={{ gap: '6px', flex: 1 }}>
                          <div style={{ fontSize: '13.5px', lineHeight: 1.75 }}>{step}</div>
                          {stepRef && stepRef.matchedLabels.length > 0 && (
                            <div className="flex-row flex-wrap" style={{ gap: '6px' }}>
                              <span className="text-muted" style={{ fontSize: '11.5px' }}>
                                对应图上器件：
                              </span>
                              {stepRef.matchedLabels.map((lbl) => (
                                <span key={lbl} className="badge badge-accent mono">
                                  {lbl}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="stack-sm">
                <div
                  className="flex-row"
                  style={{ gap: '6px', fontWeight: 700, fontSize: '13px', color: 'var(--accent)' }}
                >
                  <BookOpen size={14} />
                  <span>本电路关键工程术语速查：</span>
                </div>
                <div className="grid-3">
                  {activeBlock.beginnerGuide.glossary.map((g) => (
                    <div key={g.term} className="card-elevated stack-sm" style={{ gap: '4px' }}>
                      <span className="mono text-accent" style={{ fontWeight: 700, fontSize: '12.5px' }}>
                        {g.term}
                      </span>
                      <span style={{ fontSize: '12.5px', color: 'var(--text)', lineHeight: 1.6 }}>
                        {g.plain}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Collapsible Advanced Engineer Derivation & Formulas (collapsed by default in beginner mode) */}
          {beginnerMode && !showAdvanced ? (
            <button
              type="button"
              className="card card-interactive flex-between flex-wrap"
              style={{ width: '100%', textAlign: 'left', padding: '14px 18px' }}
              onClick={() => setShowAdvanced(true)}
            >
              <span className="flex-row" style={{ gap: '8px', fontWeight: 700, fontSize: '14px' }}>
                <ChevronRight size={16} className="text-accent" />
                <Sigma size={16} className="text-accent" />
                <span>
                  进阶展开：工程师严谨原理推演 & {activeBlock.formulas.length} 条设计公式算例
                </span>
              </span>
              <span className="badge badge-accent">零基础可先跳过，想算参数再点开</span>
            </button>
          ) : (
            <>
              {beginnerMode && (
                <div className="flex-between" style={{ padding: '0 2px' }}>
                  <span className="text-muted" style={{ fontSize: '12px' }}>
                    已展开工程师严谨推导与公式算例
                  </span>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setShowAdvanced(false)}
                  >
                    <ChevronDown size={14} />
                    <span>收起进阶公式（保持清爽）</span>
                  </button>
                </div>
              )}

              {/* Step-by-Step Circuit Working Principle */}
              <div className="card stack-md">
                <h3 className="card-title">
                  <Zap size={16} className="text-amber" />
                  <span>工程师视角：严谨原理推演与状态分析</span>
                </h3>
                <div className="step-list">
                  {activeBlock.howItWorks.map((step, idx) => {
                    const stepRef = extractStepHighlightRef(step, activeBlock.keyParts);
                    const isStepActive = Boolean(
                      stepRef && activeHighlightPart?.part === stepRef.part
                    );
                    return (
                      <div
                        key={`${activeBlock.id}-work-${idx}`}
                        className={`step-item${stepRef ? ' step-item-interactive' : ''}${
                          isStepActive ? ' step-item-active' : ''
                        }`}
                        onMouseEnter={() => {
                          if (stepRef) setHoveredPart({ part: stepRef.part, value: '' });
                        }}
                        onMouseLeave={() => {
                          if (stepRef) setHoveredPart(null);
                        }}
                        onClick={() => {
                          if (!stepRef) return;
                          setPinnedPart((prev) =>
                            prev?.part === stepRef.part ? null : { part: stepRef.part, value: '' }
                          );
                        }}
                      >
                        <span className="step-num">{idx + 1}</span>
                        <div style={{ fontSize: '13.5px', lineHeight: 1.65 }}>{step}</div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Core Engineering Formulas + Worked Examples */}
              <div className="card stack-md">
                <h3 className="card-title">
                  <Sigma size={16} className="text-accent" />
                  <span>核心设计公式与真实数值计算范例</span>
                </h3>
                <div className="stack-md">
                  {activeBlock.formulas.map((f) => (
                    <div key={f.name} className="card-elevated stack-sm">
                      <div style={{ fontWeight: 700, fontSize: '14px' }}>{f.name}</div>
                      <div
                        className="code-block"
                        style={{ padding: '10px 14px', whiteSpace: 'pre-wrap', color: 'var(--accent)' }}
                      >
                        {f.expr}
                      </div>
                      <div style={{ fontSize: '13px', color: 'var(--text)', lineHeight: 1.65 }}>
                        <strong className="text-green">实战算例：</strong>
                        {f.example}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* Engineering Design Spec Floors */}
          <div className="card stack-md">
            <h3 className="card-title">
              <CheckCircle2 size={16} className="text-green" />
              <span>工程选型与 Layout 底线规范</span>
            </h3>
            <div className="callout callout-green stack-sm">
              <ul style={{ margin: 0, paddingLeft: '18px' }} className="stack-sm">
                {activeBlock.designSpecs.map((spec) => (
                  <li key={spec} style={{ fontSize: '13px' }}>
                    {spec}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Failure Modes + OrCAD Tip */}
          <div className="grid-2">
            <div className="card stack-sm" style={{ borderColor: 'rgba(239, 68, 68, 0.4)' }}>
              <h3 className="card-title text-red">
                <AlertTriangle size={16} />
                <span>删掉或画错会怎样？（实战排雷）</span>
              </h3>
              <ul style={{ margin: 0, paddingLeft: '18px' }} className="stack-sm">
                {activeBlock.ifWrong.map((w) => (
                  <li key={w} style={{ fontSize: '13px' }}>
                    {w}
                  </li>
                ))}
              </ul>
            </div>

            <div className="card stack-sm" style={{ borderColor: 'rgba(16, 185, 129, 0.4)' }}>
              <h3 className="card-title text-green">
                <Wrench size={16} />
                <span>OrCAD / Allegro 原理图落地要点</span>
              </h3>
              <p style={{ fontSize: '13.5px', lineHeight: 1.7 }}>{activeBlock.orcadTip}</p>
            </div>
          </div>

          {/* Prev / Next Navigation + Mastery Check */}
          <div className="flex-between flex-wrap" style={{ gap: '8px' }}>
            <button
              type="button"
              className="btn"
              disabled={!prevBlock}
              onClick={() => prevBlock && selectBlockAndScroll(prevBlock.id)}
            >
              <ArrowLeft size={15} />
              <span>{prevBlock ? `上一套：${prevBlock.title.slice(0, 12)}` : '已是第一套'}</span>
            </button>
            <button
              type="button"
              className={`btn ${isMastered ? 'btn-success' : 'btn-primary'}`}
              onClick={() => onToggleMastered(activeBlock.id)}
            >
              <CheckCircle2 size={15} />
              <span>{isMastered ? '本套电路已学懂' : '看懂了，打卡标记'}</span>
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!nextBlock}
              onClick={() => nextBlock && selectBlockAndScroll(nextBlock.id)}
            >
              <span>{nextBlock ? `下一套：${nextBlock.title.slice(0, 12)}` : '已是最后一套'}</span>
              <ArrowRight size={15} />
            </button>
          </div>
        </article>
      </div>

      {/* KiCanvas-Inspired Interactive Pan & Wheel-Zoom Schematic Modal */}
      {zoomOpen && (
        <div
          className="modal-backdrop"
          style={{ padding: '3vh 16px' }}
          role="dialog"
          aria-modal="true"
          aria-label="原理图全屏放大查看"
          onClick={(e) => {
            if (e.target === e.currentTarget) setZoomOpen(false);
          }}
        >
          <div className="modal-dialog" style={{ maxWidth: '1220px', maxHeight: '94vh', height: '90vh' }}>
            <div className="modal-search-header flex-wrap" style={{ justifyContent: 'space-between', gap: '10px' }}>
              <div className="flex-row flex-wrap" style={{ gap: '8px', minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: '15px' }}>{activeBlock.title}</div>
                <span className="badge badge-accent">滚轮缩放 · 按住拖拽 · 双击复位</span>
              </div>
              <div className="flex-row" style={{ gap: '6px' }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setZoomScale((s) => clampZoom(s - 0.25))}
                  title="缩小 25%"
                  aria-label="缩小原理图"
                >
                  <ZoomOut size={14} />
                </button>
                <button
                  type="button"
                  className="btn btn-sm mono"
                  onClick={resetZoomView}
                  title="点击恢复 100%"
                >
                  {Math.round(zoomScale * 100)}%
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setZoomScale((s) => clampZoom(s + 0.25))}
                  title="放大 25%"
                  aria-label="放大原理图"
                >
                  <ZoomIn size={14} />
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={resetZoomView}
                  title="复位居中与 100% 比例"
                  aria-label="复位原理图视图"
                >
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

            <div
              ref={zoomStageRef}
              className={`schematic-zoom-stage${isPanning ? ' panning' : ''}`}
              onDoubleClick={resetZoomView}
              onPointerDown={(e) => {
                if (e.pointerType === 'mouse' && e.button !== 0) return;
                e.preventDefault();
                panStateRef.current = {
                  pointerId: e.pointerId,
                  startX: e.clientX,
                  startY: e.clientY,
                  originX: zoomPan.x,
                  originY: zoomPan.y,
                };
                setIsPanning(true);
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // Ignore environments without pointer capture
                }
              }}
              onPointerMove={(e) => {
                const st = panStateRef.current;
                if (!st || st.pointerId !== e.pointerId) return;
                setZoomPan({
                  x: Math.round(st.originX + (e.clientX - st.startX)),
                  y: Math.round(st.originY + (e.clientY - st.startY)),
                });
              }}
              onPointerUp={(e) => {
                const st = panStateRef.current;
                if (!st || st.pointerId !== e.pointerId) return;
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
                className="schematic-zoom-canvas"
                style={{
                  transform: `translate(${zoomPan.x}px, ${zoomPan.y}px) scale(${zoomScale})`,
                }}
              >
                <CircuitBlockDiagram
                  blockId={activeBlock.id}
                  highlightedPart={activeHighlightPart}
                />
              </div>
            </div>

            {activeBlock.formulas.length > 0 && (
              <div
                className="flex-row flex-wrap"
                style={{
                  padding: '10px 16px',
                  borderTop: '1px solid var(--border)',
                  background: 'var(--elevated)',
                  gap: '10px',
                  maxHeight: '110px',
                  overflowY: 'auto',
                }}
              >
                {activeBlock.formulas.map((f) => (
                  <div key={f.name} className="badge" style={{ fontSize: '12px', padding: '4px 10px' }}>
                    <strong className="text-accent">{f.name}：</strong>
                    <span className="mono">{f.expr}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
};
