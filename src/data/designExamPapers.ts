import type { DesignExamSpec } from './designExam';

// tol and gainTol are percentages. load is mA, offset/drop are mV, power is mW.
export type DesignLimits =
  | { kind: 'led'; vMin: number; vMax: number; tol: number; min: number; max: number; power: number }
  | { kind: 'adc'; vin: number; tol: number; min: number; max: number; current: number; rth: number }
  | { kind: 'ate'; load: number; tol: number; gainTol: number; offset: number; min: number; max: number; drop: number; power: number };

export interface RetryPaper extends DesignExamSpec {
  code: string;
  example: string[];
}

// Worked examples are independent checks on the model, never grading keys.
// Changing the meaning of a paper requires a new code for saved attempts.
const led = [
  { code: 'L1', vMin: 3.10, vMax: 3.50, tol: 2, min: 1.4, max: 2.6, power: 5, example: [0, 680, 1.4418, 2.551, 4.3367] },
  { code: 'L2', vMin: 3.20, vMax: 3.40, tol: 5, min: 2.8, max: 4.6, power: 7, example: [2, 330, 2.886, 4.4657, 6.252] },
  { code: 'L3', vMin: 3.00, vMax: 3.60, tol: 1, min: 2.2, max: 5.0, power: 8.5, example: [0, 390, 2.2848, 4.662, 8.3916] },
  { code: 'L4', vMin: 3.15, vMax: 3.40, tol: 2, min: 1.1, max: 1.8, power: 2.5, example: [2, 820, 1.1358, 1.7422, 2.439] },
  { code: 'L5', vMin: 3.05, vMax: 3.50, tol: 5, min: 3.7, max: 7.6, power: 13, example: [0, 240, 3.7698, 7.4561, 12.6754] },
  { code: 'L6', vMin: 3.20, vMax: 3.50, tol: 1, min: 1.7, max: 2.9, power: 4.2, example: [2, 560, 1.768, 2.7056, 4.0584] },
];
const adc = [
  { code: 'D1', vin: 5, tol: 2, min: 2.90, max: 3.10, current: 230, rth: 7, example: [10, 15, 2.9518, 3.0478, 204.0816, 6.12] },
  { code: 'D2', vin: 9, tol: 1, min: 2.70, max: 2.90, current: 300, rth: 7.5, example: [22, 10, 2.774, 2.8513, 284.0909, 6.9437] },
  { code: 'D3', vin: 15, tol: 0.5, min: 2.80, max: 2.95, current: 250, rth: 10, example: [51, 12, 2.8341, 2.8803, 239.2917, 9.7629] },
  { code: 'D4', vin: 18, tol: 2, min: 2.80, max: 3.10, current: 315, rth: 9, example: [51, 10, 2.8534, 3.0508, 301.104, 8.5279] },
  { code: 'D5', vin: 24, tol: 1, min: 2.70, max: 2.95, current: 320, rth: 9.5, example: [75, 10, 2.7741, 2.8737, 285.205, 8.9118] },
  { code: 'D6', vin: 6, tol: 5, min: 2.50, max: 2.85, current: 260, rth: 7.2, example: [15, 12, 2.5193, 2.8156, 233.9181, 7] },
];
const ate = [
  { code: 'A1', load: 200, tol: 2, gainTol: 1, offset: .4, min: 2.0, max: 2.4, drop: 24, power: 5, example: [2, 110, 22.44, 4.488, 2.2, 2.0948, 2.3068] },
  { code: 'A2', load: 250, tol: 1, gainTol: 2, offset: .6, min: 1.9, max: 2.5, drop: 14, power: 4, example: [3, 44, 11.11, 2.7775, 2.2, 2.0168, 2.3888] },
  { code: 'A3', load: 500, tol: .5, gainTol: 1.5, offset: .5, min: 2.2, max: 2.5, drop: 25, power: 12, example: [2, 47, 23.6175, 11.8087, 2.35, 2.2539, 2.4479] },
  { code: 'A4', load: 600, tol: 1, gainTol: 1, offset: .7, min: 1.9, max: 2.2, drop: 43, power: 25, example: [1, 68, 41.208, 24.7248, 2.04, 1.9648, 2.1164] },
  { code: 'A5', load: 750, tol: 2, gainTol: 2, offset: .3, min: 2.0, max: 2.5, drop: 13, power: 9, example: [3, 15, 11.475, 8.6062, 2.25, 2.1021, 2.4021] },
  { code: 'A6', load: 1000, tol: 1, gainTol: 1.5, offset: .8, min: 2.0, max: 2.4, drop: 25, power: 23, example: [2, 22, 22.22, 22.22, 2.2, 2.0665, 2.3365] },
];

