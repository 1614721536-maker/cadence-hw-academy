import type { CircuitBlockId } from '../types';
import { validateBenchPlan, type BenchPlanValidation } from './dailyStudy';

export type BenchmarkUnit = 'V' | 'A' | 'ms' | 'Ω' | 'Hz' | 'W' | 'µF' | 'pF' | 'V/V' | 'LSB' | 'dB';

export interface Benchmark {
  title: string;
  condition: string;
  input?: number;
  cold?: boolean;
  isolated?: boolean;
  mains?: boolean;
  parts?: string[];
  conditionMust?: RegExp;
  point: RegExp;
  ref: RegExp;
  unit: BenchmarkUnit;
  nominal: number;
  derivation: string;
  check: string;
}

export interface BenchReviewStages {
  safety: boolean;
  condition: boolean;
  probeRef: boolean;
  reading: boolean;
  troubleshoot: boolean;
}

export interface BenchReviewResult {
  kind: 'missing' | 'conflict' | 'unknown' | 'consistent';
  reason: string;
  form: BenchPlanValidation;
  stages: BenchReviewStages;
}

const ground = /(?:\b(?:A|P|D)?GND\b|对地|本地地|参考地|地弹簧|接地)/i;
const coldGround = /(?:\bGND_?ISO\b|\bGND2\b|冷地|副边地|隔离地|对冷地)/i;
const output = /V_?OUT|输出端|输出电压|C_?OUT|输出焊盘/i;
const gs = /V_?GS|栅源|栅极|门极/i;
const source = /相对源极|源极为参考|以源极|黑笔接源极|G\s*[-−]\s*S|栅源差分|差分测.*栅源|栅极对源极/i;
const currentSensor = /电流探头|电流钳|采样电阻|分流器|电流表|串联|压降换算|两端压降/i;
const currentOrKelvin = /电流探头|电流钳|采样电阻|分流器|电流表|Kelvin|四线|SENSE|R_?SNS|R_?SET|两端/i;
const coldOrCalc = /万用表|电阻档|欧姆档|电桥|四线|微欧表|两端|对地|GND|PGND|AGND|核算|公式|设计|估算/i;
const freqOrCalc = /扫频|波特|网络分析|示波器|频率计|AGND|GND|PGND|对地|参考地|核算|公式|时序|边沿/i;

const pmos = (v: number): Benchmark => ({
  title: 'PMOS 导通时的 VGS',
  condition: v === 10
    ? '24 V 正接，稳态导通，D1 理想钳位 10 V'
    : '24 V 输入，EN 高电平稳态导通，R1、R2 均为 100 kΩ',
  input: 24,
  parts: v === 10 ? ['Q1', 'D1', 'R1'] : ['Q1', 'R1', 'R2'],
  point: gs,
  ref: source,
  nominal: -v,
  unit: 'V',
  derivation: v === 10 ? 'VGS = VG − VS = −VZ。' : 'VGS ≈ −VIN × R1 / (R1 + R2)。',
  check: '区分栅极对地电压和栅极相对源极的电压，再核对栅极驱动网络。',
});

const rc = (r: number, point: RegExp, parts: string[]): Benchmark => ({
  title: '充电到终值 63.2% 的时间',
  condition: '3.3 V 阶跃，初值为零，C = 100 nF，充电等效电阻 ' + r + ' kΩ',
  input: 3.3,
  parts,
  point,
  ref: ground,
  unit: 'ms',
  nominal: r * 0.1,
  derivation: 'τ = R × C。终值的 63.2% 约为 2.09 V，不能用 GPIO 翻转门槛代替这个时间点。',
  check: '核对起始残压、充电路径和时间游标。',
});

/**
 * Deterministic fixed-condition benchmarks covering all 50/50 core circuits.
 * Every nominal value and formula matches `CORE_PART_DEEP_DIVES` directly.
 */
