import { describe, expect, it } from 'vitest';
import { POWER_CONTROL_SIMULATIONS } from './simPowerControl';
import { normalizeValues, scenarioValues, simulationById, simulationText } from './simulations';

describe('Task 2: 新增五套交互式电路仿真数值与边界单测', () => {
  it('1. Buck 闭环反馈：验证设定公式、加载下冲、限流塌陷、R_TOP 开路过压与欠阻尼振铃', () => {
    const model = simulationById('buck-loop');
    const base = model.evaluate(normalizeValues(model));
    expect(base.metrics[0].value).toBe('3.3 V');
    expect(base.alert).toBe(false);

    // Larger COUT reduces load-step undershoot monotonically
    const bigCap = model.evaluate(normalizeValues(model, { c: 180 }));
    const baseDip = parseFloat(base.metrics[1].value);
    const bigCapDip = parseFloat(bigCap.metrics[1].value);
    expect(bigCapDip).toBeLessThan(baseDip);

    // R_TOP open fault drives FB=0 and triggers severe overvoltage alert
    const fbOpen = model.evaluate(scenarioValues(model, { fault: 1 }));
    expect(fbOpen.alert).toBe(true);
    expect(fbOpen.status).toContain('过压');
    expect(parseFloat(fbOpen.metrics[5].value)).toBeGreaterThan(6);

    // Low damping triggers ringing warning
    const lowDamp = model.evaluate(scenarioValues(model, { fault: 2 }));
    expect(lowDamp.alert).toBe(true);
    expect(lowDamp.status).toContain('振铃');

    // Load exceeding current limit triggers clamp
    const limited = model.evaluate(scenarioValues(model, { iBase: 2.0, iStep: 2.0, iLim: 2.5 }));
    expect(limited.alert).toBe(true);
    expect(limited.status).toContain('限流');
  });

  it('2. LDO 稳压：验证压差跌落、功耗热阻结温计算、限流与经典 1117 低 ESR 振荡', () => {
    const model = simulationById('ldo');
    // 5V -> 3.3V @ 0.4A: P_D ≈ (5-3.3)*0.4 = 0.68W, T_J ≈ 30 + 0.68*70 = 77.6 °C
    const nominal = model.evaluate(normalizeValues(model));
    expect(nominal.metrics[0].value).toBe('3.3 V');
    expect(parseFloat(nominal.metrics[3].value)).toBeCloseTo(77.6, 0);
    expect(nominal.alert).toBe(false);

    // 12V -> 3.3V @ 0.4A: P_D ≈ 3.48W, T_J ≈ 273.6 °C -> thermal shutdown warning
    const hot = model.evaluate(scenarioValues(model, { vin: 12, voutSet: 3.3, iLoad: 0.4, thetaJa: 70, tAmb: 30 }));
    expect(hot.alert).toBe(true);
    expect(hot.status).toContain('热关断');
    expect(parseFloat(hot.metrics[3].value)).toBeGreaterThan(250);

    // Dropout when VIN = 3.5V, V_DO = 0.5V
    const dropout = model.evaluate(scenarioValues(model, { vin: 3.5, voutSet: 3.3, vdo: 0.5, iLoad: 0.8, iLim: 0.8 }));
    expect(dropout.alert).toBe(true);
    expect(parseFloat(dropout.metrics[0].value)).toBeCloseTo(3.0, 2);

    // Classic 1117 with 0.02 Ω MLCC triggers oscillation warning, while 1.0 Ω tantalum is stable
    const mlcc1117 = model.evaluate(scenarioValues(model, { ldoType: 1, vdo: 1.2, cout: 22, esr: 0.02 }));
    expect(mlcc1117.alert).toBe(true);
    expect(mlcc1117.status).toContain('振荡');
    const tant1117 = model.evaluate(scenarioValues(model, { ldoType: 1, vdo: 1.2, cout: 22, esr: 1.0 }));
    expect(tant1117.alert).toBe(false);
  });

  it('3. ADC 采样保持：验证精确两节点建立解析解与 0.5 LSB 边界判定', () => {
    const model = simulationById('adc-sh');
    // Unbuffered analytical check: C_F=0, R_SRC=25k, R_F=1k, R_SW=500 -> R=26.5k, C_SH=10pF -> tau=0.265 µs
    // At t=0.5 µs, residual = 2.5 * exp(-0.5/0.265) = 0.3789 V; 12-bit 3.3V -> 1 LSB = 0.8057 mV -> ~470.3 LSB
    const highR = model.evaluate(scenarioValues(model, { vSrc: 2.5, vRef: 3.3, bits: 12, vHold0: 0, rSrc: 25, rFilt: 1, cFilt: 0, rSw: 500, cSh: 10, tAcq: 0.5 }));
    expect(highR.alert).toBe(true);
    expect(parseFloat(highR.metrics[0].value)).toBeCloseTo(470.3, 0);

    // Buffered low source R + 1nF C_F settles well below 0.5 LSB in 1.0 µs
    const buffered = model.evaluate(scenarioValues(model, { rSrc: 0.05, rFilt: 0.05, cFilt: 1, tAcq: 1.0, bits: 14 }));
    expect(buffered.alert).toBe(false);
    expect(parseFloat(buffered.metrics[0].value)).toBeLessThan(0.5);

    // Charge-sharing bucket ratio: increasing C_F reduces kickback droop monotonically
    const smallCf = model.evaluate(scenarioValues(model, { rSrc: 10, rFilt: 1, cFilt: 1, tAcq: 1 }));
    const bigCf = model.evaluate(scenarioValues(model, { rSrc: 10, rFilt: 1, cFilt: 20, tAcq: 1 }));
    expect(parseFloat(bigCf.metrics[2].value)).toBeLessThan(parseFloat(smallCf.metrics[2].value));
  });

  it('4. PMOS 高边开关：验证源极参考 V_GS、欧姆区导通、GPIO 直连陷阱、体二极管倒灌与防反接', () => {
    const model = simulationById('pmos-highside');
    const nominal = model.evaluate(normalizeValues(model));
    expect(nominal.alert).toBe(false);
    expect(nominal.metrics[0].value).toBe('-12 V');
    expect(nominal.metrics[1].value).toContain('欧姆区');

    // 3.3V GPIO direct trap at 24V -> V_GS = 3.3 - 24 = -20.7 V -> oxide overstress + stuck ON
    const gpioTrap = model.evaluate(scenarioValues(model, { driveMode: 1, vin: 24, vZener: 0 }));
    expect(gpioTrap.alert).toBe(true);
    expect(gpioTrap.metrics[0].value).toBe('-20.7 V');

    // External output backfeed conducts through body diode even when EN=0
    const backfeed = model.evaluate(scenarioValues(model, { vin: 0, vOutExt: 12, driveMode: 2, orientation: 0 }));
    expect(backfeed.alert).toBe(true);
    expect(backfeed.status).toContain('倒灌');

    // D-in S-out blocks -24V reverse polarity safely
    const revOk = model.evaluate(scenarioValues(model, { vin: -24, orientation: 1, driveMode: 0 }));
    expect(revOk.alert).toBe(false);
    expect(revOk.status).toContain('防反接成功');
    expect(revOk.metrics[3].value).toContain('0 V');

    // S-in D-out fails to block -24V reverse polarity
    const revFail = model.evaluate(scenarioValues(model, { vin: -24, orientation: 0, driveMode: 0 }));
    expect(revFail.alert).toBe(true);
    expect(revFail.status).toContain('防反接失效');
  });

  it('5. 多轨电源时序：验证顺上逆下间隔、PG1 漏上拉锁死、跳联锁抢跑、运行欠压与掉电慢泄放', () => {
    const model = simulationById('power-seq');
    const ok = model.evaluate(normalizeValues(model));
    expect(ok.alert).toBe(false);
    expect(ok.metrics[2].value).toContain('1 → 2 → 3');
    expect(parseFloat(ok.metrics[0].value)).toBeGreaterThan(1.5);
    expect(parseFloat(ok.metrics[1].value)).toBeGreaterThan(1.5);

    // Fault 1: PGOOD1 pull-up open locks Rail 2 & Rail 3 off
    const pgOpen = model.evaluate(scenarioValues(model, { fault: 1 }));
    expect(pgOpen.alert).toBe(true);
    expect(pgOpen.metrics[0].value).toBe('未就绪');
    expect(pgOpen.status).toContain('锁死');

    // Fault 2: Skip interlock -> light Rail 3 beats heavy Rail 1 -> order violation
    const skip = model.evaluate(scenarioValues(model, { fault: 2 }));
    expect(skip.alert).toBe(true);
    expect(skip.metrics[2].value).toContain('倒置');

    // Fault 3: Mid-run Rail 2 UV trip shuts down Rail 3
    const uv = model.evaluate(scenarioValues(model, { fault: 3 }));
    expect(uv.alert).toBe(true);
    expect(uv.status).toContain('欠压');

    // Fault 4: Slow discharge on Rail 3 leaves > 1.0 V reverse delta after Rail 1 falls
    const slowDis = model.evaluate(scenarioValues(model, { fault: 4 }));
    expect(slowDis.alert).toBe(true);
    expect(parseFloat(slowDis.metrics[4].value)).toBeGreaterThan(1.0);
  });

  it('五套模型全部声明适用范围、非晶体管级 SPICE 边界且 AI 上下文可读出实时计算值', () => {
    expect(POWER_CONTROL_SIMULATIONS).toHaveLength(5);
    for (const model of POWER_CONTROL_SIMULATIONS) {
      const vals = normalizeValues(model);
      const res = model.evaluate(vals);
      const text = simulationText(model, vals, res);
      expect(text).toContain(model.title);
      expect(text).toContain(model.scope);
      expect(text).toContain(res.metrics[0].value);
      expect(text).not.toMatch(/NaN|Infinity|undefined|\*\*|`/);
    }
  });
});
