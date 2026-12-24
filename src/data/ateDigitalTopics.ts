import type { Lesson, LessonDeepDive, QuizQuestion, Stage } from '../types';

export const STAGE_7: Stage = {
  id: 'stage-7',
  number: 7,
  title: 'ATE 数字测试与精密通道专题',
  subtitle: '逐信号路径吃透 PE/DCL、DPS、四象限 PMU、数字向量、通道校准与开短路接触检测',
  badge: '阶段 07 · ATE 数字测试',
};

export const ATE_DIGITAL_LESSONS: Lesson[] = [
  {
    id: 's7-1',
    stageId: 'stage-7',
    code: '7.1',
    title: 'Pin Electronics / DCL：驱动器、双门限比较器与主动负载',
    durationMin: 40,
    difficulty: '实战',
    summary:
      '从 ATE 数字通道板卡核心芯片（DCL）内部拆解 50 Ω 驱动级、窗口比较器、二极管桥主动负载与高阻三态，定量推导端接分压、负载拉偏与 Hi-Z 中间态判据。',
    objectives: [
      '掌握 DCL 三大功能单元（Driver / Dual Comparator / Active Load）在单根测试通道上的物理连接与切换时序',
      '定量计算 50 Ω 源端阻抗在开路 CMOS 负载与 50 Ω 端接负载下对 VIH/VIL 实际摆幅的影响',
      '推导二极管桥主动负载（IOH / IOL / VCOM）在 DUT 输出高、输出低与三态 Hi-Z 下的电流流向与节点电压',
      '能够根据异常比较读数区分驱动失配、比较门限漂移、DUT 弱驱动与三态浮空故障',
    ],
    relatedCircuitIds: ['hysteresis-comparator', 'highspeed-termination', 'level-shift-dir-ioff'],
    relatedCompositeId: 'comp-ate-prog-port',
    concepts: [
      {
        title: '单通道 DCL 物理信号路径与节点表',
        body: '每一根 ATE 高速数字引脚背后并不是一颗普通 MCU GPIO，而是一颗集成三态驱动器、双门限高速比较器、可编程电流桥主动负载与微秒级 PMU 切换矩阵的 Pin Electronics（PE/DCL）芯片（如 ADI ADATE309 / ADATE320）。',
        code: `节点 / 支路          | 物理连接路径                                 | 关键电气约束（题设示例）
---------------------+----------------------------------------------+------------------------------------
DRV_OUT (50 Ω 驱动)  | Pattern/Formatter → 50 Ω 推挽 → 继电器 → DUT | VIH/VIL 可编程，VTT 端接或 Hi-Z 释放
CMP_H / CMP_L (比较) | DUT 节点 → 高阻缓冲 → 双比较器(VOH / VOL)    | 同时判 >VOH (H)、<VOL (L)、中间态 (Z)
ACT_LOAD (主动负载)  | IOH/IOL 恒流源 + 4 二极管桥 + VCOM 基准      | V_DUT>VCOM 灌 IOH；V_DUT<VCOM 拉 IOL
PMU_SW (直流切换)    | DUT 节点 ↔ 内部开关 ↔ PPMU Force/Sense       | 测 OS 连续性与漏电时断开高速驱动`,
        mechanism: [
          '驱动级（Driver）：按 50 Ω 源端串联匹配设计。当驱动高阻 CMOS 引脚时，入射半幅波到达开路末端发生 +1 全反射，使 DUT 焊盘精准叠加到设定的 VIH/VIL；若 DUT 内部带 50 Ω 下拉端接，则发生 1:1 分压（仅剩一半摆幅），测试程序必须将驱动幅度翻倍或改用 VTT 端接模式。',
          '双门限比较器（Window Comparator）：单根引脚配两路独立高速比较器，分别与 VOH、VOL 对比。输出 2-bit 状态：高于 VOH 判 H，低于 VOL 判 L，介于 VOL~VOH 之间判中带 Z（用于验证三态关断或发现总线冲突）。',
          '主动负载（Active Load）：本质是受 VCOM 钳位的双向二极管桥恒流源。当 DUT 输出高（V_DUT > VCOM），桥路自动向 DUT 抽走恒定电流 IOH 检验其拉电流驱动内阻；当 DUT 输出低（V_DUT < VCOM），桥路自动向 DUT 灌入恒定电流 IOL 检验其灌电流能力；当 DUT 进入 Hi-Z，桥路两臂电流相等，把引脚稳稳拉在 VCOM 中点电压。',
        ],
        whyNotSimple: '若用固定电阻代替主动负载，驱动高低电平时负载电流随电压线性变化，且难以把三态引脚精准锚定在 VOH 与 VOL 正中；主动负载把电流大小与换向电压彻底解耦。',
        inRealSchematic: '在 ATE 通道卡原理图中，紧靠 ADATE320 的 DUT_IO 输出端必走 50 Ω 受控阻抗微带线，经高频低容继电器直通负载板 Pogo 针，严禁在路径上随意挂接大电容或未匹配分支。',
        benchCheck: '用 50 Ω 同轴校准夹具在负载板针尖处分别测开路（高阻探头）与 50 Ω 终端时的 VIH/VIL 幅度，验证源阻抗精度；再令 DUT 置 Hi-Z 开启主动负载，测针尖直流电压应精确等于设定 VCOM。',
      },
      {
        title: '定量算例：50 Ω 源阻分压与主动负载压降推导',
        body: '所有数字通道电平问题都必须用戴维南等效与节点电流平衡定量核算，明确区分“题设程序值”“模型仿真值”与“针尖实测值”。',
        mechanism: [
          '算例 1（驱动级负载分压）：设 DCL 驱动 R_out = 50 Ω、设定 VIH = 3.00 V，若被测脚意外存在 150 Ω 对地漏电/下拉电阻，则 DUT 焊盘实际电压 V_DUT = 3.00 × 150 / (50 + 150) = 2.25 V（并非 3.00 V！）。',
          '算例 2（主动负载检验 DUT 驱动内阻）：DUT 3.30 V 输出高电平时内阻 R_oh = 125 Ω，测试程序设主动负载 VCOM = 1.50 V、IOH = 4.0 mA。因 V_DUT > VCOM，主动负载抽走 4.0 mA，DUT 实际输出被拉低至 V_DUT = 3.30 − 0.004 × 125 = 2.80 V；若芯片键合线虚焊使 R_oh 升至 250 Ω，V_DUT 跌至 2.30 V 立即跌破 VOH = 2.40 V 报错 FAIL。',
          '算例 3（Hi-Z 与微弱漏电判别）：设 VCOM = 1.50 V、IOH = IOL = 4.0 mA、VOH = 2.40 V、VOL = 0.80 V。只要 DUT 漏电流远小于 4.0 mA，二极管桥会把引脚电压牢牢钳在 1.50 V（判为合法中带 Z）；一旦 DUT 漏电流超 4.0 mA 或三态关不断，电压立刻冲破 VCOM 触发误判。',
        ],
        benchCheck: '当通道比较器始终读回中带（Mid-Band）而 Continuity 正常，先核对向量是否开启了 Driver/Active Load、VCOM 是否正好落在 VOL~VOH 之间，以及 DUT 输出使能 OE 是否真正有效。',
      },
      {
        title: 'DCL 硬件设计边界与失效排查',
        body: '高密度 ATE 通道板每片 DCL 集成 2~8 通道，单通道百毫瓦级功耗叠加高开关频率极易导致局部结温漂移与比较器失调恶化。',
        mechanism: [
          '供电域分离：DCL 通常需要 +VHH（正摆幅轨）、−VLL（负摆幅轨）、+3.3V/+1.8V 数字逻辑轨与精密基准轨，正负摆幅轨必须配置低 ESR 去耦并核算满载短路限流热耗。',
          '过压/ESD 保护边界：普通低成本高容 TVS 会把 500 MHz~1 GHz 边沿抹平，DCL 引脚常依赖芯片内置钳位 + 超低容阵列（≤0.3 pF）及串联高频继电器隔离。',
          '排查定界：单通道异常先在无 DUT（空针床）下执行内部环回自检（Driver → Comparator），自检不过定界在通道板 DCL/继电器；自检通过再插金板定界载板/探针。',
        ],
      },
    ],
    cadenceSteps: [
      { menuPath: 'OrCAD Capture: DCL 通道页模块化复用（Hierarchical Block）', detail: '将单通道 DCL 信号路径（Driver/Relay/50 Ω 线/PPMU 切换）做成标准化层级模块，确保 32~128 通道位号与网络命名严格对齐。' },
      { menuPath: 'Allegro CM: Electrical → Net → Routing → Impedance (50 Ω ±5%)', detail: '对所有 DCL_IO 到载板连接器路径实施严格 50 Ω 单端阻抗控制与等长约束，减少通道间基础偏斜。' },
    ],
    pitfalls: [
      '把 DCL 的 50 Ω 源端匹配当成理想零内阻电压源，在测带下拉电阻的 DUT 引脚时误判板卡幅度不准。',
      '开启主动负载测高阻漏电引脚（mA 级负载电流会直接淹没 µA 级漏电信号——测漏电必须切回 PPMU 并关闭 Active Load！）。',
      '忽略无源探头电容对高速比较器校准面的影响，校准必须采用低容有源探头或同轴直连。',
    ],
    practiceTask: '完成实训《PE / DCL 通道》：核算 50 Ω 驱动分压、主动负载拉偏压降，并依据中带比较异常读数完成故障定位与复验计划。',
    references: [
      { title: 'ADI ADATE320 Dual 1.25 GHz Integrated DCL & PMU Datasheet', url: 'https://www.analog.com/en/products/adate320.html' },
      { title: 'NI Digital Pattern Instrument Pin Electronics Overview', url: 'https://www.ni.com/docs/en-US/bundle/pxie-6570-specs/page/specs.html' },
    ],
  },
  {
    id: 's7-2',
    stageId: 'stage-7',
    code: '7.2',
    title: 'DPS 被测件电源：Remote Sense、压差过流、容性稳定与时序',
    durationMin: 40,
    difficulty: '实战',
    summary:
      '深入 ATE 程控被测件电源（Device Power Supply）的 Force/Sense 四线闭环、防断线保护电阻、路径压降余量、大容性负载补偿与多轨协同上下电机制。',
    objectives: [
      '画出完整 DPS 四线闭环节点连接（Power Amp → R_SH → Force 路径 → DUT → Return，以及 Kelvin Sense 与本地保护电阻 R_FS）',
      '定量核算大电流下 Force/Return 线损、继电器与探针压降对 DPS 输出级摆幅余量（Headroom）的需求',
      '区分 Sense 断线在有/无保护电阻 R_FS 时的完全不同故障后果与电压读数特征',
      '掌握 DUT 板载大去耦电容引起的相位滞后补偿与软启动浪涌限流协同设计',
    ],
    relatedCircuitIds: ['power-sequencing', 'classab-cap-load-drive', 'ldo-basic'],
    relatedCompositeId: 'comp-redundancy-efuse-wdt',
    concepts: [
      {
        title: 'DPS 四线 Remote Sense 与防开路保护电阻 R_FS',
        body: '与普通板载 Buck/LDO 不同，ATE DPS 要穿过几十厘米线缆、多级继电器与弹簧 Pogo 针为 DUT 供电。载流回路动辄 0.2~0.5 Ω，1.5 A 就会产生 300~750 mV 压降，必须靠高阻 Kelvin 远端采样（Remote Sense）精准锁定 DUT 焊盘电压。',
        code: `节点 / 器件          | 连接关系                                      | 工程作用与故障特征
---------------------+-----------------------------------------------+--------------------------------------
FORCE_H / FORCE_LO   | DPS 功放 → R_SH → 继电器 → Pogo → DUT VDD/GND | 承载大电流，存在 I×(R_F + R_G) 压降
SENSE_H / SENSE_L    | DUT 焊盘独立探针 → 高阻差分缓冲 → 误差运放    | 近零电流取样 DUT 真实压差，补偿线损
R_FS (100 Ω 保护阻)  | 跨接在 DPS 板端 FORCE_H↔SENSE_H 与 LO↔SENSE_L | 正常分流微弱；Sense 断针时接管反馈防炸 DUT
C_COMP (多档补偿)    | 跨接误差放大器补偿脚，按 DUT 容性负载切档     | 防止 100~1000 µF 低 ESR 陶瓷电容诱发振荡`,
        mechanism: [
          '正常四线闭环：误差放大器强制 V(SENSE_H) − V(SENSE_L) = V_SET。若 V_SET = 1.800 V、I_DUT = 1.50 A、R_SH + R_F + R_G = 0.40 Ω，DPS 功放自动把输出端抬高到 1.800 + 1.50×0.40 = 2.400 V，使 DUT 端精确稳在 1.800 V。',
          '为什么必须有 100 Ω 本地保护电阻 R_FS？若无 R_FS，一旦 SENSE_H 探针歪斜开路，反馈瞬间归零，误差放大器立即将功放顶满正轨（如 +15 V），把 1.8 V 昂贵被测芯片瞬间炸毁！加了 R_FS 后，Sense 开路时闭环平滑退化为本地 Force 采样（V_FORCE = 1.800 V），DUT 仅欠压跌落至 1.800 − 1.50×(R_F+R_G) 而绝不会过压烧毁！',
          '压差余量红线：当功放最高摆幅低于 V_SET + I_DUT×(R_SH+R_F+R_G) 时，即使电流未超限流值，DPS 也会因饱和触顶而发生 DUT 掉压，选型与通道配置必须核算最坏路径阻抗。',
        ],
        whyNotSimple: '直接调高无 Sense 电源设定值只能针对单一固定电流补偿，DUT 从休眠（10 mA）切到全速（1.5 A）瞬间电压会剧烈跳变 450 mV，直接触发芯片复位或损坏。',
        inRealSchematic: '如 ADI AD5560（1.2 A 精密 DPS）参考图所示：Force 与 Sense 之间自带片内/外置 100 Ω 保护电阻与开路检测报警标志，且多档分流电阻（5 µA ~ 1.2 A）经低阻 MOS 切换实现宽动态电流测量。',
        benchCheck: '带已知假负载（如 1.0 A）分别测 DPS Force 输出端、Sense 回读端与 DUT 焊盘端：若 Force 等于 V_SET 但 DUT 偏低数百 mV，立即锁定 Sense 探针开路退化为本地 R_FS 闭环！',
      },
      {
        title: '容性负载稳定性、斜率控浪涌与多轨上下电时序',
        body: '现代 SoC/FPGA 负载板常在电源脚并挂数百微法超低 ESR 陶瓷去耦电容，给 DPS 带来“浪涌触发过流”与“环路相位跌穿自激”双重挑战。',
        mechanism: [
          '斜率控浪涌：若 470 µF 电容要求充电电流不超过 0.50 A，则 DPS 电压上升斜率必须控制在 dV/dt ≤ I / C = 0.50 / 470 µF ≈ 1.06 V/ms（1.8 V 需 ≥ 1.7 ms 软启）；否则开启瞬间直接撞上限流门限导致启动超时。',
          '低 ESR 容性补偿：大电容与路径电感构成主极点把环路带宽压低并引入 90°+ 相移，专业 DPS（如 AD5560）提供可编程多档主极点/零点补偿电容，按 C_DUT 范围匹配档位保障 >45° 相位裕度。',
          '多轨协同上下电：测多电源 DUT（如 1.0 V Core / 1.8 V AUX / 3.3 V I/O）时，各路 DPS 通过硬件触发总线严格执行顺上逆下，并在断电阶段利用 DPS 的有源灌电流（Active Sink / 0 V 设定）把大电容可控放空后再断继电器，杜绝热切换打火与倒灌。',
        ],
      },
    ],
    cadenceSteps: [
      { menuPath: 'OrCAD Capture: 分离 FORCE_H/L 与 SENSE_H/L 独立网络并标 KELVIN 属性', detail: '严禁在原理图上把 SENSE 提前并入 FORCE 干线，必须独立走至负载板连接器引脚，仅在 DPS 板端通过 100 Ω 保护电阻跨接。' },
      { menuPath: 'Allegro PCB: 大电流 Force 铜皮加宽 + Sense 差分屏蔽走线', detail: '按满载温升与压降预算设计 Force 铜皮，Sense 线紧邻安静地平面远离高速开关区防噪声注入闭环。' },
    ],
    pitfalls: [
      '省略 Force-Sense 间的 100 Ω 保护电阻，一根弹簧针接触不良即导致 DPS 满幅过压成批烧毁 DUT。',
      '带载大电流状态下直接断开机械 Force 继电器，电感拉弧很快烧蚀触点导致接触电阻飙升（必须先令 DPS 软降至 0 V / 零电流再断继电器！）。',
      '盲目把 DPS 补偿设在最高速小容档去驱动 1000 µF 负载板，导致电源轨叠加数百 mV 持续振荡。',
    ],
    practiceTask: '完成实训《DPS 远端供电》：计算满载功放摆幅余量、诊断 Sense 开路退化读数，并评审大容性负载软启动与补偿方案。',
    references: [
      { title: 'ADI AD5560 1.2 A Programmable Device Power Supply Datasheet', url: 'https://www.analog.com/en/products/ad5560.html' },
      { title: 'NI SMU/DPS Remote Sense and Guarding Technical Guide', url: 'https://www.ni.com/en/shop/electronic-test-instrumentation/application-notes-for-electronic-test-instrumentation/smu-fundamentals.html' },
    ],
  },
  {
    id: 's7-3',
    stageId: 'stage-7',
    code: '7.3',
    title: '四象限 PMU：符号约定、Source/Sink 功率耗散与 Compliance',
    durationMin: 40,
    difficulty: '实战',
    summary:
      '系统建立 ATE 四象限精密参数测量单元（PMU/SMU）的电压电流符号体系，揭示二、四象限吸收功率时线性功放管的极限热耗（远大于 DUT 功率）及 FVMI/FIMV 钳位判读。',
    objectives: [
      '掌握 IEEE/ATE 通用的电压电流正负符号约定，准确识别一/二/三/四象限的源出（Source）与吸收（Sink）物理流向',
      '定量计算四象限（特别是 Q2/Q4 Sink 象限）PMU 内部线性输出管的实际压降与耗散功率 P_PMU，核对热阻与 SOA',
      '厘清 FVMI（加压测流+限流钳位）与 FIMV（加流测压+限压钳位）触发 Compliance 时的真实节点读数与误差陷阱',
      '避免仅看编程设定值、忽略 Compliance 标志而导致的假通过或器件热失控风险',
    ],
    relatedCircuitIds: ['constant-current-source', 'classab-cap-load-drive'],
    relatedCompositeId: 'comp-precision-ccs-eload',
    concepts: [
      {
        title: '四象限符号约定与功率流向地图',
        body: '四象限 PMU（如 ADI AD5522 或机台 SMU）不仅能向无源负载供电（Source），还能在正电压下反向吸取电流（Sink，模拟电子负载测试 LDO/电源芯片）或在负电压下双向驱动（测负压轨与反向二极管击穿）。',
        code: `象限 | 电压 V | 电流 I | P_DUT=V·I | PMU 角色与典型 ATE 测试场景           | 线性输出级功耗（供电 ±V_SUP）
-----+--------+--------+-----------+---------------------------------------+---------------------------------
 Q1  |   +V   |   +I   |   > 0     | 正向 Source：给 DUT 供电/测正向导通   | (V_SUP+ − V) × I
 Q2  |   −V   |   +I   |   < 0     | 反向 Sink：吸收负电源/负偏置能量      | (V_SUP+ − V) × I = (V_SUP+|V|)·I
 Q3  |   −V   |   −I   |   > 0     | 负向 Source：OS 下拉测试/负压供电     | (|V_SUP−| − |V|) × |I|
 Q4  |   +V   |   −I   |   < 0     | 正向 Sink：给正压 LDO 当负载/主动放电 | (V − V_SUP−) × |I| = (V+|V_SUP−|)·|I|`,
        mechanism: [
          '符号铁律：电压 V 为 Force 端相对 Sense_LO/GND 的电位；电流 +I 定义为流出 PMU Force 脚进入 DUT（Source），−I 定义为由 DUT 倒灌回 PMU Force 脚（Sink）。',
          '为什么 Q2/Q4 吸收象限最容易烧毁 PMU 输出管？以 ±12 V 供电线性功放为例，当在 Q4（V_DUT = +5.0 V）吸收 I = −100 mA 时，电流从 +5.0 V 经下管流向 −12.0 V 负轨！下管承受 V_CE = 5.0 − (−12.0) = 17.0 V 压差，内部耗散 P_PMU = 17.0 × 0.10 = 1.70 W——是 DUT 输出功率（0.50 W）的 3.4 倍！',
          '因此在 Q2/Q4 大电流 Sink 工况下，绝不能只按 Q1 的 V_DUT×I 估算温升，必须按 (V_OUT − V_SUP−)×|I| 严格核对散热器与直流 SOA 曲线（或采用轨跟踪预稳压降低压差）。',
        ],
        whyNotSimple: '普通单象限稳压电源只能 Source 不能 Sink，测正压 LDO 带载或快速放电时毫无办法；而两象限/四象限线性级一旦进入 Sink 象限，全额正压再叠加负电源轨压差全砸在输出管上。',
        benchCheck: '在低功率安全受控负载下，同时用电流表核对方向符号并测功放壳温；若在 Q4 长时间灌流测试，必须先按 (V_DUT+|V_SUP−|)×|I| 验算热阻并检查仪器手册的 Sink 降额曲线。',
      },
      {
        title: 'FVMI / FIMV 钳位（Compliance）与测量判读铁律',
        body: 'PMU 内置电压环与电流环双闭环，主环控激励量，辅环设为安全保护钳位（Compliance）。一旦触发钳位，主激励量不再等于设定值，仪器自动接管保护 DUT。',
        mechanism: [
          'FIMV 限压算例：设强制电流 I_SET = +10.0 mA，电压 Compliance 限值 V_CLAMP = +3.30 V。若 DUT 引脚实际等效电阻为 10 kΩ（如漏焊或高阻），理想所需电压 10 mA × 10 kΩ = 100 V 远超 3.30 V，于是电压钳位环接管把引脚死锁在 +3.30 V，实测电流跌至 3.30 V / 10 kΩ = 0.33 mA，同时硬件置位 Compliance Flag！',
          'FVMI 限流算例：设强制电压 V_SET = +3.30 V，电流 Compliance 限值 I_CLAMP = 50 mA。若 DUT 内部存在 10 Ω 硬短路，电流环在 50 mA 接管，实测引脚电压跌至 0.050 × 10 = 0.50 V。',
          '工程致命坑：测试软件若不回读实际激励值且不检查 Compliance Flag，直接用“设定电流 10 mA”去除实测电压 3.30 V 算阻抗，会得出完全荒谬的 330 Ω（实际是 10 kΩ 开路！）。',
        ],
      },
    ],
    cadenceSteps: [
      { menuPath: 'OrCAD Capture: 为 PPMU/PMU 通道显式标注 Force / Sense / Guard / Clamp 信号', detail: '高阻微弱电流（nA~µA）量程必须在 Force 走线外围配置等电位 Guard 缓冲驱动并严格隔离数字地。' },
      { menuPath: 'Allegro PCB: 功放级散热焊盘过孔阵列与多量程分流电阻 Kelvin 走线', detail: '按 Q4 最坏热耗设计散热过孔密度；多档分流电阻两端必须独立 Kelvin 采样回仪表放大器。' },
    ],
    pitfalls: [
      '用 Q1 源出功率 V×I 代替 Q4 吸收态功放实际压差功耗 (V+|V_SUP−|)×|I|，导致通道板烤焦或热关断。',
      '测试代码未读取 Compliance 标志，把已钳位的假稳态电压/电流当成有效特征值放行或算错阻抗。',
      '切量程（例如从 20 mA 档切到 20 µA 档）时不先将激励归零或断开负载，导致大电流瞬间冲过百千欧小量程分流电阻产生高压尖峰。',
    ],
    practiceTask: '完成实训《四象限 PMU》：定量核算 Q4 吸收态功放耗散、FIMV 限压后的真实电流回读，并定位忽略 Compliance 标志导致的误判。',
    references: [
      { title: 'ADI AD5522 Quad Parametric Measurement Unit (PPMU) Datasheet', url: 'https://www.analog.com/en/products/ad5522.html' },
      { title: 'Tektronix / Keithley 4-Quadrant SMU Operation & Compliance Guide', url: 'https://www.tek.com/en/documents/application-note/four-quadrant-operation-of-a-source-measure-unit' },
    ],
  },
  {
    id: 's7-4',
    stageId: 'stage-7',
    code: '7.4',
    title: '数字测试向量：波形格式、Strobe 窗口与 Setup/Hold 判定',
    durationMin: 35,
    difficulty: '实战',
    summary:
      '拆解 ATE 数字测试向量（Vector）的周期、NRZ/RZ/RO 格式、Drive/Compare 边沿时刻、Strobe 采样与 Setup/Hold 时序预算，掌握 Shmoo 二维扫描定界时间 vs 电平失效。',
    objectives: [
      '读懂数字测试向量表中的驱动符号（0/1）、比较期望（L/H/Z/X）以及 NRZ / RZ / RO 三类波形格式',
      '定量计算考虑夹具飞行延时偏差（Skew）后的 DUT 端真实 Setup / Hold 时间及最早安全 Compare Strobe 时刻',
      '区分单沿采样（Edge Strobe）与窗口采样（Window Strobe）在捕获毛刺与保持时间违例中的差异',
      '会读 Shmoo 二维图（时序 vs 电压/阈值），一眼区分时序边界不足、电平驱动弱与硬连线逻辑故障',
    ],
    relatedCircuitIds: ['spi-flash-jtag', 'highspeed-termination'],
    relatedCompositeId: 'comp-eth-rmii-qspi',
    concepts: [
      {
        title: '向量表、波形格式与 Drive / Compare 时序解剖',
        body: 'ATE 数字测试把时间切成固定周期 T_cyc 的节拍（Cycle），每个节拍对每根引脚下发一个符号并按 Timing Set 决定边沿位置。',
        code: `波形格式 | 周期内动作逻辑（例 T_cyc = 20 ns）          | 典型适用信号
---------+---------------------------------------------+------------------------------------
NRZ      | 仅在 t_d1 翻到目标 0/1 并保持至下周期       | 数据总线、地址线、使能 CS#
RZ       | t_d1 升至 1，t_d2 归 0（每周期单正脉冲）    | 上升沿触发时钟 CLK / SCLK
RO       | t_d1 降至 0，t_d2 回 1（每周期单负脉冲）    | 低有效写脉冲 WE# / 负时钟
Compare  | 驱动关断(Hi-Z)，在 t_stb 采样比较器 H/L/Z   | 检验 DUT 输出逻辑、建立与三态释放`,
        mechanism: [
          'DUT 端有效建立时间 t_su_eff：不仅看机台程序里设定的 (t_clk − t_data)，必须把数据线与时钟线各自经过载板、插座的真实路径延时差（Skew）扣掉！公式：t_su_eff = (t_clk + t_pd_clk) − (t_data + t_pd_data)。',
          '最早安全比较采样点 t_stb(min)：DUT 收到时钟后需经过片内传播延时 t_co(max) 才输出有效数据，再经返回走线延时 t_pd_out 回到机台比较器，还要留出通道定时误差护带 t_epa。即 t_stb ≥ t_clk + t_pd_clk + t_co(max) + t_pd_out + t_epa（若周期结束仍放不下，必须降频或改用跨周期采样）。',
          'Edge Strobe vs Window Strobe：Edge Strobe 只在某一瞬间抽查一次，漏掉前后毛刺；Window Strobe 要求在整个时间窗 [t_open, t_close] 内输出始终稳定不越界，专门抓取亚稳态与总线串扰毛刺。',
        ],
        whyNotSimple: '直接按芯片手册写死理论时钟与数据边沿却忽略载板 1~2 ns 往返飞行时间，会导致好芯片在高速频段成批误报 FAIL，必须把板级传输延时与偏斜纳入 Timing Set。',
        benchCheck: '实板调试新向量时，先降频至 1~5 MHz 验证纯逻辑功能（排除时序），确认全 PASS 后再逐步提频并扫描 Strobe 位置测出真实有效数据眼宽。',
      },
      {
        title: '时间 vs 电平二维判定（Shmoo Plot 排故逻辑）',
        body: '当某颗芯片在高速数字测试中报错 FAIL，单看一条失败向量无法分清是“跑慢了（时序）”“拉不动（电平）”还是“焊断了（硬件）”，Shmoo 扫描是最强定界武器。',
        mechanism: [
          '向后推迟 Compare Strobe（t_stb 增大）后 FAIL 变 PASS → 证明逻辑与电平本身正确，根因是 DUT 传播延时 t_co 偏慢或载板回程延时未补偿。',
          '时间不动、仅降低 VOH（或升高 VOL）后 FAIL 变 PASS → 证明问题在输出幅度不足（常见根因：针床接触电阻高、主动负载电流设大、或供电轨 V_DD 欠压）。',
          '无论怎么调时间与电压阈值全图始终 FAIL → 指向硬逻辑错误、脚位映射错、时钟没送进去或器件开短路（立即回查 OS Continuity 与波形）。',
        ],
      },
    ],
    cadenceSteps: [
      { menuPath: 'Allegro CM: Propagation Delay / Relative Propagation Delay', detail: '对载板（Loadboard）高速数字通道与时钟线按飞行时间（ps 级）做组内等长，将物理 Skew 压缩到最小以留足 Timing 裕量。' },
    ],
    pitfalls: [
      '把单向驱动信号延时与“发送时钟 + 返回数据”的往返总飞行延时混为一谈，导致高速 Compare Strobe 采在前一个周期的旧数据上。',
      '忘记在双向 IO 切换（Driver → Compare）之间插入足够的 Turnaround 死区，造成 ATE 驱动器与 DUT 输出硬顶冲突误报且损伤引脚。',
    ],
    practiceTask: '完成实训《数字测试向量》：计算含夹具偏斜的有效 Setup 时间与最早安全 Strobe 时刻，并依据 Shmoo 扫描异常定界故障原因。',
    references: [
      { title: 'NI Digital Pattern Editor · Timing Formats, Strobes & Shmoo Plots', url: 'https://www.ni.com/docs/en-US/bundle/digital-pattern-editor/page/timing.html' },
    ],
  },
  {
    id: 's7-5',
    stageId: 'stage-7',
    code: '7.5',
    title: 'ATE 通道校准：零点/增益校准面、TDR Deskew 与重复性',
    durationMin: 35,
    difficulty: '实战',
    summary:
      '阐明校准参考面（仪器端 vs 载板针尖）的工程差异，推导直流两点零点/增益校正、TDR 反射法皮秒级 Deskew 偏斜对齐，以及基于重复性（σ）与不确定度的测试护带（Guardband）制定。',
    objectives: [
      '建立清晰的校准面概念，解释为什么机台内部自校准不能替代载板级（Loadboard）端到端校准',
      '执行直流两点校准公式推导（扣除零点偏置与增益斜率误差）并验证校准残差',
      '掌握 TDR（时域反射计）开路全反射往返延时除以 2 的单程走线延时提取与 Deskew 偏斜补偿计算',
      '区分系统误差（可校准消除）与随机重复性误差（需通过 σ 与 Guardband 防逃逸）',
    ],
    relatedCircuitIds: ['highspeed-termination', 'instrumentation-amp-bridge'],
    relatedCompositeId: 'comp-eth-rmii-qspi',
    concepts: [
      {
        title: 'DC 零点/增益校准面与两点校正推导',
        body: '每一级运放失调、基准温漂、继电器热电动势都会在通道上叠加偏移与比例误差。系统性误差靠校准系数消除，校准精度取决于校准标准器精度及校准参考面位置。',
        code: `校准阶段           | 校准参考面位置             | 能消除的误差                       | 仍残留的误差
-------------------+----------------------------+------------------------------------+------------------------------
机台内部自校       | 通道板卡边缘连接器         | 通道板 DAC/ADC 零点与增益漂移      | 载板走线压降、针座接触电阻
载板短/开/标准校准 | 载板 Socket / Pogo 针尖    | 含载板全链路直流与时间偏斜         | 随机噪声、温漂、插座重复插拔`,
        mechanism: [
          '两点线性校正模型：设理想输入 V_ref1 = 0.000 V 时通道原始读数 V_raw1 = +0.008 V（零点偏置 b = +8 mV）；输入精密基准 V_ref2 = 4.000 V 时读数 V_raw2 = +4.028 V。则实测增益斜率 m = (4.028 − 0.008) / 4.000 = 1.0050（+0.50% 增益正偏）。',
          '校正还原公式：V_cal = (V_raw − b) / m。若此后测得某 DUT 原始读数 2.018 V，校正真值 = (2.018 − 0.008) / 1.0050 = 2.0000 V！',
          '边界警示：两点线性校准无法消除非线性（INL）或温度大幅漂移引起的变化；高低温分选机必须核查室温与目标测试温区下的校准有效性与预热时间。',
        ],
        benchCheck: '校准完成后切勿用同一两个校准点自我验证，必须另选中间校验点（如 1.0 V、2.5 V）及负向校验点独立核查校准残差是否落入精度指标内。',
      },
      {
        title: 'TDR 反射法 Deskew 与重复性（σ）护带策略',
        body: '即使同一块载板，中心引脚与边缘引脚走线长度差 5 cm 就会产生约 300 ps 飞行延时差，直接吃掉高速接口的 Setup/Hold 窗口。',
        mechanism: [
          'TDR 开路反射原理：拆下 DUT 令插座针尖处于开路（Γ = +1），DCL 发送快沿阶跃脉冲，在发端同时记录发波时刻与反射回波时刻之差 Δt_RT。因为信号走了“去 + 回”两趟，单程精确飞行延时 t_pd = Δt_RT / 2！',
          'Deskew 对齐算例：通道 A 往返 TDR = 3.20 ns（单程 1.60 ns），通道 B 往返 TDR = 3.84 ns（单程 1.92 ns）。通道 B 比 A 慢了 Δt = 0.32 ns = 320 ps。校准引擎将通道 B 驱动提前 320 ps、比较延后 320 ps，使两根针尖在物理时空上对齐至 ±20 ps 内！',
          '重复性与护带（Guardband）：对同一块稳定金板重复测 30 次若标准差 σ = 0.40 mV，则 6σ 散布宽 = 2.40 mV。若器件规格窗 ±20 mV（总宽 40 mV），单机重复性占比 2.40 / 40 = 6.0%（<10% 合格），产线测试上下限须向内收紧护带（如 ±18.5 mV）以防止测量噪声放行不良品（Test Escape）。',
        ],
      },
    ],
    cadenceSteps: [
      { menuPath: 'Allegro PCB: Loadboard 等长报告与校准测试点规划', detail: '即使机台支持软件 TDR Deskew，仍须把同组通道长度差控制在机台 Deskew 硬件延时线量程之内（通常几 ns 级），并尽量保持过孔结构一致减少阻抗突变导致 TDR 边沿畸变。' },
    ],
    pitfalls: [
      '把 TDR 测得的“往返总时间”直接填进单程 Deskew 寄存器，导致偏斜反向翻倍（错补 2 倍！）。',
      '用单次读数合格宣称通道稳定，完全不做重复插拔与 30 次 σ 重复性评估。',
      '忽略预热时间（刚开机冷态校准），运行 30 分钟机箱升温 15 °C 后零点与时间全漂。',
    ],
    practiceTask: '完成实训《通道校准与偏斜》：完成直流两点反算校验、TDR 单程偏斜计算与重复性护带评审。',
    references: [
      { title: 'JCGM 100:2008 (GUM) Evaluation of Measurement Data & Uncertainty', url: 'https://www.bipm.org/en/publications/guides' },
      { title: 'NI PXIe-6570 Deskew and Calibration Architecture', url: 'https://www.ni.com/docs/en-US/bundle/pxie-6570-specs/page/specs.html' },
    ],
  },
  {
    id: 's7-6',
    stageId: 'stage-7',
    code: '7.6',
    title: '开短路与接触检测（OS Continuity）：激励方向、限值与定界',
    durationMin: 35,
    difficulty: '实战',
    summary:
      '作为每颗芯片测试流程的第 1 项必测项目，剖析利用芯片内部 ESD 保护二极管完成开短路接触检测的物理方向、小电流限压保护准则，以及区分夹具/插座、载板与 DUT 失效的定界流程。',
    objectives: [
      '依据 CMOS 引脚内部上下双 ESD 钳位二极管结构，解释为何标准 OS 测试必须将 VDD 接地并注入负向小电流（−100~−500 µA）',
      '制定安全的电流激励与电压 Compliance 钳位限值，防止在开路/错放芯片时高压击穿或大电流触发寄生闩锁',
      '定量换算受污染探针接触电阻在 OS 读数上的附加压降，准确区分“接触高阻”“彻底开路”“硬短路”三类读数',
      '掌握“空插座测试 + 金板互换 + 分段隔离”三步法，快速把异常定界到夹具针床、载板还是 DUT 本体',
    ],
    relatedCircuitIds: ['esd-tvs-protect', 'adc-conditioning'],
    relatedCompositeId: 'comp-ate-prog-port',
    concepts: [
      {
        title: 'ESD 保护二极管物理回路与正确激励方向',
        body: '给芯片加主电源上电之前，ATE 第一步永远是跑 Open/Short（Continuity）测试：不给芯片供电，而是利用几乎每颗 CMOS 引脚标配的内部 ESD 保护二极管作为“免费在片探针”，在毫秒内筛出针床虚接、焊盘桥连与反放器件。',
        code: `检测项 / 场景       | 正确激励条件（所有 VDD 接 0 V）         | 正常读数窗          | 异常读数与机理判读
--------------------+-----------------------------------------+---------------------+------------------------------------
下二极管 OS (对GND) | I_FORCE = −200 µA, V_CLAMP = −2.00 V    | −0.90 V ~ −0.30 V   | −2.00 V(钳位)=开路；≈0 V=对地短路
上二极管 OS (对VDD) | I_FORCE = +200 µA, V_CLAMP = +2.00 V    | +0.30 V ~ +0.90 V   | 5V容忍/开漏脚无上管→跳正钳位属正常
脏探针高接触阻      | I_FORCE = −200 µA, R_contact = 1.5 kΩ   | 偏负至 −0.92 V      | V = −0.62 − 0.2mA×1.5k = −0.92 V
引脚间短路 (Shorts) | 仅待测脚加 −200 µA，其余全部脚接 0 V    | 仍为二极管压降      | 跌近 0 V 说明与相邻已接地引脚连锡`,
        mechanism: [
          '为什么用负向电流（−100 µA ~ −500 µA）？将所有电源脚与地脚强制拉至 0.00 V 后，对被测引脚抽走 −200 µA（Sink），电流路径为 GND → 下方 ESD 保护二极管正偏 → DUT 引脚 → 探针 → PMU。正常完好的硅片下二极管呈现稳定压降 −0.55 V ~ −0.70 V！',
          '为什么必须严控小电流与 ±1.5~2.0 V 电压钳位？电流过大（如 >10 mA）极易触发 CMOS 衬底寄生 SCR 闩锁烧毁芯片，甚至直接烧断细金键合线；电压钳位限制在 ±2.0 V 则确保开路引脚绝不承受超耐压电击。',
          '为什么 5 V 容忍引脚（FT Pin）或部分高压模拟脚不能盲跑正向对 VDD 的 OS？因为这类引脚为了允许信号高于 VDD，设计上故意省略了接向 VDD 的上 ESD 二极管（改用对地回滞钳位），跑 +200 µA 会直接顶到 +2.0 V 误报开路！',
        ],
        whyNotSimple: '直接用万用表电阻档或随意加 +3.3 V 上电不仅无法区分接触不良和硅片开路，还会在脚位桥连短路时直接烧毁好夹具或触发闩锁损坏样片。',
        benchCheck: '严禁把 OS 电流盲目调大来“冲破氧化膜”（高电流会损伤细金线与精密输入级）；高阻脏针应停机清洗/更换 Pogo 针并用金板复测确认回落至 −0.62 V 附近。',
      },
      {
        title: '三步定界法：夹具 Pogo vs 载板 vs DUT',
        body: '量产现场报出大面积 OS FAIL 时，胡乱调松判定上下限是绝对大忌，必须用严格排除法在 5 分钟内定界责任域。',
        mechanism: [
          '第 1 步（空插座测试 — 不放任何 DUT）：对全引脚重跑 OS。正常空插座每一脚都必须干脆顶到 −2.00 V 开路钳位！若某脚在空插座状态下竟读出 −0.004 V（短路）或 −0.65 V（漏电），100% 定界为载板连锡、继电器粘连或插座底部锡渣，与 DUT 无关！',
          '第 2 步（换入已知良好金板/金片 Golden Unit）：若同一批不同工位中仅固定某工位固定某脚报 −2.00 V（开路）或 −0.95 V（高阻），且金片放上去照样报该脚 FAIL，100% 定界为该脚 Pogo 针弯曲/卡滞/氧化或载板断线。',
          '第 3 步（金片全 PASS、仅待测批异常）：把异常 DUT 旋转/换至良工位复测，若故障随芯片走，则确认属于 DUT 封装焊球虚焊、内部键合线断线或 ESD 击穿。',
        ],
      },
    ],
    cadenceSteps: [
      { menuPath: 'OrCAD / Allegro: Loadboard 针床测试点与可维护 Pogo 套管布局', detail: '为所有电源与关键信号预留独立接触校验路径，并在载板装配图清晰标注每根 Pogo 的插座物理脚号与通道映射表。' },
    ],
    pitfalls: [
      '跑 OS 时忘记先将 DUT 的 VDD 电源轨设回 0 V（带电状态跑 OS 不仅读数全乱，还会把负电流直接与供电对冲损坏芯片！）。',
      '发现单脚偶发 −0.95 V 脏针高阻不洗针，反而把下限从 −0.90 V 放宽到 −1.50 V，结果把半虚焊不良品全放流出货。',
      '对无上 ESD 二极管的 5V-Tolerant/漏极开路引脚盲目套用正向 OS 模板导致全批次误报开路。',
    ],
    practiceTask: '完成实训《开短路与接触检测》：计算脏针接触电阻偏移与桥连短路读数，并按空插座/金片证据完成故障定界。',
    references: [
      { title: 'Keithley / Tektronix Semiconductor Continuity (Open/Short) Testing Guide', url: 'https://www.tek.com/en/documents/application-note/contact-check-and-continuity-testing' },
      { title: 'ADI AD5522 Continuity Testing with Integrated PPMU', url: 'https://www.analog.com/en/products/ad5522.html' },
    ],
  },
];