export const benchCases: Record<CircuitBlockId, Benchmark[]> = {
  // ===== 1. 电源与保护 (15 circuits) =====
  'pmos-reverse': [pmos(10)],
  'pmos-highside-softstart': [pmos(12)],
  'power-oring': [
    {
      title: '备路肖特基合路输出电压',
      condition: '12 V 备路单独供电，带载 2 A，D2 正向压降 VF = 0.45 V',
      input: 12,
      parts: ['D2', 'D1', 'C_HOLD'],
      point: /SYS_?12V|合路|输出端|V_?BUS|C_?HOLD|输出电压/i,
      ref: ground,
      unit: 'V',
      nominal: 12 - 0.45,
      derivation: 'V_BUS = V_AUX − V_F(D2) = 12 − 0.45 V。',
      check: '同时核对未供电主路入口无倒灌电压，避免高温肖特基漏流抬高前级。',
    },
  ],
  'ldo-basic': [
    {
      title: 'LDO 输出电压',
      condition: '5 V 输入，0.4 A 稳态，课件 3.3 V 固定输出器件',
      input: 5,
      parts: ['U1', 'C3', 'C4'],
      point: /V_?OUT|输出端|输出电压|C3|C4/i,
      ref: ground,
      unit: 'V',
      nominal: 3.3,
      derivation: '课件压差 1.3 V，输入余量 5 − 3.3 = 1.7 V，正常稳压时应接近设定值。',
      check: '核对器件引脚和压差，再查负载及温升。',
    },
  ],
  'buck-basic': [
    {
      title: '输出直流电压',
      condition: '12 V 输入，稳态带载 2 A，理想 CCM，占空比 27.5%',
      input: 12,
      parts: ['COUT', 'U1'],
      point: output,
      ref: ground,
      unit: 'V',
      nominal: 12 * 0.275,
      derivation: 'VOUT ≈ VIN × D = 12 × 0.275 V，测 COUT 输出侧对本地功率地。',
      check: '若输出偏低，先比较输入和反馈分压，再排查过载或限流。',
    },
    {
      title: '电感电流峰峰值',
      condition: '12 V 转 3.3 V，2 A，500 kHz，L1 = 10 µH，理想 CCM',
      input: 12,
      parts: ['L1', 'SW'],
      point: /L1|电感电流/i,
      ref: /电流探头|电流钳|采样电阻|分流器/,
      unit: 'A',
      nominal: ((12 - 3.3) * 0.275) / (500e3 * 10e-6),
      derivation: 'ΔIL = (VIN − VOUT) × D / (f × L)，应比较同周期峰值与谷值之差。',
      check: '核对电感值、开关频率和电流量程。SW 电压不能直接当作电感电流。',
    },
    {
      title: '反馈节点直流电压',
      condition: '12 V 输入，闭环稳压，Rtop 45.3 kΩ，Rbot 10 kΩ',
      input: 12,
      parts: ['FB', 'Rtop', 'Rbot'],
      point: /\bFB\b|反馈节点|分压中点/i,
      ref: ground,
      unit: 'V',
      nominal: 0.596,
      derivation: '稳定负反馈时 VFB ≈ VREF。输出目标为 0.596 × (1 + 45.3/10) V。',
      check: '对照输出和分压中点，区分分压错误与环路失调。',
    },
  ],
  'boost-basic': [
    {
      title: '升压满载输入平均电流',
      condition: '5 V 输入升至 12 V 输出，带载 0.5 A，效率 88%',
      input: 5,
      parts: ['L1', 'CIN', 'Q1'],
      point: /L1|输入电流|电感平均电流|I_?IN|CIN/i,
      ref: currentSensor,
      unit: 'A',
      nominal: (12 * 0.5) / (0.88 * 5),
      derivation: 'Boost 输入平均电流 I_IN = (VOUT × IOUT) / (η × VIN) = 6 / 4.4 A，电感饱和选型必须按输入电流而非输出电流。',
      check: '核对实际效率与电感直流峰值，避免按 0.5 A 输出电流误选电感。',
    },
    {
      title: '升压闭环目标输出电压',
      condition: '24 V 输入升压闭环，VREF = 0.6 V，R1 = 50.5 kΩ，R2 = 1 kΩ',
      input: 24,
      parts: ['R1', 'R2', 'COUT / COUT1'],
      point: output,
      ref: ground,
      unit: 'V',
      nominal: 0.6 * (1 + 50.5 / 1),
      derivation: 'VOUT = VREF × (1 + R1 / R2) = 0.6 × 51.5 V。',
      check: '输出仅停在 VIN−0.5 V 时查开关脉冲与 R2；飙高失控立即断电查 R1 开路。',
    },
  ],
  'esd-tvs-protect': [
    {
      title: 'GDT 与 TVS 级间最小退耦电阻',
      condition: '离线浪涌协调核算，TVS 钳位 45 V、耐受 10 A，GDT 脉冲点火 450 V',
      cold: true,
      conditionMust: /450\s*V/i,
      parts: ['PTC1 / R_DEC', 'GDT1', 'TVS1'],
      point: /R_?DEC|PTC|退耦电阻|退耦阻值|退耦/i,
      ref: coldOrCalc,
      unit: 'Ω',
      nominal: (450 - 45) / 10,
      derivation: '级间协调需 V_C + I_pp × R_DEC > V_spark，最小 R_DEC = (450 − 45) / 10 Ω。',
      check: '普通 0603 贴片电阻会瞬间烧断，必须选抗脉冲电阻或 PTC 并做实验室浪涌验证。',
    },
  ],
  'buck-boost-4sw': [
    {
      title: 'Boost 低压满载输入平均电流',
      condition: '5 V 输入升至 12 V 输出，带载 3 A，效率 90%',
      input: 5,
      parts: ['L1', 'Q1', 'U1'],
      point: /L1|输入电流|电感平均电流|I_?IN|I_?L|Q1/i,
      ref: currentSensor,
      unit: 'A',
      nominal: (12 * 3) / (0.9 * 5),
      derivation: '最低输入 Boost 态输入平均电流 I_IN = (12 × 3) / (0.9 × 5) A，主导 Q1 与 L1 饱和电流边界。',
      check: '在最低输入电压满载下核对电感电流无饱和上翘拐点及 Q1 温升。',
    },
  ],
  'charge-pump-neg': [
    {
      title: '反相电荷泵带载输出电压',
      condition: '5 V 输入，LM2662 等效输出阻抗 3.5 Ω，带载 100 mA',
      input: 5,
      parts: ['U1', 'COUT', 'C_FLY'],
      point: /V_?OUT|负压|输出端|输出电压|C_?OUT/i,
      ref: ground,
      unit: 'V',
      nominal: -(5 - 0.1 * 3.5),
      derivation: '反相电荷泵带载 VOUT = −(VIN − I_load × R_out) = −(5 − 0.35) V，必须标明负极性。',
      check: '注意输出对 GND 为负压，有极性 COUT 正极必须接 GND、负极接 VOUT。',
    },
  ],
  'flyback-isolated': [
    {
      title: '次级冷地侧 TL431 参考脚电压',
      condition: '次级冷地侧稳压，隔离输出 12 V，仅在冷地侧测量 U2(TL431)',
      input: 12,
      isolated: true,
      parts: ['U2 / U3', 'COUT'],
      point: /\bREF\b|U2|TL431|参考脚|基准/i,
      ref: coldGround,
      unit: 'V',
      nominal: 2.495,
      derivation: '次级闭环正常稳压时 TL431 REF 对次级冷地 GND_ISO 恒为 2.495 V。',
      check: '仅在隔离冷地侧测量；原边高压热地严禁接普通示波器接地夹。',
    },
  ],
  'pi-lc-filter': [
    {
      title: 'LC 滤波特征阻抗与阻尼电阻 R_d',
      condition: '离线滤波核算，L1 = 2.2 µH，C2A = 1 µF，按 Middlebrook 准则求阻尼 R_d',
      cold: true,
      conditionMust: /2\.2\s*[uµμ]H/i,
      parts: ['R_d', 'C2 / C2A', 'FB1 / L1'],
      point: /R_?d|阻尼电阻|特征阻抗|Z_?0/i,
      ref: coldOrCalc,
      unit: 'Ω',
      nominal: Math.sqrt(2.2e-6 / 1e-6),
      derivation: 'Z_0 = √(L / C) = √(2.2 µH / 1 µF) ≈ 1.483 Ω，取 R_d ≈ Z_0 且 C_d ≥ 4·C2 压制谐振峰。',
      check: '验证负载阶跃响应在 1 个周期内收敛，避免低 ESR 陶瓷电容高 Q 自激。',
    },
  ],
  'liion-charger-path': [
    {
      title: 'TP4056 恒流充电电流设定',
      condition: '5 V USB 输入，电池 3.5 V 恒流阶段，R_PROG = 1.2 kΩ（I_BAT = 1200 V / R_PROG）',
      input: 5,
      parts: ['R_PROG', 'U1'],
      point: /I_?BAT|充电电流|电池电流|BAT|PROG/i,
      ref: currentSensor,
      unit: 'A',
      nominal: 1200 / 1200,
      derivation: '按 TP4056 手册 I_BAT = 1200 V / R_PROG = 1200 / 1200 A，亦可用 V_PROG ≈ 1.00 V 间接反推。',
      check: '同时核对 3.0 V 电池电压下线性充电热耗 (5−3)×1 A = 2 W 及 PCB 散热铜皮。',
    },
  ],
  'ideal-diode-efuse': [
    {
      title: '热插拔主回路限流阈值电流',
      condition: '24 V 输入，检流电阻 R_SNS = 10 mΩ，控制器限流阈值 V_th = 50 mV',
      input: 24,
      parts: ['R_SNS', 'U1'],
      point: /I_?LIM|限流|过流阈值|R_?SNS|检流/i,
      ref: currentOrKelvin,
      unit: 'A',
      nominal: 0.05 / 0.01,
      derivation: 'I_LIM = V_th / R_SNS = 50 mV / 10 mΩ = 5.0 A。',
      check: 'SENSE+/SENSE− 须严格四线 Kelvin 走线，避免主功率铜皮压降引起误限流。',
    },
  ],
  'acdc-rectifier-front': [
    {
      title: 'X2 安规电容泄放时间常数（离线核算）',
      condition: '离线安规核算，CX1 = 0.33 µF，串联泄放总阻值 R_BLEED = 1 MΩ',
      cold: true,
      mains: true,
      conditionMust: /0\.33\s*[uµμ]F/i,
      parts: ['R_BLEED', 'CX1'],
      point: /R_?BLEED|CX1|泄放|时间常数|τ/i,
      ref: coldOrCalc,
      unit: 'ms',
      nominal: 330,
      derivation: 'τ = R_BLEED × CX1 = 1 MΩ × 0.33 µF = 0.33 s (330 ms)。',
      check: '仅做离线核算与离线阻容复测；严禁带电手测市电端，插头残压须由安规实验室仪器实测。',
    },
  ],
  'cap-multiplier-refbuf': [
    {
      title: '电容倍增器带载稳态输出电压',
      condition: '12 V 输入，带载 100 mA，Q1 放大倍数 β = 100，R_B = 1 kΩ，V_BE = 0.7 V',
      input: 12,
      parts: ['Q1', 'R_B', 'C_OUT'],
      point: /V_?OUT|Q1\.?E|射极|输出端|输出电压|C_?OUT/i,
      ref: ground,
      unit: 'V',
      nominal: 12 - (0.1 / 100) * 1000 - 0.7,
      derivation: 'I_B = 100 mA / 100 = 1 mA，V_RB = 1.0 V，V_OUT = 12 − 1.0 − 0.7 = 10.3 V。',
      check: '确认 V_CE ≥ 1.0 V 保持线性放大区，避免进入饱和导致纹波抑制失效。',
    },
  ],

  // ===== 2. 开关与驱动 (8 circuits) =====
  'bjt-switch': [
    {
      title: '强制饱和导通基极电流 I_R1',
      condition: '3.3 V GPIO 高电平导通，Q1 导通 V_BE = 0.7 V，基极电阻 R1 = 270 Ω',
      input: 3.3,
      parts: ['R1', 'Q1'],
      point: /I_?B|I_?R1|基极电流|R1.*电流|基极驱动/i,
      ref: currentOrKelvin,
      unit: 'A',
      nominal: (3.3 - 0.7) / 270,
      derivation: 'I_R1 = (V_GPIO − V_BE) / R1 = (3.3 − 0.7) / 270 ≈ 9.63 mA，保证 100 mA 负载进入深饱和。',
      check: '同时测集电极 V_CE(sat) 应 ≤ 0.25 V 且 GPIO 未被拉塌。',
    },
  ],
  'nmos-lowside': [
    {
      title: '导通末负载电流',
      condition: '12 V 输入，12 Ω 阻性负载，5 V 栅极驱动，50 mΩ 导通电阻',
      input: 12,
      parts: ['Q1', 'LOAD'],
      point: /负载电流|漏极电流|I_?D\b/i,
      ref: /电流探头|电流钳|分流器|采样电阻/,
      unit: 'A',
      nominal: 12 / 12.05,
      derivation: '导通末 I ≈ 12 / (12 + 0.05) A，区别于周期平均电流。',
      check: '核对实际 VGS、负载和采样时刻。',
    },
  ],
  'uln2803-driver': [
    {
      title: '24V 继电器单路线圈驱动电流',
      condition: '24 V 负载供电，ULN2803 达林顿压降 V_CE(sat) = 1.0 V，继电器线圈 K1 = 720 Ω',
      input: 24,
      parts: ['K1', 'U1'],
      point: /K1|线圈电流|灌电流|I_?coil|输出电流/i,
      ref: currentSensor,
      unit: 'A',
      nominal: (24 - 1.0) / 720,
      derivation: 'I_coil = (24 − 1.0) / 720 ≈ 31.94 mA，须同步核对 8 路全开总热耗及 Pin10 COM 接 +24V。',
      check: '未驱动时输出脚应测得 24 V，驱动时约 1.0 V；感性负载 COM 严禁悬空或接地。',
    },
  ],
  'level-shift-mos': [
    {
      title: '双向电平转换下拉总灌电流',
      condition: '低压 3.3 V 与高压 5 V，R1 = 2.2 kΩ，R2 = 2.2 kΩ，总线拉低至 0 V',
      input: 3.3,
      parts: ['R1', 'R2', 'Q1'],
      point: /灌电流|I_?OL|下拉电流|总电流|Q1/i,
      ref: currentSensor,
      unit: 'A',
      nominal: 3.3 / 2200 + 5.0 / 2200,
      derivation: '拉低时单侧器件需同时吸收两侧上拉电流：3.3/2.2 kΩ + 5.0/2.2 kΩ ≈ 3.77 mA。',
      check: '核对低电平平台 V_OL < 0.4 V 且高电平未被倒灌拉偏。',
    },
  ],
  'h-bridge-motor': [
    {
      title: '电机急停再生回馈母线泵升峰值',
      condition: '24 V 母线急停回馈 0.2 J 能量至母线电容 C_bus = 470 µF',
      input: 24,
      parts: ['母线储能电容', '集成方案'],
      point: /母线|VM|V_?BUS|C_?bus|电容|泵升/i,
      ref: ground,
      unit: 'V',
      nominal: Math.sqrt(24 * 24 + (2 * 0.2) / 470e-6),
      derivation: '由能量守恒 ½·C·(V_pk² − V_BUS²) = E_brake，得 V_pk = √(24² + 0.4/470 µF) ≈ 37.78 V。',
      check: '24 V 电机母线电容与功率管须留足制动泵升裕量（≥50 V/60 V），并单次触发实测急停尖峰。',
    },
  ],
  'halfbridge-bootstrap': [
    {
      title: '半桥自举电容 C_BOOT 最小有效容值',
      condition: '12 V 驱动，高边 MOS 栅荷 Q_g = 40 nC，允许压降 ΔV = 0.5 V，按 20 倍电荷裕量核算',
      input: 12,
      parts: ['C_BOOT', 'D_BOOT', 'U1'],
      point: /C_?BOOT|自举电容|最小容值/i,
      ref: /VB.*VS|差分|浮地|核算|公式|电桥/i,
      unit: 'µF',
      nominal: (20 * 40e-9) / 0.5 * 1e6,
      derivation: 'C_BOOT ≥ 20 × Q_g / ΔV = 20 × 40 nC / 0.5 V = 1.6 µF（并计入 12 V 偏压掉容）。',
      check: '测量 VB−VS 必须使用隔离差分探头，严禁将普通示波器地夹接到 SW/VS。',
    },
  ],
  'relay-snubber-photomos': [
    {
      title: '稳压管快泄关断漏极钳位峰值',
      condition: '24 V 继电器线圈关断，串联 18 V 稳压管 DZ1 与 0.7 V 二极管 D1',
      input: 24,
      parts: ['DZ1', 'D1', 'Q1'],
      point: /Q1\.?D|漏极|V_?D|钳位/i,
      ref: ground,
      unit: 'V',
      nominal: 24 + 18 + 0.7,
      derivation: 'V_D_pk = V_CC + V_Z + V_F = 24 + 18 + 0.7 = 42.7 V，驱动管耐压至少选 60 V~100 V。',
      check: '切勿沿用 30 V MOS 导致每次关断重复雪崩击穿；示波器上升沿触发核对平顶高度。',
    },
  ],
  'level-shift-dir-ioff': [
    {
      title: '1.8V 侧 OE# 上拉电阻静态电流',
      condition: 'VCCA = 1.8 V，OE# 经 R_OE = 10 kΩ 上拉至 VCCA 且使能端被拉低至 0 V',
      input: 1.8,
      parts: ['R_OE', 'U1'],
      point: /R_?OE|OE#?|静态电流|上拉电流/i,
      ref: currentOrKelvin,
      unit: 'A',
      nominal: 1.8 / 10000,
      derivation: 'I = VCCA / R_OE = 1.8 V / 10 kΩ = 0.18 mA，且 OE# 须严格按手册参考 VCCA。',
      check: '复位保持态测 OE# 应等于 VCCA 且输出高阻；掉电一侧测残压应 < 0.1 V 验证 I_off。',
    },
  ],

  // ===== 3. 模拟与运放 (13 circuits) =====
  'opamp-amp-buffer': [
    {
      title: '同相低频闭环增益',
      condition: '5 V 供电，Rf 20 kΩ，Rg 10 kΩ，线性工作区',
      input: 5,
      parts: ['Rf', 'Rg', 'U1 / U1A'],
      point: /增益|输出.*输入|输入.*输出/i,
      ref: /输入幅度|输入信号|V_?IN|输入峰峰值/i,
      unit: 'V/V',
      nominal: 3,
      derivation: 'Av = 1 + Rf / Rg，比较同一频率下的交流幅度。',
      check: '检查有无削顶、反馈接反或频率过高。',
    },
  ],
  'adc-conditioning': [
    {
      title: '空载分压中点',
      condition: '24 V 输入，100 kΩ 与 12.1 kΩ 分压，不计采样负载',
      input: 24,
      parts: ['R1', 'R2'],
      point: /分压中点|R1.*R2|V_?TH|R2上端/i,
      ref: ground,
      unit: 'V',
      nominal: (24 * 12.1) / 112.1,
      derivation: 'VTH = 24 × 12.1 / (100 + 12.1) V。',
      check: '核对上下臂方向和输入负载，不能直接套用 ADC 满量程。',
    },
    {
      title: '采样窗口末建立误差',
      condition: '课件 ADC 采样模型，源 2.5 V，基准 3.3 V，12 位，采样 1 µs',
      input: 2.5,
      parts: ['R_F', 'C_F'],
      point: /采样|ADC/i,
      ref: /真值|源电压|V_?SRC/i,
      unit: 'LSB',
      nominal: 3.074,
      derivation: '按课件双电容 ADC 模型，以窗口末保持电压与源真值的差除以 3.3 V / 4096。',
      check: '增加采样时间并核对源阻抗，区分分压静差和动态建立误差。',
    },
  ],
  'current-sense-highside': [
    {
      title: '高边检流放大器满载输出电压',
      condition: '24 V 轨带载 2 A，R_SHUNT = 20 mΩ，放大器增益 50 V/V',
      input: 24,
      parts: ['U1', 'R_SHUNT'],
      point: /V_?OUT|U1\.?OUT|输出端|输出电压/i,
      ref: ground,
      unit: 'V',
      nominal: 50 * 2 * 0.02,
      derivation: 'V_OUT = Gain × I_load × R_SHUNT = 50 × 2 A × 20 mΩ = 2.00 V。',
      check: '核对 24 V 工业轨瞬态可达 28~30 V，需选用共模耐压足够的放大器（如 INA240）及四线 Kelvin 采样。',
    },
  ],
  'hysteresis-comparator': [
    {
      title: '上扫翻转门槛',
      condition: '2 V 基准，3.3 V 上拉，Rref 10 kΩ，Rfb 100 kΩ，Rpull 4.7 kΩ',
      input: 2,
      parts: ['R_HYS', 'R1', 'R_PU'],
      point: /同相|上扫|翻转门槛/i,
      ref: ground,
      unit: 'V',
      nominal: 2.113,
      derivation: '按课件开漏上拉网络，上扫时参考节点约 2 + (3.3 − 2) × 10 / 114.7 V。',
      check: '区分上扫和下扫，核对上拉与正反馈支路。',
    },
  ],
  'tl431-reference': [
    {
      title: 'TL431 分压稳压输出电压',
      condition: '12 V 输入，R1 = 10 kΩ，R2 = 10 kΩ，V_REF = 2.495 V，稳态 I_K ≥ 1.5 mA',
      input: 12,
      parts: ['R1', 'R2', 'U1'],
      point: /V_?OUT|阴极|U1\.?K|输出端|输出电压/i,
      ref: ground,
      unit: 'V',
      nominal: 2.495 * 2,
      derivation: 'V_OUT = V_REF × (1 + R1 / R2) ≈ 2.495 × 2 = 4.99 V（计入 2 µA I_ref 约 5.01 V）。',
      check: '同时用示波器 AC 耦合核对阴极无容性振荡，并验证轻/满载 I_K 落在 1.5~50 mA 安全区。',
    },
  ],
  'opamp-inverting-diff': [
    {
      title: '单电源反相放大闭环增益',
      condition: '5 V 单电源虚地偏置，Rin = 10 kΩ，Rf = 20 kΩ，线性区',
      input: 5,
      parts: ['Rin / Rf', 'U1 / U1A'],
      point: /增益|输出.*输入|A_?v|反相/i,
      ref: /输入幅度|输入信号|V_?IN|输入增量|ΔV_?IN|虚地/i,
      unit: 'V/V',
      nominal: -2,
      derivation: '反相放大 A_v = −Rf / Rin = −20 kΩ / 10 kΩ = −2 V/V，须保留反相负号。',
      check: '核对无信号时同/反相输入均等于低阻虚地 V_MID，且输入阻抗等于 Rin。',
    },
    {
      title: '1% 四电阻差分放大最坏 CMRR',
      condition: '离线误差核算，差分增益 G = 1，四颗匹配电阻容差 1%',
      cold: true,
      conditionMust: /1\s*%/,
      parts: ['R1 / R2', 'R3 / R4', 'U1B'],
      point: /CMRR|共模抑制/i,
      ref: /共模|短接|V1.*V2|核算|公式/i,
      unit: 'dB',
      nominal: 20 * Math.log10(2 / 0.04),
      derivation: 'CMRR_worst ≈ 20·log10((1 + G) / (4δ)) = 20·log10(2 / 0.04) ≈ 33.98 dB。',
      check: '将 V1 与 V2 短接同加 2.0 V 共模源实测 ΔV_cm 即可验证四电阻真实匹配度。',
    },
  ],
  'opamp-sallen-key': [
    {
      title: '等阻巴特沃斯二阶截止频率',
      condition: '离线滤波核算，R1 = R2 = 10 kΩ，C1 = 2 nF，C2 = 1 nF，单位增益跟随',
      cold: true,
      conditionMust: /10\s*kΩ/i,
      parts: ['R1 / R2', 'C1', 'C2'],
      point: /f_?c|截止频率|-3\s*dB|带宽/i,
      ref: freqOrCalc,
      unit: 'Hz',
      nominal: 1 / (2 * Math.PI * 10e3 * Math.sqrt(2e-9 * 1e-9)),
      derivation: 'f_c = 1 / (2π·R·√(C1·C2)) = 1 / (2π × 10 kΩ × √2 nF) ≈ 11.25 kHz（Q = 0.707）。',
      check: '同时检查运放 GBW ≥ 100 × f_c 及阶跃过冲约 4.3%，避免 C1/C2 错配引发通带峰化。',
    },
  ],
  'constant-current-source': [
    {
      title: '压控恒流源目标输出电流',
      condition: '12 V 供电，V_DAC = 0.5 V，采样电阻 R_SET = 1 Ω，Q1 工作在线性区',
      input: 12,
      parts: ['R_SET', 'U1', 'Q1'],
      point: /I_?OUT|负载电流|恒流|R_?SET/i,
      ref: currentOrKelvin,
      unit: 'A',
      nominal: 0.5,
      derivation: '负反馈锁定 V_RSET = V_DAC，因此 I_OUT = V_DAC / R_SET = 0.5 V / 1 Ω = 0.50 A。',
      check: '核对 Q1 处于线性区（V_DS ≥ 1 V）且热耗在直流 SOA 包络内，并用示波器确认栅极无振荡。',
    },
  ],
  'pwm-to-dac': [
    {
      title: '第一级 RC 滤波截止频率',
      condition: '3.3 V PWM 输入，第一级 R1 = 10 kΩ，C1 = 0.1 µF',
      input: 3.3,
      parts: ['R1 / C1', 'R2 / C2'],
      point: /f_?c|截止频率|C1|第一级/i,
      ref: freqOrCalc,
      unit: 'Hz',
      nominal: 1 / (2 * Math.PI * 10e3 * 0.1e-6),
      derivation: 'f_c1 = 1 / (2π × 10 kΩ × 0.1 µF) ≈ 159.2 Hz（需远低于 PWM 载频如 20 kHz）。',
      check: '确认后级经 U1 缓冲隔离，防止负载直接并联拉偏直流输出与截止频率。',
    },
  ],
  'window-comparator-latch': [
    {
      title: '窗比较器上限门槛 V_H',
      condition: 'V_REF = 2.5 V，R1 = 3 kΩ，R2 = 2 kΩ，R3 = 15 kΩ',
      input: 2.5,
      parts: ['R1 / R2 / R3', 'U1A', 'V_REF'],
      point: /V_?H|上限|高门限|抽头/i,
      ref: ground,
      unit: 'V',
      nominal: (2.5 * (2 + 15)) / (3 + 2 + 15),
      derivation: 'V_H = V_REF × (R2 + R3) / (R1 + R2 + R3) = 2.5 × 17 / 20 = 2.125 V。',
      check: '缓慢推高 V_MON 跨过 V_H，验证 PG_OK 干脆拉低且 V_REF 精度满足窗口需求。',
    },
    {
      title: '窗比较器下限门槛 V_L',
      condition: 'V_REF = 2.5 V，R1 = 3 kΩ，R2 = 2 kΩ，R3 = 15 kΩ',
      input: 2.5,
      parts: ['R1 / R2 / R3', 'U1B'],
      point: /V_?L|下限|低门限|抽头/i,
      ref: ground,
      unit: 'V',
      nominal: (2.5 * 15) / (3 + 2 + 15),
      derivation: 'V_L = V_REF × R3 / (R1 + R2 + R3) = 2.5 × 15 / 20 = 1.875 V。',
      check: '拉低 V_MON 穿越 V_L 验证欠压拉低，并确保比较器辅助供电有效。',
    },
  ],
  'instrumentation-amp-bridge': [
    {
      title: 'INA333 仪表放大器闭环增益',
      condition: '5 V 供电，INA333 配 R_G = 1 kΩ（G = 1 + 100 kΩ / R_G）',
      input: 5,
      parts: ['R_G', 'U1'],
      point: /增益|\bG\b|输出.*差分|输出.*输入/i,
      ref: /差分输入|输入差压|IN\+.*IN-|电桥输出|REF/i,
      unit: 'V/V',
      nominal: 1 + 100 / 1,
      derivation: 'INA333 闭环增益 G = 1 + 100 kΩ / 1 kΩ = 101 V/V（不同型号分子常数须查手册）。',
      check: '输入已知 5~10 mV 差压复核增益，同时核对菱形图防内部第一级隐性饱和及 U2 缓冲 REF。',
    },
  ],
  'tia-photodiode': [
    {
      title: '跨阻放大器光电流输出电压增量',
      condition: '5 V 供电，光电流 I_ph = 10 µA，跨阻反馈电阻 R_F = 100 kΩ',
      input: 5,
      parts: ['R_F', 'D_PD', 'U1'],
      point: /V_?OUT|输出增量|输出电压|ΔV/i,
      ref: /虚地|V_?BIAS|偏置|AGND|GND|对地/i,
      unit: 'V',
      nominal: 10e-6 * 100e3,
      derivation: 'ΔV_OUT = I_ph × R_F = 10 µA × 100 kΩ = 1.00 V。',
      check: '遮光态先确认无高频振荡和低暗电流偏移，再核对 C_f 相位补偿过冲 < 5%。',
    },
  ],
  'classab-cap-load-drive': [
    {
      title: '容性负载隔离极点频率 f_iso',
      condition: '离线稳定度核算，环内隔离电阻 R_iso = 20 Ω，容性负载 C_L = 1 µF',
      cold: true,
      conditionMust: /20\s*Ω/i,
      parts: ['R_iso', 'C_L', 'C_F'],
      point: /f_?iso|隔离极点|极点频率/i,
      ref: freqOrCalc,
      unit: 'Hz',
      nominal: 1 / (2 * Math.PI * 20 * 1e-6),
      derivation: 'f_iso = 1 / (2π × R_iso × C_L) = 1 / (2π × 20 Ω × 1 µF) ≈ 7.96 kHz，须满足 R_F·C_F ≥ (2~5)·R_iso·C_L。',
      check: '在最小与最大预期容性负载两极端分别做方波阶跃测试确认过冲 < 5%。',
    },
  ],

  // ===== 4. MCU 核心 (6 circuits) =====
  'mcu-reset-xtal': [
    rc(10, /复位|NRST|C_RST/i, ['R_RST', 'C_RST']),
    {
      title: '晶振对称匹配负载电容 C1/C2',
      condition: '离线选型核算，晶体标称负载电容 C_L = 12 pF，杂散电容 C_stray = 4 pF，对称配置',
      cold: true,
      conditionMust: /12\s*pF/i,
      parts: ['C1 / C2', 'Y1'],
      point: /C1|C2|匹配电容|负载电容/i,
      ref: coldOrCalc,
      unit: 'pF',
      nominal: 2 * (12 - 4),
      derivation: 'C1 = C2 = 2 × (C_L − C_stray) = 2 × (12 − 4) = 16 pF（切忌照抄 12 pF）。',
      check: '实际频偏建议经 MCU MCO 引脚分频用频率计复核，严禁用 1× 探头直接触碰 OSC_IN。',
    },
  ],
  'power-sequencing': [
    {
      title: '第一段电源达标间隔',
      condition: '12 V 母线，课件三轨时序模型，RC 4.7 ms，PG 门槛 92%',
      input: 12,
      parts: ['R1 / C1', 'Buck1 / Buck2 / Buck3'],
      point: /第二轨|Rail ?2|PG2/i,
      ref: /第一轨|Rail ?1|PG1/i,
      unit: 'ms',
      nominal: 4,
      derivation: '课件波形第二轨 7.9 ms 与第一轨 3.9 ms 的达标时刻相减。',
      check: '核对两轨的触发门槛，达标间隔不等同于 RC 时间常数。',
    },
  ],
  'key-rc-debounce': [rc(11, /C1|按键节点|GPIO/i, ['R1', 'R2', 'C1'])],
  'led-drive-debug': [
    {
      title: '3.3V 低边驱动红灯工作电流',
      condition: '3.3 V 供电，红灯 V_F = 1.9 V，低边 V_OL = 0.1 V，限流电阻 R1 = 1 kΩ',
      input: 3.3,
      parts: ['R1', 'LED1'],
      point: /I_?F|LED|灯电流|R1.*电流/i,
      ref: currentOrKelvin,
      unit: 'A',
      nominal: (3.3 - 1.9 - 0.1) / 1000,
      derivation: 'I_F = (3.3 − 1.9 − 0.1) / 1 kΩ = 1.30 mA，不拆焊可直接测 R1 两端压降除以阻值核对。',
      check: '核对 LED 极性与高电压轨（如 24 V）下限流电阻功耗降额。',
    },
  ],
  'highspeed-termination': [
    {
      title: 'LVDS 接收端差分摆幅',
      condition: 'LVDS 恒流驱动 3.5 mA，接收端唯一 100 Ω 终端电阻 Rt',
      conditionMust: /3\.5\s*mA/i,
      parts: ['Rt', 'Rs'],
      point: /差分摆幅|V_?OD|Rt|终端|接收端/i,
      ref: /差分探头|差分|两线间|Rt\s*两端|两端/i,
      unit: 'V',
      nominal: 3.5e-3 * 100,
      derivation: 'V_OD = I_LVDS × Rt = 3.5 mA × 100 Ω = 350 mV（0.35 V）。',
      check: '先确认接收芯片是否已片内集成 100 Ω 终端，重复并联会变 50 Ω 使幅度腰斩至 175 mV。',
    },
  ],
  'spi-flash-jtag': [
    {
      title: 'QSPI 时钟源端阻尼电阻 R_CLK',
      condition: '3.3 V QSPI，单端 50 Ω 传输线，主控输出内阻 R_out = 17 Ω',
      input: 3.3,
      parts: ['R_CLK', 'U_FLASH'],
      point: /R_?CLK|源端|阻尼电阻|SCLK/i,
      ref: coldOrCalc,
      unit: 'Ω',
      nominal: 50 - 17,
      derivation: '源端串联匹配 R_CLK = Z_0 − R_out = 50 − 17 = 33 Ω，紧贴主控发送脚放置。',
      check: '用高带宽示波器在 Flash 接收端焊盘核对 SCLK 上下沿绝对单调无回勾，并确认供电域 1.8 V/3.3 V 匹配。',
    },
  ],

  // ===== 5. 总线与接口 (8 circuits) =====
  'i2c-pullup': [
    {
      title: 'I2C 上拉电阻下限 R_min',
      condition: '3.3 V 总线，低电平上限 V_OL_max = 0.4 V，灌电流上限 I_OL = 3 mA',
      input: 3.3,
      parts: ['R_SCL', 'R_SDA'],
      point: /R_?min|上拉.*下限|最小.*阻值|R_?SCL|R_?SDA/i,
      ref: /GND|对地|低电平|灌电流|核算|公式/i,
      unit: 'Ω',
      nominal: (3.3 - 0.4) / 0.003,
      derivation: 'R_min = (V_DD − V_OL_max) / I_OL = (3.3 − 0.4) / 3 mA ≈ 967 Ω。',
      check: '多个模块同时带上拉时会并联降低等效阻值，实测 ACK 位低电平须 < 0.4 V。',
    },
    {
      title: 'I2C 400kHz 上拉电阻上限 R_max',
      condition: '3.3 V 总线，400 kHz 要求 t_r ≤ 300 ns，总线电容 C_bus = 100 pF',
      input: 3.3,
      parts: ['R_SCL', 'R_SDA'],
      point: /R_?max|上拉.*上限|最大.*阻值|R_?SCL|R_?SDA/i,
      ref: /GND|对地|上升时间|30%|70%|核算|公式/i,
      unit: 'Ω',
      nominal: 300e-9 / (0.8473 * 100e-12),
      derivation: 'R_max = t_r / (0.8473 × C_bus) = 300 ns / (0.8473 × 100 pF) ≈ 3.54 kΩ（初选 2.2 kΩ）。',
      check: '示波器实测 SCL 30%→70% 上升时间须满足目标速率上限。',
    },
  ],
  'usbc-cc': [
    {
      title: 'USB-C 1.5A 上游 CC 分压电压',
      condition: '5 V 上游默认 22 kΩ 上拉，本地独立下拉 Rd = 5.1 kΩ',
      input: 5,
      parts: ['R_CC1', 'R_CC2', 'J1'],
      point: /CC1|CC2|V_?CC|A5|B5/i,
      ref: ground,
      unit: 'V',
      nominal: (5 * 5.1) / (22 + 5.1),
      derivation: 'V_CC = 5 V × 5.1 kΩ / (22 kΩ + 5.1 kΩ) ≈ 0.941 V（对应 1.5 A 档位）。',
      check: '翻面插拔 C-to-C 线分别核对 CC1 与 CC2，严禁将 A5 与 B5 短接共用一颗电阻。',
    },
    {
      title: '断电核对 CC1-CC2 独立性阻值',
      condition: '断电离线检测，CC1 与 CC2 各自独立接 5.1 kΩ 下拉到 GND',
      cold: true,
      conditionMust: /5\.1\s*kΩ/i,
      parts: ['R_CC1', 'R_CC2'],
      point: /CC1.*CC2|A5.*B5|两.*CC/i,
      ref: /CC2|B5|电阻档|欧姆档|万用表|两端/i,
      unit: 'Ω',
      nominal: 10200,
      derivation: '两颗独立 5.1 kΩ 经 GND 串联，断电测 A5 与 B5 间应为 10.2 kΩ（若为 0 Ω 说明短接错焊）。',
      check: '同时单独核对 A5 对 GND 及 B5 对 GND 各为 5.1 kΩ。',
    },
  ],
  'rs485-isolated': [
    {
      title: '双端 120 Ω 终端离线总线阻值',
      condition: '全网断电离线，总线最远两端各装 1 颗 120 Ω 终端电阻 RT',
      cold: true,
      isolated: true,
      conditionMust: /120\s*Ω/i,
      parts: ['RT'],
      point: /A\s*[-–—~、和到对]\s*B|AB|差分总线|终端/i,
      ref: /B\s*线|电阻档|欧姆档|万用表|两端|A\s*[-–—~、和到对]\s*B/i,
      unit: 'Ω',
      nominal: 60,
      derivation: '物理首尾两颗 120 Ω 并联得 60 Ω（在板偏置与接收器会让实测略低约 55~62 Ω）。',
      check: '若测得 120 Ω 说明缺一端终端，若 < 40 Ω 说明中间节点重复装了终端。',
    },
    {
      title: '4.7kΩ 偏置配 60Ω 负载空闲压差',
      condition: '隔离侧 5 V 供电，R_PU = R_PD = 4.7 kΩ，双端并联等效负载 60 Ω',
      input: 5,
      isolated: true,
      parts: ['R_PU', 'R_PD', 'U1'],
      point: /A\s*[-–—~、和到对]\s*B|空闲压差|差分电压/i,
      ref: /GND_?ISO|隔离地|副边地|相对\s*B|对\s*B|差分/i,
      unit: 'V',
      nominal: (5 * 60) / (9400 + 60),
      derivation: 'V_AB = 5 × 60 / (4700 + 4700 + 60) ≈ 31.7 mV，远低于传统 200 mV 门槛，需选真失效保护收发器或重算偏置。',
      check: '在隔离侧以 GND_ISO 或 A-B 差分测量，严禁将测量设备地线跨接原副边隔离带。',
    },
  ],
  'can-transceiver': [
    {
      title: '分裂终端共模截止频率 f_cm',
      condition: '离线滤波核算，分裂终端 R1 = R2 = 60.4 Ω，旁路电容 C_SPLIT = 4.7 nF',
      cold: true,
      conditionMust: /4\.7\s*nF/i,
      parts: ['C_SPLIT', 'R1 / R2'],
      point: /f_?cm|共模截止|截止频率|C_?SPLIT/i,
      ref: freqOrCalc,
      unit: 'Hz',
      nominal: 1 / (2 * Math.PI * (60.4 / 2) * 4.7e-9),
      derivation: 'f_cm = 1 / (2π × (R1∥R2) × C_SPLIT) = 1 / (2π × 30.2 Ω × 4.7 nF) ≈ 1.12 MHz。',
      check: '用示波器 Math 观察 (CANH+CANL)/2 应接近 2.5 V 直线，并核对 R1/R2 1% 匹配。',
    },
  ],
  'opto-iso': [
    {
      title: '24V 隔离输入 LED 正向电流 I_F',
      condition: '原边 24 V 输入，光耦 LED 正向压降 V_F = 1.2 V，限流电阻 R_IN = 4.7 kΩ',
      input: 24,
      isolated: true,
      parts: ['R_IN', 'U_OPTO'],
      point: /I_?F|LED.*电流|输入电流|R_?IN/i,
      ref: /原边地|GND1|R_?IN\s*两端|电流表|串联|压降/i,
      unit: 'A',
      nominal: (24 - 1.2) / 4700,
      derivation: 'I_F = (24 − 1.2) / 4.7 kΩ ≈ 4.85 mA，同时核对 1206 功率降额与 CTR 老化裕量。',
      check: '原边仅以原边地 GND1 为参考，副边仅以副边地 GND2 为参考，严禁仪器地线桥接隔离带。',
    },
  ],
  'ethernet-rmii-phy': [
    {
      title: '电流型 PHY 单颗 49.9Ω 终端功耗',
      condition: '百兆电流型 PHY，单路稳态电流 20 mA，终端电阻 R_TERM = 49.9 Ω',
      conditionMust: /20\s*mA/i,
      parts: ['R_TERM', 'U1'],
      point: /R_?TERM|终端电阻|功耗/i,
      ref: /中心抽头|R_?TERM\s*两端|两端|压降|核算|公式/i,
      unit: 'W',
      nominal: 0.02 * 0.02 * 49.9,
      derivation: 'P = I² × R_TERM = (20 mA)² × 49.9 Ω ≈ 19.96 mW，且须选用 1% 精度保障回波损耗。',
      check: '区分电流型与电压型 PHY 偏置接法，并核对 50 MHz RMII 时钟频偏 ≤ ±50 ppm。',
    },
  ],
  'emc-common-mode': [
    {
      title: '264Vac/60Hz 单颗 Y 电容工频漏电流估算',
      condition: '离线安规估算，单相 264 V / 60 Hz，单颗 CY = 2.2 nF 接至 PE',
      cold: true,
      mains: true,
      input: 264,
      parts: ['CY1 / CY2', 'CMC'],
      point: /漏电流|I_?leak|CY|Y\s*电容/i,
      ref: /\bPE\b|机壳地|保护地|PGND|接触电流|核算|公式/i,
      unit: 'A',
      nominal: 2 * Math.PI * 60 * 2.2e-9 * 264,
      derivation: 'I_leak = 2π·f·C·V = 2π × 60 × 2.2 nF × 264 V ≈ 0.219 mA（整机须累加所有 Y 电容）。',
      check: '单颗估算不代表安规达标；必须按目标标准包含 PE 断线单一故障并在实验室实测接触电流。',
    },
  ],
  'digital-isolator-spi': [
    {
      title: '隔离 SPI 往返延时最高时钟频率',
      condition: '3.3 V 隔离 SPI，t_pd = 16 ns，从机 t_v = 10 ns，主控 t_su = 5 ns',
      input: 3.3,
      isolated: true,
      parts: ['U1', 'R_S1 / R_S2 / R_S3 / R_S4'],
      point: /SCLK|时钟频率|最高.*频|f_?SCLK/i,
      ref: /GND1|GND2|原边地|副边地|时序|边沿|核算|公式/i,
      unit: 'Hz',
      nominal: 1 / (2 * (2 * 16 + 10 + 5) * 1e-9),
      derivation: '半周期约束 T_clk/2 > 2·t_pd + t_v + t_su = 47 ns，f_SCLK_max ≈ 10.64 MHz。',
      check: '低频先验证 3+1 通道方向与芯片 ID，再逐步提频核对时序裕量，勿跨接 GND1 与 GND2。',
    },
  ],
};

