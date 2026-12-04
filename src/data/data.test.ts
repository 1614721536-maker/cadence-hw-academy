import { describe, it, expect } from 'vitest';
import { STAGES, LESSONS } from './curriculum';
import { PROJECTS } from './projects';
import { ORCAD_CHEATS, ALLEGRO_CHEATS, ENV_TEMPLATE, DRC_ERRORS } from './cheatsheet';
import { QUIZ_QUESTIONS } from './quiz';

describe('curriculum data integrity', () => {
  it('has 6 stages and 24 unique lessons (4 per stage)', () => {
    expect(STAGES).toHaveLength(6);
    expect(LESSONS).toHaveLength(24);

    const lessonIds = new Set(LESSONS.map((l) => l.id));
    expect(lessonIds.size).toBe(24);

    for (const stage of STAGES) {
      const stageLessons = LESSONS.filter((l) => l.stageId === stage.id);
      expect(stageLessons).toHaveLength(4);
    }
  });

  it('ensures every lesson has complete structured content', () => {
    for (const lesson of LESSONS) {
      expect(lesson.objectives.length).toBeGreaterThan(0);
      expect(lesson.concepts.length).toBeGreaterThan(0);
      expect(lesson.cadenceSteps.length).toBeGreaterThan(0);
      expect(lesson.pitfalls.length).toBeGreaterThan(0);
      expect(lesson.practiceTask.trim().length).toBeGreaterThan(0);
    }
  });
});

describe('projects data integrity', () => {
  it('has 3 tiered projects covering levels 1, 2, 3', () => {
    expect(PROJECTS).toHaveLength(3);
    expect(PROJECTS.map((p) => p.level)).toEqual([1, 2, 3]);
  });

  it('has globally unique checklist IDs and complete sections per project', () => {
    const allCheckIds = new Set<string>();

    for (const project of PROJECTS) {
      expect(project.specs.length).toBeGreaterThan(0);
      expect(project.keyChips.length).toBeGreaterThan(0);
      expect(project.stackup.length).toBeGreaterThan(0);
      expect(project.cmRules.length).toBeGreaterThan(0);
      expect(project.layoutSteps.length).toBeGreaterThan(0);
      expect(project.checklist.length).toBeGreaterThan(0);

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
  it('meets minimum counts and contains practical env directives', () => {
    expect(ORCAD_CHEATS.length).toBeGreaterThanOrEqual(22);
    expect(ALLEGRO_CHEATS.length).toBeGreaterThanOrEqual(24);
    expect(DRC_ERRORS.length).toBeGreaterThanOrEqual(16);

    expect(ENV_TEMPLATE).toContain('funckey');
    expect(ENV_TEMPLATE).toContain('psmpath');
  });

  it('has unique IDs across all cheat and DRC entries', () => {
    const ids = [
      ...ORCAD_CHEATS.map((c) => c.id),
      ...ALLEGRO_CHEATS.map((c) => c.id),
      ...DRC_ERRORS.map((d) => d.id),
    ];
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('quiz data integrity', () => {
  it('has 30 unique questions with 5 per stage and valid lesson references', () => {
    expect(QUIZ_QUESTIONS).toHaveLength(30);

    const quizIds = new Set(QUIZ_QUESTIONS.map((q) => q.id));
    expect(quizIds.size).toBe(30);

    const validLessonIds = new Set(LESSONS.map((l) => l.id));

    for (const stage of STAGES) {
      const stageQuestions = QUIZ_QUESTIONS.filter((q) => q.stageId === stage.id);
      expect(stageQuestions).toHaveLength(5);
    }

    for (const q of QUIZ_QUESTIONS) {
      expect(validLessonIds.has(q.lessonId)).toBe(true);
      expect(q.options).toHaveLength(4);
      expect([0, 1, 2, 3]).toContain(q.answerIndex);
      expect(q.explanation.trim().length).toBeGreaterThan(0);
    }
  });
});
