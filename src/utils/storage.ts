import type {
  CircuitBlockId,
  CompositeCircuitId,
  FaultCaseProgress,
  NavSection,
  SeniorTopicId,
  StepProgressStatus,
  UserProgress,
} from '../types';

import { PROJECT_FAULT_CASES, evaluateFaultDiagnosis, isEvidenceProbesMeasured } from '../data/projectFaultCases';
import { LAB_GROUP, LABS, LAB_ADDITIONS } from '../data/engineeringLabs';

export const STORAGE_KEY = 'cadence-hw-academy:progress:v1';
export const RESUME_STORAGE_KEY = 'cadence-hw-academy:resume:v1';
export const ROLLBACK_STORAGE_KEY = 'cadence-hw-academy:rollback:v1';
export const SIDEBAR_COLLAPSED_KEY = 'cadence-hw-academy:sidebar-collapsed:v1';

export type StoredProjectTab = 'arch' | 'schematic' | 'stackup' | 'layout' | 'checklist' | 'practice';

export interface LastVisitedState {
  section: NavSection;
  lessonId?: string;
  projectId?: string;
  projectTab?: StoredProjectTab;
  labId?: string;
  simulationId?: string;
  circuitBlockId?: CircuitBlockId;
  compositeId?: CompositeCircuitId;
  seniorTopicId?: SeniorTopicId;
  scrollY?: number;
  updatedAt: string;
}

