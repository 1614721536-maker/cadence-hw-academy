import { describe, expect, it } from 'vitest';
import { createDefaultProgress } from '../utils/storage';
import { CORE_LESSONS, LESSONS, mainCourseProgress } from './curriculum';
import { CORE_LABS, ELECTIVE_LABS } from './engineeringLabs';
import { incidentStatus } from './incidentLab';
import { DEFENSE_PROBES, defenseProbesState, defenseRound } from './defense';
import { studioKey } from './studio';
import { WAVE_SCENES, prechargeBudget } from './studioWave';
import { QUIZ_QUESTIONS } from './quiz';
import { PROJECT_FAULT_CASES } from './projectFaultCases';
import {
  computeMasteryProfile, enqueueSrsItem, parseSrsQueue, reviewSrsItem, reviewTarget, todayDay,
} from './masteryProfile';

function withWaves(...indices: number[]) {
  const progress = createDefaultProgress();
  progress.labResponses = {
    [studioKey('wave')]: WAVE_SCENES.flatMap((scene, idx) => indices.includes(idx)
      ? [...scene.questions.map(q => String(q.expected)), 'checked'] : ['', '', '']),
  };
  return progress;
}

describe('通用硬件研发主线', () => {
  it('选修不影响主线，主线完成后不重推旧课', () => {
    const optional = LESSONS.filter(l => l.stageId === 'stage-7');
    const course = mainCourseProgress(optional.map(l => l.id));
    expect(course).toMatchObject({ total: 36, completed: 0, electiveDone: 6, next: CORE_LESSONS[0] });
    expect(mainCourseProgress(CORE_LESSONS.map(l => l.id)).next).toBeUndefined();
    expect(ELECTIVE_LABS.map(l => l.id)).toEqual(expect.arrayContaining(['fixture','pmu','relay','ate-channel-cal']));
    expect(CORE_LABS.map(l => l.id)).toEqual(expect.arrayContaining(['eco','fpga','design']));
    const main = ['rails,link', 'link,rails', '600', 'contact', 'replace', '100', 'accept', 'reviewed',
      'de,diff', 'de,diff', '16', 'early', 'complete', '2.5', 'accept', 'reviewed'];
    expect(incidentStatus(main, true)).toMatchObject({ complete: true, busPassed: true });
    expect(incidentStatus(main).complete).toBe(false);
    expect(incidentStatus(main.slice(0,8), true).next).toBe(1);
    const progress = createDefaultProgress();
    progress.labResponses = { [studioKey('incident')]: main };
    expect(computeMasteryProfile(progress).portfolio.find(a => a.tab === 'incident')?.done).toBe(true);
  });

  it('空档案没有虚构错误，跟做排障不等于独立复验', () => {
    const progress = createDefaultProgress();
    progress.faultTraining = { [PROJECT_FAULT_CASES[0].id]: {
      revealedProbes: [], predictions: {}, passed: true, attempts: 1,
    } };
    const profile = computeMasteryProfile(progress);
    expect(profile.overallReadiness).toBe(0);
    expect(profile.errorPatterns.every(p => !p.count)).toBe(true);
    expect(profile.weakItems.every(w => w.kind === 'part' && reviewTarget(w.id)?.kind === 'part')).toBe(true);
  });

  it('每个波形场景只给正确的专业项加分', () => {
    for (const [idx, domain] of ['analog', 'power', 'power', 'highspeed'].entries()) {
      const result = computeMasteryProfile(withWaves(idx));
      expect(result.radar.filter(d => d.score > 0).map(d => d.id)).toEqual([domain, 'debug']);
    }
    expect(computeMasteryProfile(withWaves(0, 3)).radar[1].score).toBe(0);
  });

  it('示例合格不计正式成绩，正式成绩与当前参数、证明及完整追问绑定', () => {
    const note = '核对额定范围与高温漏电，实测复核最差点。';
    const design = ['buffer','80','20','10','VIN','SENSE','SENSE','GND','GND','SENSE',
      '2.948','3.053','151.52','409.31',note,note,'reviewed'];
    for (const b of [[], design]) {
      const p = createDefaultProgress();
      const round = defenseRound(b, [], 1);
      const answers = round.update({ 2: String(round.q.expected), 3: note, 4: 'review', 5: 'confirmed' });
      const r = defenseRound(b, answers, 1);
      let probes: string[] = [];
      for (const k of [0, 1, 2] as const) {
        probes = defenseProbesState(probes, 1, r).update(k, String(DEFENSE_PROBES[1][k].expected));
      }
      p.labResponses = { [studioKey('B')]: b, [studioKey(r.actual ? 'defense' : 'demo')]: answers,
        [studioKey('probe')]: defenseProbesState(probes, 1, r).update(3, 'checked') };
      expect(computeMasteryProfile(p).counts.strictDefPassed).toBe(0);
      p.labResponses[studioKey('tradeoff')] = ['84.18','13.13','infeasible','buffer',note,'checked'];
      const checked = computeMasteryProfile(p);
      expect(checked.counts.strictDefPassed).toBe(b.length ? 1 : 0);
      expect(checked.radar[1].score > 0).toBe(Boolean(b.length));
    }
  });
});

