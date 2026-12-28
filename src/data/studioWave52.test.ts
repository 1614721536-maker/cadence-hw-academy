import { describe, expect, it } from 'vitest';
import { WAVE_SCENES, designParamsForWave, waveState, waveSummary } from './studioWave';

const [afe, pmos, buck, line] = WAVE_SCENES;

describe('Waveform teaching models', () => {
  it('preserves design values and uses the selected revision’s source limit', () => {
    const a = ['direct', '60', '20', '10'];
    const draft = designParamsForWave(a, ['buffer', '80']);
    expect(draft?.rev).toBe('A');
    expect(afe.evaluate(draft!.values).alert).toBe(false);
    expect(afe.evaluate({ ...draft!.values, directLimit: 12 }).alert).toBe(true);
    const b = designParamsForWave(a, ['buffer', '210.25', '66', '80']);
    expect(b?.values).toMatchObject({ r1: 210.25, r2: 66, c1: 80, directLimit: 12 });
    expect(designParamsForWave([], ['direct', '0', '1', '1'])).toBeNull();
  });

  it('shows the actual charge-sharing discontinuity at the marked sampling time', () => {
    const ev = afe.evaluate({ buffer: 0, fault: 2 });
    const points = ev.series[0].points.filter(([t]) => t === ev.event?.time);
    expect(points).toHaveLength(2);
    expect(points[1][1] / points[0][1]).toBeCloseTo(50 / (50 + 20));
    expect(afe.evaluate({ buffer: 1 }).metrics[3].value).toBe('0 mV');
    expect(afe.evaluate({ fault: 1 }).series[0].points.slice(-1)[0][1]).toBe(3.6);
  });

  it('subtracts pull-up current, handles stalled gates, and preserves C·dV/dt for fast edges', () => {
    const stalled = pmos.evaluate({ rg: 100, rpu: 10 });
    expect(stalled.alert).toBe(true);
    expect(stalled.metrics[0].value).toBe('未跨过');
    expect(stalled.series[1].points.slice(-1)[0][1]).toBeLessThan(2.8);
    const fast = pmos.evaluate({ rg: 1, rpu: 10, cload: 10 });
    const tUs = 12 / (9.2 - 0.28);
    expect(parseFloat(fast.metrics[1].value)).toBeCloseTo(10 * 12 / tUs);
    expect(pmos.evaluate({ ileak: 10, rpu: 90 }).metrics[3].status).toBe('bad');
  });

  it('flags the stated phase and inductor margin criteria and keeps the worst droop visible', () => {
    expect(buck.evaluate({ pm: 40 }).metrics[3].status).toBe('bad');
    expect(buck.evaluate({ pm: 45 }).metrics[3].status).toBe('ok');
    expect(buck.evaluate({ istep: 3 }).metrics[1].status).toBe('bad');
    const heavy = buck.evaluate({ istep: 4, pm: 15 });
    expect(Math.min(...heavy.series[0].points.map(p => p[1]))).toBeGreaterThan(heavy.yRange[0]);
  });

  it('absorbs the returning step at a matched source and shows the full far-end voltage', () => {
    const [rx, tx] = line.evaluate({}).series;
    expect(tx.points.find(([t]) => t >= 0.4)?.[1]).toBeCloseTo(1.65);
    expect(tx.points.slice(-1)[0][1]).toBeCloseTo(3.3);
    expect(Math.max(...rx.points.map(p => p[1]))).toBeCloseTo(3.3);
    expect(line.evaluate({ rs: 0 }).alert).toBe(true);
  });

  it('grades only complete, correct submissions and invalidates edits', () => {
    expect(waveState(['', '', 'checked'], 0).submitted).toBe(false);
    expect(waveSummary(['160xyz', '1', 'checked']).passed).toBe(0);
    const correct = waveState(['160', '1', 'checked'], 0);
    expect(correct.passed).toBe(true);
    expect(waveSummary(correct.update(0, '160.0')).passed).toBe(0);
  });
});
