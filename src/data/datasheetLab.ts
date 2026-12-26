type SheetReference = {
  model: string;
  revision: string;
  url: string;
  facts: { page: number; section: string; fact: string }[];
};

type SheetCheck = {
  skill: string;
  prompt: string;
  locate: string;
  reason: string;
} & ({
  kind: 'number';
  expected: number;
  tolerance: number;
  unit: string;
} | {
  kind: 'choice';
  options: Record<string, string>;
  expected: string;
});

export type SheetTask = {
  id: string;
  title: string;
  subtitle: string;
  keywords: string;
  brief: string;
  sources: SheetReference[];
  questions: SheetCheck[];
  verify: string;
  warning: string;
};

export const SHEET_TASKS: SheetTask[] = [
  {
    id: 'sheet-ldo',
    title: 'TPS73101 · 分清额定电流与限流',
    subtitle: 'SYS-03 · 核对可调 LDO 的反馈脚、选型边界与功耗',
    keywords: 'TPS73101DBVR LDO U2 过流保护 限流 EN FB NR 压差 热耗 ATE',
    brief: '供应商建议换用同系列固定输出版本。原板 U2 由反馈电阻与 DAC 调压，输入 5.0 V，当前输出目标 2.5 V，负载 120 mA。先核对 DBV 五脚封装，再判断哪些手册参数可以用于设计。',
    sources: [{
      model: 'TI TPS73101DBVR',
      revision: 'SBVS034P · Rev. P',
      url: 'https://www.ti.com/lit/ds/symlink/tps731.pdf',
      facts: [
        { page: 3, section: '图 4-1、表 4-1 · DBV 顶视图', fact: '1 接输入，2 接地，3 高电平使能，5 输出。可调版的 4 脚为 FB，固定版同一脚为 NR，供基准降噪。' },
        { page: 4, section: '§5.3 · 推荐工作条件', fact: '输入 1.7～5.5 V，输出电流 0～150 mA，工作结温 −40～125 °C。输入还需满足稳压压差要求。' },
        { page: 5, section: '§5.5 · VFB、ICL、IREV', fact: '可调版在结温 25 °C 时，VFB 典型为 1.204 V。输出降到标称的 90% 时，ICL 最小、典型、最大分别为 150、360、500 mA。IREV 行带脚注 (5)，限定固定输出版本。' },
      ],
    }],
    questions: [
      {
        kind: 'choice', skill: '查引脚', prompt: 'OrCAD 中哪组网络适合这颗可调版 U2？',
        locate: '对照 DBV 顶视图与表 4-1，先区分控制脚和取样脚。',
        options: { bypass: '3 接使能，4 只接降噪电容到地', feedback: '3 接使能，4 接反馈分压与 DAC 注入节点', swap: '3 接反馈分压，4 接使能' },
        expected: 'feedback',
        reason: '3 脚 EN 控制开关，4 脚 FB 让误差放大器知道输出是否达标。固定版把 4 脚用作 NR，不能照搬原来的调压网络。',
      },
      {
        kind: 'number', skill: '查边界', prompt: '在满足压差和散热条件时，推荐工作区允许的最大输出电流是多少？',
        locate: '在 §5.3 找 IOUT，再去 §5.5 对照 ICL 行的测试前提。',
        expected: 150, tolerance: 0, unit: 'mA',
        reason: 'IOUT 的推荐上限为 150 mA。超过这个电流已经离开推荐范围，保护是否介入需另看 ICL。',
      },
      {
        kind: 'number', skill: '算功耗', prompt: '按题设工作点，忽略静态电流和反馈支路，调整管约发热多少？',
        locate: '先求调整管两端压差，再乘以流过它的负载电流。',
        expected: 300, tolerance: 0.5, unit: 'mW',
        reason: '(5.0 − 2.5) V × 120 mA = 300 mW。还需按真实封装、铜皮、环境温度与热阻核对结温。',
      },
      {
        kind: 'choice', skill: '判保护', prompt: '负载偶尔要求 220 mA。能把这颗 LDO 当作精确的 150 mA 保护器吗？',
        locate: '检查 ICL 所在行的输出电压与最小、典型、最大三列。',
        options: { ideal: '可以，超过 150 mA 必定立即切断', margin: '可以，360 mA 典型值能覆盖 220 mA', limit: '不能。应另定限流要求并验证保护，或重新选型' },
        expected: 'limit',
        reason: 'ICL 的 150～500 mA 是在输出已降到标称 90% 时给出的范围。无法据此保证在 150 mA 精确动作，也不能拿典型 360 mA 作连续负载预算。',
      },
      {
        kind: 'choice', skill: '核脚注', prompt: '能将 §5.5 的 IREV 最大值 10 µA 直接写入原板可调版的验收单吗？',
        locate: '读完反向漏电流行，再往下找到该行的版本脚注。',
        options: { verify: '先查可调版适用条件与外围反灌路径，再设验收上限', all: '可以，同系列同封装就适用', enabled: '可以，EN 高低与反向漏电无关' },
        expected: 'verify',
        reason: '脚注 (5) 限定固定输出版本，该行还约束 EN 与输入、输出电压。原板 DAC、FB 和接口可能另有漏电路径，需分别核实。',
      },
    ],
    verify: '用限流电源与假负载替代 DUT，核对安全的 DAC 初值再使能。万用表黑笔接 U2.2，测 IN、EN、FB 与 OUT。正常闭环时 FB 约 1.204 V，OUT 约 2.5 V。示波器以 EN 上升沿触发，检查启动过冲和负载变化后的恢复。',
    warning: '把同系列固定版直接贴入会失去原有的可调反馈。若 OUT 异常，先查 4 脚网络和订货后缀，再查负载。不要靠短路输出寻找保护点。',
  },
  {
    id: 'sheet-pmos',
    title: 'AO3401A · 栅压能否支撑负载',
    subtitle: 'SYS-02 · 从栅源电压查导通电阻，评估替代管',
    keywords: 'AO3401A PMOS Q1 R3 R10 R11 漏电 栅极 体二极管 VGS RDS 导通电阻 选型',
    brief: '拔掉 USB 后，Q1 的 D 接 VBAT，S 接 VSYS。题设 PA9 高阻，D1 提供恒定 100 µA 漏电，其他支路忽略。R3 为 10 kΩ，另有 R10 与 R11 串联共 25 kΩ，两路都从 G 接地。给定模拟读数 S 对地 3.30 V。',
    sources: [{
      model: 'AOS AO3401A · SOT23',
      revision: 'Rev. 3.1 · 2023-12',
      url: 'https://www.aosmd.com/res/datasheets/AO3401A.pdf',
      facts: [
        { page: 1, section: 'SOT23 顶视图与极限值', fact: '顶视图和底视图互为镜像，单独一侧引脚标 D，另侧是 G、S。VGS 的绝对极限为 ±12 V，VDS 额定为 −30 V，两项都以源极为参考。' },
        { page: 2, section: '静态参数 · RDS(ON)', fact: '结温 25 °C。VGS = −2.5 V、ID = −2.5 A 时，导通电阻典型 60 mΩ、最大 85 mΩ。VGS = −4.5 V、ID = −3.5 A 时上限 60 mΩ。门限电压有独立测试条件。' },
        { page: 3, section: '图 3～5 · 典型曲线', fact: '导通电阻与栅压、漏极电流、结温有关。读取趋势时应同时看曲线标注，量产边界要回到参数表。' },
      ],
    }],
    questions: [
      {
        kind: 'choice', skill: '核方向', prompt: '根据题设和封装顶视图，单独一侧的引脚该接哪条网？',
        locate: '用第 1 页顶视图找单侧引脚的功能名，再对照本题接法。',
        options: { gate: 'VBUS / Q1.G', source: 'VSYS', drain: 'VBAT' },
        expected: 'drain',
        reason: '单侧为 D，本题接电池。体二极管允许从 D 向 S 建立初始通路；若把 D、S 画反，关断态的电流路径也会反向。',
      },
      {
        kind: 'number', skill: '算驱动', prompt: '两条下拉支路都正常时，求 VGS 的绝对值，保留两位小数。',
        locate: '求 G 到地的并联等效阻值，先算对地栅压，再与 S 相减。',
        expected: 2.59, tolerance: 0.005, unit: 'V',
        reason: '等效 10 kΩ ∥ 25 kΩ ≈ 7.143 kΩ，VG ≈ 0.714 V。VGS = 0.714 − 3.30 ≈ −2.586 V，所求幅值约 2.59 V。',
      },
      {
        kind: 'number', skill: '读上限', prompt: '只查 VGS = −2.5 V、ID = −2.5 A、结温 25 °C 这行，RDS(ON) 最大值是多少？',
        locate: '第 2 页先对齐偏置和测试电流，再找 Max 列。',
        expected: 85, tolerance: 0, unit: 'mΩ',
        reason: '该行上限 85 mΩ。60 mΩ 在这一行是典型值，在 −4.5 V 那一行才是上限。实际题设工作点与测试点并不完全相同。',
      },
      {
        kind: 'number', skill: '改件复算', prompt: '若 R3 开路，仍把 S 对地暂按 3.30 V 处理，求新的 |VGS|。',
        locate: '再次列出从 G 到地仍然连通的支路。',
        expected: 0.8, tolerance: 0.005, unit: 'V',
        reason: 'R10 与 R11 仍提供 25 kΩ 泄放。VG = 100 µA × 25 kΩ = 2.50 V，VGS = −0.80 V。此时不能套用 −2.5 V 下的低阻上限。若 VSYS 已跌落，要用同时刻读数重算。',
      },
      {
        kind: 'choice', skill: '判替代', prompt: '备选 PMOS 封装相同，只列出 −10 V 下的低导通电阻。如何处理？',
        locate: '对照本电路实际栅压、门限条件与导通电阻的测试点。',
        options: { need: '暂不批准，补查低栅压、热态导通与引脚方向', pass: '门限电压幅值足够小即可批准', parallel: '两只并联就一定满足低压要求' },
        expected: 'need',
        reason: '门限描述刚开始导通时的条件。还要对齐可得到的 VGS、负载、温升、脉冲能力和封装焊盘。缺少低栅压资料时应保留未验证状态。',
      },
    ],
    verify: '仅在共地低压教学台架，用限流电源模拟电池。万用表依次查 G、S 对地值；切换瞬间示波器两通道均参考同一板地，取 G−S 数学差并观察 VSYS 谷值。记录负载与温度。',
    warning: '100 µA 是算例。若实测栅压偏高，断电、断开所有电源并确认放电后核对 R3 和分压支路，同时排查 D1 漏电。单个栅压读数无法唯一定位开路。',
  },
  {
    id: 'sheet-shift',
    title: 'LVC 与 AXC · 核对电平转换替代料',
    subtitle: 'SYS-03 · 检查 1.2 V 接口、方向控制与输入裕量',
    keywords: 'SN74LVC1T45DBVR SN74AXC1T45DBVR DIR VIH VCCB 电平转换 1.2 V IO 替代',
    brief: 'ATE 主控侧 VCCA 固定 3.3 V，DUT 侧 VCCB 需要切换 1.2 V 和 1.8 V。原件是 LVC，候选是 AXC，均选 DBV 六脚版。回读时 DUT 在本负载下保证高电平最低 0.96 V。先按标称供电计算，不计地弹与噪声。',
    sources: [{
      model: 'TI SN74LVC1T45DBVR',
      revision: 'SCES515N · Rev. N',
      url: 'https://www.ti.com/lit/ds/symlink/sn74lvc1t45.pdf',
      facts: [
        { page: 2, section: '图 4-1、表 4-1 · DBV', fact: '从 1 脚起依次是 VCCA、GND、A、B、DIR、VCCB。DIR 低时信号由 B 到 A。' },
        { page: 4, section: '§5.3 · 电源与输入高门限', fact: '两侧供电各需 1.65～5.5 V。方向控制按 VCCA 判定，当 VCCA 为 3～3.6 V，DIR 高电平至少 2 V。' },
      ],
    }, {
      model: 'TI SN74AXC1T45DBVR',
      revision: 'SCES882E · Rev. E',
      url: 'https://www.ti.com/lit/ds/symlink/sn74axc1t45.pdf',
      facts: [
        { page: 3, section: '图 4-1、表 4-1 · DBV', fact: '1 接 VCCA，2 接地，3、4 分别是 A、B 数据脚，5 接 DIR，6 接 VCCB。DIR 高时 A 传到 B，低时反向。' },
        { page: 5, section: '§5.3 · VCCI 与 DIR 分行', fact: '两侧供电各为 0.65～3.6 V。数据输入侧电源 VCCI 在 1.1～1.95 V 时 VIH 最小为 0.65 × VCCI。DIR 单独参考 VCCA，3～3.6 V 档要求至少 2 V 才保证高电平。' },
      ],
    }],
    questions: [
      {
        kind: 'choice', skill: '核封装', prompt: '在这两个 DBV 版本中，主控电源、DUT 电源和方向信号应如何连接？',
        locate: '逐一对照两份表 4-1，排除其他封装的视图。',
        options: { right: '1 接 3.3 V，6 接 DUT 电源，5 接 DIR', reversed: '6 接 3.3 V，1 接 DUT 电源，5 接 DIR', signal: '1 接 3.3 V，5 接 DUT 电源，6 接 DIR' },
        expected: 'right',
        reason: '两个 DBV 版本的这三个脚一致。若把 1 和 6 对调，数据脚所属电源域和 DIR 的参考电平都会变化。',
      },
      {
        kind: 'choice', skill: '筛选料号', prompt: '只看推荐供电范围，哪个方案能覆盖题设两档电压？',
        locate: '将 A、B 两侧的电压分别代入两份 §5.3 的最小值和最大值。',
        options: { both: '两者都可以', lvc: '仅 LVC', axc: '仅 AXC' },
        expected: 'axc',
        reason: '1.2 V 低于 LVC 的 1.65 V 下限。AXC 覆盖本题 3.3 V 与 1.2/1.8 V 的组合，但还需核对时序、负载和掉电状态。',
      },
      {
        kind: 'number', skill: '算裕量', prompt: '采用 AXC，在 1.2 V 档由 DUT 向主控送数，B 脚的保证高电平裕量为多少？',
        locate: '取 AXC 数据输入行算 VIH(min)，然后用 DUT 的 VOH(min) 减去它。注意单位。',
        expected: 180, tolerance: 0.5, unit: 'mV',
        reason: 'B 是输入，VCCI = VCCB。VIH(min) = 1.2 × 0.65 = 0.78 V，裕量 = 0.96 − 0.78 = 0.18 V。实板还要扣除电源容差、串阻压降、地弹和噪声。',
      },
      {
        kind: 'number', skill: '核控制', prompt: '改用 AXC 后，主控发往 DUT 时 DIR 的保证高电平下限是多少？',
        locate: '在控制输入行找参考电源，与数据输入行分开。',
        expected: 2, tolerance: 0.001, unit: 'V',
        reason: 'DIR 由 3.3 V 的 VCCA 定义，高电平至少 2 V。用 1.2 V 信号驱动这个脚，无法保证切到 A→B。',
      },
      {
        kind: 'choice', skill: '评估变更', prompt: '下一版还要把 VCCB 直接切到 5 V。能否沿用上述单颗 AXC？',
        locate: '别只查最低供电，把新增档位也放进候选器件的推荐范围。',
        options: { all: '可以，引脚相同就允许 5 V 供电', split: '不能。重选覆盖全部档位的方案或分开通道，并加电压档位约束', serial: '可以，只要在数据线上串电阻' },
        expected: 'split',
        reason: '5 V 超过 AXC 推荐供电上限 3.6 V，串联数据电阻不能降低 VCCB。旧 LVC 也不能同时覆盖 1.2 V。',
      },
    ],
    verify: '先用万用表核对 1 和 6 脚对 2 脚的电压。确认另一端已释放总线后，再切换 DIR。示波器同时观察 DIR、A、B，比较 B 端高电平、边沿和采样时刻。',
    warning: '先确认线路没有双端同时驱动。若只在 1.2 V 档丢码，分别核对 B 端数据门限和 5 脚控制电平，再排查时序或串联电阻。',
  },
  {
    id: 'sheet-sense',
    title: 'INA180A3 · 检流通道换料复核',
    subtitle: 'ATE 高边采样 · 看懂增益、引脚变体与输入失调',
    keywords: 'ATE INA180A3IDBVR INA180B3IDBVR 高边电流 检流 放大器 Kelvin 开尔文 偏移 失调',
    brief: '一条独立的 ATE 高边检流通道，供电 5 V，分流电阻高端 12 V，RSHUNT = 100 mΩ，假负载电流 150 mA，环境 25 °C。原件是 A3，仓库有同封装的 B3。请判断能否直接替换。',
    sources: [{
      model: 'TI INA180A3IDBVR / INA180B3IDBVR',
      revision: 'SBOS741H · Rev. H',
      url: 'https://www.ti.com/lit/ds/symlink/ina180.pdf',
      facts: [
        { page: 4, section: '表 5-1、图 6-1 / 6-2、表 6-1', fact: 'A3 与 B3 均为 100 V/V，A1 为 20 V/V。两种 DBV 变体都用 2 脚接地、5 脚供电。A3 的 1、3、4 脚依次为 OUT、IN+、IN−，B3 对应 IN+、IN−、OUT。' },
        { page: 7, section: '§7.3 · 电源与共模范围', fact: 'VS 要求 2.7～5.5 V，输入共模范围为 −0.2～26 V。高端采样时 IN+ 接母线侧，IN− 接负载侧。' },
        { page: 8, section: '§7.5 · VOS、G、EG', fact: '默认环境 25 °C、VS = 5 V、VIN+ = 12 V，输入失调上限幅值为 500 µV。VIN+ 为 0 V 时另一行给出 150 µV。增益误差另有输出范围条件。' },
      ],
    }],
    questions: [
      {
        kind: 'choice', skill: '查变体', prompt: '板上 1 脚连 ADC，3 脚接母线侧，4 脚接负载侧。哪些器件能同时保留引脚分配和原增益？',
        locate: '表 5-1 查增益，表 6-1 要看对应变体列。',
        options: { both: 'A3 与 B3 都能', a3: '只有 A3', a1: 'A1 与 A3 都能' },
        expected: 'a3',
        reason: 'B3 虽有相同增益，却把 1 脚改作 IN+，4 脚改作 OUT。A1 引脚相同但增益变为 20 V/V。用同一封装直接代换可能连错网络。',
      },
      {
        kind: 'number', skill: '算压差', prompt: '按标称值，分流电阻两端 VIN+ − VIN− 是多少？',
        locate: '把 mΩ 先换成 Ω，再乘以 mA，得到 mV。',
        expected: 15, tolerance: 0.01, unit: 'mV',
        reason: '150 mA × 0.1 Ω = 15 mV。负载端电压约 11.985 V。共模接近 12 V，放大的是两端之间的差值。',
      },
      {
        kind: 'number', skill: '算读数', prompt: '忽略误差，原板 U3 的输出电压是多少？',
        locate: '将分流压差乘以表 5-1 给出的标称增益，检查输出是否落在供电范围内。',
        expected: 1.5, tolerance: 0.001, unit: 'V',
        reason: '15 mV × 100 = 1.50 V。若误贴 A1，理想输出只有 0.30 V。相同输入压差下输出缩小五倍，是核查增益后缀的线索。',
      },
      {
        kind: 'number', skill: '估误差', prompt: '只计输入失调，在题设测试点对应的电流误差幅值上限是多少？',
        locate: '在 §7.5 对齐 VIN+ 的测试条件。输入折算失调电压除以分流电阻即可。',
        expected: 5, tolerance: 0.01, unit: 'mA',
        reason: '500 µV ÷ 0.100 Ω = 5 mA。150 µV 对应 VIN+ = 0 V。这里已用输入折算值，无需再乘增益。总误差还包括分流电阻、温漂、增益、ADC 与走线。',
      },
      {
        kind: 'choice', skill: '定位异常', prompt: '示波器显示输出低于预期。哪一步能区分取样布线误差和放大器选错？',
        locate: '分别建立电阻本体、放大器输入、放大器输出三段证据。',
        options: { trace: '在同一负载下比对分流电阻焊盘、U3 输入差压与 U3 输出', scaler: '直接把软件电流乘五', swap: '只凭增益相同就先换装 B3' },
        expected: 'trace',
        reason: '焊盘与芯片输入差压不符时先查开尔文取样和焊点；输入正确而输出比例不符时再查料号、供电、饱和与负载。',
      },
    ],
    verify: '用适当量程的浮置万用表分别跨接分流电阻焊盘与 U3 的 IN+、IN−。示波器以板地为参考测 OUT，观察负载阶跃。如果要看高边差分波形，使用符合共模范围与分辨率要求的差分探头。',
    warning: '高边两端都不在地电位。不要把接地示波器的地夹夹到任一高边测点。确认断电放电后，再沿分流焊盘核对两根独立取样线。',
  },
];

