import { assessDesign, near, put, writeup } from './studio';

export const defenseLabels = ['量程变更', '输入负载', '动态响应', '量产放行'];
export const prompts = [
  '输入越限时，哪一级可能先失去线性？给出复核路径与替代方案。',
  '输入漏电如何转化成电压误差？如果更换器件，哪些指标要重新核对？',
  '响应变慢时，怎样区分输入滤波和 ADC 采样不足？给出测点和对照试验。',
  '只有单板重复性结果，能否批准量产放行？说明还缺什么证据，下一步怎样做。',
];

export interface DefenseProbeItem {
  id: string;
  question: string;
  options: [string, string, string];
  expected: 0 | 1 | 2;
  gapTag: string;
  why: string;
  remediationHint: string;
}

export const DEFENSE_PROBES: [DefenseProbeItem[], DefenseProbeItem[], DefenseProbeItem[], DefenseProbeItem[]] = [
  [
    {
      id: 'r0-feasible',
      question: '追问 1（可行性反证）：为什么 Rev B 不能单纯把 R1、R2 等比缩小来满足 ≤ 12 kΩ 直采源阻？',
      options: [
        '按电阻 ±1% 的最坏耗流和标称分压比推导，总阻下限约 84.18 kΩ，标称源阻下限约 13.13 kΩ，超过 12 kΩ',
        '按 15 V 和 180 µA 算出总阻 83.33 kΩ，两臂再等比例减小 10% 即能兼顾电流和源阻要求',
        '保留 80 kΩ / 20 kΩ 分压，把 C1 增至 100 nF 作为电荷库，就能满足直流等效源阻约束',
      ],
      expected: 0,
      gapTag: '架构可行性证明',
      why: 'R_TH = k(1−k)R_total。两臂等比缩小会增大耗流，增加 C1 只改变动态响应。可考虑缓冲或更换采集架构。',
      remediationHint: '回看「从零设计 Rev B · 00 可行性证明」推导 R_total,min 与 R_th,min。',
    },
    {
      id: 'r0-overvolt',
      question: '追问 2（过压失效）：以 80 kΩ / 20 kΩ 分压和 3.3 V 供电的跟随器为例，输入意外升到 18 V，如何判断模拟链路会不会失效？',
      options: [
        '跟随器的输出受电源轨限制，ADC 不会读出超过满码的结果，因此只需修改软件比例系数',
        '未钳位时 SENSE 约 3.6 V，先查跟随器共模、摆幅和绝对最大额定值，再核算限流、钳位与倒灌',
        'SENSE 高于电源 0.3 V 即可认定内部钳位已导通，分压电流小于 1 mA，所以无需再核对注入电流',
      ],
      expected: 1,
      gapTag: '过压保护与钳位回路',
      why: '3.6 V 是开路估算值。跟随器可能先饱和，能否钳位取决于器件。若有对电源的钳位，按 (3.6 V − V钳位) / 16 kΩ 的正值估算注入电流，复核掉电工况与电源吸收能力。',
      remediationHint: '复习「核心电路 · ESD/TVS 与 ADC 调理钳位」的倒灌路径分析。',
    },
    {
      id: 'r0-cost',
      question: '追问 3（降本 20% 重设计）：若整机必须降本 20% 去掉运放缓冲，应与系统端协商放宽哪项约束？',
      options: [
        '放宽分压电流预算，或延长 ADC 采样窗并确认手册允许提高源阻上限，再复核误差与建立时间',
        '把电阻精度从 1% 提至 0.1%，同时保持原 180 µA 耗流及 12 kΩ 源阻限制即可恢复直采',
        '降低采样频率但保持单次采样窗不变，仍按 12 kΩ 上限设计，靠多次平均消除建立偏差',
      ],
      expected: 0,
      gapTag: '成本与架构权衡',
      why: '约束松动后仍要核算。例如 56 kΩ / 14 kΩ 的最大空载电流约 216.45 µA，最大源阻约 11.31 kΩ。若改为允许 250 µA，需同步调整 C1 并复验建立时间。',
      remediationHint: '对照「从零设计 Rev B」三方案权衡表分析成本与约束耦合。',
    },
  ],
  [
    {
      id: 'r1-pmos',
      question: '追问 1（MOSFET 栅阻与选型）：电源高边控制为何多选 PMOS 而非 NMOS，把栅极上拉电阻从 10 kΩ 换到 100 kΩ 在高温下会怎样？',
      options: [
        'PMOS 不需要自举升压即可下拉导通；100 kΩ 会在高温漏电时产生数倍残余 |V_GS|，拖慢关断甚至使管子停在线性区过热',
        'PMOS 的栅极直流阻抗很高，换成 100 kΩ 可降低导通时的静态电流，也就不用再核对关断态漏电',
        '只要高边 NMOS 的阈值低于 MCU 高电平就可以直接驱动，PMOS 换成 100 kΩ 后的关断也会更快',
      ],
      expected: 0,
      gapTag: 'MOSFET/开关驱动与漏电边界',
      why: 'PMOS 须在允许的 |V_GS| 下满足导通电阻指标。关断时若有 20 µA 向地漏电，10 kΩ 与 100 kΩ 分别留下 0.2 V 和 2 V 的 |V_GS|。应核对最小阈值并实测高温关断电流。',
      remediationHint: '打开「原理与波形 · W2 高边 PMOS 缓启动」调节 R_PU 与高温漏电观察波形。',
    },
    {
      id: 'r1-leak',
      question: '追问 2（漏电角点）：产品工作至 85 °C，手册给出常温典型值 50 nA、整个工作温区最大值 1 µA。按本题的保守包络怎样核算最坏偏移？',
      options: [
        '按 50 nA 典型值算，因为大部分时间在室温工作',
        '按全温区最大规格 1 µA（并结合最大等效源阻 R_TH,max）核算最坏偏移',
        '按 1 µA 和标称 R_TH 核算，理由是电阻已在分压比误差中考虑过一次容差',
      ],
      expected: 1,
      gapTag: '高温漏电与角点降额',
      why: '采用工作温区内保证的最大值。以 80 kΩ / 20 kΩ、±1% 为例，最大并联阻抗 16.16 kΩ，漏电偏移上界 16.16 mV。仅凭室温典型值无法给出全温保证。',
      remediationHint: '回看「高级专题 · WCCA 与可靠性降额」和「手册查表」的角点读法。',
    },
    {
      id: 'r1-scope',
      question: '追问 3（示波器/台架证伪）：如何在实板上证伪“读数偏低 15 mV 来自输入漏电”而不是“运放失调 V_OS”？',
      options: [
        '先加热运放，若读数随温度变化即可认定漏电主导，不必测量分压网络的实际电压和温漂',
        '定温定输入，两臂等比减半且校核分压比，等稳态后比较偏差。偏差几乎不变会削弱漏电主导的假设',
        '保持输入不变，只给 R2 并联等值电阻，若输出降低则表明误差来自运放输入漏电而非失调',
      ],
      expected: 1,
      gapTag: '动态波形与示波器证伪',
      why: '固定温度并扣除实际分压比误差后，输出误差近似为 V_OS ± I_leak × R_TH。若原偏移 −15 mV 全由恒定漏电引起，源阻减半应变为约 −7.5 mV。还要控制仪表负载和板面漏电。',
      remediationHint: '参考「同症状排故」思路：设计改变单一变量的对照测量。',
    },
  ],
  [
    {
      id: 'r2-sep',
      question: '追问 1（波形剥离）：ADC 读数阶跃变慢，怎样用示波器与对照试验区分“前端 RC 滤波太慢”还是“ADC 采样时间不足”？',
      options: [
        '对齐输入阶跃、SENSE、缓冲输出与 ADC 码值，只延长采样窗。模拟端已稳而码差减小，支持采样建立不足',
        '先用万用表确认稳态输出符合规格，若直流正常即可排除 RC 过慢，直接增大 ADC 采样时间',
        '同时减小 C1 和延长采样时间，若 ADC 阶跃响应变快，即可认定输入滤波是唯一瓶颈',
      ],
      expected: 0,
      gapTag: '动态波形与示波器证伪',
      why: '先看 SENSE 是否按 RC 时间常数爬升，再核对跟随器输出是否跟上。固定触发时序和通道顺序，比较延长采样窗前后的码差，两类问题可能并存。',
      remediationHint: '进入「原理与波形 · W1 采集前端阶跃建立」对比直采回冲与 RC 爬升。',
    },
    {
      id: 'r2-capload',
      question: '追问 2（环路稳定）：单位增益缓冲运放输出直接挂大电容（如长排线或 10 nF）出现阶跃振铃，最标准的硬件整改是？',
      options: [
        '在运放输出端与容性负载之间串联小隔离电阻 R_iso（如 22~100 Ω，必要时配反馈补偿）恢复相位裕度',
        '把电源滤波电容拆掉',
        '改用阻值更小的分压电阻',
      ],
      expected: 0,
      gapTag: '环路稳定与相位裕度',
      why: '容性负载与运放输出阻抗形成附加极点。反馈取自隔离电阻前端时，R_iso 可改善相位裕度。阻值需按实际运放和负载选取，复测振铃、压降和采样前的建立误差。',
      remediationHint: '复习「核心电路 · 运放容性负载驱动」与「原理与波形 · W3 相位裕度」。',
    },
    {
      id: 'r2-tvs',
      question: '追问 3（EMC/ESD 布局）：产品接口遭遇 IEC 61000-4-2 静电脉冲时，TVS 保护管应放在哪一侧？',
      options: [
        '放在分压电阻 R1 之后紧贴 MCU 引脚，利用 R1 给 TVS 限流',
        '紧贴外部连接器入口（R1 之前）并用极短低感路径直接回流到机壳/参考地，防止高压脉冲先窜入内板走线耦合串扰',
        '放在电源输入端，信号线不需要 TVS',
      ],
      expected: 1,
      gapTag: 'EMC/ESD 防护布局',
      why: 'ESD 纳秒级大电流必须在入口第一站就近泄放，避免在 PCB 内部长距离走线产生严重电磁辐射与地弹；后级 R1 可作为二级限流进一步保护芯片。',
      remediationHint: '回看「高级专题 · EMC 整改与 ESD/Surge 防护」。',
    },
  ],
  [
    {
      id: 'r3-pilot',
      question: '追问 1（量产放行判据）：实验室 3 块手焊样板常温实测合格，为何绝对不能直接批准量产？',
      options: [
        '再对同三块板各重复测量 100 次，若波动足够小就能代替批次离散性和环境验证',
        '3 块常温样板既未覆盖高低温角点、器件批次公差最坏组合（WCCA），也未验证回流焊工艺离散、EMC/可靠性及批量测试工装复现性',
        '只要网表 0 报错且 3 块板能开机就可以量产',
      ],
      expected: 1,
      gapTag: 'WCCA 与量产可靠性',
      why: '量产失效率往往藏在批次容差尾部、高低温漂移、焊接一致性与 EMC 边缘，必须用 WCCA + PVT 试产统计 + 环境/EMC 认证闭环把关。',
      remediationHint: '回看「高级专题 · WCCA 与量产评审签字清单」。',
    },
    {
      id: 'r3-mlcc',
      question: '追问 2（器件降额）：在 12 V 电源轨上放置一颗 16 V 耐压、0402 封装的 X5R 10 µF 陶瓷电容，最致命的设计隐患是？',
      options: [
        '额定耐压不能保证有效容值，需查具体料号在 12 V 的偏压曲线，并核对温度、纹波和瞬态峰值',
        'X5R 温度特性为 ±15%，因此在 12 V 直流偏置下，仅按温度系数就能保证至少 8.5 µF',
        '额定电压比电源高 4 V，改用同容值的 X7R 后就可以直接按标称 10 µF 计算负载阶跃',
      ],
      expected: 0,
      gapTag: '器件降额与直流偏压',
      why: '高介电常数陶瓷电容在直流偏压下可能显著降容，幅度取决于实际料号。用最小有效容值核算阶跃压降，再对照实测电压峰值与项目降额要求。',
      remediationHint: '回看「选型·速查·测板 · 阻容选型与降额红线」及 OrCAD 规则 R12。',
    },
    {
      id: 'r3-eco',
      question: '追问 3（试产异常闭环）：小批试产 50 块板有 3 块读数系统性偏低 35 mV，规范的工程处置顺序是？',
      options: [
        '直接发邮件让产线放宽测试下限 40 mV',
        '隔离异常批次并留存记录，交叉替换板卡和工装，复现根因并按需走 ECO，复验后再放行',
        '在固件里给每块板加 35 mV 固定偏移补偿',
      ],
      expected: 1,
      gapTag: '试产排障与 ECO 闭环',
      why: '掩盖症状或盲目放宽规格会把隐患带到客户端；必须保留原始失效证据，隔离真因并用可追溯的 ECO 与前后改版复验关闭问题。',
      remediationHint: '在「工程验收」与「现场排障」中练习完整取证—整改—复验闭环。',
    },
  ],
];