export const ATE_DIGITAL_DEEP_DIVES: Record<string, LessonDeepDive> = {
  's7-1': {
    coreMechanism: 'PE/DCL 在单根高速数字通道上复用 50 Ω 驱动、双门限比较与 VCOM 二极管桥主动负载，所有电平与三态判据必须通过源阻分压与主动负载电流方向定量推算。',
    keyQuestions: [
      { q: '为什么 DCL 驱动 3.0 V 给开路 CMOS 脚能得到 3.0 V，一接 50 Ω 终端却掉成 1.5 V？', a: '因为 DCL 输出级串联 50 Ω 匹配电阻：开路末端全反射使半幅入射波翻倍还原 3.0 V，而 50 Ω 终端完全吸收无反射，形成 50 Ω 对 50 Ω 的 1:1 分压。' },
      { q: 'DUT 输出高电平时主动负载到底是在拉电流还是灌电流？', a: '当 V_DUT > VCOM 时，二极管桥从 DUT 向外抽走恒定电流 IOH（灌入 ATE），以此检验 DUT 输出级的拉电流驱动内阻。' },
    ],
    inRealBoard: 'ATE 高速通道卡将多片 ADATE320/309 围绕中心连接器扇出 50 Ω 等长线，并与 PPMU 切换继电器紧密协同。',
    benchChecklist: ['先空针床跑 DCL 内部自环核对 VIH/VIL 与 VOH/VOL', '验证 50 Ω 终端与开路两档摆幅折半规律', 'Hi-Z 态开主动负载核对针尖电位精确等于 VCOM'],
    relatedCircuitIds: ['hysteresis-comparator', 'highspeed-termination'],
    relatedCompositeId: 'comp-ate-prog-port',
  },
  's7-2': {
    coreMechanism: 'DPS 靠四线 Remote Sense 把稳压反馈点移至 DUT 焊盘消除载流压降，同时靠 DPS 板端 100 Ω R_FS 保护电阻在 Sense 断针时安全退化而非过压炸毁被测芯片。',
    keyQuestions: [
      { q: '去掉 Force 与 Sense 之间的 100 Ω 保护电阻会发生什么？', a: '一旦 Sense 探针开路，误差放大器看到 0 V 反馈立即将功放顶到最高供电轨，瞬间过压烧毁 DUT。' },
      { q: 'DUT 焊盘挂 470 µF 超低 ESR 电容时 DPS 为什么会报过流或振荡？', a: '上电斜率过快产生 I=C·dV/dt 浪涌触及 I_CLAMP，同时大电容引入低频主极点削弱相位裕度，需放慢斜率并切高容补偿档。' },
    ],
    inRealBoard: '精密 DPS 板卡（如 AD5560 架构）每通道独立引出 Force_H/L 与 Sense_H/L，并严格在零电流下切换 Force 机械继电器。',
    benchChecklist: ['带 1 A 假载同步对比 Force 端与 DUT 焊盘压差', '核查 DPS 功放输出上限高于 V_SET + 路径满载压降', '按 C_DUT 容值匹配补偿档并用示波器核对软启无振铃'],
    relatedCircuitIds: ['power-sequencing', 'classab-cap-load-drive'],
    relatedCompositeId: 'comp-redundancy-efuse-wdt',
  },
  's7-3': {
    coreMechanism: '四象限 PMU 明确区分 Source/Sink 方向，二、四象限吸收功率时线性功放管承受“输出电压 + 反向电源轨”双重压差，热耗常达 DUT 功率数倍，且任何读数必须先检查 Compliance 标志。',
    keyQuestions: [
      { q: '同样 5 V / 100 mA，为什么 Q4 Sink 比 Q1 Source 发烫得多？', a: '±12 V 供电下，Q1 源出压差仅 12−5=7 V（0.7 W）；Q4 吸收时电流流向 −12 V 轨，压差达 5−(−12)=17 V（1.7 W），热耗翻倍以上！' },
      { q: 'FIMV 设 10 mA、限压 3.3 V 测开路脚时为什么不能用 3.3 V / 10 mA 算阻值？', a: '触发电压 Compliance 后电流环已退出控制，实际电流远小于 10 mA，必须读取实测电流与 Compliance 标志。' },
    ],
    inRealBoard: '四象限 SMU/PPMU 输出级紧贴大型散热片或风道，多量程切换采用先归零再换档序列并配 Guard 屏蔽。',
    benchChecklist: ['先核对正负电压电流符号约定与测试程序一致', '按最坏 Q2/Q4 吸收压差校核功率管结温与 SOA', '强制测试代码在每次测量后检查 Compliance Flag'],
    relatedCircuitIds: ['constant-current-source', 'classab-cap-load-drive'],
    relatedCompositeId: 'comp-precision-ccs-eload',
  },
  's7-4': {
    coreMechanism: '数字测试向量以周期、波形格式（NRZ/RZ/RO）与 Drive/Compare Strobe 编排时序，必须扣除载板往返飞行延时与偏斜，并用二维 Shmoo 图剥离时序、电平与硬逻辑失效。',
    keyQuestions: [
      { q: '为什么低频全过、提频就 FAIL 时不能盲目加高供电？', a: '需先扫 Compare Strobe 时刻做 Shmoo：若推迟 Strobe 即变 PASS，本质是往返延时或 DUT t_co 边界问题而非电平问题。' },
      { q: 'Window Strobe 相比 Edge Strobe 的不可替代价值是什么？', a: 'Window Strobe 连续监测整个采样窗，能抓出边沿瞬间刚好合格但窗内存在串扰毛刺或过早失效的隐患芯片。' },
    ],
    inRealBoard: '高速载板把时钟与数据组按飞行时间 ps 级等长，并在双向 IO 向量中预留明确 Turnaround 保护拍。',
    benchChecklist: ['降频确认纯逻辑功能无误后再做全速时序扫频', '核实数据/时钟 Skew 扣除后的有效 Setup/Hold 余量', '用 Shmoo（时间 vs VOH/VDD）定界失效物理机制'],
    relatedCircuitIds: ['spi-flash-jtag', 'highspeed-termination'],
    relatedCompositeId: 'comp-eth-rmii-qspi',
  },
  's7-5': {
    coreMechanism: 'ATE 校准必须落地到载板针尖校准面：直流靠两点零点/增益校正消除系统偏差，时间靠开路 TDR 往返延时除以 2 完成皮秒级 Deskew，随机重复性 σ 则决定产线护带宽度。',
    keyQuestions: [
      { q: '为什么 TDR 测出两通道回波差 640 ps，单程 Deskew 只能补 320 ps？', a: '开路反射信号走完了“发送去程 + 反射回程”两趟物理路径，真实单程飞行时间差正好是往返差的一半。' },
      { q: '系统误差和随机重复性误差处理方式有何根本区别？', a: '系统误差（偏置/斜率/固定偏斜）可通过校准系数扣除；随机误差（噪声/插拔散布 σ）无法靠单次校准消除，必须降噪并在测试限值中留足护带。' },
    ],
    inRealBoard: '量产 ATE 机台定期使用溯源标准载板与短路/开路校准件，完成充分预热后刷新各通道校准表并留存 σ 趋势图。',
    benchChecklist: ['校准后务必用独立中间点校验残差而非只复测校准端点', '核对 TDR 波形中无大阻抗凹坑后再提取单程 Deskew', '对金板连续测 30 次计算 6σ 确认测量系统能力（%GR&R < 10%）'],
    relatedCircuitIds: ['highspeed-termination', 'instrumentation-amp-bridge'],
    relatedCompositeId: 'comp-eth-rmii-qspi',
  },
  's7-6': {
    coreMechanism: 'OS 接触检测在所有 VDD 接地状态下注入小幅负电流（−100~−500 µA）并限压 ±2 V，正偏芯片内部下 ESD 二极管读出 −0.6 V 压降，再凭空插座与金片交叉定界夹具、载板与 DUT。',
    keyQuestions: [
      { q: '为什么跑标准对地 OS 时必须先关掉 DUT 电源并把 VDD 接地？', a: '带电跑负向激励会与芯片内部供电冲突导致读数失真甚至诱发闩锁，VDD 接地则确保形成清晰可控的单一 ESD 二极管回路。' },
      { q: '空插座测试下某脚竟读出 −4 mV 说明什么？', a: '没有芯片存在却呈低阻短路，100% 锁定故障在载板连锡、继电器粘连或插座导电异物，绝不能错怪芯片。' },
    ],
    inRealBoard: '几乎所有半导体 ATE 测试程序都将 OS Continuity 排在首位，任何引脚失败立即中止后续大功率上电防止烧毁插座与 DUT。',
    benchChecklist: ['确认全部 VDD 处于 0 V 泄放态且合规电压钳在 ±2 V 内', '空插座全脚应干净触发钳位，排净载板/继电器硬短路', '出现 −0.9~−1.3 V 偏负高阻读数优先洗针/换针，严禁盲目放宽上限'],
    relatedCircuitIds: ['esd-tvs-protect', 'adc-conditioning'],
    relatedCompositeId: 'comp-ate-prog-port',
  },
};