export function sheetAnswerValid(q: SheetCheck, value = ''): boolean {
  if (q.kind === 'choice') return Object.prototype.hasOwnProperty.call(q.options, value);
  return /^(?:\d+(?:\.\d+)?|\.\d+)$/.test(value.trim()) && Number.isFinite(Number(value));
}

export function sheetAnswerCorrect(q: SheetCheck, value = ''): boolean {
  if (!sheetAnswerValid(q, value)) return false;
  return q.kind === 'choice' ? value === q.expected : Math.abs(Number(value) - q.expected) <= q.tolerance + 1e-10;
}

export function sheetReviewed(task: SheetTask, answers: string[]): boolean {
  return answers[task.questions.length] === 'reviewed' && task.questions.every((q, i) => sheetAnswerValid(q, answers[i]));
}

export function sheetCoach(taskId: string, answers: string[]): string {
  const task = SHEET_TASKS.find(t => t.id === taskId);
  if (!task) return '请选择一份数据手册，先核对完整型号、封装和测试条件。';
  const checked = sheetReviewed(task, answers);
  const focus = task.questions.find((q, i) => checked ? !sheetAnswerCorrect(q, answers[i]) : !sheetAnswerValid(q, answers[i]));
  return [
    task.title, task.brief,
    ...task.sources.map(s => s.model + ' · ' + s.revision + ' ' + s.url + '\n' + s.facts.map(f => 'p.' + f.page + ' ' + f.section).join('，')),
    checked ? '已提交。' + (focus ? '优先复查“' + focus.skill + '”。' + focus.reason : '本组已答对。' + task.verify)
      : '尚未提交，请只提示查表路径和计算步骤，保留最终答案供学员独立判断。' + (focus ? focus.prompt + ' ' + focus.locate : '先复核量纲、引脚方向与条件列。'),
    checked ? task.warning : '',
  ].join('\n');
}
