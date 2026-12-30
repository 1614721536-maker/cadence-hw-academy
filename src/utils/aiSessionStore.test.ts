// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import {
  AI_SESSION_STORAGE_KEY,
  clearAcceptanceSession,
  clearOralSession,
  getLastOralPart,
  loadAcceptanceSession,
  loadDrawerSessions,
  loadOralSession,
  loadPlanReviewCache,
  saveAcceptanceSession,
  saveDrawerDraft,
  saveDrawerThread,
  saveOralSession,
  savePlanReviewCache,
} from './aiSessionStore';
import { saveTutorConfig } from './tutor';
import { STORAGE_KEY, createDefaultProgress, exportProgressJson } from './storage';

afterEach(() => localStorage.clear());

describe('aiSessionStore device-local persistence and backup privacy isolation', () => {
  it('persists oral coaching history, draft, and last active part separately from UserProgress', () => {
    saveTutorConfig({
      provider: 'openai-compat',
      apiKey: 'sk-super-secret-key',
      baseUrl: 'https://example.invalid/v1',
      model: 'deepseek-chat',
    });

    const ts = new Date().toISOString();
    saveOralSession(
      'buck-basic',
      'L1',
      [
        { id: 'u1', role: 'user', text: '我算的纹波是 0.48 A', createdAt: ts },
        { id: 'a1', role: 'assistant', text: '请说明满载峰值电流边界（测试 sk-super-secret-key）', createdAt: ts },
      ],
      '峰值电流等于平均值加半纹波'
    );

    expect(getLastOralPart('buck-basic')).toBe('L1');
    const loaded = loadOralSession('buck-basic', 'L1');
    expect(loaded.history).toHaveLength(2);
    expect(loaded.history[1].text).toContain('[已隐藏]');
    expect(loaded.history[1].text).not.toContain('sk-super-secret-key');
    expect(loaded.draft).toBe('峰值电流等于平均值加半纹波');

    // Must remain strictly separate from UserProgress & JSON backup exports
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(localStorage.getItem(AI_SESSION_STORAGE_KEY)).toBeTruthy();
    const exported = exportProgressJson(createDefaultProgress());
    expect(exported).not.toContain('满载峰值电流边界');
    expect(exported).not.toContain('sk-super-secret-key');

    clearOralSession('buck-basic', 'L1');
    expect(loadOralSession('buck-basic', 'L1')).toEqual({ history: [], draft: '' });
    expect(getLastOralPart('buck-basic')).toBeUndefined();
  });

  it('persists drawer threads/drafts, bench plan AI review, and acceptance suite cache', () => {
    const ts = new Date().toISOString();
    saveDrawerThread('circuits|电源|Buck', [
      { id: 'u1', role: 'user', text: '为什么要有 C_BST？', createdAt: ts },
      { id: 'a1', role: 'assistant', text: '给高边 NMOS 提供浮地自举驱动。', createdAt: ts },
    ]);
    saveDrawerDraft('circuits|电源|Buck', '如果漏贴会怎样');
    const drawer = loadDrawerSessions();
    expect(drawer.threads['circuits|电源|Buck']).toHaveLength(2);
    expect(drawer.drafts['circuits|电源|Buck']).toBe('如果漏贴会怎样');

    // Clearing via a synthetic clear- message removes persisted thread
    saveDrawerThread('circuits|电源|Buck', [
      { id: 'clear-123', role: 'assistant', text: '对话已清空', createdAt: ts },
    ]);
    expect(loadDrawerSessions().threads['circuits|电源|Buck']).toBeUndefined();

    savePlanReviewCache('buck-basic', 'COUT', 0, 'my note', '方案相符：3.3 V 正确');
    expect(loadPlanReviewCache('buck-basic', 'COUT', 0, 'my note')).toBe('方案相符：3.3 V 正确');
    expect(loadPlanReviewCache('buck-basic', 'COUT', 0, 'changed note')).toBe('');

    saveAcceptanceSession('emc', {
      Q21: {
        id: 'Q21',
        reply: '严禁普通示波器地夹碰热地',
        durationMs: 120,
        evalResult: { passed: true, redFlagged: false, label: '命中要点' },
      },
    });
    expect(loadAcceptanceSession()?.scope).toBe('emc');
    expect(loadAcceptanceSession()?.results.Q21.reply).toContain('严禁普通示波器地夹碰热地');
    clearAcceptanceSession();
    expect(loadAcceptanceSession()).toBeNull();
  });
});