// 12 balanced quiz questions for Stage 7 (3 each at answerIndex 0, 1, 2, 3; balanced option lengths)
export const ATE_DIGITAL_QUIZ: QuizQuestion[] = [
  {
    id: 'q7-1', stageId: 'stage-7', lessonId: 's7-1', tag: 'PE / DCL 驱动',
    question: '某 ATE DCL 驱动级源阻抗 50 Ω、设定 VIH = 3.00 V。若 DUT 引脚意外存在 150 Ω 对地电阻，忽略线损时 DUT 焊盘电压约为多少？',
    options: ['2.25 V（50 Ω 与 150 Ω 分压）', '3.00 V（源阻对直流分压无影响）', '1.50 V（任何负载下幅度必然减半）', '0.75 V（绝大部分电压落在负载上）'],
    answerIndex: 0,
    explanation: 'DCL 50 Ω 源端阻抗与 150 Ω 负载串联分压：V_DUT = 3.00 × 150 / (50 + 150) = 2.25 V。仅在开路高阻负载时终端全反射才还原满幅 3.00 V。',
  },
  {
    id: 'q7-2', stageId: 'stage-7', lessonId: 's7-1', tag: '主动负载与 Hi-Z',
    question: '开启 DCL 主动负载（VCOM = 1.50 V，IOH = IOL = 4 mA）且比较门限 VOH = 2.40 V、VOL = 0.80 V。若 DUT 处于正常高阻三态且漏电 < 5 µA，针尖电压与比较判定应为？',
    options: ['拉升至 3.30 V 并判定为高电平 H', '拉低至 0.00 V 并判定为低电平 L', '稳定在 1.50 V 并判定为中带 Z', '在 0.80 V 与 2.40 V 之间持续自激'],
    answerIndex: 2,
    explanation: 'DUT 处于 Hi-Z 且漏电远小于 4 mA 时，二极管桥把节点钳位在 VCOM = 1.50 V，恰好位于 VOL(0.80 V) 与 VOH(2.40 V) 之间，双门限比较器准确判为中带 Z。',
  },
  {
    id: 'q7-3', stageId: 'stage-7', lessonId: 's7-2', tag: 'DPS Remote Sense',
    question: '在 DPS 通道板端跨接 100 Ω 保护电阻 R_FS（FORCE_H↔SENSE_H）的最主要工程意义是什么？',
    options: ['用来并联分担 50% 以上主负载电流', 'Sense 探针断线时维持本地闭环防过压炸 DUT', '用来增大输出阻抗以压低高频纹波', '替代载板去耦电容直接稳定电源环路'],
    answerIndex: 1,
    explanation: '若无 R_FS，SENSE_H 一旦断针会导致误差放大器看到 0 V 反馈并将功放拉满正轨烧毁 DUT；有了 100 Ω R_FS，断针后反馈安全退化至本地 FORCE 端，仅产生欠压跌落而绝不过压。',
  },
  {
    id: 'q7-4', stageId: 'stage-7', lessonId: 's7-2', tag: 'DPS 压差与容性',
    question: 'DPS 设定 1.80 V、负载 1.50 A，串联 R_SH + Force/Return 总路径阻抗 0.40 Ω。正常四线远端采样时，DPS 内部功放至少需输出多少电压？',
    options: ['1.80 V（远端采样会自动消除功放压降需求）', '1.20 V（路径阻抗使功放输出电压降低）', '2.10 V（仅需补偿正端一半路径阻抗压降）', '2.40 V（须叠加 0.60 V 全回路压降余量）'],
    answerIndex: 3,
    explanation: '全载流回路压降 ΔV = 1.50 A × 0.40 Ω = 0.60 V，故功放输出必须抬升至 1.80 + 0.60 = 2.40 V 才能在 DUT 端维持精确 1.80 V。',
  },
  {
    id: 'q7-5', stageId: 'stage-7', lessonId: 's7-3', tag: '四象限 PMU 热耗',
    question: '某 ±12 V 供电线性四象限 PMU 在第四象限（V_DUT = +5.0 V）吸收电流 I = −100 mA。忽略静态电流，PMU 内部输出管耗散功率约为多少？',
    options: ['1.70 W（承受 +5 V 至 −12 V 共 17 V 压差）', '0.50 W（等于被测端 5 V × 0.1 A 功率）', '0.70 W（按 +12 V 减 +5 V 共 7 V 计算）', '1.20 W（仅按负供电轨 12 V 压差估算）'],
    answerIndex: 0,
    explanation: '第四象限吸收电流时，电流从 +5.0 V 经下管流向 −12.0 V 负电源轨，输出管承受 V_CE = 5.0 − (−12.0) = 17.0 V，热耗 P = 17.0 × 0.10 = 1.70 W。',
  },
  {
    id: 'q7-6', stageId: 'stage-7', lessonId: 's7-3', tag: 'PMU Compliance',
    question: 'FIMV 模式强制 +10 mA、限压 Compliance = +3.30 V，测试一只 10 kΩ 开路/高阻引脚。读回电压 3.30 V 且置位钳位标志，此时真实流过引脚的电流为？',
    options: ['10.0 mA（强制电流模式始终保持设定值）', '0.00 mA（触发钳位会立即物理切断通路）', '0.33 mA（受 3.30 V 钳位，由 3.30 V/10 kΩ 决定）', '3.30 mA（等于限压值按默认 1 kΩ 折算）'],
    answerIndex: 2,
    explanation: '触发电压 Compliance 后电压环接管将节点锁在 3.30 V，此时实际电流退为 I = 3.30 V / 10 kΩ = 0.33 mA，程序绝不可仍按设定 10 mA 反算阻抗。',
  },
  {
    id: 'q7-7', stageId: 'stage-7', lessonId: 's7-4', tag: '数字向量 Setup',
    question: '时钟边沿设在 10.0 ns（路径偏斜 −0.4 ns），数据 NRZ 边沿设在 2.0 ns（路径偏斜 +0.8 ns）。到达 DUT 焊盘的有效建立时间 t_su 是多少？',
    options: ['8.0 ns（直接用 10.0 − 2.0 忽略偏斜）', '6.8 ns（9.6 ns 时钟减去 2.8 ns 数据）', '9.2 ns（两条路径偏斜相加放大裕量）', '7.6 ns（仅扣除时钟负偏斜不计数据偏斜）'],
    answerIndex: 1,
    explanation: '有效时钟到达时刻 10.0 − 0.4 = 9.6 ns，有效数据到达时刻 2.0 + 0.8 = 2.8 ns，故有效建立时间 t_su = 9.6 − 2.8 = 6.8 ns。',
  },
  {
    id: 'q7-8', stageId: 'stage-7', lessonId: 's7-4', tag: 'Shmoo 二维诊断',
    question: '某高速输出脚在 50 MHz 向量测试中报 FAIL，仅把 Compare Strobe 时刻延后 2 ns 即全部转为 PASS，降低 VOH 却无改善。最可能的原因是？',
    options: ['针床接触电阻过高导致输出幅度严重不足', '芯片引脚内部彻底断线或对地硬短路', '供电电源欠压触发芯片逻辑完全死锁', 'DUT 传播延时偏慢或载板回程延时未补足'],
    answerIndex: 3,
    explanation: '仅调整采样时刻即可恢复全 PASS 说明逻辑与高低电平幅值完好，属于典型的传播延时/往返飞行时间超前采样问题。',
  },
  {
    id: 'q7-9', stageId: 'stage-7', lessonId: 's7-5', tag: 'TDR Deskew 校准',
    question: '在空插座开路态下用 TDR 测得通道 A 往返反射时间 3.20 ns，通道 B 为 3.84 ns。两通道针尖处的真实单程时间偏斜是多少？',
    options: ['320 ps（往返反射差 640 ps 除以 2）', '640 ps（直接取两次 TDR 读数之差）', '1280 ps（驱动与比较相加需乘以 2）', '160 ps（还需再除以四线平均系数）'],
    answerIndex: 0,
    explanation: 'TDR 开路全反射测量的是信号去程加回程的总耗时，单程飞行时间差 Δt_pd = (3.84 − 3.20) / 2 = 0.32 ns = 320 ps。',
  },
  {
    id: 'q7-10', stageId: 'stage-7', lessonId: 's7-5', tag: 'DC 校准与护带',
    question: '某通道在 0.000 V 输入读 +0.008 V，在 4.000 V 标准输入读 +4.028 V。线性两点校准后，原始读数 2.018 V 对应的校准电压为？',
    options: ['2.010 V（仅减去 8 mV 零点偏置即可）', '2.008 V（仅按增益比例缩放不减零点）', '2.000 V（先减 8 mV 再除以增益 1.005）', '1.990 V（叠加双倍零点偏置做保守护带）'],
    answerIndex: 2,
    explanation: '实测增益 m = (4.028 − 0.008) / 4.000 = 1.005，校准还原 V_cal = (2.018 − 0.008) / 1.005 = 2.0000 V。',
  },
  {
    id: 'q7-11', stageId: 'stage-7', lessonId: 's7-6', tag: 'OS 接触检测机理',
    question: '执行 CMOS 引脚对地 Open/Short 接触检测时，将全部 VDD 设为 0 V 并强制 −200 µA、限压 −2.00 V。若某针受污染接触阻达 1.5 kΩ（健康下二极管 −0.62 V），读数约为？',
    options: ['−0.62 V（小电流下接触电阻压降可忽略）', '−0.92 V（二极管 −0.62 V 叠加 −0.30 V）', '−0.32 V（接触电阻抵消部分二极管压降）', '−2.00 V（只要有接触阻必然直接打到钳位）'],
    answerIndex: 1,
    explanation: '−200 µA 流经 1.5 kΩ 接触电阻产生额外 −0.30 V 压降，叠加下 ESD 二极管 −0.62 V 后总读数为 −0.92 V，越过典型 −0.90 V 上限提示脏针/高阻接触。',
  },
  {
    id: 'q7-12', stageId: 'stage-7', lessonId: 's7-6', tag: 'OS 故障定界',
    question: '量产中某工位第 7 脚频繁报 OS 短路（−4 mV）。取出 DUT 在空插座状态下复测该脚仍读出 −4 mV，正确的定界结论与处置是？',
    options: ['该批次 DUT 封装内部第 7 脚批量击穿', 'OS 负向电流设得太小需增大至 −10 mA', '把下限门限调低至 −1 mV 后继续量产', '故障在载板、继电器或插座，停机排查硬件'],
    answerIndex: 3,
    explanation: '无芯片的空插座状态下正常引脚必须触及 −2.00 V 开路钳位；仍测得 −4 mV 证明短路路径存在于载板连锡、继电器粘连或插座底部异物，与 DUT 无关。',
  },
];
