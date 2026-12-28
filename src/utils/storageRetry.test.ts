import { describe, expect, it } from 'vitest';
import { studioKey } from '../data/studio';
import type { UserProgress } from '../types';
import {
  createDefaultProgress, exportProgressJson, hasUnsavedProgress, loadProgress, loadRollbackSnapshot,
  parseProgressBackup, saveProgress, saveRollbackSnapshot, STORAGE_KEY, updateProgressInStorage,
} from './storage';

function quotaStorage() {
  const records = new Map([[STORAGE_KEY, exportProgressJson({ ...createDefaultProgress(), lessonNotes: { old: '旧版笔记' } })]]);
  return {
    full: true,
    getItem: (key: string) => records.get(key) ?? null,
    setItem(key: string, data: string) {
      if (this.full) throw new Error('QuotaExceededError');
      records.set(key, data);
    },
  };
}

function answer(key: string, value: string) {
  return (p: UserProgress) => ({ ...p, labResponses: { ...p.labResponses, [studioKey(key)]: [value] } });
}

describe('progress after a failed write', () => {
  it.each([['wave', 'srs'], ['board', 'board-hist']])('retains %s when %s is written immediately afterwards', (a, b) => {
    const storage = quotaStorage();
    const first = updateProgressInStorage(answer(a, '第一次'), loadProgress(storage), storage);
    expect(first.saved).toBe(false);
    const second = updateProgressInStorage(answer(b, '第二次'), first.next, storage);
    expect(second.saved).toBe(false);
    expect(hasUnsavedProgress(second.next)).toBe(true);
    const backup = parseProgressBackup(exportProgressJson(second.next));
    if (!backup.ok) throw new Error(backup.error);
    expect(backup.data.labResponses).toEqual({ [studioKey(a)]: ['第一次'], [studioKey(b)]: ['第二次'] });
    expect(loadProgress(storage).labResponses).toBeUndefined();
    storage.full = false;
    const otherTab = updateProgressInStorage(answer('incident', '另一标签页'), loadProgress(storage), storage);
    expect(otherTab.saved).toBe(true);
    const retry = updateProgressInStorage(p => ({ ...p, theme: 'light' }), second.next, storage);
    expect(retry.saved).toBe(true);
    expect(hasUnsavedProgress(retry.next)).toBe(false);
    expect(loadProgress(storage).labResponses).toEqual({
      [studioKey(a)]: ['第一次'], [studioKey(b)]: ['第二次'], [studioKey('incident')]: ['另一标签页'],
    });
    expect(loadProgress(storage).lessonNotes).toEqual({ old: '旧版笔记' });
  });

  it('keeps an explicit import intact when saving it fails', () => {
    const storage = quotaStorage();
    const imported = { ...createDefaultProgress(), lessonNotes: { imported: '恢复的笔记' } };
    expect(saveProgress(imported, storage)).toBe(false);
    storage.full = false;
    const retry = updateProgressInStorage(answer('wave', '恢复后补充'), imported, storage);
    expect(retry.saved).toBe(true);
    expect(loadProgress(storage).lessonNotes).toEqual(imported.lessonNotes);
  });

  it('respects rollback and reset even if they initially fail to persist', () => {
    const storage = quotaStorage();
    storage.full = false;
    expect(saveRollbackSnapshot(loadProgress(storage), storage)).toBe(true);
    expect(saveProgress({ ...createDefaultProgress(), lessonNotes: { imported: '导入记录' } }, storage)).toBe(true);
    const rollback = loadRollbackSnapshot(storage)!;
    storage.full = true;
    expect(saveProgress(rollback, storage)).toBe(false);
    expect(hasUnsavedProgress(rollback)).toBe(true);
    const local = updateProgressInStorage(answer('board', '撤销后补充'), rollback, storage);
    storage.full = false;
    const retry = updateProgressInStorage(answer('board-hist', '提交快照'), local.next, storage);
    expect(retry.saved).toBe(true);
    expect(loadProgress(storage).lessonNotes).toEqual({ old: '旧版笔记' });
    expect(loadProgress(storage).labResponses?.[studioKey('board')]).toEqual(['撤销后补充']);

    const fresh = createDefaultProgress();
    storage.full = true;
    expect(saveProgress(fresh, storage)).toBe(false);
    storage.full = false;
    const reset = updateProgressInStorage(answer('wave', '新练习'), fresh, storage);
    expect(reset.saved).toBe(true);
    expect(loadProgress(storage).lessonNotes).toEqual({});
    expect(loadProgress(storage).labResponses).toEqual({ [studioKey('wave')]: ['新练习'] });
  });
});
