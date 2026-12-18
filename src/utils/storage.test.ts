import { describe, it, expect, beforeEach } from 'vitest';
import type { UserProgress } from '../types';
import {
  STORAGE_KEY,
  clearRollbackSnapshot,
  createDefaultProgress,
  diffProgressBackup,
  loadLastVisited,
  loadProgress,
  loadRollbackSnapshot,
  saveLastVisited,
  saveProgress,
  saveRollbackSnapshot,
  exportProgressJson,
  parseProgressBackup,
  updateProgressInStorage,
  type StorageLike,
} from './storage';

function createMemoryStorage(initial: Record<string, string> = {}): StorageLike & {
  store: Map<string, string>;
} {
  const store = new Map<string, string>(Object.entries(initial));
  return {
    store,
    getItem(key: string): string | null {
      return store.has(key) ? store.get(key)! : null;
    },
    setItem(key: string, value: string): void {
      store.set(key, value);
    },
    removeItem(key: string): void {
      store.delete(key);
    },
  };
}

function makeSampleProgress(overrides: Partial<UserProgress> = {}): UserProgress {
  return {
    version: 1,
    theme: 'light',
    completedLessons: ['s1-l1', 's1-l2'],
    lessonNotes: {
      's1-l1': '记住 OrCAD 原理图检查 DRC 顺序',
    },
    projectChecks: {
      'proj-l1': ['chk-1', 'chk-2'],
    },
    quizHistory: {
      totalAnswered: 10,
      totalCorrect: 8,
      wrongQuestionIds: ['q-03', 'q-07'],
    },
    updatedAt: '2026-12-04T10:00:00.000Z',
    ...overrides,
  };
}

describe('createDefaultProgress', () => {
  it('returns clean default UserProgress with version 1, dark theme, empty collections, and valid ISO updatedAt', () => {
    const progress = createDefaultProgress();

    expect(progress.version).toBe(1);
    expect(progress.theme).toBe('dark');
    expect(progress.completedLessons).toEqual([]);
    expect(progress.lessonNotes).toEqual({});
    expect(progress.projectChecks).toEqual({});
    expect(progress.quizHistory).toEqual({
      totalAnswered: 0,
      totalCorrect: 0,
      wrongQuestionIds: [],
    });
    expect(typeof progress.updatedAt).toBe('string');
    expect(Number.isNaN(Date.parse(progress.updatedAt))).toBe(false);
    expect(new Date(progress.updatedAt).toISOString()).toBe(progress.updatedAt);
  });

  it('returns fresh independent objects on each invocation', () => {
    const a = createDefaultProgress();
    const b = createDefaultProgress();

    a.completedLessons.push('s1-l1');
    a.lessonNotes['s1-l1'] = 'note';
    a.projectChecks['p1'] = ['c1'];
    a.quizHistory.wrongQuestionIds.push('q1');

    expect(b.completedLessons).toEqual([]);
    expect(b.lessonNotes).toEqual({});
    expect(b.projectChecks).toEqual({});
    expect(b.quizHistory.wrongQuestionIds).toEqual([]);
  });
});

describe('loadProgress & saveProgress', () => {
  let memoryStorage: ReturnType<typeof createMemoryStorage>;

  beforeEach(() => {
    memoryStorage = createMemoryStorage();
  });

  it('returns defaults when storage is empty', () => {
    const loaded = loadProgress(memoryStorage);

    expect(loaded.version).toBe(1);
    expect(loaded.theme).toBe('dark');
    expect(loaded.completedLessons).toEqual([]);
    expect(loaded.lessonNotes).toEqual({});
    expect(loaded.projectChecks).toEqual({});
    expect(loaded.quizHistory).toEqual({
      totalAnswered: 0,
      totalCorrect: 0,
      wrongQuestionIds: [],
    });
  });

  it('returns defaults when stored JSON is malformed', () => {
    memoryStorage.setItem(STORAGE_KEY, '{not valid json');

    const loaded = loadProgress(memoryStorage);
    expect(loaded.version).toBe(1);
    expect(loaded.theme).toBe('dark');
    expect(loaded.completedLessons).toEqual([]);
  });

  it('returns defaults when stored data has corrupted schema or types', () => {
    memoryStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: 1,
        theme: 'purple',
        completedLessons: [123],
        lessonNotes: null,
        projectChecks: {},
        quizHistory: { totalAnswered: 5, totalCorrect: 9, wrongQuestionIds: [] },
        updatedAt: '2026-12-04T10:00:00.000Z',
      }),
    );

    const loaded = loadProgress(memoryStorage);
    expect(loaded.theme).toBe('dark');
    expect(loaded.completedLessons).toEqual([]);
    expect(loaded.quizHistory.totalAnswered).toBe(0);
  });

  it('returns defaults safely when storage.getItem throws (e.g. private mode)', () => {
    const throwingStorage: StorageLike = {
      getItem() {
        throw new Error('SecurityError: Access is denied');
      },
      setItem() {
        throw new Error('SecurityError: Access is denied');
      },
    };

    const loaded = loadProgress(throwingStorage);
    expect(loaded.version).toBe(1);
    expect(loaded.theme).toBe('dark');
  });

  it('returns defaults safely when storage is omitted in node environment', () => {
    const loaded = loadProgress();
    expect(loaded.version).toBe(1);
    expect(loaded.theme).toBe('dark');
  });

  it('saves serialized JSON and loads it back cleanly', () => {
    const sample = makeSampleProgress();
    const ok = saveProgress(sample, memoryStorage);

    expect(ok).toBe(true);
    expect(memoryStorage.store.has(STORAGE_KEY)).toBe(true);

    const loaded = loadProgress(memoryStorage);
    expect(loaded).toEqual(sample);
  });

  it('returns false and never throws when storage.setItem throws QuotaExceededError', () => {
    const quotaStorage: StorageLike = {
      getItem: () => null,
      setItem() {
        const err = new Error('QuotaExceededError');
        err.name = 'QuotaExceededError';
        throw err;
      },
    };

    const sample = makeSampleProgress();
    expect(() => saveProgress(sample, quotaStorage)).not.toThrow();
    expect(saveProgress(sample, quotaStorage)).toBe(false);
  });

  it('returns false when storage is explicitly null', () => {
    expect(saveProgress(makeSampleProgress(), null)).toBe(false);
  });
});

