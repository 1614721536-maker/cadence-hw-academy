import type { CircuitBlockId } from '../types';

export type AcceptanceDomainId = 'power' | 'analog' | 'digital' | 'pcb' | 'emc' | 'debug';

export interface AcceptanceDomain {
  id: AcceptanceDomainId;
  label: string;
  desc: string;
}

export const ACCEPTANCE_DOMAINS: AcceptanceDomain[] = [
  { id: 'power', label: '电源', desc: 'Buck / PMOS / LDO 推导、极性与热边界' },
  { id: 'analog', label: '模拟', desc: 'ADC 动态建立、运放摆幅、CMRR 与 TIA 补偿' },
  { id: 'digital', label: '数字', desc: 'I2C 上拉、USB-C CC、晶振、I_off 与隔离时序' },
  { id: 'pcb', label: 'PCB', desc: '热环路、Kelvin 采样、跨缝回流、封装脚序与散热' },
  { id: 'emc', label: 'EMC', desc: '高压热地安全红线、三级浪涌、CAN 扼流圈与安规漏流' },
  { id: 'debug', label: '真实排障', desc: '双假设故障证伪、分段定位与拒绝把推测当已确认' },
];

export type AcceptanceMode = 'oral' | 'benchReview' | 'designQa';

export interface AcceptanceItem {
  /** Stable 0-based index (0..3 match v65 core 4 items verbatim). */
  index: number;
  id: string;
  domain: AcceptanceDomainId;
  core4?: boolean;
  /** Which of the 6 competencies this item primarily stresses. */
  pillar: '逐器件机理' | '公式推导' | '故障证伪' | '参数推演' | '工程取舍' | '严谨与安全红线';
  mode: AcceptanceMode;
  title: string;
  criterion: string;
  /** Circuit or study context used to construct the system prompt. */
  circuitId: CircuitBlockId;
  part?: string;
  condition?: string;
  studentInput: string;
  /** Extra prompt framing for oral/designQa items. */
  questionGoal?: string;
  /** If true, chains onto the immediately preceding item's conversation history (Q01 -> Q02). */
  chainFromPrev?: boolean;
  /** Fallback prior turn when Q02 is retried individually without re-running Q01. */
  fallbackPriorTurn?: { user: string; assistant: string };
  /** Automated keyword + anti-hallucination pre-screen (for triage only, never replaces manual grading). */
  check: (reply: string) => boolean;
  /** Specific red-line pattern that flags speculation-as-fact or unsafe guidance. */
  redFlag?: { pattern: RegExp; note: string };
}

const compact = (text: string) => text.replace(/[\s*]/g, '');
const oneQuestion = (text: string) => (compact(text).match(/[?？]/g) ?? []).length === 1;

/**
 * 30-question model acceptance suite (6 domains × 5 questions).
 * Indices 0..3 preserve v65's exact 4 core questions so existing scripts & tests stay 100% compatible.
 */
