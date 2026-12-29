import type { ProductSpec } from './productSpec';
import { fmt, near, put } from './studio';

export const candidates = [
  {
    name: 'OPA376', maker: 'Texas Instruments', edition: 'SBOS406G · 第 8–9 页',
    link: 'https://www.ti.com/lit/ds/symlink/opa376.pdf#page=8',
    iq: 950, typical: 760, offset: 0.025, drift: 1, bounded: true,
    iqCondition: '25 °C，5.5 V，空载，VCM < V+ − 1.3 V',
    offsetCondition: '25 °C，共模和输出在半电源处，RL = 10 kΩ 接半电源。温漂取 −40 至 85 °C 档。',
    concern: '静态电流', gap: '在 3.3 V 供电下跟随 3 V 时，输入已接近正电源。5.5 V 的电流限值不能证明这块板满足 200 µA。须补查高共模区电流和输出摆幅。',
  },
  {
    name: 'MCP6001', maker: 'Microchip', edition: 'DS20001733L · 第 3 页',
    link: 'https://ww1.microchip.com/downloads/aemDocuments/documents/MSLD/ProductDocuments/DataSheets/MCP6001-1R-1U-2-4-1-MHz-Low-Power-Op-Amp-DS20001733L.pdf#page=3',
    iq: 170, typical: 100, offset: 4.5, drift: 2, bounded: false,
    iqCondition: '25 °C，5.5 V，空载，VCM = 5 V',
    offsetCondition: '25 °C，VCM = VSS，按表中注 1 排除旧日期码。温漂取 −40 至 125 °C 档的典型值。',
    concern: '输入失调', gap: '25 °C 下的失调范围已经宽于 ±3 mV 预算。典型温漂只能估算变化量。须另核对接近 3 V 输入时的误差、引脚排列和批次温漂。',
  },
] as const;

// Two independent, fixed datasheet exercises. Temperature exploration below never changes these answers.
export function selectionState(raw: string[]) {
  const rows = candidates.map((part, index) => {
    const start = index * 5;
    const values = Array.from({ length: 4 }, (_, i) => raw[start + i] ?? '');
    const power = 5.5 * part.iq / 1000;
    const drift = part.drift * 60;
    const answers = [
      { label: '静态功耗上限 / mW', hint: '5.5 V × 最大 IQ ÷ 1000', ok: near(values[0], power, 0.0005), result: fmt(power, 3) + ' mW' },
      { label: '温漂增量幅值 / µV', hint: '温漂系数幅值 × (85 − 25)', ok: near(values[1], drift, 0.1), result: drift + ' µV' },
      { label: '温漂数据性质', hint: '查看限值列，典型值没有批次保证', ok: values[2] === (part.bounded ? 'max' : 'typ'), result: part.bounded ? '该温区最大值' : '仅典型值' },
      { label: '按表中限值，哪项超出筛选预算？', hint: '最大 IQ 对比 200 µA，最大失调幅值对比 3 mV', ok: values[3] === part.concern, result: part.concern },
    ];
    const submitted = raw[start+4] === 'checked';
    const passed = submitted && answers.every(a => a.ok);
    const edit = (i: number, value: string) => put(put(raw, start+i, value, 10), start+4, '', 10);
    return { part, values, answers, submitted, passed, edit, submit: () => put(raw, start+4, 'checked', 10) };
  });
  const count = rows.filter(r => r.passed).length;
  const report = ['候选料手册核算 · ' + count + '/2 项练习通过，尚需核对本板工作条件',
    ...rows.flatMap(r => [r.part.name + ' · ' + r.part.edition + ' · ' + (r.passed ? '通过' : r.submitted ? '待更正' : '草稿'),
      ...r.answers.map((v,i) => v.label + '　' + (r.values[i] || '—') + (r.submitted ? (v.ok ? ' ✓' : ' ×') : '')),
      r.part.gap, r.part.link])].join('\n');
  return { count, rows, report, passed: count === rows.length };
}

// Worst-case design exercise. 25 ppm/°C is a separate bound on EACH resistor,
// so at a given temperature the two resistors may drift in opposite directions.
export function selectionBudget(spec: ProductSpec, index: number, t: number) {
  const part = candidates[index] ?? candidates[0];
  const dt = Math.abs(t - 25);
  const vos = part.offset + part.drift * dt / 1000;
  return { ...frontEndBudget(spec, t, vos), estimated: !part.bounded && dt > 0 };
}

export type Divider = Pick<ProductSpec, 'r1'|'r2'|'c1'|'vin'>;

function frontEndBudget(spec: Divider, t: number, vos: number) {
  const drift = Math.abs(t - 25) * 25e-6;
  const kMin = .99 * (1 - drift), kMax = 1.01 * (1 + drift);
  const { r1, r2, vin, c1 } = spec;
  const rthMax = r1 * r2 / (r1 + r2) * kMax;
  const shift = (vos + .1 * rthMax) / 1000;
  const low = vin * r2 * kMin / (r1 * kMax + r2 * kMin) - shift;
  const high = vin * r2 * kMax / (r1 * kMin + r2 * kMax) + shift;
  const current = vin * 1000 / ((r1 + r2) * kMin);
  const t90 = Math.log(10) * rthMax * c1;
  const minTotal = vin * 1000 / (180 * kMin);
  return { t, low, high, current, vos, minTotal,
    tDesign: t90 * 1.10, tBom: t90 * 1.05, margin: Math.min(low - 2.9, 3.1 - high) * 1000 };
}

// Course limits for the finished board, independent of either candidate's typical data.
// With independent bounded TCRs the larger absolute ΔT envelops the smaller ones.
export function industrialBudget(spec: Divider) {
  const corners = [-40, 25, 85].map(t => frontEndBudget(spec, t, 3));
  const worst = corners[0];
  const issues: string[] = [];
  if (worst.current > 180 + 1e-9) {
    issues.push('−40 °C 分压上界 ' + fmt(worst.current, 4) + ' µA 超出 180 µA。标称总阻至少选 ' +
      fmt(Math.ceil(worst.minTotal * 1000) / 1000,3) + ' kΩ，保持分压比并复核建立时间。');
  }
  if (worst.margin < -1e-6) {
    issues.push('−40 °C 估算输出 ' + fmt(worst.low,5) + '–' + fmt(worst.high,5) +
      ' V 越出 2.90–3.10 V。先将标称终值调向 3 V，再核对电阻比、漏电与失调。');
  }
  if (worst.tDesign > 460 + 1e-9) {
    issues.push('−40 °C 最慢 t90 为 ' + fmt(worst.tDesign,3) +
      ' µs，超出 460 µs。减小 C1 或降低并联等效电阻，同时复核标称 τ ≥ 120 µs 和分压电流。');
  }
  return { corners, worst, issues, passed: !issues.length };
}
