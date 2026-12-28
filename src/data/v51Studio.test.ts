// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { WAVE_SCENES, designParamsForWave, waveState, waveSummary } from './studioWave';
import { assessTradeoff, studioKey } from './studio';
import { DEFENSE_PROBES, allDefenseGaps, defenseProbesState } from './defense';
import {
  appendBoardHistory,
  diffBoardRevisions,
  evidenceStatus,
  inspectDrc,
  inspectNetlist,
  parseBoardHistory,
} from './boardEvidence';
import {
  SRS_INTERVALS,
  computeMasteryProfile,
  enqueueSrsItem,
  parseSrsQueue,
  reviewSrsItem,
} from './masteryProfile';
import { SAMPLE_BUGGY_ORCAD_TRIPLE, SAMPLE_CLEAN_ORCAD_TRIPLE } from '../utils/orcadAuditor';
import { createDefaultProgress, exportProgressJson, parseProgressBackup } from '../utils/storage';

describe('v51 circuit derivation & dynamic waveform lab', () => {
  it('evaluates finite ordered waveforms across all 4 scenes and all presets', () => {
    expect(WAVE_SCENES.length).toBe(4);
    for (const scene of WAVE_SCENES) {
      for (const preset of scene.presets) {
        const ev = scene.evaluate(preset.values);
        expect(ev.series.length).toBeGreaterThanOrEqual(2);
        for (const series of ev.series) {
          expect(series.points.length).toBeGreaterThan(20);
          let prevX = -Infinity;
          for (const [x, y] of series.points) {
            expect(Number.isFinite(x)).toBe(true);
            expect(Number.isFinite(y)).toBe(true);
            expect(x).toBeGreaterThanOrEqual(prevX);
            prevX = x;
          }
        }
      }
    }
  });

  it('links Rev B user design parameters into W1 and grades wave derivation checks with gap tags', () => {
    const revB = ['buffer', '80', '20', '10', 'VIN', 'SENSE', 'SENSE', 'GND', 'GND', 'SENSE'];
    const synced = designParamsForWave([], revB);
    expect(synced).not.toBeNull();
    expect(synced!.rev).toBe('B');
    expect(synced!.values.r1).toBe(80);
    expect(synced!.values.buffer).toBe(1);

    let ans: string[] = [];
    ans = waveState(ans, 0).update(0, '100'); // wrong (expected 160)
    ans = waveState(ans, 0).update(1, '0'); // wrong (expected 1)
    ans = waveState(ans, 0).update(2, 'checked');
    expect(waveState(ans, 0).passed).toBe(false);
    expect(waveSummary(ans).gaps.length).toBe(2);

    ans = waveState(ans, 0).update(0, '160');
    ans = waveState(ans, 0).update(1, '1');
    ans = waveState(ans, 0).update(2, 'checked');
    expect(waveState(ans, 0).passed).toBe(true);
    expect(waveSummary(ans).passed).toBe(1);
    expect(waveSummary(ans).gaps.length).toBe(0);
  });
});

describe('v51 Rev B infeasibility proof & multi-scheme trade-off', () => {
  it('verifies R_total,min ≈ 84.18 kΩ and R_th,min ≈ 13.13 kΩ > 12 kΩ, rejecting naive direct resistor tuning', () => {
    const note = '满足 180 uA 电流与 2.90 V 输出下限后，并联源阻理论下限 13.13 kΩ 已超 12 kΩ，只能改为运放缓冲。';
    const wrong = assessTradeoff(['84.18', '13.13', 'feasible', 'low-r', note, 'checked']);
    expect(wrong.passed).toBe(false);
    expect(wrong.checks[2][1]).toBe(false);
    expect(wrong.checks[3][1]).toBe(false);

    const right = assessTradeoff(['84.18', '13.13', 'infeasible', 'buffer', note, 'checked']);
    expect(right.passed).toBe(true);
    expect(right.expectedTotal).toBeCloseTo(84.175, 2);
    expect(right.expectedRth).toBeCloseTo(13.128, 2);
  });
});

describe('v51 strict multi-turn defense interrogation', () => {
  it('grades 3-question interrogation chains per round and records missed knowledge gaps', () => {
    expect(DEFENSE_PROBES.length).toBe(4);
    let probes: string[] = [];
    // Round 0: miss Q2
    probes = defenseProbesState(probes, 0).update(0, '0');
    probes = defenseProbesState(probes, 0).update(1, '0'); // wrong, expected 1
    probes = defenseProbesState(probes, 0).update(2, '0');
    probes = defenseProbesState(probes, 0).update(3, 'checked');
    const bad = defenseProbesState(probes, 0);
    expect(bad.passed).toBe(false);
    expect(bad.missedGaps.map(g => g.tag)).toContain('过压保护与钳位回路');
    expect(allDefenseGaps(probes).length).toBe(1);

    // Fix Q2 and re-submit
    probes = defenseProbesState(probes, 0).update(1, '1');
    probes = defenseProbesState(probes, 0).update(3, 'checked');
    expect(defenseProbesState(probes, 0).passed).toBe(true);
    expect(allDefenseGaps(probes).length).toBe(0);
  });
});

