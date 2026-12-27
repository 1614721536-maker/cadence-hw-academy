import { describe, expect, it } from 'vitest';
import { LESSONS } from './curriculum';
import { LABS, correctLabAnswer, ecoSample, isLabNumber, isolationSample, labById, labCsv } from './engineeringLabs';
import { LEVEL_ZERO_NETLIST_SAMPLE } from './levelZeroBom';
import {
  auditOrcadDesign,
  diffOrcadDesigns,
  getOrcadRuleStatuses,
  parseOrcadNetlist,
  parseResistanceOhms,
} from '../utils/orcadAuditor';

describe('engineering lab links and grading', () => {
  it('resolves each lab to a real course and preserves the fallback for missing links', () => {
    const lessons = new Set(LESSONS.map(lesson => lesson.id));
    expect(new Set(LABS.map(lab => lab.id)).size).toBe(LABS.length);
    expect(LABS).toHaveLength(25);
    expect(Object.fromEntries(LABS.map(lab => [lab.id, lab.lesson]))).toMatchObject({
      budget: 's0-3', isolation: 's1-3', footprint: 's2-2', eco: 's1-4',
      fixture: 's6-2', limits: 's6-1', yield: 's6-4',
      pmu: 's6-2', kelvin: 's4-3', relay: 's6-3', fpga: 's6-4', 'fault-eco': 's1-4', design: 's5-2',
      'ate-pmu-design': 's5-1', 'ate-acquisition-design': 's5-1', 'ate-matrix-design': 's6-3',
      'ate-fpga-design': 's6-4', 'ate-calibration-design': 's6-2', 'ate-sipi-design': 's3-3',
      'ate-pe-dcl': 's7-1', 'ate-dps-sense': 's7-2', 'ate-4q-pmu': 's7-3',
      'ate-digital-vector': 's7-4', 'ate-channel-cal': 's7-5', 'ate-os-contact': 's7-6',
    });
    expect(labById()).toBe(LABS[0]);
    expect(labById('unknown-lab')).toBe(LABS[0]);
    for (const lab of LABS) {
      expect(labById(lab.id)).toBe(lab);
      expect(lessons.has(lab.lesson), lab.id).toBe(true);
      expect(lab.rows.length).toBeGreaterThan(0);
      for (const row of lab.rows) expect(row, lab.id).toHaveLength(lab.headers.length);
    }
  });

  it('grades each choice by its zero-based index and each measurement in its declared unit', () => {
    for (const { id, checks } of LABS) {
      const extraQuestions: Record<string, number> = { 'ate-dps-sense': 1, 'ate-4q-pmu': 1, 'ate-digital-vector': 2 };
      expect(checks, id).toHaveLength(3 + (extraQuestions[id] ?? 0));
      for (const check of checks) {
        const { expected, options, prompt } = check;
        expect(Number.isFinite(expected), prompt).toBe(true);
        expect(correctLabAnswer(check, ''), prompt).toBe(false);
        expect(correctLabAnswer(check, String(expected)), prompt).toBe(true);
        if (options) {
          expect(new Set(options).size, prompt).toBe(options.length);
          expect(options[expected]?.trim(), prompt).toBeTruthy();
          for (let i = -1; i <= options.length; i++) {
            expect(correctLabAnswer(check, String(i)), prompt).toBe(i === expected);
          }
        } else {
          expect(check.unit?.trim(), prompt).toBeTruthy();
          expect(correctLabAnswer(check, String(expected + (check.tolerance ?? 0) + 0.01)), prompt).toBe(false);
        }
      }
    }
  });

  it('allows signed decimals, surrounding spaces and both inclusive tolerance endpoints', () => {
    const [voltage, temperature] = labById('budget').checks;
    expect(correctLabAnswer(voltage, '  +4.300 ')).toBe(true);
    expect(correctLabAnswer({ ...voltage, expected: -0.5 }, '−.5')).toBe(true);
    for (const raw of ['106.65', '106.75']) expect(correctLabAnswer(temperature, raw)).toBe(true);
    for (const raw of ['106.649', '106.751']) expect(correctLabAnswer(temperature, raw)).toBe(false);
  });

  it('rejects malformed and non-decimal input even when the answer is zero', () => {
    const zero = labById('isolation').checks[1];
    expect(zero.expected).toBe(0);
    for (const raw of ['', '   ', '.', '+', 'NaN', 'Infinity', '0x0', '0e0', '0 V', '0,0', '0.0.0']) {
      expect(correctLabAnswer(zero, raw), raw).toBe(false);
    }
  });
});

