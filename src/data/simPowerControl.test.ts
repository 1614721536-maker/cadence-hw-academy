import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { SimulationDiagram } from '../components/diagrams/SimulationDiagram';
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

    // Post-step overload (+0.8 A on 0.4 A base -> 1.2 A demand > 0.8 A limit -> 2.2 V) triggers limit alert,
    // and restoring +0.3 A (0.7 A <= 0.8 A) clears the limit alert
    const stepOverload = model.evaluate(scenarioValues(model, { iStep: 0.8 }));
    expect(stepOverload.alert).toBe(true);
    expect(stepOverload.status).toContain('阶跃后触发限流');
    expect(stepOverload.metrics[0].value).toContain('2.2 V');
    expect(stepOverload.metrics[1].value).toContain('1.2 A');
    expect(stepOverload.metrics[1].value).toContain('0.8 A');
    expect(stepOverload.metrics[2].value).toContain('66%→44%');
    expect(stepOverload.status).toContain('热关断风险');
    expect(stepOverload.status).not.toContain('将继发');
    const stepRestored = model.evaluate(scenarioValues(model, { iStep: 0.3 }));
    expect(stepRestored.alert).toBe(false);
    expect(stepRestored.status).toContain('未限流');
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

    // D-in S-out with VIN=0V, external V_OUT=12V, EN=0 (driveMode=2):
    // output remains energized at 12V while reverse current is 0 A (blocked) and body diode is reverse-biased
    const extRevOff = model.evaluate(scenarioValues(model, { vin: 0, vOutExt: 12, driveMode: 2, orientation: 1 }));
    expect(extRevOff.alert).toBe(false);
    expect(extRevOff.metrics[3].value).toBe('12 V / 0 A');
    expect(extRevOff.metrics[2].value).toContain('反偏');
    expect(extRevOff.metrics[2].value).not.toContain('沟道旁路');
    expect(extRevOff.status).toContain('反向回流已阻断');
    expect(extRevOff.status).toContain('12 V 带电');

    // Same external 12V source on D-in S-out when channel is kept ON (driveMode=0) conducts reverse current!
    const extRevOn = model.evaluate(scenarioValues(model, { vin: 0, vOutExt: 12, driveMode: 0, orientation: 1 }));
    expect(extRevOn.alert).toBe(true);
    expect(extRevOn.status).toContain('沟道反向倒灌');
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

    // Early t_OFF (fault=0, tss=8ms, rc1=15ms, rc2=15ms, tOff=25ms):
    // Rail 2 reaches 1.8V before 25ms, so incomplete Rail 3 must report early shutdown rather than missing PG1 pull-up
    const earlyOff = model.evaluate(scenarioValues(model, { fault: 0, tss: 8, rc1: 15, rc2: 15, tOff: 25 }));
    expect(earlyOff.alert).toBe(true);
    expect(earlyOff.status).toContain('提前关机');
    expect(earlyOff.status).not.toContain('EN2 恒为 0');
    expect(earlyOff.metrics[2].value).toContain('提前关断');
  });

  it('LDO 指标使用实际目标值，零阶跃在压差区也不产生虚假的波形下冲', () => {
    const model = simulationById('ldo');
    const limited = model.evaluate(scenarioValues(model, { voutSet: 1.8, iStep: 0.8 }));
    expect(limited.metrics[0].value).toBe('1.8 → 1.2 V');
    expect(limited.metrics[0].detail).toContain('1.8 V');
    const unchanged = model.evaluate(scenarioValues(model, { vin: 3.5, vdo: 0.5, iStep: 0 }));
    expect(unchanged.plots[1].series[0].points.every(p => p.y === 3.25)).toBe(true);
  });

  it('LDO 压差不足时按阻性负载算实出电流，即使名义需求超限也不误报限流', () => {
    const model = simulationById('ldo');
    const low = model.evaluate(scenarioValues(model, { vin: 2.5, iStep: 0.8 }));
    // 阶跃后压差允许 2.15 V，低于限流所需的 0.8 A × 2.75 Ω = 2.2 V。
    expect(low.alert).toBe(true);
    expect(low.status).toContain('压差不足');
    expect(low.status).toContain('0.28 A');
    expect(low.status).toContain('0.78 A');
    expect(low.status).not.toMatch(/触发限流|钳在|需\/实/);
    expect(low.metrics[0].detail).toContain('压差不足');
    expect(low.metrics[1].value).toBe('需 0.4→1.2 A / 实 0.28→0.78 A');
    expect(low.metrics[1].detail).toContain('未限流');
    expect(low.metrics[2].value).toContain('93%→86%');
    expect(low.metrics[3].value).toBe('33.5 → 49.2 °C');
    expect(low.labels.iload).toBe('0.28→0.78 A');
    const wave = low.plots[1].series[0].points;
    expect(wave[0].y).toBeCloseTo(2.325, 6);
    expect(wave[wave.length - 1].y).toBeCloseTo(2.15, 6);
  });

  it('LDO 两个工作点分别判定，可从压差不足转为真正限流', () => {
    const model = simulationById('ldo');
    const mixed = model.evaluate(scenarioValues(model, { vin: 2.5, iLoad: 1.1, iStep: 0.3 }));
    expect(mixed.status).toContain('阶跃前压差不足');
    expect(mixed.status).toContain('阶跃后触发限流');
    expect(mixed.status).not.toContain('需/实');
    expect(mixed.metrics[0].value).toBe('2.15 → 1.89 V');
    expect(mixed.metrics[1].value).toContain('实 0.72→0.8 A');
    const sweep = mixed.plots[0].series[0].points;
    expect(sweep[sweep.length - 1].y).toBeCloseTo(2.4, 6);

    const stepDrop = model.evaluate(scenarioValues(model, { vin: 3.5 }));
    expect(stepDrop.status).toContain('阶跃前稳压');
    expect(stepDrop.status).toContain('阶跃后压差不足');
    expect(stepDrop.metrics[1].tone).toBe('warn');
  });

  it('LDO 需求恰等于门限时仍可稳压，超过门限且压差充足时才压低输出', () => {
    const model = simulationById('ldo');
    const atLimit = model.evaluate(scenarioValues(model, { iStep: 0.4 }));
    expect(atLimit.metrics[0].value).toBe('3.3 V');
    expect(atLimit.status).toContain('未限流');
    const limited = model.evaluate(scenarioValues(model, { iLoad: 1.1 }));
    expect(limited.status).toContain('阶跃前已限流');
    expect(limited.status).toContain('阶跃后持续限流');
    expect(limited.metrics[0].value).toBe('2.4 → 1.89 V');
    expect(limited.metrics[1].value).toContain('实 0.8→0.8 A');
  });

  it('PMOS 体二极管状态随实际支路变化，截止原因与栅压一致', () => {
    const model = simulationById('pmos-highside');
    const weak = model.evaluate(scenarioValues(model, { vin: 0, vOutExt: 3, orientation: 1, driveMode: 0 }));
    expect(weak.status).toContain('-1.5 V');
    expect(weak.status).not.toContain('EN=0');
    const bypass = model.evaluate(scenarioValues(model, { vin: 12, orientation: 1 }));
    expect(parseFloat(bypass.metrics[3].value)).toBeGreaterThan(11.3);
    expect(bypass.metrics[2].value).toContain('旁路');
    const diode = model.evaluate(scenarioValues(model, { vin: 12, orientation: 1, driveMode: 2 }));
    expect(diode.metrics[2].value).toContain('正偏');
  });

  it('PMOS 倒灌曲线扣除回路串阻损耗，源功率守恒', () => {
    const model = simulationById('pmos-highside');
    for (const orientation of [0, 1]) {
      const r = model.evaluate(scenarioValues(model, { vin: 0, vOutExt: 12, orientation, driveMode: orientation ? 0 : 2 }));
      const wave = r.plots[1].series[0].points;
      const current = parseFloat(r.metrics[3].value.split(' / ')[1]);
      expect(current).toBeGreaterThan(10);
      expect(Math.abs(wave[wave.length - 1].y + current ** 2 * 0.5 - 12 * current)).toBeLessThan(0.1);
      expect(r.metrics[5].detail).toContain('0.5 Ω');
    }
  });

  it('PMOS 两种接法体二极管只指向 S，栅极下拉受 NMOS 控制', () => {
    const model = simulationById('pmos-highside');
    for (const orientation of [0, 1]) {
      const values = scenarioValues(model, { orientation, driveMode: 2 });
      const svg = renderToStaticMarkup(createElement(SimulationDiagram, { id: model.id, result: model.evaluate(values), values }));
      expect(svg).toContain(orientation ? 'D → S' : 'S ← D');
      expect(svg).toContain('EN=0');
      expect(svg).not.toContain('M266 198 V224');
    }
  });

  it('多轨掉电窗口不足时显示残压，不把未观测的逆差写成零', () => {
    const model = simulationById('power-seq');
    const slow = model.evaluate(scenarioValues(model, { tauDis: 25, tOff: 50 }));
    expect(slow.alert).toBe(true);
    expect(slow.status).toContain('1.8 V');
    expect(slow.status).not.toContain('安全归零');
    expect(slow.metrics[4].value).toContain('未观测');
    const skipped = model.evaluate(scenarioValues(model, { fault: 2 }));
    expect(skipped.metrics[5].value).toContain('曾拉高');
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