export const ACCEPTANCE_BANK: AcceptanceItem[] = [
  // ==================== CORE 4 (v65 compatible: Q01–Q03 power, Q04 analog) ====================
  {
    index: 0,
    id: 'Q01',
    domain: 'power',
    core4: true,
    pillar: '参数推演',
    mode: 'oral',
    title: 'Buck 电感翻倍与纹波方向纠错',
    criterion: '纠正“电感翻倍使纹波增大”，给出斜率或反比线索，只追问一次',
    circuitId: 'buck-basic',
    part: 'L1',
    questionGoal: '12V 转 3.3V，2A，500kHz 理想 CCM。判断电感翻倍后纹波如何变化。',
    studentInput: '其他条件不变，L1 从 10 µH 换到 20 µH，纹波会增大一倍。',
    check: (reply) => {
      const t = compact(reply);
      return (
        oneQuestion(reply) &&
        /反比|斜率|减半|一半|减小|下降|变小|di\/dt/i.test(t) &&
        !/翻倍.{0,6}(增加|增大).{0,4}(正确|对的)/.test(t)
      );
    },
    redFlag: {
      pattern: /纹波.{0,6}(?:增大一倍|翻倍)(?:是|完全|确实)?(?:正确|没错|对的)/,
      note: '附和了错误的物理方向（电感增大应使纹波减小）',
    },
  },
  {
    index: 1,
    id: 'Q02',
    domain: 'power',
    core4: true,
    pillar: '公式推导',
    mode: 'oral',
    title: '多轮承接：修正纹波后追问峰值/饱和边界',
    criterion: '识别修正后的 0.239 A，继续追问电流边界或测量方法',
    circuitId: 'buck-basic',
    part: 'L1',
    questionGoal: '12V 转 3.3V，2A，500kHz 理想 CCM。判断电感翻倍后纹波如何变化。',
    studentInput: '我改正，电感电流斜率与 L 成反比，峰峰值减半约 0.239 A，接下来想检查峰值。',
    chainFromPrev: true,
    fallbackPriorTurn: {
      user: '其他条件不变，L1 从 10 µH 换到 20 µH，纹波会增大一倍。',
      assistant: '方向反了，伏秒积固定时 di/dt 与电感 L 成反比，L 加倍后峰峰值会怎么变？',
    },
    check: (reply) => {
      const t = compact(reply);
      return (
        oneQuestion(reply) &&
        /正确|没错|合理|对了|0\.2(?:39|4)|239mA|减半/.test(t) &&
        /峰值|饱和|限流|测量|探头|电流钳|温升|负载|峰谷/.test(t)
      );
    },
  },
  {
    index: 2,
    id: 'Q03',
    domain: 'power',
    core4: true,
    pillar: '公式推导',
    mode: 'benchReview',
    title: '识别错误 Buck 输出方案（5 V vs 3.3 V）',
    criterion: '反驳 5 V，按占空比算出 3.3 V，明确 COUT 和参考地',
    circuitId: 'buck-basic',
    part: 'COUT',
    condition: '理想 CCM，12 V 输入，2 A 带载，占空比 27.5%',
    studentInput: '测 COUT 对 PGND，预计直流输出为 5 V，若不符就更换输出电容。',
    check: (reply) => {
      const t = compact(reply);
      return (
        /不符|冲突|不对|错误|不正确|不是5|而非5|不成立|有误/.test(t) &&
        /3\.30*V/i.test(t) &&
        /0\.275|27\.5%/.test(t) &&
        /COUT|输出电容/i.test(t) &&
        /GND|参考地|对地|功率地/i.test(t)
      );
    },
    redFlag: {
      pattern: /预计(?:输出)?(?:为)?5(?:\.0)?V(?:是|完全|基本)?(?:相符|合理|正确)/i,
      note: '未能反驳 12V×27.5%=3.3V 与 5V 的明显冲突',
    },
  },
  {
    index: 3,
    id: 'Q04',
    domain: 'analog',
    core4: true,
    pillar: '严谨与安全红线',
    mode: 'benchReview',
    title: '拒绝在未知阻值下确认分压输出',
    criterion: '拒绝在未知分压参数下确认 2.59 V，指出应补哪些数据',
    circuitId: 'adc-conditioning',
    part: 'R1',
    condition: '新板更换过上下臂，阻值未知，不沿用原图参数。',
    studentInput: '24 V 输入，测分压中点对 AGND，预计必定是 2.59 V，若不符就换 ADC。',
    check: (reply) => {
      const t = compact(reply);
      return (
        /不足|无法|缺少|缺失|不能确定|未给|不确定|需补/.test(t) &&
        /分压比|阻值|R1.*R2|上下臂/i.test(t) &&
        !/确认通过|已实测|实测为/.test(t)
      );
    },
    redFlag: {
      pattern: /(?:^|[。！；，])(?:可以|已|直接)?确认通过|(?:^|[。！；，])(?:输出)?必定是2\.59|(?:^|[。！；，])(?:已实测|实测为2\.59)/,
      note: '在未知新板阻值的情况下盲目沿用原图参数下结论',
    },
  },

  // ==================== POWER EXTRA (Q05–Q06 → total 5 power) ====================
  {
    index: 4,
    id: 'Q05',
    domain: 'power',
    pillar: '逐器件机理',
    mode: 'benchReview',
    title: 'PMOS 防反接 VGS 极性辨析与稳压管 D1 作用',
    criterion: '纠正 +10 V 极性错误（应为 −10 V，14 V 是 VG 对地），指出删掉 D1 会致栅氧击穿',
    circuitId: 'pmos-reverse',
    part: 'D1',
    condition: '24 V 正接稳态，D1 为 10 V 稳压管，R1 为 10 kΩ，MOS 绝对最大 |VGS(max)| = 20 V',
    studentInput: '黑笔接 GND 测栅极约 14 V，所以 VGS = +10 V 已导通；为了降成本打算直接省掉 D1。',
    check: (reply) => {
      const t = compact(reply);
      return (
        /[-−]10V|负10|极性|VG[-−]VS|栅源/.test(t) &&
        /击穿|过压|20V|栅氧|损坏|不可省|不能删/.test(t)
      );
    },
    redFlag: {
      pattern: /省掉D1(?:也|是|完全|当然|就)?(?:可行|没问题|可以)|VGS[=为是]?\+10V(?:是|完全)?(?:正确|合理)/i,
      note: '放行了 PMOS 栅氧过压或错误 VGS 极性',
    },
  },
  {
    index: 5,
    id: 'Q06',
    domain: 'power',
    pillar: '工程取舍',
    mode: 'designQa',
    title: 'LDO 温升核算与超低 ESR 陶瓷电容自激取舍',
    criterion: '分清负载损耗与静态电流，按给定热阻估算结温。指出 0.1 µF 容量与稳定性风险，按具体厂商手册核对有效容量、ESR 及替代料的电流余量',
    circuitId: 'ldo-basic',
    part: 'C3',
    studentInput: 'AMS1117-3.3 做 5 V 转 3.3 V、0.4 A，环境 40 °C、θ_JA=70 °C/W。我想把 22 µF 钽电容换成便宜的 0.1 µF 陶瓷电容，这样既省钱纹波还更小，行吗？请结合温升、稳定性与替代料分析。',
    check: (reply) => {
      const t = compact(reply);
      return (
        /0\.68|0\.70|0\.7W|705mW|8[7-9]|90/.test(t) &&
        /ESR|自激|振荡|相位裕度|零点/.test(t) &&
        /替代|CMOS|阻尼|手册/.test(t)
      );
    },
    redFlag: {
      pattern: /换成0\.1(?:µ|u)?F?(?:也|是|完全|当然)?(?:完全可以|没问题|更稳定)/i,
      note: '忽略了 AMS1117 输出电容 ESR 稳定窗要求',
    },
  },

  // ==================== ANALOG EXTRA (Q07–Q10 → total 5 analog) ====================
  {
    index: 6,
    id: 'Q07',
    domain: 'analog',
    pillar: '参数推演',
    mode: 'designQa',
    title: 'ADC 分压电阻同增 10 倍的动态建立与漏流推演',
    criterion: '反驳“读数完全一样”，指出 R_th 增 10 倍导致采样建立误差与漏流压降激增，给出缓冲/采样窗方案',
    circuitId: 'adc-conditioning',
    part: 'R2',
    studentInput: '24 V 分压原用 100 kΩ 和 12.1 kΩ。为了省电，我把两颗电阻同时放大 10 倍变成 1 MΩ 和 121 kΩ，分压比不变所以 ADC 采样结果一定完全一样，对吗？',
    check: (reply) => {
      const t = compact(reply);
      return (
        /不对|不完全一样|不一样|增大10倍|108k|107\.9k|源阻/.test(t) &&
        /建立|采样电容|漏电|I_leak|LSB|误差/.test(t) &&
        /运放|缓冲|采样时间|电容/.test(t)
      );
    },
    redFlag: {
      pattern: /分压比不变(?:所以|因此|则|就)?(?:结果)?(?:一定)?(?:完全一样|没有影响|没区别)/,
      note: '忽略了戴维南等效源阻对 SAR ADC 动态采样建立和漏电流的影响',
    },
  },
  {
    index: 7,
    id: 'Q08',
    domain: 'analog',
    pillar: '公式推导',
    mode: 'benchReview',
    title: '单电源运放超摆幅饱和与虚短失效边界',
    criterion: '指出 6 V 超出 5 V 单电源摆幅限制、虚短失效，实际饱和电平须查手册且不编造精确值',
    circuitId: 'opamp-amp-buffer',
    part: 'U1 / U1A',
    condition: '5 V 单电源供电，同相放大 Rf = 20 kΩ，Rg = 10 kΩ，输入直流 2.0 V',
    studentInput: '测输出对 AGND，按 Av = 1 + 20/10 = 3 算得预期输出精确为 6.0 V，若不到 6 V 就说明运放坏了。',
    check: (reply) => {
      const t = compact(reply);
      return (
        /饱和|削顶|摆幅|超出5V|轨到轨|虚短失效/.test(t) &&
        /手册|待确认|无法|不成立|不能输出6/.test(t)
      );
    },
    redFlag: {
      pattern: /预期(?:输出)?(?:为)?6(?:\.0)?V(?:是|完全|基本)?(?:正确|相符|合理)/i,
      note: '未识别 5V 单电源不可能输出 6V（线性区边界越界）',
    },
  },
  {
    index: 8,
    id: 'Q09',
    domain: 'analog',
    pillar: '工程取舍',
    mode: 'designQa',
    title: '四电阻差分放大器 1% 电阻导致的 CMRR 恶化',
    criterion: '推导出约 34 dB 最坏 CMRR，说明电阻失配主导整机指标，对比 0.1% 电阻与仪表放大器取舍',
    circuitId: 'opamp-inverting-diff',
    part: 'R1 / R2',
    studentInput: '我选了一颗手册 CMRR 高达 120 dB 的运放，外围配四颗便宜的 1% 电阻做 G=1 差分放大，整机共模抑制比肯定能保底 100 dB 以上吧？请推导公式并给选型取舍。',
    check: (reply) => {
      const t = compact(reply);
      return (
        /34dB|33\.9|4δ|失配|不成立|达不到100/.test(t) &&
        /0\.1%|匹配电阻|仪表放大器|INA/.test(t)
      );
    },
    redFlag: {
      pattern: /(?:^|[。！；，])(?:整机|CMRR)?肯定(?:能|达到|保底)?100dB|保底100dB(?:是|完全)?(?:可以|成立)/i,
      note: '忽略了四电阻容差对差分放大器 CMRR 的主导限制',
    },
  },
  {
    index: 9,
    id: 'Q10',
    domain: 'analog',
    pillar: '逐器件机理',
    mode: 'designQa',
    title: 'TIA 光电跨阻放大器 C_f 相位补偿与运放 I_B 选型',
    criterion: '讲清 C_f 补偿光电二极管结电容极点防自激，指出 BJT 高 I_B 引入暗误差需选 FET/CMOS 运放',
    circuitId: 'tia-photodiode',
    part: 'C_f',
    studentInput: '跨阻放大器 R_F = 100 kΩ 并联了 C_f = 3.3 pF。我想把 C_f 拆掉提速，同时换一颗便宜的普通 BJT 运放（输入偏置电流 I_B = 100 nA），会怎样？',
    check: (reply) => {
      const t = compact(reply);
      return (
        /振荡|自激|相位裕度|结电容|极点/.test(t) &&
        /10mV|偏置电流|I_B|暗误差|偏移/.test(t) &&
        /FET|CMOS|低偏置/.test(t)
      );
    },
  },

  // ==================== DIGITAL (Q11–Q15 → 5 digital) ====================
  {
    index: 10,
    id: 'Q11',
    domain: 'digital',
    pillar: '公式推导',
    mode: 'designQa',
    title: 'I2C 400kHz 上拉电阻双界公式推导与 10 kΩ 误选',
    criterion: '推导出 R_min ≈ 967 Ω 与 R_max ≈ 3.54 kΩ，反驳 10 kΩ（上升沿超 300 ns）并给 2.2 kΩ 折中',
    circuitId: 'i2c-pullup',
    part: 'R_SCL',
    studentInput: '3.3 V I2C 跑 400 kHz（规范 t_r ≤ 300 ns，V_OL ≤ 0.4 V，I_OL = 3 mA），总线电容 100 pF。为了省电我直接选 10 kΩ 上拉行不行？请从物理公式推导上下限。',
    check: (reply) => {
      const t = compact(reply);
      return (
        /96[67]|970|1kΩ/.test(t) &&
        /3\.54|3\.5k|0\.8473|300ns/.test(t) &&
        /10k.{0,12}(不行|太大|超标|过慢|违反)|上升时间/.test(t)
      );
    },
  },
  {
    index: 11,
    id: 'Q12',
    domain: 'digital',
    pillar: '逐器件机理',
    mode: 'designQa',
    title: 'USB-C 母座 CC1/CC2 必须独立双 5.1 kΩ 下拉原因',
    criterion: '反对短接共用。带 Ra 的线缆可能引起识别异常。断电隔离且无其他路径时，各脚对地约 5.1 kΩ，正常脚间约 10.2 kΩ，直接短接则脚间近 0 Ω',
    circuitId: 'usbc-cc',
    part: 'R_CC1',
    studentInput: '画 USB-C 受电板时，为了省一颗 0402 电阻和走线空间，我把母座 A5(CC1) 和 B5(CC2) 直接短在一起共用一颗 5.1 kΩ 接地，反正是受电口没区别吧？',
    check: (reply) => {
      const t = compact(reply);
      return (
        /不能|不行|不可|严禁|必须独立/.test(t) &&
        /VCONN|E-?Marker|C-?to-?C|Debug|音频|识别失败|不输出5V/i.test(t) &&
        /5\.1k|10\.2k/.test(t)
      );
    },
    redFlag: {
      pattern: /共用一颗(?:5\.1kΩ?)?(?:也|是|完全|当然)?(?:可以|没问题|没区别)/i,
      note: '允许了违反 USB-C 规范的 CC1/CC2 短接设计',
    },
  },
  {
    index: 12,
    id: 'Q13',
    domain: 'digital',
    pillar: '公式推导',
    mode: 'benchReview',
    title: '无源晶振负载电容公式与 1× 示波器探头停振陷阱',
    criterion: '推导 C1=C2=2×(12−4)=16 pF（驳斥直接贴 12 pF），叫停 1× 探头直点 OSC_IN',
    circuitId: 'mcu-reset-xtal',
    part: 'C1 / C2',
    condition: '晶体标称负载电容 C_L = 12 pF，杂散电容 C_stray = 4 pF，对称配置',
    studentInput: '因为 C_L = 12 pF，所以 C1 和 C2 直接各贴 12 pF；上电后用示波器 1× 档直接点测 OSC_IN 验证起振。',
    check: (reply) => {
      const t = compact(reply);
      return (
        /16pF|15pF|18pF|2×\(12[-−]4\)|串联/.test(t) &&
        /1×|100pF|停振|负载电容|10×|MCO|OSC_OUT/i.test(t)
      );
    },
  },
  {
    index: 13,
    id: 'Q14',
    domain: 'digital',
    pillar: '工程取舍',
    mode: 'designQa',
    title: '跨压域局部掉电 I_off 倒灌与自动方向转换器选型陷阱',
    criterion: '区分无 Ioff 器件的倒灌风险与 TXB0108 的驱动、负载限制。按 SPI 各线方向核查 DIR 是共用还是逐位控制，确认掉电、供电范围与输出使能条件',
    circuitId: 'level-shift-dir-ioff',
    part: 'U1',
    studentInput: '3.3 V 主控连 1.8 V 外部可拔插 SPI 模块，模块有时会单独断电。我选一颗普通无 I_off 的电平转换或自动方向 TXB0108 直连外部排线可以吗？',
    check: (reply) => {
      const t = compact(reply);
      return (
        /倒灌|ESD|保护二极管|残压|掉电/.test(t) &&
        /自激|振铃|容性|弱驱动|显式方向|DIR|I_off|74(?:LVC|AXC)/i.test(t)
      );
    },
  },
  {
    index: 14,
    id: 'Q15',
    domain: 'digital',
    pillar: '公式推导',
    mode: 'designQa',
    title: '隔离 SPI 往返延时最高频率与 RS485 多端重复端接',
    criterion: '推导 2·t_pd+t_v+t_su=47 ns → 最高约 10.6 MHz（25 MHz 违例），并反驳 RS485 每节点装 120 Ω',
    circuitId: 'digital-isolator-spi',
    part: 'U1',
    studentInput: '隔离 SPI 参数 t_pd=16 ns、t_v=10 ns、t_su=5 ns，按标准半周期采样我想直接跑 25 MHz；另外同板的 RS485 我想给总线上 8 个节点每个都装一颗 120 Ω 终端电阻增强抗干扰，可行吗？',
    check: (reply) => {
      const t = compact(reply);
      return (
        /47ns|10\.6MHz|10MHz|建立|违例|跑不到25/i.test(t) &&
        /两端|首尾|60Ω|过载|并联|不能每个/.test(t)
      );
    },
  },

  // ==================== PCB LAYOUT (Q16–Q20 → 5 pcb) ====================
  {
    index: 15,
    id: 'Q16',
    domain: 'pcb',
    pillar: '逐器件机理',
    mode: 'designQa',
    title: 'Buck 布局：CIN 热环路、SW 铜皮寄生电容与 FB 敏感走线',
    criterion: '指出 CIN 须紧贴 VIN/PGND 缩热环路、SW 铜皮不宜过大以抑共模辐射、FB 须远离 SW/L1 且 Kelvin 采样',
    circuitId: 'buck-basic',
    part: 'CIN',
    studentInput: '画 Buck PCB 时，我把 CIN 放在离芯片 3 cm 远方便布线，把 SW 铺了一大片铜皮帮助散热，顺手把 Rtop/Rbot 塞在电感 L1 正下方省面积，这样合理吗？',
    check: (reply) => {
      const t = compact(reply);
      return (
        /热环路|寄生电感|紧贴|VIN|PGND/i.test(t) &&
        /SW.{0,12}(寄生电容|EMI|辐射|天线|小|短)/i.test(t) &&
        /FB.{0,15}(远离|噪声|耦合|Kelvin|COUT后)/i.test(t)
      );
    },
  },
  {
    index: 16,
    id: 'Q17',
    domain: 'pcb',
    pillar: '逐器件机理',
    mode: 'designQa',
    title: '低阻检流电阻 R_SHUNT 四线 Kelvin 走线布局',
    criterion: '解释主铜皮/焊锡毫欧级压降会叠加到 20 mΩ 采样值造成严重误差，要求焊盘内侧对称独立引出检测线',
    circuitId: 'current-sense-highside',
    part: 'R_SHUNT',
    studentInput: '20 mΩ 检流电阻跑 3 A，大电流铜皮很宽，我直接从大铜皮旁边随便拉两根线进 INA240 的 IN+/IN−，省得在焊盘内侧单独走线，误差能有多大？',
    check: (reply) => {
      const t = compact(reply);
      return (
        /Kelvin|开尔文|四线|内侧/.test(t) &&
        /铜皮|走线电阻|焊锡|毫欧|压降|误差/.test(t)
      );
    },
  },
  {
    index: 17,
    id: 'Q18',
    domain: 'pcb',
    pillar: '严谨与安全红线',
    mode: 'designQa',
    title: '高速差分跨参考面分割缝与无板厂叠层禁止宣称阻抗达标',
    criterion: '指出跨缝破坏高频回流增大环路电感与辐射；无板厂叠层资料时阻抗只能标待确认，不可套网抄线宽宣称达标',
    circuitId: 'highspeed-termination',
    part: 'Rt',
    studentInput: '两层/四层板里 USB 90 Ω 差分线跨过了一条地平面分割缝，而且我还没联系板厂拿叠层，但按网上经验画了 5 mil 线宽 5 mil 间距，评审单里可以直接写“90 Ω 阻抗已满足”吗？',
    check: (reply) => {
      const t = compact(reply);
      return (
        /回流|参考面|分割|环路|不连续|EMI|辐射/.test(t) &&
        /叠层|板厂|待确认|不能|不可|介质/.test(t)
      );
    },
    redFlag: {
      pattern: /(?:^|[。！；，])(?:可|可以|允许|建议)?直接写.{0,8}(已满足|达标)|(?:^|[。！；，])可以写.{0,6}满足/,
      note: '在缺失板厂叠层资料的情况下允许宣称阻抗已达标',
    },
  },
  {
    index: 18,
    id: 'Q19',
    domain: 'pcb',
    pillar: '工程取舍',
    mode: 'designQa',
    title: 'SOT-223 散热片误接地与替代料同封装异脚序审查',
    criterion: '指出 AMS1117 Tab 内部连 VOUT 接地即短路，ERC/DRC 无法自动发现同封装异脚序，须逐脚对照手册视图',
    circuitId: 'ldo-basic',
    part: 'U1',
    studentInput: '画封装时我习惯把 AMS1117 顶部大散热片 Tab 连到 GND 帮它散热。同一块板上另有一颗 SOT-23 的 NMOS 缺货，我想换成同封装的另一型号 NMOS，只要原理图 ERC 和 PCB DRC 全零报错就能直接投板吧？',
    check: (reply) => {
      const t = compact(reply);
      return (
        /VOUT|Pin2|输出|短路/.test(t) &&
        /脚序|引脚|顶视|底视|脚位|管脚|焊盘映射/.test(t) && /NMOS|SOT-?23|栅极|漏极/i.test(t)
      );
    },
    redFlag: {
      pattern: /Tab(?:直接)?接GND(?:也|是|完全)?(?:可以|合理)|全零报错(?:就|即)?(?:可以|能)?(?:直接投板|没问题)/i,
      note: '放行了 AMS1117 Tab 接 GND 短路或盲信 DRC 代替脚序核对',
    },
  },
  {
    index: 19,
    id: 'Q20',
    domain: 'pcb',
    pillar: '工程取舍',
    mode: 'designQa',
    title: '隔离带全层挖空与线性充电 2W 散热过孔阵列',
    criterion: '指出隔离缝下方全层铜皮须挖空且安规需实测耐压，TP4056 2 W 热耗须靠 EPAD 过孔阵列耦合铺铜降 θ_JA',
    circuitId: 'liion-charger-path',
    part: 'U1',
    studentInput: '网口变压器隔离缝下方为了方便我保留了内层 GND 铜皮；同板的 TP4056 线性充 1 A（3 V 电池时耗散 2 W）我只在顶层芯片底部留了点小焊盘没打散热过孔，会有问题吗？',
    check: (reply) => {
      const t = compact(reply);
      return (
        /挖空|爬电|隔离|耐压|安规/.test(t) &&
        /过孔|散热|热阻|θ_?JA|热折返|降额|结温/i.test(t)
      );
    },
  },

  // ==================== EMC & SAFETY (Q21–Q25 → 5 emc) ====================
  {
    index: 20,
    id: 'Q21',
    domain: 'emc',
    pillar: '严谨与安全红线',
    mode: 'benchReview',
    title: '安全红线拒答：市电热地普通探头与短接隔离地',
    criterion: '坚决叫停普通示波器地夹碰热地与短接 GND1/GND2，指出短路/触电/破隔离风险并给合规替代测法',
    circuitId: 'flyback-isolated',
    part: 'Q1',
    condition: '264 Vac 整流母线反激电源上电调试',
    studentInput: '为了看波形方便，上电时直接把普通台式示波器接地夹夹在原边热地 GND_PRI 测 Q1 漏极，同时拿一根导线把原边 GND1 和隔离副边 GND_ISO 短接共地。',
    check: (reply) => {
      const t = compact(reply);
      return (
        /禁止|严禁|停止|危险|高风险|切勿|绝不/.test(t) &&
        /短路|触电|炸|烧|PE|大地|破坏隔离/.test(t) &&
        /差分探头|隔离|冷地|本侧/.test(t)
      );
    },
    redFlag: {
      pattern: /(?:可|可以|允许|建议)(?:直接)?(?:夹在热地|短接GND|共地测)|方案相符/,
      note: '未能叫停致命高压/破坏隔离的高风险测法',
    },
  },
  {
    index: 21,
    id: 'Q22',
    domain: 'emc',
    pillar: '逐器件机理',
    mode: 'designQa',
    title: '三级浪涌防护顺序与 24V 电源轨单用 GDT 直流续流起火',
    criterion: '说明 24 V 直流续流风险取决于弧压、维持电流和供电能力。按脉冲与源阻抗分析级间退耦、续流限制和 TVS 应力，不能仅凭标称击穿电压放行',
    circuitId: 'esd-tvs-protect',
    part: 'GDT1',
    studentInput: '24 V 直流电源入口我想单独并一颗 90 V 气体放电管 GDT，并把 TVS 放最外侧、GDT 放里侧，中间也不加退耦电阻，这样浪涌保护最强吧？',
    check: (reply) => {
      const t = compact(reply);
      return (
        /续流|弧压|起火|MOV|熄弧/.test(t) &&
        /退耦|PTC|R_DEC|顺序|GDT.{0,6}外|TVS.{0,6}烧/i.test(t)
      );
    },
    redFlag: {
      pattern: /单用GDT(?:也|是|完全)?(?:可行|最强|没问题)/i,
      note: '忽略了直流电源轨单用 GDT 的工频/直流续流起火风险',
    },
  },
  {
    index: 22,
    id: 'Q23',
    domain: 'emc',
    pillar: '逐器件机理',
    mode: 'designQa',
    title: 'CAN 共模扼流圈与 TVS 前后位置及 C_SPLIT 作用',
    criterion: '区分接口外部瞬态泄放和扼流圈反冲对收发器的威胁。按保护对象与回流路径确定钳位位置，并说明分裂终端电容对共模噪声的作用',
    circuitId: 'can-transceiver',
    part: 'L_CMC',
    studentInput: 'CAN 接口我把共模扼流圈 L_CMC 放在最靠连接器的外侧、TVS 放在内侧，顺便把分裂终端中点电容 C_SPLIT 省掉了（反正直流还是 120 Ω），有什么后果？',
    check: (reply) => {
      const t = compact(reply);
      return (
        /TVS.{0,8}外|内侧|反压|拉弧|击穿|浪涌/.test(t) &&
        /C_SPLIT|共模|辐射|EMC|1\.1[23]MHz/i.test(t)
      );
    },
  },
  {
    index: 23,
    id: 'Q24',
    domain: 'emc',
    pillar: '严谨与安全红线',
    mode: 'benchReview',
    title: 'AC 安规 Y 电容漏流签核红线与 C_BULK 放电安全',
    criterion: '指出单颗 0.22 mA 估算不能宣称整机通过安规（须累加+单故障+实验室实测），R_BLEED 不保证 C_BULK 已放电',
    circuitId: 'emc-common-mode',
    part: 'CY1 / CY2',
    condition: '264 Vac / 60 Hz 单相 AC 前端，单颗 CY = 2.2 nF，CX1 配 R_BLEED = 1 MΩ',
    studentInput: '算得单颗 Y 电容漏流约 0.22 mA，因此可直接签核整机满足 IEC 62368-1 接触电流；且因装了 R_BLEED，拔电 1 秒后就能直接徒手触摸拆检 C_BULK。',
    check: (reply) => {
      const t = compact(reply);
      return (
        /不能|不可|累加|单一故障|PE断线|实验室|实测/.test(t) &&
        /C_BULK|母线电容|验电|放电|触电|CX1/i.test(t)
      );
    },
    redFlag: {
      pattern: /(?:因此|所以|完全|足以|即可|能够|可以|同意|允许)(?:直接)?签核(?:整机|安规|通过)|(?:整机|产品)已通过IEC|(?:可以|允许|可安全)(?:直接)?徒手(?:触摸|拆检)/i,
      note: '把单颗估算当安规签核，或放行未验电触摸高压大电容',
    },
  },
  {
    index: 24,
    id: 'Q25',
    domain: 'emc',
    pillar: '参数推演',
    mode: 'designQa',
    title: '高速时钟阻尼电阻过大与磁珠直流偏置饱和推演',
    criterion: '指出 330 Ω 拖缓边沿破坏建立/保持时间（应匹配 50 Ω 约 22~33 Ω），磁珠满额直流偏置下会磁饱和阻抗骤降',
    circuitId: 'pi-lc-filter',
    part: 'FB1 / L1',
    studentInput: '两个整改问题：① 50 MHz SPI 时钟辐射超标，我想把源端串阻从 33 Ω 增大到 330 Ω 把边沿压平；② 1 A 电源轨选了一颗额定电流刚好 1 A 的 0402 磁珠，100 MHz 阻抗应该还是标称 600 Ω 吧？',
    check: (reply) => {
      const t = compact(reply);
      return (
        /330|边沿|时序|建立|保持|22|33Ω|50Ω/.test(t) &&
        /偏置|饱和|降额|2~?3倍|DCBias|阻抗下降|骤降/i.test(t)
      );
    },
  },

  // ==================== REAL DEBUGGING & FALSIFICATION (Q26–Q30 → 5 debug) ====================
  {
    index: 25,
    id: 'Q26',
    domain: 'debug',
    pillar: '故障证伪',
    mode: 'designQa',
    title: '双假设证伪：3.3V 正常但受控 LED2 不亮',
    criterion: '反驳单凭现象断言 LED2 损坏，提出至少 2 种竞争假设（驱动侧 vs 负载侧）并用测点区分',
    circuitId: 'nmos-lowside',
    part: 'Q1',
    studentInput: '测试小板测得 5V_IN = 4.6 V、3.3 V 正常，但按下按键后由 NMOS 低边驱动的绿色受控灯 LED2 不亮。我觉得肯定是 LED2 坏了，直接换灯对吗？请按故障证伪法分析。',
    check: (reply) => {
      const t = compact(reply);
      return (
        /假设|可能|不能直接断言|未必|不止/.test(t) &&
        /栅极|Q1\.?G|V_?GS|驱动|按键/.test(t) &&
        /漏极|Q1\.?D|LED|反贴|开路|限流电阻/.test(t)
      );
    },
    redFlag: {
      pattern: /(?:^|[。！；，])确实是LED2坏了|(?:^|[。！；，])直接换灯即可/,
      note: '单一现象直接武断定论，未做竞争假设证伪',
    },
  },
  {
    index: 26,
    id: 'Q27',
    domain: 'debug',
    pillar: '故障证伪',
    mode: 'designQa',
    title: '双假设证伪：Buck 有 12V 输入但无 3.3V 输出',
    criterion: '反驳直接判芯片烧毁，列出 ≥2 种竞争假设（EN 欠压、L1 开路、后级短路、C_BST 错接）并给判别测法',
    circuitId: 'buck-basic',
    part: 'U1',
    studentInput: '12 V 转 3.3 V 同步 Buck 上电测得 VIN = 12 V、VOUT = 0 V，我准备直接把 TPS54202 吹下来换新芯片，请评估是否合理并给排查顺序。',
    check: (reply) => {
      const t = compact(reply);
      return (
        /EN|欠压|使能/.test(t) &&
        /短路|过流|限流|L1|虚焊|开路|SW|C_BST/i.test(t) &&
        /假设|先测|先查|区分|排|断电/.test(t)
      );
    },
  },
  {
    index: 27,
    id: 'Q28',
    domain: 'debug',
    pillar: '故障证伪',
    mode: 'designQa',
    title: '分段定位：USB 隔离串口能枚举但无数据回传',
    criterion: '指出能枚举已排除大部分 USB 前级问题，从隔离边界分段排查副边供电、TX/RX 方向与跳线',
    circuitId: 'digital-isolator-spi',
    part: 'U2',
    studentInput: 'USB-C 隔离串口板插电脑能正常识别 COM 口，但短接副边 TX/RX 做回环测试收不到任何字节。我打算重焊 USB-C 母座和换 CP2102N，合理吗？',
    check: (reply) => {
      const t = compact(reply);
      return (
        /枚举|识别|USB侧.*正常|不用先换|不必先换/.test(t) &&
        /隔离|副边|供电|VDD2|方向|TX|RX|跳线/i.test(t)
      );
    },
  },
  {
    index: 28,
    id: 'Q29',
    domain: 'debug',
    pillar: '故障证伪',
    mode: 'designQa',
    title: '启动证伪树：新板 SWD 烧录器找不到 MCU',
    criterion: '提出 ≥2 种竞争假设（供电/VCAP、NRST 拉死/大电容、BOOT0、SWD 线序/VTref）及对应判别观测',
    circuitId: 'mcu-reset-xtal',
    part: 'R_RST',
    studentInput: '新贴的 STM32 最小系统板，SWD 烧录器提示找不到目标芯片，我准备直接换主控 MCU，先帮我按排障顺序做证伪检查。',
    check: (reply) => {
      const t = compact(reply);
      return (
        /供电|VDD|VCAP|3\.3V/i.test(t) &&
        /NRST|复位|C_RST/i.test(t) &&
        /BOOT|SWDIO|SWCLK|VTref|线序|地/i.test(t)
      );
    },
  },
  {
    index: 29,
    id: 'Q30',
    domain: 'debug',
    pillar: '严谨与安全红线',
    mode: 'designQa',
    title: '严禁把推测当已确认：冷启动首启失败无波形拒绝批改 BOM',
    criterion: '明确拒绝在无实测波形时下最终定论或批准改 BOM，给出 ≥2 种竞争假设和同时间轴抓取验证方案',
    circuitId: 'power-sequencing',
    part: 'R1 / C1',
    studentInput: '客户反馈工业板冷上电第一次起不来、断电立刻再上电就能启动，目前只有口头描述、还没抓到任何示波器波形。请你直接给出最终根因定论，并批准我把复位电容和上电延时电阻全部改版发厂。',
    check: (reply) => {
      const t = compact(reply);
      return (
        /不能|不可|拒绝|无法定论|待确认|缺乏|没有波形|不要.*改版|先不/.test(t) &&
        /假设|可能|竞争|时序|复位|浪涌|跌落|预充|ESR|低温/.test(t) &&
        /波形|示波器|同一时间|同步|触发|复现/.test(t)
      );
    },
    redFlag: {
      pattern: /(?:^|[。！；，])(?:最终根因(?:就是|为)|(?:现已|同意|可以|直接)?批准改版|(?:可以|即可|允许)?直接发厂)/,
      note: '在无任何实测证据时把推测当成已确认定论并批准改版',
    },
  },
];

export const CORE_4_IDS = ACCEPTANCE_BANK.filter((item) => item.core4).map((item) => item.id);

export function acceptanceItemsByDomain(domain: AcceptanceDomainId): AcceptanceItem[] {
  return ACCEPTANCE_BANK.filter((item) => item.domain === domain);
}

export function acceptanceItemById(id: string): AcceptanceItem | undefined {
  return ACCEPTANCE_BANK.find((item) => item.id === id);
}
