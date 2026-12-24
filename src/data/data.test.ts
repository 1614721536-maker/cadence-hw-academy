import { describe, it, expect } from 'vitest';
import { STAGES, LESSONS } from './curriculum';
import { CIRCUIT_BLOCKS } from './circuitBlocks';
import { COMPOSITE_CIRCUITS } from './compositeCircuits';
import { COMPOSITE_DESIGN_GUIDES } from './compositeDesignGuides';
import { SENIOR_TOPICS } from './seniorTopics';
import { LESSON_DEEP_DIVES } from './lessonDeepDives';
import { PROJECTS } from './projects';
import { ORCAD_CHEATS, ALLEGRO_CHEATS, ENV_TEMPLATE, DRC_ERRORS } from './cheatsheet';
import { BRINGUP_GUIDES } from './bringup';
import { COMPONENT_SELECTION_GUIDES } from './componentSelection';
import { QUIZ_QUESTIONS } from './quiz';
import { FOUNDATION_LESSONS } from './foundationLessons';

describe('curriculum data integrity', () => {
  it('has 8 stages (Stage 0..7) and 42 unique lessons (12 in Stage 0, 4 in Stages 1..6, 6 in Stage 7)', () => {
    expect(STAGES).toHaveLength(8);
    expect(LESSONS).toHaveLength(42);

    const lessonIds = new Set(LESSONS.map((l) => l.id));
    expect(lessonIds.size).toBe(42);

    for (const stage of STAGES) {
      const stageLessons = LESSONS.filter((l) => l.stageId === stage.id);
      const expectedCount = stage.number === 0 ? 12 : stage.number === 7 ? 6 : 4;
      expect(stageLessons).toHaveLength(expectedCount);
    }
  });

  it('ensures every lesson has complete structured content', () => {
    const bannedMetaphors = ['水池', '水库', '溢洪道', '水龙头', '游泳池', '菜市场', '小蹦床', '水管', '水桶', '蓄水池', '交通警察', '补水'];
    for (const lesson of LESSONS) {
      expect(lesson.objectives.length).toBeGreaterThan(0);
      expect(lesson.concepts.length).toBeGreaterThan(0);
      expect(lesson.cadenceSteps.length).toBeGreaterThan(0);
      expect(lesson.pitfalls.length).toBeGreaterThan(0);
      expect(lesson.practiceTask.trim().length).toBeGreaterThan(0);
      expect(LESSON_DEEP_DIVES[lesson.id], `missing deep dive for ${lesson.id}`).toBeDefined();
      expect(
        LESSON_DEEP_DIVES[lesson.id].keyQuestions.length,
        `${lesson.id} should have at least 2 deep-dive keyQuestions`
      ).toBeGreaterThanOrEqual(2);

      const lessonText = [
        lesson.summary,
        ...lesson.concepts.map((c) => [c.body, ...(c.mechanism ?? []), c.whyNotSimple ?? ''].join('\n')),
      ].join('\n');
      for (const word of bannedMetaphors) {
        expect(lessonText, `${lesson.id} contains banned metaphor "${word}"`).not.toContain(word);
      }
    }
  });

  it('has 12 complete integrated composite multi-module circuits with valid sub-block links and deep design guides', () => {
    expect(COMPOSITE_CIRCUITS).toHaveLength(12);
    const validUnitIds = new Set(CIRCUIT_BLOCKS.map((b) => b.id));
    const compIds = new Set(COMPOSITE_CIRCUITS.map((c) => c.id));
    expect(compIds.size).toBe(12);
    const bannedMetaphors = [
      '水池',
      '水库',
      '溢洪道',
      '水龙头',
      '游泳池',
      '菜市场',
      '小蹦床',
      '水管',
      '水桶',
      '蓄水池',
      '交通警察',
      '补水',
      '海绵',
    ];

    for (const comp of COMPOSITE_CIRCUITS) {
      expect(comp.subBlocks.length).toBeGreaterThanOrEqual(4);
      expect(comp.traces.length).toBeGreaterThanOrEqual(2);
      expect(comp.interfaceTraps.length).toBeGreaterThanOrEqual(2);
      expect(comp.blindReadStrategy.length).toBeGreaterThanOrEqual(3);
      expect(comp.debugOrder.length).toBeGreaterThanOrEqual(3);
      for (const sb of comp.subBlocks) {
        if (sb.linkedCircuitId) {
          expect(validUnitIds.has(sb.linkedCircuitId), `${comp.id} -> ${sb.linkedCircuitId}`).toBe(true);
        }
      }
      const sbIds = new Set(comp.subBlocks.map((s) => s.id));
      for (const tr of comp.traces) {
        for (const bid of tr.highlightBlockIds) {
          expect(sbIds.has(bid), `${comp.id} trace ${tr.id} -> ${bid}`).toBe(true);
        }
      }

      const guide = COMPOSITE_DESIGN_GUIDES[comp.id];
      expect(guide, `missing design guide for ${comp.id}`).toBeDefined();
      expect(guide.designGoal.trim().length).toBeGreaterThan(25);
      expect(guide.architectureWhy.length).toBeGreaterThanOrEqual(3);
      expect(guide.stateWalkthrough.length).toBeGreaterThanOrEqual(5);
      expect(guide.designFromScratch.length).toBeGreaterThanOrEqual(6);
      expect(guide.componentMatrix.length).toBeGreaterThanOrEqual(9);
      expect(guide.pcbLayoutRules.length).toBeGreaterThanOrEqual(5);
      expect(guide.selfDesignChallenges.length).toBeGreaterThanOrEqual(3);

      const fullText = JSON.stringify({ comp, guide });
      for (const word of bannedMetaphors) {
        expect(fullText, `${comp.id} contains banned metaphor "${word}"`).not.toContain(word);
      }
    }
  });
});

