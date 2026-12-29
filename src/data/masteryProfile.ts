import type { UserProgress } from '../types';
import { PART_EXPERIMENTS, masteredParts } from './partBench';
import { DESIGN_EXAMS, designRetryPassed } from './designExam';
import { DIFFERENTIAL, comparePassed } from './differentialLab';
import { PROJECT_FAULT_CASES } from './projectFaultCases';
import { QUIZ_QUESTIONS } from './quiz';
import { LESSONS } from './curriculum';
import { CIRCUIT_BLOCKS } from './circuitBlocks';
import { SENIOR_TOPICS } from './seniorTopics';
import { LAB_GROUP, LABS } from './engineeringLabs';
import { PROJECTS } from './projects';
import { assessDesign, assessTradeoff, studioKey } from './studio';
import { incidentStatus } from './incidentLab';
import { evidenceStatus, parseBoardHistory } from './boardEvidence';
import { baselineKey, DEFAULT_BOARD, productSpec } from './productSpec';
import { reviewDraft } from './reviewDrafts';
import { productBoardState } from './productBoard';
import { scopeHistory, scopeStatus } from './scopeRecord';
import { deliveryState } from './productDelivery';
import { selectionState } from './selectionLab';
import { faultProgress } from './afeFault';
import { computeDesignReview } from './designReview';
import { DEFENSE_PROBES, defenseLabels, defenseProbesState, defenseRound } from './defense';
import { WAVE_SCENES, waveState, waveSummary } from './studioWave';
import { verifiedFault } from './faultRecheck';
import { parseColdCase } from './coldStartIncident';
import { evaluateRetestDrills } from './retestDrills';
import { masteryKey, retryKey } from '../utils/independentProgress';

export const SRS_INTERVALS = [1, 3, 7, 15, 30] as const;

export interface SrsEntry {
  id: string;
  stage: number; // 0..4 => 1, 3, 7, 15, 30 days
  dueDate: string; // YYYY-MM-DD
  misses: number;
  label: string;
}

export interface RadarAxis {
  id: string;
  label: string;
  score: number; // 0..100 overall standing progress
  readingPct: number; // 0..100 passive reading coverage
  verifiedPct: number; // 0..100 objective verified engineering evidence
  evidenceTag: string;
  detail: string;
}

export interface EvidenceLayer {
  id: 'read' | 'calc' | 'debug' | 'measured' | 'reviewed';
  tier: string;
  title: string;
  count: number;
  total: number;
  pct: number;
  status: '未启动' | '进行中' | '已达标';
  summary: string;
  note: string;
}

export interface WeakItem {
  id: string;
  kind: 'part' | 'gap' | 'quiz' | 'fault' | 'board';
  title: string;
  reason: string;
  priority: number;
}

export interface ErrorPatternStat {
  category: string;
  count: number;
  advice: string;
}

function addDays(isoDay: string, days: number): string {
  const base = new Date(isoDay + 'T00:00:00Z');
  if (Number.isNaN(base.getTime())) return isoDay;
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().slice(0, 10);
}

export function todayDay(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

// Use the learner's calendar date. UTC here is just a day counter, independent of DST.
function trainingWeek(today: string) {
  const monday = new Date(today + 'T00:00:00Z');
  monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay() + 6) % 7);
  const thursday = new Date(monday);
  thursday.setUTCDate(thursday.getUTCDate() + 3);
  const year = thursday.getUTCFullYear();
  const days = (thursday.getTime() - Date.UTC(year, 0, 1)) / 86400000;
  return { year, number: Math.floor(days / 7) + 1, index: Math.floor(monday.getTime() / 604800000) };
}

// Match only known course IDs, including the manual gap IDs written in v51.
export function reviewTarget(id: string) {
  if (id === 'revb-tradeoff') return { kind: 'design' as const };
  if (id === 'board-blocker') return { kind: 'board' as const };
  if (id === 'product-board') return { kind: 'product' as const };
  if (id === 'scope-failed') return { kind: 'scope' as const };
  if (id === 'review-blocked') return { kind: 'review' as const };
  if (id.startsWith('quiz-')) {
    const quiz = QUIZ_QUESTIONS.find(q => 'quiz-' + q.id === id);
    if (quiz) return { kind: 'quiz' as const, id: quiz.id };
  }
  if (id.startsWith('part-')) {
    for (const exp of PART_EXPERIMENTS) {
      const part = exp.parts.find(p => `part-${exp.id}-${p.ref}` === id);
      if (part) return { kind: 'part' as const, id: exp.id, ref: part.ref };
    }
  }
  const scene = WAVE_SCENES.findIndex(w => w.questions.some((q, i) =>
    id === `wave-${w.id}-${i}` || id === 'wave-gap-' + q.gapTag));
  if (scene >= 0) return { kind: 'wave' as const, index: scene };
  const round = DEFENSE_PROBES.findIndex((list, i) => id === 'def-math-' + i
    || list.some(g => id === 'def-' + g.id || id === 'def-gap-' + g.id));
  if (round >= 0) return { kind: 'defense' as const, index: round };
}

