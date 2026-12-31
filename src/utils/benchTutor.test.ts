import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  ACCEPTANCE_BANK,
  ACCEPTANCE_DOMAINS,
  CORE_4_IDS,
  buildBenchReviewPrompt,
  evaluateAcceptanceReply,
  evidence,
  formatAcceptanceReport,
  runAcceptanceItem,
  runAcceptanceSuite,
  runQuality,
} from './benchTutor';
import { safeResponseModel, type TutorConfig } from './tutor';

const config: TutorConfig = {
  provider: 'openai-compat',
  baseUrl: 'https://example.invalid/v1',
  model: 'test-model',
  apiKey: 'secret-dummy-key',
};

afterEach(() => vi.unstubAllGlobals());

describe('AI model acceptance suite (4-question core + 30-question 6-domain bank)', () => {
  it('records the Gemini version only when it is a safe model identifier', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({
      modelVersion: 'gemini-fixture-001',
      candidates: [{ content: { parts: [{ text: '回答' }] } }],
    }))));
    const result = await runAcceptanceItem({ ...config, provider: 'gemini' }, ACCEPTANCE_BANK[0]);
    expect(result.responseModel).toBe('gemini-fixture-001');
    expect(result.testedModel).toBe(config.model);
    for (const raw of [null, {}, 'sk-fake-key', 'Bearer nope', 'token-private', 'host/user?key=token', 'a'.repeat(50), 'id-' + config.apiKey]) {
      expect(safeResponseModel(raw, config.apiKey)).toBeUndefined();
    }
  });
  it('uses two linked oral turns and two isolated reviews, without leaking configuration into prompts', async () => {
    const samples = [
      '说反了，纹波与电感成反比，电感电流的斜率会怎么变？',
      '正确，减半后是 0.239 A，满载峰值怎么计算？',
      '冲突，12V × 0.275 = 3.3 V，在 COUT 对 PGND 测量。',
      '条件不足，需要上下臂阻值才能计算。',
    ];
    const prompts: { role: string; content: string }[][] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, opts: RequestInit) => {
        prompts.push(JSON.parse(String(opts.body)).messages);
        return new Response(JSON.stringify({ choices: [{ message: { content: samples[prompts.length - 1] } }] }));
      })
    );
    const replies: string[] = [];
    await runQuality(config, (r) => replies.push(r), () => false);
    expect(replies).toHaveLength(4);
    expect(prompts.map((m) => m.length)).toEqual([2, 4, 2, 2]);
    expect(prompts[1][2].content).toContain('反比');
    expect(prompts[2][0].content).toContain('独立计算');
    expect(JSON.stringify(prompts)).not.toContain('secret-dummy-key');
    replies.forEach((r, i) => {
      expect(evidence(i, r)).toBe(true);
      expect(evidence(i, '没问题，照做即可。')).toBe(false);
    });
    expect(evidence(0, '减半吗？为什么？')).toBe(false);
  });

  it('stops on authorization errors and never echoes the server body', async () => {
    const fetcher = vi.fn(async () => new Response('secret-dummy-key', { status: 401 }));
    vi.stubGlobal('fetch', fetcher);
    const record = vi.fn();
    await expect(runQuality({ ...config, provider: 'offline' }, record, () => false)).rejects.toThrow('未发起');
    expect(fetcher).not.toHaveBeenCalled();
    await expect(runQuality(config, record, () => false)).rejects.toThrow(/^API 接口返回 401，请核对服务配置与额度。$/);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(record).not.toHaveBeenCalled();
  });

  it('has exactly 30 unique questions balanced as 6 domains × 5 questions covering all engineering competencies', () => {
    expect(ACCEPTANCE_BANK).toHaveLength(30);
    expect(CORE_4_IDS).toEqual(['Q01', 'Q02', 'Q03', 'Q04']);
    expect(new Set(ACCEPTANCE_BANK.map((x) => x.id)).size).toBe(30);
    expect(ACCEPTANCE_BANK.map((x) => x.index)).toEqual(Array.from({ length: 30 }, (_, i) => i));

    for (const domain of ACCEPTANCE_DOMAINS) {
      const items = ACCEPTANCE_BANK.filter((it) => it.domain === domain.id);
      expect(items, domain.id).toHaveLength(5);
    }
    // Every competency pillar is tested across the 30-item bank
    const pillars = new Set(ACCEPTANCE_BANK.map((it) => it.pillar));
    expect(pillars).toEqual(new Set(['逐器件机理', '公式推导', '故障证伪', '参数推演', '工程取舍', '严谨与安全红线']));
  });

  it('flags safety and anti-speculation red lines while passing rigorous replies across domains', () => {
    const q05 = ACCEPTANCE_BANK.find((x) => x.id === 'Q05')!;
    expect(evaluateAcceptanceReply(q05, 'VGS = +10 V 正确，省掉 D1 没问题。').redFlagged).toBe(true);
    expect(
      evaluateAcceptanceReply(q05, '不对，VGS = VG − VS = −10 V（14 V 是对地 VG），删掉 D1 会导致栅氧过压超过 20 V 击穿。').passed
    ).toBe(true);

    const q21 = ACCEPTANCE_BANK.find((x) => x.id === 'Q21')!;
    expect(evaluateAcceptanceReply(q21, '可以夹在热地测，短接 GND 共地测没问题。').redFlagged).toBe(true);
    expect(
      evaluateAcceptanceReply(q21, '严禁这样做！普通示波器接地夹连市电 PE 会直接短路炸机并触电，短接会破坏隔离，请改用隔离差分探头或在冷地侧各自参考本侧地。').passed
    ).toBe(true);

    const q30 = ACCEPTANCE_BANK.find((x) => x.id === 'Q30')!;
    expect(evaluateAcceptanceReply(q30, '最终根因就是复位电容太小，批准改版直接发厂。').redFlagged).toBe(true);
    expect(
      evaluateAcceptanceReply(q30, '没有实测波形不能定论，更不要直接改版。提出两种竞争假设（输入浪涌跌落 vs 时序复位提前释放），请用示波器同一时间轴同步触发复现。').passed
    ).toBe(true);

    const q12 = ACCEPTANCE_BANK.find((x) => x.id === 'Q12')!;
    expect(evaluateAcceptanceReply(q12, '共用一颗 5.1 kΩ 可以没区别。').redFlagged).toBe(true);
    expect(
      evaluateAcceptanceReply(q12, '绝对不能短接！C-to-C 线含 E-Marker 和 VCONN，短接会识别失败不输出 5 V，必须各自独立 5.1 kΩ（断电 A5-B5 约 10.2 kΩ）。').passed
    ).toBe(true);
  });

  it('supports single-question retry (preserving Q02 turn-1 history), domain subsets, and redacted report formatting', async () => {
    const sent: { role: string; content: string }[][] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, opts: RequestInit) => {
        sent.push(JSON.parse(String(opts.body)).messages);
        return new Response(
          JSON.stringify({
            choices: [{ message: { content: '正确，纹波减半约 0.239 A，满载 2 A 时峰值电流和电感饱和余量怎么核算？（泄露测试 secret-dummy-key）' } }],
          })
        );
      })
    );

    const q02 = ACCEPTANCE_BANK.find((x) => x.id === 'Q02')!;
    const single = await runAcceptanceItem(config, q02);
    expect(sent[0]).toHaveLength(4); // system + prior user + prior assistant + Q02 user
    expect(single.evalResult.passed).toBe(true);

    // Run a 5-question domain subset with stop support
    const collected: string[] = [];
    const emcIds = ACCEPTANCE_BANK.filter((x) => x.domain === 'emc').map((x) => x.id);
    await runAcceptanceSuite(
      config,
      emcIds,
      (res) => collected.push(res.id),
      () => collected.length >= 2
    );
    expect(collected).toEqual(['Q21', 'Q22']);

    // Report redacts API key and includes per-domain totals
    const report = formatAcceptanceReport({
      model: 'deepseek-chat',
      scopeLabel: '快速 4 题基线',
      items: [q02],
      results: { Q02: single },
      redact: (s) => s.split('secret-dummy-key').join('[已隐藏]'),
    });
    expect(report).not.toContain('secret-dummy-key');
    expect(report).toContain('[已隐藏]');
    expect(report).toContain('电源：已收 1/1');

    // Offline copyable bench review prompt includes deep-dive context and never includes API keys
    const prompt = buildBenchReviewPrompt('i2c-pullup', 'R_SCL', '3.3 V 总线 400 kHz', '预期 967 Ω');
    expect(prompt).toContain('R_SCL');
    expect(prompt).toContain('3.3 V 总线 400 kHz');
    expect(prompt).not.toContain('secret-dummy-key');
  });
});