export interface ProgressDiffSummary {
  lessonsBefore: number;
  lessonsAfter: number;
  notesBefore: number;
  notesAfter: number;
  notesOverwritten: number;
  checksBefore: number;
  checksAfter: number;
  quizBefore: number;
  quizAfter: number;
  wrongBefore: number;
  wrongAfter: number;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export type BackupParseResult =
  | { ok: true; data: UserProgress }
  | { ok: false; error: string };

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

function isSafeRecordKey(key: string): boolean {
  return key !== '__proto__' && key !== 'constructor' && key !== 'prototype';
}

function parseUniqueStringArray(value: unknown): string[] | null {
  if (!Array.isArray(value)) {
    return null;
  }
  for (const item of value) {
    if (typeof item !== 'string') {
      return null;
    }
  }
  return Array.from(new Set(value as string[]));
}

function resolveStorage(storage?: StorageLike | null): StorageLike | null {
  if (storage !== undefined) {
    return storage;
  }
  try {
    const candidate = (globalThis as { localStorage?: unknown }).localStorage;
    if (
      candidate &&
      typeof (candidate as StorageLike).getItem === 'function' &&
      typeof (candidate as StorageLike).setItem === 'function'
    ) {
      return candidate as StorageLike;
    }
    return null;
  } catch {
    return null;
  }
}

export function createDefaultProgress(): UserProgress {
  return {
    version: 1,
    theme: 'dark',
    completedLessons: [],
    masteredCircuits: [],
    masteredComposites: [],
    masteredSeniorTopics: [],
    lessonNotes: {},
    projectChecks: {},
    quizHistory: {
      totalAnswered: 0,
      totalCorrect: 0,
      wrongQuestionIds: [],
    },
    updatedAt: new Date().toISOString(),
  };
}

export function parseProgressBackup(rawText: string): BackupParseResult {
  if (typeof rawText !== 'string' || rawText.trim().length === 0) {
    return { ok: false, error: '备份内容为空，无法解析为 JSON' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: '备份内容不是合法的 JSON 格式，请检查文件是否完整' };
  }

  if (!isPlainObject(parsed)) {
    return { ok: false, error: '备份数据结构无效：根节点必须是 JSON 对象' };
  }

  if (parsed.version !== 1) {
    return { ok: false, error: '不支持的备份版本：仅支持 version 为 1 的进度文件' };
  }

  if (parsed.theme !== 'dark' && parsed.theme !== 'light') {
    return { ok: false, error: '备份数据无效：theme（主题）必须为 dark 或 light' };
  }

  const completedLessons = parseUniqueStringArray(parsed.completedLessons);
  if (completedLessons === null) {
    return { ok: false, error: '备份数据无效：completedLessons（已完成课程）必须为字符串数组' };
  }

  let masteredCircuits: string[] | undefined;
  if (parsed.masteredCircuits !== undefined) {
    const parsedCircuits = parseUniqueStringArray(parsed.masteredCircuits);
    if (parsedCircuits === null) {
      return { ok: false, error: '备份数据无效：masteredCircuits（已掌握核心电路）必须为字符串数组' };
    }
    masteredCircuits = parsedCircuits;
  }

  let masteredComposites: string[] | undefined;
  if (parsed.masteredComposites !== undefined) {
    const parsedComposites = parseUniqueStringArray(parsed.masteredComposites);
    if (parsedComposites === null) {
      return { ok: false, error: '备份数据无效：masteredComposites（已吃透进阶整图）必须为字符串数组' };
    }
    masteredComposites = parsedComposites;
  }

  let masteredSeniorTopics: string[] | undefined;
  if (parsed.masteredSeniorTopics !== undefined) {
    const parsedSenior = parseUniqueStringArray(parsed.masteredSeniorTopics);
    if (parsedSenior === null) {
      return { ok: false, error: '备份数据无效：masteredSeniorTopics（已吃透高级专题）必须为字符串数组' };
    }
    masteredSeniorTopics = parsedSenior;
  }

  if (!isPlainObject(parsed.lessonNotes)) {
    return { ok: false, error: '备份数据无效：lessonNotes（课程笔记）必须为键值对象' };
  }
  const lessonNotes: Record<string, string> = {};
  for (const [lessonId, note] of Object.entries(parsed.lessonNotes)) {
    if (!isSafeRecordKey(lessonId)) {
      continue;
    }
    if (typeof note !== 'string') {
      return { ok: false, error: `备份数据无效：课程笔记 lessonNotes["${lessonId}"] 必须为字符串` };
    }
    lessonNotes[lessonId] = note;
  }

  if (!isPlainObject(parsed.projectChecks)) {
    return { ok: false, error: '备份数据无效：projectChecks（项目检查项）必须为键值对象' };
  }
  const projectChecks: Record<string, string[]> = {};
  for (const [projectId, checks] of Object.entries(parsed.projectChecks)) {
    if (!isSafeRecordKey(projectId)) {
      continue;
    }
    const uniqueChecks = parseUniqueStringArray(checks);
    if (uniqueChecks === null) {
      return {
        ok: false,
        error: `备份数据无效：项目检查项 projectChecks["${projectId}"] 必须为字符串数组`,
      };
    }
    projectChecks[projectId] = uniqueChecks;
  }

  let labResponses: Record<string, string[]> | undefined;
  if (parsed.labResponses !== undefined) {
    if (!isPlainObject(parsed.labResponses)) return { ok: false, error: '实训答案格式错误' };
    labResponses = {};
    for (const [id, values] of Object.entries(parsed.labResponses)) {
      if (!isSafeRecordKey(id)) continue;
      if (!Array.isArray(values) || values.length > 40 ||
          !values.every(v => typeof v === 'string' && v.length <= 400)) {
        return { ok: false, error: '实训答案必须是有效的短文本数组' };
      }
      labResponses[id] = [...values];
    }
  }

  let projectStepStatus: Record<string, Record<string, StepProgressStatus>> | undefined;
  if (parsed.projectStepStatus !== undefined) {
    if (!isPlainObject(parsed.projectStepStatus)) {
      return { ok: false, error: '备份数据无效：projectStepStatus（步骤状态）必须为键值对象' };
    }
    const validStatuses = new Set<StepProgressStatus>(['read', 'guided', 'solo']);
    projectStepStatus = {};
    for (const [projectId, stepMap] of Object.entries(parsed.projectStepStatus)) {
      if (!isSafeRecordKey(projectId)) continue;
      if (!isPlainObject(stepMap)) {
        return {
          ok: false,
          error: `备份数据无效：projectStepStatus["${projectId}"] 必须为对象`,
        };
      }
      const cleanSteps: Record<string, StepProgressStatus> = {};
      for (const [stepId, st] of Object.entries(stepMap)) {
        if (!isSafeRecordKey(stepId)) continue;
        if (typeof st !== 'string' || !validStatuses.has(st as StepProgressStatus)) {
          return {
            ok: false,
            error: `备份数据无效：projectStepStatus["${projectId}"]["${stepId}"] 必须为 read、guided 或 solo`,
          };
        }
        // v48 appends new questions to these labs. Keep the old answers
        // in their original slots, but ask the learner to finish the new ones.
        const extended = projectId === LAB_GROUP && LAB_ADDITIONS.has(stepId);
        const questions = extended ? LABS.find(lab => lab.id === stepId)?.checks : undefined;
        cleanSteps[stepId] = st === 'guided' && questions && (labResponses?.[stepId]?.length ?? 0) < questions.length
          ? 'read' : st as StepProgressStatus;
      }
      if (Object.keys(cleanSteps).length > 0) {
        projectStepStatus[projectId] = cleanSteps;
      }
    }
  }

  let faultTraining: Record<string, FaultCaseProgress> | undefined;
  if (parsed.faultTraining !== undefined) {
    if (!isPlainObject(parsed.faultTraining)) {
      return { ok: false, error: '备份数据无效：faultTraining（排故训练进度）必须为键值对象' };
    }
    faultTraining = {};
    for (const [caseId, entry] of Object.entries(parsed.faultTraining)) {
      if (!isSafeRecordKey(caseId)) continue;
      if (!isPlainObject(entry)) {
        return { ok: false, error: `备份数据无效：faultTraining["${caseId}"] 必须为对象` };
      }
      const revealedProbes = parseUniqueStringArray(entry.revealedProbes);
      if (revealedProbes === null) {
        return { ok: false, error: `备份数据无效：faultTraining["${caseId}"].revealedProbes 必须为字符串数组` };
      }
      if (!isPlainObject(entry.predictions)) {
        return { ok: false, error: `备份数据无效：faultTraining["${caseId}"].predictions 必须为对象` };
      }
      const predictions: Record<string, string> = {};
      for (const [probeId, predVal] of Object.entries(entry.predictions)) {
        if (!isSafeRecordKey(probeId)) continue;
        if (typeof predVal !== 'string' || predVal.length > 160) {
          return { ok: false, error: `备份数据无效：faultTraining["${caseId}"].predictions["${probeId}"] 格式错误` };
        }
        predictions[probeId] = predVal;
      }
      if (typeof entry.passed !== 'boolean') {
        return { ok: false, error: `备份数据无效：faultTraining["${caseId}"].passed 必须为布尔值` };
      }
      if (!isNonNegativeInteger(entry.attempts)) {
        return { ok: false, error: `备份数据无效：faultTraining["${caseId}"].attempts 必须为非负整数` };
      }
      let selectedRootCause: number | undefined;
      if (entry.selectedRootCause !== undefined) {
        if (!isNonNegativeInteger(entry.selectedRootCause)) {
          return { ok: false, error: `备份数据无效：faultTraining["${caseId}"].selectedRootCause 必须为非负整数` };
        }
        selectedRootCause = entry.selectedRootCause;
      }
      let selectedEvidence: string[] | undefined;
      if (entry.selectedEvidence !== undefined) {
        const parsedEv = parseUniqueStringArray(entry.selectedEvidence);
        if (parsedEv === null) {
          return { ok: false, error: `备份数据无效：faultTraining["${caseId}"].selectedEvidence 必须为字符串数组` };
        }
        selectedEvidence = parsedEv;
      }
      let selectedRepair: number | undefined;
      if (entry.selectedRepair !== undefined) {
        if (!isNonNegativeInteger(entry.selectedRepair)) {
          return { ok: false, error: `备份数据无效：faultTraining["${caseId}"].selectedRepair 必须为非负整数` };
        }
        selectedRepair = entry.selectedRepair;
      }
      let note: string | undefined;
      if (entry.note !== undefined) {
        if (typeof entry.note !== 'string') {
          return { ok: false, error: `备份数据无效：faultTraining["${caseId}"].note 必须为字符串` };
        }
        note = entry.note;
      }
      let entryUpdatedAt: string | undefined;
      if (entry.updatedAt !== undefined) {
        if (typeof entry.updatedAt !== 'string' || Number.isNaN(Date.parse(entry.updatedAt))) {
          return { ok: false, error: `备份数据无效：faultTraining["${caseId}"].updatedAt 时间格式无效` };
        }
        entryUpdatedAt = entry.updatedAt;
      }
      // Re-evaluate legacy v46/v47 passes before removing unsupported selections.
      // Dropping an unsafe choice must never convert an old failure into a pass.
      const fc = PROJECT_FAULT_CASES.find(c => c.id === caseId);
      const visible = new Set(revealedProbes);
      const validPass = entry.passed && (!fc || evaluateFaultDiagnosis(fc, {
        revealedProbes, selectedRootCause, selectedEvidence, selectedRepair,
      }).passed);
      if (fc && selectedEvidence) {
        selectedEvidence = selectedEvidence.filter(id => {
          const option = fc.evidenceItems.find(e => e.id === id);
          return !!option && isEvidenceProbesMeasured(option, visible);
        });
      }
      const verification = entry.verification;
      if (verification !== undefined && (!Array.isArray(verification) || verification.length !== 4 ||
          !verification.every(v => typeof v === 'string' && v.length <= 24) ||
          !/^[0-3]$/.test(verification[0]) || !['yes', 'no', ''].includes(verification[2]) ||
          !['', 'checked'].includes(verification[3]))) {
        return { ok: false, error: '排故复验记录格式错误' };
      }
      faultTraining[caseId] = {
        ...(validPass && verification ? { verification } : {}),
        revealedProbes,
        predictions,
        ...(selectedRootCause !== undefined ? { selectedRootCause } : {}),
        ...(selectedEvidence !== undefined ? { selectedEvidence } : {}),
        ...(selectedRepair !== undefined ? { selectedRepair } : {}),
        passed: validPass,
        attempts: entry.attempts,
        ...(note !== undefined ? { note } : {}),
        ...(entryUpdatedAt !== undefined ? { updatedAt: entryUpdatedAt } : {}),
      };
    }
  }

  if (!isPlainObject(parsed.quizHistory)) {
    return { ok: false, error: '备份数据无效：quizHistory（测验记录）必须为对象' };
  }
  const { totalAnswered, totalCorrect, wrongQuestionIds } = parsed.quizHistory;
  if (!isNonNegativeInteger(totalAnswered)) {
    return { ok: false, error: '备份数据无效：quizHistory.totalAnswered 必须为非负整数' };
  }
  if (!isNonNegativeInteger(totalCorrect)) {
    return { ok: false, error: '备份数据无效：quizHistory.totalCorrect 必须为非负整数' };
  }
  if (totalCorrect > totalAnswered) {
    return { ok: false, error: '备份数据无效：答对题数 totalCorrect 不能大于总答题数 totalAnswered' };
  }
  const uniqueWrongIds = parseUniqueStringArray(wrongQuestionIds);
  if (uniqueWrongIds === null) {
    return {
      ok: false,
      error: '备份数据无效：quizHistory.wrongQuestionIds（错题列表）必须为字符串数组',
    };
  }

  let updatedAt: string;
  if (parsed.updatedAt === undefined) {
    updatedAt = new Date().toISOString();
  } else if (
    typeof parsed.updatedAt === 'string' &&
    parsed.updatedAt.trim().length > 0 &&
    !Number.isNaN(Date.parse(parsed.updatedAt))
  ) {
    updatedAt = parsed.updatedAt;
  } else {
    return { ok: false, error: '备份数据无效：updatedAt（更新时间）必须为合法的时间字符串' };
  }

  return {
    ok: true,
    data: {
      version: 1,
      theme: parsed.theme,
      completedLessons,
      ...(masteredCircuits !== undefined ? { masteredCircuits } : {}),
      ...(masteredComposites !== undefined ? { masteredComposites } : {}),
      ...(masteredSeniorTopics !== undefined ? { masteredSeniorTopics } : {}),
      lessonNotes,
      ...(labResponses ? { labResponses } : {}),
      projectChecks,
      ...(projectStepStatus !== undefined ? { projectStepStatus } : {}),
      ...(faultTraining !== undefined && Object.keys(faultTraining).length > 0 ? { faultTraining } : {}),
      quizHistory: {
        totalAnswered,
        totalCorrect,
        wrongQuestionIds: uniqueWrongIds,
      },
      updatedAt,
    },
  };
}

export function loadProgress(storage?: StorageLike | null): UserProgress {
  const target = resolveStorage(storage);
  if (!target) {
    return createDefaultProgress();
  }

  try {
    const raw = target.getItem(STORAGE_KEY);
    if (!raw) {
      return createDefaultProgress();
    }
    const parsed = parseProgressBackup(raw);
    return parsed.ok ? parsed.data : createDefaultProgress();
  } catch {
    return createDefaultProgress();
  }
}

// Keep retry metadata out of backups. A null base means an explicit full
// replacement (import, rollback or reset), not an edit to the stored version.
const unsavedBases = new WeakMap<UserProgress, UserProgress | null>();

export function hasUnsavedProgress(progress: UserProgress): boolean {
  return unsavedBases.has(progress);
}

export function saveProgress(progress: UserProgress, storage?: StorageLike | null): boolean {
  const target = resolveStorage(storage);
  if (target) {
    try {
      target.setItem(STORAGE_KEY, JSON.stringify(progress));
      unsavedBases.delete(progress);
      return true;
    } catch {
      // Retain the in-memory version for emergency export and the next edit.
    }
  }
  unsavedBases.set(progress, null);
  return false;
}

export function exportProgressJson(progress: UserProgress): string {
  return JSON.stringify(progress, null, 2);
}

// On retry, reapply only the edits made here. Independent changes made in a
// different tab survive. Arrays and individual records are replaced as units.
function applyEdits<T extends object>(before: T, local: T, stored: T): T {
  const merged = { ...stored };
  for (const key of Object.keys({ ...before, ...local }) as (keyof T)[]) {
    if (JSON.stringify(before[key]) === JSON.stringify(local[key])) continue;
    if (Object.prototype.hasOwnProperty.call(local, key)) merged[key] = local[key];
    else delete merged[key];
  }
  return merged;
}

function retryProgress(before: UserProgress, local: UserProgress, stored: UserProgress) {
  const merged = applyEdits(before, local, stored);
  for (const key of ['lessonNotes', 'labResponses', 'projectChecks', 'projectStepStatus', 'faultTraining'] as const) {
    if (local[key] && stored[key]) {
      Object.assign(merged, { [key]: applyEdits(before[key] ?? {}, local[key], stored[key]) });
    }
  }
  return merged;
}

/**
 * Read-modify-write against the latest persisted progress so independent edits
 * made in another tab (e.g. Tab A writes a note while Tab B checks a lesson)
 * are preserved instead of overwritten by stale React state.
 */
export function updateProgressInStorage(
  updater: (latest: UserProgress) => UserProgress,
  fallback: UserProgress,
  storage?: StorageLike | null
): { next: UserProgress; saved: boolean } {
  const target = resolveStorage(storage);
  let base = fallback;
  const pending = unsavedBases.get(fallback);
  let origin = pending === undefined ? fallback : pending;
  if (target && pending !== null) {
    try {
      const raw = target.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = parseProgressBackup(raw);
        if (parsed.ok) {
          origin = parsed.data;
          base = pending ? retryProgress(pending, fallback, parsed.data) : parsed.data;
        }
      }
    } catch {
      // Keep fallback in memory if reading storage fails
    }
  }
  const next: UserProgress = {
    ...updater(base),
    updatedAt: new Date().toISOString(),
  };
  const saved = saveProgress(next, target);
  if (!saved) unsavedBases.set(next, origin);
  return { next, saved };
}

