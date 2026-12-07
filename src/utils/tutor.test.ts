import { describe, it, expect } from 'vitest';
import {
  answerOfflineQuestion,
  buildCopyableHandoffPrompt,
  cleanTutorReplyText,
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
    expect(roleAnswer).toContain('生活类比');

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
    expect(clean).toContain('Vout = Vin × R2 / R1+R2');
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
});