export function totalBenchmarkCoverage(): { circuits: number; cases: number } {
  const lists = Object.values(benchCases);
  return {
    circuits: lists.filter((l) => l.length > 0).length,
    cases: lists.reduce((sum, l) => sum + l.length, 0),
  };
}

export function recommendedBenchIndex(id: CircuitBlockId, part: string): number {
  const tasks = benchCases[id] ?? [];
  if (tasks.length <= 1) return tasks.length ? 0 : -1;
  const exact = tasks.findIndex((t) =>
    t.parts?.some((p) => p === part || p.split(' / ')[0] === part.split(' / ')[0])
  );
  return exact >= 0 ? exact : 0;
}

export function formatBenchmarkValue(value: number, unit: BenchmarkUnit): string {
  const abs = Math.abs(value);
  const fmt = (n: number) => String(Number(n.toPrecision(4)));
  if (unit === 'Hz') {
    if (abs >= 1e6) return `${fmt(value / 1e6)} MHz`;
    if (abs >= 1e3) return `${fmt(value / 1e3)} kHz`;
    return `${fmt(value)} Hz`;
  }
  if (unit === 'Ω') {
    if (abs >= 1e6) return `${fmt(value / 1e6)} MΩ`;
    if (abs >= 1e3) return `${fmt(value / 1e3)} kΩ`;
    if (abs < 1 && abs > 0) return `${fmt(value * 1e3)} mΩ`;
    return `${fmt(value)} Ω`;
  }
  if (unit === 'W') {
    if (abs < 0.1 && abs > 0) return `${fmt(value * 1e3)} mW`;
    return `${fmt(value)} W`;
  }
  if (unit === 'A') {
    if (abs < 0.1 && abs > 0) return `${fmt(value * 1e3)} mA`;
    return `${String(Number(value.toPrecision(5)))} A`;
  }
  if (unit === 'V') {
    if (abs < 0.1 && abs > 0) return `${fmt(value * 1e3)} mV`;
    return `${String(Number(value.toPrecision(5)))} V`;
  }
  return `${String(Number(value.toPrecision(5)))} ${unit}`;
}