describe('engineering lab calculations', () => {
  it('evaluates voltage headroom and junction temperature at opposite supply corners', () => {
    const { rows, checks } = labById('budget');
    const minVin = 4.75 - 0.45;
    const maxPower = (5.25 - 0.15 - 3.3) * 0.3;
    const results = rows.map(([, dropout, thermal]) => ({
      margin: minVin - 3.3 - parseFloat(dropout),
      tj: 50 + maxPower * parseFloat(thermal),
    }));
    expect(checks[0].expected).toBeCloseTo(minVin);
    expect(checks[1].expected).toBeCloseTo(results[1].tj);
    expect(results.map(r => [r.margin >= 0.1, r.tj <= 100])).toEqual([[false, true], [true, false]]);
    expect(checks[2].options?.[checks[2].expected]).toContain('两款均退回');
  });

  it('reflects the bottom-view X coordinate once and locates the misplaced first pin', () => {
    const { rows, checks } = labById('footprint');
    const x = (s: string) => Number(s.replace('−', '-'));
    const topX = -x(rows.find(row => row[0] === '1')![1]);
    const draft = rows.find(row => x(row[3]) === topX);
    expect(checks[0].expected).toBe(topX);
    expect(draft?.[2]).toBe('GND');
    expect(checks[1].options?.[checks[1].expected]).toBe(draft?.[2]);
    expect(checks[2].options?.[checks[2].expected]).toContain('修正封装焊盘位置');
  });

  it('recomputes the fixture matrix and loop resistance using millivolts and amperes', () => {
    const { rows, checks } = labById('fixture');
    const drops = rows.map(([board, fixture, source, load]) => ({
      board, fixture, mv: Math.round((Number(source) - Number(load)) * 1000),
    }));
    expect(drops.filter(d => d.mv > 80).map(d => d.fixture)).toEqual(['B', 'B']);
    const x = drops.find(d => d.board === '待测板 X' && d.fixture === 'B')!;
    expect(checks[0].expected).toBe(x.mv);
    expect(checks[1].expected).toBe(x.mv / 0.5);
    expect(checks[2].options?.[checks[2].expected]).toContain('隔离 B 针床');
  });

  it('classifies complete uncertainty intervals against the inclusive 3% limits in mV', () => {
    const { rows, checks } = labById('limits');
    const min = 3300 * 97 / 100;
    const max = 3300 * 103 / 100;
    const ranges = rows.map(([, reading, error]) => {
      const mv = Math.round(Number(reading) * 1000);
      const delta = parseFloat(error.replace('±', ''));
      return [mv - delta, mv + delta];
    });
    const decisions = ranges.map(([lo, hi]) =>
      lo >= min && hi <= max ? '通过' : hi < min || lo > max ? '失败' : '复测'
    );
    expect(checks[0].expected).toBe(min / 1000);
    expect(checks[1].expected).toBe(ranges[0][0] / 1000);
    expect(checks[2].options?.[checks[2].expected]).toBe(decisions.join('、'));
  });

  it('retains all 11 production attempts in the CSV and computes first and final yield per SN', () => {
    const lab = labById('yield');
    const [header, ...lines] = labCsv(lab).split('\r\n');
    expect(header).toBe('"SN","工位","次数","结果"');
    expect(lines).toHaveLength(11);
    const records = lines.map(line => line.slice(1, -1).split('","'));
    expect(records).toEqual(lab.rows);
    const serials = [...new Set(records.map(row => row[0]))];
    expect(serials).toHaveLength(8);
    const histories = serials.map(sn => records.filter(row => row[0] === sn));
    for (const history of histories) {
      history.forEach((row, index) => expect(Number(row[2])).toBe(index + 1));
    }
    const first = histories.map(rows => rows[0]);
    const last = histories.map(rows => rows[rows.length - 1]);
    const yieldPct = (rows: string[][]) => 100 * rows.filter(row => row[3] === 'PASS').length / serials.length;
    expect(lab.checks[0].expected).toBe(yieldPct(first));
    expect(lab.checks[1].expected).toBe(yieldPct(last));
    expect(first.filter(row => row[3] === '欠压').map(row => row[1])).toEqual(['B', 'B']);
    expect(last.filter(row => row[3] !== 'PASS')).toEqual([['P07', 'B', '2', '通信失败']]);
    const decision = lab.checks[2];
    expect(decision.options?.[decision.expected]).toMatch(/B.*金板.*P07/);
  });

  it('quotes CSV headers and escapes embedded quotes, commas and line breaks', () => {
    const csv = labCsv({ ...labById('yield'), headers: ['SN', '结论'], rows: [['A,1', '复测"通过"\n记录']] });
    expect(csv).toBe('"SN","结论"\r\n"A,1","复测""通过""\n记录"');
  });

  it('verifies calculations and predict-before-reveal investigations for the 6 ATE/design labs', () => {
    expect(isLabNumber(' +12.5 ')).toBe(true);
    expect(isLabNumber('−.25')).toBe(true);
    expect(isLabNumber('1e3')).toBe(false);
    expect(isLabNumber('2.5 V')).toBe(false);

    const pmu = labById('pmu');
    expect(pmu.checks[0].expected).toBeCloseTo(1000 * (1.0 / 200));
    expect(pmu.checks[1].expected).toBeCloseTo(0.004 * 200);
    expect(pmu.checks[2].options?.[pmu.checks[2].expected]).toContain('仅 B');

    const kelvin = labById('kelvin');
    expect(kelvin.checks[0].expected).toBeCloseTo(0.1 * 20);
    expect(kelvin.checks[1].expected).toBeCloseTo((10 - 6 - 2) / 0.1);
    expect(kelvin.checks[2].options?.[kelvin.checks[2].expected]).toBe('80 mΩ');

    const relay = labById('relay');
    expect(relay.checks[0].expected).toBeCloseTo(10 * 2);
    expect(relay.checks[1].expected).toBe(460 - 100);
    expect(relay.checks[2].options?.[relay.checks[2].expected]).toContain('1 µA');

    const fpga = labById('fpga');
    expect(fpga.checks[0].expected).toBeCloseTo(2.0 + 1.5);
    expect(fpga.checks[1].expected).toBeCloseTo(10.5 - 4.5);
    expect(fpga.checks[2].options?.[fpga.checks[2].expected]).toContain('比对 Flash 镜像');

    const faultEco = labById('fault-eco');
    expect(faultEco.checks[0].expected).toBeCloseTo(3.3 - 50e-6 * 47e3);
    expect(faultEco.checks[1].expected).toBeCloseTo((3.3 - 2.4) / 50e-6 / 1000);
    expect(faultEco.checks[2].options?.[faultEco.checks[2].expected]).toContain('10 kΩ');

    const design = labById('design');
    expect(design.checks[0].expected).toBeCloseTo(0.024 * 120 * 1.01, 4);
    expect(design.checks[1].expected).toBeCloseTo(0.024 * 0.024 * 121.2 * 1000, 1);
    expect(design.checks[2].options?.[design.checks[2].expected]).toContain('把 RF.1 从 GND 移至 SHUNT');

    for (const id of ['pmu', 'kelvin', 'relay', 'fpga', 'fault-eco', 'design']) {
      const lab = labById(id);
      expect(lab.investigation?.probes.length, id).toBeGreaterThanOrEqual(2);
      expect(lab.investigation?.record.length, id).toBeGreaterThanOrEqual(3);
    }
  });

  it('verifies calculations and designGuide integrity for the 6 ATE specialty design labs', () => {
    const pmuD = labById('ate-pmu-design');
    expect(pmuD.checks[0].expected).toBeCloseTo(3.0 + 0.02 * 20);
    expect(pmuD.checks[1].expected).toBeCloseTo((3.0 / 300) * 10 * 10);
    expect(pmuD.checks[2].options?.[pmuD.checks[2].expected]).toContain('修正 SENSE');

    const acq = labById('ate-acquisition-design');
    expect(acq.checks[0].expected).toBeCloseTo(2.048 + 0.015 * 80);
    expect(acq.checks[1].expected).toBeCloseTo(10 + 10 + 4 + (4.096 / 65536 / 2 / 80) * 1e6, 2);
    expect(acq.checks[2].options?.[acq.checks[2].expected]).toContain('采样时序');

    const mat = labById('ate-matrix-design');
    expect(mat.checks[0].expected).toBeCloseTo(20 / 10);
    expect(mat.checks[1].expected).toBeCloseTo((20 - 5) / 3);
    expect(mat.checks[2].options?.[mat.checks[2].expected]).toContain('4.2 ms');

    const fpgaD = labById('ate-fpga-design');
    expect(fpgaD.checks[0].expected).toBeCloseTo(1.0 * 2.4 + 1.8 * 0.7 + 3.3 * 0.6 + 1.8 * 0.4 + 1.0 * 0.5 + 1.2 * 0.4, 2);
    expect(fpgaD.checks[1].expected).toBeCloseTo(6.0 - 5.0);
    expect(fpgaD.checks[2].options?.[fpgaD.checks[2].expected]).toContain('GTP 供电');

    const cal = labById('ate-calibration-design');
    expect(cal.checks[0].expected).toBeCloseTo((48100 - 100) / 3);
    expect(cal.checks[1].expected).toBeCloseTo((((24190 - 100) / 16000) - 1.5) * 1000, 3);
    expect(cal.checks[2].options?.[cal.checks[2].expected]).toContain('按温度分别复算');

    const sipi = labById('ate-sipi-design');
    expect(sipi.checks[0].expected).toBeCloseTo(25 / 1.5, 2);
    expect(sipi.checks[1].expected).toBeCloseTo((52.6 - 50.0) * 6.5, 1);
    expect(sipi.checks[2].options?.[sipi.checks[2].expected]).toContain('B 满足');

    const designLabs = LABS.filter(l => l.designGuide);
    expect(designLabs).toHaveLength(12);
    for (const lab of designLabs) {
      const g = lab.designGuide!;
      expect(g.parts.length, lab.id).toBeGreaterThanOrEqual(3);
      expect(g.states.length, lab.id).toBeGreaterThanOrEqual(3);
      expect(g.acceptance.length, lab.id).toBeGreaterThanOrEqual(3);
      expect(g.sources.length, lab.id).toBeGreaterThanOrEqual(2);
      expect(lab.investigation?.probes.length, lab.id).toBeGreaterThanOrEqual(2);
    }
  });

  it('verifies calculations, nodeTables and safety boundaries for the 6 ATE digital test labs', () => {
    const pe = labById('ate-pe-dcl');
    expect(pe.checks[0].expected).toBeCloseTo(3.0 * 150 / (50 + 150), 2);
    expect(pe.checks[1].expected).toBeCloseTo(3.30 - 0.004 * 125, 2);
    expect(pe.checks[2].options?.[pe.checks[2].expected]).toContain('OE/三态向量');

    const dps = labById('ate-dps-sense');
    expect(dps.checks[0].expected).toBeCloseTo(1.80 + 1.50 * (0.10 + 0.18 + 0.12), 2);
    expect(dps.checks[1].expected).toBeCloseTo(1.80 - 1.50 * (0.18 + 0.12), 2);
    expect(dps.checks[2].options?.[dps.checks[2].expected]).toContain('软启动斜坡');
    const highOpen = dps.checks[3];
    expect(dps.checks[1].prompt).toContain('SENSE_H 与 SENSE_L 同时开路');
    expect(highOpen.prompt).toContain('仅 SENSE_H 开路');
    expect(highOpen.expected).toBeCloseTo(1.80 - 1.50 * 0.18);
    expect(highOpen.expected).toBeCloseTo(Number(dps.rows[3][3]) - 1.50 * (0.18 + 0.12));
    expect(correctLabAnswer(highOpen, '1.35')).toBe(false);
    expect(correctLabAnswer(dps.checks[1], '1.53')).toBe(false);

    const q4 = labById('ate-4q-pmu');
    expect(q4.checks[0].expected).toBeCloseTo((5.0 - (-12.0)) * 0.10, 2);
    expect(q4.checks[1].expected).toBeCloseTo((3.30 / 10000) * 1000, 2);
    expect(q4.checks[2].options?.[q4.checks[2].expected]).toContain('COMP_FLAG');
    const q2 = q4.checks[3];
    expect(q2.expected).toBeCloseTo((15 - (-6)) * 0.150, 2);
    expect(correctLabAnswer(q2, '1.35')).toBe(false); // Wrong rail
    expect(correctLabAnswer(q2, '0.90')).toBe(false); // DUT power
    expect(q2.reason).toContain('上管');

    const vec = labById('ate-digital-vector');
    const [setup, strobe, shmoo, hold, rz] = vec.checks;
    const clk = 10.0 - 0.4;
    expect(setup.expected).toBeCloseTo(clk - (2.0 + 0.8), 2);
    expect(strobe.expected).toBeCloseTo(10.0 + 6.5 + 2.2 + 0.5, 2);
    expect(shmoo.options?.[shmoo.expected]).toContain('Strobe 设定过早');
    expect(hold.expected).toBeCloseTo((22.0 + 0.8) - clk - 1.5, 2);
    expect(correctLabAnswer(hold, '13.2')).toBe(false); // Duration without subtracting the minimum
    expect(rz.options?.[rz.expected]).toContain('保持时间不足');
    expect(rz.reason).toContain('−0.3 ns');

    const cal = labById('ate-channel-cal');
    const slope = (4.028 - 0.008) / 4.000;
    expect(cal.checks[0].expected).toBeCloseTo((2.018 - 0.008) / slope, 3);
    expect(cal.checks[1].expected).toBeCloseTo(((3.84 - 3.20) / 2) * 1000, 0);
    expect(cal.checks[2].options?.[cal.checks[2].expected]).toContain('充分预热');

    const os = labById('ate-os-contact');
    expect(os.checks[0].expected).toBeCloseTo(-0.62 - 0.0002 * 1500, 2);
    expect(os.checks[1].expected).toBeCloseTo(-0.0002 * 20 * 1000, 1);
    expect(os.checks[2].options?.[os.checks[2].expected]).toContain('Pin 7 属载板/插座/继电器短路');

    const digitalLabs = LABS.filter(l => l.group === 'ate-digital');
    expect(digitalLabs).toHaveLength(6);
    for (const lab of digitalLabs) {
      expect(lab.designGuide?.nodeTable?.length, lab.id).toBeGreaterThanOrEqual(4);
      expect(lab.task, lab.id).toContain('模拟');
    }
  });

  it('preserves pre-v48 lab answer slots and leaves appended questions unanswered', () => {
    for (const [id, saved] of [
      ['ate-dps-sense', ['2.40', '1.35', '2']],
      ['ate-4q-pmu', ['1.70', '0.33', '0']],
      ['ate-digital-vector', ['6.8', '19.2', '1']],
    ] as const) {
      const { checks } = labById(id);
      const grades = checks.map((q, i) => correctLabAnswer(q, saved[i] ?? ''));
      expect(grades.slice(0, 3), id).toEqual([true, true, true]);
      expect(grades.slice(3).some(Boolean), id).toBe(false);
    }
  });

  it('keeps the worked answers out of the digital lab materials shown before grading', () => {
    for (const [id, answers] of [
      ['ate-dps-sense', /(?:2\.40?|1\.35|1\.53)\s*V/],
      ['ate-4q-pmu', /(?:1\.70?|3\.15)\s*W/],
      ['ate-digital-vector', /(?:6\.8|19\.2|11\.7|−0\.3)\s*ns/],
    ] as const) {
      const { checks, ...materials } = labById(id);
      const prompts = checks.map(({ prompt, options, hint }) => ({ prompt, options, hint }));
      expect(JSON.stringify([materials, prompts]), id).not.toMatch(answers);
    }
  });
});

