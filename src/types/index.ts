export type NavSection =
  | 'dashboard'
  | 'curriculum'
  | 'circuits'
  | 'simulations'
  | 'composite'
  | 'senior'
  | 'projects'
  | 'labs'
  | 'studio'
  | 'cheatsheet'
  | 'calculators'
  | 'automation'
  | 'quiz';

export type CalcTab = 'trace' | 'impedance' | 'via' | 'dcdc' | 'rc' | 'led';

export type DiagramId =
  | 'rc-decouple'
  | 'mosfet-switch'
  | 'ldo-vs-buck'
  | 'mcu-min-sys'
  | 'cadence-flow'
  | 'stackup-4-6'
  | 'buck-loop'
  | 'tb-pg-chain'
  | 'proj-l0'
  | 'proj-l1'
  | 'proj-l2'
  | 'proj-l3';

export type CircuitBlockId =
  | 'pmos-reverse'
  | 'pmos-highside-softstart'
  | 'power-oring'
  | 'ideal-diode-efuse'
  | 'ldo-basic'
  | 'buck-basic'
  | 'boost-basic'
  | 'buck-boost-4sw'
  | 'charge-pump-neg'
  | 'flyback-isolated'
  | 'pi-lc-filter'
  | 'liion-charger-path'
  | 'esd-tvs-protect'
  | 'bjt-switch'
  | 'nmos-lowside'
  | 'uln2803-driver'
  | 'h-bridge-motor'
  | 'level-shift-mos'
  | 'opamp-amp-buffer'
  | 'opamp-inverting-diff'
  | 'opamp-sallen-key'
  | 'constant-current-source'
  | 'pwm-to-dac'
  | 'adc-conditioning'
  | 'current-sense-highside'
  | 'hysteresis-comparator'
  | 'tl431-reference'
  | 'mcu-reset-xtal'
  | 'power-sequencing'
  | 'key-rc-debounce'
  | 'led-drive-debug'
  | 'highspeed-termination'
  | 'spi-flash-jtag'
  | 'i2c-pullup'
  | 'usbc-cc'
  | 'rs485-isolated'
  | 'can-transceiver'
  | 'ethernet-rmii-phy'
  | 'opto-iso'
  | 'emc-common-mode'
  | 'halfbridge-bootstrap'
  | 'relay-snubber-photomos'
  | 'level-shift-dir-ioff'
  | 'digital-isolator-spi'
  | 'window-comparator-latch'
  | 'instrumentation-amp-bridge'
  | 'tia-photodiode'
  | 'classab-cap-load-drive'
  | 'acdc-rectifier-front'
  | 'cap-multiplier-refbuf';

export type CompositeCircuitId =
  | 'comp-power-tree-24v'
  | 'comp-mcu-usbc-powerpath'
  | 'comp-ate-prog-port'
  | 'comp-halfbridge-ocp-drive'
  | 'comp-sensor-afe-chain'
  | 'comp-isolated-comm-ch'
  | 'comp-plc-dido-isolated'
  | 'comp-redundancy-efuse-wdt'
  | 'comp-precision-ccs-eload'
  | 'comp-usbpdbuckboost-wide'
  | 'comp-eth-rmii-qspi'
  | 'comp-acdc-flyback-iso';

export interface CompositeSubBlock {
  id: string;
  tag: string;
  title: string;
  refdes: string[];
  role: string;
  principle: string;
  linkedCircuitId?: CircuitBlockId;
}

export interface CompositeFlowTrace {
  id: string;
  label: string;
  kind: 'power' | 'control' | 'feedback' | 'fault';
  summary: string;
  pathChain: string[];
  highlightBlockIds: string[];
  steps: string[];
}

export interface CompositeInterfaceTrap {
  boundary: string;
  glueParts: string;
  whyNeeded: string;
  ifIgnored: string;
}

export interface CompositeArchitectureCompare {
  naiveIdea: string;
  whyItFails: string;
  howThisSolvesIt: string;
}

export interface CompositeStateStep {
  phase: string;
  trigger: string;
  causalChain: string[];
  keyNodeState: string;
}

export interface CompositeDesignStep {
  stepTitle: string;
  specToConfirm: string;
  principleAndRule: string;
  keyConstraint: string;
  datasheetFocus: string;
  commonMistake: string;
}

export interface CompositePartDetail {
  refDes: string;
  name: string;
  whyHere: string;
  keySpec: string;
  ifRemoved: string;
  ifWrongPart: string;
}

