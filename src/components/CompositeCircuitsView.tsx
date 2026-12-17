import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Eye,
  EyeOff,
  GitBranch,
  Layers,
  MessageCircleQuestion,
  Pin,
  PinOff,
  Wrench,
} from 'lucide-react';
import type { CircuitBlockId, CompositeCircuitId, CompositeFlowTrace } from '../types';
import { COMPOSITE_CIRCUITS } from '../data/compositeCircuits';
import { CompositeSchematic } from './diagrams/CompositeSchematics';

interface CompositeCircuitsViewProps {
  selectedCompositeId: CompositeCircuitId;
  onSelectComposite: (id: CompositeCircuitId) => void;
  onOpenUnitCircuit: (id: CircuitBlockId) => void;
  onAskTutor?: (prompt: string) => void;
}

const TRACE_BADGE: Record<CompositeFlowTrace['kind'], { label: string; cls: string }> = {
  power: { label: '电源流', cls: 'badge-amber' },
  control: { label: '控制/信号流', cls: 'badge-accent' },
  feedback: { label: '反馈/闭环', cls: 'badge-green' },
  fault: { label: '故障传播', cls: 'badge-red' },
};

export const CompositeCircuitsView: React.FC<CompositeCircuitsViewProps> = ({
  selectedCompositeId,
  onSelectComposite,
  onOpenUnitCircuit,
  onAskTutor,
}) => {
  const [showZones, setShowZones] = useState(true);
  const [stickyDock, setStickyDock] = useState(true);
  const [focusedBlockId, setFocusedBlockId] = useState<string | null>(null);
  const [activeTraceId, setActiveTraceId] = useState<string | null>(null);

  const active = useMemo(
    () => COMPOSITE_CIRCUITS.find((c) => c.id === selectedCompositeId) ?? COMPOSITE_CIRCUITS[0],
    [selectedCompositeId]
  );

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

  const handleSwitchComposite = (id: CompositeCircuitId) => {
    onSelectComposite(id);
    setFocusedBlockId(null);
    setActiveTraceId(null);
  };

  const handleToggleBlock = (blockId: string) => {
    setActiveTraceId(null);
    setFocusedBlockId((prev) => (prev === blockId ? null : blockId));
  };

  const handleToggleTrace = (traceId: string) => {
    setFocusedBlockId(null);
    setActiveTraceId((prev) => (prev === traceId ? null : traceId));
  };

  return (
    <div className="stack-lg">
      {/* Banner explaining how to use integrated schematics */}
      <div className="callout callout-accent">
        <strong style={{ color: 'var(--accent)' }}>为什么专门练「合图拆解」？</strong>
        <span>
          真实工程板卡不是孤立的 4 颗器件，而是 5～7 个基础电路通过<strong>时序联锁、反馈拉偏、电平跟踪、分地汇合与保护钳位</strong>拼在一起。先点<strong>「盲看练眼力」</strong>藏掉虚线框，试着自己把整张图切块，再点下方子模块或链路按钮透视高亮！
        </span>
      </div>

      {/* 6 Integrated Sheet Selector Grid */}
      <div className="grid-3">
        {COMPOSITE_CIRCUITS.map((comp) => {
          const isSelected = comp.id === active.id;
          return (
            <button
              key={comp.id}
              type="button"
              onClick={() => handleSwitchComposite(comp.id)}
              className={`card-elevated card-part-interactive stack-sm${
                isSelected ? ' card-part-selected' : ''
              }`}
              style={{ textAlign: 'left', gap: '6px' }}
            >
              <div className="flex-between">
                <span className="badge badge-accent mono">{comp.code}</span>
                <span className="badge badge-green mono">{comp.combinedCount} 模块合体</span>
              </div>
              <div style={{ fontWeight: 700, fontSize: '13.5px', color: 'var(--text)', lineHeight: 1.45 }}>
                {comp.domain}
              </div>
              <div className="text-muted mono" style={{ fontSize: '11.5px' }}>
                {comp.sheetName} · ~{comp.partCount} 器件
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Sheet Header */}
      <div className="card stack-sm">
        <div className="flex-between flex-wrap" style={{ gap: '8px' }}>
          <div className="flex-row flex-wrap" style={{ gap: '6px' }}>
            <span className="badge badge-accent mono">{active.code} · {active.sheetName}</span>
            <span className="badge badge-amber">{active.difficulty}</span>
            <span className="badge">{active.combinedCount} 个单元电路联合</span>
          </div>
          <div className="flex-row flex-wrap" style={{ gap: '8px' }}>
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
            {onAskTutor && (
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() =>
                  onAskTutor(
                    `我正在看联合整图【${active.title}】，请不要代入一堆数字，直接把这 ${active.combinedCount} 个模块是怎么衔接联锁的、模块交界处的胶水器件起什么作用、以及任一模块故障会如何连锁传导彻底讲透`
                  )
                }
              >
                <MessageCircleQuestion size={14} />
                <span>问 AI：讲透整图联锁原理</span>
              </button>
            )}
          </div>
        </div>
        <h2 style={{ fontSize: '19px', fontWeight: 700, paddingTop: '2px' }}>{active.title}</h2>
        <p className="text-muted" style={{ fontSize: '13.5px', lineHeight: 1.65 }}>
          {active.summary}
        </p>
      </div>

      {/* Sticky Interactive Integrated Schematic Dock */}
      <div
        className={stickyDock ? 'card stack-sm schematic-sticky-dock' : 'card stack-sm'}
        data-testid="composite-schematic-dock"
      >
        {/* Fixed-height status bar (zero layout shift) */}
        <div
          className="flex-between"
          style={{
            height: '36px',
            flexShrink: 0,
            padding: '0 12px',
            borderRadius: 'var(--radius-sm)',
            background: activeBlockIds.length > 0 ? 'var(--accent-soft)' : 'var(--elevated)',
            border:
              activeBlockIds.length > 0 ? '1px solid var(--accent)' : '1px solid var(--border)',
            fontSize: '12.5px',
            gap: '8px',
            overflow: 'hidden',
          }}
        >
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {activeTrace ? (
              <>
                <strong className="text-accent">正在追踪链路：</strong>
                <span>{activeTrace.label}（{activeTrace.summary}）</span>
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
                全景视角：直接点击图上任意模块区域，或点下方链路按钮透视高亮
              </span>
            )}
          </span>
          {activeBlockIds.length > 0 && (
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              style={{ flexShrink: 0, padding: '2px 8px' }}
              onClick={() => {
                setFocusedBlockId(null);
                setActiveTraceId(null);
              }}
            >
              恢复全景
            </button>
          )}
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

        <div className="diagram-box diagram-box-clickable">
          <CompositeSchematic
            compositeId={active.id}
            activeBlockIds={activeBlockIds}
            showZones={showZones}
            onSelectBlock={handleToggleBlock}
          />
        </div>
      </div>

      {/* Active Trace Breakdown (when user picks a trace) */}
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
                <div style={{ fontSize: '13.5px', lineHeight: 1.7 }}>{st}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* How a Senior Engineer Slices This Dense Sheet */}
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
              <div style={{ fontSize: '13.5px', lineHeight: 1.75 }}>{step}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Sub-Blocks Interactive Breakdown */}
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
                    {blk.refdes.map((r) => (
                      <span key={r} className="badge mono" style={{ fontSize: '11px' }}>
                        {r}
                      </span>
                    ))}
                  </div>
                  <div style={{ fontSize: '13px', lineHeight: 1.65 }}>
                    <strong className="text-green">职责：</strong>
                    {blk.role}
                  </div>
                  <div style={{ fontSize: '13px', lineHeight: 1.65, color: 'var(--muted)' }}>
                    <strong style={{ color: 'var(--text)' }}>在整图里的联动原理：</strong>
                    {blk.principle}
                  </div>
                </div>
                {blk.linkedCircuitId && (
                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (blk.linkedCircuitId) onOpenUnitCircuit(blk.linkedCircuitId);
                      }}
                    >
                      <span>单看对应单元电路</span>
                      <ArrowRight size={13} />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Cross-Module Interface Traps */}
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
                  <td style={{ fontWeight: 700 }}>{trap.boundary}</td>
                  <td className="mono" style={{ color: 'var(--accent)', fontWeight: 600 }}>
                    {trap.glueParts}
                  </td>
                  <td style={{ lineHeight: 1.6 }}>{trap.whyNeeded}</td>
                  <td className="text-red" style={{ lineHeight: 1.6 }}>{trap.ifIgnored}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Cascaded Bench Debug Order */}
      <div className="card stack-md">
        <h3 className="card-title text-green">
          <Wrench size={16} />
          <span>拿到这块整板，按什么顺序分段排障？</span>
        </h3>
        <div className="step-list">
          {active.debugOrder.map((d, idx) => (
            <div key={`${active.id}-dbg-${idx}`} className="step-item">
              <span className="step-num">{idx + 1}</span>
              <div style={{ fontSize: '13.5px', lineHeight: 1.7 }}>{d}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
