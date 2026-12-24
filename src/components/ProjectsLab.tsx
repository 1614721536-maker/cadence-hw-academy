import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Calculator,
  CheckSquare,
  CircuitBoard,
  ClipboardCheck,
  Cpu,
  Layers,
  ListChecks,
  MessageCircleQuestion,
  Sliders,
} from 'lucide-react';
import type {
  CalcTab,
  CircuitBlockId,
  FaultCaseProgress,
  ProjectCheckItem,
  StepProgressStatus,
  UserProgress,
} from '../types';
import { PROJECTS } from '../data/projects';
import { LEVEL_ZERO_BOM, LEVEL_ZERO_STEP_GUIDES } from '../data/levelZeroBom';
import { PART_SCOPE, PROJECT_PARTS, PROJECT_PART_SOURCES } from '../data/projectParts';
import { faultCasesForProject } from '../data/projectFaultCases';
import { EngineeringDiagram } from './diagrams/EngineeringDiagrams';
import {
  LevelZeroLayoutDrawing,
  LevelZeroParts,
  PowerEntryDrawing,
  ProbePractice,
} from './LevelZeroLab';
import { ProjectFaultTrainer } from './ProjectFaultTrainer';
import type { ExternalNetlistPayload } from './AutomationView';

export type ProjectTab = 'arch' | 'schematic' | 'stackup' | 'layout' | 'checklist' | 'practice';

interface ProjectsLabProps {
  selectedProjectId: string;
  activeTab?: ProjectTab;
  onTabChange?: (tab: ProjectTab) => void;
  progress: UserProgress;
  onSelectProject: (projectId: string) => void;
  onToggleCheck: (projectId: string, checkId: string) => void;
  onUpdateStepStatus?: (projectId: string, stepId: string, status: StepProgressStatus | null) => void;
  onUpdateFaultCase?: (caseId: string, next: FaultCaseProgress | null) => void;
  onActiveFaultChange?: (info: { caseId: string; revealedProbes: string[] } | null) => void;
  onOpenCircuitBlock: (blockId: CircuitBlockId) => void;
  onOpenCalculator: (tab: CalcTab) => void;
  onOpenNetlistInAuditor?: (payload: ExternalNetlistPayload) => void;
  onOpenProjectQuiz?: (projectId: string) => void;
  onAskTutor?: (prompt: string) => void;
}

const STEP_STATUS_OPTIONS: { value: StepProgressStatus; label: string }[] = [
  { value: 'read', label: '已读' },
  { value: 'guided', label: '跟做完成' },
  { value: 'solo', label: '独立完成' },
];

const PHASES: ProjectCheckItem['phase'][] = ['原理图', 'Layout', 'DFM/生产', '上电Debug'];

