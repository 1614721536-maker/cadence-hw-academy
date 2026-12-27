import type { UserProgress } from '../types';
import { PART_EXPERIMENTS, masteredParts, partMasteryActive } from '../data/partBench';
import { DESIGN_EXAMS, designRetryActive, designRetryPassed } from '../data/designExam';
import { DIFFERENTIAL, comparePassed } from '../data/differentialLab';
import { PROJECT_FAULT_CASES } from '../data/projectFaultCases';
import { verifiedFault } from '../data/faultRecheck';

export const masteryKey = (id: string) => 'mastery-' + id;
export const retryKey = (id: string) => 'retry-' + id;

export function independentProgress(progress: UserProgress) {
  const answers = progress.labResponses ?? {};
  const partCount = PART_EXPERIMENTS.reduce((sum, t) => sum + t.parts.length, 0);
  const parts = PART_EXPERIMENTS.reduce((sum, t) => sum + masteredParts(t.id, answers[masteryKey(t.id)] ?? []).length, 0);
  const designs = DESIGN_EXAMS.filter(t => designRetryPassed(t.id, answers[retryKey(t.id)] ?? [])).length;
  const differential = DIFFERENTIAL.filter(t => comparePassed(t, answers[t.id] ?? [])).length;
  const faults = PROJECT_FAULT_CASES.filter(c => verifiedFault(c.id, progress.faultTraining?.[c.id])).length;
  return {
    earned: parts + designs + differential + faults,
    differential, differentialTotal: DIFFERENTIAL.length,
    total: partCount + DESIGN_EXAMS.length + DIFFERENTIAL.length + PROJECT_FAULT_CASES.length,
    detail: '器件 ' + parts + '/' + partCount + ' · 同症状 ' + differential + '/' + DIFFERENTIAL.length +
      ' · 设计 ' + designs + '/' + DESIGN_EXAMS.length + ' · 排故 ' + faults + '/' + PROJECT_FAULT_CASES.length,
  };
}

export function independentMode(id: string, progress: UserProgress): boolean {
  const a = progress.labResponses ?? {};
  return (id.startsWith('part-') && partMasteryActive(id, a[masteryKey(id)] ?? [])) ||
    (id.startsWith('exam-') && designRetryActive(id, a[retryKey(id)] ?? []));
}
