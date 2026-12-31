import type { CircuitBlockId } from '../types';
import { loadTutorConfig, safeResponseModel, type TutorMessage } from './tutor';
import type { AcceptanceItemResult } from './benchTutor';

/**
 * Device-local persistence for AI conversations, oral coaching transcripts,
 * bench plan AI reviews, and model acceptance runs.
 *
 * Strictly separate from `UserProgress` (`cadence-hw-academy:progress:v1`) so
 * exported progress JSON backups NEVER carry AI transcripts or secrets.
 */
export const AI_SESSION_STORAGE_KEY = 'cadence-hw-academy:ai-sessions:v1';

export interface OralSessionEntry {
  history: TutorMessage[];
  draft: string;
  updatedAt: number;
}

export interface PlanReviewCacheEntry {
  note: string;
  result: string;
  updatedAt: number;
}

export interface AcceptanceSessionCache {
  scope: string;
  results: Record<string, AcceptanceItemResult>;
  updatedAt: number;
}

interface StoredAiSessions {
  version: 1;
  /** Keyed by `${circuitId}::${part}` */
  oral: Record<string, OralSessionEntry>;
  /** Last part with active AI oral conversation per circuit */
  lastOralPart: Record<string, string>;
  /** TutorDrawer threads keyed by topic */
  drawerThreads: Record<string, { messages: TutorMessage[]; updatedAt: number }>;
  /** TutorDrawer unsent drafts keyed by topic */
  drawerDrafts: Record<string, string>;
  /** TutorPlanReview cached AI review keyed by `${circuitId}::${part}::${chosen}` */
  planReviews: Record<string, PlanReviewCacheEntry>;
  /** TutorAcceptance cached results */
  acceptance?: AcceptanceSessionCache;
  acceptanceArchives?: Record<string, AcceptanceSessionCache>;
}

function emptyStore(): StoredAiSessions {
  return {
    version: 1,
    oral: {},
    lastOralPart: {},
    drawerThreads: {},
    drawerDrafts: {},
    planReviews: {},
  };
}

function redactSecrets(text: string): string {
  try {
    const key = loadTutorConfig().apiKey.trim();
    if (key && text.includes(key)) {
      return text.split(key).join('[已隐藏]');
    }
  } catch {
    // Ignore storage read errors
  }
  return text;
}

function sanitizeMessages(messages: TutorMessage[], maxItems: number): TutorMessage[] {
  return messages
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string')
    .slice(-maxItems)
    .map((m) => ({
      ...m,
      text: redactSecrets(m.text).slice(0, 6000),
      ...(m.comparison
        ? { comparison: { label: m.comparison.label, text: redactSecrets(m.comparison.text).slice(0, 6000) } }
        : {}),
    }));
}

function pruneMapByTime<T extends { updatedAt: number }>(
  map: Record<string, T>,
  maxKeys: number
): Record<string, T> {
  const entries = Object.entries(map);
  if (entries.length <= maxKeys) return map;
  entries.sort((a, b) => (b[1].updatedAt || 0) - (a[1].updatedAt || 0));
  return Object.fromEntries(entries.slice(0, maxKeys));
}

function readStore(): StoredAiSessions {
  try {
    const raw = globalThis.localStorage?.getItem(AI_SESSION_STORAGE_KEY);
    if (!raw) return emptyStore();
    const parsed = JSON.parse(raw) as Partial<StoredAiSessions>;
    if (!parsed || parsed.version !== 1) return emptyStore();
    return {
      version: 1,
      oral: parsed.oral && typeof parsed.oral === 'object' ? parsed.oral : {},
      lastOralPart: parsed.lastOralPart && typeof parsed.lastOralPart === 'object' ? parsed.lastOralPart : {},
      drawerThreads: parsed.drawerThreads && typeof parsed.drawerThreads === 'object' ? parsed.drawerThreads : {},
      drawerDrafts: parsed.drawerDrafts && typeof parsed.drawerDrafts === 'object' ? parsed.drawerDrafts : {},
      planReviews: parsed.planReviews && typeof parsed.planReviews === 'object' ? parsed.planReviews : {},
      acceptance: parsed.acceptance,
      acceptanceArchives: parsed.acceptanceArchives,
    };
  } catch {
    return emptyStore();
  }
}

