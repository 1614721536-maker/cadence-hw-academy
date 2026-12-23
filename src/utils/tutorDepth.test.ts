import { afterEach, describe, expect, it, vi } from 'vitest';
import { LESSONS } from '../data/curriculum';
import { LESSON_DEEP_DIVES } from '../data/lessonDeepDives';
import { CIRCUIT_BLOCKS } from '../data/circuitBlocks';
import { COMPOSITE_CIRCUITS } from '../data/compositeCircuits';
import { COMPOSITE_SINGLE_PARTS } from '../data/compositePartValues';
import { LEVEL_ZERO_BOM } from '../data/levelZeroBom';
import { LABS } from '../data/engineeringLabs';
import { PROJECTS } from '../data/projects';
import {
  answerOfflineQuestion, askRemoteTutor, askRemoteTutorDetailed, buildCopyableHandoffPrompt, buildTutorSystemPrompt,
  cleanTutorReplyText, compareTutorReply, getWebSearchSupport, resolveStudyContext, type StudyContext,
} from './tutor';

const pm: StudyContext = {
  section: 'circuits', circuitBlockId: 'pmos-reverse', lessonId: 's0-1', projectId: 'proj-l0',
};
const sys: StudyContext = { ...pm, section: 'composite', compositeCircuitId: 'comp-power-tree-24v' };
const all = '我想吃透每个器件的作用和工作原理';
afterEach(() => vi.unstubAllGlobals());

