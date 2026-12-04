import { describe, it, expect } from 'vitest';
import {
  E24_SERIES,
  E96_SERIES,
  calcTraceWidth,
  calcImpedance,
  calcViaParams,
  calcDcdcDivider,
  calcRcFilter,
  calcLedResistor,
} from './calculators';

describe('Standard resistor tables', () => {
  it('contains exact IEC E24 (24 values) and E96 (96 values) strictly increasing series', () => {
    expect(E24_SERIES).toHaveLength(24);
    expect(E96_SERIES).toHaveLength(96);
    for (let i = 1; i < E24_SERIES.length; i++) {
      expect(E24_SERIES[i]).toBeGreaterThan(E24_SERIES[i - 1]);
    }
    for (let i = 1; i < E96_SERIES.length; i++) {
      expect(E96_SERIES[i]).toBeGreaterThan(E96_SERIES[i - 1]);
    }
  });
});

describe('calcTraceWidth (IPC-2221)', () => {
  it('computes external 1oz trace width, resistance, voltage drop, and power loss for 2A @ 10C', () => {
    const res = calcTraceWidth({
      currentA: 2,
      copperOz: 1,
      tempRiseC: 10,
      layer: 'external',
      lengthMm: 50,
    });

    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.widthMil).toBeGreaterThan(28);
    expect(res.widthMil).toBeLessThan(32);
    expect(res.widthMm).toBeCloseTo(res.widthMil * 0.0254, 4);
    expect(res.resistanceOhm).toBeGreaterThan(0);
    expect(res.voltageDropMv).toBeGreaterThan(50);
    expect(res.powerLossMw).toBeCloseTo(2 * 2 * res.resistanceOhm * 1000, 4);
    // voltageDropMv > 50 should trigger engineering advice for copper pour or 2oz
    expect(res.advice).toMatch(/铺铜|2\s*oz/i);
  });

  it('requires more than 2x wider trace on internal layers than external layers', () => {
    const ext = calcTraceWidth({
      currentA: 2,
      copperOz: 1,
      tempRiseC: 10,
      layer: 'external',
      lengthMm: 20,
    });
    const intl = calcTraceWidth({
      currentA: 2,
      copperOz: 1,
      tempRiseC: 10,
      layer: 'internal',
      lengthMm: 20,
    });

    expect(ext.ok).toBe(true);
    expect(intl.ok).toBe(true);
    if (!ext.ok || !intl.ok) return;

    // k_ext / k_int = 2 => width ratio = 2^(1/0.725) ≈ 2.601
    expect(intl.widthMil / ext.widthMil).toBeCloseTo(Math.pow(2, 1 / 0.725), 3);
  });

  it('warns when trace width exceeds 2.5 mm', () => {
    const res = calcTraceWidth({
      currentA: 8,
      copperOz: 1,
      tempRiseC: 10,
      layer: 'external',
      lengthMm: 10,
    });

    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.widthMm).toBeGreaterThan(2.5);
    expect(res.advice).toMatch(/铺铜|2\s*oz/i);
  });

  it('guards against zero, negative, and non-finite inputs', () => {
    expect(
      calcTraceWidth({ currentA: 0, copperOz: 1, tempRiseC: 10, layer: 'external', lengthMm: 50 }).ok
    ).toBe(false);
    expect(
      calcTraceWidth({ currentA: 2, copperOz: -1, tempRiseC: 10, layer: 'external', lengthMm: 50 }).ok
    ).toBe(false);
    expect(
      calcTraceWidth({ currentA: Number.NaN, copperOz: 1, tempRiseC: 10, layer: 'external', lengthMm: 50 }).ok
    ).toBe(false);
    expect(
      calcTraceWidth({ currentA: 2, copperOz: 1, tempRiseC: Number.POSITIVE_INFINITY, layer: 'external', lengthMm: 50 }).ok
    ).toBe(false);
  });
});

