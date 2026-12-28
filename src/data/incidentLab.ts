export interface IncidentTrace {
  axis: string;
  limits: [number, number];
  ticks: number[];
  channels: { label: string; points: [number, number][] }[];
  reference: { value: number; label: string };
}

interface Probe {
  id: string;
  label: string;
  reading: string;
  trace?: IncidentTrace;
  // A supplementary reading can help rule out a cause but cannot prove the fault.
  limitation?: string;
}

export interface IncidentChoice {
  prompt: string;
  options: { id: string; text: string; reason: string }[];
  expected: string;
}

export interface IncidentReading {
  prompt: string;
  unit: string;
  expected: number;
  hint: string;
  derivation: string;
}

export interface Incident {
  code: string;
  title: string;
  setup: string;
  log: string;
  probes: Probe[];
  evidenceGoal: string;
  reading: IncidentReading;
  diagnosis: IncidentChoice;
  repair: IncidentChoice;
  retest: string;
  cycles?: [number, number][];
  repeat: IncidentReading;
  decision: IncidentChoice;
}

export const INCIDENTS: Incident[] = [
  {
    code: 'PWR-07',
    title: '上报数据时主板重启',
    setup: 'U1 输出 3.3 V，经 J3 的 1 脚给 MCU 和发射模块供电。板上监控器检测到 VDD 低于 2.90 V 持续 10 µs 就拉低 RESET_N。J3 单触点上限为 80 mΩ。',
    log: '021.000 ms   TX_START    burst=40 µs\n021.012 ms   RESET_N     1 → 0\n021.120 ms   BOOT        reason=EXT_RESET',
    probes: [
      {
        id: 'rails', label: '示波器 · U1 与 MCU',
        reading: '两通道均以板地为参考，按 TX_START 触发。2～40 µs 平台上 U1 为 3.29 V，MCU 的 VDD 为 2.81 V。',
        trace: {
          axis: '触发后 / µs', limits: [2.7, 3.4], ticks: [0, 10, 20, 30, 40, 50],
          reference: { value: 2.9, label: '复位阈值 2.90 V' },
          channels: [
            { label: 'U1 输出', points: [[0, 3.3], [2, 3.29], [40, 3.29], [42, 3.3], [50, 3.3]] },
            { label: 'MCU VDD', points: [[0, 3.27], [2, 2.81], [40, 2.81], [42, 3.23], [44, 3.27], [50, 3.27]] },
          ],
        },
      },
      {
        id: 'dc', label: '万用表 · VDD 直流档',
        reading: '表笔接 MCU 供电脚与板地。100 ms 积分窗内读数 3.27 V，期间有一次上报。',
        limitation: '积分时间远大于 40 µs，平均读数无法核实瞬态是否触发复位。',
      },
      {
        id: 'link', label: '差分探头 · J3 触点',
        reading: '跨 J3 的 1 脚配对触点，正端在电源侧。20 µs 时差压为 +480 mV，同步电流探头读数为 800 mA。回流端差压小于 1 mV。',
      },
      {
        id: 'input', label: '示波器 · U1 输入端',
        reading: 'U1 的 VIN 对板地在 4.98～5.01 V 之间，处于本板规定的 4.75～5.25 V 窗口内。',
        limitation: '输入正常只能缩小范围，仍需比较输出和负载端，并找出具体压降位置。',
      },
    ],
    evidenceGoal: '找出能同时证明复位条件成立、压降落在具体连接点的两项记录。',
    reading: {
      prompt: '发射平台上，J3 的 1 脚接触电阻是多少？', unit: 'mΩ', expected: 600,
      hint: '取同一时刻的触点差压和流过触点的电流。mV 除以 A 得到 mΩ。',
      derivation: '480 mV ÷ 0.800 A = 600 mΩ，超过 80 mΩ 上限。VDD 低于阈值约 38 µs，足以触发复位。',
    },
    diagnosis: {
      prompt: '哪种故障能解释上报时两端电压不同、空闲时又能正常启动？', expected: 'contact',
      options: [
        { id: 'reg', text: 'U1 在发射时进入限流', reason: '若限流导致这次跌落，U1 输出也应明显下跌。实测该端仍有 3.29 V。' },
        { id: 'contact', text: 'J3 的 1 脚接触电阻过大', reason: '3.29 V − 2.81 V 与触点上测得的 480 mV 一致。空闲电流小，同一电阻上的压降也小。' },
        { id: 'watchdog', text: '软件看门狗超时', reason: '日志显示外部复位，触发时间也与 VDD 越限吻合。看门狗超时无法解释触点上的压降。' },
      ],
    },
    repair: {
      prompt: '模拟断电检修时，优先处理哪一项？', expected: 'replace',
      options: [
        { id: 'delay', text: '延长软件看门狗超时时间', reason: '外部监控器仍会在欠压后拉低复位脚。' },
        { id: 'cap', text: '仅增加 U1 输入滤波电容', reason: '增加输入端储能不会降低下游配对触点的串联电阻。' },
        { id: 'replace', text: '检查 J3 插合和压接，更换损伤触点并重新锁紧', reason: '修复电流路径后，应在原负载下重测触点压降和 MCU 端最低电压。' },
      ],
    },
    retest: '同一发射模式连续运行 1,000 次。800 mA 时 J3 最大压降 40 mV，VDD 最低 3.25 V，复位 0 次。验收要求为 J3 ≤ 80 mΩ、VDD ≥ 3.15 V 且无复位。',
    repeat: {
      prompt: '最低 VDD 高出验收下限多少？', unit: 'mV', expected: 100,
      hint: '比较实测最低值与板级验收下限。复位阈值只用于解释掉电现象。',
      derivation: '(3.25 − 3.15) V = 100 mV，触点电阻上限实测为 40 mV ÷ 0.8 A = 50 mΩ。',
    },
    decision: {
      prompt: '这组记录能否通过本次验收？', expected: 'accept',
      options: [
        { id: 'accept', text: '可以，接触电阻、电压和复位次数均合格', reason: '三项指标都满足本板原工况的要求。保留最小 VDD 和最大触点压降，后续用同样条件比较。' },
        { id: 'reject', text: '暂停，最低电压必须等于 3.30 V', reason: '3.30 V 是标称值。本工单允许最低 3.15 V，并单独限制触点电阻和复位次数。' },
      ],
    },
  },
  {
    code: 'BUS-12',
    title: 'RS-485 尾字节错码',
    setup: '双节点半双工，100 kbit/s、8N1。末字节起始位的下降沿记作 0 µs，每位 10 µs。本站规定差分电压 V(A) − V(B) > +0.20 V 读 1，低于 −0.20 V 读 0。DE 高电平使能发送。',
    log: 'TX  27 10 00     frame=913\nRX  27 10 80     CRC_FAIL\nTX  27 10 FF     RX_MATCH',
    probes: [
      {
        id: 'term', label: '断电记录 · 端接网络',
        reading: '模拟记录中，隔离偏置和收发器后两端各测得 120 Ω，接回线缆测 A、B 间 60 Ω，符合图纸。',
        limitation: '端接读数能排查静态阻值，不能说明最后一位采样时谁在驱动总线。',
      },
      {
        id: 'de', label: '逻辑分析仪 · TXD 与 DE',
        reading: 'TXD 在 0～90 µs 为低，90～100 µs 为停止位。发送日志在 84 µs 记录 FIFO_EMPTY 回调清除 DE，DE 实测同刻下降，UART 在 100 µs 报 TX_COMPLETE。',
      },
      {
        id: 'bias', label: '万用表 · 空闲差分电压',
        reading: '总线空闲且两端 DE 均为低时，A 相对 B 为 +0.32 V。本站用偏置电阻保持空闲高电平。',
        limitation: '空闲电平合格，仍需检查出错位采样时的差分电压和驱动使能。',
      },
      {
        id: 'diff', label: '差分探头 · 接收端 A−B',
        reading: '以相同 TXD 起始沿触发。对端 DE 始终为低。84.4 µs 时差分电压已从 −1.70 V 回到 +0.32 V，第 7 位（最高位）采样点为 85 µs。',
        trace: {
          axis: '末字节 / µs', limits: [-2, 0.8], ticks: [70, 75, 80, 85, 90, 95, 100],
          reference: { value: 0.2, label: '判 1 门限 +0.20 V' },
          channels: [{ label: '接收端 A−B', points: [[70, -1.7], [84, -1.7], [84.4, 0.32], [100, 0.32]] }],
        },
      },
    ],
    evidenceGoal: '找出能把发送使能的变化与接收端最高位误判对齐的两项记录。',
    reading: {
      prompt: 'DE 下降沿比末字节停止位结束早多少？', unit: 'µs', expected: 16,
      hint: '一帧共 1 个起始位、8 个数据位、1 个停止位。用整帧结束时刻减去 DE 下降时刻。',
      derivation: '100 − 84 = 16 µs。85 µs 采样时 A−B 已高于 +0.20 V，最高位从 0 变成 1，因此 0x00 被读成 0x80。',
    },
    diagnosis: {
      prompt: '什么机制最符合两份同步记录？', expected: 'early',
      options: [
        { id: 'early', text: '把 FIFO 空当成发送完成，提前撤销 DE', reason: 'FIFO 为空时移位器还在发送。总线失去驱动后回到偏置电平，最高位为 1 的测试数据会掩盖故障。' },
        { id: 'reverse', text: '接收端 A、B 全程接反', reason: '极性反接会影响起始位和其他字符，无法解释只有末字节最高位随 DE 下降改变。' },
        { id: 'collision', text: '对端在 84 µs 抢占总线', reason: '另一节点的 DE 全程为低。总线回到空闲偏置电平，未观察到对端使能。' },
      ],
    },
    repair: {
      prompt: '如何修改半双工方向控制？', expected: 'complete',
      options: [
        { id: 'complete', text: '等本 UART 的 TX_COMPLETE，再按回包窗口撤销 DE', reason: '本例的 TX_COMPLETE 在停止位结束时置位。保留最后一位的驱动后还要给对端留出接管时间。' },
        { id: 'bias', text: '把空闲偏置改成负差分电压', reason: '负偏置会把 UART 空闲状态读成低电平，并且驱动仍然提前释放。' },
        { id: 'always', text: '请求结束后一直保持 DE 为高', reason: '半双工共用同一对线，本站持续发送会阻止对端正常应答。' },
      ],
    },
    retest: '停止位结束于 100 µs，DE 在 101 µs 下降，驱动器从下降沿到高阻最长 1.5 µs。对端最早 105 µs 驱动。规定不得截短停止位，换向空隙至少 2 µs。末字节 00、55、80、FF 各 500 帧，零错码。',
    repeat: {
      prompt: '最坏条件下，本站变为高阻到对端驱动之间还有多久？', unit: 'µs', expected: 2.5,
      hint: '先算 DE 下降后最迟进入高阻的时刻，再从对端最早使能时刻扣除它。',
      derivation: '本站最迟在 101 + 1.5 = 102.5 µs 进入高阻，空隙为 105 − 102.5 = 2.5 µs。',
    },
    decision: {
      prompt: '如何判定这版固件？', expected: 'accept',
      options: [
        { id: 'reject', text: '退回，DE 下降距停止位结束只有 1 µs，未满 2 µs', reason: '规定的 2 µs 是本站高阻到对端驱动的空隙，起点并非停止位结束。' },
        { id: 'accept', text: '通过本轮验证，末位完整，换向空隙和错码数都合格', reason: '本站完整驱动了停止位，最坏换向空隙仍多出 0.5 µs。回归用例应保留最高位为 0 的字节。' },
      ],
    },
  },
  {
    code: 'ATE-03',
    title: '工位 B 电阻读数偏高',
    setup: '两线制工站用 100.0 mA 恒流测量 10.000 Ω 标准件，按源端电压除以电流报值。F+ 和 F− 为去程和回流探针。每条路径要求 ≤ 50 mΩ，标准件每次报值须在 9.900～10.100 Ω。',
    log: 'STD-04   SITE A   10.070 Ω    PASS\nSTD-04   SITE B   10.420 Ω    FAIL\nSTD-08   SITE B   10.410 Ω    FAIL',
    probes: [
      {
        id: 'kelvin', label: '独立表 · 标准件与源端',
        reading: '工位 B 测 STD-04 时，独立表跨标准件焊盘读 1.000 V，跨源端读 1.042 V，工位采样也为 1.042 V。串接参考表确认 100.0 mA。',
      },
      {
        id: 'pins', label: '毫伏档 · 分段压降',
        reading: '同一压合周期，沿电流方向测得 F+ 探针两端 38.0 mV，F− 探针两端 4.0 mV。其余走线压降小于显示分辨率。',
      },
      {
        id: 'ambient', label: '温度记录 · 治具与标准件',
        reading: '两工位夹具温度均为 25.0 °C，标准件外壳温差小于 0.2 °C。',
        limitation: '温度相近可以缩小温漂嫌疑，但无法确定误差来自采样、标准件还是接触路径。',
      },
      {
        id: 'zero', label: '内部自检 · ADC 零点',
        reading: '断开外部治具，内部零输入自检为 +0.02 mV，限值 ±0.10 mV。',
        limitation: '零点合格无法验证 1 V 附近的增益，也未覆盖治具与标准件之间的接触。',
      },
    ],
    evidenceGoal: '找出能区分标准件阻值、通道读数与两条探针路径误差的两项记录。',
    reading: {
      prompt: '工位 B 的 F+ 探针路径电阻是多少？', unit: 'mΩ', expected: 380,
      hint: '只使用正向探针两端的压降。两条路径的总压降会把 F− 也算进去。',
      derivation: '38.0 mV ÷ 0.100 A = 380 mΩ。回流路径为 40 mΩ，两者合计 420 mΩ，刚好解释源端多出的 42 mV。',
    },
    diagnosis: {
      prompt: '哪一项解释了两台表的读数和工位差异？', expected: 'pin',
      options: [
        { id: 'gain', text: '工位 B 的 ADC 增益高了 4.2%', reason: '独立表在同一源端也读到 1.042 V。单改 ADC 增益会掩盖真实的压降。' },
        { id: 'standard', text: 'STD-04 的本体阻值已漂到 10.420 Ω', reason: '在 100.0 mA 下，标准件焊盘间为 1.000 V，折算本体仍为 10.000 Ω。' },
        { id: 'pin', text: 'F+ 接触路径阻值过大，被两线测量计入报值', reason: '正向路径已单独超限，回流仍合格。两线制采样点在源端，会把串联压降一起计入。' },
      ],
    },
    repair: {
      prompt: '下一步怎样处理工位 B？', expected: 'service',
      options: [
        { id: 'offset', text: '把全部报值固定减去 0.420 Ω', reason: '接触电阻会随压合变化，固定补偿无法保证下一次压合有效，还会掩盖超限路径。' },
        { id: 'service', text: '隔离工位，模拟断电更换 F+ 探针，再反复压合标准件', reason: '更换已定位的异常探针，保持测试电流和计算方式不变。重复压合可检查接触是否稳定。' },
        { id: 'cal', text: '对工位 B 的 ADC 重新做增益校准', reason: '独立表已核实 ADC 在这个工作点的读数，校准不会降低 F+ 路径阻值。' },
      ],
    },
    retest: '同一标准件反复压合 5 次，电流仍为 100.0 mA。F− 压降均为 4.0 mV。每次都必须同时满足单路 ≤ 50 mΩ 和报值 9.900～10.100 Ω。',
    cycles: [[3, 10.07], [4, 10.08], [3, 10.07], [8, 10.12], [3, 10.07]],
    repeat: {
      prompt: '五次压合中，F+ 最大电阻是多少？', unit: 'mΩ', expected: 80,
      hint: '每次都必须合格，取 F+ 最大压降除以当次电流。',
      derivation: '第 4 次 F+ 为 8.0 mV ÷ 0.100 A = 80 mΩ。加上 F− 的 40 mΩ，报值达到 10.120 Ω。',
    },
    decision: {
      prompt: '是否允许工位 B 恢复生产？', expected: 'hold',
      options: [
        { id: 'mean', text: '允许，五次平均报值在窗口内', reason: '平均值会掩盖单次压合异常。本工单要求每次、每条路径都合格。' },
        { id: 'hold', text: '继续隔离，复查针座、行程与压合重复性，再做全组复测', reason: '第 4 次同时违反路径和报值限值。保留异常样本，排查针座和机构后重做整组验收，合格前保持隔离。' },
        { id: 'last', text: '允许，最后一次读数已恢复正常', reason: '最后一次合格无法证明间歇异常消失。逐次检查才能发现工位重复性问题。' },
      ],
    },
  },
];