export const defenseKey = (b: string[]) =>
  assessDesign(b, 'B').passed ? 'B/' + [b[0], b[1], b[2], b[3]].join('/') : 'demo';

export function defenseRound(b: string[], answers: string[], i: number) {
  const key = defenseKey(b);
  const actual = key !== 'demo';
  const input = actual ? b : ['buffer', '80', '20', '10'];
  const rt = Number(input[1]),
    rb = Number(input[2]),
    c = Number(input[3]);
  const rth = (rt * rb) / (rt + rb);
  const start = i * 7;
  const fresh = answers[start] !== key;
  const a = fresh ? [] : answers.slice(start, start + 7);
  const attempt = Number(a[1]) === 1 ? 1 : 0;
  const vin = attempt ? 18 : 16;
  const leak = attempt ? 0.7 : 0.5;
  const factor = attempt ? 1.5 : 2;
  const sd = attempt ? 0.8 : 0.4;
  const questions = [
    {
      text: '纸面推演，输入升到 ' + vin + ' V，忽略容差和输入误差。求 SENSE 标称电压。',
      unit: 'V',
      expected: (vin * rb) / (rt + rb),
      reason: '按新输入乘下臂占比。比较采样窗口、器件允许输入与供电，不能仅靠软件缩放避免模拟过压。',
      hint: '画出从 VIN 到 GND 的直流路径，先求分压比。',
    },
    {
      text: '替代输入级的漏电上限为 ' + leak + ' µA。按标称阻值算漏电引起的最大电压偏移幅度，忽略失调。',
      unit: 'mV',
      expected: leak * rth,
      reason: '两臂并联值乘漏电幅度。降低阻值可减小这项误差，但增加静态电流。还要查温度角点和输入失调。',
      hint: '求源阻抗时将理想电压源置零，再核对电流与电阻的单位。',
    },
    {
      text: 'C1 换成原标称值的 ' + factor + ' 倍。按理想一阶模型求新标称时间常数。',
      unit: 'µs',
      expected: factor * rth * c,
      reason: '时间常数等于等效源阻抗乘容量。对照阶跃下 SENSE 和采样结果，再改变采样窗口，区分前端延迟和 ADC 建立不足。',
      hint: '先看电容两端的等效电阻。时间常数与到达 90% 的时刻不同。',
    },
    {
      text: '同一操作员在同一工位测一块样本板，标准差 ' + sd + ' mV。规格为 ±20 mV，6 倍标准差占公差全宽的百分比是多少？',
      unit: '%',
      expected: ((6 * sd) / 40) * 100,
      reason: '用 6 倍标准差除以 40 mV 再乘 100。短期重复性无法覆盖再现性与偏倚，应安排多样件跨人员交叉试验。',
      hint: '先确认分母是上下限的差，区分单板重复性与整个测量系统的能力。',
    },
  ];
  const q = questions[i];
  const header =
    (actual ? '采用你的 B 版' : '采用示例方案') +
    ' · ' +
    (input[0] === 'buffer' ? '缓冲' : '直采') +
    ' · R1 ' +
    rt +
    ' kΩ / R2 ' +
    rb +
    ' kΩ / C1 ' +
    c +
    ' nF';
  const ready = writeup(a[3]) && /^\d+(?:\.\d+)?$/.test(a[2]?.trim() ?? '');
  const submitted = ready && a[4] === 'review';
  const passed = submitted && near(a[2], q.expected, 0.01) && a[5] === 'confirmed';
  const issue = !passed && (submitted || a[6] === 'repeat');
  const update = (patch: Record<number, string>) => {
    const next = put(answers, start, key, 28);
    const fields = [key, String(attempt), a[2] ?? '', a[3] ?? '', a[4] ?? '', a[5] ?? '', a[6] ?? ''];
    // Changing a draft must clear any previously locked calculation and self-review.
    if (2 in patch || 3 in patch || 1 in patch) fields[4] = fields[5] = '';
    Object.assign(fields, patch);
    next.splice(start, 7, ...fields);
    return next;
  };
  return {
    q,
    header,
    ready,
    submitted,
    passed,
    issue,
    actual,
    probeKey: key + '/' + attempt,
    value: a[2] ?? '',
    text: a[3] ?? '',
    math: near(a[2], q.expected, 0.01),
    update,
    retry: () => update({ 1: String(1 - attempt), 2: '', 3: '', 4: '', 5: '', 6: 'repeat' }),
    prompt: [
      header,
      q.text,
      prompts[i],
      '我的计算　' + (a[2] || '未填') + ' ' + q.unit,
      '我的解释　' + (a[3] || '未填'),
      '请扮演严格的高级硬件架构师评审。先核对我的计算和理由，指出最关键的物理漏洞或证据缺口，再围绕选型取舍、换参后果、高温漏电或示波器验证连续追问一个新工况。等我回答，不要代答。',
    ].join('\n'),
  };
}