describe('calcImpedance (IPC-2141)', () => {
  it('computes ~50 ohm microstrip single-ended and coupled differential impedance', () => {
    const res = calcImpedance({
      topology: 'microstrip',
      er: 4.3,
      hMil: 4,
      wMil: 6.5,
      tMil: 1.4,
      sMil: 6,
    });

    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.z0).toBeGreaterThan(42);
    expect(res.z0).toBeLessThan(58);
    expect(res.zDiff).toBeLessThan(2 * res.z0);
    expect(res.zDiff).toBeGreaterThan(0);
    expect(res.standardHints.join(' ')).toContain('50');
    expect(res.standardHints.join(' ')).toContain('90');
    expect(res.standardHints.join(' ')).toContain('100');
    expect(res.advice).toMatch(/板厂|叠层/);
  });

  it('computes symmetric stripline single-ended and differential impedance', () => {
    const res = calcImpedance({
      topology: 'stripline',
      er: 4.2,
      hMil: 12,
      wMil: 4.5,
      tMil: 0.7,
      sMil: 5,
    });

    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.z0).toBeGreaterThan(45);
    expect(res.z0).toBeLessThan(55);
    expect(res.zDiff).toBeLessThan(2 * res.z0);
    expect(res.zDiff).toBeGreaterThan(75);
  });

  it('guards against invalid geometry producing non-positive log argument or non-finite values', () => {
    // Extremely wide trace relative to dielectric height => logArg <= 1
    const badMicrostrip = calcImpedance({
      topology: 'microstrip',
      er: 4.3,
      hMil: 1,
      wMil: 50,
      tMil: 1.4,
      sMil: 5,
    });
    expect(badMicrostrip.ok).toBe(false);

    const badStripline = calcImpedance({
      topology: 'stripline',
      er: 4.2,
      hMil: 2,
      wMil: 20,
      tMil: 1.4,
      sMil: 5,
    });
    expect(badStripline.ok).toBe(false);

    const negativeInput = calcImpedance({
      topology: 'microstrip',
      er: 0,
      hMil: 4,
      wMil: 6,
      tMil: 1.4,
      sMil: 6,
    });
    expect(negativeInput.ok).toBe(false);

    const nanInput = calcImpedance({
      topology: 'microstrip',
      er: 4.3,
      hMil: Number.NaN,
      wMil: 6,
      tMil: 1.4,
      sMil: 6,
    });
    expect(nanInput.ok).toBe(false);
  });
});

describe('calcViaParams', () => {
  it('computes single-via current, inductance, and derated via count for 0.3/0.6mm via', () => {
    const res = calcViaParams({
      drillMm: 0.3,
      padMm: 0.6,
      boardThicknessMm: 1.6,
      totalCurrentA: 3,
      platingMil: 1,
    });

    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.singleViaCurrentA).toBeGreaterThan(1.5);
    expect(res.singleViaCurrentA).toBeLessThan(2.5);
    expect(res.inductanceNh).toBeGreaterThan(0.8);
    expect(res.inductanceNh).toBeLessThan(2.0);
    expect(res.recommendedVias).toBeGreaterThanOrEqual(2);
    expect(res.annularRingMm).toBeCloseTo(0.15, 4);
  });

  it('defaults platingMil to 1 mil when omitted', () => {
    const withDefault = calcViaParams({
      drillMm: 0.3,
      padMm: 0.6,
      boardThicknessMm: 1.6,
      totalCurrentA: 2,
    });
    const explicit = calcViaParams({
      drillMm: 0.3,
      padMm: 0.6,
      boardThicknessMm: 1.6,
      totalCurrentA: 2,
      platingMil: 1,
    });

    expect(withDefault.ok).toBe(true);
    expect(explicit.ok).toBe(true);
    if (!withDefault.ok || !explicit.ok) return;

    expect(withDefault.singleViaCurrentA).toBeCloseTo(explicit.singleViaCurrentA, 6);
    expect(withDefault.inductanceNh).toBeCloseTo(explicit.inductanceNh, 6);
  });

  it('handles 0.10 mm annular ring IEEE-754 boundary without false warning and warns below 0.10 mm', () => {
    // (0.6 - 0.4) / 2 === 0.09999999999999998 in IEEE-754
    const exactBoundary = calcViaParams({
      drillMm: 0.4,
      padMm: 0.6,
      boardThicknessMm: 1.6,
      totalCurrentA: 1,
    });
    expect(exactBoundary.ok).toBe(true);
    if (!exactBoundary.ok) return;
    expect(exactBoundary.advice).not.toMatch(/建议\s*≥\s*0\.10\s*mm|破环风险/);
    expect(exactBoundary.advice).toMatch(/孔环余量良好/);

    const narrowRing = calcViaParams({
      drillMm: 0.3,
      padMm: 0.45,
      boardThicknessMm: 1.6,
      totalCurrentA: 1,
    });
    expect(narrowRing.ok).toBe(true);
    if (!narrowRing.ok) return;
    expect(narrowRing.advice).toMatch(/建议\s*≥\s*0\.10\s*mm/);
  });

  it('guards against padMm <= drillMm and non-positive or non-finite values', () => {
    expect(
      calcViaParams({ drillMm: 0.3, padMm: 0.3, boardThicknessMm: 1.6, totalCurrentA: 2 }).ok
    ).toBe(false);
    expect(
      calcViaParams({ drillMm: 0.4, padMm: 0.3, boardThicknessMm: 1.6, totalCurrentA: 2 }).ok
    ).toBe(false);
    expect(
      calcViaParams({ drillMm: 0, padMm: 0.6, boardThicknessMm: 1.6, totalCurrentA: 2 }).ok
    ).toBe(false);
    expect(
      calcViaParams({ drillMm: 0.3, padMm: 0.6, boardThicknessMm: Number.NaN, totalCurrentA: 2 }).ok
    ).toBe(false);
  });
});

