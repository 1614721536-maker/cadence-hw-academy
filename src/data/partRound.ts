import type { Experiment } from './partBench';
import { PART_GUIDES } from './partGuides';

// Use the same single-change model as free practice, with new component values.
// Each pair requires an intermediate result and a final prediction.
function derivation(task: Experiment, index: number, replacement: number) {
  const values = task.parts.map((part, i) => i === index ? replacement : part.nominal);
  const readings = task.calculate(values, index).readings;
  const ref = task.parts[index].ref;
  const steps = (first: typeof readings[number], second: typeof readings[number], hint: string, why: string) =>
    ({ readings: [first, second], hint, why });

  switch (task.id) {
    case 'part-sys02':
      return steps(readings[3], readings[2],
        '先合并串联支路，再算并联。栅压用漏电流乘等效下拉，PA9 取下臂分压。',
        'R下拉 = ' + values[0] + ' ∥ (' + values[1] + ' + ' + values[2] + ')。PA9 = 0.1 × R下拉 × '
          + values[2] + ' / (' + values[1] + ' + ' + values[2] + ')。电流用 mA，电阻用 kΩ。');
    case 'part-rc': {
      const tau = values[0] * values[1] / 1000;
      return steps({ name: '时间常数 τ', unit: 'ms', value: tau },
        { name: 'EN 首次到 2.0 V 的时刻', unit: 'ms', value: -tau * Math.log(1 - 2 / 3.3) },
        'τ(ms) = R(kΩ) × C(nF) / 1000。门限时间为 τ × ln(3.3 / 1.3)，其中 ln(3.3 / 1.3) ≈ 0.93156。',
        'τ = ' + values[1] + ' × ' + values[0] + ' / 1000。令 2 = 3.3 × [1 − exp(−t/τ)]，解得 t = τ × ln(3.3 / 1.3)。');
    }
    case 'part-ate':
      return ref === 'R_SHUNT'
        ? steps(readings[0], { name: '分流器功耗', unit: 'mW', value: readings[0].value * readings[2].value / 1000 },
          '先用总阻值求电流，再算采样压降。mV × mA 得 µW，最后换算为 mW。',
          'I = 3300 / (' + values[0] + ' + ' + values[1] + ') mA。差压 = I × ' + values[0] + ' mV，分流器功耗 = I × 差压 / 1000 mW。')
        : steps(readings[2], readings[0], '先把假负载和分流器串联求电流。mA × Ω 得 mV。',
          'I = 3300 / (' + values[0] + ' + ' + values[1] + ') mA。差压 = I × ' + values[0] + ' mV。');
    case 'part-rs485':
      return steps(index < 2 ? readings[1] : readings[4], readings[0],
        '两端的终端先并联，再与上拉、下拉串联。电流只乘并联终端才能得到差压。',
        'R_T = ' + values[0] + ' ∥ ' + values[1] + '。I = 3300 / (' + values[2] + ' + R_T + '
          + values[3] + ') mA，A−B = I × R_T mV。');
    case 'part-led': {
      const i = index < 2 ? 0 : 2;
      return steps(readings[0], readings[i === 0 ? 2 : 3], '选对这一路电源，扣掉 LED 正向压降。电流用 mA，电阻用 kΩ，I²R 得 mW。',
        'I = (' + (i === 0 ? 3.3 : 4.8) + ' − ' + values[i + 1] + ') / ' + values[i]
          + ' mA。限流电阻功耗 = I² × ' + values[i] + ' mW。');
    }
    case 'part-npn': {
      const [rb, beta, rl] = values;
      return steps(readings[0], readings[3],
        '基极电流乘 β，与负载允许的电流取较小值。用实际灯电流算 I²R，mA 和 kΩ 对应 mW。',
        'I_LED = min(' + beta + ' × 2.6 / ' + rb + ', 2.8 / ' + rl + ') mA。R_LED 功耗 = I_LED² × ' + rl + ' mW。');
    }
    case 'part-feedback': {
      const [top, bottom] = values;
      return steps(readings[0], readings[3],
        '分压比先给出目标值，受上限约束后才是实际输出。两臂总功耗等于实际输出电压的平方除以总阻值。',
        'VOUT = min[0.8 × (1 + ' + top + ' / ' + bottom + '), 4.5] V。总功耗 = 1000 × VOUT² / (' + top + ' + ' + bottom + ') µW。');
    }
    case 'part-drain': {
      const [pull, ron, cap] = values;
      const low = 'V_L = 3.3 × ' + ron + ' / (' + pull * 1000 + ' + ' + ron + ') V。';
      return ref === 'Q3'
        ? steps(readings[0], readings[3],
          '先把上拉换成 Ω，算分压。用 Q3 自身压降和导通电阻求功耗，W 换成 mW 需乘 1000。',
          low + 'Q3 功耗 = 1000 × V_L² / ' + ron + ' mW。')
        : steps({ name: '时间常数 τ', value: pull * cap, unit: 'ns' }, readings[0],
          'τ(ns) = R_PULL(kΩ) × C_BUS(pF)。先用分压求初始低电平，再算 3.3 − (3.3 − V_L) × exp(−300/τ)。',
          low + 'τ = ' + pull + ' × ' + cap + ' ns。采样电压 = 3.3 − (3.3 − V_L) × exp(−300/τ) V。');
    }
    default: throw new Error('Missing part exercise: ' + task.id);
  }
}

export function partRound(task: Experiment, index: number, key: string) {
  const guide = PART_GUIDES[task.id][task.parts[index].ref];
  const variant = guide.variants.findIndex(value => String(value) === key);
  if (variant < 0) return null;
  const replacement = guide.variants[variant];
  const questions = [guide.diagnosis, guide.probe].map((q, i) => {
    const correct = (index + (i === 0 ? variant : Math.floor(variant / 3))) % q.choices.length;
    const choices = q.choices.map((_, j) => q.choices[(j + q.choices.length - correct) % q.choices.length]);
    return { ...q, choices, correct: String(correct) };
  });
  return { replacement, questions, ...derivation(task, index, replacement) };
}
