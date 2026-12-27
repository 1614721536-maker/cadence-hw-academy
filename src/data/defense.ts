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
        '只要保证 ≤ 180 µA 与 2.90~3.10 V，最小总阻 ≥ 84.18 kΩ，标称并联源阻下限已达 13.13 kΩ > 12 kΩ，纯调阻数学无解',
        '因为电阻越小噪声越大，所以不能缩小阻值',
        '只要把电容 C1 换成 100 nF 就可以把直采等效源阻降到 12 kΩ 以下',
      ],
      expected: 0,
      gapTag: '架构可行性证明',
      why: '直流等效源阻 R_TH = k(1−k)R_total 与耗流存在刚性数学约束；电容 C1 无法改变直流稳态源阻抗，必须改用缓冲架构。',
      remediationHint: '回看「从零设计 Rev B · 00 可行性证明」推导 R_total,min 与 R_th,min。',
    },
    {
      id: 'r0-overvolt',
      question: '追问 2（过压失效）：输入意外升到 18 V 时，哪一级最先进入非线性/受损区，正确硬件防护是什么？',
      options: [
        '软件修改比例系数即可避免前端损坏',
        'SENSE 节点升至 ~3.6 V 触发 3.3 V 轨上的输入钳位二极管导通，必须核算上臂 R1 限流并外加独立钳位/限压保护',
        '电阻 R2 会首先击穿开路保护后级',
      ],
      expected: 1,
      gapTag: '过压保护与钳位回路',
      why: '模拟过压在进入数字域之前就会驱动运放/ADC 内部 ESD 二极管向 3.3 V 电源轨倒灌，软件缩放完全无法消除硬件过压。',
      remediationHint: '复习「核心电路 · ESD/TVS 与 ADC 调理钳位」的倒灌路径分析。',
    },
    {
      id: 'r0-cost',
      question: '追问 3（降本 20% 重设计）：若整机必须降本 20% 去掉运放缓冲，应与系统端协商放宽哪项约束？',
      options: [
        '放宽空载分压电流上限（如允许 250~300 µA）或延长 MCU ADC 采样保持时间以允许更高源阻',
        '把 1% 电阻降级为 10% 碳膜电阻以降低成本',
        '删掉滤波电容 C1 来抵消运放成本',
      ],
      expected: 0,
      gapTag: '成本与架构权衡',
      why: '去掉缓冲器要重新打开可行域，只能从“放宽分压功耗预算”或“延长采样窗提高允许源阻”两条物理边界入手，不能靠牺牲基础精度或滤波。',
      remediationHint: '对照「从零设计 Rev B」三方案权衡表分析成本与约束耦合。',
    },
  ],
  [
    {
      id: 'r1-pmos',
      question: '追问 1（MOSFET 栅阻与选型）：电源高边控制为何多选 PMOS 而非 NMOS，把栅极上拉电阻从 10 kΩ 换到 100 kΩ 在高温下会怎样？',
      options: [
        'PMOS 不需要自举升压即可下拉导通；100 kΩ 会在高温漏电时产生数倍残余 |V_GS|，拖慢关断甚至使管子停在线性区过热',
        'PMOS 导通电阻一定比同封装 NMOS 小；换成 100 kΩ 只会更省电没有副作用',
        'NMOS 不能用于直流开关，所以只能选 PMOS',
      ],
      expected: 0,
      gapTag: 'MOSFET/开关驱动与漏电边界',
      why: '高边 PMOS 仅需相对源极下拉栅极即可进入低阻欧姆区；但栅极电阻过大时，I_leak × R_PU 压降放大且关断放电变慢，高温极易热失控。',
      remediationHint: '打开「原理与波形 · W2 高边 PMOS 缓启动」调节 R_PU 与高温漏电观察波形。',
    },
    {
      id: 'r1-leak',
      question: '追问 2（漏电角点）：常温下芯片手册典型漏电 50 nA，85 °C 最大值标 1 µA，做最坏情况（WCCA）应按哪个值核算？',
      options: [
        '按 50 nA 典型值算，因为大部分时间在室温工作',
        '按全温区最大规格 1 µA（并结合最大等效源阻 R_TH,max）核算最坏偏移',
        '漏电流是随机噪声，正负平均后可忽略为零',
      ],
      expected: 1,
      gapTag: '高温漏电与角点降额',
      why: '半导体结漏电流随温度每升高约 10 °C 翻倍，WCCA 必须按最高工作结温下的 Max 规格叠加最坏电阻值，不能拿常温 Typ 糊弄评审。',
      remediationHint: '回看「高级专题 · WCCA 与可靠性降额」和「手册查表」的角点读法。',
    },
    {
      id: 'r1-scope',
      question: '追问 3（示波器/台架证伪）：如何在实板上证伪“读数偏低 15 mV 来自输入漏电”而不是“运放失调 V_OS”？',
      options: [
        '直接看软件 ADC 码值就能区分',
        '保持输入电压不变，临时并联电阻把等效源阻 R_TH 减半（或加 10× 源阻对照）并配合局部加热，若偏差随 R_TH 与温度成比例变化则为漏电主导',
        '把滤波电容 C1 焊大 10 倍，看直流偏差是否消失',
      ],
      expected: 1,
      gapTag: '动态波形与示波器证伪',
      why: '电压误差 ΔV = V_OS + I_leak · R_TH：V_OS 与 R_TH 无关，而漏电误差严格与 R_TH 呈线性正比且对温度高度敏感，改变 R_TH 做对照即可一刀切开。',
      remediationHint: '参考「同症状排故」思路：设计改变单一变量的对照测量。',
    },
  ],
  [
    {
      id: 'r2-sep',
      question: '追问 1（波形剥离）：ADC 读数阶跃变慢，怎样用示波器与对照试验区分“前端 RC 滤波太慢”还是“ADC 采样时间不足”？',
      options: [
        '同时抓 SENSE 波形与 ADC 采样结果，并只加长 ADC 采样保持窗口：若 SENSE 本身按 τ 缓慢爬升则为前端 RC 主导；若 SENSE 已稳但缩短采样窗误差激增则是采样建立不足',
        '只要用万用表测直流稳态电压即可分辨',
        '更换更高主频的 MCU 即可判断',
      ],
      expected: 0,
      gapTag: '动态波形与示波器证伪',
      why: '直接观察模拟节点 SENSE 的真实时域建立曲线，再单变量调整 ADC 采样周期，就能把模拟前端带宽与采样电容充电不足完全拆开。',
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
      why: '运放开环输出阻抗 R_o 与容性负载 C_L 在反馈环内引入额外极点吃掉相位裕度；串联 R_iso 将容性负载隔在环外并提供零点补偿，可消除振铃。',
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
        '因为样板数量不是偶数',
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
        '12 V 直流偏压叠加小封装高介电陶瓷会造成有效容值暴跌 60%~80%，且 16 V 额定对 12 V 轨耐压降额余量不足',
        '0402 电容的串联电感比电解电容大',
        'X5R 材质不能通过无铅回流焊',
      ],
      expected: 0,
      gapTag: '器件降额与直流偏压',
      why: '小尺寸高容值 Class II MLCC 具有强烈直流偏压衰减效应，且 ≥ 5 V 电源轨建议耐压至少 1.5~2× 降额（12 V 轨通常选 25 V/50 V 大封装 X7R 并查偏压曲线）。',
      remediationHint: '回看「选型·速查·测板 · 阻容选型与降额红线」及 OrCAD 规则 R12。',
    },
    {
      id: 'r3-eco',
      question: '追问 3（试产异常闭环）：小批试产 50 块板有 3 块读数系统性偏低 35 mV，规范的工程处置顺序是？',
      options: [
        '直接发邮件让产线放宽测试下限 40 mV',
        '冻结不良样板与该批次 BOM/贴片记录 → 交叉替换定位是板卡还是工装 → 复现根因并走正式 ECO + 改版网表/DRC 复验后再放行',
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

// Stored in studio50-probe: 4 rounds × 4 slots = 16 strings [opt0, opt1, opt2, 'checked'|'']
export function defenseProbesState(probeAnswers: string[], roundIdx: number) {
  const list = DEFENSE_PROBES[roundIdx] ?? DEFENSE_PROBES[0];
  const base = roundIdx * 4;
  const chosen = [probeAnswers[base] ?? '', probeAnswers[base + 1] ?? '', probeAnswers[base + 2] ?? ''];
  const submitted = probeAnswers[base + 3] === 'checked';
  const marks = list.map((item, k) => chosen[k] === String(item.expected));
  const ready = chosen.every(v => v !== '');
  const passed = submitted && marks.every(Boolean);
  const missedGaps = submitted
    ? list.filter((_, k) => !marks[k]).map(item => ({ id: item.id, tag: item.gapTag, hint: item.remediationHint }))
    : [];
  const update = (slot: 0 | 1 | 2 | 3, val: string) => {
    const next = put(probeAnswers, base + slot, val, 16);
    if (slot !== 3) next[base + 3] = '';
    return next;
  };
  const reset = () => {
    const next = put(probeAnswers, base, '', 16);
    next[base + 1] = '';
    next[base + 2] = '';
    next[base + 3] = '';
    return next;
  };
  return { list, chosen, submitted, ready, marks, passed, missedGaps, update, reset };
}

export function allDefenseGaps(probeAnswers: string[]) {
  return DEFENSE_PROBES.flatMap((_, idx) => defenseProbesState(probeAnswers, idx).missedGaps);
}