describe('calcDcdcDivider (E96 1%)', () => {
  it('calculates ideal Rtop and matches E96 45.3k for 3.3V / 0.6V / 10k', () => {
    const res = calcDcdcDivider({
      vout: 3.3,
      vref: 0.6,
      rBotKohm: 10,
    });

    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.rTopIdealKohm).toBeCloseTo(45, 6);
    expect(res.rTopE96Kohm).toBeCloseTo(45.3, 4);
    expect(res.actualVout).toBeCloseTo(3.318, 4);
    expect(Math.abs(res.errorPct)).toBeLessThan(1);
    expect(res.dividerCurrentUa).toBeCloseTo((3.3 / (45.3 + 10)) * 1000, 4);
  });

  it('handles decade boundary matching accurately (e.g. ~9.95k -> 10k)', () => {
    const res = calcDcdcDivider({
      vout: 1.995,
      vref: 1.0,
      rBotKohm: 10,
    });

    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.rTopIdealKohm).toBeCloseTo(9.95, 4);
    expect(res.rTopE96Kohm).toBeCloseTo(10, 4);
  });

  it('guards against extreme overflow/underflow without hanging', () => {
    expect(calcDcdcDivider({ vout: 1e307, vref: 0.6, rBotKohm: 100 }).ok).toBe(false);
    expect(calcDcdcDivider({ vout: 3.3, vref: 0.6, rBotKohm: 1e-320 }).ok).toBe(false);
    expect(calcDcdcDivider({ vout: 1e307, vref: 0.6, rBotKohm: 1e-320 }).ok).toBe(false);
  });

  it('guards against vout <= vref, non-positive values, and NaN', () => {
    expect(calcDcdcDivider({ vout: 0.6, vref: 0.6, rBotKohm: 10 }).ok).toBe(false);
    expect(calcDcdcDivider({ vout: 0.5, vref: 0.6, rBotKohm: 10 }).ok).toBe(false);
    expect(calcDcdcDivider({ vout: 3.3, vref: 0, rBotKohm: 10 }).ok).toBe(false);
    expect(calcDcdcDivider({ vout: 3.3, vref: 0.6, rBotKohm: -1 }).ok).toBe(false);
    expect(calcDcdcDivider({ vout: Number.NaN, vref: 0.6, rBotKohm: 10 }).ok).toBe(false);
  });
});

