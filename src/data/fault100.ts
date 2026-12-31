/**
 * V70 百题硬件故障证伪训练库（教学模拟）
 *
 * 说明：所有节点电压、电流、纹波、温升、时延、频率和阻抗读数均由本文件内的
 * 物理电路方程与故障分支模型计算生成，明确标记为“教学模拟”，仅用于硬件排障
 * 证伪思维训练，绝不冒充真实板卡实测数据。
 */

export type Fault100Domain =
  | 'power'
  | 'mos'
  | 'mcu'
  | 'comm'
  | 'adc'
  | 'opamp'
  | 'pcb'
  | 'emc'
  | 'system';

export interface Fault100DomainMeta {
  id: Fault100Domain;
  label: string;
  quota: number;
  summary: string;
}

export const FAULT100_DOMAINS: readonly Fault100DomainMeta[] = [
  { id: 'power', label: '电源', quota: 20, summary: 'Buck/LDO/Boost/反激/防反接/热插拔/电流采样' },
  { id: 'mos', label: 'MOS驱动', quota: 10, summary: '栅极欠驱/电平转换/密勒导通/死区/续流/SOA' },
  { id: 'mcu', label: 'MCU', quota: 10, summary: 'VCAP/BOOT0/晶振/复位/VDDA/BOR/IO反灌/SWD' },
  { id: 'comm', label: '通信', quota: 15, summary: 'I2C/UART/USB-C/RS485/CAN/SPI 电气层与协议边界' },
  { id: 'adc', label: 'ADC', quota: 10, summary: 'SAR建立/漏电/基准/共阻抗/混叠/温漂/共模超限' },
  { id: 'opamp', label: '运放', quota: 10, summary: '轨摆幅/反相翻转/容性自激/CMRR/压摆率/TIA/比较器' },
  { id: 'pcb', label: 'PCB', quota: 10, summary: '热回路/跨割槽/载流瓶颈/导热孔/封装映射/串扰' },
  { id: 'emc', label: 'EMC', quota: 10, summary: 'GDT续流/TVS电感/磁珠饱和/安规泄放/热地探头/屏蔽' },
  { id: 'system', label: '综合', quota: 5, summary: '多轨时序/反灌死锁/级联跌落/治具上电/高温多物理场' },
] as const;

export const FAULT100_SIM_BANNER =
  '教学模拟 · 读数包括题设假定、模型计算和模拟观察，均非真实板卡实测。仅在网页推演，不照做危险选项。涉及高压、耐压、故障注入或破坏性条件时，只分析已有记录。';

export const FAULT100_MAX_ROWS = 100;
export const FAULT100_MAX_ROW_LEN = 300;
export const FAULT100_MIN_HYPOTHESES = 2;
export const FAULT100_MIN_DISCRIMINATING_PROBES = 2;

export interface Fault100Hypothesis {
  text: string;
  plausible: boolean;
}

export interface Fault100Probe {
  point: string;
  ref: string;
  mode: '断电' | '上电';
  instrument: string;
  reading: string;
  evidence: string;
  discriminating: boolean;
  hazardous?: string;
}

export interface Fault100Retest {
  condition: string;
  question: string;
  options: readonly [string, string, string, string];
  correctIndex: number;
  rationale: string;
}

export interface Fault100Case {
  id: string;
  index: number;
  domain: Fault100Domain;
  title: string;
  modelFamily: string;
  branchTag: string;
  simulationTag: string;
  operatingPoint: string;
  symptom: string;
  safetyNote?: string;
  hypotheses: readonly [Fault100Hypothesis, Fault100Hypothesis, Fault100Hypothesis, Fault100Hypothesis];
  trueHypothesisIndex: number;
  probes: readonly [Fault100Probe, Fault100Probe, Fault100Probe, Fault100Probe];
  causes: readonly [string, string, string, string];
  correctCause: number;
  fixes: readonly [string, string, string, string];
  correctFix: number;
  retest: Fault100Retest;
  formula: string;
  falsificationNote: string;
  hwSwBoundary?: string;
}

export type Fault100Status = 'idle' | 'in_progress' | 'wrong' | 'passed';

export interface Fault100Entry {
  id: string;
  status: Fault100Status;
  hypotheses: number[];
  hyposLocked: boolean;
  probes: number[];
  cause: number | null;
  fix: number | null;
  retest: number | null;
  variation: number;
  attempts: number;
  misses: number;
  updatedAt: string;
}

export interface Fault100EvalResult {
  passed: boolean;
  hypothesesReady: boolean;
  includedTrueHypothesis: boolean;
  probesReady: boolean;
  discriminatingMeasured: number;
  causeOk: boolean;
  fixOk: boolean;
  retestOk: boolean;
  failedStages: string[];
}

export interface Fault100Summary {
  total: number;
  passed: number;
  wrong: number;
  inProgress: number;
  idle: number;
  byDomain: Record<Fault100Domain, { total: number; passed: number; wrong: number }>;
}

// ============================================================================
// 物理模型计算引擎（保证全部 100 题数值自洽且可溯源，教学模拟）
// ============================================================================

const fmt = (n: number, digits = 2): string => Number(n.toFixed(digits)).toString();

const phys = {
  /** Buck 反馈稳压 Vout = Vref * (1 + Rtop / Rbot) */
  buckVout(vref: number, rTopK: number, rBotK: number): number {
    return vref * (1 + rTopK / rBotK);
  },
  /** Buck 占空比与纹波电流 ΔIL = Vout*(1-D)/(L*fsw) */
  buckDeltaI(vin: number, vout: number, lUh: number, fKhz: number): number {
    const d = Math.min(0.98, Math.max(0.02, vout / vin));
    return (vout * (1 - d)) / ((lUh * 1e-6) * (fKhz * 1e3));
  },
  /** 输出电容纹波 ΔVpp = ΔIL * ESR + ΔIL / (8 * fsw * Cout) */
  buckRippleMv(deltaI: number, esrOhm: number, cUf: number, fKhz: number): number {
    const vEsr = deltaI * esrOhm;
    const vCap = deltaI / (8 * fKhz * 1e3 * cUf * 1e-6);
    return (vEsr + vCap) * 1000;
  },
  /** 线性热阻结温 Tj = Ta + P * Rja */
  tj(ta: number, powerW: number, rjaCPerW: number): number {
    return ta + powerW * rjaCPerW;
  },
  /** Boost 右半平面零点 f_RHPZ = Rload * (1 - D)^2 / (2 * pi * L) */
  boostRhpzKhz(vin: number, vout: number, iOut: number, lUh: number): number {
    const d = 1 - vin / vout;
    const rLoad = vout / iOut;
    return (rLoad * Math.pow(1 - d, 2)) / (2 * Math.PI * lUh * 1e-6) / 1000;
  },
  /** 并联阻值 */
  par(r1: number, r2: number): number {
    return (r1 * r2) / (r1 + r2);
  },
  /** I2C 30%-70% 上升时间 t_r = 0.8473 * R * C (ns) */
  i2cRiseNs(rOhm: number, cPf: number): number {
    return 0.8473 * rOhm * (cPf * 1e-12) * 1e9;
  },
  /** 一阶 RC 截止频率 (kHz) */
  rcFcKhz(rOhm: number, cNf: number): number {
    return 1 / (2 * Math.PI * rOhm * cNf * 1e-9) / 1000;
  },
  /** LC 谐振频率 (MHz) */
  lcFreqMhz(lNh: number, cPf: number): number {
    return 1 / (2 * Math.PI * Math.sqrt(lNh * 1e-9 * cPf * 1e-12)) / 1e6;
  },
  /** 感抗 XL = 2 * pi * f * L (Ohm) */
  xl(fMhz: number, lNh: number): number {
    return 2 * Math.PI * fMhz * 1e6 * lNh * 1e-9;
  },
  /** 容抗 XC = 1 / (2 * pi * f * C) (Ohm) */
  xc(fHz: number, cNf: number): number {
    return 1 / (2 * Math.PI * fHz * cNf * 1e-9);
  },
  /** SAR 建立时间常数个数 -> 残余误差 mV */
  sarErrMv(stepV: number, tAcqNs: number, rEqOhm: number, cShPf: number): number {
    const tauNs = rEqOhm * cShPf * 1e-3;
    return stepV * Math.exp(-tAcqNs / tauNs) * 1000;
  },
  /** 压摆率满功率带宽 (kHz) */
  fpbwKhz(srVPerUs: number, vPeak: number): number {
    return (srVPerUs * 1e6) / (2 * Math.PI * vPeak) / 1000;
  },
  /** 运放增益带宽积实测增益 */
  clGain(dcGain: number, gbwKhz: number, fKhz: number): number {
    const fc = gbwKhz / dcGain;
    return dcGain / Math.sqrt(1 + Math.pow(fKhz / fc, 2));
  },
};

type RawCase = Omit<Fault100Case, 'id' | 'index' | 'simulationTag'>;

// ============================================================================
// 1. 电源 Power (20 题: F001 - F020)
// ============================================================================

const POWER_CASES: RawCase[] = [
  // F001
  (() => {
    const vNom = phys.buckVout(0.8, 52.3, 10);
    const vFault = 11.8;
    return {
      domain: 'power',
      title: '同步 Buck 输出飙压至 11.8V 且下游 TVS 发热',
      modelFamily: '同步 Buck 闭环稳压分压模型',
      branchTag: 'FB 上分压电阻 R_top 虚焊开路',
      operatingPoint: '24V 输入 → 目标 5.0V/3A（fsw=400kHz，Vref=0.80V，R_top=52.3kΩ，R_bot=10.0kΩ）',
      symptom: '故障记录中 5 V 轨空载一度升到 11.8 V，输出 TVS 发热。该值为模拟观测，不能靠反馈公式预测保护动作后的电压。',
      safetyNote: '不要在故障板上重现过压。先断电、确认放电，隔离负载并检查保护与受损器件。上电读数来自模拟记录。',
      hypotheses: [
        { text: 'FB 上分压电阻 R_top 虚焊开路，下臂将 FB 拉到接近 0 V，环路拉高占空比直至 OVP/TVS 钳位', plausible: true },
        { text: 'Buck 内部高边 MOSFET 击穿直通，24V 经电感直接灌到 5V 输出端', plausible: true },
        { text: 'FB 上分压电阻 R_top 误贴成了 100kΩ 或阻值漂大，输出按比例抬高到 8.8V 左右', plausible: true },
        { text: '输出电感饱和导致电感量下降，引起空载输出电压倍增', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: 'VIN 到 SW 引脚二极管压降/阻值',
          ref: 'SW 节点',
          mode: '断电',
          instrument: '万用表电阻/二极管档',
          reading: '隔离并放电后，体二极管正向约 0.56 V、反向 OL',
          evidence: '不支持高边管 D-S 静态硬短路。',
          discriminating: true,
        },
        {
          point: '隔离后的上下臂与焊盘连通性',
          ref: '上臂 VOUT 至 FB，下臂 FB 至 AGND',
          mode: '断电',
          instrument: '断电放电后用万用表电阻档',
          reading: '上臂支路 OL，R_top 本体 52.3 kΩ，输出侧焊端与焊盘之间不通。下臂 10.0 kΩ。',
          evidence: '上臂焊点断开，FB 只经下臂接地。排除误装高阻值反馈电阻。',
          discriminating: true,
        },
        {
          point: '5V 输出端直流电压',
          ref: 'PGND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: `${fmt(vFault, 1)}V（仅查看故障发生时的记录）`,
          evidence: '仅复现已知过压现象，无法区分是高边击穿还是反馈环路失控。',
          discriminating: false,
        },
        {
          point: '直接用万用表电阻档在线测量带电状态下的 R_bot',
          ref: 'PGND',
          mode: '上电',
          instrument: '万用表电阻档（危险误操作）',
          reading: '操作被安全门禁拦截',
          evidence: '带电电路绝对禁止切电阻档，会造成读数失真并损坏表内恒流源或拉偏 FB 节点引发二次过压炸板。',
          discriminating: false,
          hazardous: '禁止上电使用万用表电阻档！请先断电并泄放母线电容后再测 R_bot 阻值。',
        },
      ],
      causes: [
        'FB 上分压电阻 R_top 虚焊开路，环路检测不到正常 0.80V 反馈而持续推高占空比',
        '高边同步 MOSFET 漏源击穿直通，24V 输入直接通过电感短接到输出',
        'R_top 误贴偏大导致稳压设定点由 5V 偏移到 11.8V',
        '输出电感饱和导致能量失控推高输出电压',
      ],
      correctCause: 0,
      fixes: [
        '修复 R_top 输出侧焊点并核验上臂 52.3 kΩ、下臂 10.0 kΩ，复查焊盘冷焊与 FB 走线连通性',
        '将输出 TVS 更换为 15V 型号以防其发热，其余不动',
        '直接更换更大饱和电流的功率电感',
        '把 R_top 调小到 10kΩ 以强行拉低输出电压',
      ],
      correctFix: 0,
      retest: {
        condition: '恢复 R_top 支路并确认保护和下游无损坏后，空载与 3A 满载分别测 V_FB 与 VOUT',
        question: '整改后哪组边界复测读数才能支持直流设定值恢复正常？',
        options: [
          `断电 VOUT-FB≈52.3kΩ、FB-GND≈10.0kΩ；上电空载与 3A 满载时 V_FB 均锁定 0.80V±1%，VOUT≈${fmt(vNom, 2)}V，TVS 室温无发热`,
          '空载输出降到 6.2V、TVS 不再冒烟即可出货',
          '只要上电后 SW 有方波输出，不用管 V_FB 是否等于 0.80V',
          '空载 5.0V 但满载跌到 3.8V 属于正常线损现象',
        ],
        correctIndex: 0,
        rationale: `正常分压 Vout = 0.80×(1 + 52.3/10.0) = ${fmt(vNom, 2)}V，空载与满载下 V_FB 都必须精准锚定在 0.80V。`,
      },
      formula: `Vout = Vref × (1 + R_top / R_bot) = 0.80 × (1 + 52.3 / 10.0) = ${fmt(vNom, 2)}V；上臂 R_top 开路时 FB 被下臂拉低，控制器趋向增大占空比，保护响应视具体芯片而定。本题记录峰值为 ${fmt(vFault, 1)}V。`,
      falsificationNote: '高边管无静态短路，上臂本体阻值正确但焊点不通。相反，若下臂开路且 FB 输入电流可忽略，FB 接近输出，稳压目标会趋向 0.80 V。直流正常仍需复核瞬态与稳定性。',
    };
  })(),

  // F002
  (() => {
    const pLoss = 0.6 * 0.6 * 4.2;
    return {
      domain: 'power',
      title: '同步 Buck 轻载正常、带 0.6A 输出塌陷且上管发烫',
      modelFamily: '同步 Buck 自举高边驱动模型',
      branchTag: '自举电容 C_BST 开路/误接 GND',
      operatingPoint: '12V 输入 → 3.3V/2A 同步 Buck（fsw=500kHz，C_BST 标称 100nF 跨接 BST-SW）',
      symptom: '空载测 VOUT=3.29V 正常；加载到 0.6A 时 VOUT 骤跌至 1.45V，IC 封装局部发烫，输入电流并未触发过流锁死。',
      safetyNote: '测 BST 与 SW 必须使用差分或分别对 GND 双通道相减，严禁将示波器接地夹直接夹在高频跳变的 SW 节点。',
      hypotheses: [
        { text: '自举电容 C_BST 虚焊开路或误接到 GND，高边 NMOS 缺少悬浮栅压无法进入低阻欧姆区', plausible: true },
        { text: '输入电源限流值设置过低导致带载输入电压被拉垮', plausible: true },
        { text: '输出电感感量偏小引起轻载正常、0.6A 立即磁饱和塌陷', plausible: true },
        { text: '输出陶瓷电容容值略大导致直流压降增加', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: 'BST 引脚对 SW 节点压差（双通道 A-B 数学相减）',
          ref: 'PGND（双通道差分计算）',
          mode: '上电',
          instrument: '示波器双通道×10短地弹簧（CH1=BST, CH2=SW）',
          reading: 'SW 上升沿期 V_BST - V_SW 仅 1.6V（正常应维持 4.8V~5.0V），SW 平台被削平在 7.2V',
          evidence: '高边栅源驱动压降仅 1.6V，远低于让高边 NMOS 完全进入欧姆区所需的 4.5V，导通等效阻抗飙升至约 4.2Ω。',
          discriminating: true,
        },
        {
          point: 'C_BST 焊盘通断检查（BST 脚与 SW 节点间）',
          ref: 'SW 节点与 PGND',
          mode: '断电',
          instrument: '万用表蜂鸣/电容档',
          reading: 'C_BST 一端接 BST，另一端实测通向 PGND（0.2Ω），未连接至 SW 节点',
          evidence: '自举电容下极板错连到 GND 而非悬浮节点 SW，无法随 SW 抬升泵压（对应网表审计 R08）。',
          discriminating: true,
        },
        {
          point: 'VIN 输入端带 0.6A 负载时直流电压',
          ref: 'PGND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: '11.96V（无跌落）',
          evidence: '前级输入电压稳健，排除输入限流塌陷。',
          discriminating: false,
        },
        {
          point: '单端示波器探头地夹直接夹 SW、探针点 BST',
          ref: 'SW 节点（高 dV/dt 危险操作）',
          mode: '上电',
          instrument: '单端示波器探头（危险误操作）',
          reading: '操作被安全门禁拦截',
          evidence: '台式示波器地夹与大地/电源负端共地，直接夹 SW 会将开关节点经地线短路到 GND，瞬间烧毁高边 MOSFET 与探头。',
          discriminating: false,
          hazardous: '严禁将单端示波器地夹接到高频跳变的 SW 节点！请使用差分探头或双通道对 PGND 测量后做 CH1-CH2。',
        },
      ],
      causes: [
        '自举电容 C_BST 误接到 GND 而非 SW，导致高边 NMOS 欠驱脱离欧姆区，导通压降大且发热塌陷',
        '前级 12V 电源带载能力不足引起系统欠压',
        '功率电感 0.6A 即饱和引起电流限幅',
        '输出电容 ESR 过低导致带载直流电压下跌',
      ],
      correctCause: 0,
      fixes: [
        '修正 PCB/飞线将 100nF X7R 自举电容严格跨接在 BST 与 SW 引脚之间，回路最短',
        '将 C_BST 换成 10µF 铝电解电容并继续对 GND 连接',
        '把输入电压提高到 18V 补偿输出跌落',
        '将电感换成更小感量以减少直流电阻',
      ],
      correctFix: 0,
      retest: {
        condition: '恢复 BST-SW 跨接 100nF 后，拉载 2.0A 满载运行 5 分钟',
        question: '以下哪项复测结果证明自举支路与高边欧姆区导通已完全达标？',
        options: [
          'V_BST - V_SW 在全周期稳定在 4.7V~5.0V，SW 高电平贴近 11.8V，满载 2.0A 输出 3.30V±1% 且温升正常',
          '空载输出 3.30V 且 BST 对地测到 5.0V 直流即可确认',
          '带载 0.6A 输出升到 2.9V 且芯片不再立刻冒烟即可',
          '只要电感不再发热，V_BST - V_SW 有 2.5V 就足够',
        ],
        correctIndex: 0,
        rationale: '只有当满载 2.0A 下 V_BST-V_SW 稳定维持 4.7V~5.0V 且 SW 平台贴近 VIN 时，高边 NMOS 才稳定处于低阻欧姆区。',
      },
      formula: `欠驱时 V_GS_HS≈1.6V，等效 Rds_eff≈4.2Ω，仅 0.6A 负载即产生 P = I²×Rds_eff = 0.6²×4.2 ≈ ${fmt(pLoss, 2)}W 局部损耗并拉低有效 SW 幅值；正常自举需 V_BST = V_SW + V_DRV - Vf ≈ V_SW + 4.8V。`,
      falsificationNote: 'VIN 稳在 11.96V 排除了前级塌陷；双通道 CH1-CH2 测得 V_BST-V_SW 仅 1.6V 叠加断电查出 C_BST 误连 PGND，唯一锁定自举回路错误。',
    };
  })(),

  // F003
  (() => {
    const dI = phys.buckDeltaI(24, 12, 10, 400);
    const iPk = 2.8 + dI / 2;
    return {
      domain: 'power',
      title: '24V→12V Buck 拉载到 2.8A 时输出跌落打嗝且电感尖啸',
      modelFamily: 'Buck 电感磁饱和电流波形模型',
      branchTag: '功率电感 Isat 不足（2.2A）进入硬饱和',
      operatingPoint: '24V → 12V/4A 同步 Buck（fsw=400kHz，标称 L=10µH，满载规划 I_pk=4.75A）',
      symptom: '轻载 0.5A 稳压 12.01V 且波形干净；将电子负载拉至 2.8A 时，输出跌落到 9.1V 并周期性打嗝，电感迅速烫手并伴随尖啸。',
      hypotheses: [
        { text: '功率电感饱和电流 Isat 选型不足，2.8A 时峰值电流冲入磁饱和区引发电流尖峰和逐周期限流', plausible: true },
        { text: '下分压电阻 R_bot 温漂导致满载设定电压掉到 9.1V', plausible: true },
        { text: '前级 24V 电源保护限流在 1.5A，重载输入电压被拉低', plausible: true },
        { text: '输出陶瓷电容耐压选得太高导致电感发声', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '串联小环用电流探头测电感电流 I_L 波形（2.5A 临界负载）',
          ref: '电流探头（无需共地）',
          mode: '上电',
          instrument: '示波器 + 高频电流探头',
          reading: `电感电流在 2.2A 前线性斜坡上升（计算峰值 ${fmt(iPk, 2)}A），越过 2.2A 后突然向上陡峭翘尾成“曲棍球棒”冲至 6.4A 触发逐周期关断`,
          evidence: '电流波形出现典型磁饱和“上翘拐点”，说明有效电感量 L 在 >2.2A 时骤降，引起 di/dt 暴涨并触发 IC 过流保护。',
          discriminating: true,
        },
        {
          point: '2.8A 重载下测 VIN 与 V_FB',
          ref: 'PGND / AGND',
          mode: '上电',
          instrument: '示波器直流耦合',
          reading: 'VIN 稳定在 23.9V；V_FB 随输出同步跌至 0.61V（环路正在全力请求升高占空比，但被限流打断）',
          evidence: '排除前级 24V 限流与 FB 设定值漂移（若是设定值漂移，V_FB 仍会锁在 0.80V）。',
          discriminating: true,
        },
        {
          point: '空载 12V 输出纹波',
          ref: 'PGND',
          mode: '上电',
          instrument: '示波器交流耦合',
          reading: '28mVpp，正常',
          evidence: '空载电流远低于 Isat，无法暴露磁饱和分支。',
          discriminating: false,
        },
        {
          point: '热成像测功率电感与芯片表面温度（2.6A 持续 60s）',
          ref: '环境 25°C',
          mode: '上电',
          instrument: '红外热像仪',
          reading: '电感磁芯 108°C，明显高于芯片 69°C',
          evidence: '铁氧体饱和损耗与陡增电流使电感异常发热，佐证电感本体成为瓶颈。',
          discriminating: false,
        },
      ],
      causes: [
        '功率电感 Isat=2.2A 远低于满载峰值电流 4.75A，发生磁芯饱和触发逐周期过流打嗝',
        '前级 24V 供电限流拉垮输入母线',
        '反馈电阻温漂将稳压点拉低到 9.1V',
        'IC 热关断导致的周期重启',
      ],
      correctCause: 0,
      fixes: [
        '更换一体成型合金粉芯电感（10µH，Isat >= 6.5A，Irms >= 5A，确保高于最大限流点仍有余量）',
        '将开关频率降低一半到 200kHz 以减小损耗',
        '调大芯片限流阈值电阻，强制忽略电流尖峰',
        '在输出端并联 1000µF 电解电容扛住跌落',
      ],
      correctFix: 0,
      retest: {
        condition: '换装 Isat>=6.5A 的 10µH 电感后，在 85°C 热点及 4.0A 满载（含短时 4.8A 过载边界）复测电感电流',
        question: '哪项复测证据说明磁饱和隐患已彻底消除？',
        options: [
          `4.0A 满载（I_pk≈${fmt(4 + dI / 2, 2)}A）至 4.8A 边界下，I_L 保持直线三角波无上翘拐点，VOUT 稳在 12.0V±1%，电感温升 < 35°C`,
          '2.8A 负载下输出不再跌落即可，无需检查 4.0A 电流波形',
          '只要听不到电感尖啸声即可判定合格',
          '满载电流呈上翘尖峰但输出电压维持 11.8V 即可放行',
        ],
        correctIndex: 0,
        rationale: `4A 满载峰值电流为 4 + ${fmt(dI, 2)}/2 = ${fmt(4 + dI / 2, 2)}A，且高温下铁氧体 Isat 会进一步下降，必须以无翘尾的线性三角波作为判据。`,
      },
      formula: `ΔIL = Vout×(1-D)/(L×fsw) = 12×0.5/(10µH×400kHz) = ${fmt(dI, 2)}A；2.8A 时 I_pk = 2.8 + ${fmt(dI / 2, 2)} = ${fmt(iPk, 2)}A > Isat(2.2A)，4A 满载需 I_pk = ${fmt(4 + dI / 2, 2)}A。`,
      falsificationNote: 'VIN 稳在 23.9V 且 V_FB 跌到 0.61V 证伪了前级限流与分压漂移；电流探头抓到 2.2A 处“曲棍球棒”翘尾是电感饱和的决定性物理证据。',
    };
  })(),

  // F004
  (() => {
    const dI = phys.buckDeltaI(12, 5, 10, 300);
    const ripNom = phys.buckRippleMv(dI, 0.045, 220, 300);
    const ripBad = phys.buckRippleMv(dI, 0.68, 180, 300);
    return {
      domain: 'power',
      title: '老化工装 Buck 输出 300kHz 锯齿纹波暴涨至 660mVpp',
      modelFamily: 'Buck 输出电容 ESR-容值纹波模型',
      branchTag: '铝电解输出电容干涸 ESR 飙升',
      operatingPoint: '12V → 5.0V/2A Buck（fsw=300kHz，L=10µH，原配 220µF/ESR=45mΩ 铝电解）',
      symptom: '服役 3 年的高温工装电源直流平均电压仍为 5.01V，但下游传感器频繁异常；示波器短地弹簧测得 5V 轨存在约 660mVpp 300kHz 同相锯齿波。',
      hypotheses: [
        { text: '输出铝电解电容高温干涸，ESR 由 45mΩ 劣化至约 680mΩ，纹波电流 ΔIL 在 ESR 上直接产生大锯齿压降', plausible: true },
        { text: 'Buck 环路补偿失稳发生低频振荡', plausible: true },
        { text: '开关频率漂移减半引起电感纹波电流倍增', plausible: true },
        { text: '负载直流电流增加导致直流压降呈现 300kHz 锯齿波', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '5V 输出纹波与 SW 节点同屏相位对照',
          ref: 'PGND（短地弹簧）',
          mode: '上电',
          instrument: '示波器双通道（CH1=SW，CH2=VOUT AC耦合 20MHz 限宽）',
          reading: `纹波频率严格锁定 300kHz，幅值 ${fmt(ripBad, 0)}mVpp，形状为与电感电流 I_L 完全同相的尖角三角锯齿波（无低频包络）`,
          evidence: `频率锁定 300kHz 排除低频环路振荡和频漂；严格同相尖角三角波表明 ESR 阻性压降（ΔIL×ESR）占主导（正常仅 ${fmt(ripNom, 0)}mVpp）。`,
          discriminating: true,
        },
        {
          point: '拆焊原 220µF 输出电容测 100kHz LCR 参数',
          ref: '元件两端',
          mode: '断电',
          instrument: 'LCR 电桥（100kHz 档）',
          reading: 'C = 178µF（仅降 19%），但 ESR = 685mΩ（标称 45mΩ，劣化 15 倍）',
          evidence: '容值看似还剩 80%，但高频 ESR 暴涨 15 倍，精准确认电解液干涸失效。',
          discriminating: true,
        },
        {
          point: '万用表直流档测 5V 平均电压',
          ref: 'PGND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: '5.01V',
          evidence: '万用表直流档会滤除 300kHz 纹波，无法暴露电容 ESR 干涸。',
          discriminating: false,
        },
        {
          point: '拆下原电容后用普通万用表低频电容档仅测容量',
          ref: '元件两端',
          mode: '断电',
          instrument: '普通万用表电容档（~100Hz）',
          reading: '显示 185µF',
          evidence: '普通万用表低频容值档看不出高频 ESR 劣化，极易造成误判“电容还好的”。',
          discriminating: false,
        },
      ],
      causes: [
        '输出铝电解电容高温老化干涸导致高频 ESR 飙升至 685mΩ，ΔIL×ESR 形成 660mVpp 锯齿纹波',
        '环路相位裕度不足引发次谐波振荡',
        'IC 内部振荡器频率减半导致电感纹波暴涨',
        '功率电感直流内阻增大导致纹波变大',
      ],
      correctCause: 0,
      fixes: [
        '更换 105°C 长寿命低 ESR 固态电容（或聚合物铝电 + 22µF X7R MLCC 并联分担高频纹波电流），并校核纹波电流额定值',
        '在输出端串联更大感量磁珠吸收 300kHz 纹波',
        '调整 FB 分压电阻把输出电压抬高到 5.3V 补偿谷值',
        '仅根据万用表 185µF 读数判定电容正常，只重焊 IC',
      ],
      correctFix: 0,
      retest: {
        condition: '换装低 ESR 固态电容 + 22µF X7R 后，在 2A 满载与 -10°C 低温（电解电容 ESR 增大最恶劣点）复测纹波',
        question: '哪组边界测试结果可签字验收？',
        options: [
          `常温与 -10°C 满载下，短地弹簧 20MHz 限宽测得 300kHz 纹波均 < 50mVpp（设计基线约 ${fmt(ripNom, 0)}mVpp），无低频振铃`,
          '万用表直流档显示 5.00V 且普通万用表电容档测新电容 220µF 即通过',
          '常温空载纹波 45mVpp，不用测满载和低温',
          '纹波降到 200mVpp 且下游暂时不重启即可',
        ],
        correctIndex: 0,
        rationale: '电解/混合电容在低温下 ESR 上升显著，必须用低温满载 + 短地弹簧示波器实测纹波。',
      },
      formula: `ΔIL = 5×(1-5/12)/(10µH×300kHz) = ${fmt(dI, 2)}A；正常 ESR=45mΩ 时 ΔVpp≈${fmt(ripNom, 1)}mVpp；干涸 ESR=680mΩ 时 ΔVpp≈${fmt(ripBad, 0)}mVpp。`,
      falsificationNote: 'SW 频率锁定 300kHz 证伪了频漂与低频振荡；LCR 100kHz 测出 ESR=685mΩ 与锯齿波形数值吻合，说明普通电容档漏检的正是 ESR 劣化。',
    };
  })(),

  // F005
  (() => {
    const vEnNoLoad = 18.2 * (10 / (100 + 10));
    const vEnLoad = (18.2 - 1.5 * 0.8) * (10 / (100 + 10));
    return {
      domain: 'power',
      title: '24V 电池供电 Buck 在 18.2V 附近剧烈周期性打嗝启停',
      modelFamily: '输入线阻-EN UVLO 迟滞耦合模型',
      branchTag: 'EN 分压缺失迟滞 + 输入线损耦合震荡',
      operatingPoint: '24V 电池经 2m 细线（往返 R_wire=0.8Ω）供 Buck（V_EN_on=1.60V，内部几乎无迟滞，R1=100kΩ/R2=10kΩ）',
      symptom: '电池满电 24V 运行稳定；放电至 18.2V 时 Buck 每秒启停十余次剧烈打嗝，拆到桌面短线稳压电源上 18.2V 却完全正常。',
      hypotheses: [
        { text: 'Buck 启动瞬态拉流在 0.8Ω 长线缆上产生压降，把无迟滞的 EN 脚拉跌到关断门限以下，关断后线压回弹又重启形成弛张振荡', plausible: true },
        { text: '输出端发生间歇性短路触发 Hiccup 打嗝保护', plausible: true },
        { text: '电池低温内阻大但板卡 EN 电阻虚焊导致随机关机', plausible: true },
        { text: 'Buck 同步整流下管损坏导致只在 18.2V 才打嗝', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '板卡入口 VIN 与 IC EN 脚同屏捕捉启停瞬间',
          ref: '板卡 PGND',
          mode: '上电',
          instrument: '示波器双通道直流耦合',
          reading: `关断态 VIN=18.2V、V_EN=${fmt(vEnNoLoad, 2)}V(>1.60V)；启动拉流 1.5A 后 VIN 瞬跌至 17.0V、V_EN 跌至 ${fmt(vEnLoad, 2)}V(<1.60V) 立即关断，随后回弹重复`,
          evidence: '清晰观察到 VIN 下沉直接把 V_EN 拽过 1.60V 门限并立即闭锁，呈现典型的无迟滞 UVLO 弛张振荡。',
          discriminating: true,
        },
        {
          point: '保持 18.2V 电池与长线不变，仅将 EN 临时改接独立 5V 上拉测试',
          ref: '板卡 PGND',
          mode: '上电',
          instrument: '示波器测 VOUT 与电感电流',
          reading: '改用独立 EN=5V 后，尽管 VIN 压降至 17.0V，Buck 立即平稳输出 5.00V 无打嗝无过流',
          evidence: '切断 VIN→EN 联动后故障立即消失，彻底排除输出短路打嗝与芯片内部过流保护。',
          discriminating: true,
        },
        {
          point: '空载下用万用表测板卡 VIN',
          ref: '板卡 PGND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: '指针/数字在 17.4V~18.1V 间跳动',
          evidence: '只能看到电压抖动，无法分辨是输出过流拖垮还是 EN 门限反转。',
          discriminating: false,
        },
        {
          point: '桌面短粗线直连稳压源 18.2V 复测',
          ref: 'PGND',
          mode: '上电',
          instrument: '台式电源 + 万用表',
          reading: '短粗线压降 < 0.05V，平稳启动无异常',
          evidence: '说明线缆阻抗压降是触发诱因，但还需配合 EN 波形确认是 UVLO 迟滞缺失。',
          discriminating: false,
        },
      ],
      causes: [
        'EN 分压开启门限设在 17.6V 且缺乏足够滞回电压，带载线损 1.2V 将 VIN 拉低至 17.0V 触发 UVLO 反复振荡',
        '输出负载间歇性短路导致 Buck 过流打嗝',
        'Buck 芯片电感在 18V 下达到最大占空比限制',
        '输入电容焊反导致周期性拉低电源',
      ],
      correctCause: 0,
      fixes: [
        '按芯片手册引入足够 UVLO 迟滞（利用芯片内部迟滞电流源增大分压阻值或加正反馈滞回电阻，使关断门限低于开启门限至少 2.5V），并降低电源线损',
        '直接将 EN 短接到 VIN 彻底取消欠压保护',
        '把开关频率调高以减小输入电流',
        '在输出端加更大电感减缓启动速度',
      ],
      correctFix: 0,
      retest: {
        condition: '串联等效 1.0Ω 线阻，电压从 24V 缓慢斜坡下降至 12V 再回升至 24V，满载验证启停点',
        question: '哪项复测曲线证明 UVLO 迟滞设计稳健？',
        options: [
          '上升至 18.5V 干脆开机并带满载稳定（即使入口跌至 17.0V 不关断），持续下降到 15.5V 才彻底关断，全程无任何打嗝振荡',
          '只要桌面短线 18.2V 能开机即可签字通过',
          '开机阈值 18.0V、关机阈值 17.9V 越接近越好',
          '电压掉到 8V 芯片依然强行工作不关断',
        ],
        correctIndex: 0,
        rationale: '开启门限与关断门限之间必须留出大于“最大负载线损 + 输入纹波”的迟滞窗口（如 3V 滞回）。',
      },
      formula: `空载 V_EN = 18.2×10/110 = ${fmt(vEnNoLoad, 2)}V > 1.60V；拉流 1.5A 时 ΔV_wire = 1.5×0.8 = 1.2V，V_EN 跌至 17.0×10/110 = ${fmt(vEnLoad, 2)}V < 1.60V 触发关断振荡。`,
      falsificationNote: '独立拉高 EN 后 17.0V 稳态工作彻底证伪了输出短路/过流保护；同屏抓到 VIN 下沉与 V_EN 跨越 1.60V 锁定无迟滞 UVLO 震荡。',
    };
  })(),

  // F006
  (() => {
    const iInrush = (1200e-6 * 3.3) / 0.4e-3;
    const iFixed = (1200e-6 * 3.3) / 6.0e-3;
    return {
      domain: 'power',
      title: '大容性负载 12V→3.3V Buck 上电瞬间过流锁死起不来',
      modelFamily: '软启动电容充电浪涌模型 I = C·dV/dt',
      branchTag: 'SS 软启动电容漏焊致 t_ss=0.4ms 浪涌超限',
      operatingPoint: '12V → 3.3V/3A Buck（后端挂 1200µF 分布电容，限流 4.5A，标称 C_SS=47nF 对应 t_ss=6ms）',
      symptom: '断开后端大容量电容板时 Buck 空载 3.30V 正常；接入整机 1200µF 容性负载后，每次上电冲出尖峰电流即刻进入保护关断。',
      hypotheses: [
        { text: 'SS 软启动电容漏贴或错贴极小容值，t_ss 缩至 0.4ms 使电容充电电流冲破 4.5A 限流点', plausible: true },
        { text: '后端电容板存在直流低阻短路故障', plausible: true },
        { text: 'Buck 输出电压设定过高触发过压保护', plausible: true },
        { text: '输入去耦电容容值偏大导致 Buck 启动变慢', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '断电测后端 1200µF 电容板 3.3V 对 GND 直流电阻',
          ref: 'PGND',
          mode: '断电',
          instrument: '万用表电阻档（等充电稳定后读数）',
          reading: '电阻由低向高持续攀升，稳定 > 25kΩ，无直流短路',
          evidence: '排除后端负载板直流短路分支。',
          discriminating: true,
        },
        {
          point: '上电捕捉 SS 引脚斜坡与电感电流 I_L',
          ref: 'AGND / 电流探头',
          mode: '上电',
          instrument: '示波器双通道单次触发',
          reading: `SS 脚在 0.4ms 内瞬间冲顶，充电电流冲向 ${fmt(iInrush, 1)}A 趋势并在 4.6A 撞墙触发限流保护`,
          evidence: '实测软启动时间仅 0.4ms（远短于设计的 6ms），确认 SS 电容未生效造成 dV/dt 浪涌超限。',
          discriminating: true,
        },
        {
          point: '空载不接后端电容板测 VOUT',
          ref: 'PGND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: '3.30V',
          evidence: '说明空载稳压设定正常，但尚未定位为何接容性负载就保护。',
          discriminating: false,
        },
        {
          point: '断电测 C_SS 焊盘外观与容值',
          ref: 'AGND',
          mode: '断电',
          instrument: '放大镜 + LCR 镊子',
          reading: 'C_SS 焊盘空焊（仅寄生 ~15pF）',
          evidence: '直接印证 SS 引脚悬空走了内部极快默认斜坡。',
          discriminating: false,
        },
      ],
      causes: [
        '软启动电容 C_SS 漏焊致上升时间仅 0.4ms，对 1200µF 充电的瞬态电流高达 9.9A 触发限流锁死',
        '后端负载板存在 3.3V 对地硬短路',
        'Buck 输出电压设定过高进入 OVP',
        '输入电感饱和无法提供启动电流',
      ],
      correctCause: 0,
      fixes: [
        '补焊标称 C_SS=47nF（延长 t_ss 至 6ms），将容性充电浪涌压低至 0.66A，叠加负载稳态电流后留足余量',
        '直接拆除板载负载端大部分去耦电容到只剩 10µF',
        '改用更大的 10A 保险丝避免保护',
        '把 12V 输入提高到 20V 增强启动推力',
      ],
      correctFix: 0,
      retest: {
        condition: '补焊 C_SS=47nF 后，在低温 -20°C + 满载 2.5A 并联 1500µF（+25% 容差）最严苛条件下复测单次启动波形',
        question: '以下哪项启动波形判据合格？',
        options: [
          `VOUT 单调平滑 6ms 上升至 3.30V，启动峰值电感电流约 ${fmt(2.5 + (1500e-6 * 3.3) / 6e-3, 2)}A（安全低于 4.5A 限流点，容性分量仅 ${fmt(iFixed, 2)}A@1200µF），零回勾无触发保护`,
          '只要最终能亮灯启动，中途打嗝重启 2 次没关系',
          '空载单次启动正常即可，不必带 2.5A 直流负载同启',
          't_ss 越短越好，控制在 0.5ms 内就算合格',
        ],
        correctIndex: 0,
        rationale: '最恶劣工况是容性充电电流叠加满载电流，必须保证 I_ch + I_load + ΔIL/2 远低于最小限流阈值且 VOUT 单调上升。',
      },
      formula: `I_ch = C_tot × Vout / t_ss；漏焊 t_ss=0.4ms 时 I_ch = 1200µF×3.3V/0.4ms = ${fmt(iInrush, 1)}A > 4.5A 限流；补焊 47nF（t_ss=6ms）后 I_ch 降至 ${fmt(iFixed, 2)}A。`,
      falsificationNote: '断电测后端阻值爬升至 >25kΩ 证伪了直流短路；SS 脚 0.4ms 阶跃叠加电感撞 4.6A 限流，精准确认软启动缺失浪涌。',
    };
  })(),

  // F007
  (() => {
    const d = 5 / 24;
    const pFast = (1 - d) * 2 * 1.05 + 0.45;
    const pSchottky = (1 - d) * 2 * 0.42;
    return {
      domain: 'power',
      title: '异步 Buck 满载效率暴跌至 69% 且续流二极管烫到 128°C',
      modelFamily: '异步 Buck 续流二极管导通与反向恢复损耗模型',
      branchTag: '错贴普通快恢复管（高 VF + 高 trr）替代肖特基',
      operatingPoint: '24V → 5.0V/2A 异步 Buck（fsw=300kHz，D=20.8%，续流管占空比 1-D=79.2%）',
      symptom: '试产板空载正常，2A 满载输出 4.98V 但输入功耗高达 14.5W（效率 69%），续流二极管 2 分钟飙至 128°C，且 SW 节点出现剧烈正向振铃。',
      hypotheses: [
        { text: '续流管错贴了普通快恢复二极管（高 VF 且有反向恢复电荷 Qrr），在 79% 续流占空比下导通+反向恢复损耗双双飙升', plausible: true },
        { text: '续流二极管反向装反导致电源直接短路', plausible: true },
        { text: '功率电感 DCR 偏大引起整板效率偏低', plausible: true },
        { text: '输出电容耐压选成 25V 导致二极管损耗变大', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '断电测续流二极管正向压降并核对丝印型号',
          ref: '二极管阴极',
          mode: '断电',
          instrument: '万用表二极管档 + 放大镜',
          reading: '小电流二极管档 VF=0.58V（肖特基应为 0.18V~0.26V），丝印为 US3M（快恢复，2A 时 VF=1.05V、trr=75ns）而非 SS34 肖特基',
          evidence: '小电流 VF 特征和丝印直接指向快恢复硅管，而非低 VF 零反向恢复的肖特基管。',
          discriminating: true,
        },
        {
          point: '上电满载抓 SW 节点上升沿与负向续流平台',
          ref: 'PGND（短地弹簧）',
          mode: '上电',
          instrument: '示波器×10短地弹簧',
          reading: '续流平台低至 -1.08V（肖特基应为 -0.45V），且上管开通瞬间出现持续 75ns 的剧烈反向恢复电流尖峰振铃',
          evidence: '-1.08V 续流压降叠加 75ns 反向恢复振铃，完美吻合快恢复硅管的导通与开关损耗机理。',
          discriminating: true,
        },
        {
          point: '万用表测输出直流电压',
          ref: 'PGND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: '4.98V',
          evidence: '能稳压但不能区分损耗来自电感还是二极管。',
          discriminating: false,
        },
        {
          point: '断电测功率电感直流电阻 DCR',
          ref: '电感两端',
          mode: '断电',
          instrument: '毫欧表/四线万用表',
          reading: 'DCR = 32mΩ（2A 铜损仅 0.13W）',
          evidence: '电感铜损仅 0.13W，排除电感主导发热。',
          discriminating: false,
        },
      ],
      causes: [
        'BOM/贴片错用快恢复二极管 US3M 替代 40V 肖特基 SS34，高 VF 与 75ns 反向恢复导致 2.1W 额外损耗',
        '续流二极管反向装反导致输入短路',
        '功率电感直流内阻过大造成发热',
        '芯片开关频率过高引起二极管击穿',
      ],
      correctCause: 0,
      fixes: [
        '更换为低 VF 肖特基二极管（如 40V/3A~5A 肖特基，2A 时 VF<=0.45V 且无少子反向恢复），确保耐压 >= 1.5×Vin_max',
        '在快恢复二极管上贴一块散热片，其余保持不变',
        '串联一颗 1Ω 电阻限流以降低二极管温升',
        '把 24V 改成 12V 降压运行而不更换器件',
      ],
      correctFix: 0,
      retest: {
        condition: '更换 40V/5A 肖特基后，在 28V 最大输入 + 2A 满载 + 55°C 环境核验效率、SW 波形与二极管高温漏电',
        question: '哪项复测结果证明替换合理且无高温热失控风险？',
        options: [
          `效率回升至 >84%，SW 续流平台约 -0.43V 且无 75ns 反向恢复尖峰，55°C 满载二极管壳温 < 82°C（功耗由 ${fmt(pFast, 2)}W 降至 ${fmt(pSchottky, 2)}W）`,
          '只要常温 25°C 空载时二极管不烫即可放行',
          '效率升到 72% 且输出电压 5.0V 即可',
          '只要 SW 节点有振铃就说明器件还没换对，不管振铃频率与反向恢复时间',
        ],
        correctIndex: 0,
        rationale: '高降压比（1-D=79.2%）下续流管承担近 80% 导通时间，换肖特基后须在高温高输入下同时验效率与漏电热稳定性。',
      },
      formula: `P_fast = (1-D)×I×VF + P_rr = 0.792×2×1.05 + 0.45 = ${fmt(pFast, 2)}W；换肖特基后 P_sch = 0.792×2×0.42 = ${fmt(pSchottky, 2)}W，损耗直降约 68%。`,
      falsificationNote: '电感 DCR 仅 32mΩ（0.13W）排除了电感主导损耗；二极管的 -1.08V 续流平台 + 75ns 反向恢复振铃 + 小电流 0.58V 压降锁定错贴快恢复管。',
    };
  })(),

  // F008
  (() => {
    const fzNom = phys.rcFcKhz(10e3, 10);
    const fzBad = phys.rcFcKhz(100e3, 10);
    return {
      domain: 'power',
      title: '峰值电流模 Buck 负载阶跃出现 22kHz 持续振铃',
      modelFamily: 'Buck Type-II 环路补偿相位裕度模型',
      branchTag: '补偿电阻 R_comp 错大 10 倍致穿越频率超标失稳',
      operatingPoint: '12V → 1.8V/3A 电流模 Buck（fsw=500kHz，设计 R_comp=10kΩ、C_comp=10nF）',
      symptom: '直流均值 1.80V 正常，但电子负载 0.2A→2.0A 阶跃时，输出产生 ±160mV 的 22kHz 等幅振铃长达数毫秒甚至持续不衰减。',
      hypotheses: [
        { text: 'COMP 脚补偿电阻 R_comp 错贴放大 10 倍（100kΩ），抬高中频增益与穿越频率，相位裕度跌破 15° 临近自激', plausible: true },
        { text: '输出电感饱和导致 2.0A 下触发逐周期限流', plausible: true },
        { text: '输出电容容值焊成原值的 5 倍导致带宽过宽', plausible: true },
        { text: 'SW 节点开关频率为 500kHz 所以 22kHz 一定来自输入电源', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '负载阶跃（0.2A→2.0A）下同屏观察 VOUT 与 COMP 电压',
          ref: 'AGND',
          mode: '上电',
          instrument: '示波器双通道（CH1=VOUT AC，CH2=V_COMP 高阻×10）',
          reading: 'VOUT 出现 22kHz ±160mV 欠阻尼振铃（持续 > 8 个周期），COMP 引脚同步出现大幅 22kHz 正弦摆动，而 VIN 纹波 < 15mV',
          evidence: 'COMP 误差放大器输出以 22kHz 大幅摆动且 VIN 干净，证明是闭环相位裕度严重不足而非输入干扰。',
          discriminating: true,
        },
        {
          point: '断电拆测 COMP 支路 RC 元件值（R_comp / C_comp）',
          ref: '组件两端',
          mode: '断电',
          instrument: '万用表/LCR 镊子',
          reading: `R_comp 实测 100.2kΩ（BOM 应为 10.0kΩ，大 10 倍）；C_comp=10.1nF 正常（零点从 ${fmt(fzNom, 2)}kHz 偏移至 ${fmt(fzBad, 2)}kHz 且中频增益暴涨 +20dB）`,
          evidence: '实测 R_comp 错贴增大 10 倍，直接把穿越频率推向高频寄生极点附近吃光相位裕度。',
          discriminating: true,
        },
        {
          point: '测 2.0A 稳态电感电流波形',
          ref: '电流探头',
          mode: '上电',
          instrument: '示波器电流探头',
          reading: '单周期三角波线性斜率正常，无饱和上翘，仅包络随 22kHz 摆动',
          evidence: '排除电感磁饱和分支。',
          discriminating: false,
        },
        {
          point: '将普通示波器 ×1 档直接点测高阻 COMP 节点',
          ref: 'AGND',
          mode: '上电',
          instrument: '示波器 ×1 探头（~100pF 输入电容）',
          reading: '探头电容接入后振铃频率反而变化甚至暂时消失',
          evidence: '×1 探头近百 pF 寄生电容会改变高频极点 C_hf，测量环路敏感节点必须用 ×10 高阻探头。',
          discriminating: false,
        },
      ],
      causes: [
        'COMP 脚 R_comp 错贴为 100kΩ（大 10 倍），将中频增益拉高 +20dB 并推高穿越频率，相位裕度跌破 15°',
        '输出电感饱和引起 22kHz 限流振荡',
        '输出电容过大导致环路相位滞后',
        '前级 12V 电源带有 22kHz 干扰透传',
      ],
      correctCause: 0,
      fixes: [
        '将 R_comp 改回设计值 10.0kΩ 并核对高频极点电容 C_hf（确保相位裕度 > 45°、增益裕度 > 10dB）',
        '在输出端无脑串联一颗大磁珠过滤 22kHz',
        '直接拆除 C_comp 电容使误差放大器纯比例工作',
        '把负载阶跃测试条件改成慢速上升以回避振铃',
      ],
      correctFix: 0,
      retest: {
        condition: '恢复 R_comp=10.0kΩ 后，在最严苛高输入 14V + 0.2A↔2.5A 快速阶跃下测瞬态响应（或扫频波特图）',
        question: '哪项动态复测指标证明环路恢复足够相位裕度？',
        options: [
          '负载阶跃超调/下冲 < ±45mV 且在 1 个半波内单调收平（阻尼充分，等效相位裕度 > 50°），轻载与满载均无 22kHz 振铃',
          '稳态空载纹波 < 30mVpp 即可，无需再做阶跃冲击',
          '振铃幅度降到 ±100mV、持续 5 个周期即可接受',
          '仅在 ×1 探头搭在 COMP 脚时不振荡即可验收',
        ],
        correctIndex: 0,
        rationale: '环路稳定性必须看最差输入/负载阶跃下的阻尼收平速度（<=1 个过冲半波），绝不能依赖探头寄生电容掩盖。',
      },
      formula: `Type-II 中频增益 ∝ gm×R_comp，零点 f_z = 1/(2π×R_comp×C_comp)；R_comp 从 10kΩ 错贴为 100kΩ 使中频增益 +20dB、零点由 ${fmt(fzNom, 2)}kHz 变为 ${fmt(fzBad, 2)}kHz，穿越频率被顶入低相位区。`,
      falsificationNote: 'VIN 纹波 <15mV 证伪输入干扰；电感单周期线性证伪磁饱和；COMP 与 VOUT 同频 22kHz 摆动叠加实测 R_comp=100kΩ 精准锁定补偿参数错误。',
    };
  })(),

  // F009
  (() => {
    const pW = (12 - 3.3) * 0.26;
    const tjVal = phys.tj(25, pW, 62);
    return {
      domain: 'power',
      title: '12V→3.3V SOT-223 LDO 带 260mA 每 8 秒周期掉电重启',
      modelFamily: '线性稳压器压差功耗与热阻结温模型',
      branchTag: '高输入压差热功耗超标触发 TSD 热关断打嗝',
      operatingPoint: '12V → 3.3V LDO（标称 800mA，SOT-223 实板 RθJA=62°C/W，TSD=155°C，实际负载 260mA）',
      symptom: '板卡上电后前 8 秒 3.3V 非常稳定、MCU 正常跑灯；第 8 秒突然掉电到 0V，约 3 秒后自动恢复，如此无限循环。',
      hypotheses: [
        { text: '12V→3.3V 压差高达 8.7V，260mA 产生 2.26W 功耗令结温冲破 155°C 触发 TSD 热关断，冷却回滞后重启', plausible: true },
        { text: 'MCU 内部看门狗超时拉低了电源使能引脚', plausible: true },
        { text: '负载在运行 8 秒后外设启动发生短路触发过流关断', plausible: true },
        { text: 'LDO 标称 800mA 而实际仅 260mA，不可能是功率问题，肯定是芯片批次缺陷', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '热成像监测 LDO 封装壳温并与掉电瞬间同步记录',
          ref: '环境 25°C',
          mode: '上电',
          instrument: '红外热像仪 + 示波器监控 3.3V',
          reading: `8 秒内 LDO 封装飙升至 132°C（推算结温 ${fmt(tjVal, 0)}°C 冲顶 TSD）随即输出归零；冷却至 108°C 后自动恢复`,
          evidence: '输出掉电与壳温峰值严格锁相，且用冷风枪直吹 LDO 时可连续稳定运行不掉电，确认热关断机理。',
          discriminating: true,
        },
        {
          point: '串接电流表监测 0~8 秒全程 3.3V 负载电流',
          ref: '输出串联',
          mode: '上电',
          instrument: '示波器电流探头/串接采样电阻',
          reading: '全程恒定 260mA，第 8 秒掉电前没有任何电流突增或短路尖峰',
          evidence: '排除外设延迟短路或过流保护（260mA 远小于 800mA 电流上限，纯属热功率限制）。',
          discriminating: true,
        },
        {
          point: '测 12V 输入电压',
          ref: 'GND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: '12.02V 恒定',
          evidence: '排除前级电源掉电。',
          discriminating: false,
        },
        {
          point: '上电 1 秒内快速测量 3.3V 电压',
          ref: 'GND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: '3.31V',
          evidence: '热时间常数约数秒，瞬时快测无法发现持续热积累问题。',
          discriminating: false,
        },
      ],
      causes: [
        '线性 LDO 压差 8.7V×0.26A=2.26W 超过 SOT-223 封装散热极限，结温冲破 155°C 反复触发 TSD 热关断',
        '外设运行 8 秒后拉短路电流触发 OCP 过流',
        'MCU 看门狗软件逻辑误拉低 LDO 使能',
        '12V 电源周期性断电',
      ],
      correctCause: 0,
      fixes: [
        '改用同步 Buck 降压（12V→3.3V 或先 12V→5V Buck 再经 LDO 降 3.3V），将 LDO 功耗从 2.26W 压降至 <0.45W',
        '换用标称电流更大（2A）但同为 SOT-223 封装的线性 LDO',
        '关闭 MCU 看门狗程序观察是否还重启',
        '在 3.3V 输出端多并一颗 470µF 电容撑过掉电',
      ],
      correctFix: 0,
      retest: {
        condition: '改为两级架构（12V→5V Buck + 5V→3.3V LDO）后，在 55°C 密闭高温箱满载 300mA 连续烤机 1 小时',
        question: '哪项复测结果证明热设计留有足够工程裕量？',
        options: [
          `55°C 环境满载 300mA 时 LDO 功耗仅 ${fmt((5 - 3.3) * 0.3, 2)}W、推算结温 ${fmt(phys.tj(55, (5 - 3.3) * 0.3, 62), 0)}°C（远低于 125°C 降额线），连续 1 小时零掉电`,
          '常温 25°C 桌面裸板撑过 1 分钟不掉电即可',
          '只要壳温低于 145°C 不触发 155°C 关断就算合格',
          '吹着散热风扇能跑通就证明硬件设计无问题',
        ],
        correctIndex: 0,
        rationale: '相同封装的散热上限由功率和 RθJA 决定（不是标称电流），工程验收必须覆盖最高环境温度且结温留足 >= 25°C 裕量。',
      },
      formula: `P_LDO = (Vin - Vout)×Iout = (12 - 3.3)×0.26 = ${fmt(pW, 2)}W；在 RθJA=62°C/W 下稳态温升高达 ${fmt(pW * 62, 0)}°C，Tj = 25 + ${fmt(pW * 62, 0)} = ${fmt(tjVal, 0)}°C > TSD(155°C)。`,
      falsificationNote: '全程恒定 260mA 证伪了延迟短路；温度曲线与掉电同步且吹风降温即恢复，铁证锁定 LDO 压差功耗热关断。',
    };
  })(),

  // F010
  (() => {
    const fEsrBad = phys.rcFcKhz(0.005, 10000);
    const fEsrGood = phys.rcFcKhz(0.5, 10000);
    return {
      domain: 'power',
      title: '传统 PNP 型 1117 LDO 换装 MLCC 后空载 380kHz 持续振荡',
      modelFamily: 'PNP LDO 输出电容 ESR 稳定隧道模型',
      branchTag: '超低 ESR MLCC 跌破最小 ESR 稳定下限',
      operatingPoint: '5.0V → 3.3V AMS1117 LDO（要求输出电容 ESR 处于 0.1Ω~2.0Ω 稳定窗口；BOM 改成了 10µF X7R MLCC，ESR≈5mΩ）',
      symptom: '改 BOM 降本去掉钽电容换成 10µF 贴片陶瓷电容后，空载与轻载下 3.3V 叠加 380kHz 190mVpp 正弦波持续振荡，带载到 200mA 后幅度变小。',
      hypotheses: [
        { text: '1117 属传统 PNP/类 PNP 调整管架构，依赖输出电容 ESR 零点补偿相位；MLCC 约 5mΩ ESR 跌破 0.1Ω 下限引起自激', plausible: true },
        { text: '5V 前级开关电源 380kHz 纹波直接串过 LDO', plausible: true },
        { text: '10µF MLCC 贴片焊接虚焊导致输出完全无电容', plausible: true },
        { text: '陶瓷电容容量越大 LDO 一定越稳定，只能是芯片买到假货', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '同屏对比 5V 输入纹波与 3.3V 输出波形',
          ref: 'GND（短地弹簧）',
          mode: '上电',
          instrument: '示波器双通道 AC 耦合',
          reading: '5V 输入端几乎是一条直线（< 8mVpp，且无 380kHz 分量）；3.3V 输出端存在 380kHz 190mVpp 规则正弦波',
          evidence: '输入极其干净而输出自发产生 380kHz 正弦波，彻底证伪前级开关纹波透传。',
          discriminating: true,
        },
        {
          point: '在 10µF MLCC 支路串联 0.47Ω 贴片电阻复测 3.3V 波形',
          ref: 'GND（短地弹簧）',
          mode: '上电',
          instrument: '示波器 AC 耦合',
          reading: `串联 0.47Ω 后（零点移回 ${fmt(fEsrGood, 1)}kHz），380kHz 振荡瞬间消失，输出底噪降至 < 4mVpp`,
          evidence: '人为将 ESR 拉回 0.1Ω~2Ω 隧道即刻平息自激，直接证实是超低 ESR 引起相位裕度丧失（而非电容开路，若是开路串电阻不会消除）。',
          discriminating: true,
        },
        {
          point: '万用表直流档测 3.3V 电压',
          ref: 'GND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: '3.30V',
          evidence: '均值正确但完全掩盖了 380kHz 190mVpp 自激。',
          discriminating: false,
        },
        {
          point: '断电测 10µF 电容焊盘通断与容量',
          ref: 'GND',
          mode: '断电',
          instrument: 'LCR 镊子',
          reading: 'C=9.8µF 焊接完好，ESR=5.2mΩ',
          evidence: '排除电容虚焊开路。',
          discriminating: false,
        },
      ],
      causes: [
        '传统 1117 LDO 需要输出电容 ESR 在 0.1Ω~2Ω 提供相位超前零点，5mΩ MLCC 跌破稳定下限导致 380kHz 自激',
        '前级 5V 开关电源纹波直接漏到 3.3V',
        '输出电容虚焊开路失去滤波',
        'LDO 负载电流太小导致内部基准失效',
      ],
      correctCause: 0,
      fixes: [
        '改用明确标明“MLCC Stable / 兼容超低 ESR 陶瓷电容”的现代 CMOS LDO，或为 1117 换用合规钽电容/串联 0.47Ω 阻尼电阻',
        '在 10µF MLCC 旁边再并 4 颗 10µF MLCC 进一步压低 ESR',
        '加大 5V 输入端过滤电感',
        '在 3.3V 上并接一颗 50Ω 假负载电阻硬扛',
      ],
      correctFix: 0,
      retest: {
        condition: '换装支持 MLCC 的 CMOS LDO（或串 0.47Ω 补偿）后，遍历 0mA、5mA、50mA、300mA 及负载阶跃复测波形',
        question: '哪项复测覆盖了 LDO 稳定性的最薄弱工况？',
        options: [
          '空载 0mA 至 300mA 全负载范围及阶跃下均无任何正弦振荡，噪声 < 5mVpp，且低温 -20°C 仍稳定',
          '只在 200mA 额定负载下看一次纹波正常即可',
          '万用表直流显示 3.30V 且芯片微温即可',
          '空载振荡幅度减半至 80mVpp 就算达标',
        ],
        correctIndex: 0,
        rationale: 'LDO 往往在极轻载（输出级极点低、阻尼弱）和温度边界最易失稳，必须扫全负载点验证。',
      },
      formula: `ESR 零点 f_z = 1/(2π×ESR×C_out)；5mΩ MLCC 时 f_z = ${fmt(fEsrBad, 0)}kHz 远高于环路带宽失去相位抬升；串入 0.5Ω 后 f_z = ${fmt(fEsrGood, 1)}kHz 落入有效补偿带。`,
      falsificationNote: '输入 <8mVpp 证伪前级透传；LCR 实测 9.8µF 证伪虚焊；串入 0.47Ω 电阻立即停振是“超低 ESR 跌破稳定隧道”的黄金证伪实验。',
    };
  })(),

  // F011
  (() => {
    const vDropNeeded = 3.3 + 1.15 + 0.08;
    return {
      domain: 'power',
      title: 'USB 经长线缆供传统 LDO 后 3.3V 模拟轨充满开关纹波且跌至 3.12V',
      modelFamily: 'LDO Dropout 压降裕量与 PSRR 塌陷模型',
      branchTag: '输入压降致 LDO 进入 Dropout 区失去稳压与 PSRR',
      operatingPoint: '5.0V USB 经 2m 细线（0.65A 时板端跌至 4.25V±80mVpp 100kHz 纹波）→ 传统 1117-3.3V（V_DO=1.15V）',
      symptom: '板载精密音频/模拟电路在短线直插 PC 时底噪极低，换用 2m 细 USB 线供电后 3.3V 轨跌至 3.12V 且充满 100kHz 开关噪声，ADC 噪底恶化 24dB。',
      hypotheses: [
        { text: '长线压降把板端 VIN 拉低至 4.25V，小于 3.3V+1.15V 压差要求，LDO 调整管完全饱和导通进入 Dropout，PSRR 从 65dB 崩塌至 < 5dB', plausible: true },
        { text: 'LDO 输出电容损坏导致纹波滤波失效', plausible: true },
        { text: 'ADC 模拟地铺铜割裂导致数字噪声耦合', plausible: true },
        { text: '2m USB 线缆作为天线接收到了 100kHz 广播信号', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '同屏测量 LDO 输入脚 VIN 与输出脚 VOUT（含直流和 100kHz 纹波）',
          ref: 'AGND',
          mode: '上电',
          instrument: '示波器双通道（DC + AC 切换）',
          reading: 'VIN 平均 4.25V（谷值 4.17V，纹波 160mVpp）；VOUT 平均 3.12V（压差仅 1.13V），输出端出现同频同相 120mVpp 100kHz 纹波（实测 PSRR ≈ 2.5dB）',
          evidence: 'VIN - VOUT = 1.13V 已触及 1117 的 Dropout 墙，输入纹波几乎 1:1 透传至输出，确认 PSRR 因压差不足崩溃。',
          discriminating: true,
        },
        {
          point: '将外部电源微调抬高使板端 VIN = 5.05V（保持同一板卡与 160mVpp 注入纹波）复测 VOUT',
          ref: 'AGND',
          mode: '上电',
          instrument: '示波器 AC 耦合',
          reading: '板端 VIN 恢复 5.05V 后，VOUT 回到 3.30V 且 100kHz 输出纹波骤降至 1.2mVpp（PSRR 恢复至 42dB+）',
          evidence: '同一块板子未动任何电容和地线，仅补足压差裕量噪声即暴降 100 倍，证伪了输出电容失效与 PCB 地分割原因。',
          discriminating: true,
        },
        {
          point: '拆下长线测 USB 电源空载电压',
          ref: 'USB GND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: '5.04V',
          evidence: '电源适配器本身空载 5.04V，无法反映带 0.65A 负载后的长线压降。',
          discriminating: false,
        },
        {
          point: '万用表二极管档检查 3.3V 输出电容是否短路',
          ref: 'AGND',
          mode: '断电',
          instrument: '万用表',
          reading: '正常，无短路',
          evidence: '仅排除死短路，无法定位 Dropout PSRR 崩溃。',
          discriminating: false,
        },
      ],
      causes: [
        '长 USB 线缆压降使板端 VIN 谷值跌至 4.17V，低于 1117 所需最低 4.53V，LDO 进入 Dropout 区致 PSRR 崩塌',
        '3.3V 输出端滤波电容开路失效',
        'PCB 模拟地与数字地布局不当引入 100kHz 串扰',
        'USB 线缆未带屏蔽层耦合了空间 100kHz 干扰',
      ],
      correctCause: 0,
      fixes: [
        '将传统 1117（V_DO=1.15V）替换为超低压差高 PSRR 模拟 LDO（如 V_DO<=200mV @ 650mA、100kHz PSRR>=60dB），确保 4.17V 下仍有 >0.65V 压差裕量',
        '继续沿用 1117 并在输出端多并联 5 颗 100nF 电容',
        '重新分割模拟地与数字地',
        '在软件里对 ADC 数据做 100 次滑动平均掩盖 3.12V 跌落',
      ],
      correctFix: 0,
      retest: {
        condition: '换装低压差高 PSRR LDO 后，在最差 USB 输入谷值 4.10V + 注入 150mVpp 100kHz 纹波 + 0.65A 满载下复测',
        question: '以下哪项复测指标满足模拟轨验收要求？',
        options: [
          '4.10V 最差输入下 VOUT 稳在 3.30V±1%，输出 100kHz 纹波 < 1mVpp（实测 PSRR > 43dB），ADC 噪底恢复短线基准水平',
          '5.0V 理想台式电源下输出 3.30V 即可验收',
          '输出电压抬到 3.22V、纹波降到 40mVpp 即可',
          '空载下 4.10V 输入能稳出 3.30V，无需带 0.65A 满载测',
        ],
        correctIndex: 0,
        rationale: `传统 1117 需 VIN_min = ${fmt(vDropNeeded, 2)}V，换低压差高 PSRR LDO 后须在低输入谷值+叠加纹波+满载下验证压差裕量与 PSRR。`,
      },
      formula: `1117 稳压及高 PSRR 最低需求 VIN_min = Vout + V_DO + V_rip/2 = 3.3 + 1.15 + 0.08 = ${fmt(vDropNeeded, 2)}V；实测板端谷值 4.17V < ${fmt(vDropNeeded, 2)}V，进入 Dropout 区。`,
      falsificationNote: '抬高 VIN 补足压差后同板纹波从 120mVpp 骤降至 1.2mVpp，一举证伪输出电容坏与 PCB 布局不良，锁定压差不足引发 PSRR 塌陷。',
    };
  })(),

  // F012
  (() => {
    const iRev = (3.3 - 0 - 0.65) / 1.2;
    return {
      domain: 'power',
      title: '外部调试器仅接 3.3V 供电时 5V→3.3V LDO 冒烟烧毁',
      modelFamily: '非反接阻断 LDO 寄生体二极管倒灌模型',
      branchTag: 'VOUT > VIN 触发输出至输入内部寄生二极管大电流倒灌',
      operatingPoint: '5V 主电源（关断时挂有 470µF 大电容与 1.2Ω 其它 5V 负载）→ 1117-3.3V LDO → 外接排针暴露 3.3V',
      symptom: '主板未插 5V 主电，仅用带 3.3V 供电能力的外部烧录器接入排针后，1117 LDO 几秒内发烫冒烟，随后 5V 轨上指示灯也被点亮到 2.6V。',
      hypotheses: [
        { text: '1117 无反向电流阻断能力，3.3V 外灌电源经内部输出→输入寄生体二极管反灌至失电的 5V 轨，超额倒灌电流烧毁 LDO', plausible: true },
        { text: '烧录器 3.3V 与 GND 排线接反烧毁 LDO', plausible: true },
        { text: '5V 轨与 3.3V 轨在 PCB 上直接铺铜短接', plausible: true },
        { text: '烧录器 SWD 信号线频率太高把 LDO 烧坏', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '换上完好 LDO，断电用万用表二极管档测 VOUT（红表笔）对 VIN（黑表笔）压降',
          ref: 'VIN 引脚',
          mode: '断电',
          instrument: '万用表二极管档',
          reading: '正向压降 0.64V（单向导通），反测 VIN→VOUT 呈开路/高阻；5V 与 3.3V 间无铜皮死短路',
          evidence: '排除 PCB 铜皮直接短接，证实 LDO 内部存在直通输出→输入的寄生 PN 结（对应网表审计 R07）。',
          discriminating: true,
        },
        {
          point: '限流 0.3A 从 3.3V 端供电（5V 主电断开），监测 5V 轨电压与反灌电流',
          ref: 'GND',
          mode: '上电',
          instrument: '限流源 + 万用表直流档',
          reading: `5V 轨被倒灌抬升至 2.65V，全部 0.3A 限流电流从 LDO VOUT 倒流至 VIN；若不限流推算初始倒灌电流约 ${fmt(iRev, 2)}A`,
          evidence: '极性正确（3.3V 为正），但失电 5V 轨经 LDO 内部寄生二极管吸走大电流，直接锁定非反接阻断 LDO 倒灌失效。',
          discriminating: true,
        },
        {
          point: '测烧录器排针 3.3V 对 GND 极性',
          ref: '排针 GND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: '+3.31V（极性正确）',
          evidence: '排除烧录器电源反接分支。',
          discriminating: false,
        },
        {
          point: '直接用不限流的 3A 稳压源强灌 3.3V 端观察是否复现冒烟',
          ref: 'GND',
          mode: '上电',
          instrument: '大电流电源（危险误操作）',
          reading: '操作被安全门禁拦截',
          evidence: '复现破坏性倒灌应使用限流源（<=0.2A）测试流向，严禁无限制强灌二次炸毁新器件。',
          discriminating: false,
          hazardous: '禁止无限制电流强行反灌 3.3V 节点！验证倒灌路径必须启用 <=0.2A 限流。',
        },
      ],
      causes: [
        '1117 属非反接阻断型 LDO，外接 3.3V 高于失电的 5V 输入轨时内部寄生二极管正向导通产生 >2A 倒灌烧毁',
        '烧录器排针正负极接反导致过流',
        'PCB 上 5V 与 3.3V 铜皮短路',
        'SWD 通信信号引发电源过压',
      ],
      correctCause: 0,
      fixes: [
        '换用具备真反向电流阻断（True Reverse Current Blocking）的 LDO，或在外部 3.3V 接口加防倒灌理想二极管/肖特基保护二极管（或 LDO 跨接外部大电流旁路肖特基）',
        '在 5V 轨上加大散热片以吸收倒灌热量',
        '将 1117 换成更高功率的 7805 线性稳压器',
        '在手册里只写一句“请勿反接”不做任何硬件隔离',
      ],
      correctFix: 0,
      retest: {
        condition: '改用真反向阻断 LDO 后，断开 5V 主电（将 5V 轨通过 10Ω 假负载接地模拟最恶劣低阻态），向 3.3V 端施加 3.6V 测反灌电流',
        question: '哪项复测结果证明防倒灌彻底有效？',
        options: [
          '5V 轨保持 0.00V，LDO 反向漏电流 < 10µA，芯片零温升；接回 5V 主电时又能无缝正常稳出 3.30V',
          '5V 轨被倒灌到 2.5V 但只要芯片 10 秒内没冒烟就算通过',
          '仅测试 5V 正常上电输出 3.30V 即可',
          '断开 5V 假负载悬空测 5V 为 2.9V 说明漏电不大可以放行',
        ],
        correctIndex: 0,
        rationale: '反向阻断验证必须把输入轨模拟为失电低阻态（接地负载），并实测反灌电流处于微安级。',
      },
      formula: `失电时 V_in=0V、V_out=3.3V，寄生二极管导通压降 Vf≈0.65V，等效路径阻值 1.2Ω 时倒灌电流 I_rev = (3.3 - 0.65)/1.2 ≈ ${fmt(iRev, 2)}A，瞬间超芯片反灌绝对上限。`,
      falsificationNote: '极性正确证伪了接反；断电正向 0.64V 单向压降证伪了铜皮死短路；限流下 5V 抬升至 2.65V 且全电流流过 LDO 铁证锁定寄生体二极管倒灌。',
    };
  })(),

  // F013
  (() => {
    const rhpzBad = phys.boostRhpzKhz(5, 12, 1.0, 47);
    const rhpzGood = phys.boostRhpzKhz(5, 12, 1.0, 4.7);
    return {
      domain: 'power',
      title: '5V→12V CCM Boost 轻载稳压、重载 1A 低频剧烈振荡塌陷',
      modelFamily: 'Boost 右半平面零点（RHPZ）环路约束模型',
      branchTag: '电感感量误选过大（47µH）把 RHPZ 压入穿越频率内',
      operatingPoint: '5.0V → 12.0V/1.0A Boost（fsw=400kHz，设计环路穿越约 15kHz，原理图设计 L=4.7µH）',
      symptom: '轻载 0.1A（DCM 模式）稳压 12.02V 且波纹平稳；加载到 0.7A~1.0A（深 CCM）后输出剧烈低频振荡 1.8Vpp 并跌落，增大输出电容无改善。',
      hypotheses: [
        { text: 'Boost 电感感量过大（47µH）将右半平面零点 f_RHPZ 压低至 7.1kHz，落在环路穿越频率下方导致额外 90° 相位滞后失稳', plausible: true },
        { text: '47µH 电感饱和电流不足在 0.8A 发生硬饱和', plausible: true },
        { text: '输出整流肖特基二极管反偏耐压不足 12V 击穿', plausible: true },
        { text: 'Boost 电感感量越大环路肯定越稳，只能是反馈电阻错了', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '1.0A 负载下抓电感电流 I_L 与输出 VOUT 波形',
          ref: 'PGND / 电流探头',
          mode: '上电',
          instrument: '示波器双通道（I_L 电流探头 + VOUT）',
          reading: '单周期电感电流纹波极小且无磁饱和上翘拐点，但输出叠加约 9kHz 1.8Vpp 剧烈低频振荡，COMP 脚同步摆满',
          evidence: '无上翘拐点证伪磁饱和；典型 CCM 下特有低频振荡高度指向 RHPZ 相位塌陷。',
          discriminating: true,
        },
        {
          point: '断电测功率电感感量并对照 f_RHPZ 计算',
          ref: '电感两端',
          mode: '断电',
          instrument: 'LCR 电桥（100kHz）',
          reading: `实测 L = 46.8µH（设计为 4.7µH，大 10 倍）；对应 5V→12V/1A 的 f_RHPZ 仅 ${fmt(rhpzBad, 2)}kHz，低于 15kHz 穿越频率`,
          evidence: '右半平面零点带来增益上升+相位额外滞后，一旦低于穿越频率，CCM Boost 必然发散振荡（轻载 DCM 无 RHPZ 所以正常）。',
          discriminating: true,
        },
        {
          point: '断电测肖特基二极管正反向电阻',
          ref: '二极管两端',
          mode: '断电',
          instrument: '万用表二极管档',
          reading: '正向 0.24V，反向高阻（耐压 40V 完好）',
          evidence: '排除二极管击穿。',
          discriminating: false,
        },
        {
          point: '轻载 0.1A 测输出电压',
          ref: 'PGND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: '12.02V',
          evidence: '轻载处于 DCM 模式不触发 CCM RHPZ，无法暴露此故障。',
          discriminating: false,
        },
      ],
      causes: [
        '功率电感错贴 47µH 使 CCM Boost 右半平面零点跌至 7.1kHz（低于环路穿越频率），引起相位塌陷失稳',
        '电感在 0.8A 进入磁饱和导致振荡',
        '输出肖特基二极管反偏漏电击穿',
        '反馈电阻分压比错误导致重载电压塌陷',
      ],
      correctCause: 0,
      fixes: [
        '将电感改回设计值 4.7µH（f_RHPZ 推高至 70.5kHz），并校核环路穿越频率严格低于 f_RHPZ / 5（<= 14kHz）',
        '将电感进一步加大到 100µH 以彻底压平电流纹波',
        '减小 R_comp 之外还要提高穿越频率到 50kHz 加快响应',
        '在输出端串大电阻人为强迫退回 DCM',
      ],
      correctFix: 0,
      retest: {
        condition: '换装 4.7µH（Isat>=5A）后，在最恶劣最低输入 4.5V + 满载 1.0A（D 最大、f_RHPZ 最低点）测负载阶跃响应',
        question: '为何必须选 4.5V 最低输入 + 满载作为 Boost 稳定性复测边界？',
        options: [
          `因为最低输入+满载时 D 最大、R_load 最小，(1-D)²×R_load 最小使 f_RHPZ 处于最低边界；此时 0.5A↔1.0A 阶跃单调收平无低频振荡才算通过（5V 时 f_RHPZ=${fmt(rhpzGood, 1)}kHz）`,
          '因为最高输入 5.5V 轻载时 f_RHPZ 最低，所以只测空载即可',
          '只要电感不饱和、电压均值 12.0V 就不必验证阶跃阻尼',
          '因为最低输入时 Boost 会自动变成 Buck 模式',
        ],
        correctIndex: 0,
        rationale: 'f_RHPZ = R_load×(1-D)²/(2πL)，输入越低 D 越大、负载越重 R_load 越小，两者共同将 RHPZ 压到最危险边界。',
      },
      formula: `f_RHPZ = R_load×(1-D)²/(2π×L)，D = 1 - 5/12 = 0.583，R_load = 12Ω：L=47µH 时 f_RHPZ = ${fmt(rhpzBad, 2)}kHz < f_c(15kHz) 必振；改 L=4.7µH 后 f_RHPZ = ${fmt(rhpzGood, 1)}kHz >> f_c。`,
      falsificationNote: '电感电流单周期无饱和翘尾证伪了磁饱和；轻载 DCM 正常、重载深 CCM 振荡叠加实测 L=46.8µH，唯一命中 RHPZ 约束违例。',
    };
  })(),

  // F014
  (() => {
    const vLeak = 3.7 - 0.32;
    return {
      domain: 'power',
      title: '锂电升压 Boost 拉低 EN=0V 后输出仍有 3.38V 且待机耗电 18mA',
      modelFamily: '常规非真关断 Boost 直流通路模型',
      branchTag: '拓扑固有电感-二极管直通路径（非芯片 EN 失效）',
      operatingPoint: '3.7V 锂电池 → 5.0V 非同步/非真关断 Boost（后端常挂 180Ω 等效休眠负载）',
      symptom: 'MCU 把 Boost 芯片 EN 引脚拉低至 0.00V 请求关机，但 5V 轨并没有归零，始终停在 3.38V，整机休眠耗电高达 18.8mA 很快耗干电池。',
      hypotheses: [
        { text: '该 Boost 拓扑无“真关断（True Disconnect）”隔离开关，即使 IC 停止开关，电池仍经功率电感与续流肖特基直通输出 Vbat-Vf', plausible: true },
        { text: 'Boost 芯片 EN 脚内部损坏或 PCB 上拉焊死导致 IC 仍在升压开关', plausible: true },
        { text: '下游通信引脚通过 3.3V 串口反灌到 5V 输出轨', plausible: true },
        { text: '输出滤波电容容量太大 10 分钟还没放完电', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: 'EN=0.00V 状态下用示波器测 SW 引脚波形与直流电压',
          ref: 'GND',
          mode: '上电',
          instrument: '示波器直流耦合',
          reading: 'SW 为纯直流 3.69V，完全没有开关脉冲（0Hz）；同时 EN 脚为 0.00V',
          evidence: '芯片已完全停止开关，彻底证伪“EN 损坏导致 IC 仍在升压”。',
          discriminating: true,
        },
        {
          point: '保持 EN=0V，对比测电池 VBAT、肖特基阳极（SW）与阴极（VOUT）及串入电池电流',
          ref: 'GND',
          mode: '上电',
          instrument: '万用表直流档 + 电流档',
          reading: `VBAT=3.70V，SW=3.69V，VOUT=${fmt(vLeak, 2)}V（压差恰为肖特基 Vf=0.32V），18.8mA 电流全部来自电池经电感→肖特基流向负载`,
          evidence: '精准验证 VBAT → L → D → VOUT 拓扑直通回路，同时也排除了外部倒灌（电池侧电流为流出而非流入）。',
          discriminating: true,
        },
        {
          point: '拔掉负载端 180Ω 测试电阻后测 VOUT',
          ref: 'GND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: 'VOUT 升至 3.55V',
          evidence: '轻载 Vf 更小电压更高，佐证二极管直流通路。',
          discriminating: false,
        },
        {
          point: '等待 5 分钟再看 VOUT 是否自然泄放归零',
          ref: 'GND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: '5 分钟后仍纹丝不动维持 3.38V',
          evidence: '排除输出电容泄放慢。',
          discriminating: false,
        },
      ],
      causes: [
        '所选 Boost 拓扑缺乏真关断隔离开关，关机时电池经电感与续流肖特基形成直流通路 VOUT = VBAT - Vf',
        'Boost 芯片 EN 脚内部失效，拉低后仍在工作',
        '外设串口 IO 倒灌将 5V 轨抬至 3.38V',
        '输出电解电容过大难以放完电',
      ],
      correctCause: 0,
      fixes: [
        '更换内置“True Load Disconnect（真负载关断）”的同步 Boost IC，或在输入/输出侧增加由 EN 联动控制的高边负荷开关 PMOS',
        '在 EN 引脚串联更小的 100Ω 下拉电阻强行拉低',
        '把续流肖特基换成普通硅管把漏压压低 0.4V',
        '在输出端并一颗 1kΩ 假负载加速泄放',
      ],
      correctFix: 0,
      retest: {
        condition: '改用真关断 Boost（或加高边 PMOS 开关）后，在最高电池电压 4.2V、EN=0V 状态下测 VOUT 与电池待机电流',
        question: '哪组复测读数证明真关断达标？',
        options: [
          'EN=0V 时 VOUT 在数毫秒内跌至 0.00V，电池总待机电流降至 < 5µA；EN 拉高后又正常升压输出 5.00V',
          'EN=0V 时 VOUT 降到 2.9V 且待机电流降到 10mA 即可',
          '空载时 VOUT 为 3.5V、带负载时拉到 0V 即可',
          '仅测 EN=3.3V 输出 5.00V 正常即可放行',
        ],
        correctIndex: 0,
        rationale: '电池供电休眠功耗预算在微安级，真关断必须物理切断 VBAT→VOUT 直流通路使 VOUT 彻底归零。',
      },
      formula: `非真关断 Boost 停振时电感呈直流短路，VOUT_off = VBAT - Vf(18.8mA) = 3.70 - 0.32 = ${fmt(vLeak, 2)}V，漏流 I = ${fmt(vLeak, 2)}V / 180Ω = 18.8mA。`,
      falsificationNote: 'SW=3.69V 零频率直流证伪了“EN 失效仍在开关”；电流从电池流向负载且 V_SW - V_OUT = 0.32V 精确命中常规 Boost 拓扑直通路径。',
    };
  })(),

  // F015
  (() => {
    const vRefl = 48 + 3 * 12;
    const vSpike = vRefl + 54;
    return {
      domain: 'power',
      title: '48V 隔离反激原边 100V MOSFET 满载频繁击穿，漏极尖峰 138V',
      modelFamily: '反激 Flyback 漏感能量与 RCD 钳位模型',
      branchTag: 'RCD 吸收电阻 R_snub 开路导致钳位失效',
      operatingPoint: '48V → 12V/2A 隔离反激（匝比 N=3，反射电压 V_OR=36V，稳态 V_ds_flat=84V，100V MOSFET）',
      symptom: '轻载工作正常，拉至 1.8A 以上运行几分钟原边 MOSFET 即发生漏源击穿；限流短测抓到关断瞬间漏极尖峰高达 138V。',
      safetyNote: '虽为 48V 输入，但漏极尖峰已达 138V 且为高频强干扰节点，探头须选 >=300V ×10 档且严格接原边 PGND。',
      hypotheses: [
        { text: 'RCD 吸收网络电阻 R_snub 虚焊开路（或吸收二极管开路），变压器漏感能量无法泄放，漏极电压冲破 100V 引发雪崩击穿', plausible: true },
        { text: '次级反馈环路开环导致输出过压，反射电压翻倍', plausible: true },
        { text: '原边 MOSFET 栅极驱动过慢导致导通发热烧毁', plausible: true },
        { text: '次级输出电容耐压不够导致原边漏极产生 138V 尖峰', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '1.5A 负载下用 ×10 探头抓原边 MOSFET 漏极 V_DS 波形',
          ref: '原边 PGND',
          mode: '上电',
          instrument: '示波器 ×10 短地弹簧（带宽 >=100MHz）',
          reading: `关断平台稳在 ${fmt(vRefl, 0)}V（确认次级 12V 正常、反射 36V 正常），但关断前沿叠加高达 ${fmt(vSpike, 0)}V 尖峰且高频剧烈振铃`,
          evidence: '关断平台 84V 精准吻合 48V+3×12V，证伪了“次级过压抬高反射平台”；高达 54V 的超额尖峰直指漏感能量未被钳位。',
          discriminating: true,
        },
        {
          point: '断电测 RCD 钳位电容 C_snub 与并联泄放电阻 R_snub、钳位二极管 D_snub',
          ref: '原边 48V 轨',
          mode: '断电',
          instrument: '万用表电阻/二极管档',
          reading: 'D_snub 正常、C_snub 正常，但 R_snub（标称 4.7kΩ/2W）实测开路（OL），上电测 C_snub 两端已被充到 92V 无法泄放',
          evidence: 'R_snub 开路导致 C_snub 被逐周期充到峰值电压后彻底失去钳位吸收能力。',
          discriminating: true,
        },
        {
          point: '测次级 12V 输出电压',
          ref: '次级 SGND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: '12.01V',
          evidence: '进一步排除次级反馈失控过压。',
          discriminating: false,
        },
        {
          point: '测原边栅极波形上升/下降时间',
          ref: '原边 PGND',
          mode: '上电',
          instrument: '示波器',
          reading: 'tr=28ns，tf=22ns，干脆利落',
          evidence: '排除栅极驱动过慢发热分支。',
          discriminating: false,
        },
      ],
      causes: [
        'RCD 钳位电阻 R_snub 开路使钳位电容充至高压丧失吸收功能，变压器漏感尖峰冲至 138V 击穿 100V MOSFET',
        '次级反馈失效引起过压并抬高反射电压',
        '原边栅极驱动太慢造成开关过热烧毁',
        '原边输入 48V 瞬态升到 100V',
      ],
      correctCause: 0,
      fixes: [
        '修复/更换足功率抗脉冲 R_snub（并改用 150V 耐压 MOSFET 留足 >=20% 降额裕量，重新核算漏感功率 P_lk = 0.5*L_lk*Ipk²*fsw）',
        '直接拆除整个 RCD 网络以减少功率损耗',
        '把 R_snub 增大 10 倍降低电阻温升',
        '减小原边栅阻让 MOSFET 关断更快',
      ],
      correctFix: 0,
      retest: {
        condition: '换装 150V MOSFET 并修复核算后的 RCD 后，在最高输入 56V + 满载 2.0A 及输出瞬时短路边界抓 V_DS 峰值',
        question: '哪项边界复测才证明反激开关应力安全可靠？',
        options: [
          '56V 满载与输出瞬时短路触发过流点时，V_DS 最高尖峰均 <= 120V（低于 150V 额定 80% 降额线），R_snub 温升在允许范围',
          '48V 空载时 V_DS 尖峰低于 95V 即可验收',
          '满载尖峰 135V 只要未超过 150V 绝对值就算有充足余量',
          '只测 12V 输出电压准确即可，不必重看 V_DS 尖峰',
        ],
        correctIndex: 0,
        rationale: '漏感尖峰能量与 I_pk² 成正比，必须在最高输入电压叠加最高限流点（短路冲击）下卡死 V_DS <= 80% V_DSS。',
      },
      formula: `V_ds_flat = Vin + N×Vout = 48 + 3×12 = ${fmt(vRefl, 0)}V；R_snub 开路失钳位时漏感能量 E_lk = ½L_lk·I_pk² 将尖峰顶至 ${fmt(vSpike, 0)}V > 100V 击穿管子。`,
      falsificationNote: '关断平台 84V + 次级 12.01V 证伪反馈过压；断电查出 R_snub 开路叠加 C_snub 漂至 92V，锁定 RCD 钳位失效。',
    };
  })(),

  // F016
  (() => {
    const iFNom = (12 - 1.2 - 2.5) / 1.0;
    return {
      domain: 'power',
      title: '隔离 24V→12V 反激上电空载飙至 21.5V 后原边保护锁死',
      modelFamily: '隔离电源 TL431-光耦次级闭环反馈模型',
      branchTag: '光耦 LED 串联限流电阻虚焊开路致原边失控',
      operatingPoint: '24V → 12V 隔离反激（TL431 Vref=2.50V，PC817 光耦，TL431 阴极另有独立偏置支路，R_led=1.0kΩ，原边 OVP 锁死点 21.5V）',
      symptom: '新板首次带限流上电，12V 输出瞬间冲到 21.5V 随即被原边 OVP 锁死归零，复测次级无短路。',
      hypotheses: [
        { text: '次级光耦 LED 限流电阻虚焊（或光耦贴反），TL431 虽拉低阴极但无法导通光耦，原边得不到反馈拉满占空比至 OVP', plausible: true },
        { text: 'TL431 采样下分压电阻开路导致稳压点漂高', plausible: true },
        { text: '原边电流检测电阻变大导致过流早保护', plausible: true },
        { text: '隔离变压器副边绕组匝数绕少了一半导致输出升高', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '不接 24V 主电，单独用可调电源向次级 12V 端缓慢加载 11.5V→12.5V，测 TL431 REF 与 K 脚电压',
          ref: '次级 SGND',
          mode: '上电',
          instrument: '辅助可调电源 + 万用表直流档',
          reading: '次级给 11.5V 时 V_REF=2.39V、V_K=11.4V；升至 12.5V 时 V_REF=2.60V、V_K 迅速拉低至 1.95V',
          evidence: '次级分压网络与 TL431 比较翻转完全正常，证伪了“TL431 分压错误或芯片损坏”。',
          discriminating: true,
        },
        {
          point: '查阅次级 12.5V 测试记录及独立的断电焊点检查记录',
          ref: '光耦 2 脚 / 3 脚',
          mode: '上电',
          instrument: '电压及光耦电流记录，另附断电检查报告',
          reading: `光耦 1-2 脚压降 0.00V（无电流，正常应有 ${fmt(iFNom, 1)}mA 及 1.2V 压降），独立偏置的原边接收端未响应；查 R_led 焊盘一端冷焊开路`,
          evidence: '外部静压开环测试安全复现了“TL431 已报警但光耦 LED 无电流、原边接收不到拉低信号”，精准锁定反馈开环断点。',
          discriminating: true,
        },
        {
          point: '原边电流采样电阻阻值检查',
          ref: '原边 PGND',
          mode: '断电',
          instrument: '毫欧表',
          reading: '0.22Ω 符合 BOM',
          evidence: '排除原边采样阻值变大（且采样变大会导致电压拉不上去，不会过压飙到 21.5V）。',
          discriminating: false,
        },
        {
          point: '反复直接上电 24V 看 OVP 能否自己恢复',
          ref: '次级 SGND',
          mode: '上电',
          instrument: '24V 主电源',
          reading: '每次均冲顶 21.5V 后锁死，输出 16V 电解电容已承受超额过压风险',
          evidence: '开环过压严禁盲目反复通主电，应采用“次级外灌可调电源静态测光耦导通”的隔离调试法。',
          discriminating: false,
        },
      ],
      causes: [
        '光耦 LED 串联限流电阻 R_led 虚焊开路，TL431 无法驱动光耦拉低原边 COMP，形成开环飞车直至 OVP 锁死',
        'TL431 采样下分压电阻开路造成基准偏高',
        '原边电流检测电阻虚焊引起过压',
        '隔离变压器漏感过大导致 21.5V 直流输出',
      ],
      correctCause: 0,
      fixes: [
        '重焊 R_led=1.0kΩ 并核对光耦 1 脚方向，通主电前先用次级外灌电源确认 12.1V 翻转时光耦原边导通',
        '直接提高原边 OVP 保护阈值到 30V 防止锁死',
        '把 TL431 换成 12V 稳压管强行钳位输出',
        '调小 R_led 到 10Ω 增大驱动电流',
      ],
      correctFix: 0,
      retest: {
        condition: '修复后先做次级外灌 11.8V↔12.2V 翻转验证，再上主电测空载至 2A 满载以及假负载突卸过冲',
        question: '哪套两步复测最符合隔离电源安全调试规范？',
        options: [
          '先断主电外灌次级确认 12.0V 阈值处光耦原边阻值由 >1MΩ 跃降至 <300Ω；再通主电验空载与 2A 稳压 12.0V±1%，且突卸过冲 < 13.0V',
          '修完直接全压 24V 不限流上电看 12V 亮灯即可',
          '只测次级静态翻转，不需要再上主电测满载突卸',
          '空载稳在 12.8V、满载跌到 11.2V 就算隔离反馈正常',
        ],
        correctIndex: 0,
        rationale: '隔离电源光耦闭环验证铁律：先外灌次级静态验证“门槛翻转→光耦导通”，再带限流主电做空/满载与突卸边界测试。',
      },
      formula: `次级外灌 12.5V 时正常 I_F = (Vout - V_F_opto - V_K)/R_led = (12.5 - 1.2 - 2.5)/1kΩ ≈ ${fmt(iFNom, 1)}mA；R_led 开路则 I_F=0mA，原边光敏管截止、COMP 拉顶冲向 OVP(21.5V)。`,
      falsificationNote: 'K 脚有响应不能证明 TL431 所有参数都正常。LED 无电流也可能是光耦自身开路，断电独立检查焊点不通才支持 R_led 支路故障。',
    };
  })(),

  // F017
  (() => {
    return {
      domain: 'power',
      title: '24V 防反接 PMOS 正向正常，但反接 -24V 时瞬间烧保险丝',
      modelFamily: '高端 PMOS 防反接体二极管极性模型',
      branchTag: 'PMOS 漏源 D/S 方向装反致反接时体二极管正偏导通',
      operatingPoint: '24V 输入 → 串联高边 PMOS（标称 -40V，栅极配 12V 稳压管与 100kΩ 电阻防 V_GS 过压）→ 后级主板',
      symptom: '正向接 +24V 时压降仅 25mV 一切正常；做电源反接 -24V 验收测试瞬间，输入 3A 保险丝炸断，后级电解电容发热。',
      hypotheses: [
        { text: '防反接 PMOS 的漏极 D 与源极 S 方向接反（按普通开关管画成了 S 接输入、D 接负载），导致反接 -24V 时体二极管正向导通直灌后级', plausible: true },
        { text: '栅极 12V 稳压管反接导致 PMOS 栅极始终导通', plausible: true },
        { text: 'PMOS 栅源击穿导致漏源永久短路', plausible: true },
        { text: '输入保险丝熔断速度太快，应换 10A 保险丝重测反接', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '拆换新保险丝，断电用万用表二极管档测输入侧（VIN）到后级侧（VOUT）体二极管方向',
          ref: '红表笔接后级 VOUT，黑表笔接输入 VIN',
          mode: '断电',
          instrument: '万用表二极管档',
          reading: '红接 VOUT、黑接 VIN 测得 0.54V 导通；红接 VIN、黑接 VOUT 测得 OL 开路（与防反接正确朝向完全相反！）',
          evidence: '防反接 PMOS 必须让体二极管从 VIN 指向 VOUT（即 D 接 VIN、S 接 VOUT），反接时体二极管截止且 V_GS=0V；实测朝向反了。',
          discriminating: true,
        },
        {
          point: '限流 50mA 施加 -5V 反接测试，测 PMOS V_G、V_S、V_D 与后级电压',
          ref: 'PGND',
          mode: '上电',
          instrument: '限流源（50mA）+ 万用表直流档',
          reading: '入口 -5.0V，后级 VOUT 立刻被拉负至 -4.42V，限流 50mA 全额流经体二极管进入主板，此时栅极与源极压差为 0V 沟道未导通',
          evidence: '沟道虽关断，体二极管却正向导通将负压直灌后级，彻底证伪“稳压管引起沟道误开通”与“管子击穿”。',
          discriminating: true,
        },
        {
          point: '正向施加 +24V 测 PMOS 两端压降',
          ref: '输入 VIN',
          mode: '上电',
          instrument: '万用表毫伏档',
          reading: '25mV（正向沟道双向可导通，压降同样很低）',
          evidence: '这就是防反接 PMOS 装反最致命的隐蔽性：正向测试完全正常，不查体二极管方向直到反接才会炸板！',
          discriminating: false,
        },
        {
          point: '核对原理图栅极 12V 稳压管极性',
          ref: 'PMOS S 脚',
          mode: '断电',
          instrument: '万用表二极管档',
          reading: '阴极接 S、阳极接 G，稳压管极性正确',
          evidence: '排除稳压管接反分支。',
          discriminating: false,
        },
      ],
      causes: [
        '高边防反接 PMOS 的 D/S 方向接反（S 接输入、D 接负载），反接时体二极管正向导通直接把 -24V 灌入后级',
        '栅极 12V 保护稳压管装反导致反接误开通',
        'PMOS 本身漏源短路失效',
        '保险丝额定电流选型过小',
      ],
      correctCause: 0,
      fixes: [
        '翻转 PMOS 使 D 接输入 VIN、S 接后级 VOUT（体二极管正向由 VIN 指向 VOUT），并保留 S-G 间 12V 稳压管钳位与 G-GND 泄放电阻',
        '在后级并联更大功率的防反接 TVS 硬抗 -24V 直到烧断保险',
        '把 3A 保险丝换成 10A 保险丝重测反接',
        '拆掉栅极 12V 稳压管使栅极直接接地',
      ],
      correctFix: 0,
      retest: {
        condition: '翻转 D/S 后，分别做 +28V 满载与 -28V 反接（先限流 0.1A 再全压）双边界复测',
        question: '哪组复测读数证明高边 PMOS 防反接电路安全合格？',
        options: [
          '断电二极管档红 VIN→黑 VOUT 导通 0.54V、反向 OL；+28V 满载 V_GS 钳位在 -12V 且压降 < 50mV；-28V 反接时 VOUT=0.00V 且反灌电流 < 0.3mA（仅经栅极电阻）',
          '正向 +24V 压降 25mV 即可直接出货，无需重做反接测试',
          '反接 -24V 时后级电压为 -0.6V 但保险丝没断即可',
          '反接 -24V 时 VOUT=0V，但正向 +28V 时 V_GS 达到 -28V 只要没立刻坏就行',
        ],
        correctIndex: 0,
        rationale: '高边防反接 PMOS 既要验反接截止（VOUT=0V、仅微安/百微安级电阻电流），也要验高压正向时 V_GS 被稳压管安全钳在 -12V 内不击穿栅氧。',
      },
      formula: '正确防反接：D 接 VIN、S 接 VOUT → 正接时体二极管先导通使 V_S≈VIN-0.6V，V_GS 被钳位在 -12V 沟道进入欧姆区；反接时体二极管反偏截止且 V_GS=0V 完全阻断。',
      falsificationNote: '正向 25mV 极具迷惑性，但断电二极管档测出 VOUT→VIN 导通叠加 -5V 限流下 V_GS=0V 却反灌 -4.42V，唯一锁定 PMOS D/S 反装。',
    };
  })(),

  // F018
  (() => {
    const ePulse = 0.5 * 1000e-6 * 24 * 24;
    const iCh = (1000e-6 * 24) / 0.08;
    const pAvg = 12 * iCh;
    return {
      domain: 'power',
      title: '24V 热插拔板缓启动 30A NMOS 插拔 3 次即漏源短路烧毁',
      modelFamily: '热插拔 MOSFET 线性区能量与 SOA 热边界模型',
      branchTag: '缓启动时间拖长至 80ms 使 MOSFET 线性区超出本例降额后的脉冲 SOA',
      operatingPoint: '24V 背板热插拔 → N-MOS（30A/40V 低 Rds_on 沟槽管，设 80ms 缓启动斜坡）→ 1000µF 母线电容',
      symptom: '板卡稳态电流仅 2.0A（远低于 30A 额定），但为了压低浪涌把缓启动时间设成了 80ms，结果热插拔测试仅 3 次 MOSFET 即热击穿短路。',
      hypotheses: [
        { text: '现代低 Rds_on 沟槽 MOSFET 线性区 Spirito 热不稳定性强，80ms 充电期间同时承受高 V_DS 与电流，跌出安全工作区 SOA 致热点击穿', plausible: true },
        { text: '1000µF 电容浪涌电流超过 30A 脉冲额定电流', plausible: true },
        { text: '热插拔背板 24V 存在 80V 感性反冲过压击穿 40V MOSFET', plausible: true },
        { text: '稳态 2A 远小于 30A，只能是焊盘锡量不够引起机械开裂', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '单次上电同屏捕捉 V_DS、V_OUT 与充电电流 I_D（计算瞬时功耗 V_DS×I_D）',
          ref: '背板 PGND / 电流探头',
          mode: '上电',
          instrument: '示波器三通道（V_IN, V_OUT, I_D）',
          reading: `80ms 斜坡期间峰值电流仅 ${fmt(iCh, 2)}A（远低于 30A），入口 VIN 无 >26V 过冲，但 V_DS=18V→6V 阶段持续约 40ms 承受平均 ${fmt(pAvg, 1)}W（总焦耳热 ${fmt(ePulse, 2)}J）`,
          evidence: '峰值电流远低于 30A 且无过压，排除了过流脉冲与背板过压；高 V_DS 长时间停留直指线性区 SOA 热失控。',
          discriminating: true,
        },
        {
          point: '查阅该沟槽 MOSFET 手册 FBSOA 曲线（按 80ms、V_DS=15V、Tc=55°C 降额比对）',
          ref: '器件 Datasheet SOA 曲线',
          mode: '断电',
          instrument: 'Datasheet 热边界核算法',
          reading: '该 30A 沟槽管在 V_DS=15V、100ms 脉冲线上的 SOA 电流上限仅 0.22A，而实测 0.30A 已越界 36%（发生局部热点电流集中）',
          evidence: '低 Rds_on 沟槽管在高 V_DS 长脉冲下因负 Vgs(th) 温度系数出现局部热斑集中（Spirito 效应），即使稳态 30A 也会在 0.3A 线性区烧管。',
          discriminating: true,
        },
        {
          point: '测稳态导通时的 V_DS 压降与管壳温度',
          ref: 'MOSFET S 脚',
          mode: '上电',
          instrument: '万用表毫伏档 + 热像仪',
          reading: '稳态 2.0A 时 V_DS=12mV（功耗 24mW），温度 27°C',
          evidence: '稳态表现极其优异，正说明失效只发生在 80ms 线性斜坡充电阶段。',
          discriminating: false,
        },
        {
          point: '背板拔插时测入口 TVS 处电压峰值',
          ref: 'PGND',
          mode: '上电',
          instrument: '示波器峰值检测',
          reading: '最大 26.2V（< 40V）',
          evidence: '进一步证伪过压击穿。',
          discriminating: false,
        },
      ],
      causes: [
        '80ms 过长缓启动使低 Rds_on 沟槽 MOSFET 长时间滞留高 V_DS 线性区，突破 100ms FBSOA 边界触发局部热点热击穿',
        '1000µF 充电峰值电流超过 30A 额定值',
        '背板插拔感性尖峰超过 40V 耐压击穿',
        '稳态 2A 电流导通损耗过大烧毁',
      ],
      correctCause: 0,
      fixes: [
        '换用明确标注宽线性 SOA（热插拔专用/平面型）的 MOSFET，并将充电时间与电流按手册 SOA 曲线（带高温降额）优化到安全包络内，配合热插拔控制器功率限制（PLIM）',
        '把缓启动时间再拉长 4 倍到 320ms 让电流更小',
        '换成 Rds_on 更低（1mΩ）的普通开关沟槽管',
        '把 1000µF 输出电容全部换成耐压 100V 的同容量电容',
      ],
      correctFix: 0,
      retest: {
        condition: '换装宽 SOA 专用管并调整斜坡后，在 60°C 环境温度下连续热插拔 50 次（含带载短路保护动作）核验最大 V_DS×I_D 轨迹',
        question: '哪项工程核验才能保证热插拔 MOSFET 批量不炸管？',
        options: [
          '将实测全过程 (V_DS, I_D, t_pulse) 逐点映射到 60°C 降额后的 FBSOA 曲线内且留 >= 30% 裕量，连续 50 次热插拔及输出短路限流保护零失效',
          '只要桌面常温插拔 5 次没烧即可量产',
          '只要稳态 2A 导通压降低于 20mV 就说明管子选型很保守',
          '只要总充电能量小于 1J 就不用看脉冲宽度和 SOA 曲线',
        ],
        correctIndex: 0,
        rationale: '对电容恒流充电时 MOSFET 耗散能量固定等于 ½CV²（与充电时长无关），时间越长反而越逼近易发 Spirito 热斑的直流 SOA 区域，必须按降额 SOA 曲线逐点包络验收。',
      },
      formula: `恒流充电耗散能量恒等于 E = ½C·Vin² = 0.5×1000µF×24² = ${fmt(ePulse, 2)}J；t=80ms 时 I_ch = C·V/t = ${fmt(iCh, 2)}A，平均功率 ${fmt(pAvg, 1)}W，跌出沟槽管 100ms 线性 SOA。`,
      falsificationNote: '峰值电流仅 0.30A、入口峰值 26.2V、稳态仅 24mW，全面证伪过流/过压/稳态过热；实测 80ms 线性功耗叠加 FBSOA 降额核对唯一锁定 SOA 击穿。',
    };
  })(),

  // F019
  (() => {
    const vNom = 5.0 * 0.01;
    const vErr = 3.2 * (0.01 + 0.006);
    return {
      domain: 'power',
      title: '5V/5A Buck 仅拉到 3.2A 即提前误触发 5A 过流保护',
      modelFamily: '分流电阻 4 线开尔文采样寄生铜阻模型',
      branchTag: '采样走线接在功率铜皮外侧引入 6mΩ 寄生串联铜阻',
      operatingPoint: '12V → 5.0V/5A 同步 Buck（R_shunt=10mΩ 1%，OCP 门限 V_cs=50mV 对应 5.0A）',
      symptom: '板卡空载和 2A 均正常，但负载一拉到 3.2A 即触发 5A 过流限幅保护，拆下采样电阻复测本身阻值精准为 10.0mΩ。',
      hypotheses: [
        { text: 'CS+/CS- 差分检测线未做 4 线开尔文连接，接入了大电流功率铜皮引入约 6mΩ 寄生铜阻，使 3.2A 就产生 51.2mV 误报 5A', plausible: true },
        { text: 'Buck 芯片内部 OCP 阈值偏差了 40%', plausible: true },
        { text: '10mΩ 分流电阻焊锡接触不良致阻值漂大到 16mΩ', plausible: true },
        { text: '5V 输出线太细导致芯片提前过流保护', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '3.0A 负载下分别用毫伏表测“分流电阻本体两端焊脚”与“IC CS+/CS- 引脚两端”电压',
          ref: '差分两端直接测量',
          mode: '上电',
          instrument: '高精度四位半万用表毫伏档',
          reading: '电阻本体两端精准为 30.1mV（对应 10.03mΩ）；但 IC 引脚 CS+/CS- 间竟测得 48.0mV（虚高 +17.9mV！）',
          evidence: '电阻本体压降准确，证伪了“电阻虚焊/偏大”与“IC 阈值错”；多余的 17.9mV 正是大电流流过铜皮压降混入了采样回路。',
          discriminating: true,
        },
        {
          point: '查 PCB 版图并断电测电阻内侧焊盘到 CS 引脚间路径分布',
          ref: '分流电阻焊盘',
          mode: '断电',
          instrument: 'PCB 视图 + 毫欧表',
          reading: 'CS- 走线接在离电阻 18mm 远的功率地过孔之后，中间 1oz 功率铜皮与过孔承载 3A 电流等效压降 6.0mΩ',
          evidence: '证实采样地未独立开尔文引出，把大电流功率铜阻串联进了检测电压。',
          discriminating: true,
        },
        {
          point: '拆下采样电阻测本体阻值',
          ref: '电阻两端',
          mode: '断电',
          instrument: '四线毫欧表',
          reading: '10.01mΩ',
          evidence: '排除元件来料偏差，但若不对比本体与 IC 引脚电压差，易误以为是芯片不良。',
          discriminating: false,
        },
        {
          point: '测 3.0A 时 5V 输出端直流电压',
          ref: 'PGND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: '4.99V',
          evidence: '仅说明触发保护前稳压正常，不能区分误保原因。',
          discriminating: false,
        },
      ],
      causes: [
        '电流检测未采用 4 线开尔文走线，大电流功率铜皮 6mΩ 寄生阻值叠加进 CS 回路，使 3.2A 即触及 50mV 过流门限',
        'Buck 芯片内部电流比较器阈值漂移 40%',
        '分流电阻本体虚焊使阻值变成 16mΩ',
        '输出负载线阻过大导致提前限流',
      ],
      correctCause: 0,
      fixes: [
        '修改 PCB 布局，从分流电阻焊盘内侧对称独立引出紧耦合差分 CS+/CS- 开尔文走线直达 IC，绝不与功率电流共享铜皮与过孔',
        '把 10mΩ 采样电阻盲目换成 6mΩ 凑出 5A 限流点',
        '直接短接 CS+ 与 CS- 屏蔽过流保护',
        '将 1oz 铜皮上刷厚锡寄望于完全消除铜皮温漂误差',
      ],
      correctFix: 0,
      retest: {
        condition: '改版开尔文走线后，在 25°C 与 75°C 高温下分别测 3A、5A 时 CS+/CS- 压降及实际限流保护点',
        question: '为什么“改小采样电阻为 6mΩ 凑数”不能替代真正开尔文走线，且复测必须覆盖 75°C？',
        options: [
          '铜皮温度系数高达 +3900ppm/°C，高温下寄生铜阻暴涨仍会让限流点严重漂移；真正开尔文走线后 25°C 与 75°C 下 CS 引脚压降均精准等于 10mΩ×I（误差 <2%），实测限流稳在 5.0A±5%',
          '常温 25°C 下实测 5.0A 保护就行，铜阻温漂可以忽略',
          '只要刷厚焊锡让常温压降对上 50mV 就能批量稳定',
          '只需要复测电阻本体两端 50mV，无需再测 IC 引脚端',
        ],
        correctIndex: 0,
        rationale: '铜阻温漂是锰铜合金采样电阻的百倍以上，不改开尔文走线只改阻值凑数会在高温下彻底失效。',
      },
      formula: `设计 V_ocp = 5.0A × 10mΩ = ${fmt(vNom * 1000, 0)}mV；混入 6mΩ 功率铜阻后 3.2A 即得 V_cs = 3.2 × (10+6)mΩ = ${fmt(vErr * 1000, 1)}mV > 50mV 触发保护。`,
      falsificationNote: '3.0A 下电阻本体 30.1mV 而 IC 引脚 48.0mV 的 17.9mV 压差，一次性证伪了电阻偏大与芯片阈值漂移，铁证锁定非开尔文共享铜阻。',
    };
  })(),

  // F020
  (() => {
    const iBack = (12.0 - 11.4) / 0.33;
    return {
      domain: 'power',
      title: '12V 主电与 11.4V 备用锂电并机，主电向电池反向灌入 1.8A 发热',
      modelFamily: '双电源 OR-ing MOSFET 沟道双向导通反灌模型',
      branchTag: '单颗导通 PMOS 缺乏反压比较关断允许双向电流倒灌',
      operatingPoint: '12.0V 主适配器 + 11.4V 3S 备用锂电（经单颗常通低 Rds_on PMOS 并入共享母线，电池内阻+沟道共 0.33Ω）',
      symptom: '为了降低二极管压降把双电源合路肖特基改成了各自一颗导通 MOSFET；接入 12.0V 主电后，备用 11.4V 电池反而持续被反向灌入 1.8A 充电电流且发烫报警。',
      hypotheses: [
        { text: 'MOSFET 沟道一旦导通即呈双向阻性通道，当主电 12.0V 高于电池 11.4V 时，若未通过理想二极管控制器检测反压立即关断电池支路 MOSFET（且需背对背阻断体二极管），主电必然倒灌电池', plausible: true },
        { text: '备用电池自身电芯内部短路吸流 1.8A', plausible: true },
        { text: '主电源 12.0V 适配器故障升压到 18V 击穿了电池保护板', plausible: true },
        { text: 'MOSFET 标称电流太大所以允许反向漏电', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '主电接入状态下测电池支路电流方向与 PMOS 栅源压差 V_GS',
          ref: '电池正极 / 串接毫欧采样',
          mode: '上电',
          instrument: '电流探头 + 万用表直流档',
          reading: `母线 11.98V、电池端 11.40V，电流探头测得 ${fmt(iBack, 2)}A 从母线倒流入电池；同时电池支路 PMOS 的 V_GS = -11.4V（完全处于导通态）`,
          evidence: '电流从母线倒灌入电池且 PMOS 仍处于深导通态，证明缺少反压检测关断机制。',
          discriminating: true,
        },
        {
          point: '临时断开电池支路 PMOS 栅极使 V_GS=0V，再测电池反灌电流与方向',
          ref: '母线与电池之间',
          mode: '上电',
          instrument: '万用表电压/电流档',
          reading: '关断沟道后（确认体二极管朝向由电池指向母线）倒灌电流立刻跌至 0.00mA，且断开主电后电池自耗电正常 < 20µA',
          evidence: '关断沟道即刻归零，证伪了电池内短与主电过压击穿，锁定缺乏理想二极管反压关断控制。',
          discriminating: true,
        },
        {
          point: '测主适配器空载与带载电压',
          ref: 'GND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: '12.01V 正常',
          evidence: '排除主电源过压击穿。',
          discriminating: false,
        },
        {
          point: '拔掉主电只看电池单路供电是否正常',
          ref: 'GND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: '单电池供电 11.38V 正常',
          evidence: '仅验证电池能放电，无法暴露双路并机反灌问题。',
          discriminating: false,
        },
      ],
      causes: [
        '常通 MOSFET 沟道是双向阻性通路，缺乏理想二极管反向电压比较与快速关断电路，导致 12.0V 主电以 1.8A 倒灌 11.4V 电池',
        '备用电池内部微短路吸收大电流',
        '主电源 12V 过压击穿电池保护管',
        'MOSFET 导通电阻选型太小',
      ],
      correctCause: 0,
      fixes: [
        '改用专用理想二极管控制器（如 LM74700/LTC4412 方案，体二极管指向母线，V_OUT > V_IN + 10mV 即纳秒级关断栅极），确保零倒灌且无缝切电',
        '把 MOSFET 换成 Rds_on 更大的型号限制倒灌电流',
        '直接在电池支路串联一颗 5Ω 水泥电阻限流',
        '拔掉备用电池改用单路供电放弃冗余设计',
      ],
      correctFix: 0,
      retest: {
        condition: '改用理想二极管控制器后，做“12.0V 主电接入反灌测试”与“12.0V 主电瞬间拔出热切换母线跌落测试”',
        question: '哪组双边界复测结果证明 OR-ing 冗余切换合格？',
        options: [
          '主电接入时电池反向电流 < 50µA（即使电池放至 9.5V 仍零倒灌）；主电瞬间拔断时母线在 < 20µs 内切至电池供电且无复位跌落',
          '主电接入时倒灌电流降到 0.2A 以内电池微温即可',
          '只需测试主电接入时不倒灌，无需验证主电突然断电时的切换速度',
          '用普通硅二极管替代不管满载 1.5W 发热即可',
        ],
        correctIndex: 0,
        rationale: '电源 OR-ing 必须同时满足静态零反向倒灌（保护电池不违规充电）和主电骤断瞬态无缝接管（防止后级掉电复位）。',
      },
      formula: `导通沟道双向对称：I_back = (V_main - V_bat) / (R_ds_on + R_bat_path) = (12.0 - 11.4) / 0.33 ≈ ${fmt(iBack, 2)}A，失控反灌可能引发锂电热失控。`,
      falsificationNote: '主电 12.01V 正常证伪过压；仅关断电池 PMOS 栅极倒灌立即归零，铁证锁定“导通 MOSFET 双向导电且缺理想二极管反压关断”。',
    };
  })(),
];

// ============================================================================
// 2. MOS驱动 MOS Drive (10 题: F021 - F030)
// ============================================================================

const MOS_CASES: RawCase[] = [
  // F021
  (() => {
    const iCoil = (24 - 6.4) / 12.1;
    const rEff = 6.4 / iCoil;
    const vLoad = 24 - iCoil * rEff;
    const pMos = iCoil * iCoil * rEff;
    return {
      domain: 'mos',
      title: '3.3V GPIO 直驱普通 NMOS 控 24V/2A 电磁阀，管子 10 秒烫手且阀无力',
      modelFamily: 'NMOS 栅压-导通区（欧姆区 vs 饱和放大区）功耗模型',
      branchTag: '3.3V 欠驱非逻辑电平 NMOS 致 Rds(on) 暴增',
      operatingPoint: '24V/2A 电磁阀低边开关，3.3V MCU 直驱标称 Vgs(th)=2.8V(最大 4.0V)、Rds(on) 标称在 V_GS=10V 测得的普通 NMOS',
      symptom: 'MCU 输出 3.3V 高电平时，24V 电磁阀吸合无力（阀两端仅 17.6V），SOT-23/DPAK NMOS 10 秒内飙至 115°C 烫手，关断时正常。',
      hypotheses: [
        { text: '3.3V 仅略高于 2.8V 阈值，根本无法把该普通 NMOS 推入低阻欧姆区，管子工作在饱和/恒流放大区压降高达 6.4V', plausible: true },
        { text: '24V 电磁阀线圈局部匝间短路拉了 8A 过流', plausible: true },
        { text: '栅极串联 10kΩ 下拉电阻分压过重把 V_GS 拉低了', plausible: true },
        { text: '续流二极管反向接在 24V 上导致电磁阀没力', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '导通态实测 NMOS 栅源电压 V_GS、漏源电压 V_DS 与回路电流 I_D',
          ref: 'MOSFET S 脚（GND）',
          mode: '上电',
          instrument: '万用表直流档 + 电流钳/串测',
          reading: `V_GS = 3.26V，I_D = 1.45A（低于额定），但 V_DS 高达 ${fmt(iCoil * rEff, 1)}V（有效 R_DS ≈ ${fmt(rEff, 1)}Ω，电磁阀实得仅 ${fmt(vLoad, 1)}V）`,
          evidence: '17.6V / 12.1Ω 与 1.45A 相符，V_GS=3.26V 排除下拉拉偏；V_DS=6.4V 说明管子被卡在高阻放大区而非进入欧姆区。',
          discriminating: true,
        },
        {
          point: '断开 MCU，向栅极改加 10V 独立驱动电压复测 V_DS',
          ref: 'MOSFET S 脚（GND）',
          mode: '上电',
          instrument: '辅助电源 + 万用表毫伏档',
          reading: 'V_GS=10V 时 V_DS 立刻从 6.4V 跌至 0.048V（Rds_on=24mΩ），电磁阀 23.95V 干脆吸合，MOSFET 室温无热',
          evidence: '抬高 V_GS 后立刻进入低阻欧姆区，铁证确认 3.3V 欠驱非逻辑电平管。',
          discriminating: true,
        },
        {
          point: '断电测电磁阀线圈直流电阻',
          ref: '线圈两端',
          mode: '断电',
          instrument: '万用表电阻档',
          reading: '12.1Ω（对应 24V/2A 标称）',
          evidence: '排除电磁阀线圈短路。',
          discriminating: false,
        },
        {
          point: '仅凭手册首页“Vgs(th)=2.8V < 3.3V”做纸面判断',
          ref: 'Datasheet 摘要页',
          mode: '断电',
          instrument: '文档核对',
          reading: '误区：Vgs(th) 仅对应 250µA 微导通门槛，不是大电流进入欧姆区的导通电压',
          evidence: '必须查手册 Rds(on) 规格表对应的测试条件（V_GS=2.5V/4.5V 还是 10V）及输出特性曲线。',
          discriminating: false,
        },
      ],
      causes: [
        '3.3V GPIO 直驱非逻辑电平 NMOS，管子未能进入低阻欧姆区而停留在高功耗放大区，V_DS=6.4V 耗散约 9.3W',
        '电磁阀线圈匝间短路引发过流发热',
        '栅极下拉电阻过小把 3.3V 栅压拉低',
        '续流二极管装反吸走能量',
      ],
      correctCause: 0,
      fixes: [
        '更换手册明确给出 V_GS=2.5V/3.0V 下极低 Rds(on) 的逻辑电平 NMOS，或增加 10V~12V 栅极驱动器将普通 NMOS 彻底推入欧姆区',
        '给原 NMOS 加装更大散热片让它继续在 V_DS=6.4V 下工作',
        '将 24V 电源升高到 30V 弥补阀两端压降',
        '把栅极下拉电阻拆掉以提高 0.05V 栅压',
      ],
      correctFix: 0,
      retest: {
        condition: '换装逻辑电平 NMOS（或加 12V 驱动）后，在低温 -20°C（Vgs(th) 最高最难完全开通点）+ 3.0V 低电源下限测满载 V_DS',
        question: '为何必须以低温 -20°C + 3.0V 下限复测逻辑电平 NMOS？',
        options: [
          'NMOS 阈值 Vgs(th) 具负温度系数，低温下阈值升高最易欠驱；-20°C 且 V_GS=3.0V 时实测 V_DS < 0.1V（稳居欧姆区）且温升 < 15°C 才算合格',
          '常温 25°C 下 V_GS=3.3V 电磁阀能响一声即可',
          '高温 85°C 下 V_DS 更小所以只测高温就行',
          '只要管壳温度不超过 110°C、V_DS 维持 2V 即可接受',
        ],
        correctIndex: 0,
        rationale: '开关应用必须保证在最差低温和最低驱动电压下 MOSFET 仍牢牢工作在低阻欧姆区。',
      },
      formula: `欠驱时等效 R_DS≈${fmt(rEff, 1)}Ω，I = 17.6/12.1 ≈ 1.45A，V_DS = 6.4V，P_loss = I²×R_DS = ${fmt(pMos, 1)}W，负载仅得 ${fmt(vLoad, 1)}V；进入欧姆区（Rds_on=24mΩ）后功耗仅 0.096W。`,
      falsificationNote: '线圈 12.1Ω、电流 1.45A 证伪短路；外加 10V 栅压使 V_DS 由 6.4V 骤降至 48mV，直接锁定 3.3V 欠驱脱离欧姆区。',
    };
  })(),

  // F022
  (() => {
    const vgsHigh = 3.3 - 12.0;
    return {
      domain: 'mos',
      title: '3.3V MCU 直控 12V 高边 PMOS，拉高 3.3V 后负载依然关不断',
      modelFamily: '高边 PMOS 栅源电位参考与电平移位模型',
      branchTag: '缺前级 NPN/NMOS 电平转换致 V_GS 始终为负无法关断',
      operatingPoint: '12V 高边 PMOS 开关（S 接 12V，Vgs(th)=-1.8V），3.3V MCU GPIO 直接连到 PMOS 栅极 G',
      symptom: 'MCU 输出 0V 时 12V 负载正常得电；MCU 输出 3.3V 请求关闭负载时，12V 负载丝毫不关断，同时 MCU 芯片发热且 3.3V 轨被轻微抬高。',
      hypotheses: [
        { text: '高边 PMOS 的源极在 12V，MCU 输出 3.3V 时 V_GS = 3.3 - 12 = -8.7V 依然深导通（且若加上拉到 12V 还会通过 IO 钳位二极管反灌烧 MCU）', plausible: true },
        { text: 'PMOS 漏源极烧毁粘连成死短路', plausible: true },
        { text: 'MCU 软件没有把该 GPIO 真正写高', plausible: true },
        { text: 'PMOS 导通电阻太小导致惯性关不断', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: 'MCU 请求关断态，分别测 GPIO 引脚电压、PMOS S 脚与 D 脚电压',
          ref: 'GND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: `V_S = 12.00V，V_G（GPIO）= 3.32V（换算 V_GS = ${fmt(vgsHigh, 2)}V），V_D = 11.98V`,
          evidence: 'GPIO 确实输出了 3.32V 高电平（排除软件未写高），但对 12V 源极而言 V_GS=-8.7V 依然把 PMOS 推在深导通欧姆区。',
          discriminating: true,
        },
        {
          point: '断开 MCU 走线，将 PMOS 栅极经 10kΩ 上拉到 12V（使 V_GS=0V）复测 V_D',
          ref: 'GND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: 'V_G 升至 12.00V（V_GS=0.00V）后，V_D 瞬间归零 0.00V，负载干脆关断',
          evidence: 'PMOS 完好无漏源短路，证实只需把 G 拉到 12V 即可彻底关断。',
          discriminating: true,
        },
        {
          point: '测 3.3V MCU 供电轨电压（当存在 12V 上拉电阻时）',
          ref: 'GND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: '3.3V 轨有被反灌电流抬升风险（GPIO 内部钳位至 VDD+0.3V）',
          evidence: '严禁直接把 12V 上拉电阻接到非 12V 耐压的 MCU 引脚上，会经 ESD 二极管倒灌烧芯片。',
          discriminating: false,
        },
        {
          point: '单看逻辑分析仪抓取的 GPIO 电平跳变',
          ref: 'GND',
          mode: '上电',
          instrument: '逻辑分析仪',
          reading: '看到 0 → 1 正常跳变',
          evidence: '逻辑分析仪只看对地 0/3.3V 逻辑，掩盖了高边 PMOS 需要相对 12V 源极的电压差。',
          discriminating: false,
        },
      ],
      causes: [
        '高边 PMOS 源极在 12V，3.3V MCU 直控时 V_GS 仍为 -8.7V 处于欧姆区导通，必须经前级低边小 NMOS/NPN 做电平转换并配合 12V 上拉关断',
        'PMOS 漏源击穿粘连短路',
        'MCU 固件逻辑反相未输出高电平',
        '负载电容过大放不完电',
      ],
      correctCause: 0,
      fixes: [
        '增加前级小信号 NMOS（如 2N7002）或 NPN 做反相电平移位，PMOS S-G 间加 10kΩ 上拉电阻确保关断时 V_GS=0V（若母线 >18V 还须分压限制 V_GS）',
        '直接把 12V 上拉电阻接到 MCU GPIO 引脚强拉 12V',
        '在 MCU 引脚和 PMOS 栅极间串一颗 100kΩ 电阻',
        '在软件里把 GPIO 改成开漏模式继续直连 12V 栅极',
      ],
      correctFix: 0,
      retest: {
        condition: '增加前级小 NMOS 电平移位后，在 12V~16V 输入、MCU 复位/高阻/0V/3.3V 四种状态复测 PMOS V_GS 与 V_D',
        question: '以下哪项复测结果证明高边控制且无反灌风险？',
        options: [
          'MCU 复位（高阻）或输出 0V 时小 NMOS 截止、PMOS V_GS=0V、负载 0.00V；MCU 输出 3.3V 时 PMOS V_GS=-12V 进入欧姆区、负载 11.98V；全程 MCU 引脚最高 <=3.3V 零反灌',
          '只需验证 MCU 输出 0V 和 3.3V 时负载能亮灭即可，不用管复位态',
          'MCU 引脚耐受 5V 即可，偶尔冲到 6V 没关系',
          '只要负载关断时电压降到 3V 以下即可',
        ],
        correctIndex: 0,
        rationale: '小 NMOS 电平转换同时要配前级栅极下拉电阻确保 MCU 上电复位高阻时负载默认安全关断。',
      },
      formula: `PMOS 导通判据看相对源极压差 V_GS = V_G - V_S；直连 3.3V 时 V_GS = 3.3 - 12.0 = ${fmt(vgsHigh, 1)}V << Vgs(th)(-1.8V)，故始终深导通。`,
      falsificationNote: 'V_G=3.32V 证伪固件未翻转；拉 G 至 12V 负载归零证伪 PMOS 击穿；锁定缺失电平转换。',
      hwSwBoundary: '硬件拓扑缺陷（电平参考不匹配），靠修改 MCU GPIO 推挽/开漏配置或软件极性无法解决。',
    };
  })(),

  // F023
  (() => {
    return {
      domain: 'mos',
      title: 'MCU 上电复位瞬间，低边电机 NMOS 误导通 80ms 致执行器猛抖',
      modelFamily: 'MOSFET 浮空栅极寄生电容电荷耦合模型',
      branchTag: '缺失栅源下拉电阻 R_gs，高阻复位态杂散电荷误触发',
      operatingPoint: '24V 直流执行器低边逻辑电平 NMOS（Vgs(th)=1.2V，C_iss=650pF），MCU 上电复位 80ms 期间 GPIO 为高阻输入态',
      symptom: '系统正常运行控制完全精准，但每次上电或按硬件复位键瞬间，执行器都会猛然动作一下持续约 80ms 后才停下，存在安全夹手隐患。',
      hypotheses: [
        { text: 'NMOS 栅极缺少 10kΩ~47kΩ 对地下拉电阻 R_gs，MCU 复位高阻态时经漏电或上电 dV/dt 经 C_gd 耦合把浮空栅极充至 >1.2V 误开通', plausible: true },
        { text: 'MCU 启动代码里误把该引脚初始化成了高电平', plausible: true },
        { text: '执行器电源 24V 上升太快直接击穿 NMOS', plausible: true },
        { text: '功率地线太粗导致执行器自动动作', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '按住 MCU 硬件复位键不放（强制锁在复位态，不跑任何代码），上电捕捉 NMOS V_GS 与 V_D',
          ref: 'PGND',
          mode: '上电',
          instrument: '示波器双通道单次触发',
          reading: '未执行一行固件代码时，24V 上电瞬间经 C_gd 耦合把浮空 V_GS 顶至 2.4V 并维持缓慢放电，V_D 被拉低使执行器持续误动作',
          evidence: '按住复位键仍复现，100% 排除固件初始化错误（清晰划定软硬件边界！），锁定浮空栅极无确定泄放态。',
          discriminating: true,
        },
        {
          point: '断电测 NMOS G 脚对 GND 直流电阻',
          ref: 'PGND',
          mode: '断电',
          instrument: '万用表电阻档',
          reading: '> 10MΩ（原理图与板卡上均未设计栅源下拉电阻 R_gs）',
          evidence: '确认栅极缺乏直流确定下拉路径，在驱动源高阻期间呈天线悬浮状态。',
          discriminating: true,
        },
        {
          point: 'MCU 启动完成后测正常输出低电平时 V_GS',
          ref: 'PGND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: '0.01V（运行期正常）',
          evidence: '解释了为何只在复位 80ms 内抖动，因为固件接管后主动拉低了 GPIO。',
          discriminating: false,
        },
        {
          point: '检查固件 main() 函数里 GPIO 初始化顺序',
          ref: '代码审阅',
          mode: '断电',
          instrument: 'IDE 代码检查',
          reading: '代码先写输出寄存器 0 再切推挽输出，逻辑无误',
          evidence: '与按住复位键实验一致，确认硬件缺下拉电阻。',
          discriminating: false,
        },
      ],
      causes: [
        'NMOS 栅极缺失对地下拉电阻 R_gs，MCU 复位高阻期 24V 上电经 C_gd/杂散漏电把栅极抬至 2.4V 造成误导通',
        '固件 GPIO 初始化先置高再清零导致 80ms 误脉冲',
        '24V 电源瞬态过压击穿 NMOS 漏源',
        '续流二极管漏电引起执行器转动',
      ],
      correctCause: 0,
      fixes: [
        '在 NMOS 栅源之间就近补加 10kΩ 下拉电阻 R_gs（放在串联栅阻 R_g 靠 MCU 侧，避免与 R_g 形成明显分压），确保驱动高阻时 V_GS 牢牢钳在 0V',
        '只修改固件加快启动速度到 10ms 缩短抖动时间',
        '在栅极对地并联一颗 10µF 大电解电容延时',
        '把 Vgs(th) 更低的 0.8V NMOS 换上去',
      ],
      correctFix: 0,
      retest: {
        condition: '补加 10kΩ 下拉后，按住复位键快速反复上下电 24V 及做热风吹 70°C 复测 V_GS',
        question: '哪项边界测试可证明上电复位期绝对安全无误动作？',
        options: [
          '按住复位键高速上电 24V（dV/dt 最大）及 70°C 下，V_GS 峰值始终 < 0.25V（远低于 1.2V 阈值），执行器零抖动；正常启动后驱动高电平仍达 3.28V',
          '正常启动时不按复位键观察执行器不动就算通过',
          '只测室温慢速调压上电不动即可',
          '把 R_gs 选成 100Ω 导致高电平分压掉到 2.1V 也无所谓',
        ],
        correctIndex: 0,
        rationale: '下拉电阻既要能可靠泄放上电 dV/dt 经 C_gd 耦合的位移电流，又不能过小造成与串联栅阻分压拉低正常驱动高电平。',
      },
      formula: '上电瞬间经寄生电容分压 V_G_couple ≈ V_bus × C_gd / (C_gs + C_gd)（无下拉时可轻易突破 1.2V）；加 10kΩ 下拉后泄放时间常数 τ ≈ 10k×650pF = 6.5µs 迅速压回 0V。',
      falsificationNote: '按住硬件复位键不跑代码依然误动作，彻底证伪固件初始化问题；断电测 G-GND >10MΩ 锁定缺失 R_gs 下拉电阻。',
      hwSwBoundary: '按住硬件复位键是区分“硬件默认态缺失”与“固件启动代码毛刺”的黄金界线。',
    };
  })(),

  // F024
  (() => {
    const iGd = 22e-12 * 15e9;
    const vGateSpike = iGd * 12;
    return {
      domain: 'mos',
      title: '48V 半桥上管高速开通瞬间下管误抬起，母线出现 18A 穿通尖峰',
      modelFamily: '半桥密勒位移电流寄生导通模型 V_g = C_gd·(dV/dt)·R_g_off',
      branchTag: '下管关断栅阻过大引起密勒耦合抬升越过 Vgs(th)',
      operatingPoint: '48V 半桥（上管开通 dV/dt = 15V/ns，下管 C_gd=22pF、Vgs(th)=2.1V，下管关断栅阻 R_g_off=12Ω，无负压/无米勒钳位）',
      symptom: '死区时间已加宽到 500ns 仍无法消除故障：每次上管高速开通边沿，母线瞬间爆出 18A 极窄穿通电流尖峰，下管异常发热甚至炸管。',
      hypotheses: [
        { text: '上管开通的高 dV/dt 经下管 C_gd 注入位移电流 I_gd=0.33A，在 12Ω 关断栅阻上抬起 3.96V 尖峰冲破 2.1V 阈值引发下管寄生导通', plausible: true },
        { text: '半桥死区时间太短上下管驱动信号直接重叠', plausible: true },
        { text: '下管体二极管反向恢复时间过长导致短路', plausible: true },
        { text: '48V 电解电容容量偏大导致母线电流尖峰', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '以 500MHz 带宽短地弹簧同屏抓上管 SW 上升沿、下管 V_GS 与下管源极电流',
          ref: '下管源极开尔文点',
          mode: '上电',
          instrument: '示波器三通道短地弹簧 + 电流探头',
          reading: `死区 500ns 远未重叠，但就在 SW 以 15V/ns 飙升瞬间，本应为 0V 的下管 V_GS 凭空鼓起 ${fmt(vGateSpike, 2)}V 尖峰（超 Vgs(th)=2.1V），同步出现 18A 穿通电流`,
          evidence: '驱动逻辑明确留有 500ns 死区证伪了死区重叠；下管 V_GS 在 SW 上升沿鼓包冲过 2.1V 铁证锁定密勒寄生导通。',
          discriminating: true,
        },
        {
          point: '为下管并联反向加速关断二极管（将有效 R_g_off 降至 2.2Ω）并略微增大上管开通栅阻降缓 dV/dt 后复测下管 V_GS',
          ref: '下管源极开尔文点',
          mode: '上电',
          instrument: '示波器短地弹簧',
          reading: '下管 V_GS 密勒鼓包由 3.96V 压降至 0.65V（远低于 2.1V），18A 穿通电流尖峰彻底消失',
          evidence: '改变密勒阻抗比后鼓包与直通同步消失，完全排除体二极管单独主导并验证物理方程。',
          discriminating: true,
        },
        {
          point: '将软件死区从 500ns 加大到 1500ns 观察穿通尖峰',
          ref: '母线电流',
          mode: '上电',
          instrument: '电流探头',
          reading: '尖峰幅值丝毫不变',
          evidence: '再次独立证伪死区不足：密勒导通发生在上管真正开通瞬间，多长的死区都挡不住。',
          discriminating: false,
        },
        {
          point: '使用 15cm 长鳄鱼夹地线测下管 V_GS',
          ref: '远端母线地',
          mode: '上电',
          instrument: '长地线示波器探头',
          reading: '看到 ±8V 杂乱高频大振铃，难以分辨真实栅极鼓包',
          evidence: '半桥栅极测量必须使用紧贴管脚的同轴短地弹簧，否则环路磁耦合会掩盖真实 V_GS。',
          discriminating: false,
        },
      ],
      causes: [
        '上管高速开通 dV/dt 通过下管 C_gd 注入 0.33A 密勒电流，在 12Ω 关断阻值上抬起 3.96V 栅极尖峰触发下管寄生导通直通',
        'PWM 死区时间设置过短造成上下管驱动重叠加',
        '下管体二极管反向恢复引发 18A 电流',
        '母线去耦电容过多引起过流',
      ],
      correctCause: 0,
      fixes: [
        '采用非对称栅驱（开通串合适 R_g_on 控制 dV/dt、关断经反向肖特基并联低阻路径 <=2Ω），或启用带主动米勒钳位（Active Miller Clamp）/负压关断的驱动 IC，同时选低 C_gd/C_gs 比的 MOSFET',
        '继续把 PWM 死区加大到 3µs',
        '把下管栅阻增大到 47Ω 减缓下管干扰',
        '在 48V 母线上串联大电阻限制穿通电流',
      ],
      correctFix: 0,
      retest: {
        condition: '优化非对称关断路径后，在最高母线 56V + 高温 85°C（高温下 Vgs(th) 进一步降低，最易密勒误导通！）实测下管 V_GS 鼓包',
        question: '为什么高温 85°C + 高母线电压是验证密勒寄生导通的必测边界？',
        options: [
          '高母线电压拉大 dV/dt，高温下 Vgs(th) 负温漂下降（如跌至 1.5V），最易被抬通；此时短地弹簧测得下管 V_GS 鼓包 < 0.8V 且无直通电流才算通过',
          '只需常温 25°C 空载抓到鼓包 < 1.9V 即可',
          '低温 -20°C 时最容易发生密勒导通',
          '只要半桥 5 分钟不炸管就不用测 V_GS 鼓包',
        ],
        correctIndex: 0,
        rationale: '高温降低 Vgs(th) + 高压增大 dV/dt 是密勒寄生导通的双重最恶劣角，必须留足 >= 50% 阈值裕量。',
      },
      formula: `I_gd = C_gd × (dV/dt) = 22pF × 15V/ns = ${fmt(iGd, 2)}A；V_g_bump ≈ I_gd × R_g_off = ${fmt(iGd, 2)} × 12 = ${fmt(vGateSpike, 2)}V > Vgs(th)(2.1V)，必然误开通。`,
      falsificationNote: '加宽死区至 1500ns 故障不变彻底证伪死区不足；下管 V_GS 在 SW 上升沿出现 3.96V 鼓包且减小关断阻抗即刻消除，精准命中密勒寄生导通。',
    };
  })(),

  // F025
  (() => {
    const tOverlap = 95 - 20;
    return {
      domain: 'mos',
      title: '24V H 桥 PWM 换相瞬间母线爆出 12A 周期尖峰且上下管齐热',
      modelFamily: '半桥开关延迟与死区交叠直通模型',
      branchTag: '死区 20ns 小于关断总延迟 95ns 引发交叠直通',
      operatingPoint: '24V/10A 电机 H 桥（fsw=20kHz，大 Qg MOSFET 关断总耗时 t_d(off)+t_f = 95ns，MCU 死区寄存器设为 20ns）',
      symptom: '空载不接电机时，只要使能互补 PWM 输出，24V 电源空载电流就高达 1.4A，母线每隔 50µs 出现持续约 75ns 的 12A 尖峰，上下四颗 MOSFET 同步升温。',
      hypotheses: [
        { text: '20ns 死区远小于功率管实际关断延迟 95ns，在互补换相瞬间出现 75ns 上下管同时导通直通', plausible: true },
        { text: '电机绕组内部短路拉高母线电流', plausible: true },
        { text: '上管开通 dV/dt 引起的纯密勒寄生导通', plausible: true },
        { text: '20kHz PWM 频率太低引起 MOSFET 发热', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '不接电机空载状态下，同屏对比同一桥臂上管 V_GS（差分）与下管 V_GS 换相瞬间',
          ref: '各自源极',
          mode: '上电',
          instrument: '示波器（差分探头测上管 V_GS + 短地弹簧测下管 V_GS）',
          reading: `下管栅极刚从 12V 下降到 5.2V（尚处于米勒平台导通态）时，上管 V_GS 已上升至 6.8V 开通，两管有效导通窗口重叠达 ${fmt(tOverlap, 0)}ns`,
          evidence: '空载不接电机仍复现证伪电机短路；清晰抓到“原导通管还没降过阈值、另一管就已冲过阈值”的直接交叠，而非关断后又被二次抬起（区别于纯密勒）。',
          discriminating: true,
        },
        {
          point: '将死区时间由 20ns 调至 300ns 后观察空载电流与母线尖峰',
          ref: '母线电流',
          mode: '上电',
          instrument: '稳压电源电流表 + 电流探头',
          reading: '死区增至 300ns 后，12A 穿通尖峰瞬间消失，空载母线电流由 1.4A 骤降至 35mA，上下管恢复室温',
          evidence: '仅加宽死区就彻底根治，100% 区分于“死区加宽无效的纯密勒导通”。',
          discriminating: true,
        },
        {
          point: '断电测上下管漏源电阻',
          ref: '各自源极',
          mode: '断电',
          instrument: '万用表电阻档',
          reading: '上下管均未短路，体二极管压降 0.52V 正常',
          evidence: '排除静态器件击穿。',
          discriminating: false,
        },
        {
          point: '单端示波器地夹直接夹到半桥中点 SW 测上管 V_GS',
          ref: 'SW 节点（危险操作）',
          mode: '上电',
          instrument: '单端示波器探头（危险误操作）',
          reading: '操作被安全门禁拦截',
          evidence: '半桥中点 SW 高频在 0V 与 24V 间硬切换，单端地夹夹 SW 会直接短路下管/母线炸机。',
          discriminating: false,
          hazardous: '严禁将单端示波器地夹夹在 H 桥中点 SW！测量上管 V_GS 必须使用差分探头或双通道对 PGND 相减。',
        },
      ],
      causes: [
        '死区时间 20ns 远小于 MOSFET 关断总延迟 t_d(off)+t_f=95ns，导致换相期 75ns 上下管交叠直通',
        '电机绕组短路引起母线过流',
        '死区够大但下管发生了纯密勒寄生导通',
        'PWM 载波频率过低产生涡流损耗',
      ],
      correctCause: 0,
      fixes: [
        '在 MCU 定时器与硬件驱动器中配置大于 2×(t_d(off)_max + t_f_max + 驱动传播延时差) 的硬件互锁死区（如 300ns~400ns），并核算体二极管续流损耗',
        '降低 PWM 频率到 2kHz 同时保留 20ns 死区',
        '在 24V 电源端串联大功率限流电阻扛住直通尖峰',
        '拆除下管栅极加速关断二极管',
      ],
      correctFix: 0,
      retest: {
        condition: '配置 350ns 硬件死区后，在高温 85°C（关断延时略增）及 10A 满载电机正反转切换下同屏测上下管 V_GS',
        question: '哪项波形判据证明死区设计既无直通又无过度续流损耗？',
        options: [
          '同桥臂一管 V_GS 彻底跌至 < 0.8V（远低于阈值）至少 150ns 后，另一管 V_GS 才开始抬升，空载母线电流 < 40mA，满载 10A 无穿通尖峰',
          '只要空载电流降到 0.5A 以内即可',
          '把死区调到 10µs（占 20kHz 周期 20%）确保绝对安全',
          '只测上管 V_GS 波形干净，无需同屏看下管交叠窗口',
        ],
        correctIndex: 0,
        rationale: '死区须大于最差高温器件关断延时+驱动传播延时差以消除直通，但也不能过大（如 10µs 会造成严重波形失真与体二极管发热）。',
      },
      formula: `t_overlap = (t_d(off) + t_f) - t_dead = 95ns - 20ns = ${fmt(tOverlap, 0)}ns；20kHz 下每秒发生 40,000 次 75ns×12A×24V 穿通脉冲，造成强烈温升与应力。`,
      falsificationNote: '不接电机仍复现证伪电机故障；加宽死区至 300ns 立即根治 12A 尖峰，明确区分于纯密勒导通（纯密勒加死区无效）。',
      hwSwBoundary: '死区既可在 MCU 高级定时器（软件寄存器）设，更应由半桥驱动芯片内部硬件互锁兜底防软件跑飞炸桥。',
    };
  })(),

  // F026
  (() => {
    const vSpike = 24 + 68;
    return {
      domain: 'mos',
      title: '24V 继电器低边 60V NMOS 动作数百次后漏源击穿短路',
      modelFamily: '感性负载关断反电动势模型 V_ds = Vbus + L·(di/dt)',
      branchTag: '继电器线圈缺失反并联续流二极管引发 92V 雪崩击穿',
      operatingPoint: '24V/120mA 工业继电器（线圈电感 L=180mH），低边 60V NMOS 驱动控制开关通断',
      symptom: '板卡上电测试前 200 次开关继电器看似正常；老化测试至第 450 次时，NMOS 突然漏源死短路，继电器常吸合无法释放。',
      hypotheses: [
        { text: '继电器线圈两端未并反并联续流二极管（或瞬态钳位），关断时感性反电动势 L·di/dt 冲到 92V 反复雪崩击穿 60V NMOS', plausible: true },
        { text: '继电器 120mA 直流稳态电流超过了 NMOS 额定电流', plausible: true },
        { text: 'MCU 驱动 GPIO 输出电压过高击穿栅极', plausible: true },
        { text: '继电器触点粘连导致 MOSFET 漏源短路', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '更换新管，在继电器由通→断瞬间用 ×10 示波器探头捕捉 NMOS 漏极 V_D 峰值',
          ref: 'PGND',
          mode: '上电',
          instrument: '示波器单次上升沿触发（触发电平设 35V）',
          reading: `关断瞬间 V_D 垂直飙升至 ${fmt(vSpike, 0)}V（被 60V 管自身雪崩击穿电压钳在 ~68V~92V 尖峰）并持续释放能量达 240µs`,
          evidence: '每次关断都强迫 NMOS 进入重复雪崩击穿区消耗电感能量 ½LI²，数百次热疲劳累积后永久短路。',
          discriminating: true,
        },
        {
          point: '在线圈两端临时反并联一颗快恢复/肖特基二极管（阴极接 24V、阳极接 D 极）再抓关断 V_D 波形',
          ref: 'PGND',
          mode: '上电',
          instrument: '示波器单次触发',
          reading: '反并联续流管后，关断瞬间 V_D 被牢牢钳位在 24.7V（24V + Vf），彻底消除 92V 雪崩尖峰',
          evidence: '直观验证了感性储能回路经续流管释放后漏极过压完全消失。',
          discriminating: true,
        },
        {
          point: '测继电器导通稳态电流与 NMOS V_GS',
          ref: 'PGND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: 'I_D=118mA，V_GS=5.0V，V_DS=15mV',
          evidence: '排除了直流过流和栅极过压分支。',
          discriminating: false,
        },
        {
          point: '万用表直流档监测关断过程 V_D 电压',
          ref: 'PGND',
          mode: '上电',
          instrument: '普通数字万用表直流档',
          reading: '仅看到从 0V 跳到 24.0V，完全看不到微秒级 92V 尖峰',
          evidence: '普通万用表采样慢（~3次/秒），绝对抓不到微秒级感性反冲尖峰，极易埋下量产批量失效隐患。',
          discriminating: false,
        },
      ],
      causes: [
        '感性继电器线圈缺少反并联续流回路，每次关断产生的 92V 感性反冲强迫 60V NMOS 重复雪崩击穿直至疲劳短路',
        '120mA 稳态电流超出 MOSFET 承受能力',
        'GPIO 5V 电压击穿了 MOSFET 栅极',
        '继电器机械触点粘连拖坏了低边管',
      ],
      correctCause: 0,
      fixes: [
        '就近在继电器线圈两端反并联续流二极管（阴极接 24V、阳极接 NMOS D 极；若对释放时间要求严格防触点拉弧，采用“二极管串联 18V~24V 稳压管/TVS”快速消磁钳位）',
        '仅把 NMOS 换成 100V 耐压但依然不加任何续流/钳位器件',
        '把 24V 继电器串联一颗大电阻降压运行',
        '在栅极串联一颗大电容让继电器吸合慢一点',
      ],
      correctFix: 0,
      retest: {
        condition: '补加续流（或稳压管+二极管快消磁）网络后，连续高频通断 1000 次并抓关断 V_D 峰值与继电器释放时间',
        question: '哪项复测结果既保护 MOSFET 又兼顾继电器触点寿命？',
        options: [
          '采用二极管+稳压管（或 36V TVS）钳位时，关断 V_D 严格钳在 <= 45V（留足 60V 管 25% 裕量），且线圈快速消磁避免触点缓慢脱开拉弧',
          '只需万用表看到关断后 V_D=24V 即可放行',
          '不加续流管，换 80V 管子只要能坚持过 500 次就够了',
          '在 MOSFET D-S 之间接 100µF 电解电容吸收尖峰',
        ],
        correctIndex: 0,
        rationale: '纯续流二极管虽把 V_D 钳在 24.7V，但可能拉长继电器释放时间导致触点拉弧；串稳压管/TVS 可兼顾漏极安全钳位与快速释放。',
      },
      formula: `感性储能 E = ½L·I² = 0.5×0.18H×0.12² = 1.30mJ，无续流通道时 V_ds = Vbus + L·(di/dt) 瞬间冲至 ${fmt(vSpike, 0)}V 迫使 60V 管雪崩吸收；加续流管后 V_ds_max = 24 + 0.7 = 24.7V。`,
      falsificationNote: '118mA 稳态正常证伪过流；单次触发示波器实抓 92V 雪崩平台、反并续流管即刻压回 24.7V，彻底证实感性反冲击穿。',
    };
  })(),

  // F027
  (() => {
    const pSwReal = 0.5 * 24 * 5 * (0.55e-6 + 0.55e-6) * 100e3;
    const pCond = 5 * 5 * 0.015 * 0.5;
    return {
      domain: 'mos',
      title: '100kHz PWM 功率 NMOS 导通压降极低却飙升至 112°C 过热',
      modelFamily: 'MOSFET 开关交叠损耗模型 P_sw = 0.5·V·I·(tr+tf)·fsw',
      branchTag: '栅极电阻误贴 220Ω 致开关边沿拖慢成 550ns 损耗飙升',
      operatingPoint: '24V/5A 100kHz PWM 调速低边 NMOS（Rds_on=15mΩ，Qg=65nC，12V 驱动，设计 R_g=10Ω）',
      symptom: '低频 1kHz 测试时 MOSFET 几乎不热（32°C）；切到 100kHz PWM 后稳态导通压降仅 75mV，但芯片 3 分钟冲上 112°C。',
      hypotheses: [
        { text: '栅极串联电阻误贴为 220Ω（大 22 倍），栅极充放电电流被限死在 ~40mA，tr/tf 拖长至 550ns，100kHz 下开关交叠损耗暴涨至 6.6W', plausible: true },
        { text: 'MOSFET 的 Rds(on) 偏大导致 5A 导通损耗过大', plausible: true },
        { text: '续流二极管开路造成每次关断雪崩发热', plausible: true },
        { text: '100kHz 频率下铜皮趋肤效应使 MOSFET 内部发烫', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '100kHz 下同屏抓取 V_GS、V_DS 开关上升/下降过渡沿',
          ref: 'MOSFET 源极（短地弹簧）',
          mode: '上电',
          instrument: '示波器双通道（500ns/div 展宽边沿）',
          reading: 'V_GS 呈缓慢指数斜坡，米勒平台拖长达 480ns，V_DS 下降与上升时间均高达 550ns（V_DS 与 I_D 严重交叠）；无高压雪崩尖峰',
          evidence: '无雪崩尖峰排除续流管开路；长达 550ns 的缓慢过渡沿在 100kHz（周期仅 10µs）中占去 11% 周期，直指栅极驱动电流严重不足。',
          discriminating: true,
        },
        {
          point: '断电测栅极串联电阻 R_g 阻值',
          ref: '电阻两端',
          mode: '断电',
          instrument: '万用表电阻档',
          reading: '实测 R_g = 221Ω（错贴了 221 丝印 220Ω，设计值应为 10Ω）',
          evidence: '驱动电阻大了 22 倍，直接把开关时间拉长近 20 倍，精确解释了为何 1kHz 不热（损耗 0.066W）而 100kHz 爆热（6.6W）。',
          discriminating: true,
        },
        {
          point: '切到 100% 占空比常通（直流 5A）测 V_DS 与壳温',
          ref: 'MOSFET 源极',
          mode: '上电',
          instrument: '万用表毫伏档 + 热像仪',
          reading: `直流 5A 常通时 V_DS = 75mV（全导通损耗仅 0.375W，50% 占空比仅 ${fmt(pCond, 2)}W），壳温稳在 34°C`,
          evidence: '100% 直流常通反而不热，彻底证伪了 Rds(on) 导通损耗主导。',
          discriminating: false,
        },
        {
          point: '看万用表测得的平均驱动电压 V_GS',
          ref: 'PGND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: '6.0V（50% 占空比均值）',
          evidence: '均值看不出过渡沿 550ns 缓慢拖尾。',
          discriminating: false,
        },
      ],
      causes: [
        '栅极串联电阻误贴 220Ω 导致充放电过慢（tr=tf=550ns），100kHz 下开关交叠损耗高达 6.6W 引发 112°C 过热',
        'MOSFET 导通电阻 Rds(on) 偏大引起导通发热',
        '续流二极管开路导致关断雪崩耗散',
        '100kHz 趋肤效应导致管脚发热',
      ],
      correctCause: 0,
      fixes: [
        '换回设计值 R_g=10Ω（并核对驱动器峰值拉灌电流 >= 1.5A），将 tr/tf 压缩至 <= 45ns 同时校核 V_DS 过冲与 EMI 平衡',
        '直接把 R_g 改成 0Ω 短路且不做任何振铃检查',
        '更换 Rds_on=2mΩ 但 Qg=260nC 更大的巨无霸 MOSFET',
        '给原电路加大型风扇继续沿用 220Ω 栅阻',
      ],
      correctFix: 0,
      retest: {
        condition: '换装 10Ω 栅阻后，在 100kHz 满载 5A 复测 tr/tf、V_GS 振铃、V_DS 过冲与 30 分钟稳态壳温',
        question: '为何既要测温升又要复查 V_GS/V_DS 振铃，合格判据是什么？',
        options: [
          `tr/tf 缩至 ~40ns（开关损耗由 ${fmt(pSwReal, 1)}W 降至 <0.5W），满载稳态壳温 < 52°C，且短地弹簧测得 V_GS 过冲 < 15V、V_DS 尖峰 < 32V 无高频自激`,
          '只要壳温降到 80°C 以下，不用管 V_GS 有没有振铃',
          '把开关频率改回 1kHz 通过温升验收即可',
          '只要 Rds_on 降到 5mΩ 以下就不可能有开关损耗',
        ],
        correctIndex: 0,
        rationale: '降低 R_g 会同时降低开关损耗并提高 di/dt、dV/dt，因此必须闭环复查温升与栅极/漏极振铃过冲。',
      },
      formula: `P_sw = 0.5×V×I×(tr+tf)×fsw = 0.5×24×5×(0.55µ+0.55µ)×100k = ${fmt(pSwReal, 2)}W >> P_cond(${fmt(pCond, 2)}W)；将 R_g 从 220Ω 改为 10Ω 后 tr+tf 缩至 ~80ns，P_sw 跌至 0.48W。`,
      falsificationNote: '100% 直流 5A 常通壳温仅 34°C 彻底证伪导通损耗；无高压反冲证伪雪崩；550ns 缓慢边沿 + 实测 R_g=221Ω 精准锁定开关损耗主导。',
    };
  })(),

  // F028
  (() => {
    const fRing = phys.lcFreqMhz(45, 320);
    const rCrit = 2 * Math.sqrt(45e-9 / 320e-12);
    return {
      domain: 'mos',
      title: '12V 强驱功率 MOSFET 运行十余分钟后频发栅源击穿短路',
      modelFamily: '栅极 RLC 欠阻尼串联谐振模型 f = 1/(2π√(Lg·Ciss))',
      branchTag: '45mm 长栅极回路无阻尼电阻触发 42MHz 高压振铃',
      operatingPoint: '12V 强驱（4A 驱动 IC）控制 C_iss=320pF、V_GS_max=±20V 的功率 MOSFET（驱动到栅极跨板布线）',
      symptom: '板卡工作十几分钟后偶发 MOSFET 栅源击穿短路（G-S 阻值跌至 15Ω），驱动 IC 随之烧毁，直流供电仅 12V。',
      hypotheses: [
        { text: '45mm 长栅极驱动回路寄生电感约 45nH 与 C_iss 形成欠阻尼 LC 串联谐振，0Ω 阻尼下开通沿激发 42MHz 振铃峰值 21.8V 击穿 ±20V 栅氧', plausible: true },
        { text: '12V 驱动供电 LDO 输出漂移飙升到 25V', plausible: true },
        { text: '漏极 48V 通过热击穿熔穿到栅极', plausible: true },
        { text: '驱动 IC 拉电流太大，只要电压不超过 12V 就不可能击穿 20V 栅极', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '用 500MHz 探头+最短同轴地弹簧紧贴 MOSFET G-S 焊脚抓开通前沿',
          ref: 'MOSFET S 脚焊盘',
          mode: '上电',
          instrument: '高带宽示波器（>=300MHz）+ 弹簧地针',
          reading: `12V 平台前出现剧烈 ${fmt(fRing, 1)}MHz 衰减振铃，首峰高达 +21.8V（突破 ±20V 栅氧极限），负回冲低至 -5.6V`,
          evidence: '虽然稳态驱动电压仅 12V，但欠阻尼 LC 谐振把首峰弹高近 1.8 倍冲破 20V 栅氧极限，铁证锁定高频振铃击穿。',
          discriminating: true,
        },
        {
          point: '在靠近 MOSFET 栅脚处割线串联 22Ω 阻尼电阻并对比同一点波形',
          ref: 'MOSFET S 脚焊盘',
          mode: '上电',
          instrument: '高带宽示波器 + 弹簧地针',
          reading: `串入 22Ω 贴片电阻后（接近临界阻尼 ${fmt(rCrit, 1)}Ω），42MHz 振铃瞬间收敛，V_GS 平滑上升至 12.1V（过冲 < 0.3V）`,
          evidence: '增加串联阻尼即刻抹平 21.8V 过冲，证实 RLC 欠阻尼谐振机理且排除 12V 电源过压。',
          discriminating: true,
        },
        {
          point: '万用表直流档测驱动 IC 的 12V VCC 电源轨',
          ref: 'PGND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: '12.01V 极其稳定',
          evidence: '排除直流供电过压分支。',
          discriminating: false,
        },
        {
          point: '用 20MHz 带宽限制打开后测 V_GS 波形',
          ref: 'MOSFET S 脚',
          mode: '上电',
          instrument: '示波器（误开 20MHz 限宽）',
          reading: '42MHz 振铃被滤波器滤平，假象显示 V_GS 仅 12.4V',
          evidence: '排查栅极高频振铃绝对不能开 20MHz 限宽，否则会把真正击穿栅氧的 42MHz 尖峰滤成假象。',
          discriminating: false,
        },
      ],
      causes: [
        '驱动回路过长（45nH）且 R_g=0Ω 无阻尼，与 320pF 输入电容产生 42MHz 欠阻尼 LC 振铃冲至 21.8V 击穿 ±20V 栅氧',
        '驱动 IC 12V 电源稳压失效飙至 25V',
        '漏极高压击穿窜入栅极',
        'MOSFET 自身质量缺陷耐不住 12V',
      ],
      correctCause: 0,
      fixes: [
        '改版将驱动 IC 紧贴 MOSFET（栅极往返回路缩至 <10mm 并行回流）并靠近 G 脚串联核算阻尼电阻（如 10Ω~22Ω，必要时 G-S 补 15V 稳压管/双向 TVS 防护）',
        '打开示波器 20MHz 限宽确认看不到尖峰即可出货',
        '继续保留 45mm 走线但把 12V 驱动降到 5V 牺牲导通损耗',
        '把走线改细以增大直流电阻阻尼',
      ],
      correctFix: 0,
      retest: {
        condition: '缩短驱动回路并就近串 15Ω 阻尼后，全带宽（关闭 20MHz 限宽）+ 短地弹簧在最高母线满载抓开通/关断 V_GS',
        question: '哪项测量条件与读数证明栅氧过压风险彻底解除？',
        options: [
          '全带宽（>=200MHz）短地弹簧紧贴 G-S 焊脚实测：开通峰值 <= 13.0V、关断负冲 >= -1.5V，阻尼快速收敛无持续高频振荡',
          '开启 20MHz 带宽限制后测得峰值 12.5V 即可',
          '空载轻测一次 V_GS 峰值 19.2V 未超过 20V 即可',
          '只要把 R_g 加到 1kΩ 彻底消灭振铃，不管开关发热',
        ],
        correctIndex: 0,
        rationale: '看高频栅极振铃必须全带宽 + 短地弹簧，同时兼顾抑制振铃与控制开关损耗。',
      },
      formula: `f_ring = 1/(2π√(L_g·C_iss)) = 1/(2π√(45nH×320pF)) = ${fmt(fRing, 1)}MHz；临界阻尼电阻 R_crit = 2√(L_g/C_iss) = ${fmt(rCrit, 1)}Ω，R_g=0Ω 时 Q 值极高导致首峰接近 2×V_drv。`,
      falsificationNote: '12.01V 稳定证伪电源过压；全带宽短地弹簧抓到 42MHz 21.8V 振铃，且串 22Ω 阻尼瞬间压平至 12.1V，锁定 LC 欠阻尼栅极振铃。',
    };
  })(),

  // F029
  (() => {
    const dropV = (150e-6 * 2e-3 + 45e-9) / 100e-9;
    const vFinal = 11.3 - dropV;
    return {
      domain: 'mos',
      title: '半桥自举驱动高占空比或低频长导通时上管周期丢波关断',
      modelFamily: '自举电容电荷泄放与副边 UVLO 闭锁模型',
      branchTag: '高占空比长导通下自举电容漏电跌破 8.2V UVLO 门限',
      operatingPoint: '24V 电机半桥自举驱动（12V 供电经二极管充至 11.3V，C_bst=100nF，上管驱动静态漏流 I_q=150µA，副边 UVLO_off=8.2V）',
      symptom: 'PWM 占空比在 10%~85%（20kHz）运行一切正常；当进入 99% 极高占空比或 200Hz 低频长导通 2ms 时，上管突然自行关断丢波，下管波形却完全正常。',
      hypotheses: [
        { text: '上管长时间导通期间无法通过下管导通给自举电容补电，100nF 电容被 150µA 漏流抽跌至 7.85V 触发副边 8.2V UVLO 闭锁', plausible: true },
        { text: 'MCU 发给上管的 PWM 信号在 >95% 占空比时自动消失', plausible: true },
        { text: '上管功率 MOSFET 过热触发了内部热关断', plausible: true },
        { text: '下管 MOSFET 损坏导致高占空比时上管不能导通', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '低频长导通（t_on=2ms）期间，差分探头监测自举电容两端 V_BST - V_SW 与上管 V_GS',
          ref: 'SW 悬浮节点（差分探头）',
          mode: '上电',
          instrument: '示波器高压差分探头双通道',
          reading: `导通起始 V_BST-V_SW=11.3V，随后线性下滑，约 1.8ms 时跌破 8.2V（推算 2ms 跌去 ${fmt(dropV, 2)}V 至 ${fmt(vFinal, 2)}V），上管 V_GS 立即被驱动器硬件拉零关断`,
          evidence: '清晰观察到自举电容斜坡放电触碰 8.2V UVLO 红线瞬间上管被驱动器主动关断，锁定自举电荷耗尽。',
          discriminating: true,
        },
        {
          point: '同屏检查驱动 IC 输入端 HIN 逻辑信号',
          ref: 'PGND',
          mode: '上电',
          instrument: '示波器普通探头',
          reading: 'HIN 在整个 2ms 期间稳稳保持 3.3V 高电平，MCU 从未丢波',
          evidence: '100% 排除 MCU 固件/定时器丢波分支。',
          discriminating: true,
        },
        {
          point: '将占空比降回 50%（20kHz，每 50µs 补电一次）复测 V_BST - V_SW',
          ref: 'SW（差分）',
          mode: '上电',
          instrument: '差分探头',
          reading: '稳定在 11.2V，压降 < 0.08V，波形完全连续',
          evidence: '进一步佐证频繁补电即正常、长导通缺补电即跌落。',
          discriminating: false,
        },
        {
          point: '红外热像仪监测上管 MOSFET 温度',
          ref: '环境 25°C',
          mode: '上电',
          instrument: '红外热像仪',
          reading: '仅 36°C（且普通分立功率 MOSFET 并无内置热关断功能）',
          evidence: '排除过热关断误区。',
          discriminating: false,
        },
      ],
      causes: [
        '自举电容 100nF 容量过小，在 2ms 长导通无法补电期间因栅极驱动静态电流泄放跌破 8.2V UVLO 导致上管主动关断',
        'MCU 在高占空比下软件逻辑输出丢波',
        '上管功率 MOSFET 热保护自锁',
        '自举二极管耐压不足被击穿',
      ],
      correctCause: 0,
      fixes: [
        '按最大导通时间核算增大自举电容（如 1µF~2.2µF 低漏电 X7R，同时核对补电时间常数）并限幅最高占空比（如 <=95%）；若必须支持 100% 常通，改用电荷泵或独立隔离 DC-DC 副边电源',
        '把自举二极管换成压降更高的普通 1N4007 慢恢复管',
        '直接在软件里反复拉高 HIN 电平忽略 UVLO',
        '在 BST 对地并一颗大电解电容储能',
      ],
      correctFix: 0,
      retest: {
        condition: '增大低漏电 C_bst 至 2.2µF（或换隔离电源支持 100% 占空比）后，在最高 85°C 高温（驱动静态漏流 I_q 加倍！）+ 最长 t_on 边界测 V_BST - V_SW',
        question: '为什么复测必须叠加 85°C 高温与最长导通时间？',
        options: [
          '高温下驱动器静态漏电流和电容漏流显著上升，85°C 最长导通末期仍保持 V_BST-V_SW >= 9.5V（远高于 8.2V UVLO 门限）且零丢波才算合格',
          '常温 50% 占空比连续运行 10 分钟即可',
          '把 C_bst 换到 100µF 铝电解就不用核算补电瞬态电流了',
          '只需确认 HIN 有波形输出即可',
        ],
        correctIndex: 0,
        rationale: '自举电容既要保证高温最长导通末期压降不触碰 UVLO，也不能盲目选过大电解导致短脉冲补电充不满或烧毁自举限流电阻。',
      },
      formula: `ΔV_bst = (I_q × t_on + Q_g) / C_bst = (150µA×2ms + 45nC) / 100nF = ${fmt(dropV, 2)}V；末期 V_bst = 11.3 - ${fmt(dropV, 2)} = ${fmt(vFinal, 2)}V < UVLO(8.2V) 触发关断。`,
      falsificationNote: 'HIN 全程 3.3V 证伪 MCU 丢波；差分探头抓到 V_BST-V_SW 线性斜坡跌过 8.2V 瞬间上管熄灭，精确锁定自举容量/补电约束。',
      hwSwBoundary: '普通自举拓扑物理上不可能支持真正 100% 静态直流常通，必须由固件限制最大占空比留补电窗，或硬件改为电荷泵/隔离电源。',
    };
  })(),

  // F030
  (() => {
    const iB = (3.3 - 0.7) / 10000;
    const pBjt = 4.8 * 0.095;
    return {
      domain: 'mos',
      title: '3.3V MCU 经 10kΩ 驱动 NPN 控 12V 继电器，继电器抖动且三极管 95°C 烫手',
      modelFamily: 'BJT 开关强制饱和比（I_C/I_B <= 10~20）模型',
      branchTag: '基极电阻 10kΩ 过大致 I_B 不足，三极管卡在放大区',
      operatingPoint: '12V/150mA 继电器（线圈 80Ω），NPN S8050（标称小信号 hFE=200，开关饱和需强制 β_f<=15），3.3V GPIO 串 R_b=10kΩ',
      symptom: 'MCU 输出 3.3V 吸合指令时，继电器发出咔哒抖动半吸合，SOT-23 三极管几秒内烫到 95°C，线圈两端电压仅 7.2V。',
      hypotheses: [
        { text: '设计误把小信号 hFE=200 当开关增益，10kΩ 仅提供 0.26mA 基极电流，推不动 150mA 集电极深饱和，三极管卡在放大区 V_CE=4.8V 发热', plausible: true },
        { text: '12V 电源带不动 150mA 负载发生塌陷', plausible: true },
        { text: '继电器线圈开路导致吸合不了', plausible: true },
        { text: '续流二极管正向压降太大把 12V 拉低了 4.8V', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '导通态测 NPN 的 V_BE、V_CE 及 12V 供电电压',
          ref: 'GND（发射极 E）',
          mode: '上电',
          instrument: '万用表直流档',
          reading: `12V 电源稳在 12.01V，V_BE=0.71V，但 V_CE 高达 4.80V（深饱和应 <=0.25V），流过线圈电流仅 95mA（三极管耗散 ${fmt(pBjt, 2)}W 超 SOT-23 额定！）`,
          evidence: '12V 正常排除电源塌陷；V_CE=4.80V 说明三极管处于线性放大区而非深度饱和开关态。',
          discriminating: true,
        },
        {
          point: '计算并实测基极电流 I_B，再临时将 R_b 由 10kΩ 并联降至 270Ω 复测 V_CE',
          ref: '基极电阻两端 / GND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: `原 R_b=10kΩ 时 V_Rb=2.58V → I_B 仅 ${fmt(iB * 1000, 2)}mA；改 R_b=270Ω 后 I_B≈9.5mA（满足 I_C/I_B≈15），V_CE 瞬间降至 0.14V，线圈得电 11.86V 干脆吸合且三极管凉爽`,
          evidence: '增大基极驱动进入深饱和后 V_CE 从 4.80V 暴跌至 0.14V，完美验证强制饱和比原则。',
          discriminating: true,
        },
        {
          point: '断电测继电器线圈电阻',
          ref: '线圈两端',
          mode: '断电',
          instrument: '万用表电阻档',
          reading: '80.4Ω 完好',
          evidence: '排除线圈开路或短路。',
          discriminating: false,
        },
        {
          point: '测 MCU GPIO 输出端空载电压',
          ref: 'GND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: '3.30V',
          evidence: '说明 MCU 电平正常，但未能揭示 10kΩ 限死了基极电流。',
          discriminating: false,
        },
      ],
      causes: [
        '基极电阻 10kΩ 过大仅提供 0.26mA 驱动，误用小信号 hFE 而未按强制饱和比 I_C/I_B<=15 设计，导致 BJT 卡在放大区 V_CE=4.8V 过热',
        '12V 电源功率不足跌落至 7.2V',
        '继电器线圈阻值漂大开路',
        '续流二极管反向漏电分走电压',
      ],
      correctCause: 0,
      fixes: [
        '按强制饱和比重算 R_b（若 GPIO 可供 10mA 则取 R_b=240Ω~270Ω；更推荐直接改用低 Vgs(th) 逻辑电平 NMOS 如 AO3400，零稳态驱动电流且压降 <10mV）',
        '换一颗号称 hFE=500 的三极管继续保留 10kΩ 基极电阻',
        '把 12V 继电器供电升高到 18V 强行吸合',
        '拆掉线圈反并联续流二极管',
      ],
      correctFix: 0,
      retest: {
        condition: '改用 270Ω 基极电阻（或改逻辑电平 NMOS）后，在低温 -20°C（BJT β 最低点！）+ 3.0V 低电源下限测 V_CE 与 GPIO 输出电压',
        question: '为什么 BJT 开关复测既要看低温 V_CE 又要核验 MCU GPIO 带载拉电流？',
        options: [
          '低温下 BJT 放大倍数 β 明显下降最易退饱和，同时须确保 9.5mA 基极电流在单脚允许范围（GPIO 仍 >=3.0V）且低温下 V_CE <= 0.25V、功耗 < 40mW',
          '常温下能听到继电器吸合声即可',
          '只需测 85°C 高温，因为高温最容易退饱和',
          '只要三极管不冒烟、V_CE < 2.0V 就算饱和导通',
        ],
        correctIndex: 0,
        rationale: 'BJT 的 β 随温度降低而减小且随大电流下降，开关设计必须以低温大电流下 V_CE(sat)<=0.25V 且不超 MCU 引脚电流上限为验收红线。',
      },
      formula: `原设计 I_B = (3.3 - 0.7)/10kΩ = ${fmt(iB * 1000, 2)}mA，所需饱和基极电流 I_B_sat >= 150mA / 15 = 10mA；欠驱时 P = V_CE×I_C = 4.8×0.095 = ${fmt(pBjt, 2)}W 使 SOT-23(RθJA≈200°C/W) 迅速飙升。`,
      falsificationNote: '12.01V 与 80.4Ω 证伪电源/线圈问题；V_CE=4.80V 且把 R_b 换为 270Ω 后瞬间跌至 0.14V，锁定 BJT 驱动欠饱和。',
    };
  })(),
];

// ============================================================================
// 3. MCU (10 题: F031 - F040)
// ============================================================================

const MCU_CASES: RawCase[] = [
  // F031
  (() => {
    const pCore = 3.3 * 0.42;
    return {
      domain: 'mcu',
      title: '新焊 STM32F4 板卡上电 3.3V 飙流 420mA 芯片发烫且 SWD 无响应',
      modelFamily: 'MCU 内部核心稳压域 VCAP 过压击穿模型',
      branchTag: 'VCAP 引脚原理图误接 +3V3 轨而非 2.2µF 对地电容',
      operatingPoint: 'STM32F407（VDD=3.3V，内部 LDO 输出 1.2V 核心电压至 VCAP_1/VCAP_2，要求各接 2.2µF 低 ESR 电容到 GND）',
      symptom: '贴片样板首次用限流源 3.3V 上电，电流瞬间撞到 420mA 限流、MCU 封装局部迅速升温，ST-Link 提示 No Target Connected。',
      hypotheses: [
        { text: '原理图误把 VCAP_1/VCAP_2 当电源输入脚连到了 +3V3 轨，将 3.3V 强灌进 1.2V 内部核心域击穿核心逻辑', plausible: true },
        { text: '外部 8MHz 晶振未焊接导致 MCU 电流冲到 420mA', plausible: false },
        { text: 'MCU 焊接旋转 90° 或引脚桥连短路导致 VDD 对 GND 过流', plausible: true },
        { text: '某颗 3.3V 退耦陶瓷电容内部裂纹短路', plausible: true },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '断电核查 MCU 1 脚方向与焊脚桥连，并用蜂鸣档测 VCAP_1 对 +3V3 与 GND 的通断',
          ref: '+3V3 与 GND',
          mode: '断电',
          instrument: '放大镜 + 万用表通断/电阻档',
          reading: 'Pin1 方向无误、引脚无连锡；但测得 VCAP_1 与 +3V3 之间呈现 0.1Ω 铜皮死直连（正常应仅经 2.2µF 到 GND，与 +3V3 完全隔离！）',
          evidence: '直接抓住原理图/PCB 连线致命错误（对应网表审计 R03），证伪贴片旋转与焊脚桥连。',
          discriminating: true,
        },
        {
          point: '在未焊 MCU 的空白 PCB 上复测 VCAP_1 焊盘到 +3V3 焊盘通断及整板 3.3V-GND 阻值',
          ref: '+3V3 焊盘',
          mode: '断电',
          instrument: '万用表通断档',
          reading: '空板 3.3V-GND > 2MΩ（排除电容短路），但空板铜皮已直接把 VCAP_1/VCAP_2 铺到了 +3V3 电源平面',
          evidence: '空白板实测一锤定音：不是贴片电容坏，而是 PCB 铜皮把 VCAP 错连到了 +3V3。',
          discriminating: true,
        },
        {
          point: '热成像观察限流 420mA 时发热点位置',
          ref: '环境 25°C',
          mode: '上电',
          instrument: '红外热像仪',
          reading: `热量集中在 MCU 硅片正中心（耗散 ${fmt(pCore, 2)}W），周边电容全为常温`,
          evidence: '排除外围电容短路，发热点在 MCU 内核。',
          discriminating: false,
        },
        {
          point: '换一个新 ST-Link 反复尝试连接 SWD',
          ref: 'SWD 接口',
          mode: '上电',
          instrument: 'ST-Link 调试器',
          reading: '依然无法识别目标芯片',
          evidence: '硬件核心域 420mA 过流时盲目换调试器毫无意义，且会加剧热损坏。',
          discriminating: false,
        },
      ],
      causes: [
        'VCAP_1/VCAP_2 误接到 +3V3 电源平面，将 3.3V 直接灌入内部 1.2V 核心域引发内核击穿与 420mA 过流',
        '外围 100nF 退耦电容内部微裂纹短路',
        'MCU 封装贴片旋转 90° 导致电源反接',
        '外部 8MHz 晶振未起振导致内核过流',
      ],
      correctCause: 0,
      fixes: [
        '割断 VCAP 到 +3V3 的错误铜皮、更换全新未受损 MCU，在每个 VCAP 引脚就近独立接 2.2µF 低 ESR X7R 电容到 GND，并将 R03 规则纳入投板前网表门禁',
        '把 3.3V 电源限流调高到 1A 强行冲开短路',
        '在 VCAP 与 +3V3 之间串联一颗 100Ω 限流电阻凑合使用',
        '只把原有烧过的 MCU 重焊一遍不改 VCAP 连接',
      ],
      correctFix: 0,
      retest: {
        condition: '割线补接 2.2µF 到 GND 并换全新 MCU 后，先断电冷态测阻再限流 100mA 上电核验 VCAP 电压与静态电流',
        question: '哪组冷态+热态复测数据才证明核心供电域彻底恢复正常？',
        options: [
          '断电 VCAP 与 +3V3 隔离（>100kΩ）；上电后 VCAP 自主稳出 1.20V±5%，3.3V 空跑电流 < 35mA，ST-Link 一次读出芯片 IDCODE 且芯片室温',
          '上电后 VCAP 测到 3.30V 且电流降到 200mA 即可',
          '只要芯片不冒烟、能连上 SWD 就不用量 VCAP 电压',
          '直接把 VCAP 悬空不焊 2.2µF 电容，能开机就行',
        ],
        correctIndex: 0,
        rationale: 'VCAP 既是 1.2V 内核稳压输出，也必须依赖 2.2µF 低 ESR 外部电容维持片内 LDO 环路稳定，绝不能接 VDD 也不能悬空。',
      },
      formula: `正常 V_VCAP = 1.20V（内部 LDO 输出，经 2.2µF 到地稳定）；误接 3.3V 时 1.2V 核心域承受额定值的 275%，限流 0.42A 下耗散 P = 3.3×0.42 = ${fmt(pCore, 2)}W 迅速击穿。`,
      falsificationNote: '空板 3.3V-GND >2MΩ 证伪电容短路；Pin1 正确证伪贴反；空板铜皮测得 VCAP 与 +3V3 为 0.1Ω 直连锁定原理图/PCB 错连。',
    };
  })(),

  // F032
  (() => {
    return {
      domain: 'mcu',
      title: '量产板冷机 30% 概率不跑用户程序，表笔一碰 BOOT0 就正常启动',
      modelFamily: 'MCU 上电启动引脚高阻浮空感应模型',
      branchTag: 'BOOT0 漏焊 10kΩ 下拉电阻致随机锁存进 System Bootloader',
      operatingPoint: 'STM32F4（复位释放后第 4 个 SYSCLK 上升沿锁存 BOOT0 电平：0=主 Flash，1=片内 ISP Bootloader）',
      symptom: '30% 的冷开机板卡供电和晶振都正常但用户指示灯不闪；用万用表表笔点一下 BOOT0 脚再复位，立刻正常跑用户代码。',
      hypotheses: [
        { text: 'BOOT0 下拉电阻 10kΩ 漏焊，高阻浮空脚在复位释放锁存窗口被邻近 3.3V 信号偶发耦合拉高，MCU 进入片内 ISP Bootloader 等待下载', plausible: true },
        { text: '主 Flash 固件偶发校验失败擦除自身', plausible: true },
        { text: '3.3V 电源上电斜率太慢触发看门狗反复复位', plausible: true },
        { text: '用户程序里 LED 初始化延时写太长导致 30% 概率亮不了', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '复现“不起机”状态时，用 10MΩ 高阻示波器探头测 BOOT0 电平并通过 SWD 读 PC（程序计数器）地址',
          ref: 'GND',
          mode: '上电',
          instrument: '示波器×10探头 + SWD 调试器（Attach 不复位）',
          reading: '不跑用户程序时 BOOT0 浮空飘在 2.15V（高电平区），Attach 读取 PC 指针停在 0x1FFFxxxx（片内 System Memory Bootloader 地址段，而非 0x0800xxxx 主 Flash！）',
          evidence: 'PC 指向 0x1FFFxxxx 铁证说明 MCU 正在正常执行官方 Bootloader 而非死机，且 BOOT0 被偶发拉高至 2.15V。',
          discriminating: true,
        },
        {
          point: '断电测 BOOT0 引脚对 GND 直流电阻并检查焊盘',
          ref: 'GND',
          mode: '断电',
          instrument: '万用表电阻档 + 放大镜',
          reading: 'BOOT0 对 GND 为 > 20MΩ（原设计 R_boot=10kΩ 漏贴，表笔 10MΩ 内阻一碰就把浮空感应电压泄放到 0.4V 以下所以一碰就好！）',
          evidence: '完满解释“万用表表笔一碰就好”的经典玄学现象：表笔本身成了临时下拉电阻。',
          discriminating: true,
        },
        {
          point: '测 3.3V 电源上电单调斜坡波形',
          ref: 'GND',
          mode: '上电',
          instrument: '示波器单次触发',
          reading: '1.8ms 单调上升至 3.30V，无回勾跌落',
          evidence: '排除电源上电斜率异常分支。',
          discriminating: false,
        },
        {
          point: '重新烧录一次完整用户固件测试 3 次上电',
          ref: 'SWD',
          mode: '上电',
          instrument: '烧录器',
          reading: '重烧后前 3 次刚好都启动成功，第 6 次再次复现不跑灯',
          evidence: '排除 Flash 固件损坏，证明概率性失效源于硬件浮空引脚而非程序本身。',
          discriminating: false,
        },
      ],
      causes: [
        'BOOT0 10kΩ 下拉电阻漏焊使引脚处于高阻浮空态，上电复位锁存瞬间偶发耦合至 2.15V 使 MCU 进入片内 Bootloader',
        'Flash 固件损坏导致随机校验不通过',
        '3.3V 电源上电过慢触发上电复位失败',
        '外部晶振虚焊导致主频起不来',
      ],
      correctCause: 0,
      fixes: [
        '补焊 10kΩ 下拉电阻将 BOOT0 确定锚定至 GND（若保留串口 ISP 升级需求，经跳帽/拨码拉至 3.3V 并在默认态保持 10kΩ 下拉，同时检查产线 AOI 漏件规则）',
        '将 BOOT0 直接用 0Ω 焊死到 GND（若产线仍需 BOOT0 进 ISP 则失去升级能力，更推荐 10kΩ 下拉兼顾安全与可测性）',
        '在固件启动代码里把 BOOT0 配置成下拉输入',
        '给 LED 任务加软件看门狗自动重启',
      ],
      correctFix: 0,
      retest: {
        condition: '补焊 10kΩ 下拉电阻后，做 50 次冷热上下电循环 + 手指靠近/静电干扰边界测 BOOT0 电平与启动成功率',
        question: '为何不能靠“固件里把 BOOT0 设内部下拉”来修复，且验收判据是什么？',
        options: [
          'BOOT0 是在复位释放、用户固件一行都还没执行前由硬件锁存的，软件配置根本来不及生效；补焊硬件 10kΩ 下拉后实测 BOOT0 恒 <= 0.02V，50 次冷热循环 100% 从 0x0800xxxx 启动',
          '只需常温连试 5 次都能亮灯即合格',
          '在固件 main() 里写开启内部下拉即可节省一颗电阻',
          '只要把万用表常接在 BOOT0 上测试正常即可',
        ],
        correctIndex: 0,
        rationale: '启动模式锁存先于任何用户代码执行，必须用硬件确定下拉电阻消除浮空态。',
      },
      formula: '快速边沿下，ΔV_BOOT≈ΔV邻线×C耦合/(C耦合+C节点)，再按下拉电阻与总电容决定的时间常数衰减。仅凭耦合电容无法确定锁存值，需核对采样瞬间的电平、门限和 BOOT1 配置。',
      falsificationNote: 'SWD Attach 读出 PC=0x1FFFxxxx 证明芯片正常进 Bootloader 而非死机；断电测 BOOT0-GND >20MΩ 揭示表笔充当临时下拉的真相。',
      hwSwBoundary: '硬件启动锁存先于任何用户代码运行，纯软件手段绝对无法抢救 BOOT0 浮空故障。',
    };
  })(),

  // F033
  (() => {
    const clBad = (33 * 33) / (33 + 33) + 4;
    const clGood = (8.2 * 8.2) / (8.2 + 8.2) + 4;
    return {
      domain: 'mcu',
      title: '8MHz 无源晶振常温起振慢，65°C 烘箱停振跌回内部 HSI',
      modelFamily: '皮尔斯振荡器负载电容匹配与负阻裕量模型',
      branchTag: '8pF 晶振误焊两颗 33pF 电容致负阻裕量不足高温停振',
      operatingPoint: 'STM32 8MHz 无源石英晶振（规格 CL=8pF，ESR_max=60Ω，PCB 寄生 C_stray≈4pF）',
      symptom: '常温 25°C 下 HSE 偶发超 15ms 才起振，整机放进 65°C 老化箱后 HSE 彻底停振，固件超时回退到内部 HSI 导致串口通信全乱码。',
      hypotheses: [
        { text: '两颗 33pF 负载电容使等效负载电容达 20.5pF（远超 8pF 标称），跨导负阻按 1/CL² 急剧缩水，高温下跨导下降致负阻裕量 < 3 停振', plausible: true },
        { text: 'MCU 内部 HSE 使能寄存器配置错误未开启振荡器', plausible: true },
        { text: '晶振封装底部有焊锡短路把 OSC_IN 接地', plausible: true },
        { text: '外部晶振必须用越大的电容滤波越稳，一定是晶振不耐 65°C', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '高温 65°C 下，切忌直触晶振脚，改为开启 MCU MCO 引脚输出内部缓冲后的 HSE 时钟或用低电容有源探头(<1pF)测 OSC_OUT',
          ref: 'GND',
          mode: '上电',
          instrument: '示波器（测 MCO 引脚或低容有源探头）',
          reading: '25°C 时 MCO 见 8.00MHz 但起振耗时 18ms 且幅值偏弱（OSC_OUT 仅 0.45Vpp）；吹热风至 65°C 后幅值持续衰减直至完全停振归零',
          evidence: '常温能起振证伪“固件未使能 HSE”与“OSC_IN 死短路”，幅值随温度衰减停振是典型负阻裕量（Gain Margin）不足特征。',
          discriminating: true,
        },
        {
          point: '拆焊实测 C1、C2 容值并对照晶振规格书 CL 核算等效负载电容',
          ref: '元件两端',
          mode: '断电',
          instrument: 'LCR 电桥 + 晶振规格书核算',
          reading: `实测 C1=33.1pF、C2=32.8pF，叠加寄生 4pF 得等效 CL=${fmt(clBad, 1)}pF（超规格 8pF 达 2.56 倍！负阻缩水超 6 倍）；换用 8.2pF C0G 后 65°C 起振仅 1.8ms、幅值饱满 1.6Vpp`,
          evidence: '量化核算出等效负载电容严重超标，更换精确匹配的 8.2pF C0G 后高温立即稳健起振。',
          discriminating: true,
        },
        {
          point: '用普通示波器 ×1 探头（~100pF）直接戳 OSC_IN 脚看有没有波形',
          ref: 'GND',
          mode: '上电',
          instrument: '示波器 ×1 探头（误测操作）',
          reading: '探头一碰上去，原本常温在振的晶振立刻停振归零',
          evidence: '×1 探头 100pF 电容并联进晶振会瞬间杀死振荡回路，排查晶振应用 MCO 引脚或 <1pF 有源探头（至少高阻 ×10 探头测 OSC_OUT）。',
          discriminating: false,
        },
        {
          point: '读固件 RCC 寄存器确认 HSEON 位状态',
          ref: 'SWD 调试器',
          mode: '上电',
          instrument: '调试器寄存器视图',
          reading: 'HSEON=1 已置位，HSERDY=0 标志始终未就绪',
          evidence: '确认固件已正确发出起振命令，故障在硬件振荡环路。',
          discriminating: false,
        },
      ],
      causes: [
        '8pF 晶振误配两颗 33pF 负载电容使等效 CL 飙至 20.5pF，导致皮尔斯环路负阻按 1/CL² 暴跌，65°C 高温下负阻裕量不足停振',
        '软件未开启 RCC HSE 控制位',
        '晶振焊盘锡珠短路接地',
        '晶振本身标称工作温度只到 50°C',
      ],
      correctCause: 0,
      fixes: [
        '按 CL = C1·C2/(C1+C2) + C_stray 精确反算并改用 C0G/NP0 材质 8.2pF 匹配电容（使 CL≈8.1pF），并按起振裕量法验证 |-R| >= 5 × ESR_max',
        '在固件里把 HSE 超时等待时间延长到 5 秒强等',
        '把晶振负载电容改大到 47pF 增强稳定性',
        '在晶振下方大面积铺高频数字信号线减少寄生电容',
      ],
      correctFix: 0,
      retest: {
        condition: '更换 8.2pF C0G 后，在串联测试电阻（等效 4×ESR=240Ω 验证 5 倍负阻裕量）及 -40°C / +85°C 高低温冷启下测 MCO 时钟与频偏',
        question: '哪项专业测试才真正证明晶振量产绝不停振？',
        options: [
          `串联 240Ω（保证 5 倍 ESR 负阻裕量）时仍能可靠起振，去掉测试电阻后 -40°C~+85°C 起振时间 < 3ms、MCO 频偏 <= ±30ppm（等效 CL=${fmt(clGood, 1)}pF 精准匹配）`,
          '常温 25°C 下 MCO 能测出 8MHz 波形即可放行',
          '只要把芯片退回内部 HSI 跑通代码就算修好',
          '用 ×1 探头点 OSC_IN 有微弱正弦波即可',
        ],
        correctIndex: 0,
        rationale: '串联附加电阻测起振极限（负阻法 |-R| >= 5×ESR）+ 核对频偏是晶振匹配与量产可靠性的行业黄金标准。',
      },
      formula: `CL_eff = C1·C2/(C1+C2) + C_stray；误配 33pF 时 CL_eff = 16.5 + 4 = ${fmt(clBad, 1)}pF（负阻 |-R| ∝ gm/(ω²·C1·C2) 跌为原来的 1/16）；改配 8.2pF 后 CL_eff = ${fmt(clGood, 1)}pF 精准命中 8pF。`,
      falsificationNote: '常温起振+HSEON=1 证伪软件未开与引脚短路；实测 C1/C2=33pF 且更换 8.2pF 后 65°C 起振时间由停振缩至 1.8ms，锁定负载电容严重超标。',
    };
  })(),

  // F034
  (() => {
    const tauBadMs = 10e3 * 10e-6 * 1000;
    const tauGoodMs = 10e3 * 0.1e-6 * 1000;
    return {
      domain: 'mcu',
      title: 'STM32 能跑老程序，但 ST-Link 始终无法“复位下连接”烧录',
      modelFamily: '复位引脚 RC 时间常数与调试器拉低脉宽匹配模型',
      branchTag: 'C_rst 误焊 10µF（τ=100ms）拖垮调试器短复位脉冲',
      operatingPoint: 'STM32 最小系统 NRST 复位网络（10kΩ 上拉至 3.3V，原理图设计 C_rst=100nF，ST-Link 5 线 SWD）',
      symptom: '板卡上电能够勉强启动跑程序，但 ST-Link 在 Connect Under Reset 模式下反复报错 Target held under reset / Cannot connect。',
      hypotheses: [
        { text: 'NRST 滤波电容误焊 10µF 使 RC 复位释放时间常数达 100ms，超出调试器复位脉冲同步窗口且大电容反抽调试器开漏驱动脚', plausible: true },
        { text: 'SWDIO 与 SWCLK 两根调试线在 PCB 上交叉接反', plausible: true },
        { text: 'MCU 选项字节开启了 RDP Level 2 永久读保护锁死芯片', plausible: true },
        { text: '复位电容越大抗干扰越好，10µF 绝对不会影响烧录', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '发起烧录瞬间，示波器同屏抓取 NRST、SWCLK 与 SWDIO 波形',
          ref: 'GND',
          mode: '上电',
          instrument: '示波器三通道单次触发',
          reading: `调试器释放 NRST 后，NRST 呈极缓慢指数爬升（τ ≈ ${fmt(tauBadMs, 0)}ms，需 140ms 才越过 2.0V 阈值），而调试器在释放后 20ms 就已发出 SWCLK 握手序列，芯片此时仍死锁在复位态无应答`,
          evidence: '直观拍到 SWCLK 握手包落在 NRST 尚未爬升到高电平的死区里，精准锁定 NRST 电容过大拖慢边沿。',
          discriminating: true,
        },
        {
          point: '断电拆测 NRST 对地电容容值并核查 SWDIO/SWCLK 线序',
          ref: 'GND / 排针',
          mode: '断电',
          instrument: 'LCR 镊子 + 通断档',
          reading: 'SWDIO/SWCLK 线序通断完全正确；但 C_rst 实测 9.8µF（超设计 100nF 整整 100 倍！）',
          evidence: '排除线序接反，物理锁定误贴 10µF 电容（对应网表审计 R11 规格边界）。',
          discriminating: true,
        },
        {
          point: '断电按复位按钮并松开，仅用万用表测 NRST 最终稳态电压',
          ref: 'GND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: '最终稳在 3.30V',
          evidence: '静态稳态电压正常，完全暴露不出 100ms 缓慢爬升的动态时序违例。',
          discriminating: false,
        },
        {
          point: '更换更短的 SWD 排线重试烧录',
          ref: 'SWD 排针',
          mode: '上电',
          instrument: 'ST-Link',
          reading: '依然报超时失败',
          evidence: '排线长度不是瓶颈。',
          discriminating: false,
        },
      ],
      causes: [
        'NRST 对地电容误贴为 10µF，使 10kΩ×10µF=100ms 的漫长回升沿错过调试器 SWD 握手窗口',
        'SWDIO 与 SWCLK 引脚接反',
        '芯片开启了不可逆 RDP 读保护',
        '调试器排线过长导致信号反射',
      ],
      correctCause: 0,
      fixes: [
        '将 C_rst 换回手册推荐值 100nF（配合 10kΩ 上拉 τ=1ms，满足滤波且瞬间配合调试器复位握手；若需长上电复位延时应选用专用开漏复位监控 IC 而非堆大电容）',
        '把上拉电阻改成 100Ω 继续保留 10µF 电容（会导致按键/调试器瞬间大电流放电烧触点或拉不动低电平）',
        '直接彻底拆除 NRST 上拉与电容使其裸露悬空',
        '改用串口强刷放弃 SWD 调试接口',
      ],
      correctFix: 0,
      retest: {
        condition: '换回 100nF 后，验证 ST-Link Connect Under Reset 连续 20 次烧录与热插拔按键复位波形',
        question: '哪组波形与烧录结果证明 NRST 电路兼顾抗扰与可调试性？',
        options: [
          `NRST 释放上升时间 τ≈${fmt(tauGoodMs, 0)}ms（< 2ms 越过 V_IH），无按键弹跳二次误复位，ST-Link Connect Under Reset 20/20 一次握手成功`,
          '只需常温正常上电能开机即可，不必测 Connect Under Reset',
          'NRST 上升耗时 50ms 只要偶尔能连上一次烧录就行',
          '把 NRST 脚从调试座断开，靠手工按复位键配合时机烧录',
        ],
        correctIndex: 0,
        rationale: 'MCU 复位脚典型电容为 100nF（τ≈1ms），大电容既破坏调试握手又会在按复位键时产生瞬间大放电电流损伤内部 ESD 结构与按键触点。',
      },
      formula: `RC 充电常数 τ = R_rst × C_rst；10µF 时 τ = 10kΩ×10µF = ${fmt(tauBadMs, 0)}ms（到达 0.7×VDD 需 120ms），远超调试器握手窗；改 100nF 后 τ = ${fmt(tauGoodMs, 0)}ms。`,
      falsificationNote: 'SWD 线序正确证伪接反；三通道波形实拍 SWCLK 发出时 NRST 仍处于低电平斜坡中，叠加实测 9.8µF 精准锁定电容误贴。',
    };
  })(),

  // F035
  (() => {
    return {
      domain: 'mcu',
      title: 'STM32 连得上 SWD 读 ID，但初始化 ADC/时钟瞬间即死机或读全零',
      modelFamily: 'MCU 模拟电源域 VDDA 供电与 POR/内部基准依赖模型',
      branchTag: 'VDDA 串联磁珠虚焊开路导致模拟供电域掉电',
      operatingPoint: 'STM32F1/F4（VDD=3.3V，VDDA 经 600Ω 磁珠 FB1 连至 +3V3 并配 100nF+1µF 退耦，要求 |VDD - VDDA| <= 0.3V）',
      symptom: '新板 3.3V 正常，有时能连上 SWD 读出芯片 ID，但一旦运行 ADC 校准、PLL 锁相环或内部基准，MCU 立刻卡死或 ADC 全输出 4095/0。',
      hypotheses: [
        { text: 'VDDA 串联磁珠 FB1 虚焊开路，VDDA 悬空或仅靠内部寄生二极管拖至 ~1.8V，致内部 PLL/ADC/参考源与部分复位监视电路失能', plausible: true },
        { text: 'MCU 芯片自身 ADC 外设出厂损坏', plausible: true },
        { text: '固件没有开启 ADC 外设时钟 RCC_APB2ENR', plausible: true },
        { text: 'VDDA 磁珠感量太小导致 PLL 起不来', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '上电直接测量 MCU 的 VDDA 与 VREF+ 引脚焊脚实际电压（对比 VDD 引脚）',
          ref: 'VSSA（模拟地）',
          mode: '上电',
          instrument: '万用表直流档',
          reading: 'VDD = 3.30V 正常；但 MCU 侧 VDDA 焊脚仅测得 1.72V（压差 1.58V 严重违反手册 |VDD-VDDA| <= 0.3V 规范！）',
          evidence: '一表定位电源域断裂：VDDA 并没有获得 3.3V，1.72V 是经片内钳位结构倒漏出的残压。',
          discriminating: true,
        },
        {
          point: '断电测磁珠 FB1 两端电阻及 VDDA 引脚到 VSSA 阻值',
          ref: '磁珠两端 / VSSA',
          mode: '断电',
          instrument: '万用表电阻档',
          reading: 'FB1 一端焊盘裂焊呈开路（OL，正常应 < 0.5Ω）；VDDA-VSSA 间无短路',
          evidence: '物理证实串联磁珠开路切断了 VDDA 供电，证伪固件没开时钟与芯片本身损坏。',
          discriminating: true,
        },
        {
          point: '仅测量主板 3.3V 电源主干测试点 TP_3V3',
          ref: 'GND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: '3.30V 正常',
          evidence: '只测主干电源测试点完全漏掉了磁珠后端的独立分支 VDDA！',
          discriminating: false,
        },
        {
          point: '检查固件 ADC 初始化与校准代码',
          ref: 'IDE 代码审阅',
          mode: '断电',
          instrument: '代码审阅',
          reading: '时钟使能与校准流程均按标准库配置正确',
          evidence: '排除软件忘开外设时钟。',
          discriminating: false,
        },
      ],
      causes: [
        'VDDA 串联磁珠 FB1 虚焊开路，使 VDDA 仅余 1.72V 残压，违反 |VDD-VDDA|<=0.3V 约束导致片内模拟基准、PLL 与 ADC 瘫痪',
        '软件漏开 ADC 外设时钟',
        'MCU 片内 ADC 硅片出厂不良',
        'VDDA 滤波电容容值选太大导致启动慢',
      ],
      correctCause: 0,
      fixes: [
        '重焊/更换低直流电阻磁珠 FB1（或低噪场景改用 0Ω 电阻确保同电位同步上电），复核 VDDA 旁 100nF+1µF 退耦及 VSSA 紧耦合回地',
        '修改固件跳过 ADC 校准直接读取寄存器',
        '把 VDDA 用外部另一路异步 3.3V 电源独立晚 100ms 上电',
        '直接拆除磁珠让 VDDA 悬空省成本',
      ],
      correctFix: 0,
      retest: {
        condition: '修复 FB1 后，验证上电瞬间 VDD 与 VDDA 压差曲线、PLL 满频锁定及内部基准 VREFINT 校准读数',
        question: '哪项复测能同时证明模拟电源域完好且满足上电同步规范？',
        options: [
          '示波器双通道测上电全程 |VDD - VDDA| < 50mV，稳态 VDDA=3.30V，PLL 稳锁全速，读取片内 VREFINT 折算 VDDA 在 3.30V±1.5% 内',
          '只要芯片能连上 SWD 跑流水灯即可',
          '只测主干 TP_3V3=3.30V 即可，不必碰 MCU 引脚',
          'VDDA 只要高于 2.4V 就算合格',
        ],
        correctIndex: 0,
        rationale: '几乎所有 STM32 等 MCU 都要求 VDDA 与 VDD 上电同步且稳态压差 <= 0.3V，片内 VREFINT 反推验证是绝佳闭环手段。',
      },
      formula: '本题假设的电源域约束（实际以具体型号和上电条件为准）：|V_VDD - V_VDDA| <= 0.3V 且 V_VDDA >= V_VDD；FB1 开路导致实测 V_VDD - V_VDDA = 3.30 - 1.72 = 1.58V，触发模拟域失能与潜在闩锁风险。',
      falsificationNote: '主干 TP_3V3 3.30V 极具欺骗性；直测 MCU 焊脚发现 VDDA=1.72V 叠加断电查出 FB1 开路，立即证伪软件配置与芯片坏。',
      hwSwBoundary: '硬件电源分支开路常伪装成“某外设软件初始化卡死”，排查外设必先量对应电源域引脚脚位电压。',
    };
  })(),

  // F036
  (() => {
    return {
      domain: 'mcu',
      title: '现场瞬态掉电 15ms 后 MCU 死机且片内 Flash/EEPROM 参数区被写花',
      modelFamily: 'MCU 电压-主频工作边界与 BOR 欠压复位保护模型',
      branchTag: '未使能硬件 BOR/外部监控芯片致低压跑飞误写非易失存储',
      operatingPoint: 'STM32 72MHz/168MHz 工业控制板（要求 VDD >= 2.7V 才能稳定写 Flash，使用默认出厂选项字节）',
      symptom: '现场电池抖动或主电晃电 15ms（3.3V 跌至 1.95V 又弹回 3.3V）后，板卡偶发死机不再喂狗，重启后发现用户校准参数区被改写成随机乱码。',
      hypotheses: [
        { text: '未开启 2.7V 级硬件 BOR（或外置看门狗/复位监控芯片），电压跌至 1.95V 时高于 1.8V POR 门限未复位，但低于高频稳定电压，CPU 取指跑飞误触发写入逻辑', plausible: true },
        { text: '板载外部晶振受到电网电磁辐射停振', plausible: true },
        { text: '软件算法有数组越界在正常供电下也会随机改写参数', plausible: true },
        { text: 'Flash 擦写次数已经超过 100 万次寿命耗尽', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '用程控电源在常温实验室向 3.3V 注入受控 15ms 下跌脉冲（3.3V → 1.95V → 3.3V）并同屏监控 NRST 与写入标志',
          ref: 'GND',
          mode: '上电',
          instrument: '可编程电源 + 示波器（CH1=VDD，CH2=NRST，CH3=测试IO）',
          reading: 'VDD 跌至 1.95V 时 NRST 纹丝不动保持高电平（未复位！），随后 CPU 进入异常指令流，连续注入 20 次复现 6 次死机与 2 次参数校验损坏',
          evidence: '在实验室 100% 精准复现低压未复位跑飞，证伪外部现场电磁辐射与 Flash 寿命耗尽。',
          discriminating: true,
        },
        {
          point: '读取 MCU Option Bytes 选项字节中的 BOR_LEV 配置位与外部复位电路',
          ref: 'SWD 调试器',
          mode: '上电',
          instrument: 'ST-Link Utility / CubeProgrammer',
          reading: 'BOR_LEV = OFF（出厂默认值，仅留 1.8V PDR 门限），且板卡无外部 2.93V 电压监控 IC',
          evidence: '确认 1.95V~2.70V 之间存在巨大的“无复位失控灰区”。',
          discriminating: true,
        },
        {
          point: '稳压 3.30V 下连续运行压力测试 24 小时检查参数区 CRC',
          ref: '主板日志',
          mode: '上电',
          instrument: '稳压源 + 串口日志',
          reading: '24 小时零异常、零越界、CRC 100% 正确',
          evidence: '排除纯软件常态数组越界分支。',
          discriminating: false,
        },
        {
          point: '只把供电彻底断电 5 秒再重新上电测试 50 次',
          ref: '主板',
          mode: '上电',
          instrument: '手动开关',
          reading: '彻底归零再上电全部正常',
          evidence: '彻底断电会越过 1.8V PDR 触发复位，掩盖了最致命的“跌到 1.95V 不归零又弹回”的晃电灰区。',
          discriminating: false,
        },
      ],
      causes: [
        '未启用 2.7V/2.9V 硬件 BOR 或外部电压监控 IC，导致晃电跌至 1.95V 时芯片既未复位又低于 72MHz/Flash 最低工作电压，CPU 跑飞写花存储',
        '软件存在常态内存越界写坏参数',
        'Flash 存储颗粒达到擦写寿命上限',
        '晶振停振导致存储数据丢失',
      ],
      correctCause: 0,
      fixes: [
        '在量产烧录选项字节强制使能最高级硬件 BOR（如 2.7V~2.9V 阈值），高可靠性工业板同步加外部 2.93V 精密电压监控复位芯片（如 TPS3809）+ 写存储前软件双区 CRC 与 PVD 掉电检测拦截',
        '只在 3.3V 上并一颗 10µF 电容而不开启 BOR',
        '把看门狗超时时间改长到 10 秒',
        '彻底断电 5 秒测试通过就不做晃电测试',
      ],
      correctFix: 0,
      retest: {
        condition: '开启 2.7V+ 硬件 BOR（及外置监控 IC）后，向 3.3V 注入 100 次随机深度/宽度晃电脉冲（跌至 2.4V/2.0V/1.5V，脉宽 1ms~50ms）并校验参数区双备份 CRC',
        question: '哪项晃电边界测试结果证明系统抗掉电健壮？',
        options: [
          '一旦 VDD 跌破 2.7V 监控阈值，硬件立即拉低复位并在电源稳回 2.85V+ 后延迟释放，100 次晃电测试零死机、参数区零写花、CRC 100% 完好',
          '只测试彻底断电 5 秒再上电 100 次正常即可',
          '电压跌到 2.0V 时程序偶尔继续跑不复位说明抗干扰强',
          '只要不执行写参数指令，允许 MCU 在 2.0V 死机等人工断电',
        ],
        correctIndex: 0,
        rationale: '电压掉出高频安全区必须“宁可果断硬件复位，绝不带病跑飞”，晃电灰区压测是工业品必过门禁。',
      },
      formula: '失效灰区窗口：V_PDR(1.8V) < V_dip(1.95V) < V_min_flash_clk(2.7V)；未开 BOR 时 MCU 在 0.9V 宽的灰区内无保护失控跑飞。',
      falsificationNote: '24 小时稳压零错证伪纯软件常态 Bug；实验室 3.3V→1.95V 晃电脉冲复现 NRST 未动作叠加 BOR_LEV=OFF，锁定欠压保护灰区缺失。',
      hwSwBoundary: '硬件 BOR/复位监控 IC 负责在低压瞬间硬拉死 CPU 禁止跑飞，软件双区备份 + CRC 负责万一写中途断电时可原子回滚，软硬缺一不可。',
    };
  })(),

  // F037
  (() => {
    const iClamp = (5.0 - 2.55 - 0.55) / 1.0;
    return {
      domain: 'mcu',
      title: '主板 3.3V 总电源已关闭，但 MCU 供电轨仍有 2.55V 且无法冷复位',
      modelFamily: 'GPIO 片内上钳位 ESD 二极管电源反灌模型',
      branchTag: '外部常通 5V 串口 TX 经 MCU IO 上钳位二极管倒灌 3.3V 轨',
      operatingPoint: '主板 3.3V 关闭（主开关断开），外部常通 5V USB-TTL/传感器 TX（串 1kΩ 保护电阻）持续连在 MCU UART_RX（非真正断电隔离引脚）',
      symptom: '拉断主板电源开关想给 MCU 彻底冷复位，但电源灯仍微亮，测 3.3V 轨高达 2.55V，重新合闸后部分外设处于半锁死状态。',
      hypotheses: [
        { text: '常通的外部 5V 串口 TX 空闲为高电平，电流经 MCU GPIO 内部上拉 ESD 钳位二极管倒灌进失电的 3.3V 轨将其抬至 2.55V', plausible: true },
        { text: '主板 3.3V 电源开关机械触点粘连没断开', plausible: true },
        { text: '3.3V 输出滤波大电容储电未放完', plausible: true },
        { text: '主板 GND 线断路导致万用表测出虚假 2.55V', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '主板总开关保持断开，依次测 5V 前级输入、3.3V 轨与 UART_RX 引脚电压，再拔掉外部串口排线观察 3.3V 变化',
          ref: '主板 GND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: `主板总输入为 0.00V（排除开关粘连），但 UART_RX 引脚测得 3.10V、3.3V 轨被撑在 2.55V（压差恰为片内 ESD 二极管 0.55V！）；拔掉外部串口排线瞬间，3.3V 轨 0.2 秒内归零 0.00V`,
          evidence: '总开关后端输入为 0.00V 证伪开关粘连；V_RX - V_VDD = 0.55V 且拔串口瞬间归零，铁证锁定 IO 钳位二极管反灌。',
          discriminating: true,
        },
        {
          point: '测外部串口串联 1kΩ 电阻两端压降换算反灌电流',
          ref: '电阻两端',
          mode: '上电',
          instrument: '万用表直流档',
          reading: `1kΩ 电阻外部侧 5.00V、MCU 侧 3.10V，压降 1.90V → 持续有 ${fmt(iClamp, 2)}mA 电流经片内 ESD 保护管倒灌整块 3.3V 主板`,
          evidence: '定量测出 1.9mA 倒灌电流流经本不该承载供电电流的片内 ESD 结构，既破坏冷复位又存在长期电迁移损伤风险。',
          discriminating: true,
        },
        {
          point: '保持串口连接等待 10 分钟看 3.3V 是否归零',
          ref: 'GND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: '10 分钟后依然稳在 2.55V',
          evidence: '彻底排除滤波电容自然放电慢。',
          discriminating: false,
        },
        {
          point: '断电用蜂鸣档测主板总电源开关通断',
          ref: '开关两端',
          mode: '断电',
          instrument: '万用表通断档',
          reading: '断开态 OL，闭合态 0.1Ω 完好',
          evidence: '确认电源开关正常。',
          discriminating: false,
        },
      ],
      causes: [
        '常通外部 5V 串口 TX 空闲高电平经 MCU 非隔离 GPIO 内部 ESD 上钳位二极管向断电的 3.3V 轨反灌 1.9mA，将 3.3V 撑在 2.55V',
        '主板电源开关触点粘连漏电',
        '主板去耦电容太大放不完电',
        '地线接触不良引起虚假电压',
      ],
      correctCause: 0,
      fixes: [
        '在跨电源域接口增加具备 I_off（断电局部关断隔离）特性的双向缓冲/电平转换芯片（如 SN74LVC1T45/2T45）或数字隔离器/光耦，彻底阻断断电反灌（对应网表审计 R06 理念）',
        '在 3.3V 电源轨对地焊一颗 50Ω 大功率泄放电阻硬把反灌压低',
        '去掉串联的 1kΩ 电阻改用 0Ω 直连以减少压降',
        '要求现场维护人员每次重启必须手动拔掉所有通信线',
      ],
      correctFix: 0,
      retest: {
        condition: '加入带 I_off 断电高阻隔离的 74LVC2T45（A 侧跟主板 3.3V，B 侧跟外设 5V）后，断开主板总电源而保持外部 5V 串口持续发数',
        question: '哪组复测读数证明跨电源域零反灌？',
        options: [
          '主板断电瞬间 3.3V 轨干净跌至 0.00V，MCU RX 引脚 0.00V，缓冲器 I_off 反灌漏流 < 5µA；主板重上电后串口通信立刻恢复正常',
          '主板断电后 3.3V 降到 1.2V 以下外设不亮灯就算合格',
          '拔掉串口时 3.3V 为 0V 即可，不用插着串口测断电',
          '只在主板通电状态下测串口通信不丢包即可',
        ],
        correctIndex: 0,
        rationale: 'I_off 器件在任一侧 VCC=0V 时输出自动进入真高阻，避免任何跨电源域信号反灌导致寄生上电死锁与器件损伤。',
      },
      formula: `I_backfeed = (V_ext - V_VDD_ghost - V_ESD) / R_ser = (5.0 - 2.55 - 0.55) / 1kΩ = ${fmt(iClamp, 2)}mA；虽未立刻烧芯片，但已把整条 3.3V 轨撑进亚稳态死锁区。`,
      falsificationNote: '前级输入 0.00V 证伪开关粘连；10 分钟不降证伪电容储电；测得 V_RX-V_VDD=0.55V 且拔线即刻归零，锁定 GPIO 钳位反灌。',
    };
  })(),

  // F038
  (() => {
    const vDrop = 6e-9 * (8 * 12e-3 / 1e-9);
    return {
      domain: 'mcu',
      title: 'MCU 168MHz 同时翻转 8 路高速推挽 IO 时随机 HardFault，降频到 24MHz 正常',
      modelFamily: '同步开关噪声（SSN）电源回路电感压降模型 ΔV = L·di/dt',
      branchTag: 'MCU VDD 焊盘缺失就近 100nF 高频退耦，瞬态局部塌陷 580mV',
      operatingPoint: 'STM32F4 168MHz 驱动 8 路并行总线（高速压摆率，单路峰值 12mA/ns，板边带 10µF 电解电容）',
      symptom: '低频 24MHz 或逐位慢翻 IO 时极其稳定；切到 168MHz 全速且 8 路数据总线同步由 0→1 翻转瞬间，芯片偶发 PLL 失锁与 HardFault 复位。',
      hypotheses: [
        { text: 'MCU VDD/VSS 脚旁缺少就近 100nF 低 ESL 陶瓷退耦电容，8 路高速同步翻转 di/dt 在长走线 6nH 电感上打出 580mV 局部电压深坑导致 PLL/内核异常', plausible: true },
        { text: '168MHz 下软件 Flash 等待周期（Wait States）配置太小导致取指错', plausible: true },
        { text: '3.3V LDO 稳态带载电流超限保护', plausible: true },
        { text: '168MHz 超出了铜走线的直流导电极限', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '用最短同轴地弹簧紧贴 MCU VDD 与相邻 VSS 引脚焊盘，在 8 路 IO 同步翻转沿触发抓局部 VDD 瞬态塌陷',
          ref: 'MCU 相邻 VSS 焊脚',
          mode: '上电',
          instrument: '示波器（>=200MHz 带宽 + 短地弹簧，AC/DC 耦合）',
          reading: `板边 10µF 电容处纹波仅 15mV，但紧贴 MCU VDD-VSS 焊盘测到深达 -${fmt(vDrop * 1000, 0)}mV、宽 12ns 的高频尖峰下陷（局部瞬间跌至 2.72V 以下），与 8 路翻转严格同步`,
          evidence: '板边稳如直线而芯片脚下陷 580mV，一锤定音锁定高频局部退耦缺失引发的 SSN 同步开关噪声。',
          discriminating: true,
        },
        {
          point: '在每对 VDD/VSS 引脚 2mm 内飞焊补齐 0402 100nF X7R 退耦电容（且保持相同 168MHz 固件不动），复测焊盘 VDD 与压力运行',
          ref: 'MCU 相邻 VSS 焊脚',
          mode: '上电',
          instrument: '示波器短地弹簧 + 压力测试',
          reading: '不改一行固件代码，局部 VDD 塌陷从 -580mV 瞬间收敛至 -45mV，168MHz 满载连续 2 小时零 HardFault',
          evidence: '未动软件 Wait States 仅补退耦即彻底根治，100% 证伪固件配置错误与 LDO 稳态电流不足（对应网表审计 R05）。',
          discriminating: true,
        },
        {
          point: '用万用表测 3.3V LDO 输出端直流电压与总电流',
          ref: 'GND',
          mode: '上电',
          instrument: '万用表',
          reading: '3.30V，稳态电流仅 68mA（LDO 额定 500mA）',
          evidence: '排除 LDO 稳态过载，但万用表完全抓不到 12ns 局部塌陷。',
          discriminating: false,
        },
        {
          point: '核对代码中 Flash Latency 寄存器配置',
          ref: '代码审阅',
          mode: '断电',
          instrument: 'IDE',
          reading: '168MHz @ 3.3V 已正确设为 5 Wait States',
          evidence: '排除软件 Flash 等待周期配置错误。',
          discriminating: false,
        },
      ],
      causes: [
        'MCU 每对 VDD/VSS 旁缺少就近低 ESL 100nF 陶瓷退耦电容，8 路高速同步翻转 di/dt 在电源走线电感上打出 580mV 局部下陷致内核/PLL 异常',
        '软件 Flash 等待周期配置不足导致高频取指错误',
        '3.3V LDO 稳态电流不够用',
        '芯片主频寄存器设置错误超频运行',
      ],
      correctCause: 0,
      fixes: [
        '在 PCB 每对 VDD/VSS 引脚旁 2mm 内各就近布置 0402 100nF 低 ESL 陶瓷电容（双过孔短回地平面），并结合需求合理下调非高速 IO 的 GPIO 压摆率（OSPEEDR）',
        '在板卡角落 5cm 外再焊一颗 1000µF 大电解电容',
        '永久把系统主频降回 24MHz 掩盖问题',
        '关闭 MCU HardFault 异常中断忽略出错',
      ],
      correctFix: 0,
      retest: {
        condition: '补齐就近 100nF 退耦后，在 168MHz + 8 路全最高速同步翻转 + 最低供电边界 3.0V 下用短地弹簧测 MCU 引脚 VDD 塌陷',
        question: '哪项高频动态复测才算真正过关？',
        options: [
          '紧贴 MCU VDD-VSS 焊盘短地弹簧全带宽测得同步翻转塌陷 < 80mVpp，3.0V 下限连续百万次全总线翻转零 PLL 失锁与零 HardFault',
          '在板边 10µF 电容处测纹波 < 20mV 即可',
          '万用表直流档显示 MCU VDD=3.30V 且跑 1 分钟不死机即可',
          '只在单路 IO 慢速翻转时测得正常即可',
        ],
        correctIndex: 0,
        rationale: '高频去耦验收必须在最靠近芯片焊盘的引脚处用短地弹簧测瞬态下陷，板边测试点根本看不到封装引脚处的 ΔV=L·di/dt。',
      },
      formula: `ΔV_SSN = L_path × N × (di/dt) = 6nH × (8 × 12mA/ns) = ${fmt(vDrop * 1000, 0)}mV 局部瞬间深坑；每脚就近 0402 100nF 将高频回路电感降至 < 0.8nH，瞬态塌陷压至 < 60mV。`,
      falsificationNote: '板边仅 15mV 而引脚处 -580mV 尖坑直接揭示空间寄生电感效应；不改一行代码仅就近补 100nF 即零死机，彻底证伪软件 Wait States 与 LDO 稳态不足。',
      hwSwBoundary: '硬件退耦决定瞬态供电底线；同时固件应按实际总线速率合理配置 GPIO 压摆率（OSPEEDR），避免不必要的高速 di/dt 加剧 SSN 与 EMI。',
    };
  })(),

  // F039
  (() => {
    return {
      domain: 'mcu',
      title: '首版烧录一次新固件后 SWD 彻底失联，电源时钟均正常',
      modelFamily: '软硬件故障边界模型（SWD 引脚复用锁死 vs 硬件损坏）',
      branchTag: '新固件误将 PA13/PA14 配成普通 GPIO 且调试座未引出 NRST',
      operatingPoint: 'STM32 最小系统（VDD=3.3V、晶振正常、4 线 SWD 调试座引出 3V3/GND/SWDIO/SWCLK）',
      symptom: '板卡第一次烧录用户测试固件完全顺畅，复位后新固件 LED 也在正常闪烁，但从此以后无论换几个 ST-Link 都再也连不上 SWD，报 No Target Connected。',
      hypotheses: [
        { text: '新固件在初始化代码里误将 PA13(SWDIO)/PA14(SWCLK) 配置成了普通 GPIO 或进入了停机低功耗模式，且调试座缺 NRST 无法硬复位接入', plausible: true },
        { text: '首次烧录时静电 ESD 击穿了 MCU 的 SWDIO/SWCLK 引脚', plausible: true },
        { text: '新固件把 3.3V 电源短路导致无法再连接', plausible: false },
        { text: 'ST-Link 排线在烧完第一次后刚好断线', plausible: true },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '手工按住板卡物理复位键不松手（保持 NRST=0V，屏蔽所有用户代码），在调试器选择 Connect Under Reset 点连接的同时松开复位键',
          ref: '板卡 NRST 按键与 SWD 口',
          mode: '上电',
          instrument: 'ST-Link + 示波器监控 PA13/PA14',
          reading: '不按复位时示波器见 PA13 被持续拉死在 0.00V（普通 GPIO 输出低）；按住复位键配合 Connect Under Reset 瞬间一次读出芯片 IDCODE 并成功擦除恢复！',
          evidence: '按住硬件复位禁止用户代码运行后 SWD 立即恢复正常通信，100% 证伪 ESD 击穿与排线断线，锁定固件误复用 PA13/PA14。',
          discriminating: true,
        },
        {
          point: '断电用万用表二极管档测 PA13/PA14 对 GND 保护管压降与排线通断',
          ref: 'GND',
          mode: '断电',
          instrument: '万用表二极管档',
          reading: 'PA13/PA14 反向对 GND 保护二极管压降均为 0.54V（对称完好，无 ESD 短路/开路），调试排线导通 0.2Ω 正常',
          evidence: '硬件硅片引脚与线缆 100% 完好，将矛头彻底收束到固件接管了调试引脚。',
          discriminating: true,
        },
        {
          point: '测 3.3V 电压与用户 LED 闪烁状态',
          ref: 'GND',
          mode: '上电',
          instrument: '万用表 + 目视',
          reading: '3.30V 正常，用户 LED 按新固件 1Hz 正常闪烁',
          evidence: '说明 MCU 核心运行良好，并非死机或供电短路。',
          discriminating: false,
        },
        {
          point: '直接换一块全新 STM32 芯片吹焊上去再烧同一份固件',
          ref: '主板',
          mode: '断电',
          instrument: '热风枪盲目换芯片',
          reading: '新芯片烧完同一份固件后立刻再次变“砖”无法连接！',
          evidence: '典型不做软硬件隔离就盲目换料的惨痛教训：新芯片依然会被同一段误配置代码锁死调试口。',
          discriminating: false,
        },
      ],
      causes: [
        '新固件将 PA13/PA14 复用功能覆盖成普通 GPIO（或未保留 Serial Wire 调试配置），叠加调试座漏引 NRST 导致常规模式无法二次接入',
        'ESD 静电击穿了 SWDIO/SWCLK 内部缓冲器',
        '烧录排线断裂开路',
        '首次烧录损坏了内部 Flash 控制器',
      ],
      correctCause: 0,
      fixes: [
        '软件端修复引脚初始化保留 PA13/PA14 为 SWD（且低功耗/休眠前留调试恢复窗），硬件改版在 SWD 调试接口补齐第 5 线 NRST 以支持自动化 Connect Under Reset',
        '每次修改完固件都吹换一颗新 STM32 芯片',
        '把 PA13/PA14 直接串接 10kΩ 电阻保护防固件改写',
        '去掉板卡上的复位按钮以简化电路',
      ],
      correctFix: 0,
      retest: {
        condition: '修复固件配置并补引 NRST 调试线后，连续 10 次烧录、复位并测试低功耗睡眠态下的 Connect Under Reset 抢救接入',
        question: '哪项软硬件联合验证才彻底杜绝“烧一次就变砖”？',
        options: [
          '固件运行态直接 SWD 联机 10/10 成功，且即使故意烧入关闭 SWD/进 Stop 模式的测试程序，5 线 SWD（含 NRST）在 Connect Under Reset 下仍能 100% 擦除救回',
          '只要第一块板卡能连上一次就算修好了',
          '不补引 NRST，只靠口头叮嘱软件工程师别改 PA13/PA14',
          '把 4 线 SWD 速度降到 10kHz 即可绕过被复用的引脚',
        ],
        correctIndex: 0,
        rationale: '硬件接口必须引出 NRST 为软件误配置/低功耗模式兜底，软硬件双保险才是成熟工程实践。',
      },
      formula: '硬件引脚完好判据：断电二极管档黑表笔接 VDD、红表笔接 IO 及红表笔接 GND、黑表笔接 IO 在本例样板对应钳位结呈约 0.54V，部分耐压脚没有上钳位；本题芯片复位时 SWD 引脚恢复调试功能。钳位读数只能辅助排查短路，应与同型号良板对照。',
      falsificationNote: '二极管档对称 0.54V 证伪 ESD 击穿；按住复位键屏蔽固件后 SWD 瞬间握手成功，清晰划定“软件误复用引脚 + 硬件缺 NRST 线”双因。',
      hwSwBoundary: '经典硬件-软件边界题：盲目热风枪换芯片无法解决软件锁口；按住物理复位键 + 二极管档测脚是快速定界铁律。',
    };
  })(),

  // F040
  (() => {
    const vOh = 3.3 - 0.058 * 24;
    return {
      domain: 'mcu',
      title: 'MCU 单脚直驱 4 颗并联 LED，高电平跌至 1.91V 且芯片温升异常',
      modelFamily: 'CMOS 推挽输出内阻压降与单脚最大灌/拉电流模型',
      branchTag: '单 GPIO 拉电流 58mA 远超 20mA 绝对上限致输出塌陷',
      operatingPoint: '3.3V MCU 推挽 GPIO（单脚额定 I_max=20mA，片内 PMOS 导通内阻 R_pmos≈24Ω），直接并行驱动 4 颗红光 LED（各串 10Ω 限流，Vf=1.8V）',
      symptom: '板卡用 1 根 GPIO 控制 4 颗状态指示 LED 同时亮起，发现灯光暗淡、实测 GPIO 输出高电平仅 1.91V（非 3.3V），且同时用该脚回读/分接给另一逻辑门时误判低电平。',
      hypotheses: [
        { text: '4 颗并联 LED 总拉电流冲高到 ~58mA，远超单脚 20mA 规格上限，片内 PMOS 约 24Ω 内阻产生 1.39V 压降将 V_OH 拽低至 1.91V', plausible: true },
        { text: '3.3V 主电源被 LED 拉塌陷到了 1.91V', plausible: true },
        { text: 'MCU 固件误将该引脚配置成了带弱上拉的输入模式', plausible: true },
        { text: '红光 LED 反向漏电流把高电平拉低了', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '亮灯态同时测 MCU VDD 脚、GPIO 焊脚电压，并串联测进入 4 颗 LED 的总电流',
          ref: 'GND',
          mode: '上电',
          instrument: '万用表直流电压档 + 电流档',
          reading: `VDD 稳在 3.30V（排除主电源塌陷），但 GPIO 引脚输出仅 ${fmt(vOh, 2)}V，流向 LED 总电流实测 58mA（单脚绝对上限仅 20mA！，若为弱上拉输入不可能输出 58mA）`,
          evidence: '58mA 大拉电流同时证伪“主电源塌陷”与“配置成弱上拉输入”，精准吻合片内 PMOS 过载压降公式。',
          discriminating: true,
        },
        {
          point: '断开 LED 支路（空载）复测同一 GPIO 输出高电平',
          ref: 'GND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: '空载立刻恢复 3.29V 满幅高电平',
          evidence: '确认推挽输出级尚未彻底烧毁，纯属严重超流负载把 V_OH 拖垮。',
          discriminating: true,
        },
        {
          point: '核对 LED 限流电阻阻值',
          ref: '电阻两端',
          mode: '断电',
          instrument: '万用表电阻档',
          reading: '每路仅串 10Ω（4 路并联等效 2.5Ω，几乎毫无限流作用）',
          evidence: '揭示为何电流冲到 58mA 超标。',
          discriminating: false,
        },
        {
          point: '读取 GPIO MODER/OTYPER 寄存器',
          ref: 'SWD 调试器',
          mode: '上电',
          instrument: '调试器',
          reading: '正确配置为推挽输出高电平',
          evidence: '进一步排除固件配置错误。',
          discriminating: false,
        },
      ],
      causes: [
        '单颗 GPIO 直接拉 4 颗仅串 10Ω 的并联 LED，产生 58mA 严重超限电流，片内 PMOS 内阻 24Ω 压降 1.39V 拉垮高电平并危及端口键合线',
        '3.3V 主电源功率不足被拉低到 1.91V',
        '固件误将 GPIO 设成输入弱上拉',
        'LED 焊反造成短路',
      ],
      correctCause: 0,
      fixes: [
        '增加小信号低边 NMOS（如 2N7002/AO3400）或 NPN 做功率缓冲驱动 4 颗 LED（由 3.3V/5V 电源轨直接供电并核算每路限流电阻如 150Ω 控流 10mA/颗），使 MCU 单脚电流 < 1mA',
        '把 4 颗 LED 的 10Ω 电阻全部改成 0Ω 提升亮度',
        '改用软件 PWM 100% 占空比输出',
        '只要 LED 还亮着就不做整改，忽略 58mA 超标',
      ],
      correctFix: 0,
      retest: {
        condition: '改用小 NMOS 缓冲驱动并换 150Ω/路限流电阻后，在所有指示灯全亮 + 85°C 高温下测 GPIO 电压、单脚电流与单路 LED 电流',
        question: '哪组复测指标符合 MCU 引脚安全降额设计？',
        options: [
          'GPIO 稳态输出 3.29V（拉电流 < 0.5mA，远低于单脚/整组端口电流上限），4 路 LED 各稳定 10mA 亮度均匀，MOSFET 压降 < 50mV 且无温升',
          '只要把 MCU 换一个相邻 GPIO 继续直推 58mA 就能撑更久',
          '只要 LED 亮度够用，GPIO 输出 2.2V 即可接受',
          '用 2 颗 GPIO 短接并联起来共同直推 58mA 省掉三极管',
        ],
        correctIndex: 0,
        rationale: '功率负载（含多颗大电流 LED）必须经外部开关管由电源轨驱动，绝不能长期超单脚/总 VDD 电流上限，更不可把两颗推挽 GPIO 硬并防止翻转时差直通。',
      },
      formula: `V_OH = VDD - I_OH × R_pmos = 3.30 - 0.058 × 24 = ${fmt(vOh, 2)}V；芯片内部该脚功耗 P = 0.058² × 24 = 81mW 集中于单脚焊盘与金属互连，长期运行易电迁移烧毁。`,
      falsificationNote: 'VDD 稳 3.30V 证伪主电源塌陷；实测 58mA 大电流证伪弱上拉输入；空载立即回到 3.29V 铁证锁定 GPIO 严重过载压降。',
    };
  })(),
];

// ============================================================================
// 4. 通信 Comm (15 题: F041 - F055)
// ============================================================================

const COMM_CASES: RawCase[] = [
  // F041
  (() => {
    const trBad = phys.i2cRiseNs(10000, 180);
    const trGood = phys.i2cRiseNs(1500, 180);
    return {
      domain: 'comm',
      title: 'I2C 100kHz 正常，提速至 400kHz 频繁 NACK 与数据位读错',
      modelFamily: 'I2C 开漏 RC 上升时间模型 t_r = 0.8473 · R_pu · C_bus',
      branchTag: '10kΩ 上拉配 180pF 总线电容致上升沿 1.52µs 远超 300ns 上限',
      operatingPoint: '3.3V I2C 总线挂 6 颗传感器 + 25cm 排线（总容 C_bus=180pF），使用 10kΩ 上拉电阻，切至 400kHz Fast Mode（要求 t_r <= 300ns）',
      symptom: '100kHz 标准模式下收发 100% 稳定；软件将 SCL 提速至 400kHz 后，总线频繁出现 NACK、数据最高位误读为 0。',
      hypotheses: [
        { text: '10kΩ 上拉对 180pF 总线电容的 RC 上升时间达 1.52µs，400kHz 半周期仅 1.25µs，波形变成锯齿根本爬不到 V_IH(0.7×VDD)', plausible: true },
        { text: '挂接的 6 颗传感器里有一颗最高只支持 100kHz 协议', plausible: true },
        { text: 'I2C 从机地址软件写错导致 NACK', plausible: true },
        { text: '400kHz 频率太高发生了严重微波传输线反射', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '400kHz 通信时用 ×10 高阻探头抓取 SCL 与 SDA 实际波形及 30%→70% 上升时间 t_r',
          ref: 'GND',
          mode: '上电',
          instrument: '示波器双通道（500ns/div）',
          reading: `SCL 与 SDA 退化成严重钝角锯齿波，实测上升时间 t_r ≈ ${fmt(trBad, 0)}ns（400kHz 规范上限 300ns！），高电平尖峰勉强只爬到 2.05V 低于 0.7×3.3V=2.31V 门限`,
          evidence: '物理波形未达高电平逻辑门限就直接被下一拍拉低，直接锁定 RC 上拉太弱（证伪地址写错和仅靠猜测芯片不支持）。',
          discriminating: true,
        },
        {
          point: '将 R_pu 由 10kΩ 更换为 1.5kΩ（保持 6 颗传感器与 400kHz 固件不变）复测波形与误码率',
          ref: 'GND',
          mode: '上电',
          instrument: '示波器 + 通信日志',
          reading: `t_r 由 ${fmt(trBad, 0)}ns 骤降至 ${fmt(trGood, 0)}ns（<300ns），方波高电平稳达 3.28V、低电平 V_OL=0.18V，400kHz 连续 10 万帧 0 NACK`,
          evidence: '不改从机和代码仅减小上拉电阻即零误码，100% 排除从机仅支持 100kHz 的分支。',
          discriminating: true,
        },
        {
          point: '用数字逻辑分析仪（默认固定 1.5V 阈值）抓 400kHz 时序',
          ref: 'GND',
          mode: '上电',
          instrument: '普通数字逻辑分析仪',
          reading: '逻辑分析仪把爬到 2.05V 的锯齿波当成了漂亮方波，看不出上升沿超标！',
          evidence: '重要工程教训：排查 I2C/SPI 电气层故障必须看示波器模拟波形，逻辑分析仪会掩盖严重模拟畸变。',
          discriminating: false,
        },
        {
          point: '断电测 R_pu 上拉电阻阻值',
          ref: '3.3V 与 SCL/SDA',
          mode: '断电',
          instrument: '万用表电阻档',
          reading: '实测 10.0kΩ',
          evidence: '确认上拉电阻确实阻值过大（对应网表审计 R04 的高速边界核算）。',
          discriminating: false,
        },
      ],
      causes: [
        '10kΩ 上拉电阻配 180pF 总线电容导致 t_r=1.52µs 远超 400kHz 上限 300ns，波形呈锯齿未爬过 0.7×VDD 高电平门槛',
        '从机地址配置错误导致 NACK',
        '某颗传感器仅支持 100kHz 模式',
        '25cm 排线在 400kHz 产生射频传输线驻波反射',
      ],
      correctCause: 0,
      fixes: [
        '按 R_pu_max = t_r_max / (0.8473×C_bus) 且 R_pu_min = (VDD - V_OL)/I_OL 计算合规窗口（本例 1.2kΩ~1.8kΩ，取 1.5kΩ），并尽量缩短走线降低 C_bus',
        '把 R_pu 改小到 100Ω 追求极致陡峭上升沿',
        '在 SCL 和 SDA 上各加一颗 1nF 滤波电容滤毛刺',
        '直接把 10kΩ 电阻全部拆除靠 MCU 内部 40kΩ 弱上拉',
      ],
      correctFix: 0,
      retest: {
        condition: '改用 1.5kΩ 上拉后，在挂满全部 6 颗从机 + 最高 85°C 高温下测 400kHz t_r、t_f、V_IH 及最弱从机回 ACK 时的 V_OL',
        question: '为什么减小上拉电阻后必须同时复测最弱从机应答位（ACK）的 V_OL？',
        options: [
          '减小 R_pu 虽然加快上升沿，但会增大低电平灌电流 I_OL=VDD/R_pu（1.5kΩ 时 2.2mA），必须核验实测 t_r<=300ns 且所有从机 ACK 位 V_OL <= 0.4V 才算上下界双达标',
          '只要示波器看到上升沿变陡就行，低电平 V_OL 不受上拉电阻影响',
          '只需用逻辑分析仪解码出正确地址即可验收',
          '只要 100kHz 通过测试，400kHz 就无需复测波形',
        ],
        correctIndex: 0,
        rationale: 'I2C 上拉电阻设计永远是上下界双约束：上限卡 t_r <= 300ns（C_bus 决定），下限卡灌电流不把最弱开漏从机的 V_OL 抬超 0.4V。',
      },
      formula: `t_r(30%-70%) = 0.8473 × R_pu × C_bus；R=10kΩ 时 t_r = ${fmt(trBad, 0)}ns > 300ns；改 R=1.5kΩ 后 t_r = ${fmt(trGood, 0)}ns < 300ns，同时 I_OL = 3.3/1.5k = 2.2mA <= 3mA 满足规范。`,
      falsificationNote: '示波器模拟波形实拍 1.52µs 锯齿波爬不到 2.31V；仅改 R_pu=1.5kΩ 即 10 万帧零错，彻底证伪从机限速与软件地址错误。',
    };
  })(),

  // F042
  (() => {
    const rEq = 2200 / 4;
    const iOl = 3300 / (rEq + 290); // mA, include the slave in the DC path
    const vOl = iOl * 290 / 1000;
    return {
      domain: 'comm',
      title: '多模块并联 I2C 后全总线无 ACK，示波器见低电平被抬高至 1.14V',
      modelFamily: 'I2C 多节点上拉并联等效阻抗与 V_OL 灌电流模型',
      branchTag: '4 个成品模块各带 2.2kΩ 上拉并联成 550Ω 压垮从机拉低能力',
      operatingPoint: '3.3V I2C 总线接入 4 个外购传感器成品小模块（各模块独立自带板载上拉电阻，假定弱从机下拉等效 290Ω，输入低电平上限 0.99V）',
      symptom: '单独接任意 1 个模块通信均 100% 正常；将 4 个模块同时挂到同一 I2C 总线上后，地址都不冲突，但主机收不到任何从机的 ACK 应答。',
      hypotheses: [
        { text: '4 个模块各带 2.2kΩ 上拉并联后总等效上拉跌至 550Ω，低电平灌电流增至 3.93mA 把从机开漏输出 V_OL 抬高到 1.14V（高于 0.3×VDD 逻辑 0 上限），主机识别不到 ACK', plausible: true },
        { text: '4 个模块里有 2 个 I2C 从机地址撞车', plausible: true },
        { text: '4 个模块把 3.3V 电源拉垮掉电', plausible: true },
        { text: 'I2C 协议物理上最多只允许挂 3 个从机设备', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '4 模块同挂时用示波器观察主机第 9 位时钟（ACK 位）期间 SDA 低电平绝对电压',
          ref: 'GND',
          mode: '上电',
          instrument: '示波器直流耦合（展宽第 9 拍 ACK）',
          reading: `主机发数据位时 SDA 低电平约 0.32V（MCU 驱动强），但到第 9 拍从机拉低应答 ACK 时，SDA 仅被拉到 ${fmt(vOl, 2)}V（呈明显高台阶，高于 MCU V_IL=0.99V，进入不确定区，本例主机读作 NACK）`,
          evidence: '从机确实在努力拉低应答（排除地址撞车或沉默），但被过强上拉拽在 1.14V 半空台阶，完美命中灌电流过载。',
          discriminating: true,
        },
        {
          point: '断电测总线上 SDA/SCL 对 3.3V 轨的并联等效上拉电阻',
          ref: '3.3V 电源轨',
          mode: '断电',
          instrument: '万用表电阻档',
          reading: `实测等效 R_pu_eq = ${fmt(rEq, 0)}Ω（4 颗 2.2kΩ 并联），对应灌电流高达 ${fmt(iOl, 1)}mA（超过本例从机在指定 VOL 下的 3mA 保证值）`,
          evidence: '量化定位 4 组重复上拉叠加把总阻值压到 550Ω。',
          discriminating: true,
        },
        {
          point: '测 4 模块同挂时的 3.3V 供电电压',
          ref: 'GND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: '3.29V 正常',
          evidence: '排除电源被拉垮。',
          discriminating: false,
        },
        {
          point: '逐个单独上电扫地址确认 4 个模块地址',
          ref: 'I2C 总线',
          mode: '上电',
          instrument: '主机扫描日志',
          reading: '分别为 0x40、0x44、0x50、0x68，互不冲突',
          evidence: '排除从机地址冲突分支。',
          discriminating: false,
        },
      ],
      causes: [
        '4 个模块均自带 2.2kΩ 上拉电阻，并联后等效仅 550Ω、灌电流 3.93mA 超标，将弱开漏从机 ACK 低电平 V_OL 抬至 1.14V 被主机误判 NACK',
        '模块间存在 I2C 7 位地址冲突',
        '4 个模块功耗过大拉低 3.3V 轨',
        'I2C 总线负载电容超 400pF 导致低电平变高',
      ],
      correctCause: 0,
      fixes: [
        '整条 I2C 总线仅在主控侧保留唯一一组核算好的上拉电阻（如 2.2kΩ，核对总线电容和上升时间），拆除其余 3 个子模块上的冗余上拉电阻',
        '在主板再并联一组 2.2kΩ 电阻加强信号驱动',
        '把 I2C 速率降到 10kHz 但保留 4 组并联上拉',
        '将 MCU 软件里把 SDA 改成推挽输出模式强拉低',
      ],
      correctFix: 0,
      retest: {
        condition: '拆除 3 组冗余上拉仅留单一 2.2kΩ 后，4 模块同挂并在 400kHz 下逐一核查每个从机 ACK 位的 V_OL 与上升沿 t_r',
        question: '哪组波形数据说明全部 4 个模块上下限电气裕量达标？',
        options: [
          '断电等效上拉 2.2kΩ（I_OL≈1.33mA）；示波器见 4 个从机各自 ACK 位 V_OL 均 <= 0.40V（远低于 0.99V V_IL），同时 t_r <= 250ns 且满负荷零 NACK',
          '只要把速率降到 10kHz 偶尔能读出数据即可',
          '只要主控发地址那 8 拍的低电平低于 0.4V，不管第 9 拍从机 ACK 台阶',
          '只要 4 个模块各保留 10kΩ 上拉且不测波形即可',
        ],
        correctIndex: 0,
        rationale: '主控与从机开漏下拉能力常差数倍，ACK 位（第 9 拍）是由从机拉低的，因此 V_OL 验收必须盯着每个从机的 ACK 台阶电压。',
      },
      formula: `R_eq = 2.2kΩ / 4 = ${fmt(rEq, 0)}Ω；I_OL = 3.3V / (550 + 290)Ω = ${fmt(iOl, 1)}mA；弱从机导通内阻 ~290Ω 时 V_OL = 3.93mA×290Ω = ${fmt(vOl, 2)}V > 0.3×3.3V(0.99V)，高台阶被主机判为 NACK。`,
      falsificationNote: '单测 4 地址互异且 3.29V 正常证伪地址冲突与电源跌落；第 9 拍 ACK 台阶高达 1.14V + 实测 R_eq=550Ω 锁定冗余上拉并联超流。',
    };
  })(),

  // F043
  (() => {
    return {
      domain: 'comm',
      title: 'MCU 异常复位重启后 I2C 永久报 BUS BUSY，实测 SCL=3.3V、SDA=0.08V',
      modelFamily: 'I2C 开漏线与总线死锁状态机模型',
      branchTag: '主机在从机发数据 0 期间复位，从机持续等待时钟锁死 SDA',
      operatingPoint: '3.3V I2C EEPROM/传感器（无独立复位脚），主机看门狗复位发生在读字节第 4 bit 从机输出 0 瞬间',
      symptom: '平时通信完全正常；只要发生看门狗复位或按 MCU 复位键，重启后软件每次调用 I2C 初始化均报 BUSY 失败，必须整板彻底断电才能恢复。',
      hypotheses: [
        { text: '主机在读周期中途异常复位，从机状态机停在输出数据位 0 上持续拉低 SDA 等待剩余 SCL 时钟，主机重启后检测到 SDA=0 误判总线被占用死锁', plausible: true },
        { text: 'EEPROM 芯片受 ESD 击穿把 SDA 引脚永久烧短路到地', plausible: true },
        { text: 'SDA 上拉电阻虚焊开路导致 SDA 永远为 0V', plausible: true },
        { text: 'MCU 的 I2C 硬件外设模块存在硅片永久损坏', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '复现死锁态后，测 SCL、SDA 静态直流电压并检查 SDA 上拉电阻两端压降',
          ref: 'GND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: 'SCL=3.30V，SDA=0.08V；SDA 上拉电阻 2.2kΩ 电源端 3.30V、总线端 0.08V（压降 3.22V → 有 1.46mA 电流被某器件主动灌地，非上拉开路！）',
          evidence: '上拉电阻流过 1.46mA 证明电阻完好，确实有开漏器件正主动拉死 SDA；断电重启能恢复证伪永久 ESD 击穿。',
          discriminating: true,
        },
        {
          point: '不给从机断电，临时将 MCU SCL/SDA 切为软件开漏 GPIO，由主机在 SCL 上发出 9 个时钟脉冲 + 1 个 STOP 时序后观察 SDA',
          ref: 'GND',
          mode: '上电',
          instrument: '示波器双通道（CH1=SCL，CH2=SDA）',
          reading: '发出第 5 个 SCL 脉冲时，从机走完剩余 bit 立即松手释放 SDA 回弹至 3.30V，随后发 STOP 通信瞬间恢复正常',
          evidence: '发够 <=9 个 SCL 脉冲从机即刻释放 SDA，铁证锁定从机状态机卡死引起的总线死锁（典型软硬件协同机理）。',
          discriminating: true,
        },
        {
          point: '整板彻底断电 5 秒再上电观察是否恢复',
          ref: '主板',
          mode: '上电',
          instrument: '电源开关',
          reading: '彻底掉电后从机上电复位，通信恢复',
          evidence: '排除永久硬件烧毁，但无法区分是 MCU 内部 I2C 控制器卡死还是从机拉死 SDA。',
          discriminating: false,
        },
        {
          point: '在死锁态反复调用 MCU 硬件 I2C 外设软件复位寄存器（SWRST）',
          ref: '固件调试',
          mode: '上电',
          instrument: '调试器',
          reading: '只复位 MCU 内部 I2C 外设完全无效，SDA 依然死在 0.08V',
          evidence: '独立证伪“MCU 外设状态机卡死”，因为拉低 SDA 的是从机而非主机。',
          discriminating: false,
        },
      ],
      causes: [
        '主机中途复位使从机停留在输出 bit=0 态并持续拉低 SDA 等待剩余时钟，导致重启后 I2C 线与总线永久死锁',
        'SDA 上拉电阻虚焊开路',
        'EEPROM SDA 引脚被静电击穿对地短路',
        'MCU 内部 I2C 外设硬件损毁',
      ],
      correctCause: 0,
      fixes: [
        '软件端在每次 I2C 初始化/超时错误前先将 SCL/SDA 切开漏 GPIO 检测 SDA=0 时发出最多 9 个 SCL 脉冲 + 1 个 STOP 释放从机；高可靠硬件改版可对无复位脚从机配电源开关或支持复位脚的 I2C 多路器/从机',
        '把 SDA 上拉电阻减小到 220Ω 试图强行拉高总线',
        '发现死锁时只调用 MCU 的 I2C 外设寄存器复位',
        '把所有通信速率降到 10kHz 期望避免复位撞期',
      ],
      correctFix: 0,
      retest: {
        condition: '加入 9-clock+STOP 总线自恢复机制后，在从机读周期第 1~8 bit 任意时刻随机注入 50 次硬件复位脉冲做压力测试',
        question: '哪项压力测试证明 I2C 死锁隐患已根治？',
        options: [
          '连续 50 次在读周期中强行打断复位 MCU，每次重启后软件自动检测 SDA=0 并发出 <=9 个 SCL+STOP 成功释放总线，0 次卡死、无需断电恢复',
          '正常不复位时连续读 1000 次成功即可',
          '只测试写周期打断复位，不测从机输出 0 的读周期打断',
          '允许卡死，但把整机看门狗改成长时间提示人工拔电',
        ],
        correctIndex: 0,
        rationale: '死锁主要发生在读周期从机拉低 SDA（或 ACK 拍）被主机打断时，必须在读周期随机打断压测 9-clock+STOP 自恢复。',
      },
      formula: 'I2C 字节为 8 bit 数据 + 1 bit ACK，从机最多可能连续等待 9 个 SCL 周期才会进入释放态；发 9 个开漏 SCL 脉冲 + STOP（SCL=1 时 SDA 0→1）可遍历任何卡死相位。',
      falsificationNote: '上拉电阻压降 3.22V 证伪开路；复位 MCU 外设无效证伪主机卡死；发 <=9 个 SCL 脉冲从机立即松手释放 SDA，精准锁定从机总线死锁。',
      hwSwBoundary: '硬件层面可通过选带 RESET 脚从机或电源可控开关彻底复位从机；软件层面必须在驱动初始化与超时恢复里标配 9-clock+STOP 恢复序列。',
    };
  })(),

  // F044
  (() => {
    return {
      domain: 'comm',
      title: '3.3V↔5V I2C 经自动方向电平转换 TXB0104 跨接后爆出 18MHz 剧烈自激',
      modelFamily: '自动方向电平转换器（弱单稳态驱动 + 外部上拉回跳）模型',
      branchTag: 'TXB0104 错用于带外部上拉的开漏 I2C 与长线容性负载',
      operatingPoint: '3.3V MCU ↔ TXB0104 自动方向电平转换 ↔ 5V I2C 传感器（两侧各有 4.7kΩ 外部上拉电阻，线缆电容 90pF）',
      symptom: '板卡用 TXB0104 连接 3.3V 与 5V I2C 总线，示波器看到每次电平翻转后总线上充满 18MHz 剧烈锯齿自激振荡，I2C 完全无法通信。',
      hypotheses: [
        { text: 'TXB0104 内部是 4kΩ 弱静态维持 + 纳秒级单稳态推挽加速器，手册明令禁止接 <50kΩ 外部上拉及 >70pF 电容，用于开漏 I2C 必然反复误判方向自激', plausible: true },
        { text: '3.3V 与 5V 电源纹波太大引起 18MHz 噪声', plausible: true },
        { text: 'TXB0104 OE 使能脚浮空导致芯片频繁开关', plausible: true },
        { text: '传感器 5V 地址与 3.3V 主控协议版本不兼容', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '用 ×10 短地弹簧同时抓 TXB0104 A 侧（3.3V）与 B 侧（5V）翻转瞬间的波形',
          ref: 'GND',
          mode: '上电',
          instrument: '示波器双通道（100ns/div）',
          reading: '单稳态强推挽脉冲（约 15ns）结束后退回 4kΩ 弱保持级，与外部 4.7kΩ 上拉和 90pF 电容反拉回阈值，触发芯片误判另一侧发起驱动而交替反向互推，爆发 18MHz 持续锯齿振荡',
          evidence: '清晰呈现 TXB 系列遇外部上拉/大容性负载的经典单稳态方向乒乓振荡（对应网表审计 R06）。',
          discriminating: true,
        },
        {
          point: '检查 OE 脚电平与 VCCA/VCCB 供电，再改用双 NMOS（BSS138）或专用开漏 I2C 转换器（PCA9306）替换对比',
          ref: 'GND',
          mode: '上电',
          instrument: '万用表 + 示波器',
          reading: 'VCCA=3.30V、VCCB=5.00V、OE=3.30V 稳态干净（排除电源与 OE 浮空）；换为 PCA9306 / 双 BSS138 开漏转换电路后 18MHz 振荡瞬间消失，I2C 波形方正流畅',
          evidence: '排除供电与使能浮空，替换正确开漏转换拓扑后一次根治。',
          discriminating: true,
        },
        {
          point: '把两侧 4.7kΩ 上拉电阻盲目改成 1kΩ 强上拉测试',
          ref: '总线',
          mode: '上电',
          instrument: '示波器',
          reading: '上拉越强（1kΩ << 4kΩ），TXB0104 根本拉不动低电平，振荡更剧烈或卡死在高电平',
          evidence: '反证 TXB0104 的 4kΩ 弱输出阻抗特性绝对不适合强上拉开漏总线。',
          discriminating: false,
        },
        {
          point: '查 TXB0104 规格书应用章节',
          ref: 'Datasheet',
          mode: '断电',
          instrument: '手册核对',
          reading: '手册明确注明：TXB0104 仅限纯推挽短距 CMOS 信号，严禁用于开漏 I2C（开漏应用须用 PCA9306/TCA9517 或分立 NMOS 转换）',
          evidence: '原理选型直接违背器件应用边界。',
          discriminating: false,
        },
      ],
      causes: [
        '将仅适用于推挽短距信号的自动方向芯片 TXB0104 错用于带 4.7kΩ 外部上拉与 90pF 线缆的开漏 I2C 总线，引发 18MHz 单稳态方向误判自激',
        'OE 使能引脚浮空造成芯片间歇关断',
        '3.3V/5V 供电带有 18MHz 开关纹波',
        '传感器与主机 I2C 协议版本不匹配',
      ],
      correctCause: 0,
      fixes: [
        '拆除 TXB0104，开漏 I2C 改用专用双向开漏电平转换器（PCA9306/TCA980x 或经典双 BSS138 NMOS 电路）；若是推挽外接长线则改用带显式 DIR 方向脚 + I_off 的 74LVC1T45/2T45（对应 R06）',
        '把外部上拉电阻改成 1kΩ 强行压制振荡',
        '在 I2C 线上串联 100µH 电感滤掉 18MHz',
        '在软件里降低 I2C 速率到 10kHz 继续用 TXB0104',
      ],
      correctFix: 0,
      retest: {
        condition: '换装开漏双向转换器（如 PCA9306/双 BSS138）后，挂满 90pF 线缆在 400kHz 下测 A/B 两侧波形、V_OL 与热插拔上电',
        question: '哪项复测结果证明跨电压域 I2C 电平转换健壮无自激？',
        options: [
          'A 侧（3.3V）与 B 侧（5V）翻转边沿单调无任何 MHz 级回弹振铃，双方回 ACK 时低电平 V_OL 均 <= 0.35V，400kHz 连续压测零误码',
          '降速到 10kHz 靠重试能偶尔读到字节即可',
          '只测 3.3V A 侧波形正常，不看 5V B 侧长线波形',
          '不挂 90pF 线缆空测芯片引脚正常即可放行',
        ],
        correctIndex: 0,
        rationale: '必须在真实长线容性负载与目标速率下同时观测两侧波形单调性与双向 ACK 低电平裕量。',
      },
      formula: 'TXB0104 静态驱动内阻 ~4kΩ，与 4.7kΩ 外部上拉分压使低电平被抬至 5V×4/(4+4.7)=2.3V，直接越过翻转门限触发另一侧单稳态重触发形成 18MHz 乒乓自激。',
      falsificationNote: '电源与 OE 干净证伪供电/使能问题；加小上拉反更恶化且换开漏转换器瞬间静音，精确命中 TXB0104 拓扑错配（R06）。',
    };
  })(),

  // F045
  (() => {
    return {
      domain: 'comm',
      title: 'MCU 串口直连工控机 DB9 收不到数据，偶见 0x00/0xFE 乱码且 RX 偏负',
      modelFamily: 'UART TTL 正逻辑与 RS232 ±12V 负逻辑电气层模型',
      branchTag: '3.3V TTL 串口误直连 RS232 DB9（缺 MAX3232 电平与反相转换）',
      operatingPoint: '3.3V MCU UART（空闲=3.3V、起始位=0V、1=高/0=低）直接飞线连到工控机标准 RS232 DB9（空闲=-10.5V、逻辑1=-12V~-3V、逻辑0=+3V~+12V）',
      symptom: '工控机通过 DB9 串口向主板发指令，主板完全解析不到帧头只偶发收到 0x00/0xFE 乱码，且主板发给工控机的数据对方同样全是乱码或无响应。',
      safetyNote: 'RS232 ±12V 直连 3.3V MCU RX 引脚极易击穿 ESD 保护结构，测量定位后必须立即断开直连。',
      hypotheses: [
        { text: '工控机 DB9 是标准 RS232 负逻辑（±10V），主板 3.3V 是 TTL 正逻辑且未经过 MAX3232 收发器做电平转换与逻辑反相', plausible: true },
        { text: '两边波特率设置差了一倍（如 9600 vs 115200）', plausible: true },
        { text: 'TX 与 RX 两根线接成了直连未交叉', plausible: true },
        { text: '串口停止位设成 1 位还是 2 位导致完全收不到任何字节', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '拔开直连线，空闲无发送状态下分别测工控机 DB9 TX 引脚（Pin3）与主板 MCU TX 引脚对 GND 直流电压',
          ref: '各自 GND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: '工控机 DB9 TX 空闲为 -10.5V（典型 RS232 负逻辑空闲态！）；主板 MCU TX 空闲为 +3.30V（典型 TTL 正逻辑空闲态）',
          evidence: '空闲态正负电压极性相反且幅值差达 13.8V，直接证伪单纯波特率不对或 TX/RX 未交叉，锁定 TTL 误直连 RS232。',
          discriminating: true,
        },
        {
          point: '在工控机发送 0x55 时，用示波器抓工控机 DB9 TX 波形并确认幅值与极性',
          ref: 'DB9 Pin5 GND',
          mode: '上电',
          instrument: '示波器直流耦合',
          reading: '波形在 -10.5V（逻辑1）与 +10.2V（逻辑0）之间摆动，位宽 8.68µs（精准 115200bps，与主板设定一致）',
          evidence: '精确验证波特率完全一致，唯一差的是 RS232 电平幅值与反相极性。',
          discriminating: true,
        },
        {
          point: '互换两根线（TX 接 RX）再直接对连观察',
          ref: '接口',
          mode: '上电',
          instrument: '直连线',
          reading: '依然无正常数据，且 MCU RX 引脚被 -10.5V 钳位在 -0.5V 发烫风险剧增',
          evidence: '证伪单纯线序交叉错误，且警示切勿继续直连烧毁 MCU。',
          discriminating: false,
        },
        {
          point: '在软件里把波特率从 9600 挨个试到 115200',
          ref: '串口助手',
          mode: '上电',
          instrument: '串口助手软件',
          reading: '所有波特率全都是乱码或无反应',
          evidence: '物理电气层极性反向时调任何波特率都不可能正确解码。',
          discriminating: false,
        },
      ],
      causes: [
        '3.3V TTL 正逻辑串口直接连到了 ±10.5V 负逻辑 RS232 DB9 接口，缺失 MAX3232 电平转换与逻辑反相收发器',
        '双方串口波特率配置不匹配',
        'TX 与 RX 线序未交叉',
        '串口奇偶校验位配置不一致',
      ],
      correctCause: 0,
      fixes: [
        '在主板与 DB9 接口之间增加 3.3V 供电的 RS232 收发芯片（如 MAX3232/SP3232 配 4 颗 100nF 电荷泵电容及端口 ESD TVS），完成 ±10V 双向电平与正负逻辑转换',
        '只在 MCU 串口线上串联一颗 10kΩ 电阻继续直连 RS232',
        '在软件里把接收到的每个字节按位取反（~byte）凑合使用',
        '只把 TX 和 RX 线序对调并调低波特率到 2400',
      ],
      correctFix: 0,
      retest: {
        condition: '加入 MAX3232 转换电路并更换确认未受损 MCU 后，在 115200bps 双向收发 10KB 随机帧并测 DB9 侧电荷泵正负压',
        question: '哪项复测结果证明 RS232 接口电气层完全合规？',
        options: [
          'MAX3232 输出侧空闲稳态达 -6.5V~-9V、逻辑 0 达 +6.5V~+9V（电荷泵 V+/V- 正常），MCU 侧严格 0V/3.3V，115200bps 双向连续收发 0 帧错 0 乱码',
          '只要工控机勉强能收到主板发的字节，主板侧电平时常负到 -1.5V 也行',
          '只需空载万用表测到 +3.3V 即可',
          '用电阻分压把 ±10V 削到 0~3.3V 而不做反相即可',
        ],
        correctIndex: 0,
        rationale: 'RS232 与 TTL 既差电压幅度又差逻辑极性（空闲态分别为负压 vs 正压），必须由标准收发器做双极性电平与反相转换。',
      },
      formula: 'RS232 标准：逻辑1（空闲/停止位）∈ [-15V, -3V]，逻辑0（起始位）∈ [+3V, +15V]；3.3V TTL 正相反（空闲 +3.3V，起始位 0V），直连既逻辑颠倒又超压击穿 MCU。',
      falsificationNote: '示波器测得位宽 8.68µs 证伪波特率偏差；对调线序仍错证伪线序问题；空闲测出 -10.5V vs +3.30V 一表锁定 TTL/RS232 电气层错接。',
    };
  })(),

  // F046
  (() => {
    const errPct = 4.2;
    const shiftEndPct = 10 * errPct;
    return {
      domain: 'comm',
      title: '无外部晶振的内部 RC UART 常温正常，60°C 烘箱大量 Framing Error 乱码',
      modelFamily: '异步串口 10 位帧累计采样频偏模型 Δt = N_bits · ε_clk',
      branchTag: '内部 RC 振荡器高温频偏 +4.2% 突破异步串口 ±3% 容限',
      operatingPoint: '115200bps 8N1 UART（每帧 10 bit，位宽 8.68µs，MCU 使用内部未校准 RC 时钟，常温偏差 +0.8%，60°C 漂至 +4.2%）',
      symptom: '常温 25°C 下 115200bps 通信完全正常；整机放入 60°C 老化箱后，PC 端和 MCU 端大面积报 Framing Error 帧错误、高字节全错乱，冷却后立即恢复。',
      hypotheses: [
        { text: '内部 RC 时钟高温温漂达到 +4.2%，10 位异步帧累计时钟相位偏移达 42% 位宽，越过起始位中点对齐后的 ±3.5%~4% 停止位采样红线', plausible: true },
        { text: '60°C 高温下串口线缆电容增大导致上升沿变慢', plausible: true },
        { text: '串口接收芯片 MAX3232 在 60°C 触发热关断', plausible: true },
        { text: '115200bps 波特率下空气变热降低了电信号传播速度', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '60°C 高温下让 MCU 连续发送 0x55（交替 01010101），示波器精确测量 10 个连续位总时长与单 bit 宽度',
          ref: 'GND',
          mode: '上电',
          instrument: '示波器（高精度时基测量 8 个周期）',
          reading: `边沿非常陡峭（tr<15ns，排除线容与芯片关断），但实测单 bit 宽度缩至 8.33µs（实际波特率飙到 120,038bps，频偏 +${fmt(errPct, 1)}%！，10 位帧末尾偏了 ${fmt(shiftEndPct, 0)}% 位宽）`,
          evidence: '边沿陡峭证伪电容/收发器故障；实测真实波特率偏移 +4.2%，精准定量命中异步通信频偏超限。',
          discriminating: true,
        },
        {
          point: '60°C 烘箱内将 PC 端临时波特率手动改为 120000bps（故意去追 MCU 漂移后的频率）观察接收',
          ref: 'PC 串口助手',
          mode: '上电',
          instrument: 'PC 调试终端',
          reading: 'PC 改成 120000bps 后，60°C 下原本满屏的 Framing Error 瞬间归零、字节 100% 正确',
          evidence: '终极证伪实验：只要对端跟着偏移 +4.2% 就瞬间零误码，100% 排除收发器热故障和信号畸变。',
          discriminating: true,
        },
        {
          point: '常温 25°C 下测 MCU 发送 0x55 的单 bit 宽度',
          ref: 'GND',
          mode: '上电',
          instrument: '示波器',
          reading: '8.61µs（实际 116,140bps，仅偏 +0.8%，尚在 ±3% 容限内）',
          evidence: '解释为何常温完全正常而一进高温箱就越界崩溃。',
          discriminating: false,
        },
        {
          point: '测 60°C 下 3.3V 供电电压',
          ref: 'GND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: '3.29V 正常',
          evidence: '排除电源漂移（注：部分 RC 振荡器对电压变化亦敏感，已排查）。',
          discriminating: false,
        },
      ],
      causes: [
        'MCU 使用高温度漂移的内部未校准 RC 振荡器作为 UART 时钟源，60°C 下频偏达 +4.2% 超过异步串口 ±2.5%~3% 安全容限',
        '高温下线缆分布电容增大拖慢了边沿',
        'MAX3232 收发器在 60°C 下热保护失灵',
        '软件串口中断优先级设置过低丢字节',
      ],
      correctCause: 0,
      fixes: [
        '硬件改用 ±20ppm~±50ppm 外部石英晶振（HSE）作为系统/UART 时钟源（若极简低成本 MCU 无外部晶振，则须选用内置全温区 ±1% 精度 RC 的型号或用外部 32.768kHz 实时校准 RC）',
        '把软件波特率写死成 120000bps 迎合 60°C（会导致常温与低温全部乱码）',
        '把波特率降到 9600bps 继续使用 +4.2% 漂移的内部 RC（相对百分比频偏完全不变，照样 Framing Error！）',
        '加大串口线上拉电阻改善波形',
      ],
      correctFix: 0,
      retest: {
        condition: '改用外部 ±30ppm 晶振驱动 UART 后，在 -20°C、+25°C、+85°C 全温区测 0x55 实际波特率误差及 100KB 压力通信',
        question: '为什么“把波特率从 115200 降到 9600”救不了 +4.2% 的 RC 频偏，且正确复测判据是什么？',
        options: [
          '异步串口允许的时钟偏差是相对百分比（本例按总偏差不超过 2% 设计），与波特率高低无关；换外部晶振后全温区 -20°C~+85°C 实测波特率偏差 < ±0.15%（含分频误差），零 Framing Error',
          '降到 9600bps 后位宽变长 12 倍，所以 +4.2% 频偏就不会错了',
          '只要 25°C 常温实测偏差 < 1% 即可量产',
          '只在 60°C 下把 PC 调到 120000bps 测通即可',
        ],
        correctIndex: 0,
        rationale: '相对时钟误差 ε 在任意波特率下经过 10 位帧产生的累计偏移均为 10·ε，降波特率无法解决源时钟百分比漂移，必须提升时钟源精度。',
      },
      formula: `异步 8N1（10 bit）中点采样安全余量 < ±0.5 bit → 单端+对端总误差上限 < 5%（单边留给时钟+分频须 <= ±2%）；实测 +${fmt(errPct, 1)}% 时第 10 位偏移 ${fmt(shiftEndPct, 0)}% 位宽，叠加起始检测偏差和抖动后可能越界。4.2% 本身不足以断言必然出错。`,
      falsificationNote: '边沿 <15ns 证伪线容与收发器；实测单 bit 8.33µs（+4.2%）且 PC 改追 120000bps 瞬间零错，彻底锁定内部 RC 高温频偏。',
      hwSwBoundary: '降波特率或改软件驱动救不了物理时钟源 ±4.2% 漂移（除非硬件有高精度参考做动态校准）；根治在于换高精度外部晶振。',
    };
  })(),

  // F047
  (() => {
    const vCcOk = 5.0 * (5.1 / (56 + 5.1));
    return {
      domain: 'comm',
      title: 'USB-C 供电板插 A-to-C 线开机正常，插 C-to-C PD 充电头完全无 5V 供电',
      modelFamily: 'USB Type-C Source/Sink Rp-Rd CC 握手分压识别模型',
      branchTag: 'CC1/CC2 漏焊各自独立 5.1kΩ 下拉电阻 Rd 致 Source 拒绝开 VBUS',
      operatingPoint: 'USB-C 5V 受电板（UFP/Sink，接 5V 供电系统，支持多种充电器接入）',
      symptom: '板卡用老式 USB-A 转 Type-C 线插电脑/充电宝正常开机；但只要换用双头 Type-C（C-to-C）线接任何 PD 充电头或笔记本 C 口，板卡彻底黑屏无 5V。',
      hypotheses: [
        { text: 'Type-C 座子 CC1 与 CC2 引脚悬空漏焊各自独立 5.1kΩ 1% 下拉电阻（或被短接共用一颗 5.1kΩ 触发带 E-Marker 线误判），PD 源端检测不到 Sink 拒绝输出 VBUS', plausible: true },
        { text: '板卡 VBUS 保险丝烧断开路', plausible: true },
        { text: 'USB D+/D- 差分线未焊接导致 PD 充电头不供电', plausible: true },
        { text: 'C-to-C 线只能用于 20V 高压设备，不支持输出 5V', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '断电测 Type-C 座子 CC1（A5）与 CC2（B5）各自对 GND 阻值及 CC1-CC2 之间是否短接',
          ref: 'GND / CC2',
          mode: '断电',
          instrument: '万用表电阻档',
          reading: 'CC1-GND 为 OL（开路），CC2-GND 为 OL（开路），两脚原理图直接悬空未接 5.1kΩ 下拉电阻！',
          evidence: 'A-to-C 线是常通 5V（不看 CC 脚），而标准 C-to-C Source 端必须依靠 CC 脚检测 5.1kΩ Rd 才会合闸输出 VBUS；实测两脚悬空一锤定音。',
          discriminating: true,
        },
        {
          point: '在 CC1、CC2 各自独立对地飞焊一颗 5.1kΩ 电阻后，分别正反面插入 C-to-C PD 充电头测 VBUS 与 CC 电压',
          ref: 'GND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: `正反盲插瞬间 VBUS 均稳出 5.05V，有效通讯那根 CC 脚测得 ${fmt(vCcOk, 2)}V（或 0.94V/1.69V 对应 1.5A/3A Rp 档位，均稳落 0.25V~2.04V 识别窗内）`,
          evidence: '独立补齐双 5.1kΩ 后正反盲插全通，彻底证伪保险丝烧断与 D+/D- 关系（基础 5V 上电完全不依赖 D+/D-）。',
          discriminating: true,
        },
        {
          point: '插 A-to-C 线测板卡入口 VBUS 电压',
          ref: 'GND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: '5.02V 正常',
          evidence: '排除 VBUS 保险丝烧断。',
          discriminating: false,
        },
        {
          point: '把 CC1 与 CC2 短接在一起只共焊一颗 5.1kΩ 下拉测试（典型经典错误改法！）',
          ref: 'GND',
          mode: '上电',
          instrument: '带 E-Marker 5A C-to-C 线测试',
          reading: '用普通无芯片线似乎能亮，但一插带 E-Marker 芯片（另一 CC 脚有 1kΩ Ra 下拉）的 100W C-to-C 线立刻无 5V 失效！',
          evidence: 'CC1 与 CC2 短接共用一颗 5.1kΩ 时，遇到带 E-Marker 线缆另一根 CC 脚的 Ra=1kΩ 会被并到 5.1kΩ 上变成 836Ω（判为 Audio/Ra 附件），Source 拒绝供电！必须各自独立 5.1kΩ！',
          discriminating: false,
        },
      ],
      causes: [
        'Type-C 座子 CC1 与 CC2 漏接各自独立的 5.1kΩ 下拉电阻 Rd，标准 C-to-C Source 端检测不到 Sink 接入保持 VBUS 关闭',
        '板卡入口 VBUS 保险丝熔断',
        'USB D+/D- 未接上拉导致无 5V',
        'PD 充电头硬件故障无法提供 5V',
      ],
      correctCause: 0,
      fixes: [
        '为 CC1（A5）与 CC2（B5）各自独立配置一颗 5.1kΩ ±1% 下拉电阻至 GND（严禁 CC1/CC2 短接共用一颗电阻）',
        '将 CC1 与 CC2 短接后只焊一颗 5.1kΩ 电阻省一个器件',
        '把 CC1 与 CC2 直接接到 5V VBUS 强行激活',
        '把 CC1 与 CC2 各自用 0Ω 直接短接到 GND',
      ],
      correctFix: 0,
      retest: {
        condition: '补装两颗独立 5.1kΩ±1% 后，用带 E-Marker 芯片的 100W 5A C-to-C 线 + PD 充电头做正反两面盲插复测',
        question: '为何复测必须专门选用带 E-Marker 的 5A C-to-C 线做正反盲插？',
        options: [
          '带 E-Marker 线缆会在非通信 CC 脚提供 Ra≈1kΩ 下拉，最能抓出“CC1/CC2 短接共用一颗电阻”的暗坑；正反盲插均稳出 5.0V 且有效 CC 电压落入 0.25V~2.04V 才算合格',
          '只要普通 A-to-C 线能正常供电 5V 即可',
          '只要一面插得通就行，反面插不通让用户翻面',
          '用无 E-Marker 普通 3A 线单面插一次有 5V 即可',
        ],
        correctIndex: 0,
        rationale: '树莓派 4 早期经典 Bug 就是 CC1/CC2 共用一颗 5.1kΩ 导致遇 E-Marker 线拒供；独立双 5.1kΩ + E-Marker 正反盲插是必过验收项。',
      },
      formula: `标准 5V 默认源 Rp=56kΩ（1.5A 为 22kΩ，3A 为 10kΩ）：独立 Rd=5.1kΩ 分压 V_CC = 5.0×5.1/(56+5.1) = ${fmt(vCcOk, 2)}V ∈ [0.25V, 2.04V] 有效窗；CC1/CC2 若误短接遇 E-Marker Ra=1kΩ 并联为 836Ω 跌出有效窗拒供。`,
      falsificationNote: 'A-to-C 5.02V 证伪保险丝断；断电查出 CC1/CC2 全开路叠加独立补双 5.1kΩ 后正反盲插即出 5.05V，锁定缺失独立 Rd。',
    };
  })(),

  // F048
  (() => {
    const vDp = 3.3 * (15 / (15 + 1.5));
    return {
      domain: 'comm',
      title: 'USB 全速设备插 PC 设备管理器完全无反应，板卡 5V/3.3V 电源正常',
      modelFamily: 'USB Full-Speed 设备插入检测分压模型（1.5kΩ 上拉 vs 主机 15kΩ 下拉）',
      branchTag: 'D+ 缺失 1.5kΩ 上拉至 3.3V致主机无插入感知',
      operatingPoint: 'STM32F103 USB Full-Speed 12Mbps（内部无集成 D+ 1.5kΩ 上拉，要求外部 D+ 经 1.5kΩ 上拉至 3.3V；PC 主机端口 D+/D- 各有 15kΩ 下拉）',
      symptom: '板卡插入电脑 USB 口后电源指示灯亮、MCU 正常跑灯，但 Windows 设备管理器既不弹“未知设备”也没有任何叮咚插入提示音。',
      hypotheses: [
        { text: 'STM32F103 等芯片片内无集成 1.5kΩ 上拉，外部原理图漏焊 D+ 到 3.3V 的 1.5kΩ 上拉电阻，主机测得 D+/D- 均为 0V 判定未插入任何设备', plausible: true },
        { text: 'USB 固件描述符写错导致 Windows 枚举失败', plausible: true },
        { text: 'USB 48MHz PLL 时钟未配置正确导致数据包 CRC 错', plausible: true },
        { text: '电脑缺少专用 USB 驱动程序导致连设备插入声都没有', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '插入电脑瞬间，万用表直流档分别测 USB 座子 D+ 与 D- 对 GND 电压',
          ref: 'USB GND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: `D+ = 0.00V，D- = 0.00V（正常全速设备插上后 D+ 应被 1.5kΩ/15kΩ 分压拉高至约 ${fmt(vDp, 2)}V，即使固件描述符全错也会弹出“未知 USB 设备”！）`,
          evidence: 'D+ 为 0.00V 说明硬件连接检测（SE0→J 状态）根本没触发，直接证伪描述符错误、48MHz 时钟错误和电脑缺驱动（那些至少会触发主机枚举并报未知设备）。',
          discriminating: true,
        },
        {
          point: '断电测 D+ 对 3.3V 轨电阻，并在 D+ 与 3.3V 间飞焊 1.5kΩ 电阻复测插入表现',
          ref: '3.3V 轨',
          mode: '断电',
          instrument: '万用表电阻档 + 上电测试',
          reading: '断电 D+ 对 3.3V 开路（漏焊上拉电阻）；飞焊 1.5kΩ 后插入电脑立刻听到提示音，D+ 稳在 3.00V，设备管理器顺利枚举出虚拟串口/HID',
          evidence: '补齐 1.5kΩ 上拉后一次枚举成功，完美锁定硬件插入检测电阻缺失。',
          discriminating: true,
        },
        {
          point: '检查固件 USB 描述符结构体与 48MHz 时钟树',
          ref: '代码审阅',
          mode: '断电',
          instrument: 'IDE',
          reading: '72MHz / 1.5 = 48MHz，描述符完整合法',
          evidence: '排除固件配置错误。',
          discriminating: false,
        },
        {
          point: '重装电脑 USB 驱动并更换 3 个 USB 口测试',
          ref: 'PC',
          mode: '上电',
          instrument: 'PC 操作',
          reading: '依然零弹窗零提示音',
          evidence: '主机物理层没看到 D+ 抬高前，换再多驱动和电脑都无济于事。',
          discriminating: false,
        },
      ],
      causes: [
        'STM32F103 片内无内置 USB 上拉，外部原理图漏接 D+ 到 3.3V 的 1.5kΩ 上拉电阻，主机无法感知全速设备插入',
        'USB 设备描述符格式错误导致枚举失败',
        'USB 48MHz 时钟配置偏差导致数据丢包',
        'Windows 缺少对应 INF 驱动文件',
      ],
      correctCause: 0,
      fixes: [
        '在 USB D+ 引脚添加可控 1.5kΩ 上拉至 3.3V（推荐经小 PMOS/三极管由一个 GPIO 控制使能，支持软件触发重新枚举），并核对 D+/D- 串阻与低容值 ESD',
        '将 1.5kΩ 上拉接到 5V VBUS 提高驱动电压（超 3.6V 上限将损伤 USB PHY）',
        '将 1.5kΩ 上拉接到 D- 线（会错报为 1.5Mbps 低速设备导致枚举失败）',
        '用 10kΩ 上拉替代 1.5kΩ 省电（分压仅 1.98V 濒临识别失败边界）',
      ],
      correctFix: 0,
      retest: {
        condition: '补装可控 1.5kΩ 上拉（接 3.3V）后，测试冷插拔、MCU 软重启重新枚举以及示波器测 D+/D- 静态 J 态电压与差分眼图',
        question: '为什么推荐用 GPIO 控开关接 1.5kΩ 到 3.3V，且合格复测判据是什么？',
        options: [
          `插入未使能时 D+=0V，MCU 初始化完成打开上拉后 D+ 稳达 ${fmt(vDp, 2)}V（D-=0V），PC 秒级枚举成功且 MCU 软复位无需人工拔线即可触发主机重新枚举`,
          '把 1.5kΩ 接到 5V VBUS 测到 D+=4.5V 信号更强',
          '只需测板卡电源灯亮且 MCU 跑 48MHz 即可',
          '改用 10kΩ 只要自己这台电脑勉强识别就行',
        ],
        correctIndex: 0,
        rationale: 'USB 全速规范严格限定上拉为 1.5kΩ±5% 至 3.0V~3.6V，且可控上拉能解决 MCU 软重启后不拔线重枚举的问题。',
      },
      formula: `主机端口 D+/D- 内置 15kΩ 下拉，设备端 D+ 接 1.5kΩ 至 3.3V 时静态分压 V_D+ = 3.3 × 15 / (15 + 1.5) = ${fmt(vDp, 2)}V > 2.0V（全速插入标志）。`,
      falsificationNote: '固件问题至少会触发“未知 USB 设备”弹窗；完全无声无息叠加实测 D+=0.00V，直接将问题定界在物理层 1.5kΩ 插入检测缺失。',
      hwSwBoundary: '无声无息（连未知设备都不弹）= 物理层/供电/上拉/D+D- 断裂；弹出“未知 USB 设备/描述符请求失败”= 48MHz 时钟或软件描述符问题。',
    };
  })(),

  // F049
  (() => {
    const rtDelayNs = (2 * 300) / 0.2; // 3000ns = 3us! At 500kbps bit time = 2us -> huge ISI!
    return {
      domain: 'comm',
      title: '300 米 RS485 在 9600bps 正常，提速到 500kbps 大面积 CRC 错帧',
      modelFamily: 'RS485 长线传输线阻抗匹配与终端反射模型 Γ = (Z_L - Z_0)/(Z_L + Z_0)',
      branchTag: '总线两端缺失 120Ω 终端电阻致全反射叠加过零畸变',
      operatingPoint: '300m 特征阻抗 Z_0=120Ω 屏蔽双绞线（波速 ~0.2m/ns，往返时延 3.0µs），升级至 500kbps 轮询',
      symptom: '300m 工业现场总线跑 9600bps 极稳；客户要求升级 500kbps 高速轮询后，CRC 校验错误率飙升至 60%，把线缆剪短到 2 米桌面测试却 100% 正常。',
      hypotheses: [
        { text: '300m 往返时延 3µs 已大于 500kbps 单 bit 宽度 2µs，末端开路（Z_L=∞）产生 Γ=+1 全反射波与后续位叠加造成严重码间干扰与误过零', plausible: true },
        { text: 'MCU 串口 500kbps 波特率分频误差超标', plausible: true },
        { text: 'RS485 收发器最高只支持 115200bps 限速版', plausible: true },
        { text: '300m 线缆直流电阻把 500kbps 信号完全衰减成 0V', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '500kbps 下在末端节点用差分探头（或双通道 A-B）抓接收端差分波形 V_A - V_B',
          ref: 'RS485 参考地（双通道 A-B 差分）',
          mode: '上电',
          instrument: '示波器双通道数学相减（CH1=A，CH2=B，Math=CH1-CH2）',
          reading: `差分波形不再是方波，而是充斥巨幅台阶与持续 > ${fmt(rtDelayNs / 1000, 1)}µs 的回铃振铃，多个逻辑位中点被反射波拉穿 ±200mV 判别门限（幅值很大但波形严重失真，非衰减归零）`,
          evidence: '幅值不小但回铃过零，直接证伪“线阻衰减成 0V”与“收发器限速”，锁定未匹配传输线全反射。',
          discriminating: true,
        },
        {
          point: '断电测总线 A-B 间直流电阻，并在首尾最远两端各并一颗 120Ω 终端电阻复测 500kbps 差分波形与 CRC',
          ref: 'A-B 两端',
          mode: '断电',
          instrument: '万用表电阻档 + 示波器',
          reading: '原总线 A-B 阻值达 28kΩ（无终端！对应网表审计 R14）；首尾各并 120Ω（断电测总阻 60Ω）后反射波瞬间消失，差分方波干净利落，500kbps 连续 10 万帧 0 CRC 错',
          evidence: '仅在首尾加装 120Ω 匹配电阻就从 60% 误码降至 0 误码，铁证排除 MCU 波特率误差与收发器限速。',
          discriminating: true,
        },
        {
          point: '2 米短线桌面测试 500kbps',
          ref: '短线测试',
          mode: '上电',
          instrument: '通信日志',
          reading: '短线往返时延仅 20ns << 2µs，100% 正常',
          evidence: '先排除软件协议和 MCU 500kbps 配置问题。',
          discriminating: false,
        },
        {
          point: '在总线上所有 16 个中间节点全部各并一颗 120Ω 电阻（常见错误改法）',
          ref: 'A-B 总线',
          mode: '断电',
          instrument: '万用表电阻档',
          reading: '16 颗 120Ω 并联总阻跌至 7.5Ω，远远过载 RS485 驱动器（最小负载规范 54Ω）导致全网信号塌陷！',
          evidence: '终端电阻只能装在物理拓扑最远的两个端点（共 2 颗，等效 60Ω），中间分支严禁装终端电阻！',
          discriminating: false,
        },
      ],
      causes: [
        '300m 长线两端缺失 120Ω 特征阻抗匹配终端，500kbps 下往返反射时延 3µs 超过 2µs 位宽，Γ=+1 全反射引发严重码间干扰与 CRC 错帧',
        'MCU 500kbps 波特率分频不准',
        '485 芯片为限斜率低速版跑不动 500kbps',
        '线缆电阻衰减导致信号幅度不足',
      ],
      correctCause: 0,
      fixes: [
        '仅在物理总线的首、尾最远两端各加一颗 120Ω 终端电阻（并配合失效保护偏置电阻保证空闲差分 > +200mV，严禁中间节点挂终端），同时缩短支线（Stub）长度',
        '在总线上全部 16 个节点都焊上 120Ω 电阻加强匹配',
        '只在 A、B 线间并联 10nF 电容滤掉反射振铃',
        '强迫客户退回 9600bps 不解决匹配问题',
      ],
      correctFix: 0,
      retest: {
        condition: '仅在首尾两端装 120Ω（断电测 A-B≈60Ω）后，在 300m 满挂 16 节点下测 500kbps 末端差分眼图、最小差分幅值与空闲偏置',
        question: '哪组复测指标证明长距高速 RS485 物理层达标？',
        options: [
          '断电总线 A-B ≈ 60Ω；500kbps 末端差分幅值 >= ±1.5V、边沿单调无过零回铃，空闲态 V_A-V_B > +250mV，全网轮询连续 10 万帧 0 CRC 错',
          '只要短线 2 米测通 500kbps 即可发往现场',
          '只要断电 A-B 阻值小于 20Ω 说明匹配电阻够多',
          '允许末端出现轻微过零振铃，靠软件重发 3 次兜底即可',
        ],
        correctIndex: 0,
        rationale: 'RS485 长线高速验收看“等效 60Ω 终端 + 末端眼图无过零回铃 + 驱动幅值 >= ±1.5V + 空闲有效偏置”。',
      },
      formula: `反射系数 Γ = (Z_L - Z_0)/(Z_L + Z_0)；末端开路时 Γ = +1 全反射，往返时延 2L/v = 600m / 0.2m/ns = ${fmt(rtDelayNs / 1000, 1)}µs > T_bit(2.0µs)；首尾并 120Ω 后 Γ = 0 消除反射。`,
      falsificationNote: '2m 短线 500kbps 零错证伪波特率与限速芯片；末端示波器实拍幅值大但回铃过零叠加补双端 120Ω 瞬间零错，精准锁定终端反射（R14）。',
    };
  })(),

  // F050
  (() => {
    const rTermEq = 60;
    const vIdleFix = 5.0 * (rTermEq / (510 + 510 + rTermEq));
    return {
      domain: 'comm',
      title: 'RS485 空闲无人发送时，MCU 串口持续收到 0x00/0xFF 幽灵字节和帧错误',
      modelFamily: 'RS485 总线空闲失效保护（Fail-Safe）偏置分压模型',
      branchTag: '接双 120Ω 终端后缺失上下拉偏置，V_AB=0V 落在不确定盲窗内',
      operatingPoint: '5V RS485 半双工网络（普通非内置真失效保护老型号 MAX485，首尾各接 120Ω 等效 60Ω，无 A 上拉/B 下拉偏置电阻）',
      symptom: '收发正常报文时数据全对；一旦全网所有节点切到接收态（总线空闲，DE=0），MCU 串口中断却不断涌入随机 0x00/0xFF 幽灵字节与 Framing Error。',
      hypotheses: [
        { text: '所有节点三态释放后，60Ω 终端电阻把 V_A - V_B 拉成 0.00V，正落入老款收发器 [-200mV, +200mV] 不确定死区，微弱环境噪声反复翻转 RO 输出产生伪起始位', plausible: true },
        { text: '网络中有恶意节点在不停偷偷发 0x00 乱码', plausible: true },
        { text: 'MCU UART RX 引脚悬空忘记焊连到 RO 引脚', plausible: true },
        { text: '两个 120Ω 终端电阻自己发热产生了热电偶噪声', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '确认全网无节点发送（所有 DE=0），示波器同屏测总线差分 V_A - V_B 与收发器接收输出 RO 引脚',
          ref: 'GND',
          mode: '上电',
          instrument: '示波器（CH1-CH2=V_AB，CH3=RO）',
          reading: '空闲态 V_A - V_B 围绕 0.00V 伴随 ±35mV 环境共模转差模微噪抖动，每当噪声微跌破 0V，RO 脚便随噪声随机跳变出大量窄低电平脉冲（被 UART 误当成起始位！）',
          evidence: '总线并无任何 ±2V 驱动波形（排除恶意节点偷发），清晰抓到 0V 不确定窗内微噪触发 RO 乱跳。',
          discriminating: true,
        },
        {
          point: '在主站端为 A 线加 510Ω 上拉至 5V、B 线加 510Ω 下拉至 GND 后复测空闲 V_AB 与 RO 脚',
          ref: 'GND',
          mode: '上电',
          instrument: '示波器',
          reading: `空闲态差分电压稳稳抬升至 +${fmt(vIdleFix * 1000, 0)}mV（标称高于 +200mV 逻辑 1 门槛），RO 引脚立刻变成一条 5.00V 纹丝不动的安静直线，幽灵字节彻底归零`,
          evidence: '仅加失效保护偏置电阻即让幽灵字节 100% 消失，同时证伪了 RO 虚焊悬空。',
          discriminating: true,
        },
        {
          point: '拔掉一侧 120Ω 终端看现象变化',
          ref: '总线',
          mode: '上电',
          instrument: '串口日志',
          reading: '幽灵字节略有减少但仍有偶发，且高速通信出现反射',
          evidence: '不能靠拆终端电阻躲避空闲偏置问题。',
          discriminating: false,
        },
        {
          point: '检查 RO 到 MCU RX 之间通断',
          ref: 'RO / RX',
          mode: '断电',
          instrument: '万用表通断档',
          reading: '导通 0.2Ω 完好',
          evidence: '排除 RX 悬空。',
          discriminating: false,
        },
      ],
      causes: [
        '老款 RS485 收发器在 [-200mV, +200mV] 区间输出未定义，60Ω 等效终端将空闲态拉至 0V 引发微噪反复翻转 RO 输出伪起始位',
        '总线上某故障从机持续发送 0x00',
        'MCU RX 引脚脱焊悬空拾取工频干扰',
        '终端电阻功率过小产生热噪声',
      ],
      correctCause: 0,
      fixes: [
        '改用内置“真失效保护（True Fail-Safe，门限移至 -50mV~-200mV，0V 恒判逻辑 1）”的现代 RS485 收发器，或在主站单点合理配置 A 上拉/B 下拉失效保护偏置电阻使空闲 V_AB >= +250mV（注意不能过小导致拖垮发送幅值）',
        '拆掉全部 120Ω 终端电阻来消除空闲 0V',
        '把 A 上拉和 B 下拉各配成 10kΩ（60Ω 终端下仅分出 15mV 毫无效果！）',
        '只在软件里忽略所有 0x00 和 0xFF 字节（会误杀合法二进制载荷）',
      ],
      correctFix: 0,
      retest: {
        condition: '配置 510Ω 失效偏置（或换真失效保护收发器）并保留双端 120Ω 终端后，在变频器旁强干扰环境测空闲 10 分钟零幽灵字节 + 发送驱动幅值',
        question: '为什么配置外部偏置电阻时既要验空闲 V_AB > +200mV，又要验发送逻辑 0 时的驱动压差？',
        options: [
          `510Ω 偏置+60Ω 终端使空闲 V_AB≈+${fmt(vIdleFix * 1000, 0)}mV 稳压逻辑 1 且 10 分钟零幽灵字节；同时偏置不会过载发送端，实测发送逻辑 0 时 V_AB 仍 <= -1.5V ，另核对电源容差、噪声与接收器负载`,
          '用 10kΩ 偏置既省电又能产生 >250mV 空闲电压',
          '只要空闲不收乱码，把偏置做成 100Ω 拉死发送电平也没关系',
          '在软件里丢弃 0x00 就能彻底通过电磁干扰验收',
        ],
        correctIndex: 0,
        rationale: '在 60Ω 终端并联下，常见 4.7kΩ/10kΩ 上下拉只能产生 30mV/15mV（根本不够 200mV！），必须精确算分压或直接用真失效保护收发器。',
      },
      formula: `V_idle = V_cc × R_term_eq / (R_pu + R_pd + R_term_eq)；若误用 4.7kΩ 仅得 5×60/9460 = 31.7mV（仍在盲窗！）；取 510Ω 时得 5×60/1080 = ${fmt(vIdleFix * 1000, 0)}mV > 200mV。`,
      falsificationNote: '空闲态无 ±2V 报文证伪恶意节点；实拍 V_AB=0V 微噪联动 RO 乱跳，加 510Ω 偏置抬至 +278mV 瞬间静音，精准锁定失效保护偏置缺失。',
    };
  })(),

  // F051
  (() => {
    const vCm = 2.5 + 14.5;
    return {
      domain: 'comm',
      title: '跨车间 150 米两线制 RS485 阴雨天频繁丢包并烧毁收发器',
      modelFamily: 'RS485 共模电压窗口（-7V ~ +12V）与地电位差模型',
      branchTag: '跨配电箱未做电气隔离且缺参考地，地电位差 +14.5V 击穿共模窗',
      operatingPoint: 'A/B 两栋车间独立配电系统，150m RS485 两线制 A/B 互联（非隔离 5V 收发器）',
      symptom: '晴天干噪且车间重型设备停机时通信勉强可用；一到阴雨天或冲床/变频器启动，两车间 RS485 立即通信中断，一个月烧毁 4 颗收发器芯片。',
      hypotheses: [
        { text: '两栋车间存在高达 14.5V 的交流/直流地电位差（GPD），仅拉 A/B 两线缺乏共模回流与隔离，叠加 2.5V 信号偏置后共模高达 +17V 突破 -7V~+12V 窗口烧毁收发器', plausible: true },
        { text: '150 米线缆未加 120Ω 终端电阻烧毁了收发器', plausible: true },
        { text: '车间电源 24V 供电不足导致 485 芯片烧毁', plausible: true },
        { text: 'RS485 是差分信号，理论上完全不需要参考地或隔离，一定是芯片批次差', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '重型设备运行时，测远端来线 A/B 对本机逻辑地 GND 的直流与交流对地电压（计算共模 V_cm=(V_A+V_B)/2）',
          ref: '本机逻辑地 GND',
          mode: '上电',
          instrument: '真有效值万用表（AC+DC 档）或高压差分探头',
          reading: `A、B 之间差模仍为 ±2V，但 A、B 各自对本机 GND 竟飘到 +15V~+19V（含工频交流叠加，有效 V_cm 峰值超 +${fmt(vCm, 1)}V，远超 -7V~+12V 额定！）`,
          evidence: '一表破除“差分信号不需要参考地”的行业第一大误区：收发器接收前端硅管必须相对自身芯片 GND 工作在 -7V~+12V 共模窗口内！',
          discriminating: true,
        },
        {
          point: '在端口接入 2500Vrms 隔离型 RS485 模块（带独立隔离 DC-DC，总线隔离地仅通过第三根屏蔽/信号地等电位参考）复测故障率',
          ref: '隔离总线侧',
          mode: '上电',
          instrument: '隔离 485 模块 + 长期记录',
          reading: '隔离侧芯片地跟随总线电位浮动，相对自身 ISO_GND 共模严格锁在 +2.5V，冲床启停期间 0 丢包、0 烧片',
          evidence: '电气隔离彻底消除跨配电箱地电位差应力，同时排除了终端匹配与本地 24V 电源问题。',
          discriminating: true,
        },
        {
          point: '断电测 A-B 间终端匹配阻值',
          ref: 'A-B',
          mode: '断电',
          instrument: '万用表电阻档',
          reading: '60.4Ω（两端 120Ω 已规范安装）',
          evidence: '排除缺少终端电阻分支。',
          discriminating: false,
        },
        {
          point: '直接拿一根 16mm² 粗铜线把两栋车间的控制板逻辑地硬连在一起（危险误操作）',
          ref: '跨车间 GND',
          mode: '上电',
          instrument: '硬并地线（危险尝试）',
          reading: '操作被安全门禁拦截',
          evidence: '跨独立配电变压器的车间硬并逻辑地会形成几十安培工频大地环流，轻则烧毁 PCB 地线铜皮，重则引发电气火灾！跨配电域必须使用电气隔离！',
          discriminating: false,
          hazardous: '禁止直接硬短接跨配电房/跨栋车间的弱电逻辑地！巨大工频地环流会烧毁板卡铜皮与线缆，必须采用隔离 RS485 方案。',
        },
      ],
      causes: [
        '两栋独立配电车间存在 +14.5V 以上地电位差且采用非隔离两线制 RS485，使收发器共模电压冲至 +17V 越过 -7V~+12V 极限导致丢包和烧片',
        '150 米长线缺少 120Ω 终端电阻引起过压烧片',
        '本机 24V 电源纹波过大击穿 485 芯片',
        'RS485 线缆阻抗不均匀引起芯片热击穿',
      ],
      correctCause: 0,
      fixes: [
        '改用电气隔离 RS485 方案（如 ADM2483/ISO3082 或数字隔离器 + 独立隔离 5V DC-DC + 隔离侧 TVS，并用第 3 根信号参考地线/单端经 100Ω 限流串联维持隔离侧共模平衡，切勿硬连两侧大地）',
        '将两栋车间控制板的 0V 逻辑地用粗线直接硬短接消除压差',
        '拆掉 120Ω 终端电阻减小总线电流',
        '继续非隔离两线制，仅把 485 芯片换成更贵的同电压非隔离型号',
      ],
      correctFix: 0,
      retest: {
        condition: '改用 2500Vrms 隔离 RS485 方案并核对 PCB 隔离带爬电距离后，在两地间人为施加 ±50V 交直流共模偏置测试通信与隔离漏流',
        question: '哪项复测结果证明跨车间 RS485 彻底具备工业抗地电位差能力？',
        options: [
          '两地间施加 ±50V 共模偏置（远超原 14.5V）下，隔离侧对自身 ISO_GND 共模恒定 ~2.5V，通信 100% 零误码零发热，且隔离带耐压/漏流合规',
          '晴天停机时两车间不加干扰通信 10 分钟正常即可',
          '把收发器 A/B 对本机 GND 并上 5V TVS 强行把 14.5V 钳下来',
          '只在实验室同一台电源共地桌面测试通过即可',
        ],
        correctIndex: 0,
        rationale: '隔离 485 必须以施加远超现场 GPD 的跨地共模偏置测试作为验收手段；注意若给非隔离芯片对本机地并 5V TVS 反而会把地环流导通炸毁 TVS！',
      },
      formula: `非隔离端接收脚共模电压 V_cm = V_bias(2.5V) + ΔV_gnd(+14.5V) = +${fmt(vCm, 1)}V > +12V 极限；采用隔离收发器后跨地压差完全落在 2500Vrms 隔离栅上，芯片端 V_cm = 2.5V。`,
      falsificationNote: '终端阻值 60.4Ω 证伪缺终端；对本机地测出 +17V 共模电压一举破除“差分无需参考地”误区，隔离替换后冲床工况零错锁定地电位差超限。',
    };
  })(),

  // F052
  (() => {
    return {
      domain: 'comm',
      title: 'CAN 节点一发报文立即进入 Bus-Off，示波器见显性时 CANH=1.5V、CANL=3.5V',
      modelFamily: 'CAN 差分显性/隐性电平极性模型 V_diff = V_CANH - V_CANL',
      branchTag: '现场排线将 CANH 与 CANL 交叉反接致显性差分极性颠倒',
      operatingPoint: '500kbps ISO 11898 CAN 总线（隐性 V_CANH=V_CANL=2.5V，显性 V_CANH=3.5V、V_CANL=1.5V → V_diff=+2.0V）',
      symptom: '新增从节点接入 CAN 干线后，整条总线错误帧激增且该节点秒进 Bus-Off 脱离总线，拆回单机环回自测完全正常。',
      hypotheses: [
        { text: '新节点接入干线的接插件将 CANH 与 CANL 交叉反接，导致本节点发出显性位时干线端看到 V_CANH=1.5V、V_CANL=3.5V（V_diff=-2.0V），永远被判隐性/位错误', plausible: true },
        { text: '新节点波特率配置成了 250kbps 与主干 500kbps 不一致', plausible: true },
        { text: '新节点 CAN 收发器电源 5V 未焊接', plausible: true },
        { text: 'CAN 报文标准 ID 与扩展 ID 冲突导致 Bus-Off', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '双通道同步抓取干线侧 CANH 与 CANL 对 GND 电压波形（以正常主节点发送为触发基准）',
          ref: 'CAN GND',
          mode: '上电',
          instrument: '示波器双通道（CH1=接插件 CANH，CH2=接插件 CANL）',
          reading: '正常主节点发帧时 CH1 向上跳至 3.5V、CH2 向下跳至 1.5V（V_diff=+2.0V）；轮到故障新节点发帧时，CH1 竟然向下跳到 1.5V、CH2 向上跳到 3.5V（V_diff=-2.0V，完全反相！）',
          evidence: '同一根干线上两节点极性完全相反，瞬间铁证锁定 CANH/CANL 反接，彻底证伪波特率不一致与 5V 电源未焊。',
          discriminating: true,
        },
        {
          point: '断电蜂鸣档核查新节点收发器 Pin7(CANH)/Pin6(CANL) 到现场接插件定义连通性',
          ref: '收发器引脚',
          mode: '断电',
          instrument: '万用表通断档',
          reading: '收发器 Pin7(CANH) 连到了接插件标注 CANL 针脚，Pin6(CANL) 连到了标注 CANH 针脚（线束压接反了！）',
          evidence: '物理核实接插件/线束交叉反接。',
          discriminating: true,
        },
        {
          point: '测新节点收发器 VCC 电压与总线隐性静态电平',
          ref: 'GND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: 'VCC=5.00V，隐性态 CANH=2.50V、CANL=2.50V',
          evidence: '隐性静态电平两边对称都是 2.5V，光用万用表测静态直流根本查不出 CANH/CANL 接反！',
          discriminating: false,
        },
        {
          point: '检查新节点固件 CAN 波特率预分频与采样点配置',
          ref: '代码审阅',
          mode: '断电',
          instrument: 'IDE',
          reading: '精准 500kbps，采样点 80%，与主干一致',
          evidence: '排除软件波特率配置错误。',
          discriminating: false,
        },
      ],
      causes: [
        '新节点接插件/线束将 CANH 与 CANL 交叉反接，显性差分电压变成 -2.0V，导致位监测报错并迅速累加错误计数器进 Bus-Off',
        'CAN 节点波特率与总线不匹配',
        'CAN 收发器 5V 供电缺失',
        '总线缺少 120Ω 终端电阻',
      ],
      correctCause: 0,
      fixes: [
        '纠正接插件/线束压接使 CANH 对 CANH、CANL 对 CANL（并在原理图/丝印标明接插件针序防呆定义与色标规范）',
        '在软件里打开 CAN 控制器自动 Bus-Off 恢复掩盖极性反接',
        '在 CANH 和 CANL 间加大终端电阻到 1kΩ',
        '把该节点 CAN 控制器波特率改为 250kbps 试试',
      ],
      correctFix: 0,
      retest: {
        condition: '改正线序后，满载 500kbps 80% 总线负载率连续双向收发 10 万帧并读节点 TEC/REC 错误计数器',
        question: '哪组数据证明 CAN 节点物理接入与帧仲裁完全正常？',
        options: [
          '示波器见所有节点显性位均一致满足 V_CANH≈3.5V、V_CANL≈1.5V（V_diff≈+2.0V），满载 10 万帧 TEC=0、REC=0、零错误帧',
          '万用表测隐性态 CANH=2.5V、CANL=2.5V 即可确认线序正确',
          '只要不再进 Bus-Off，偶尔有几百个错误帧属正常现象',
          '只做单机内部环回自测通过即可上线',
        ],
        correctIndex: 0,
        rationale: '隐性态 CANH/CANL 对称同为 2.5V 无法验极性，必须靠动态显性波形 V_CANH > V_CANL (+2.0V) 与零错误计数器闭环验收。',
      },
      formula: 'ISO 11898 显性门限 V_diff = V_CANH - V_CANL >= +0.9V（典型 +2.0V），隐性 <= +0.5V（典型 0V）；反接后 V_diff = 1.5 - 3.5 = -2.0V，被恒判隐性引发位仲裁冲突。',
      falsificationNote: '万用表静态隐性均 2.5V 极易麻痹排查；示波器同屏拍到两节点发帧极性刚好相反叠加通断核查，一招锁定 CANH/CANL 反接。',
    };
  })(),

  // F053
  (() => {
    const tauBadUs = 45e3 * 120e-12 * 1e6;
    const tauGoodNs = 60 * 120e-12 * 1e9;
    return {
      domain: 'comm',
      title: 'CAN 500kbps 两节点桌面联调通信彻底失败，断电测 CANH-CANL 为 45kΩ',
      modelFamily: 'CAN 显性→隐性恢复放电时间常数模型 τ = R_term · C_bus',
      branchTag: '双端均未装 120Ω 终端电阻致隐性沿缓慢拖尾无法归零',
      operatingPoint: '500kbps（单 bit=2.0µs）桌面 30cm 短线 2 节点 CAN 联调（线缆与节点寄生电容约 120pF）',
      symptom: '哪怕只用 30cm 短线在桌面把两个 CAN 节点直连，500kbps 下完全收不到一帧正确数据，报错全为格式/位错误；把速率骤降到 20kbps 竟偶尔能通。',
      hypotheses: [
        { text: 'CAN 隐性态靠终端电阻把 CANH/CANL 寄生电容拉回 0V 差分，无 120Ω 终端时仅靠 45kΩ 放电时间常数达 5.4µs，远超 2µs 位宽，显性拖尾抹平后续隐性位', plausible: true },
        { text: '两个节点 CANH 与 CANL 反接', plausible: true },
        { text: '两个节点波特率不一致', plausible: true },
        { text: '30cm 桌面短线绝对不需要 120Ω 终端电阻，肯定是软件滤波器配错了', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '500kbps 发送瞬间，用示波器观察差分波形 V_diff = V_CANH - V_CANL 的上升沿（隐性→显性）与下降沿（显性→隐性）',
          ref: 'GND（双通道 CH1-CH2）',
          mode: '上电',
          instrument: '示波器双通道相减',
          reading: `隐性→显性上升沿极快（~30ns，+2.0V 极性正确），但显性→隐性下降沿呈漫长鲨鱼鳍指数拖尾（τ ≈ ${fmt(tauBadUs, 1)}µs！），2µs 后差分仍残余 +1.4V，后续隐性位彻底被拉死成显性`,
          evidence: '极性正确证伪反接；“上升陡、下降拖成巨型鲨鱼鳍”是 CAN 漏装终端电阻的标志性物理波形！（区别于 RS485 短线无终端也能通！）',
          discriminating: true,
        },
        {
          point: '断电测总线 CANH-CANL 间电阻，并补接两颗 120Ω 终端电阻复测波形与 500kbps 通信',
          ref: 'CANH-CANL',
          mode: '断电',
          instrument: '万用表电阻档 + 示波器',
          reading: `断电原阻值高达 45kΩ（完全无终端电阻！）；补接两颗 120Ω（并联 60Ω，对应网表审计 R14）后隐性下降沿骤缩至 ${fmt(tauGoodNs, 1)}ns，500kbps 立刻 100% 无错通信`,
          evidence: '补终端电阻后下降沿从微秒级压缩至纳秒级，100% 证实 CAN 哪怕 10cm 桌面短线也必须接终端电阻提供隐性泄放回路。',
          discriminating: true,
        },
        {
          point: '检查软件验收滤波器设置',
          ref: '代码审阅',
          mode: '断电',
          instrument: 'IDE',
          reading: '配置为接收全 ID（Mask=0x000）',
          evidence: '排除软件滤波拦截。',
          discriminating: false,
        },
        {
          point: '把通信速率降到 20kbps（单 bit=50µs >> 5.4µs）测试',
          ref: 'CAN 总线',
          mode: '上电',
          instrument: 'CAN 分析仪',
          reading: '20kbps 下勉强能收到帧',
          evidence: '进一步旁证是 RC 下降时间常数 5.4µs 卡死了高速位宽。',
          discriminating: false,
        },
      ],
      causes: [
        'CAN 总线两端均未安装 120Ω 终端电阻，显性转隐性失去低阻泄放通道（τ=5.4µs > 2µs 位宽），导致显性拖尾覆盖后续隐性位',
        '软件接收过滤器过滤掉了所有报文 ID',
        'CANH 与 CANL 极性反接',
        '两个节点波特率不同步',
      ],
      correctCause: 0,
      fixes: [
        '在 CAN 总线首尾两端各配 120Ω 终端电阻（或各用两颗 60Ω 分裂终端中点经 4.7nF 电容接地兼顾共模 EMI 滤波），确保断电总线等效 60Ω',
        '只把波特率永久降到 20kbps 省去两颗电阻',
        '在 CANH 和 CANL 间并联 10nF 电容加速放电（会更严重拖垮下降沿！）',
        '只在软件里放宽采样点到 95% 勉强通信',
      ],
      correctFix: 0,
      retest: {
        condition: '安装标准双端 120Ω（或分裂终端）后，在 1Mbps 最高速下测显性→隐性下降时间及全负载零错帧',
        question: '为何 CAN 哪怕 10cm 短线也绝不可省终端电阻，复测怎么卡死验收？',
        options: [
          'CAN 收发器仅主动驱动显性态、隐性态呈高阻完全依赖终端电阻放电归零；复测须确认断电 CANH-CANL≈60Ω，隐性下降沿干净陡峭（<100ns），500kbps/1Mbps 下 TEC=REC=0',
          '只要桌面短线 20kbps 通了就不用装 120Ω 终端',
          '只在一端焊一颗 10kΩ 电阻就算有了终端泄放',
          '只要显性上升沿够快，下降沿拖尾 1.5µs 也没关系',
        ],
        correctIndex: 0,
        rationale: 'CAN 的终端电阻身兼双职：长线时做阻抗匹配防反射，短线时做显性→隐性的核心泄放通路，缺一不可。',
      },
      formula: `显性转隐性放电常数 τ_rec = R_bus × C_bus；无终端时 R_bus≈45kΩ → τ = ${fmt(tauBadUs, 1)}µs > T_bit(2.0µs) 必死；双端 120Ω（60Ω）时 τ = ${fmt(tauGoodNs, 1)}ns，瞬间归零。`,
      falsificationNote: '显性上升陡且 +2.0V 证伪反接；下降沿巨型 5.4µs 鲨鱼鳍 + 断电 45kΩ，补 120Ω 后 500kbps 秒通，彻底破除“短线不用 CAN 终端”的误区。',
    };
  })(),

  // F054
  (() => {
    const rSerNeed = 55 - 22;
    return {
      domain: 'comm',
      title: '24MHz SPI 读外部 Flash 偶发数据整体左移 1 bit，降到 4MHz 正常',
      modelFamily: '高速时钟源端串联阻尼匹配模型 R_s = Z_0 - R_drv',
      branchTag: '12cm 长 SCK 走线无源端串阻引起振铃回勾双触发时钟',
      operatingPoint: '3.3V 24MHz SPI（MCU GPIO 设最高压摆率 tr≈1.8ns，驱动内阻 R_drv≈22Ω，12cm SCK 走线 Z_0≈55Ω，无串联阻尼电阻）',
      symptom: '读外部 Flash 的 JEDEC ID 在 4MHz 下 100% 正确（0xEF4018）；切到 24MHz 后偶发读成 0xDE8030 或 0xDF8031（整体左移 1 bit 的典型双时钟触发！）。',
      hypotheses: [
        { text: '12cm SCK 走线相对 1.8ns 快边沿构成传输线，源端缺失 33Ω 阻尼匹配导致 Flash 接收端上升沿剧烈过冲并回勾跌破施密特迟滞门限，被 Flash 误计成两次时钟沿', plausible: true },
        { text: 'Flash 芯片最高仅支持 10MHz 时钟频率', plausible: true },
        { text: '软件 SPI CPOL/CPHA 相位模式配错', plausible: true },
        { text: 'SPI 是同步时钟总线，时钟频率越高一定需要更强的上拉电阻', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '用 >=300MHz 示波器 + 短地弹簧紧贴 Flash 芯片 SCK 引脚（末端接收点，切勿只测 MCU 源端！）抓上升沿',
          ref: 'Flash 相邻 GND 脚',
          mode: '上电',
          instrument: '高带宽示波器 + 弹簧地针（10ns/div）',
          reading: 'Flash SCK 脚上升沿过冲飙至 4.65V，随即剧烈回勾深跌至 1.15V 再回弹至 3.3V（单调性完全破坏，回勾谷值穿破 1.4V 低门限，被 Flash 内部计为两次上升沿！）',
          evidence: '紧贴接收端实拍“非单调深度回勾跨门限”，完美解释为何读出数据凭空左移 1 bit（多计了一拍时钟）。',
          discriminating: true,
        },
        {
          point: '在靠近 MCU SCK 源端处串联 33Ω 贴片阻尼电阻（并保持 24MHz 与原固件完全不变）复测 Flash 端 SCK 波形与读 ID',
          ref: 'Flash 相邻 GND 脚',
          mode: '上电',
          instrument: '高带宽示波器 + 压测日志',
          reading: `加靠近源端 ${fmt(rSerNeed, 0)}Ω 串联电阻匹配 Z_0=55Ω 后，过冲由 4.65V 压回 3.45V、上升沿单调平滑零回勾，24MHz 连续 10 万次读 Flash 0 错位`,
          evidence: '仅加源端 33Ω 电阻就在 24MHz 下零错，100% 证伪 Flash 限速 10MHz 与 CPOL/CPHA 配置错。',
          discriminating: true,
        },
        {
          point: '将 SPI 波特率降到 4MHz（保持 GPIO 最高压摆率）重测 Flash 端 SCK 边沿',
          ref: 'Flash GND',
          mode: '上电',
          instrument: '示波器',
          reading: '注意：4MHz 时单个边沿依然有回勾（由 tr=1.8ns 决定而非 24MHz 时钟频率！），但因走线反射在边沿期偶发触发概率随时间窗略变化，实为潜伏隐患！',
          evidence: '颠覆新手直觉：反射取决于“边沿上升时间 tr”而非“基频 MHz”！降频不能彻底消除快边沿振铃隐患！',
          discriminating: false,
        },
        {
          point: '核对 SPI 模式 CPOL/CPHA 与 Flash 规格书最大时钟',
          ref: 'Datasheet & 代码',
          mode: '断电',
          instrument: '文档核对',
          reading: 'Mode 0 正确，该 W25Q Flash 支持高达 104MHz',
          evidence: '排除协议相位错与芯片降频限制。',
          discriminating: false,
        },
      ],
      causes: [
        'MCU 超快压摆率（1.8ns）驱动 12cm 无阻尼 SCK 走线产生严重反射振铃，接收端非单调回勾跌至 1.15V 被 Flash 误判双时钟沿致数据左移 1 bit',
        'Flash 芯片只支持最高 10MHz 频率',
        '软件 SPI CPOL/CPHA 配置反了',
        'SCK 走线漏接外部 4.7kΩ 上拉电阻',
      ],
      correctCause: 0,
      fixes: [
        '紧靠 MCU 源端在 SCK（及高速 MOSI/MISO 源端）串联核算阻尼电阻 R_s≈Z_0-R_drv（约 22Ω~33Ω）实现源端匹配，同时合理下调过激的 GPIO 压摆率（OSPEEDR）',
        '在 Flash SCK 接收端对地并联一颗 1nF 电容（会严重钝化 24MHz 时钟破坏建立保持时间）',
        '将 33Ω 电阻焊在远离 MCU 的 Flash 接收端（源端串联匹配必须紧贴驱动源端才有效！）',
        '在软件里每次读出数据右移 1 bit 强行修正',
      ],
      correctFix: 0,
      retest: {
        condition: '源端串联 33Ω 电阻后，在低温 -20°C（驱动器最快、最易过冲回勾！）+ 3.6V 高电源上限下紧贴 Flash SCK 脚测上升沿单调性',
        question: '为什么源端匹配复测最恶劣角是“低温 -20°C + 最高 VDD 3.6V”？',
        options: [
          '低温+高电压下 CMOS 驱动速度最快、内阻最小、反射过冲回勾最严重；此时紧贴接收端 SCK 脚测得上升/下降沿严格单调无回勾、过冲 <= 3.9V 且百万次读校验 0 错位才算通过',
          '常温 25°C 下只要把速度降到 4MHz 读对即可',
          '把 33Ω 电阻放在 Flash 脚旁边和放 MCU 脚旁边效果完全一样',
          '用 20MHz 限宽示波器看 SCK 波形光滑即可验收',
        ],
        correctIndex: 0,
        rationale: '高速时钟信号完整性最看重“接收端穿越逻辑门限区间的绝对单调性”，且低温高电压对应最快边沿最严苛角。',
      },
      formula: `源端匹配电阻 R_s = Z_0 - R_drv = 55Ω - 22Ω = ${fmt(rSerNeed, 0)}Ω；临界走线长度 L_crit ≈ tr × v / 6 = 1.8ns×15cm/ns/6 = 4.5cm < 12cm，故 12cm 走线必显传输线反射效应。`,
      falsificationNote: '核对规格 104MHz 与 Mode 0 证伪限速与相位错；紧贴 Flash SCK 实拍 4.65V→1.15V 非单调回勾，紧靠 MCU 源端加 33Ω 瞬间根治。',
      hwSwBoundary: '硬件源端串联 22Ω~33Ω 与固件适度降低 GPIO OSPEEDR（不要无脑全开 Very High）配合，可从根源消灭时钟振铃。',
    };
  })(),

  // F055
  (() => {
    const vMid = 3.3 * 0.5;
    return {
      domain: 'comm',
      title: '双从机共享 SPI 总线，单焊各正常，同焊后 MISO 满屏 1.65V 半高台阶',
      modelFamily: '多从机推挽输出总线竞争分压模型 V_mid = VDD·R_n/(R_p+R_n)',
      branchTag: '从机 B 在 CS=1 时未将 MISO 释放为三态高阻，引发推挽对顶',
      operatingPoint: '3.3V SPI 总线挂载 Flash（CS1）与某特殊隔离器/ADC（CS2），共用 SCK/MOSI/MISO',
      symptom: '只焊 Flash 时读写完美；只焊 ADC 时采样完美；两颗芯片同时焊到板上后，无论选中哪一颗，MISO 读出全乱码，且供电电流比正常多出 22mA。',
      hypotheses: [
        { text: '其中一颗从机（或其输出侧单向缓冲/隔离器）在自身 CS 拉高释放时并未把 MISO 切为高阻三态，始终强推挽输出 0 或 1 与另一从机对顶成 ~1.65V 半高竞争态', plausible: true },
        { text: '软件片选信号 CS1 与 CS2 同时拉低选中了两颗从机', plausible: true },
        { text: '两颗从机合并后总线电容翻倍导致边沿过慢', plausible: true },
        { text: 'SPI 协议规范不允许两颗不同类型器件共用 MISO', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '选中 Flash（确认 CS1=0V、CS2=3.30V）通信期间，三通道同屏测 CS1、CS2 与 MISO 波形',
          ref: 'GND',
          mode: '上电',
          instrument: '示波器三通道直流耦合',
          reading: `CS1=0.00V、CS2=3.30V（片选严格互斥，排除软件双选！），但 MISO 在多个 bit 出现 ${fmt(vMid, 2)}V 中间半高台阶（当 Flash 推 1 而未三态的 ADC 推 0 对顶分压时发生！）`,
          evidence: '片选互斥却出现典型 1.65V 半高电平台阶叠加 22mA 额外电流，100% 锁定“未选中器件仍推挽驱动 MISO 争抢总线”。',
          discriminating: true,
        },
        {
          point: '在 CS2=3.30V（非选中态）下，通过一颗 1kΩ 电阻分别将 ADC 的 MISO 输出脚轻拉至 3.3V 与 GND，检验其是否真高阻三态',
          ref: 'GND / 3.3V',
          mode: '上电',
          instrument: '1kΩ 探测电阻 + 万用表直流档',
          reading: '即使 CS2=3.30V，用 1kΩ 往 3.3V 拉时 ADC_MISO 仍纹丝不动死锁在 0.08V（输出内阻仅 ~25Ω 而非高阻！说明该 ADC/缓冲器无 CS 控制三态功能！）',
          evidence: '“1kΩ 上下拉探测法”是判断引脚是否真高阻三态的黄金绝招，直接抓出流氓非三态输出引脚。',
          discriminating: true,
        },
        {
          point: '单独焊一颗器件测试 MISO 波形',
          ref: 'GND',
          mode: '上电',
          instrument: '示波器',
          reading: '单焊时均为漂亮 0V/3.3V 满摆幅方波',
          evidence: '证实两颗芯片本身都完好，问题出在共享总线释放机制。',
          discriminating: false,
        },
        {
          point: '仅用数字逻辑分析仪观察 MISO 数据流',
          ref: 'GND',
          mode: '上电',
          instrument: '数字逻辑分析仪',
          reading: '逻辑分析仪把 1.65V 对顶台阶随机切成了杂乱的 0/1 码，看不出半高竞争冲突',
          evidence: '再次提醒：排查总线推挽对顶冲突必须看示波器模拟电压台阶，绝不能只看数字逻辑分析仪。',
          discriminating: false,
        },
      ],
      causes: [
        'ADC（或其外挂单向缓冲器）在 CS2=1 时未将 MISO 释放成高阻三态，与 Flash 的推挽 MISO 输出对顶形成 1.65V 竞争态与额外 22mA 灌流',
        '软件同时拉低了 CS1 与 CS2',
        '两颗器件并联容性负载过大拖慢边沿',
        'MCU MISO 引脚错配成了推挽输出',
      ],
      correctCause: 0,
      fixes: [
        '在非三态从机的 MISO 输出端串联一颗由 CS2 直接使能的三态单路缓冲门（如 SN74LVC1G125，OE 低有效接 CS2，CS2=1 时强制切为真高阻），或为其分配独立 SPI 通道',
        '在两颗从机的 MISO 线上各串一颗 10kΩ 电阻继续硬并（会严重毁掉高速波形且仍存在分压竞争）',
        '降低 SPI 时钟速率到 100kHz 避免对顶',
        '软件每次通信后把 MCU 的 MISO 改配成开漏',
      ],
      correctFix: 0,
      retest: {
        condition: '为非三态从机补加由 CS2 控制的 74LVC1G125 三态门后，用 1kΩ 上下拉法验证高阻态，并在高速交替轮询两颗从机时抓 MISO 波形',
        question: '哪项双阶段复测证明多从机 SPI 彻底消除竞争冲突？',
        options: [
          'CS1=CS2=1 时用 1kΩ 拉 MISO 可轻松跟到 3.3V/0V（确认真三态）；高速交替读写两从机时 MISO 全程满幅 0V/3.3V 零半高台阶，多余 22mA 对顶电流消失，10 万帧 0 误码',
          '只要把芯片换成不同批次再试一次不乱码即可',
          '只测单颗 Flash 通过即可，不测两颗交替连续读写',
          '允许对顶台阶存在，只要 1.65V 偶尔被 MCU 读成正确位就行',
        ],
        correctIndex: 0,
        rationale: '共享推挽总线必须确保任意时刻至多只有 1 个驱动器处于有效输出态，其余均为高阻态。',
      },
      formula: `双推挽对顶分压 V_mid = VDD × R_n / (R_p + R_n) ≈ 3.3 × 0.5 = ${fmt(vMid, 2)}V，同时流过 I_short = 3.3 / (R_p + R_n) ≈ 22mA~60mA 无谓冲击电流，长期威胁 IO 寿命。`,
      falsificationNote: '示波器拍到 CS 互斥却现 1.65V 半高台阶证伪软件双选；1kΩ 上下拉探测法直接坐实非选中从机 MISO 未释放三态。',
      hwSwBoundary: '先查示波器 CS1/CS2 是否互斥（定界软件双选 vs 硬件不释放三态），再用 1kΩ 探测法锁死真凶器件。',
    };
  })(),
];

// ============================================================================
// 5. ADC (10 题: F056 - F065)
// ============================================================================

const ADC_CASES: RawCase[] = [
  // F056
  (() => {
    const rEq = phys.par(100e3, 100e3);
    const errMv = phys.sarErrMv(2.5, 450, rEq, 10);
    return {
      domain: 'adc',
      title: '12-bit SAR ADC 经 100kΩ/100kΩ 分压快速多通道扫描，读数偏低 1020mV 且受前通道串扰',
      modelFamily: 'SAR ADC 采样保持电容 RC 建立模型 V_err = ΔV·exp(-t_acq/(R_eq·C_sh))',
      branchTag: '高源阻 50kΩ 与短采样时间 450ns 致采样电容严重未建立',
      operatingPoint: '12-bit SAR ADC（C_sh=10pF，Vref=3.3V，采样窗口 t_acq=450ns），CH1 接 0V、CH2 接 5V 经 100kΩ/100kΩ 分压（目标 2.50V，R_eq=50kΩ），连续扫描 CH1→CH2',
      symptom: '单通道静止测 CH2 偶尔看似还行；开启 CH1(0V)→CH2(2.5V) 高速多通道循环扫描后，CH2 读数骤降到 1.48V（偏低超过 1V！），把 CH1 改接 3.3V 时 CH2 读数又神奇跳成 2.83V！',
      hypotheses: [
        { text: '分压等效源阻高达 50kΩ，RC 时间常数 τ=500ns 超过 450ns 采样窗口，C_sh 带着前通道残留电荷来不及充到 2.50V（12-bit 需至少 9τ=4.5µs），引发严重建立不足与前通道记忆串扰', plausible: true },
        { text: 'PCB 上 CH1 与 CH2 走线之间存在严重锡桥微短路', plausible: true },
        { text: '分压电阻 100kΩ 焊成了 220kΩ 导致分压偏低', plausible: true },
        { text: 'ADC 12-bit 分辨率本身就有 1V 左右的非线性误差', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '保持多通道扫描不变，将固件 ADC 采样时间 t_acq 由 450ns（3 周期）拉长至 12µs（> 20τ）复测 CH2 读数',
          ref: 'ADC 读数与 CH2 焊盘',
          mode: '上电',
          instrument: '固件配置调整 + 串口读数',
          reading: `原 t_acq=450ns 时理论残余误差高达 ${fmt(errMv, 0)}mV（实测读 1.48V）；拉长采样时间至 12µs 后，无论 CH1 是 0V 还是 3.3V，CH2 瞬间精准稳在 2.500V±2mV！`,
          evidence: '不动硬件仅拉长采样窗口 CH2 立刻精准且消除对 CH1 的依赖，100% 证伪 PCB 锡桥短路与电阻贴错！',
          discriminating: true,
        },
        {
          point: '在原始 450ns 快采下，用高阻 ×10 示波器探头贴近 CH2 引脚观察 ADC 多路开关切换瞬间的微小电荷反冲跌落',
          ref: 'VSSA',
          mode: '上电',
          instrument: '示波器 AC 耦合（200ns/div）',
          reading: '每次切换至 CH2 瞬间引脚电压被内部空载 C_sh 拉出明显向下尖坑且在 450ns 内远未爬回 2.50V（而静态万用表测分压点精准为 2.500V）',
          evidence: '静态电压精准 2.500V 但动态切换瞬间来不及充回，直指源阻抗 50kΩ 与采样窗 450ns 失配。',
          discriminating: true,
        },
        {
          point: '断电测 CH1 与 CH2 引脚间绝缘电阻',
          ref: 'CH1 / CH2',
          mode: '断电',
          instrument: '万用表电阻档',
          reading: '> 20MΩ（无任何锡桥漏电）',
          evidence: '排除物理短路串扰。',
          discriminating: false,
        },
        {
          point: '仅用万用表直流档测 CH2 静态分压电压',
          ref: 'VSSA',
          mode: '上电',
          instrument: '万用表直流档',
          reading: '2.500V（看似完美无缺！）',
          evidence: '万用表直流档极易误导排查方向，让工程师以为硬件没问题而去瞎查代码公式。',
          discriminating: false,
        },
      ],
      causes: [
        '100kΩ/100kΩ 分压等效源阻 50kΩ 与 10pF 采样电容形成 500ns 时间常数，450ns 采样窗口远不足 12-bit 所需的 9τ(4.5µs)，造成严重未建立与通道间电荷串扰',
        'CH1 与 CH2 走线间存在助焊剂漏电短路',
        '分压电阻阻值贴错',
        'ADC 基准电压 VREF 跌落导致读数偏低',
      ],
      correctCause: 0,
      fixes: [
        '硬件端降低源阻抗（高阻信号前加轨到轨运放电压跟随器缓冲 + R_iso/C_ext 电荷桶，或低速测量在允许功耗内改小分压电阻并加局部储能电容），同时软件端按 t_acq >= (N+1)·ln(2)·R_eq·C_sh 配置充足采样周期',
        '仅在 CH2 软件读数里手工硬加上 +1.02V 固定偏移补偿',
        '在 CH2 上不改采样周期直接换一颗 16-bit ADC 提升精度',
        '把 100kΩ 分压改大成 1MΩ 进一步省电',
      ],
      correctFix: 0,
      retest: {
        condition: '加运放缓冲（或按公式核算降源阻 + 充足采样窗）后，在最高目标扫描速率下交替注入 CH1=0V 与 CH1=3.3V 极端跳变边界，检定 CH2 误差',
        question: '哪项“前通道极限跳变边界复测”能彻底证明零通道串扰？',
        options: [
          '当 CH1 在 0V 与 3.3V 间极限翻转时，紧随其后的 CH2(2.500V) 读数漂移 < ±1 LSB（< 1mV），与静态单通道读数完全一致',
          '只做 CH2 单通道连续采样 1000 次读数稳定即可',
          'CH1 固定接 2.5V 时测得 CH2 为 2.500V 即可验收',
          '允许 CH2 随 CH1 波动 ±50mV，靠软件加减常数补偿',
        ],
        correctIndex: 0,
        rationale: '单通道稳态采样因上一次已在 2.5V 不会暴露未建立误差！只有前通道给极限反相电压（0V ↔ 3.3V）才能逼出真实的建立不足串扰。',
      },
      formula: `R_eq = 100k//100k = 50kΩ，τ = R_eq·C_sh = 500ns；12-bit 半 LSB 建稳需 t_acq >= 9.01τ = 4.5µs；仅采 450ns 时残余误差 ΔV = 2.5×e^(-450/500) = ${fmt(errMv, 0)}mV。`,
      falsificationNote: '万用表静态 2.500V 极具迷惑性；CH1 电压竟能双向牵引 CH2 读数且拉长 t_acq 至 12µs 瞬间消除串扰，铁证锁定 SAR 采样建立不足。',
      hwSwBoundary: '硬件源阻抗 R_eq（或运放缓冲）与软件采样周期寄存器 t_acq 共同决定建立精度，必须联立公式校验。',
    };
  })(),

  // F057
  (() => {
    const rEq = phys.par(220e3, 33e3);
    const vLeakMv = 6.5e-6 * rEq * 1000;
    return {
      domain: 'adc',
      title: '24V 高阻分压采样常温极准，进 75°C 老化箱后读数凭空高出 187mV',
      modelFamily: '钳位肖特基二极管高温反漏电流误差模型 ΔV = I_R(T) · R_eq',
      branchTag: 'BAT54S 肖特基保护管 75°C 反向漏流飙至 6.5µA 注入高阻节点',
      operatingPoint: '24V 电池采样分压（R_top=220kΩ，R_bot=33kΩ → 正常 3.13V，R_eq=28.7kΩ），ADC 口加了一颗双肖特基 BAT54S 钳位至 3.3V 与 GND',
      symptom: '常温 25°C 下电压采集精度达 ±0.1%；放入 75°C 高温箱烤机时，真实输入仍为 24.00V，但 ADC 测得引脚电压凭空抬高 +187mV（报错 25.4V 误报过压！）。',
      hypotheses: [
        { text: '肖特基二极管 BAT54S 反向漏电流随温度每升 10°C 翻倍，75°C 时上管（接 3.3V）反漏达 ~6.5µA，流过 28.7kΩ 高阻分压节点产生 +187mV 正误差', plausible: true },
        { text: '220kΩ 与 33kΩ 电阻温漂差导致分压抬高 6%', plausible: true },
        { text: 'MCU 内部 ADC 基准 VREF 在 75°C 下跌了 6%', plausible: true },
        { text: '高温下空气导电把 24V 直接泄漏到了 3.13V 节点', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '75°C 高温箱内用高精度万用表分别直测 ADC 引脚真实物理电压、VREF 电压与 24V 输入电压',
          ref: 'VSSA',
          mode: '上电',
          instrument: '高温箱引出线 + 四位半万用表',
          reading: `24.00V 与 VREF=3.300V 均纹丝不动（排除 VREF 温漂！），但 ADC 节点实际物理电压真的从 3.130V 抬高到了 ${fmt(3.13 + vLeakMv / 1000, 3)}V（+187mV！）`,
          evidence: 'VREF 未漂且物理节点电压真升高了 187mV，排除了 ADC 模块温漂；6% 巨大漂移也远超 100ppm 电阻温漂（50°C 温差最多漂 0.5%）。',
          discriminating: true,
        },
        {
          point: '吹掉端口钳位肖特基 BAT54S（保持同一对 220k/33k 电阻），再次放回 75°C 高温箱测同一节点电压',
          ref: 'VSSA',
          mode: '上电',
          instrument: '四位半万用表',
          reading: '拆除 BAT54S 后，75°C 高温下节点电压稳稳保持 3.131V（误差跌回 < 2mV！）',
          evidence: '移除 BAT54S 高温误差立即归零，铁证锁定肖特基高温反漏电流注入高阻节点。',
          discriminating: true,
        },
        {
          point: '常温 25°C 下拆测 BAT54S 反向电阻',
          ref: '二极管两端',
          mode: '断电',
          instrument: '普通万用表电阻档',
          reading: '常温下呈 OL 开路，看起来完全“正常”',
          evidence: '肖特基常温漏流仅百 nA，在常温桌面根本抓不到，只有高温+高源阻才会瞬间爆发！',
          discriminating: false,
        },
        {
          point: '查 220kΩ/33kΩ 电阻规格书温漂系数',
          ref: 'BOM 规格',
          mode: '断电',
          instrument: 'BOM 核对',
          reading: '均为 ±100ppm/°C（50°C 极限反向温漂最多 1%，远解释不了 6% 飙升）',
          evidence: '量化证伪纯电阻温漂主导。',
          discriminating: false,
        },
      ],
      causes: [
        '高阻分压节点（R_eq=28.7kΩ）挂接了高温漏流极大的肖特基二极管 BAT54S，75°C 下 ~6.5µA 反向漏电注入节点产生 +187mV 严重偏置误差',
        '分压电阻温漂过大造成 6% 偏移',
        'ADC 基准电压源高温跌落 6%',
        'PCB 绿油高温绝缘失效漏电',
      ],
      correctCause: 0,
      fixes: [
        '将肖特基 BAT54S 替换为超低漏电硅开关管/专用低漏钳位器件（如 BAV199，85°C 漏流 < 5nA）或将分压移到低阻缓冲之后，同时严控保护管漏流 × R_eq < 0.5 LSB',
        '改换另一家厂商生产的同类 BAT54S 肖特基二极管',
        '把 220kΩ/33kΩ 改成 2.2MΩ/330kΩ 进一步省电（误差将暴涨 10 倍！）',
        '直接拆除所有 ESD 保护不做任何过压防护',
      ],
      correctFix: 0,
      retest: {
        condition: '换装超低漏电 BAV199（<5nA）后，在 85°C 高温箱静置 30 分钟核验全量程采样精度，并做端口瞬态过压保护验证',
        question: '哪项高温复测结果证明精度与防护双达标？',
        options: [
          '85°C 高温下全量程物理节点与 ADC 采样总漂移 < ±5mV（漏流压降 < 0.2mV），且输入瞬态拉至 36V 时被安全钳位不伤 MCU 引脚',
          '常温 25°C 下校准精准到 0.1% 即可发往现场',
          '拆除保护管裸奔通过 85°C 温箱测试即可',
          '在软件里根据芯片温度估算一个常数强行减去 187mV',
        ],
        correctIndex: 0,
        rationale: '高温高阻模拟口禁用普通肖特基钳位是资深模拟工程师的铁律，换低漏硅管（如 BAV199）须在最高工作温箱下核验精度。',
      },
      formula: `R_eq = 220kΩ // 33kΩ = ${fmt(rEq / 1000, 1)}kΩ；75°C 下 BAT54S 反漏 I_R≈6.5µA，引入节点误差 ΔV = I_R × R_eq = 6.5µA × 28.7kΩ = ${fmt(vLeakMv, 0)}mV；改用 BAV199（5nA）误差仅 0.14mV。`,
      falsificationNote: '高温实测 VREF 稳且节点物理真涨 187mV 证伪基准与电阻温漂；吹掉 BAT54S 后高温误差立即从 187mV 归零至 <2mV，铁证锁定肖特基漏电。',
    };
  })(),

  // F058
  (() => {
    const lsbErr = (3.4e-3 / 2.5) * 65536;
    return {
      domain: 'adc',
      title: '16-bit ADC 静态采集码值跳动 ±45 LSB，实测输入端干净纹波仅 0.1mV',
      modelFamily: 'SAR ADC VREF 逐次逼近瞬态脉冲下陷模型 ΔLSB = (ΔVref/Vref)·2^N',
      branchTag: 'VREF+ 引脚旁漏装 10µF 低 ESR 储能电容致位切换参考塌陷',
      operatingPoint: '16-bit 500kSPS 外部 SAR ADC（VREF=2.500V 基准源，1 LSB = 38.1µV，规范要求紧贴 VREF 脚放 10µF X7R 低 ESR 电容应对位电容阵瞬态抽流）',
      symptom: '把 ADC 输入端直接短接到稳压电池基准（纹波 < 0.1mV）测静态噪底，结果 16-bit 码值剧烈跳动且呈规律性偏高，峰值跳动达 ±45~89 LSB。',
      hypotheses: [
        { text: 'VREF+ 引脚紧贴处漏焊 10µF 低 ESR 储能电容，SAR 每拍逐次逼近瞬态抽走毫安级高频脉冲电流把 VREF 拉出 3.4mV 下陷，直接转化为近 90 LSB 误差', plausible: true },
        { text: '输入端前级运放噪底太大导致跳码', plausible: true },
        { text: 'SPI 读数时序偶尔错位读错了低 6 位', plausible: true },
        { text: '外部基准芯片标称 2.500V，万用表测着准就不可能是参考源的问题', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: 'ADC 连续高速转换期间，用示波器 AC 耦合 + 短地弹簧紧贴 ADC VREF+ 与 REFGND 引脚抓瞬态波形',
          ref: 'ADC REFGND 脚',
          mode: '上电',
          instrument: '示波器 AC 耦合（2mV/div，触发在 CONVST 转换信号）',
          reading: `每次 CONVST 触发后的 16 拍位比较周期内，VREF+ 引脚同步出现尖锐向下抽流跌落达 -3.4mV（对应 16-bit 误差高达 ${fmt(lsbErr, 0)} LSB！），停止转换时则恢复一条直线`,
          evidence: '抽流下陷与 CONVST 严格锁相且停止转换即消失，彻底击穿“万用表测 VREF 2.500V 就正常”的假象，锁定参考引脚缺局部高频储能。',
          discriminating: true,
        },
        {
          point: '紧贴 ADC VREF+ 与 REFGND 引脚（距离 < 2mm）补焊 10µF X7R 低 ESR 陶瓷电容（确认基准 IC 稳定支持容性负载），复测下陷与跳码',
          ref: 'ADC REFGND 脚',
          mode: '上电',
          instrument: '示波器 + 采集直方图',
          reading: '补焊 10µF 后 VREF+ 瞬态下陷从 -3.4mV 骤降至 < 40µV，16-bit 码值跳动立刻收敛至 ±2 LSB（符合芯片规格书 ENOB）',
          evidence: '未动前级运放和 SPI 代码即让跳码骤降 30 倍，彻底证伪前级噪声与 SPI 错位。',
          discriminating: true,
        },
        {
          point: '将 ADC 输入直接短接到 VREF/2 屏蔽前级运放再测跳码',
          ref: 'ADC 输入',
          mode: '上电',
          instrument: '采集直方图',
          reading: '甩掉前级运放后依然跳动 ±45 LSB 以上',
          evidence: '排除前级运放噪底分支。',
          discriminating: false,
        },
        {
          point: '万用表直流档测 VREF+ 电压',
          ref: 'REFGND',
          mode: '上电',
          instrument: '四位半万用表',
          reading: '2.5001V（极其精准的均值假象！）',
          evidence: '万用表低通平均完全滤掉了百纳秒级逐次逼近抽流尖坑。',
          discriminating: false,
        },
      ],
      causes: [
        'VREF+ 引脚旁缺少紧贴低 ESR 10µF 储能电容，SAR 位比较瞬态脉冲抽流把 VREF 拉塌 3.4mV，产生近 89 LSB 的动态码值抖动与增益畸变',
        '前级运放热噪声过大',
        'SPI 通信位错乱导致低位跳变',
        '基准芯片直流输出精度超差',
      ],
      correctCause: 0,
      fixes: [
        '紧贴 ADC VREF+/REFGND 焊盘 2mm 内布放 10µF 低 ESR X7R 电容（宽短粗走线低 ESL，并确保基准芯片或 VREF 缓冲运放可稳定驱动 10µF 容性负载）',
        '在基准芯片出口 4cm 远处放一颗 100µF 普通铝电解电容',
        '用软件对每次采样做 128 次平均掩盖参考塌陷引起的线性度/增益系统偏差',
        '把 ADC 采样率砍到 10Hz 放弃设计指标',
      ],
      correctFix: 0,
      retest: {
        condition: '就近补焊 10µF 低 ESR X7R 后，在满速 500kSPS 下测试静态直方图噪底、INL/DNL 线性度与 VREF 瞬态波形',
        question: '为什么单靠软件多次平均无法彻底修复参考塌陷，且正确验收指标是什么？',
        options: [
          'SAR 位切换抽流是随输入码值变化的非线性相关下陷，软件平均只能降白噪却消不掉系统性 INL/增益畸变；复测须在 500kSPS 满速下 VREF 瞬态下陷 < 0.1mV 且静态噪底达 ±2 LSB 以内',
          '只要万用表测得 VREF=2.500V 且软件平均后显示稳定就行',
          '只需在 1kSPS 极低速下测得 ±2 LSB 即可',
          '基准电容放在离 ADC 5cm 处只要容值够大效果相同',
        ],
        correctIndex: 0,
        rationale: 'SAR 基准瞬态塌陷取决于当前转换的比特权值，会产生与码字相关的非线性失真（INL 崩坏），绝不能靠软件滤波蒙混。',
      },
      formula: `16-bit 满量程 65536 码，Vref=2.500V 时 1 LSB = 38.1µV；瞬态下陷 3.4mV 对应码值误差 ΔLSB = (3.4mV / 2.5V)×65536 = ${fmt(lsbErr, 0)} LSB。`,
      falsificationNote: '甩掉前级运放仍跳码证伪前级噪声；CONVST 同步触发实拍 VREF+ 3.4mV 尖坑叠加补焊就近 10µF 立刻收敛至 ±2 LSB，铁证锁定参考储能缺失。',
    };
  })(),

  // F059
  (() => {
    const vGndShiftMv = 3.5 * 0.01 * 1000;
    return {
      domain: 'adc',
      title: '电机 PWM 一开启，静止温度传感器 ADC 读数恒定向正漂移 +35mV',
      modelFamily: '共阻抗地线压降干扰模型 V_offset = I_pwr · R_gnd_shared',
      branchTag: '模拟传感器回地接入 3.5A 功率大电流铜皮产生 35mV 地弹抬升',
      operatingPoint: '模拟温度传感器（10mV/°C，返回地接在主板左下角），电机 3.5A 功率地从主板右下角经同一段 10mΩ 细地铜皮回电源负极',
      symptom: '电机停转时温度传感器采样准确（25.0°C）；电机以 3.5A 恒流一启动，温度瞬间跳升 +3.5°C（ADC 电压固定多出 +35mV），一停机毫秒内又瞬间跌回 25.0°C。',
      hypotheses: [
        { text: '传感器返回地与 3.5A 电机大电流共享一段约 10mΩ 的地铜皮，功率回流压降把传感器参考地抬升了 +35mV，直接串入单端 ADC 测量电压', plausible: true },
        { text: '电机一启动瞬间发出的真实热量烤热了温度传感器', plausible: false },
        { text: '3.5A 电机拉低了 ADC 基准电压 VREF 导致读数虚高', plausible: true },
        { text: '电机 PWM 空间电磁辐射耦合进传感器信号线', plausible: true },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '电机 3.5A 运行态，万用表毫伏档直接测量“温度传感器本地地焊盘”相对“MCU VSSA 引脚”的直流电位差',
          ref: 'MCU VSSA 引脚',
          mode: '上电',
          instrument: '四位半万用表直流毫伏档',
          reading: `电机停转时两点地压差 0.1mV；电机 3.5A 运行时，传感器地焊盘竟比 MCU VSSA 高出 +${fmt(vGndShiftMv, 1)}mV，且数值与电机直流电流严格成线性正比！`,
          evidence: '两点“都是 GND”却相差整整 +35.0mV 直流电位差，精准解释 +3.5°C 瞬时漂移，直接证伪空间高频辐射与热传导。',
          discriminating: true,
        },
        {
          point: '保持电机 3.5A 运行，测 MCU VREF+ 对 VSSA 电压，并用独立飞线把传感器地单点改接到 MCU VSSA 复测漂移',
          ref: 'MCU VSSA',
          mode: '上电',
          instrument: '万用表 + ADC 读数',
          reading: 'VREF 稳在 3.300V（排除基准跌落）；传感器地独立改接至 MCU VSSA 后，电机启停瞬间读数波动立刻从 +35mV 降至 < 0.4mV',
          evidence: '切断共阻抗地路径即刻消除全部 +35mV 偏移，完美验证共阻抗耦合机理。',
          discriminating: true,
        },
        {
          point: '只改用 100% 直流恒流（不开 PWM 开关）驱动电机 3.5A 观察温度跳变',
          ref: 'ADC 读数',
          mode: '上电',
          instrument: '直流源',
          reading: '纯直流无 PWM 开关时，读数依然瞬间跳升 +35mV！',
          evidence: '纯直流下完全没有高频开关辐射依然 +35mV，彻底证伪 PWM 电磁辐射猜想！',
          discriminating: false,
        },
        {
          point: '给传感器信号线加一个 10µF 低通滤波电容对当前地',
          ref: '传感器原接地点',
          mode: '上电',
          instrument: 'ADC 读数',
          reading: '加再大滤波电容也丝毫消不掉 +35mV 直流抬升',
          evidence: '低通滤波滤不掉直流共阻抗地偏移，只有改回流拓扑（星型单点/独立模拟回地或差分采集）才有效。',
          discriminating: false,
        },
      ],
      causes: [
        '单端温度传感器返回地与 3.5A 电机大电流共享了 10mΩ 地铜皮，大电流回流产生 +35mV 直流地偏移直接叠加进 ADC 采样',
        '电机 PWM 空间电磁辐射灌入传感器',
        '电机启动拉垮了 ADC 参考电压 VREF',
        '电机发热瞬间传导至温度芯片',
      ],
      correctCause: 0,
      fixes: [
        '重构接地回流路径：将功率大电流地（PGND）与精密小信号模拟地（AGND）分流布线，在电源负极/ADC 下方合理单点汇流（避免功率电流横穿模拟传感器返回路径），或改用差分 ADC 同步采传感器信号与其本地地',
        '在传感器信号线上再并一颗 100µF 超级电容滤波',
        '给温度传感器罩上金属电磁屏蔽罩',
        '把 ADC 软件基准系数强行改小 1%',
      ],
      correctFix: 0,
      retest: {
        condition: '分离功率大电流回流路径（或改伪差分采样）后，在电机 0A ↔ 5A 堵转最大电流阶跃下测传感器地-VSSA 电位差与 ADC 漂移',
        question: '哪项复测能证明共阻抗耦合已彻底隔离？',
        options: [
          '电机 5A 堵转满流与纯直流 5A 下，传感器地对 MCU VSSA 偏移均 < 1mV，静止温度 ADC 读数跳动 < ±0.2°C',
          '仅在电机空载 0.3A 下验证温度稳定即可',
          '电机带载读数固定偏高 2°C，软件识别电机开启就强减 2°C',
          '只测电机外壳电磁辐射合规即可',
        ],
        correctIndex: 0,
        rationale: '用纯直流大电流堵转测“两地焊盘毫伏压差”是量化检验 PCB 共阻抗接地质量的终极实测法。',
      },
      formula: `共阻抗耦合偏移 V_offset = I_pwr × R_gnd_shared = 3.5A × 10mΩ = +${fmt(vGndShiftMv, 0)}mV → 对应 10mV/°C 传感器虚假温升 +3.5°C。`,
      falsificationNote: '纯直流 3.5A 无 PWM 仍跳 +35mV 彻底证伪电磁辐射；毫伏表直测两地相差 +35.0mV 且改接独立回地即归零，精准锁定共阻抗地偏移。',
    };
  })(),

  // F060
  (() => {
    const fAlias = Math.abs(20150 - 20 * 1000);
    return {
      domain: 'adc',
      title: '1kSPS ADC 采集 10Hz 传感器信号，频谱里凭空出现稳定的 150Hz 虚假正弦波',
      modelFamily: '奈奎斯特采样混叠折叠模型 f_alias = |f_sig - k · f_s|',
      branchTag: '缺失硬件模拟抗混叠低通滤波，20.15kHz 开关纹波折叠混叠至 150Hz',
      operatingPoint: '采样率 f_s=1000Hz（奈奎斯特频率 500Hz），传感器输出端叠加了板载 20.15kHz 开关电源耦合纹波（80mVpp），ADC 前无模拟抗混叠 RC 滤波',
      symptom: '被测慢变物理量仅 0~20Hz，但上位机 FFT 频谱里始终存在一根极尖锐稳定的 150Hz 干扰峰（数字低通滤波滤不掉 150Hz 邻近频段），示波器在前端却根本找不到 150Hz 信号！',
      hypotheses: [
        { text: '前端缺少硬件模拟抗混叠滤波器，20.15kHz 高频纹波被 1kHz 采样率按奈奎斯特法则折叠混叠至 |20150 - 20×1000| = 150Hz 伪低频', plausible: true },
        { text: '50Hz 工频电网 3 次谐波（150Hz）直接串入传感器', plausible: true },
        { text: '上位机 FFT 算法窗口函数写错导致假峰', plausible: true },
        { text: '只要在 MCU 里写高阶数字 IIR 滤波器就能先消除混叠', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '将 ADC 采样率 f_s 由 1000Hz 故意微调为 1005Hz（保持硬件与前端信号纹丝不动），观察 FFT 假峰频率是否剧烈搬移！',
          ref: 'ADC FFT 频谱',
          mode: '上电',
          instrument: '固件微调采样率 + FFT 观察',
          reading: `f_s 仅变 +5Hz（从 1000Hz→1005Hz），频谱中原本的 150Hz 假峰瞬间剧烈跳变到了 50Hz（|20150 - 20×1005| = 50Hz！）`,
          evidence: '采样率微调 5Hz 导致频峰猛移 100Hz（20 倍杠杆！），这是高频混叠折叠的黄金指纹！若是真实 150Hz 电网 3 次谐波，其频率应死死停在 150Hz 不动！',
          discriminating: true,
        },
        {
          point: '用示波器高速时基（20µs/div）和 FFT 测 ADC 物理输入引脚高频成分',
          ref: 'VSSA',
          mode: '上电',
          instrument: '示波器 AC 耦合',
          reading: 'ADC 引脚上根本没有 150Hz 分量，而是清晰存在 80mVpp 的 20.15kHz 开关电源高频纹波',
          evidence: '直接定位混叠源头为 20.15kHz 高频干扰，完美代入 f_alias = |20150 - 20×1000| = 150Hz。',
          discriminating: true,
        },
        {
          point: '把示波器时基放慢到 5ms/div 寻找 150Hz 波形',
          ref: 'VSSA',
          mode: '上电',
          instrument: '示波器慢时基（误开启低采样）',
          reading: '看不清 20kHz 细节，只看到一团毛刺带',
          evidence: '排查高频混叠源必须拉快示波器时基看数十 kHz~MHz 频谱。',
          discriminating: false,
        },
        {
          point: '在 MCU 软件里增加 200Hz 截止数字低通滤波器',
          ref: '固件处理',
          mode: '上电',
          instrument: '数字滤波日志',
          reading: '150Hz 假峰纹丝不动依然存在！',
          evidence: '一旦采样完成，高频混叠已不可逆地伪装成真 150Hz 低频，任何后级数字滤波都无法将其与真低频分开，必须在 ADC 之前用模拟硬件滤波器滤除！',
          discriminating: false,
        },
      ],
      causes: [
        'ADC 前端缺少模拟抗混叠低通滤波器，20.15kHz 高频开关纹波被 1kSPS 采样折叠混叠成 150Hz 虚假低频峰',
        '50Hz 电网 3 次谐波 150Hz 真实耦合进入前端',
        '上位机 FFT 频谱代码计算有 Bug',
        '传感器机械结构存在 150Hz 共振',
      ],
      correctCause: 0,
      fixes: [
        '在 ADC 之前增加截止频率匹配的硬件模拟抗混叠低通滤波器（如 f_c≈100Hz 的二阶 Sallen-Key 或合理 RC，对 20kHz 衰减 >46dB~90dB），并同步治理 20kHz 开关源耦合；或大幅提高采样率做过采样后数字抽取',
        '在 ADC 采样后的软件里加 150Hz 陷波器（电源频漂 1% 陷波就脱靶！）',
        '换用更高位数（24-bit）的同采样率无滤波 ADC',
        '降低 ADC 采样率到 500Hz 减少噪声',
      ],
      correctFix: 0,
      retest: {
        condition: '前端补加 f_c=100Hz 模拟抗混叠低通滤波后，故意向输入注入 100mVpp 20.15kHz 正弦干扰，并在 f_s=1000Hz 与 1005Hz 下检定带内假峰衰减',
        question: '哪项复测直接定量证明模拟抗混叠性能达标？',
        options: [
          '注入 100mVpp 20.15kHz 干扰后，f_s=1000Hz 与 1005Hz 的带内 FFT 折叠假峰均被压制 > 45dB（< 0.5mVpp），同时 0~20Hz 有效信号幅度衰减 < 0.2dB',
          '只在无干扰环境下测 10Hz 有效信号幅值正确即可',
          '在软件里加一个固定 150Hz 陷波器消掉当前假峰即可',
          '把 20kHz 干扰频率微调避开 150Hz 落到 400Hz 就算修好',
        ],
        correctIndex: 0,
        rationale: '抗混叠验证必须在带外高频注入已知干扰，并分别核查“带外混叠抑制比（dB）”与“通带内有效信号保真度”。',
      },
      formula: `f_alias = |f_sig - k × f_s|；k=20 时 |20150 - 20×1000| = ${fmt(fAlias, 0)}Hz；当 f_s 微调至 1005Hz 时跃迁为 |20150 - 20×1005| = 50Hz，20 倍灵敏度铁证混叠。`,
      falsificationNote: '将采样率微调 +5Hz 令 150Hz 峰狂跳 100Hz，一击证伪 50Hz 三次谐波与 FFT Bug；示波器实抓 20.15kHz 纹波彻底锁定抗混叠缺失。',
      hwSwBoundary: '硬件模拟滤波必须在采样前消灭带外高频（数字滤波救不了已发生的混叠）；另一条路是硬件/软件协同提高 f_s 过采样再用数字低通抽取。',
    };
  })(),

  // F061
  (() => {
    return {
      domain: 'adc',
      title: '交流互感器直连单电源 ADC CH1，不仅 CH1 削顶还把相邻 CH2 温度拉偏 -220mV',
      modelFamily: 'CMOS 片内负压衬底少数载流子注入跨通道串扰模型',
      branchTag: 'CH1 负半周拉至 -0.65V 导通片内下钳位二极管触发衬底注入',
      operatingPoint: '0~3.3V 单电源 MCU 多通道 ADC（CH1 接 ±1.5V 交流电流互感器未加直流偏置，CH2 接 1.50V 精密直流温度信号）',
      symptom: '交流互感器有电流时，CH1 负半周直接归 0 削顶在意料之中，但令人费解的是完全无关的相邻通道 CH2 采样值竟同步暴跌 -220mV！',
      hypotheses: [
        { text: 'CH1 负半周跌破 -0.3V 导通片内下保护二极管（钳至 -0.65V），向公共硅衬底注入毫安级少数载流子电流，直接拉偏芯片内部相邻多路开关与模拟通道 CH2', plausible: true },
        { text: 'CH1 与 CH2 外部走线靠太近发生了 50Hz 电容串扰', plausible: true },
        { text: '互感器大电流通过电磁场直接改变了温度传感器输出', plausible: true },
        { text: 'MCU 软件 DMA 搬运把 CH1 和 CH2 缓冲数组下标写串了', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '交流有电流时，用示波器同屏抓取 MCU CH1 引脚电压与 CH2 引脚物理电压，对比 ADC 读出的 CH2 数值',
          ref: 'VSSA',
          mode: '上电',
          instrument: '示波器双通道 + 串口 ADC 读数',
          reading: 'CH1 负半周被片内保护管硬削在 -0.65V（注入电流达 -4.2mA）；同时 CH2 外部物理引脚电压仍稳在 1.500V（无外部 50Hz 串扰！），但芯片内部读出的 CH2 码值却只在 CH1 负半周同步暴跌 -220mV！',
          evidence: 'CH2 外部物理引脚稳如泰山 1.500V 而内部 ADC 码值只在 CH1 负半周骤降，直接证伪 PCB 外部串扰与传感器受磁场影响，铁证锁定片内负压衬底注入！',
          discriminating: true,
        },
        {
          point: '给 CH1 互感器交流信号加上 1.65V 直流抬升偏置（确保全周期严守 +0.15V ~ +3.15V 不越 0V）后复测 CH2 码值',
          ref: 'VSSA',
          mode: '上电',
          instrument: '示波器 + ADC 读数',
          reading: '一旦消除 CH1 负压注入，CH1 完整采出正负双半波，同时相邻 CH2 误差瞬间从 -220mV 归零至 < 1mV！',
          evidence: '消除单脚负压注入即瞬间挽救相邻通道精度，完美符合 MCU 手册“严禁向任一模拟口注入负电流”红线。',
          discriminating: true,
        },
        {
          point: '检查软件 DMA 多通道顺序配置',
          ref: '代码审阅',
          mode: '断电',
          instrument: 'IDE',
          reading: 'DMA 通道映射严格对应，互感器停流时 CH2 精准 1.500V',
          evidence: '排除软件下标写串。',
          discriminating: false,
        },
        {
          point: '在 CH1 串联一颗 100Ω 电阻但仍允许输入 -1.5V 负半周',
          ref: 'CH1',
          mode: '上电',
          instrument: '示波器',
          reading: '仍注入高达 (1.5-0.65)/100 = 8.5mA 衬底电流，CH2 依然严重畸变',
          evidence: '只要负压导通片内二极管，哪怕不烧芯片也会严重污染整片 ADC 模拟精度。',
          discriminating: false,
        },
      ],
      causes: [
        'CH1 直接输入 ±1.5V 交流信号未加直流偏置，负半周导通片内下 ESD 二极管向硅衬底注入负电流，严重污染相邻 CH2 模拟通道精度',
        'CH1 与 CH2 外部 PCB 走线距离太近产生 50Hz 串扰',
        '互感器交变磁场直接干扰了温度传感器本体',
        '软件 DMA 搬运通道索引偏移错位',
      ],
      correctCause: 0,
      fixes: [
        '硬件端为交流互感器输出增加精密 VREF/2（1.65V）缓冲直流偏置电路（确保最大过载下仍严格落在 [0V, VDD] 内），同时对意外负冲端口在外部加低 Vf 肖特基/运放有源钳位先于片内二极管导通',
        '把 CH1 移到更远的一侧引脚仍继续直接灌入 ±1.5V',
        '只在软件里丢弃 CH1 为 0 时的 CH2 采样值',
        '在 CH2 引脚上加大滤波电容抵消负半周下拉',
      ],
      correctFix: 0,
      retest: {
        condition: '加入 1.65V 缓冲抬升偏置后，在互感器 150% 额定峰值过载电流下同时核查 CH1 波形最低点、CH1 注入电流与 CH2 静态漂移',
        question: '哪项过载边界测试证明彻底杜绝片内衬底注入串扰？',
        options: [
          '150% 过载下 CH1 波形谷值仍 >= +0.15V、峰值 <= +3.15V（零片内钳位电流），且相邻 CH2 在全交流周期内读数波动 < ±1mV',
          '只需互感器空载时 CH2 读数精准 1.500V 即可',
          '允许 150% 过载时 CH1 跌至 -0.6V 只要 CH1 通道自己不烧坏就行',
          '只要把 CH2 改接到芯片另一侧通道不挨着 CH1 即可验收',
        ],
        correctIndex: 0,
        rationale: 'MCU 规格书明确规定模拟引脚注入电流必须为 0mA（否则会影响整片 ADC 所有通道，不只是物理紧邻引脚！），过载边界也必须严防负压侵入。',
      },
      formula: '本题假设模拟口的绝对限制为 -0.3V < V_in < VDD+0.3V（零注入电流）；负半周达 -0.65V 时 I_inj = (-1.5 - (-0.65)) / R_src 向共享 P-衬底注入载流子，严重扭曲全片模拟多路开关与基准。',
      falsificationNote: 'CH2 外部物理引脚 1.500V 稳如泰山而内部读数仅在 CH1 负半周跳跌 -220mV，排除了全部外部干扰，直击硅片级衬底注入机理。',
    };
  })(),

  // F062
  (() => {
    const ratio = 1 - 10 / (90 + 10);
    const driftPct = ((200 - 25) * 45 * ratio) / 1e4; // (175 ppm/C * 45C * 0.9) = 7087ppm = 0.71%!
    return {
      domain: 'adc',
      title: '精密分压采样 25°C 校准误差 0.05%，70°C 高温下竟系统性漂移 +0.71%',
      modelFamily: '分压电阻温漂失配比例误差模型 ΔV/V ≈ (TC_bot - TC_top)·ΔT·(R_top/(R_top+R_bot))',
      branchTag: '上分压用 200ppm 厚膜、下分压用 25ppm 薄膜致温漂无法共模抵消',
      operatingPoint: '10:1 精密电压采样（R_top=90kΩ 普通 ±200ppm/°C 厚膜，R_bot=10kΩ 精密 ±25ppm/°C 薄膜，目标全温区精度 ±0.15%，温升 ΔT=+45°C）',
      symptom: '板卡用 5ppm 精密基准源供电，25°C 下经过两点校准精度达 ±0.05%；放入 70°C 烘箱后全批采样值均单向系统性偏移 +0.71%，远超 ±0.15% 指标。',
      hypotheses: [
        { text: '上下分压电阻混用了不同温漂体系（200ppm 厚膜配 25ppm 薄膜，或反向温漂），ΔT=45°C 下比值漂移达 0.71% 未实现同源跟踪抵消', plausible: true },
        { text: '5ppm 外部基准电压源本身在 70°C 下漂移了 0.71%', plausible: true },
        { text: 'ADC 自身 16-bit 增益误差温漂高达 0.71%', plausible: true },
        { text: '电阻标称都是 0.1% 精度所以温漂肯定不会超过 0.1%', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '70°C 烘箱内，直接用六位半表测量分压输出物理电压与外部基准 VREF 电压（固定 20.000V 精密直流输入）',
          ref: 'VSSA',
          mode: '上电',
          instrument: '高温箱 + 六位半数字万用表',
          reading: `VREF 从 2.5000V 仅变至 2.5004V（+0.016%，极稳！），但 20.000V 输入经 90k/10k 分压后的物理电压从 2.0000V 真漂到了 ${fmt(2.0 * (1 + driftPct / 100), 4)}V（+${fmt(driftPct, 2)}%！）`,
          evidence: '物理分压输出本身就漂了 +0.71%，同时 VREF 稳在 0.016%，彻底证伪基准源温漂与 ADC 片内增益温漂！',
          discriminating: true,
        },
        {
          point: '核查 BOM 料号并在高温下单独测量 R_top 与 R_bot 各自阻值变化率',
          ref: 'BOM 与单件热风/温箱测试',
          mode: '断电',
          instrument: 'BOM 规格书 + 六位半万用表',
          reading: 'BOM 暴露 R_top 误配了 0603 普通厚膜（实测 TC≈-155ppm/°C），而 R_bot 为低温漂薄膜（实测 TC≈+20ppm/°C），二者温漂方向相反叠加拉偏 175ppm/°C！',
          evidence: '精准定量复现 175ppm/°C × 45°C × 0.9 ≈ +0.71% 的系统漂移，打破“初始精度 0.1% 就等于低温漂”的常见误区。',
          discriminating: true,
        },
        {
          point: '在 25°C 常温下反复做软件两点校准',
          ref: '常温测试台',
          mode: '上电',
          instrument: '校准程序',
          reading: '常温每次校准都能压到 ±0.02%，但一进 70°C 立刻照旧偏 +0.71%',
          evidence: '常温校准只能消除初始阻值容差，完全消不掉温漂（TC）失配！',
          discriminating: false,
        },
        {
          point: '测 70°C 下板卡 3.3V 数字供电电压',
          ref: 'DGND',
          mode: '上电',
          instrument: '万用表',
          reading: '3.29V 正常',
          evidence: '数字电源与独立精密基准模拟分压无关。',
          discriminating: false,
        },
      ],
      causes: [
        '分压网络上下电阻混用不同温漂材质（厚膜 -155ppm/°C 配薄膜 +20ppm/°C），45°C 温升下分压比漂移达 +0.71%',
        '5ppm 精密基准芯片高温失效漂移 0.71%',
        'ADC 内部增益误差温漂过大',
        '软件两点校准公式精度位数不够',
      ],
      correctCause: 0,
      fixes: [
        '上下分压改用同系列同温漂低温漂薄膜电阻（如 ≤±10ppm/°C），超高精度场景直接选用单基片集成匹配排阻/分压网络（比例温漂跟踪 Tracking TCR <= ±2ppm/°C）',
        '仅把两颗电阻的常温初始容差从 1% 换成 0.1% 厚膜（不控 TCR 温漂依然漂移）',
        '把 5ppm 基准换得更贵到 1ppm 而不动分压电阻',
        '只在常温 25°C 校准并取消 70°C 检验项',
      ],
      correctFix: 0,
      retest: {
        condition: '换装集成跟踪分压网络（Tracking TCR <= 5ppm/°C）后，在 -20°C、+25°C、+70°C 三温点全量程核验采样总误差',
        question: '为什么集成同基片分压排阻比买两颗分立高精度电阻性价比更高，复测判据是什么？',
        options: [
          '同基片电阻经历相同工艺与热场，绝对温漂共模抵消使比例跟踪温漂低至 2~5ppm/°C；复测须验证 -20°C~+70°C 全温区误差均稳在 ±0.08% 以内（远优于 ±0.15% 目标）',
          '只要常温 25°C 下测得电阻阻值精准 0.1% 即可验收',
          '只要高温 70°C 下比原来少漂一半（+0.35%）即可放行',
          '把两颗厚膜电阻紧紧并排焊在一起就能自动把温漂抵消为 0',
        ],
        correctIndex: 0,
        rationale: '分压网络看重“比例跟踪温漂（Tracking TCR）”而非单颗常温标称精度，必须通过高低温三点温箱验收。',
      },
      formula: `ΔV/V ≈ (TC_bot - TC_top) × ΔT × [R_top/(R_top+R_bot)] = (20 - (-155))ppm × 45°C × 0.9 = +7087ppm ≈ +${fmt(driftPct, 2)}%；改用 5ppm 跟踪排阻后温漂骤降至 <= 0.02%。`,
      falsificationNote: '六位半表在 70°C 直测 VREF 仅漂 0.016% 而分压输出真漂 +0.71%，一锤证伪基准与 ADC 温漂，核查 BOM 锁定厚膜/薄膜温漂错配。',
    };
  })(),

  // F063
  (() => {
    const dvKickMv = (2.5 * 10e-12) / (100e-12 + 10e-12) * 1000; // Wait: if C_ext=100pF -> 227mV kick, and R=1k*110pF=110ns -> too slow for 1MSPS (t_acq=200ns)!
    const tauNs = 1000 * 0.11; // 110ns including connected C_sh
    const errLeftMv = dvKickMv * Math.exp(-200 / tauNs);
    return {
      domain: 'adc',
      title: '1MSPS SAR ADC 前级串 1kΩ + 100pF 滤波，满速采阶跃与高频动态掉码 37mV',
      modelFamily: 'SAR ADC 电荷桶电容（C_ext）反冲压降与回充时间常数模型',
      branchTag: 'R_iso=1kΩ 配小 C_ext=100pF 落入“既不够大做电荷桶又回充太慢”死区',
      operatingPoint: '12-bit 1MSPS SAR ADC（采样窗 t_acq=200ns，内部 C_sh=10pF），前级运放经 RC 网络（1kΩ+100pF）接入 ADC',
      symptom: '低速 10kSPS 时完全精准；拉升至设计满速 1MSPS 时，相邻采样相差 2.5 V 时出现 ~37mV 增益压缩与谐波失真（THD 恶化 26dB）。',
      hypotheses: [
        { text: '100pF 外部电容仅是 C_sh 的 10 倍，无法瞬时补给电荷产生 227mV 反冲跌落，且 R_iso=1kΩ 使回充 τ=110ns，200ns 采样窗仅约 1.82τ 留有 37mV 残余未回充误差', plausible: true },
        { text: '前级高速运放压摆率不够跟不上直流信号', plausible: false },
        { text: 'ADC 数字电源 1.8V 纹波在 1MSPS 时触发欠压复位', plausible: true },
        { text: '100pF 电容误用了 Y5V 材质导致漏电严重', plausible: true },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '1MSPS 下用低容有源探头（或高阻 ×10 短地弹簧）观察 R_iso 后端（ADC 引脚侧）在每次采样窗结束前的建立波形',
          ref: 'VSSA',
          mode: '上电',
          instrument: '示波器（50ns/div，触发在采样时钟）',
          reading: `每次采样开关闭合瞬间，ADC 引脚被抽跌出 -${fmt(dvKickMv, 0)}mV 尖坑；在 200ns 采样窗结束被锁存时，经 1kΩ 回充仅爬回一部分，仍欠压约 ${fmt(errLeftMv, 1)}mV！`,
          evidence: '精准抓到电荷反冲尖坑在 200ns 内未回充到位，完美命中“R_iso 过大 + C_ext 处于尴尬中间值”的 SAR 驱动经典死区。',
          discriminating: true,
        },
        {
          point: '将 R_iso 改为 22Ω、C_ext 改为 470pF C0G（τ 骤降至 10.3ns，200ns 可走完 >19τ！）复测 1MSPS 增益误差与 THD',
          ref: 'VSSA',
          mode: '上电',
          instrument: '示波器 + 频谱分析',
          reading: '反冲坑缩小至 -52mV 且在 70ns 内完全拉平建立到位（200ns 残余误差 < 0.05mV），1MSPS 下 37mV 掉码彻底消失，THD 恢复 -82dB',
          evidence: '按 SAR 驱动模型重配 R_iso/C_ext 后 1MSPS 一次达标，证伪数字电源复位与材质单纯漏电。',
          discriminating: true,
        },
        {
          point: '测 1MSPS 运行时 ADC 数字 1.8V 电源纹波',
          ref: 'DGND',
          mode: '上电',
          instrument: '示波器 AC 耦合',
          reading: '纹波 12mVpp，远高于复位门限',
          evidence: '排除数字电源欠压。',
          discriminating: false,
        },
        {
          point: '将采样率降到 10kSPS（t_acq 拉长至 50µs）重测',
          ref: 'ADC 日志',
          mode: '上电',
          instrument: '串口日志',
          reading: '10kSPS 时完全精准无掉码',
          evidence: '佐证 1kΩ×(100+10)pF 的 110ns 回充常数只卡死高速 200ns 窗口。',
          discriminating: false,
        },
      ],
      causes: [
        '1MSPS 下前级 R_iso=1kΩ + C_ext=100pF 的电荷桶比例不足且 τ=110ns 过长，导致 200ns 采样窗末残余 37mV 电荷反冲未建立误差',
        'ADC 1.8V 数字供电欠压重启',
        '前级运放压摆率不足',
        '100pF 电容绝缘漏电严重',
      ],
      correctCause: 0,
      fixes: [
        '按高速 SAR 驱动法则优化 R_iso/C_ext（如 R_iso=15Ω~33Ω、C_ext=470pF~1nF C0G/NP0，既隔离运放容性负载又不超 τ<=t_acq/10，且选用 C0G 消除 MLCC 压电与电压系数畸变）',
        '把 C_ext 盲目加大到 100nF 但继续保留 1kΩ 电阻（时间常数 100µs 更会毁掉高频带宽并让高速运放拉不动）',
        '直接拆除 R_iso 让高速运放裸驱 1nF 电容（会引发运放自激振荡！）',
        '降低系统采样率到 10kSPS 放弃 1MSPS 需求',
      ],
      correctFix: 0,
      retest: {
        condition: '改用 22Ω + 470pF C0G 后，在 1MSPS 满速下测试静态直流精度、100kHz 正弦输入 ENOB/THD 以及运放阶跃稳定性',
        question: '为什么高速 ADC 前端既不能删掉 R_iso 又必须用 C0G/NP0 材质电容，合格判据是什么？',
        options: [
          'R_iso 隔离容性负载保障运放相位裕度，C0G/NP0 消除 X7R 直流偏压非线性畸变；复测须在 1MSPS 满速下建立残差 < 0.5 LSB、运放阶跃无振铃、THD <= -78dB',
          '只要 10kSPS 低速直流测准即可',
          '直接用 0Ω 替换 R_iso 让回充越快越好，不用看运放是否振荡',
          '换 0402 X5R 便宜电容只要静态直流准就行，不测正弦 THD',
        ],
        correctIndex: 0,
        rationale: '高速 SAR 驱动三角平衡：运放稳定（靠 R_iso）、电荷反冲及时建稳（靠 R_iso×C_ext << t_acq）、超低失真（靠 C0G/NP0）。',
      },
      formula: `电荷重分配反冲 ΔV_kick = V_step × C_sh/(C_ext+C_sh) = 2.5×10/110 = ${fmt(dvKickMv, 0)}mV；τ=1k×(100+10)pF=110ns，t_acq=200ns 末残余误差 = ${fmt(dvKickMv, 0)}×e^(-200/110) = ${fmt(errLeftMv, 1)}mV >> 0.5 LSB(0.4mV)。`,
      falsificationNote: '1.8V 纹波正常证伪电源；示波器实抓 227mV 采样抽坑在 200ns 末欠回充 37mV，改 22Ω+470pF C0G 后 THD 恢复 -82dB，精准锁定 SAR 前端 RC 错配。',
    };
  })(),

  // F064
  (() => {
    return {
      domain: 'adc',
      title: '用 3.3V MCU 差分 ADC 直接跨接 24V 高边 0.1Ω 采样电阻，一上电 MCU 冒烟',
      modelFamily: '差分输入绝对共模电压额定值边界模型（V_cm vs V_diff）',
      branchTag: '混淆 0.2V 差模与 24V 对地共模电压，击穿 3.6V 绝对最大耐压',
      operatingPoint: '24V/2A 直流母线高边串联 0.1Ω 分流电阻（满载电阻两端压差 0.20V），两端直接连到 3.3V MCU 差分 ADC 引脚',
      symptom: '工程师认为“电阻两端压差才 0.2V 远小于 3.3V”，直接将 0.1Ω 采样电阻两端连到 MCU 差分 ADC 的 AIN+ 与 AIN-，结果刚通 24V 主电 MCU 立刻发热冒烟烧穿。',
      safetyNote: '任何器件引脚允许电压均以该芯片自身 GND 为参考！绝不可把共地高压母线高边信号直接送入低压 MCU 引脚。',
      hypotheses: [
        { text: '尽管 AIN+ 与 AIN- 之间差模电压仅 0.2V，但两脚相对 MCU GND 的共模电压高达 24V，瞬间击穿仅耐受 3.6V 的片内 ESD 结构与硅氧层', plausible: true },
        { text: '0.1Ω 分流电阻焊成了 10Ω 导致差模电压飙到 20V', plausible: true },
        { text: '24V 电源接反烧毁了整个板卡', plausible: true },
        { text: 'MCU 差分模式寄存器忘开导致烧毁，开了差分模式就能承受 24V', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '断开 MCU 保护新片，分别测量 0.1Ω 分流电阻两端相对系统 GND 的对地电压以及两端之间的压差',
          ref: '系统公共 GND / 分流电阻两端',
          mode: '上电',
          instrument: '万用表直流档',
          reading: '电阻两端差模压差精准为 0.200V（证明电阻 0.1Ω 没贴错！），但左端对 GND 为 +24.00V、右端对 GND 为 +23.80V（相对 MCU GND 共模高达 23.9V！）',
          evidence: '一表澄清致命概念误区：差分 ADC 的每根引脚依然必须各自满足 0V <= V_pin <= VDD(3.3V)，它不是隔离探头！',
          discriminating: true,
        },
        {
          point: '查阅 MCU 规格书 Absolute Maximum Ratings（绝对最大额定值）表并测烧毁旧片 AIN+/AIN- 对 GND 阻值',
          ref: 'GND / Datasheet',
          mode: '断电',
          instrument: '万用表电阻档 + 规格书',
          reading: '规格声明任意模拟脚相对 VSS 严禁超过 VDD+0.3V（3.6V）；烧毁旧片 AIN+/AIN- 对 VDD 均已热击穿短路（0.8Ω），而 3.3V LDO 极性正常',
          evidence: '排除 24V 电源反接，精确印证 24V 共模击穿 3.6V 绝对耐压极限。',
          discriminating: true,
        },
        {
          point: '测 24V 主电源极性与空载电压',
          ref: 'GND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: '+24.01V 极性正确',
          evidence: '排除电源接反分支。',
          discriminating: false,
        },
        {
          point: '先在软件里开启 MCU 差分 ADC 模式再换一颗新 MCU 通 24V 重试',
          ref: '主板（危险操作）',
          mode: '上电',
          instrument: '24V 通电测试（危险误操作）',
          reading: '操作被安全门禁拦截',
          evidence: '物理输入引脚对地耐压由硅片绝对最大额定值决定，开不开软件差分模式都会瞬间烧毁新 MCU！',
          discriminating: false,
          hazardous: '严禁向 3.3V MCU 引脚直通 24V 高边共模电压！必须先加入高边电流检测放大器（如 INA240/INA181）或改用低边采样。',
        },
      ],
      causes: [
        '混淆差模电压（0.2V）与对地共模电压（24V），将 24V 高边分流电阻直连仅耐压 3.6V 的 3.3V MCU 差分引脚导致瞬间过压击穿',
        '分流电阻错贴 10Ω 产生 20V 压差',
        '24V 主电源极性接反',
        '软件未开启差分 ADC 寄存器模式',
      ],
      correctCause: 0,
      fixes: [
        '使用支持宽共模电压（如 -4V~+80V）的专用高边电流检测放大器（如 INA180/INA240，增益 20V/V 将 0.2V 差模转为相对 GND 的 0~4V/3.3V 内安全输出），或在允许地偏移的非精密场景改为低边采样',
        '在 AIN+ 和 AIN- 各自串联一颗 100Ω 电阻后继续直连 24V 高边',
        '在软件里配置为差分模式并关闭输入缓冲器',
        '换一颗 5V 供电的 MCU 直连 24V 高边',
      ],
      correctFix: 0,
      retest: {
        condition: '加入宽共模高边检流放大器 INA240（增益 20V/V，单电源 3.3V 供电）后，在最高母线 36V + 0A~1.5A 电流扫频下测放大器输出端对地电压与精度',
        question: '哪组复测读数证明高边电流采样既安全又精准？',
        options: [
          '在 12V~36V 宽母线变化下，检流放大器输出严格落在 0.00V~3.00V（相对 MCU GND，绝不超过 3.3V），0A 零点漂移 < 2mV，1.5A 输出精准 3.00V±1% 且 MCU 零过压风险',
          '只要把 MCU 供电升到 5V 能撑 10 秒不冒烟即可',
          '只需测 0.1Ω 电阻两端差模压降 0.20V 正常即可',
          '高边母线 24V 时允许输出冲到 4.2V 靠 MCU 内部二极管钳一下',
        ],
        correctIndex: 0,
        rationale: '高边检流放大器专用于将高达数十伏的共模电压抑制掉（CMRR > 100dB），只把微小差模信号放大平移到 0~3.3V 安全区间送给 MCU。',
      },
      formula: '差分引脚合法边界：V_AIN+ ∈ [0, 3.3V] 且 V_AIN- ∈ [0, 3.3V]；本案 V_cm = 23.9V >> V_abs_max(3.6V)，与 V_diff=0.2V 无关，必烧！加 INA240（G=20）后 V_out = 20 × 0.1Ω × I ∈ [0, 3.0V]。',
      falsificationNote: '24V 极性与 0.200V 差模均正常，一表量出对地 +24.00V/+23.80V 铁证戳破“差模小就安全”的致命误区。',
    };
  })(),

  // F065
  (() => {
    const vNtc = 3.3 * (10 / (1 + 10));
    const pNtcMw = (vNtc * vNtc) / 10000 * 1000;
    const dTSelf = pNtcMw / 0.2; // 0.90mW / 0.2mW/C = 4.5°C!
    return {
      domain: 'adc',
      title: '0402 NTC 热敏电阻室温 25°C 测温恒定偏高 +4.5°C，拆下测阻值完全准确',
      modelFamily: 'NTC 偏置功耗自发热温升模型 ΔT_self = P_ntc / δ_diss',
      branchTag: '上拉 1kΩ 过小致 0402 NTC 承受 0.9mW 持续功耗产生自发热',
      operatingPoint: '3.3V 经 R_pu=1.0kΩ 上拉接 10kΩ@25°C 微型 0402 NTC（静止空气耗散系数 δ=0.20mW/°C），常通直流偏置',
      symptom: '标准恒温 25.0°C 环境下，ADC 换算温度始终稳定显示 29.5°C（偏高 +4.5°C）；但断电冷却 2 分钟拆下或万用表微流快测该 NTC 阻值竟精准为 10.00kΩ（25.0°C）！',
      hypotheses: [
        { text: '上拉电阻选得太小（1kΩ），常通 3.3V 使 0402 NTC 上持续耗散 0.90mW 焦耳热，在 δ=0.20mW/°C 下自身发热升温 +4.5°C 测到了自己的体温', plausible: true },
        { text: '软件里的 NTC Steinhart-Hart / B 值查表公式写错偏了 4.5°C', plausible: true },
        { text: '主板周边功率器件把整块板子烤热了 4.5°C', plausible: true },
        { text: 'ADC 12-bit 量化误差导致测温偏高 4.5°C', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '将原本常通的 3.3V 偏置改为“仅在采样前瞬间由 GPIO 脉冲供电 2ms 测完即断电（占空比 0.2%）”，对比首次上电瞬间读数与常通 60 秒后读数',
          ref: 'ADC 温度读数',
          mode: '上电',
          instrument: '固件脉冲供电对比实验',
          reading: `脉冲供电（占空比 0.2%，均功耗 < 2µW）下读数精准为 25.1°C（证伪软件查表公式错与板子整体被烤热！）；切回常通供电 40 秒后读数缓慢爬升并稳定在 ${fmt(25 + dTSelf, 1)}°C！`,
          evidence: '同板同固件同环境，仅改为低占空比脉冲偏置（消除持续焦耳热），4.5°C 偏差瞬间归零且呈现典型热时间常数爬升曲线，100% 锁定 NTC 自发热！',
          discriminating: true,
        },
        {
          point: '计算并实测常通状态下 NTC 两端电压与电流，核对 0402 NTC 手册耗散系数 δ',
          ref: 'NTC 两端',
          mode: '上电',
          instrument: '万用表直流档 + Datasheet',
          reading: `实测 V_NTC = ${fmt(vNtc, 2)}V、I_NTC = 0.30mA → P_NTC = ${fmt(pNtcMw, 2)}mW；查 0402 封装静止空气 δ = 0.20mW/°C，理论自发热 ΔT = ${fmt(dTSelf, 1)}°C，与实测完美吻合`,
          evidence: '理论方程与实测温偏严丝合缝。',
          discriminating: true,
        },
        {
          point: '用红外点温仪扫周边主板 PCB 表面温度',
          ref: '主板表面',
          mode: '上电',
          instrument: '红外测温仪',
          reading: '周边 PCB 稳在 25.2°C',
          evidence: '排除主板整体热源烘烤。',
          discriminating: false,
        },
        {
          point: '用 10kΩ 固定精密金属膜电阻（无明显阻温漂）替换 NTC 验证软件公式',
          ref: 'NTC 焊盘',
          mode: '上电',
          instrument: '标准电阻替代法',
          reading: '替换 10.00kΩ 精密电阻后软件精准显示 25.0°C',
          evidence: '再次独立证伪软件 B 值查表错误与 ADC 误差。',
          discriminating: false,
        },
      ],
      causes: [
        '1kΩ 过小上拉与常通直流供电使微型 0402 NTC 持续耗散 0.90mW 功率，受限于 0.20mW/°C 耗散系数产生 +4.5°C 自发热测温误差',
        '软件 B 值温度换算查表公式出错',
        '主板其他发热芯片把温度区烤高了 4.5°C',
        'ADC 基准电压不准引起偏高',
      ],
      correctCause: 0,
      fixes: [
        '将上拉电阻优化匹配至 10kΩ（最佳 25°C 灵敏度且功率直降 70%）或改用更高阻值 NTC（如 100kΩ）+ GPIO 脉冲分时供电（采样前通电建稳 1ms 采完即断），将自发热压至 < 0.1°C',
        '把 1kΩ 上拉进一步缩小到 200Ω 增强抗干扰能力',
        '直接在软件里把所有温度读数无条件减去 4.5°C（高低温下 NTC 阻值巨变、自发热功率完全不同，减常数在高温会严重失准！）',
        '把 0402 NTC 换到离电源更远的位置但继续保持 1kΩ 常通',
      ],
      correctFix: 0,
      retest: {
        condition: '改用 10kΩ 上拉 + GPIO 脉冲偏置（0.5% 占空比）后，在 0°C 冰水浴、25°C 与 70°C 恒温箱三点下分别验证连续工作 10 分钟稳定性',
        question: '为什么“软件减 4.5°C 常数”不可行，且正确复测如何闭环？',
        options: [
          'NTC 阻值随温度呈指数变化，不同温度下分压功耗 P=V²/R_ntc 截然不同且气流变化会改变 δ，减常数必错；改高阻+脉冲供电后 0°C/25°C/70°C 三点连续 10 分钟漂移均 < ±0.2°C',
          '只要在 25°C 下软件减去 4.5°C 显示 25.0°C 即可',
          '脉冲供电时通电 1µs 立刻采样，不管滤波电容是否充满电',
          '只要拆下来测 NTC 常温阻值是 10kΩ 就说明整机测温准',
        ],
        correctIndex: 0,
        rationale: '采用脉冲偏置时既要压低占空比消灭自发热，也要确保单次脉冲导通时长 > 5×R_eq×C_filt 让前端滤波电容彻底充稳再启动 ADC。',
      },
      formula: `V_ntc = 3.3×10/(1+10) = ${fmt(vNtc, 2)}V，P_ntc = V_ntc²/10kΩ = ${fmt(pNtcMw, 2)}mW；自发热 ΔT = P_ntc / δ = ${fmt(pNtcMw, 2)} / 0.20 = +${fmt(dTSelf, 1)}°C。改 10kΩ+0.5% 脉冲后 ΔT < 0.01°C。`,
      falsificationNote: '10kΩ 固定电阻替代得 25.0°C 证伪软件公式错；改低占空比脉冲偏置立刻回到 25.1°C 且常通后随热时间常数缓慢爬回 29.5°C，锁定 NTC 自发热。',
    };
  })(),
];

// ============================================================================
// 6. 运放 OpAmp (10 题: F066 - F075)
// ============================================================================

const OPAMP_CASES: RawCase[] = [
  // F066
  (() => {
    const vOhMax = 5.0 - 1.45;
    return {
      domain: 'opamp',
      title: '5V 单电源 LM358 电压跟随器输入超过 3.6V 后输出死死削顶在 3.55V',
      modelFamily: '非轨到轨运放达林顿输出级摆幅余量模型 V_OH_max = Vcc - 1.45V',
      branchTag: '经典非轨到轨 LM358 错用于 0~5V 全量程缓冲',
      operatingPoint: '5.0V 单电源 LM358 电压跟随器（G=1，手册标称高电平最大输出 V_OH ≈ Vcc - 1.5V，输入共模上限 Vcc - 1.5V）',
      symptom: '输入 0.1V~3.5V 线性跟随完全精准；输入继续升高到 4.0V、4.8V 时，输出却死死平顶削波在 3.55V 再也上不去。',
      hypotheses: [
        { text: 'LM358 既不是轨到轨输入也不是轨到轨输出，其上臂达林顿射极跟随输出级天然吃掉 ~1.45V 压降，5V 供电最大仅能摆到 ~3.55V', plausible: true },
        { text: '后级负载电阻太小拉流过重把运放拉进限流保护', plausible: true },
        { text: '运放电源脚 VCC 虚焊跌落到了 3.6V', plausible: true },
        { text: 'LM358 芯片在 3.6V 以上发生了永久性损坏', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '输入 4.50V 时分别测 LM358 的 VCC 脚、同相输入 IN+ 与输出 OUT（空载断开后级）',
          ref: 'GND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: `VCC = 5.01V（满压正常，排除供电跌落！），空载断开后级负载后，IN+=4.50V 时 OUT 依然死顶在 ${fmt(vOhMax, 2)}V（恰好比 VCC 低 1.46V！）`,
          evidence: '空载且 5.01V 供电依然削顶在 3.55V，彻底证伪供电跌落与后级过载，精准命中 LM358 非轨到轨固有结构极限。',
          discriminating: true,
        },
        {
          point: '临时把 LM358 的供电 VCC 抬升至 8.0V（保持输入 4.50V 不变）复测 OUT',
          ref: 'GND',
          mode: '上电',
          instrument: '可调电源 + 万用表直流档',
          reading: 'VCC 抬到 8.0V 后，OUT 瞬间精准跟随到 4.500V（此时削顶上限同步抬高至 6.55V）',
          evidence: '芯片完好无损，纯属 5V 供电下缺乏 1.5V 输出/输入共模裕量。',
          discriminating: true,
        },
        {
          point: '输入 2.00V 测跟随精度',
          ref: 'GND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: 'OUT = 2.001V（完全正常）',
          evidence: '证明运放在线性区内工作正常。',
          discriminating: false,
        },
        {
          point: '把反馈直连线改成 2 倍放大试图让输出更高',
          ref: 'GND',
          mode: '上电',
          instrument: '万用表',
          reading: '输入 2.5V 时输出依然死死顶在 3.55V 削平！',
          evidence: '无论怎么调增益，非轨到轨输出级物理天花板仍被锁死在 Vcc-1.45V。',
          discriminating: false,
        },
      ],
      causes: [
        'LM358 为非轨到轨运放，5V 单电源下其输入共模与达林顿输出上限均仅约 Vcc-1.45V（3.55V），无法覆盖 0~5V 全摆幅',
        '后级负载太重触发限流削顶',
        'VCC 供电线路压降跌到 3.6V',
        '运放内部芯片烧毁损坏',
      ],
      correctCause: 0,
      fixes: [
        '更换为真正的轨到轨输入输出（RRIO）单电源 CMOS 运放（如 OPA376/MCP6002/TLV9062，空载及轻载可摆至 Vcc-20mV），或将 LM358 供电抬升至 >= 7V（同时确保不超后级耐压）',
        '继续使用 5V LM358 并将闭环增益调大到 2 倍',
        '在输出端接一颗 1kΩ 上拉电阻到 5V 硬把输出拉高（会破坏低电平摆幅与线性度）',
        '换用同为非轨到轨结构的 NE5532 在 5V 单电源下替换',
      ],
      correctFix: 0,
      retest: {
        condition: '换装 5V RRIO 运放（如 TLV9062）后，在带额定后级负载（如 10kΩ）与 -20°C~+85°C 扫 0.05V~4.95V 全量程测线性度与上下轨压差',
        question: '为什么即使换用 RRIO 运放也要测带载下的近轨摆幅？',
        options: [
          '任何 RRIO 运放在带电流负载时输出 MOS 管仍有 I×R_on 压降（无法真正贴死 0.000V/5.000V）；须实测带额定负载下 0.05V~4.95V 全段线性误差 < ±3mV 才算合格',
          '只要换成 RRIO 型号，带 100Ω 重载也能精准输出 5.000V',
          '只测输入 2.5V 中点准确即可',
          '只需空载下输入 4.0V 测得输出 4.0V 即可放行',
        ],
        correctIndex: 0,
        rationale: '工程选型必须看清手册“指定负载阻值下的 V_OH/V_OL 距轨压差”，并留出几十毫伏安全余量。',
      },
      formula: `本例负载与温度下，按传统 LM358 简化模型，上输出级由 NPN 达林顿组成，需消耗 2·V_BE + V_ce_sat ≈ 1.45V 裕量，故 5V 下 V_OH_max = 5.0 - 1.45 = ${fmt(vOhMax, 2)}V；换成 RRIO 运放后轻载 V_OH >= 4.97V。`,
      falsificationNote: 'VCC=5.01V 且空载仍削顶 3.55V 证伪供电与重载；抬高 VCC 至 8V 立刻无损跟到 4.50V，一锤锁定 LM358 非轨到轨上限。',
    };
  })(),

  // F067
  (() => {
    return {
      domain: 'opamp',
      title: '±12V 供电 TL072 跟随器输入跌到 -10.8V 时，输出竟突然翻正跳变到 +11.2V',
      modelFamily: 'JFET 运放输入共模越界相位反转（Phase Reversal）模型',
      branchTag: '输入电压逼近负电源轨突破 TL072 共模下限触发反相翻转',
      operatingPoint: '±12V 供电老款 JFET 运放 TL072，接成单位增益电压跟随器处理大摆幅双极性信号',
      symptom: '输入信号在 -8V ~ +10V 之间跟随极佳；当负半周脉冲跌至 -10.8V 时，本应输出负压的跟随器竟瞬间猛翻成 +11.2V 正满幅，直接引发后级负反馈伺服系统失控飞车！',
      hypotheses: [
        { text: 'TL072 输入级为 P 沟道 JFET，负向共模接近 -12V 超过 [-9V, +11V] 下限时输入级截止、偏置反偏将负反馈翻转为正反馈，引发经典“相位反转（Phase Reversal）”直冲 +11.2V', plausible: true },
        { text: '运放接成了反相放大器而不是同相跟随器', plausible: true },
        { text: '负电源 -12V 掉电瞬间变成了正电压', plausible: true },
        { text: '输出端负载突然反灌了 +12V 进来', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '给输入施加 1kHz、±11V 正弦波，双通道同屏监测输入 V_in 与输出 V_out 波形',
          ref: 'GND',
          mode: '上电',
          instrument: '示波器双通道直流耦合',
          reading: '正半周与 0V 到 -9.2V 完美同相重合（证伪接成反相器！），但每当输入跌破 -9.8V 瞬间，输出并非平滑削底，而是陡峭垂直翻跳至 +11.2V 形成尖锐倒刺！',
          evidence: '同相跟随区正常却在负谷底突然跳变到正轨 +11.2V，是老式 JFET 运放相位反转的教科书级波形。',
          discriminating: true,
        },
        {
          point: '保持 ±11V 输入不变，测负电源轨 -12V 稳定性，并将 TL072 替换为防相位反转现代运放（如 TL072H / OPA2192）复测',
          ref: 'GND',
          mode: '上电',
          instrument: '示波器',
          reading: '-12.01V 稳如直线（排除负电源异常）；换装现代防相位反转运放后，即使输入到 -11.5V 输出也仅平滑限幅在负轨绝不翻正！',
          evidence: '直接证伪供电波动与负载倒灌，确认老款 TL072 输入级相位反转缺陷。',
          discriminating: true,
        },
        {
          point: '把输入正弦幅度降到 ±5V 复测输出',
          ref: 'GND',
          mode: '上电',
          instrument: '示波器',
          reading: '完美正弦同相跟随，丝毫看不出隐患',
          evidence: '小信号常规测试极易漏检相位反转，必须做大信号近轨过驱边界测试！',
          discriminating: false,
        },
        {
          point: '用万用表测静态 0V 输入时的输出零偏',
          ref: 'GND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: '+1.8mV 正常',
          evidence: '静态中点测试无法触发负共模越界。',
          discriminating: false,
        },
      ],
      causes: [
        '老款 TL072 输入共模下限距负轨需留 3V 裕量且无防相位反转保护，输入跌至 -10.8V 时输入 JFET 截止触发 Phase Reversal 瞬间翻转至 +11.2V',
        '电路错误焊成了反相放大拓扑',
        '-12V 负电源瞬间反相变正',
        '后级电路倒灌正高压',
      ],
      correctCause: 0,
      fixes: [
        '更换明确标注“No Phase Reversal（无相位反转）”的现代运放（如 TL072H / OPA2192 / AD8620），或在前级将输入信号严格钳位/缩放在共模安全窗内并留足电源裕量',
        '在输出端串一颗二极管挡住正电压（会彻底毁掉整个正常正半周信号！）',
        '把反馈电阻增大 10 倍企图防止翻转',
        '只把电源降到 ±9V 继续用老款 TL072（会更早触发反转！）',
      ],
      correctFix: 0,
      retest: {
        condition: '换装防相位反转运放后，在 ±12V 供电下输入故意超幅至 ±12.0V（串限流保护电阻）做近轨过驱测试',
        question: '哪项过驱波形证明闭环伺服系统绝不会因相位反转飞车？',
        options: [
          '输入触及正负电源轨极限时，输出单调平滑钳位在同极性轨附近（绝不发生跨零翻跳到相反电源轨），信号回落线性区后无锁死迅速恢复跟随',
          '只要输入不超过 ±5V 时正弦波漂亮即可放行',
          '负半周只偶尔翻跳一次窄尖峰只要平均值还是负的就行',
          '将 ±12V 改成 ±13V 而不测过驱边界即可',
        ],
        correctIndex: 0,
        rationale: '在电机伺服、工业闭环控制中，任何短暂的相位反转都会瞬间把负反馈变成全速正反馈撞机，必须用过驱至轨测试卡死无翻转。',
      },
      formula: '本题样品与工况假设输入共模范围为 [V- + 3V, V+ - 1V] = [-9V, +11V]；输入 V_in = -10.8V < -9V 时输入级 JFET 沟道夹断失控，级联反相把 V_out 推至 +11.2V。',
      falsificationNote: '±5V 与正半周精准同相证伪接成反相器；-12.01V 纹丝不动证伪电源掉电；输入越过 -9.8V 瞬间输出垂直跳正 +11.2V，换无相位反转运放即消，铁证锁定 Phase Reversal。',
    };
  })(),

  // F068
  (() => {
    const fpKhz = phys.rcFcKhz(80, 47);
    return {
      domain: 'opamp',
      title: '直流缓冲运放加装输出滤噪电容后，空载竟出现 650kHz 1.2Vpp 正弦波',
      modelFamily: '运放开环输出阻抗-容性负载附加极点相位吞噬模型 f_p = 1/(2π·R_o·C_load)',
      branchTag: '运放输出端未串隔离电阻 R_iso 直接驱动 47nF 大容性负载失稳',
      operatingPoint: 'GBW=3MHz 通用单位增益缓冲运放（开环输出阻抗 R_o≈80Ω），设计师为了“滤干净噪声”直接在输出脚对地焊了一颗 47nF 电容',
      symptom: '直流输入为纯电池 1.500V，但运放输出端竟叠着极其稳定的 650kHz 1.2Vpp 连续正弦自激振荡，运放芯片异常温热。',
      hypotheses: [
        { text: '运放开环输出阻抗 80Ω 与 47nF 容性负载在闭环内引入 42.3kHz 附加极点，在穿越频率前额外吃掉近 90° 相位使相位裕度归零持续自激', plausible: true },
        { text: '前级输入电池引线拾取了 650kHz 中波广播电台信号', plausible: true },
        { text: '运放供电引脚漏焊退耦电容引起自激', plausible: true },
        { text: '47nF 滤波电容容值还不够大，换成 1µF 就能把 650kHz 彻底滤平', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '同屏监测输入端 IN+、供电脚 VCC 与输出端 OUT（AC 耦合）',
          ref: 'GND',
          mode: '上电',
          instrument: '示波器三通道',
          reading: 'IN+ 直流干净（纹波 < 1mV，排除电台拾取），VCC 退耦完好（纹波 < 5mV），唯独 OUT 端输出纯正 650kHz 1.2Vpp 正弦自激',
          evidence: '输入与电源均干净而输出自发振荡，锁定闭环稳定性丧失。',
          discriminating: true,
        },
        {
          point: '先挑开 47nF 电容观察 OUT，再在运放输出与 47nF 之间串联 47Ω 隔离电阻 R_iso（保持反馈直接取自隔离电阻前，或使用双反馈）复测阶跃响应',
          ref: 'GND',
          mode: '上电',
          instrument: '示波器（含方波阶跃测试）',
          reading: `挑开 47nF 瞬间 650kHz 自激彻底消失（证伪纯电源退耦缺失）；串入 47Ω 隔离电阻回接 47nF 后零点抵消附加极点，不仅零自激，100mV 方波阶跃超调 < 15% 单调收平`,
          evidence: '“挑开容性负载即停振 + 串 R_iso 恢复高阻尼”是运放容性负载失稳的终极铁证。',
          discriminating: true,
        },
        {
          point: '把 47nF 换大成 100nF 直连输出脚测试',
          ref: 'GND',
          mode: '上电',
          instrument: '示波器',
          reading: '不仅没滤掉，反而继续以更低频 ~420kHz 剧烈振荡！',
          evidence: '粉碎新手直觉“噪声大就在运放输出并大电容”：电容越大附加极点越低，单位增益环路越容易失稳！',
          discriminating: false,
        },
        {
          point: '用万用表直流档测输出平均值',
          ref: 'GND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: '1.501V（看似完美无缺！）',
          evidence: '万用表完全掩盖了 650kHz 1.2Vpp 剧烈振荡。',
          discriminating: false,
        },
      ],
      causes: [
        '运放直接驱动 47nF 容性负载，80Ω 开环输出阻抗与 47nF 形成 42.3kHz 环内附加极点吃光相位裕度引发 650kHz 自激',
        '输入引线耦合了 650kHz 外部广播干扰',
        '供电端漏焊去耦电容',
        '滤波电容容量太小滤不掉噪声',
      ],
      correctCause: 0,
      fixes: [
        '在运放输出端与容性负载之间串联隔离电阻 R_iso（如 22Ω~100Ω，反馈接 R_iso 之前；若需兼顾直流精度则采用“环内 R_iso + 高频直连反馈电容 C_f + 直流跨 R_iso 反馈电阻”双反馈拓扑）',
        '将 47nF 直接增大到 10µF 试图压死振荡',
        '把运放换成 GBW 更高（50MHz）的普通高速运放直接硬驱 47nF（会振得更凶！）',
        '仅用万用表确认直流均值 1.50V 准确就忽略示波器波纹',
      ],
      correctFix: 0,
      retest: {
        condition: '加入隔离电阻 R_iso=47Ω（或双反馈补偿）后，向输入注入 100mVpp 1kHz 小信号方波阶跃，在轻载与满载下测过冲百分比',
        question: '为什么用小信号方波阶跃测过冲比只测直流静态更严格，合格判据是什么？',
        options: [
          '小信号阶跃超调量直接映射闭环相位裕度（超调 < 20% 对应相位裕度 > 45°），即使静态不自激也能抓出濒临振荡的边缘设计；复测须零连续振铃且阶跃超调 < 20%',
          '只要静态直流输入下看不到明显正弦波就绝对安全',
          '大信号 ±5V 方波测一下没削顶即可（大信号受压摆率限制掩盖相位裕度！）',
          '只要芯片不烫手、输出均值 1.50V 即可',
        ],
        correctIndex: 0,
        rationale: '小信号方波阶跃（避免触发压摆率限幅）是实验室不靠昂贵网分直接量化运放相位裕度的看家本领。',
      },
      formula: `附加负载极点 f_p = 1/(2π×R_o×C_load) = 1/(2π×80Ω×47nF) = ${fmt(fpKhz, 1)}kHz << GBW(3MHz)，在环路增益 > 0dB 处引入额外 -90° 相移导致总相移逼近 -180° 自激。`,
      falsificationNote: '输入/电源均干净证伪外源干扰；挑开 47nF 立即停振、加大电容反振且串 R_iso=47Ω 恢复高阻尼，唯一锁定容性负载相位吞噬。',
    };
  })(),

  // F069
  (() => {
    const cmrrDb = 20 * Math.log10((1 + 1) / (4 * 0.015));
    const vErrMv = (10 / ((1 + 1) / (4 * 0.015))) * 1000;
    return {
      domain: 'opamp',
      title: '分立四电阻差分放大测 10V 共模上 20mV 信号，输出惊现 +300mV 巨大虚假偏置',
      modelFamily: '分立四电阻差分放大器共模抑制比模型 CMRR ≈ (1+G)/(4·δ_R)',
      branchTag: '普通 5% 分立电阻失配 1.5% 将 90dB 运放 CMRR 拖垮至 30.5dB',
      operatingPoint: '精密运放（芯片本体 CMRR=95dB，V_os=50µV）配 4 颗普通 5% 10kΩ 贴片电阻搭成 G=1 差分放大，被测源含 10.0V 共模 + 20mV 差模',
      symptom: '被测差分源短接（0mV 差模）且接地（0V 共模）时输出为 0.0mV；一旦接入真实 10.0V 共模（差模仍为 0mV），输出立刻飙出 +300mV 巨大假信号，彻底淹没 20mV 真实信号！',
      hypotheses: [
        { text: '四电阻差分放大器的实际 CMRR 瓶颈不在运放而在 4 颗外部电阻比值匹配度，哪怕仅 1.5% 失配就把 CMRR 毁到 30.5dB，10V 共模直漏出 300mV 误差', plausible: true },
        { text: '精密运放自身输入失调电压 V_os 损坏漂到了 300mV', plausible: true },
        { text: '10V 共模超过了运放电源电压产生削顶', plausible: true },
        { text: '只要运放手册写着 CMRR=95dB，用普通 5% 电阻也一定有 95dB 抑制比', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '将差分输入两脚短接在一起共同接入可调直流共模源（0V → 5V → 10V），记录输出电压随共模电压变化的斜率（保持差模=0mV）',
          ref: 'GND',
          mode: '上电',
          instrument: '可调电源 + 万用表直流档',
          reading: `共模 0V 时输出 0.1mV（证伪 V_os 损坏！），共模 5V 时输出 +150mV，共模 10V 时线性翻倍至 +${fmt(vErrMv, 0)}mV（且运放同相脚分压为 5V 远低于 ±12V 电源，排除削顶！）`,
          evidence: '输出严格与共模电压呈 +30mV/V（CMRR 仅 30.5dB！）的线性泄漏，铁证锁定四电阻比值失配。',
          discriminating: true,
        },
        {
          point: '断电四线精密测量 4 颗 10kΩ 电阻实际阻值并代入差分增益差算式',
          ref: '电阻两端',
          mode: '断电',
          instrument: '四位半万用表电阻档',
          reading: 'R1=9.82kΩ、R2=10.14kΩ、R3=10.12kΩ、R4=9.85kΩ（均在 5% 标称内，但 (R4/R3)-(R2/R1) 失配折合 1.5% → 精准算出 +300mV 共模转差模泄漏！）',
          evidence: '四颗电阻全都在 5% 合格品范围内，但组合起来彻底毁掉了 95dB 的运放 CMRR。',
          discriminating: true,
        },
        {
          point: '只把输入两端一起短接到 0V 测静态零偏',
          ref: 'GND',
          mode: '上电',
          instrument: '万用表',
          reading: '0.1mV（看似极其精准！）',
          evidence: '0V 共模短接测试根本测不出 CMRR，掩盖了上现场 10V 共模即崩溃的灾难。',
          discriminating: false,
        },
        {
          point: '把 95dB 运放换成 130dB 超昂贵斩波运放，但保留这 4 颗 5% 电阻重测 10V 共模',
          ref: 'GND',
          mode: '上电',
          instrument: '万用表',
          reading: '输出依然精准停在 +300mV 纹丝不动！',
          evidence: '绝佳的工程证伪实验：换再贵的 130dB 运放，只要外围电阻失配 1.5%，整机 CMRR 天花板仍死锁在 30.5dB！',
          discriminating: false,
        },
      ],
      causes: [
        '分立四电阻差分放大用普通 5% 电阻（实际比值失配 1.5%），将整体 CMRR 从运放标称 95dB 拖垮至 30.5dB，10V 共模转出 +300mV 假输出',
        '运放输入失调电压 V_os 损坏漂大',
        '10V 共模超出运放电源轨造成饱和',
        '差分走线不对称拾取了空间直流磁场',
      ],
      correctCause: 0,
      fixes: [
        '改用片内激光修调集成匹配电阻的专用差分放大器/仪表放大器（如 INA143/INA826，保证整机 CMRR >= 86dB~100dB），或采用 0.01% 集成匹配电阻网络（若用分立 0.1% 电阻 G=1 下最坏仍仅 ~54dB）',
        '换成 130dB 更昂贵运放继续配 5% 贴片电阻',
        '把 4 颗 5% 电阻全换大成 100kΩ 5% 电阻',
        '仅在 0V 共模下做软件校零即可出厂',
      ],
      correctFix: 0,
      retest: {
        condition: '换装集成仪表放大器/激光匹配差分放大器（如 INA826/INA133）后，在 0mV 差模下扫描 0V~10V 共模（含 50Hz 交流共模）测输出泄漏',
        question: '哪项复测能直接量出电路的真实整机 CMRR？',
        options: [
          '两输入端短接同步施加 0V→10V 直流与 10Vpp 50Hz 共模，输出漂移 <= 0.5mV（折算整机真实 CMRR >= 86dB），20mV 差模还原误差 < 1%',
          '两输入端共同接地（0V 共模）测输出为 0.0mV 即可',
          '只要挑 4 颗万用表测着一样的普通厚膜电阻常温凑出 0mV，不测 70°C 温漂',
          '把输入信号增益调小 10 倍让偏置看起来没那么显眼',
        ],
        correctIndex: 0,
        rationale: '整机 CMRR 必须用“两输入短接同加满额交直流共模”实测 ΔV_out / ΔV_cm 验收，且激光修调集成网络还能保住高温跟踪 CMRR。',
      },
      formula: `四电阻差分放大最坏 CMRR_res ≈ (1 + G) / (4 × δ_R)；G=1、δ_R=1.5% 时 CMRR = 2/0.06 = 33.3（${fmt(cmrrDb, 1)}dB），10V 共模直漏出 ΔV = 10 / 33.3 = ${fmt(vErrMv, 0)}mV。`,
      falsificationNote: '0V 短接输出 0.1mV 证伪 V_os 损坏；换 130dB 运放输出仍为 +300mV 铁证瓶颈在外部 4 电阻失配，核算实测阻值严丝合缝。',
    };
  })(),

  // F070
  (() => {
    const rateVPerS = 250e-9 / 100e-9;
    return {
      domain: 'opamp',
      title: '交流耦合运放上电 2 秒后输出缓慢单调漂移并彻底锁死在正电源轨',
      modelFamily: '运放输入偏置电流 I_B 对隔直电容积分饱和模型 dV/dt = I_B / C_ac',
      branchTag: '同相端隔直电容后缺失直流偏置泄放电阻，I_B 持续充电至饱和',
      operatingPoint: '±12V 双电源双极型运放（I_B = 250nA），输入端经 100nF 隔直电容耦合交流信号至同相端 IN+',
      symptom: '每次刚上电第 0.5 秒还能看到叠加的交流正弦输出，紧接着输出直流中点在 2 秒内一路缓慢爬升直撞 +10.8V 正电源轨彻底削平无信号。',
      hypotheses: [
        { text: '同相输入端经 100nF 隔直后对地无任何直流泄放通路，运放输入级 250nA 偏置电流 I_B 持续对隔直电容积分充电，以 2.5V/s 斜率把 IN+ 推向电源轨饱和', plausible: true },
        { text: '100nF 隔直陶瓷电容内部彻底击穿短路引入了前级直流高压', plausible: true },
        { text: '运放反馈电阻开路变成开环比较器', plausible: true },
        { text: '交流信号频率太高导致运放输出锁死在正轨', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '用高阻探头（先将隔直电容临时短接放电清零再松开）观察 IN+ 焊脚与输出 OUT 在 0~5 秒内的缓慢电压漂移曲线',
          ref: 'GND',
          mode: '上电',
          instrument: '示波器慢扫描（500ms/div）×10 高阻探头',
          reading: `放完电瞬间 IN+=0V、OUT 正常输出交流；松开后即使把前级信号源接地（0V），IN+ 仍以约 ${fmt(rateVPerS, 1)}V/s 斜率单调上漂，2 秒后触及饱和把 OUT 顶死在 +10.8V`,
          evidence: '前级输入端接 0V 仍单向漂移证伪前级高压透传（排除电容击穿）；清晰斜坡积分曲线是 I_B 对 C_ac 充电的物理直显。',
          discriminating: true,
        },
        {
          point: '在运放同相脚 IN+ 与 GND 之间焊上一颗 100kΩ 直流偏置电阻（提供 I_B 直流通路，仅产生 25mV 偏置）复测',
          ref: 'GND',
          mode: '上电',
          instrument: '示波器',
          reading: '补加 100kΩ 到地后，IN+ 稳稳锚定在 +25mV（几乎为 0V），交流信号无限长时间稳定放大绝不漂移饱和！',
          evidence: '补齐直流偏置泄放回路即刻根治，同时证伪反馈电阻开路。',
          discriminating: true,
        },
        {
          point: '断电测反馈支路电阻阻值',
          ref: '反馈两端',
          mode: '断电',
          instrument: '万用表电阻档',
          reading: 'R_f=10kΩ、R_g=10kΩ（G=2）完好无开路',
          evidence: '排除开环比较器误接。',
          discriminating: false,
        },
        {
          point: '断电测 100nF 隔直电容两端阻值',
          ref: '电容两端',
          mode: '断电',
          instrument: '万用表电阻档',
          reading: 'OL（绝缘完好，无击穿短路）',
          evidence: '排除隔直电容短路。',
          discriminating: false,
        },
      ],
      causes: [
        '交流耦合隔直电容后端（运放同相输入脚 IN+）缺少对地直流偏置泄放电阻，250nA 输入偏置电流 I_B 持续对 100nF 充电致同相端漂移饱和',
        '100nF 隔直电容击穿漏电引入高压',
        '负反馈电阻虚焊开路',
        '运放内部芯片存在热漂移损坏',
      ],
      correctCause: 0,
      fixes: [
        '在隔直电容后（运放 IN+ 与参考地/偏置中点间）必加直流偏置电阻 R_bias（如 100kΩ，使高通截频 f_hp = 1/(2π·R_bias·C_ac) 远低于信号最低频率，且 I_B×R_bias 偏移可接受；双极型大 I_B 运放可做阻抗平衡抵消）',
        '换一颗漏电流更小的薄膜隔直电容但不加偏置电阻（漏电越小漂得越干净利落！）',
        '把运放换成双电源 ±15V 企图拉长漂移时间',
        '每 1 秒用继电器短接一次同相端手动放电',
      ],
      correctFix: 0,
      retest: {
        condition: '补加 R_bias=100kΩ 到地后，在 85°C 高温（偏置电流与漏流最大边界）连续静置运行 30 分钟并测试最低目标频率（如 50Hz）通带增益',
        question: '为什么加 R_bias 后复测既要测 85°C 静态零漂，又要测最低目标频率的幅频响应？',
        options: [
          'R_bias 与 C_ac 构成高通滤波器 f_hp=1/(2π×100k×100n)=15.9Hz，必须兼顾“低频不衰减”与“高温下 I_B×R_bias 直流偏移在预算内”：复测须 85°C 静态稳态不漂移且 50Hz 通带衰减 < 0.5dB',
          '只要通电前 3 秒输出没撞到正电源轨就算修好了',
          '把 R_bias 选成 100MΩ 即可不用管高温漏电与 PCB 表面潮湿漏阻',
          '只测 1kHz 信号幅度正常，无需验证低频截频和高温零点',
        ],
        correctIndex: 0,
        rationale: '交流耦合运放铁律：任何输入端绝不能直流浮空！R_bias 取值须同时满足低频下限截频与高温直流偏置精度。',
      },
      formula: `无直流通路时 I_B 全部充入隔直电容：dV/dt = I_B / C_ac = 250nA / 100nF = ${fmt(rateVPerS, 1)}V/s，约 2~4 秒冲撞轨顶；加 R_bias=100kΩ 后静态偏压 V_off = 250nA×100kΩ = 25mV 且 f_hp = 15.9Hz。`,
      falsificationNote: '前级接地仍单向 2.5V/s 爬升证伪前级漏压；反馈阻值正常证伪开环；补 100kΩ 到地瞬间稳态，彻底锁定输入偏置电流无直流通路。',
    };
  })(),

  // F071
  (() => {
    const srNeed = 2 * Math.PI * 100e3 * 4.0 / 1e6; // 2.51 V/us!
    const fpbw = phys.fpbwKhz(0.5, 4.0); // 19.9 kHz!
    const vTriPeak = 0.5 / (4 * 0.1); // Wait: triangular wave peak at 100kHz (half-period 5us) with SR=0.5V/us -> Vpp = 0.5V/us * 5us = 2.5Vpp!
    return {
      domain: 'opamp',
      title: '1MHz 运放跟随 100kHz 8Vpp 正弦波，输出竟畸变成 2.5Vpp 缩水三角波',
      modelFamily: '运放大信号压摆率（Slew Rate）与满功率带宽模型 f_FPBW = SR/(2π·Vp)',
      branchTag: 'SR=0.5V/µs 远低于 2.51V/µs 需求致大信号被限速成三角波',
      operatingPoint: '±12V 供电经典通用运放（GBW=1MHz，压摆率 SR=0.5V/µs），单位增益 G=1 输入 100kHz 8Vpp（Vp=4.0V）正弦波',
      symptom: '工程师看 GBW=1MHz 觉得放大 100kHz 绰绰有余（小信号 100mVpp 时确实波形完美！）；但把输入正弦幅度拉到 8Vpp 后，输出竟变成了幅值缩水至 2.5Vpp 的尖顶三角波。',
      hypotheses: [
        { text: '100kHz 8Vpp 正弦波过零处最大斜率达 2.51V/µs，远超该运放 0.5V/µs 压摆率极限，内部补偿电容恒流限幅使输出退化成恒定斜率 ±0.5V/µs 的 2.5Vpp 三角波', plausible: true },
        { text: '运放小信号带宽 GBW=1MHz 不够导致 100kHz 衰减了 10dB', plausible: true },
        { text: '±12V 供电电流不足引起电源跌落削顶', plausible: true },
        { text: '信号发生器输出的正弦波本身变成了三角波', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '保持 100kHz 频率不变，分别输入 100mVpp 小信号与 8Vpp 大信号，测量示波器输出波形形状与过零斜率 dV/dt',
          ref: 'GND',
          mode: '上电',
          instrument: '示波器双通道（CH1=IN，CH2=OUT）',
          reading: `输入 100mVpp 时输出完美正弦 99.5mVpp（证伪小信号 GBW 衰减！）；输入 8Vpp 时 CH1 仍为标准正弦，CH2 却变成直线斜坡组成的 ${fmt(vTriPeak * 2, 1)}Vpp 三角波，测斜坡斜率精准锁定 ±0.50V/µs！`,
          evidence: '小信号 100kHz 零衰减直接证伪 GBW 不足；大信号退化为严格恒定斜率 0.50V/µs 的三角波是 Slew Rate 压摆率限幅的唯一物理指纹！',
          discriminating: true,
        },
        {
          point: '保持 8Vpp 大幅值不变，将频率从 100kHz 缓慢降至 15kHz 观察输出恢复点',
          ref: 'GND',
          mode: '上电',
          instrument: '示波器',
          reading: `频率降到 ${fmt(fpbw, 1)}kHz（满功率带宽 f_FPBW）以下后，三角波瞬间恢复为饱满 8.0Vpp 标准正弦波，±12V 电源全程纹丝不动`,
          evidence: '严格契合 f_FPBW = SR / (2π·Vp) = 19.9kHz 边界，同时证伪电源跌落。',
          discriminating: true,
        },
        {
          point: '测 100kHz 8Vpp 时的 ±12V 供电轨电压',
          ref: 'GND',
          mode: '上电',
          instrument: '示波器',
          reading: '±12.00V 极其平稳',
          evidence: '排除供电塌陷。',
          discriminating: false,
        },
        {
          point: '把 100kHz 8Vpp 波形接入运放输出端前只看手册首页“GBW=1MHz”',
          ref: 'Datasheet 摘要',
          mode: '断电',
          instrument: '文档核对',
          reading: '只看小信号 GBW 忽略大信号 SR 指标，错以为 1MHz 就能跑 100kHz 大幅值信号',
          evidence: '小信号看 GBW，大信号看压摆率 SR 与满功率带宽 f_FPBW！',
          discriminating: false,
        },
      ],
      causes: [
        '100kHz 8Vpp 正弦波所需最大斜率 2.51V/µs 远超该运放 0.5V/µs 压摆率极限，引发压摆率失真退化为 2.5Vpp 三角波',
        '1MHz 增益带宽积不足引起 100kHz 线性滤波衰减',
        '±12V 供电限流产生削波',
        '输入信号发生器波形失真',
      ],
      correctCause: 0,
      fixes: [
        '换用压摆率远大于需求的高速压摆运放（至少留 3~5 倍裕量防非线性失真，如 SR >= 10V/µs 的 OPA2156/TL072H/LM6172）',
        '将供电电压从 ±12V 提高到 ±18V 继续用 0.5V/µs 运放（对压摆率几乎无提升）',
        '将两颗 0.5V/µs 运放并联输出企图让压摆率翻倍（毫无作用！）',
        '给运放增加负反馈电阻衰减增益',
      ],
      correctFix: 0,
      retest: {
        condition: '换装 SR >= 10V/µs 运放后，在 100kHz、满幅 8Vpp（及 10Vpp 边界）下测量输出正弦幅值与总谐波失真 THD',
        question: '为什么压摆率选型要留 3~5 倍余量而不能只卡在刚好 2.51V/µs？',
        options: [
          '仅满足理论临界 SR=2.51V/µs 时，输入级在过零点仍濒临非线性失真区造成高 THD；选 SR>=10V/µs 并复测 100kHz 10Vpp 输出饱满无三角化、THD < -70dB 才算合格',
          '只要 100mVpp 小信号 100kHz 测通即可放行',
          '只要 1kHz 8Vpp 大信号没畸变就能证明 100kHz 没问题',
          '只要输出幅值达到 7.5Vpp 有一点像三角波也没关系',
        ],
        correctIndex: 0,
        rationale: '大信号高频保真必须以“满幅最高频正弦波的 THD 与零三角化”作为复测标准。',
      },
      formula: `正弦最大斜率 dV/dt_max = 2π·f·Vp = 2π×100k×4 = ${fmt(srNeed, 2)}V/µs >> SR(0.5V/µs)；满功率带宽仅 f_FPBW = 0.5×10⁶/(2π×4) = ${fmt(fpbw, 1)}kHz；100kHz 半周期 5µs 最大摆幅仅 0.5×5 = ${fmt(vTriPeak * 2, 1)}Vpp 三角波。`,
      falsificationNote: '100kHz 小信号 100mVpp 零衰减证伪 GBW 不足；大信号退化为严格 ±0.50V/µs 直线三角波且降频至 15kHz 秒恢复，铁证锁定压摆率限制。',
    };
  })(),

  // F072
  (() => {
    const fpInKhz = phys.rcFcKhz(1e6, 0.068); // R_f=1M, C_d+C_in = 68pF -> 2.34kHz!
    const cfPf = Math.sqrt((68e-12) / (2 * Math.PI * 1e6 * 10e6)) * 1e12; // ~1.04pF -> choose ~1.5-2.2pF!
    return {
      domain: 'opamp',
      title: '光电二极管跨阻放大器（TIA）有光脉冲时输出剧烈振铃甚至持续自激',
      modelFamily: '跨阻放大器（TIA）光电结电容反馈极点与超前补偿模型',
      branchTag: 'R_f=1MΩ 跨阻反馈缺失超前补偿电容 C_f，C_d=60pF 吞噬相位裕度',
      operatingPoint: '光电二极管（结电容 C_d=60pF，运放输入电容 C_in=8pF）接高阻 TIA（R_f=1.0MΩ，运放 GBW=10MHz）',
      symptom: '暗态直流正常，一旦用 LED 发射方波光脉冲测试，TIA 输出沿叠加长达几十微秒的剧烈欠阻尼高频振铃（约 150kHz），甚至在低温下直接自激。',
      hypotheses: [
        { text: '1MΩ 跨阻电阻与光电管 68pF 总输入电容在反相输入反馈环中制造了低达 2.34kHz 的额外极点，大幅削减相位裕度引发剧烈振铃', plausible: true },
        { text: '发射 LED 驱动电源本身带着 150kHz 开关振铃', plausible: true },
        { text: '光电二极管正负极反接导致输出振荡', plausible: true },
        { text: '1MΩ 电阻热噪声过大表现为 150kHz 规则正弦振铃', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '同屏监测发射 LED 电流波形与 TIA 输出阶跃响应，并在 R_f=1MΩ 两端临时并联 2.2pF C0G 电容对比',
          ref: 'GND',
          mode: '上电',
          instrument: '示波器双通道（CH1=LED 驱动电流，CH2=TIA 输出）',
          reading: `LED 电流边沿干脆干净无振铃（排除发射端干扰！）；原 TIA 脉冲沿爆出 ±45% 剧烈 150kHz 振铃，在 1MΩ 两端并上 2.2pF C0G（理论临界 C_f≈${fmt(cfPf, 1)}pF）后振铃瞬间消失呈平滑一阶响应`,
          evidence: '发射源干净证伪光源振铃；并联仅 2.2pF 反馈超前电容瞬间驯服振铃，精准命中 TIA 结电容反馈极点机理。',
          discriminating: true,
        },
        {
          point: '断电核查光电二极管偏置极性及 R_f 并联焊盘',
          ref: '运放反相端',
          mode: '断电',
          instrument: '万用表二极管档 + 放大镜',
          reading: '光电管零偏/反偏极性正确，但与 R_f 并联的 C_f 补偿电容位设计缺失/未焊',
          evidence: '物理核实反相端存在大 C_d 而反馈支路零相位超前补偿。',
          discriminating: true,
        },
        {
          point: '在反相输入端对地大面积铺满铜皮企图“屏蔽干扰”（经典反效果误操作！）',
          ref: '反相端焊盘',
          mode: '断电',
          instrument: 'PCB 审查',
          reading: '反相节点下方铺地铜反而多增 10pF 寄生电容，使 C_total 更大、振铃更剧烈且噪底更高！',
          evidence: '高阻 TIA 反相节点（求和点）下方的地平面必须挖空净空，最大限度降低寄生电容！',
          discriminating: false,
        },
        {
          point: '只测暗态静态直流输出电压',
          ref: 'GND',
          mode: '上电',
          instrument: '万用表',
          reading: '暗态输出 0.2mV 正常',
          evidence: '静态暗态测不出阶跃相位裕度不足。',
          discriminating: false,
        },
      ],
      causes: [
        '光电管 60pF 结电容与 1MΩ 跨阻电阻在反馈环产生 2.34kHz 附加极点，缺失并联反馈超前补偿电容 C_f 导致相位裕度崩溃剧烈振铃',
        '光源 LED 驱动电路带有 150kHz 振铃',
        '光电二极管极性焊反',
        '1MΩ 电阻热噪声造成规则振铃',
      ],
      correctCause: 0,
      fixes: [
        '按 C_f >= √(C_total / (2π·R_f·GBW)) 核算并在 R_f 两端紧贴并联超低容值 C0G 补偿电容（如 2.2pF），同时将反相求和点下方内层铜皮挖空减小寄生电容（必要时加合适反偏压减小光电管 C_d）',
        '在 TIA 输出端对地并联一颗 100nF 电容强滤振铃（会更剧烈自激！）',
        '把运放换成一个更低 GBW（100kHz）的运放不加 C_f',
        '加大反相端到地的覆铜面积做电磁屏蔽',
      ],
      correctFix: 0,
      retest: {
        condition: '补焊 2.2pF C0G 并净空求和点下方铜皮后，注入陡峭 LED 光方波脉冲检验阶跃超调量与 -3dB 带宽',
        question: '哪项动态复测兼顾了 TIA 稳定性与目标带宽？',
        options: [
          '光方波脉冲响应超调 <= 10%、单调收平零振铃，且实测信号带宽与理论 1/(2π·R_f·C_f)≈72kHz 吻合满足系统响应速度要求',
          '只要把 C_f 盲目加大到 10nF 彻底没振铃，哪怕带宽掉到 15Hz 也无所谓',
          '只要暗态直流输出接近 0V 即可放行',
          '只在直流恒定光照下测输出电压准确即可',
        ],
        correctIndex: 0,
        rationale: 'TIA 的 C_f 太小会自激振铃，太大则牺牲系统带宽，必须用光脉冲方波同时卡死过冲 <= 10% 与响应上升时间。',
      },
      formula: `反相求和点反馈极点 f_p = 1/(2π×1MΩ×68pF) = ${fmt(fpInKhz, 2)}kHz；临界 45° 相位裕度最小补偿电容 C_f_min = √(C_tot/(2π·R_f·GBW)) = √(68p/(2π×1M×10M)) = ${fmt(cfPf, 2)}pF，工程取 2.2pF 留足阻尼裕量。`,
      falsificationNote: 'LED 驱动电流干净证伪光源问题；并入 2.2pF C0G 后 150kHz 剧烈振铃瞬间平滑，精确验证 TIA 反馈极点-零点补偿理论。',
    };
  })(),

  // F073
  (() => {
    const gActual = phys.clGain(50, 1000, 50);
    const fcKhz = 1000 / 50;
    return {
      domain: 'opamp',
      title: '1MHz 运放搭 50 倍放大器测 50kHz 信号，实测增益仅剩 18.6 倍而非 50 倍',
      modelFamily: '增益带宽积恒定约束模型 f_-3dB = GBW / G，|A(f)| = G / √(1+(f/f_c)²)',
      branchTag: '高闭环增益 50 倍将 1MHz 运放闭环带宽压扁至 20kHz 造成大幅滚降',
      operatingPoint: '通用单运放（GBW=1.0MHz，SR=15V/µs 足够），搭成 G=50（R_f=49kΩ, R_g=1kΩ）单级同相放大，输入 50kHz 20mVpp 小信号（预期输出 1.0Vpp）',
      symptom: '输入 1kHz 20mVpp 正弦波时输出精准 1.00Vpp（增益刚好 50 倍）；输入切到 50kHz 20mVpp 时输出虽仍是完美正弦波，幅值却狂跌至 371mVpp（实测仅 18.6 倍）且相移近 68°。',
      hypotheses: [
        { text: '增益带宽积 GBW 守恒，50 倍闭环增益把 1MHz 运放的 -3dB 带宽压窄到仅 20kHz，50kHz 信号已深陷 -20dB/dec 滚降斜坡致增益跌剩 18.6 倍', plausible: true },
        { text: '压摆率 SR 不足把 50kHz 信号削成了三角波', plausible: true },
        { text: '输入隔直电容选小了把 50kHz 滤掉了', plausible: false },
        { text: '示波器探头 10pF 电容并联在反馈电阻上形成低通滤波', plausible: true },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '保持 20mVpp 小信号输入不变，扫频 1kHz → 10kHz → 20kHz → 50kHz → 100kHz 测输出幅值、形状与相位滞后',
          ref: 'GND',
          mode: '上电',
          instrument: '信号发生器 + 示波器双通道',
          reading: `全程保持标准正弦无三角化（排除压摆率限制！）；1kHz 得 50.0 倍、${fmt(fcKhz, 0)}kHz 精准跌至 35.3 倍（-3dB，相移 -45°）、50kHz 跌至 ${fmt(gActual, 1)} 倍（-68°）、100kHz 跌至 9.8 倍，严丝合缝贴合 1MHz/50=20kHz 一阶滚降！`,
          evidence: '精准扫出 20kHz 处 -3dB 与 -45° 相移拐点，完美定量印证 GBW=1MHz 单级 50 倍带宽瓶颈。',
          discriminating: true,
        },
        {
          point: '把闭环增益临时改为 G=5（R_f=4kΩ, R_g=1kΩ）并在相同 50kHz 扫频，或更换 GBW=25MHz 运放保留 G=50 复测',
          ref: 'GND',
          mode: '上电',
          instrument: '示波器',
          reading: 'G=5 时 50kHz 实测 4.85 倍（带宽扩至 200kHz）；换 GBW=25MHz 运放保留 G=50 后，50kHz 精准输出 995mVpp（49.8 倍，相移 < 6°！）',
          evidence: '换高 GBW 运放不动任何外围电阻立刻精准恢复 50 倍，彻底证伪探头负载或反馈电阻寄生主导。',
          discriminating: true,
        },
        {
          point: '测 1kHz 下输出幅值与反馈电阻阻值',
          ref: 'GND',
          mode: '上电',
          instrument: '万用表 + 示波器',
          reading: '1kHz 精准 50.0 倍，R_f=49.0kΩ、R_g=1.00kΩ 无误',
          evidence: '排除电阻贴错阻值。',
          discriminating: false,
        },
        {
          point: '增大输入幅值到 100mVpp 看 50kHz 增益比例是否变化',
          ref: 'GND',
          mode: '上电',
          instrument: '示波器',
          reading: '仍为 18.6 倍标准正弦，属严格线性频响滚降而非非线性限幅',
          evidence: '进一步区分于大信号压摆率限幅（F071）。',
          discriminating: false,
        },
      ],
      causes: [
        '忽略增益带宽积守恒，用 GBW=1MHz 运放单级做 50 倍放大导致闭环 -3dB 带宽仅剩 20kHz，50kHz 信号线性滚降至 18.6 倍',
        '运放压摆率不足引发大信号限幅',
        '反馈电阻贴错导致全频段增益只有 18 倍',
        '输入耦合电容阻断了 50kHz 交流成分',
      ],
      correctCause: 0,
      fixes: [
        '按满精度所需至少 10× 环路增益裕量选型：更换更高 GBW 运放（50 倍 × 50kHz × 10 ≈ 25MHz GBW），或拆分为两级级联放大（如 7 倍 × 7 倍，用 5MHz 运放单级带宽即可达 700kHz）',
        '调大 R_f 到 130kΩ 硬把 50kHz 增益拉回 50 倍（会造成 1kHz 冲到 130 倍严重幅频失真且闭环带宽更窄！）',
        '把运放供电从 ±5V 提高到 ±15V 提高 GBW',
        '在输入端并一颗加速电容补偿 50kHz',
      ],
      correctFix: 0,
      retest: {
        condition: '换装 25MHz GBW 运放（或两级 7×7 级联）后，在 1kHz、25kHz、50kHz、100kHz 扫频核验幅频平坦度与相位误差',
        question: '为什么工程选型要求 GBW >= 10 × G × f_max（而不只是刚好 1× G × f_max）？',
        options: [
          '当 GBW = G × f_max 时在 f_max 处幅度已暴跌 -3dB（-29%）且相移达 -45°、环路增益归零失真飙升；留 >= 10 倍 GBW 裕量可保证 50kHz 下增益平坦误差 < 1% 且相移 < 6°',
          '只要 GBW 刚好等于 50×50kHz=2.5MHz，50kHz 下增益误差就为 0%',
          '只测 1kHz 增益等于 50 倍就能确保 50kHz 同样准确',
          '两级 7×7 级联比单级 50 倍总带宽更窄',
        ],
        correctIndex: 0,
        rationale: 'f_c = GBW/G 处已经是 -3dB 衰减点！要求 1% 幅度平坦度时至少需要 f_max <= f_c / 7 ~ f_c / 10。',
      },
      formula: `闭环带宽 f_-3dB = GBW / G = 1000kHz / 50 = ${fmt(fcKhz, 0)}kHz；50kHz 实测增益 |A(50k)| = 50 / √(1 + (50/20)²) = ${fmt(gActual, 2)} 倍，与实测 371mVpp/20mVpp 严密吻合。`,
      falsificationNote: '1kHz 精准 50 倍证伪电阻错；正弦无三角化且改变幅值增益不变证伪压摆率限幅；扫频在 20kHz 精准出现 -3dB/-45° 拐点锁定 GBW 带宽约束。',
    };
  })(),

  // F074
  (() => {
    const vHystMv = 3.3 * (10 / (10 + 330)) * 1000;
    return {
      domain: 'opamp',
      title: '过流/过压比较器在缓慢越过 2.0V 阈值时输出爆出 8 个抖动毛刺误锁存',
      modelFamily: '比较器正反馈施密特迟滞窗口模型 V_hyst = ΔV_out · R1/(R1+R_hyst)',
      branchTag: '缺失正反馈迟滞电阻 R_hyst，15mV 叠加噪声多次穿越单一门限',
      operatingPoint: '3.3V 高速比较器（基准 V_ref=2.00V，输入信号缓慢爬升且叠加 15mVpp 开关纹波），无正反馈迟滞电阻，输出直连 MCU 外部中断计数/硬件锁存',
      symptom: '被测慢变电压从 1.8V 缓慢越过 2.00V 阈值时，明明只越限 1 次，MCU 外部中断却在 2ms 内连进 8 次触发，示波器看到翻转瞬间一连串尖锐抖动脉冲。',
      hypotheses: [
        { text: '比较器未加正反馈迟滞电阻，当慢变信号叠加 15mVpp 纹波经过单一 2.00V 门限时，上下反复穿越阈值引发高频多脉冲抖动（Chattering）', plausible: true },
        { text: '比较器电源 3.3V 存在剧烈掉电引起输出反复重启', plausible: true },
        { text: 'MCU 外部中断配置成了双边沿触发所以连进 8 次', plausible: true },
        { text: '高速比较器响应太慢导致信号模糊抖动', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '在输入缓慢穿越 2.00V 瞬间，双通道展开（200µs/div）同屏捕捉比较器输入 V_in 与输出 V_out',
          ref: 'GND',
          mode: '上电',
          instrument: '示波器双通道（CH1=IN+ 放大局部 2.0V±50mV，CH2=OUT）',
          reading: '当叠加 15mVpp 纹波的慢斜坡扫过 1.992V~2.008V 区间时，OUT 在 0V 与 3.3V 之间剧烈往返跳变 8 个窄脉冲，而 3.3V 供电纹波 < 8mV',
          evidence: '排除电源重启；物理输出口就已真实输出 8 个完整方波毛刺（证伪仅靠 MCU 双边沿引起），铁证锁定单门限噪声抖动。',
          discriminating: true,
        },
        {
          point: '在输入端串入 R1=10kΩ 并从输出端引回正反馈电阻 R_hyst=330kΩ 到同相端（构成约 97mV 施密特迟滞窗）复测同一慢斜坡',
          ref: 'GND',
          mode: '上电',
          instrument: '示波器双通道',
          reading: `加入正反馈迟滞（ΔV_hyst ≈ ${fmt(vHystMv, 0)}mV >> 15mVpp 纹波！）后，上升越过 2.04V 瞬间干脆利落翻转 1 次，即使纹波回跌 15mV 仍远高于 1.94V 回落门槛，毛刺彻底清零！`,
          evidence: '加装正反馈迟滞电阻一次消灭 8 连跳毛刺，精准验证施密特迟滞抗抖机理。',
          discriminating: true,
        },
        {
          point: '在输入端盲目并联大电容把信号斜坡拖得更慢（常见错误误区！）',
          ref: 'IN+',
          mode: '上电',
          instrument: '示波器',
          reading: '斜坡更慢导致在阈值附近滞留时间更长，高速比较器甚至因寄生反馈自激出更多高频毛刺！',
          evidence: '高速比较器最怕极缓慢输入信号停留在阈值附近，必须靠正反馈迟滞加速穿越！',
          discriminating: false,
        },
        {
          point: '输入快速干净方波（0V 直接跳 3V）测试比较器',
          ref: 'GND',
          mode: '上电',
          instrument: '示波器',
          reading: '快速大阶跃下翻转干净无毛刺',
          evidence: '快速阶跃测不出单门限抖动缺陷，必须用缓慢斜坡 + 真实纹波复现。',
          discriminating: false,
        },
      ],
      causes: [
        '比较器未加正反馈迟滞电阻，叠加 15mVpp 纹波的慢变信号在 2.00V 单一门限上下多次反复穿越，引发输出多脉冲抖动',
        '3.3V 电源瞬间掉电复位',
        'MCU 外部中断误设为双边沿触发',
        '比较器响应速度太慢',
      ],
      correctCause: 0,
      fixes: [
        '为同相端加入正反馈迟滞网络（选定 V_hyst 约为最差噪声峰峰值的 3~5 倍，如 50mV~100mV，若为开漏比较器须计入上拉电阻参与分压）以形成清晰上升/下降双门限',
        '仅在比较器输出脚加一颗 100nF 电容企图滤掉毛刺（会破坏上升沿并加重输出级冲击）',
        '继续无迟滞硬件，仅把输入滤波电容加到 100µF 让信号更慢',
        '把比较器换成开环运放充当比较器使用（运放恢复慢且无推挽/逻辑兼容性）',
      ],
      correctFix: 0,
      retest: {
        condition: '加入正反馈迟滞（约 97mV 窗口）后，注入 1V/s 极慢三角斜坡叠加 30mVpp（2 倍噪声边界）高频纹波，连续扫过 100 个周期测翻转次数',
        question: '哪项复测结果证明施密特迟滞门限既抗抖动又满足精度要求？',
        options: [
          '100 个慢斜坡+30mVpp 噪声周期内，上升沿精准稳定翻转于 ~2.04V、回落沿精准翻转于 ~1.94V，每个周期严格仅产生 1 次干净边沿（0 毛刺），满足保护门限精度',
          '只要输入 0V↔3V 陡峭方波时输出干净即可',
          '迟滞窗口做成 1.5V 越大越好，哪怕回落到 0.5V 才恢复正常也无所谓',
          '只要 MCU 进中断后软件延时 50ms 屏蔽即可，硬件允许继续输出毛刺',
        ],
        correctIndex: 0,
        rationale: '迟滞窗口必须大于最差输入噪声（防误抖）且小于系统允许的回滞偏差（保恢复点准确），必须用慢斜坡叠加超标噪声扫频验收。',
      },
      formula: `迟滞宽度 V_hyst ≈ (V_OH - V_OL) × R1 / (R1 + R_hyst) = 3.3V × 10k / (10k + 330k) ≈ ${fmt(vHystMv, 0)}mV >> 15mVpp 噪声，一次越限即锁定新门限杜绝反复穿越。`,
      falsificationNote: '3.3V 稳态干净证伪电源重启；实拍输出脚物理出现 8 个窄方波证伪仅 MCU 中断配置错；加入 R_hyst=330kΩ 即变唯一干净跳变，锁定迟滞缺失。',
    };
  })(),

  // F075
  (() => {
    return {
      domain: 'opamp',
      title: 'LM393 比较器同相端 2.8V 明显高于反相端 1.5V，输出却死死卡在 0.05V',
      modelFamily: '开漏/集电极开路输出级结构与外部上拉需求模型',
      branchTag: 'LM393 输出为 NPN 集电极开路（OC），原理图漏接外部上拉电阻',
      operatingPoint: '5V 供电经典双比较器 LM393（集电极开路输出，无内部上拉管），输入 IN+=2.80V、IN-=1.50V，输出直接送往高阻 MCU GPIO（未开内部上拉，外部无上拉电阻）',
      symptom: '板卡用 LM393 做欠压检测，明明输入条件已经满足高电平输出（IN+ > IN- 差值达 +1.3V），万用表测输出端却始终躺在 0.05V 附近，换了两颗新芯片现象一模一样。',
      hypotheses: [
        { text: 'LM393 为集电极开路（Open-Collector）输出架构，只能主动拉低、无法自己输出高电平，原理图漏焊外部上拉电阻致高阻输出端被表笔/漏电拉在 0.05V', plausible: true },
        { text: 'LM393 的 VCC 与 GND 供电反接或断电', plausible: true },
        { text: '后级 MCU GPIO 误配置成了推挽输出低电平将比较器输出拉死', plausible: true },
        { text: 'LM393 芯片是反相逻辑，IN+ > IN- 时本来就该输出 0V', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '确认 LM393 VCC=5.00V 后，断开或核查 MCU 为输入态，临时用一颗 4.7kΩ 电阻一端接 3.3V（或 5V）、另一端搭到 LM393 输出脚，切换 IN+ 低于/高于 1.5V 测输出',
          ref: 'GND',
          mode: '上电',
          instrument: '4.7kΩ 试探电阻 + 万用表直流档',
          reading: '搭上 4.7kΩ 上拉到 3.3V 瞬间：IN+=2.8V 时输出立刻干脆跳至 3.30V 高电平（排除 MCU 推挽拉死！若 MCU 拉死，4.7kΩ 根本拉不到 3.3V）；将 IN+ 降到 1.0V 时输出立刻拉低至 0.06V',
          evidence: '一根 4.7kΩ 上拉电阻一秒验证三件事：芯片完好、供电正常、MCU 未拉死，唯一缺失的是开漏/OC 输出所需的外部上拉电阻！',
          discriminating: true,
        },
        {
          point: '断电测 LM393 输出脚对 VCC/3.3V 直流电阻并核对原理图',
          ref: '3.3V / 5V 轨',
          mode: '断电',
          instrument: '万用表电阻档 + 原理图审阅',
          reading: '输出脚对 3.3V 与 5V 均为 OL（完全没有上拉电阻），误把 LM393 当成了推挽运放来用',
          evidence: '物理确认漏接上拉电阻。',
          discriminating: true,
        },
        {
          point: '测 LM393 Pin8(VCC) 对 Pin4(GND) 供电电压',
          ref: 'GND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: '5.01V 正常',
          evidence: '排除芯片未供电。',
          discriminating: false,
        },
        {
          point: '连换 3 颗新 LM393 芯片依然不接上拉电阻重测',
          ref: 'GND',
          mode: '上电',
          instrument: '热风枪盲目换芯片',
          reading: '连换 3 颗输出依然全是 0.05V！',
          evidence: '不懂开漏/集电极开路输出架构时，盲目换芯片只会浪费时间。',
          discriminating: false,
        },
      ],
      causes: [
        'LM393 采用集电极开路（OC）输出级，内部无上拉晶体管，外部漏接上拉电阻导致高电平态呈浮空高阻被拉至 0.05V',
        'MCU GPIO 错误配置为输出低电平拉死线路',
        'LM393 供电脚虚焊没得电',
        'LM393 内部逻辑与运放极性相反',
      ],
      correctCause: 0,
      fixes: [
        '在 LM393 输出脚就近补加上拉电阻（如 4.7kΩ~10kΩ 上拉至后级 MCU 对应的 3.3V 逻辑轨，顺带天然实现 5V 比较器→3.3V MCU 的安全电平适配！），或换用内置推挽输出级的专用比较器（如 TLV3501/LMV331 推挽同类）',
        '将 IN+ 和 IN- 引脚对调就能输出高电平',
        '把 LM393 供电升高到 12V 强行顶出高电平',
        '改用一颗普通 100Ω 电阻直接把输出拉到 5V（会超 LM393 灌流上限导致低电平拉不下去且烧坏 3.3V MCU！）',
      ],
      correctFix: 0,
      retest: {
        condition: '补装 4.7kΩ 上拉至 3.3V（适配 3.3V MCU）后，测高/低输出电平、翻转上升时间以及低电平灌电流余量',
        question: '利用 LM393 集电极开路特性把上拉接到 3.3V 而非 5V 有何工程优势，验收标准是什么？',
        options: [
          '可直接无损将 5V 供电比较器适配至 3.3V MCU 而无需额外电平转换；复测须 IN+>IN- 时输出 3.30V、IN+<IN- 时输出 <= 0.15V（灌流 0.7mA 远低于 LM393 6mA 最低保证值），上升沿满足响应时序',
          '把上拉接到 5V 直接灌给非 5V 容忍 3.3V MCU 引脚更稳妥',
          '选 1MΩ 上拉电阻最省电且上升沿不受任何影响',
          '只需测静态高电平 3.30V，无需测 IN+ < IN- 时的低电平压降',
        ],
        correctIndex: 0,
        rationale: '开漏/OC 输出配合目标逻辑域上拉电阻，既解决高电平驱动又天然实现安全电平转换与“线与”故障汇总，阻值须兼顾上升速度与灌流上限（LM393 典型灌流保证值仅 6mA）。',
      },
      formula: 'OC 输出关断态呈高阻态，无上拉时表笔 10MΩ 与 PCB 漏阻即将其拉至 0V；接 R_pu=4.7kΩ 至 3.3V 后高电平=3.30V，低电平灌流 I_sink = 3.3/4.7k = 0.70mA << 6mA，V_OL <= 0.10V。',
      falsificationNote: 'VCC=5.01V 证伪掉电；临时搭 4.7kΩ 到 3.3V 输出立刻满幅跳 3.30V 且翻低 0.06V，同时证伪芯片坏与 MCU 拉死，锁定缺失外部上拉电阻。',
    };
  })(),
];

// ============================================================================
// 7. PCB (10 题: F076 - F085)
// ============================================================================

const PCB_CASES: RawCase[] = [
  // F076
  (() => {
    const vSpikeBad = 24 + 18e-9 * (4 / 4e-9); // 18nH * 1A/ns = 18V -> 24 + 18 = 42V!
    const vSpikeGood = 24 + 2e-9 * (4 / 4e-9); // 2nH * 1A/ns = 2V -> 26V!
    return {
      domain: 'pcb',
      title: '同款 Buck 原理图改版 PCB 后，SW 尖峰从 26V 飙至 42V 且辐射超标 14dB',
      modelFamily: 'Buck 输入热回路寄生电感电压尖峰模型 V_spike = L_loop · (di/dt)',
      branchTag: '高频输入陶瓷电容 C_in 放背面远端且经单过孔长线接入致热回路电感增至 18nH',
      operatingPoint: '24V → 5V/4A 同步 Buck（耐压 40V，di/dt=1.0A/ns），V1 与 V2 原理图及 BOM 100% 一致，V2 为避让结构重新做了 PCB 布局',
      symptom: 'V1 与 V2 使用 100% 相同的原理图和同一批 BOM 物料，但 V2 改版 PCB 上电满载即见 SW 节点出现高达 42V 剧烈 120MHz 振铃（超 40V 极限频繁烧片），EMC 摸底辐射超标 14dB！',
      hypotheses: [
        { text: 'Buck 输入高频脉冲电流环路（VIN→高边管→下边管→PGND→C_in）因 C_in 远置背面+细线单过孔面积剧增，寄生电感从 2nH 涨至 18nH，1A/ns 换流打出 +18V 致命过冲', plausible: true },
        { text: 'V2 板卡焊错了一颗劣质功率电感导致 SW 过冲', plausible: true },
        { text: 'V2 板卡的 24V 电源输入实际变成了 38V', plausible: true },
        { text: '原理图一样则 PCB 怎么摆电容都无关紧要，肯定是芯片换批次了', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '用短地弹簧紧贴 V2 芯片 VIN-PGND 脚与 SW-PGND 脚抓 4A 满载上管开通/关断瞬间，并与 V1 板对比',
          ref: 'IC PGND 引脚焊盘',
          mode: '上电',
          instrument: '高带宽示波器（>=300MHz）+ 短地弹簧',
          reading: `V2 直流输入稳在 24.0V（排除输入过压），但开关沿瞬间连 IC 自身 VIN 脚都爆出 ±9V 剧烈振铃，SW 尖峰冲至 ${fmt(vSpikeBad, 0)}V（V1 同工位仅 ${fmt(vSpikeGood, 0)}V！）`,
          evidence: '芯片 VIN 引脚自身就产生剧烈高频振铃，证明高频脉冲电流未能在芯片脚旁就地闭环，直指输入高频热回路寄生电感过大。',
          discriminating: true,
        },
        {
          point: '在 V2 板直接刮开 IC 紧邻的 VIN 与 PGND 焊盘绿油（距离 < 1.5mm），就地飞焊一颗 0603 1µF+100nF X7R 低 ESL 陶瓷电容复测 SW 尖峰',
          ref: 'IC PGND 引脚焊盘',
          mode: '上电',
          instrument: '示波器短地弹簧',
          reading: '不换芯片不换电感，仅在 VIN/PGND 脚旁 1.5mm 飞焊低 ESL 陶瓷电容后，SW 尖峰瞬间从 42V 暴跌回 27.2V，近场探头辐射峰值直降 12dB！',
          evidence: 'A/B 飞焊局部缩短热回路瞬间抹去 15V 尖峰，100% 证伪电感不良与芯片批次问题，锁定 PCB 热回路布局恶化。',
          discriminating: true,
        },
        {
          point: '将 V1 与 V2 的功率电感互相交换焊接对比',
          ref: 'V1 / V2 板',
          mode: '上电',
          instrument: '示波器',
          reading: '互换电感后仍是 V2 冲 42V、V1 稳 26V，故障死死跟着 V2 的 PCB 走',
          evidence: '铁证故障属于 PCB 版图而非元器件来料。',
          discriminating: false,
        },
        {
          point: '只把 V2 输入端 470µF 大铝电解电容容量翻倍到 1000µF（仍留在板边远处）',
          ref: 'SW 节点',
          mode: '上电',
          instrument: '示波器',
          reading: 'SW 42V 尖峰纹丝不动毫无改善！',
          evidence: '铝电解 ESL 高且远在板边，根本参与不了纳秒级换流热回路；高频去耦靠的是紧贴管脚的小封装低 ESL MLCC。',
          discriminating: false,
        },
      ],
      causes: [
        'PCB 改版将 Buck 输入高频陶瓷电容 C_in 远置背面 22mm 处并仅用单过孔回地，使输入热回路电感飙升至 18nH，di/dt 激发出 42V SW 尖峰与强 EMI 辐射',
        'V2 样板错焊了劣质电感',
        '24V 电源输入实际过压',
        'Buck 芯片切换批次耐压变差',
      ],
      correctCause: 0,
      fixes: [
        '改版 PCB 将高频输入陶瓷电容（0603/0805 10µF+100nF X7R）放在与 Buck IC 同面且紧贴 VIN/PGND 焊盘（<2mm，尽量少过孔或打多孔阵列紧耦合至次层完整地平面），最小化热回路物理面积',
        '继续保留远置 C_in，只把 Buck 芯片换成 60V 耐压版本不管 14dB 辐射超标',
        '把 470µF 大铝电解换到 2200µF 仍留在板边',
        '在 SW 节点焊一颗 100nF 大电容到地（会造成巨大直通开关损耗烧毁芯片！）',
      ],
      correctFix: 0,
      retest: {
        condition: '改版同面紧贴布局 C_in 后，在最高输入 28V + 4A 满载下用全带宽短地弹簧测 SW 正向过冲、负向欠冲与近场 30~300MHz 辐射',
        question: '为什么既要看 SW 正向过冲又要看 SW 负向欠冲，验收红线是什么？',
        options: [
          '热回路电感会同时打出高正向过冲（击穿下管/SW 耐压）与深度负向欠冲（打穿自举欠压或内部衬底）；28V 满载全带宽短地弹簧实测 SW 峰值 <= 33V、负冲 >= -1.5V，近场辐射回落至 V1 基线内',
          '只需开启 20MHz 带宽限制测得 SW 峰值 28V 即可',
          '只测空载 24V 下 SW 波形平整，无需 4A 满载',
          '只要芯片不烧，42V 尖峰和辐射超标交给屏蔽罩解决',
        ],
        correctIndex: 0,
        rationale: '电源 PCB 布局第一铁律：Buck 最优先缩小输入高频热回路（C_in—HS—LS—PGND），必须全带宽短地弹簧满载测正负过冲。',
      },
      formula: `ΔV_overshoot = L_loop × (di/dt)；V2 远置单过孔 L_loop≈18nH 时峰值 = 24 + 18nH×1A/ns = ${fmt(vSpikeBad, 0)}V > 40V；同面紧贴 L_loop≈2nH 时峰值仅 ${fmt(vSpikeGood, 0)}V。`,
      falsificationNote: '互换电感故障跟着 PCB 走证伪器件来料；仅在芯片脚旁 1.5mm 飞焊低 ESL MLCC 瞬间将尖峰从 42V 压回 27.2V，铁证锁定输入热回路电感过大。',
    };
  })(),

  // F077
  (() => {
    return {
      domain: 'pcb',
      title: '50MHz RMII 以太网链路高频丢包，且 150MHz 空间辐射超标 11dB',
      modelFamily: '高速信号镜像回流路径连续性与跨槽偶极子辐射模型',
      branchTag: '50MHz 高速线跨 AGND/DGND 割槽迫使回流绕行大环路',
      operatingPoint: '4 层混合信号板（Top-GND-PWR-Bot），含 50MHz RMII_REF_CLK 高速走线与分区域模拟电路',
      symptom: '以太网链路高频丢包，示波器在 PHY 接收端见到明显非单调台阶畸变，暗室扫描在 150MHz（3 次谐波）与 250MHz 冒出超高辐射尖峰超标 11dB。',
      hypotheses: [
        { text: '50MHz 高速时钟高频返回电流紧贴走线正下方参考平面流动，横跨 30mm 割槽被迫绕远路绕行槽端，环路电感骤增引发阻抗突变反射与高效偶极子槽天线辐射', plausible: true },
        { text: '50MHz 晶振本身谐波能量超标 11dB', plausible: true },
        { text: '网口变压器虚焊导致 150MHz 辐射', plausible: true },
        { text: '把模拟地和数字地割得越彻底，高速数字信号的抗干扰能力一定越强', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '用微型 H 场近场磁环探头紧贴 PCB 表面沿 50MHz 走线扫描，特别是横跨地平面割槽的正上方区域',
          ref: '频谱仪近场扫描',
          mode: '上电',
          instrument: '频谱仪 + 近场磁场探头',
          reading: '晶振焊盘旁辐射温和；但探头一移到 50MHz 走线横跨地割槽处，150MHz/250MHz 磁场读数瞬间猛增 +18dB，且沿割槽整个边缘辐射强烈！',
          evidence: '热点死死锁定在地平面割槽边缘而非晶振或网口变压器，呈现典型跨槽槽天线（Slot Antenna）辐射分布。',
          discriminating: true,
        },
        {
          point: '在 50MHz 走线跨槽点两侧紧邻处，用宽铜箔短接桥连割槽缝隙（为高频回流就地搭出零延迟直行桥），复测接收端波形与 150MHz 辐射',
          ref: '割槽两侧 GND',
          mode: '上电',
          instrument: '示波器 + 频谱仪近场探头',
          reading: '跨槽缝隙就地桥接连续后，PHY 端时钟台阶畸变瞬间拉平恢复单调，150MHz 近场尖峰暴跌 -13dB，以太网丢包归零！',
          evidence: '仅补全走线正下方回流通道即同时治愈信号畸变、丢包与 150MHz 辐射，100% 证实跨参考平面割槽是罪魁祸首。',
          discriminating: true,
        },
        {
          point: '用万用表通断档测割槽两侧 AGND 与 DGND 之间是否连通',
          ref: 'AGND / DGND',
          mode: '断电',
          instrument: '万用表通断档',
          reading: '在板边 45mm 远处的单点磁珠/0Ω 桥接处显示导通 0.3Ω',
          evidence: '经典思维陷阱：直流万用表显示“两地连着呢”，但 50MHz~250MHz 高频电流走最小电感路径而非最小电阻路径，绕行 45mm 的回流环足以毁掉 SI 与 EMC！',
          discriminating: false,
        },
        {
          point: '在 PHY 晶振端套一个小金属屏蔽罩但不改割槽',
          ref: '晶振区',
          mode: '上电',
          instrument: '频谱仪',
          reading: '150MHz 超标几乎无改善（仅降 1dB）',
          evidence: '排除了晶振本体泄漏主导。',
          discriminating: false,
        },
      ],
      causes: [
        '50MHz 高速时钟走线跨越地平面分割槽，导致高频镜像回流被迫绕行大环路，引起特征阻抗突变台阶畸变及强烈 150MHz 槽天线辐射',
        '50MHz 晶振本身谐波超标',
        '网口变压器焊接不良',
        'PHY 芯片电源未加磁珠',
      ],
      correctCause: 0,
      fixes: [
        '取消割裂的 AGND/DGND 槽改用完整统一地平面并按器件物理分区布局（模拟区与数字区互不侵入回流）；严禁任何高速/时钟/差分线跨越参考平面割缝（若确实跨隔离域必须经隔离器件且无直接跨槽铜线）',
        '在割槽单点连接处换一颗更大感量的磁珠加强隔离（会更严重阻塞高频回流使辐射暴涨！）',
        '在 50MHz 时钟线上再多并一颗 100pF 电容滤掉 150MHz',
        '给整个主板套上全密封金属外壳而不修割槽',
      ],
      correctFix: 0,
      retest: {
        condition: '改版恢复完整统一参考地平面（物理分区不割地）后，重测 PHY 端 50MHz 时钟单调性、100Mbps 千帧零丢包与 30~500MHz 辐射裕量',
        question: '为什么现代混合信号多层板普遍提倡“完整统一地平面 + 物理分区”而非盲目割地？',
        options: [
          '完整地平面确保高频回流紧贴信号正下方（最小环路面积与连续 50Ω 阻抗），同时只要按模拟/数字物理分区布局互不交叉，低频/高频回流自然分离；复测须单调零台阶、零丢包且 150MHz 辐射留 >= 6dB 裕量',
          '只要在割槽远处焊一颗 0Ω 电阻连通直流，高速线随便跨槽也没事',
          '只要把模拟区切得只剩 1mm 细桥相连，抗干扰效果一定最好',
          '只测以太网能 Ping 通 10 个包即可，无需复查 150MHz 辐射',
        ],
        correctIndex: 0,
        rationale: '高速回流紧贴信号正下方，物理分区不交叉即可自然避免数字回流窜入模拟区，远比盲目割地安全得多。',
      },
      formula: '环路辐射场强 E ∝ f² · A_loop · I；跨 30mm 割槽将回流面积 A_loop 放大 20 倍以上（绕行电感 +30nH），且 3 次谐波 150MHz 波长 2m 使槽缝辐射效率骤增，同时局部 Z_0=√(L/C) 突升致台阶反射。',
      falsificationNote: '晶振加屏蔽罩仅降 1dB 证伪晶振辐射；近场探头精准锁定割槽边缘 +18dB，用铜箔就地跨缝短接瞬间消除台阶并降辐射 13dB，铁证锁定跨地平面割槽。',
    };
  })(),

  // F078
  (() => {
    const rNeck = 0.0005 * (8 / 0.25); // 1oz copper ~0.5mOhm/square, 8mm long / 0.25mm wide = 32 squares => 16mOhm (hot 20mOhm) -> 6A^2 * 0.02 = 0.72W concentrated in 2mm²!
    const pNeck = 6 * 6 * 0.022;
    return {
      domain: 'pcb',
      title: '12V/6A 宽功率铜皮满载 5 分钟后，局部过孔附近绿油起泡焦黑',
      modelFamily: 'IPC-2152 铜箔载流瓶颈焦耳热密度模型 P = I² · R_sheet · (L/W)',
      branchTag: '铺铜躲避过孔阵形成 0.25mm 极窄颈缩点局部过热熔毁',
      operatingPoint: '1oz（35µm）外层铜厚 12V/6A 功率输出路径，主干铺铜标称宽 5mm，中途穿过多组信号/固定过孔区',
      symptom: '板卡空载和 2A 正常；6A 满载烤机第 5 分钟闻到焦糊味，发现 12V 整条大铜皮几乎不热，唯独某两颗过孔夹缝处绿油鼓包焦黑甚至铜箔熔断。',
      hypotheses: [
        { text: '两颗过孔反焊盘夹缝把 5mm 宽铜皮挤压成了仅 0.25mm 宽的载流瓶颈（颈缩 Neck-down），1oz 0.25mm 仅宜载流 ~0.8A，6A 强过产生极高局部功率密度把绿油烤焦', plausible: true },
        { text: '12V 后级负载发生了 30A 短路烧断主板走线', plausible: true },
        { text: '板厂制板时把 1oz 铜厚做漏成了纯绝缘层', plausible: true },
        { text: '只要整条铜皮平均宽度够 5mm，局部细一点点完全不影响载流', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '3A 安全试载下用红外热像仪扫描整条 12V 功率铜皮，并核查 Allegro/EDA 铺铜实图与 DRC',
          ref: '主板表面',
          mode: '上电',
          instrument: '红外热像仪 + PCB 版图检查',
          reading: '整条 5mm 宽铜皮仅 32°C，唯独两颗过孔夹缝处亮起刺眼白斑热点达 94°C（3A 即温升 +69°C，6A 时损耗暴涨 4 倍必超 180°C 烤黑 FR4！）；版图检出过孔 Anti-Pad 之间铜桥仅 0.25mm',
          evidence: '热点精确集中于 0.25mm 颈缩细桥，直观证伪负载 30A 短路（3A 稳态已 94°C）与整板无铜。',
          discriminating: true,
        },
        {
          point: '3A 负载下用毫伏表跨测该 8mm 颈缩段两端电压降并反算局部电阻',
          ref: '颈缩段两端',
          mode: '上电',
          instrument: '四位半万用表毫伏档',
          reading: `仅 8mm 长细桥在 3A 时压降高达 54mV（局部电阻 ${fmt(rNeck * 1000 + 2, 0)}mΩ，6A 高温下将飙至 22mΩ、局部 2mm² 面积内集中耗散 ${fmt(pNeck, 2)}W 焦耳热！）`,
          evidence: '定量测出单处瓶颈压降与局部热耗散密度完全吻合 FR4 焦黑临界点。',
          discriminating: true,
        },
        {
          point: '测 6A 满载时电源总电流表读数',
          ref: '主电源',
          mode: '上电',
          instrument: '台式电源电流表',
          reading: '6.01A（未超设计额定，无 30A 短路）',
          evidence: '排除后级短路分支。',
          discriminating: false,
        },
        {
          point: '只检查原理图上 12V 网络连线是否标了粗线',
          ref: '原理图',
          mode: '断电',
          instrument: '原理图审阅',
          reading: '原理图上标注了 6A 粗总线，完全看不出 PCB 过孔避让形成的物理颈缩！',
          evidence: '载流瓶颈必须靠 PCB 版图铜皮检查/直流压降仿真（IR-Drop）与热像仪核验。',
          discriminating: false,
        },
      ],
      causes: [
        '12V/6A 功率铜皮在两颗过孔反焊盘之间被挤压出 0.25mm 极窄颈缩瓶颈，6A 大电流在此集中耗散近 0.8W 焦耳热将 FR4 烤焦熔断',
        '后级负载突发 30A 死短路烧毁走线',
        'PCB 厂漏镀整层铜箔',
        '该两颗过孔之间发生了高压打火',
      ],
      correctCause: 0,
      fixes: [
        '改版挪开挡路过孔（拉开间距确保铜皮全路径最窄处 >= 3.5mm@1oz 或升级 2oz 铜厚 + 多层并联打过孔阵分流），投板前执行最小颈缩宽与 DC IR-Drop 核查',
        '把 12V 保险丝从 8A 换小成 5A（正常 6A 满载会直接熔断！）',
        '在颈缩处贴一片绝缘胶带防止看到起泡',
        '仅加大板边 5mm 宽处铜皮到 15mm 而保留 0.25mm 颈缩口',
      ],
      correctFix: 0,
      retest: {
        condition: '消除瓶颈扩宽至 >=4mm（或双层并联）后，在 55°C 环境 + 7.2A（120% 过载）连续烤机 1 小时热成像扫描全路径',
        question: '哪项红外热成像判据证明功率走线再无暗藏载流颈缩？',
        options: [
          '7.2A 连续 1 小时全路径无孤立局部亮点，铜皮任意位置相对环境最大温升 <= 20°C（绝不超过 FR4 Tg 降额线），全路径总压降在预算内',
          '常温 25°C 下 6A 跑 2 分钟不冒烟即可',
          '只要铜皮平均温度 < 50°C，允许局部单点热点 115°C',
          '只需核对主干最大线宽 5mm 符合 IPC 表，不管过孔夹缝颈缩',
        ],
        correctIndex: 0,
        rationale: '载流能力遵循“木桶最短板原理”——全路径由最窄颈缩处决定！热像仪全场扫描是揪出隐蔽颈缩的终极法宝。',
      },
      formula: `1oz 铜方阻 R_sheet≈0.5mΩ/□；0.25mm 宽 × 8mm 长 = 32 方 → 常温 R≈16mΩ、高温(+3900ppm/°C) 涨至 ~22mΩ；6A 下 2mm² 集中功耗 P = 6²×0.022 = ${fmt(pNeck, 2)}W，迅速冲破 FR4 玻璃化温度 Tg(130°C)。`,
      falsificationNote: '电源总流稳 6.01A 证伪短路；3A 安全载荷下热像仪即在双过孔夹缝现 94°C 孤立白斑 + 实测 54mV 局部压降，锁定铜皮颈缩瓶颈。',
    };
  })(),

  // F079
  (() => {
    const tjBad = phys.tj(40, 1.8, 68);
    const tjGood = phys.tj(40, 1.8, 30);
    return {
      domain: 'pcb',
      title: 'QFN-24 电源芯片仅耗散 1.8W 却在 40°C 环境飙至 162°C 结温触发热关断',
      modelFamily: 'QFN 底部散热焊盘（Exposed Pad）过孔阵列热阻模型 Tj = Ta + P·RθJA_eff',
      branchTag: '底部散热焊盘未打导热过孔阵连通内层/底层大铜皮，RθJA 恶化至 68°C/W',
      operatingPoint: 'QFN-24 同步降压 IC（满载设计功耗 1.8W，手册标称 4 层板合理散热 RθJA=30°C/W，TSD=155°C）',
      symptom: '桌面 25°C 裸板勉强能撑住；放进 40°C 机箱带满载运行 90 秒后芯片壳温飙至 138°C（推算结温 162°C）触发周期热关断，实测效率正常（确为 1.8W 设计损耗）。',
      hypotheses: [
        { text: 'QFN 底部 Exposed Pad 下方缺失导热过孔阵（Thermal Vias）将热量导至内层/底层大面积地铜皮，且顶层被细走线割裂，有效热阻从 30°C/W 恶化至 68°C/W 导致 1.8W 即冲爆 155°C', plausible: true },
        { text: '芯片自身开关损耗异常飙升至 5W 造成发热', plausible: true },
        { text: 'QFN 底部散热焊盘回流焊空洞率高达 95% 悬空未焊牢', plausible: true },
        { text: '40°C 机箱温度超出了工业级芯片（-40~85°C）的工作上限', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '核算输入功率 P_in 与输出功率 P_out 差值（效率实测），确认芯片真实发热量是否确为 1.8W',
          ref: '输入/输出端口',
          mode: '上电',
          instrument: '双通道高精度电压/电流表',
          reading: 'P_in=19.8W，P_out=18.0W → 整级损耗仅 1.8W（扣除电感 0.2W 后 IC 自身仅 ~1.6~1.8W），完全符合规格书设计值！',
          evidence: '证伪“开关异常导致 5W 暴耗”，证明发热量正常，病根纯粹在散热通道热阻 RθJA 太高！',
          discriminating: true,
        },
        {
          point: '同步用红外热像仪测“顶层 IC 表面温度”与“正下方 PCB 背面同一位置铜皮温度”，并核查 PCB 焊盘钻孔层',
          ref: '顶层 IC vs 底层正背面',
          mode: '上电',
          instrument: '红外热像仪 + Gerber/PCB 版图检查',
          reading: `顶层 IC 封装高达 138°C，但正下方 PCB 底层同一位置温度仅 56°C（上下温差高达 82°C！热量被 1.6mm FR4 树脂彻底闷死在顶层！）；查版图确认 Exposed Pad 下 0 颗导热过孔，全靠顶层小孤岛散热（实测 RθJA_eff≈68°C/W → 40°C 环境结温 ${fmt(tjBad, 0)}°C！）`,
          evidence: '板子正反面高达 82°C 温差叠加版图 0 颗过孔，一举坐实纵向导热通道断绝导致 RθJA 翻倍恶化。',
          discriminating: true,
        },
        {
          point: 'X-Ray 透视检查 QFN 底部焊盘焊接情况',
          ref: 'Exposed Pad',
          mode: '断电',
          instrument: 'X-Ray 检测仪',
          reading: '底部焊锡润湿饱满、空洞率 < 12%（焊接工艺优秀，纯属下面没打导热过孔）',
          evidence: '排除回流焊假焊空洞分支。',
          discriminating: false,
        },
        {
          point: '只在 25°C 敞开空调房开机 3 分钟用手背摸一下芯片',
          ref: '顶层 IC',
          mode: '上电',
          instrument: '体感估算',
          reading: '觉得“有点烫但没掉电”，漏过了 40°C 封闭机箱必关机的致命热隐患',
          evidence: '绝不能用常温短时手感替代最高环境温度满载热阻核算与热像仪实测。',
          discriminating: false,
        },
      ],
      causes: [
        'QFN-24 底部 Exposed Pad 下未布置导热过孔阵列连接内层与底层大面积铺铜，FR4 纵向导热极差使有效热阻恶化至 68°C/W，1.8W 在 40°C 机箱即冲破 155°C TSD',
        '芯片开关故障导致损耗增至 5W',
        '底部散热焊盘回流焊虚焊空洞率 95%',
        '芯片不耐 40°C 环境温度',
      ],
      correctCause: 0,
      fixes: [
        '改版在 QFN Exposed Pad 下方按 1.0mm~1.2mm 节距布置 3×3 或 4×4 导热过孔阵列（孔径 0.3mm 盘中孔树脂塞孔或开窗防漏锡设计，网状钢网控锡量防立碑/锡珠），直通内层及底层大面积完整散热铜皮（使 RθJA 降至 <=30°C/W）',
        '仅在顶层离芯片 2cm 远处多铺一块散热铜皮但不连通底部焊盘',
        '只打 1 颗 0.8mm 超大通孔（焊锡回流时全漏光导致虚焊空洞！）',
        '调高芯片热关断门槛到 180°C 硬扛',
      ],
      correctFix: 0,
      retest: {
        condition: '改版增加 3×3 导热过孔阵并连通 4 层板内/底层大铜皮后，在最高 55°C 环境满载连续烤机 1 小时测顶底温差与壳温',
        question: '哪组热像仪数据证明导热过孔阵列有效降低了纵向热阻？',
        options: [
          `40°C 满载下顶底温差由 82°C 骤缩至 < 15°C，IC 顶面壳温 < 88°C（推算结温 ~${fmt(tjGood, 0)}°C），即使在 55°C 最高环温连续 1 小时结温仍 <= 115°C 零热关断`,
          '只要常温 25°C 下能连续运行 10 分钟不关机即可',
          '顶层芯片 135°C、底层 55°C 说明底层隔热效果好',
          '只在芯片顶部贴一片无导热背胶的塑料片即可',
        ],
        correctIndex: 0,
        rationale: '有效导热过孔阵的标志是把热量迅速传到多层板大铜皮均温，正反面温差大幅收敛且最高环温结温留足 >= 30°C 安全裕量。',
      },
      formula: `Tj = Ta + P × RθJA_eff；无过孔 RθJA≈68°C/W 时 40°C 结温 = 40 + 1.8×68 = ${fmt(tjBad, 0)}°C > 本例假定关断门限 155°C；补 3×3 过孔阵接多层大铜皮 RθJA≈30°C/W 时结温仅 ${fmt(tjGood, 0)}°C。`,
      falsificationNote: '输入输出差值证实损耗仅 1.8W、X-Ray 证实焊盘良好；顶底高达 82°C 温差叠加版图 0 颗过孔，铁证锁定纵向散热通路缺失。',
    };
  })(),

  // F080
  (() => {
    return {
      domain: 'pcb',
      title: '新焊 1117 SOT-223 板卡一上电 3.3V 对地 0.3Ω 死短路，拆下 1117 即恢复高阻',
      modelFamily: 'EDA 原理图符号引脚序号与 PCB 封装焊盘映射一致模型',
      branchTag: 'SOT-223 4 脚封装 Pin2/Tab(VOUT) 与 Pin1(GND) 编号错位致出厂直短',
      operatingPoint: '新投板 SOT-223 封装 AMS1117-3.3 线性稳压模块（使用工程师新建的元件封装库）',
      symptom: '首批 20 块 SMT 样板全部故障一致：未上电冷态测 3.3V 对地仅 0.3Ω 死短路；吹下 1117 芯片后 3.3V 对地立刻恢复 >10kΩ，而拆下的 1117 芯片本体竟完全没坏！',
      hypotheses: [
        { text: 'OrCAD 原理图符号引脚号与 Allegro PCB SOT-223 封装焊盘编号映射错位，将本与 Pin2 内部相连的金属大 Tab 错映射到了 GND 铜皮，焊上芯片即把 VOUT 死短到 GND', plausible: true },
        { text: 'SMT 产线买到一整盘全部内部击穿短路的假冒 1117', plausible: true },
        { text: '3.3V 轨上有一颗陶瓷退耦电容全部贴成了 0Ω 电阻', plausible: true },
        { text: '回流焊炉温偏高 5°C 把 20 颗芯片全烤短路了', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '用万用表通断档分别测“拆下来的 1117 芯片本体各脚间通断”与“空焊盘 Pin1/2/3/Tab 各自连到的 PCB 网络”',
          ref: '芯片引脚 / PCB 空焊盘',
          mode: '断电',
          instrument: '万用表通断/二极管档',
          reading: '拆下的 1117 本体正常：Pin2 与大 Tab(4) 内部连通 0.05Ω，Pin1(GND) 对 Pin2(VOUT) 正反向均无短路（证伪假货和烤坏！）；但测空 PCB 焊盘发现 Pin2 连 +3V3、而大 Tab 焊盘竟然直通 GND（0.1Ω）！',
          evidence: '元件本体完好、空板 Pin2 连 +3V3 而大 Tab 连 GND，两脚被芯片内部金属框架直接硬短在一起，100% 锁定封装 Pin-Map 建库错误！',
          discriminating: true,
        },
        {
          point: '核对原理图 1117 符号 4 脚定义与 PCB 封装焊盘编号图纸',
          ref: 'EDA 原理图与封装库',
          mode: '断电',
          instrument: 'OrCAD / Allegro 库审查',
          reading: '原理图仅画了 3 脚（1=GND, 2=VOUT, 3=VIN），但调用的自建 SOT-223 封装将大 Tab 编号也标成了 1（而非 2 或 4=VOUT），网表导入把大 Tab 自动绑上了 GND！',
          evidence: '从 EDA 源头彻底抓出“3 脚符号配错号 4 脚封装”的经典硬件建库惨案。',
          discriminating: true,
        },
        {
          point: '直接不测冷态阻值，接 5V/5A 大电源硬烧板卡找发热点',
          ref: '5V 输入（危险操作）',
          mode: '上电',
          instrument: '大电流电源（危险误操作）',
          reading: '操作被安全门禁拦截',
          evidence: '冷态已发现 0.3Ω 死短路时，严禁接不限流 5A 电源硬烧，否则瞬间炸毁芯片与铜皮破坏故障现场！',
          discriminating: false,
          hazardous: '冷态已测出 0.3Ω 死短路！严禁直接强加 5V/5A 电源硬通电烧板，请先断电核对空焊盘与拆下器件的引脚映射。',
        },
        {
          point: '吹下 1117 后测空板 3.3V-GND 阻值',
          ref: 'GND',
          mode: '断电',
          instrument: '万用表电阻档',
          reading: '> 15kΩ（排除贴错 0Ω 电容短路）',
          evidence: '确认短路路径经由 1117 封装焊盘形成。',
          discriminating: false,
        },
      ],
      causes: [
        '自建 SOT-223 封装将与 Pin2(VOUT) 内部直连的金属大 Tab 错编为 Pin1 连到了 GND 网络，焊上 1117 即直接把 3.3V 短路至地',
        '来料整盘 1117 全部内部击穿短路',
        '3.3V 退耦电容误贴 0Ω 电阻',
        '回流焊过温损坏全部芯片',
      ],
      correctCause: 0,
      fixes: [
        '修订原理图符号明确引出第 4 脚 TAB（连至 VOUT）并严格对齐 SOT-223 封装编号（1=GND, 2=VOUT, 3=VIN, 4=VOUT），同步核查所有带金属背板器件（TO-252/SOIC-EP/QFN）引脚映射规则；当前样板可先隔开 Tab 焊盘飞改验证',
        '换另一家供应商重新采购 1117 焊回同一块错版 PCB',
        '用剪刀直接剪断 1117 芯片所有散热 Tab 当量产方案（散热面积尽毁且极其危险！）',
        '调大前级 5V 限流电阻硬顶短路',
      ],
      correctFix: 0,
      retest: {
        condition: '修正符号-封装 4 脚映射改版投板后，首件按冷态短路门禁测阻，再满载 300mA 核验输出电压与散热 Tab 电位',
        question: '哪套“建库防呆 + 首件冷热测试”流程可永久杜绝 Pin-Map 事故？',
        options: [
          '入库阶段强制双人按 Datasheet 机械图逐脚核对“符号脚号 ↔ 封装焊盘号 ↔ 内部连通 Tab”；首件先断电冷态测 3.3V-GND >5kΩ 且 Tab 与 Pin2 同电位，再限流上电稳出 3.30V±1%',
          '只要网表导入没报红色语法错误就说明引脚映射绝对正确',
          '首件回来不用测阻直接不限流上电看烟雾在哪',
          '在原理图里隐藏第 4 脚不画出来让版图更简洁',
        ],
        correctIndex: 0,
        rationale: 'EDA 工具只检查编号字符串匹配，根本不知道真实硅片里 Tab 跟 Pin2 连着！凡带金属 Tab/EP 的器件必须在符号上显式画出并按手册机械图核对。',
      },
      formula: '物理连通关系：芯片内部 R(Pin2, Tab) ≈ 0.05Ω；错误封装 R(Tab, GND) = 0.1Ω → 焊上后 R(VOUT, GND) = 0.15~0.3Ω 形成全批必然死短路。',
      falsificationNote: '拆下的芯片本体 Pin1-Pin2 无短路证伪假货和烤坏；空板实测 Pin2 连 3V3 而 Tab 连 GND，铁证锁定 SOT-223 封装 Pin-Map 错位。',
    };
  })(),

  // F081
  (() => {
    const iCoupMa = 1.8e-12 * (24 / 8e-9) * 1000; // 1.8pF * 3V/ns = 5.4mA spike into 10k FB node!
    return {
      domain: 'pcb',
      title: 'Buck 满载时 SW 脉冲宽窄随机抖动（Jitter），加大输出电容纹波反而不减',
      modelFamily: '高阻 FB 节点对 SW 开关边沿寄生电容耦合模型 I_coup = C_m · (dV_sw/dt)',
      branchTag: '高阻反馈走线 FB 绕过电感正下方并与 SW 平行 18mm 注入 5.4mA 干扰尖峰',
      operatingPoint: '24V → 5V/3A Buck（V_FB=0.80V，R_top=52.3kΩ / R_bot=10kΩ 高阻节点），PCB 将分压电阻放在远离芯片处，长 FB 走线穿过非屏蔽电感下方并与 SW 铜皮平行 18mm（C_m≈1.8pF）',
      symptom: '示波器看 SW 波形不是整齐方波，而是每隔一拍就出现明显大小波/脉宽随机抖动（Sub-harmonic Jitter），输出叠加无规则低频毛刺；把输出电容加倍到 440µF 毫无作用。',
      hypotheses: [
        { text: '高阻 FB 走线贴近 SW 开关节点且穿越电感底部，SW 的 3V/ns 高 dV/dt 经 1.8pF 互容直接向 FB 脚灌入毫安级毛刺，导致误差放大器每拍误触发错乱占空比', plausible: true },
        { text: '输出电容容值不够大导致环路不稳定', plausible: true },
        { text: '功率电感饱和触发逐周期限流产生大小波', plausible: true },
        { text: '24V 输入电源的开关频率与本板拍频干扰', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '用短地弹簧紧贴 Buck IC 的 FB 引脚焊盘（切勿用长鳄鱼夹！），以 SW 上升沿为触发观察 V_FB 上的高频毛刺',
          ref: 'IC AGND 脚',
          mode: '上电',
          instrument: '示波器双通道（CH1=SW，CH2=FB 短地弹簧）',
          reading: `每当 SW 跳变瞬间（dV/dt≈3V/ns），本应平滑如直线的 0.80V V_FB 竟然爆出高达 ±380mV 的高频尖峰（推算互容注入脉冲 I_coup≈${fmt(iCoupMa, 1)}mA！），直接打乱 PWM 比较器翻转时刻`,
          evidence: 'FB 节点自身爆出 ±380mV 与 SW 严格锁相的耦合尖峰，精准锁定高阻敏感节点被 SW 电容/磁场污染。',
          discriminating: true,
        },
        {
          point: '割断原绕过电感底部的长 FB 走线，将分压电阻 R_top/R_bot 直接挪焊紧贴 IC FB 脚旁（<3mm），由干净的输出电容后端经屏蔽/远避 SW 路径拉低阻 VOUT 采样线回来，复测 SW 抖动',
          ref: 'IC AGND 脚',
          mode: '上电',
          instrument: '示波器',
          reading: '改短高阻 FB 走线并远离 SW 与电感底部后，V_FB 尖峰从 ±380mV 骤降至 < 15mV，SW 方波立刻恢复晶振般整齐稳定，大小波抖动彻底消失！',
          evidence: '未改任何电阻阻值和电容容量，仅缩短高阻 FB 并远离 SW/电感即瞬间治愈抖动，100% 证伪电感饱和与电容不足。',
          discriminating: true,
        },
        {
          point: '将输入改用纯线性直流电池 24V 供电复测抖动',
          ref: 'SW 节点',
          mode: '上电',
          instrument: '示波器',
          reading: '纯直流电池供电下抖动丝毫不减',
          evidence: '彻底证伪前级开关电源拍频干扰。',
          discriminating: false,
        },
        {
          point: '轻载 0.5A 测电感电流斜坡是否饱和',
          ref: '电流探头',
          mode: '上电',
          instrument: '示波器',
          reading: '电感电流远低于饱和电流，但脉宽仍呈随机抖动',
          evidence: '排除电感磁饱和分支。',
          discriminating: false,
        },
      ],
      causes: [
        '高阻抗 FB 走线过长并紧贴 SW 开关铜皮与电感正下方，SW 高 dV/dt 经 ~1.8pF 寄生互容向 FB 注入 ±380mV 开关尖峰扰乱 PWM 比较器造成脉冲抖动',
        '输出电容容量不足造成次谐波不稳定',
        '功率电感进入磁饱和',
        '前级 24V 电源与本板发生拍频干扰',
      ],
      correctCause: 0,
      fixes: [
        'PCB 布局严格将 FB 分压电阻紧贴 IC FB/AGND 引脚（高阻 FB 走线 < 3mm），严禁走电感正下方和贴近 SW/BST，把较长采样段放在低阻 VOUT 输出电容后端并用地铜包裹隔离',
        '直接在 FB 引脚对地焊一颗 100nF 大电容滤掉尖峰（会严重破坏环路相位裕度引发剧烈低频振荡！）',
        '把 FB 分压电阻增大 10 倍到 523kΩ/100kΩ（阻抗越高电容耦合尖峰越大，越振越凶！）',
        '继续无限加大输出电容企图淹没抖动',
      ],
      correctFix: 0,
      retest: {
        condition: '改版缩短高阻 FB 节点（<3mm）并远避 SW 与电感底部后，在全载 0.1A~3.0A 下测 SW 周期抖动（Jitter）与 V_FB 尖峰',
        question: '为什么高阻分压电阻必须紧贴 IC 而不是紧贴输出端子，且合格判据是什么？',
        options: [
          '输出电容后端是毫欧级低阻节点抗耦合能力极强，适合走长回传线；而分压中点 FB 是数 kΩ~数十 kΩ 高阻敏感节点，必须 <3mm 紧贴 IC！复测须 V_FB 尖峰 < 20mVpp 且 SW 全载周期抖动 < 1% 无大小波',
          '分压电阻放输出端子旁边走 30mm 长 FB 线回到 IC 效果一样',
          '只要在 FB 脚对地加 100nF 电容滤平尖峰就行，不用管环路稳定',
          '只要万用表直流档测得 V_FB=0.800V 就说明没有开关耦合',
        ],
        correctIndex: 0,
        rationale: '开关电源 PCB 布局第二铁律：宁拉低阻 VOUT 远端采样线，绝不拉高阻 FB 长天线，且电感正下方（尤其半屏蔽电感）严禁穿行敏感模拟线。',
      },
      formula: `电容耦合瞬态电流 I_coup = C_m × (dV_sw/dt) = 1.8pF × (24V / 8ns) = ${fmt(iCoupMa, 1)}mA，耦合进 8.4kΩ 等效高阻 FB 节点叠加探头与片内电容仍激发出 ±380mV 致命假误差电压。`,
      falsificationNote: '电池供电仍抖证伪拍频；轻载不饱和证伪磁饱和；短地弹簧实测 FB 脚 ±380mV 锁相尖峰，改短 FB 远离 SW 后 SW 瞬间稳如晶振。',
    };
  })(),

  // F082
  (() => {
    return {
      domain: 'pcb',
      title: '220VAC 隔离电源在潮湿车间运行一周后光耦下方出现碳化拉弧漏电',
      modelFamily: '加强绝缘的爬电距离与电气间隙审查（教学项目假设）',
      branchTag: '原副边光耦与桥接处爬电净距仅 1.8mm 且未开隔离槽，低于本题 6.4mm 设计约束',
      operatingPoint: '220VAC 离线式开关电源（峰值 311V/工作电压 ~400Vpk，本题图纸约定沿面距离至少 6.4mm，潮湿凝露时应复核环境假设）',
      symptom: '干燥实验室常温耐压摸底侥幸撑过几分钟；发往潮湿多粉尘工业车间运行 1 周后，原副边光耦下方 PCB 表面出现发黑树枝状碳化痕，引发漏电保护器跳闸甚至打火烧穿。',
      safetyNote: '仅阅读虚构实验室记录。禁止自行接触市电板、复现闪络或做耐压试验，损坏样板须停用隔离并交由专业人员处理。',
      hypotheses: [
        { text: '原副边间爬电距离仅 1.8mm 远低于 本题图纸要求的 >=6.4mm，潮湿凝露与粉尘覆盖 FR4 表面后沿面漏电发热碳化，最终形成导电碳桥击穿拉弧', plausible: true },
        { text: '光耦芯片内部 LED 驱动电流过大烧穿外壳', plausible: true },
        { text: '次级 24V 输出过载把次级铜皮烤黑了', plausible: true },
        { text: '只要板子刷了普通绿色阻焊油墨，1.8mm 净距就能永久当成 8mm 安规距离用', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '对照失效分析照片与 PCB 文件，标注碳化起点和沿面最短路径',
          ref: '原边焊盘 ↔ 副边焊盘',
          mode: '断电',
          instrument: '显微镜 + 游标卡尺 + Gerber 间距审查',
          reading: '碳化树枝痕清晰横跨光耦下方及 Y 电容焊盘间 FR4 表面（光耦本体顶部完好，排除过流烧壳），实测两裸露焊盘铜皮沿面净距仅 1.8mm 且无镂空隔离槽（本题图纸要求 ≥ 6.4mm）',
          evidence: '直观确认故障沿 FR4 潮湿表面击穿而非器件本体过流；普通阻焊绿油在安规标准中不能替代实体爬电距离。',
          discriminating: true,
        },
        {
          point: '读取同批样品的实验室湿热与绝缘试验记录，对比放电位置',
          ref: '原边短接 ↔ 副边短接',
          mode: '断电',
          instrument: '实验室报告（模拟）',
          reading: '干燥态勉强撑到 1.8kV，湿热 48h 后仅升压至 1.1kV 即在 1.8mm 窄缝处发生沿面拉弧击穿保护跳闸！（未达到本题实验室报告给出的目标）',
          evidence: '复现湿热污染环境下 1.8mm 沿面爬电彻底崩溃，彻底证伪次级 24V 过载分支。',
          discriminating: true,
        },
        {
          point: '在干燥空调房仅用普通万用表电阻档测未受损新板的原副边电阻',
          ref: '原边 ↔ 副边',
          mode: '断电',
          instrument: '普通万用表（仅 3V 测试电压）',
          reading: '显示 OL（> 20MΩ），完全掩盖了 3000VAC 湿热安规致命缺陷！',
          evidence: '3V 万用表根本查不出 3000VAC 安规爬电不足，极易造成带致命触电隐患的产品流入现场。',
          discriminating: false,
        },
        {
          point: '未确认 310V 高压大电容放电完毕，直接用手拿金属游标卡尺量原边焊盘间距',
          ref: '原边整流母线（致命高压风险！）',
          mode: '上电',
          instrument: '金属卡尺带电/残压测量（危险误操作）',
          reading: '操作被安全门禁拦截',
          evidence: '离线电源断电后高压母线大电容仍可残留 310V 致命高压，操作前必须用万用表确认 <30V 并经泄放电阻彻底放空！',
          discriminating: false,
          hazardous: '严重触电与拉弧短路风险！离线 220VAC 电源操作前必须断电、测确认高压大电容放电至 <30V，且严禁用金属卡尺触碰带电高压区。',
        },
      ],
      causes: [
        '原副边光耦及桥接处爬电距离仅 1.8mm 且未开隔离槽，远低于 本题图纸 ≥6.4mm 要求，潮湿粉尘下发生沿面漏电碳化打火',
        '光耦 LED 过流烧穿芯片外壳',
        '次级 24V 输出过载烤黑主板',
        '普通绿油阻焊工艺涂得太薄',
      ],
      correctCause: 0,
      fixes: [
        '重新确认环境条件与适用产品标准，分别核算爬电距离和电气间隙。全层复核铜皮、桥接器件、槽和公差，改版后由合格实验室验证',
        '保持 1.8mm 间距不动，只在缝隙上多刷两层普通绿油阻焊',
        '在 1.8mm 缝隙中间加铺一条悬空孤立金属铜条企图“挡电弧”（孤立导体会直接把有效电气间隙砍半，灾难级反效果！）',
        '只要干燥实验室能开机就取消湿热安规耐压测试',
      ],
      correctFix: 0,
      retest: {
        condition: '核对改版图纸与合格实验室的模拟验证记录。数值仅为本题假设，不能作为其他产品的测试条件',
        question: '为什么安规隔离带内严禁放置“悬空孤立金属铜皮”，且合格判据是什么？',
        options: [
          '浮铜可能缩短有效绝缘路径。按适用要求逐项确认改版的最短空气路径、沿面路径及桥接器件，检查湿热后的绝缘、耐压及漏电报告均满足项目规范',
          '干燥室温下用 3V 万用表测原副边显示 OL 开路即可出货',
          '只要施加 500VAC 撑过 1 秒没冒烟就达到 220VAC 加强绝缘标准',
          '在隔离带里铺一层接地的铜皮屏蔽原边与副边最安全',
        ],
        correctIndex: 0,
        rationale: '沿面与空气路径分别核算。开槽是否可计入要按适用标准和槽尺寸判断，不能靠某一项耐压结果代替。',
      },
      formula: '本题沿面差额 = 6.4 − 1.8 = 4.6 mm。6.4 mm 是题设图纸值。真实设计按产品标准、工作与冲击电压、绝缘等级、污染等级、材料组和海拔等分别核算。',
      falsificationNote: '光耦顶部完好不能单独排除内部损伤。潮态 1.1kV 在 1.8mm 处沿面拉弧击穿 + 实测裸铜净距仅 1.8mm，支持沿面失效假设，应同时追查污染和凝露条件。',
    };
  })(),

  // F083
  (() => {
    const kCoupling = 1 / (1 + Math.pow(0.15 / 0.2, 2)); // D=0.15mm, H=0.2mm -> ~0.64 factor!
    return {
      domain: 'pcb',
      title: '工业板卡 24V 继电器每次通断，无电气相连的 MCU 外部中断即误触发',
      modelFamily: '平行微带线近端串扰耦合模型 V_xtalk ∝ 1 / (1 + (D/H)²)',
      branchTag: '高阻 100kΩ 中断线与高 dV/dt 24V 强干扰线违背 3W 间距平行 95mm',
      operatingPoint: '工业控制主板，包含 24V 继电器驱动走线与 3.3V 100kΩ 上拉的 MCU_INT 外部紧急中断输入线',
      symptom: '板卡平时静态完美，但只要驱动继电器通断，与之毫无电气连接的 MCU 外部中断脚 INT 每次都误触发进入紧急停机中断！',
      hypotheses: [
        { text: '24V 高摆幅快沿干扰线与 100kΩ 高阻 INT 线以仅 0.15mm 间距平行 95mm，严重违反 3W 间距法则，容性/感性串扰直接向 INT 耦合出 2.1V 毛刺穿破逻辑门限', plausible: true },
        { text: '继电器动作把 3.3V 主电源拉跌了 2V 导致 MCU 复位误判', plausible: true },
        { text: 'MCU 软件中断标志位清除顺序写错', plausible: true },
        { text: '24V 直流稳态磁场把 95mm 外的 INT 引脚永远吸成了低电平', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '继电器切换瞬间，示波器三通道同屏抓取 24V 驱动线、MCU_INT 脚与 3.3V 供电轨（短地弹簧，100ns/div）',
          ref: 'MCU GND',
          mode: '上电',
          instrument: '示波器三通道单次触发',
          reading: '3.3V 轨纹波 < 20mV（排除电源跌落！）；就在 24V 线沿陡峭跳变的 20ns 窗口内，本应稳在 3.30V 的 MCU_INT 同步爆出 -2.15V 向下尖峰毛刺（瞬间跌到 1.15V 穿破 CMOS 低电平门槛触发硬件中断！）',
          evidence: '与 24V 切换沿纳秒级锁相且 3.3V 电源纹波仅 20mV，一锤定音锁定平行走线近端/容性串扰。',
          discriminating: true,
        },
        {
          point: '将 MCU_INT 上拉电阻从 100kΩ 改为 2.2kΩ 强上拉 + 紧靠引脚加 1nF 滤波，或将原平行 95mm INT 线挑开改用远离 24V 线的独立飞线复测毛刺',
          ref: 'MCU GND',
          mode: '上电',
          instrument: '示波器单次触发',
          reading: '挑开平行段远离 24V 线后毛刺从 -2.15V 骤降至 < 0.08V；或在原板上降阻强上拉至 2.2kΩ+1nF 后毛刺骤降至 -0.18V，继电器切换 500 次 0 误中断！',
          evidence: '拉开物理耦合距离即刻消灭 2.15V 毛刺，彻底证伪软件清标志位错误。',
          discriminating: true,
        },
        {
          point: '断开继电器线缆负载仅用空载光驱 24V 线跳变测试',
          ref: 'MCU_INT',
          mode: '上电',
          instrument: '示波器',
          reading: '即使零负载电流（纯 24V dV/dt 电压跳变），INT 脚依然爆出 -1.8V 容性串扰毛刺！',
          evidence: '零电流仍复现强毛刺，证实高阻 100kΩ 节点对容性电场耦合（C_m·dV/dt）极度敏感！',
          discriminating: false,
        },
        {
          point: '查 PCB 版图量测两线平行段长度与中心距',
          ref: 'PCB 版图',
          mode: '断电',
          instrument: 'Allegro 间距量测',
          reading: '平行长度 95mm、线边净距仅 0.15mm（小于 1W，且无参考地屏蔽隔离）',
          evidence: '直接定位高危长距离紧耦合布线违规。',
          discriminating: false,
        },
      ],
      causes: [
        '高阻 100kΩ 上拉的 MCU_INT 走线与 24V 继电器快沿线紧贴平行 95mm（间距仅 0.15mm），高 dV/dt 容性/感性串扰耦合出 -2.15V 窄毛刺击穿逻辑低门槛误触发中断',
        '继电器动作拉垮 3.3V 主电源',
        '软件中断标志清除逻辑错误',
        '24V 直流稳态静电场把 INT 永久拉低',
      ],
      correctCause: 0,
      fixes: [
        '改版 PCB 彻底拆开强干扰功率线与敏感中断线（遵守 >=3W~5W 间距或异层正交走线、中间加打满地孔的隔离地线护卫），同时在敏感按键/中断口降低上拉阻值（如 4.7kΩ）并就近加 RC 硬件滤波（如 1kΩ+1nF）配软件消抖',
        '把 100kΩ 上拉改成 1MΩ 进一步省电（高阻端容性耦合会恶化近 10 倍！）',
        '只把两条平行线宽度各加宽一倍但保持 0.15mm 净距不变',
        '直接关闭外部中断改为每秒轮询一次回避问题而不除物理毛刺',
      ],
      correctFix: 0,
      retest: {
        condition: '改版分离布线（间距 > 3mm 且隔地护卫）+ 4.7kΩ 上拉 + 硬件 RC 滤波后，在继电器高频满载感性通断 1000 次下测 INT 引脚残余毛刺与误触发次数',
        question: '哪组波形与统计结果证明串扰隐患根除？',
        options: [
          '继电器满载感性通断瞬间（24V 跳变最快边沿），示波器无限余辉实测 MCU_INT 毛刺峰峰值 < 150mV（距翻转门槛留 > 1.5V 噪声容限），1000 次切换 0 次误触发，且合法中断响应时间满足指标',
          '只要把 INT 脚焊上一颗 100µF 电解电容让它根本进不了中断即可',
          '只需在继电器不带负载时测 10 次不误触发即可',
          '只要软件里把所有 <10ms 中断都忽略，硬件脚继续承受 2.5V 超标尖峰也无妨',
        ],
        correctIndex: 0,
        rationale: '硬件布线降耦合（源头治本）+ 适度阻抗与 RC 滤波（门限兜底）双管齐下，必须用无限余辉示波器确认最坏感性负载通断下的物理噪声容限。',
      },
      formula: `串扰衰减因子 1/(1+(D/H)²)：D=0.15mm、H=0.20mm 时高达 ${fmt(kCoupling, 2)}，95mm 平行互容 ~6pF 对 100kΩ 高阻端极易耦合出 -2.15V 尖刺；间距扩至 D=3mm（15H）后因子暴跌至 0.0044（衰减 145 倍！）。`,
      falsificationNote: '3.3V 稳态干净证伪电源塌陷；零负载电流仅 24V 跳变仍现 -1.8V 尖峰凸显高阻端容性串扰；挑线远离瞬间压至 80mV，锁定违规长平行走线。',
    };
  })(),

  // F084
  (() => {
    const rViaOne = 0.08; // Wait: single 0.3mm via barrel + thermal relief spokes + bottlenecks -> ~80mOhm total local drop -> 4A * 0.08 = 0.32V drop (4.68V) and 1.28W heating!
    const vDrop = 4.0 * rViaOne;
    return {
      domain: 'pcb',
      title: '5V/4A 电源芯片出口稳 5.00V，3cm 外下游满载却跌至 4.68V 且板面出现烫点',
      modelFamily: '多层板过孔载流热阻与花焊盘瓶颈压降模型 ΔV = I · R_via / N_via',
      branchTag: '4A 功率跨层仅用单颗 0.3mm 过孔叠加细十字花连接致过热与 320mV 压降',
      operatingPoint: '4 层板 5.0V/4A 电源干线，顶层电源芯片经换层过孔切入内层整张电源铜平面供电给 3cm 外负载',
      symptom: '电源芯片出口实测精准 5.00V，但下游距芯片仅 3cm 远的 5V 负载端带 4A 满载时却跌到 4.68V 触发低压报警，过孔周围焊盘烫手高达 106°C。',
      hypotheses: [
        { text: '单颗 0.3mm 过孔常规安全载流仅 ~0.8A~1.2A，且连接内层用了细十字花焊盘（Thermal Relief），承载 4A 电流产生 320mV 局部压降与 1.28W 集中发热点', plausible: true },
        { text: '5V 电源芯片输出电流能力只有 2A，拉到 4A 已经掉压', plausible: true },
        { text: '下游 4A 负载端退耦电容发生微短路漏电', plausible: true },
        { text: '内层整张电源铜平面本身电阻高达 80mΩ', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '4A 满载下，分别测“电源芯片输出电容端”、“该单颗换层过孔入口顶层”与“下游 5V 负载入口”对共同 GND 的电压，及直接跨测过孔上下两端压降',
          ref: 'PGND / 跨过孔两端',
          mode: '上电',
          instrument: '四位半万用表直流/毫伏档',
          reading: `芯片输出电容端 5.00V、过孔顶层入口 4.98V（排除芯片掉压！），但穿出该单颗过孔进入内层后骤跌至 4.69V（仅这 1 颗过孔+花焊盘就吃掉 ${fmt(vDrop * 1000, 0)}mV 压降！）`,
          evidence: '一表精准定位 320mV 电压悬崖就发生在唯一换层过孔处，彻底证伪电源芯片掉压与整张铜皮电阻大。',
          discriminating: true,
        },
        {
          point: '红外热像仪照该过孔并手工在顶层加粗铜丝跨接绕过单过孔复测下游电压',
          ref: '单过孔处',
          mode: '上电',
          instrument: '热像仪 + 跨接铜线实验',
          reading: '该单过孔呈现 106°C 刺眼亮点（1.28W 焦耳热烤孔壁铜镀层！）；跨接短粗铜丝分流后，下游电压立刻回升至 4.96V 且亮点瞬间降至 34°C',
          evidence: '分流绕行立刻恢复 4.96V 与常温，100% 证实单过孔载流严重超标。',
          discriminating: true,
        },
        {
          point: '空载下测芯片端与下游负载端电压',
          ref: 'PGND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: '两端均为 5.00V',
          evidence: '空载零电流看不出 80mΩ 过孔压降，必须带满载压测！',
          discriminating: false,
        },
        {
          point: '查 PCB 版图换层区过孔个数与内层连接方式（Direct Connect vs Thermal Relief）',
          ref: 'PCB 视图',
          mode: '断电',
          instrument: 'EDA 版图核对',
          reading: '4A 大电流通道仅打 1 颗 0.3mm 孔且内层默认为 4 条 0.15mm 细十字花连接（细颈总截面积极小！）',
          evidence: '直观揪出版图规则违例：功率换层过孔绝不可只打 1 颗，且非焊接直连过孔（Via）严禁套用细十字花连接！',
          discriminating: false,
        },
      ],
      causes: [
        '4A 功率跨层仅布置了 1 颗 0.3mm 过孔且内层使用细十字花连接，严重超单孔载流极限（~1A），引发 320mV 跌落与 106°C 过热孔壁疲劳风险',
        '5V 电源芯片满载带载能力不足',
        '下游负载电容漏电短路',
        '内层整张铜平面铜厚太薄',
      ],
      correctCause: 0,
      fixes: [
        '改版按每安培至少 2 颗 0.3mm 过孔留足余量（4A 至少打 8~10 颗过孔阵列），并将所有非焊接过孔（Via）与电源/地内层平面规则强制设为全连接（Direct Connect），严禁细十字花焊盘',
        '把电源芯片输出调高到 5.35V 补偿单过孔 320mV 压降（空载会过压且单过孔继续 106°C 烤断孔壁镀铜！）',
        '把单颗过孔孔径增大 0.05mm 到 0.35mm 仍只打 1 颗',
        '在下游并联一颗大电解电容提高稳态直流电压',
      ],
      correctFix: 0,
      retest: {
        condition: '改版为 10 颗 0.3mm 全连接（Direct Connect）过孔阵列后，在 5A（125% 边界）满载连续运行 30 分钟测换层压降与热像温升',
        question: '为什么既要多打过孔阵又要取消过孔的“十字花连接”，复测标准是什么？',
        options: [
          '十字花连接仅用于防手焊散热难的元器件焊盘，普通换层过孔用全连接可大幅降阻降热；复测须 5A 连续 30 分钟跨层压降 < 25mV 且过孔阵温升 < 10°C 无局部热点',
          '只要把芯片电压调到 5.3V 让下游满载刚好 5.0V 即可',
          '只要空载通断档测导通电阻很小、5V 到位即可出货',
          '打 2 颗过孔只要温升低于 85°C 就算留足余量',
        ],
        correctIndex: 0,
        rationale: '过孔镀铜壁厚仅 ~20µm 且冷热循环下薄弱孔壁最易因高温疲劳断裂，大电流换层必须多过孔阵列 + 全连接并经热像仪实测低热点。',
      },
      formula: `单颗 0.3mm 孔+细花连接等效 R≈80mΩ → 4A 压降 ΔV = 4×0.08 = ${fmt(vDrop, 2)}V（下游跌至 4.68V）、局部功耗 P = 4²×0.08 = 1.28W；改 10 颗全连接过孔阵后 R_eq < 3mΩ，压降 < 12mV、功耗 < 0.05W。`,
      falsificationNote: '芯片出口 5.00V 证伪电源带不动；毫伏表精准定位 320mV 跌落就在单颗换层过孔处，叠加热像仪 106°C 白斑与铜丝分流秒恢复，锁定单过孔瓶颈。',
    };
  })(),

  // F085
  (() => {
    return {
      domain: 'pcb',
      title: '样机 SMT 回流后 10 块板全部一上电就撞 1.2A 限流，无桥连无错料',
      modelFamily: 'DFM 丝印防呆 Pin1 方向标识与芯片二极管结特征验向模型',
      branchTag: 'PCB 封装缺失丝印 Pin1 圆点与装配图极性标识致 QFN 贴片旋转 90°',
      operatingPoint: '全新首批 10 块 SMT 样板，搭载对称正方形 QFN-32 专用芯片，AOI 焊锡外观检查全部通过',
      symptom: '10 块新回流焊样板 AOI 外观检查无任何连锡虚焊、BOM 物料正确，但抽测前 3 块冷态测 3.3V 对地正反阻值异常偏低，限流上电立刻撞 1.2A 限流发烫！',
      hypotheses: [
        { text: '正方形 QFN-32 封装丝印漏画外置 Pin1 极性防呆点且坐标角度差 90°，SMT 整批旋转 90° 贴装导致 VDD/GND 与普通 IO 全部错位，内部 ESD 二极管正向导通短路', plausible: true },
        { text: '10 块板子的 3.3V Buck 电源输出全飙升到了 12V 烧毁了芯片', plausible: true },
        { text: '10 块板子全都有多层内层电源/地微短路的制板厂缺陷', plausible: true },
        { text: 'QFN 四条边对称，贴片机转 90° 只要引脚数量一样芯片会自动适配', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '在显微镜下对照 Datasheet 封装顶视图与 PCB 原理图/光绘层，逐一核查 QFN-32 激光丝印 Pin1 圆点相对主板 Pin1 焊盘（如接 3.3V 去耦电容侧）的实际方位！',
          ref: 'QFN 芯片顶部丝印 vs PCB 焊盘',
          mode: '断电',
          instrument: '体视显微镜 + PCB 装配图（Assembly Layer）',
          reading: '板上根本没有丝印 Pin1 指示点；核查电容所接焊盘位置确认 PCB Pin1 在左上角，但 10 块板芯片顶部的激光圆点全朝向右上角——整批旋转顺时针 90° 错贴！',
          evidence: '一镜破案：整批 10 块板无一例外顺时针转了 90°，完美解释为何 100% 批量复现且无连锡错料。',
          discriminating: true,
        },
        {
          point: '断电测量一块“未贴片的空白 PCB”3.3V 对 GND 阻值，并在一块坏板上拆下 QFN 复测 3.3V Buck 空载输出',
          ref: '3.3V / GND',
          mode: '断电',
          instrument: '万用表电阻档 + 限流上电',
          reading: '空白 PCB 绝缘 > 20MΩ（排除板厂内层短路！）；吹掉 QFN 后 3.3V Buck 空载稳出精准 3.30V（排除电源飙压烧片！）',
          evidence: '彻底证伪板厂短路与电源过压，双证据闭环锁死 QFN 贴反 90°。',
          discriminating: true,
        },
        {
          point: '直接用 3.3V/3A 不限流电源把剩下的 7 块板依次通电试试有没有侥幸能用的',
          ref: '剩余 7 块板（危险浪费操作）',
          mode: '上电',
          instrument: '电源盲试（危险误操作）',
          reading: '操作被安全门禁拦截',
          evidence: '发现批量一致短路时必须立刻停机止损！已通电过流的 3 颗芯片已受损，但未通电的其余 7 块板及时返修转正贴装即可 100% 救活！',
          discriminating: false,
          hazardous: '批量首件发现短路故障时严禁继续盲目给其余样板通电！未通电样板可通过热风返修转正方向无损救活。',
        },
        {
          point: '检查 SMT 贴片机物料卷盘料号标签',
          ref: 'BOM 料盘',
          mode: '断电',
          instrument: '料号核对',
          reading: '料号完全正确无错料',
          evidence: '排除贴错芯片型号。',
          discriminating: false,
        },
      ],
      causes: [
        'PCB 封装缺失外置丝印 Pin1 防呆标志且缺首件极性核对，SMT 贴片将对称正方形 QFN-32 整批旋转 90° 贴装导致电源引脚错位短路',
        '3.3V 电源飙压至 12V 批量烧毁芯片',
        'PCB 制板厂内层电源与地短路',
        '采购错料贴了不同型号 IC',
      ],
      correctCause: 0,
      fixes: [
        '立即对未通电 7 块板热风返修转正（通电过的 3 块更换全新芯片）；同步整改 EDA 封装与 DFM 规范：所有极性器件必须添加“贴装后仍清晰可见于封装本体外的丝印 Pin1 圆点/缺口”、统一标准 0° 建库朝向、输出清晰装配图并执行 SMT 首件显微镜极性全检',
        '将丝印 Pin1 圆点画在 QFN 芯片正底下的焊盘里（贴上芯片就完全被盖住看不见！）',
        '以后每次投板只做 1 块板就不怕批量错贴',
        '靠 AOI 检查焊锡光亮度就行不用人工核对极性',
      ],
      correctFix: 0,
      retest: {
        condition: '修正丝印外置 Pin1 标识并对返修板（新芯片按正确 0° 贴装）执行冷态二极管档测阻 + 限流 100mA 上电复测',
        question: '哪套 DFM 与首件上电门禁流程最能防止旋转错贴烧片？',
        options: [
          '封装丝印 Pin1 圆点位于本体外清晰可见 + 首件显微镜 100% 核对芯片激光点与丝印点重合 + 通电前必测冷态各电源轨对地阻值/二极管压降 + 首次上电必限流验证静态电流正常',
          '只要 SMT 厂说坐标文件自动导入成功就可以直接全批通电',
          '只需在原理图上把 1 脚标出来，PCB 丝印不用画 1 脚',
          '已过流发烫的芯片转正 90° 焊回去继续当良品交付客户',
        ],
        correctIndex: 0,
        rationale: '已承受过反向大电流热冲击的受损芯片绝对不可转正继续交付（潜伏早期失效），未通电样板返修后须按“丝印核向→冷态阻值→限流上电”三道铁门验收。',
      },
      formula: '冷态极性验向：正常 IC 的 VDD-GND 在万用表二极管档呈单向体/ESD 结特征（红接 GND、黑接 VDD 约 0.45~0.65V；反测 > 1.2V/高阻）；旋转 90° 错贴后正反均现异常低阻/多二极管并联压降。',
      falsificationNote: '空板 >20MΩ 证伪板厂短路；拆片后 3.30V 正常证伪电源过压；显微镜直查芯片激光点全偏 90° 叠加缺失丝印 Pin1 标识，铁证锁定 DFM 极性错贴。',
    };
  })(),
];

// ============================================================================
// 8. EMC (10 题: F086 - F095)
// ============================================================================

const EMC_CASES: RawCase[] = [
  // F086
  (() => {
    const vArc = 15;
    return {
      domain: 'emc',
      title: '24V 直流供电口直并 90V 气体放电管（GDT），打完 1 次浪涌后保险丝熔断、GDT 持续发红短路',
      modelFamily: '气体放电管（GDT）弧光维持电压直流续流模型 V_arc(15V) < V_dc(24V)',
      branchTag: 'GDT 直接跨接直流电源缺少串联压敏电阻 MOV 截断直流续流',
      operatingPoint: '24V 工业直流供电口（限流 5A），入口直接并联一颗 90V GDT 到地做防雷浪涌保护（GDT 击穿后弧光维持电压 V_arc≈15V，未串 MOV）',
      symptom: '平时不上浪涌一切正常；EMC 实验室仅打了第 1 枪 1kV 浪涌脉冲后，浪涌早已结束但 24V 电源依然被拉死短路，GDT 瓷体发红炙热直至 5A 保险丝彻底熔断！',
      hypotheses: [
        { text: 'GDT 属开关型弧光器件，被 1kV 浪涌点弧击穿后其导通弧光电压跌至仅 ~15V（低于 24V 直流电源！），24V 直流电源持续维持电弧形成“直流续流短路”直至烧断保险', plausible: true },
        { text: 'GDT 击穿电压 90V 选得太低，24V 直流常态就击穿了它', plausible: true },
        { text: '1kV 浪涌电流把 GDT 永久炸熔成了金属死短路', plausible: true },
        { text: '24V 电源极性接反引爆了 GDT', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '待保险丝熔断、彻底切断 24V 电源冷却后，拆下该 GDT 用万用表电阻档与绝缘表测它是否已永久短路',
          ref: 'GDT 两端',
          mode: '断电',
          instrument: '万用表电阻档 + 兆欧表',
          reading: '断电熄弧后，该 GDT 阻值竟完全恢复至 > 1000MΩ 开路完好无损！（绝非永久炸穿成金属短路！）',
          evidence: '断电熄弧后 GDT 完好如初，彻底证伪“1kV 永久炸穿”，铁证说明是 24V 直流电源在浪涌结束后自己把电弧“喂”着不肯熄灭（直流续流 Follow-on Current）！',
          discriminating: true,
        },
        {
          point: '在 24V 限流 1A 直流源保护下，用串联压敏电阻（如 39V/47V MOV）+ 90V GDT 复合支路重新打 1kV 浪涌并抓入口电压与电流波形',
          ref: 'PGND / 电流探头',
          mode: '上电',
          instrument: '浪涌发生器 + 高压差分示波器',
          reading: `单 GDT 时浪涌后电压被拉死在 V_arc≈${fmt(vArc, 0)}V 且持续拉满电流不熄弧；串联 47V MOV 后（V_mov + V_arc > 24V），浪涌微秒级泄放结束瞬间电流即刻跌至 < 1mA 干脆熄弧，24V 供电无缝恢复！`,
          evidence: '通过串联 MOV 将复合截断电压抬升至远高于 24V，彻底终止直流续流现象。',
          discriminating: true,
        },
        {
          point: '打浪涌前测 24V 正常态下 GDT 漏电流',
          ref: 'GDT 支路',
          mode: '上电',
          instrument: '微安表',
          reading: '< 0.01µA（常态 24V 远低于 90V 点火电压）',
          evidence: '排除“24V 常态就击穿 90V GDT”。',
          discriminating: false,
        },
        {
          point: '仅把 GDT 换高成 230V 型号继续单独直接跨接在 24V 直流两端打 1kV 浪涌',
          ref: '24V 入口',
          mode: '上电',
          instrument: '浪涌发生器',
          reading: '1kV 依然能点弧击穿 230V GDT，而点弧后弧光电压依然只有 ~15V < 24V，照样直流续流烧断保险！',
          evidence: '揭示关键物理本质：不管 GDT 点火电压是 90V 还是 600V，击穿后的弧光维持电压都只有 10~20V，直流电源口绝不能单独直并 GDT！',
          discriminating: false,
        },
      ],
      causes: [
        '在 24V 直流电源口单独并联开关型 GDT，浪涌点弧后弧光维持电压（~15V）低于 24V 直流供电电压，引发持续直流续流短路直至烧断保险丝',
        '90V GDT 静态耐压不够在 24V 常态击穿',
        '1kV 浪涌把 GDT 永久炸熔死短路',
        '保险丝额定电流选小了',
      ],
      correctCause: 0,
      fixes: [
        '在 24V 直流电源口严禁单并 GDT：改为大功率 TVS 钳位方案（如 SMBJ28A/SMDJ28A，或前级 GDT 必须串联压敏电阻 MOV 使 V_mov + V_arc > 1.3×V_dc_max 实现瞬间自动熄弧），并配合保险丝与退耦电感分级防护',
        '把 90V GDT 换成 470V GDT 继续单独并联在 24V 两端',
        '把 5A 保险丝换成 20A 保险丝扛住续流',
        '拆掉所有浪涌器件靠主板电解电容硬扛 1kV',
      ],
      correctFix: 0,
      retest: {
        condition: '改用 GDT+MOV 串联复合（或足功率 TVS 分级防护）后，在最高工作电压 28V 满载带电状态下施加正负各 5 次 ±1kV/±2kV 浪涌（间隔 1 分钟）',
        question: '为什么必须在最高直流电压 28V 带电状态下连打正负浪涌验收，合格判据是什么？',
        options: [
          '最高工作电压 28V 是最容易触发直流续流不熄弧的边界；连打正负各 5 次浪涌后，每次残压安全、浪涌结束微秒内自动熄弧无续流、保险丝完好且整机功能自动恢复或不断电',
          '只需在断电不接 24V 电源的空板上打一次 1kV 浪涌测 GDT 不炸即可',
          '打完 1 枪烧断 1 次保险丝换新保险丝就能算过 B 级判据',
          '常温只测常态 24V 不漏电就算通过防雷验证',
        ],
        correctIndex: 0,
        rationale: '断电空板打浪涌永远抓不出直流续流！必须在最高带电工作电压下打完浪涌验证自动熄弧且无后继短路电流。',
      },
      formula: `GDT 熄弧必要条件：串联复合后维持电压 V_hold = V_mov + V_arc > V_dc_max(28V)；单并 GDT 时 V_arc ≈ ${fmt(vArc, 0)}V < 24V → I_follow 仅受电源内阻限制直烧保险丝。`,
      falsificationNote: '断电熄弧后 GDT 恢复 >1000MΩ 证伪永久炸穿；改高至 230V 照样续流凸显弧光电压物理定律；串联 MOV 后微秒内自动熄弧，锁定直流续流失效。',
    };
  })(),

  // F087
  (() => {
    const vStub = 35e-9 * (10 / 1e-9); // 35nH * 10A/ns = 350V!
    const vClampTotal = 12 + vStub;
    return {
      domain: 'emc',
      title: '端口 ±8kV ESD 放电击穿 USB PHY 芯片，板内 TVS 却毫发无损',
      modelFamily: 'ESD 纳秒前沿支线寄生电感压升模型 V_ic = V_tvs + L_stub · (di/dt)',
      branchTag: 'TVS 放在接口后 35mm 分支末端，35nH 引线电感打出 350V 瞬态尖峰先击穿 PHY',
      operatingPoint: 'USB 接口静电防护（IEC 61000-4-2 ±8kV，上升沿 <1ns，di/dt ≈ 10A/ns），TVS 钳位 12V，但 PCB 把 TVS 放在 USB 座子后方 35mm 细分支末端且接地过孔远置（L_stub≈35nH）',
      symptom: '做 ±8kV 空气/接触 ESD 放电测试，仅打第 2 枪 USB PHY 就彻底死机短路烧毁，而焊在板上的 ESD TVS 阵列完好无损。',
      hypotheses: [
        { text: 'ESD 脉冲前沿不到 1ns（di/dt ~10A/ns），TVS 距离接口 35mm 且带细长支线和远地孔（L_stub≈35nH），在 TVS 支路上打出高达 350V 的 L·di/dt 感性过冲，绕开 TVS 抢先击穿 PHY', plausible: true },
        { text: 'TVS 额定功率 300W 太小，被 8kV 打烂后才连累 PHY', plausible: true },
        { text: 'USB 差分线没有做 90Ω 阻抗匹配导致 ESD 击穿', plausible: true },
        { text: 'TVS 只要连在同一张原理图网络上，放 PCB 哪个角落保护效果都一样', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '查 PCB 版图量测“USB 接口焊盘 → TVS 焊盘 → 主地平面过孔”以及“接口 → PHY 芯片”的拓扑先后顺序与支线长度',
          ref: 'PCB 版图拓扑',
          mode: '断电',
          instrument: 'PCB 审查 + 游标尺',
          reading: 'USB 差分线先直连 12mm 进到 PHY 芯片，再从 PHY 旁拉出一根 35mm 长细 T 型支线拐到角落里的 TVS，TVS 地脚还走了 10mm 细线才打 1 颗过孔！等效 L_stub ≈ 35nH！',
          evidence: '暴露灾难级 ESD 布局反例：电流还没经过 TVS 就先撞上 PHY，且 35nH 支路电感在 10A/ns 下产生 350V 感性壁垒把 TVS 彻底“架空”！',
          discriminating: true,
        },
        {
          point: '在同批板卡上用低电感贴装法将低容 ESD TVS 直接改焊在 USB 接口紧贴出口（穿通流经式布局、双过孔直接下主地，使 L_stub < 1.5nH）并用 TLP/高速示波器实测残压与 ±8kV ESD',
          ref: 'PHY 入口引脚',
          mode: '上电',
          instrument: 'ESD 静电枪 + 衰减器示波器监测残压',
          reading: `原布局在 PHY 脚实测首峰高达 ${fmt(vClampTotal, 0)}V（击穿 PHY）；改接口紧贴穿通流经式布局+双地孔后，PHY 端首峰残压暴跌至 < 24V，连续 ±8kV 接触/±15kV 空气各 20 枪 0 损坏！`,
          evidence: '同一型号 TVS 没花多一分钱，仅修正 PCB 接口就近穿通布局，残压骤降 15 倍并通过 ±15kV 严酷验证！',
          discriminating: true,
        },
        {
          point: '拆下原故障板上的 TVS 用万用表二极管档与曲线追踪仪测好坏',
          ref: 'TVS 两端',
          mode: '断电',
          instrument: '万用表二极管档',
          reading: 'TVS 反向截止、正向压降 0.72V 完全完好无损',
          evidence: '彻底证伪“TVS 功率不够先被烧烂”——它根本来不及分流就被 35nH 支线电感挡在了外面！',
          discriminating: false,
        },
        {
          point: '原理图网络连通性检查',
          ref: '原理图',
          mode: '断电',
          instrument: '原理图审阅',
          reading: '原理图上 TVS 确实接在 USB D+/D- 网络上，ERC 零报错',
          evidence: '再次警示：原理图画对了完全不代表 ESD 过关，纳秒级 ESD 成败 80% 取决于 PCB 物理路径电感！',
          discriminating: false,
        },
      ],
      causes: [
        'TVS 放置远离接口且位于 PHY 之后的 35mm 长支线末端（寄生电感 ~35nH），ESD 1ns 前沿打出 ~350V L·di/dt 感性尖峰架空 TVS 抢先击穿 PHY',
        'TVS 额定功率选型太小被先打坏',
        'USB 差分线 90Ω 阻抗偏差导致静电烧片',
        'USB 接口金属壳接地太好吸来了静电',
      ],
      correctCause: 0,
      fixes: [
        '改版将超低容穿通式（Flow-through）ESD TVS 阵列紧贴 USB 接口引脚入口（<3mm），信号必须“先穿经 TVS 焊盘再走向 PHY”，TVS 地脚零细线多过孔直连主地平面，必要时 TVS 与 PHY 间串小阻尼电阻分担残压',
        '保留原 35mm 远端位置，只把 TVS 换成更大封装 1500W 电源型 TVS（封装更大电感更高且 800pF 电容直接毁掉 USB 通信！）',
        '拆除 USB 外壳金属屏蔽接地',
        '用粗电源线把 PHY 芯片外壳包起来防静电',
      ],
      correctFix: 0,
      retest: {
        condition: '改版接口紧贴穿通式 TVS 布局并核查双地孔后，执行 IEC 61000-4-2 ±8kV 接触与 ±15kV 空气放电各 10 次正负极测试（带通信业务运行）',
        question: '哪项标准 ESD 验收才证明防护布局彻底有效？',
        options: [
          '±8kV 接触与 ±15kV 空气正负极各 10 次放电下，USB PHY 零损坏、通信不死机（达 A/B 级判据）且 TVS 紧贴接口穿通布局 L_stub < 2nH',
          '只要打 ±2kV 没死机就行，±8kV 要求太高',
          '只要用万用表测原理图连通、TVS 焊在板上就行',
          '断电状态下打完 8kV 后芯片还能开机就算 A 级通过',
        ],
        correctIndex: 0,
        rationale: 'ESD 必须在正常通电运行业务状态下打满标准等级（±8kV 接触/±15kV 空气正负极多点多枪），同时评估硬件零损伤与业务恢复等级。',
      },
      formula: `残压峰值 V_peak_IC = V_clamp_TVS + L_stub × (di/dt) = 12V + 35nH × 10A/ns = ${fmt(vClampTotal, 0)}V（瞬间击穿 PHY）；紧贴接口穿通布局把 L_stub 压至 1nH 后残压仅 ~22V。`,
      falsificationNote: 'TVS 本体毫发无损证伪功率不够；版图实测 35mm 远端 T 型支线叠加上板移至接口紧贴穿通位立刻通过 ±15kV，铁证锁定支线寄生电感架空 TVS。',
    };
  })(),

  // F088
  (() => {
    return {
      domain: 'emc',
      title: 'EMI 传导 150kHz~5MHz 差模噪声超标 16dB，且 30MHz 高频滤波完全失效',
      modelFamily: 'EMI 滤波级联解耦模型（差模/共模分工 + 滤波前后寄生跨接旁路）',
      branchTag: '大铜皮与输入/输出线跨过共模电感下方形成高频寄生旁路 + 缺少有效 X 差模滤波',
      operatingPoint: '24V 工业开关电源入口 EMI 滤波级（含共模电感 CMC，已装入整机传导测试架）',
      symptom: '做 CISPR 32 传导发射摸底时，150kHz~5MHz 频段严重超标 +16dB，同时 20MHz~30MHz 高频共模衰减微乎其微，焊了昂贵共模电感却像没装一样。',
      hypotheses: [
        { text: '两重并发机理：低频 150kHz~5MHz 差模噪声因缺 X 电容/差模衰减无处回流，而高频 20~30MHz 噪声经 CMC 底部完整铺铜与平行进出线间的几 pF 寄生电容直接“飞越”旁路了滤波器', plausible: true },
        { text: 'LISN 线性阻抗稳定网络实验室仪器坏了', plausible: true },
        { text: '共模电感绕组断路导致完全没电流通过', plausible: false },
        { text: '开关电源输出端电压设置偏高 0.1V 引发 16dB 超标', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '在传导测试架上接上差模/共模分离网络（DM/CM Splitter），分别测出 150kHz~5MHz 与 20~30MHz 哪一种模态占主导',
          ref: 'LISN 端口 + 频谱仪',
          mode: '上电',
          instrument: '频谱仪 + DM/CM 噪声分离器',
          reading: '150kHz~5MHz 超标 16dB 几乎 100% 是差模噪声（DM）；而 20~30MHz 超标 12dB 则是共模噪声（CM），证明单颗低漏感 CMC 对差模几乎无阻抗',
          evidence: '差模/共模分离测量一刀切清病根：不区分 DM 与 CM 盲目换器件永远是碰运气。',
          discriminating: true,
        },
        {
          point: '核查 EMI 滤波器下方 PCB 各层铺铜与进出线走向，并用网分/扫频测板上 CMC 实装插入损耗（S21）对比裸件 S21',
          ref: '滤波器入口 ↔ 出口',
          mode: '断电',
          instrument: '网络分析仪/扫频源 + PCB 版图检查',
          reading: '裸 CMC 在 25MHz 插入损耗达 -32dB，但焊到该 PCB 上仅剩 -6dB！查版图发现滤波器正下方铺了完整连片铜皮，且脏输入线紧贴干净输出线平行 15mm，寄生电容 ~4pF（25MHz 容抗仅 1.6kΩ）彻底短路旁路了 CMC！',
          evidence: '裸件 -32dB vs 板上 -6dB 的惊人落差，100% 证实“进出线平行+底铜桥接”把滤波器高频性能彻底废掉！',
          discriminating: true,
        },
        {
          point: '用普通万用表测 CMC 两个绕组直流电阻',
          ref: '绕组两端',
          mode: '断电',
          instrument: '万用表电阻档',
          reading: '均为 0.08Ω 导通完好',
          evidence: '排除绕组断路。',
          discriminating: false,
        },
        {
          point: '把 1 颗共模电感换成电感量翻倍的更大共模电感，但不补 X 电容也不改底铜和进出线',
          ref: 'LISN',
          mode: '上电',
          instrument: '频谱仪',
          reading: '150kHz~5MHz 差模依然超标 15dB，25MHz 高频依然被底铜寄生电容飞越超标 11dB！',
          evidence: '绝佳证伪：不分离模态、不清滤波器底铜寄生旁路，换再贵的共模电感都救不了！',
          discriminating: false,
        },
      ],
      causes: [
        '缺失 X 差模电容/差模滤波导致 150kHz~5MHz 差模超标 16dB，且滤波器下方铺铜与输入输出线平行耦合形成寄生电容旁路，将 25MHz 共模插入损耗从 -32dB 毁至 -6dB',
        '共模电感内部绕组开路',
        '传导实验室 LISN 校准偏差',
        '电源直流输出电压高了 0.1V',
      ],
      correctCause: 0,
      fixes: [
        '按“差模用 X 电容/π 型差模电感、共模用 CMC+Y 电容”补全滤波器结构，同时 PCB 严格将滤波器做一字排开直线隔离布局：输入脏区与输出净区严禁相邻平行，共模电感下方所有层彻底挖空禁铺铜消除高频跨接旁路',
        '仅把共模电感体积增大一倍，继续在下方铺满整张参考铜皮',
        '把滤波器的输入线和输出线捆成一束扎起来让机箱更整洁（灾难级耦合旁路！）',
        '直接拆除共模电感只留一颗 100nF 电容',
      ],
      correctFix: 0,
      retest: {
        condition: '补全 π 型差模电容 + 净空 CMC 下方各层铜皮并拉直分离进出线后，重测 150kHz~30MHz 传导准峰值（QP）与平均值（AV）全频段',
        question: '哪项复测结果证明 EMI 滤波器真正发挥了全频段插入损耗？',
        options: [
          '板上实装 25MHz S21 衰减恢复至 <= -28dB，满载全频段 150kHz~30MHz 传导发射 QP 与 AV 曲线均低于标准限值至少 6dB 工程裕量',
          '只要 150kHz 单点压下去 3dB、25MHz 超标 1dB 勉强擦线即可',
          '只测空载传导通过，不测满载最大开关电流工况',
          '把输入输出线捆一起再用铝箔包住复测即可',
        ],
        correctIndex: 0,
        rationale: 'EMI 整改铁律：先分 DM/CM 对症下药，再保物理“脏净分离+器件下方净空禁铜”，最后满载留 >= 6dB QP/AV 裕量验收。',
      },
      formula: '高频旁路容抗 X_c = 1/(2π·f·C_parasitic)；仅 4pF 跨接电容在 25MHz 时阻抗仅 1.59kΩ，直接分流绕过 25MHz 达数十 kΩ 高阻的共模电感；差模 π 滤衰减按 40~60dB/dec 压制 150kHz~5MHz 差模噪声。',
      falsificationNote: 'DM/CM 分离器精准拆出低频 DM 与高频 CM 双病灶；网分对比裸件 -32dB 与板上 -6dB 铁证锁定 PCB 铺铜与进出线寄生电容旁路。',
    };
  })(),

  // F089
  (() => {
    return {
      domain: 'emc',
      title: '5V/2.5A 电源支路高频噪声毫无衰减，且入口滤波元件发烫压降 0.75V',
      modelFamily: '铁氧体磁珠直流偏置（DC Bias）磁饱和阻抗坍塌模型',
      branchTag: '额定 500mA 小封装磁珠承受 2.5A 直流彻底磁饱和，100MHz 阻抗跌穿 18Ω',
      operatingPoint: '5.0V/2.5A 电源支路串联了一颗 0603 铁氧体磁珠（标称 600Ω@100MHz）作高频滤噪',
      symptom: '空载小电流看原理图仿真效果很好；一旦 2.5A 满载工作，100MHz 电源噪声几乎 1:1 透传过去毫无滤波效果，同时 0603 磁珠高达 118°C 烫手且压降达 0.75V！',
      hypotheses: [
        { text: '2.5A 直流电流超过 0603 磁珠 500mA 额定值达 5 倍，铁氧体磁芯深度饱和导致 100MHz 感性/阻性阻抗从 600Ω 暴跌至 <18Ω，同时 0.30Ω DCR 耗散 1.88W 烤烫磁珠', plausible: true },
        { text: '磁珠标称 600Ω 是 100kHz 的值，不滤 100MHz', plausible: false },
        { text: '后级电路 100MHz 噪声是通过空气辐射绕过去的，磁珠完好有效', plausible: true },
        { text: '贴片厂错把 0Ω 电阻贴到了磁珠焊盘上', plausible: true },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '分别在 0.05A 轻载与 2.5A 满载状态下，用示波器短地弹簧对比磁珠前后端 100MHz 噪声幅值与直流压降',
          ref: 'GND',
          mode: '上电',
          instrument: '高带宽示波器/频谱仪 + 万用表直流档',
          reading: '0.05A 轻载时磁珠压降仅 15mV 且对 100MHz 噪声衰减达 -22dB（证明不是贴错 0Ω 电阻，且并非纯空气绕射！）；一加载到 2.5A，直流压降暴增至 0.75V，100MHz 噪声衰减骤缩至几乎为 0dB（仅 -1.5dB）！',
          evidence: '0.05A 衰减 22dB 而 2.5A 衰减归零，戏剧性对比一击证伪“贴错 0Ω”和“纯空间辐射”，铁证锁定直流偏置磁饱和！',
          discriminating: true,
        },
        {
          point: '查该 0603 磁珠 Datasheet 的“Impedance vs DC Bias Current”曲线及 DCR/额定电流参数',
          ref: 'Datasheet 偏置曲线',
          mode: '断电',
          instrument: '规格书核查',
          reading: '规格书曲线显示：仅在 300mA 偏置时阻抗已腰斩；2.5A 时彻底硬饱和阻抗坍塌至 <18Ω，且 DCR=0.30Ω 承载 2.5A 产生 P=I²R=1.88W 严重超 0603 散热极限！',
          evidence: '精准印证“只看零偏置标称 600Ω@100MHz、不查 DC Bias 衰减曲线与额定电流”的典型选型大坑。',
          discriminating: true,
        },
        {
          point: '用普通 LCR 电桥（无直流偏置）测拆下的该 0603 磁珠',
          ref: '元件两端',
          mode: '断电',
          instrument: '无偏置阻抗分析仪',
          reading: '零直流下测得 605Ω@100MHz 完全达标',
          evidence: '无直流偏置静态测量极易掩盖大电流磁饱和真相。',
          discriminating: false,
        },
        {
          point: '测 2.5A 时磁珠表面温度',
          ref: '磁珠表面',
          mode: '上电',
          instrument: '红外热像仪',
          reading: '118°C 剧烈发烫即将烧毁开路',
          evidence: '佐证 0603 过流 5 倍引发 I²R 过热。',
          discriminating: false,
        },
      ],
      causes: [
        '5V/2.5A 电源支路误选额定 500mA、DCR=0.30Ω 的 0603 磁珠，2.5A 直流偏置使铁氧体深度磁饱和致 100MHz 阻抗坍塌至 <18Ω，同时产生 0.75V 压降与 1.88W 过热',
        '贴片错贴成 0Ω 电阻导致毫无滤波作用',
        '100MHz 噪声完全经空间绕过磁珠',
        '磁珠工作频率与 100MHz 不匹配',
      ],
      correctCause: 0,
      fixes: [
        '换用大电流功率级磁珠（如 0805/1206 额定电流 >= 5A~6A、DCR <= 15mΩ，明确查 DC Bias 曲线在 2.5A 下 100MHz 阻抗仍 >= 100Ω~200Ω），并配足两侧低 ESL 陶瓷电容组成 π 型滤波（同时检查是否产生 LC 谐振峰）',
        '把两颗相同的 0603 500mA 磁珠串联起来提高总阻抗（直流电流依然全过 2.5A，两颗一起饱和且压降翻倍到 1.5V！）',
        '换一颗零偏置 2000Ω@100MHz 但额定仅 200mA 的高阻小磁珠（饱和更彻底且直接烧断！）',
        '直接拆除磁珠改为 0Ω 而不做任何高频滤波评估',
      ],
      correctFix: 0,
      retest: {
        condition: '换装 6A 额定、DCR=12mΩ 的大电流磁珠并核验 2.5A 偏置曲线后，在 2.5A 满载及 0.1A↔2.5A 阶跃下复测 100MHz 衰减、直流压降、温升及 LC 谐振',
        question: '为什么大电流电源磁珠替换后除测高频衰减与温升外，还要测负载阶跃是否出现 LC 振铃？',
        options: [
          '磁珠在低频（数 MHz）呈纯感性，与后级低 ESR MLCC 易组成高 Q 值 LC 谐振峰放大特定频点噪声；复测须 2.5A 下直流压降 < 40mV、温升 < 15°C、100MHz 衰减 >= 18dB 且阶跃零 LC 振铃',
          '只要无直流偏置时阻抗分析仪测得 600Ω 即可放行',
          '只要磁珠不烫手，100MHz 衰减多少无所谓',
          '只需在 50mA 轻载下测得 100MHz 衰减 20dB 即可',
        ],
        correctIndex: 0,
        rationale: '电源磁珠选型四要素：额定电流留 >=2× 裕量、查实载电流下的 DC Bias 阻抗曲线、核验 I²·DCR 温升与压降、防低频 LC 谐振峰。',
      },
      formula: `原 0603 磁珠在 2.5A 下直流压降 ΔV = 2.5×0.30 = 0.75V，发热 P = 2.5²×0.30 = 1.88W，且 H 场强 5 倍超标导致磁导率 µ_r → 1（阻抗 < 18Ω 失效）；换 6A/12mΩ 磁珠后 ΔV = 30mV、P = 0.075W 且保持高阻。`,
      falsificationNote: '0.05A 衰减 22dB 证伪贴错 0Ω 和空间辐射；2.5A 满载瞬间掉回 -1.5dB 叠加 0.75V 压降和手册 DC Bias 曲线，铁证锁定磁珠直流饱和。',
    };
  })(),

  // F090
  (() => {
    const v1sBad = 325 * Math.exp(-1 / (10e6 * 0.47e-6)); // ~263V!
    const v1sGood = 325 * Math.exp(-1 / (0.66e6 * 0.47e-6)); // ~13.0V << 60V!
    return {
      domain: 'emc',
      title: '离线电源拔掉 AC 插头 1 秒后 L-N 间仍残留 263VDC 造成触电安规不合格',
      modelFamily: '安规 X2 电容残压指数泄放模型 V(t) = V_pk · exp(-t / (R_bleed · C_x))',
      branchTag: 'AC 入口 0.47µF X2 电容缺失并联安规泄放电阻 R_bleed',
      operatingPoint: '230VAC（峰值 325V）市电入口带 0.47µF X2 安规电容（本题图纸要求断电 1 秒内残压 ≤ 60V，非通用安规值）',
      symptom: '电源满载功能与 EMI 全过，但在安规实验室做“拔插头 1 秒残压测试”时，拔下瞬间正好撞上交流峰值，1 秒后金属插销 L-N 间仍高达 263VDC，未满足本题放电要求！',
      safetyNote: '拔插头残压测试涉及 325V 高压电击风险，严禁直接用手触碰刚拔下的 AC 金属插脚！',
      hypotheses: [
        { text: '跨接在 L-N 间的 0.47µF X2 安规电容缺少并联泄放电阻 R_bleed，且桥式整流后电容被二极管反向阻断无法向后级泄放，导致拔插后 1 秒仍保持 263V 危险高压', plausible: true },
        { text: '整流桥后端 400V 大电解电容通过二极管反灌到了插头 L-N 端', plausible: true },
        { text: 'EMI 共模电感储能把插头电压抬到了 263V 维持 1 秒', plausible: false },
        { text: 'X2 电容容值 0.47µF 焊成了 47µF 导致放电太慢', plausible: true },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '阅读实验室在交流峰值断开的残压曲线及测试仪输入阻抗记录',
          ref: 'AC 插头 N 极（高压差分探头）',
          mode: '上电',
          instrument: '示波器 + 高压差分探头（>=40MΩ 输入阻抗）',
          reading: `在交流峰值 325V 断电瞬间，L-N 电压呈极缓慢指数下降，t=1.0s 时高达 ${fmt(v1sBad, 0)}V（时间常数 τ≈4.7s），即使断开后级整流桥依然完全一致！`,
          evidence: '断开后级整流桥曲线不变直接证伪“大电解电容反灌”，确认高压纯粹储存在入口 0.47µF X2 电容内缺乏泄放通路。',
          discriminating: true,
        },
        {
          point: '查阅 X2 容值、等效并联阻值以及增加泄放支路前后的实验室记录',
          ref: 'L-N 两端',
          mode: '断电',
          instrument: 'LCR 表 + 高压差分探头',
          reading: `X2 容值精准为 0.47µF（证伪焊错 47µF），原 L-N 并联阻值 > 10MΩ（漏设 R_bleed！）；补加两颗串联 330kΩ（660kΩ，τ=0.31s）后 1.0 秒残压骤降至 ${fmt(v1sGood, 1)}V（远低于 本题 60V 限值！）`,
          evidence: '精准验证 0.47µF 缺少泄放电阻；补加双串联耐压泄放电阻后 1 秒即泄至 13V。',
          discriminating: true,
        },
        {
          point: '只查看交流过零断开的单次记录',
          ref: 'L-N',
          mode: '上电',
          instrument: '高压探头',
          reading: '碰巧过零断开时测得 12V 假象“合格”！',
          evidence: '安规残压测试必须在交流正弦波峰值（90°/270°）瞬间切断，绝不能靠随机拔插碰运气！',
          discriminating: false,
        },
        {
          point: '直接用手摸刚拔下的插头金属片感知有没有残电',
          ref: 'AC 插销（触电危险！）',
          mode: '上电',
          instrument: '徒手接触（危险误操作）',
          reading: '操作被安全门禁拦截',
          evidence: '325V 存储在 0.47µF X2 电容的能量足以造成强烈电击甚至次生伤害，严禁徒手试电！',
          discriminating: false,
          hazardous: '严重触电危险！0.47µF/325V 电容拔插后可能残留致命高压，必须使用高阻高压探头测量并先经泄放棒放空后再接触。',
        },
      ],
      causes: [
        'AC 入口 0.47µF X2 电容缺失并联安规泄放电阻 R_bleed，峰值断电后缺乏泄放通道致 1 秒残压高达 263V 违背 IEC 62368 60V 安全红线',
        '次级 400V 大电解电容通过整流桥反灌回 AC 插头',
        'X2 电容错焊成 47µF',
        '共模电感储能维持 1 秒高压',
      ],
      correctCause: 0,
      fixes: [
        '在 X2 电容两端并联高耐压泄放电阻（采用 2~3 颗 1206 高压电阻串联，如 2×330kΩ=660kΩ 须另核单颗失效、耐压、功率与爬电路径；超低待机功耗电源可采用专用集成 X-Cap 主动泄放 IC 如 CAPZero）',
        '只用 1 颗普通 0603 680kΩ 电阻跨接在 230VAC L-N 之间（0603 额定工作电压仅 50V~75V，承受 325V 峰值必爬电拉弧起火！）',
        '直接拆除 0.47µF X2 电容彻底放弃传导差模 EMI 滤波',
        '用一颗 10kΩ 电阻跨接 L-N（230VAC 下稳态功耗高达 5.3W 直接把电阻烤着火！）',
      ],
      correctFix: 0,
      retest: {
        condition: '审查候选方案 660kΩ（两只 330kΩ 串联）在最高 264VAC、峰值断开时的模拟报告及单故障分析',
        question: '两只电阻串联能否单独保证安全？还需要核对哪些证据？',
        options: [
          '正常等分电压时每只约 187V 峰值。按本题标称值 1 秒后约 15V。另查容差、功耗、耐压、沿面距离和单点开短路，核对适用标准及合格实验室报告',
          '只要随机手工拔 3 次插头有一次低于 60V 即可',
          '只要把 R_bleed 选成 10kΩ 保证 10ms 放完电，不管 5W 发热',
          '只要用单颗 0603 电阻凑出 660kΩ 阻值，耐压可以忽略',
        ],
        correctIndex: 0,
        rationale: '串联仅在正常状态下分担电压。一只开路就可能失去放电通路，另一只短路会使剩下的电阻承受全压。验收应覆盖失效工况，封装尺寸不能替代额定值与标准要求。',
      },
      formula: `V(t) = V_pk × exp(-t / (R_bleed · C_x))；无泄放电阻（~10MΩ）时 t=1s 残压 = 325×e^(-1/4.7) = ${fmt(v1sBad, 0)}V > 60V；配 2×330kΩ（660kΩ，τ=0.31s）后 t=1s 残压 = ${fmt(v1sGood, 1)}V << 60V，稳态损耗仅 230²/660k = 80mW。`,
      falsificationNote: '断开整流桥仍 263V 证伪大电容反灌；实测 0.47µF 证伪错贴；峰值同步断电抓到 4.7s 慢衰减，补加双串 330kΩ 后 1 秒跌至 13V，锁定缺 R_bleed。',
    };
  })(),

  // F091
  (() => {
    const xC = phys.xc(50, 47);
    const iLeakMa = (230 / xC) * 1000;
    const iGoodMa = (230 / phys.xc(50, 2.2)) * 1000;
    return {
      domain: 'emc',
      title: '金属机箱接入 220VAC 后外壳轻微麻手，多台并网即引发漏电保护器跳闸',
      modelFamily: 'Y 安规电容工频接触漏电流模型 I_leak = V_ac · 2π · f · C_y',
      branchTag: 'EMI 整改误将 L-PE/N-PE Y 电容加大至 47nF 致单机漏流 3.4mA 严重超标',
      operatingPoint: '230VAC/50Hz I 类金属外壳工业设备（刚完成 EMI 传导整改，准备交付车间多机并网运行）',
      symptom: '设备单机功能与 EMI 曲线非常漂亮，但接地不良时手碰金属外壳明显发麻；车间同一回路接入 8 台设备后，30mA 漏电保护空开（RCD）瞬间跳闸！',
      safetyNote: '测接触漏电流必须使用标准人体阻抗模拟网络（MD）和泄漏电流测试仪，严禁以人体亲自触摸来验证漏电改善！',
      hypotheses: [
        { text: '为了过 EMI 盲目把 Y 电容从 2.2nF 加大到 47nF，50Hz 工频容抗跌至 67.7kΩ，仅单机就产生高达 3.4mA 持续工频漏电流流入 PE 地线，多台并联可能使漏保动作', plausible: true },
        { text: '设备电源火线 L 与金属外壳直接绝缘破损死短路', plausible: true },
        { text: '车间 30mA 漏电保护器损坏灵敏度过高', plausible: true },
        { text: 'Y 电容是高频安规电容，对 50Hz 工频交流电完全绝缘不会流过电流', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '查阅合格实验室的保护导体电流及接触电流报告，区分仪表网络、工况及电流定义',
          ref: '金属外壳 ↔ 参考大地',
          mode: '上电',
          instrument: '安规泄漏电流测试仪',
          reading: `单机 50Hz 漏电流实测高达 ${fmt(iLeakMa, 2)}mA（远超 0.75mA 手持/便携或推荐 <0.5mA 工程目标，8 台并发达 27mA 直逼 30mA 漏保跳闸线！），且相位超前电压 90° 呈纯容性漏流！`,
          evidence: '90° 纯容性相位 + 精确匹配 3.4mA 电流值，彻底证伪火线电阻性破皮短路（电阻性漏电与电压同相且远超 3.4mA）与漏保误动！',
          discriminating: true,
        },
        {
          point: '对照滤波板 BOM 和实验室换料前后的报告，核查电容量与安规类别',
          ref: 'L/N ↔ PE',
          mode: '断电',
          instrument: 'LCR 镊子 + 泄漏电流测试仪',
          reading: `拆检发现为压 EMI 竟焊了 47nF 高容 Y 电容（超正常 2.2nF 逾 21 倍！）；改回 2.2nF（配更高感量共模电感补偿 EMI）后，单机漏电流瞬间从 ${fmt(iLeakMa, 2)}mA 暴跌至 ${fmt(iGoodMa, 2)}mA，8 台同开总漏流仅 1.3mA 绝不跳闸！`,
          evidence: '实测 47nF 并换回 2.2nF 漏流按 21:1 比例骤降，100% 锁定 Y 电容容值严重超标。',
          discriminating: true,
        },
        {
          point: '查看实验室提供的绝缘电阻报告',
          ref: 'L/N ↔ 外壳 PE',
          mode: '断电',
          instrument: '直流 500V 兆欧表',
          reading: '直流绝缘 > 500MΩ 完全正常',
          evidence: '直流绝缘表只测直流电阻完全测不出电容的 50Hz 交流容抗漏电，切勿拿直流兆欧表合格当成交流漏电流合格！',
          discriminating: false,
        },
        {
          point: '把车间 30mA 漏电保护器拆掉换成普通无漏保空开继续用',
          ref: '车间配电箱（严重违规安全红线！）',
          mode: '上电',
          instrument: '违规拆除保护装置（危险误操作）',
          reading: '操作被安全门禁拦截',
          evidence: '绝不允许为迁就设备漏电超标而拆除人身触电保护装置 RCD！必须从源头把单机 Y 电容漏电流压回安全标准内！',
          discriminating: false,
          hazardous: '严禁拆除或短接漏电保护器（RCD）逃避跳闸！接触漏电流超标直接危及操作人员生命安全，必须减小 Y 电容容值整改。',
        },
      ],
      causes: [
        '为通过 EMI 共模发射违规将 Y 电容盲目加大至 47nF，导致 50Hz 交流容抗低至 67.7kΩ，产生高达 3.4mA 单机工频漏电流引发外壳麻手与多机并网漏保跳闸',
        '电源火线外皮破损与金属外壳直接短路',
        '车间 30mA 漏电保护开关损坏过于灵敏',
        '直流绝缘电阻劣化漏电',
      ],
      correctCause: 0,
      fixes: [
        '将单机 L-PE/N-PE（含原副边桥接）Y 电容严格限制在安规漏电流预算内（如 1nF~2.2nF Y1/Y2，将单机漏流控在 <= 0.25mA~0.5mA），并通过增大高导磁共模电感、优化变压器屏蔽绕组与开关节点 dV/dt 达成 EMI 目标而非堆大 Y 电容',
        '继续保留 47nF Y 电容并建议客户拔掉插头接地 PE 针避免跳闸（极端致命！失去 PE 接地后外壳直接带 115VAC/3.4mA 强电击！）',
        '在金属外壳上贴一层普通透明胶带防麻手',
        '更换 300mA 工业大漏保放任单机 3.4mA 漏电',
      ],
      correctFix: 0,
      retest: {
        condition: '查看实验室在本题最高输入 264VAC、60Hz 下的漏流与共模发射报告，核对所有规定工况',
        question: '为什么安规漏电流复测要取 264VAC/60Hz 且必须兼测 EMI 传导？',
        options: [
          `漏电流与电压和电网频率成正比（264V/60Hz 是本题输入范围的上限），同时减小 Y 电容后必须复核 EMI 共模发射是否仍留足裕量；复测须单机漏流 <= 0.25mA（230V/50Hz 约 ${fmt(iGoodMa, 2)}mA）且 EMI 全频段余量 >= 6dB`,
          '只要在 220V/50Hz 且 PE 完好接地时摸外壳不麻手即可',
          '只要直流 500V 兆欧表测绝缘 > 500MΩ 就代表交流漏电流达标',
          '减小 Y 电容后只测漏电流不跳闸就行，不用重扫 EMI',
        ],
        correctIndex: 0,
        rationale: 'EMC 与安规永远是一对硬约束天平：加大 Y 电容压共模 EMI 却推高漏电流，必须在 264V/60Hz 最恶劣安规点与满载 EMI 双双合格。',
      },
      formula: `I_leak = V_ac × 2π·f·C_y；47nF 在 230V/50Hz 下 X_c = ${fmt(xC / 1000, 1)}kΩ → I_leak = ${fmt(iLeakMa, 2)}mA（同相简化相加约 27.2mA，不能由此断言 30mA RCD 必然动作，还要查其他漏流、实际动作特性与接地）；降回 2.2nF 后 I_leak = ${fmt(iGoodMa, 2)}mA。`,
      falsificationNote: '直流兆欧表 >500MΩ 且 90° 超前纯容性电流证伪火线电阻破皮漏电；拆出 47nF 并换回 2.2nF 后漏流按 21 倍精确缩减，锁定 Y 电容过大。',
    };
  })(),

  // F092
  (() => {
    return {
      domain: 'emc',
      title: '调试 220VAC 开关电源原边 MOSFET 时，示波器地夹一碰原边负母线即炸机跳闸',
      modelFamily: '市电整流热地（Hot Ground）与示波器大地 PE 经电网中性线 N 短路回路模型',
      branchTag: '普通台式示波器接地夹（连大地 PE）直夹一次侧非隔离热地形成工频短路爆炸',
      operatingPoint: '220VAC 市电直入桥式整流得到 310V 热地母线（原边 PGND 对大地 PE 存在高达 155V~310V 交变脉冲电位），三脚插头台式示波器 BNC 金属外壳硬接大地 PE',
      symptom: '工程师为了测反激原边开关管 V_DS，把普通台式示波器探头的鳄鱼地夹直接夹到了原边大电解电容负极（原边热地），瞬间爆出刺眼电弧火花，探头地线烧断、整流桥炸裂、实验室空开跳闸！',
      safetyNote: '铁律：绝对禁止剪断/拔掉示波器三脚电源插头的保护地 PE（浮地示波器会使整个示波器 BNC 金属外壳带 310V 致命高压电死操作者！）',
      hypotheses: [
        { text: '台式示波器 BNC 接地夹经三芯电源线与建筑物保护地 PE（与市电零线 N 在变压器端共地）硬相连，直接夹到非隔离原边整流负母线（热地）立即将半波市电经整流桥二极管与探头地线死短路爆炸', plausible: true },
        { text: '原边大电解电容接反了刚好在探头碰上那一刻爆炸', plausible: true },
        { text: '示波器探头耐压太低（×10 只能耐 300V）被 310V 击穿了内部电阻', plausible: true },
        { text: '只要剪掉示波器插头上的接地脚把示波器浮起来就能安全测量', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '对照接地式台式示波器说明书、整流桥原理图以及事故记录，标出保护地和原边热地',
          ref: '墙插大地 PE',
          mode: '断电',
          instrument: '万用表通断档',
          reading: '示波器 BNC 外壳与墙插 PE 之间 0.1Ω 硬直通！同时原边大电解负极经整流桥下臂二极管直接连通 AC 市电 L 与 N（在市电负半周直通火线 L！），一旦接 PE 即把 220V 火线经 1 颗二极管+探头细地线直接短到大地！',
          evidence: '电路拓扑与实测通断 100% 还原爆炸回路：L → 整流桥下臂二极管 → 原边热地 → 探头地夹 → 示波器机壳 → PE → 变电站中性点 N，瞬间百安级短路引爆！',
          discriminating: true,
        },
        {
          point: '阅读实验室使用合规隔离差分测量设备获取的波形及共模额定条件记录',
          ref: '原边源极热地（通过高压差分探头负夹）',
          mode: '上电',
          instrument: '高压隔离差分探头 + 正常接地 PE 的台式示波器',
          reading: '高压差分探头内部正负输入端对大地均呈数 MΩ 高阻隔离，安全稳健抓出完整 480Vpk 原边 V_DS 开关波形，零火花、零漏电、示波器金属外壳恒为安全 0V 大地电位！',
          evidence: '既保留了示波器人身保护地 PE，又彻底切断热地到 PE 的短路环路，是原边带电调试唯一推荐安全方案！',
          discriminating: true,
        },
        {
          point: '先给被测开关电源加 1:1 隔离变压器供电，但把示波器外壳保护地 PE 拔掉浮地再拿普通探头测（致命违禁操作！）',
          ref: '示波器机壳（致命触电陷阱！）',
          mode: '上电',
          instrument: '浮地示波器（严禁！）',
          reading: '操作被安全门禁拦截',
          evidence: '永远禁止剪断或转接浮空示波器的 PE 接地脚！拔掉 PE 不仅在测热地时令整个示波器 BNC 旋钮外壳带 310V 致命电击风险，而且双通道仍共地依然极易炸机！',
          discriminating: false,
          hazardous: '绝对禁止拆除/浮空示波器三脚插头的保护地 PE！浮地示波器机壳与金属旋钮会带 310V 致命电压威胁生命安全，请使用高压隔离差分探头。',
        },
        {
          point: '检查原边电解电容外观与耐压（450V）及极性',
          ref: '原边母线',
          mode: '断电',
          instrument: '目视 + 原理图核对',
          reading: '450V 电解电容极性丝毫没错，爆炸点清晰位于整流桥下臂二极管与探头鳄鱼夹熔断处',
          evidence: '彻底排除电解电容接反与探头耐压 300V 不够的猜测。',
          discriminating: false,
        },
      ],
      causes: [
        '台式示波器探头地夹经三脚插头硬接大地 PE，直夹一次侧非隔离整流负母线（热地）导致 220VAC 火线经整流桥与探头地线对 PE 死短路爆弧跳闸',
        '原边 450V 大电解电容焊反爆炸',
        '探头衰减倍数切在了 ×1 档',
        '实验室空气开关老化误跳闸',
      ],
      correctCause: 0,
      fixes: [
        '停止作业并由合格人员复核。接地式示波器保持保护地完好，绝不把普通探头地夹接到原边热地。由专业实验室按测量位置和风险选用适合的隔离差分测量方案',
        '给台式示波器插头套一个“三转二”无地线转换头让示波器浮地测量',
        '换一根更粗的鳄鱼地夹线抗住短路电流继续直夹热地',
        '把实验室漏电保护空开换大到 63A 防止跳闸',
      ],
      correctFix: 0,
      retest: {
        condition: '仅审查实验室提供的测量方案和设备证明文件，禁止自行操作一次侧电路',
        question: '评审时哪组核查项能降低接地短路与触电风险？',
        options: [
          '核实保护地完好、实验室资质与防护程序，复核探头和仪器的测量类别、差模及共模额定值、瞬态承受能力、频率降额及通道隔离',
          '拔掉示波器地线并用塑料垫板垫高示波器绝缘即可随便用普通探头夹热地',
          '给 DUT 加了隔离变压器后，就可以把 CH1 地夹夹原边热地、CH2 地夹夹原边上管 SW 节点同时测',
          '把普通 ×10 探头换成 ×100 普通无源单端探头就可以直接夹热地',
        ],
        correctIndex: 0,
        rationale: '普通接地台式示波器的探头公共端通常连至保护地。不能断开保护地，衰减倍率也不提供电气隔离。',
      },
      formula: '市电负半周（L 为 -311V 相对 N/PE）：整流桥下臂管导通将原边热地拉至 -310V；PE 接地的探头地夹一夹热地即构成 310V / (~0.5Ω 回路) ≈ 数百安培爆炸短路。',
      falsificationNote: '电解电容极性完好、焦痕精准位于整流桥下臂与探头地线；通断档证实 BNC 外壳与 PE 0.1Ω 直连，换高压差分探头（保留示波器 PE）后无火花稳抓 480Vpk 波形，铁证锁定热地对 PE 短路。',
    };
  })(),

  // F093
  (() => {
    const xlPigtail = phys.xl(180, 60);
    return {
      domain: 'emc',
      title: '带屏蔽双绞线接口明明接了屏蔽地，180MHz 空间辐射却依然超标 11dB',
      modelFamily: '屏蔽层尾纤（Pigtail）寄生感抗天线效应模型 X_L = 2π · f · L_pigtail',
      branchTag: '屏蔽编织网用 6cm 细导线（尾纤，60nH）单点拉到主板 GND 变成高效单极天线',
      operatingPoint: '工业高速接口（50Mbps/以太网/高速 CAN）配铝箔+编织屏蔽双绞线，但工程师剥开屏蔽网拧成一根 6cm 长细尾纤（L≈60nH）接到 PCB 接线柱 GND',
      symptom: '暗室 30~300MHz 垂直极化扫描在 180MHz 处超标 +11dB；拔掉这根外部屏蔽线辐射立刻掉下去 18dB，但线缆明明已经接了地！',
      hypotheses: [
        { text: '6cm 长拧成细线的屏蔽“尾纤（Pigtail）”电感约 60nH，在 180MHz 下感抗高达 68Ω，屏蔽层高频电位被主板共模电压顶起而无法泄放，整根屏蔽线反而成了高效的 180MHz 鞭状辐射天线', plausible: true },
        { text: '双绞线内部铝箔和编织网覆盖率太差完全漏电磁波', plausible: true },
        { text: '主板内部没有给屏蔽线串联一颗 100µH 电感', plausible: false },
        { text: '180MHz 辐射来自暗室背景噪声干扰', plausible: true },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '用高频电流卡钳（Current Probe）夹在屏蔽双绞线出口处测 180MHz 共模电流，同时对比“6cm 尾纤接地”与“360° 金属夹箍环接机箱面板金属壳”两种端接方式的 180MHz 读数',
          ref: '线缆外皮共模电流',
          mode: '上电',
          instrument: '频谱仪 + 高频电流卡钳（10MHz~300MHz）',
          reading: `6cm 尾纤接主板 GND 时，线缆外皮 180MHz 共模电流高达 42dBµA（直接超标 +11dB！）；仅拆除 6cm 尾纤改为在机箱面板出口用 360° 金属卡箍整圈压接屏蔽层到金属机壳（L < 2nH），同一根线缆的 180MHz 共模电流瞬间暴跌 -19dB，暗室辐射直接余量 +8dB 通过！`,
          evidence: '不动线缆本体（证伪屏蔽网覆盖率差！）、不动暗室环境，仅消灭 6cm 尾纤改为 360° 环接机箱外壳即猛降 19dB，铁证锁定尾纤寄生电感！',
          discriminating: true,
        },
        {
          point: '测 6cm 尾纤两端（屏蔽网切口处 ↔ 金属机箱壳体）在 180MHz 下的高频电位压降',
          ref: '金属机箱',
          mode: '上电',
          instrument: '近场电场/电压探头',
          reading: `6cm 尾纤（~60nH，180MHz 感抗 ${fmt(xlPigtail, 0)}Ω）上测出高达数十毫伏 180MHz 压降，等于给整根 2 米长屏蔽外皮串联了一个 180MHz 射频激励源！`,
          evidence: '直观量化证实尾纤在 180MHz 已非“导线”而是高阻抗感性激励器。',
          discriminating: true,
        },
        {
          point: '用万用表通断档测 6cm 尾纤屏蔽网到主板 GND 的直流电阻',
          ref: '主板 GND',
          mode: '断电',
          instrument: '万用表通断档',
          reading: '0.05Ω（直流极其畅通！）',
          evidence: '经典 EMC 陷阱：直流 0.05Ω 的细尾纤在 180MHz 高频下感抗高达 68Ω！万用表测通断根本不能评估高频屏蔽接地质量！',
          discriminating: false,
        },
        {
          point: '拔掉外部电缆仅测单机箱辐射',
          ref: '暗室',
          mode: '上电',
          instrument: '暗室接收机',
          reading: '拔掉电缆后 180MHz 暴跌 18dB、远低于限值',
          evidence: '确认外部电缆充当了主要辐射天线，且排除暗室背景底噪。',
          discriminating: false,
        },
      ],
      causes: [
        '屏蔽层采用 6cm 细导线尾纤（Pigtail，~60nH）接入主板 GND，180MHz 下感抗高达 68Ω 彻底毁掉屏蔽效能并将整根电缆激励成高效辐射天线',
        '屏蔽双绞线编织覆盖率不足',
        '暗室环境底噪超标',
        '电缆长度刚好不是半波长的整数倍',
      ],
      correctCause: 0,
      fixes: [
        '彻底取消尾纤接地：在机箱 I/O 面板出口采用金属航空插/金属带弹簧指 RJ45/DB9 外壳或 360° 金属夹箍（EMI Cable Gland）整圈低感压接屏蔽网至金属机壳（Chassis GND），若两端存在工频地环流则远端经高频 10nF~100nF 高压电容 360° 射频搭接外壳',
        '把 6cm 细尾纤换粗但依然保留 6cm 长度飞线到主板地（线径翻倍仅减电感 ~15%，180MHz 照样超标！）',
        '干脆剪断屏蔽层两端彻底悬空不接',
        '在 6cm 尾纤上套一颗铁氧体磁环（会更大增加接地感抗适得其反！）',
      ],
      correctFix: 0,
      retest: {
        condition: '改用 360° 金属外壳/屏蔽卡箍直压机箱出口并配合端口共模滤波后，在满负荷通信下重扫 30MHz~1GHz 水平与垂直极化辐射发射',
        question: '为什么 360° 环接机箱出口比“把尾纤换粗”有效得多，且如何验收？',
        options: [
          '环接将屏蔽高频回流直接阻截并导流在机箱外壁（且把寄生电感压至 <2nH，感抗 <2Ω），杜绝噪声被带入机箱内部主板地；复测须 30MHz~1GHz 全频段水平/垂直极化均余量 >= 6dB 且电缆外皮 180MHz 共模电流降幅 >15dB',
          '只要万用表测屏蔽层到主板地电阻 < 0.1Ω 就说明屏蔽接法完美',
          '只要拔掉线缆空机箱通过 30MHz~1GHz 扫描即可出厂',
          '在 6cm 尾纤上多缠两圈焊锡丝即可代替 360° 金属卡箍',
        ],
        correctIndex: 0,
        rationale: 'EMC 屏蔽端接金律：“屏蔽层绝不拖尾纤，必须在机箱边界做 360° 低感环接机壳（Chassis），绝不要把外部屏蔽共模噪声拽进敏感 PCB 数字地！”',
      },
      formula: `细直导线单位电感约 10nH/cm → 6cm 尾纤 L≈60nH；在 f=180MHz 时感抗 X_L = 2π·f·L = 2π×180M×60n ≈ ${fmt(xlPigtail, 0)}Ω，阻抗剧增令屏蔽衰减彻底崩塌（>15dB 劣化）。`,
      falsificationNote: '拔线骤降 18dB 证伪暗室底噪；同一根线缆仅去尾纤改 360° 金属卡箍环接即猛降 19dB 证伪线缆质量差，锁定 6cm 尾纤感抗。',
    };
  })(),

  // F094
  (() => {
    return {
      domain: 'emc',
      title: '实测 3.3V Buck 输出纹波竟高达 260mVpp 满屏高频尖刺，但下游精密电路完全无异常',
      modelFamily: '示波器长鳄鱼夹接地磁环拾取近场磁通伪影模型 V_ind = M · (di/dt)',
      branchTag: '使用 15cm 长鳄鱼夹地线形成大环天线拾取功率电感磁通，属测试方法假纹波',
      operatingPoint: '12V → 3.3V/2A 同步 Buck（真实设计纹波 ~24mVpp），测试时工程师使用了 15cm 长标准鳄鱼夹地线夹在 5cm 外板边 GND 上，且未开 20MHz 限宽',
      symptom: '板卡下游 16-bit ADC 与 PLL 均运行极度干净正常，但测试工程师提交的电源验收报告里 3.3V 纹波高达 260mVpp（尖刺频谱约 80MHz），要求硬件推倒重改整个电源！',
      hypotheses: [
        { text: '15cm 长鳄鱼夹地线与探针围成 ~40cm² 巨型单匝线圈，直接耦合功率电感与 SW 节点的高频交变磁场打出 260mVpp 感应假尖刺（测量伪影），真实电容端纹波很小', plausible: true },
        { text: '3.3V Buck 输出陶瓷电容全部漏焊导致真实纹波 260mVpp', plausible: true },
        { text: 'Buck 同步整流下管坏了引起 80MHz 高频尖刺', plausible: true },
        { text: '示波器内部损坏产生了 260mVpp 虚假噪声', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '“零信号自证伪法”：保持 15cm 长鳄鱼夹地线不动，把探头探针与鳄鱼地夹直接短接在一起（自己夹自己），悬停靠近 Buck 输出电容与电感上方 1cm 处观察示波器！',
          ref: '探针直接短接自身鳄鱼地夹',
          mode: '上电',
          instrument: '原 15cm 鳄鱼夹示波器探头（自短接环路试验）',
          reading: '即使探针与地夹物理死短接在一起（理论上只应是一条 0mV 死直线！），悬停在 Buck 附近示波器依然狂跳出 215mVpp 80MHz 尖刺！',
          evidence: '绝杀级自证伪实验！探针跟自己地夹短接都冒出 215mVpp，铁证如山证明屏幕上的尖刺是 15cm 地线磁环拾取的空间电磁耦合假象！',
          discriminating: true,
        },
        {
          point: '拔掉探头帽与 15cm 长鳄鱼地线，装上同轴短地弹簧（<5mm 最小环路），紧贴 3.3V 最终输出 MLCC 两端焊盘并开启电源纹波规范 20MHz 带宽限制重测',
          ref: '同一颗输出 MLCC 的 GND 焊盘',
          mode: '上电',
          instrument: '示波器 ×10/×1 同轴短地弹簧（AC 耦合，20MHz 限宽）',
          reading: '换短地弹簧紧贴输出电容两脚实测：3.3V 真实开关纹波仅 22mVpp（完全达标 < 35mVpp 规范！），尖刺噪音暴降 10 倍以上',
          evidence: '恢复规范同轴短地弹簧法后真实纹波立现为 22mVpp，彻底避免了一次毫无意义的电源大返工！',
          discriminating: true,
        },
        {
          point: '断电测输出 MLCC 电容是否存在且容值正常',
          ref: '输出 MLCC 两端',
          mode: '断电',
          instrument: '目视 + LCR 镊子',
          reading: '两颗 22µF X7R 焊盘饱满完好',
          evidence: '排除输出电容漏焊分支。',
          discriminating: false,
        },
        {
          point: '继续用 15cm 长鳄鱼夹地线，仅在 3.3V 输出端盲目狂并 5 颗 100µF 电容重测',
          ref: '远端板边 GND',
          mode: '上电',
          instrument: '长地线示波器探头',
          reading: '不管多焊多少颗电容，示波器上依然顽固显示 ~240mVpp 高频尖刺！',
          evidence: '这就是测试方法错误最坑人的地方：真实电源已经极好，但坏测量方法永远测不降！',
          discriminating: false,
        },
      ],
      causes: [
        '使用 15cm 长鳄鱼夹地线形成大磁环天线拾取了 Buck 开关近场磁通，产生了 260mVpp 测量伪影假尖刺，而非真实电源输出纹波超标',
        '3.3V 输出陶瓷电容漏焊',
        'Buck 下管损坏产生高频振荡',
        '示波器主机通道故障',
      ],
      correctCause: 0,
      fixes: [
        '制定并严格执行标准电源纹波测试 SOP：拆除鳄鱼地夹改用同轴短地弹簧（或 50Ω 同轴电缆直焊法）紧贴输出电容两端焊盘测量，AC 耦合开启 20MHz 带宽限制（测高频开关噪声另行全带宽+同轴法），每次怀疑高频尖刺必先做“探针短接自身地夹悬停”零点自检',
        '推倒现有正常 Buck 电源重新加装三阶笨重金属屏蔽盒与十颗电容',
        '把示波器垂直刻度拉大到 2V/div 让 260mVpp 看起来像一条直线',
        '直接放弃示波器，只用万用表交流档测电源纹波',
      ],
      correctFix: 0,
      retest: {
        condition: '改用标准同轴短地弹簧在 3.3V 输出 MLCC 两端复测，先做探针自短接悬停噪底核查，再测空载与 2A 满载纹波',
        question: '哪套“底噪自校 + 实测”流程才能出具具备工程公信力的电源纹波测试报告？',
        options: [
          '① 短地弹簧自短接贴近电感测得系统拾取底噪 < 4mVpp；② 贴近输出 MLCC 两脚测 20MHz 限宽纹波 <= 25mVpp（满载 2A）；③ 全带宽下高频共模尖刺亦清晰可控，附件记录探头型号与测点照片',
          '只要把示波器设成 1V/div 拍一张看不出毛刺的图即可归档',
          '只测空载时纹波 < 30mVpp，满载不测',
          '用长鳄鱼夹夹在电源机箱外壳上开启 100 次平均模式抹平尖刺',
        ],
        correctIndex: 0,
        rationale: '开启“多次平均模式”会人为抹除随机/非同步噪声掩盖真问题；唯有用最小环路同轴短地弹簧 + 先验自短接底噪，才能测出真实可信的电源纹波。',
      },
      formula: '法拉第电磁感应定律 V_ind = -dΦ/dt = M·(di/dt) ∝ A_loop × f_edge；15cm 鳄鱼地夹围成面积 ~40cm²，换 5mm 同轴短地弹簧后面积缩至 ~0.15cm²（骤降 260 倍！），感应伪影瞬间消失。',
      falsificationNote: '下游精密 ADC 毫无异常早已提示疑点；“探针自短接悬停”在开路 0V 下竟照出 215mVpp 尖刺，铁证测量环路伪影，换短地弹簧立刻还原真实 22mVpp。',
    };
  })(),

  // F095
  (() => {
    const fcBadMhz = 1 / (2 * Math.PI * 45 * 800e-12) / 1e6;
    const fcGoodGhz = 1 / (2 * Math.PI * 45 * 0.5e-12) / 1e9;
    return {
      domain: 'emc',
      title: '给 480Mbps USB 2.0 高速口加完 TVS 保护后，ESD 过了但电脑完全认不到设备',
      modelFamily: '高速差分线 TVS 结电容低通截止模型 f_-3dB = 1 / (2π · (Z_diff/2) · C_j)',
      branchTag: '错贴电源用大结电容 SMAJ5.0A（C_j≈800pF）替代 <1pF 高速 ESD 阵列抹平眼图',
      operatingPoint: 'USB 2.0 High-Speed 480Mbps 接口（90Ω 差分线，基频 240MHz），整改中刚补焊了两颗 5V ESD/TVS 器件',
      symptom: '未焊 D+/D- 保护管前 USB 2.0 高速传输跑满 38MB/s 极顺畅；为了过 ESD 焊上两颗 SMAJ5.0A 后，板子抗住了 ±15kV 静电，但插电脑立刻报“无法识别的 USB 设备”，高速通信彻底失联！',
      hypotheses: [
        { text: '电源用 SMAJ5.0A 结电容高达 ~800pF，在 45Ω 传输线上构成截止频率仅 4.4MHz 的巨型低通滤波器，把 480Mbps（240MHz 基频）差分方波直接削平抹成一团直流模糊波', plausible: true },
        { text: '两颗 SMAJ5.0A 击穿电压只有 5V 误把 0.4V 高速 USB 信号钳位了', plausible: false },
        { text: '焊接 TVS 时把 D+ 与 D- 焊盘连锡短路到 GND 了', plausible: true },
        { text: '电脑 USB 驱动刚好在焊完 TVS 后损坏了', plausible: true },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '断电测 D+/D- 对 GND 直流电阻（查是否连锡）及 LCR 1MHz 档测焊上的单颗保护管结电容 C_j',
          ref: 'GND / 器件两端',
          mode: '断电',
          instrument: '万用表 + LCR 电桥（1MHz）',
          reading: `D+/D- 对 GND 直流开路 >10MΩ（排除连锡短路与击穿！），但测得所焊 SMAJ5.0A 单颗结电容竟高达 810pF（对应 45Ω 线截止频率仅 ${fmt(fcBadMhz, 1)}MHz，衰减 240MHz 达 -35dB！）`,
          evidence: '一表抓出“810pF 巨型结电容”真凶，直接解释为何静态测阻完全正常、一跑 480Mbps 就全灭！',
          discriminating: true,
        },
        {
          point: '将两颗 SMAJ5.0A 替换为超低结电容高速专用 ESD 阵列（如 USBLC6-2SC6 / TPD2E2U06，C_j <= 0.6pF）后测 USB 高速眼图与 480Mbps 拷机传输',
          ref: 'D+ / D- 差分',
          mode: '上电',
          instrument: '高速差分示波器 + USB 压力拷机',
          reading: `更换 0.5pF 高速 ESD 后（f_-3dB ≈ ${fmt(fcGoodGhz, 1)}GHz），480Mbps 高速眼图张开饱满充沛，连续拷贝 5GB 数据 0 错误，同时完美通过 ±8kV 接触 ESD！`,
          evidence: '替换低容 ESD 瞬间恢复满速 480Mbps 并保住 ESD 防护，彻底证伪电脑驱动损坏。',
          discriminating: true,
        },
        {
          point: '未换 TVS 时，强迫主板降级跑 1.5Mbps 低速模式试试',
          ref: 'USB 枚举',
          mode: '上电',
          instrument: 'USB 协议分析仪',
          reading: '低速 1.5Mbps 低于 4.4MHz 截频竟偶尔能发出握手包，但一协商切入 480Mbps 高速立刻彻底丢失信号！',
          evidence: '完美呼应 4.4MHz 低通截止频率的物理边界计算。',
          discriminating: false,
        },
        {
          point: '用万用表二极管档检查 SMAJ5.0A 好坏',
          ref: '元件两端',
          mode: '断电',
          instrument: '万用表二极管档',
          reading: '正向 0.68V、反向 OL（完全完好）',
          evidence: '万用表完全测不出结电容超标，选高速接口保护管绝不能拿电源口大功率 TVS 凑数！',
          discriminating: false,
        },
      ],
      causes: [
        '高速 480Mbps USB 差分线错贴电源口用大结电容 SMAJ5.0A（800pF），形成 4.4MHz 低通滤波将 240MHz 高速眼图彻底抹平失联',
        '焊接 TVS 时造成 D+/D- 对地连锡短路',
        '5V TVS 错误钳位了 400mV 的 USB 差分信号',
        'PC 主机 USB 控制器驱动故障',
      ],
      correctCause: 0,
      fixes: [
        '高速数据口（USB 2.0/3.0、以太网、HDMI、MIPI）一律按速率核算最大允许结电容：USB 2.0 HS 选用专有超低容 ESD 阵列（C_j <= 1pF~3pF，优选 < 0.8pF 穿通封装），并保留原厂 90Ω 差分阻抗走线',
        '把 SMAJ5.0A 换成耐压更高的 SMAJ24A（结电容仍有数百 pF，照样抹平眼图且钳位压过高保不住 PHY！）',
        '干脆拆光所有 ESD 器件让高速口裸奔放弃静电防护',
        '把 USB 2.0 芯片强行锁死在 12Mbps 全速以下凑合用',
      ],
      correctFix: 0,
      retest: {
        condition: '换装 <= 0.6pF 穿通高速 ESD 阵列后，执行“USB 2.0 高速 480Mbps 眼图模板测试”与“±8kV 接触 / ±15kV 空气 ESD 双向复测”',
        question: '为什么高速接口防护验收必须同时做眼图（SI）与静电（EMC）两项复测？',
        options: [
          '低容 ESD 必须证明既不破坏高速信号完整性（480Mbps 眼图充沛无碰模板、5GB 传输零重传）又能在 ±8kV/±15kV 实弹放电下保住 PHY 不坏不死机',
          '只要通断档测 D+/D- 不短路、ESD 枪打不坏芯片即可',
          '只要低速 1.5Mbps 鼠标键盘能识别就说明 480Mbps 也完全没问题',
          '只测高速眼图不打 ESD，靠器件手册宣称 ±15kV 即可免测',
        ],
        correctIndex: 0,
        rationale: '高速接口防护永远是 SI（超低结电容与阻抗连续）与 EMC（低残压与低电感穿通泄放）的双目标验收。',
      },
      formula: `单端等效 45Ω 传输线并电容截止频率 f_-3dB = 1/(2π·45Ω·C_j)：800pF 时 f_-3dB = ${fmt(fcBadMhz, 1)}MHz << 240MHz（480Mbps 必死）；换 0.5pF 专有阵列后 f_-3dB = ${fmt(fcGoodGhz, 1)}GHz >> 240MHz。`,
      falsificationNote: '直流开路 >10MΩ 证伪连锡；1.5Mbps 偶发握手而 480Mbps 全灭叠加 LCR 测出 810pF，换 0.5pF 高速阵列秒过眼图与 ESD，铁证锁定结电容超标。',
    };
  })(),
];

// ============================================================================
// 9. 综合 System (5 题: F096 - F100)
// ============================================================================

const SYSTEM_CASES: RawCase[] = [
  // F096
  (() => {
    return {
      domain: 'system',
      title: '多轨 SoC/FPGA 板卡冷机偶发上电冲流 1.8A 芯片发烫死机，重拔插又正常',
      modelFamily: '多电源轨上电时序（Sequencing）违例触发寄生 SCR 闩锁模型',
      branchTag: '3.3V_IO 抢先 1.2V_CORE 35ms 上电（缺 PGOOD→EN 级联），触发跨域闩锁',
      operatingPoint: 'SoC/FPGA 双电源系统：1.2V_CORE（大容性软启动 40ms）与 3.3V_IO（LDO 快启 5ms），器件明确要求“1.2V_CORE 必须先于或同步于 3.3V_IO 上电，否则跨域寄生 SCR 易触发闩锁（Latch-up）”',
      symptom: '常温偶尔、低温冷机频繁出现：一上电整机电流不回落而是直接飙锁在 1.8A 限流，SoC 局部发烫且彻底无法启动；断电静置 10 秒再重开有时又完全恢复正常（正常电流仅 0.35A）。',
      hypotheses: [
        { text: '两路独立电源未做 PGOOD→EN 硬件时序联锁，3.3V_IO 仅 5ms 就冲顶，抢先 1.2V_CORE（40ms 慢起）达 35ms，在片内 IO/Core 隔离阱之间引发大电流寄生 SCR 闩锁', plausible: true },
        { text: '1.2V_CORE 滤波电容存在低温瞬间击穿短路，断电又自愈', plausible: true },
        { text: 'SoC 外部引导 Flash 在低温下读取校验出错死循环导致 1.8A 满载', plausible: true },
        { text: '3.3V 与 1.2V 是同一块板子供电，谁先上电谁后上电毫无区别', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '四通道示波器单次捕捉冷机上电瞬间：CH1=1.2V_CORE、CH2=3.3V_IO、CH3=总电流 I_in、CH4=复位 NRST',
          ref: '主板 GND',
          mode: '上电',
          instrument: '示波器四通道单次触发（10ms/div）',
          reading: '清晰抓拍：t=5ms 时 3.3V_IO 已达满幅 3.30V，而此时 1.2V_CORE 才刚爬到 0.25V（滞后高达 35ms！）；就在 t=12ms 时总电流突然陡峭跃升至 1.8A 限流死锁，即使随后 1.2V 爬升到位，芯片仍停在 1.8A 闩锁态且 NRST 始终为低！',
          evidence: 'NRST 还没释放（未跑一行 Flash 代码！）电流就冲到 1.8A 死锁，彻底证伪“Flash 读错死循环”；清晰拍到 3.3V 领先 1.2V 达 35ms 瞬间触发闩锁！',
          discriminating: true,
        },
        {
          point: '将 3.3V_IO 稳压器的 EN 引脚从主电源改接到 1.2V_CORE Buck 的开漏 PGOOD 引脚（强迫 1.2V 稳压到位后才允许 3.3V 开启），在 -20°C 低温连续冷启 50 次复测',
          ref: '主板 GND',
          mode: '上电',
          instrument: '示波器四通道 + 高低温箱',
          reading: '改 PGOOD→EN 硬件级联后，1.2V_CORE 稳至 1.20V 后延迟 2ms 才开启 3.3V_IO；-20°C 连续冷启 50 次 100% 稳态电流 0.35A、0 次 1.8A 闩锁死机！',
          evidence: '仅修改两轨硬件上电顺序就从高频闩锁变为 50/50 零故障，同时证伪 1.2V 电容低温击穿！',
          discriminating: true,
        },
        {
          point: '正常启动稳态（未触发闩锁时）测 1.2V 和 3.3V 电压',
          ref: 'GND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: '1.20V、3.30V 完美准确',
          evidence: '静态万用表永远抓不到毫秒级上电时序交叉违例，必须用四通道示波器单次捕捉冷启过程。',
          discriminating: false,
        },
        {
          point: '断电测 1.2V_CORE 与 3.3V_IO 对地电阻',
          ref: 'GND',
          mode: '断电',
          instrument: '万用表电阻档',
          reading: '均正常无静态死短路',
          evidence: '证实 1.8A 属于动态触发的寄生 SCR 闩锁（断电熄灭），而非静态硬短路。',
          discriminating: false,
        },
      ],
      causes: [
        '缺失多电源轨 PGOOD→EN 硬件时序联锁，3.3V_IO 领先 1.2V_CORE 高达 35ms 上电，违背 SoC 上电时序规范并触发片内寄生 SCR 闩锁锁定 1.8A 大电流',
        '1.2V 陶瓷电容低温间歇击穿自愈',
        '低温下外部引导 Flash 读错使 CPU 满载耗电 1.8A',
        '稳压芯片 EN 引脚虚焊',
      ],
      correctCause: 0,
      fixes: [
        '建立严格的硬件电源时序树：将 1.2V_CORE 的 PGOOD 级联驱动 3.3V_IO 的 EN（再由最终轨 PGOOD 延时释放系统 NRST），高复杂多轨板采用专用多通道电源时序控制器（如 LM3880）同步管控上电与掉电（Power-Down）顺序及快速放电泄放',
        '在软件启动代码里加延时先初始化核心再初始化 IO（上电时序发生在 CPU 取第一条指令之前，软件完全无能为力！）',
        '把总电源限流提高到 5A 企图强冲过去（会直接把闩锁的 SoC 炸裂冒烟！）',
        '仅在 3.3V 轨上加大散热片扛住 1.8A 电流',
      ],
      correctFix: 0,
      retest: {
        condition: '改版加入 PGOOD→EN 上电联锁与掉电泄放后，在 -20°C / +70°C 下执行 100 次完整上下电（含快速 50ms 抖动再上电！）四通道抓取全轨时序波形',
        question: '为什么多轨时序验收不仅要测常规冷启，还要专门测“断电 50ms 残压未放空立即再上电”？',
        options: [
          '若掉电时 3.3V 泄放慢于 1.2V，50ms 后立即重新合闸依然会出现 3.3V 残压高于 1.2V 的倒挂违例！复测须证明全温区正常冷启及快速重上电 100 次全程 1.2V 始终领先或合规同步 3.3V，0 次闩锁',
          '只需常温桌面看一次上电时 1.2V 比 3.3V 早 1ms 即可',
          '只要芯片有 1.8A 限流保护没烧坏，偶尔重启一下能进系统就算过关',
          '只需核对两路稳态直流电压都是 1.20V 和 3.30V 即可',
        ],
        correctIndex: 0,
        rationale: '多轨系统上电时序、掉电时序与快速重上电残压倒挂是三个同等致命的边界，必须靠 PGOOD 联锁 + 有源泄放 + 全温快速循环压测闭环。',
      },
      formula: '时序违例窗 Δt_seq = t_rise(1.2V, 40ms) - t_rise(3.3V, 5ms) = +35ms 倒挂（且 ΔV = V_IO - V_CORE 瞬间达 3.05V 远超片内钳位允许差值），触发寄生 PNPN 可控硅 SCR 闩锁直至断电归零。',
      falsificationNote: 'NRST 尚未释放即冲 1.8A 证伪软件/Flash 死循环；四通道首帧拍到 3.3V 领先 35ms 诱发电流阶跃，改 PGOOD→EN 硬件级联后 -20°C 50/50 零闩锁。',
      hwSwBoundary: '多电源轨上电时序完全先于 CPU 启动运行，必须 100% 用硬件 PGOOD/时序芯片约束，绝不可能靠固件修补。',
    };
  })(),

  // F097
  (() => {
    return {
      domain: 'system',
      title: '主控板断电重启后外设传感器集群失联，必须把跨板通信排线也拔插一次才能恢复',
      modelFamily: '跨板跨电源域通信线残压反灌与芯片 POR 复位门限死锁模型',
      branchTag: '独立供电的外设子板经 I2C/UART 通信线反灌主控 3.3V 至 1.85V，阻断干净 POR 冷复位',
      operatingPoint: '主控板（独立开关控 3.3V）通过非隔离 10 芯排线连向常电 5V 传感器子板（子板含 4.7kΩ 上拉与常高 UART TX/SPI CS），主控断电时被反灌撑在 1.85V（高于某些外设 1.2V 掉电复位门槛 PDR）',
      symptom: '运维远程切断主控板总电源开关 10 秒再合闸重启，主控 MCU 虽勉强重启，但板上挂接的无线模组与精密传感器全部无应答失联；唯有人工把跨板通信排线拔下 3 秒再插回，整机才彻底复活。',
      hypotheses: [
        { text: '常电的传感器子板经未隔离通信线持续向断电的主控板 3.3V 轨反灌电流，将其撑在 1.85V 残压，导致板载外设芯片跌不出内部 PDR 掉电复位门槛（如 <0.8V）而陷入亚稳态半死锁', plausible: true },
        { text: '主控板总电源开关断电 10 秒后电容依然靠自身存电撑在 1.85V', plausible: true },
        { text: '通信排线接插件接触氧化，拔插摩擦了一下接触变好了', plausible: true },
        { text: '软件重启前没有发关机指令所以外设拒绝重新连接', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '拉断主控板电源开关，保持通信排线插着等待 30 秒，测主控 3.3V 轨及各通信线对地电压；再只拔掉子板电源（不动排线触点！）观察主控 3.3V 变化',
          ref: '主控板 GND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: '排线插着等 30 秒主控 3.3V 死死撑在 1.85V 纹丝不动（证伪自身电容放不完电！），子板来的 TX/CS 线测得 2.40V；随后根本不碰排线接头，仅切断子板供电瞬间，主控 3.3V 立刻跌至 0.00V，再重开主控全部外设 100% 复活！',
          evidence: '不动排线接插件仅断子板供电即 100% 复活，彻底证伪“接插件氧化靠拔插擦亮”，铁证锁定跨板常电通信线反灌撑住 1.85V 阻断外设冷复位！',
          discriminating: true,
        },
        {
          point: '示波器慢扫捕捉远程重启循环（断主电 10 秒→合闸）期间板载失联外设芯片的 VDD 波形，核对其手册 POR 释放/重新触发最低电压要求',
          ref: '外设芯片 GND',
          mode: '上电',
          instrument: '示波器 + 外设 Datasheet',
          reading: '外设芯片手册要求彻底复位必须 VDD 跌至 <= 0.3V 并维持 >= 10ms；实测远程断电全过程其 VDD 最低只落到 1.85V 从未进过 POR 复位区，内部状态机彻底卡死！',
          evidence: '精准解释为何芯片半死不活必须拔排线归零才能彻底 POR 复活。',
          discriminating: true,
        },
        {
          point: '测量主控板总开关后端电源输入电压',
          ref: '主控板 GND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: '主电源入口已彻底归零 0.00V',
          evidence: '排除总开关未关断。',
          discriminating: false,
        },
        {
          point: '不改硬件只把主控停电等待时间从 10 秒加长到 10 分钟',
          ref: '主控板 3.3V',
          mode: '上电',
          instrument: '万用表',
          reading: '10 分钟后 3.3V 依然稳稳停在 1.85V，外设照样失联',
          evidence: '只要反灌源常在，等一辈子也放不到 0V！',
          discriminating: false,
        },
      ],
      causes: [
        '常电外设子板经非隔离通信线向断电主控 3.3V 轨持续反灌出 1.85V 幽灵残压，使板载外设无法跌破 <=0.3V 的上电复位 POR 门槛而卡死在亚稳态',
        '跨板排线插针氧化接触不良',
        '主控大电容放电时间超过 10 秒',
        '固件忘记发关机休眠指令',
      ],
      correctCause: 0,
      fixes: [
        '在跨电源域排线接口全面加装支持 I_off 断电真高阻隔离的双向总线缓冲器/数字隔离器（如 SN74LVCxT45 / PCA9517A / 数字隔离器），确保任一板断电时通信线零反灌电流、断电轨 100ms 内归零 < 0.1V，并为关键外设引出独立硬件复位脚或可控负载开关',
        '把远程重启等待时间延长到 2 分钟',
        '给排线插头全部换成更贵的镀金插针（消除不了任何反灌！）',
        '在主控 3.3V 轨上硬焊一颗 20Ω 水泥功率电阻长期发热耗电拉低残压（白白多耗 0.5W 且大电流继续烘烤片内 ESD 二极管！）',
      ],
      correctFix: 0,
      retest: {
        condition: '跨板接口换装 I_off 缓冲/数字隔离器后，保持子板常电全速发数，对主控板执行 50 次远程断电 2 秒→合闸重启，同步监测主控 3.3V 最低谷值与外设恢复率',
        question: '哪组系统级复测指标证明彻底根治跨板反灌死锁？',
        options: [
          '子板常电不断且保持发数时，主控一断电 3.3V 轨在 50ms 内彻底归零 <= 0.05V（远低于 0.3V POR 要求），反灌漏流 < 10µA；50 次远程断电重启所有无线与传感器外设 100% 正常在线',
          '拔掉跨板排线时主控 3.3V 跌至 0V 即可验收',
          '只要插着排线时残压从 1.85V 降到 1.1V 就算改善达标',
          '把两块板合并成同一个物理开关且不再测试单板独立断电故障',
        ],
        correctIndex: 0,
        rationale: '多板系统里凡是存在独立上下电或热插拔可能的接口，必须用 I_off/隔离器件物理切断反灌，并以“对端常电发数时本端断电彻底归零 < 0.1V”为验收金标。',
      },
      formula: 'POR 冷复位判据：V_rail_off <= V_POR_reset(0.3V)；未加 I_off 时多根通信线并联反灌 I_total≈8mA 将断电轨顶在 1.85V >> 0.3V，阻断全部芯片内部 POR 状态机复位。',
      falsificationNote: '不动排线触点仅关子板供电主控立刻归零复活，一次性证伪接插件氧化与电容储电；对照手册 0.3V POR 门槛与 1.85V 实测残压锁定跨板反灌死锁。',
      hwSwBoundary: '硬件加 I_off 隔离确保断电彻底归零归位；同时外设若引出硬件 RESET 引脚受 MCU 可控，软件也可在异常时执行二次硬复位双保险。',
    };
  })(),

  // F098
  (() => {
    const dvBus = 6.0 * 0.9; // 6A inrush across 0.9 ohm wire+path -> 5.4V drop!
    const vMinBus = 24.0 - dvBus;
    return {
      domain: 'system',
      title: '24V 工业控制器一吸合主泵电磁阀 MCU 就瞬间重启，单测 MCU 或单测主泵皆正常',
      modelFamily: '共享输入路径阻抗瞬态压降耦合模型 ΔV = ΔI_surge · (R_wire + R_path)',
      branchTag: '电磁阀 6A 启涌电流经细长共享电源路径拉塌母线 5.4V 引发后级欠压复位',
      operatingPoint: '24V 供电经 3m 电源进线同时为 6A 脉冲主泵电磁阀与控制区 24V→3.3V Buck 供电',
      symptom: '断开主泵电磁阀时 MCU 稳跑一周零重启；拿独立电源单独驱动主泵吸合也毫无问题；但合在同一路 24V 进线后，每当 MCU 发指令吸合电磁阀，5ms 内 MCU 必定瞬间掉电重启！',
      hypotheses: [
        { text: '电磁阀吸合 6A 冲击电流流过 0.9Ω 共享进线与入口保护阻抗，将板端 24V 母线瞬间拉塌 5.4V 跌至 18.6V，触穿控制区 Buck 的 19.5V UVLO 欠压门槛造成 3.3V 断电与 MCU 复位', plausible: true },
        { text: '电磁阀吸合瞬间产生的关断反电动势串进了 MCU', plausible: false },
        { text: '驱动电磁阀的 MOSFET 漏源击穿把 24V 直接对地死短路了', plausible: true },
        { text: 'MCU 固件看门狗刚好在驱动电磁阀那条指令后溢出复位', plausible: true },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '电磁阀发出吸合指令瞬间，四通道示波器同屏单次捕捉：板端 24V、3.3V 轨、NRST/复位标志、总入口电流 I_in',
          ref: '主板 GND',
          mode: '上电',
          instrument: '示波器四通道单次触发（5ms/div）',
          reading: `吸合瞬间 I_in 冲至正常启动电流 6.0A（排除 MOSFET 死短路！），板端 24V 同步瞬间跌落 ${fmt(dvBus, 1)}V 形成 18.6V 深坑（持续 15ms），在跨过 19.5V 瞬间控制区 Buck 关闭使 3.3V 跌至 1.9V、触发 BOR/NRST 重启！读 MCU 复位源寄存器显示 BORRSTF=1（欠压复位，非 IWDGRSTF 看门狗！）`,
          evidence: '四通道波形叠加 MCU 复位源寄存器 BORRSTF=1（不是看门狗！），一举锁定母线瞬态跌落触发控制轨欠压掉电复位！',
          discriminating: true,
        },
        {
          point: '在控制区 24V→3.3V Buck 入口前串联隔离防倒流肖特基二极管 + 局部储能大电解（如 470µF/50V）且放宽控制 Buck UVLO 至 12V（保持细长主线与电磁阀不变）复测吸合瞬间',
          ref: '控制区 Buck 输入端与 3.3V',
          mode: '上电',
          instrument: '示波器双通道',
          reading: '电磁阀吸合时功率主母线照样跌到 18.6V，但隔离二极管挡住储能电容不向电磁阀倒泄，控制区 Buck 输入稳在 22.8V、3.3V 纹丝不动 3.30V，连打 200 次主泵吸合 0 重启！',
          evidence: '局部二极管防倒泄+储能电容+合理宽压控制 Buck 彻底隔离了功率冲击，100% 证实共享母线瞬态跌落机理。',
          discriminating: true,
        },
        {
          point: '万用表直流档测稳态下板端 24V 电压',
          ref: 'GND',
          mode: '上电',
          instrument: '万用表直流档',
          reading: '稳态 23.8V（完全捕捉不到 15ms 的 18.6V 深跌坑！）',
          evidence: '再次印证瞬态系统重启必须用示波器单次触发同屏抓母线、控制轨与电流，万用表纯属盲人摸象。',
          discriminating: false,
        },
        {
          point: '核查 MCU 复位源标志寄存器 RCC_CSR',
          ref: 'SWD / 串口启动日志',
          mode: '上电',
          instrument: '固件启动日志',
          reading: '每次重启均明确上报 BOR/POR 欠压复位标志，从未触发软件看门狗 IWDG',
          evidence: '清晰划定硬件供电跌落 vs 软件看门狗复位的界线。',
          discriminating: false,
        },
      ],
      causes: [
        '电磁阀 6A 吸合冲击电流在 0.9Ω 共享进线阻抗上产生 5.4V 瞬态压降（跌至 18.6V），直接触穿控制区 Buck 的 19.5V UVLO 门限导致 3.3V 塌陷与 MCU 欠压复位',
        '电磁阀在吸合瞬间发出高压反电动势串死 MCU',
        '驱动 MOSFET 漏源击穿造成 24V 短路',
        '软件看门狗定时器溢出重启',
      ],
      correctCause: 0,
      fixes: [
        '实施“功率母线与控制供电去耦隔离”：缩短加粗主电源进线降内阻 + 控制区 24V→3.3V 采用宽输入范围 Buck（将 UVLO 下移至 10~12V）+ 控制区前端加防倒灌肖特基二极管配合局部储能电容（仅给控制小电流保电，不向电磁阀倒泄）',
        '仅在主 24V 电磁阀入口处并 1 颗 47µF 小电容（瞬间就被 6A 电磁阀抽干，根本撑不住 15ms！）',
        '把 MCU 的硬件欠压保护 BOR 关闭防止重启（会引发低压跑飞写花 Flash，更危险！）',
        '拆掉电磁阀续流二极管减少负载电流',
      ],
      correctFix: 0,
      retest: {
        condition: '改版隔离控制电源分支（防倒泄二极管+储能电容+宽压 UVLO=12V）后，在最低电池/电网输入 20V + 同时启动全部大功率执行器（最高涌流边界）下连续 200 次通断复测',
        question: '为什么控制区前必须串“防倒灌二极管”再接局部储能电容，且复测如何卡最坏边界？',
        options: [
          '不加防倒灌二极管时，功率母线一塌陷，控制区储能电容的能量会倒流给 6A 电磁阀 1ms 内抽空；加二极管锁定局部储能专供控制区，20V 最低输入叠加全部执行器并发冲击下 3.3V 波动 < 30mV、200 次 0 重启且 BOR 标志全 0',
          '只要桌面 24V 短粗线单测一次主泵吸合不重启即可出厂',
          '把控制区储能电容直接并在电磁阀焊盘旁边效果完全一样',
          '关闭 MCU 欠压复位功能不让它重启就算验收合格',
        ],
        correctIndex: 0,
        rationale: '隔离二极管（或理想二极管）+ 局部储能电容组成控制区“防塌陷单向保电岛”，是工控与汽车冷启动抗母线跌落的经典系统架构。',
      },
      formula: `共享进线压降 ΔV = I_surge × R_bus = 6.0A × 0.90Ω = ${fmt(dvBus, 1)}V → 板端骤跌至 ${fmt(vMinBus, 1)}V < UVLO(19.5V)；加防倒流二极管+470µF 为 3.3V/0.1A 控制区供电，假定储能侧电流 20mA，15ms 跌落仅 ΔV = I·Δt/C = 0.02A×15ms/470µF ≈ 0.64V，需复核二极管压降、ESR、有效容量与输入下限。`,
      falsificationNote: '吸合仅 6A 且 RCC_CSR 报 BOR 证伪死短路与看门狗；吸合不会出关断反冲；四通道拍到 18.6V 触发控制 Buck 关断，加防倒流保电岛瞬间 200/200 零重启。',
      hwSwBoundary: '读取 MCU 复位源寄存器（BOR/POR vs IWDG vs WWDG vs PINRST）是区分“硬件掉电复位”与“软件跑飞看门狗”的第一步黄金手段。',
    };
  })(),

  // F099
  (() => {
    return {
      domain: 'system',
      title: 'ATE 自动化治具刚下压待测板即报过流跳闸，取下来手工脱机单测该板却 100% 合格',
      modelFamily: 'ATE 治具带电插拔“先地后电再信号”时序与 Phase 1 冷态门禁模型',
      branchTag: '治具带电热压合且接地探针未加长，电源针先接触致浮地反灌及无冷测强送电',
      operatingPoint: '产线 ATE 气动针床治具（测试 24V 主板与多路 3.3V IO 探针），所有弹簧探针等长且气缸下压期间治具 24V 电源与外部测试仪器处于常通带电态，测试序列未先做冷态断电阻值检查',
      symptom: '手工把板子放桌上接好线再开电源，100 块板 100% 合格；一放进高速气动 ATE 治具下压测试，竟有 35% 的良品在压合瞬间触发治具过流跳闸，甚至偶发打伤通信口 ESD 二极管！',
      hypotheses: [
        { text: '气动针床在带电状态下热压合，且 GND 探针未做加长先接触，微小倾斜使 24V 电源针/信号针早于 GND 针接触 5ms，加上金属弹针接触弹跳，导致大电流经信号针倒灌进浮空板卡触发过流并伤口', plausible: true },
        { text: '这 35% 的主板本身存在间歇性隐蔽短路故障', plausible: true },
        { text: 'ATE 气缸下压力太大把正常主板压变形导致内层微裂纹', plausible: true },
        { text: 'ATE 测试程序跑得太快，延时加长就能解决带电下压瞬间跳闸', plausible: false },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '修改 ATE 测试状态机为严格断电下压序列（气缸完全压紧到位微动开关确认稳定 100ms → Phase 1 断电冷态测各轨对地阻值 → 再程控合闸 24V 上电 → 测完先断电泄放再抬缸），复测同一批 100 块板',
          ref: 'ATE 测试工位',
          mode: '上电',
          instrument: 'ATE 程控序列修改 + 100 片批量对比',
          reading: '改为严格“压紧锁位后→冷态测阻→程控送电→断电泄放→抬缸”序列后，同一批曾 35% 跳闸的板卡瞬间转为 100/100 一次通过，0 过流、0 伤片！（彻底证伪板卡隐蔽短路与压变形内层短路！）',
          evidence: '不改气缸压力、不换主板，仅取消“带电热压合”改为压紧到位后再程控送电，35% 误跳与损板瞬间清零！',
          discriminating: true,
        },
        {
          point: '在原故障带电热压合状态下，示波器高速捕捉气缸压合瞬间 24V 针、GND 针与 UART 信号针的接触时序与接触弹跳',
          ref: '治具大地参考',
          mode: '上电',
          instrument: '示波器四通道单次触发',
          reading: '清晰拍到 24V 探针早于 GND 针接触达 4.2ms 且伴随 6 次机械弹跳毛刺，期间 24V 电流被迫借道 3.3V UART 通信针与保护二极管回地形成剧烈过流尖峰！',
          evidence: '高速抓拍还原“先电后地”反灌凶案现场，精确解释为何既误报过流又偶发暗伤通信口！',
          discriminating: true,
        },
        {
          point: '量测治具内电源针、GND 针与信号针顶面高度差',
          ref: '治具针床',
          mode: '断电',
          instrument: '深度游标卡尺',
          reading: '所有探针高度齐平（GND 针未比电源/信号针加长 1~2mm）',
          evidence: '物理核实治具机械设计缺乏“先地后电再信号”分级针长安全冗余。',
          discriminating: false,
        },
        {
          point: '直接调高治具 24V 过流保护限流值从 3A 改到 10A 强行吞掉下压跳闸',
          ref: 'ATE 程控电源（危险操作！）',
          mode: '上电',
          instrument: '放大限流值（危险误操作）',
          reading: '操作被安全门禁拦截',
          evidence: '带电先电后地反灌时调大限流到 10A 不会治好问题，反而会把原本仅触发跳闸的板子直接成批炸毁烧穿信号口与芯片！',
          discriminating: false,
          hazardous: '严禁通过盲目调大 ATE 限流值来掩盖治具下压过流跳闸！这会将浮地反灌的暗伤直接升级为批量烧毁客户主板。',
        },
      ],
      causes: [
        'ATE 气动治具带电热压合且 GND 探针未加长先接触，压合倾斜和弹跳致 24V 针早于 GND 针导通，迫使大电流经通信信号针倒灌触发过流并损伤端口',
        '35% 的良品主板存在隐蔽内层短路',
        '气缸下压压力过大把 PCB 压裂',
        '治具软件判定过流延迟太短',
      ],
      correctCause: 0,
      fixes: [
        '硬件+测控软件双闭环整改：① 治具强控“到位锁紧后才允许程控上电、测试完成及任何异常 finally 必先 OUTP OFF 断电泄放再抬缸”；② Phase 1 强制先执行断电冷态对地阻值安全门禁拦截真短路板；③ 物理上将 GND 弹簧针设计比电源/信号针加长 1.5mm 作为机械兜底防呆',
        '把治具 24V 电源保护限流提高到 10A 跳过瞬间尖峰',
        '在气缸气压阀上把下压速度调慢 5 倍依然保持带电热压合（缓慢接触拉弧弹跳时间更长，烧片更惨！）',
        '拆掉治具里的全部信号口探针只测电源',
      ],
      correctFix: 0,
      retest: {
        condition: '实施“压紧到位微动确认 → Phase 1 冷态短测门禁 → 程控限流送电 → 异常/结束 finally 强制断电泄放 → 抬缸”+ 加长 GND 针后，连续跑 500 次良品与故意注入 5 块短路故障板验证',
        question: '哪套产线级 ATE 验证结果才算真正通过安全与良率门禁？',
        options: [
          '示波器确认压合/抬缸全程电源轨严格为 0.00V 零带电弹跳；500 次良品 100% 一次过测、0 误跳、0 暗伤；5 块短路故障板 100% 在 Phase 1 冷态门禁即被精准拦截（未发一毫瓦强电）',
          '只要把限流调高后 100 块良品不再报警跳闸即可上线',
          '只要测通 10 块良品，不需要用已知短路坏板验证拦截安全门禁',
          '允许带电抬缸，只要压合时是断电的就行',
        ],
        correctIndex: 0,
        rationale: '专业 ATE 自动化测试铁律（OpenHTF 安全架构）：断电机械压合 → Phase 1 冷态阻值熔断门禁 → 程控送电 → `finally` 绝对保障断电泄放后再开盖，既保良率又绝不炸治具和主板！',
      },
      formula: '接触时序物理约束：t_contact(GND) < t_contact(PWR/SIG) 且上电激励必须严格滞后于机械稳定锁位 t_power_on > t_clamp_settle + t_cold_short_check，彻底消除浮地倒灌路径。',
      falsificationNote: '保持原气缸压力和同批主板，仅改断电压紧后再送电即让 35% 跳闸瞬间归零，证伪板卡坏与压裂；高速单次抓拍证实 24V 早于 GND 接触 4.2ms 经信号针倒灌。',
      hwSwBoundary: '治具机械分级探针长短（硬件兜底）+ ATE 测控状态机到位联锁与 `finally: OUTP OFF` 强制断电泄放（软件强控），软硬件协同缺一不可。',
    };
  })(),

  // F100
  (() => {
    const dI = phys.buckDeltaI(12, 3.3, 4.7, 500);
    const rip25 = phys.buckRippleMv(dI, 0.015, 22, 500);
    const rip70 = phys.buckRippleMv(dI, 0.08, 4.5, 500); // Y5V drops -80% under 70C + 3.3V DC bias -> 22uF collapses to ~4.5uF & loop destabilizes -> ~380mVpp!
    return {
      domain: 'system',
      title: '工业控制一体机 25°C 全项合格，进 70°C 老化房满载 30 分钟后 485 丢帧并偶发重启',
      modelFamily: '多物理场高温降容-纹波恶化-环路失稳-BOR 耦合综合故障树模型',
      branchTag: 'Buck 输出电容误用 Y5V 介质在 70°C+3.3V 偏压下降容 -80% 引发纹波振荡耦合 BOR 复位',
      operatingPoint: '12V → 3.3V/2A 同步 Buck（fsw=500kHz，L=4.7µH，输出 22µF MLCC）+ MCU + RS485，进入 70°C 老化房满载烤机',
      symptom: '常温 25°C 下电源纹波 28mVpp、485 通信零丢帧、烤机 24 小时完美；一进 70°C 老化房运行 30 分钟后，系统先出现 485 间歇错帧，随即 MCU 频繁无规律重启。',
      hypotheses: [
        { text: 'Buck 输出电容错用劣质 Y5V 介质（且耐压仅 6.3V 直流偏压严重），在 70°C 高温叠加 3.3V 偏压下有效容值暴跌 -80% 仅剩 ~4.5µF，触发环路剧烈纹波振荡，谷值跌穿 2.7V BOR 引起 MCU 复位与通信断帧', plausible: true },
        { text: '70°C 高温下外部 8MHz 晶振停振导致 485 频偏丢帧并触发看门狗重启', plausible: true },
        { text: '70°C 下 RS485 收发器芯片过热失灵拖垮整个系统', plausible: true },
        { text: 'MCU 固件里藏了 30 分钟后才触发的内存泄漏 Bug', plausible: true },
      ],
      trueHypothesisIndex: 0,
      probes: [
        {
          point: '70°C 老化房故障复现瞬间，执行系统级“先复位源+先电源+再时钟+再通信”正交证伪四联测：读 RCC_CSR 复位标志 + 同屏短地弹簧抓 3.3V 纹波 + MCO 时钟频率',
          ref: '主板 GND / 串口诊断口',
          mode: '上电',
          instrument: '高温引出线示波器 + 诊断日志',
          reading: `① RCC_CSR 明确报 BORRSTF=1（欠压复位，排除纯软件内存泄漏与看门狗！）；② MCO 稳锁 8.000MHz（排除晶振停振！）；③ 惊人发现：常温仅 ${fmt(rip25, 0)}mVpp 的 3.3V 轨在 70°C 竟然暴涨失稳到 580mVpp 剧烈振荡，谷值频频扎穿 2.7V BOR 红线（直接把 MCU 与 485 一起打乱！）`,
          evidence: '正交四联测一次排除固件泄漏、晶振停振、单独 485 芯片损坏三个分支，将综合系统故障死死锁进“70°C 高温下 3.3V Buck 电源环路崩塌”！',
          discriminating: true,
        },
        {
          point: '常温下拆下 3.3V 输出那颗 22µF 0603 电容放 LCR 温箱治具（加 3.3V 直流偏压 + 70°C 加热）测真实有效容值，并替换为两颗 22µF 1206 X7R/16V 复测 70°C 老化房',
          ref: '电容两端 / 70°C 老化房',
          mode: '断电',
          instrument: '带 DC Bias LCR + 70°C 老化复测',
          reading: `原降本贴片 0603 Y5V/6.3V 在 25°C 零偏压测得 21.8µF，但 70°C+3.3V 偏压下暴跌至仅 4.3µF（衰减 -80%，单纹波激增并破坏补偿极点致 ${fmt(rip70, 0)}mV+ 振荡！）；换用 1206 X7R/16V 后，70°C 老化房满载 4 小时 3.3V 纹波稳在 24mVpp、485 零错帧、0 重启！`,
          evidence: '定位“常温零偏压正常、高温加偏压降容 -80%”的 Y5V/低耐压小封装 MLCC 复合陷阱，更换高耐压大封装 X7R 一劳永逸治愈全部系统症状。',
          discriminating: true,
        },
        {
          point: '常温 25°C 仅用普通万用表电容档（零偏压）测这颗 22µF 电容',
          ref: '电容两端',
          mode: '断电',
          instrument: '普通万用表电容档',
          reading: '显示 21.8µF（完美达标，极具欺骗性！）',
          evidence: '普通万用表既无直流偏压又无高温环境，永远抓不出 Y5V/X5R 小封装 MLCC 在真实工况下的断崖式降容！',
          discriminating: false,
        },
        {
          point: '在 70°C 老化房里不测电源，盲目先换一颗新 RS485 芯片和重写软件通信重试逻辑',
          ref: '主板',
          mode: '上电',
          instrument: '盲目试错',
          reading: '换完 485 依然在 30 分钟后持续丢帧并伴随随机重启',
          evidence: '综合多现象故障（通信丢帧 + MCU 重启）必须优先抓底层的电源轨与复位源，切忌“头疼医头”只盯表层通信口。',
          discriminating: false,
        },
      ],
      causes: [
        '降本错用 0603/6.3V Y5V 陶瓷电容作 3.3V Buck 输出电容，在 70°C 高温叠加 3.3V 直流偏压下有效容值骤降 -80% 至 4.3µF，引发开关环路纹波振荡并扎穿 2.7V BOR 导致 MCU 重启与 485 错帧',
        '70°C 高温下 8MHz 晶振停振引发频偏与看门狗复位',
        'RS485 收发器在 70°C 高温失效',
        '固件存在 30 分钟才爆发的内存泄漏 Bug',
      ],
      correctCause: 0,
      fixes: [
        '禁止在开关电源环路与精密模拟电路中使用 Y5V/Z5U 介质电容；替换为温度特性稳定且直流偏压余量足的大封装 X7R/X7S 电容（如 2×22µF 1206/16V X7R，对应网表审计 R12 耐压降额理念），在 BOM 审批中锁死介质等级与偏压曲线核验',
        '在软件里增加 485 重传次数并在重启后自动隐藏告警',
        '换成 47µF 但仍为 0402/6.3V Y5V 介质的小封装电容（高温加偏压同样断崖降容！）',
        '给产品说明书标明“严禁在超过 40°C 环境使用”回避问题',
      ],
      correctFix: 0,
      retest: {
        condition: '换装 2×22µF 1206/16V X7R 并锁定 BOM 介质规范后，在 -20°C 低温与 +85°C 高温全满载执行 8 小时老化房压力测试（含阶跃负载+485 满负荷轮询）',
        question: '为什么系统综合验收必须覆盖“-20°C 到 +85°C 全温区 + 电源纹波 + 复位源 + 业务误码率”联合判据？',
        options: [
          'MLCC 的温度特性与直流偏压、环路相位裕度、晶振起振和 BOR 门槛共同构成系统最窄木桶；复测须全温区 8 小时 3.3V 纹波 <= 35mVpp、阶跃单调收平、RCC_CSR 复位计数=0、485 连续百万帧 0 错帧',
          '只要常温 25°C 下普通万用表测电容 22µF 且跑 1 小时不重启即可',
          '只要 70°C 下 MCU 不重启，允许 485 丢 5% 的帧靠重传补救',
          '只测 70°C 空载纹波正常，不需带满载 2A 与全速通信压测',
        ],
        correctIndex: 0,
        rationale: '真正的硬件系统验收绝不是单模块静态打勾，而是把最恶劣温度、最大偏压、满载瞬态和业务误码放进同一场压力烤机里联合证伪。',
      },
      formula: `ΔIL = 3.3×(1-3.3/12)/(4.7µH×500kHz) = ${fmt(dI, 2)}A；25°C 22µF X7R 纹波≈${fmt(rip25, 0)}mVpp；Y5V(6.3V) 在 70°C+3.3V 偏压下 C_eff 骤降至 4.3µF（-80%），既把容性纹波推高 5 倍以上，又使 LC 固有频率约升至原来的 2.26 倍。580mVpp 是题设模拟观察，不能只靠纹波公式得到，须复核补偿与环路响应。`,
      falsificationNote: '综合故障排障黄金顺序“先查复位源 RCC_CSR → 查底盘电源 → 查时钟 MCO → 再查通信业务”：一招排净固件泄漏、晶振停振与 485 坏，带温带偏压 LCR 实测揭穿 Y5V 降容 -80% 真凶。',
      hwSwBoundary: '硬件底层电源纹波崩塌常会同时伪装成软件死机和通信协议丢包；学会读 MCU 复位源寄存器 + 测高温带载电源纹波，可避免陷入数周无休止的软件/通信盲查。',
    };
  })(),
];

// ============================================================================
// 汇聚全部 100 题（F001 - F100）并导出确定性洗牌、评测与压缩持久化编解码器
// ============================================================================

const ALL_RAW_CASES: RawCase[] = [
  ...POWER_CASES,
  ...MOS_CASES,
  ...MCU_CASES,
  ...COMM_CASES,
  ...ADC_CASES,
  ...OPAMP_CASES,
  ...PCB_CASES,
  ...EMC_CASES,
  ...SYSTEM_CASES,
];

export const FAULT100_CASES: readonly Fault100Case[] = ALL_RAW_CASES.map((raw, idx) => {
  const num = String(idx + 1).padStart(3, '0');
  return {
    ...raw,
    id: `F${num}`,
    index: idx,
    simulationTag: `教学模拟 · ${raw.modelFamily}`,
  };
});

export const FAULT100_BY_ID: Readonly<Record<string, Fault100Case>> = (() => {
  const map: Record<string, Fault100Case> = Object.create(null);
  for (const item of FAULT100_CASES) {
    map[item.id] = item;
  }
  return map;
})();

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function fnv1a32(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * 确定性洗牌索引：同一 (caseId, field, variation) 返回稳定排列；
 * 重练时 variation + 1 会切换为不同排列（消除背选项位置习惯）。
 */
export function shuffledIndices(
  caseId: string,
  field: 'hypo' | 'probe' | 'cause' | 'fix' | 'retest',
  length: number,
  variation = 0,
): number[] {
  const arr: number[] = [];
  for (let i = 0; i < length; i += 1) arr.push(i);
  if (length <= 1) return arr;

  const permute = (seedOffset: number): number[] => {
    const out = arr.slice();
    let state = fnv1a32(`${caseId}:${field}:${variation}:${seedOffset}`) || 1;
    for (let i = out.length - 1; i > 0; i -= 1) {
      // xorshift32
      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;
      const j = (state >>> 0) % (i + 1);
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  };

  let candidate = permute(0);
  // 保证 variation > 0 时尽可能与上一轮排列不同，且尽量不退化为 0,1,2,3 原始顺序
  if (variation > 0) {
    const prev = shuffledIndices(caseId, field, length, variation - 1);
    for (let tries = 1; tries <= 6; tries += 1) {
      const sameAsPrev = candidate.every((v, i) => v === prev[i]);
      if (!sameAsPrev) break;
      candidate = permute(tries);
    }
  } else {
    for (let tries = 1; tries <= 4; tries += 1) {
      const isIdentity = candidate.every((v, i) => v === i);
      if (!isIdentity) break;
      candidate = permute(tries);
    }
  }
  return candidate;
}

export function createEmptyFault100Entry(id: string): Fault100Entry {
  return {
    id,
    status: 'idle',
    hypotheses: [],
    hyposLocked: false,
    probes: [],
    cause: null,
    fix: null,
    retest: null,
    variation: 0,
    attempts: 0,
    misses: 0,
    updatedAt: '',
  };
}

function parseIndexList(raw: string, maxExclusive: number): number[] {
  if (!raw || raw === '-') return [];
  const seen = new Set<number>();
  for (const part of raw.split(',')) {
    if (!/^\d+$/.test(part)) continue;
    const n = Number(part);
    if (Number.isInteger(n) && n >= 0 && n < maxExclusive) {
      seen.add(n);
    }
  }
  return Array.from(seen).sort((a, b) => a - b);
}

function parseSingleIndex(raw: string, maxExclusive: number): number | null {
  if (!raw || raw === '-' || !/^\d+$/.test(raw)) return null;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 0 && n < maxExclusive ? n : null;
}

function parseBoundedInt(raw: string, max: number): number {
  if (!raw || !/^\d+$/.test(raw)) return 0;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(max, Math.floor(n));
}

function statusFromCode(code: string): Fault100Status {
  if (code === 'p') return 'passed';
  if (code === 'w') return 'wrong';
  if (code === 'i') return 'in_progress';
  return 'idle';
}

function statusToCode(status: Fault100Status): string {
  if (status === 'passed') return 'p';
  if (status === 'wrong') return 'w';
  return 'i';
}

function sanitizeDate(raw: string): string {
  if (!raw || raw === '-') return '';
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : '';
}

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * 解析持久化 record: string[]（严格容错、无原型污染、只认合法 F001..F100）。
 * 行格式（约 40~55 字符，远低于 300 字符上限）：
 *   F001|1|<st>|<hypos>|<probes>|<cause>|<fix>|<retest>|<var>|<att>|<miss>|<locked>|<date>
 */
export function parseFault100Record(record: readonly string[] | null | undefined): Record<string, Fault100Entry> {
  const map: Record<string, Fault100Entry> = Object.create(null);
  if (!Array.isArray(record)) return map;

  const limit = Math.min(record.length, FAULT100_MAX_ROWS * 2);
  for (let i = 0; i < limit; i += 1) {
    const row = record[i];
    if (typeof row !== 'string' || row.length === 0 || row.length > FAULT100_MAX_ROW_LEN) continue;
    const parts = row.split('|');
    if (parts.length < 13) continue;

    const id = parts[0];
    if (!id || FORBIDDEN_KEYS.has(id) || !(id in FAULT100_BY_ID)) continue;
    if (parts[1] !== '1') continue;

    const c = FAULT100_BY_ID[id];
    const status = statusFromCode(parts[2]);
    if (status === 'idle') continue;

    const hypos = parseIndexList(parts[3], c.hypotheses.length);
    const probes = parseIndexList(parts[4], c.probes.length).filter((idx) => !c.probes[idx]?.hazardous);
    const cause = parseSingleIndex(parts[5], c.causes.length);
    const fix = parseSingleIndex(parts[6], c.fixes.length);
    const retest = parseSingleIndex(parts[7], c.retest.options.length);
    const variation = parseBoundedInt(parts[8], 999);
    const attempts = parseBoundedInt(parts[9], 999);
    const misses = parseBoundedInt(parts[10], 999);
    const hyposLocked = parts[11] === '1' && hypos.length >= FAULT100_MIN_HYPOTHESES;
    const updatedAt = sanitizeDate(parts[12]);

    map[id] = {
      id,
      status,
      hypotheses: hypos,
      hyposLocked,
      probes,
      cause,
      fix,
      retest,
      variation,
      attempts,
      misses,
      updatedAt,
    };
    // A truncated or stale backup must never lock a learner out of an incomplete case.
    if (status === 'passed' && (!attempts || !evaluateFault100Entry(c, map[id]).passed)) {
      map[id].status = 'in_progress';
    }
  }
  return map;
}

/**
 * 序列化为紧凑字符串数组，硬约束：
 * - 最多 100 行（rows.length <= 100）
 * - 每行最多 300 字符（row.length <= 300）
 */
export function serializeFault100Record(map: Readonly<Record<string, Fault100Entry>>): string[] {
  const rows: string[] = [];
  for (const c of FAULT100_CASES) {
    const entry = map[c.id];
    if (!entry || entry.status === 'idle') continue;

    const hyposStr = entry.hypotheses.length > 0 ? entry.hypotheses.join(',') : '-';
    const probesStr = entry.probes.length > 0 ? entry.probes.join(',') : '-';
    const causeStr = entry.cause === null ? '-' : String(entry.cause);
    const fixStr = entry.fix === null ? '-' : String(entry.fix);
    const retestStr = entry.retest === null ? '-' : String(entry.retest);
    const lockedStr = entry.hyposLocked ? '1' : '0';
    const dateStr = sanitizeDate(entry.updatedAt) || '-';

    const row = [
      c.id,
      '1',
      statusToCode(entry.status),
      hyposStr,
      probesStr,
      causeStr,
      fixStr,
      retestStr,
      String(Math.min(999, Math.max(0, Math.floor(entry.variation)))),
      String(Math.min(999, Math.max(0, Math.floor(entry.attempts)))),
      String(Math.min(999, Math.max(0, Math.floor(entry.misses)))),
      lockedStr,
      dateStr,
    ]
      .join('|')
      .slice(0, FAULT100_MAX_ROW_LEN);

    rows.push(row);
    if (rows.length >= FAULT100_MAX_ROWS) break;
  }
  return rows;
}

export function countDiscriminatingProbes(c: Fault100Case, measuredProbes: readonly number[]): number {
  let count = 0;
  for (const idx of new Set(measuredProbes)) {
    const probe = c.probes[idx];
    if (probe && probe.discriminating && !probe.hazardous) {
      count += 1;
    }
  }
  return count;
}

export function evaluateFault100Entry(c: Fault100Case, entry: Fault100Entry): Fault100EvalResult {
  const hypotheses = new Set(entry.hypotheses.filter(i => Number.isInteger(i) && !!c.hypotheses[i]));
  const hypothesesReady = entry.hyposLocked && hypotheses.size >= FAULT100_MIN_HYPOTHESES;
  const includedTrueHypothesis = entry.hypotheses.includes(c.trueHypothesisIndex);
  const discriminatingMeasured = countDiscriminatingProbes(c, entry.probes);
  const probesReady = discriminatingMeasured >= FAULT100_MIN_DISCRIMINATING_PROBES;
  const causeOk = entry.cause === c.correctCause;
  const fixOk = entry.fix === c.correctFix;
  const retestOk = entry.retest === c.retest.correctIndex;

  const failedStages: string[] = [];
  if (!hypothesesReady) failedStages.push('请先锁定至少 2 条竞争假设');
  if (!probesReady) failedStages.push('请先完成至少 2 个高区分安全测点取证');
  if (!causeOk) failedStages.push('根因判断与测点证据不吻合');
  if (!fixOk) failedStages.push('整改方案属治标或引入新风险');
  if (!retestOk) failedStages.push('边界复测条件或判据未卡住失效边界');

  const passed = hypothesesReady && probesReady && causeOk && fixOk && retestOk;
  return {
    passed,
    hypothesesReady,
    includedTrueHypothesis,
    probesReady,
    discriminatingMeasured,
    causeOk,
    fixOk,
    retestOk,
    failedStages,
  };
}

export function summarizeFault100(record: readonly string[] | null | undefined): Fault100Summary {
  const map = parseFault100Record(record);
  const byDomain: Record<Fault100Domain, { total: number; passed: number; wrong: number }> = {
    power: { total: 0, passed: 0, wrong: 0 },
    mos: { total: 0, passed: 0, wrong: 0 },
    mcu: { total: 0, passed: 0, wrong: 0 },
    comm: { total: 0, passed: 0, wrong: 0 },
    adc: { total: 0, passed: 0, wrong: 0 },
    opamp: { total: 0, passed: 0, wrong: 0 },
    pcb: { total: 0, passed: 0, wrong: 0 },
    emc: { total: 0, passed: 0, wrong: 0 },
    system: { total: 0, passed: 0, wrong: 0 },
  };

  let passed = 0;
  let wrong = 0;
  let inProgress = 0;
  let idle = 0;

  for (const c of FAULT100_CASES) {
    byDomain[c.domain].total += 1;
    const st = map[c.id]?.status ?? 'idle';
    if (st === 'passed') {
      passed += 1;
      byDomain[c.domain].passed += 1;
    } else if (st === 'wrong') {
      wrong += 1;
      byDomain[c.domain].wrong += 1;
    } else if (st === 'in_progress') {
      inProgress += 1;
    } else {
      idle += 1;
    }
  }

  return {
    total: FAULT100_CASES.length,
    passed,
    wrong,
    inProgress,
    idle,
    byDomain,
  };
}
