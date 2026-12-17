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
      '两颗电容并联只是为了把总容量凑到 10.1µF，随便放哪都行',
      '10µF 负责高频滤波，0.1µF 负责低频储能',
      '只要板子总电源入口放了 470µF 电解电容，芯片旁可以省掉 0.1µF 电容',
      '10µF 负责低频储能稳压，0.1µF 负责纳秒级高频瞬态电荷供给且必须离芯片 VDD/GND 引脚最近',
    ],
    answerIndex: 3,
    explanation:
      '芯片高频翻转时会瞬时拉电流，长走线存在寄生电感无法及时提供瞬态电流。0.1µF 小陶瓷电容 ESL 极低、高频响应快，必须紧贴芯片电源/地引脚；10µF 大电容负责低频段储能稳压。',
  },
  {
    id: 'q0-2',
    stageId: 'stage-0',
    lessonId: 's0-2',
    tag: 'MOS 开关驱动',
    question: '使用 3.3V 单片机 IO 通过低边 NMOS（如 AO3400）驱动一颗 12V 继电器线圈时，以下哪组外围保护措施是不可或缺的？',
    options: [
      '只在栅极串一颗 100Ω 电阻即可，继电器两端不需要任何器件',
      '栅极串 100Ω 限流 + 10kΩ 下拉到 GND 防上电误动，且继电器线圈两端反向并联续流二极管',
      '把 NMOS 的 S 极接 12V、D 极接继电器线圈',
      '把继电器线圈串联一颗 10kΩ 电阻限流即可防止反向高压击穿',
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
      'LDO 不能输出 3.3V 电压',
      'LDO 输出纹波比开关电源大很多',
      'AMS1117 最高输入耐压远低于 24V，且就算耐压够，线性损耗 (24-3.3)×0.5A = 10.35W 会瞬间烧毁芯片',
      'LDO 必须外接昂贵的屏蔽功率电感才能工作',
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
      '一颗普通空闲 GPIO 没有接上拉电阻',
      '心跳指示 LED 的限流电阻选了 1kΩ 而不是 470Ω',
      '板载 UART1 调试排针没有焊接',
      '将内部内核稳压电容脚 VCAP 误连到 3.3V，或漏接了模拟电源 VDDA / 误把 BOOT0 悬空',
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
      'I2C 总线无需外部上拉电阻；USB-C 的 CC1 和 CC2 短接后共用一颗 5.1kΩ 电阻最省空间',
      'I2C 的 SCL 和 SDA 必须交叉连接（SCL 连 SDA）；USB-C 无需接 CC 电阻',
      'I2C 的 SCL/SDA 同名直连并在整条总线配一对 4.7kΩ/2.2kΩ 上拉；USB-C 的 CC1 与 CC2 各自独立接 5.1kΩ 下拉至 GND',
      'I2C 挂载 5 个传感器时应在每个传感器旁各焊一对 1kΩ 上拉电阻',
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
      '按照 Absolute Maximum Ratings（绝对最大额定值）作为日常工作电压设计最能发挥性能',
      '所有芯片的底部散热焊盘（EPAD / Tab）一律默认接 GND，不用看手册说明',
      '只需要看第 1 页宣传简介即可，Pin Description 引脚说明表可以跳过不看',
      '按 Recommended Operating Conditions 并留出 20% 余量选型，并逐脚核对 Pin Table 及 EPAD/Tab 电气归属（如 AMS1117 的 Tab 是 VOUT）',
    ],
    answerIndex: 3,
    explanation:
      'Absolute Maximum Ratings 是器件损坏红线，设计必须基于 Recommended Operating Conditions 并留余量；EPAD/Tab 大多数接 GND，但 AMS1117 等器件的 Tab 连着 VOUT，必须以 Pin Table 为准！',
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
      '只发 .opj 文件就能完整打开原理图，.dsn 只是自动生成的缓存文件',
      '只要有 .brd 文件就完全不需要保存 .pad 和 .psm，重新导网表不会报错',
      'OrCAD 工程路径中包含中文和空格仅影响美观，不会影响网表导出或光绘输出',
      '.dra 是 Allegro 封装可编辑源码，.psm 是编译后的二进制封装文件，删掉 .dra 将无法直接修改原封装',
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
      '全部设为 Invisible（隐藏电源脚），由系统按引脚名自动全局连通最省事',
      '将芯片所有引脚电气类型统一改为 Passive，彻底杜绝原理图 DRC 报错',
      '采用 Heterogeneous 拆分独立电源 Part，并将所有 Power/GND 引脚设为 Visible（可见）显式连线',
      '不同子 Part 之间可以复用同一个引脚编号以便于检查',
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
      '会自动相连，因为整个工程内所有 Net Alias 默认全局有效',
      '不会相连；Net Alias 仅在当前页面内有效，跨页连通需使用 Off-Page Connector（或 Power 符号）',
      '只有当导线宽度设为总线粗细时才会跨页相连',
      '取决于两页编号是否相邻，相邻页相连、隔页不连',
    ],
    answerIndex: 1,
    explanation:
      'OrCAD 四大连接符作用域泾渭分明：Net Alias 仅当前 Page 内有效；Off-Page Connector 在同一 Schematic Folder 的不同页面间连通；Hierarchical Port 连接子图与顶层块；Power Symbol 则全局跨所有层级连通。',
  },
  {
    id: 'q4',
    stageId: 'stage-1',
    lessonId: 's1-4',
    tag: 'Annotate 规范',
    question: '某量产主板已完成 PCB 布板并投过首版，现 Rev1.1 仅新增了 3 颗滤波电容与 1 颗光耦，在 OrCAD 执行 Tools → Annotate 时应选择哪项模式？',
    options: [
      'Unconditional reference update（无条件重排所有器件位号）',
      'Reset part references to "?" 后再重新按从左到右全排',
      '删除旧网表后直接在 Allegro 中手工修改全部丝印位号',
      'Incremental reference update（增量编号，仅给新加的 “?” 器件分配新位号）',
    ],
    answerIndex: 3,
    explanation:
      '改板阶段绝不能打乱既有位号，否则会导致原有 PCB 器件全部大面积错位重摆，且历史 BOM、测试指导书和维修记录全部失效。增量编号只给新器件分配未占用的位号，保留老位号不变。',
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
      '钢网开窗面积比铜皮焊盘放大 20%，确保锡膏越多散热越好',
      '取消全部 Paste Mask 开窗，完全依靠手工补锡',
      '将 Paste Mask 分割为田字格/网格式小开窗，使实际锡膏覆盖率控制在约 50%~75%',
      '在 Solder Mask 阻焊层覆盖整片绿油，不露出铜皮',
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
      'NSMD 阻焊开窗大于铜焊盘，焊锡能包裹焊盘侧壁，抗热循环应力更强且蚀刻铜盘尺寸精度高于阻焊对位精度',
      'NSMD 绿油压在铜焊盘边缘上，可以完全免除 BGA 底部所有走线空间需求',
      'NSMD 不需要设置 Solder Mask 层，可直接省去一道阻焊工序',
      'NSMD 焊盘只适用于单面板，多层板必须改用 SMD 焊盘',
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
      '器件封装外形及焊盘分布的几何中心（Center of Body）',
      '任意一个丝印角点外 100mil 处',
      '第 1 号引脚的左下角边缘',
      '板卡左下角 (0, 0) 处',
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
      '只要保存 .dra，当前打开的 .brd 会瞬间自动刷新，无需任何操作',
      '必须把整个 .brd 删掉重新从空白板开始导入网表',
      '在 Allegro 中执行 Place → Update Symbols，勾选对应 Package Symbol 并点击 Refresh',
      '在 OrCAD 原理图中重新运行一次 Annotate 即可更新 PCB 封装图形',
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
      '所有信号走线宽度必须大于介质厚度的 20 倍',
      '电源平面边缘相对相邻地平面边缘向内缩进约 20 倍介质厚度（工程上常内缩 20~40mil），以抑制板边电磁辐射',
      '板卡四周定位孔直径必须是板厚的 20 倍',
      '晶振距离板边必须超过 20 厘米',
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
      '把全板默认 Default 规则统统改成 4/4mil',
      '关闭整板所有 Spacing 与 Physical DRC 检查，靠肉眼目测',
      '在 Constraint Manager 创建 BGA_Region 规则集，并在 BGA 范围绘制 Constraint Area 实现区内 4/4mil、出区自动恢复 6/6mil',
      '先把 BGA 焊盘全部缩小一半后再布线',
    ],
    answerIndex: 2,
    explanation:
      'Region（区域约束）是 Allegro 最强大的工程特性之一：既解决了 BGA/密脚 QFP 局部细线宽细间距扇出难题，又确保离开芯片区域后全板自动按宽松的高良率规则布线。',
  },
  {
    id: 'q13',
    stageId: 'stage-3',
    lessonId: 's3-2',
    tag: '高压隔离矩阵',
    question: '工业主板同时存在 +24V/+31V 高压业务电源域与 +3.3V 低压数字域，若需在 Allegro 中严格强制高压网络与所有其他网络保持 ≥ 20mil 间距，应使用 CM 中的哪项功能？',
    options: [
      '在 Spacing → Net Class-Class 中建立 HV_NETS 类，并设定其与其他类的 Class-to-Class 间距矩阵',
      '在 Electrical 中为 +24V 设置差分对规则',
      '只需将 +24V 网络改个高亮颜色，布线时凭感觉避让',
      '修改 Grid 格点为 20mil 即可自动保证间距',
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
      '直接把隔直电容删掉用导线短接，等布完线再加回去',
      '为串联隔直电容赋予 DML/ESpice 器件模型（Discrete Model），使其两侧自动合并为 XNet，再对 XNet 建立差分对与等长组',
      '无法实现，只能靠手算两段线长之和记在草稿纸上',
      '把隔直电容两端的网络强制改成完全相同的网络名',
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
      '在换层过孔旁紧邻放置 1~2 颗伴随地回流过孔（Return Path Via，参考电源层时配高频缝合电容），缩短高频回流环路',
      '故意把信号过孔周围 100mil 内的地平面全部挖掉，防止信号漏电到地',
      '把信号线线宽突然加粗 3 倍以抵消换层损耗',
      '只需保证直流导通即可，高频回流电流会自动走最近直线穿过空气',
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
      '把 P/N 两根线尽量分开拉远走不同层，到达终点前再汇总绕大蛇形线',
      '在产生长度差的不对称拐点处就地用 Phase Tune 补偿相位，并在高速隔直电容大焊盘正下方的参考层做适度开窗（Void）补偿容性突变',
      '差分对正下方故意跨过电源分割缝以隔绝噪声',
      '将隔直电容一前一后错开 20mm 摆放以错开过孔',
    ],
    answerIndex: 1,
    explanation:
      '差分对相位补偿必须“在哪里产生误差就在哪里就地补偿”，防止长距离错相产生共模噪声；而隔直电容（0402/0603）焊盘远宽于 4~5mil 细差分线，会产生对地寄生电容拉低局部阻抗，适当挖空相邻参考层可有效维持 100Ω/85Ω 阻抗连续。',
  },
  {
    id: 'q18',
    stageId: 'stage-4',
    lessonId: 's4-3',
    tag: 'Buck 热环路',
    question: '在同步 Buck 降压电路（如 TPS54202 或 24V→5V 工业电源）的 PCB 布局中，需要不惜一切代价把环路面积压到最小的“高频开关热环路（Hot Loop）”是指？',
    options: [
      '输入高频陶瓷去耦电容（CIN）— 上管开关 — 下管同步整流管 — 返回 CIN 地端的脉冲电流回路',
      '电源输出端经过长电缆到达远处负载的直流回路',
      '使能引脚（EN）上拉电阻与拨码开关组成的回路',
      'PGOOD 指示灯到面板 LED 的限流回路',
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
      '就近直接短接在 LTM4657 芯片自己的输出大焊盘上，走线越短越好',
      '为了省事从电源电感正下方穿过去，和 SW 开关节点平行贴走',
      '作为一对紧耦合细差分线，远离 SW 节点和大电流电感，走屏蔽内层直达 FPGA 负载端的去耦电容焊盘处取样',
      '用 60mil 宽的大电流铜皮铺满整层作为反馈线',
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
      '先连接至主控芯片引脚，再从芯片引脚拉一条长分支线（Stub）到角落里的 TVS 管',
      '严格遵循“接口连接器 → 粗保护/TVS 防护器件 → 被保护芯片”的直通流向，且 TVS 接地焊盘以最短最宽路径多孔接入泄放地',
      '把 TVS 放到板子背面远离接口的位置，防止静电打坏 TVS',
      '在 TVS 接地引脚串联一颗 100Ω 电阻限制泄放电流',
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
      '原理图里普通 GND 符号未替换为 PSpice 专用的 0 节点地符号（0/CAPSYM），导致电路缺少直流参考零电位',
      '电阻没有填写 PCB Footprint 属性',
      '仿真步长设得太精细',
      '电脑没有安装 Allegro PCB Editor',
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
      'Unplaced=0、Unrouted=0、DRC=0、Out of date shapes=0（且已 Update to Smooth 并清理孤岛死铜）',
      '只要 Unrouted=0 即可，少量 DRC 和未更新的铜皮工厂会自动帮忙修好',
      '只看 3D 视图美观即可，Status 面板仅作参考',
      '把所有 DRC 规则临时全部勾选 Off，看到 DRC=0 就可以立刻出光绘',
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
      'Artwork 选了英制 2:5 精度而 NC Drill 选了公制或 2:4 精度，导致两者坐标小数位格式不一致',
      '丝印文字字号设得太大',
      '没有勾选 3D 步进模型导出',
      '铜厚设成了 1oz 而不是 2oz',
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
      '直接强行沿弧边画一条 V-Cut 直线切过去',
      '采用“邮票孔（Stamp Holes）+ 铣槽桥连 + 5mm 工艺边 + 对角非对称光学 Mark 点”的拼板方案',
      '不做任何工艺边和 Mark 点，直接靠贴片机手工肉眼对位',
      '把阻焊绿油涂满 Mark 点铜圆以防氧化',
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
      '有铅喷锡（HASL），表面越厚越凹凸不平越好',
      '沉金（ENIG，化学镍金），焊盘极其平整、共面性极佳且抗氧化寿命长',
      '完全不做表面处理，裸铜直接存放半年再贴片',
      '仅在丝印层刷一层助焊剂代替表面处理',
    ],
    answerIndex: 1,
    explanation:
      '喷锡工艺（HASL）在细间距 QFN/BGA 焊盘上易形成厚度不均的圆弧凸起，极易引起贴片偏移和 BGA 枕头效应（HoP）虚焊；沉金（ENIG）平面度极高，是中高端 BGA 工业板卡的黄金标配。',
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
      '直接接上大功率 24V 工业开关电源满载通电，看哪里冒烟就知道哪里有问题',
      '先高倍镜目检外观（查歪针、连锡、反贴）→ 断电万用表测各电源轨静态对地阻抗 → 直流可调电源限流小电流上电 → 逐级验证各域电压与时序',
      '直接连上 JTAG 烧录器先跑满载代码，再检查电源电压',
      '把所有保险丝短接后再慢慢调高电压',
    ],
    answerIndex: 1,
    explanation:
      '首板最怕“带伤满流硬冲”导致一片连锡或歪针烧毁整板核心芯片！先镜检排显性机械/焊接缺陷，再测对地阻抗防硬短路，随后用限流直流源安全上电，可把首板烧板风险降到趋近于零。',
  },
  {
    id: 'q27',
    stageId: 'stage-6',
    lessonId: 's6-2',
    tag: '示波器测纹波',
    question: '用示波器准确测量 LTM4657 输出 3.3V/1.0V 电源轨的真实高频纹波（Ripple）时，以下哪项操作最规范？',
    options: [
      '使用 15cm 长的鳄鱼夹地线夹在板边定位孔，探头选 ×10 档、DC 耦合、全带宽测量',
      '拆掉长鳄鱼夹地线，换用短接地弹簧针（Ground Spring）紧贴输出滤波电容两端测量，开启 AC 耦合与 20MHz 带宽限制',
      '用手捏着探头金属针尖触碰测试点以增强屏蔽',
      '把时基调到 500ms/div 观察电源直流均值即可',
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
      '发光二极管内部已经变成了一颗高精度稳压管',
      '万用表电池电量耗尽，0.64V 是表头默认错误码',
      '万用表测试电流经由外围电路流过了 IC 引脚内部 ESD 保护钳位二极管（体二极管）形成的在板旁路',
      'PCB 基材 FR4 已经彻底碳化导电',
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
      '完全没有任何影响，两种光继电器引脚兼容可以直接互换',
      '正常上电逻辑被反转：未触发故障时该路输出即处于错误导通/拉低（或断开）状态，导致整条 9 路并联 TB_PG 联锁链被单点拖垮、业务电源域被锁死无法起电',
      '只有对应这一路电源电压会升高一倍，不影响其余 8 路',
      '会直接导致 FPGA 的 JTAG 接口时钟频率翻倍',
    ],
    answerIndex: 1,
    explanation:
      'TLP4176G 是常闭型（1-Form-B，无输入光驱时输出导通），而 TLP3215 是常开型（1-Form-A，无输入光驱时输出关断）。在线或（Wired-OR）联锁总线中，只要 9 路里任意一颗极性焊反或拉低，就会直接把公共联锁总线拖入故障状态锁死整机。',
  },
  {
    id: 'q30',
    stageId: 'stage-6',
    lessonId: 's6-4',
    tag: 'SI-V300 真机破案',
    question: '在 SI-V300 板卡真实排障中，面板指示灯链路为“+3.3V → 限流电阻 R → CF3_LED 阳极 → CF3_LED 阴极 → 驱动芯片拉低至 GND”。实测 CF3_LED 阳极电压为 3.30V、阴极电压为 0.00V，但 LED 死活不亮，由欧姆定律与电路第一性原理可直接断定根因是？',
    options: [
      '后端驱动芯片（如 ULN2803）损坏没有把阴极拉低',
      '上游 +3.3V 电源断路没有供到电路',
      '限流电阻 R 上压降为 0V（电流为 0），而 LED 两端承受了完整 3.3V 压差却无电流流过，根因必定在 CF3_LED 本体开路、虚焊或正负极焊反',
      'FPGA 固件忘记配置 GPIO 上拉电阻',
    ],
    answerIndex: 2,
    explanation:
      '阴极 0.00V 证明下级驱动已成功导通接地；阳极等于电源轨 3.30V 说明串联限流电阻两端压差 ΔV = 3.30V - 3.30V = 0V，按欧姆定律 I = ΔV / R = 0A！整个 3.3V 全落在 CF3_LED 两端却无一丝电流，无需盲目换芯片，直指 LED 本身虚焊、焊反或开路损坏。',
  },
];