describe('calcRcFilter', () => {
  it('computes fc, tau, rise time, attenuation, and edge-rounding warning', () => {
    const res = calcRcFilter({
      rOhm: 1000,
      cNf: 10,
      signalFreqHz: 100000,
    });

    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.tauUs).toBeCloseTo(10, 6);
    expect(res.fcHz).toBeCloseTo(15915.4943, 2);
    expect(res.riseTimeUs).toBeCloseTo(22, 6);
    expect(res.attenuationDb).toBeDefined();
    expect(res.attenuationDb!).toBeLessThan(-15);
    expect(res.warning).toBeTruthy();
  });

  it('does not warn when signalFreqHz <= fcHz / 3 or when omitted', () => {
    const safe = calcRcFilter({
      rOhm: 1000,
      cNf: 10,
      signalFreqHz: 1000,
    });
    expect(safe.ok).toBe(true);
    if (safe.ok) {
      expect(safe.warning).toBeUndefined();
      expect(safe.attenuationDb).toBeDefined();
      expect(safe.attenuationDb!).toBeGreaterThan(-1);
    }

    const noSig = calcRcFilter({ rOhm: 1000, cNf: 10 });
    expect(noSig.ok).toBe(true);
    if (noSig.ok) {
      expect(noSig.attenuationDb).toBeUndefined();
      expect(noSig.warning).toBeUndefined();
    }
  });

  it('gives ~-3.01 dB attenuation at the cutoff frequency fc', () => {
    const base = calcRcFilter({ rOhm: 1000, cNf: 10 });
    expect(base.ok).toBe(true);
    if (!base.ok) return;

    const atFc = calcRcFilter({
      rOhm: 1000,
      cNf: 10,
      signalFreqHz: base.fcHz,
    });
    expect(atFc.ok).toBe(true);
    if (!atFc.ok) return;

    expect(atFc.attenuationDb).toBeCloseTo(-3.0103, 3);
  });

  it('guards against non-positive or non-finite inputs', () => {
    expect(calcRcFilter({ rOhm: 0, cNf: 10 }).ok).toBe(false);
    expect(calcRcFilter({ rOhm: 1000, cNf: -5 }).ok).toBe(false);
    expect(calcRcFilter({ rOhm: 1000, cNf: 10, signalFreqHz: -100 }).ok).toBe(false);
    expect(calcRcFilter({ rOhm: Number.POSITIVE_INFINITY, cNf: 10 }).ok).toBe(false);
  });
});

describe('calcLedResistor (E24 5%)', () => {
  it('computes ideal 300 ohm, E24 standard resistor, low power package, and debug tip', () => {
    const res = calcLedResistor({
      supplyV: 3.3,
      vfV: 1.8,
      targetMa: 5,
    });

    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.rIdealOhm).toBeCloseTo(300, 6);
    expect([300, 330]).toContain(res.rStandardOhm);
    expect(res.actualMa).toBeCloseTo(((3.3 - 1.8) / res.rStandardOhm) * 1000, 4);
    expect(res.powerMw).toBeLessThan(50);
    expect(res.recommendedPkg).toBe('0402');
    expect(res.debugTip).toMatch(/阳极|Anode/i);
    expect(res.debugTip).toMatch(/阴极|Cathode/i);
  });

  it('selects appropriate SMD package sizes across power thresholds', () => {
    // 12V, Vf=2V, 4mA => R=2500 (E24: 2400 or 2700), P ≈ 37-42 mW => 0603
    const p0603 = calcLedResistor({ supplyV: 12, vfV: 2, targetMa: 4 });
    expect(p0603.ok).toBe(true);
    if (p0603.ok) expect(p0603.recommendedPkg).toBe('0603');

    // 12V, Vf=2V, 8mA => P ≈ 80 mW => 0805
    const p0805 = calcLedResistor({ supplyV: 12, vfV: 2, targetMa: 8 });
    expect(p0805.ok).toBe(true);
    if (p0805.ok) expect(p0805.recommendedPkg).toBe('0805');

    // 24V, Vf=2V, 10mA => P ≈ 220 mW => 1206
    const p1206 = calcLedResistor({ supplyV: 24, vfV: 2, targetMa: 10 });
    expect(p1206.ok).toBe(true);
    if (p1206.ok) expect(p1206.recommendedPkg).toBe('1206');
  });

  it('guards against extreme overflow inputs without hanging', () => {
    expect(calcLedResistor({ supplyV: 1e307, vfV: 1.8, targetMa: 5 }).ok).toBe(false);
    expect(calcLedResistor({ supplyV: 1e307, vfV: 1.8, targetMa: 10000 }).ok).toBe(false);
  });

  it('guards against supplyV <= vfV, vfV < 0, targetMa <= 0, and non-finite values', () => {
    expect(calcLedResistor({ supplyV: 1.8, vfV: 1.8, targetMa: 5 }).ok).toBe(false);
    expect(calcLedResistor({ supplyV: 1.5, vfV: 1.8, targetMa: 5 }).ok).toBe(false);
    expect(calcLedResistor({ supplyV: 3.3, vfV: -0.2, targetMa: 5 }).ok).toBe(false);
    expect(calcLedResistor({ supplyV: 3.3, vfV: 1.8, targetMa: 0 }).ok).toBe(false);
    expect(calcLedResistor({ supplyV: Number.NaN, vfV: 1.8, targetMa: 5 }).ok).toBe(false);
  });
});
