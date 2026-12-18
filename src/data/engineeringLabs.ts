import { LEVEL_ZERO_NETLIST_SAMPLE } from './levelZeroBom';

export interface LabQuestion {
  prompt: string;
  unit?: string;
  options?: string[];
  expected: number;
  tolerance?: number;
  hint: string;
  reason: string;
}

export interface Lab {
  id: string;
  title: string;
  phase: string;
  lesson: string;
  minutes: number;
  task: string;
  headers: string[];
  rows: string[][];
  steps: string[];
  checks: LabQuestion[];
  handoff: string;
  challenge: string;
  keywords: string;
}

export const LAB_GROUP = 'engineering-labs';
export const LABS: Lab[] = [
  {
    id: 'budget', title: '给 3.3 V 电源留够余量', phase: '需求与选型', lesson: 's0-3', minutes: 18,
    task: '热身板扩展后，3.3 V 稳压器总输出电流按 300 mA 计算。J1 输入 4.75～5.25 V，保护路径总压降 0.15～0.45 V，环境最高 50 °C。输出固定按 3.30 V 计算，要求剩余压差至少 0.10 V，估算结温不超过 100 °C。两款候选谁能进入打样验证？',
    headers: ['假设候选', '最大压差需求', '板上热阻 θJA', '电流能力'],
    rows: [['A', '1.20 V', '70 °C/W', '500 mA'], ['B', '0.35 V', '105 °C/W', '500 mA']],
    steps: ['在 Capture 的电源页上分别标 J1、保护后 VIN、3V3 和负载。最低输入与最大路径损耗一起算压差。', '发热按另一组边界计算。P ≈ (VIN − VOUT) × I，Tj ≈ Ta + P × θJA。本例忽略静态电流，参数为教学假设，不代表板上原型号。', '把压差与结温分列。任一项不满足就写出退选理由，再确定要向供应商或板厂索取的数据。'],
    checks: [
      { prompt: '保护后最低 VIN 是多少？', unit: 'V', expected: 4.30, hint: '最差供电使用最低输入和最大损耗。', reason: '4.75 − 0.45 = 4.30 V，可用压差为 1.00 V。A 还差 0.20 V 才满足调节条件。' },
      { prompt: '按最高耗散估算 B 的结温，保留一位小数。', unit: '°C', expected: 106.7, tolerance: 0.05, hint: '发热要用最高输入和最小路径损耗，300 mA = 0.3 A。', reason: 'VIN 最高 5.10 V，P = 1.80 × 0.30 = 0.54 W，Tj ≈ 50 + 0.54 × 105 = 106.7 °C。' },
      { prompt: '以这两条要求评审，应如何处置？', options: ['优先 A，热阻较低', '优先 B，压差较低', '两款均退回，改散热或拓扑后复算'], expected: 2, hint: '逐项打勾，不能用一项优势抵消另一项超限。', reason: 'A 压差不够，B 热预算超限。若只调整 B 的散热，估算热阻要降至约 92.6 °C/W 以下，并用实际板复核。' },
    ],
    handoff: '交一张电源树和两行选型表，每行列出最差输入、压差余量、功耗、结温与决定。注明还需验证的输出容差、瞬态和散热条件。',
    challenge: '把负载改为 200 mA，其他教学参数不变。重新判定 B，并解释哪个约束没有随负载放宽。', keywords: 'LDO 功耗 降额 压差 选型 结温 电源树',
  },
  {
    id: 'isolation', title: '隔离地接错，为什么没有报警？', phase: 'OrCAD 审图', lesson: 's1-3', minutes: 20,
    task: '一张纸面接口图要求 J1.2、J2.2 在 GND_USB，J3.2、J4.2 在 GND_ISO，两个域之间不允许直流连接。下面是三份独立的网表摘录，R_BR 为默认贴装的 0 Ω 电阻。',
    headers: ['版本', 'GND_USB 成员', 'GND_ISO 成员'],
    rows: [['A', 'J1.2、J2.2', 'J3.2、J4.2'], ['B', 'J1.2、J2.2、R_BR.1', 'J3.2、J4.2、R_BR.2'], ['C', 'J1.2、J2.2、J3.2、J4.2', '未找到']],
    steps: ['先按需求写出两组合法引脚，再看导出结果。检查独立地网数量和每个网络的成员。', '将 A、B、C 分别送入下方 R13 检查。区分“检查后无异常”和“不适用”。', '在 Capture 练习副本中核对电源符号、网络别名和跨页连接。重新导出 pstxnet.dat，按位号和脚号复查。'],
    checks: [
      { prompt: 'C 版有几个引脚归错了地网？', unit: '个', expected: 2, hint: '只数与原始需求不符的引脚，不数网络标签。', reason: 'J3.2、J4.2 都落入 GND_USB。网络数减少并不会使这些引脚消失。' },
      { prompt: '为何 C 版可能没有 R13 告警？', options: ['两地已合并，规则找不到第二个域', '接插件被认为一定绝缘', '单一地名等同通过隔离验证'], expected: 0, hint: 'R13 在什么前提下才能查找跨域器件？', reason: 'R13 要先识别两类地网。B 可以检出跨接，C 只能看到一个地名，必须与预期引脚表另行核对。' },
      { prompt: '哪一项足以通过本题的连接复核？', options: ['仅删除 R_BR 的值', '两组成员分别正确且无跨接器件', '只有零条严重告警'], expected: 1, hint: '同时检查网络成员和跨域路径。', reason: 'A 满足给定连接条件。绝缘、爬电距离和实物装配仍需另行检查。' },
    ],
    handoff: '提交 A/B/C 的 R13 状态、两组引脚合同和 C 版修正前后的网络成员。说明为什么仍需检查布局隔离带。',
    challenge: '将 J4.2 单独误接到原边，同时保留两个地名，思考 R13 是否一定能发现。', keywords: 'R13 隔离地 误合并 Net Alias GND_ISO 连接表',
  },
  {
    id: 'footprint', title: '从底视图复核连接器封装', phase: 'Allegro 建库', lesson: 's2-2', minutes: 16,
    task: '一只虚拟单排 4 针直插件，节距 2.00 mm。厂商给的是底视图，原点在外壳中心。按规定绕竖直 Y 轴翻到顶视图，安装面朝上，缺口仍朝上。建库草稿直接照抄了 X 坐标。',
    headers: ['物理脚号', '底视图 X / mm', 'Capture 网络', '草稿顶视图 X / mm'],
    rows: [['1', '−3', 'VCC', '−3'], ['2', '−1', 'RX', '−1'], ['3', '+1', 'TX', '+1'], ['4', '+3', 'GND', '+3']],
    steps: ['在纸上先画出缺口和 1 脚，标明从元件面还是焊接面观察。只按题设翻转一次。', '在 Allegro 封装编辑器核对每个 pad 的编号和坐标，叠加外形与 1 脚装配标记。检查时保持单位一致。', '将 Capture 的脚号、电源网络和 PCB 焊盘位置逐行对照。再打印 1:1 外形，用可核准的机械图或样件复核方向。'],
    checks: [
      { prompt: '正确顶视图中，1 脚的 X 坐标是多少？', unit: 'mm', expected: 3, hint: '绕 Y 轴翻转，X 变号。', reason: '−3 mm 翻转为 +3 mm，1 脚位置改变，物理编号不变。' },
      { prompt: '照草稿打板，实际 1 脚会落在哪个网络？', options: ['VCC', 'TX', 'GND'], expected: 2, hint: '在草稿最后一列找正确顶视图的 1 脚位置。', reason: '实际 1 脚在 +3 mm，草稿却给该位置分配了 4 脚 GND。即使逻辑网表无错也可能接反。' },
      { prompt: '应当怎样修复该草稿？', options: ['修正封装焊盘位置并复核脚号与缺口', '只更换丝印的 1 脚指示', '在原理图交换电源网络名称'], expected: 0, hint: '故障发生在物理坐标与脚号的对应关系。', reason: '修改经过核实的封装副本，更新板上实例，再核对网络、焊盘、装配和外形。' },
    ],
    handoff: '交一张标明观察方向的图和四行“物理脚号—顶视图坐标—网络”表。附截图说明如何排除二次镜像。',
    challenge: '如果原图已经是元件面顶视图，哪些操作应该省去？如果缺口方向也改变，要重新建立哪些坐标约定？', keywords: 'Allegro 库 连接器 Pin1 封装 镜像 Bottom View Top View 坐标',
  },
  {
    id: 'eco', title: 'R4 改值后，谁动了输出排针？', phase: 'ECO 改板', lesson: 's1-4', minutes: 25,
    task: '热身板变更单只批准把 LED2 支路的 R4 从 1 kΩ 调到 1.5 kΩ，所有引脚连接必须不变。比较 Rev A、候选 B 和修正版 B2。按 5V_IN = 4.8 V、LED 正向压降 2.1 V、开关管压降可忽略估算。',
    headers: ['对照项', 'A 基线', 'B 候选', 'B2 修正'],
    rows: [['R3', '1 kΩ', '1 kΩ', '1 kΩ'], ['R4', '1 kΩ', '1.5 kΩ', '1.5 kΩ'], ['J2.1', '5V_IN', '5V_IN', '5V_IN'], ['J2.2', '3V3', '5V_IN', '3V3']],
    steps: ['冻结 A 的位号和网表，列出唯一允许的差异。R3 与 R4 原来使用同一种阻值，检查是否误改了共用器件定义。', '在下方对比 A→B 和 A→B2 的网表。一个引脚移动会同时出现在源网络和目标网络，不要按两次独立改线处理。', '在 Capture 的副本中修正连接，重新导出 BOM 和网表，再将变更同步到 PCB。核对 J2 各脚、未布通项和装配图。'],
    checks: [
      { prompt: '改值后 LED2 估算电流是多少？', unit: 'mA', expected: 1.8, hint: '电阻两端电压等于供电电压减去 LED 压降。', reason: '(4.8 − 2.1) / 1500 = 1.8 mA，原来约 2.7 mA。' },
      { prompt: 'A→B 中有多少个网络的成员发生改变？', unit: '个', expected: 2, hint: '记录 J2.2 从哪里消失，向哪里新增。', reason: '3V3 丢失 J2.2，5V_IN 新增 J2.2。板外原先接 3.3 V 的负载可能暴露在更高电压下。' },
      { prompt: '哪一版的网表差异符合变更单？', options: ['B，位号数量未变', 'B2，仅 R4 改值且网络不变', '两版都要把 R3 一起改值'], expected: 1, hint: '同时检查数值、封装和引脚集合。', reason: 'B2 满足网表差异要求，尚不能替代 PCB、制造文件和实物回归检查。' },
    ],
    handoff: '交 ECO 单号、改动原因、允许变更项、实际差异和回归表。至少核对 R3/R4、J2 三脚、LED2 电流及输出包版本。',
    challenge: '如果只看 BOM，哪一个错误会漏掉？反过来，只看网络列表又会漏掉什么？', keywords: 'ECO Rev A B Diff 改板 变更单 增量编号 BOM J2',
  },
  {
    id: 'fixture', title: '同一块板，换个针床就能通过？', phase: 'ATE 定位', lesson: 's6-2', minutes: 15,
    task: '一批板报欠压。两块样板在两套针床上交叉测试，使用相同的 0.50 A 负载。电源端与板端分别跨各自的正负端测量。本题约定供电往返总压降不得超过 80 mV。',
    headers: ['样板', '针床', '电源端 / V', '板端 / V'],
    rows: [['金板 G', 'A', '5.00', '4.97'], ['待测板 X', 'A', '5.00', '4.96'], ['金板 G', 'B', '5.00', '4.79'], ['待测板 X', 'B', '5.00', '4.78']],
    steps: ['固定程序版本、负载与测量时刻。将样板和针床分成两个变量，先纵向比较同板，再横向比较同针床。', '用 R环路 = (电源端电压 − 板端电压) / 负载电流计算线缆、探针与回流的合计等效电阻。', '在 Allegro 的测试点图中分别标出供电端、板端和回流端。提出下一组分段压降测量，区分正端、回流与线缆。'],
    checks: [
      { prompt: '待测板 X 在 B 针床的总压降是多少？', unit: 'mV', expected: 220, hint: '两端相减后从 V 换算为 mV。', reason: '5.00 − 4.78 = 0.22 V，超过本题规定的 80 mV。' },
      { prompt: '这条完整供电回路的等效电阻是多少？', unit: 'mΩ', expected: 440, hint: '将压降除以 0.50 A，保留毫欧单位。', reason: '220 mV / 0.50 A = 440 mΩ，不能将全部电阻归给某一根针。' },
      { prompt: '下一步最值得做的检查是什么？', options: ['替换 X 的稳压器', '放宽欠压门限后复测', '隔离 B 针床，分段测正端及回流压降'], expected: 2, hint: '金板是否也在同一个针床失败？', reason: '异常跟随 B。复核夹具触点、线缆和测量通道，修复后用两块板按原条件复测。' },
    ],
    handoff: '交 2×2 互换矩阵、等效电阻和下一轮测点图。写出修复后两块板在两个工位都要满足的压降标准。',
    challenge: '如果分段测得正端损失 25 mV，回流端又该解释多少压降？下次改板应在哪里增加独立感测焊盘？', keywords: 'ATE 针床 夹具 金板 探针 接触电阻 压降 四线 Kelvin',
  },
  {
    id: 'limits', title: '3.204 V 能直接判通过吗？', phase: '测试判定', lesson: 's6-1', minutes: 12,
    task: '3.300 V 电源允许 ±3%，边界包含在内。假设本工位总误差上界为 ±5 mV。约定整个读数区间都在规格内才通过，完全落在规格外才失败，其余送复测。这是本练习的判定规则。',
    headers: ['样本', '读数 / V', '误差上界'],
    rows: [['A', '3.204', '±5 mV'], ['B', '3.390', '±5 mV'], ['C', '3.410', '±5 mV']],
    steps: ['先算规格下限与上限。容差乘以标称值，不能按每块板的读数重新定义。', '对每个读数同时计算可能的最低值和最高值。区间跨线就按本题约定保留复测状态。', '写测试规范时记录仪表量程、校准状态、探针位置和稳定等待时间。缺读数时单列未测。'],
    checks: [
      { prompt: '3.300 V 的规格下限是多少？', unit: 'V', expected: 3.201, hint: '下限 = 标称值 × (1 − 3%)。', reason: '允许区间是 3.201～3.399 V，程序中可换算为整数毫伏再比较。' },
      { prompt: '样本 A 考虑误差后的最低值是多少？', unit: 'V', expected: 3.199, hint: '5 mV 对应 0.005 V。', reason: 'A 的区间为 3.199～3.209 V，与规格下限相交。' },
      { prompt: '依次给 A、B、C 作出决定。', options: ['通过、通过、失败', '复测、通过、失败', '失败、通过、复测'], expected: 1, hint: '只有整个区间都在规格外才判失败。', reason: 'B 的区间为 3.385～3.395 V。C 的最低可能值 3.405 V 仍高于上限。A 要用误差更小的方法复核。' },
    ],
    handoff: '交三行记录，包含原始值、下界、上界、判定和下一步。补一行无读数的处理逻辑，不得把空值当作零。',
    challenge: '把误差上界降到 ±2 mV，A 的判定会变化吗？给出新的上下界。', keywords: 'ATE 误差预算 测量不确定度 复测 容差 限值 保护带',
  },
  {
    id: 'yield', title: '复测通过后，首测良率怎么算？', phase: '量产复盘', lesson: 's6-4', minutes: 20,
    task: '8 块板按时间顺序留下 11 条记录。每行是一轮完整测试，按 SN 识别板卡。首测看每块板最早一次结果，终测看截至当前的最后一次结果。请判断是否值得排查某个工位。',
    headers: ['SN', '工位', '次数', '结果'],
    rows: [['P01','A','1','PASS'], ['P02','B','1','欠压'], ['P03','A','1','PASS'], ['P04','B','1','欠压'], ['P02','A','2','PASS'], ['P05','A','1','PASS'], ['P06','B','1','PASS'], ['P07','A','1','通信失败'], ['P08','B','1','PASS'], ['P04','A','2','PASS'], ['P07','B','2','通信失败']],
    steps: ['下载原始 CSV，以 SN 分组，保留原始行。按测试次数找出每个 SN 的第一行和最后一行。', 'FPY = 首测通过的唯一板数 / 投入的唯一板数。按相同的分母计算终测良率。把失败类型与首测工位做交叉表。', '区分随工位变化的欠压和换工位后仍存在的通信失败。小样本先给出复核计划，不直接外推到整批。'],
    checks: [
      { prompt: '该批首测良率 FPY 是多少？', unit: '%', expected: 62.5, hint: '分母为 8，第 2 次测试不参与首测统计。', reason: '首测通过 P01、P03、P05、P06、P08，共 5/8。' },
      { prompt: '按每个 SN 最后一次结果，终测良率是多少？', unit: '%', expected: 87.5, hint: 'P02、P04 复测通过，P07 仍然失败。', reason: '7/8 终测通过。改善 25 个百分点不代表生产过程已改善。' },
      { prompt: '下一步如何安排复核？', options: ['对 B 做金板交叉测试，另查 P07 通信链路', '停止记录第二次通过的板卡', '仅凭两次欠压就判 B 所有探针失效'], expected: 0, hint: '先列出跨工位复测结果，再分故障类型。', reason: 'P02 与 P04 的结果提示需查 B，P07 的失败跟随板卡。样本不足以定位具体器件。' },
    ],
    handoff: '交去重后的 8 行 SN 表、FPY、终测良率和两条复核计划。若要提 ECO，另附可重复的测量证据和预期回归项目。',
    challenge: '如果删除 P07 的复测记录，首测良率与终测良率是否改变？哪些排障证据会丢失？', keywords: 'ATE 量产 良率 首测 FPY CSV SN 复测 工位 维修',
  },
];