const cleanField = (s: string, maxLen: number) => s.replace(/[\r\n|]+/g, ' ').trim().slice(0, maxLen);

export function parseSrsQueue(raw: string[] = []): SrsEntry[] {
  const out: SrsEntry[] = [];
  for (const row of raw) {
    const parts = row.split('|');
    if (parts.length < 5) continue;
    const stage = Number(parts[1]);
    const misses = Number(parts[3]);
    if (!parts[0].trim() || !parts[1].trim() || !parts.slice(4).join('').trim() ||
        out.some(e => e.id === parts[0]) || !Number.isInteger(stage) || stage < 0 || stage >= SRS_INTERVALS.length) continue;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(parts[2])) continue;
    const date = new Date(parts[2] + 'T00:00:00Z');
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== parts[2]) continue;
    out.push({
      id: parts[0],
      stage,
      dueDate: parts[2],
      misses: Number.isSafeInteger(misses) && misses >= 0 ? misses : 0,
      label: parts.slice(4).join(' '),
    });
  }
  return out;
}

function encodeSrsEntry(e: SrsEntry): string {
  return [
    cleanField(e.id, 36),
    String(Math.max(0, Math.min(SRS_INTERVALS.length - 1, e.stage))),
    e.dueDate,
    String(Math.max(0, e.misses)),
    cleanField(e.label, 64),
  ].join('|');
}

export function enqueueSrsItem(raw: string[], id: string, label: string, today = todayDay(), missed = true): string[] {
  const safeId = cleanField(id, 36);
  const safeLabel = cleanField(label, 64);
  if (!safeId || !safeLabel) return raw;
  const list = parseSrsQueue(raw);
  const idx = list.findIndex(item => item.id === safeId);
  if (idx >= 0) {
    if (!missed) return raw;
    const prev = list[idx];
    list[idx] = {
      ...prev,
      stage: 0,
      dueDate: addDays(today, SRS_INTERVALS[0]),
      misses: prev.misses + 1,
      label: safeLabel,
    };
  } else {
    list.push({
      id: safeId,
      stage: 0,
      dueDate: addDays(today, SRS_INTERVALS[0]),
      misses: missed ? 1 : 0,
      label: safeLabel,
    });
  }
  // Keep newest / highest priority up to 35 items to respect storage.ts <= 40 array limit
  return list.slice(-35).map(encodeSrsEntry);
}

export function reviewSrsItem(raw: string[], id: string, remembered: boolean, today = todayDay()): string[] {
  const list = parseSrsQueue(raw);
  const idx = list.findIndex(item => item.id === id);
  if (idx < 0) return raw;
  const cur = list[idx];
  if (cur.dueDate > today) return raw;
  const nextStage = remembered ? Math.min(SRS_INTERVALS.length - 1, cur.stage + 1) : 0;
  list[idx] = {
    ...cur,
    stage: nextStage,
    dueDate: addDays(today, SRS_INTERVALS[nextStage]),
    misses: remembered ? cur.misses : cur.misses + 1,
  };
  return list.map(encodeSrsEntry);
}

export function removeSrsItem(raw: string[], id: string): string[] {
  return parseSrsQueue(raw)
    .filter(item => item.id !== id)
    .map(encodeSrsEntry);
}

function pct(done: number, total: number): number {
  if (total <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((done / total) * 100)));
}