describe('每周抽考与定向复习', () => {
  it('按当前设备的日历在周一轮换，跨年第 53 周不误标', () => {
    expect(todayDay(new Date(2026, 11, 28, 0, 5))).toBe('2026-12-28');
    const week = (day: string) => computeMasteryProfile(withWaves(), day).weeklyExam;
    const exam = week('2026-12-28');
    expect(exam.weekTag).toBe('2026 年第 53 周综合抽考');
    expect(week('2027-01-03')).toEqual(exam);
    expect(week('2027-01-04').weekTag).toBe('2027 年第 1 周综合抽考');
    const idx = exam.tasks[1].sceneIdx!;
    for (const i of [0,1,2,3]) {
      expect(computeMasteryProfile(withWaves(i), '2026-12-28').weeklyExam.tasks[1].done).toBe(i === idx);
    }
  });

  it('手动排期不计错，重复点击和未到期自评不会跳过间隔', () => {
    const a = enqueueSrsItem([], 'def-r1-pmos', '高边开关', '2026-12-28', false);
    expect(parseSrsQueue(a)[0].misses).toBe(0);
    expect(enqueueSrsItem(a, 'def-r1-pmos', '重复', '2026-12-29', false)).toEqual(a);
    expect(reviewSrsItem(a, 'def-r1-pmos', true, '2026-12-28')).toEqual(a);
    const b = reviewSrsItem(a, 'def-r1-pmos', true, '2026-12-29');
    expect(parseSrsQueue([...b, ...b, 'tmp|2|2026-02-30|1|无效日期'])).toEqual([
      { id: 'def-r1-pmos', label: '高边开关', stage: 1, dueDate: '2027-01-01', misses: 0 },
    ]);
  });

  it('新旧题目编号都能回到对应场景，同标签两道错题互不覆盖', () => {
    expect(reviewTarget('def-gap-r2-tvs')).toEqual({ kind:'defense', index:2 });
    expect(reviewTarget('wave-gap-高速反射与阻抗匹配')).toEqual({ kind:'wave', index:3 });
    expect(reviewTarget('quiz-' + QUIZ_QUESTIONS[0].id)).toEqual({ kind:'quiz', id:QUIZ_QUESTIONS[0].id });
    const p = withWaves();
    p.labResponses![studioKey('wave')].splice(9, 3, '8000', '55', 'checked');
    const items = computeMasteryProfile(p).weakItems.slice(0, 2);
    expect(new Set(items.map(x => x.id)).size).toBe(2);
    for (const item of items) expect(reviewTarget(item.id)).toEqual({ kind:'wave', index:3 });
  });
});

describe('ADC 采样前端', () => {
  it('t90 只保证还差 10%，时间常数加倍时等待时间也加倍', () => {
    const model = WAVE_SCENES[0].evaluate({}).precharge!;
    expect(model.tauUs).toBe(160);
    const early = prechargeBudget(model, model.t90Us);
    expect(early.errorV).toBeCloseTo(model.finalV * .1, 8);
    expect(early.settled).toBe(false);
    expect(prechargeBudget(model, 460).settled).toBe(false);
    expect(prechargeBudget(model, early.requiredUs).errorCodes).toBeCloseTo(.5, 8);
    expect(prechargeBudget(model, Math.ceil(early.requiredUs)).settled).toBe(true);
    expect(prechargeBudget(WAVE_SCENES[0].evaluate({ c1: 20 }).precharge!, 0).requiredUs).toBeCloseTo(2 * early.requiredUs);
    expect(WAVE_SCENES[0].evaluate({ fault: 1 }).precharge).toBeUndefined();
    expect(WAVE_SCENES[0].evaluate({ r2: 220 }).precharge).toBeUndefined();
  });
});