describe('engineering lab netlists using the production OrCAD parser', () => {
  it.each([
    ['A', 'checked', 0],
    ['B', 'flagged', 1],
    ['C', 'not_applicable', 0],
  ] as const)('checks isolation revision %s with R13', (rev, status, findingCount) => {
    const lab = labById('isolation');
    const design = parseOrcadNetlist(isolationSample(rev));
    const findings = auditOrcadDesign(design);
    const rule = getOrcadRuleStatuses(design, findings).find(r => r.code === 'R13');
    expect(rule).toMatchObject({ status, findingCount });
    const pins = (net: string) => design.nets[net]?.nodes.map(n => n.refdes + '.' + n.pinNumber) ?? [];
    expect([rev, pins('GND_USB').join('、'), pins('GND_ISO').join('、') || '未找到'])
      .toEqual(lab.rows.find(row => row[0] === rev));
    if (rev === 'B') {
      expect(parseResistanceOhms(design.parts.R_BR.value)).toBe(0);
      expect(findings).toContainEqual(expect.objectContaining({
        ruleId: 'R13-ISOLATION-GROUND-BRIDGE', target: expect.stringContaining('R_BR'), severity: 'CRITICAL',
      }));
    }
    if (rev === 'C') {
      const misplaced = pins('GND_USB').filter(pin => ['J3.2', 'J4.2'].includes(pin));
      expect(misplaced).toHaveLength(lab.checks[0].expected);
      const [, reason, accepted] = lab.checks;
      expect(reason.options?.[reason.expected]).toContain('两地已合并');
      expect(accepted.options?.[accepted.expected]).toContain('无跨接器件');
    }
  });

  it('detects the single J2.2 move on two nets in B and only the approved R4 change in B2', () => {
    const { checks } = labById('eco');
    expect(ecoSample('A')).toEqual(LEVEL_ZERO_NETLIST_SAMPLE);
    const baseline = parseOrcadNetlist(ecoSample('A'));
    const candidate = parseOrcadNetlist(ecoSample('B'));
    const corrected = parseOrcadNetlist(ecoSample('B2'));
    const approved = {
      addedParts: [], removedParts: [], addedNets: [], removedNets: [], changedNets: [],
      changedParts: [{
        refdes: 'R4', oldValue: '1K', newValue: '1.5K',
        oldFootprint: 'R0805', newFootprint: 'R0805', oldPart: 'RES', newPart: 'RES',
      }],
    };
    const diff = diffOrcadDesigns(baseline, candidate);
    expect(diff).toEqual({
      ...approved,
      changedNets: [
        { net: '3V3', removedPins: ['J2.2'], addedPins: [] },
        { net: '5V_IN', removedPins: [], addedPins: ['J2.2'] },
      ],
    });
    expect(diffOrcadDesigns(baseline, corrected)).toEqual(approved);
    expect(corrected.parts.R3).toEqual(baseline.parts.R3);
    expect(checks[0].expected).toBeCloseTo(1000 * (4.8 - 2.1) / parseResistanceOhms(corrected.parts.R4.value)!);
    expect(checks[1].expected).toBe(diff.changedNets.length);
    expect(checks[2].options?.[checks[2].expected]).toContain('B2');
  });
});