describe('按当前学习内容回答', () => {
  it('单件追问命中保险丝，整图讲到反接和最后一件', () => {
    const single = answerOfflineQuestion('F1 有什么作用？', pm);
    expect(single).toContain('F1');
    expect(single).toMatch(/过流|短路/);
    const full = answerOfflineQuestion(all, pm);
    for (const term of ['Q1','D1','R1','F1','反接']) expect(full).toContain(term);
    expect(full).toMatch(/1\.4\s*mA/);
    expect(full).not.toContain('生活类比');
  });

  it('把当前页的器件、工况和讲解要求一起交给外部导师', () => {
    const prompt = buildCopyableHandoffPrompt(all, sys);
    for (const word of ['R6','R7','C6','FB1','24V','逐个','开路','测点',all]) {
      expect(prompt).toContain(word);
    }
    expect(prompt).not.toContain('apiKey');
    const system = buildTutorSystemPrompt(all, pm);
    expect(system).not.toMatch(/320～550|500～850|学生问选型.*再展开/);
    for (const word of ['F1','反接','逐个','推断','实测','单位']) expect(system).toContain(word);
  });

  it('每节系统课都能问到深度内容，不只返回学习目标', () => {
    for (const lesson of LESSONS) {
      const ctx: StudyContext = { ...pm, section:'curriculum', lessonId: lesson.id };
      const deep = LESSON_DEEP_DIVES[lesson.id];
      const reply = answerOfflineQuestion(resolveStudyContext(ctx).quickPrompts[0], ctx);
      expect(reply, lesson.id).toContain(deep.coreMechanism.replace(/[*\x60]/g,'').slice(0,28));
      expect(buildTutorSystemPrompt(all,ctx)).toContain(deep.benchChecklist[0]);
    }
    const s01 = LESSONS.find((l) => l.id === 's0-1')!;
    const ctx: StudyContext = { ...pm, section:'curriculum', lessonId: s01.id };
    const concept = s01.concepts[0];
    const focused = answerOfflineQuestion('讲清知识点「'+concept.title+'」的底层原理',ctx);
    expect(focused).toContain('限流电阻');
    expect(focused).toContain('分压电阻');
    expect(focused).not.toContain(s01.concepts[1].title);

    const f1 = LESSONS[0];
    const f1Ctx: StudyContext = { ...pm, section:'curriculum', lessonId: f1.id };
    const f1Focused = answerOfflineQuestion('讲清知识点「'+f1.concepts[0].title+'」的底层原理', f1Ctx);
    expect(f1Focused).toContain('KCL');
    expect(f1Focused).not.toContain(f1.concepts[1].title);
  });

  it('整页快捷入口在 50 个单元、12 张整图和实战板上均有完整数据', () => {
    for (const block of CIRCUIT_BLOCKS) {
      const ctx = { ...pm, circuitBlockId:block.id };
      const resolved = resolveStudyContext(ctx);
      const answer = answerOfflineQuestion(resolved.quickPrompts[0],ctx);
      expect(answer, block.id).not.toContain('没有直接命中');
      expect(resolved.partOptions?.length,block.id).toBeGreaterThanOrEqual(block.keyParts.length);
      for (const option of resolved.partOptions ?? []) {
        expect(answer.toUpperCase(), block.id + ' ' + option.target).toContain(option.target.toUpperCase());
      }
    }
    for (const comp of COMPOSITE_CIRCUITS) {
      const ctx = { ...sys, compositeCircuitId:comp.id };
      const resolved = resolveStudyContext(ctx);
      const answer = answerOfflineQuestion(resolved.quickPrompts[0],ctx);
      const parts = COMPOSITE_SINGLE_PARTS[comp.id];
      expect(resolved.partOptions?.length,comp.id).toBeGreaterThanOrEqual(parts.length);
      for (const option of resolved.partOptions ?? []) {
        expect(answer.toUpperCase(), comp.id + ' ' + option.target).toContain(option.target.toUpperCase());
      }
    }
    const project = { ...pm, section:'projects' as const };
    const answer = answerOfflineQuestion(all,project);
    for (const part of LEVEL_ZERO_BOM) expect(answer).toContain(part.ref);
    expect(buildCopyableHandoffPrompt('C5 的作用', project)).toContain('KEY_SIG');
  });

  it('单件选择框发出的每个问题都能经过实际路由并定位到本页', () => {
    const sheets: StudyContext[] = [
      ...CIRCUIT_BLOCKS.map(b => ({...pm, circuitBlockId:b.id})),
      ...COMPOSITE_CIRCUITS.map(c => ({...sys, compositeCircuitId:c.id})),
      ...PROJECTS.map(p => ({...pm, section:'projects' as const, projectId:p.id})),
      ...LABS.filter(l => l.designGuide).map(l => ({...pm, section:'labs' as const, labId:l.id})),
    ];
    const misses: string[] = [];
    for (const ctx of sheets) {
      const resolved = resolveStudyContext(ctx);
      for (const { target } of resolved.partOptions ?? []) {
        const question = '请讲清 ' + target + ' 的作用、取值、删掉的后果和测法。';
        const reply = answerOfflineQuestion(question, ctx);
        if (!reply.toUpperCase().includes(target.toUpperCase()) ||
            /没有直接命中|清单没有|未列出|undefined|NaN/.test(reply) ||
            (ctx.section === 'circuits' && !reply.includes(resolved.title))) {
          misses.push(resolved.title.slice(0,12) + ' / ' + target + ' / ' + reply.slice(0,32));
        }
      }
    }
    expect(misses).toEqual([]);
  });

  it('当模型只说了前两件时可以直接查看课件补讲', () => {
    const check = compareTutorReply(all, 'Q1 和 D1 的作用。R10 另说。', pm);
    expect(check?.label).toContain('F1');
    expect(check?.label).toContain('R1');
    expect(check?.text).toContain('F1');
    expect(check?.text).toContain('1.4');
    expect(compareTutorReply('R1 为什么要接地？','R1 下拉。',pm)).toBeUndefined();

    const buckCtx: StudyContext = { ...pm, circuitBlockId: 'buck-basic' };
    const buckCheck = compareTutorReply(all, '已讲 U1、CIN、L1 和 CBST。', buckCtx);
    expect(buckCheck?.label).not.toContain('C_BST');
    expect(buckCheck?.label).toContain('R_EN1');
  });

  it('保留分压、增益表达式的运算顺序', () => {
    expect(cleanTutorReplyText(String.raw`\frac{Vin-Vf}{R1+R2}`)).toBe('(Vin-Vf) / (R1+R2)');
  });

  it.each(['gemini','openai-compat'] as const)('通过 %s 发送足够的课件依据并提示截断', async provider => {
    const fetchMock = vi.fn(async (_url: string, _options: RequestInit) => ({
      ok:true, json:async () => provider === 'gemini'
        ? {candidates:[{content:{parts:[{text:'已讲 Q1'}]},finishReason:'MAX_TOKENS'}]}
        : {choices:[{message:{content:'已讲 Q1'},finish_reason:'length'}]},
    }));
    vi.stubGlobal('fetch', fetchMock);
    const reply = await askRemoteTutor(all, [], pm, {provider,model:'test',baseUrl:'https://example.invalid',apiKey:'test-only'});
    const body = JSON.parse(String(fetchMock.mock.calls[0][1].body));
    expect(body.generationConfig?.maxOutputTokens ?? body.max_tokens).toBeGreaterThanOrEqual(4096);
    const instruction = body.system_instruction?.parts[0].text ?? body.messages[0].content;
    expect(instruction).toContain('F1');
    expect(instruction).toContain('逐个');
    expect(reply).toContain('已讲 Q1');
    expect(reply).toContain('截断');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('允许补充通用标准知识且支持 Gemini / OpenRouter 原生联网检索并过滤不安全链接', async () => {
    const prompt = buildTutorSystemPrompt('USB-C 公头脚位怎么定义？', sys, 'practical', true);
    expect(prompt).toContain('通用标准/背景知识');
    expect(prompt).toContain('实时联网搜索');

    expect(getWebSearchSupport({ provider: 'gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1beta', model: 'gemini-flash-latest' }).mode).toBe('gemini');
    expect(getWebSearchSupport({ provider: 'openai-compat', baseUrl: 'https://openrouter.ai/api/v1', model: 'deepseek/deepseek-chat' }).mode).toBe('openrouter');
    expect(getWebSearchSupport({ provider: 'openai-compat', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat' }).supported).toBe(false);

    // 1. Gemini native google_search + groundingChunks citation extraction & XSS filtering
    const geminiFetch = vi.fn(async (_url: string, _options: RequestInit) => ({
      ok: true,
      json: async () => ({
        candidates: [{
          finishReason: 'STOP',
          content: { parts: [{ text: 'USB-C 公头仅有一根 CC 与一根 VCONN。' }] },
          groundingMetadata: {
            groundingChunks: [
              { web: { uri: 'https://www.usb.org/spec', title: 'USB-IF Spec' } },
              { web: { uri: 'https://www.usb.org/spec', title: 'Duplicate Spec' } },
              { web: { uri: 'javascript:alert(1)', title: 'Bad Link' } },
            ],
          },
        }],
      }),
    }));
    vi.stubGlobal('fetch', geminiFetch);
    const gRes = await askRemoteTutorDetailed('USB-C 公头脚位？', [], sys, {
      provider: 'gemini',
      baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
      model: 'gemini-flash-latest',
      apiKey: 'AIza-test',
      webSearch: true,
    });
    const gBody = JSON.parse(String(geminiFetch.mock.calls[0][1].body));
    expect(gBody.tools).toEqual([{ google_search: {} }]);
    expect(gRes.searched).toBe(true);
    expect(gRes.sources).toEqual([{ title: 'USB-IF Spec', url: 'https://www.usb.org/spec' }]);

    // 2. OpenRouter :online suffix + headers + url_citation parsing
    const orFetch = vi.fn(async (_url: string, _options: RequestInit) => ({
      ok: true,
      json: async () => ({
        choices: [{
          finish_reason: 'stop',
          message: {
            content: '已联网检索 USB-C 规范。',
            annotations: [
              { type: 'url_citation', url_citation: { url: 'https://www.ti.com/lit/slva842', title: 'TI USB-C Guide' } },
            ],
          },
        }],
      }),
    }));
    vi.stubGlobal('fetch', orFetch);
    const orRes = await askRemoteTutorDetailed('查一下 USB-C 线缆', [], sys, {
      provider: 'openai-compat',
      baseUrl: 'https://openrouter.ai/api/v1',
      model: 'deepseek/deepseek-chat',
      apiKey: 'sk-or-test',
      webSearch: true,
    });
    const orInit = orFetch.mock.calls[0][1];
    const orBody = JSON.parse(String(orInit.body));
    expect(orBody.model).toBe('deepseek/deepseek-chat:online');
    expect((orInit.headers as Record<string, string>)['HTTP-Referer']).toBeTruthy();
    expect(orRes.searched).toBe(true);
    expect(orRes.sources).toEqual([{ title: 'TI USB-C Guide', url: 'https://www.ti.com/lit/slva842' }]);

    // 3. Pure inference API (DeepSeek official) ignores webSearch flag so it never triggers HTTP 400
    const dsFetch = vi.fn(async (_url: string, _options: RequestInit) => ({
      ok: true,
      json: async () => ({
        choices: [{ finish_reason: 'stop', message: { content: '按通用 USB-C 标准讲解。' } }],
      }),
    }));
    vi.stubGlobal('fetch', dsFetch);
    const dsRes = await askRemoteTutorDetailed('USB-C 公头脚位', [], sys, {
      provider: 'openai-compat',
      baseUrl: 'https://api.deepseek.com/v1',
      model: 'deepseek-chat',
      apiKey: 'sk-ds-test',
      webSearch: true,
    });
    const dsBody = JSON.parse(String(dsFetch.mock.calls[0][1].body));
    expect(dsBody.model).toBe('deepseek-chat');
    expect(dsBody.enable_search).toBeUndefined();
    expect(dsBody.tools).toBeUndefined();
    expect(dsRes.searched).toBe(false);
  });
});