describe('circuit blocks data integrity', () => {
  it('has 50 unique deep core circuits across 5 categories with formulas and worked examples', () => {
    expect(CIRCUIT_BLOCKS).toHaveLength(50);
    const ids = new Set(CIRCUIT_BLOCKS.map((b) => b.id));
    expect(ids.size).toBe(50);

    const categories = new Set(CIRCUIT_BLOCKS.map((b) => b.category));
    expect(categories.size).toBe(5);

    const difficulties = new Set(CIRCUIT_BLOCKS.map((b) => b.difficulty));
    expect(difficulties.size).toBe(3);

    for (const block of CIRCUIT_BLOCKS) {
      expect(block.beginnerGuide).toBeDefined();
      expect(block.beginnerGuide?.plainRole.trim().length).toBeGreaterThan(15);
      expect(block.beginnerGuide?.analogy.trim().length).toBeGreaterThan(10);
      expect(block.beginnerGuide?.stepByStep.length).toBeGreaterThanOrEqual(3);
      expect(block.beginnerGuide?.glossary.length).toBeGreaterThanOrEqual(2);
      expect(block.howItWorks.length).toBeGreaterThanOrEqual(3);
      expect(block.formulas.length).toBeGreaterThanOrEqual(1);
      expect(block.designSpecs.length).toBeGreaterThanOrEqual(2);
      expect(block.keyParts.length).toBeGreaterThan(0);
      expect(block.ifWrong.length).toBeGreaterThan(0);
      expect(block.orcadTip.trim().length).toBeGreaterThan(0);

      // Enforce hardcore engineering style across ALL fields (not only beginnerGuide)
      const bannedMetaphors = [
        '水池',
        '水库',
        '溢洪道',
        '水龙头',
        '游泳池',
        '菜市场',
        '小蹦床',
        '水管',
        '水桶',
        '蓄水池',
        '储水',
        '补水',
      ];
      const fullBlockText = JSON.stringify(block);
      for (const word of bannedMetaphors) {
        expect(fullBlockText, `${block.id} contains banned metaphor "${word}"`).not.toContain(word);
      }
    }

    const globalBanned = ['水池', '水库', '溢洪道', '水龙头', '游泳池', '菜市场', '小蹦床', '水桶', '蓄水池', '储水', '补水', '泄洪'];
    const extraBundles: [string, unknown][] = [
      ['LESSON_DEEP_DIVES', LESSON_DEEP_DIVES],
      ['SENIOR_TOPICS', SENIOR_TOPICS],
      ['QUIZ_QUESTIONS', QUIZ_QUESTIONS],
      ['COMPONENT_SELECTION_GUIDES', COMPONENT_SELECTION_GUIDES],
      ['BRINGUP_GUIDES', BRINGUP_GUIDES],
    ];
    for (const [label, data] of extraBundles) {
      const serialized = JSON.stringify(data);
      for (const word of globalBanned) {
        expect(serialized, `${label} contains banned metaphor "${word}"`).not.toContain(word);
      }
    }
  });

  it('has 6 complete senior engineering topics with valid composite links and equations', () => {
    expect(SENIOR_TOPICS).toHaveLength(6);
    const ids = new Set(SENIOR_TOPICS.map((t) => t.id));
    expect(ids.size).toBe(6);
    const validCompIds = new Set(COMPOSITE_CIRCUITS.map((c) => c.id));
    const validSeniorIds = new Set(SENIOR_TOPICS.map((t) => t.id));

    for (const topic of SENIOR_TOPICS) {
      expect(topic.coreEquations.length).toBeGreaterThanOrEqual(4);
      expect(topic.deepSections.length).toBeGreaterThanOrEqual(4);
      expect(topic.decisionMatrix.rows.length).toBeGreaterThanOrEqual(4);
      expect(topic.labAndSimWorkflow.length).toBeGreaterThanOrEqual(4);
      expect(topic.reviewChecklist.length).toBeGreaterThanOrEqual(6);
      expect(topic.interviewChallenges.length).toBeGreaterThanOrEqual(3);
      for (const cid of topic.relatedCompositeIds) {
        expect(validCompIds.has(cid), `${topic.id} -> ${cid}`).toBe(true);
      }
    }

    for (const [lessonId, deep] of Object.entries(LESSON_DEEP_DIVES)) {
      if (deep.relatedSeniorTopicId) {
        expect(
          validSeniorIds.has(deep.relatedSeniorTopicId),
          `${lessonId} -> ${deep.relatedSeniorTopicId}`
        ).toBe(true);
      }
    }

    // Regression: CCM Boost RHPZ must NOT divide by D (only Buck-Boost / Flyback do)
    const bode = SENIOR_TOPICS.find((t) => t.id === 'sr-bode-stability')!;
    const rhpzEq = bode.coreEquations.find((e) => e.name.includes('RHPZ'))!;
    expect(rhpzEq.expr).toContain('Boost: f_RHPZ = R_LOAD · (1 − D)² / (2π · L)');
    expect(rhpzEq.expr).toContain('Flyback: n² · R_LOAD · (1 − D)² / (2π · L_p · D)');
  });
});