export interface CompositeDesignChallenge {
  scenario: string;
  hint: string;
  answer: string;
}

export interface CompositeDesignGuide {
  designGoal: string;
  architectureWhy: CompositeArchitectureCompare[];
  stateWalkthrough: CompositeStateStep[];
  designFromScratch: CompositeDesignStep[];
  componentMatrix: CompositePartDetail[];
  pcbLayoutRules: { rule: string; reason: string }[];
  selfDesignChallenges: CompositeDesignChallenge[];
}

export interface CompositeCircuit {
  id: CompositeCircuitId;
  code: string;
  sheetName: string;
  domain: string;
  difficulty: '进阶联调' | '整板实战' | '工业高频';
  title: string;
  subtitle: string;
  summary: string;
  partCount: number;
  combinedCount: number;
  blindReadStrategy: string[];
  subBlocks: CompositeSubBlock[];
  traces: CompositeFlowTrace[];
  interfaceTraps: CompositeInterfaceTrap[];
  debugOrder: string[];
}

export type SeniorTopicId =
  | 'sr-bode-stability'
  | 'sr-highspeed-ddr-serdes'
  | 'sr-pdn-thermal'
  | 'sr-emc-debug-sop'
  | 'sr-ems-surge-esd'
  | 'sr-wcca-reliability';

export interface SeniorEquation {
  name: string;
  expr: string;
  meaning: string;
  threshold: string;
}

export interface SeniorDeepSection {
  title: string;
  principle: string;
  bullets: string[];
  trap: string;
}

export interface SeniorMatrixTable {
  title: string;
  headers: string[];
  rows: string[][];
}

export interface SeniorTopic {
  id: SeniorTopicId;
  code: string;
  domain: string;
  levelTag: string;
  title: string;
  subtitle: string;
  summary: string;
  whySeniorMatters: string;
  coreEquations: SeniorEquation[];
  deepSections: SeniorDeepSection[];
  decisionMatrix: SeniorMatrixTable;
  labAndSimWorkflow: { step: string; detail: string }[];
  reviewChecklist: string[];
  interviewChallenges: { scenario: string; hint: string; answer: string }[];
  relatedCompositeIds: CompositeCircuitId[];
}

export interface LessonConcept {
  title: string;
  body: string;
  code?: string;
  mechanism?: string[];
  whyNotSimple?: string;
  inRealSchematic?: string;
  benchCheck?: string;
}

export interface LessonDeepDive {
  coreMechanism: string;
  keyQuestions: { q: string; a: string }[];
  inRealBoard: string;
  benchChecklist: string[];
  seniorInsight?: string;
  relatedCircuitIds?: CircuitBlockId[];
  relatedCompositeId?: CompositeCircuitId;
  relatedSeniorTopicId?: SeniorTopicId;
}

export interface CadenceStep {
  menuPath: string;
  detail: string;
}

export interface Lesson {
  id: string;
  stageId: string;
  code: string;
  title: string;
  durationMin: number;
  difficulty: '入门' | '进阶' | '实战';
  summary: string;
  objectives: string[];
  diagramId?: DiagramId;
  recommendedCalc?: CalcTab;
  concepts: LessonConcept[];
  cadenceSteps: CadenceStep[];
  pitfalls: string[];
  practiceTask: string;
  references?: { title: string; url: string }[];
  relatedCircuitIds?: CircuitBlockId[];
  relatedCompositeId?: CompositeCircuitId;
}

export interface Stage {
  id: string;
  number: number;
  title: string;
  subtitle: string;
  badge: string;
}

export interface CircuitFormula {
  name: string;
  expr: string;
  example: string;
}

export interface PartDeepDive {
  /** Exact net/pin connections or explicit model assumptions */
  nodes: string;
  /** Power-up / steady-state / switching states & current loop */
  states: string;
  /** Selection calculation: formula, substitution, units, boundary */
  calc: string;
  /** Distinguishable consequences of omitted/open vs short vs wrong value vs reversed */
  faults: string;
  /** Probe point / reference ground / expected value / next verification step */
  verify: string;
  /** Redesign trade-offs & part-number confirmation boundary */
  redesign: string;
  /** Optional manufacturer reference doc / datasheet citation */
  source?: string;
}

export interface CircuitBeginnerGuide {
  plainRole: string;
  analogy: string;
  stepByStep: string[];
  glossary: { term: string; plain: string }[];
}