export const ProjectsLab: React.FC<ProjectsLabProps> = ({
  selectedProjectId,
  activeTab: controlledTab,
  onTabChange,
  progress,
  onSelectProject,
  onToggleCheck,
  onUpdateStepStatus,
  onUpdateFaultCase,
  onActiveFaultChange,
  onOpenCircuitBlock,
  onOpenCalculator,
  onOpenNetlistInAuditor,
  onOpenProjectQuiz,
  onAskTutor,
}) => {
  const [internalTab, setInternalTab] = useState<ProjectTab>('arch');
  const activeTab: ProjectTab = controlledTab ?? internalTab;
  const setActiveTab = (next: ProjectTab) => {
    setInternalTab(next);
    onTabChange?.(next);
  };
  const [phaseFilter, setPhaseFilter] = useState<ProjectCheckItem['phase'] | 'ALL'>('ALL');

  const project = PROJECTS.find((p) => p.id === selectedProjectId) ?? PROJECTS[0];
  const isLevelZero = project.id === 'proj-l0';
  const projectFaultCases = faultCasesForProject(project.id);
  const faultPassedCount = projectFaultCases.filter(
    (c) => progress.faultTraining?.[c.id]?.passed
  ).length;
  const checkedSet = new Set(progress.projectChecks[project.id] ?? []);
  const checkedCount = project.checklist.filter((item) => checkedSet.has(item.id)).length;
  const completionPct = Math.round((checkedCount / project.checklist.length) * 100);

  const visibleChecklist =
    phaseFilter === 'ALL'
      ? project.checklist
      : project.checklist.filter((item) => item.phase === phaseFilter);

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <h1 className="page-title">4 级硬件工程实战工坊（含 Level 0 热身板）</h1>
          <p className="page-subtitle">
            从 {LEVEL_ZERO_BOM.length} 个位号的大封装 Level 0 热身小板起步，逐步进阶至 2 层 USB-C、4 层 STM32 工控板与 6 层 Artix-7 FPGA（附逐块原理图照画指南）
          </p>
        </div>
      </div>

      {/* 4-Tier Project Selector Cards */}
      <div className="grid-4">
        {PROJECTS.map((p) => {
          const validIds = new Set(p.checklist.map((c) => c.id));
          const doneCount = (progress.projectChecks[p.id] ?? []).filter((id) =>
            validIds.has(id)
          ).length;
          const pct = Math.round((doneCount / p.checklist.length) * 100);
          const selected = p.id === project.id;

          return (
            <div
              key={p.id}
              role="button"
              tabIndex={0}
              className="card card-interactive stack-sm"
              style={{
                borderColor: selected ? 'var(--accent)' : undefined,
                boxShadow: selected ? '0 0 0 2px var(--accent-soft)' : undefined,
              }}
              onClick={() => {
                onSelectProject(p.id);
                setPhaseFilter('ALL');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectProject(p.id);
                  setPhaseFilter('ALL');
                }
              }}
            >
              <div className="flex-between">
                <span
                  className={`badge ${
                    p.level === 0
                      ? 'badge-green'
                      : p.level === 1
                        ? 'badge-green'
                        : p.level === 2
                          ? 'badge-accent'
                          : 'badge-amber'
                  }`}
                >
                  {p.badge}
                </span>
                <span className="badge mono">
                  {doneCount}/{p.checklist.length}
                </span>
              </div>
              <div style={{ fontWeight: 700, fontSize: '14px' }}>{p.title}</div>
              <div style={{ fontSize: '12px', color: 'var(--muted)' }}>{p.layers}</div>
              <div className="progress-track" style={{ marginTop: 'auto' }}>
                <div className="progress-fill" style={{ width: `${pct}%` }} />
              </div>
            </div>
          );
        })}
      </div>

      {/* Selected Project Workspace */}
      <div className="card stack-md">
        <div className="flex-between flex-wrap" style={{ gap: '10px' }}>
          <div className="stack-sm" style={{ gap: '4px', flex: 1, minWidth: '240px' }}>
            <div className="flex-row flex-wrap">
              <span className="badge badge-accent">Level {project.level}</span>
              <span className="badge">{project.layers}</span>
              <span className="badge badge-green mono">验收完成度 {completionPct}%</span>
            </div>
            <h2 style={{ fontSize: '19px', fontWeight: 700 }}>{project.title}</h2>
            <p className="text-muted" style={{ fontSize: '13px' }}>
              {project.summary}
            </p>
          </div>
          <div className="flex-row flex-wrap" style={{ gap: '8px' }}>
            {onOpenProjectQuiz && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => onOpenProjectQuiz(project.id)}
              >
                <ClipboardCheck size={14} />
                <span>做本项目 3 类实操题</span>
              </button>
            )}
            {onAskTutor && (
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() =>
                  onAskTutor(
                    `请帮我按信号流和电源树拆解实战项目【Level ${project.level}：${project.title}】的原理图画板顺序、最容易画错烧板的 3 个坑，以及回板后万用表安全上电排查步骤`
                  )
                }
              >
                <MessageCircleQuestion size={14} />
                <span>问 AI：拆解本项目画板与 Debug</span>
              </button>
            )}
          </div>
        </div>

        {/* Workspace Tabs */}
        <div className="tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'arch'}
            className={`tab-btn ${activeTab === 'arch' ? 'active' : ''}`}
            onClick={() => setActiveTab('arch')}
          >
            <Cpu size={15} />
            <span>系统架构与选型</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'schematic'}
            className={`tab-btn ${activeTab === 'schematic' ? 'active' : ''}`}
            onClick={() => setActiveTab('schematic')}
          >
            <CircuitBoard size={15} />
            <span>原理图逐块拆解（照着画）</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'stackup'}
            className={`tab-btn ${activeTab === 'stackup' ? 'active' : ''}`}
            onClick={() => setActiveTab('stackup')}
          >
            <Sliders size={15} />
            <span>叠层与 CM 约束规则</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'layout'}
            className={`tab-btn ${activeTab === 'layout' ? 'active' : ''}`}
            onClick={() => setActiveTab('layout')}
          >
            <Layers size={15} />
            <span>Layout 分步要点</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'checklist'}
            className={`tab-btn ${activeTab === 'checklist' ? 'active' : ''}`}
            onClick={() => setActiveTab('checklist')}
          >
            <ListChecks size={15} />
            <span>实战验收打卡清单 ({checkedCount}/{project.checklist.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'practice'}
            className={`tab-btn ${activeTab === 'practice' ? 'active' : ''}`}
            onClick={() => setActiveTab('practice')}
          >
            <Activity size={15} />
            <span>
              {isLevelZero
                ? '模拟排故练习'
                : `未知故障排故 (${faultPassedCount}/${projectFaultCases.length})`}
            </span>
          </button>
        </div>

        {/* Tab 1: Architecture & Key ICs */}
        {activeTab === 'arch' && (
          <div className="stack-md">
            <EngineeringDiagram diagramId={project.diagramId} />
            {isLevelZero && <LevelZeroParts onOpenInAuditor={onOpenNetlistInAuditor} />}

            <div className="stack-sm">
              <h3 className="card-title">核心硬件指标规格</h3>
              <div className="grid-3">
                {project.specs.map((spec) => (
                  <div key={spec.label} className="card-elevated stack-sm" style={{ gap: '4px' }}>
                    <span style={{ fontSize: '12px', color: 'var(--muted)' }}>{spec.label}</span>
                    <span style={{ fontSize: '13.5px', fontWeight: 600 }}>{spec.value}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="stack-sm">
              <h3 className="card-title">关键器件选型清单与选型理由</h3>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>核心型号</th>
                      <th>系统角色</th>
                      <th>选型理由与工程要点</th>
                    </tr>
                  </thead>
                  <tbody>
                    {project.keyChips.map((chip) => (
                      <tr key={chip.part}>
                        <td className="mono" style={{ fontWeight: 700, color: 'var(--accent)', whiteSpace: 'nowrap' }}>
                          {chip.part}
                        </td>
                        <td style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{chip.role}</td>
                        <td>{chip.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Schematic Block-by-Block Walkthrough */}
        {activeTab === 'schematic' && (
          <div className="stack-md">
            <div className="callout callout-accent">
              新手画原理图秘诀：不要一口气画整张图！按下面拆好的 {project.schematicBlocks.length} 个独立功能小块，每画完一块对照「连线步骤」与「关键阻容值」核对无误，再进下一块。
            </div>
            {isLevelZero && <LevelZeroParts onOpenInAuditor={onOpenNetlistInAuditor} />}
            <div className="stack-md">
              {project.schematicBlocks.map((blk) => (
                <div key={blk.id} className="card-elevated stack-sm">
                  <div className="flex-between flex-wrap">
                    <h3 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--accent)' }}>
                      {blk.title}
                    </h3>
                    <div className="flex-row flex-wrap" style={{ gap: '6px' }}>
                      {blk.id === 'l0-b1' && (
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => onOpenCircuitBlock('pmos-reverse')}
                        >
                          <CircuitBoard size={13} />
                          <span>对比 24V PMOS 方案</span>
                        </button>
                      )}
                      {blk.circuitBlockId && (
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() =>
                            blk.circuitBlockId && onOpenCircuitBlock(blk.circuitBlockId)
                          }
                        >
                          <CircuitBoard size={13} />
                          <span>看对应电路积木图解</span>
                        </button>
                      )}
                      {blk.recommendedCalc && (
                        <button
                          type="button"
                          className="btn btn-sm btn-primary"
                          onClick={() =>
                            blk.recommendedCalc && onOpenCalculator(blk.recommendedCalc)
                          }
                        >
                          <Calculator size={13} />
                          <span>去计算器算阻容值</span>
                        </button>
                      )}
                      {onAskTutor && (
                        <button
                          type="button"
                          className="tutor-chip"
                          onClick={() =>
                            onAskTutor(
                              `在实战项目【Level ${project.level} ${project.title}】的「${blk.title}」模块里，每个关键器件为什么要按推荐值选？新手画 OrCAD 原理图时为什么容易踩「${blk.beginnerTrap}」这个坑，回板怎么用万用表验证？`
                            )
                          }
                        >
                          问 AI：怎么画这块不踩坑？
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-muted" style={{ fontSize: '13px' }}>
                    作用：{blk.role}
                  </p>

                  {blk.id === 'l0-b1' && <PowerEntryDrawing />}

                  <div className="stack-sm" style={{ gap: '6px' }}>
                    <div style={{ fontSize: '12.5px', fontWeight: 700 }}>具体引脚怎么连（照着画）：</div>
                    <ul style={{ margin: 0, paddingLeft: '18px' }} className="stack-sm">
                      {blk.connections.map((conn) => (
                        <li key={conn} style={{ fontSize: '13px' }}>
                          {conn}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="flex-row flex-wrap" style={{ gap: '6px', paddingTop: '4px' }}>
                    {blk.keyValues.map((kv) => (
                      <span key={kv} className="badge badge-green mono">
                        {kv}
                      </span>
                    ))}
                  </div>

                  {!!PROJECT_PART_SOURCES[blk.id]?.length && (
                    <div className="stack-sm" style={{ fontSize: '12px' }}>
                      <strong>原厂资料</strong>
                      {PROJECT_PART_SOURCES[blk.id].map(source => (
                        <a key={source.url} href={source.url} target="_blank" rel="noreferrer" style={{ color: 'var(--accent)', overflowWrap: 'anywhere' }}>
                          {source.title} ↗
                        </a>
                      ))}
                    </div>
                  )}

                  {PROJECT_PARTS[blk.id] && PROJECT_PARTS[blk.id].length > 0 && (
                    <details className="card" style={{ padding: '10px 12px' }}>
                      <summary style={{ cursor: 'pointer', fontWeight: 700, fontSize: '13px', color: 'var(--text)' }}>
                        展开本块逐器件参考拆解（{PROJECT_PARTS[blk.id].length} 颗教学位号）
                      </summary>
                      <div className="stack-sm" style={{ marginTop: '10px' }}>
                        <p className="text-muted" style={{ fontSize: '12px', margin: 0 }}>
                          {PART_SCOPE}
                        </p>
                        <div className="grid-2" style={{ gap: '10px' }}>
                          {PROJECT_PARTS[blk.id].map((sp) => (
                            <div key={sp.ref} className="card-elevated stack-sm" style={{ gap: '5px', padding: '10px' }}>
                              <div className="flex-between flex-wrap" style={{ gap: '6px' }}>
                                <div className="flex-row flex-wrap" style={{ gap: '6px' }}>
                                  <span className="badge badge-accent mono">{sp.ref}</span>
                                  <span className="mono" style={{ fontSize: '12px', fontWeight: 600 }}>{sp.value}</span>
                                </div>
                                {onAskTutor && (
                                  <button
                                    type="button"
                                    className="tutor-chip"
                                    onClick={() =>
                                      onAskTutor(`请讲清 ${sp.ref} 的作用、取值、删掉的后果和测法。`)
                                    }
                                  >
                                    问 AI：{sp.ref}
                                  </button>
                                )}
                              </div>
                              <div style={{ fontSize: '12px', color: 'var(--muted)' }}>
                                <strong>连接：</strong>{sp.nodes}
                              </div>
                              <div style={{ fontSize: '12.5px' }}>
                                <strong>机理：</strong>{sp.mechanism}
                              </div>
                              <div style={{ fontSize: '12px' }}>
                                <strong>选型：</strong>{sp.choice}
                              </div>
                              <div style={{ fontSize: '12px' }}>
                                <strong>失效：</strong>{sp.failure}
                              </div>
                              <div style={{ fontSize: '12px' }}>
                                <strong>验证：</strong>{sp.check}
                              </div>
                              <div style={{ fontSize: '12px', color: 'var(--muted)' }}>
                                <strong>改型：</strong>{sp.redesign}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </details>
                  )}

                  <div className="callout callout-amber flex-row" style={{ alignItems: 'flex-start' }}>
                    <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: '2px' }} />
                    <span>
                      <strong>新手最易连错：</strong>
                      {blk.beginnerTrap}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 3: Stackup & CM Rules */}
        {activeTab === 'stackup' && (
          <div className="stack-md">
            <div className="stack-sm">
              <h3 className="card-title">PCB 叠层规划表（Allegro Cross-section）</h3>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>层号</th>
                      <th>层类型 / 名称</th>
                      <th>主要用途与回流策略</th>
                      <th>推荐铜厚 / 厚度</th>
                    </tr>
                  </thead>
                  <tbody>
                    {project.stackup.map((layer) => (
                      <tr key={`${project.id}-${layer.layer}`}>
                        <td className="mono" style={{ fontWeight: 700, color: 'var(--accent)' }}>
                          {layer.layer}
                        </td>
                        <td style={{ fontWeight: 600 }}>{layer.name}</td>
                        <td>{layer.usage}</td>
                        <td className="mono" style={{ whiteSpace: 'nowrap' }}>{layer.thickness}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="stack-sm">
              <h3 className="card-title">Allegro Constraint Manager（CM）核心约束规则</h3>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>约束项</th>
                      <th>推荐参数值</th>
                      <th>工程依据与注意事项</th>
                    </tr>
                  </thead>
                  <tbody>
                    {project.cmRules.map((rule) => (
                      <tr key={`${project.id}-${rule.rule}`}>
                        <td style={{ fontWeight: 600 }}>{rule.rule}</td>
                        <td className="mono" style={{ color: 'var(--green)', fontWeight: 600 }}>
                          {rule.value}
                        </td>
                        <td>{rule.note}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: Layout Step-by-Step */}
        {activeTab === 'layout' && (
          <div className="stack-md">
            <h3 className="card-title">Allegro 布局布线与 Review 分步执行指南</h3>
            {isLevelZero && <LevelZeroLayoutDrawing />}
            <div className="step-list">
              {project.layoutSteps.map((step, idx) => {
                const guide = isLevelZero ? LEVEL_ZERO_STEP_GUIDES[idx] : undefined;
                const stepId = guide?.id ?? `${project.id}-s${idx + 1}`;
                const currentStatus = progress.projectStepStatus?.[project.id]?.[stepId] ?? null;
                return (
                  <div key={`${project.id}-layout-${idx}`} className="step-item">
                    <span className="step-num">{idx + 1}</span>
                    <div style={{ fontSize: '13.5px', lineHeight: 1.65, flex: 1 }}>
                      <div>{step}</div>
                      {guide && (
                        <div className="l0-step-meta">
                          <div className="l0-step-meta-item">
                            <strong>Cadence 操作位置</strong>
                            <span className="mono">{guide.menuPath}</span>
                          </div>
                          <div className="l0-step-meta-item">
                            <strong>完成后应看到的画面</strong>
                            <span>{guide.expectedScreen}</span>
                          </div>
                          <div className="l0-step-meta-item">
                            <strong>要交的结果</strong>
                            <span>{guide.deliverable}</span>
                          </div>
                          <div className="l0-step-meta-item">
                            <strong>常见错误</strong>
                            <span>{guide.commonMistake}</span>
                          </div>
                        </div>
                      )}
                      {onUpdateStepStatus && (
                        <div className="l0-step-status" role="group" aria-label={`步骤 ${idx + 1} 完成状态`}>
                          <span className="text-muted" style={{ fontSize: '11.5px' }}>进度标记：</span>
                          {STEP_STATUS_OPTIONS.map((opt) => {
                            const active = currentStatus === opt.value;
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                className={`btn btn-sm ${active ? (opt.value === 'solo' ? 'btn-success' : 'btn-primary') : ''}`}
                                style={{ padding: '2px 8px', fontSize: '11.5px' }}
                                aria-pressed={active}
                                onClick={() =>
                                  onUpdateStepStatus(project.id, stepId, active ? null : opt.value)
                                }
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Tab 6: Interactive Probe / Unknown Fault Troubleshooting (Level 0 keeps ProbePractice; Levels 1-3 use ProjectFaultTrainer) */}
        {activeTab === 'practice' && (
          <div className="stack-md">
            {isLevelZero ? (
              <ProbePractice />
            ) : (
              <ProjectFaultTrainer
                projectId={project.id}
                projectTitle={`Level ${project.level} · ${project.title}`}
                progress={progress}
                onUpdateFaultCase={onUpdateFaultCase ?? (() => {})}
                onActiveFaultChange={onActiveFaultChange}
                onAskTutor={onAskTutor}
              />
            )}
          </div>
        )}

        {/* Tab 4: Persistent Verification Checklist */}
        {activeTab === 'checklist' && (
          <div className="stack-md">
            <div className="flex-between flex-wrap">
              <div className="flex-row flex-wrap" style={{ gap: '6px' }}>
                <button
                  type="button"
                  className={`btn btn-sm ${phaseFilter === 'ALL' ? 'btn-primary' : ''}`}
                  onClick={() => setPhaseFilter('ALL')}
                >
                  全部阶段 ({project.checklist.length})
                </button>
                {PHASES.map((phase) => {
                  const phaseItems = project.checklist.filter((item) => item.phase === phase);
                  const phaseDone = phaseItems.filter((item) => checkedSet.has(item.id)).length;
                  return (
                    <button
                      key={phase}
                      type="button"
                      className={`btn btn-sm ${phaseFilter === phase ? 'btn-primary' : ''}`}
                      onClick={() => setPhaseFilter(phase)}
                    >
                      {phase} ({phaseDone}/{phaseItems.length})
                    </button>
                  );
                })}
              </div>
              <span className="text-muted flex-row" style={{ fontSize: '12px', gap: '5px' }}>
                <CheckSquare size={14} className="text-green" />
                勾选状态实时保存到本地
              </span>
            </div>

            <div className="checklist">
              {visibleChecklist.map((item) => {
                const isChecked = checkedSet.has(item.id);
                return (
                  <label
                    key={item.id}
                    className={`checklist-item ${isChecked ? 'checked' : ''}`}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => onToggleCheck(project.id, item.id)}
                    />
                    <div className="stack-sm" style={{ gap: '4px', flex: 1 }}>
                      <div className="flex-row flex-wrap" style={{ gap: '6px' }}>
                        <span
                          className={`badge ${
                            item.phase === '原理图'
                              ? 'badge-accent'
                              : item.phase === 'Layout'
                                ? 'badge-green'
                                : item.phase === 'DFM/生产'
                                  ? 'badge-amber'
                                  : 'badge-red'
                          }`}
                        >
                          {item.phase}
                        </span>
                        <span className="mono text-muted" style={{ fontSize: '11px' }}>
                          {item.id.toUpperCase()}
                        </span>
                      </div>
                      <span className="checklist-text" style={{ fontSize: '13.5px' }}>
                        {item.text}
                      </span>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
