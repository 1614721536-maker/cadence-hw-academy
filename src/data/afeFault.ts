import { near, numberOf } from './studio';

type Probe = { label: string; readings: [string, string]; why: string };
type Question = { label: string; answers: [number, number]; tolerance: number };
type FaultGroup = {
  title: string;
  symptom: string;
  hypotheses: [string, string];
  probes: Probe[];
  questions: [Question, Question];
  hint: string;
  explanation: string;
  retest: string;
};

export const AFE_FAULTS: FaultGroup[] = [
  {
    title: '终值正常，边沿变慢',
    symptom: 'TP_SENSE 满量程仍是 3.00 V，t10–90 却变成 703.11 µs。已排除探头负载与漏电，下面两种错料都能产生这条曲线。',
    hypotheses: ['C1 装成 20 nF，R1 / R2 正常', 'R1 / R2 装成 160 / 40 kΩ，C1 正常'],
    probes: [
      { label: '输入减半，测 TP_SENSE 稳态', readings: ['1.50 V', '1.50 V'], why: '两组分压比都为 0.2，静态增益无法区分。' },
      { label: '读 15 V 时分压支路稳态电流', readings: ['150 µA', '75 µA'], why: '只测 R1 的支路电流，排除 TVS 和运放电源电流。I = VIN / (R1 + R2)。' },
      { label: '测 0 → 15 V 时 TP_SENSE 的 t90', readings: ['736.83 µs', '736.83 µs'], why: 't90 和 t10–90 都只取决于 τ，仍少一个独立条件。' },
      { label: '断电放电，隔离后测 R1', readings: ['80 kΩ', '160 kΩ'], why: '隔离后测值排除了并联支路，能直接核对上臂错料。' },
    ],
    questions: [
      { label: '故障板的等效源阻 R1 ∥ R2（kΩ）', answers: [16, 32], tolerance: 0.1 },
      { label: '修复后预计 t10–90（µs）', answers: [Math.log(9) * 160, Math.log(9) * 160], tolerance: 1 },
    ],
    hint: '由分压比可知 R1 = 4 × R2。先求并联电阻，再用 τ = (R1 ∥ R2) × C1。10% 到 90% 的时间为 ln(9) × τ。',
    explanation: '15 V / 150 µA = 100 kΩ，按 4∶1 分成 80 / 20 kΩ，并联为 16 kΩ。75 µA 时两者同比翻倍，并联为 32 kΩ。16 kΩ × 20 nF 和 32 kΩ × 10 nF 均为 320 µs，波形完全重合。',
    retest: '恢复 80 / 20 kΩ 与 10 nF。确认分压支路约 150 µA、终值 3 V、τ = 160 µs，t10–90 ≈ 351.56 µs，并复核末段保持在误差带。',
  },
  {
    title: '分压正常，ADC 端为零',
    symptom: 'TP_SENSE = 3.00 V，TP_ADC = 0 V。测试夹具在 PA0 对地接 100 kΩ，等待充分放电或建立，暂停 ADC 采样。忽略仪表负载和运放失调。仅有一处开路。',
    hypotheses: ['R_ISO 漏装，运放正常', 'U_BUF 漏装，R_ISO 正常'],
    probes: [
      { label: '测运放输出焊盘 TP_AMP', readings: ['3.00 V', '0 V'], why: 'TP_AMP 在 R_ISO 之前。运放漏装时，通过 R_ISO 和夹具电阻放电。' },
      { label: '测 TP_3V3A', readings: ['3.30 V', '3.30 V'], why: '供电焊盘存在电压，不能证明运放已装配。' },
      { label: '断电放电，隔离测 R_ISO 支路', readings: ['开路 OL', '49.9 Ω'], why: '跨隔离后的两个焊盘测量，区分串联通路断开和上游无驱动。' },
      { label: '重复读取 TP_ADC', readings: ['0 V', '0 V'], why: '这两种开路都会让夹具把 PA0 拉低。没有夹具时，浮空端未必是 0 V。' },
    ],
    questions: [
      { label: '故障板 TP_AMP − TP_ADC（V）', answers: [3, 0], tolerance: 0.01 },
      { label: '修复后保留 100 kΩ，R_ISO 压降（mV）', answers: [3000 * 49.9 / 100049.9, 3000 * 49.9 / 100049.9], tolerance: 0.02 },
    ],
    hint: '先判断开路在哪一侧。修复后 TP_AMP 视为理想 3 V 电压源，R_ISO 与夹具电阻串联。注意 Ω、kΩ 和 mV 的换算。',
    explanation: 'R_ISO 断开时，运放输出仍为 3 V，夹具仅拉低 PA0。U_BUF 漏装时，输出焊盘也经 49.9 Ω 和 100 kΩ 放电至 0 V。漏装不能等同于跨接。',
    retest: '补装正确器件。夹具电流为 3 V / 100049.9 Ω ≈ 29.985 µA，R_ISO 压降约 1.496 mV。TP_ADC 应为 2.9985 V 左右。移除夹具后再开启真实采样，核对码值与瞬态。',
  },
];

