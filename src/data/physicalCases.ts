import { CIRCUIT_BLOCKS } from './circuitBlocks';
import { benchCases } from './benchReview';
import { COMPOSITE_CIRCUITS } from './compositeCircuits';
import { PROJECTS } from './projects';
import { PROJECT_FAULT_CASES } from './projectFaultCases';
import { FAULT100_CASES } from './fault100';
import { CORE_LABS, ELECTIVE_LABS } from './engineeringLabs';
import { INCIDENTS } from './incidentLab';
import { COLD_VARIANTS } from './coldStartIncident';
import { AFE_FAULTS } from './afeFault';
import { BOARD_TEST_POINTS } from './productBoard';
import { PART_EXPERIMENTS } from './partBench';
import { DESIGN_EXAMS, DESIGN_RETRY_PAPERS } from './designExam';
import { DIFFERENTIAL } from './differentialLab';
import { WAVE_SCENES } from './studioWave';
import { COMPONENT_SELECTION_GUIDES } from './componentSelection';
import { BRINGUP_GUIDES } from './bringup';
import { SENIOR_TOPICS } from './seniorTopics';
import { SHEET_TASKS } from './datasheetLab';
import { RETEST_DRILLS } from './retestDrills';
import type { CircuitBlockId, CompositeCircuitId } from '../types';

export interface PhysicalCase {
  id: string;
  group: string;
  title: string;
  focus: string;
  reportOnly?: boolean;
  evidence?: string[];
  circuit?: CircuitBlockId;
  system?: CompositeCircuitId;
  project?: string;
}

export const benchId = (id: CircuitBlockId, index = 0) => 'B-' + id + '-' + (index + 1);

// Hints are only for identifying relevant evidence. Never feed simulated readings,
// answer choices, design targets or thresholds into the measurement record.
const catalog: PhysicalCase[] = [
  ...BOARD_TEST_POINTS.map(b => ({
    id: b.tp, group: '采集板测点', title: b.net + ' · ' + b.purpose,
    focus: b.tp + ' 相对 ' + b.refGnd + ' · ' + b.tool,
  })),
  ...CIRCUIT_BLOCKS.flatMap(c => benchCases[c.id].map((b, i) => ({
    id: benchId(c.id, i), group: '单元电路', title: c.title.split('（')[0] + ' · ' + b.title,
    focus: [b.condition, b.parts?.join(' / '), b.derivation, b.check].join('　'),
    circuit: c.id, reportOnly: ['flyback-isolated','acdc-rectifier-front','esd-tvs-protect','liion-charger-path','emc-common-mode','halfbridge-bootstrap'].includes(c.id),
  }))),
  ...FAULT100_CASES.map(c => ({
    id: c.id, group: '百题故障', title: c.title, reportOnly: true,
    focus: '对照已有报告中的工况和至少两处独立证据。' + c.operatingPoint + '。',
    evidence: c.probes.filter(p => p.discriminating && !p.hazardous).map(p => p.point + '（参考 ' + p.ref + '）'),
  })),
  ...PROJECT_FAULT_CASES.map(c => ({
    id: c.code, group: '项目故障', title: c.title, project: c.projectId, reportOnly: true,
    focus: '核对故障和修复后同工况的记录。证据位置　' + c.probes.map(p => p.label + '（参考 ' + p.refGround + '）').join('、'),
  })),
  ...COMPOSITE_CIRCUITS.map(c => ({
    id: c.code, group: '系统联调', title: c.title, system: c.id, reportOnly: true,
    focus: c.domain + '。对照各链路的输入、输出与时序记录，附测试矩阵。' + c.traces.map(t => t.label).join('、'),
  })),
  ...PROJECTS.map(p => ({
    id: p.id, group: '整板交付', title: p.title, project: p.id, reportOnly: true,
    focus: p.layers + '。按项目清单逐条对应实物版本、测试报告、遗留风险和改版回归结果。',
  })),
  ...[...CORE_LABS, ...ELECTIVE_LABS].map(l => ({
    id: 'lab-' + l.id, group: ELECTIVE_LABS.includes(l) ? '选修实训' : '工程实训',
    title: l.title, focus: l.handoff, reportOnly: true,
  })),
  ...SHEET_TASKS.map(s => ({
    id: s.id, group: '数据手册', title: s.title, focus: s.brief, reportOnly: true,
  })),
  ...BRINGUP_GUIDES.map(g => ({
    id: g.id, group: '软硬件联调', title: g.title, focus: g.whenToUse + '。核对固件版本、寄存器设置与引脚实测是否一致。', reportOnly: true,
  })),
  ...COMPONENT_SELECTION_GUIDES.map(g => ({
    id: g.id, group: '选型复核', title: g.title, focus: g.group + ' · ' + g.badge + '。核对具体料号、实际应力、额定条件和实测余量。', reportOnly: true,
  })),
  ...SENIOR_TOPICS.map(t => ({
    id: t.id, group: '高级专题', title: t.title, focus: t.domain + '。' + t.subtitle, reportOnly: true,
  })),
  ...PART_EXPERIMENTS.map(p => ({
    id: p.id, group: '器件实验', title: p.title, focus: p.scope + '　' + p.formula,
    reportOnly: p.id === 'part-ate' || p.id === 'part-sys02',
  })),
  ...INCIDENTS.map(c => ({
    id: c.code, group: '事故复盘', title: c.title, focus: c.setup + '　' + c.evidenceGoal, reportOnly: true,
  })),
  ...Object.values(COLD_VARIANTS).map(c => ({
    id: 'cold-' + c.id, group: '事故复盘', title: '冷启动 · ' + c.blindLabel, focus: c.numericPrompt, reportOnly: true,
  })),
  ...AFE_FAULTS.map((c, i) => ({
    id: 'afe-' + (i + 1), group: '对照诊断', title: c.title, focus: c.symptom, reportOnly: true,
  })),
  ...DIFFERENTIAL.map(d => ({
    id: d.id, group: '对照诊断', title: d.title, reportOnly: true,
    focus: '关联实验 ' + d.related + '。核对两种假设各自的预期变化，找出区分它们的实测证据。',
  })),
  ...WAVE_SCENES.map(c => ({
    id: c.code, group: '波形分析', title: c.title, focus: c.subtitle, reportOnly: true,
  })),
  ...DESIGN_EXAMS.map(d => ({
    id: d.id, group: '独立设计', title: d.title, focus: d.requirements.join('　'), reportOnly: true,
  })),
  ...DESIGN_RETRY_PAPERS.map(d => ({
    id: d.id + '-' + d.code, group: '设计变题', title: d.title + ' · ' + d.code,
    focus: d.requirements.join('　'), reportOnly: true,
  })),
  ...RETEST_DRILLS.flatMap(d => Object.entries(d.sets).map(([name,s]) => ({
    id: 'drill-' + d.id + '-' + name, group: '换参复验', title: d.title + ' · ' + name,
    focus: s.params + '　' + s.question, reportOnly: true,
  }))),
];

export const physicalCases = catalog;
export const physicalGroups = [...new Set(catalog.map(c => c.group))];
export const physicalKey = (id: string) => 'physical-v1-' + id;
