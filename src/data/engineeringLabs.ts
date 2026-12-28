import { LEVEL_ZERO_NETLIST_SAMPLE } from './levelZeroBom';
import { ATE_DESIGN_LABS } from './ateDesignLabs';
import { ATE_DIGITAL_LABS } from './ateDigitalLabs';
import { PART_EXPERIMENTS } from './partBench';
import { SHEET_TASKS } from './datasheetLab';
import { differentialById } from './differentialLab';
import { DESIGN_EXAMS } from './designExam';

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
  group?: 'basic' | 'ate-design' | 'ate-digital';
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
  designGuide?: LabDesignGuide;
  // For these labs the first question is a prediction made before the data is revealed.
  investigation?: {
    probes: { point: string; reading: string }[];
    record: string[];
    reference?: { title: string; url: string };
  };
}

export interface LabDesignGuide {
  scope: string;
  path: string;
  nodeTable?: { node: string; signal: string; nominal: string; note: string }[];
  parts: { ref: string; connection: string; role: string; selection: string; failure: string }[];
  states: { name: string; expected: string; check: string }[];
  acceptance: string[];
  sources: { title: string; url: string }[];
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
  {
    id: 'pmu', title: 'PMU 已设 1 V，为什么只读到 0.4 V？', phase: 'PMU 测量', lesson: 's6-2', minutes: 18,
    task: '针脚参数测量单元（PMU）通过 K1 给等效 200 Ω 的模拟负载 R1 供电，回流端接 LO。A 通道设 1.00 V，限流 2.00 mA。先用理想电阻模型估算，忽略接触压降。所有限值仅用于模拟。',
    headers: ['通道', '激励与限制', '端电压', '实际电流'],
    rows: [
      ['A', '施压 1 V，限 2 mA', '0.400 V', '2.00 mA'],
      ['B', '施流 1 mA，限 0.50 V', '0.200 V', '1.00 mA'],
      ['C', '施流 4 mA，限 0.50 V', '0.500 V', '2.50 mA'],
    ],
    steps: [
      '施压测流（FVMI）时，PMU 调节电流以维持设定电压。负载要求超过限流值时，电压随负载下降。',
      '施流测压（FIMV）时，先算 I × R 所需的合规电压。若超过电压限值，实际电流会下降。用实际读数之比复核负载。',
      '在 Capture 标出 Force HI → K1 → R1 → LO，核对 K1 两侧压降和钳位标志。测试程序须先确认激励达到目标，再按该工作点判限。',
    ],
    checks: [
      { prompt: '预测维持 1.00 V 时，R1 需要多少电流？', unit: 'mA', expected: 5, hint: '用目标电压除以 200 Ω，换算成 mA。', reason: '1.00 V / 200 Ω = 5 mA，超过 2 mA。限流后 R1 两端约为 2 mA × 200 Ω = 0.40 V。' },
      { prompt: 'C 若要达到 4 mA，负载至少需要多少端电压？', unit: 'V', expected: 0.8, hint: '先忽略电压上限，按目标电流计算。', reason: '4 mA × 200 Ω = 0.80 V。0.50 V 限压下只能流过 2.50 mA。' },
      { prompt: '哪些记录可直接用于各自目标激励下的判定？', options: ['A 和 B，因电流均在限值内', '仅 B，A 和 C 要标记为未达激励', '三个通道，因计算阻值相同'], expected: 1, hint: '对比三行的目标、实读与状态位。', reason: 'B 达到目标。A 和 C 均进入限制状态，按当前数据只能确认这两个实际工作点。先复核通道和待测件额定值，再决定是否调整测试方案。' },
    ],
    investigation: {
      probes: [
        { point: '调取通道状态位', reading: 'A 限流，B 调节正常，C 限压。实机需查仪表的状态定义与精度。' },
        { point: '比较 K1 前后对 LO 的电压', reading: 'A 的两端均为 0.400 V，精度到 1 mV。若继电器接触异常，负载电流流过触点时会在两端形成附加压降。' },
      ],
      record: ['激励、量程和保护限值', '端口实测与钳位标志', '工作点有效性及复测条件'],
      reference: { title: 'NI · PPMU 限流与输出电压', url: 'https://www.ni.com/docs/en-US/bundle/ni-digital-api-reference/page/ppmu-configure-current-limit.html' },
    },
    handoff: '提交三行测试记录，分别给出目标值、实读、限制状态、反算阻值和判定。列出测试程序遇到限流、限压或无读数时的处理分支。',
    challenge: '将负载换成 1 kΩ。保持原激励和限制，复算三个工作点，找出状态发生变化的通道。',
    keywords: 'ATE PMU PPMU SMU Force V Measure I Force I Measure V FVMI FIMV Compliance 合规电压 限流 钳位',
  },
  {
    id: 'kelvin', title: '同一颗分流器，两线法为什么多了 80 mΩ？', phase: 'Kelvin 四线', lesson: 's4-3', minutes: 18,
    task: '模拟针床向标称 20 mΩ 的分流器 R_SH 施加 100 mA，允许阻值 19～21 mΩ。Force+ 与 Force− 负责载流，Sense+ 与 Sense− 分别落在电阻两侧的独立取样焊盘。先忽略热电势和感测输入电流。',
    headers: ['测量位置', '电流', '压降'],
    rows: [['仪表 Force+ 到 Force−', '100 mA', '10.0 mV'], ['焊盘 Sense+ 到 Sense−', '100 mA', '2.0 mV'], ['Force+ 到 Sense+', '100 mA', '6.0 mV']],
    steps: [
      '画出 Force+ → 正端针线 → R_SH → 回流针线 → Force−。两线法读到整条回路的压降。',
      '四线法用高输入阻抗的 Sense 线单独读 R_SH 两端。感测点外侧的针线压降被排除，落在两感测点之间的铜皮仍计入读数。',
      '沿电流方向把三个区段的压降相加。用金板和夹具互换，区分板端铜箔、探针与夹具布线的影响。',
    ],
    checks: [
      { prompt: '预测标称 R_SH 本体的压降。', unit: 'mV', expected: 2, hint: '先把 100 mA 换成 0.1 A。', reason: '0.1 A × 20 mΩ = 2.0 mV。按题设，四线测得 20 mΩ，落在 19～21 mΩ 内。' },
      { prompt: '回流端 Sense− 到 Force− 的等效串联电阻是多少？', unit: 'mΩ', expected: 20, hint: '用总压降减去正端和分流器的压降，再除以电流。', reason: '(10 − 6 − 2) mV / 0.1 A = 20 mΩ。正端合计 60 mΩ。两线法读到 100 mΩ，多计 80 mΩ。' },
      { prompt: '若把 Sense+ 移至仪表 Force+ 处，负端取样保持原位，会读到多少？', options: ['20 mΩ', '100 mΩ', '80 mΩ'], expected: 2, hint: '重新圈出两根 Sense 线之间的载流区段。', reason: '取样窗口纳入正端的 6 mV 和本体的 2 mV，合计 8 mV / 0.1 A = 80 mΩ。' },
    ],
    investigation: {
      probes: [
        { point: '换一套针床复测', reading: '同板、同电流，正端损失变为 1.0 mV，四线读数仍为 2.0 mV。优先分段检查原夹具正端。' },
        { point: '查看 Allegro 取样点', reading: '当前 Sense 线从 R_SH 的独立取样焊盘引出。若在靠近排针处汇入载流铜皮，排针到器件间的压降也会进入读数。' },
      ],
      record: ['四个端子及电流方向', '三段压降与反算电阻', '夹具互换结果及取样点截图'],
      reference: { title: 'Keithley · 两线与四线低阻测量', url: 'https://download.tek.com/document/2110_2Wire4WireKelvinResistanceAppNote.pdf' },
    },
    handoff: '交一张带电流方向的四端接线图。用不同标记圈出载流和取样回路，附两次夹具记录及可复核的电阻计算。',
    challenge: '固定电压测量极性，正反向各施加 100 mA，读数为 +2.1 mV 和 −1.9 mV。用半差估算电阻，用半和估算热电势。',
    keywords: 'ATE Kelvin 四线法 分流电阻 Sense Force 接触电阻 针床 热电势 取样',
  },
  {
    id: 'relay', title: '打开测量通道后，多出的 80 nA 从哪来？', phase: '光继电器', lesson: 's6-3', minutes: 20,
    task: 'ATE 选通矩阵中 K1 导通，另两条支路 K2、K3 关断。独立校准时给 K1 通入 10 mA，题设导通电阻 2 Ω。另做静态漏电测试，固定 3 V 偏压、25 °C，稳定 50 ms 后取样。器件、读数和量程均为教学假设。',
    headers: ['关断测试条件', '电流读数', '状态'],
    rows: [['仅夹具空载', '20 nA', '正常'], ['空载接入关断的 K2、K3', '100 nA', '正常'], ['接回 DUT，保持上述支路', '460 nA', '正常']],
    steps: [
      'K1 的输入 LED 驱动光伏单元，使输出 MOS 管导通。导通电阻会分走负载电压。关断支路仍可能有漏电流，切换瞬间还要等寄生电容充放电结束。',
      '保持偏压、温度、量程、等待时间不变，用相邻两行相减分离矩阵与待测件贡献。只在背景电流可重复且同向叠加时采用该估计。',
      '按最大原始电流选档，要求量程上限至少为读数的 1.2 倍。在满足要求的量程里选分辨率更细的一档，另检查精度和零漂。',
    ],
    checks: [
      { prompt: '预测校准时 K1 的导通压降。', unit: 'mV', expected: 20, hint: '校准电流乘导通电阻。', reason: '10 mA × 2 Ω = 20 mV。若在继电器前取样，电流越大，越容易高估负载实际电压。' },
      { prompt: '按同条件空载扣底，DUT 的静态电流估计值是多少？', unit: 'nA', expected: 360, hint: '扣除含关断矩阵在内的完整空载背景。', reason: '460 − 100 = 360 nA。矩阵增量为 100 − 20 = 80 nA，现有证据只支持两条支路合计值。' },
      { prompt: '根据模拟仪表的量程表，应选择哪一档？', options: ['500 nA 档，分辨率 0.1 nA', '1 µA 档，分辨率 1 nA', '10 µA 档，分辨率 10 nA'], expected: 1, hint: '按扣底前最大读数留出 20% 余量。', reason: '460 × 1.2 = 552 nA，500 nA 档余量不足。在剩余两档中，1 µA 档的分辨率更细。' },
    ],
    investigation: {
      probes: [
        { point: '隔离 K3，仅保留关断的 K2', reading: '同条件空载 50 nA。按稳定叠加模型，K2 支路贡献约 30 nA，再接入 K3 增加约 50 nA。仍需区分器件、板面和插座漏电。' },
        { point: '把等待时间缩到 1 ms', reading: '含矩阵的空载读数变为 280 nA。并列保存时间曲线，待其稳定后再做背景扣除。' },
      ],
      record: ['选通与关断路径', '量程、温度和等待时间', '原始读数、扣底及误差来源'],
      reference: { title: '东芝 · 光继电器在半导体测试中的应用', url: 'https://toshiba.semicon-storage.com/info/application_note_en_20211130_AKX00837.pdf?did=140621#page=8' },
    },
    handoff: '提交导通压降、原始电流、空载基线和扣底结果。若背景随温度漂移，列出需重测的点，并说明为何只看分辨率无法确认精度。',
    challenge: '假定两次相减的读数各有 ±8 nA 误差上界。若规格上限 370 nA，按最保守误差叠加法判断能否放行。',
    keywords: 'PhotoMOS 光继电器 Ron R_ON 漏电 IOFF 关断电容 量程 误差 保护带',
  },
  {
    id: 'fpga', title: 'DONE 一直为低，先查电源还是配置数据？', phase: 'FPGA 时序', lesson: 's6-4', minutes: 22,
    task: '对照两份 Artix-7 主 SPI 启动记录。板级 PGOOD 在 2.0 ms 拉高，本板监控逻辑再等待 1.5 ms 才释放 PROGRAM_B。INIT_B、DONE 均有外部上拉，配置 CRC 已启用。时间为同一触发点下的模拟值，联锁保持原工作条件。',
    headers: ['事件', '良板 G', '故障板 X'],
    rows: [
      ['PGOOD 拉高', '2.0 ms', '2.0 ms'],
      ['PROGRAM_B 释放', '3.5 ms', '3.5 ms'],
      ['INIT_B 首次升高', '4.2 ms', '4.2 ms'],
      ['CCLK 首个边沿', '4.5 ms', '4.5 ms'],
      ['INIT_B 再变低', '未出现', '10.5 ms'],
      ['DONE 拉高', '13.0 ms', '观察至 20 ms 仍低'],
    ],
    steps: [
      '把电源监控、初始化、读取配置数据和进入启动过程分开。PGOOD 反映监控条件，PROGRAM_B 控制配置复位，INIT_B 首次升高表明初始化已完成。',
      '以 CCLK 首个边沿为起点，对齐两份记录，找出首个分歧。配置期 INIT_B 再次拉低可能与 CRC 校验错误相关，还需排除外部拉低。',
      '核对配置状态寄存器、Flash 内容和配置时钟。DONE 上拉缺失也可使读数偏低，应与 INIT_B 及状态寄存器交叉判断。',
    ],
    checks: [
      { prompt: '预测 PROGRAM_B 最早在触发后几毫秒释放？', unit: 'ms', expected: 3.5, hint: '使用本板监控逻辑的延时。', reason: '2.0 + 1.5 = 3.5 ms。该延时由本例板级逻辑给出，不能套用到其他板卡。' },
      { prompt: 'X 从 CCLK 首个边沿到 INIT_B 再次拉低经过了多久？', unit: 'ms', expected: 6, hint: '找两个事件的时间戳，计算相对延时。', reason: '10.5 − 4.5 = 6.0 ms。分歧出现在配置数据传输阶段，早于良板 DONE 拉高时刻。' },
      { prompt: '结合补充记录，最先安排哪组复核？', options: ['比对 Flash 镜像，并检查 CCLK 和数据采样边沿', '直接认定 DONE 上拉开路并修改阻值', '只延长 PGOOD 等待时间后判通过'], expected: 0, hint: '查看状态寄存器及供电记录，确认异常发生在哪个阶段。', reason: 'CRC_ERROR 置位说明配置数据校验出错。分别核对镜像与传输质量，才能区分写入错误、信号完整性问题和供电扰动。' },
    ],
    investigation: {
      probes: [
        { point: '读 X 的配置状态记录', reading: '本次失败后的状态快照中 CRC_ERROR = 1，DONE = 0。先保存记录，避免下一次复位清掉依据。' },
        { point: '对齐 10.5 ms 附近的供电波形', reading: 'PGOOD 保持高，已记录的各电源轨在本板规定范围内。尚需核对采集带宽、测点和更短时间尺度的扰动。' },
      ],
      record: ['共用触发与四个关键事件', '首次分歧和状态寄存器', '镜像、时钟和供电的复核顺序'],
      reference: { title: 'AMD · 7 系列配置指南 UG470，第 15 页', url: 'https://docs.amd.com/api/khub/documents/FOs3lXmlcWxBhTIFxVKyGA/content#page=15' },
    },
    handoff: '交一份良板与故障板的对齐时序表。为镜像和读出链路各写一项能区分原因的复验。若电源监控条件不成立，先回到电源树排查。',
    challenge: '若 INIT_B 从未升高且 CCLK 无边沿，列出配置复位、电源与上拉三项检查。说明为何此时不宜直接归因于 Flash 内容。',
    keywords: 'Artix-7 FPGA 上电时序 PGOOD PROGRAM_B INIT_B DONE CCLK SPI 启动 Flash CRC 联锁',
  },
  {
    id: 'fault-eco', title: '报警线换板仍误报，怎样把维修证据写进 ECO？', phase: '故障改板', lesson: 's1-4', minutes: 25,
    task: '低压状态输入 ALM_N 由 R17 从 3.30 V 上拉，U5 为开漏输出，U6 接收。释放时总漏电流最坏为 50 µA，方向流向地；U6 认高要求至少 2.40 V。U5 拉低时，在灌电流不超过 1 mA 的条件下保证输出不超过 0.40 V，满足 U6 低电平要求。旧图 R17 为 47 kΩ，先按标称值计算。',
    headers: ['模拟记录', 'U5 状态', 'ALM_N 对地'],
    rows: [['A 版，轻载', '释放，5 µA', '3.065 V'], ['A 版，最坏漏电', '释放，50 µA', '0.950 V'], ['A 版，主动报警', '拉低', '0.120 V']],
    steps: [
      '在 Capture 追踪 3V3 → R17 → ALM_N → 漏电路径 → GND。漏电越大，R17 上压降越大，接收端越难读到高电平。',
      '释放时按最低接收电压计算电阻上限，拉低时用 3.30 V / R17 保守估算最大灌电流。本例把拉低时的其他电流忽略。',
      '先冻结原始网表、BOM 和故障记录。ECO 仅准修改 R17 阻值。同步 Capture 和 Allegro 后检查引脚集合、封装与装配变更，再进行静态和边沿复验。',
    ],
    checks: [
      { prompt: '预测 A 版释放且漏电 50 µA 时的 ALM_N 电压。', unit: 'V', expected: 0.95, hint: '从 3.30 V 扣去 R17 上的电压降。', reason: '3.30 − 50 µA × 47 kΩ = 0.95 V，低于 2.40 V。逻辑高失去保证，不能据此推定 U6 一定读到低。' },
      { prompt: '仅按释放工况，R17 实际阻值上限是多少？', unit: 'kΩ', expected: 18, hint: '容许压降除以最大漏电流。', reason: '(3.30 − 2.40) V / 50 µA = 18 kΩ。还需按阻值正偏差检查，18 kΩ ±1% 的上限已超过该值。' },
      { prompt: '依据补充试改记录，哪一版可进入下一轮回归？各电阻均为 ±1%。', options: ['B1，R17 改为 2.2 kΩ', 'B2，R17 改为 10 kΩ', 'B3，R17 改为 22 kΩ'], expected: 1, hint: '分别取最小阻值检查灌电流、最大阻值检查释放电压。', reason: '10 kΩ 最坏释放电压 3.30 − 0.505 = 2.795 V，最大灌电流约 0.333 mA。2.2 kΩ 无法满足灌电流约束，22 kΩ 不能保证逻辑高。' },
    ],
    investigation: {
      probes: [
        { point: '对照维修记录与 A 版 BOM', reading: '三块同版板均装 47 kΩ，与 BOM 一致；同一模拟漏电条件下均出现低于 2.40 V 的读数。更换同值合格电阻后现象仍在。' },
        { point: '查看 B2 试改和导网表记录', reading: '模拟最坏漏电时 2.80 V，拉低时 0.16 V。差异仅 R17 的 VALUE，网络成员及封装未变。尚缺总线电容、上升时间和温度边界回归。' },
      ],
      record: ['故障复现及范围', 'R17 上下限与修改依据', 'ECO 批准差异和未完成的回归'],
    },
    handoff: '提交故障记录、R17 容差核算、ECO 改前改后表、两版 BOM 和网络差异。分开记录已验证的高低电平和仍需验证的动态响应。',
    challenge: '若 ALM_N 总电容为 2 nF，释放时漏电可忽略，估算两版的 10%～90% 上升时间。漏电增大时重新判断接收门限的到达时间。',
    keywords: 'ATE 维修 反推设计 故障复现 开漏 上拉 漏电 误报警 ECO 改板 OrCAD Capture BOM 回归',
  },
  {
    id: 'design', title: '从空白工程设计一块 4～20 mA 采样转接板', phase: '独立设计', lesson: 's5-2', minutes: 60,
    task: '同地、限能、低压教学模型。J1 接理想电流源，R_SH 将输入电流转为电压，J2 接高阻 ADC。要求 20 mA 时至少 2.30 V，24 mA 时至多 2.95 V。候选 R_SH 均为 ±1%，额定 0.25 W，本题按 50% 降额。先假设空载直流、忽略漏电和温漂。',
    headers: ['候选 R_SH', '20 mA 最低电压', '24 mA 最高电压'],
    rows: [['100 Ω', '1.980 V', '2.424 V'], ['120 Ω', '2.376 V', '2.9088 V'], ['150 Ω', '2.970 V', '3.636 V']],
    steps: [
      '写下输入、输出、功耗和验收边界。用 I × R 校核最小和最大输出，用 I²R 校核最高功耗。记录 R_SH 开路、短路与漏装的影响。',
      '在 OrCAD Capture 建工程。J1.1、R_SH.1、RF.1 接 SHUNT，RF.2、CF.1、J2.1 接 ADC_IN，J1.2、R_SH.2、CF.2、J2.2 接 GND。RF = 1 kΩ，CF = 100 nF。核对器件手册、脚号、封装与 DRC，导出 BOM 和 pstxnet.dat。',
      '在 Allegro 导入网表，核对接插件方向及焊盘。大电流回流与取样分开，RF 从 R_SH 高端焊盘取样，CF 靠近 J2，核对 J2.2 至低端焊盘的参考路径。完成布线，更新铺铜并导出状态与 DRC 报告。',
      '在 PSpice 以理想源分别输入 4、20、24 mA，比较 SHUNT 和 ADC_IN 的稳态值及阶跃波形。真实 ADC 接入前另审输入保护、开路电压、共地条件、采样建立时间和热降额。',
    ],
    checks: [
      { prompt: '预测选用 120 Ω ±1% 时，24 mA 下的最大直流输出，保留四位小数。', unit: 'V', expected: 2.9088, tolerance: 0.00005, hint: '最大输出取最大阻值。', reason: '0.024 × 120 × 1.01 = 2.9088 V。20 mA 下最小值 2.376 V，两端均满足题设。' },
      { prompt: '120 Ω 候选在 24 mA、阻值正偏 1% 时的功耗，保留一位小数。', unit: 'mW', expected: 69.8, tolerance: 0.05, hint: '电流用安培，乘以最大电阻后换算毫瓦。', reason: '0.024² × 121.2 Ω ≈ 0.06981 W。题设降额后允许 125 mW，仍有约 55 mW 余量。' },
      { prompt: '对照补充网表，候选图仿真中 ADC_IN 始终为 0 V，应优先改哪里？', options: ['提高采样频率并缩小 CF', '把 R_SH 换成 150 Ω 后重算', '把 RF.1 从 GND 移至 SHUNT 并重导网表'], expected: 2, hint: '对照需求中的 SHUNT 引脚集合，寻找 RF 的信号来源。', reason: 'RF.1 误接地后，ADC_IN 被 RF 拉到地。修复后高阻输入直流近似无 RF 压降，标称 4、20、24 mA 应分别得到 0.48、2.40、2.88 V。' },
    ],
    investigation: {
      probes: [
        { point: '读取候选图的 pstxnet.dat 摘录', reading: 'SHUNT 含 J1.1、R_SH.1。ADC_IN 含 RF.2、CF.1、J2.1。GND 含 J1.2、R_SH.2、RF.1、CF.2、J2.2。逐脚与设计要求核对。' },
        { point: '在候选图回看直流仿真', reading: '输入 20 mA，R_SH 标称 120 Ω，SHUNT 对地 2.40 V，RF.1 对地 0 V，J2.1 对地 0 V。检查符号引脚对应关系和实际电气连接。' },
      ],
      record: ['需求与最坏边界计算', 'Capture 图、BOM 与三条网的成员', 'Allegro 封装、取样位置和 DRC', 'PSpice 三个工作点、阶跃与未核准条件'],
    },
    handoff: '提交工程版本、原理图、BOM、网表、PCB 截图、仿真记录与 DRC 报告。要求三条网络逐脚一致、无未布通连接、每项违规有处置记录，三个仿真点落在所选电阻的容差区间。自测只核对计算和读图，设计文件需单独复核。',
    challenge: '忽略 ADC 采样开关，在理想电流源和标称电阻条件下，从 CF 向左求等效电阻，再求截止频率。把输入改成有共地风险的工业回路，列出需要重新评审的条件。',
    keywords: 'ATE 4-20mA 独立设计 OrCAD Capture Allegro 电流采样 分流器 低通 ADC PSpice 网表 DRC 验收',
  },
  ...ATE_DESIGN_LABS,
  ...ATE_DIGITAL_LABS,
];