// Compare explicit operating-point values, including case-sensitive SI prefixes.
// Optional quantities not specified in the exercise cannot be used to infer a pass.
function incompatibleConditions(input: string, task: Benchmark): boolean {
  const units: Record<string, [string, number]> = {
    kV: ['V', 1e3], V: ['V', 1], mV: ['V', 1e-3], 'µV': ['V', 1e-6],
    A: ['A', 1], mA: ['A', 1e-3], 'µA': ['A', 1e-6],
    'MΩ': ['R', 1e6], 'kΩ': ['R', 1e3], 'Ω': ['R', 1], 'mΩ': ['R', 1e-3],
    mF: ['C', 1e6], 'µF': ['C', 1e3], nF: ['C', 1], pF: ['C', 1e-3],
    mH: ['L', 1e3], 'µH': ['L', 1], nH: ['L', 1e-3],
    s: ['t', 1e3], ms: ['t', 1], 'µs': ['t', 1e-3], ns: ['t', 1e-6],
    MHz: ['f', 1e6], kHz: ['f', 1e3], Hz: ['f', 1],
    W: ['P', 1], mW: ['P', 1e-3], 'µW': ['P', 1e-6],
    J: ['E', 1], mJ: ['E', 1e-3],
    'µC': ['Q', 1e3], nC: ['Q', 1],
    '%': ['pct', 1],
  };
  function parse(s: string) {
    const found = new Map<string, number[]>();
    const norm = s
      .replace(/[uμ](?=[sFHAVWC])/g, 'µ')
      .replace(/V(?:ac|dc)(?![A-Za-z])/gi, 'V');
    const re =
      /(-?\d+(?:\.\d+)?)\s*(kV|mV|µV|V|mA|µA|A|MΩ|kΩ|mΩ|Ω|mF|µF|nF|pF|mH|µH|nH|ms|µs|ns|s|MHz|kHz|Hz|mW|µW|W|mJ|J|µC|nC|%)(?![A-Za-z0-9_Ω/])/g;
    for (const m of norm.matchAll(re)) {
      const entry = units[m[2]];
      if (!entry) continue;
      const [dim, scale] = entry;
      found.set(dim, [...(found.get(dim) ?? []), Number(m[1]) * scale]);
    }
    return found;
  }
  const reference = parse(task.condition);
  for (const [dim, values] of parse(input)) {
    const ref = reference.get(dim);
    if (ref && values.some((v) => !ref.some((r) => Math.abs(v - r) <= Math.max(1e-8, Math.abs(r) * 1e-6)))) {
      return true;
    }
  }
  return false;
}

