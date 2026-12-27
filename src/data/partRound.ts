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