type Probe = [question: string, answer: string, wrong1: string, wrong2: string, why: string];
const probes: Record<DesignLimits['kind'], Probe[]> = {
  led: [
    ['板上还有其他负载。要单独核对 D1 的电流，通电后应测哪里？',
      '测 R1 两端直流压差，结合 R1 实测阻值计算', '读电源总电流，直接当作灯电流', '测 D1 两端直流压差，除以 R1 实测阻值',
      'R1 与灯串联，跨 R1 的电压除以实际阻值才是灯电流。总电流还包含其他负载。'],
    ['亮度偏暗，怀疑装错灯色导致正向压降偏高。怎样在工作点核实？',
      '测 D1 的 A 对 K 电压，同时记录 R1 两端压差和阻值', '只测 N1 对地，把它作为任何接法下的灯压降', '只测电源对地，把它作为灯压降',
      '在相同支路电流和温度下比较 A 对 K 压降。若灯在上侧，N1 对地量到的是电阻压降。'],
    ['需要核对 R1 实际耗散。已知其冷态实测阻值，暂忽略温漂，如何测算？',
      '测 R1 两端压差，以压差平方除以实际阻值', '用电源电压平方除以实际阻值', '测 D1 两端压差，以压差平方除以 R1 实际阻值',
      '灯和电阻分担电源电压，只有 R1 自身的压差可以用于计算其耗散。'],
  ],
  adc: [
    ['怎样核实满量程时采样引脚的实际直流电压，并检查信号源是否给足电压？',
      '用高输入阻抗电压表分别量 ADC_IN、VIN 对 GND', '只测 VIN 对 ADC_IN 的压差', '只测 3.3 V 电源对 GND',
      'ADC 以公共地为基准。VIN 对 ADC_IN 是上臂压降，不能单独确认采样脚电压。'],
    ['低速采样正常，高速采样偏低。怎样验证采样期间是否来不及建立？',
      '用低电容探头看 ADC_IN 对地瞬态，延长采样窗口再比较码值', '只测 VIN 对地直流值', '只在断电后核对上下臂标称阻值',
      '直流读数无法显示采样瞬态。观察采样脚恢复过程并改变采样窗口，有助于识别建立不足。'],
    ['信号源还带其他负载。怎样核实分压支路本身的电流？',
      '测上臂两端压差，除以上臂实际阻值', '读信号源输出总电流', '测 ADC_IN 对 GND 电压，除以上臂实际阻值',
      '上臂两端为 VIN 与 ADC_IN，采样端对地电压是下臂压降。实际测量要考虑仪表分流。'],
  ],
  ate: [
    ['实测增益似乎偏高，怎样判断是否把大电流铜箔压降也取了进去？',
      '用浮置差分表比较 RS 两端焊盘内侧压差与 U1 两个输入脚间的压差', '只测 OUT 对 GND', '只测 5V_BUS 连接器对 DUT 连接器的压差',
      '同一负载下两处差压应接近。输入脚差压显著增大时，优先检查 Kelvin 取样位置。'],
    ['U1 输出接近零。已确认供电正常，如何核对取样极性？',
      '用浮置差分表量 IN+ 对 IN− 的有符号电压，同时确认负载电流方向', '只量 VS 对 GND', '只量 DUT+ 对 GND',
      '正向负载下 IN+ 应高于 IN−。共模电压正常不能证明差压极性正确。'],
    ['怀疑 U1 实装增益档错误。如何用两个线性工作点减少固定失调对判断的影响？',
      '每点都测 IN+ 对 IN− 和 OUT 对 GND，比较输出变化量与差压变化量之比', '每点只测 VS 对 GND，算两次供电电压的比值', '每点用 OUT 对 GND 除以 5V_BUS 对 GND',
      '取两个未饱和工作点，斜率 ΔVOUT / ΔVIN,diff 可抵消稳定的固定偏移。总线电压是共模量。'],
  ],
};