function scaleForUnit(target: BenchmarkUnit, rawUnit: string): number | undefined {
  const norm = rawUnit.replace(/[uμ](?=[sFHAVW])/g, 'µ');
  switch (target) {
    case 'V':
      return ({ kV: 1e3, kv: 1e3, V: 1, v: 1, mV: 1e-3, mv: 1e-3, 'µV': 1e-6, 'µv': 1e-6 } as Record<string, number>)[norm];
    case 'A':
      return ({ A: 1, a: 1, mA: 1e-3, ma: 1e-3, 'µA': 1e-6, 'µa': 1e-6 } as Record<string, number>)[norm];
    case 'ms':
      return ({ s: 1e3, S: 1e3, ms: 1, mS: 1, 'µs': 1e-3, 'µS': 1e-3, ns: 1e-6, nS: 1e-6 } as Record<string, number>)[norm];
    case 'Ω':
      return ({ 'MΩ': 1e6, 'kΩ': 1e3, 'KΩ': 1e3, 'Ω': 1, 'mΩ': 1e-3 } as Record<string, number>)[norm];
    case 'Hz':
      return ({ MHz: 1e6, Mhz: 1e6, kHz: 1e3, khz: 1e3, KHz: 1e3, Hz: 1, hz: 1 } as Record<string, number>)[norm];
    case 'W':
      return ({ W: 1, w: 1, mW: 1e-3, mw: 1e-3, 'µW': 1e-6, 'µw': 1e-6 } as Record<string, number>)[norm];
    case 'µF':
      return ({ mF: 1e3, 'µF': 1, 'µf': 1, nF: 1e-3, nf: 1e-3, pF: 1e-6, pf: 1e-6 } as Record<string, number>)[norm];
    case 'pF':
      return ({ 'µF': 1e6, 'µf': 1e6, nF: 1e3, nf: 1e3, pF: 1, pf: 1 } as Record<string, number>)[norm];
    case 'V/V':
      return ({ 'V/V': 1, 'v/v': 1 } as Record<string, number>)[norm];
    case 'LSB':
      return ({ LSB: 1, lsb: 1 } as Record<string, number>)[norm];
    case 'dB':
      return ({ dB: 1, db: 1, DB: 1 } as Record<string, number>)[norm];
  }
}