export function computeMasteryProfile(progress: UserProgress, today = todayDay()) {
  const labResp = progress.labResponses ?? {};
  const labStatus = progress.projectStepStatus?.[LAB_GROUP] ?? {};
  const getStudio = (k: string) => labResp[studioKey(k)] ?? [];

  const completedLessons = new Set(progress.completedLessons);
  const masteredCircuits = new Set(progress.masteredCircuits ?? []);
  const masteredSeniors = new Set(progress.masteredSeniorTopics ?? []);

  // Parts mastery
  const partItems = PART_EXPERIMENTS.flatMap(exp => {
    const done = masteredParts(exp.id, labResp[masteryKey(exp.id)] ?? []);
    return exp.parts.map(p => ({
      expId: exp.id,
      expTitle: exp.title,
      ref: p.ref,
      role: p.role,
      done: done.includes(p.ref),
    }));
  });
  const masteredPartCount = partItems.filter(p => p.done).length;

  // Studio items
  const designA = assessDesign(getStudio('A'), 'A');
  const designB = assessDesign(getStudio('B'), 'B');
  const tradeoff = assessTradeoff(getStudio('tradeoff'));
  const waveRaw = getStudio('wave');
  const wave = waveSummary(waveRaw);
  const waveStates = WAVE_SCENES.map((_, idx) => waveState(waveRaw, idx));
  const passedScenes = new Set(waveStates.filter(w => w.passed).map(w => w.scene.id));
  const powerWaves = Number(passedScenes.has('pmos-miller')) + Number(passedScenes.has('buck-loop'));
  const boardRaw = getStudio('board');
  const boardRecord = evidenceStatus(boardRaw);
  const boardHistory = parseBoardHistory(getStudio('board-hist'));
  const metaRaw = getStudio('meta');
  const boardInput = metaRaw[0] ?? DEFAULT_BOARD;
  const spec = productSpec(boardInput, getStudio('B'), getStudio('tradeoff'));
  const product = productBoardState(getStudio('product'), spec);
  const scope = scopeStatus(getStudio('scope'), spec);
  const review = computeDesignReview({
    spec,
    designA: getStudio('A'),
    designB: getStudio('B'),
    tradeoff: getStudio('tradeoff'),
    productRaw: getStudio('product'),
    boardRaw,
    scopeRaw: getStudio('scope'),
    reviewRaw: reviewDraft(labResp, spec).answers,
  });
  const boardCheck = review.pillars.find(p=>p.id==='board');
  const mismatch = boardRecord.complete && boardCheck?.status === 'pending';
  const board = mismatch ? { ...boardRecord, verifiedPass:false, stageLabel:'板号或修订版不匹配', blockers:[boardCheck.detail] } : boardRecord;
  const selection = selectionState(getStudio('selection'));
  const faults = faultProgress(getStudio('afe-fault'));
  const delivery = deliveryState(getStudio('delivery'), {
    spec, baseline:designA.passed, baselineKey:baselineKey(getStudio('A')), selection:selection.passed && !review.overBudget, product:product.passed,
    verified:board.verifiedPass, fault:faults.passed===faults.total, measured:scope.passed,
    review:review.verdict==='approved_pvt', boardDate:boardRaw[9]??'',
    measureDate:scopeHistory(getStudio('scope')).declared[0]?.date??'', reviewDate:review.submittedAt,
  });
  const incidents = incidentStatus(getStudio('incident'), true);
  const coldCase = parseColdCase(getStudio('cold-case'));
  const retest = evaluateRetestDrills(getStudio('retest'), today);
  const defenseId = designB.passed ? 'defense' : 'demo';
  const defRounds = defenseLabels.map((_, idx) => defenseRound(getStudio('B'), getStudio(defenseId), idx));
  const defProbes = defRounds.map((round, idx) => defenseProbesState(getStudio('probe'), idx, round));
  const passedRounds = defRounds.map((r, idx) => tradeoff.passed && r.actual && r.passed && defProbes[idx].passed);
  const strictDefPassed = passedRounds.filter(Boolean).length;
  const defGaps = defProbes.flatMap(p => p.missedGaps);

  // 8-Dimension General Hardware R&D Competency Radar
  const s0Lessons = LESSONS.filter(l => l.stageId === 'stage-0');
  const analogCircuits = CIRCUIT_BLOCKS.filter(c => c.category === '模拟与运放' || c.category === '开关与驱动');
  const powerCircuits = CIRCUIT_BLOCKS.filter(c => c.category === '电源与保护');
  const embCircuits = CIRCUIT_BLOCKS.filter(c => c.category === 'MCU核心' || c.category === '总线与接口');
  const cadenceLessons = LESSONS.filter(l => ['stage-1', 'stage-2', 'stage-3'].includes(l.stageId));
  const hsLessons = LESSONS.filter(l => l.stageId === 'stage-4');
  const emcTopics = SENIOR_TOPICS.filter(t => ['sr-emc-debug-sop', 'sr-ems-surge-esd', 'sr-wcca-reliability'].includes(t.id));
  const l3Checks = PROJECTS.find(p => p.level === 3)?.checklist ?? [];
  const l3Done = l3Checks.filter(c => progress.projectChecks['proj-l3']?.includes(c.id)).length;

  const passedFaults = PROJECT_FAULT_CASES.filter(c => verifiedFault(c.id, progress.faultTraining?.[c.id])).length;
  const passedDiff = DIFFERENTIAL.filter(d => comparePassed(d, labResp[d.id] ?? [])).length;
  const passedExams = DESIGN_EXAMS.filter(e => designRetryPassed(e.id, labResp[retryKey(e.id)] ?? [])).length;
  const cadenceLabIds = ['isolation', 'footprint', 'eco'];
  const cadenceLabDone = cadenceLabIds.filter(id => labStatus[id] === 'guided').length;

  const axisTag = (readingPct: number, verifiedPct: number) =>
    verifiedPct >= 75
      ? `已实证 ${verifiedPct}%`
      : verifiedPct > 0
        ? `部分实证 ${verifiedPct}%`
        : readingPct > 0
          ? '仅阅读 · 0 实证'
          : '未开始';

  const s0Done = s0Lessons.filter(l => completedLessons.has(l.id)).length;
  const analogReadDone = analogCircuits.filter(c => masteredCircuits.has(c.id)).length;
  const analogReadPct = pct(s0Done + analogReadDone, s0Lessons.length + analogCircuits.length);
  const analogVerPct = pct(masteredPartCount * 2 + (passedScenes.has('afe-step') ? 2 : 0), partItems.length * 2 + 2);

  const powerReadDone = powerCircuits.filter(c => masteredCircuits.has(c.id)).length;
  const powerReadPct = pct(powerReadDone, powerCircuits.length);
  const powerVerPct = pct(
    (labStatus['budget'] === 'guided' ? 2 : 0) + powerWaves * 1.5 + (passedRounds[1] ? 2 : 0),
    7
  );

  const embReadDone = embCircuits.filter(c => masteredCircuits.has(c.id)).length;
  const embReadPct = pct(embReadDone, embCircuits.length);
  const embVerPct = pct(
    (labStatus['fpga'] === 'guided' ? 2 : 0) +
      (labStatus['fault-eco'] === 'guided' ? 2 : 0) +
      (incidents.busPassed ? 3 : 0),
    7
  );

  const hsReadDone =
    hsLessons.filter(l => completedLessons.has(l.id)).length +
    Number(masteredSeniors.has('sr-highspeed-ddr-serdes')) +
    Number(masteredSeniors.has('sr-pdn-thermal')) +
    Math.min(3, Math.floor((l3Done / Math.max(1, l3Checks.length)) * 3));
  const hsReadPct = pct(hsReadDone, hsLessons.length + 5);
  // Self-checked Level 3 boxes are tracked as checklist/reading coverage only, NEVER as verified SI/PI evidence.
  const hsVerPct = passedScenes.has('txline-term') ? 100 : 0;

  const cadReadDone = cadenceLessons.filter(l => completedLessons.has(l.id)).length;
  const cadReadPct = pct(cadReadDone, cadenceLessons.length);
  const cadVerPct = pct(
    cadenceLabDone * 3 +
      (product.passed ? 3 : 0) +
      (board.complete && !mismatch ? 3 : 0) +
      (board.verifiedPass ? 4 : 0),
    19
  );

  const emcReadDone = emcTopics.filter(t => masteredSeniors.has(t.id)).length;
  const emcReadPct = pct(emcReadDone, emcTopics.length);
  const emcVerScore = (passedRounds[2] ? 4 : 0) + (passedRounds[3] ? 5 : 0) + (board.verifiedPass ? 5 : 0);
  const emcVerPct = pct(emcVerScore, 14);

  const debugScore = pct(
    wave.passed * 2 +
      passedFaults * 2 +
      passedDiff * 2 +
      (incidents.complete ? 6 : 0) +
      (coldCase.anySimulatedPassed ? 3 : 0) +
      (scope.passed ? 3 : 0) +
      faults.passed,
    WAVE_SCENES.length * 2 + PROJECT_FAULT_CASES.length * 2 + DIFFERENTIAL.length * 2 + 12 + faults.total
  );

  const reviewScore = pct(
    (designA.passed ? 2 : 0) +
      (tradeoff.passed ? 3 : 0) +
      (designB.passed ? 3 : 0) +
      strictDefPassed * 2 +
      passedExams * 2 +
      (board.verifiedPass ? 3 : 0) +
      (review.verdict === 'approved_pvt' ? 3 : review.formPassed ? 1 : 0),
    2 + 3 + 3 + 8 + DESIGN_EXAMS.length * 2 + 6
  );

  const radar: RadarAxis[] = [
    {
      id: 'analog',
      label: '模拟与器件底层',
      score: pct(
        masteredPartCount * 2 + s0Done + analogReadDone + (passedScenes.has('afe-step') ? 2 : 0),
        partItems.length * 2 + s0Lessons.length + analogCircuits.length + 2
      ),
      readingPct: analogReadPct,
      verifiedPct: analogVerPct,
      evidenceTag: axisTag(analogReadPct, analogVerPct),
      detail: `器件吃透 ${masteredPartCount}/${partItems.length} · 阶段0 ${s0Done}/${s0Lessons.length} · W1 ${passedScenes.has('afe-step') ? '通过' : '待练'}`,
    },
    {
      id: 'power',
      label: '电源与保护设计',
      score: pct(
        powerReadDone +
          (labStatus['budget'] === 'guided' ? 2 : 0) +
          powerWaves * 1.5 +
          (passedRounds[1] ? 2 : 0),
        powerCircuits.length + 7
      ),
      readingPct: powerReadPct,
      verifiedPct: powerVerPct,
      evidenceTag: axisTag(powerReadPct, powerVerPct),
      detail: `电源电路 ${powerReadDone}/${powerCircuits.length} · PMOS/Buck 波形 ${powerWaves}/2`,
    },
    {
      id: 'embedded',
      label: '嵌入式与接口',
      score: pct(
        embReadDone +
          (labStatus['fpga'] === 'guided' ? 2 : 0) +
          (labStatus['fault-eco'] === 'guided' ? 2 : 0) +
          (incidents.busPassed ? 3 : 0),
        embCircuits.length + 7
      ),
      readingPct: embReadPct,
      verifiedPct: embVerPct,
      evidenceTag: axisTag(embReadPct, embVerPct),
      detail: `MCU/总线电路 ${embReadDone}/${embCircuits.length} · 总线与启动排障`,
    },
    {
      id: 'highspeed',
      label: '高速与 SI/PI',
      score: pct(
        hsLessons.filter(l => completedLessons.has(l.id)).length * 2 +
          (masteredSeniors.has('sr-highspeed-ddr-serdes') ? 3 : 0) +
          (masteredSeniors.has('sr-pdn-thermal') ? 3 : 0) +
          (passedScenes.has('txline-term') ? 3 : 0) +
          Math.min(3, Math.floor((l3Done / Math.max(1, l3Checks.length)) * 3)),
        hsLessons.length * 2 + 12
      ),
      readingPct: hsReadPct,
      verifiedPct: hsVerPct,
      evidenceTag: axisTag(hsReadPct, hsVerPct),
      detail: `高速课 ${hsLessons.filter(l => completedLessons.has(l.id)).length}/${hsLessons.length} · Level 3 自查清单 ${l3Done}/${l3Checks.length}（不计实证） · W4 ${passedScenes.has('txline-term') ? '通过' : '待练'}`,
    },
    {
      id: 'cadence',
      label: 'Cadence 工程设计',
      score: pct(
        cadReadDone +
          cadenceLabDone * 3 +
          (product.passed ? 3 : 0) +
          (board.complete && !mismatch ? 3 : 0) +
          (board.verifiedPass ? 4 : 0),
        cadenceLessons.length + 19
      ),
      readingPct: cadReadPct,
      verifiedPct: cadVerPct,
      evidenceTag: axisTag(cadReadPct, cadVerPct),
      detail: `建库/审图/ECO ${cadenceLabDone}/3 · 整板 ${product.score}/5 · 板卡验收 ${board.stageLabel}`,
    },
    {
      id: 'emc',
      label: 'EMC 与可靠性',
      // Rebalanced (v57): passive reading topics carry max 3/17 (18%), never inflating to 53% without verified reliability proofs.
      score: pct(emcReadDone + emcVerScore, emcTopics.length + 14),
      readingPct: emcReadPct,
      verifiedPct: emcVerPct,
      evidenceTag: axisTag(emcReadPct, emcVerPct),
      detail: `专题已读 ${emcReadDone}/${emcTopics.length}（仅阅读输入） · 可靠性追问 ${(passedRounds[2] ? 1 : 0) + (passedRounds[3] ? 1 : 0)}/2 · 板卡复验 ${board.verifiedPass ? '通过' : '待实证'}`,
    },
    {
      id: 'debug',
      label: '波形调试与排障',
      score: debugScore,
      readingPct: 0,
      verifiedPct: debugScore,
      evidenceTag: axisTag(0, debugScore),
      detail: `波形 ${wave.passed}/${WAVE_SCENES.length} · 低温综合排障 ${coldCase.passedVariants.length}/2 · 盲测 ${faults.passed}/${faults.total} · 示波器实测 ${scope.passed ? '通过' : '待闭环'}`,
    },
    {
      id: 'review',
      label: '研发评审与量产',
      score: reviewScore,
      readingPct: 0,
      verifiedPct: reviewScore,
      evidenceTag: axisTag(0, reviewScore),
      detail: `评审 ${review.verdictMeta.label.split(' · ')[0]} · 严格答辩 ${strictDefPassed}/4 · 闭卷 ${passedExams}/${DESIGN_EXAMS.length}`,
    },
  ];

  // Five-Tier Evidence Ladder (v57): strictly separates passive reading from calculation, debugging, real-board measurement, and formal review.
  const layerStatus = (count: number, total: number): EvidenceLayer['status'] =>
    count <= 0 ? '未启动' : count >= total ? '已达标' : '进行中';

  const readCount = completedLessons.size + masteredCircuits.size + masteredSeniors.size;
  const readTotal = LESSONS.length + CIRCUIT_BLOCKS.length + SENIOR_TOPICS.length;

  const calcCount =
    (masteredPartCount >= partItems.length ? 1 : 0) +
    (wave.passed === WAVE_SCENES.length ? 1 : 0) +
    (designA.passed ? 1 : 0) +
    (tradeoff.passed && designB.passed ? 1 : 0) +
    (selection.passed ? 1 : 0) +
    retest.passedSets;
  const calcTotal = 7;

  const debugCount =
    (incidents.complete ? 1 : 0) +
    (coldCase.anySimulatedPassed ? 1 : 0) +
    (faults.passed === faults.total ? 1 : 0) +
    (passedFaults > 0 ? 1 : 0);
  const debugTotal = 4;

  // Real-board measurement layer: requires BOTH matching-revision oscilloscope CSV AND Cadence board verification!
  // Simulation-only cold-start training NEVER credits this layer, and having only 1 of 2 does NOT promote top level to L4.
  const measuredCount = (scope.passed ? 1 : 0) + (board.verifiedPass ? 1 : 0);
  const measuredTotal = 2;
  const l4Qualified = scope.passed && board.verifiedPass;

  const reviewedCount =
    (review.verdict === 'approved_pvt' ? 1 : 0) +
    (strictDefPassed === 4 ? 1 : 0) +
    (delivery.complete ? 1 : 0);
  const reviewedTotal = 3;

  const evidenceLayers: EvidenceLayer[] = [
    {
      id: 'read',
      tier: 'L1 · 已阅读',
      title: '知识输入（课时 / 50 图 / 专题）',
      count: readCount,
      total: readTotal,
      pct: pct(readCount, readTotal),
      status: layerStatus(readCount, readTotal),
      summary: `课时 ${completedLessons.size}/${LESSONS.length} · 基础图 ${masteredCircuits.size}/${CIRCUIT_BLOCKS.length} · 专题 ${masteredSeniors.size}/${SENIOR_TOPICS.length}`,
      note: '仅记录阅读与自查清单覆盖，绝不单独推高实证能力等级。',
    },
    {
      id: 'calc',
      tier: 'L2 · 能独立算',
      title: '定量核算与隔周换参复测',
      count: calcCount,
      total: calcTotal,
      pct: pct(calcCount, calcTotal),
      status: layerStatus(calcCount, calcTotal),
      summary: `波形 ${wave.passed}/${WAVE_SCENES.length} · Rev A/B ${Number(designA.passed) + Number(tradeoff.passed && designB.passed)}/2 · 换参练习 ${retest.passedSets}/2 组（${
        retest.spacedMastered
          ? `隔周综合达标·间隔 ${retest.dayGap} 天`
          : retest.strictBothPassed
            ? `已通过数值与判断·间隔 ${retest.dayGap ?? 0} 天（须满 7 天开空白卷重测）`
            : retest.bothPassed
              ? '仅数值通过·工程判断未全过'
              : '待完成'
      }）`,
      note: '允许随时练习两套参数，但只有数值与工程判断双通过且间隔 ≥7 天独立重测才计为「隔周综合达标」。',
    },
    {
      id: 'debug',
      tier: 'L3 · 能排故',
      title: '盲测证伪与多轮故障隔离',
      count: debugCount,
      total: debugTotal,
      pct: pct(debugCount, debugTotal),
      status: layerStatus(debugCount, debugTotal),
      summary: `低温综合排障 ${coldCase.passedVariants.length}/2 变体 · 专项排障 ${incidents.complete ? '通过' : '待完成'} · 盲测 ${faults.passed}/${faults.total}`,
      note: '模拟排障通过仅计入本层，证明能用数据排除竞争假设。',
    },
    {
      id: 'measured',
      tier: 'L4 · 已实测',
      title: '真板示波器与同版板卡验证',
      count: measuredCount,
      total: measuredTotal,
      pct: pct(measuredCount, measuredTotal),
      status: layerStatus(measuredCount, measuredTotal),
      summary: `示波器 CSV ${scope.passed ? '已通过' : '待实测'} · 同版板卡复验 ${board.verifiedPass ? '已通过' : '待完成'} · 低温箱实板：待完成`,
      note: '必须同版示波器 CSV 与同版工程复验同时通过（2/2）才晋级 L4；改值后旧证据自动失效，纯仿真不计入。',
    },
    {
      id: 'reviewed',
      tier: 'L5 · 有复核记录',
      title: '综合评审、严格答辩与项目归档',
      count: reviewedCount,
      total: reviewedTotal,
      pct: pct(reviewedCount, reviewedTotal),
      status: layerStatus(reviewedCount, reviewedTotal),
      summary: `设计评审 ${review.verdict === 'approved_pvt' ? '放行' : '未放行'} · 严格答辩 ${strictDefPassed}/4 · 整板交付 ${delivery.count}/6`,
      note: '形成可追溯的改版证据链、风险边界与回退条件。',
    },
  ];

  const evidenceLevelLabel =
    l4Qualified && reviewedCount === reviewedTotal
      ? 'L5 · 有完整复核记录'
      : l4Qualified
        ? 'L4 · 已建立实板实测证据'
        : debugCount > 0
          ? 'L3 · 已验证排故证伪（实板待齐）'
          : calcCount > 0
            ? 'L2 · 已验证独立计算（排故/实板待补）'
            : readCount > 0
              ? 'L1 · 仅阅读输入（尚未建立实证）'
              : 'L0 · 尚未建立能力证据';

  // Weak Parts & Knowledge Gaps Ranking
  const weakItems: WeakItem[] = [];
  if (board.complete && !board.verifiedPass) {
    weakItems.push({
      id: 'board-blocker',
      kind: 'board',
      title: '板卡复验条件尚未满足',
      reason: board.blockers.join('；'),
      priority: 100,
    });
  }
  if (scope.measured && !scope.passed) {
    weakItems.push({
      id: 'scope-failed',
      kind: 'gap',
      title: 'TP_SENSE 示波器实测波形超差',
      reason: scope.summary,
      priority: 98,
    });
  }
  if ((review.submitted || review.riskBlocked || review.overBudget) && review.verdict === 'blocked') {
    weakItems.push({
      id: 'review-blocked',
      kind: 'board',
      title: '设计评审放行受阻',
      reason: review.hardBlockers.join('；'),
      priority: 97,
    });
  }
  for (const g of defGaps) {
    weakItems.push({
      id: 'def-' + g.id,
      kind: 'gap',
      title: `技术答辩漏洞 · ${g.tag}`,
      reason: g.hint,
      priority: 95,
    });
  }
  for (const state of waveStates) {
    if (!state.submitted) continue;
    state.scene.questions.forEach((q, idx) => {
      if (idx === 0 ? state.ok0 : state.ok1) return;
      weakItems.push({
        id: `wave-${state.scene.id}-${idx}`,
        kind: 'gap',
        title: `${state.scene.code} 第 ${idx + 1} 题 · ${q.gapTag}`,
        reason: q.prompt,
        priority: 90,
      });
    });
  }
  if (tradeoff.submitted && !tradeoff.passed) {
    weakItems.push({
      id: 'revb-tradeoff',
      kind: 'gap',
      title: 'Rev B 不可行性数学证明待完成',
      reason: '先从 15 V、180 µA 和 1% 负偏差求总阻下限，再用分压比算源阻并与 12 kΩ 比较。',
      priority: 82,
    });
  }
  for (const qId of progress.quizHistory.wrongQuestionIds.slice(0, 6)) {
    const q = QUIZ_QUESTIONS.find(item => item.id === qId);
    if (!q) continue;
    weakItems.push({
      id: 'quiz-' + q.id,
      kind: 'quiz',
      title: `错题薄弱点 · ${q.tag}`,
      reason: q.question.slice(0, 52) + (q.question.length > 52 ? '…' : ''),
      priority: 80,
    });
  }
  for (const p of partItems.filter(x => !x.done).slice(0, 8)) {
    weakItems.push({
      id: `part-${p.expId}-${p.ref}`,
      kind: 'part',
      title: `待吃透器件 · ${p.ref}（${p.expTitle.split(' · ')[0]}）`,
      reason: p.role,
      priority: 65,
    });
  }
  weakItems.sort((a, b) => b.priority - a.priority);

  // Error Root-Cause Attribution
  const wrongQs = progress.quizHistory.wrongQuestionIds
    .map(id => QUIZ_QUESTIONS.find(q => q.id === id))
    .filter((q): q is NonNullable<typeof q> => Boolean(q));
  const faultRetries = Object.values(progress.faultTraining ?? {}).reduce(
    (sum, fc) => sum + Math.max(0, fc.attempts - (fc.passed ? 1 : 0)),
    0
  );

  const errorPatterns: ErrorPatternStat[] = [
    {
      category: '回路电流路径与高温漏电边界',
      count:
        defGaps.filter(g => /漏电|MOSFET|过压|可行性/.test(g.tag)).length +
        wave.gaps.filter(g => /MOSFET|漏电|RC/.test(g)).length +
        wrongQs.filter(q => /MOS|分压|漏电|上拉|LDO/i.test(q.tag + q.question)).length,
      advice: '画原理图先画闭合直流/泄放回路，再用角点 Max 漏电乘 R_TH,max 复核。',
    },
    {
      category: '动态瞬态波形与示波器证伪',
      count:
        defGaps.filter(g => /波形|环路|示波器/.test(g.tag)).length +
        wave.gaps.filter(g => /波形|环路|反射/.test(g)).length +
        wrongQs.filter(q => /瞬态|波形|反射|阻抗|建立|时序/i.test(q.tag + q.question)).length,
      advice: '把直流稳态与阶跃瞬态分开推：先算 τ/米勒平台/Γ_S，再用对照试验剥离干扰因素。',
    },
    {
      category: '器件降额、WCCA 与量产可靠性',
      count:
        defGaps.filter(g => /WCCA|降额|成本|EMC|试产/.test(g.tag)).length +
        wrongQs.filter(q => /降额|WCCA|EMC|ESD|容差/i.test(q.tag + q.question)).length,
      advice: '严禁拿常温 Typ 充当最坏边界：同时核对 MLCC 直流偏压、热阻与最坏公差叠加方向。',
    },
    {
      category: 'Cadence 规范、网表与 DRC 闭环',
      count:
        (board.complete && !board.verifiedPass ? board.blockers.length : 0) +
        wrongQs.filter(q => /OrCAD|Allegro|DRC|封装|网表|隔离/i.test(q.tag + q.question)).length,
      advice: '任何严重网表违规或非零 DRC 均不允许签核通过，须修改图纸后导出对比复验。',
    },
    {
      category: '排故取证不足或跳步猜根因',
      count: faultRetries,
      advice: '严格按“先测分界点 → 排除替代假设 → 复测验真”执行，不凭单点现象下结论。',
    },
  ].sort((a, b) => b.count - a.count);

  // Spaced Repetition Queue (1/3/7/15/30 days)
  const srsEntries = parseSrsQueue(getStudio('srs')).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const dueSrs = srsEntries.filter(item => item.dueDate <= today);

  // Weekly Comprehensive Design Exam (deterministic by week number)
  const { year, number, index: weekNum } = trainingWeek(today);
  const weeklyPart = partItems[Math.abs(weekNum) % partItems.length];
  const sceneIdx = Math.abs(weekNum) % WAVE_SCENES.length;
  const weeklyWave = WAVE_SCENES[sceneIdx];
  const weeklyDefIdx = Math.abs(weekNum) % defenseLabels.length;
  const weeklyExam = {
    weekTag: `${year} 年第 ${number} 周综合抽考`,
    tasks: [
      {
        title: `器件底层拆解 · ${weeklyPart.ref}（${weeklyPart.expTitle.split(' · ')[0]}）`,
        done: weeklyPart.done,
        actionKind: 'part' as const,
        labId: weeklyPart.expId,
        partRef: weeklyPart.ref,
      },
      {
        title: `动态波形推导 · ${weeklyWave.code} ${weeklyWave.title.split('：')[0]}`,
        done: waveStates[sceneIdx].passed,
        sceneIdx,
        actionKind: 'wave' as const,
      },
      {
        title: `技术追问答辩 · ${defenseLabels[weeklyDefIdx]}`,
        done: passedRounds[weeklyDefIdx],
        actionKind: 'defense' as const,
        roundIdx: weeklyDefIdx,
      },
      {
        title: 'Rev B 不可行性证明与板卡复验闭环',
        done: spec.ready && !review.overBudget && board.verifiedPass,
        needsDesign: !spec.ready || review.overBudget,
        actionKind: 'board' as const,
      },
    ],
  };

  // Portfolio artifacts
  const portfolio = [
    {
      name: '模拟采集前端 Rev A（12 V 基线方案）',
      status: designA.passed ? '已通过客观核算' : designA.submitted ? '待修订' : '未完成',
      done: designA.passed,
      rev: 'A' as const,
      tab: 'design' as const,
    },
    {
      name: '模拟采集前端 Rev B（15 V 不可行性证明 + 多方案改版）',
      status: tradeoff.passed && designB.passed ? '证明与客观项双通过' : tradeoff.passed ? '已证明，待交 Rev B 计算' : '待完成证明与设计',
      done: tradeoff.passed && designB.passed,
      rev: 'B' as const,
      tab: 'design' as const,
    },
    {
      name: '四场景电路推导与动态波形记录',
      status: `${wave.passed} / ${WAVE_SCENES.length} 组通过`,
      done: wave.passed === WAVE_SCENES.length,
      tab: 'wave' as const,
    },
    {
      name: '四层控制板 0–15 V 模拟采集实战交付',
      status: product.passed ? 'BOM/四层回流/测点 5/5 通过' : `当前进度 ${product.score}/5`,
      done: product.passed,
      tab: 'product' as const,
    },
    {
      name: 'TP_SENSE 示波器 CSV 实测与复测档案',
      status: scope.summary,
      done: scope.passed,
      tab: 'scope' as const,
    },
    {
      name: 'Cadence 整板工程验收与改版对比档案',
      status: `${board.stageLabel}（留存 ${boardHistory.length} 版对比记录）`,
      done: board.verifiedPass,
      tab: 'board' as const,
    },
    {
      name: '高级工程师综合设计评审纪要（Rev A → Rev B）',
      status: review.verdictMeta.label,
      done: review.verdict === 'approved_pvt',
      tab: 'review' as const,
    },
    { name: '主料与替代料手册核算', status: selection.count + '/2 项通过', done: selection.passed, tab: 'selection' as const },
    { name: '同症状故障盲测', status: faults.passed + '/' + faults.total + ' 块模拟板', done: faults.passed===faults.total, tab:'product' as const },
    { name: '工业控制板独立交付', status: delivery.count + '/6 阶段归档', done: delivery.complete, tab:'delivery' as const },
    {
      name: '现场硬件排障与复测闭环',
      status: incidents.summary,
      done: incidents.complete,
      tab: 'incident' as const,
    },
    {
      name: '低温换料启动重启综合排障（COLD-2026）',
      status: coldCase.summary,
      done: coldCase.anySimulatedPassed,
      tab: 'incident' as const,
    },
    {
      name: '四轮严格技术追问答辩档案',
      status: `严格全过 ${strictDefPassed} / 4 轮`,
      done: strictDefPassed === 4,
      tab: 'defense' as const,
    },
  ];

  const overallReadiness = Math.round(radar.reduce((s, r) => s + r.score, 0) / radar.length);
  const verifiedReadiness = Math.round(radar.reduce((s, r) => s + r.verifiedPct, 0) / radar.length);

  return {
    radar,
    evidenceLayers,
    evidenceLevelLabel,
    coldCase,
    retest,
    selection, faults, delivery, board,
    defense: { defenseId, rounds: defRounds, probeStates: defProbes, passedRounds },
    nextWave: Math.max(0, waveStates.findIndex(s => !s.passed)),
    overallReadiness,
    verifiedReadiness,
    weakItems,
    errorPatterns,
    srsEntries,
    dueSrs,
    weeklyExam,
    portfolio,
    counts: {
      masteredPartCount,
      totalParts: partItems.length,
      labsPassed: LABS.filter(l => labStatus[l.id] === 'guided').length,
      totalLabs: LABS.length,
      strictDefPassed,
      wavePassed: wave.passed,
    },
  };
}
