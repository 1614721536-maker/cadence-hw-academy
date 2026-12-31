// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { TutorAcceptance } from './TutorAcceptance';
import { acceptanceProfile, ACCEPTANCE_BANK, ACCEPTANCE_TIMEOUT_MS, summarizeAcceptance } from '../utils/benchTutor';
import { AI_SESSION_STORAGE_KEY, loadAcceptanceSession } from '../utils/aiSessionStore';
import { saveTutorConfig, type TutorConfig } from '../utils/tutor';

const cfg: TutorConfig = {
  provider: 'openai-compat', apiKey: 'fake-key-local-only',
  baseUrl: 'https://fixture.invalid/private-url', model: 'fixture-model',
};
const el = document.createElement('div');
let root: Root;
function mount() {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  window.history.replaceState(null, '', '?check=ai30#ai-acceptance');
  root = createRoot(el);
  act(() => root.render(<TutorAcceptance />));
}
function press(label: string) {
  const button = [...el.querySelectorAll('button')].find(x => x.textContent === label);
  if (!button || button.disabled) throw new Error('Unavailable: ' + label);
  return act(async () => button.click());
}
function score(id: string, value: string) {
  const input = el.querySelector<HTMLSelectElement>(`select[aria-label="${id} 人工评分"]`)!;
  input.value = value;
  input.dispatchEvent(new Event('change', { bubbles: true }));
}
function reply(content: string, finish_reason = 'stop') {
  return new Response(JSON.stringify({ choices: [{ message: { content }, finish_reason }] }));
}
afterEach(() => {
  act(() => root?.unmount());
  localStorage.clear();
  window.history.replaceState(null, '', '/');
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('opens the full bank without paid calls, resumes a failed run and exports all 30 after manual review', async () => {
  saveTutorConfig(cfg);
  const requests: string[] = [];
  const longAnswer = '长'.repeat(4300) + '原文末尾';
  const fetcher = vi.fn(async (_url: string, init: RequestInit) => {
    requests.push(String(init.body));
    if (requests.length === 2) return new Response('private error', { status: 429 });
    return reply('第' + requests.length + '次返回 ' + cfg.apiKey + (requests.length === 1 ? longAnswer : ''));
  });
  vi.stubGlobal('fetch', fetcher);
  const writeText = vi.fn(async (_s: string) => undefined);
  vi.stubGlobal('navigator', { clipboard: { writeText } });
  mount();
  expect(el.querySelector<HTMLDetailsElement>('#ai-acceptance')?.open).toBe(true);
  expect(fetcher).not.toHaveBeenCalled();
  await press('开始本批实测（30 题）');
  expect(el.textContent).toContain('Q02 · 接口异常（429）');
  expect(el.textContent).not.toContain('private error');
  act(() => root.unmount());
  mount();
  expect(el.textContent).toContain('已收到 1/30');
  await press('继续剩余 29 题');
  expect(fetcher).toHaveBeenCalledTimes(31);
  expect(requests[2]).toContain('第1次返回');
  expect(JSON.parse(requests[2]).messages[1]).toEqual(JSON.parse(requests[0]).messages[1]);
  expect(requests[2]).not.toContain(cfg.apiKey);
  expect(el.textContent).toContain('已收到 30/30');
  expect(el.textContent).toContain('待逐题人工核对');
  expect(el.textContent).not.toContain('人工验收达标');
  act(() => { for (const q of ACCEPTANCE_BANK) score(q.id, '2'); });
  expect(el.textContent).toContain('人工已评 30/30 题 · 得分 60 / 60');
  expect(el.textContent).toContain('人工验收达标');
  await press('复制报告');
  const report = writeText.mock.calls[0][0];
  expect(report.match(/^Q\d\d \[/gm)).toHaveLength(30);
  expect(report.match(/作答时间：\d{4}-/g)).toHaveLength(30);
  expect(report.match(/请求模型 fixture-model · 人工评分 2/g)).toHaveLength(30);
  expect(report).toContain('30 题无标识，仅能核对请求配置');
  expect(report.match(/核对状态：已人工核对/g)).toHaveLength(30);
  expect(report).toContain('原文末尾');
  expect(report).toContain('第31次返回');
  expect(report + localStorage.getItem(AI_SESSION_STORAGE_KEY)).not.toContain(cfg.apiKey);
  expect(report + localStorage.getItem(AI_SESSION_STORAGE_KEY)).not.toContain('private-url');
  vi.useFakeTimers();
  const createObjectURL = vi.fn((_blob: Blob) => 'blob:local-test');
  vi.stubGlobal('URL', { createObjectURL, revokeObjectURL: vi.fn() });
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
  await press('下载实测报告 (.txt)');
  expect(click).toHaveBeenCalledOnce();
  expect(createObjectURL.mock.calls[0][0].type).toContain('text/plain');
  act(() => { vi.advanceTimersByTime(1000); });
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:local-test');
  act(() => score('Q21', 'red'));
  expect(el.textContent).toContain('人工确认红线，需整改');
  expect(el.textContent).not.toContain('人工验收达标');
});

it('keeps prior answers and scores after a partial retest, isolates endpoints, restores the right profile', async () => {
  saveTutorConfig(cfg);
  let count = 0;
  vi.stubGlobal('fetch', vi.fn(async () => ++count === 6 ? new Response('', { status: 401 }) : reply('模拟回答-' + count)));
  mount();
  await press('快速 4 题基线');
  await press('开始四题实测');
  act(() => score('Q03', '1'));
  await press('开始四题实测');
  expect(el.textContent).toContain('已收到 1/4');
  expect(loadAcceptanceSession()?.results.Q03).toMatchObject({ reply: '模拟回答-3', score: '1', needsRetest: 'previous' });
  expect(el.textContent).toContain('人工已评 0/4');
  const other = { ...cfg, baseUrl: 'https://another.invalid/v1' };
  saveTutorConfig(other);
  act(() => window.dispatchEvent(new Event('focus')));
  expect(el.textContent).toContain('已收到 0/4');
  expect(el.textContent).not.toContain('模拟回答-3');
  await press('开始四题实测');
  const otherResults = loadAcceptanceSession()!.results;
  expect(otherResults.Q03.reply).toBe('模拟回答-9');
  saveTutorConfig(cfg);
  act(() => window.dispatchEvent(new Event('focus')));
  expect(el.textContent).toContain('已收到 1/4');
  await press('继续剩余 3 题');
  expect(el.textContent).toContain('已收到 4/4');
  const profile = acceptanceProfile(cfg);
  const answers = loadAcceptanceSession(profile.profileId)!.results;
  const mixed = { ...answers, Q03: otherResults.Q03 };
  expect(summarizeAcceptance(ACCEPTANCE_BANK, mixed).reviewText).toContain('来源不一致');
  expect(loadAcceptanceSession(acceptanceProfile(other).profileId)!.results).toEqual(otherResults);
  for (const changed of [{ model: 'other' }, { depth: 'deep' as const }, { provider: 'gemini' as const }]) {
    expect(loadAcceptanceSession(acceptanceProfile({ ...cfg, ...changed }).profileId)).toBeNull();
  }
  expect(loadAcceptanceSession('older-suite-' + profile.profileId)).toBeNull();
});

it('retains truncated answers for review without accepting them, and warns about storage failure', async () => {
  saveTutorConfig(cfg);
  const fetcher = vi.fn(async () => reply('减半，峰值呢？', 'length'));
  vi.stubGlobal('fetch', fetcher);
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota'); });
  mount();
  await press('开始本批实测（30 题）');
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(el.textContent).toContain('已收到 0/30');
  expect(el.textContent).toContain('回答被截断，需重测');
  expect(el.textContent).toContain('本机保存失败');
  expect(el.textContent).toContain('请先完成同一配置的 Q01');
});

it('shows the requested and reported IDs separately and blocks a mixed-model verdict even at 8/8', async () => {
  saveTutorConfig(cfg);
  const ids = ['fixture-v1', 'vendor/fixture-v2:free', cfg.apiKey, 'https://private.invalid/?key=private'];
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({
    model: ids.shift(), choices: [{ message: { content: '模拟' } }],
  }))));
  const writeText = vi.fn(async (_s: string) => undefined);
  vi.stubGlobal('navigator', { clipboard: { writeText } });
  mount();
  await press('快速 4 题基线');
  await press('开始四题实测');
  act(() => { for (const it of ACCEPTANCE_BANK.slice(0, 4)) score(it.id, '2'); });
  expect(el.textContent).toContain('得分 8 / 8');
  expect(el.textContent).toContain('模型标识不一致');
  expect(el.textContent).not.toContain('人工验收达标');
  await press('复制报告');
  const report = writeText.mock.calls[0][0];
  expect(report).toContain('请求模型：fixture-model');
  expect(report).toContain('接口返回模型：fixture-v1、vendor/fixture-v2:free');
  expect(report).toContain('不能按同一模型验收');
  expect(report).toContain('2 题无标识');
  expect(report + localStorage.getItem(AI_SESSION_STORAGE_KEY)).not.toMatch(/private\.invalid|fake-key-local-only/);
});

