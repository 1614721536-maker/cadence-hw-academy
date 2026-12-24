import type { QuizQuestion } from '../types';
import { FOUNDATION_QUESTIONS } from './foundationLessons';
import { ATE_DIGITAL_QUIZ } from './ateDigitalTopics';

export const QUIZ_QUESTIONS: QuizQuestion[] = [
  ...FOUNDATION_QUESTIONS,
  // =========================================================================
  // STAGE 0: 硬件电路原理基石与 Datasheet 抄图 (6 题)
  // =========================================================================
  {
    id: 'q0-1',
    stageId: 'stage-0',
    lessonId: 's0-1',
    tag: '电源去耦',
    question: '芯片电流增加 0.5 A，假设前 1 µs 全由有效容量 10 µF 的去耦支路补足。允许跌落 50 mV，应怎样评估？',
    options: [
      '电容放电只引起 5 mV 跌落，剩余 45 mV 足以覆盖所有走线损耗',
      '增加 0.1 µF 就一定解决，较小容值保证更低 ESL，和安装位置无关',
      '按两颗电容的标称值相加即可判断，无需检查直流偏压或频率响应',
      '仅放电已消耗 50 mV 预算，还需核对 ESR、回路电感和实际负载响应',
    ],
    answerIndex: 3,
    explanation:
      'ΔV ≈ ΔI·Δt/C = 0.5 A × 1 µs / 10 µF = 50 mV。容值相同也可能因回流路径不同出现不同尖峰。检查偏压下的有效容值及并联阻抗峰，再在芯片旁测阶跃响应。',
  },
  {
    id: 'q0-2',
    stageId: 'stage-0',
    lessonId: 's0-2',
    tag: 'MOS 开关驱动',
    question: '使用 3.3V 单片机 IO 通过低边 NMOS（如 AO3400）驱动一颗 12V 继电器线圈时，以下哪组外围保护措施是不可或缺的？',
    options: [
      '只在栅极串联一颗 100Ω 电阻限制开关电流即可；因 NMOS 内部自带体二极管，继电器线圈两端无需再并联续流二极管',
      '栅极串 100Ω 限流并加 10kΩ 下拉到 GND 防上电误动，线圈两端反并续流二极管泄放关断反峰高压',
      '把 NMOS 的 S 极接 12V、D 极接继电器线圈构成共漏跟随，并在栅极串 10kΩ 电阻把线圈关断浪涌直接钳位在 3.3V',
      '在继电器线圈回路中串联一颗 10kΩ 限流电阻并把栅极上拉到 3.3V，既能防止反向高压击穿，又能让复位时保持关断',
    ],
    answerIndex: 1,
    explanation:
      '低边 NMOS 驱动感性负载必须做到三保险：100Ω 栅极阻尼限流、10kΩ 下拉防止 MCU 复位期间悬空误吸合、线圈两端反向并联续流二极管泄放关断瞬间的高压反电动势。',
  },
  {
    id: 'q0-3',
    stageId: 'stage-0',
    lessonId: 's0-3',
    tag: 'LDO vs Buck',
    question: '你需要把工业 24V 电源降压为 3.3V 给一块消耗 500mA 电流的控制板供电，为什么绝不能直接用一颗 AMS1117-3.3 LDO 降压？',
    options: [
      'AMS1117-3.3 仅支持 5V 或 3.3V 等低压直流输入，当输入电压高于 12V 时内部基准会直接切换为 5V 输出而烧毁后级 MCU',
      'LDO 工作在高频脉冲斩波模式，在大压差下输出开关纹波远大于同步 Buck 转换器，无法满足数字控制板的纹波要求',
      'AMS1117 耐压远低于 24V，且线性损耗 (24−3.3)×0.5A = 10.35W，会迅速过热烧毁封装',
      'LDO 必须在输出端外接大体积屏蔽功率电感与肖特基续流二极管，在 500mA 负载下成本和占板面积都远高于 Buck',
    ],
    answerIndex: 2,
    explanation:
      'AMS1117 最大输入耐压仅约 15V，且线性稳压发热功率 P = (Vin - Vout) × Iout，大压差大电流场景必须先用同步 Buck 开关降压（如 24V→5V→3.3V），效率可达 85%~95%。',
  },
  {
    id: 'q0-4',
    stageId: 'stage-0',
    lessonId: 's0-4',
    tag: 'MCU 最小系统',
    question: '审查 STM32F407VGT6 核心板网表。芯片使用内部稳压器，VDDA 与所有 VDD 已接 3.3 V。以下哪种接法会把外部 3.3 V 直接加到内核供电节点，必须在上电前修正？',
    options: [
      '每个 VDD 旁各有一颗 0.1 µF 电容接 VSS，电容正端接入 3.3 V 电源网',
      'VDDA 通过滤波磁珠接 3.3 V，并在 VDDA 与 VSSA 间放置本地去耦电容',
      'VCAP_1 和 VCAP_2 各自只接一颗 2.2 µF 陶瓷电容到地，电源网独立命名',
      'VCAP_1 和 VCAP_2 各接一颗 2.2 µF 陶瓷电容到地，同时都贴上 3V3 网标',
    ],
    answerIndex: 3,
    explanation:
      '该型号启用内部稳压器时，VCAP_1 和 VCAP_2 对应约 1.2 V 的内核供电，直接接 3.3 V 有损坏风险。检查导出的网表，确认每个 VCAP 仅连到对应去耦电容，且都未并入 3V3。',
  },
  {
    id: 'q0-5',
    stageId: 'stage-0',
    lessonId: 's0-5',
    tag: '常用通信接口',
    question: '板上只有一个 3.3 V 开漏 I²C 总线段，另有一个只取 5 V 的 USB-C 母座，采用无源 Rd 表示受电端身份。审查连接时，哪项做法正确？',
    options: [
      'SCL 与 SDA 分别接同名引脚并各自上拉。CC1、CC2 短接后共用一颗 5.1 kΩ 电阻下拉',
      'SCL 与 SDA 分别接同名引脚并各自下拉。CC1、CC2 分别用一颗 5.1 kΩ 电阻接地',
      'SCL 与 SDA 分别接同名引脚并各自上拉。CC1、CC2 分别用一颗 5.1 kΩ 电阻接地',
      'SCL 与 SDA 分别接同名引脚并各自上拉。CC1 下拉 5.1 kΩ，CC2 留空用于判断插头方向',
    ],
    answerIndex: 2,
    explanation:
      'I²C 上拉值应结合总线电容、上升时间和器件灌电流能力选择，并计入模块自带的并联上拉。USB-C 母座的两个 CC 引脚各自接 5.1 kΩ 下拉，兼顾正反插。可用电流取决于供电端通告和适用的供电规则，不能仅凭下拉阻值认定可取 1.5 A。',
  },
  {
    id: 'q0-6',
    stageId: 'stage-0',
    lessonId: 's0-6',
    tag: 'Datasheet 抄图',
    question: '阅读陌生芯片的英文 Datasheet 准备画原理图时，关于额定参数与芯片底部散热盘（EPAD / Tab）的正确做法是？',
    options: [
      '按 Absolute Maximum Ratings 选定日常工作电压以发挥器件最大性能，并将 EPAD/Tab 一律打满过孔连到 GND 平面',
      '直接沿用前辈原理图里同封装芯片的 EPAD 接法，只要外观都是 SOT-223 或 QFN，底部散热盘的电气归属都默认是 GND',
      '核对第 1 页典型应用简图后即可开始画图，Pin Description 表仅用于软件配置，EPAD 悬空不焊也不会影响电气连接',
      '按推荐工作条件并留出 20% 余量选型，逐脚核对 Pin Table 与 EPAD/Tab 电气归属（如 AMS1117 为 VOUT）',
    ],
    answerIndex: 3,
    explanation:
      'Absolute Maximum Ratings 是器件损坏红线，设计必须基于 Recommended Operating Conditions 并留余量；EPAD/Tab 大多数接 GND，但 AMS1117 等器件的 Tab 连着 VOUT，必须以 Pin Table 为准。',
  },

  // =========================================================================
  // STAGE 1: Cadence 环境与 OrCAD Capture 规范建库 (5 题)
  // =========================================================================
  {
    id: 'q1',
    stageId: 'stage-1',
    lessonId: 's1-1',
    tag: '文件体系',
    question: '在 Cadence SPB 工程交接与归档时，以下关于各核心文件关系的说法哪一项是正确的？',
    options: [
      '交接时只发 .opj 工程文件就能完整打开所有原理图页，.dsn 只是 OrCAD 打开工程后自动生成的临时索引缓存文件',
      '只要保留了最终版 .brd 文件，归档时就完全不需要备份 .pad 和 .psm 库文件，后续改板重新导入网表绝不会报缺封装',
      'OrCAD 工程路径中包含中文字符或空格仅影响旧版脚本美观，新版软件导入网表、仿真和导出光绘时都会自动转义忽略',
      '.dra 是 Allegro 封装可编辑源码，.psm 是编译后二进制文件；删掉 .dra 后无法直接修改原封装',
    ],
    answerIndex: 3,
    explanation:
      '.dsn 才是原理图核心数据库，.opj 仅是工程配置文件；在 Allegro 后端，.dra 是源码、.psm 是编译产物，丢弃 .dra 后将丧失常规修改封装的能力；且 Cadence 路径严禁出现中文与空格，否则网表和脚本极易报错。',
  },
  {
    id: 'q2',
    stageId: 'stage-1',
    lessonId: 's1-2',
    tag: 'OrCAD 建库',
    question: '在为多电源域工业板卡（含 +3V3_SYS、+3V3_ISO、+1V8_FPGA）建立大型芯片符号时，关于电源引脚（Power Pin）的最佳实践是？',
    options: [
      '将全部电源和地引脚设为 Invisible（隐藏），让系统按引脚名自动全局连通，既能减少画布导线又能避免手工连错',
      '把芯片所有引脚的电气类型统一设为 Passive 并合并为一个巨大符号，这样可以彻底消除原理图 ERC/DRC 的类型警告',
      '用 Heterogeneous 拆分独立电源 Part，并将所有 Power/GND 引脚设为 Visible 显式连线',
      '拆分子 Part 时只保留一份电源引脚并在每个子 Part 复用同一引脚号，方便跨页核对每组外设的供电电压是否一致',
    ],
    answerIndex: 2,
    explanation:
      '隐藏电源脚会按引脚名强制接入同名全局网络，在多电源域或隔离域设计中极易引发隐性跨网短路；大芯片应采用 Heterogeneous 按功能与电源拆 Part，且所有电源地脚保持可见并显式连线。',
  },
  {
    id: 'q3',
    stageId: 'stage-1',
    lessonId: 's1-3',
    tag: '网络作用域',
    question: '在 OrCAD Capture 平坦式（Flat）多页原理图中，若仅在 Page 1 和 Page 3 的导线上放置了同名的 Net Alias（按 N 键），这两条线在导网表后会相连吗？',
    options: [
      '会自动相连；只要属于同一个 Schematic Folder，工程内所有同名 Net Alias 在导出第一方网表时都会按全局网络合并',
      '不会相连；Net Alias 仅当前页有效，跨页须用 Off-Page Connector（或 Power 符号）',
      '只有当两条导线都改用 Bus 总线绘制且在工具设置中勾选 Flat Netlist 时，Page 1 和 Page 3 的同名标注才会自动连通',
      '取决于页面序号是否连续；相邻页面（如 Page 1 与 Page 2）同名标注默认相连，隔页放置时才会被拆成两条独立网络',
    ],
    answerIndex: 1,
    explanation:
      'OrCAD 四大连接符作用域明确：Net Alias 仅当前 Page 内有效；Off-Page Connector 在同一 Schematic Folder 的不同页面间连通；Hierarchical Port 连接子图与顶层块；Power Symbol 则全局跨所有层级连通。',
  },
  {
    id: 'q4',
    stageId: 'stage-1',
    lessonId: 's1-4',
    tag: 'Annotate 规范',
    question: '某量产主板已完成 PCB 布板并投过首版，现 Rev1.1 仅新增了 3 颗滤波电容与 1 颗光耦，在 OrCAD 执行 Tools → Annotate 时应选择哪项模式？',
    options: [
      '选择 Unconditional reference update 无条件重排所有器件位号，Allegro 导入网表时会自动按坐标映射保持原布局不变',
      '先执行 Reset part references to "?" 清空全图位号，再按从左到右重新统一编号，确保新增器件编号与旧件连续美观',
      '保留原理图中的 "?" 不做编号，删除旧网表后直接在 Allegro 中手工修改新增 4 颗器件的丝印位号并导出新版 BOM',
      'Incremental reference update（增量编号，仅给新增的 “?” 器件分配未占用位号，保留全部老位号）',
    ],
    answerIndex: 3,
    explanation:
      '改板阶段绝不能打乱既有位号，否则会导致原有 PCB 器件大面积错位重摆，且历史 BOM、测试指导书和维修记录全部失效。增量编号只给新器件分配未占用的位号，保留老位号不变。',
  },
  {
    id: 'q5',
    stageId: 'stage-1',
    lessonId: 's1-4',
    tag: '第一方网表',
    question: 'OrCAD Capture 执行 Create Netlist 输出 Allegro 第一方网表时，在 allegro 目录下生成的“网表三剑客”核心文件是？',
    options: [
      'pstxnet.dat、pstxprt.dat、pstchip.dat',
      'art_param.txt、nc_param.txt、env',
      'design.dsn、design.opj、design.olb',
      'gerber.art、drill.drl、ipc356.ipc',
    ],
    answerIndex: 0,
    explanation:
      '第一方网表由 pstxnet.dat（网络连接表）、pstxprt.dat（器件与封装清单）、pstchip.dat（引脚与器件模型定义）三件套组成，导网表失败时首要排查同目录下的 netrev.lst 日志文件。',
  },

  // =========================================================================
  // STAGE 2: Padstack 焊盘与 Allegro 封装制作 (5 题)
  // =========================================================================
  {
    id: 'q6',
    stageId: 'stage-2',
    lessonId: 's2-1',
    tag: 'EPAD 焊盘',
    question: '某 QFN 底部有一块 4 mm × 4 mm 的裸露散热焊盘（EPAD）。该器件的装配图要求钢网分窗，总开口面积占铜焊盘面积的 60%～70%。在 Allegro 中应如何设置？',
    options: [
      '在 Paste Mask 层开一个 3.2 mm × 3.2 mm 的方窗，居中对准整块铜焊盘',
      '在 Paste Mask 层开四个互不相连的方窗，每个边长 1.3 mm，排成两行两列',
      '在 Paste Mask 层开四个互不相连的方窗，每个边长 1.6 mm，排成两行两列',
      '在 Solder Mask 层分成四个边长 1.6 mm 的方窗，Paste Mask 层仍按整块铜焊盘开窗',
    ],
    answerIndex: 2,
    explanation:
      '四个方窗的总面积为 4 × 1.6² = 10.24 mm²，占 16 mm² 铜焊盘的 64%。单个 3.2 mm 方窗面积相同，却没有分窗。Paste Mask 控制锡膏印刷，Solder Mask 控制阻焊开口。导出后在 CAM 中量窗宽并核对间隔，实际尺寸和开口比例按该器件装配图与贴片厂工艺确定。',
  },
  {
    id: 'q7',
    stageId: 'stage-2',
    lessonId: 's2-2',
    tag: 'BGA 封装',
    question: '设计 1.0mm 间距 Artix-7 FPGA（FGG484）BGA 封装时，工业界普遍推荐采用 NSMD（非阻焊限定）焊盘的主要原因是？',
    options: [
      'NSMD 阻焊开窗大于铜焊盘，焊锡能包覆侧壁、抗热循环应力更强，且铜盘蚀刻精度高于阻焊对位精度',
      'NSMD 用绿油压住铜焊盘外缘，可以在不缩小焊球直径的前提下把相邻焊盘之间的走线通道自动扩大一倍',
      'NSMD 封装在制作焊盘时无需定义 Solder Mask 层，能直接省去 PCB 厂的阻焊曝光工序并降低焊盘脱落概率',
      'NSMD 仅受蚀刻工艺限制而与贴片对位无关，因此只能用于双面板，6 层以上 BGA 必须统一改用 SMD 焊盘',
    ],
    answerIndex: 0,
    explanation:
      'NSMD（Non-Solder Mask Defined）的阻焊开窗比铜焊盘略大（通常单边大 2~3mil），焊球回流时能同时润湿铜盘顶面与侧面，抗机械跌落和热疲劳能力显著优于 SMD，且铜盘直径缩小为扇出腾出更多走线通道。',
  },
  {
    id: 'q8',
    stageId: 'stage-2',
    lessonId: 's2-2',
    tag: 'JEDEC 规范',
    question: '按 JEDEC BGA 焊球行列命名规范核对封装引脚时，以下哪一组英文字母因为容易与数字混淆而被标准强制跳过？',
    options: [
      'A、B、C、D、E、F',
      'I、O、Q、S、X、Z',
      'G、H、J、K、L、M',
      'N、P、R、T、U、V',
    ],
    answerIndex: 1,
    explanation:
      'JEDEC 标准规定 BGA 行标跳过 I、O、Q、S、X、Z 六个字母（例如 I/1、O/0、Q/0、S/5、Z/2 极易混淆），在 Allegro 向导建 BGA 封装时勾选 JEDEC 命名即可自动跳号，避免与 Datasheet 错位。',
  },
  {
    id: 'q9',
    stageId: 'stage-2',
    lessonId: 's2-3',
    tag: '封装原点',
    question: '为确保导出 SMT 贴片坐标文件（Placement）后贴片机吸嘴能够准确抓取并贴装，常规贴片阻容、IC 及 QFN/BGA 封装的原点（Origin）应设置在何处？',
    options: [
      '器件外形及焊盘分布的几何中心（Center of Body）',
      '丝印外框右上角或左下角向外偏移 100mil 的基准角点处',
      '第 1 号引脚焊盘中心（与所有直插通孔连接器保持完全一致）',
      '封装所在 PCB 板框的左下角全局坐标 (0, 0) 处',
    ],
    answerIndex: 0,
    explanation:
      '现代 SMT 贴片机依据器件的几何中心坐标吸取和贴放表贴器件（SMD），若把 SMD 原点设在 Pin 1 会导致整个坐标文件偏移；仅传统直插连接器或部分通孔件按行业惯例设在 Pin 1。',
  },
  {
    id: 'q10',
    stageId: 'stage-2',
    lessonId: 's2-4',
    tag: '封装同步',
    question: '在 Allegro 已布板的 .brd 中发现某封装丝印压焊盘，修改完源 .dra 并重新编译生成 .psm 后，如何把更新同步到当前 .brd 文件里？',
    options: [
      '只要保存 .dra 并关闭重启 Allegro，软件每次打开 .brd 时都会从 padpath/psmpath 自动拉取并覆盖全部旧封装',
      '无法局部更新已放置器件，必须删除整个 .brd 文件并重新新建板框、再次导入第一方网表和布线',
      '执行 Place → Update Symbols，勾选对应 Package Symbol 后点 Refresh',
      '回到 OrCAD 原理图重新运行一次 Incremental Annotate 并重新导出网表即可自动刷新 PCB 丝印图形',
    ],
    answerIndex: 2,
    explanation:
      '.brd 内部缓存了已放置封装的副本，库文件更新后必须通过 Place → Update Symbols（并视需要勾选 Update symbol padstacks）刷新到当前设计中。',
  },

  // =========================================================================
  // STAGE 3: Allegro PCB 叠层、规则约束（CM）与布局 (5 题)
  // =========================================================================
  {
    id: 'q11',
    stageId: 'stage-3',
    lessonId: 's3-1',
    tag: '叠层与 20H',
    question: '叠层为 TOP / GND / PWR / BOT。H 是相邻 GND 与 PWR 平面之间的介质厚度，本例 H = 4 mil。GND 铜边已从板边退让 20 mil。若按 20H 经验规则规划，PWR 应相对 GND 再内缩多少，最终距板边多少？',
    options: [
      '相对 GND 再内缩 60 mil，PWR 铜边距板边 80 mil',
      '相对 GND 再内缩 80 mil，PWR 铜边距板边 100 mil',
      '相对 GND 再内缩 20 mil，PWR 铜边距板边 40 mil',
      '相对 GND 再内缩 100 mil，PWR 铜边距板边 120 mil',
    ],
    answerIndex: 1,
    explanation:
      '20H 描述两层铜边的相对距离。本例 20 × 4 mil = 80 mil，再加 GND 到板边的 20 mil，得到 100 mil。板边工艺退让要单独核对。实际设计还需检查内缩后走线的参考平面是否连续，不能仅凭这条经验规则判定 EMI 达标。',
  },
  {
    id: 'q12',
    stageId: 'stage-3',
    lessonId: 's3-2',
    tag: 'CM Region',
    question: '整板希望采用 6/6mil 线宽线距保证高良率，但 1.0mm BGA（FGG484）下方局部需要 4/4mil 才能完成扇出，在 Allegro Constraint Manager 中最优雅的实现方式是？',
    options: [
      '把全板 Default 物理与间距规则统一改为 4/4mil，布完线后再靠人工逐条把 BGA 外部的走线选中改成 6mil 线宽',
      '在 BGA 扇出阶段临时关闭整板 Spacing 与 Physical 在线 DRC，扇出完成后再将全部 BGA 间距报错批量 Waive 忽略',
      '在 CM 建 BGA_Region 规则集并画 Constraint Area，实现区内 4/4mil、区外 6/6mil',
      '直接修改 FGG484 封装库把所有焊盘直径缩小一半，使 6/6mil 走线能够强行穿过焊球间隙而无需新增规则集',
    ],
    answerIndex: 2,
    explanation:
      'Region（区域约束）既解决了 BGA/密脚 QFP 局部细线宽细间距扇出难题，又确保离开芯片区域后全板自动按宽松的高良率规则布线。',
  },
  {
    id: 'q13',
    stageId: 'stage-3',
    lessonId: 's3-2',
    tag: '高压隔离矩阵',
    question: '工业主板同时存在 +24V/+31V 高压业务电源域与 +3.3V 低压数字域，若需在 Allegro 中严格强制高压网络与所有其他网络保持 ≥ 20mil 间距，应使用 CM 中的哪项功能？',
    options: [
      '在 Spacing → Net Class-Class 建 HV_NETS 类，设置 Class-to-Class 间距矩阵',
      '在 Electrical → Routing → Differential Pair 中把 +24V 与 +3.3V 配成耦合间距 20mil 的虚拟差分对',
      '把 +24V 网络设为高对比度高亮颜色，并在 Color Manager 关闭低压网络铜皮显示，布线时靠肉眼目测避让',
      '将当前视图的布线格点（Grid）统一改成 20mil，Allegro 在推挤走线时就会自动按 20mil 执行高压安规 DRC',
    ],
    answerIndex: 0,
    explanation:
      'Class-to-Class Spacing Matrix 可以精准定义任意两个网络类之间的铜皮、走线、焊盘和过孔间距，是工业高压/隔离电源安规间距自动审查的核心工具。',
  },
  {
    id: 'q14',
    stageId: 'stage-3',
    lessonId: 's3-3',
    tag: 'XNet 与差分对',
    question: 'PCIe 100MHz 差分时钟走线中间串接了 0.1μF 隔直电容后被拆成两段独立网络，如何在 Allegro CM 中对从发送端到接收端的完整差分路径做统一等长约束？',
    options: [
      '在原理图上先删除隔直电容用导线直连，等 Allegro 全部绕完等长后再恢复电容并手动切断走线补放焊盘',
      '为串联隔直电容赋予 DML/ESpice 器件模型合并为 XNet，再对 XNet 建差分对与等长组',
      'Allegro 无法跨无源器件统计总长度，只能分别读出前段与后段线长后在表格里手工相加，再用蛇形线逐段微调',
      '直接在原理图把隔直电容两端的网络强制改成完全相同的网络名，导入网表后软件就会自动把两段视为同一信号',
    ],
    answerIndex: 1,
    explanation:
      '串联电阻、电容或磁珠会将一条高速通道割裂成两段 Net；在 Allegro 中通过 Analyze → Model Assignment 为串联无源器件指派模型后即可自动生成跨器件的 XNet，从而对端到端完整路径施加等长与相位规则。',
  },
  {
    id: 'q15',
    stageId: 'stage-3',
    lessonId: 's3-4',
    tag: '交互布局与热管理',
    question: '关于工业控制板卡的模块化布局与板级热管理原则，以下哪项做法是错误的？',
    options: [
      '利用 OrCAD 与 Allegro 的 Cross-Probing 交互定位功能，按功能模块先聚拢再精摆',
      '将对温度极其敏感的晶振、精密基准源和铝电解电容远离大功率 DCDC 模块与发热功率电阻',
      '把多颗铝电解电容紧贴着大功率 LTM4657 电源模块与发热电感一圈密排，以节省板面空间',
      '先固定板框、定位孔、接插件与面板指示灯（并执行 Fix 锁定），再布置核心芯片',
    ],
    answerIndex: 2,
    explanation:
      '铝电解电容内部电解液寿命严格遵循阿伦尼乌斯定律（环境温度每升高 10°C，寿命大约减半），贴近发热功率模块会造成早期鼓包干涸失效；晶振靠近热源也会引起严重频偏。',
  },

  // =========================================================================
  // STAGE 4: 高速布线、电源完整性（PI）与 EMC/EMI (5 题)
  // =========================================================================
  {
    id: 'q16',
    stageId: 'stage-4',
    lessonId: 's4-1',
    tag: '回流路径',
    question: '当一条高速数字信号线（如 50MHz RMII 时钟或 100MHz 差分线）从 L1 顶层通过过孔换到 L6 底层时，参考平面由 L2（GND）切换为 L5（另一 GND/PWR 层），此时最关键的布线动作是？',
    options: [
      '在换层过孔旁紧邻放置 1~2 颗伴随地回流过孔（参考电源层配缝合电容），缩短高频信号回流环路面积',
      '把信号过孔周围 100mil 内的全部参考地平面挖空，避免过孔焊盘与地层之间的寄生电容把时钟信号直接旁路掉',
      '将 L6 层的信号走线宽度突然加粗 3 倍并在末端串接磁珠，用以抵消换层过孔引入的感抗与回流路径突变',
      '只要整板边缘已经打了一圈屏蔽地过孔，高频回流电流就能经由板边地孔无损耗返回，信号孔旁无需额外打孔',
    ],
    answerIndex: 0,
    explanation:
      '高频信号电流沿信号线下方最小电感路径在参考平面上形成回流；换层若缺少就近伴随地过孔，回流电流将被迫绕远寻找远处的地孔，导致环路电感骤增、阻抗突跳、串扰加剧与严重 EMI 辐射。',
  },
  {
    id: 'q17',
    stageId: 'stage-4',
    lessonId: 's4-2',
    tag: '差分信号实战',
    question: '在布设 PCIe / Ethernet 100Ω 高速差分对时，以下哪两项工程做法最有利于维持阻抗连续与抑制共模辐射？',
    options: [
      '把 P/N 两根线尽量分开拉远走不同内层以减小线间串扰，快到接收端芯片前再汇总到同一层绕大蛇形线补齐总长',
      '在产生偏差的拐点就地 Phase Tune 补偿相位，并在高速隔直电容焊盘下参考层适度挖空（Void）',
      '让差分对正下方故意跨过数字地与电源分割缝，利用槽缝阻断低频噪声，同时把 P 线和 N 线设为不同线宽',
      '将两颗隔直电容沿走线方向一前一后错开 20mm 摆放以便打过孔，并在发送端与接收端各增加一组 90° 直角折弯',
    ],
    answerIndex: 1,
    explanation:
      '差分对相位补偿必须“在哪里产生误差就在哪里就地补偿”，防止长距离错相产生共模噪声；而隔直电容焊盘远宽于细差分线，会产生对地寄生电容拉低局部阻抗，适当挖空相邻参考层可有效维持阻抗连续。',
  },
  {
    id: 'q18',
    stageId: 'stage-4',
    lessonId: 's4-3',
    tag: 'Buck 热环路',
    question: '在同步 Buck 降压电路（如 TPS54202 或 24V→5V 工业电源）的 PCB 布局中，需要不惜一切代价把环路面积压到最小的“高频开关热环路（Hot Loop）”是指？',
    options: [
      '输入陶瓷电容 CIN → 上管 → 下管同步整流管 → 返回 CIN 地端的脉冲电流回路',
      '从 Buck 输出滤波电容出发，经过外部长电缆到达远处负载电阻再返回电源地端子的直流供电主回路',
      '由使能引脚 EN 的上拉电阻、分压电阻、软启动电容以及面板拨码开关共同组成的低频控制回路',
      '由电源好标志 PGOOD 开漏引脚、上拉电阻与面板状态指示 LED 构成的直流上拉检测回路',
    ],
    answerIndex: 0,
    explanation:
      '同步 Buck 输入侧电流是高频陡峭梯形脉冲（极大 di/dt），CIN 与上下管构成的输入热环路面积越大，寄生电感产生的电压尖峰和 EMI 辐射就越剧烈；因此输入陶瓷电容必须紧贴 VIN 与 PGND 引脚摆放。',
  },
  {
    id: 'q19',
    stageId: 'stage-4',
    lessonId: 's4-3',
    tag: 'Kelvin 采样',
    question: '对于给 Artix-7 FPGA 提供 1.0V / 8A 核心电流的 LTM4657 模块电源，其远端差分采样线 VOSNS+ / VOSNS-（Kelvin Sense）应当如何走线？',
    options: [
      '就近直接短接在 LTM4657 模块自己的输出大焊盘与 SGND 焊盘上，走线越短越能精确补偿远端 8A 铜皮压降',
      '沿着主电源铜皮正下方紧贴 SW 开关节点与功率电感穿过去，这样采样线最短且能同步感知电感纹波相位',
      '作为紧耦合细差分线，远离 SW 节点与功率电感，走屏蔽内层直达 FPGA 负载端去耦电容焊盘采样',
      '使用 60mil 宽的大电流铜皮铺满整层并与 1.0V 主电源平面多点并联短接，防止采样线因载流不足而发热',
    ],
    answerIndex: 2,
    explanation:
      '大电流铜皮上即使只有 10mΩ 寄生电阻，在 8A 下也会产生 80mV 压降（足以让 1.0V FPGA 内核欠压重启）。Kelvin 远端采样直接感知负载端真实电压，由模块闭环自动补偿路径压降，且必须避开高频噪声源屏蔽走线。',
  },
  {
    id: 'q20',
    stageId: 'stage-4',
    lessonId: 's4-4',
    tag: 'ESD 与防护',
    question: '为 USB-C 接口摆放 USBLC6-2SC6 或为 RS485 总线摆放三级浪涌防护器件时，最关键的布局流向铁律是？',
    options: [
      '先让信号线直连至主控芯片引脚以缩短高频走线，再从芯片引脚拉一条长分支线（Stub）到板角处的 TVS 管',
      '遵循“连接器 → 粗保护/TVS → 被保护芯片”直通流向，且 TVS 接地以最短宽路径多孔接泄放地',
      '把 TVS 放到远离接口的板卡背面并绕过连接器外壳地，避免静电脉冲在接口处集中能量而击穿 TVS 器件本身',
      '在 TVS 接地引脚串联一颗 100Ω/0805 电阻限制峰值泄放电流，以保护 TVS 结区在多次 ESD 冲击下不易损坏',
    ],
    answerIndex: 1,
    explanation:
      '静电与浪涌脉冲上升沿仅纳秒级，任何串联引线电感都会产生极高残压；必须确保干扰先经过防护器件就地泄放再进入后级 IC，且 TVS 接地路径极短低感，绝不能先经 IC 再支路接 TVS。',
  },

  // =========================================================================
  // STAGE 5: PSpice 仿真基础、DFM 检查与生产出图 (5 题)
  // =========================================================================
  {
    id: 'q21',
    stageId: 'stage-5',
    lessonId: 's5-1',
    tag: 'PSpice 铁律',
    question: '新手在 OrCAD Capture 中搭好仿真电路点击 Run PSpice 却立刻报 “Node is floating” 导致无法收敛运行，最常见的原因是？',
    options: [
      '普通 GND 符号未替换为 PSpice 专用 0 节点地符号（0/CAPSYM），电路缺少直流参考零电位',
      '原理图里的部分电阻和电容没有填写 PCB Footprint 属性，PSpice 无法建立对应的寄生参数矩阵',
      '瞬态仿真配置文件中的最大步长（Maximum Step Size）设得过于精细，超出了求解器节点缓存上限',
      '本机只安装了 OrCAD Capture 而没有同时启动 Allegro PCB Editor 后台服务，无法计算节点电位',
    ],
    answerIndex: 0,
    explanation:
      'PSpice 求解节点电压方程要求整个电路（含隔离变压器副边）必须有明确的直流参考节点 “0”（必须放置名为 0 的接地符号），普通名为 GND 或 DGND 的符号不会被 PSpice 识别为零电位参考节点。',
  },
  {
    id: 'q22',
    stageId: 'stage-5',
    lessonId: 's5-2',
    tag: '投板终检',
    question: 'Allegro 投板前打开 Display → Status 终检看板，以下哪一项组合才满足工业级投板“四零铁律”？',
    options: [
      'Unplaced=0、Unrouted=0、DRC=0、Out of date shapes=0（已平滑铜皮并清死铜）',
      '只要 Unrouted=0 且所有电源网络连通即可，少量 DRC 违规和过期动态铜皮在 PCB 厂 CAM 处理时会自动修复',
      '只要在 3D 视图中目视器件无明显碰撞且丝印清晰即可，Status 面板的铜皮状态和 DRC 计数仅作内部参考',
      '在 CM Analysis Modes 中将所有 DRC 检查开关临时设为 Off，确认 Status 显示 DRC=0 后即可立刻输出光绘',
    ],
    answerIndex: 0,
    explanation:
      '任何未放置器件、未布通飞线、真实 DRC 违规或过期动态铜皮（可能隐藏铜皮短路）都是投板重大隐患；投板前必须执行 Update to Smooth 并核实四项全部真实归零。',
  },
  {
    id: 'q23',
    stageId: 'stage-5',
    lessonId: 's5-3',
    tag: '光绘与钻孔',
    question: '输出 Gerber RS-274X 光绘（Artwork）与数控钻孔（NC Drill）后，用 CAM 工具核图发现钻孔全部缩小或跑飞到板框外，最典型的设置失误是？',
    options: [
      'Artwork 与 NC Drill 的单位或小数位格式不一致（如英制 2:5 混配公制或 2:4）',
      '丝印层（Silkscreen）的文字字号和线宽超出了板厂制程上限，导致 CAM 自动缩放了整张钻孔坐标图',
      '在导出 Gerber 前忘记同步勾选 3D STEP 结构模型，使钻孔文件缺少板厚和机械原点参考基准',
      '叠层设置里将外层铜厚改成了 1oz 而不是 2oz，导致 Excellon 钻孔文件的整数位偏移了一位',
    ],
    answerIndex: 0,
    explanation:
      'Gerber 与 NC Drill 属于不同模块导出，二者的单位（Inch/mm）、整数/小数位数格式（推荐统一英制 2:5 或公制 3:4）以及零抑制方式（Leading/Trailing）必须严格一致，并在 CAM 软件中叠加核对重合度。',
  },
  {
    id: 'q24',
    stageId: 'stage-5',
    lessonId: 's5-4',
    tag: '拼板与 SMT',
    question: '针对外形带不规则弧角或有贴片元件紧靠板边（< 2mm）的工业子卡做 SMT 拼板时，哪种分板方式与工艺配置最稳妥？',
    options: [
      '直接沿弧角外切线做贯通整板的 V-Cut 直线切割，并让贴片机以板边电容焊盘作为光学定位基准',
      '邮票孔（Stamp Holes）+ 铣槽桥连 + 5mm 工艺边 + 对角非对称光学 Mark 点',
      '省略工艺边与 Mark 点以最大限度节省板材利用率，贴片阶段由操作员按板框四个圆角手工对齐原点',
      '在拼板工艺边放置 Mark 点后用阻焊绿油完全覆盖裸铜圆盘以防氧化，并在弧边边缘贴紧摆放 0402 电容',
    ],
    answerIndex: 1,
    explanation:
      'V-Cut 只能走贯通整板的直线且分板应力大、会切伤突出元件；不规则异形板或边缘有敏感陶瓷电容的板卡应选用邮票孔配工艺边，并放置裸铜无绿油、周围净空的对角非对称 Mark 点防板子放反。',
  },
  {
    id: 'q25',
    stageId: 'stage-5',
    lessonId: 's5-4',
    tag: '表面处理工艺',
    question: '设计包含 1.0mm BGA（XC7A35T）、0.4mm 密脚 QFN 与大尺寸 BGA 电源模块（LTM4657）的 6 层工业板卡时，最推荐选用的表面处理工艺是？',
    options: [
      '有铅喷锡（HASL），通过较厚且带弧度的焊锡层增大 BGA 焊球高度，从而降低密脚 QFN 连锡风险',
      '沉金（ENIG，化学镍金），焊盘表面平整、共面性极佳且抗氧化储存寿命长，适合 BGA/QFN',
      '不做任何表面处理以保留裸铜最低接触电阻，板卡抽真空存放半年后再直接上线进行无铅回流贴片',
      '在裸铜焊盘表面仅涂覆一层普通松香助焊剂代替金属镀层，既能降低制板成本又能兼容多次高温返修',
    ],
    answerIndex: 1,
    explanation:
      '喷锡工艺（HASL）在细间距 QFN/BGA 焊盘上易形成厚度不均的圆弧凸起，极易引起贴片偏移和 BGA 枕头效应（HoP）虚焊；沉金（ENIG）平面度极高，是中高端 BGA 工业板卡的常用工艺。',
  },

  // =========================================================================
  // STAGE 6: 硬件上电 Debug 与工业板卡排障实战 (5 题)
  // =========================================================================
  {
    id: 'q26',
    stageId: 'stage-6',
    lessonId: 's6-1',
    tag: '首板上电',
    question: '第一批控制板完成贴装，供电范围、上电时序和限流要求已有设计记录。哪套首板检查流程更适合尽早发现装配与供电异常？',
    options: [
      '检查外观 → 直接限流上电 → 观察电源指示灯 → 只有指示灯异常才断电测轨间阻值',
      '检查外观 → 断电放电后对照各轨阻值 → 排除异常后限流上电 → 验证各轨电压与时序',
      '检查外观 → 对照各轨阻值 → 接入下载器和所有外设 → 以程序能否运行代替上电时序检查',
      '检查外观 → 对照输入端阻值 → 全板额定负载上电 → 仅在电流超出预计时排查下游电源',
    ],
    answerIndex: 1,
    explanation:
      '先查极性、错件和连锡。断开外部电源及可能反灌的接口并确认放电，记录表笔本底，用相同档位、极性和等待时间对照良板。异常未查明前暂停上电。通过检查后按设计限流并分级核对电压、电流与启动时序。',
  },
  {
    id: 'q27',
    stageId: 'stage-6',
    lessonId: 's6-2',
    tag: '示波器测纹波',
    question: '验收单指定在 LTM4657 的输出电容两端，用 AC 耦合、20 MHz 带宽限制记录纹波峰峰值。已确认示波器地可接该电容负端。以下哪组读数适合填入验收单？',
    options: [
      '探头接输出电容正端，长地线夹到板边地孔，开启 20 MHz 带宽限制并记录峰峰值',
      '探头与短接地弹簧分别接输出电容两端，开启 20 MHz 带宽限制并记录峰峰值',
      '探头与短接地弹簧分别接输出电容两端，开启全带宽并把开关尖峰计入峰峰值',
      '探头与短接地弹簧分别接负载端去耦电容两端，开启 20 MHz 带宽限制并记录峰峰值',
    ],
    answerIndex: 1,
    explanation:
      '使用指定电容的正负端可以固定测量位置，短地弹簧可减小拾取开关噪声的环路。20 MHz 是本题验收条件。若要排查更高频的开关尖峰，应另存宽带波形并记录带宽和探头接法，避免混用两种读数。',
  },
  {
    id: 'q28',
    stageId: 'stage-6',
    lessonId: 's6-2',
    tag: '在板测量误区',
    question: '在板断电状态下，用万用表二极管档测量一颗直连至芯片 IO 口的发光二极管（LED）或外设节点时，表笔反接（或测某信号对电源/地）竟出现稳定的约 0.64V 压降，最常见的真实原因是？',
    options: [
      '发光二极管内部 PN 结在焊接高温后发生不可逆改性，已经演变成一颗正向压降为 0.64V 的高精度稳压管',
      '数字万用表内部电池电量即将耗尽，当测试电流低于阈值时表头会在二极管档固定显示 0.64V 作为校准提示',
      '测试电流经外围流过 IC 引脚内部 ESD 保护钳位二极管，形成约 0.6V 的在板旁路压降',
      'PCB 的 FR4 环氧玻纤基材在清洗后彻底吸潮碳化导电，在所有信号引脚与地平面之间形成了均匀硅结压降',
    ],
    answerIndex: 2,
    explanation:
      '绝大多数 CMOS 芯片 IO 引脚内部都集成指向 VDD 和 GND 的硅材质 ESD 钳位二极管（正向压降约 0.55V~0.70V）。在板测量时极易测到这条并联旁路而非目标元件本身，排障必须对照原理图识别旁路或在必要时挑起串联电阻隔离测量。',
  },
  {
    id: 'q29',
    stageId: 'stage-6',
    lessonId: 's6-3',
    tag: 'TB_PG 联锁链',
    question: 'TB_PG 由电阻上拉到 3.3 V，9 路光继电器并联在 TB_PG 与地之间。其余 8 路均断开。对照常开型 TLP3215 与常闭型 TLP4176G，假设按各自引脚正确接线，输入 LED 均未驱动。两种情况下 TB_PG 分别是什么电平？',
    options: [
      '两者都为高电平，两个光继电器的输入 LED 都未点亮',
      'TLP3215 时为高电平，TLP4176G 时为低电平',
      'TLP3215 时为低电平，TLP4176G 时为高电平',
      '两者都为低电平，未驱动时两个输出均保持导通',
    ],
    answerIndex: 1,
    explanation:
      '无输入电流时，TLP3215（1-Form-A）输出断开，TB_PG 被上拉至约 3.3 V。TLP4176G（1-Form-B）输出导通，TB_PG 接近 0 V。输入驱动满足手册要求后，两者的通断状态分别反转。排查时先核对料号、引脚和输入电流，再与预期输出比较。',
  },
  {
    id: 'q30',
    stageId: 'stage-6',
    lessonId: 's6-4',
    tag: 'CF3_LED 故障记录',
    question: 'SI-V300 的指示灯支路依次为 3.3 V 电源、330 Ω 限流电阻、CF3_LED 和低边驱动。已确认电阻完好。应常亮时灯不亮，电阻两端对地均为 3.30 V，LED 阴极焊盘对地为 0.00 V。哪份排障记录最符合现有证据？',
    options: [
      '阴极低电平说明驱动器已正常响应，FPGA 配置成功。只需核对 LED 的封装极性和装配方向。',
      'LED 两端有 3.30 V，按 3.30 V ÷ 330 Ω 可知支路电流约 10 mA，优先排查 LED 亮度等级。',
      '支路电流接近零，先查 LED 极性、焊点和开路，再分别核对低边驱动路径与 FPGA 配置状态。',
      '电阻两端读数相同，说明 LED 已开路。更换 LED 后若仍不亮，再把故障归为 FPGA 配置失败。',
    ],
    answerIndex: 2,
    explanation:
      '电流应由电阻两端的压差计算。I = (3.30 V − 3.30 V) / 330 Ω，在当前分辨率下接近零。反贴、开路、虚焊均有可能。断电放电后核对 A/K 与焊盘号，检查焊点和支路通断。阴极低电平也可能来自对地短路，另查驱动输入和输出，并结合 DONE、INIT_B 与启动时序核实 FPGA 配置。',
  },

  // =========================================================================
  // 项目联动实操题：每个实战项目 3 类（找错图 / 预测测点 / 根据读数排故）共 12 题
  // =========================================================================
  {
    id: 'q-l0-fault',
    stageId: 'stage-0',
    lessonId: 's0-6',
    tag: 'Level 0 · 找错图',
    projectId: 'proj-l0',
    practiceKind: 'fault-spot',
    question: '【Level 0 原理图找错】审查 18 位号热身板网表时，发现 U1（AMS1117-3.3，SOT-223）连线如下：Pin1→GND，Pin2→3V3，Pin3→5V_IN，Pin4（顶部散热片 Tab）→GND。哪一项判断正确？',
    options: [
      'Pin4 散热片误接 GND 会直接把 3V3 输出短接到地，必须改接到 3V3 与 Pin2 同网',
      'SOT-223 封装的顶部 Tab 内部固定连接 Pin1（GND），此接法完全正确且能显著改善散热',
      'Pin3（VIN）与 Pin2（VOUT）接反才是主要错误，Tab 既可接 GND 也可悬空，不影响输出',
      '仅会导致 3V3 纹波增大到约 100mV，只要在 C3 旁再并联一颗 0.1µF 电容即可正常使用',
    ],
    answerIndex: 0,
    explanation:
      'AMS1117-3.3（SOT-223）的顶部大焊盘 Tab 与 Pin2（VOUT）在芯片内部直接相连，不是 GND。误接 GND 会导致 3V3 对地硬短路，上电瞬间触发限流或烧毁前级。',
  },
  {
    id: 'q-l0-probe',
    stageId: 'stage-0',
    lessonId: 's0-2',
    tag: 'Level 0 · 预测测点',
    projectId: 'proj-l0',
    practiceKind: 'probe-predict',
    question: '【Level 0 测点预测】热身板焊接完好、J1.1 接入 5.0V、黑表笔接 J2.3（GND）。在“松开 SW1”与“按住 SW1”两种稳态下，KEY_SIG（SW1 与 R1/R2/C5 公共点）对地电压应分别为？',
    options: [
      '松开时因悬空稳定在 5.0V 左右，按住时被 3V3 拉低到约 1.65V 并由 R2 分流保持',
      '松开时约 3.3V（由 LED2 经 Q1 倒灌维持），按住时被 R2 拉低到 0V 使 LED2 点亮',
      '松开时约 0V（由下拉电阻 R2 稳定拉低到 GND），按住时约 3.3V（经 SW1 接通 3V3）',
      '松开时约 2.5V（由 R1 与 R2 构成 1:1 分压），按住时约 4.6V（等于 5V 减去 D1 压降）',
    ],
    answerIndex: 2,
    explanation:
      'SW1 接在 3V3 与 KEY_SIG 之间，R2（10kΩ）下拉到 GND。松开 SW1 时 R2 将 KEY_SIG 稳定拉低至 0V；按住 SW1 时 KEY_SIG 直接连到 3V3，稳态电压约 3.3V。',
  },
  {
    id: 'q-l0-read',
    stageId: 'stage-0',
    lessonId: 's0-2',
    tag: 'Level 0 · 读数排故',
    projectId: 'proj-l0',
    practiceKind: 'reading-debug',
    question: '【Level 0 读数排故】按住 SW1 时 LED1 亮、LED2 不亮。相对 J2.3，J2.2 和 KEY_SIG 均为 3.30 V，Q1.G 为 0.00 V。断电、确认放电后松开 SW1，用电阻档等读数稳定。怎样区分 R1 开路与栅源短路？',
    options: [
      '测 KEY_SIG 对地，若约 10 kΩ 就能确认 R1 完好，再测 LED2 判断 Q1 是否正常',
      '测 R1 两焊盘，OL 提示开路。若 R1 约 100 Ω 且 Q1.G 对地近 0 Ω，查栅源短路',
      '测 R1 两焊盘，若约 100 Ω 就可排除栅源短路。再测 3V3 对地判断 R1 是否开路',
      '测 Q1.G 对地，若约 10.1 kΩ 就能确认 R1 开路，若为 OL 则优先查栅源短路',
    ],
    answerIndex: 1,
    explanation:
      '测电阻前须断电、确认放电、松开 SW1，等读数稳定。仅在 SW1 断开、其余并联通路可忽略时，正常板 Q1.G 到地约为 R1 + R2 = 100 Ω + 10 kΩ = 10.1 kΩ。R1 焊盘间读 OL，先查电阻和焊点。若 R1 正常而 Q1.G 对地接近表笔短接读数，查栅源短路或连锡。',
  },
  {
    id: 'q-l1-fault',
    stageId: 'stage-1',
    lessonId: 's1-3',
    tag: 'Level 1 · 找错图',
    projectId: 'proj-l1',
    practiceKind: 'fault-spot',
    question: '【Level 1 原理图找错】单路 CP2102N 隔离串口板要求 USB 侧与目标板侧电气隔离。网表中两个地名分别是 GND_USB 和 GND_ISO，BOM 却列出一颗默认装配的 0 Ω 电阻跨接两地。该如何处理？',
    options: [
      '移除跨接电阻并复核焊盘间距、两侧地网和其他跨域路径，再判断是否满足隔离要求',
      '保留跨接电阻。只要原理图地网名称不同，导出 PCB 网表后两侧仍能保持电气隔离',
      '把跨接电阻换成磁珠，保留两地直流共地，使副边信号有回路，同时恢复电气隔离',
      '把跨接电阻改为单点连接的 Net Tie，保持两个网络名称并用短铜线提供直流回流',
    ],
    answerIndex: 0,
    explanation:
      '0 Ω 电阻、磁珠或直接相连的铜皮都会形成直流通路，绕过隔离器。核对两域引脚和跨域器件，检查 PCB 铜皮、焊盘和隔离间距。断电放电后测两地通断可帮助发现误接，单凭网名不同或万用表读 OL 不能证明符合绝缘要求。',
  },
  {
    id: 'q-l1-probe',
    stageId: 'stage-0',
    lessonId: 's0-5',
    tag: 'Level 1 · 预测测点',
    projectId: 'proj-l1',
    practiceKind: 'probe-predict',
    question: '【Level 1 测点预测】单路 CP2102N 隔离串口板断电放电后，已将 JP1 中脚 VCC_IO 接到 3V3_ISO。上电后，3V3_ISO、5V_ISO 相对 GND_ISO 分别为 3.31 V、5.06 V。红表笔接 ADuM1201 副边电源脚 VDD2，黑表笔接哪里？正常读数约多少？',
    options: [
      '黑表笔接 GND_USB，预期 3.31 V，随 VCC_IO 跳线选择的电源变化',
      '黑表笔接 GND_ISO，预期 5.06 V，随隔离电源模块的输出变化',
      '黑表笔接 GND_ISO，预期 3.31 V，随 VCC_IO 跳线选择的电源变化',
      '黑表笔接 GND_USB，预期 5.06 V，随 USB 连接器的 VBUS 电压变化',
    ],
    answerIndex: 2,
    explanation:
      'VDD2 接 VCC_IO，应以副边 GND_ISO 为参考。本题选 3V3_ISO，预期约 3.31 V。只有选 5V_ISO 时才预期约 5.06 V。若读到 5.06 V，先核实测点和跳线方向，再断电放电，查跳线公共端至 VDD2 的连接、焊桥和网络名。',
  },
  {
    id: 'q-l1-read',
    stageId: 'stage-4',
    lessonId: 's4-3',
    tag: 'Level 1 · 读数排故',
    projectId: 'proj-l1',
    practiceKind: 'reading-debug',
    question: '【Level 1 读数排故·选做】另用 TPS54202 同步 Buck 做 3.3 V 供电练习，典型反馈基准 V_FB = 0.596 V。实测输出 2.48 V，上臂 R_TOP 为 31.6 kΩ，下臂 R_BOT 为 10 kΩ。若只改一颗电阻，哪项能使标称输出最接近 3.3 V？',
    options: [
      '保持下臂 10 kΩ，将上臂改为 55.6 kΩ',
      '保持下臂 10 kΩ，将上臂改为 45.3 kΩ',
      '保持上臂 31.6 kΩ，将下臂改为 13.3 kΩ',
      '保持下臂 10 kΩ，将上臂改为 42.2 kΩ',
    ],
    answerIndex: 1,
    explanation:
      'V_OUT = V_FB × (1 + R_TOP / R_BOT)。原分压得到 0.596 × 4.16 ≈ 2.479 V，与读数一致。保持下臂 10 kΩ，上臂应为 10 kΩ × (3.3 / 0.596 − 1) ≈ 45.37 kΩ。选 E96 的 45.3 kΩ，标称输出约 3.296 V。验收时还需考虑基准和电阻公差。',
  },
  {
    id: 'q-l2-fault',
    stageId: 'stage-4',
    lessonId: 's4-3',
    tag: 'Level 2 · 找错图',
    projectId: 'proj-l2',
    practiceKind: 'fault-spot',
    question: '【Level 2 原理图找错】STM32 教学板用受控的 24 V 直流电源，TPS54331 将其降至 5 V。网表中 100 nF 自举电容一端接 BOOT，另一端接 GND。应如何修正？',
    options: [
      '保留 BOOT 到 GND 的接法，靠近芯片布局以缩短对地去耦回路',
      '改接 BOOT 与 VIN，用 24 V 输入作为高边驱动的浮动参考',
      '改接 BOOT 与电感后的 5 V 输出，用稳压后的直流电位作参考',
      '改接 BOOT 与 PH，让驱动电源随高边开关管源极电位一起变化',
    ],
    answerIndex: 3,
    explanation:
      'TPS54331 手册第 8.2.2.8 节要求 0.1 µF 自举电容跨接 BOOT 和 PH。PH 是电感前的开关节点，常用网名为 SW。PH 转低时电容充电，PH 抬高时 BOOT 随之抬升。接地会破坏浮动供电，导致高边驱动异常。上电前先核对两端网络。',
  },
  {
    id: 'q-l2-probe',
    stageId: 'stage-0',
    lessonId: 's0-4',
    tag: 'Level 2 · 预测测点',
    projectId: 'proj-l2',
    practiceKind: 'probe-predict',
    question: '【Level 2 测点预测】STM32F407VGT6 已启用内部稳压器，处于正常运行状态。VDD 与 VDDA 均为 3.30 V，VCAP_1 和 VCAP_2 各接 2.2 µF 陶瓷电容到地。黑表笔接 VSS，红表笔接 VCAP_1，直流电压约多少？',
    options: [
      '约 1.2 V，对应内部数字内核的供电电压',
      '约 3.3 V，对应外部 VDD 引脚的输入电压',
      '约 0 V，电容充电完成后直流电流接近零',
      '约 2.5 V，对应内部 ADC 的参考电压',
    ],
    answerIndex: 0,
    explanation:
      '此条件下，VCAP_1 和 VCAP_2 用于内部稳压器的外接去耦，电位约 1.2 V。不可将它们接到 3.3 V。读数异常先核对稳压器模式、供电和两颗电容的装配。此读数只能辅助检查内核供电，还需另查复位、时钟和程序运行状态。',
  },
  {
    id: 'q-l2-read',
    stageId: 'stage-6',
    lessonId: 's6-2',
    tag: 'Level 2 · 读数排故',
    projectId: 'proj-l2',
    practiceKind: 'reading-debug',
    question: '【Level 2 读数排故】两块 ADM2483 板卡用 1 m 线通信正常，换成 300 m、特征阻抗 120 Ω 的双绞线后频繁报 CRC 错。两端均采用可选的并联电阻终端。确认线缆导通，断电放电后保持总线连接，测得两端 A 与 B 间均为数千欧。优先查什么？',
    options: [
      '核对是否只有远端接入 120 Ω，本端未接终端时，两端都应测到数千欧',
      '核对两端 120 Ω 终端的跳线与焊点，读数提示两端终端都可能未接入',
      '核对是否两个 120 Ω 终端都已接入，300 m 电缆会让两端的直流读数升至数千欧',
      '核对收发器是否工作在接收模式，驱动器高阻时，所有并联终端都会退出电路',
    ],
    answerIndex: 1,
    explanation:
      '直接接通的本地 120 Ω 终端会限制 A、B 间的直流读数，数千欧提示该端终端未接入。逐端核对跳线和焊点。忽略线阻及其他支路时，两端 120 Ω 并联约为 60 Ω。长线还要计入往返线阻，不能机械地按 60 Ω 判废。修正后复测误码和差分波形。',
  },
  {
    id: 'q-l3-fault',
    stageId: 'stage-4',
    lessonId: 's4-2',
    tag: 'Level 3 · 找错图',
    projectId: 'proj-l3',
    practiceKind: 'fault-spot',
    question: '【Level 3 布局找错】本设计要求从 CDCDB800 到 FPGA 的 100 MHz 参考时钟采用成对交流耦合。核对 BOM 发现 CLK_P 串联 0.1 µF 电容，CLK_N 同一位置装了 0 Ω 电阻。哪项修改满足要求？',
    options: [
      '保留两种器件，把 CLK_N 多绕一段线补偿相位，确保从发送端到接收端走线等长',
      '把 CLK_P 也改为同封装 0 Ω 电阻，确保两条路径的直流电阻和焊盘尺寸相同',
      '把 CLK_P 的电容移到接收端，CLK_N 保持原状，用接收端终端电阻恢复直流偏置',
      '把 CLK_N 改为同规格的 0.1 µF 电容，两颗电容并排对称布置，再核对端到端路径',
    ],
    answerIndex: 3,
    explanation:
      '本题明确要求交流耦合。单边装 0 Ω 电阻会让两线直流通路不同，单靠等长无法恢复耦合对称性。核对两线的电容、封装、焊盘和参考层，再按收发器件手册确认偏置、终端与耦合要求。',
  },
  {
    id: 'q-l3-probe',
    stageId: 'stage-6',
    lessonId: 's6-1',
    tag: 'Level 3 · 预测测点',
    projectId: 'proj-l3',
    practiceKind: 'probe-predict',
    question: '【Level 3 测点预测】Artix-7 主控板首次上电前，断电并确认放电。用两线电阻档测 LTM4657 输出的 1.0 V 核心轨对地为 0.30 Ω，短接表笔为 0.22 Ω。没有同版本良板数据。现在能得出什么结论？',
    options: [
      '扣除本底估算约 0.08 Ω，先标记待定位，按同档位、极性和等待时间与同版良板比对',
      '扣除本底估算约 0.08 Ω，低于 1 Ω，足以断定 FPGA 内核内部短路',
      '0.30 Ω 高于表笔短接值，足以排除焊盘连锡或其他电源支路对地短路',
      '按 1.0 V 除以 0.08 Ω 得 12.5 A，说明 FPGA 正常运行时电流超过模块额定值',
    ],
    answerIndex: 0,
    explanation:
      '0.30 Ω − 0.22 Ω ≈ 0.08 Ω，接触电阻与仪表误差仍可能影响结果。断电测得的在板阻值也不能直接推算运行电流。先核对接触和同版良板基线，必要时用四线法复测并按电源树排查。异常未查明前暂停上电。',
  },
  {
    id: 'q-l3-read',
    stageId: 'stage-6',
    lessonId: 's6-3',
    tag: 'Level 3 · 读数排故',
    projectId: 'proj-l3',
    practiceKind: 'reading-debug',
    question: '【Level 3 读数排故】仿真中 TB_PG 由电阻上拉至 3.3 V，9 路输出并联拉低。当前读数为 0.00 V。保持各路输入不变，每次只断开一个支路并在下一次试验前恢复。只有断开第 4 路时 TB_PG 回到 3.30 V。下一步怎样查？',
    options: [
      '先查其余 8 路输出是否同时开路，正常并联时应由这 8 路共同把第 4 路的低电平抵消',
      '先查公共上拉电阻是否开路，只有电阻开路才能解释断开第 4 路后总线回到 3.30 V',
      '先核对第 4 路的常开或常闭型号、输入电流与输出通断，再检查该支路有无连锡',
      '先按第 4 路输出击穿处理，断开这一路能恢复高电平，已经排除该路输入驱动异常',
    ],
    answerIndex: 2,
    explanation:
      '其余条件不变时，断开第 4 路才恢复高电平，说明应先查这一路的拉低路径。对照输入和输出状态，区分正常响应、选型错误、驱动异常与输出短路。题中断开操作仅用于仿真。实板不得旁路联锁启动业务电源。',
  },
  ...ATE_DIGITAL_QUIZ,
];