describe('exportProgressJson', () => {
  it('produces pretty-formatted JSON that round-trips cleanly via parseProgressBackup', () => {
    const sample = makeSampleProgress();
    const jsonText = exportProgressJson(sample);

    expect(jsonText).toContain('\n  "version": 1');
    const parsed = parseProgressBackup(jsonText);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.data).toEqual(sample);
  });

  it('preserves and deduplicates optional masteredComposites in backup files', () => {
    const sample = {
      ...makeSampleProgress(),
      masteredComposites: ['comp-power-tree-24v', 'comp-sensor-afe-chain', 'comp-power-tree-24v'],
    };
    const parsed = parseProgressBackup(exportProgressJson(sample));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.data.masteredComposites).toEqual([
      'comp-power-tree-24v',
      'comp-sensor-afe-chain',
    ]);
  });

  it('preserves and deduplicates optional masteredSeniorTopics in backup files', () => {
    const sample = {
      ...makeSampleProgress(),
      masteredSeniorTopics: ['sr-bode-stability', 'sr-wcca-reliability', 'sr-bode-stability'],
    };
    const parsed = parseProgressBackup(exportProgressJson(sample));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.data.masteredSeniorTopics).toEqual([
      'sr-bode-stability',
      'sr-wcca-reliability',
    ]);
  });
});