describe('v51 5-state board acceptance gate & revision diff', () => {
  const baseNotes = [
    'CTRL-MAIN Rev A',
    'P1 电源与地网核对完成',
    'R03 核对 VCAP_1 电源连接',
    '导出 Allegro DRC 完整文本报告',
    '移除 U1.49 到 +3V3 的错误直连',
    '重导网表并复测 U1.49 对 3V3 开路',
  ];

  it('blocks verifiedPass when CRITICAL netlist findings or non-zero/unknown DRC exist, and tracks remediation diff', () => {
    const buggyNet = inspectNetlist(SAMPLE_BUGGY_ORCAD_TRIPLE).summary;
    const drcDirty = inspectDrc('DRC report\nTotal DRCs: 5').summary;
    const revA = [...baseNotes, 'PNG · 4096 字节', buggyNet, drcDirty, '2026-12-27T10:00:00.000Z'];
    const stA = evidenceStatus(revA);
    expect(stA.complete).toBe(true);
    expect(stA.stage).toBe('action_required');
    expect(stA.verifiedPass).toBe(false);
    expect(stA.critical).toBeGreaterThan(0);
    expect(stA.drcCount).toBe(5);
    expect(stA.blockers.length).toBe(2);

    // Unknown DRC count also blocks verifiedPass even with clean netlist
    const cleanNet = inspectNetlist(SAMPLE_CLEAN_ORCAD_TRIPLE).summary;
    const drcUnknown = inspectDrc('DRC report\nSpacing warning').summary;
    const revUnknown = [...baseNotes, 'PNG · 4096 字节', cleanNet, drcUnknown, '2026-12-27T11:00:00.000Z'];
    expect(evidenceStatus(revUnknown).verifiedPass).toBe(false);
    expect(evidenceStatus(revUnknown).stage).toBe('action_required');

    // Clean netlist + explicit 0 DRC passes verification and records remediation diff
    const drcZero = inspectDrc('DRC report\nTotal DRC violations: 0').summary;
    const revB = [
      'CTRL-MAIN Rev B',
      ...baseNotes.slice(1),
      'PNG · 4096 字节',
      cleanNet,
      drcZero,
      '2026-12-27T12:00:00.000Z',
    ];
    const stB = evidenceStatus(revB);
    expect(stB.complete).toBe(true);
    expect(stB.stage).toBe('verified');
    expect(stB.verifiedPass).toBe(true);
    expect(stB.blockers.length).toBe(0);

    let hist = appendBoardHistory([], revA);
    hist = appendBoardHistory(hist, revB);
    const parsed = parseBoardHistory(hist);
    expect(parsed.length).toBe(2);
    const diff = diffBoardRevisions(parsed[0], parsed[1]);
    expect(diff.deltaCritical).toBeLessThan(0);
    expect(diff.deltaDrc).toBe(-5);
    expect(diff.remediated).toBe(true);
  });
});

describe('v51 capability radar, 1/3/7/15/30d SRS, and JSON backup round-trip', () => {
  it('advances SRS intervals 1→3→7→15→30 days on recall, resets to 1 on miss, and round-trips through backup JSON', () => {
    let srs = enqueueSrsItem([], 'gap-pmos', 'PMOS 高温关断漏电边界', '2026-12-27');
    let parsed = parseSrsQueue(srs);
    expect(parsed.length).toBe(1);
    expect(parsed[0].stage).toBe(0);
    expect(parsed[0].dueDate).toBe('2026-12-28'); // +1 day

    // Step through 3, 7, 15, 30 days
    for (let s = 1; s < SRS_INTERVALS.length; s++) {
      srs = reviewSrsItem(srs, 'gap-pmos', true, parsed[0].dueDate);
      parsed = parseSrsQueue(srs);
      expect(parsed[0].stage).toBe(s);
    }
    expect(parsed[0].dueDate).toBe('2027-02-21'); // +30 days from 2027-01-22

    // Miss resets back to stage 0 (+1 day)
    srs = reviewSrsItem(srs, 'gap-pmos', false, '2027-02-21');
    parsed = parseSrsQueue(srs);
    expect(parsed[0].stage).toBe(0);
    expect(parsed[0].dueDate).toBe('2027-02-22');
    expect(parsed[0].misses).toBe(2);

    // Full backup round-trip with all v51 studio keys
    const p = createDefaultProgress();
    p.labResponses = {
      [studioKey('srs')]: srs,
      [studioKey('tradeoff')]: ['84.18', '13.13', 'infeasible', 'buffer', '采用单位增益运放缓冲解决 13.13kΩ 不可行边界。', 'checked'],
      [studioKey('wave')]: ['160', '1', 'checked', '', '', '', '', '', '', '', '', ''],
      [studioKey('probe')]: ['0', '1', '0', 'checked', '', '', '', '', '', '', '', '', '', '', '', ''],
      [studioKey('board-hist')]: ['CTRL-MAIN Rev A|2026-12-27T10:00:00.000Z|10|12|2|1|0|5|action_required|修复 VCAP 直连'],
    };
    const roundTrip = parseProgressBackup(exportProgressJson(p));
    expect(roundTrip.ok).toBe(true);
    if (roundTrip.ok) {
      const profile = computeMasteryProfile(roundTrip.data, '2027-02-22');
      expect(profile.radar.length).toBe(8);
      for (const axis of profile.radar) {
        expect(axis.score).toBeGreaterThanOrEqual(0);
        expect(axis.score).toBeLessThanOrEqual(100);
      }
      expect(profile.dueSrs.length).toBe(1);
    }
  });
});
