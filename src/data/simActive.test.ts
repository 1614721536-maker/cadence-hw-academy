import { describe, expect, it } from 'vitest';
import { ACTIVE_SIMULATIONS } from './simActive';
import { startingValues, type SimulationModel } from './simulationTypes';

function byId(id: string): SimulationModel {
  return ACTIVE_SIMULATIONS.find(model => model.id === id)!;
}

describe('active simulation model numerical consistency', () => {
  it('returns finite, ordered points in the control envelope and in each preset', () => {
    for (const model of ACTIVE_SIMULATIONS) {
      const extremes = ['min', 'max'].map(bound =>
        Object.fromEntries(model.parameters.map(param => [param.key, bound === 'min' ? param.min : param.max]))
      );
      for (const values of [startingValues(model), ...model.presets.map(preset => preset.values), ...extremes]) {
        const result = model.evaluate(values);
        for (const plot of result.plots) {
          for (const series of plot.series) {
            expect(series.points.length, model.id).toBeGreaterThan(1);
            for (let i = 0; i < series.points.length; i++) {
              expect(Number.isFinite(series.points[i].x)).toBe(true);
              expect(Number.isFinite(series.points[i].y)).toBe(true);
              if (i > 0) expect(series.points[i].x).toBeGreaterThanOrEqual(series.points[i - 1].x);
            }
          }
        }
        expect(result.metrics.some(metric => metric.value.includes('未定义'))).toBe(false);
      }
    }
  });

  it('MOS gate reaches the rated drive in the default case; changing drive does not confuse threshold with full conduction', () => {
    const model = byId('mosfet');
    const full = model.evaluate(startingValues(model));
    const weak = model.evaluate({ ...startingValues(model), vdrive: 3.3 });
    expect(full.metrics[0].value).toBe('0～5 V');
    expect(full.alert).toBe(false);
    expect(weak.alert).toBe(true);
    expect(weak.status).toContain('驱动不足');
    const nominalWave = full.plots[0].series[1].points;
    expect(nominalWave[0].y).toBeCloseTo(nominalWave[nominalWave.length - 1].y, 8);
    const peakCurrent = Math.max(...full.plots[1].series[0].points.map(p => p.y));
    expect(peakCurrent).toBeCloseTo(12 / (12 + 0.05), 5);
    const weakPeak = Math.max(...weak.plots[1].series[0].points.map(p => p.y));
    expect(weakPeak).toBeLessThan(peakCurrent);
    // A slow, high-frequency gate can remain above the threshold between cycles.
    const slow = model.evaluate({ vdrive: 5, rg: 470, cgate: 10, freq: 200, duty: 50 });
    expect(slow.alert).toBe(true);
    expect(slow.plots[0].series[1].points[0].y).toBeGreaterThan(1.8);
  });

  it('opamp waveform respects supply limits and slew limit, and reproduces nominal linear gain', () => {
    const model = byId('opamp');
    const nominal = model.evaluate(startingValues(model));
    const points = nominal.plots[1].series[1].points;
    const gain = 3, amplitude = 0.2, ratio = 1 / Math.sqrt(1 + (10 / (1000 / gain)) ** 2);
    expect(Math.max(...points.map(p => p.y))).toBeCloseTo(gain * 0.5 + gain * amplitude * ratio, 2);
    expect(Math.min(...points.map(p => p.y))).toBeCloseTo(gain * 0.5 - gain * amplitude * ratio, 2);
    const limited = model.evaluate({ vcc: 10, bias: 1, vin: 0.5, rf: 30, rg: 10, freq: 150, gbw: 20, sr: 0.2 });
    expect(limited.status).toContain('SR');
    const slewPoints = limited.plots[1].series[1].points;
    for (let i = 1; i < slewPoints.length; i++) {
      expect(Math.abs((slewPoints[i].y - slewPoints[i - 1].y) / (slewPoints[i].x - slewPoints[i - 1].x))).toBeLessThanOrEqual(0.20000001);
    }
    const clipped = model.evaluate({ vcc: 5, bias: 0.8, vin: 0.4, rf: 70, rg: 10, freq: 10, gbw: 5, sr: 5 });
    expect(clipped.status).toContain('削顶');
    expect(Math.max(...clipped.plots[1].series[1].points.map(p => p.y))).toBeCloseTo(4.8, 5);
  });

  it('buck CCM satisfies volt-second/charge balance and DCM never creates negative inductor current', () => {
    const model = byId('buck');
    const ccm = model.evaluate(startingValues(model));
    expect(ccm.labels.mode).toBe('CCM');
    expect(ccm.labels.vout).toContain('5.04');
    const current = ccm.plots[0].series[0].points.map(p => p.y);
    const ripple = Math.max(...current) - Math.min(...current);
    expect(ripple).toBeCloseTo((12 - 5.04) * (0.42 * 2) / 22, 8);
    const ccmVoltagePoints = ccm.plots[2].series[0].points;
    const voltageRipple = Math.max(...ccmVoltagePoints.map(p => p.y)) - Math.min(...ccmVoltagePoints.map(p => p.y));
    expect(voltageRipple).toBeCloseTo(1000 * ripple / (8 * 0.5 * 47), 5);
    const dcm = model.evaluate({ ...startingValues(model), load: 100 });
    expect(dcm.alert).toBe(true);
    expect(dcm.labels.mode).toBe('DCM');
    expect(parseFloat(dcm.labels.vout)).toBeGreaterThan(5.04);
    const dcmPoints = dcm.plots[0].series[0].points;
    expect(dcmPoints.every(p => p.y >= 0)).toBe(true);
    expect(dcmPoints.filter(p => p.y < 1e-8).length).toBeGreaterThan(2);
    const ripplePoints = dcm.plots[2].series[0].points;
    expect(ripplePoints[ripplePoints.length - 1].y).toBeCloseTo(ripplePoints[0].y, 8);
  });
});