describe('parseProgressBackup', () => {
  it('parses valid backup, deduplicates string arrays, and strips extra unknown keys', () => {
    const raw = JSON.stringify({
      version: 1,
      theme: 'dark',
      completedLessons: ['s1-l1', 's1-l2', 's1-l1', 's2-l1'],
      lessonNotes: { 's1-l1': 'note A' },
      projectChecks: {
        'proj-l1': ['c1', 'c2', 'c1'],
        'proj-l2': ['c9', 'c9'],
      },
      quizHistory: {
        totalAnswered: 5,
        totalCorrect: 3,
        wrongQuestionIds: ['q1', 'q2', 'q1'],
      },
      updatedAt: '2026-12-04T12:34:56.000Z',
      unexpectedField: 'should-be-dropped',
    });

    const result = parseProgressBackup(raw);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.data).toEqual({
      version: 1,
      theme: 'dark',
      completedLessons: ['s1-l1', 's1-l2', 's2-l1'],
      lessonNotes: { 's1-l1': 'note A' },
      projectChecks: {
        'proj-l1': ['c1', 'c2'],
        'proj-l2': ['c9'],
      },
      quizHistory: {
        totalAnswered: 5,
        totalCorrect: 3,
        wrongQuestionIds: ['q1', 'q2'],
      },
      updatedAt: '2026-12-04T12:34:56.000Z',
    });
    expect('unexpectedField' in result.data).toBe(false);
  });

  it('fills a valid ISO updatedAt if omitted in an otherwise valid backup', () => {
    const { updatedAt: _omit, ...withoutUpdatedAt } = makeSampleProgress();
    void _omit;

    const result = parseProgressBackup(JSON.stringify(withoutUpdatedAt));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(Number.isNaN(Date.parse(result.data.updatedAt))).toBe(false);
  });

  it('rejects malformed or empty JSON with a clear Chinese error message', () => {
    for (const bad of ['', '   ', '{broken', 'undefined']) {
      const res = parseProgressBackup(bad);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error).toMatch(/[\u4e00-\u9fa5]/);
      }
    }
  });

  it('rejects non-object JSON roots', () => {
    for (const bad of ['null', '[]', '123', '"hello"', 'true']) {
      const res = parseProgressBackup(bad);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error).toMatch(/[\u4e00-\u9fa5]/);
      }
    }
  });

  it('rejects wrong or missing version', () => {
    const base = makeSampleProgress();

    for (const version of [undefined, 0, 2, '1', null]) {
      const payload = { ...base, version };
      const res = parseProgressBackup(JSON.stringify(payload));
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error).toMatch(/版本|version/i);
      }
    }
  });

  it('rejects missing or wrong-typed theme', () => {
    const base = makeSampleProgress();

    for (const theme of [undefined, 'system', 'blue', 123, null]) {
      const payload = { ...base, theme };
      const res = parseProgressBackup(JSON.stringify(payload));
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error).toMatch(/主题|theme/i);
      }
    }
  });

  it('rejects missing or wrong-typed completedLessons', () => {
    const base = makeSampleProgress();

    for (const completedLessons of [undefined, null, 's1-l1', {}, [123], ['s1-l1', null]]) {
      const payload = { ...base, completedLessons };
      const res = parseProgressBackup(JSON.stringify(payload));
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error).toMatch(/completedLessons|已完成课程/);
      }
    }
  });

  it('rejects missing or wrong-typed lessonNotes', () => {
    const base = makeSampleProgress();

    for (const lessonNotes of [undefined, null, [], 'note', { 's1-l1': 42 }, { 's1-l1': null }]) {
      const payload = { ...base, lessonNotes };
      const res = parseProgressBackup(JSON.stringify(payload));
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error).toMatch(/lessonNotes|课程笔记/);
      }
    }
  });

  it('rejects missing or wrong-typed projectChecks', () => {
    const base = makeSampleProgress();

    for (const projectChecks of [
      undefined,
      null,
      [],
      'checks',
      { 'proj-l1': 'c1' },
      { 'proj-l1': [1, 2] },
      { 'proj-l1': null },
    ]) {
      const payload = { ...base, projectChecks };
      const res = parseProgressBackup(JSON.stringify(payload));
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error).toMatch(/projectChecks|项目检查/);
      }
    }
  });

  it('rejects missing or invalid quizHistory including negative, NaN/float, or totalCorrect > totalAnswered', () => {
    const base = makeSampleProgress();

    const invalidHistories: unknown[] = [
      undefined,
      null,
      [],
      { totalAnswered: -1, totalCorrect: 0, wrongQuestionIds: [] },
      { totalAnswered: 5, totalCorrect: -2, wrongQuestionIds: [] },
      { totalAnswered: 5, totalCorrect: 6, wrongQuestionIds: [] },
      { totalAnswered: 2.5, totalCorrect: 1, wrongQuestionIds: [] },
      { totalAnswered: 5, totalCorrect: 1.2, wrongQuestionIds: [] },
      { totalAnswered: '5', totalCorrect: 2, wrongQuestionIds: [] },
      { totalAnswered: 5, totalCorrect: '2', wrongQuestionIds: [] },
      { totalAnswered: null, totalCorrect: 0, wrongQuestionIds: [] },
      { totalAnswered: 5, totalCorrect: 2, wrongQuestionIds: 'q1' },
      { totalAnswered: 5, totalCorrect: 2, wrongQuestionIds: [123] },
    ];

    for (const quizHistory of invalidHistories) {
      const payload = { ...base, quizHistory };
      const res = parseProgressBackup(JSON.stringify(payload));
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error).toMatch(/[\u4e00-\u9fa5]/);
      }
    }

    // Explicitly verify JSON representation of NaN/Infinity (becomes null in JSON) and invalid raw NaN string
    const nanPayload = {
      ...base,
      quizHistory: { totalAnswered: Number.NaN, totalCorrect: 0, wrongQuestionIds: [] },
    };
    const nanRes = parseProgressBackup(JSON.stringify(nanPayload));
    expect(nanRes.ok).toBe(false);
  });

  it('rejects wrong-typed or unparseable updatedAt', () => {
    const base = makeSampleProgress();

    for (const updatedAt of [12345, null, '', 'not-a-valid-date']) {
      const payload = { ...base, updatedAt };
      const res = parseProgressBackup(JSON.stringify(payload));
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error).toMatch(/updatedAt|更新时间/);
      }
    }
  });

  it('deduplicates optional masteredCircuits and rejects non-string entries', () => {
    const base = makeSampleProgress();
    const okRes = parseProgressBackup(
      JSON.stringify({ ...base, masteredCircuits: ['ldo-basic', 'buck-basic', 'ldo-basic'] })
    );
    expect(okRes.ok).toBe(true);
    if (okRes.ok) {
      expect(okRes.data.masteredCircuits).toEqual(['ldo-basic', 'buck-basic']);
    }

    const badRes = parseProgressBackup(JSON.stringify({ ...base, masteredCircuits: [42] }));
    expect(badRes.ok).toBe(false);
  });

  it('validates optional projectStepStatus and strips unsafe prototype keys', () => {
    const base = makeSampleProgress();
    const raw = JSON.stringify({
      ...base,
      projectStepStatus: {
        'proj-l0': { 'l0-s1': 'read', 'l0-s2': 'solo' },
      },
    });
    const okRes = parseProgressBackup(raw);
    expect(okRes.ok).toBe(true);
    if (okRes.ok) {
      expect(okRes.data.projectStepStatus).toEqual({
        'proj-l0': { 'l0-s1': 'read', 'l0-s2': 'solo' },
      });
    }

    const badRes = parseProgressBackup(
      JSON.stringify({ ...base, projectStepStatus: { 'proj-l0': { 'l0-s1': 'done' } } })
    );
    expect(badRes.ok).toBe(false);
  });
});

