import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  Cpu,
  Search,
  Wrench,
} from 'lucide-react';
import type { CalcTab, CircuitBlock, CircuitBlockId } from '../types';
import { CIRCUIT_BLOCKS } from '../data/circuitBlocks';
import { CircuitBlockDiagram } from './diagrams/CircuitBlockDiagrams';

interface CircuitBlocksViewProps {
  selectedBlockId: CircuitBlockId | null;
  onSelectBlock: (id: CircuitBlockId | null) => void;
  onOpenCalculator: (tab: CalcTab) => void;
}

const CATEGORIES: ('ALL' | CircuitBlock['category'])[] = [
  'ALL',
  '电源保护',
  '开关驱动',
  'MCU核心',
  '接口通信',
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
  onSelectBlock,
  onOpenCalculator,
}) => {
  const [category, setCategory] = useState<'ALL' | CircuitBlock['category']>('ALL');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CIRCUIT_BLOCKS.filter((block) => {
      if (category !== 'ALL' && block.category !== category) return false;
      if (!q) return true;
      const text = [
        block.title,
        block.subtitle,
        block.summary,
        block.whenToUse,
        block.orcadTip,
        ...block.keyParts.map((p) => `${p.part} ${p.value} ${p.role}`),
      ]
        .join(' ')
        .toLowerCase();
      return text.includes(q);
    });
  }, [category, query]);

  const activeBlock =
    (selectedBlockId ? CIRCUIT_BLOCKS.find((b) => b.id === selectedBlockId) : null) ??
    filtered[0] ??
    CIRCUIT_BLOCKS[0];

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <h1 className="page-title">高频标准电路积木图鉴（原理图字典）</h1>
          <p className="page-subtitle">
            真实硬件画图 90% 是成熟积木拼装：选一块积木看懂原理图、阻容选值与画错后果，直接照着拼进 OrCAD
          </p>
        </div>
        <span className="badge badge-accent mono">{CIRCUIT_BLOCKS.length} 个核心积木</span>
      </div>

      {/* Category & Search Bar */}
      <div className="card stack-sm" style={{ padding: '14px 16px' }}>
        <div className="flex-between flex-wrap">
          <div className="flex-row" style={{ flex: 1, minWidth: '220px', maxWidth: '400px' }}>
            <Search size={16} className="text-muted" />
            <input
              type="text"
              className="input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜电路积木（如 PMOS、LDO、Buck、I2C、USB-C、晶振、光耦）…"
            />
          </div>
          <div className="flex-row flex-wrap" style={{ gap: '6px' }}>
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`btn btn-sm ${category === cat ? 'btn-primary' : ''}`}
                onClick={() => setCategory(cat)}
              >
                {cat === 'ALL' ? `全部 (${CIRCUIT_BLOCKS.length})` : cat}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="split-layout">
        {/* Left Selector List */}
        <aside className="card stack-sm" style={{ padding: '12px' }} aria-label="电路积木列表">
          {filtered.length === 0 ? (
            <div style={{ padding: '20px 10px', textAlign: 'center', color: 'var(--muted)' }}>
              未找到匹配的电路积木，请尝试缩短搜索词。
            </div>
          ) : (
            filtered.map((block) => {
              const isSelected = block.id === activeBlock.id;
              return (
                <button
                  key={block.id}
                  type="button"
                  onClick={() => onSelectBlock(block.id)}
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
                    <span className="badge badge-accent">{block.category}</span>
                  </div>
                  <div
                    style={{
                      fontWeight: 700,
                      fontSize: '13.5px',
                      color: isSelected ? 'var(--accent)' : 'var(--text)',
                    }}
                  >
                    {block.title}
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--muted)' }}>{block.subtitle}</div>
                </button>
              );
            })
          )}
        </aside>

        {/* Right Detailed Schematic Block */}
        <article className="stack-md">
          <div className="card stack-md">
            <div className="flex-between flex-wrap">
              <div className="flex-row flex-wrap">
                <span className="badge badge-accent">{activeBlock.category}</span>
                <span className="badge badge-green">标准原理图积木</span>
              </div>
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

            <div className="stack-sm">
              <h2 style={{ fontSize: '20px', fontWeight: 700 }}>{activeBlock.title}</h2>
              <p className="text-muted" style={{ fontSize: '13.5px' }}>
                {activeBlock.summary}
              </p>
            </div>

            <div className="callout callout-accent">
              <strong style={{ color: 'var(--accent)' }}>什么时候用这块积木：</strong>
              <span>{activeBlock.whenToUse}</span>
            </div>

            {/* Crisp Vector Schematic */}
            <CircuitBlockDiagram blockId={activeBlock.id} />
          </div>

          {/* Key Parts Table */}
          <div className="card stack-sm">
            <h3 className="card-title">
              <Cpu size={16} className="text-accent" />
              <span>关键器件选型与推荐阻容值</span>
            </h3>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>位号 / 元件</th>
                    <th>常用选值 / 推荐型号</th>
                    <th>在电路里的作用</th>
                  </tr>
                </thead>
                <tbody>
                  {activeBlock.keyParts.map((item) => (
                    <tr key={item.part}>
                      <td style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{item.part}</td>
                      <td className="mono" style={{ color: 'var(--green)', fontWeight: 600 }}>
                        {item.value}
                      </td>
                      <td>{item.role}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* If Wrong + OrCAD Tip */}
          <div className="grid-2">
            <div className="card stack-sm" style={{ borderColor: 'rgba(239, 68, 68, 0.4)' }}>
              <h3 className="card-title text-red">
                <AlertTriangle size={16} />
                <span>删掉或画错会怎样？（新手排雷）</span>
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
                <span>OrCAD 画原理图实操提示</span>
              </h3>
              <p style={{ fontSize: '13.5px', lineHeight: 1.7 }}>{activeBlock.orcadTip}</p>
            </div>
          </div>
        </article>
      </div>
    </div>
  );
};
