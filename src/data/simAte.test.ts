import { describe, expect, it } from 'vitest';
import { ATE_SIMULATIONS, comparatorThresholds, comparatorWaveform, pmuOperatingPoint } from './simAte';
import { startingValues } from './simulationTypes';

const [pmu, comparator] = ATE_SIMULATIONS;
const pmuPreset = (name: string) => ({ ...startingValues(pmu), ...pmu.presets.find(p => p.label === name)!.values });
const comparatorPreset = (name: string) => ({ ...startingValues(comparator), ...comparator.presets.find(p => p.label === name)!.values });

describe('ATE ideal static PMU', () => {
  it('shows the effect of local versus remote voltage feedback at the same physical load', () => {
    const remote = pmuOperatingPoint(pmuPreset('远端稳压'));
    const local = pmuOperatingPoint(pmuPreset('误取驱动端'));
    expect(remote.reached).toBe(true);
    expect(remote.current).toBeCloseTo(0.015);
    expect(remote.vDut).toBeCloseTo(3);
    expect(remote.vDrive).toBeCloseTo(3.3);
    expect(remote.vShunt).toBeCloseTo(0.15);
    expect(local.reached).toBe(true);
    expect(local.vDrive).toBeCloseTo(3);
    expect(local.vDut).toBeCloseTo(3 * 200 / 220);
    expect(local.vSense).toBeCloseTo(local.vDrive);
  });

  it('distinguishes current, voltage, and driver swing compliance', () => {
    const short = pmuOperatingPoint(pmuPreset('负载短路'));
    expect(short).toMatchObject({ vDut: 0, reached: false, limiting: ['电流限制'] });
    expect(short.current).toBeCloseTo(0.020);
    const fi = pmuOperatingPoint(pmuPreset('FIMV 限压'));
    expect(fi.vDut).toBeCloseTo(3);
    expect(fi.current).toBeCloseTo(0.01);
    expect(fi.limiting).toContain('感测限压');
    const swing = pmuOperatingPoint(pmuPreset('接触阻抗过大'));
    expect(swing.vDrive).toBeCloseTo(4.2);
    expect(swing.vDut).toBeCloseTo(4.2 * 150 / 260);
    expect(swing.limiting).toContain('驱动摆幅限制');
  });

  it('handles zero setpoint and shorted load without a divide-by-zero result', () => {
    const p = pmuOperatingPoint({ ...startingValues(pmu), rLoad: 0, vSet: 0 });
    expect(p).toMatchObject({ reached: true, current: 0, vDut: 0, vDrive: 0, vSense: 0 });
  });
});

describe('ATE inverting comparator hysteresis', () => {
  it('computes upper threshold, lower threshold and loaded open-drain VOH separately', () => {
    const t = comparatorThresholds(comparatorPreset('正常迟滞'));
    const iReleased = (3.3 - 2) / 114.7;
    expect(t.high).toBeCloseTo(2 + 10 * iReleased);
    expect(t.low).toBeCloseTo((2 * 100 + 0.1 * 10) / 110);
    expect(t.highOut).toBeCloseTo(3.3 - iReleased * 4.7);
    expect(t.width).toBeCloseTo(t.high - t.low);
    const loaded = comparatorThresholds(comparatorPreset('上拉过大'));
    expect(loaded.highOut).toBeCloseTo(1.55);
  });

  it('retains either initial state inside a valid hysteresis window', () => {
    const params = comparatorPreset('迟滞过宽／输入不足');
    const high = comparatorWaveform(params);
    const low = comparatorWaveform({ ...params, initialHigh: 0 });
    expect(high.transitions).toBe(0);
    expect(low.transitions).toBe(0);
    expect(high.lastHigh).toBe(true);
    expect(low.lastHigh).toBe(false);
    expect(high.inputMin).toBeGreaterThan(high.thresholds.low);
    expect(high.inputMax).toBeLessThan(high.thresholds.high);
  });

  it('shows a clean four transitions over two normal cycles and extra transitions with open feedback plus noise', () => {
    expect(comparatorWaveform(comparatorPreset('正常迟滞')).transitions).toBe(4);
    const open = comparatorWaveform(comparatorPreset('R_FB 开路＋噪声'));
    expect(open.thresholds.high).toBe(open.thresholds.low);
    expect(open.transitions).toBeGreaterThan(4);
    expect(open.transitionTimes).toHaveLength(open.transitions);
  });
});

it('produces finite plots at all presets and parameter extrema', () => {
  for (const model of ATE_SIMULATIONS) {
    const baseline = startingValues(model);
    const combinations = [baseline, ...model.presets.map(p => ({ ...baseline, ...p.values })),
      ...model.parameters.flatMap(p => [{ ...baseline, [p.key]: p.min }, { ...baseline, [p.key]: p.max }])];
    for (const values of combinations) {
      const result = model.evaluate(values);
      expect(result.metrics.length).toBeGreaterThan(3);
      expect(result.explanations.length).toBeGreaterThan(1);
      for (const plot of result.plots) {
        for (const series of plot.series) {
          expect(series.points.length).toBeGreaterThan(1);
          expect(series.points.every(p => Number.isFinite(p.x) && Number.isFinite(p.y))).toBe(true);
        }
      }
    }
  }
});

