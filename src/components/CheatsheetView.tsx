import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Cpu,
  FileCode2,
  MessageCircleQuestion,
  Search,
  SlidersHorizontal,
  Terminal,
  Wrench,
} from 'lucide-react';
import type {
  BringupGuideEntry,
  CheatCategory,
  CheatEntry,
  ComponentSelectionGuide,
  DrcErrorEntry,
} from '../types';
import {
  ALLEGRO_CHEATS,
  DRC_ERRORS,
  ENV_TEMPLATE,
  ORCAD_CHEATS,
} from '../data/cheatsheet';
import { BRINGUP_GUIDES } from '../data/bringup';
import { COMPONENT_SELECTION_GUIDES } from '../data/componentSelection';

interface CheatsheetViewProps {
  activeTab: CheatCategory;
  searchQuery: string;
  onTabChange: (tab: CheatCategory) => void;
  onSearchChange: (q: string) => void;
  onOpenLab?: (id: string) => void;
  onAskTutor?: (prompt: string) => void;
}

export const CheatsheetView: React.FC<CheatsheetViewProps> = ({
  activeTab,
  searchQuery,
  onTabChange,
  onSearchChange,
  onOpenLab,
  onAskTutor,
}) => {
  const [copied, setCopied] = useState(false);
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);
  const [groupFilter, setGroupFilter] = useState<string>('ALL');
  const [drcSourceFilter, setDrcSourceFilter] = useState<'ALL' | DrcErrorEntry['source']>('ALL');
  const [bringupGroupFilter, setBringupGroupFilter] = useState<'ALL' | BringupGuideEntry['group']>(
    'ALL'
  );
  const [selectionGroupFilter, setSelectionGroupFilter] = useState<
    'ALL' | ComponentSelectionGuide['group']
  >('ALL');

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

  const filteredSelection = useMemo(() => {
    return COMPONENT_SELECTION_GUIDES.filter((entry) => {
      if (selectionGroupFilter !== 'ALL' && entry.group !== selectionGroupFilter) return false;
      if (!normalizedQuery) return true;
      const text = [
        entry.title,
        entry.badge,
        entry.group,
        entry.decisionRule,
        ...entry.keySpecs.map((s) => `${s.param} ${s.deratingFloor} ${s.whyMatters}`),
        ...entry.goldenParts.map((p) => `${p.scenario} ${p.partNumber} ${p.pkg} ${p.keyVal}`),
        ...entry.selectionSteps,
        ...entry.traps,
        entry.benchVerify,
      ]
        .join(' ')
        .toLowerCase();
      return text.includes(normalizedQuery);
    });
  }, [selectionGroupFilter, normalizedQuery]);

  const filteredBringup = useMemo(() => {
    return BRINGUP_GUIDES.filter((entry) => {
      if (bringupGroupFilter !== 'ALL' && entry.group !== bringupGroupFilter) return false;
      if (!normalizedQuery) return true;
      const text = [
        entry.title,
        entry.badge,
        entry.group,
        entry.whenToUse,
        ...entry.plainDecode,
        entry.codeTitle,
        entry.code,
        entry.benchCheck,
        entry.hwVsSw.hwSide,
        entry.hwVsSw.swSide,
      ]
        .join(' ')
        .toLowerCase();
      return text.includes(normalizedQuery);
    });
  }, [bringupGroupFilter, normalizedQuery]);

  const copyTextToClipboard = async (text: string): Promise<boolean> => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      return true;
    } catch {
      return false;
    }
  };

  const handleCopyEnv = async () => {
    const ok = await copyTextToClipboard(ENV_TEMPLATE);
    setCopied(ok);
    if (ok) setTimeout(() => setCopied(false), 2200);
  };

  const handleCopyBringupCode = async (id: string, code: string) => {
    const ok = await copyTextToClipboard(code);
    if (ok) {
      setCopiedCodeId(id);
      setTimeout(() => {
        setCopiedCodeId((prev) => (prev === id ? null : prev));
      }, 2200);
    }
  };

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <h1 className="page-title">器件选型实战、Cadence 速查与 Bring-up 自测</h1>
          <p className="page-subtitle">
            覆盖 10 大品类 BOM 器件选型红线与黄金料号、OrCAD / Allegro 热键、env 模板、18 条报错排雷与 10 套嵌入式测板速查
          </p>
        </div>
        {onOpenLab && activeTab === 'selection' && (
          <div className="flex-row flex-wrap">
            <button type="button" className="btn btn-sm btn-primary" onClick={() => onOpenLab('sheet-ldo')}>
              <span>实战：原厂手册查表（4 组）</span>
            </button>
            <button type="button" className="btn btn-sm" onClick={() => onOpenLab('exam-led')}>
              <span>实战：独立设计闭卷考（3 场）</span>
            </button>
          </div>
        )}
      </div>

      {/* Category Tabs */}
      <div className="tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'selection'}
          className={`tab-btn ${activeTab === 'selection' ? 'active' : ''}`}
          onClick={() => onTabChange('selection')}
        >
          <SlidersHorizontal size={15} />
          <span>器件选型实战 ({COMPONENT_SELECTION_GUIDES.length})</span>
        </button>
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
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'bringup'}
          className={`tab-btn ${activeTab === 'bringup' ? 'active' : ''}`}
          onClick={() => onTabChange('bringup')}
        >
          <Cpu size={15} />
          <span>嵌入式 Bring-up 自测 ({BRINGUP_GUIDES.length})</span>
        </button>
      </div>

      {/* Filter Bar for OrCAD / Allegro / DRC / Bring-up */}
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
                  activeTab === 'selection'
                    ? '搜器件品类、参数或料号（如 X7R、Vgs、Isat、TVS、LDO、74LVC1T45、晶振）…'
                    : activeTab === 'drc'
                      ? '输入报错码或关键字（如 ALG0036、L-L、Acid Trap、Footprint）…'
                      : activeTab === 'bringup'
                        ? '搜软件黑话或测板关键字（如 开漏、volatile、I2C、CPOL、SWD、波特率、PWM）…'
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

            {activeTab === 'selection' ? (
              <div className="flex-row flex-wrap" style={{ gap: '6px' }}>
                {(['ALL', '阻容感与磁珠', '半导体与电源', '模拟与防护', '接口与时钟'] as const).map(
                  (grp) => (
                    <button
                      key={grp}
                      type="button"
                      className={`btn btn-sm ${selectionGroupFilter === grp ? 'btn-primary' : ''}`}
                      onClick={() => setSelectionGroupFilter(grp)}
                    >
                      {grp === 'ALL' ? '全部品类 (10)' : grp}
                    </button>
                  )
                )}
              </div>
            ) : activeTab === 'orcad' || activeTab === 'allegro' ? (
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
            ) : activeTab === 'drc' ? (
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
            ) : (
              <div className="flex-row flex-wrap" style={{ gap: '6px' }}>
                {(['ALL', '看懂软件代码', '5大测板小程序', '软硬联调定界'] as const).map((grp) => (
                  <button
                    key={grp}
                    type="button"
                    className={`btn btn-sm ${bringupGroupFilter === grp ? 'btn-primary' : ''}`}
                    onClick={() => setBringupGroupFilter(grp)}
                  >
                    {grp === 'ALL' ? '全部模块' : grp}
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

      {/* Component Selection Playbook Tab */}
      {activeTab === 'selection' && (
        <div className="stack-md">
          <div className="callout callout-accent">
            <strong style={{ color: 'var(--accent)' }}>硬件工程师选型总纲：</strong>
            <span>
              画完原理图出 BOM 前，每一颗料只按三步把关：① 先卡<strong>降额红线</strong>（功率 50%、耐压 1.5~2 倍、电流 1.4 倍）；② 再查<strong>隐藏杀手参数</strong>（电容 DC Bias、MOS 真实 Rds_on@Vgs、磁珠直流饱和、TVS 钳位 V_C）；③ 优先复用板上已有现货黄金料号降低 SMT 换料成本。
            </span>
          </div>

          {filteredSelection.length === 0 ? (
            <div className="card" style={{ padding: '28px', textAlign: 'center', color: 'var(--muted)' }}>
              没有找到匹配的器件选型卡，请尝试缩短搜索关键词（如 X7R / Isat / TVS / MOSFET）。
            </div>
          ) : (
            <div className="stack-md">
              {filteredSelection.map((entry) => (
                <article
                  key={entry.id}
                  className="card stack-md"
                  style={{ borderColor: 'rgba(56, 189, 248, 0.35)' }}
                >
                  <div className="flex-between flex-wrap" style={{ gap: '8px' }}>
                    <div className="flex-row flex-wrap" style={{ gap: '8px' }}>
                      <span className="badge badge-accent">{entry.group}</span>
                      <span className="badge badge-green mono">{entry.badge}</span>
                    </div>
                    {onAskTutor && (
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() =>
                          onAskTutor(
                            `我正在做【${entry.title}】的 BOM 选型，请按我的真实电压/电流工况帮我一步步算出参数、核对降额红线，并推荐 2 颗立创商城易买到的具体现货料号与封装`
                          )
                        }
                      >
                        <MessageCircleQuestion size={13} />
                        <span>问 AI：按我的工况帮我选一颗</span>
                      </button>
                    )}
                  </div>

                  <div className="stack-sm" style={{ gap: '6px' }}>
                    <h2 style={{ fontSize: '17px', fontWeight: 700 }}>{entry.title}</h2>
                    <div className="callout callout-amber" style={{ fontSize: '13.5px', lineHeight: 1.7 }}>
                      <strong className="text-amber">选型总铁律：</strong>
                      <span>{entry.decisionRule}</span>
                    </div>
                  </div>

                  {/* Key Specs & Derating Table */}
                  <div className="stack-sm">
                    <div style={{ fontWeight: 700, fontSize: '13.5px', color: 'var(--accent)' }}>
                      必看核心参数与降额红线：
                    </div>
                    <div className="table-wrap">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th style={{ width: '24%' }}>必查参数</th>
                            <th style={{ width: '34%' }}>工程降额红线</th>
                            <th>选错 / 忽略为什么出事</th>
                          </tr>
                        </thead>
                        <tbody>
                          {entry.keySpecs.map((spec) => (
                            <tr key={spec.param}>
                              <td style={{ fontWeight: 700, color: 'var(--text)' }}>{spec.param}</td>
                              <td className="mono" style={{ color: 'var(--green)', fontWeight: 600 }}>
                                {spec.deratingFloor}
                              </td>
                              <td style={{ color: 'var(--text)', lineHeight: 1.6 }}>{spec.whyMatters}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Golden Stock Parts Table */}
                  <div className="stack-sm">
                    <div style={{ fontWeight: 700, fontSize: '13.5px', color: 'var(--green)' }}>
                      常用现货黄金料号速查表（画板可直接抄）：
                    </div>
                    <div className="table-wrap">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th style={{ width: '26%' }}>典型工况场景</th>
                            <th style={{ width: '30%' }}>推荐现货料号</th>
                            <th style={{ width: '16%' }}>常用封装</th>
                            <th>关键参数备注</th>
                          </tr>
                        </thead>
                        <tbody>
                          {entry.goldenParts.map((gp) => (
                            <tr key={`${entry.id}-${gp.scenario}`}>
                              <td style={{ fontWeight: 600 }}>{gp.scenario}</td>
                              <td className="mono" style={{ color: 'var(--accent)', fontWeight: 700 }}>
                                {gp.partNumber}
                              </td>
                              <td className="mono">{gp.pkg}</td>
                              <td style={{ color: 'var(--muted)' }}>{gp.keyVal}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* 5-Step Screening Process */}
                  <div className="stack-sm">
                    <div style={{ fontWeight: 700, fontSize: '13.5px', color: 'var(--text)' }}>
                      Datasheet / 立创商城 5 步快速挑料流程：
                    </div>
                    <div className="step-list">
                      {entry.selectionSteps.map((step, idx) => (
                        <div key={`${entry.id}-st-${idx}`} className="step-item">
                          <span className="step-num">{idx + 1}</span>
                          <div style={{ fontSize: '13px', lineHeight: 1.65 }}>
                            {step.replace(/^\d+\.\s*/, '')}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Traps + Bench Verification */}
                  <div className="grid-2">
                    <div className="callout callout-red stack-sm" style={{ gap: '4px', fontSize: '12.5px', lineHeight: 1.65 }}>
                      <strong className="text-red">高频选错烧板雷区：</strong>
                      <ul style={{ margin: 0, paddingLeft: '16px' }} className="stack-sm">
                        {entry.traps.map((t, i) => (
                          <li key={`${entry.id}-tr-${i}`}>{t}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="callout callout-green stack-sm" style={{ gap: '4px', fontSize: '12.5px', lineHeight: 1.65 }}>
                      <strong className="text-green">实板万用表 / 示波器验收法：</strong>
                      <span>{entry.benchVerify}</span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Minimal Embedded Bring-up Guide for Hardware Engineers */}
      {activeTab === 'bringup' && (
        <div className="stack-md">
          <div className="callout callout-accent">
            <strong style={{ color: 'var(--accent)' }}>定位说明：</strong>
            <span>
              硬件工程师<strong>不需要深啃 RTOS / Linux 软件框架</strong>。掌握下面这 {BRINGUP_GUIDES.length} 张硬核速查卡，就能看懂软件同事的 C / HAL 代码、回板用最小轮询程序独立测通硬件，并用万用表和示波器 1 分钟定界“硬件锅 vs 软件锅”。
            </span>
          </div>

          {filteredBringup.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', color: 'var(--muted)', padding: '32px' }}>
              未找到匹配的 Bring-up 速查条目，请尝试搜索 开漏、volatile、I2C、SPI、SWD、ADC 或 PWM。
            </div>
          ) : (
            <div className="stack-md">
              {filteredBringup.map((entry) => {
                const isCopied = copiedCodeId === entry.id;
                return (
                  <article key={entry.id} className="card stack-md">
                    <div className="flex-between flex-wrap" style={{ gap: '8px' }}>
                      <div className="flex-row flex-wrap" style={{ gap: '6px' }}>
                        <span className="badge badge-accent">{entry.badge}</span>
                        <span className="badge">{entry.group}</span>
                      </div>
                      {onAskTutor && (
                        <button
                          type="button"
                          className="btn btn-sm btn-primary"
                          onClick={() =>
                            onAskTutor(
                              `我在看「${entry.title}」这部分嵌入式测板代码/原理，请结合硬件引脚真实电压和示波器波形，用通俗硬核的话逐行讲透，并告诉我实板排障先测哪几个点`
                            )
                          }
                        >
                          <MessageCircleQuestion size={13} />
                          <span>问 AI：逐行讲透 + 实板排查</span>
                        </button>
                      )}
                    </div>

                    <div className="stack-sm" style={{ gap: '4px' }}>
                      <h2 style={{ fontSize: '16.5px', fontWeight: 700 }}>{entry.title}</h2>
                      <p className="text-muted" style={{ fontSize: '13px' }}>
                        <strong style={{ color: 'var(--text)' }}>什么时候看这张：</strong>
                        {entry.whenToUse}
                      </p>
                    </div>

                    <div className="step-list">
                      {entry.plainDecode.map((line, idx) => (
                        <div key={`${entry.id}-p-${idx}`} className="step-item">
                          <span className="step-num">{idx + 1}</span>
                          <div style={{ fontSize: '13.5px', lineHeight: 1.7 }}>{line}</div>
                        </div>
                      ))}
                    </div>

                    <div className="stack-sm" style={{ gap: '6px' }}>
                      <div className="flex-between flex-wrap" style={{ gap: '8px' }}>
                        <span style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--accent)' }}>
                          {entry.codeTitle}
                        </span>
                        <button
                          type="button"
                          className={`btn btn-sm ${isCopied ? 'btn-success' : ''}`}
                          onClick={() => handleCopyBringupCode(entry.id, entry.code)}
                        >
                          {isCopied ? <Check size={13} /> : <Copy size={13} />}
                          <span>{isCopied ? '已复制' : '复制代码 / 模板'}</span>
                        </button>
                      </div>
                      <pre className="code-block">{entry.code}</pre>
                    </div>

                    <div className="callout callout-green" style={{ fontSize: '13px', lineHeight: 1.7 }}>
                      <strong className="text-green">实板万用表 / 示波器验证：</strong>
                      <span>{entry.benchCheck}</span>
                    </div>

                    <div className="grid-2">
                      <div className="callout callout-red" style={{ fontSize: '12.5px', lineHeight: 1.65 }}>
                        <strong className="text-red">优先查硬件锅：</strong>
                        <span>{entry.hwVsSw.hwSide}</span>
                      </div>
                      <div className="callout callout-amber" style={{ fontSize: '12.5px', lineHeight: 1.65 }}>
                        <strong className="text-amber">优先查软件锅：</strong>
                        <span>{entry.hwVsSw.swSide}</span>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