export interface CircuitBlock {
  id: CircuitBlockId;
  category: '电源与保护' | '开关与驱动' | '模拟与运放' | 'MCU核心' | '总线与接口';
  difficulty: '基础必备' | '进阶实战' | '工业高频';
  title: string;
  subtitle: string;
  summary: string;
  whenToUse: string;
  beginnerGuide?: CircuitBeginnerGuide;
  howItWorks: string[];
  formulas: CircuitFormula[];
  designSpecs: string[];
  keyParts: { part: string; value: string; role: string }[];
  ifWrong: string[];
  orcadTip: string;
  recommendedCalc?: CalcTab;
}

export interface ProjectCheckItem {
  id: string;
  phase: '原理图' | 'Layout' | 'DFM/生产' | '上电Debug';
  text: string;
}

export interface ProjectSchematicBlock {
  id: string;
  title: string;
  role: string;
  connections: string[];
  keyValues: string[];
  beginnerTrap: string;
  circuitBlockId?: CircuitBlockId;
  recommendedCalc?: CalcTab;
}

export interface ProjectSpec {
  id: string;
  level: 0 | 1 | 2 | 3;
  badge: string;
  title: string;
  subtitle: string;
  layers: string;
  summary: string;
  diagramId: DiagramId;
  specs: { label: string; value: string }[];
  keyChips: { part: string; role: string; reason: string }[];
  schematicBlocks: ProjectSchematicBlock[];
  stackup: { layer: string; name: string; usage: string; thickness: string }[];
  cmRules: { rule: string; value: string; note: string }[];
  layoutSteps: string[];
  checklist: ProjectCheckItem[];
}

export type CheatCategory = 'selection' | 'orcad' | 'allegro' | 'env' | 'drc' | 'bringup';

export interface ComponentSelectionGuide {
  id: string;
  group: '阻容感与磁珠' | '半导体与电源' | '模拟与防护' | '接口与时钟';
  badge: string;
  title: string;
  decisionRule: string;
  keySpecs: {
    param: string;
    deratingFloor: string;
    whyMatters: string;
  }[];
  goldenParts: {
    scenario: string;
    partNumber: string;
    pkg: string;
    keyVal: string;
  }[];
  selectionSteps: string[];
  traps: string[];
  benchVerify: string;
}

export interface BringupGuideEntry {
  id: string;
  group: '看懂软件代码' | '5大测板小程序' | '软硬联调定界';
  badge: string;
  title: string;
  whenToUse: string;
  plainDecode: string[];
  codeTitle: string;
  code: string;
  benchCheck: string;
  hwVsSw: {
    hwSide: string;
    swSide: string;
  };
}

export interface CheatEntry {
  id: string;
  category: 'orcad' | 'allegro';
  shortcut: string;
  command: string;
  title: string;
  detail: string;
  group: string;
}

export interface DrcErrorEntry {
  id: string;
  code: string;
  source: 'OrCAD/Netlist' | 'Allegro DRC';
  meaning: string;
  cause: string;
  fix: string;
}

export interface QuizQuestion {
  id: string;
  stageId: string;
  lessonId: string;
  tag: string;
  projectId?: string;
  practiceKind?: 'fault-spot' | 'probe-predict' | 'reading-debug';
  question: string;
  options: [string, string, string, string];
  answerIndex: 0 | 1 | 2 | 3;
  explanation: string;
}

export type StepProgressStatus = 'read' | 'guided' | 'solo';

export interface FaultCaseProgress {
  revealedProbes: string[];
  predictions: Record<string, string>;
  selectedRootCause?: number;
  selectedEvidence?: string[];
  selectedRepair?: number;
  verification?: string[];
  passed: boolean;
  attempts: number;
  note?: string;
  updatedAt?: string;
}

export interface UserProgress {
  version: 1;
  theme: 'dark' | 'light';
  completedLessons: string[];
  masteredCircuits?: string[];
  masteredComposites?: string[];
  masteredSeniorTopics?: string[];
  lessonNotes: Record<string, string>;
  labResponses?: Record<string, string[]>;
  projectChecks: Record<string, string[]>;
  projectStepStatus?: Record<string, Record<string, StepProgressStatus>>;
  faultTraining?: Record<string, FaultCaseProgress>;
  quizHistory: {
    totalAnswered: number;
    totalCorrect: number;
    wrongQuestionIds: string[];
  };
  updatedAt: string;
}