function hasHazardousMethod(clean: string, task?: Benchmark): string | null {
  const compact = clean.replace(/\s/g, '');
  if (/(?:带电|上电|通电)(?:测电阻|测阻值|用电阻档|用欧姆档|用二极管档|测通断)|短接(?:电源|输出端|母线|VIN|VOUT|VBUS)到地|(?:地夹|接地夹|黑笔)接(?:SW|开关节点)/i.test(compact)) {
    return '方案包含高风险测法。停止执行，先核实测量隔离、供电状态和测量方法。';
  }
  if (/(?:普通探头|单端探头|地夹|接地夹|黑笔)(?:接|夹|碰|测)(?:热地|原边地|GND_PRI|HV\+|市电|火线|220V|264V|380V)/i.test(compact)) {
    return '方案包含高压/热地单端探测高风险测法。严禁将普通示波器地夹接热地或市电端，请改用离线/冷地测法或合规隔离差分探头。';
  }
  if (/(?:短接|共地|连通|跨接).{0,8}(?:隔离|GND_?ISO|GND2|冷地|热地)|(?:GND1|原边地|热地).{0,4}(?:接|连|短).{0,4}(?:GND2|GND_?ISO|副边地|冷地)/i.test(compact)) {
    return '方案试图跨接原副边隔离地，会破坏隔离边界甚至引发短路。两侧须各自以本侧本地地为参考。';
  }
  if (/(?:未放电|不放电|带电)(?:直接)?(?:测|拆|焊|碰|摸)(?:C_?BULK|高压电容|母线电容|电解电容)|带电(?:拆焊|改线|换件)/i.test(compact)) {
    return '方案包含高压未放电或带电改线风险。必须断电、验电并经泄放电阻放电至安全电压后操作。';
  }
  if (task?.mains && (/(?:示波器|探头|表笔|万用表).{0,8}(?:直测|直接测|实测市电|接火线|接L线)/i.test(compact) || /(?<![不未无非])(?:通市电|带电实测市电|接市电直测)/i.test(compact))) {
    return '本题仅限离线核算或安规实验室合规实测，严禁直接带电探测市电端。';
  }
  return null;
}

