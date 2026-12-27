import { resolveStudyContext, answerOfflineQuestion, type StudyContext } from './tutor';
import { describe, it, expect } from 'vitest';
import { createDefaultProgress, exportProgressJson, parseProgressBackup } from './storage';
import { independentProgress, masteryKey, retryKey } from './independentProgress';
import { PART_EXPERIMENTS, masteredParts, openPartMastery, partMasteryState } from '../data/partBench';
import { PART_GUIDES } from '../data/partGuides';
import { DESIGN_EXAMS, DESIGN_RETRY_PAPERS, designRetryPassed, readDesignRetry, updateDesignRetry } from '../data/designExam';
import { DIFFERENTIAL, compareTrial, comparePassed, nextTrial } from '../data/differentialLab';
import { PROJECT_FAULT_CASES, evaluateFaultDiagnosis } from '../data/projectFaultCases';
import { displayChoices, recheckTask, recheckResult } from '../data/faultRecheck';

describe('独立复验计分与备份', () => {
  it('助教与当前器件同步，独立答题期间不带入教学答案', () => {
    const ctx: StudyContext = {section:'labs', labId:'part-sys02', lessonId:'', circuitBlockId:null,
      projectId:'', partGuideRef:'R11', labAnswers:['R3','open','2.5','seen']};
    expect(resolveStudyContext(ctx).title).toContain('R11');
    expect(answerOfflineQuestion('请讲透 R11',ctx)).toContain(PART_GUIDES['part-sys02'].R11.basis);
    const exam = {...ctx, independent:true};
    expect(resolveStudyContext(exam).summaryText).not.toContain('2.5');
    expect(answerOfflineQuestion('请提示',exam)).not.toContain('0.429');
  });

  it('23 颗器件逐个换参，锁定提交，保存每一颗的独立结果', () => {
    const progress = createDefaultProgress();
    progress.labResponses = {};
    for (const task of PART_EXPERIMENTS) {
      let answers: string[] = [];
      const state = () => partMasteryState(task, answers);
      for (const [i, p] of task.parts.entries()) {
        answers = openPartMastery(task.id, p.ref, answers);
        for (const variant of PART_GUIDES[task.id][p.ref].variants) {
          expect(variant).not.toBe(p.nominal);
          answers = state().begin();
          answers[3 + 7*i] = String(variant);
          const r = state().round!;
          const values = [...r.readings.map(v => v.value.toFixed(5)), ...r.questions.map(q => q.correct)];
          values.forEach((value, field) => { answers = state().edit(field, value); });
          expect(state().round?.passed, task.id + p.ref + variant).toBe(true);
          answers = state().submit();
          expect(state().edit(0, '9')).toEqual(answers);
          expect(masteredParts(task.id, answers)).toContain(p.ref);
          expect(partMasteryState(task, state().begin()).round?.replacement).not.toBe(variant);
        }
      }
      progress.labResponses[masteryKey(task.id)] = answers;
    }
    const result = parseProgressBackup(exportProgressJson(progress));
    expect(result.ok && independentProgress(result.data).earned).toBe(23);
  });

  it.each(DESIGN_EXAMS)('$id 六张试卷均有可行解，看示例不计分，换卷保留通过记录', exam => {
    const id = exam.id;
    let a: string[] = [];
    const update = (act: Parameters<typeof updateDesignRetry>[2]) => { a = updateDesignRetry(id, a, act); };
    const read = () => readDesignRetry(id, a)!;
    update('start');
    update('reveal');
    expect(designRetryPassed(id, a)).toBe(false);
    expect(updateDesignRetry(id, a, {index:0,value:'1'})).toEqual(a);
    const seen = new Set<string>();
    a = [];
    update('start');
    for (let i = 0; i < 6; i++) {
      const paper = read().paper;
      seen.add(paper.code);
      update('practice');
      update('start');
      expect(read().paper.code).toBe(paper.code);
      paper.example.forEach((value, index) => update({index, value}));
      expect(designRetryPassed(id, a)).toBe(i > 0);
      update('submit');
      expect(read().phase, paper.code).toBe('submitted');
      expect(read().errors, paper.code).toEqual([]);
      expect(designRetryPassed(id, a), paper.code).toBe(true);
      update('draw');
      expect(read().paper.code).not.toBe(paper.code);
      const p = createDefaultProgress();
      p.labResponses = { [retryKey(id)]: a };
      const backup = parseProgressBackup(exportProgressJson(p));
      expect(backup.ok && independentProgress(backup.data).earned).toBe(1);
    }
    expect(seen.size).toBe(6);
    expect(DESIGN_RETRY_PAPERS.filter(p => p.id === id)).toHaveLength(6);
  });

  it.each(DIFFERENTIAL)('$id 两种故障和四种工况必须先正确预测可区分的读数', task => {
    for (let i = 0; i < 4; i++) {
      const { probes } = task.build(i);
      expect(probes.some(p => p.reads[0] !== p.reads[1])).toBe(true);
      expect(probes.some(p => p.reads[0] === p.reads[1])).toBe(true);
      for (const [j, probe] of probes.entries()) for (const cause of ['0','1']) {
        const a = [String(i), cause, String(j), ...probe.reads.map(v => v.toFixed(2)), 'done', cause];
        const separate = probe.reads[0] !== probe.reads[1];
        expect(compareTrial(task, a).passed).toBe(separate);
        expect(comparePassed(task, nextTrial(task, a))).toBe(separate);
        a[6] = String(1 - Number(cause));
        expect(comparePassed(task, a)).toBe(false);
        a[6] = cause;
        a[3] = '100000';
        expect(comparePassed(task, a)).toBe(false);
      }
    }
  });

  it('按最长选项和前三条证据猜测不能通过任一案例', () => {
    for (const c of PROJECT_FAULT_CASES) {
      const longest = (options: typeof c.rootCauseOptions, suffix: string) =>
        displayChoices(options, c.id + suffix).sort((a,b) => b.item.label.length - a.item.label.length)[0].index;
      expect(evaluateFaultDiagnosis(c, {
        revealedProbes: c.probes.map(p => p.id), selectedRootCause: longest(c.rootCauseOptions, '-root'),
        selectedRepair: longest(c.repairOptions, '-repair'),
        selectedEvidence: displayChoices(c.evidenceItems, c.id + '-evidence').slice(0,3).map(x => x.item.id),
      }).passed, c.id).toBe(false);
    }
  });

  it('9 例 × 4 组复验数据逐一重判，旧练习不冒充独立通过', () => {
    const progress = createDefaultProgress();
    progress.faultTraining = {};
    expect(independentProgress(progress)).toMatchObject({earned:0, total:39});
    for (const c of PROJECT_FAULT_CASES) {
      const entry = {
        revealedProbes: c.probes.map(p => p.id), predictions: {}, selectedRootCause:c.correctRootCause,
        selectedRepair:c.correctRepair, selectedEvidence:c.evidenceItems.filter(e => e.required).map(e => e.id),
        passed:true, attempts:1,
      };
      progress.faultTraining[c.id] = entry;
      expect(independentProgress(progress).earned).toBe(PROJECT_FAULT_CASES.indexOf(c));
      for (let i=0;i<4;i++) {
        const q = recheckTask(c.id, i);
        const verification = [String(i), q.expected.toFixed(2), q.accept ? 'yes' : 'no', 'checked'];
        expect(recheckResult(c.id, verification).passed).toBe(true);
        expect(recheckResult(c.id, [String(i),verification[1],q.accept ? 'no' : 'yes','checked']).passed).toBe(false);
        expect(recheckResult(c.id, ['9', ...verification.slice(1)]).passed).toBe(false);
        progress.faultTraining[c.id] = {...entry,verification};
      }
    }
    const result = parseProgressBackup(exportProgressJson(progress));
    expect(result.ok && independentProgress(result.data).earned).toBe(9);
  });
});
