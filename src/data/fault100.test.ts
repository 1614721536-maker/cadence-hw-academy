import { describe, expect, it } from 'vitest';
import {
  FAULT100_BY_ID,
  FAULT100_CASES,
  FAULT100_DOMAINS,
  FAULT100_MAX_ROWS,
  FAULT100_MAX_ROW_LEN,
  FAULT100_MIN_DISCRIMINATING_PROBES,
  FAULT100_MIN_HYPOTHESES,
  FAULT100_SIM_BANNER,
  createEmptyFault100Entry,
  evaluateFault100Entry,
  parseFault100Record,
  serializeFault100Record,
  shuffledIndices,
  summarizeFault100,
  type Fault100Domain,
  type Fault100Entry,
} from './fault100';

const EXPECTED_QUOTAS: Record<Fault100Domain, number> = {
  power: 20,
  mos: 10,
  mcu: 10,
  comm: 15,
  adc: 10,
  opamp: 10,
  pcb: 10,
  emc: 10,
  system: 5,
};

describe('fault100 数据模型与 100 题质量基线', () => {
  it('包含正好 100 个故障情境且严格匹配各领域配额', () => {
    expect(FAULT100_CASES).toHaveLength(100);
    expect(FAULT100_SIM_BANNER).toContain('教学模拟');
    expect(FAULT100_SIM_BANNER).toContain('非真实板卡实测');

    const counts: Record<Fault100Domain, number> = {
      power: 0,
      mos: 0,
      mcu: 0,
      comm: 0,
      adc: 0,
      opamp: 0,
      pcb: 0,
      emc: 0,
      system: 0,
    };

    for (const c of FAULT100_CASES) {
      counts[c.domain] += 1;
    }

    expect(counts).toEqual(EXPECTED_QUOTAS);
    for (const meta of FAULT100_DOMAINS) {
      expect(counts[meta.id]).toBe(meta.quota);
    }
  });

  it('100 个情境 ID、标题、现象、分支与物理公式全部不重复且无水库类浅显比喻', () => {
    const ids = new Set<string>();
    const titles = new Set<string>();
    const symptoms = new Set<string>();
    const branches = new Set<string>();
    const bannedMetaphor = /(水库|蓄水池|水桶|泄洪|水龙头)/;

    for (let i = 0; i < FAULT100_CASES.length; i += 1) {
      const c = FAULT100_CASES[i];
      const expectedId = `F${String(i + 1).padStart(3, '0')}`;
      expect(c.id).toBe(expectedId);
      expect(c.index).toBe(i);
      expect(FAULT100_BY_ID[c.id]).toBe(c);
      expect(c.simulationTag).toContain('教学模拟');

      expect(ids.has(c.id)).toBe(false);
      expect(titles.has(c.title)).toBe(false);
      expect(symptoms.has(c.symptom)).toBe(false);
      expect(branches.has(c.branchTag)).toBe(false);

      ids.add(c.id);
      titles.add(c.title);
      symptoms.add(c.symptom);
      branches.add(c.branchTag);

      // 每道题必须有至少 2 个合理竞争假设、至少 2 个高区分安全测点、合法答案索引
      expect(c.hypotheses).toHaveLength(4);
      const plausibleCount = c.hypotheses.filter((h) => h.plausible).length;
      expect(plausibleCount).toBeGreaterThanOrEqual(FAULT100_MIN_HYPOTHESES);
      expect(c.hypotheses[c.trueHypothesisIndex]?.plausible).toBe(true);

      expect(c.probes).toHaveLength(4);
      const safeDiscriminating = c.probes.filter((p) => p.discriminating && !p.hazardous);
      expect(safeDiscriminating.length).toBeGreaterThanOrEqual(FAULT100_MIN_DISCRIMINATING_PROBES);

      expect(c.causes).toHaveLength(4);
      expect(c.correctCause).toBeGreaterThanOrEqual(0);
      expect(c.correctCause).toBeLessThan(4);

      expect(c.fixes).toHaveLength(4);
      expect(c.correctFix).toBeGreaterThanOrEqual(0);
      expect(c.correctFix).toBeLessThan(4);

      expect(c.retest.options).toHaveLength(4);
      expect(c.retest.correctIndex).toBeGreaterThanOrEqual(0);
      expect(c.retest.correctIndex).toBeLessThan(4);

      expect(c.formula.trim().length).toBeGreaterThan(15);
      expect(c.falsificationNote.trim().length).toBeGreaterThan(15);

      const fullBlob = [
        c.title,
        c.operatingPoint,
        c.symptom,
        c.formula,
        c.falsificationNote,
        c.retest.rationale,
        ...c.causes,
        ...c.fixes,
      ].join(' ');
      expect(bannedMetaphor.test(fullBlob)).toBe(false);
    }

    // 确认包含多个高危安全拦截测点（如带电电阻档、SW 单端地夹、一次侧热地浮地等）
    const hazardCases = FAULT100_CASES.filter((c) => c.probes.some((p) => Boolean(p.hazardous)));
    expect(hazardCases.length).toBeGreaterThanOrEqual(8);
  });

  it('确定性洗牌不固定答案位置，且重练 variation+1 会切换排列顺序', () => {
    const firstPositions = new Set<number>();
    for (const c of FAULT100_CASES) {
      const order0 = shuffledIndices(c.id, 'cause', 4, 0);
      const order0Repeat = shuffledIndices(c.id, 'cause', 4, 0);
      const order1 = shuffledIndices(c.id, 'cause', 4, 1);

      expect(order0).toEqual(order0Repeat);
      expect(order0.slice().sort()).toEqual([0, 1, 2, 3]);
      expect(order1.slice().sort()).toEqual([0, 1, 2, 3]);
      expect(order0).not.toEqual(order1);
      firstPositions.add(order0.indexOf(c.correctCause));
    }
    // 100 道题中正确根因在洗牌后分布覆盖全部 4 个槽位 A/B/C/D
    expect(firstPositions.size).toBe(4);
  });

  it('record 压缩编解码严格满足 <=100 行、每行 <=300 字符且抗污染容错', () => {
    const fullMap: Record<string, Fault100Entry> = Object.create(null);
    for (const c of FAULT100_CASES) {
      const safeProbes = c.probes
        .map((p, idx) => (!p.hazardous ? idx : -1))
        .filter((idx) => idx >= 0);
      fullMap[c.id] = {
        id: c.id,
        status: c.index % 3 === 0 ? 'passed' : c.index % 3 === 1 ? 'wrong' : 'in_progress',
        hypotheses: [0, 1, 2],
        hyposLocked: true,
        probes: safeProbes,
        cause: c.correctCause,
        fix: c.correctFix,
        retest: c.retest.correctIndex,
        variation: 12,
        attempts: 15,
        misses: 3,
        updatedAt: '2026-12-30',
      };
    }

    const rows = serializeFault100Record(fullMap);
    expect(rows.length).toBeLessThanOrEqual(FAULT100_MAX_ROWS);
    expect(rows).toHaveLength(100);
    for (const row of rows) {
      expect(row.length).toBeLessThanOrEqual(FAULT100_MAX_ROW_LEN);
      expect(row.length).toBeLessThan(80);
    }

    const restored = parseFault100Record(rows);
    expect(Object.keys(restored)).toHaveLength(100);
    expect(restored.F001).toEqual(fullMap.F001);
    expect(restored.F100).toEqual(fullMap.F100);

    // 畸形行、超长行、原型污染键均安全忽略
    const polluted = [
      '__proto__|1|p|0,1|0,1|0|0|0|0|1|0|1|2026-12-30',
      'constructor|1|p|0,1|0,1|0|0|0|0|1|0|1|2026-12-30',
      'F999|1|p|0,1|0,1|0|0|0|0|1|0|1|2026-12-30',
      `F001|1|p|${'0,'.repeat(200)}`,
      'bad-line-without-pipes',
      rows[0],
    ];
    const parsedSafe = parseFault100Record(polluted);
    expect(Object.keys(parsedSafe)).toEqual(['F001']);
    expect(summarizeFault100(polluted).passed).toBe(1);
  });

  it('评测门禁严格要求锁定>=2假设 + >=2关键区分安全测点 + 三项全对才通过', () => {
    const c = FAULT100_BY_ID.F001;
    const base = createEmptyFault100Entry(c.id);
    const discProbes = c.probes
      .map((p, idx) => (p.discriminating && !p.hazardous ? idx : -1))
      .filter((idx) => idx >= 0);
    const nonDiscSafe = c.probes
      .map((p, idx) => (!p.discriminating && !p.hazardous ? idx : -1))
      .filter((idx) => idx >= 0);

    // 未锁定假设或仅测低区分点均不可通过
    expect(
      evaluateFault100Entry(c, {
        ...base,
        hypotheses: [0, 1],
        hyposLocked: false,
        probes: discProbes,
        cause: c.correctCause,
        fix: c.correctFix,
        retest: c.retest.correctIndex,
      }).passed,
    ).toBe(false);

    expect(
      evaluateFault100Entry(c, {
        ...base,
        hypotheses: [0, 1],
        hyposLocked: true,
        probes: nonDiscSafe,
        cause: c.correctCause,
        fix: c.correctFix,
        retest: c.retest.correctIndex,
      }).passed,
    ).toBe(false);

    // 任一环节答错不通过
    expect(
      evaluateFault100Entry(c, {
        ...base,
        hypotheses: [0, 1],
        hyposLocked: true,
        probes: discProbes,
        cause: (c.correctCause + 1) % 4,
        fix: c.correctFix,
        retest: c.retest.correctIndex,
      }).passed,
    ).toBe(false);

    // 全部达标即通过
    expect(
      evaluateFault100Entry(c, {
        ...base,
        hypotheses: [0, 1],
        hyposLocked: true,
        probes: discProbes,
        cause: c.correctCause,
        fix: c.correctFix,
        retest: c.retest.correctIndex,
      }).passed,
    ).toBe(true);
  });
});
