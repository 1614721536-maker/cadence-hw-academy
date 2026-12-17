import type { UserProgress } from '../types';

export const STORAGE_KEY = 'cadence-hw-academy:progress:v1';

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
      projectChecks,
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

export function saveProgress(progress: UserProgress, storage?: StorageLike | null): boolean {
  const target = resolveStorage(storage);
  if (!target) {
    return false;
  }

  try {
    target.setItem(STORAGE_KEY, JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}

export function exportProgressJson(progress: UserProgress): string {
  return JSON.stringify(progress, null, 2);
}