// Existing answers stay in their original positions. A v47 pass needs the extra checks.
export const LAB_ADDITIONS = new Map([
  ['ate-dps-sense', '单侧感测线开路'],
  ['ate-4q-pmu', '第二象限功耗'],
  ['ate-digital-vector', '保持时间和波形格式'],
]);

// Keep the original array order and IDs for saved progress and deep links.
export const CORE_LABS = LABS.filter(l => !l.designGuide && l.group !== 'ate-digital'
  && !['fixture', 'pmu', 'relay'].includes(l.id));
export const ELECTIVE_LABS = LABS.filter(l => !CORE_LABS.includes(l));

export const labById = (id?: string) => LABS.find(lab => lab.id === id) ?? LABS[0];

export const WORKBENCH_NAV_LABELS: Record<string, string> = {
  'part-sys02': 'SYS-02 栅压泄放',
  'part-rc': 'RC 使能延时',
  'part-ate': 'SYS-03 高边检流',
  'part-rs485': 'RS-485 偏置终端',
  'part-led': 'Level 0 双灯限流',
  'part-npn': 'NPN 低侧驱动',
  'part-feedback': '反馈分压',
  'part-drain': '开漏与总线电容',
  'sheet-ldo': 'TPS73101 限流与引脚',
  'sheet-pmos': 'AO3401A 低栅压导通',
  'sheet-shift': 'LVC/AXC 1.2V 转换',
  'sheet-sense': 'INA180 变体与失调',
  'exam-led': '3.3V 指示灯限流',
  'exam-adc': 'ADC 分压采样前端',
  'exam-ate': '5 V 电源高边检流通道',
};