// Two blind boards per group. A stored two-bit permutation keeps the hidden
// faults stable across tab switches, reloads and backup round trips.
const version = 'afe-1';
const stride = 5;
const start = 3;
const count = AFE_FAULTS.length * 2;
const length = start + count * stride;

export function newFaultSession(seed = Math.floor(Math.random() * 4)) {
  const next = Array<string>(length).fill('');
  next[0] = version;
  next[1] = String(seed & 3);
  next[2] = '0';
  return next;
}

export function faultBoard(raw: string[], index?: number) {
  const valid = raw[0] === version && raw.length === length && /^[0-3]$/.test(raw[1]);
  const values = valid ? raw : newFaultSession(0);
  const selected = Number(values[2]);
  const id = index ?? (Number.isInteger(selected) && selected >= 0 && selected < count ? selected : 0);
  const group = Math.floor(id / 2);
  const problem = AFE_FAULTS[group];
  const variant = ((+values[1] >> group) & 1) ^ (id % 2);
  const offset = start + stride * id;
  const [mask, choice, value, target, submitted] = values.slice(offset, offset + stride);
  const measurements = [...new Set(mask.split(''))].filter(c => /^[0-3]$/.test(c)).map(Number);
  const measured = measurements.map(i => {
    const p = problem.probes[i];
    return { ...p, reading: p.readings[variant], decisive: p.readings[0] !== p.readings[1] };
  });
  const hasEvidence = measured.some(p => p.decisive);
  const ready = hasEvidence && /^[01]$/.test(choice) && [value, target].every(s => Number.isFinite(numberOf(s)));
  const checked = ready && submitted === 'checked';
  const correct = choice === String(variant);
  const marks = problem.questions.map((q, i) => near(i ? target : value, q.answers[variant], q.tolerance));
  const passed = checked && correct && marks.every(Boolean);
  function edit(slot: 'probe' | 'choice' | 'value' | 'target' | 'submit' | 'switch', input = '') {
    const next = valid ? values.slice() : newFaultSession();
    next[2] = String(id);
    if (slot === 'switch') return next;
    next[offset + 4] = '';
    if (slot === 'probe' && /^[0-3]$/.test(input)) {
      next[offset] = [...new Set([...measurements, Number(input)])].join('');
    }
    if (slot === 'choice') next[offset + 1] = input;
    if (slot === 'value') next[offset + 2] = input.slice(0, 16);
    if (slot === 'target') next[offset + 3] = input.slice(0, 16);
    if (slot === 'submit' && ready) next[offset + 4] = 'checked';
    return next;
  }
  return { id, problem, measured, measurements, hasEvidence, choice, value, target, ready, checked, correct, marks, passed, edit };
}

export function faultProgress(raw: string[]) {
  const boards = Array.from({ length: count }, (_, index) => faultBoard(raw, index));
  const passed = boards.filter(b => b.passed).length;
  const text = [
    `模拟排障训练 · ${passed}/${count} 块参考板通过（不计入实测凭证）`,
    ...boards.map((b, i) => [
      `${i + 1}. ${b.problem.title} · ${b.passed ? '通过' : b.checked ? '待修订' : '待完成'}`,
      ...b.measured.map(m => `  ${m.label}　${m.reading}`),
      `  诊断　${b.choice === '' ? '未选' : b.problem.hypotheses[+b.choice] ?? '未选'}`,
      ...b.problem.questions.map((q, j) => `  ${q.label}　${(j ? b.target : b.value) || '未填'}`),
    ].join('\n')),
  ].join('\n');
  return { passed, total: count, text };
}