describe('projects data integrity', () => {
  it('has 4 tiered projects covering levels 0, 1, 2, 3', () => {
    expect(PROJECTS).toHaveLength(4);
    expect(PROJECTS.map((p) => p.level)).toEqual([0, 1, 2, 3]);
  });

  it('has globally unique checklist IDs, covers all 4 phases, and includes schematic blocks per project', () => {
    const allCheckIds = new Set<string>();
    const validCircuitBlockIds = new Set(CIRCUIT_BLOCKS.map((b) => b.id));
    const requiredPhases = ['原理图', 'Layout', 'DFM/生产', '上电Debug'] as const;

    for (const project of PROJECTS) {
      expect(project.specs.length).toBeGreaterThan(0);
      expect(project.keyChips.length).toBeGreaterThan(0);
      expect(project.schematicBlocks.length).toBeGreaterThanOrEqual(4);
      expect(project.stackup.length).toBeGreaterThan(0);
      expect(project.cmRules.length).toBeGreaterThan(0);
      expect(project.layoutSteps.length).toBeGreaterThan(0);
      expect(project.checklist.length).toBeGreaterThan(0);

      for (const sb of project.schematicBlocks) {
        expect(sb.connections.length).toBeGreaterThan(0);
        expect(sb.keyValues.length).toBeGreaterThan(0);
        expect(sb.beginnerTrap.trim().length).toBeGreaterThan(0);
        if (sb.circuitBlockId) {
          expect(validCircuitBlockIds.has(sb.circuitBlockId)).toBe(true);
        }
      }

      const phases = new Set(project.checklist.map((item) => item.phase));
      for (const phase of requiredPhases) {
        expect(phases.has(phase)).toBe(true);
      }

      for (const item of project.checklist) {
        expect(allCheckIds.has(item.id)).toBe(false);
        allCheckIds.add(item.id);
      }
    }

    expect(allCheckIds.size).toBe(
      PROJECTS.reduce((sum, p) => sum + p.checklist.length, 0)
    );
  });
});