function writeStore(next: StoredAiSessions): boolean {
  try {
    if (!globalThis.localStorage) return false;
    next.oral = pruneMapByTime(next.oral, 40);
    next.drawerThreads = pruneMapByTime(next.drawerThreads, 24);
    next.planReviews = pruneMapByTime(next.planReviews, 30);
    globalThis.localStorage?.setItem(AI_SESSION_STORAGE_KEY, JSON.stringify(next));
    return true;
  } catch {
    // Quota fallback: drop largest optional caches and retry once
    try {
      const trimmed: StoredAiSessions = {
        ...next,
        drawerThreads: pruneMapByTime(next.drawerThreads, 8),
        oral: pruneMapByTime(next.oral, 16),
        planReviews: pruneMapByTime(next.planReviews, 10),
      };
      globalThis.localStorage?.setItem(AI_SESSION_STORAGE_KEY, JSON.stringify(trimmed));
      return true;
    } catch {
      return false;
    }
  }
}

const oralKey = (id: CircuitBlockId, part: string) => `${id}::${part}`;

export function loadOralSession(id: CircuitBlockId, part: string): { history: TutorMessage[]; draft: string } {
  const entry = readStore().oral[oralKey(id, part)];
  if (!entry) return { history: [], draft: '' };
  return {
    history: Array.isArray(entry.history) ? entry.history : [],
    draft: typeof entry.draft === 'string' ? entry.draft : '',
  };
}

export function saveOralSession(id: CircuitBlockId, part: string, history: TutorMessage[], draft: string): void {
  const store = readStore();
  const key = oralKey(id, part);
  const cleanHistory = sanitizeMessages(history, 12);
  const cleanDraft = redactSecrets(draft).slice(0, 800);
  if (!cleanHistory.length && !cleanDraft.trim()) {
    delete store.oral[key];
    if (store.lastOralPart[id] === part) delete store.lastOralPart[id];
  } else {
    store.oral[key] = { history: cleanHistory, draft: cleanDraft, updatedAt: Date.now() };
    store.lastOralPart[id] = part;
  }
  writeStore(store);
}

export function clearOralSession(id: CircuitBlockId, part: string): void {
  saveOralSession(id, part, [], '');
}

export function getLastOralPart(id: CircuitBlockId): string | undefined {
  const store = readStore();
  const part = store.lastOralPart[id];
  if (!part) return undefined;
  const entry = store.oral[oralKey(id, part)];
  return entry && (entry.history.length > 0 || entry.draft.trim()) ? part : undefined;
}

export function loadDrawerSessions(): {
  threads: Record<string, TutorMessage[]>;
  drafts: Record<string, string>;
} {
  const store = readStore();
  const threads: Record<string, TutorMessage[]> = {};
  for (const [topic, entry] of Object.entries(store.drawerThreads)) {
    if (Array.isArray(entry?.messages) && entry.messages.length > 0) {
      threads[topic] = entry.messages;
    }
  }
  return {
    threads,
    drafts: { ...store.drawerDrafts },
  };
}

export function saveDrawerThread(topic: string, messages: TutorMessage[]): void {
  const store = readStore();
  const meaningful = messages.filter((m) => !m.id.startsWith('welcome') && !m.id.startsWith('clear-'));
  if (!meaningful.length) {
    delete store.drawerThreads[topic];
  } else {
    store.drawerThreads[topic] = {
      messages: sanitizeMessages(messages, 20),
      updatedAt: Date.now(),
    };
  }
  writeStore(store);
}