function countNonEmptyNotes(notes: Record<string, string>): number {
  return Object.values(notes).filter((v) => v.trim().length > 0).length;
}

function countProjectChecks(checks: Record<string, string[]>): number {
  return Object.values(checks).reduce((sum, list) => sum + list.length, 0);
}

export function diffProgressBackup(
  current: UserProgress,
  incoming: UserProgress
): ProgressDiffSummary {
  let notesOverwritten = 0;
  for (const [lessonId, text] of Object.entries(current.lessonNotes)) {
    const trimmed = text.trim();
    if (!trimmed) continue;
    const nextTrimmed = (incoming.lessonNotes[lessonId] ?? '').trim();
    if (nextTrimmed !== trimmed) {
      notesOverwritten += 1;
    }
  }
  return {
    lessonsBefore: current.completedLessons.length,
    lessonsAfter: incoming.completedLessons.length,
    notesBefore: countNonEmptyNotes(current.lessonNotes),
    notesAfter: countNonEmptyNotes(incoming.lessonNotes),
    notesOverwritten,
    checksBefore: countProjectChecks(current.projectChecks),
    checksAfter: countProjectChecks(incoming.projectChecks),
    quizBefore: current.quizHistory.totalAnswered,
    quizAfter: incoming.quizHistory.totalAnswered,
    wrongBefore: current.quizHistory.wrongQuestionIds.length,
    wrongAfter: incoming.quizHistory.wrongQuestionIds.length,
  };
}

