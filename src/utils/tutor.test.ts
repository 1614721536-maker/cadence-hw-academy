import { describe, it, expect } from 'vitest';
import {
  answerOfflineQuestion,
  buildCopyableHandoffPrompt,
  buildTutorSystemPrompt,
  cleanTutorReplyText,
  isCustomNumericQuery,
  resolveStudyContext,
} from './tutor';

describe('hardware tutor engine', () => {
  it('resolves live context for core circuits, lessons, and projects', () => {
    const circuitCtx = resolveStudyContext({
      section: 'circuits',
      lessonId: 's0-1',
      circuitBlockId: 'buck-basic',
      projectId: 'proj-l0',
    });
    expect(circuitCtx.title).toContain('Buck');
    expect(circuitCtx.quickPrompts.length).toBeGreaterThanOrEqual(3);

    const lessonCtx = resolveStudyContext({
      section: 'curriculum',
      lessonId: 's0-3',
      circuitBlockId: null,
      projectId: 'proj-l0',
    });
    expect(lessonCtx.title).toContain('0.3');

    const projCtx = resolveStudyContext({
      section: 'projects',
      lessonId: 's0-1',
      circuitBlockId: null,
      projectId: 'proj-l0',
    });
    expect(projCtx.title).toContain('Level 0');
  });

  it('answers context-aware questions offline without API key', () => {
    const roleAnswer = answerOfflineQuestion('不加这个电路会出什么问题？', {
      section: 'circuits',
      lessonId: 's0-1',
      circuitBlockId: 'pmos-reverse',
      projectId: 'proj-l0',
    });
    expect(roleAnswer).toContain('PMOS 防反接');
    expect(roleAnswer).toContain('反接');

    const formulaAnswer = answerOfflineQuestion('这里面电阻怎么算？', {
      section: 'circuits',
      lessonId: 's0-1',
      circuitBlockId: 'bjt-switch',
      projectId: 'proj-l0',
    });
    expect(formulaAnswer).toContain('强制 β');
    expect(formulaAnswer).toContain('算例');
  });

  it('retrieves global DRC errors and circuits offline', () => {
    const drcReply = answerOfflineQuestion('ALG0036 报错怎么修？', {
      section: 'dashboard',
      lessonId: 's0-1',
      circuitBlockId: null,
      projectId: 'proj-l0',
    });
    expect(drcReply).toContain('ALG0036');

    const i2cReply = answerOfflineQuestion('为什么 I2C 总线必须接上拉电阻？', {
      section: 'dashboard',
      lessonId: 's0-1',
      circuitBlockId: null,
      projectId: 'proj-l0',
    });
    expect(i2cReply).toContain('I2C');
    expect(i2cReply).toContain('上拉');

    const compareReply = answerOfflineQuestion('LDO 和 Buck 降压到底什么时候用哪个？', {
      section: 'dashboard',
      lessonId: 's0-1',
      circuitBlockId: null,
      projectId: 'proj-l0',
    });
    expect(compareReply).toContain('LDO');
    expect(compareReply).toContain('Buck');

    // Cross-topic question while viewing Buck should still retrieve I2C instead of hijacking to Buck
    const crossTopicReply = answerOfflineQuestion('为什么 I2C 总线必须接上拉电阻？', {
      section: 'circuits',
      lessonId: 's0-1',
      circuitBlockId: 'buck-basic',
      projectId: 'proj-l0',
    });
    expect(crossTopicReply).toContain('I2C');
    expect(crossTopicReply).toContain('上拉');
  });

  it('builds a clean copyable handoff prompt with current learning context', () => {
    const prompt = buildCopyableHandoffPrompt('为什么需要稳压管？', {
      section: 'circuits',
      lessonId: 's0-1',
      circuitBlockId: 'pmos-reverse',
      projectId: 'proj-l0',
    });
    expect(prompt).toContain('PMOS 防反接');
    expect(prompt).toContain('为什么需要稳压管？');
  });

  it('strips noisy Markdown and LaTeX syntax from live AI replies', () => {
    const dirty = '### **核心公式**\n---\n$$V_{out} = V_{in} \\times \\frac{R2}{R1+R2}$$\n- 阻值约 `10k` \\Omega';
    const clean = cleanTutorReplyText(dirty);
    expect(clean).not.toContain('###');
    expect(clean).not.toContain('**');
    expect(clean).not.toContain('$$');
    expect(clean).not.toContain('\\frac');
    expect(clean).toContain('Vout = Vin × R2 / (R1+R2)');
    expect(clean).toContain('• 阻值约 10k Ω');
  });

  it('handles beginner "explain simpler" follow-up cleanly', () => {
    const simpler = answerOfflineQuestion('还是没懂，换个更简单的比喻', {
      section: 'circuits',
      lessonId: 's0-1',
      circuitBlockId: 'buck-basic',
      projectId: 'proj-l0',
    });
    expect(simpler).toContain('生活类比');
    expect(simpler).toContain('2 步');
  });

  it('resolves and explains live Quiz question context offline', () => {
    const quizCtx = resolveStudyContext({
      section: 'quiz',
      lessonId: 's0-1',
      circuitBlockId: null,
      projectId: 'proj-l0',
      quizQuestionId: 'q0-1',
    });
    expect(quizCtx.badge).toContain('自测题');

    const quizAnswer = answerOfflineQuestion('用 3 句大白话讲透这道题', {
      section: 'quiz',
      lessonId: 's0-1',
      circuitBlockId: null,
      projectId: 'proj-l0',
      quizQuestionId: 'q0-1',
    });
    expect(quizAnswer).toContain('一句话说白答案');
    expect(quizAnswer).toContain('核心原理解析');
  });

  it('builds grounded engineering system prompts with real component context and multimeter guidance', () => {
    const ctx = {
      section: 'circuits' as const,
      lessonId: 's0-1',
      circuitBlockId: 'pmos-reverse' as const,
      projectId: 'proj-l0',
    };
    const practicalPrompt = buildTutorSystemPrompt('稳压管在这里起什么作用？', ctx, 'practical');
    expect(practicalPrompt).toContain('核心器件清单');
    expect(practicalPrompt).toContain('每个器件为什么放这');
    expect(practicalPrompt).toContain('工作原理');
    expect(practicalPrompt).toContain('代入、单位和近似前提');
    expect(practicalPrompt).not.toContain('带数字走一遍电路');
    expect(practicalPrompt).toContain('严禁只用生活比喻');

    const perPartReply = answerOfflineQuestion('每个器件为什么放这？逐个讲作用和删掉的后果', ctx);
    expect(perPartReply).toContain('每个器件为什么放在这里');
    expect(perPartReply).toContain('删掉或画错');

    const deepPrompt = buildTutorSystemPrompt('底层边界机理是什么？', ctx, 'deep');
    expect(deepPrompt).toContain('深度原理模式');
    expect(deepPrompt).toContain('边界条件与失效机理');

    const benchReply = answerOfflineQuestion('拿到实板，万用表测哪几个脚判断好坏？', ctx);
    expect(benchReply).toContain('实板万用表排查要点');
    expect(benchReply).toContain('PMOS 防反接');
  });

  it('resolves and answers embedded Bring-up context questions offline', () => {
    const bringupCtx = resolveStudyContext({
      section: 'cheatsheet',
      lessonId: 's0-1',
      circuitBlockId: null,
      projectId: 'proj-l0',
      cheatsheetTab: 'bringup',
    });
    expect(bringupCtx.badge).toContain('Bring-up');
    expect(bringupCtx.quickPrompts.length).toBeGreaterThanOrEqual(4);

    const bitOpsReply = answerOfflineQuestion('代码里 volatile 和 |= 位操作是干嘛的？', {
      section: 'cheatsheet',
      lessonId: 's0-1',
      circuitBlockId: null,
      projectId: 'proj-l0',
      cheatsheetTab: 'bringup',
    });
    expect(bitOpsReply).toContain('Bring-up 速查');
    expect(bitOpsReply).toContain('volatile');
  });

  it('keeps SYS-03 voltage range questions on the right sheet without overriding explicit parts', () => {
    const ctx = {
      section: 'composite' as const, lessonId: 's0-1', circuitBlockId: null,
      compositeCircuitId: 'comp-ate-prog-port' as const, projectId: 'proj-l0',
    };
    for (const question of ['1.2V 档能用吗', '切到 1.2 V 档会怎样？', '1.2伏能用吗', 'LVC1T45 和 AXC1T45 怎么选？']) {
      const answer = answerOfflineQuestion(question, ctx);
      expect(answer).toContain('SYS-03');
      expect(answer).toContain('U4 ·');
      expect(answer).toContain('1.65');
      expect(answer).toContain('SN74AXC1T45');
      const prompt = buildTutorSystemPrompt(question, ctx);
      expect(prompt).toContain('【聚焦】U4');
      expect(prompt).toContain('DIR');
    }
    expect(resolveStudyContext(ctx, 'U2 在 1.2 V 档怎么稳压？').summaryText).toContain('【聚焦】U2\n');
    expect(resolveStudyContext(ctx, '11.2V 能用吗？').summaryText).not.toContain('【聚焦】U4');
    expect(answerOfflineQuestion('U99 在 1.2 V 档能用吗？', ctx)).toContain('未列出 U99');
  });

  it('resolves and answers dedicated advanced composite schematic questions offline', () => {
    const compCtx = {
      section: 'composite' as const,
      lessonId: 's0-1',
      circuitBlockId: null,
      compositeCircuitId: 'comp-power-tree-24v' as const,
      projectId: 'proj-l0',
    };
    const resolved = resolveStudyContext(compCtx);
    expect(resolved.badge).toContain('进阶整图');
    expect(resolved.summaryText).toContain('独立设计目标');

    const designReply = answerOfflineQuestion('从空白原理图独立设计怎么画？', compCtx);
    expect(designReply).toContain('从零独立设计路径');
    expect(designReply).toContain('第 1 步');

    const partReply = answerOfflineQuestion('删掉 FB1 会怎样？', compCtx);
    expect(partReply).toContain('FB1');
    expect(partReply).toContain('删掉会怎样');
    expect(partReply).not.toContain('**');
    expect(partReply).not.toContain('`');

    // Word boundary check: asking about R10 must NOT falsely match R1
    const nonMatch = answerOfflineQuestion('删掉 R10 会怎样？', compCtx);
    expect(nonMatch).not.toContain('D2 / R1');

    // Global offline retrieval from Dashboard finds senior-level composite concepts (SYS-09 Spirito)
    const spiritoReply = answerOfflineQuestion('Spirito 效应和 DC SOA 是什么？', {
      section: 'dashboard',
      lessonId: 's0-1',
      circuitBlockId: null,
      projectId: 'proj-l0',
    });
    expect(spiritoReply).toContain('SYS-09');
    expect(spiritoReply).not.toContain('**');
  });

  it('resolves and answers senior engineering topic questions offline without markdown leaks', () => {
    const seniorCtx = {
      section: 'senior' as const,
      lessonId: 's0-1',
      circuitBlockId: null,
      seniorTopicId: 'sr-bode-stability' as const,
      projectId: 'proj-l0',
    };
    const resolved = resolveStudyContext(seniorCtx);
    expect(resolved.badge).toContain('高级专题');
    expect(resolved.summaryText).toContain('SR-01');
    expect(resolved.quickPrompts.length).toBeGreaterThanOrEqual(4);

    const eqReply = answerOfflineQuestion('这些核心公式和工程红线在实际审图与调试中怎么落地？', seniorCtx);
    expect(eqReply).toContain('核心定量公式');
    expect(eqReply).not.toContain('**');
    expect(eqReply).not.toContain('`');

    const sopReply = answerOfflineQuestion('在实验室或仿真里按什么 SOP 一步步定位与验证本专题？', seniorCtx);
    expect(sopReply).toContain('实测与仿真 SOP');
    expect(sopReply).not.toContain('**');

    const dashCtx = {
      section: 'dashboard' as const,
      lessonId: 's0-1',
      circuitBlockId: null,
      projectId: 'proj-l0',
    };
    const bodeReply = answerOfflineQuestion('Bode 图 RHPZ 相位裕度', dashCtx);
    expect(bodeReply).toContain('SR-01');
    expect(bodeReply).not.toContain('**');

    const wccaReply = answerOfflineQuestion('WCCA 最坏情况 DFMEA', dashCtx);
    expect(wccaReply).toContain('SR-06');
    expect(wccaReply).not.toContain('**');

    const deratingReply = answerOfflineQuestion('WCCA 降额', dashCtx);
    expect(deratingReply).toContain('SR-06');

    const seniorCases: [string, string][] = [
      ['DDR3 Fly-by VTT 背钻', 'SR-02'],
      ['PDN 目标阻抗 反谐振峰 结温', 'SR-03'],
      ['EMC 暗室整改 辐射超标', 'SR-04'],
      ['ESD EFT Surge 抗扰度 电气间隙', 'SR-05'],
      ['GDT 退耦 续流 安规', 'SR-05'],
    ];
    for (const [query, expectedCode] of seniorCases) {
      const reply = answerOfflineQuestion(query, dashCtx);
      expect(reply, `query "${query}" should retrieve ${expectedCode}`).toContain(expectedCode);
      expect(reply).not.toContain('**');
      expect(reply).not.toContain('`');
    }

    // Cross-topic jump while viewing SR-01 should retrieve SR-06 instead of staying locked on SR-01
    const crossSenior = answerOfflineQuestion('WCCA 最坏情况 DFMEA', seniorCtx);
    expect(crossSenior).toContain('SR-06');
  });

  it('v73: flags custom numeric recalculation queries transparently in offline mode without falsely warning static questions', () => {
    expect(isCustomNumericQuery('如果输入改成 12V、负载 4A，Buck 怎么重算？')).toBe(true);
    expect(isCustomNumericQuery('把上拉电阻换成 4.7kΩ 后上升时间多少？')).toBe(true);
    expect(isCustomNumericQuery('为什么这里用 10kΩ 下拉电阻？')).toBe(false);
    expect(isCustomNumericQuery('讲清这套电路的工作原理')).toBe(false);

    const buckCtx = {
      section: 'circuits' as const,
      lessonId: 's0-1',
      circuitBlockId: 'buck-basic' as const,
      projectId: 'proj-l0',
    };
    const customReply = answerOfflineQuestion('如果输入改成 18V、负载改成 4A，Buck 怎么重算？', buckCtx);
    expect(customReply).toContain('离线模式边界提示');
    expect(customReply).toContain('50 电路推演');

    const staticReply = answerOfflineQuestion('为什么这里用 10kΩ 下拉电阻？', buckCtx);
    expect(staticReply).not.toContain('离线模式边界提示');
  });
});