export const labById = (id?: string) => LABS.find(lab => lab.id === id) ?? LABS[0];

export function correctLabAnswer(check: LabQuestion, raw: string): boolean {
  const input = raw.trim().replace('−', '-');
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(input)) return false;
  return Math.abs(Number(input) - check.expected) <= (check.tolerance ?? 0) + 1e-9;
}

export function labCsv(lab: Lab) {
  const escapeField = (v: string) => '"' + v.replace(/"/g, '""') + '"';
  return [lab.headers, ...lab.rows].map(row => row.map(escapeField).join(',')).join('\r\n');
}

// Compact teaching fixtures for the same parser as the auditor, not native design exports.
export function isolationSample(rev: 'A' | 'B' | 'C') {
  const node = (n: number) => "NODE_NAME J" + n + " 2 '@D:J" + n + "': '2':;";
  return {
    pstchip: "FILE_TYPE=LIBRARY_PARTS; primitive 'R0'; pin '1': PIN_NUMBER='(1)'; '2': PIN_NUMBER='(2)'; end_pin; body PART_NAME='RES'; JEDEC_TYPE='R0603'; VALUE='0R'; end_body; end_primitive; primitive 'J'; pin '1': PIN_NUMBER='(1)'; '2': PIN_NUMBER='(2)'; end_pin; body PART_NAME='CONN'; JEDEC_TYPE='HDR2'; VALUE='HDR2'; end_body; end_primitive; END.",
    pstxprt: "FILE_TYPE=EXPANDEDPARTLIST; PART_NAME J1 'J':; PART_NAME J2 'J':; PART_NAME J3 'J':; PART_NAME J4 'J':; " + (rev === 'B' ? "PART_NAME R_BR 'R0':; " : '') + "END.",
    pstxnet: ["FILE_TYPE=EXPANDEDNETLIST;", "NET_NAME 'GND_USB' '@D:1':;", node(1), node(2),
      rev === 'B' ? "NODE_NAME R_BR 1 '@D:RB': '1':;" : '',
      rev === 'C' ? '' : "NET_NAME 'GND_ISO' '@D:2':;", node(3), node(4),
      rev === 'B' ? "NODE_NAME R_BR 2 '@D:RB': '2':;" : '', 'END.'].filter(Boolean).join('\n'),
  };
}

export function ecoSample(rev: 'A' | 'B' | 'B2') {
  const { pstchip, pstxprt, pstxnet } = LEVEL_ZERO_NETLIST_SAMPLE;
  const j2 = "NODE_NAME J2 2 '@L0:J2': '2':;";
  if (rev === 'A') return { pstchip, pstxprt, pstxnet };
  return {
    pstchip: pstchip.replace('END.', "primitive 'RES_0805_1K5'; pin '1': PIN_NUMBER='(1)'; '2': PIN_NUMBER='(2)'; end_pin; body PART_NAME='RES'; JEDEC_TYPE='R0805'; VALUE='1.5K'; end_body; end_primitive;\nEND."),
    pstxprt: pstxprt.replace("PART_NAME R4 'RES_0805_1K'", "PART_NAME R4 'RES_0805_1K5'"),
    pstxnet: rev === 'B' ? pstxnet.replace(j2, '').replace("NODE_NAME J2 1", j2 + "\nNODE_NAME J2 1") : pstxnet,
  };
}