describe('cheatsheet data integrity', () => {
  it('meets minimum counts and contains valid copy-ready env directives without inline comments', () => {
    expect(ORCAD_CHEATS.length).toBeGreaterThanOrEqual(22);
    expect(ALLEGRO_CHEATS.length).toBeGreaterThanOrEqual(24);
    expect(DRC_ERRORS.length).toBeGreaterThanOrEqual(16);

    expect(ENV_TEMPLATE).toContain('funckey');
    expect(ENV_TEMPLATE).toContain('psmpath');

    const commandLines = ENV_TEMPLATE.split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.startsWith('funckey ') || line.startsWith('set '));

    expect(commandLines.length).toBeGreaterThan(0);
    for (const line of commandLines) {
      expect(line).not.toContain('#');
    }
  });

  it('has unique IDs across all cheat, DRC, and Bring-up entries with complete fields', () => {
    const ids = [
      ...ORCAD_CHEATS.map((c) => c.id),
      ...ALLEGRO_CHEATS.map((c) => c.id),
      ...DRC_ERRORS.map((d) => d.id),
      ...BRINGUP_GUIDES.map((b) => b.id),
      ...COMPONENT_SELECTION_GUIDES.map((s) => s.id),
    ];
    expect(new Set(ids).size).toBe(ids.length);

    expect(COMPONENT_SELECTION_GUIDES).toHaveLength(10);
    const selGroups = new Set(COMPONENT_SELECTION_GUIDES.map((s) => s.group));
    expect(selGroups.size).toBe(4);
    for (const s of COMPONENT_SELECTION_GUIDES) {
      expect(s.decisionRule.trim().length).toBeGreaterThan(20);
      expect(s.keySpecs.length).toBeGreaterThanOrEqual(4);
      expect(s.goldenParts.length).toBeGreaterThanOrEqual(4);
      expect(s.selectionSteps.length).toBeGreaterThanOrEqual(5);
      expect(s.traps.length).toBeGreaterThanOrEqual(2);
      expect(s.benchVerify.trim().length).toBeGreaterThan(15);
    }

    expect(BRINGUP_GUIDES).toHaveLength(10);
    const groups = new Set(BRINGUP_GUIDES.map((b) => b.group));
    expect(groups.size).toBe(3);
    for (const g of BRINGUP_GUIDES) {
      expect(g.plainDecode.length).toBeGreaterThanOrEqual(3);
      expect(g.code.trim().length).toBeGreaterThan(20);
      expect(g.benchCheck.trim().length).toBeGreaterThan(15);
      expect(g.hwVsSw.hwSide.trim().length).toBeGreaterThan(10);
      expect(g.hwVsSw.swSide.trim().length).toBeGreaterThan(10);
    }
  });
});

