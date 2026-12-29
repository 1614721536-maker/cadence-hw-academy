import type { ProductSpec } from './productSpec';
import { fmt, put, repeatedNote, writeup } from './studio';

import { BOARD_AFE_PARTS } from './afeParts';
export { BOARD_AFE_PARTS, type BoardPartSpec } from './afeParts';

export interface BoardTestPoint {
  tp: string;
  net: string;
  refGnd: string;
  expected: (s: ProductSpec) => string;
  tool: string;
  purpose: string;
}

export interface ProductCheckQuestion {
  id: string;
  title: string;
  prompt: string;
  options: [string, string, string];
  expected: 0 | 1 | 2;
  why: string;
}

export const BOARD_TEST_POINTS: BoardTestPoint[] = [
  {
    tp: 'TP_VIN',
    net: 'VIN_15V',
    refGnd: 'TP_AGND',
    expected: s => `0.00 V ～ ${s.vin.toFixed(2)} V`,
    tool: '万用表 DCV / 10× 示波器探头',
    purpose: '确认外部激励到达端子且 D_AIN 无短路拉低',
  },
  {
    tp: 'TP_SENSE',
    net: 'SENSE',
    refGnd: 'TP_AGND',
    expected: s => `满量程 ${fmt(s.finalV, 3)} V，理论 t10–t90 ≈ ${fmt(Math.log(9) * s.tauUs, 1)} µs`,
    tool: '10× 低容探头 + 短地弹簧（导出 CSV 对照）',
    purpose: '核心分界点：区分前级分压/C1 滤波故障与后级运放/ADC 故障',
  },
  {
    tp: 'TP_AMP',
    net: 'U_BUF.OUT（R_ISO 前）',
    refGnd: 'TP_AGND',
    expected: () => '直流空载与 TP_SENSE 差值的绝对值 ≤ 5 mV',
    tool: '双通道对照，先核对供电再扫输入',
    purpose: '检查缓冲跟随，区分运放异常和输出串联路径断开',
  },
  {
    tp: 'TP_ADC',
    net: 'ADC1_IN0_PA0（R_ISO 后，原 TP_BUF）',
    refGnd: 'TP_AGND',
    expected: s => `稳态空载约 ${fmt(s.finalV, 3)} V，题设过冲 ≤ 5%`,
    tool: '短地弹簧同步比较 R_ISO 两端与 ADC 原始码',
    purpose: '检查 PA0 引脚电压、采样回冲及局部恢复时间',
  },
  {
    tp: 'TP_3V3A',
    net: '+3V3_ANA',
    refGnd: 'TP_AGND',
    expected: () => '3.30 V ±2%，纹波 < 15 mVpp',
    tool: '示波器 20 MHz 限宽 + 短地弹簧',
    purpose: '验证磁珠滤波后的模拟供电干净，排除 Buck 开关串扰',
  },
];

export const PRODUCT_CHECKS: ProductCheckQuestion[] = [
  {
    id: 'p1-r2-open',
    title: '失效判别 · 分压节点异常升高',
    prompt: '给 J_AIN 施加 15.0 V 后，实测 TP_VIN = 15.0 V、TP_SENSE = 3.72 V、TP_AMP = 3.29 V。已停止激励，以下哪个故障最值得优先排查？',
    options: [
      'R1 上臂开路导致悬空',
      'R2 下臂虚焊开路，15 V 经 R1 将 SENSE 拉高，可能触发输入保护',
      'C1 滤波电容击穿短路到地',
    ],
    expected: 1,
    why: 'R1 开路或 C1 短路都会让 TP_SENSE 跌向 0 V。R2 断路可导致过压，3.72 V 是本题观测值，实际钳位行为需查手册。先断电隔离复核下臂。',
  },
  {
    id: 'p2-c1-dielectric',
    title: 'BOM 选型 · C1 介质选择',
    prompt: '在 0–15 V 精密采集前端中，滤波电容 C1（10 nF）为何优先选用 C0G/NP0 而非同封装 X5R/Y5V？',
    options: [
      'C0G/NP0 几乎无直流偏压衰减与温度漂移，有助于减小时间常数 τ 漂移',
      'C0G/NP0 的体积比 Y5V 更小且容量更大',
      'X5R 不能在 5 V 以下电路中工作',
    ],
    expected: 0,
    why: 'Class II 介质（X5R/Y5V）存在明显直流偏压容值衰减和温度漂移，会导致建立时间与滤波截止频率漂移；10 nF C0G/NP0 仍需核对实际封装、耐压、容差及供货成本。',
  },
  {
    id: 'p3-opamp-rail',
    title: '波形排查 · 缓冲输出提前削顶',
    prompt: '单电源 +3.3 V 供电的 U_BUF 测得 TP_SENSE = 3.00 V，但高阻负载下 TP_AMP 扫到 1.85 V 后不再升高，应优先检查什么？',
    options: [
      'R_ISO 49.9 Ω 阻值太大把电压分掉了一半',
      '复核实际运放在 3.3 V 下的输入共模范围和输出摆幅能否覆盖 3.0 V',
      'C_BUF 100 nF 去耦电容贴反了极性',
    ],
    expected: 1,
    why: '输入共模范围与输出摆幅是两个不同限制。先测电源脚，再按负载和温度分别查表。只凭 1.85 V 平台不能反推出料号，RRIO 标签也不能代替边界核算。',
  },
  {
    id: 'p4-stackup-gnd',
    title: '四层板回流 · L2 地平面策略',
    prompt: '将本 0–15 V 采集通道集成到 Level 2 四层板（L1 信号 / L2 GND / L3 PWR / L4 补地）时，关于地平面最规范的做法是？',
    options: [
      '把 L2 完整地平面在采集通道下方切出细长槽，迫使回流绕板边走',
      '保持 L2 完整统一参考地，靠物理分区布局让模拟区远离 Buck SW 与 RS485 浪涌，并用磁珠单独隔离 +3V3_ANA',
      '把模拟通道走线直接布在 Buck 功率电感正下方以缩短路径',
    ],
    expected: 1,
    why: '盲目割裂 L2 参考地极易迫使跨区信号回流绕行引发更大共模噪声与 EMI；工业四层板首选“完整 L2 地平面 + 严格物理分区 + 独立滤波模拟电源”。',
  },
  {
    id: 'p5-tvs-order',
    title: '端口布局 · TVS 放置顺序',
    prompt: '从输入端子往 ADC 方向看，哪种器件布局能缩短入口泄放回路，同时保护高阻采样节点？',
    options: [
      'D_AIN 靠端子并就近接回流地，R1 后的 R2、C1 靠近 U_BUF 输入，R_ISO 靠输出，C_ADC 靠 PA0',
      'J_AIN → R1 → U_BUF → D_AIN → STM32 PA0',
      'J_AIN → C1 → U_BUF → R1 → R2 → STM32 PA0',
    ],
    expected: 0,
    why: '先看并联支路。D_AIN 从端子就近泄放瞬态，R2 与 C1 从 SENSE 接地，C_ADC 从 PA0 接地。R1 和 R_ISO 分别串在运放前后。入口回路越短，寄生电感造成的附加压降越小。',
  },
];