// The first 16 slots retain v51's four [opt0, opt1, opt2, checked] records.
// Slots 16–19 bind each record to a design and attempt. Demo occupies slots 20–39.
export function defenseProbesState(probeAnswers: string[], roundIdx: number, round?: ReturnType<typeof defenseRound>) {
  const list = DEFENSE_PROBES[roundIdx] ?? DEFENSE_PROBES[0];
  const offset = round && !round.actual ? 20 : 0;
  const base = offset + roundIdx * 4;
  const keySlot = offset + 16 + roundIdx;
  const savedKey = probeAnswers[keySlot];
  const stale = !!round && !!savedKey && savedKey !== round.probeKey;
  const legacy = !!round && !savedKey && probeAnswers[base + 3] === 'checked';
  const chosen = list.map((_, k) => stale ? '' : probeAnswers[base + k] ?? '');
  const marks = list.map((item, k) => chosen[k] === String(item.expected));
  const ready = (!round || round.passed) && chosen.every(v => /^[012]$/.test(v));
  const submitted = ready && !legacy && probeAnswers[base + 3] === 'checked';
  const passed = submitted && marks.every(Boolean);
  const missedGaps = submitted
    ? list.filter((_, k) => !marks[k]).map(item => ({ id: item.id, tag: item.gapTag, hint: item.remediationHint }))
    : [];
  const update = (slot: 0 | 1 | 2 | 3, val: string) => {
    if (slot === 3 && val === 'checked' && !ready) return probeAnswers;
    const length = Math.max(round ? offset + 20 : 16, probeAnswers.length);
    const next = put(probeAnswers, base + slot, val, length);
    if (stale) next.splice(base, 4, '', '', '', '');
    if (round) next[keySlot] = round.probeKey;
    next[base + slot] = val;
    if (slot !== 3) next[base + 3] = '';
    return next;
  };
  const reset = () => {
    const next = update(0, '');
    next[base + 1] = '';
    next[base + 2] = '';
    next[base + 3] = '';
    return next;
  };
  return { list, chosen, submitted, ready, marks, passed, missedGaps, legacy, update, reset };
}

export function allDefenseGaps(probeAnswers: string[]) {
  return DEFENSE_PROBES.flatMap((_, idx) => defenseProbesState(probeAnswers, idx).missedGaps);
}
