import type { ProductSpec } from './productSpec';
import { fmt, put, writeup } from './studio';

export interface BoardPartSpec {
  ref: string;
  name: string;
  value: (s: ProductSpec) => string;
  pkg: string;
  selectionBasis: string;
  ifRemoved: string;
  ifChanged: string;
  faultCheck: string;
}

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

export const BOARD_AFE_PARTS: BoardPartSpec[] = [
  {
    ref: 'D_AIN',
    name: '入口瞬态抑制 TVS',
    value: () => 'SMBJ18CA（VRWM = 18 V）',
    pkg: 'SMB (DO-214AA)',
    selectionBasis: '正常工作最高 15 V，选 VRWM = 18 V 避免正常工作漏电；紧靠端子 J_AIN 摆放先泄放 IEC 静电与工业浪涌。',
    ifRemoved: '现场带电插拔或 8 kV 静电脉冲直接沿长走线窜入 R1/U_BUF，易造成输入端 ESD 击穿或 MCU 复位。',
    ifChanged: '若误选 VRWM = 12 V，15 V 满量程时 TVS 已进入击穿导通，读数被削顶且器件持续发热。',
    faultCheck: '断电测 D_AIN 两端正反向二极管档应均呈高阻（双向 TVS）；若击穿短路则 TP_VIN 被拉死近 0 V。',
  },
  {
    ref: 'R1',
    name: '分压上臂精密电阻',
    value: s => `${s.r1} kΩ ±1% 25 ppm/°C`,
    pkg: '0805（耐压 ≥ 150 V）',
    selectionBasis: '与 R2 构成分压比并限制 15 V 静态电流 ≤ 180 µA；选 0805 保证爬电与脉冲耐压，并兼作过压故障下的限流电阻。',
    ifRemoved: '输入信号断路，SENSE 被 R2 稳定拉到 0 V，无论外部加多少伏 ADC 始终读 0。',
    ifChanged: '阻值偏大导致终值比例偏低且 τ 变大；误贴 10× 偏小则分压抬高迫近 3.3 V 钳位并超耗流预算。',
    faultCheck: '上电 15 V 测 TP_VIN = 15.0 V 而 TP_SENSE = 0 V，断电在板复核 R1 两端开路或阻值漂移。',
  },
  {
    ref: 'R2',
    name: '分压下臂精密电阻',
    value: s => `${s.r2} kΩ ±1% 25 ppm/°C`,
    pkg: '0603 / 0805',
    selectionBasis: '决定分压比与对地直流通路；与 R1 同系列低温漂薄膜电阻匹配以抵消温漂比值误差。',
    ifRemoved: '失去对地分压，15 V 经 R1 直接把 SENSE 推高至运放内部上钳位二极管导通（约 3.6–3.9 V）并向 +3V3_ANA 倒灌。',
    ifChanged: '阻值偏大抬高终值并拉长 τ；阻值短路到地则 TP_SENSE 恒 0 V。',
    faultCheck: '通电 15 V 若 TP_SENSE 超过 3.5 V 且紧贴上钳位电压，立即断电测 R2 对 AGND 阻值是否开路/虚焊。',
  },
  {
    ref: 'C1',
    name: '一阶抗混叠滤波电容',
    value: s => `${s.c1} nF ±5% C0G/NP0 50 V`,
    pkg: '0603',
    selectionBasis: '与 R_TH 设定截止频率与 τ；强制选 C0G/NP0（零直流偏压衰减、极低温度系数）避免 X7R 在 3 V 偏压和温变下 τ 漂移。',
    ifRemoved: '高频工频/开关毛刺直通运放输入，阶跃上升极快（仅寄生 pF），示波器报“上升过快”。',
    ifChanged: '误贴 2× 容值或高容 X7R 导致上升时间 t10–t90 与建立时间成倍拖慢；击穿漏电则拉低 SENSE 直流终值。',
    faultCheck: '示波器给 0→15 V 阶跃测 TP_SENSE 的 t10–t90 并与理论 ln(9)·τ 对比，可一眼分辨开路、贴错倍容或漏电。',
  },
  {
    ref: 'U_BUF + C_BUF',
    name: '轨到轨单位增益缓冲运放 + 去耦',
    value: () => 'OPA376 / MCP6001 级（+3V3_ANA）+ 100 nF 0402',
    pkg: 'SOT23-5 + 0402',
    selectionBasis: '隔离 16 kΩ 级分压源阻与 STM32 ADC 采样电容回冲，输入漏电降至亚微安级；C_BUF 紧贴 V+ 与 AGND 抑制瞬态回流。',
    ifRemoved: '失去缓冲变成高阻直采，15 V/180 µA 下源阻 ≥ 13.13 kΩ > 12 kΩ 上限，采样窗口回冲建立不足。',
    ifChanged: '误用非轨到轨运放（输入共模上限仅 V+−1.5 V = 1.8 V）会在 3.0 V 满量程处提前削顶饱和！',
    faultCheck: '对比 TP_SENSE 与 TP_BUF 直流电压：正常差值 < 5 mV；若 TP_SENSE=3.0 V 而 TP_BUF 卡在 1.8 V，即为共模/输出摆幅受限或掉电。',
  },
  {
    ref: 'R_ISO + C_ADC',
    name: '运放容性隔离与 ADC 电荷库',
    value: () => '49.9 Ω ±1% 0402 + 1 nF C0G 50 V',
    pkg: '0402 + 0402',
    selectionBasis: 'R_ISO 把 C_ADC 与 STM32 采样开关隔离在运放反馈环外防止相位裕度恶化振铃；C_ADC 紧贴 PA0 吸收采样开关闭合瞬态电荷。',
    ifRemoved: '去掉 R_ISO 直接挂大容性负载易诱发运放阶跃过冲/振铃；去掉 C_ADC 则高频采样回冲直接冲击运放输出级。',
    ifChanged: 'R_ISO 选得过大（如 10 kΩ）会重新拖慢 ADC 采样时间常数，抵消缓冲级优势。',
    faultCheck: '示波器用短地弹簧测 TP_BUF 阶跃边沿：过冲 > 5% 或持续振铃说明环路隔离/容性负载失配。',
  },
];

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
    tp: 'TP_BUF',
    net: 'ADC1_IN0_PA0',
    refGnd: 'TP_AGND',
    expected: () => `与 TP_SENSE 差值 ≤ ±5 mV，过冲 ≤ 5%`,
    tool: '示波器 AC/DC 耦合对照',
    purpose: '核对运放轨到轨摆幅、失调及容性负载振铃',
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
    title: '失效判别 1 · R2 下臂虚焊',
    prompt: '给 J_AIN 施加 15.0 V 后，实测 TP_VIN = 15.0 V、TP_SENSE = 3.72 V、TP_BUF = 3.29 V，最直接的硬件根因是？',
    options: [
      'R1 上臂开路导致悬空',
      'R2 下臂虚焊开路，15 V 经 R1 推高 SENSE 至运放上钳位二极管导通',
      'C1 滤波电容击穿短路到地',
    ],
    expected: 1,
    why: 'R1 开路或 C1 短路都会让 TP_SENSE 跌向 0 V；只有 R2 失去对地通路时，15 V 经 R1 将 SENSE 顶到比 +3V3_ANA 高一个二极管压降（~3.7 V）。',
  },
  {
    id: 'p2-c1-dielectric',
    title: 'BOM 选型 · C1 介质选择',
    prompt: '在 0–15 V 精密采集前端中，滤波电容 C1（10 nF）为何优先选用 C0G/NP0 而非同封装 X5R/Y5V？',
    options: [
      'C0G/NP0 几乎无直流偏压衰减与温度漂移，保证全温全量程下时间常数 τ 稳定',
      'C0G/NP0 的体积比 Y5V 更小且容量更大',
      'X5R 不能在 5 V 以下电路中工作',
    ],
    expected: 0,
    why: 'Class II 介质（X5R/Y5V）存在明显直流偏压容值衰减和温度漂移，会导致建立时间与滤波截止频率漂移；10 nF 完全可以低成本选用 C0G/NP0。',
  },
  {
    id: 'p3-opamp-rail',
    title: '选型陷阱 · 运放共模范围',
    prompt: '单电源 +3.3 V 供电的 U_BUF 测得 TP_SENSE = 3.00 V，但 TP_BUF 始终卡死在 1.85 V，最可能错在哪里？',
    options: [
      'R_ISO 49.9 Ω 阻值太大把电压分掉了一半',
      '误选了非轨到轨输入/输出运放（如普通 LM358 在 3.3 V 供电下上限仅 ~1.8 V）',
      'C_BUF 100 nF 去耦电容贴反了极性',
    ],
    expected: 1,
    why: 'LM358 等传统运放输入共模与输出摆幅上限仅为 V+ − 1.5 V（3.3 V 下仅约 1.8 V），满量程 3.0 V 必须选用真正 Rail-to-Rail 输入/输出（RRIO）运放。',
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
    prompt: '在四层板顶层布局 J_AIN、D_AIN（TVS）、R1、R2 与 U_BUF 时，电流/信号流向的正确一字排布顺序是？',
    options: [
      'J_AIN → D_AIN（就近地过孔）→ R1 → R2/C1 → U_BUF → R_ISO/C_ADC → STM32 PA0',
      'J_AIN → R1 → U_BUF → D_AIN → STM32 PA0',
      'J_AIN → C1 → U_BUF → R1 → R2 → STM32 PA0',
    ],
    expected: 0,
    why: '防护器件 D_AIN 必须抢占端子入口第一站就近泄放浪涌，避免高压脉冲先窜过内板走线；随后经分压、低通滤波、缓冲隔离再送入 MCU ADC。',
  },
];

// Stored in studio50-product (10 slots): [key, q0..q4, layoutNote, bomNote, benchNote, 'checked'|'']
export function productBoardState(answers: string[], spec: ProductSpec) {
  const fresh = Boolean(answers[0]) && answers[0] !== spec.key;
  const a = fresh ? [] : answers;
  const chosen = [0, 1, 2, 3, 4].map(i => a[1 + i] ?? '');
  const layoutNote = a[6] ?? '';
  const bomNote = a[7] ?? '';
  const benchNote = a[8] ?? '';
  const submitted = a[9] === 'checked';
  const marks = PRODUCT_CHECKS.map((q, i) => chosen[i] === String(q.expected));
  const ready = chosen.every(v => v !== '') && writeup(layoutNote) && writeup(bomNote) && writeup(benchNote);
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
      p => `- ${p.ref}（${p.name}，${p.value(spec)}，${p.pkg}）\n  选型：${p.selectionBasis}\n  删件：${p.ifRemoved}\n  判别：${p.faultCheck}`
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