// Stored in studio50-product (10 slots): [key, q0..q4, layoutNote, bomNote, benchNote, 'checked'|'']
export function productBoardState(answers: string[], spec: ProductSpec) {
  const fresh = answers.length > 0 && (!answers[0]?.trim() || answers[0] !== spec.key);
  const a = fresh ? [] : answers;
  const chosen = [0, 1, 2, 3, 4].map(i => a[1 + i] ?? '');
  const layoutNote = a[6] ?? '';
  const bomNote = a[7] ?? '';
  const benchNote = a[8] ?? '';
  const submitted = a[9] === 'checked';
  const marks = PRODUCT_CHECKS.map((q, i) => chosen[i] === String(q.expected));
  const duplicateNotes = repeatedNote([layoutNote, bomNote, benchNote]);
  const ready = !duplicateNotes && chosen.every(v => v !== '') && writeup(layoutNote) && writeup(bomNote) && writeup(benchNote);
  const passed = submitted && ready && marks.every(Boolean);

  const update = (slot: number, value: string) => {
    const base = fresh ? Array(10).fill('') : Array.from({ length: 10 }, (_, k) => a[k] ?? '');
    base[0] = spec.key;
    const next = put(base, slot, value, 10);
    if (slot !== 9) next[9] = '';
    return next;
  };

  return {
    fresh,
    duplicateNotes,
    chosen,
    layoutNote,
    bomNote,
    benchNote,
    submitted,
    marks,
    ready,
    passed,
    score: marks.filter(Boolean).length,
    update,
  };
}

export function productDeliverableText(answers: string[], spec: ProductSpec) {
  const st = productBoardState(answers, spec);
  return [
    `四层工业控制板 · 0–15 V 模拟采集通道整板交付清单`,
    `板卡标识：${spec.board || '参考设计'}　|　绑定参数键：${spec.key}`,
    `前端参数：VIN = 0–${spec.vin} V，R1 = ${spec.r1} kΩ，R2 = ${spec.r2} kΩ，C1 = ${spec.c1} nF，标称终值 ${fmt(spec.finalV, 3)} V，τ = ${fmt(spec.tauUs, 1)} µs`,
    `自检状态：${st.passed ? '5/5 客观项通过并已填写整板说明' : st.submitted ? `${st.score}/5 待修订` : '草稿'}`,
    '',
    '【关键器件 BOM 与故障判别表】',
    ...BOARD_AFE_PARTS.map(
      p => `- ${p.ref}（${p.name}，${p.value(spec)}，${p.pkg}）\n  接线　${p.nodes}\n  选型　${p.selectionBasis}\n  预测　${p.normal(spec)}\n  漏装　${p.ifRemoved}\n  短接或旁路　${p.ifShorted}\n  变值　${p.ifChanged}\n  检查　${p.faultCheck}\n  复测　${p.retest}`
    ),
    '',
    '【实板测点验收表】',
    ...BOARD_TEST_POINTS.map(tp => `- ${tp.tp}（${tp.net} 对 ${tp.refGnd}）：预期 ${tp.expected(spec)}｜工具：${tp.tool}`),
    '',
    '【学员整板交付说明】',
    '四层回流与分区说明：' + (st.layoutNote || '未填'),
    'BOM 降额与替代料说明：' + (st.bomNote || '未填'),
    '上电首测与测点验收步骤：' + (st.benchNote || '未填'),
  ].join('\n');
}