export const WORKBENCH_IDS: readonly string[] = [
  ...PART_EXPERIMENTS.map(item => item.id),
  ...SHEET_TASKS.map(item => item.id),
  ...DESIGN_EXAMS.map(item => item.id),
];

const WORKBENCH_ID_SET = new Set<string>(WORKBENCH_IDS);

export function isWorkbenchTaskId(id?: string): id is string {
  return typeof id === 'string' && WORKBENCH_ID_SET.has(id);
}

export function resolveLabTaskId(id?: string): string {
  if (id && differentialById(id)) return id;
  if (isWorkbenchTaskId(id)) return id;
  return labById(id).id;
}

export function describeLabTask(id?: string): { id: string; title: string; badge: string; detail: string } {
  const dual = differentialById(id);
  if (dual) return { id: dual.id, title: dual.title, badge: '接着上次学 · 同症状排故', detail: '选择一次测量，预测两种读数，再核对归因。' };
  const partExp = PART_EXPERIMENTS.find(item => item.id === id);
  if (partExp) {
    return {
      id: partExp.id,
      title: partExp.title,
      badge: '接着上次学 · 逐器件拆改实验',
      detail: partExp.subtitle,
    };
  }
  const sheetTask = SHEET_TASKS.find(item => item.id === id);
  if (sheetTask) {
    return {
      id: sheetTask.id,
      title: sheetTask.title,
      badge: '接着上次学 · 原厂数据手册查表',
      detail: sheetTask.subtitle,
    };
  }
  const examTask = DESIGN_EXAMS.find(item => item.id === id);
  if (examTask) {
    return {
      id: examTask.id,
      title: examTask.title,
      badge: '接着上次学 · 独立设计闭卷考',
      detail: examTask.subtitle,
    };
  }
  const lab = labById(id);
  return {
    id: lab.id,
    title: lab.title,
    badge: '接着上次学 · 独立工程实训',
    detail: lab.phase + ' · 继续作答或补充交付记录。',
  };
}

export function isLabNumber(raw: string): boolean {
  const input = raw.trim().replace('−', '-');
  return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(input);
}

export function correctLabAnswer(check: LabQuestion, raw: string): boolean {
  if (!isLabNumber(raw)) return false;
  return Math.abs(Number(raw.replace('−', '-')) - check.expected) <= (check.tolerance ?? 0) + 1e-9;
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