const VALID_SECTIONS = new Set<NavSection>([
  'dashboard',
  'curriculum',
  'circuits',
  'simulations',
  'composite',
  'senior',
  'projects',
  'labs',
  'studio',
  'cheatsheet',
  'calculators',
  'automation',
  'quiz',
]);
const VALID_PROJECT_TABS = new Set<StoredProjectTab>([
  'arch',
  'schematic',
  'stackup',
  'layout',
  'checklist',
  'practice',
]);

export function loadLastVisited(storage?: StorageLike | null): LastVisitedState | null {
  const target = resolveStorage(storage);
  if (!target) return null;
  try {
    const raw = target.getItem(RESUME_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isPlainObject(parsed) || typeof parsed.section !== 'string') return null;
    if (!VALID_SECTIONS.has(parsed.section as NavSection)) return null;
    const out: LastVisitedState = {
      section: parsed.section as NavSection,
      updatedAt:
        typeof parsed.updatedAt === 'string' && !Number.isNaN(Date.parse(parsed.updatedAt))
          ? parsed.updatedAt
          : new Date().toISOString(),
    };
    if (typeof parsed.lessonId === 'string') out.lessonId = parsed.lessonId;
    if (typeof parsed.labId === 'string') out.labId = parsed.labId;
    if (typeof parsed.simulationId === 'string') out.simulationId = parsed.simulationId;
    if (typeof parsed.projectId === 'string') out.projectId = parsed.projectId;
    if (typeof parsed.projectTab === 'string' && VALID_PROJECT_TABS.has(parsed.projectTab as StoredProjectTab)) {
      out.projectTab = parsed.projectTab as StoredProjectTab;
    }
    if (typeof parsed.circuitBlockId === 'string') out.circuitBlockId = parsed.circuitBlockId as CircuitBlockId;
    if (typeof parsed.compositeId === 'string') out.compositeId = parsed.compositeId as CompositeCircuitId;
    if (typeof parsed.seniorTopicId === 'string') out.seniorTopicId = parsed.seniorTopicId as SeniorTopicId;
    if (typeof parsed.scrollY === 'number' && Number.isFinite(parsed.scrollY) && parsed.scrollY >= 0) {
      out.scrollY = Math.round(parsed.scrollY);
    }
    return out;
  } catch {
    return null;
  }
}