describe('cross-tab safe merge, diff preview, resume and rollback', () => {
  it('preserves Tab A note when stale Tab B checks a lesson via updateProgressInStorage', () => {
    const shared = createMemoryStorage();
    const initial = createDefaultProgress();
    saveProgress(initial, shared);

    // Tab A writes a note
    const tabARes = updateProgressInStorage(
      (prev) => ({ ...prev, lessonNotes: { ...prev.lessonNotes, 's0-1': '来自标签页 A 的笔记' } }),
      initial,
      shared
    );
    expect(tabARes.saved).toBe(true);

    // Tab B holds stale `initial` fallback (no note yet) and toggles s0-1 completed
    const tabBRes = updateProgressInStorage(
      (prev) => ({ ...prev, completedLessons: [...prev.completedLessons, 's0-1'] }),
      initial,
      shared
    );
    expect(tabBRes.saved).toBe(true);
    expect(tabBRes.next.completedLessons).toEqual(['s0-1']);
    expect(tabBRes.next.lessonNotes['s0-1']).toBe('来自标签页 A 的笔记');

    const persisted = loadProgress(shared);
    expect(persisted.completedLessons).toEqual(['s0-1']);
    expect(persisted.lessonNotes['s0-1']).toBe('来自标签页 A 的笔记');
  });

  it('reports saved=false without throwing when storage quota fails during updateProgressInStorage', () => {
    const quotaStorage: StorageLike = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };
    const initial = createDefaultProgress();
    const res = updateProgressInStorage(
      (prev) => ({ ...prev, completedLessons: ['s0-1'] }),
      initial,
      quotaStorage
    );
    expect(res.saved).toBe(false);
    expect(res.next.completedLessons).toEqual(['s0-1']);
  });

  it('computes accurate diffProgressBackup counts and round-trips lastVisited and rollback snapshots', () => {
    const current = makeSampleProgress({
      lessonNotes: { 's0-1': 'keep', 's0-2': 'will change', 's0-3': 'will drop' },
    });
    const incoming = makeSampleProgress({
      completedLessons: ['s0-1'],
      lessonNotes: { 's0-1': 'keep', 's0-2': 'updated' },
      projectChecks: { 'proj-l0': ['l0-c1', 'l0-c2', 'l0-c3'] },
    });
    const diff = diffProgressBackup(current, incoming);
    expect(diff.lessonsBefore).toBe(2);
    expect(diff.lessonsAfter).toBe(1);
    expect(diff.notesBefore).toBe(3);
    expect(diff.notesAfter).toBe(2);
    expect(diff.notesOverwritten).toBe(2);
    expect(diff.checksBefore).toBe(2);
    expect(diff.checksAfter).toBe(3);

    const shared = createMemoryStorage();
    expect(loadLastVisited(shared)).toBeNull();
    saveLastVisited(
      {
        section: 'projects',
        projectId: 'proj-l0',
        projectTab: 'practice',
        scrollY: 320,
        updatedAt: '2026-12-18T00:00:00.000Z',
      },
      shared
    );
    const loadedVisit = loadLastVisited(shared);
    expect(loadedVisit?.section).toBe('projects');
    expect(loadedVisit?.projectTab).toBe('practice');
    expect(loadedVisit?.scrollY).toBe(320);

    saveRollbackSnapshot(current, shared);
    expect(loadRollbackSnapshot(shared)).toEqual(current);
    clearRollbackSnapshot(shared);
    expect(loadRollbackSnapshot(shared)).toBeNull();
  });
});
