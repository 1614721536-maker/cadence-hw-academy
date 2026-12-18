import type { QuizQuestion } from '../types';

export const QUIZ_QUESTIONS: QuizQuestion[] = [
  // =========================================================================
  // STAGE 0: 硬件电路原理基石与 Datasheet 抄图 (6 题)
  // =========================================================================
  {
    id: 'q0-1',
    stageId: 'stage-0',
    lessonId: 's0-1',
    tag: '电源去耦',
    question: '在数字芯片（MCU/FPGA）电源引脚旁通常并联“10µF 大电容 + 0.1µF 小电容”，以下关于其作用与摆放的说法哪一项最准确？',
    options: [
      '两颗电容并联是为了把总容值精确凑成 10.1µF，只要放在同一电源网络上，距离芯片引脚几厘米以内效果几乎完全一致',
      '10µF 因为容值大、阻抗在全频段都更低，所以负责高频瞬态滤波；0.1µF 仅负责弥补 10µF 的直流偏压容值衰减',
      '只要板卡总电源入口已放置 470µF 低 ESR 铝电解电容，整板电源阻抗就足够低，每个数字芯片引脚旁都可省掉 0.1µF',
      '10µF 负责低频储能稳压，0.1µF 寄生电感低、应对纳秒级高频瞬态电流，须紧贴芯片 VDD/GND 两引脚',
    ],
    answerIndex: 3,
    explanation:
      '芯片高频翻转时会瞬时拉电流，长走线存在寄生电感无法及时提供瞬态电流。0.1µF 小陶瓷电容 ESL 极低、高频响应快，必须紧贴芯片电源/地引脚；10µF 大电容负责低频段稳压。',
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
    question: '某 STM32F4 核心板焊接完毕后，接上 ST-Link 下载器完全无法识别芯片，以下哪项原理图失误最可能直接导致该现象？',
    options: [
      '有两颗未使用的普通 GPIO 引脚未在原理图上外接 10kΩ 上拉电阻，导致芯片上电时内部 I/O 保护锁死 SWD 调试接口',
      '心跳指示 LED 的串联限流电阻错选了 1kΩ 而不是 470Ω，导致上电电流偏低触发内部欠压复位（BOR）持续重启',
      '板载 UART1 调试排针尚未焊接且 TX/RX 引脚悬空，芯片检测到串口未就绪后自动禁用了 SWDIO 与 SWCLK 功能',
      '内部核压脚 VCAP 误连 3.3V，或漏接 VDDA 模拟电源，或将 BOOT0 引脚悬空导致启动异常',
    ],
    answerIndex: 3,
    explanation:
      'VCAP 脚只能接 2.2µF 电容到 GND，误接 3.3V 会直接烧毁 1.2V 内核；VDDA 同时为芯片内部复位与时钟监控供电，漏接会导致芯片一直起不来；BOOT0 需 10kΩ 下拉以确保正常启动。',
  },
  {
    id: 'q0-5',
    stageId: 'stage-0',
    lessonId: 's0-5',
    tag: '常用通信接口',
    question: '在板级原理图中设计 I2C（连接温湿度传感器）与 USB-C（5V 取电）接口时，以下哪项做法完全正确？',
    options: [
      'I2C 总线靠主控内部推挽驱动无需外部上拉；USB-C 的 CC1 和 CC2 短接后共用一颗 5.1kΩ 下拉电阻即可节省一颗料',
      'I2C 的 SCL 和 SDA 须像 UART 一样交叉连接；USB-C 仅取 5V 时无需接 CC 电阻，只需把 VBUS 与 GND 接入稳压器',
      'I2C 的 SCL/SDA 同名直连并在整条总线配一对 2.2kΩ~4.7kΩ 上拉；USB-C 的 CC1 与 CC2 各自独立接 5.1kΩ 下拉至 GND',
      'I2C 挂载 5 个传感器时应在每个芯片旁各焊一对 1kΩ 上拉电阻，并把 USB-C 的 CC1 接 5V 上拉、CC2 接 5.1kΩ 下拉',
    ],
    answerIndex: 2,
    explanation:
      'I2C 为开漏总线，同名直连且整条总线只需一对合适阻值的上拉电阻；USB-C 必须让 CC1 与 CC2 各自独立接 5.1kΩ 下拉电阻，否则插入带 E-Marker 的 C-to-C 线时不会输出 5V。',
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
    question: '制作 QFN 或大电流电源模块（如 LTM4657）底部大面积散热焊盘（EPAD）时，钢网层（Paste Mask）通常如何处理？',
    options: [
      '将钢网开窗面积比底层铜焊盘外扩 15%~20%，保证回流焊时锡膏充分熔融铺满底部，从而把结到板热阻降到最低',
      '完全取消 EPAD 区域的 Paste Mask 钢网开窗，贴片回流后再通过底层散热过孔逐个手工点焊补锡以防空洞',
      '将 Paste Mask 分割为田字格/网格式小开窗，使回流焊实际锡膏覆盖率控制在约 50%~75%',
      '在 Solder Mask 阻焊层保留整片绿油覆盖 EPAD 铜皮，再在绿油表面按 100% 面积开钢网以防止锡珠滚到外圈引脚',
    ],
    answerIndex: 2,
    explanation:
      '大面积散热焊盘若 100% 整片开钢网，回流焊时过量焊锡熔融会产生巨大浮力导致芯片浮高、倾斜或周边密脚连锡，并产生大量空洞；采用网格分格开窗控制 50%~75% 覆盖率是工业 SMT 标准工艺。',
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
    question: '在经典 4 层板（TOP-GND-PWR-BOT）叠层设计中，所谓 “20H 原则” 指的是什么工程措施？',
    options: [
      '所有高速信号走线宽度必须大于其到相邻参考平面介质厚度 H 的 20 倍，以降低趋肤效应引起的插入损耗',
      '电源平面边缘相对相邻地平面内缩约 20H（常取 20~40mil），抑制板边辐射',
      '板卡四周金属化定位孔的焊盘外径与过孔间距必须至少为整板厚度 H 的 20 倍，防止结构件刮伤内层铜皮',
      '晶振及所有时钟源芯片的外壳距离板边和电源分割缝必须大于 20H，且周围 20mm 内禁止铺设任何地平面',
    ],
    answerIndex: 1,
    explanation:
      '高速电源平面与地平面之间构成平板谐振腔，易从板边向外辐射边缘电磁场；将电源平面边缘相对完整地平面向内缩进（约 20H，常规 4 层板内缩 20~40mil），可显著衰减边缘辐射干扰。',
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
    tag: '首板上电铁律',
    question: '刚从 SMT 工厂拿回第一批全新焊接好的工业主控板，执行首次上电调试的正确“四步救命顺序”是？',
    options: [
      '直接接入额定大功率 24V 工业开关电源满载通电，利用热成像仪快速找出最先发热冒烟的连锡器件并更换',
      '先高倍镜检外观 → 断电测各电源轨对地阻抗 → 直流源限流上电 → 逐级验证电压与时序',
      '先连接 JTAG 烧录器给 FPGA 与 MCU 刷入满载自检程序，通过串口日志反推哪几路电源轨尚未正常建立',
      '先用导线短接所有保险丝以防误熔断，再缓慢从 0V 调高电源电压同时观察板上电源指示灯是否依次点亮',
    ],
    answerIndex: 1,
    explanation:
      '首板最怕“带伤满流硬冲”导致一片连锡或歪针烧毁整板核心芯片。先镜检排显性机械/焊接缺陷，再测对地阻抗防硬短路，随后用限流直流源安全上电，可大幅降低烧板风险。',
  },
  {
    id: 'q27',
    stageId: 'stage-6',
    lessonId: 's6-2',
    tag: '示波器测纹波',
    question: '用示波器准确测量 LTM4657 输出 3.3V/1.0V 电源轨的真实高频纹波（Ripple）时，以下哪项操作最规范？',
    options: [
      '使用 15cm 长鳄鱼夹地线夹在板边金属定位孔，探头选 ×10 档、DC 耦合、开启全带宽以便捕获全部高频毛刺',
      '拆掉长鳄鱼夹地线，换用短接地弹簧针紧贴输出电容两端，设 AC 耦合与 20MHz 带宽限制',
      '去掉探头接地线改用手捏住金属针尖并调高垂直刻度至 5V/div，通过人体等效电容抑制共模干扰后读数',
      '把时基调到 500ms/div、开启均值滤波并选择 DC 耦合，用峰峰值减直流均值来估算百 kHz 级开关纹波',
    ],
    answerIndex: 1,
    explanation:
      '长接地鳄鱼夹与探头构成巨大环形天线，会把开关电源空间的磁场辐射直接耦合进示波器，测出高达数百 mV 的虚假毛刺；短接地弹簧 + AC 耦合 + 20MHz 带宽限制是测量真实电源纹波的行业标准动作。',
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
    question: '工业主控板（如 SI-V300）的 9 路并联线或（Wired-OR）光耦电源好联锁报警链（TB_PG）中，如果误将某一路本应使用常开型光继电器（TLP3215，1-Form-A）的位置焊成了常闭型（TLP4176G，1-Form-B），通电监测时会出现什么典型现象？',
    options: [
      '完全没有任何功能影响，两颗器件均属于 4 脚 PhotoMOS 光继电器，引脚定义和默认通断逻辑可以直接互换',
      '上电逻辑反转：无故障时该路即拉低或断开公共线，拖垮整条 9 路 TB_PG 联锁链并锁死业务电源域',
      '仅对应这一路 DC-DC 的输出电压会升高到标称值的两倍，其余 8 路因为各自独立而不会受到 TB_PG 状态影响',
      '会直接改变 FPGA 配置引脚的时钟倍频比，导致 JTAG 识别速度翻倍而所有电源域仍能正常启动',
    ],
    answerIndex: 1,
    explanation:
      'TLP4176G 是常闭型（1-Form-B，无输入光驱时输出导通），而 TLP3215 是常开型（1-Form-A，无输入光驱时输出关断）。在线或（Wired-OR）联锁总线中，只要 9 路里任意一颗极性焊反或拉低，就会把公共联锁总线拖入故障状态锁死整机。',
  },
  {
    id: 'q30',
    stageId: 'stage-6',
    lessonId: 's6-4',
    tag: 'SI-V300 真机破案',
    question: '在 SI-V300 板卡真实排障中，面板指示灯链路为“+3.3V → 限流电阻 R → CF3_LED 阳极 → CF3_LED 阴极 → 驱动芯片拉低至 GND”。实测 CF3_LED 阳极电压为 3.30V、阴极电压为 0.00V，但 LED 死活不亮，由欧姆定律与电路第一性原理可直接断定根因是？',
    options: [
      '后端驱动芯片（如 ULN2803）内部达林顿管击穿开路，导致无法把 CF3_LED 的阴极有效拉低到接近地电位',
      '上游 +3.3V 电源走线或限流电阻 R 发生彻底断路，导致供电电流无法从电源轨送到 CF3_LED 的阳极焊盘',
      '电阻 R 压降 0V（电流为 0），LED 两端承受 3.3V 却无电流，根因在 LED 本体开路、虚焊或焊反',
      'FPGA 固件在初始化时忘记把驱动控制脚配置为内部上拉，因此 ULN2803 虽拉低阴极但无法提供正向导通压差',
    ],
    answerIndex: 2,
    explanation:
      '阴极 0.00V 证明下级驱动已成功导通接地；阳极等于电源轨 3.30V 说明串联限流电阻两端压差 ΔV = 3.30V - 3.30V = 0V，按欧姆定律 I = ΔV / R = 0A。整个 3.3V 全落在 CF3_LED 两端却无电流，直指 LED 本身虚焊、焊反或开路损坏。',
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
    question: '【Level 0 读数排故】按住 SW1 时 LED1 亮、LED2 不亮，实测 J2.2(3V3)=3.30V、KEY_SIG=3.30V、Q1.G=0.00V。为区分“R1（100Ω）开路”与“Q1 栅源短路”，断电放电后最合理的电阻档测量判断是？',
    options: [
      '直接测 J1.1 对 GND 阻值：若大于 1kΩ 说明 R1 开路，若小于 500Ω 说明 Q1 栅源击穿短路',
      '测 R1 两端：开路呈 OL（正常约 100Ω）；测 Q1.G 对 GND：栅源短路接近 0Ω（正常经 R1+R2 约 10.1kΩ）',
      '保持 5V 通电并把万用表切到蜂鸣档测 Q1.G 对 3V3，若发声则是 R1 开路，不发声则是 Q1 击穿',
      '仅需测 LED2 两端正向压降：若为 2.0V 说明 R1 完好，若为 OL 说明 Q1 栅源已经内部短接',
    ],
    answerIndex: 1,
    explanation:
      'KEY_SIG 有 3.30V 而 Q1.G 为 0.00V，故障落在 R1 或 Q1.G 节点。断电放电后测电阻：R1 两端为 OL 指向开路/虚焊；Q1.G 对 GND 接近 0Ω（而非约 10.1kΩ）指向栅源短路。切勿带电使用电阻/蜂鸣档。',
  },
  {
    id: 'q-l1-fault',
    stageId: 'stage-1',
    lessonId: 's1-3',
    tag: 'Level 1 · 找错图',
    projectId: 'proj-l1',
    practiceKind: 'fault-spot',
    question: '【Level 1 原理图找错】审查 USB-C 隔离串口板（B0505S + ADuM1201），发现设计师为“方便单点测试”，在原边 GND 与副边 GND_ISO 之间直接放了一颗默认焊接的 0Ω 电阻（0603）。以下判断正确的是？',
    options: [
      '0Ω 电阻相当于直流直连，会彻底破坏原副边电气隔离屏障，必须移除（仅按安规评估耐压 Y 电容）而非直连',
      '0Ω 电阻在高频下感抗足够大，既能提供原副边共模参考，又能保持 2.5kVrms 的工频绝缘耐压',
      '只要 B0505S 仍在工作，原副边地通过 0Ω 电阻短接反而能把 ADuM1201 的通信抗干扰能力翻倍',
      '仅当 0Ω 电阻阻值小于 10mΩ 时才破坏隔离，换成一颗 100Ω 普通 0603 电阻即可恢复完整安规隔离',
    ],
    answerIndex: 0,
    explanation:
      '普通 0Ω 或低阻值电阻跨接 GND 与 GND_ISO 会直接导通原副边地，使光耦/磁耦与隔离电源的电气隔离完全失效。若确有 EMI 泄放需求，需按安规间距与爬电要求选用认证安规 Y 电容（如 Y1/Y2）。',
  },
  {
    id: 'q-l1-probe',
    stageId: 'stage-0',
    lessonId: 's0-5',
    tag: 'Level 1 · 预测测点',
    projectId: 'proj-l1',
    practiceKind: 'probe-predict',
    question: '【Level 1 测点预测】USB-C 隔离串口板原边正常上电，B0505S 输出标称 5V_ISO，副边未接外部负载。想用万用表确认 ADuM1201 副边供电 VDD2 是否正常，黑表笔应接何处、预期读数约多少？',
    options: [
      '黑表笔接 USB-C 金属外壳（GND），红表笔接 VDD2，正常应稳定读到 +5.00V ±1%',
      '黑表笔接 ADuM1201 原边 VDD1，红表笔接 VDD2，正常应读到 0.00V 表示两边同步',
      '黑表笔接副边 GND_ISO，红表笔接 VDD2，正常读数略高于或接近 5.0V（B0505S 非稳压空载略偏高）',
      '黑表笔悬空、红表笔接 VDD2，因隔离电源属于浮地系统，只需单表笔即可测出 5.0V',
    ],
    answerIndex: 2,
    explanation:
      '原边 GND 与副边 GND_ISO 电气隔离，测副边任何节点电压都必须以 GND_ISO 为参考；且 B0505S 属常见非稳压隔离模块，空载输出通常会略高于标称 5.0V（具体范围以厂商手册为准）。',
  },
  {
    id: 'q-l1-read',
    stageId: 'stage-4',
    lessonId: 's4-3',
    tag: 'Level 1 · 读数排故',
    projectId: 'proj-l1',
    practiceKind: 'reading-debug',
    question: '【2.48V 反馈电阻改错】某同步 Buck（TPS54202/TPS54302，典型对地基准 V_FB = 0.596V）设计目标为 +3.3V，回板实测输出仅约 2.48V。核对 BOM 发现上臂 R_TOP = 31.6kΩ、下臂 R_BOT = 10kΩ。应如何修正？',
    options: [
      '31.6kΩ/10kΩ 对应 0.8V 基准才是 3.3V，说明芯片本身损坏，只需更换一颗全新 TPS54302 即可恢复',
      '保持 R_BOT = 10kΩ 不变，按 0.596×(1+31.6/10)=2.479V，应将 R_TOP 换为 45.3kΩ（约 3.296V）',
      '保持 R_TOP = 31.6kΩ 不变，把 R_BOT 从 10kΩ 增大到 15kΩ，输出即可从 2.48V 升高到约 3.30V',
      '把 R_TOP 与 R_BOT 对调位置（上臂 10kΩ、下臂 31.6kΩ），即可把反馈电压从 0.596V 抬升到 0.8V',
    ],
    answerIndex: 1,
    explanation:
      '对地基准 Buck 满足 V_OUT = V_FB × (1 + R_TOP / R_BOT)。R_TOP=31.6kΩ、R_BOT=10kΩ 时 0.596 × 4.16 = 2.479V（正是常见误把 0.8V 基准芯片阻值套到 0.596V 芯片上的错误）。保持 R_BOT=10kΩ，所需 R_TOP = 10kΩ × (3.3/0.596 − 1) ≈ 45.37kΩ，选 E96 45.3kΩ 得 3.296V。',
  },
  {
    id: 'q-l2-fault',
    stageId: 'stage-4',
    lessonId: 's4-4',
    tag: 'Level 2 · 找错图',
    projectId: 'proj-l2',
    practiceKind: 'fault-spot',
    question: '【Level 2 原理图找错】审查 4 层 STM32 工控板的 TPS54331（24V→5V）降压网表，发现自举电容 C_BOOT（100nF）一端接 U2.BOOT，另一端接到了 GND。该错误会造成什么后果？',
    options: [
      '仅导致 Buck 轻载效率下降约 2%，满载时内部电荷泵会自动接管并维持正常 5V 输出',
      '有助于把 BOOT 脚的开关毛刺直接滤除到地，能显著降低整板 30MHz~100MHz 的 EMI 辐射',
      '会导致输出电压固定漂移到 3.3V，只要把 FB 分压上臂电阻适当加大即可补偿回 5.0V',
      '上管无法相对 SW 节点抬高栅压，将无法充分导通甚至卡在线性区发热烧毁；C_BOOT 须跨接在 BOOT 与 SW 之间',
    ],
    answerIndex: 3,
    explanation:
      'N 沟道高边 MOS 导通需要栅极电压高于 SW 源极电压。自举电容 C_BOOT 必须跨接在 BOOT 与 SW 之间，在 SW 为低时充电、SW 抬升时随 SW 一起向上抬举；误接 GND 会彻底丧失自举抬压功能。',
  },
  {
    id: 'q-l2-probe',
    stageId: 'stage-3',
    lessonId: 's3-1',
    tag: 'Level 2 · 预测测点',
    projectId: 'proj-l2',
    practiceKind: 'probe-predict',
    question: '【Level 2 测点预测】STM32F407VGT6 工控核心板所有 VDD/VDDA 均已稳定供电 3.30V，VCAP_1 与 VCAP_2 各自接 2.2µF 陶瓷电容到 GND。此时用万用表测 VCAP_1 对地直流电压约为多少？',
    options: [
      '约 1.2V 左右（芯片内部核心调压器输出电位）',
      '与外部供电完全一致的 3.30V（与 VDD 内部直连）',
      '始终保持在 0.00V（电容隔直后仅在运行代码时跳变）',
      '约 2.50V（与内部 ADC 参考基准电压 VREF+ 相同）',
    ],
    answerIndex: 0,
    explanation:
      'STM32F407 内部集成内核稳压器将 3.3V 降至约 1.2V 给数字内核供电，VCAP_1/VCAP_2 是该内部稳压器的外接退耦引脚（绝不可接 3.3V）。正常上电后测得约 1.15V~1.26V 是判断内核稳压器已起振的快捷证据。',
  },
  {
    id: 'q-l2-read',
    stageId: 'stage-6',
    lessonId: 's6-2',
    tag: 'Level 2 · 读数排故',
    projectId: 'proj-l2',
    practiceKind: 'reading-debug',
    question: '【Level 2 读数排故】两块隔离 RS485（ADM2483）板卡通过 300m 双绞线通信时频繁 CRC 校验错误；短线 1m 正常。断电测双绞线两端 A/B 间直流电阻均为几 kΩ 以上（非 60Ω/120Ω）。最优先排查的是？',
    options: [
      'ADM2483 内部驱动电流过大导致短线正常、长线烧毁，应把串联 PTC 保险丝增大到 1kΩ 限流',
      '总线首末端缺少 120Ω 终端匹配电阻引起长线信号反射；两端各接 120Ω 后静态阻值应接近 60Ω',
      '长线场景必须把双绞线屏蔽层与 A、B 两根信号线短接在一起，否则差分接收器无法识别起始位',
      '说明 STM32F407 的 8MHz 晶振负载电容偏小，应先拆掉晶振并改用内部 HSI 时钟以消除反射',
    ],
    answerIndex: 1,
    explanation:
      'RS485 双绞线特征阻抗约 120Ω。短线时反射被边沿掩盖不易察觉，长线缺少终端匹配电阻会造成严重振铃与误码；总线两端各并 120Ω 后，断电并联直流阻值应接近 60Ω（略受偏置电阻与芯片输入阻抗影响）。',
  },
  {
    id: 'q-l3-fault',
    stageId: 'stage-4',
    lessonId: 's4-2',
    tag: 'Level 3 · 找错图',
    projectId: 'proj-l3',
    practiceKind: 'fault-spot',
    question: '【Level 3 布局找错】检查 6 层 Artix-7 板上 CDCDB800 送往 FPGA GTP 的 100MHz PCIe 差分时钟，发现仅在 CLK_P 上放了一颗 0.1µF 隔直电容，CLK_N 为“省一颗料”用 0Ω 电阻直连。下列判断正确的是？',
    options: [
      '只要在总线上把 CLK_P 与 CLK_N 做成等长，单边放隔直电容与双边放隔直电容的眼图张开度几乎完全相同',
      '0Ω 电阻能替 CLK_N 传递直流偏置，使接收端省去内部偏置电路，是 PCIe 差分时钟常见的降本写法',
      '仅在频率高于 10GHz 时才需要双边隔直，100MHz 时钟只需保证 CLK_P 隔直即可阻止直流环流',
      '会破坏差分对直流共模偏置与对称性，产生严重共模转换与接收端偏置异常；P/N 必须对称放置同规格隔直电容',
    ],
    answerIndex: 3,
    explanation:
      '高速交流耦合差分对的 P/N 两根线必须成对、对称放置同规格（同容值、同封装、尽量并排靠近同一端）的隔直电容，否则两条线的直流偏置、相位和局部阻抗都会严重失衡。',
  },
  {
    id: 'q-l3-probe',
    stageId: 'stage-6',
    lessonId: 's6-1',
    tag: 'Level 3 · 预测测点',
    projectId: 'proj-l3',
    practiceKind: 'probe-predict',
    question: '【Level 3 测点预测】全新 Artix-7（XC7A35T）主控板首次上电前，断电用万用表测 LTM4657 输出的 1.0V 内核轨（VCCINT）对地阻值，以下哪种判读方式最合理？',
    options: [
      '低电压大电流 FPGA 核轨静态阻值常仅数欧至数十欧，须对照同型良品板基准，区分正常低阻与 0Ω 死短路',
      '所有数字电源轨断电对地阻值都必须大于 10kΩ，若 1.0V 核轨只有几十欧即可直接判定 FPGA 内部击穿报废',
      '测出任何大于 0.5Ω 的阻值都说明绝对没有连锡，可直接跳过限流上电步骤接入 24V/10A 电源满载测试',
      '用万用表电阻档测 1.0V 核轨时表笔电流很大，测前必须先用热风枪拆下 LTM4657 与全部去耦电容',
    ],
    answerIndex: 0,
    explanation:
      '大尺寸 FPGA/CPU/GPU 的低电压（0.8V~1.2V）核轨因海量晶体管漏电与并联负载，断电静态电阻往往只有几欧到几十欧，不能套用 3.3V/5V 轨的 kΩ 经验；应与同型号良品板及二极管档压降比对，且首电仍需限流。',
  },
  {
    id: 'q-l3-read',
    stageId: 'stage-6',
    lessonId: 's6-3',
    tag: 'Level 3 · 读数排故',
    projectId: 'proj-l3',
    practiceKind: 'reading-debug',
    question: '【Level 3 读数排故】9 路并联线或 TB_PG 联锁链上电后恒为 0.00V，业务域被锁死；复核全部 9 路 DC-DC 输出电压均正常。依次断开隔离电阻后，仅断开第 4 路时 TB_PG 立刻恢复 3.30V。此时最应优先检查？',
    options: [
      '第 1~3 路光继电器全部失效开路，因为只有它们被拉低后才会让第 4 路显得导通',
      '公共 TB_PG 上拉电阻开路损坏，需把上拉电阻从 10kΩ 换小为 100Ω 强行把总线拉高',
      '第 4 路光继电器是否误贴常闭型（如 TLP4176G）、输出端击穿短路，或其输入光驱极性与信号是否异常',
      '立即更换 Artix-7 FPGA 主芯片，因为 TB_PG 是由 FPGA 内部固件主动输出 0.00V 的',
    ],
    answerIndex: 2,
    explanation:
      '线或联锁链断开第 4 路即恢复 3.30V，证明上拉电阻完好且其余 8 路处于释放态，故障已精准隔离到第 4 路支路。优先核对第 4 路器件型号/丝印是否误贴常闭型、输出端是否击穿，以及该路输入驱动是否异常。',
  },
];