// Per case: measured probes, cited probes, reading, diagnosis, repair,
// repeat reading, disposition, last submitted stage. Recheck all prerequisites.
const slots = 8;
const steps = ['', 'measured', 'located', 'repaired', 'reviewed'];

export function readIncident(answers: string[], index: number) {
  const item = INCIDENTS[index];
  const offset = index * slots;
  const [opened, cited, reading, cause, action, repeat, verdict, checkpoint] =
    Array.from({ length: slots }, (_, i) => answers[offset + i] ?? '');
  const measured = opened ? opened.split(',') : [];
  const evidence = cited ? cited.split(',') : [];
  const selected = item.probes.filter(p => evidence.includes(p.id));
  const valid = (value: string) => /^(?:\d+(?:\.\d+)?|\.\d+)$/.test(value.trim()) && Number.isFinite(Number(value));
  const limited = selected.find(p => p.limitation);
  const choices = [item.diagnosis, item.repair, item.decision].map((q, i) =>
    q.options.find(o => o.id === [cause, action, verdict][i]));
  const verified = [
    measured.every(id => item.probes.some(p => p.id === id)) && new Set(measured).size === measured.length &&
      evidence.length === 2 && selected.length === 2 && selected.every(p => measured.includes(p.id)) && !limited &&
      valid(reading) && Number(reading) === item.reading.expected,
    cause === item.diagnosis.expected,
    action === item.repair.expected,
    valid(repeat) && Number(repeat) === item.repeat.expected && verdict === item.decision.expected,
  ];
  const firstError = verified.indexOf(false);
  const step = Math.min(Math.max(0, steps.indexOf(checkpoint)), firstError < 0 ? 4 : firstError);
  const invalidNumber = step === 0 ? !!reading && !valid(reading) : step === 3 && !!repeat && !valid(repeat);
  const ready = [
    selected.length === 2 && valid(reading),
    !!choices[0], !!choices[1], !!choices[2] && valid(repeat),
  ][step];
  const hint = [
    limited?.limitation ?? item.reading.hint,
    choices[0]?.reason, choices[1]?.reason,
    Number(repeat) !== item.repeat.expected ? item.repeat.hint : choices[2]?.reason,
  ][step];
  const notes = [item.reading.derivation, choices[0]?.reason, choices[1]?.reason,
    item.repeat.derivation + ' ' + choices[2]?.reason].slice(0, step);

  function update(field: number, value: string) {
    const next = Array.from({ length: INCIDENTS.length * slots }, (_, i) => answers[i] ?? '');
    next[offset + field] = value;
    next[offset + 7] = steps[field === 7 ? step + Number(verified[step] === true) : step];
    return next;
  }
  function reset() {
    return update(0, '').fill('', offset, offset + slots);
  }
  return { step, measured, evidence, reading, repeat, choices, ready, invalidNumber, hint, notes, update, reset,
    advance: () => update(7, ''), correct: verified[step] };
}

export const isElectiveIncident = (item: Incident) => item.code.startsWith('ATE-');

export function incidentStatus(a: string[], coreOnly = false) {
  // Read by original slot so selecting an elective never shifts saved answers.
  const states = INCIDENTS.map((item, index) => ({ item, index, step: readIncident(a, index).step }))
    .filter(s => !coreOnly || !isElectiveIncident(s.item));
  const count = states.filter(s => s.step === 4).length;
  const progress = states.map(s => s.item.code + ' ' + s.step + '/4').join(' · ');
  return { complete: count === states.length, next: states.find(s => s.step < 4)?.index ?? 0,
    busPassed: states.some(s => s.item.code === 'BUS-12' && s.step === 4),
    summary: '排障复测 ' + count + '/' + states.length + ' 案通过 · ' + progress };
}