export function saveDrawerDraft(topic: string, draft: string): void {
  const store = readStore();
  const clean = redactSecrets(draft).slice(0, 1200);
  if (!clean.trim()) {
    delete store.drawerDrafts[topic];
  } else {
    store.drawerDrafts[topic] = clean;
  }
  writeStore(store);
}

const planReviewKey = (id: CircuitBlockId, part: string, chosen: number) => `${id}::${part}::${chosen}`;

export function loadPlanReviewCache(id: CircuitBlockId, part: string, chosen: number, note: string): string {
  const entry = readStore().planReviews[planReviewKey(id, part, chosen)];
  if (!entry || entry.note !== note) return '';
  return entry.result;
}

export function savePlanReviewCache(
  id: CircuitBlockId,
  part: string,
  chosen: number,
  note: string,
  result: string
): void {
  const store = readStore();
  const key = planReviewKey(id, part, chosen);
  if (!result.trim()) {
    delete store.planReviews[key];
  } else {
    store.planReviews[key] = {
      note: note.slice(0, 400),
      result: redactSecrets(result).slice(0, 4000),
      updatedAt: Date.now(),
    };
  }
  writeStore(store);
}

function cacheProfile(cache?: AcceptanceSessionCache) {
  const rows = Object.values(cache?.results || {});
  const id = rows[0]?.profileId;
  return id && rows.every(r => r?.profileId === id) ? id : 'legacy';
}

export function loadAcceptanceSession(profileId?: string): { scope: string; results: Record<string, AcceptanceItemResult> } | null {
  const store = readStore();
  const acc = !profileId || cacheProfile(store.acceptance) === profileId
    ? store.acceptance : store.acceptanceArchives?.[profileId];
  if (!acc || typeof acc.scope !== 'string' || !acc.results || typeof acc.results !== 'object') return null;
  if (profileId && cacheProfile(acc) !== profileId) return null;
  const entries = Object.entries(acc.results).filter(([id, r]) =>
    /^Q\d{2}$/.test(id) && r?.id === id && typeof r.reply === 'string' && r.reply.trim() &&
    typeof r.evalResult?.label === 'string' && typeof r.evalResult.passed === 'boolean'
  );
  for (const [, r] of entries) r.responseModel = safeResponseModel(r.responseModel);
  return { scope: acc.scope, results: Object.fromEntries(entries) };
}

export function saveAcceptanceSession(scope: string, results: Record<string, AcceptanceItemResult>): boolean {
  const store = readStore();
  const cleanResults: Record<string, AcceptanceItemResult> = {};
  for (const [k, v] of Object.entries(results)) {
    if (!v || typeof v.reply !== 'string') continue;
    cleanResults[k] = {
      ...v,
      testedModel: v.testedModel ? redactSecrets(v.testedModel) : undefined,
      responseModel: safeResponseModel(v.responseModel ? redactSecrets(v.responseModel) : undefined),
      reply: redactSecrets(v.reply),
    };
  }
  if (!Object.keys(cleanResults).length) {
    delete store.acceptance;
  } else {
    const current = { scope, results: cleanResults, updatedAt: Date.now() };
    const previousId = cacheProfile(store.acceptance);
    const id = cacheProfile(current);
    if (store.acceptance && previousId !== id) {
      store.acceptanceArchives = { ...store.acceptanceArchives, [previousId]: store.acceptance };
    }
    if (store.acceptanceArchives) delete store.acceptanceArchives[id];
    store.acceptance = current;
  }
  return writeStore(store);
}

export function clearAcceptanceSession(profileId?: string): boolean {
  const store = readStore();
  if (!profileId || cacheProfile(store.acceptance) === profileId) delete store.acceptance;
  if (!profileId) delete store.acceptanceArchives;
  else if (store.acceptanceArchives) delete store.acceptanceArchives[profileId];
  return writeStore(store);
}