function probeFor(kind: DesignLimits['kind'], index: number): DesignExamSpec['probe'] {
  const [label, answer, wrong1, wrong2, why] = probes[kind][index % 3];
  const correct = [1, 2, 0, 2, 0, 1][index];
  const options = [wrong1, wrong2];
  options.splice(correct, 0, answer);
  return { key: 'test', label, correct, options, why };
}

export function makeRetryPapers(base: DesignExamSpec): RetryPaper[] {
  if (base.limits.kind === 'led') return led.map(({ code, example, ...c }, index) => {
    const probe = probeFor('led', index);
    const [diode, r, ...values] = example;
    return {
      ...base, code, limits: { kind: 'led', ...c }, probe,
      requirements: [
        `+3V3 的范围为 ${c.vMin}～${c.vMax} V。选择一颗常亮指示灯和一只电阻，所有误差组合下电流都要在 ${c.min}～${c.max} mA 内。`,
        `R1 可定制 10～10 000 Ω，容差 ±${c.tol}%，耗散不得超过 ${c.power} mW。可用中间节点为 N1。`,
        base.requirements[2],
      ],
      example: [base.parts[0].options![diode], String(r), '+3V3', 'N1', 'N1', 'GND', ...values.map(String), probe.options![probe.correct]],
    };
  });
  if (base.limits.kind === 'adc') return adc.map(({ code, example, ...c }, index) => {
    const probe = probeFor('adc', index);
    const [top, bottom, ...values] = example;
    return {
      ...base, code, limits: { kind: 'adc', ...c }, probe,
      requirements: [
        `用两只独立容差 ±${c.tol}% 的电阻采集 0～${c.vin} V 直流信号。信号源内阻忽略，满量程时 3.3 V ADC 引脚须始终在 ${c.min}～${c.max} V 内。`,
        `分压支路电流 ≤ ${c.current} µA，采样端戴维南电阻 ≤ ${c.rth} kΩ。每只电阻可定制 1～220 kΩ，额定 0.1 W。`,
        base.requirements[2],
      ],
      calculations: base.calculations.map(f => ({ ...f, label: f.label.replace('12.6 V', c.vin + ' V') })),
      bench: `限流供电，依次给 VIN 加 0、${c.vin / 2}、${c.vin} V，用高阻表记录 ADC_IN 对地电压，核对实测阻值与分压比。若静态合格但采样偏低，观察 ADC_IN 瞬态并延长采样窗口复测。`,
      example: [String(top), String(bottom), 'VIN', 'ADC_IN', 'ADC_IN', 'GND', ...values.map(String), probe.options![probe.correct]],
    };
  });
  return ate.map(({ code, example, ...c }, index) => {
    const probe = probeFor('ate', index);
    const [amp, r, ...values] = example;
    return {
      ...base, code, limits: { kind: 'ate', ...c }, probe,
      requirements: [
        base.requirements[0],
        `满载 ${c.load} mA，RS 压降 ≤ ${c.drop} mV，耗散 ≤ ${c.power} mW。RS 可定制 5～200 mΩ，容差 ±${c.tol}%。计入误差后满载输出须在 ${c.min}～${c.max} V 内。`,
        `按本题预算取增益偏差 ±${c.gainTol}%、等效输入失调 ±${c.offset} mV，各项误差独立。忽略偏置和 ADC 误差。按理想线性需求填写，超出供电仍填理论值。实物另核共模、温度与手册。`,
        base.requirements[3],
      ],
      bench: `断电核对 RS 的 Kelvin 取样位置及 C1。限流后用已知负载逐步升至 ${c.load} mA，比较 RS 内侧焊盘与 U1 差分输入间的压差，再测 OUT 对地。差压正确但输出不符时，核查增益、失调和饱和。高边测量使用浮置差分表。`,
      challenge: '若负载再增加 25%，重新核算分流压降、耗散和线性输出需求，分析哪个约束先被突破。',
      example: [base.parts[0].options![amp], String(r), '5V_BUS', 'DUT+', 'ADC_IN', 'GND',
        '5V_BUS', 'DUT+', '+3V3', '+3V3', 'GND', ...values.map(String), probe.options![probe.correct]],
    };
  });
}