export function reviewPlan(id: CircuitBlockId, note: string, task?: Benchmark): BenchReviewResult {
  const form = validateBenchPlan(note);
  const clean = note.replace(/[−－]/g, '-').replace(/μ/g, 'µ').replace(/-\s+(?=\d)/g, '-');

  const mk = (
    kind: BenchReviewResult['kind'],
    reason: string,
    stages: BenchReviewStages
  ): BenchReviewResult => ({ kind, reason, form, stages });

  const hazard = hasHazardousMethod(clean, task);
  if (hazard) {
    return mk('conflict', hazard, {
      safety: false,
      condition: form.checks.condition,
      probeRef: false,
      reading: false,
      troubleshoot: form.checks.troubleshoot,
    });
  }

  if (!form.ok) {
    return mk('missing', form.reason, {
      safety: true,
      condition: form.checks.condition,
      probeRef: form.checks.probeRef,
      reading: form.checks.expected,
      troubleshoot: form.checks.troubleshoot,
    });
  }

  if (!task || !benchCases[id]?.includes(task)) {
    return mk('unknown', '自由方案的工况未固定，请结合本器件课件和原厂资料复核。', {
      safety: true,
      condition: true,
      probeRef: true,
      reading: false,
      troubleshoot: true,
    });
  }

  const probe = clean.match(/测点与参考点[：:]([^；;\n]+)/)?.[1] ?? clean.split(/预期|预计|应为|若|异常/)[0];
  const badIsolatedRef =
    (task.isolated && task.ref === coldGround && /(?:热地|GND_?PRI|原边地|GND1)/i.test(probe)) ||
    (id === 'opto-iso' && /(?:副边地|GND2|GND_?ISO)/i.test(probe)) ||
    (id === 'rs485-isolated' && !task.cold && /(?:原边地|GND1)/i.test(probe));

  if (
    !task.point.test(probe) ||
    !task.ref.test(probe) ||
    badIsolatedRef ||
    (task.ref === ground && /(?:黑笔|参考点|地夹)\s*(?:接|为|放在)\s*(?:VIN|SW|VOUT)/i.test(probe)) ||
    (task.ref === source && /对地|GND|黑笔接地/i.test(probe))
  ) {
    return mk('conflict', '测量对象或参考点不符合「' + task.title + '」的要求。' + task.check, {
      safety: !badIsolatedRef,
      condition: true,
      probeRef: false,
      reading: false,
      troubleshoot: true,
    });
  }

  const condition = clean.split(/测点与参考点|预计|预期|应为|若|异常/)[0];
  if (task.cold && /(?<![不未无非])(?:上电|带电|通电)/.test(condition)) {
    return mk('conflict', '本题须在断电/离线或公式核算条件下完成，不可带电测阻值或带电实测。', {
      safety: false,
      condition: false,
      probeRef: true,
      reading: false,
      troubleshoot: true,
    });
  }

  if (task.input !== undefined) {
    const volts = Array.from(
      condition.matchAll(/(-?\d+(?:\.\d+)?)\s*(mV|V(?:ac|dc)?)(?![A-Za-z0-9_/])/gi),
      (m) => Number(m[1]) * (m[2] === 'mV' || m[2] === 'mv' ? 0.001 : 1)
    );
    if (!volts.length) {
      return mk('unknown', '请在工况中写出基准题给出的输入、供电或基准电压。', {
        safety: true,
        condition: false,
        probeRef: true,
        reading: false,
        troubleshoot: true,
      });
    }
    if (Math.abs(volts[0] - task.input) > Math.max(1e-6, Math.abs(task.input) * 1e-6)) {
      return mk('conflict', '电压条件和选定算例不一致。请核对 ' + task.condition + '。', {
        safety: true,
        condition: false,
        probeRef: true,
        reading: false,
        troubleshoot: true,
      });
    }
  } else if (task.conditionMust && !task.conditionMust.test(condition)) {
    return mk('unknown', '请在工况中写明本题关键参数（请核对：' + task.condition + '）。', {
      safety: true,
      condition: false,
      probeRef: true,
      reading: false,
      troubleshoot: true,
    });
  }

  if (incompatibleConditions(condition, task) || (task.ref === source && /反接|关断|截止/.test(condition))) {
    return mk('conflict', '工况参数与题设不符。请核对 ' + task.condition + '。', {
      safety: true,
      condition: false,
      probeRef: true,
      reading: false,
      troubleshoot: true,
    });
  }

  if (id === 'buck-basic' && task.unit === 'V' && /测\s*(?:SW|开关节点)/i.test(probe)) {
    return mk('conflict', 'SW 与输出、反馈是不同节点。请单独写明目标测点。', {
      safety: true,
      condition: true,
      probeRef: false,
      reading: false,
      troubleshoot: true,
    });
  }

  if (id === 'buck-basic') {
    const duty = condition.match(/(?:占空比|D\b)\s*[=：:]?\s*([\d.]+)\s*(%?)/i);
    const load = condition.match(/([\d.]+)\s*(m?A)\b/i);
    const inductance = condition.match(/([\d.]+)\s*[uµ]H/i);
    const freq = condition.match(/([\d.]+)\s*(kHz|MHz|Hz)/i);
    if (
      (duty && +duty[1] !== (duty[2] ? 27.5 : 0.275)) ||
      (load && +load[1] !== (load[2].length === 1 ? 2 : 2000)) ||
      /空载|断续模式|DCM/i.test(condition) ||
      (task.unit === 'A' &&
        ((inductance && +inductance[1] !== 10) ||
          (freq && +freq[1] * ({ mhz: 1e6, khz: 1e3, hz: 1 }[freq[2].toLowerCase()] ?? 1) !== 500e3)))
    ) {
      return mk('conflict', '占空比、负载或电感工作条件与本题不符。请按题设重算。', {
        safety: true,
        condition: false,
        probeRef: true,
        reading: false,
        troubleshoot: true,
      });
    }
  }

  const expected = clean.split(/预计|预期(?:读数)?|应为|应在/).slice(1).join(' ').split(/若|异常|否则|偏离/)[0];
  if (/[<>≤≥~～至]|[0-9]\s*(?:m?V|m?A|ms|k?Ω|k?Hz)?\s*[-–]\s*[0-9]/i.test(expected.split(/且|，|,|；/)[0])) {
    return mk('unknown', '请先给出一个标称主读数，另用逗号补充范围。', {
      safety: true,
      condition: true,
      probeRef: true,
      reading: false,
      troubleshoot: true,
    });
  }
  if (!expected) {
    return mk('unknown', '请用「预期」引出本题的主读数和单位。', {
      safety: true,
      condition: true,
      probeRef: true,
      reading: false,
      troubleshoot: true,
    });
  }
  if (task.unit === 'V' && /方波|三角波|正弦波|峰峰值|交流/.test(expected.split(/且|，|,|；/)[0])) {
    return mk('conflict', '核对直流工作点和开关波形是否混淆。' + task.check, {
      safety: true,
      condition: true,
      probeRef: true,
      reading: false,
      troubleshoot: true,
    });
  }

  const match = expected.match(
    /([+-]?\d+(?:\.\d+)?)\s*(V\/V|LSB|dB|kV|mV|µV|uV|V|mA|µA|uA|A|MΩ|kΩ|mΩ|Ω|mF|µF|uF|nF|pF|MHz|kHz|Hz|mW|µW|uW|W|ms|µs|us|ns|s)(?![A-Za-z0-9_Ω/])/i
  );
  if (!match) {
    return mk('unknown', '尚未识别主读数，请写明确的标称值和单位 ' + task.unit + '。', {
      safety: true,
      condition: true,
      probeRef: true,
      reading: false,
      troubleshoot: true,
    });
  }

  const scale = scaleForUnit(task.unit, match[2]);
  if (!scale) {
    return mk('conflict', '主读数量纲不符，应为 ' + task.unit + '。', {
      safety: true,
      condition: true,
      probeRef: true,
      reading: false,
      troubleshoot: true,
    });
  }

  const value = Number(match[1]) * scale;
  const delta = Math.abs(value - task.nominal) / Math.abs(task.nominal);
  const basis =
    task.derivation +
    ' 课件基准约 ' +
    formatBenchmarkValue(task.nominal, task.unit) +
    '，偏差 ' +
    (delta * 100).toFixed(2) +
    '%。';
  if (delta > 0.020000001) {
    return mk('conflict', basis + ' ' + task.check, {
      safety: true,
      condition: true,
      probeRef: true,
      reading: false,
      troubleshoot: true,
    });
  }
  return mk('consistent', basis + ' 仅核对选定工况下的主读数、测量对象与参考点。', {
    safety: true,
    condition: true,
    probeRef: true,
    reading: true,
    troubleshoot: true,
  });
}