export function saveLastVisited(state: LastVisitedState, storage?: StorageLike | null): boolean {
  const target = resolveStorage(storage);
  if (!target) return false;
  try {
    target.setItem(RESUME_STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function saveRollbackSnapshot(progress: UserProgress, storage?: StorageLike | null): boolean {
  const target = resolveStorage(storage);
  if (!target) return false;
  try {
    target.setItem(ROLLBACK_STORAGE_KEY, JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}

export function loadRollbackSnapshot(storage?: StorageLike | null): UserProgress | null {
  const target = resolveStorage(storage);
  if (!target) return null;
  try {
    const raw = target.getItem(ROLLBACK_STORAGE_KEY);
    if (!raw) return null;
    const parsed = parseProgressBackup(raw);
    return parsed.ok ? parsed.data : null;
  } catch {
    return null;
  }
}

export function clearRollbackSnapshot(storage?: StorageLike | null): void {
  const target = resolveStorage(storage);
  if (!target || typeof target.removeItem !== 'function') return;
  try {
    target.removeItem(ROLLBACK_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors
  }
}

export function loadSidebarCollapsed(storage?: StorageLike | null): boolean {
  const target = resolveStorage(storage);
  if (!target) return false;
  try {
    return target.getItem(SIDEBAR_COLLAPSED_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveSidebarCollapsed(collapsed: boolean, storage?: StorageLike | null): boolean {
  const target = resolveStorage(storage);
  if (!target) return false;
  try {
    target.setItem(SIDEBAR_COLLAPSED_KEY, collapsed ? '1' : '0');
    return true;
  } catch {
    return false;
  }
}
