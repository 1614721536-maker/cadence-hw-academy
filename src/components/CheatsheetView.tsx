import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  FileCode2,
  Search,
  Terminal,
  Wrench,
} from 'lucide-react';
import type { CheatCategory, CheatEntry, DrcErrorEntry } from '../types';
import {
  ALLEGRO_CHEATS,
  DRC_ERRORS,
  ENV_TEMPLATE,
  ORCAD_CHEATS,
} from '../data/cheatsheet';

interface CheatsheetViewProps {
  activeTab: CheatCategory;
  searchQuery: string;
  onTabChange: (tab: CheatCategory) => void;
  onSearchChange: (q: string) => void;
}

export const CheatsheetView: React.FC<CheatsheetViewProps> = ({
  activeTab,
  searchQuery,
  onTabChange,
  onSearchChange,
}) => {
  const [copied, setCopied] = useState(false);
  const [groupFilter, setGroupFilter] = useState<string>('ALL');
  const [drcSourceFilter, setDrcSourceFilter] = useState<'ALL' | DrcErrorEntry['source']>('ALL');

  const currentList: CheatEntry[] =
    activeTab === 'orcad' ? ORCAD_CHEATS : activeTab === 'allegro' ? ALLEGRO_CHEATS : [];

  const groups = useMemo(() => {
    const set = new Set(currentList.map((item) => item.group));
    return Array.from(set);
  }, [currentList]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredCheats = useMemo(() => {
    return currentList.filter((item) => {
      if (groupFilter !== 'ALL' && item.group !== groupFilter) return false;
      if (!normalizedQuery) return true;
      const text = `${item.shortcut} ${item.command} ${item.title} ${item.detail} ${item.group}`.toLowerCase();
      return text.includes(normalizedQuery);
    });
  }, [currentList, groupFilter, normalizedQuery]);

  const filteredDrcs = useMemo(() => {
    return DRC_ERRORS.filter((entry) => {
      if (drcSourceFilter !== 'ALL' && entry.source !== drcSourceFilter) return false;
      if (!normalizedQuery) return true;
      const text = `${entry.code} ${entry.source} ${entry.meaning} ${entry.cause} ${entry.fix}`.toLowerCase();
      return text.includes(normalizedQuery);
    });
  }, [drcSourceFilter, normalizedQuery]);

  const handleCopyEnv = async () => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(ENV_TEMPLATE);
      } else {
        const ta = document.createElement('textarea');
        ta.value = ENV_TEMPLATE;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <h1 className="page-title">Cadence 速查手册与报错排雷辞典</h1>
          <p className="page-subtitle">
            覆盖 OrCAD Capture、Allegro PCB 高频热键/命令、开箱即用 pcbenv/env 模板与 18 条网表/DRC 报错精解
          </p>
        </div>
      </div>

      {/* Category Tabs */}
      <div className="tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'orcad'}
          className={`tab-btn ${activeTab === 'orcad' ? 'active' : ''}`}
          onClick={() => {
            onTabChange('orcad');
            setGroupFilter('ALL');
          }}
        >
          <Wrench size={15} />
          <span>OrCAD 快捷键 ({ORCAD_CHEATS.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'allegro'}
          className={`tab-btn ${activeTab === 'allegro' ? 'active' : ''}`}
          onClick={() => {
            onTabChange('allegro');
            setGroupFilter('ALL');
          }}
        >
          <Terminal size={15} />
          <span>Allegro 命令与热键 ({ALLEGRO_CHEATS.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'env'}
          className={`tab-btn ${activeTab === 'env' ? 'active' : ''}`}
          onClick={() => onTabChange('env')}
        >
          <FileCode2 size={15} />
          <span>pcbenv/env 配置模板</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'drc'}
          className={`tab-btn ${activeTab === 'drc' ? 'active' : ''}`}
          onClick={() => onTabChange('drc')}
        >
          <AlertTriangle size={15} />
          <span>网表与 DRC 报错辞典 ({DRC_ERRORS.length})</span>
        </button>
      </div>

      {/* Filter Bar for OrCAD / Allegro / DRC */}
      {activeTab !== 'env' && (
        <div className="card stack-sm" style={{ padding: '14px 16px' }}>
          <div className="flex-between flex-wrap">
            <div className="flex-row" style={{ flex: 1, minWidth: '240px', maxWidth: '460px' }}>
              <Search size={16} className="text-muted" />
              <input
                type="text"
                className="input"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={
                  activeTab === 'drc'
                    ? '输入报错码或关键字（如 ALG0036、L-L、Acid Trap、Footprint）…'
                    : '输入快捷键、命令或功能关键字（如 slide、ix、等长、铺铜）…'
                }
              />
              {searchQuery && (
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => onSearchChange('')}
                >
                  清除
                </button>
              )}
            </div>

            {activeTab !== 'drc' ? (
              <div className="flex-row flex-wrap" style={{ gap: '6px' }}>
                <button
                  type="button"
                  className={`btn btn-sm ${groupFilter === 'ALL' ? 'btn-primary' : ''}`}
                  onClick={() => setGroupFilter('ALL')}
                >
                  全部分组
                </button>
                {groups.map((g) => (
                  <button
                    key={g}
                    type="button"
                    className={`btn btn-sm ${groupFilter === g ? 'btn-primary' : ''}`}
                    onClick={() => setGroupFilter(g)}
                  >
                    {g}
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex-row flex-wrap" style={{ gap: '6px' }}>
                {(['ALL', 'OrCAD/Netlist', 'Allegro DRC'] as const).map((src) => (
                  <button
                    key={src}
                    type="button"
                    className={`btn btn-sm ${drcSourceFilter === src ? 'btn-primary' : ''}`}
                    onClick={() => setDrcSourceFilter(src)}
                  >
                    {src === 'ALL' ? '全部来源' : src}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* OrCAD & Allegro Cheatsheet Table */}
      {(activeTab === 'orcad' || activeTab === 'allegro') && (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>快捷键</th>
                <th>命令 / 菜单路径</th>
                <th>功能名称</th>
                <th>分组</th>
                <th>实战使用说明</th>
              </tr>
            </thead>
            <tbody>
              {filteredCheats.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', padding: '28px', color: 'var(--muted)' }}>
                    未找到匹配的命令条目，请尝试清空或缩短筛选关键字。
                  </td>
                </tr>
              ) : (
                filteredCheats.map((item) => (
                  <tr key={item.id}>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <span className="kbd">{item.shortcut}</span>
                    </td>
                    <td>
                      <span className="inline-code">{item.command}</span>
                    </td>
                    <td style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{item.title}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <span className="badge">{item.group}</span>
                    </td>
                    <td>{item.detail}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Allegro pcbenv/env Template */}
      {activeTab === 'env' && (
        <div className="card stack-md">
          <div className="flex-between flex-wrap">
            <div className="stack-sm" style={{ gap: '4px' }}>
              <h2 className="card-title">工业级 Allegro pcbenv/env 快捷键与路径配置模板</h2>
              <p className="text-muted" style={{ fontSize: '12.5px' }}>
                所有注释均已规范独立成行（无行尾 # 陷阱），可直接保存至{' '}
                <span className="inline-code">%HOME%\pcbenv\env</span> 并重启 Allegro 立即生效。
              </p>
            </div>
            <button
              type="button"
              className={`btn btn-sm ${copied ? 'btn-success' : 'btn-primary'}`}
              onClick={handleCopyEnv}
            >
              {copied ? <Check size={15} /> : <Copy size={15} />}
              <span>{copied ? '已复制完整 env 模板' : '一键复制 env 模板'}</span>
            </button>
          </div>

          <div className="callout callout-accent">
            提示：请将模板中的 <span className="inline-code">padpath / psmpath / steppath</span> 路径修改为你本机封装库的实际目录；若在公司团队协作，建议将公共库路径放最前面，当前项目局部库放其后。
          </div>

          <pre className="code-block">{ENV_TEMPLATE}</pre>
        </div>
      )}

      {/* Netlist & DRC Error Dictionary */}
      {activeTab === 'drc' && (
        <div className="stack-md">
          {filteredDrcs.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', color: 'var(--muted)', padding: '32px' }}>
              未找到匹配的报错记录，请尝试搜索 ALG0036、L-L、P-P、Diff Pair 或 Solder Mask。
            </div>
          ) : (
            <div className="grid-2">
              {filteredDrcs.map((entry) => (
                <div key={entry.id} className="card stack-sm">
                  <div className="flex-between flex-wrap">
                    <span className="mono" style={{ fontWeight: 700, fontSize: '15px', color: 'var(--amber)' }}>
                      {entry.code}
                    </span>
                    <span
                      className={`badge ${
                        entry.source === 'OrCAD/Netlist' ? 'badge-accent' : 'badge-amber'
                      }`}
                    >
                      {entry.source}
                    </span>
                  </div>
                  <div style={{ fontWeight: 600, fontSize: '14px' }}>{entry.meaning}</div>
                  <div className="card-elevated stack-sm" style={{ gap: '6px', fontSize: '12.5px' }}>
                    <div>
                      <span className="text-red" style={{ fontWeight: 700 }}>常见根因：</span>
                      <span>{entry.cause}</span>
                    </div>
                    <div>
                      <span className="text-green" style={{ fontWeight: 700 }}>修复步骤：</span>
                      <span>{entry.fix}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