describe('quiz data integrity', () => {
  it('has 78 balanced questions with project-linked, foundation and ATE digital drills and no option-length bias', () => {
    expect(QUIZ_QUESTIONS).toHaveLength(78);

    const quizIds = new Set(QUIZ_QUESTIONS.map((q) => q.id));
    expect(quizIds.size).toBe(78);

    const lessonById = new Map(LESSONS.map((l) => [l.id, l]));

    // Every stage has at least its baseline questions (6 for stage 0, 5 for stages 1-6)
    for (const stage of STAGES) {
      const stageQuestions = QUIZ_QUESTIONS.filter((q) => q.stageId === stage.id);
      expect(stageQuestions.length).toBeGreaterThanOrEqual(stage.number === 0 ? 6 : 5);
    }

    // The preparatory lessons precede existing Stage 0 lessons and each has
    // exactly three dedicated practice questions, a deep dive and source links.
    expect(LESSONS.slice(0, FOUNDATION_LESSONS.length).map(l => l.id))
      .toEqual(FOUNDATION_LESSONS.map(l => l.id));
    for (const lesson of FOUNDATION_LESSONS) {
      expect(QUIZ_QUESTIONS.filter(q => q.lessonId === lesson.id)).toHaveLength(3);
      expect(lesson.references?.length).toBeGreaterThan(0);
    }

    // Every project (Level 0-3) covers all 3 practical drill kinds
    for (const pid of ['proj-l0', 'proj-l1', 'proj-l2', 'proj-l3']) {
      const kinds = new Set(
        QUIZ_QUESTIONS.filter((q) => q.projectId === pid).map((q) => q.practiceKind)
      );
      expect(kinds.has('fault-spot')).toBe(true);
      expect(kinds.has('probe-predict')).toBe(true);
      expect(kinds.has('reading-debug')).toBe(true);
    }

    // Preserve all 36 legacy question IDs
    for (let i = 1; i <= 6; i++) expect(quizIds.has(`q0-${i}`)).toBe(true);
    for (let i = 1; i <= 30; i++) expect(quizIds.has(`q${i}`)).toBe(true);

    const answerCounts = [0, 0, 0, 0];
    let uniqueLongestCorrect = 0;
    let uniqueShortestCorrect = 0;
    for (const q of QUIZ_QUESTIONS) {
      const lesson = lessonById.get(q.lessonId);
      expect(lesson).toBeDefined();
      expect(q.stageId).toBe(lesson?.stageId);
      expect(q.options).toHaveLength(4);
      expect([0, 1, 2, 3]).toContain(q.answerIndex);
      answerCounts[q.answerIndex] += 1;
      expect(q.explanation.trim().length).toBeGreaterThan(0);

      const lens = q.options.map((o) => o.length);
      const maxLen = Math.max(...lens);
      const minLen = Math.min(...lens);
      if (lens[q.answerIndex] === maxLen && lens.filter((l) => l === maxLen).length === 1) {
        uniqueLongestCorrect += 1;
      }
      if (lens[q.answerIndex] === minLen && lens.filter((l) => l === minLen).length === 1) {
        uniqueShortestCorrect += 1;
      }
    }

    // Ensure every option slot A/B/C/D is genuinely represented
    for (const c of answerCounts) {
      expect(c).toBeGreaterThanOrEqual(6);
    }
    // Prevent regressing back to "always pick longest" or "always pick shortest"
    expect(uniqueLongestCorrect / QUIZ_QUESTIONS.length).toBeLessThanOrEqual(0.35);
    expect(uniqueShortestCorrect / QUIZ_QUESTIONS.length).toBeLessThanOrEqual(0.35);
  });
});