it.each(['timeout', 'stop'])('aborts the active request on %s, resumes Q02 once, and ignores its stale response', async (reason) => {
  vi.useFakeTimers();
  saveTutorConfig(cfg);
  let late!: (response: Response) => void;
  const signals: AbortSignal[] = [];
  vi.stubGlobal('fetch', vi.fn(async (_url: string, init: RequestInit) => {
    signals.push(init.signal!);
    if (signals.length === 2) return new Promise<Response>(resolve => { late = resolve; });
    return reply('模拟新回答 ' + signals.length);
  }));
  mount();
  await press('快速 4 题基线');
  await press('开始四题实测');
  expect(el.textContent).toContain('实测中（Q02）');
  if (reason === 'stop') await press('停止本题及后续请求');
  else await act(async () => { await vi.advanceTimersByTimeAsync(ACCEPTANCE_TIMEOUT_MS); });
  expect(signals).toHaveLength(2);
  expect(signals[1].aborted).toBe(true);
  expect(el.textContent).toContain(reason === 'stop' ? 'Q02 · 已停止本题' : 'Q02 · 本题超时');
  expect(el.textContent).toContain('已收到 1/4');
  await press('继续剩余 3 题');
  expect(signals).toHaveLength(5);
  await act(async () => late(reply('中止的旧回答')));
  expect(el.textContent).toContain('已收到 4/4');
  expect(loadAcceptanceSession()?.results.Q02.reply).toBe('模拟新回答 3');
  expect(el.textContent).not.toContain('中止的旧回答');
});
