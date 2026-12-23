import { describe, expect, it } from 'vitest';
import { PASSIVE_SIMULATIONS } from './simPassive';
import { startingValues } from './simulationTypes';

const [divider, rc, rl] = PASSIVE_SIMULATIONS;
const numeric = (label: string) => Number.parseFloat(label);

describe('passive learning simulations', () => {
  it('solves loaded, open and shorted divider states using the same network', () => {
    const values = startingValues(divider);
    const result = divider.evaluate(values);
    expect(numeric(result.labels.vout)).toBeCloseTo(12 / 7, 3);
    expect(numeric(result.labels.rth)).toBeCloseTo(7.5, 3);
    expect(numeric(result.labels.topI)).toBeCloseTo(
      numeric(result.labels.botI) + numeric(result.labels.loadI), 2,
    );

    const open = divider.evaluate({ ...values, loadOn: 0 });
    expect(open.labels.vout).toBe('3 V');
    expect(open.labels.loadI).toBe('0 mA');

    const short = divider.evaluate({ ...values, rLoad: 0 });
    expect(short.labels.vout).toBe('0 V');
    expect(short.labels.topI).toBe('0.4 mA');
    expect(short.labels.loadI).toBe('0.4 mA');
    expect(short.alert).toBe(true);
  });

  it('keeps capacitor voltage continuous across a pulse while resistor current reverses', () => {
    const values = startingValues(rc);
    const result = rc.evaluate(values);
    expect(result.labels.tau).toBe('1 ms');
    expect(numeric(result.labels.vcap)).toBeCloseTo(3.3 * (1 - Math.exp(-1)), 3);

    const [voltage, current] = result.plots;
    const capacitor = voltage.series[1].points;
    const switchVoltage = capacitor.filter(point => point.x === values.onMs);
    expect(switchVoltage).toHaveLength(2);
    expect(switchVoltage[0].y).toBeCloseTo(switchVoltage[1].y, 10);
    const switchCurrent = current.series[0].points.filter(point => point.x === values.onMs);
    expect(switchCurrent[0].y).toBeGreaterThan(0);
    expect(switchCurrent[1].y).toBeLessThan(0);

    const open = rc.evaluate({ ...values, cFault: 1 });
    const short = rc.evaluate({ ...values, cFault: 2 });
    expect(open.labels.vcap).toBe('3.3 V');
    expect(open.labels.ir).toBe('0 mA');
    expect(short.labels.vcap).toBe('0 V');
    expect(short.labels.ir).toBe('0.33 mA');
    expect(short.alert).toBe(true);
    expect(rc.evaluate({ ...values, r: 100 }).metrics.some(m => m.value === '高电平内未达到')).toBe(true);
  });

  it('keeps inductor current continuous and models negative inductor voltage in ideal freewheel', () => {
    const values = startingValues(rl);
    const result = rl.evaluate(values);
    expect(result.labels.tau).toBe('0.1 ms');
    expect(numeric(result.labels.coilI)).toBeCloseTo(50 * (1 - Math.exp(-1)), 3);

    const switchCurrent = result.plots[0].series[0].points.filter(point => point.x === values.onMs);
    expect(switchCurrent).toHaveLength(2);
    expect(switchCurrent[0].y).toBeCloseTo(switchCurrent[1].y, 10);
    const switchVoltage = result.plots[1].series[1].points.filter(point => point.x === values.onMs);
    expect(switchVoltage[0].y).toBeGreaterThan(0);
    expect(switchVoltage[1].y).toBeLessThan(0);
    const decay = rl.evaluate({ ...values, probeMs: 0.6 });
    expect(numeric(decay.labels.coilI)).toBeCloseTo(50 * (1 - Math.exp(-5)) * Math.exp(-1), 3);
    expect(numeric(decay.labels.vl)).toBeLessThan(0);
    expect(numeric(decay.labels.energy)).toBeGreaterThan(0);

    const open = rl.evaluate({ ...values, coilOpen: 1 });
    expect(open.labels.coilI).toBe('0 mA');
    expect(open.labels.energy).toBe('0 µJ');
    expect(open.plots).toHaveLength(1);
  });

  it('produces finite, ordered sample points for every preset and parameter bound', () => {
    for (const model of PASSIVE_SIMULATIONS) {
      const defaults = startingValues(model);
      const boundaryInputs = [
        Object.fromEntries(model.parameters.map(p => [p.key, p.min])),
        Object.fromEntries(model.parameters.map(p => [p.key, p.max])),
      ];
      const cases = [defaults, ...model.presets.map(preset => ({ ...defaults, ...preset.values })), ...boundaryInputs];
      for (const values of cases) {
        for (const plot of model.evaluate(values).plots) {
          for (const series of plot.series) {
            expect(series.points.length).toBeGreaterThan(1);
            expect(series.points.every((p, i, points) =>
              Number.isFinite(p.x) && Number.isFinite(p.y) && (i === 0 || p.x >= points[i - 1].x),
            )).toBe(true);
          }
        }
      }
    }
  });
});

