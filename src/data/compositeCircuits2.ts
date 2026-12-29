import type { CompositeCircuit } from '../types';

/**
 * Second batch of 6 integrated multi-module engineering subsystem schematics (SYS-07 ~ SYS-12).
 * Completes the 12-sheet curriculum covering industrial DI/DO, high-reliability power supervision,
 * precision constant-current / e-load loops, wide-range USB-PD 4-switch buck-boost,
 * high-speed QSPI + Ethernet RMII PHY, and offline isolated AC-DC flyback power supplies.
 */
export const COMPOSITE_CIRCUITS_2: CompositeCircuit[] = [
  /* =========================================================================
   * 7. 07_PLC_DIDO — Industrial Isolated DI-DO & Inductive Load Driver Channel
   * ========================================================================= */
  {
    id: 'comp-plc-dido-isolated',
    code: 'SYS-07',
    sheetName: '07_PLC_DIDO.SCH',
    domain: '工业隔离 DI/DO 与感性驱动',
    difficulty: '工业高频',
    title: '工业 PLC / ATE 隔离 DI-DO 开关量与感性驱动通道合图',
    subtitle: '工业控制板与 ATE 治具最高频、也最容易烧的页面：双向光耦输入 + 继电器/PhotoMOS + 快断续流 + RC 吸收',
    summary:
      '真实工业板卡的开关量通道同时面临两大残酷现实：输入端要扛住现场 24V 接线反接、NPN/PNP 混接与长线强电磁抖动；输出端要驱动电磁阀、继电器、接触器等大感性负载，关断瞬间反向电动势轻松冲破上百伏击穿晶体管并烧蚀触点。本合图把完整隔离 DI 输入链与隔离 DO 感性驱动链上下并行呈现在一张图上。',
    partCount: 23,
    combinedCount: 5,
    blindReadStrategy: [
      '先找隔离边界。上排 U1 把现场输入传到 MCU，下排 U3 把控制指令传到现场。左边参考 GND，右下驱动级参考 FLD_GND。右上 J1 的 COM 随传感器输出类型选择，不能默认接地。',
      '上半条 DI 从右向左读。J1 两端并联双向 TVS D1，R1 串入输入，C1 跨接 U1 的两颗反并联 LED。副边由 R2 上拉，经施密特反相器 U2 送入 MCU。',
      '看下半条 DO（数字输出）从左向右读：MCU → 隔离驱动 U3 → 低边 NMOS（Q1，带 G 极下拉防开机误吸合）→ 继电器线圈 K1（并接 D3 续流 + D4 稳压管快断钳位）→ 最右侧触点并 RC 吸收网络（R_SN/C_SN）与端口 TVS/保险丝出 J2。',
      '盯住两个“老工程师才知道”的细节：一是 K1 线圈旁为什么比教科书多了一颗反向串联的稳压管 D4（加速释放防触点粘连）；二是触点端为什么并着 R_SN/C_SN（专灭感性拉弧）。',
    ],
    subBlocks: [
      {
        id: 'blk-di-in',
        tag: '模块 A',
        title: '24V 双向输入限流与滤波',
        refdes: ['J1 (DI/COM)', 'D1 (TVS)', 'R1 (限流)', 'C1 (抗扰)'],
        role: '将外部 24V 开关量转为安全稳定的 LED 驱动电流，同时滤除长线干扰与静电浪涌。',
        principle:
          'R1 限制稳态 LED 电流。假设 DI 与 COM 的压差幅值为 24V、LED 正向压降为 1.2V，则 I_F≈22.8V/4.7kΩ≈4.85mA，R1 耗散约 0.111W。C1 在 LED 导通前与 R1 形成低通，仍需按输入波形验证抗干扰能力。',
        linkedCircuitId: 'esd-tvs-protect',
      },
      {
        id: 'blk-di-opto',
        tag: '模块 B',
        title: '双向光耦隔离与施密特整形',
        refdes: ['U1 (PC814)', 'R2 (上拉)', 'C2', 'U2 (74LVC1G14)'],
        role: '电气隔离现场高压并同时兼容 NPN/PNP 接法，再把缓慢边沿整成陡峭方波。',
        principle:
          'PNP 传感器向 DI 供电，COM 接 0V，电流从 DI 经 R1、U1 流向 COM。NPN 传感器将 DI 拉低，COM 接 +24V，电流从 COM 经 U1 的另一颗 LED、R1 流向 DI。两种接法中，正向导通的 LED 都把另一颗的反向电压限制在约一个正向压降。',
        linkedCircuitId: 'opto-iso',
      },
      {
        id: 'blk-do-drv',
        tag: '模块 C',
        title: '隔离驱动与低边开关',
        refdes: ['U3 (PC817)', 'R3 (栅阻)', 'R4 (下拉)', 'Q1 (NMOS)'],
        role: '由 U3 隔离 MCU 指令，通过 Q1 驱动 K1 的 24V 线圈。',
        principle:
          'U3 截止时 R4 下拉 Q1 栅极。U3 导通时从 12V 驱动轨经 R3 抬高栅极，Q1 接通线圈回路。改用光继电器切换信号时，须单独校核常开或常闭状态、负载电压和导通压降。',
        linkedCircuitId: 'nmos-lowside',
      },
      {
        id: 'blk-do-relay',
        tag: '模块 D',
        title: '继电器线圈续流与快断钳位',
        refdes: ['K1 (线圈)', 'D3 (续流)', 'D4 (稳压管)', 'LED1'],
        role: '在 Q1 关断瞬间为线圈磁能提供泄放回路保护 Q1，同时加速磁场衰减以保护触点寿命。',
        principle:
          '若仅并一颗普通二极管 D3，线圈电流按极低正向压降缓慢衰减，导致衔铁释放迟缓、触点在低速分离时严重拉弧烧结。反向串联一颗稳压管 D4 抬高续流回路钳位电压，既把 Q1 漏极峰值压在 V_DSS 安全区内，又让电流衰减速率 di/dt = V_clamp / L 提升数倍实现利落断开。',
        linkedCircuitId: 'relay-snubber-photomos',
      },
      {
        id: 'blk-do-snub',
        tag: '模块 E',
        title: '触点 RC 吸收与端口防护',
        refdes: ['R_SN', 'C_SN (安规 X2)', 'D5 (TVS)', 'F1', 'J2'],
        role: '吸收外部交流/直流感性负载（如电磁阀、接触器）断开时的触点拉弧能量并防短路。',
        principle:
          '触点刚分开的微秒内间隙极窄，感性负载反冲高压极易击穿空气形成电弧并辐射强 EMI。并联的 C_SN 吸收瞬态能量限制 dv/dt，串联电阻 R_SN 限制触点再次闭合时 C_SN 的瞬间放电电流，防止反向把触点焊死。',
        linkedCircuitId: 'esd-tvs-protect',
      },
    ],
    traces: [
      {
        id: 'tr-di-sense',
        label: 'DI 双向输入与整形链',
        kind: 'control',
        summary: '现场 24V 传感器信号如何安全跨过隔离带变成干净 MCU 电平。',
        pathChain: ['J1 (DI / COM)', 'D1 并联防护', 'R1 限流、C1 并联滤波', 'U1 双向光耦', 'R2 上拉', 'U2 施密特整形', 'MCU_DI'],
        highlightBlockIds: ['blk-di-in', 'blk-di-opto'],
        steps: [
          'DI 与 COM 无压差时，U1 截止，R2 把 U2 输入拉至约 3.3V，反相后的 MCU_DI 为低。',
          '任一极性使 U1 获得足够 LED 电流时，副边拉低 U2 输入。电压低于施密特下降阈值后，MCU_DI 变高。两个测点都以逻辑侧 GND 为参考。',
        ],
      },
      {
        id: 'tr-do-on',
        label: 'DO 激励吸合驱动链',
        kind: 'power',
        summary: '主控指令驱动继电器线圈吸合接通外部负载。',
        pathChain: ['MCU_DO', 'U3 隔离耦合', 'R3 → Q1.G (低阻导通)', '+24V_FLD → K1 线圈 → Q1 → FLD_GND', '触点闭合驱动 J2'],
        highlightBlockIds: ['blk-do-drv', 'blk-do-relay', 'blk-do-snub'],
        steps: [
          'MCU 输出有效后，U3 导通将 Q1 栅极抬至手册规定的低 R_DS(on) 驱动电压使 Q1 充分增强进入欧姆区，K1 线圈得电建立磁场吸合触点。',
          '同步点亮的 LED1 直观反映线圈实际得电状态，方便现场排查是软件未输出还是触点坏。',
        ],
      },
      {
        id: 'tr-kickback',
        label: '关断反电动势快断钳位链',
        kind: 'fault',
        summary: 'Q1 瞬间关断时线圈磁能与触点拉弧的泄放去向。',
        pathChain: ['Q1 关断', 'K1 产生下正上负反压', 'D3 正偏 + D4 齐纳击穿', 'V_D(Q1) = 24V + V_Z + V_F', '磁能快速耗散', '触点 R_SN/C_SN 抑弧'],
        highlightBlockIds: ['blk-do-drv', 'blk-do-relay', 'blk-do-snub'],
        steps: [
          '线圈电流不能突变，迫使 K1 下端电位猛冲高于 +24V_FLD，直到同时跨过 D3 正向压降与 D4 稳压值后形成闭环泄放。',
          '与此同时外部感性负载在 J2 断开瞬间的拉弧能量被 C_SN 与 R_SN 就地吸收转为微量热能。',
        ],
      },
    ],
    interfaceTraps: [
      {
        boundary: '模块 B（U1 副边）↔ MCU 引脚',
        glueParts: '上拉电阻 R2 与光耦老化 CTR 衰减',
        whyNeeded: '光耦经过数年高温工作后电流传输比 CTR 会大幅衰退，副边拉低能力变弱。',
        ifIgnored: 'R2 太小会增加所需下拉电流。若 U1 无法把 U2 输入拉到下降阈值以下，MCU_DI 可能一直为低。',
      },
      {
        boundary: '模块 C（Q1）↔ 模块 D（D3/D4）',
        glueParts: 'D4 稳压值 V_Z 配合 Q1 的 V_DSS',
        whyNeeded: '关断瞬间 Q1 漏极峰值电压等于 V_FLD(max) + V_Z + V_F(D3)。',
        ifIgnored: '若漏画 D3 瞬间击穿 Q1；若 V_Z 选得过高使峰值超过 Q1.V_DSS，每次关断都会让 Q1 反复雪崩直到击穿短路（继电器永远吸死不放）。',
      },
      {
        boundary: '模块 E（触点）↔ 高阻负载',
        glueParts: 'C_SN 在触点断开时的微小交流漏电流',
        whyNeeded: 'RC 吸收网络在触点断开后仍跨接在触点两端，交流下呈容抗通道。',
        ifIgnored: '若外部接的是极低功耗高阻负载（如 LED 指示灯或 PLC 输入），经 C_SN 的微小交流漏电流可能导致负载关不彻底、微亮或误触发。',
      },
    ],
    debugOrder: [
      '先断电并确认电容放电。核对 J1 的 DI、COM 与实装 U1 的完整料号和引脚，确认双向输入、D1 极性、C1 无极性、R1 限流和功耗。万用表跨隔离域读到 OL 仅表示超量程，不能据此确认绝缘合格。',
      'DI 先做纸面练习。分别画出 PNP、NPN 导通时的电流路径，标出点亮的 LED 与另一颗的反向电压，再预测 U2 输入和输出。实装物料、极性保护、接法或限流有任一项未确认时，停止上电，禁止用反接 24V 试料。',
      'DO 读图时先断开外部负载。复位时预期 Q1 的 V_GS 接近 0V，线圈不吸合。分析关断波形时以 FLD_GND 为参考，核对峰值与 Q1 耐压余量，避免用接地探头跨接隔离域。',
    ],
  },

  /* =========================================================================
   * 8. 08_PWR_SUPV — Dual-Redundant OR-ing + eFuse + Window Supervisor & WDT
   * ========================================================================= */
  {
    id: 'comp-redundancy-efuse-wdt',
    code: 'SYS-08',
    sheetName: '08_PWR_SUPV.SCH',
    domain: '冗余热切、eFuse 与看门狗',
    difficulty: '整板实战',
    title: '高可靠双电源冗余 OR-ing + 电子保险丝 eFuse + 窗口监控看门狗整图',
    subtitle: '工业主机、服务器与 ATE 底板高可靠守护层：主备无感热切换 + 缓启动限流 + 过欠压封锁 + 外部硬件喂狗',
    summary:
      '对 24 小时不能停机、或单块价值数万元的 ATE 核心板来说，单靠一颗普通保险丝远远不够：主电源突然掉电要能零中断切到备电源；热插拔大电容要靠缓启动防止拉塌母线；供电偏高或偏低都要立刻锁死复位；软件死机跑飞必须由独立外部硬件看门狗强制重启。本合图把整套高可靠电源守护链完整串联。',
    partCount: 22,
    combinedCount: 5,
    blindReadStrategy: [
      '从两路 12V 电源出发，U1 与 U2 分别驱动 Q1 与 Q2。两路各经过一颗 NMOS 汇合为 V_OR，再经电子保险丝 U3 得到 V_BUS_SAFE。',
      '下半条是「监控与时序神经网」：从 V_BUS_SAFE 引出三电阻分压链（R1/R2/R3）送入双窗口比较器 U4A/B，实时盯住电压是否越出 [V_UV, V_OV] 合法窗口。',
      '向右继续看神经网汇合：窗口合格信号经 RC 延时链（U5）控制后级多轨使能；最右侧独立看门狗芯片 U6 一只手盯住主控电源，另一只手等 MCU 的周期性 WDI 喂狗脉冲，一旦超时立刻拉低 WDT_RST# 强行重启主控。',
      '记住关键调试跳线 JP_WDT：软件烧录与单步断点调试期间 MCU 停住不喂狗，靠断开 JP_WDT 防止看门狗把正在调试的板子反复重启！',
    ],
    subBlocks: [
      {
        id: 'blk-oring',
        tag: '模块 A',
        title: '双路理想二极管冗余 OR-ing',
        refdes: ['U1/U2 (LM74700)', 'Q1', 'Q2', 'J_A', 'J_B'],
        role: '实现双电源主备无感热切换与极低损耗合路，并彻底阻断反向倒灌。',
        principle:
          '控制器内部用电荷泵抬高外置 NMOS 栅极使其低阻导通（压降仅几十毫伏，远胜肖特基二极管）；同时持续监测阳极到阴极的极微小压差，一旦 PSU_A 发生对地短路或掉电导致电流即将倒流，U1 在亚微秒级强力拉低 Q1 栅极切断通路，由 PSU_B 无缝撑住母线。',
        linkedCircuitId: 'power-oring',
      },
      {
        id: 'blk-efuse',
        tag: '模块 B',
        title: '电子保险丝 eFuse 与缓启动',
        refdes: ['U3 (TPS259824LNRGE)', 'R_ILIM', 'C_DVDT', 'C_OUT'],
        role: '本例在 12V 母线上控制上升斜率，限制过流，并在输入超过芯片的过压关断门槛时切断输出。',
        principle:
          'C_DVDT 设置上升斜率，电容充电电流为 C_LOAD × dV/dt。R_ILIM 设定限流门槛，硬短路另有快断机制。U3 的 PG 指示电源状态，U4A/B 输出的 POK 则取决于外部窗口，两者须分开判断。',
        linkedCircuitId: 'ideal-diode-efuse',
      },
      {
        id: 'blk-win',
        tag: '模块 C',
        title: '过压/欠压窗口比较器监控',
        refdes: ['R1', 'R2', 'R3', 'U4A/B (LM393)', 'V_REF', 'R_PU'],
        role: '同时守住电压上限（OV）与下限（UV），只要电压落出合法窗口就立即撤掉 POK 信号。',
        principle:
          '上抽头 V_H 接 U4B 同相端判断欠压，下抽头 V_L 接 U4A 反相端判断过压。另两端接 V_REF。只有 V_H > V_REF > V_L，两个开集电极输出才都释放，R_PU 才能拉高 POK。',
        linkedCircuitId: 'window-comparator-latch',
      },
      {
        id: 'blk-seq3',
        tag: '模块 D',
        title: '多轨时序联锁与主动泄放',
        refdes: ['U5 (时序/PG 链)', 'R_DLY', 'C_DLY', 'Q3 (泄放)'],
        role: '确保核心电压、辅助电压、IO 电压按严格顺序错峰上电，并在掉电时快速抽干残余电荷。',
        principle:
          '若掉电后大容量电容残余电压缓慢拖尾，快速重插电（热重启）会让芯片处于半带电乱态死机；掉电瞬间 POK 变低同步导通 Q3 经限流电阻把母线快速拉零，配合上电 R_DLY/C_DLY 确保每次重启都是干净的冷启。',
        linkedCircuitId: 'power-sequencing',
      },
      {
        id: 'blk-wdt',
        tag: '模块 E',
        title: '外部硬件看门狗与调试旁路',
        refdes: ['U6 (TPS3823)', 'JP_WDT', 'R_WDI', 'SW1'],
        role: '独立于 MCU 内部时钟与软件，在主控死循环、晶振停振或跑飞时强制发起硬件复位。',
        principle:
          'WDI 在看门狗使能时持续为高或低，超过超时时间后 U6 发出复位脉冲。图中 JP_WDT 串在复位输出端，断开它可隔离推挽输出。WDI 高阻能否停用计时须查具体后缀。',
        linkedCircuitId: 'mcu-reset-xtal',
      },
    ],
    traces: [
      {
        id: 'tr-redundancy',
        label: '双源合路与断电无缝切换链',
        kind: 'power',
        summary: '主电源 PSU_A 突然掉电或短路时，如何毫不停顿地切由 PSU_B 接管。',
        pathChain: ['PSU_A / PSU_B', 'Q1 / Q2 (理想二极管)', 'V_OR 公共母线', 'U3 (eFuse 缓启限流)', 'V_BUS_SAFE'],
        highlightBlockIds: ['blk-oring', 'blk-efuse'],
        steps: [
          '正常时电压略高的一路承担主负载，压降极小几乎不发热。',
          '若 PSU_A 突然输入短路，U1 在微秒内关断 Q1 阻止 V_OR 倒灌进故障电源，PSU_B 与 C_OUT 无缝兜住后级。',
        ],
      },
      {
        id: 'tr-window-ok',
        label: '窗口监测与多轨放行链',
        kind: 'control',
        summary: '电压合格如何经过线与逻辑逐级放行系统开机。',
        pathChain: ['V_BUS_SAFE', 'R1/R2/R3 三分压', 'U4A(OV) & U4B(UV) 线与', 'POK = 高', 'R_DLY/C_DLY', 'EN1 → EN2 → EN3'],
        highlightBlockIds: ['blk-win', 'blk-seq3'],
        steps: [
          '假设 V_REF=2.500V，V_BUS_SAFE=12V。上抽头 V_H≈2.795V，下抽头 V_L≈2.289V。两路比较器均释放，POK 经 R_PU 拉高。',
          'POK 依次释放后续多轨使能并撤销 Q3 泄放，同时把健康状态送入监控系统。',
        ],
      },
      {
        id: 'tr-wdt-fault',
        label: '软件死机硬件救活链',
        kind: 'fault',
        summary: '当 MCU 卡死在死循环或强干扰导致晶振停振时的强制重启链路。',
        pathChain: ['MCU 停止翻转 WDI', 'U6 内部计时器溢出', 'WDT_RST# 拉低固定脉宽', '强行复位 MCU.NRST', '系统恢复运行'],
        highlightBlockIds: ['blk-wdt'],
        steps: [
          '正常固件在主循环定期翻转 WDI 引脚重置 U6 内部倒计时。',
          'TPS3823 的 WDT_RST# 为推挽输出。复位链路接通时，超时产生的低脉冲送入 MCU。若须并接调试器或其他复位驱动，先设计隔离或兼容的开漏线与。',
        ],
      },
    ],
    interfaceTraps: [
      {
        boundary: '模块 A（Q1/Q2）↔ 双向倒灌',
        glueParts: 'NMOS 寄生体二极管朝向',
        whyNeeded: '单颗 NMOS 只能在沟道关断后靠体二极管反偏阻断“输出倒灌输入”。',
        ifIgnored: '若把 Q1 源漏画反，体二极管顺着倒灌方向，PSU_A 短路时 Q1 根本拦不住 PSU_B 的电流狂泄！',
      },
      {
        boundary: '模块 B（eFuse）↔ 线缆寄生电感',
        glueParts: 'eFuse 输入/输出两侧 TVS 与续流肖特基',
        whyNeeded: 'eFuse 在微秒级硬切断几十安培短路电流时，极高 di/dt 会在输入线缆电感上打正压尖峰、在输出线缆电感上打负压下冲。',
        ifIgnored: '输入正尖峰或输出负下冲会直接击穿 U3 自身引脚，导致“保险丝自己先被炸穿成直通”。',
      },
      {
        boundary: '模块 E（U6 看门狗）↔ 下载器 SWD',
        glueParts: '跳线 JP_WDT 与 WDI 上电态',
        whyNeeded: '芯片刚出厂（空白 Flash）或下载器单步断点暂停时不会输出喂狗脉冲。',
        ifIgnored: '若没留 JP_WDT 且 U6 超时很短，空白板刚通电就被反复强制复位，根本连不上下载器烧不进第一份固件！',
      },
    ],
    debugOrder: [
      '先核对 12V 算例中的 U3 完整后缀、输入保护与限流设定。对照波形分别看 V_OR、V_BUS_SAFE 与 PG，确认斜率和切换时的最低电压。',
      '仅对窗口级纸面推算。取 V_REF=2.500V，忽略容差、偏置与前级保护。V_H=V_BUS_SAFE×23.32/100.12，V_L=V_BUS_SAFE×19.1/100.12。下面是模拟节点电压，禁止据此对整板扫压。',
      '9V 时 V_H≈2.096V、V_L≈1.717V。U4B 判欠压，POK 低。',
      '12V 时 V_H≈2.795V、V_L≈2.289V。两路均释放，上拉有效时 POK 高。',
      '15V 时 V_H≈3.494V、V_L≈2.862V。U4A 判过压，POK 低。',
      '若 12V 下两个抽头均符合预期但 POK 仍低，先查基准、比较器供电和输入共模范围，再查 R_PU 及同网下拉通路。另核对 JP_WDT 与 WDI 波形，区分窗口失效和看门狗超时。',
    ],
  },

  /* =========================================================================
   * 9. 09_PREC_CCS — Precision Constant Current Source / E-Load + Compensation
   * ========================================================================= */
  {
    id: 'comp-precision-ccs-eload',
    code: 'SYS-09',
    sheetName: '09_PREC_CCS.SCH',
    domain: '精密恒流源与电子负载',
    difficulty: '工业高频',
    title: '精密可编程恒流源 / 电子负载 + 容性补偿整图（ATE PMU 雏形）',
    subtitle: '低边吸收式电子负载 · 设定、稳流、回读与过温钳位',
    summary:
      '先沿 R_FB 找稳流闭环，再看独立的 U4 回读。即使 ADC 已读到顶，Q1 仍可能继续吸收电流。最后沿 RT1、U5、R_PU、Q2 追过温关断，识别图中尚未实现的待机联锁和故障锁存。',
    partCount: 24,
    combinedCount: 5,
    blindReadStrategy: [
      '从 J_DUT 正端沿 F1、Q1、R_SENSE 追到 PGND 和负端。D1 在 F1 后并联钳位。',
      '找 U3 同相端的 V_SET，再沿 R_FB 追到采样电阻上端。C_F 从 U3 输出回反相端，R_ISO 串到 Q1.G。',
      'U4 也读 Kelvin 压差，但输出只接 ADC。把电流设定范围和回读线性范围分开计算。',
      '左下角 RT1 在分压下臂，升温使反相端电压降低。U5 释放输出后靠 R_PU 上拉，Q2 才能把 Q1.G 拉低。',
    ],

    subBlocks: [
      {
        id: 'blk-set',
        tag: '模块 A',
        title: '精密基准与 DAC 设定衰减',
        refdes: ['U1 (REF3025)', 'U2 (MCP4921)', 'R1', 'R2', 'C1'],
        role: '以独立的 2.500V 基准和 12 位 DAC 产生电流指令。',
        principle:
          'U1 接 U2 的 VREF。MCP4921 用 5V 供电、SPI 控制、增益设为 1。按理想满码计算，V_SET=2.5×4095/4096×10/(90.9+10)≈0.248V。C1 与 R1∥R2 构成约 0.90ms 的低通，阶跃分析要计入设定本身的上升时间。',

        linkedCircuitId: 'tl431-reference',
      },
      {
        id: 'blk-loop',
        tag: '模块 B',
        title: '误差运放与双反馈容性补偿',
        refdes: ['U3 (低失调运放)', 'R_ISO', 'C_F', 'R_FB'],
        role: '在压差和驱动摆幅足够时，使采样压降跟随设定。',
        principle:
          '直流时 C_F 近似开路，U3 经 Q1、R_SENSE 和 R_FB 构成负反馈。高频时 C_F 提供本地反馈，R_ISO 隔离栅极电容。补偿效果随工作点和布线变化，需核对环路裕量及阶跃响应。',

        linkedCircuitId: 'classab-cap-load-drive',
      },
      {
        id: 'blk-pass',
        tag: '模块 C',
        title: '线性功率 MOSFET 与输入保护',
        refdes: ['Q1 (线性型 NMOS)', 'R_GS', 'D1 (TVS)', 'F1', 'J_DUT'],
        role: 'Q1 吸收功率，R_GS 在失驱时泄放栅电荷，F1 与 D1 处理部分端口故障。',
        principle:
          '忽略线损，P_Q1≈(V_DUT−V_SENSE)×I。开关管用于直流线性工作可能出现局部电热失稳（Spirito 效应）。按实际壳温检查 DC SOA，不能仅看耐压和总功率。F1 和 D1 均不能保证 Q1 在线性区安全。',

        linkedCircuitId: 'constant-current-source',
      },
      {
        id: 'blk-kelvin',
        tag: '模块 D',
        title: '低边四线 Kelvin 功率采样',
        refdes: ['R_SENSE (无感合金)', 'U4 (回读放大器)'],
        role: 'R_SENSE 参与稳流。U4 独立回读，不能据其饱和读数判断电流已受限。',
        principle:
          'R_FB 与 U4 从 R_SENSE 内侧焊盘取样，设定地回低端。稳定闭环下 I≈V_SET/R_SENSE，U4 理想输出≈20×V_SET。满码约 2.48A，理想需 4.96V，3.3V 供电的 U4 先饱和。仅换 50mΩ 会使请求电流翻倍至约 4.96A，回读仍超量程。若要保留 2.48A，可同时将 V_SET 上限减至约 0.124V，或保留 100mΩ 并把回读级改为 10×。',

        linkedCircuitId: 'current-sense-highside',
      },
      {
        id: 'blk-otp',
        tag: '模块 E',
        title: '过温 NTC 迟滞保护与硬件关断',
        refdes: ['RT1 (NTC)', 'R3', 'R_TOP', 'R_BOT', 'R_H', 'U5 (LM393)', 'R_PU', 'Q2 (拉低管)'],
        role: '当散热器升温使 V_NTC 低于 V_TH，硬件钳低 Q1 栅极。图中未实现待机联锁或故障锁存。',
        principle:
          '+5V 经 R3 与下臂 RT1 分压至 U5(−)。U5 用 +12V 供电，R_TOP/R_BOT 给 U5(+) 提供参考，R_H 从输出正反馈。常温时 U5 灌电流，Q2 关断。过温时 LM393 开集电极释放，R_PU 将 Q2.G 上拉，Q2 在 R_ISO 后拉低 Q1.G。冷却时 V_NTC 需升过较高的恢复门限。',

        linkedCircuitId: 'hysteresis-comparator',
      },
    ],
    traces: [
      {
        id: 'tr-ccs-dc',
        label: '直流稳流闭环与独立回读',
        kind: 'feedback',
        summary: 'U3 控制电流，U4 把采样压降放大后送 ADC。',
        pathChain: ['V_SET → U3(+)', 'U3 经 R_ISO 驱动 Q1.G', 'Q1 → R_SENSE', 'V_SENSE 经 R_FB 回 U3(−)'],
        highlightBlockIds: ['blk-set', 'blk-loop', 'blk-pass', 'blk-kelvin'],
        steps: [
          '若采样电压上升，U3 压低栅压。在闭环稳定、压差足够且保护未动作时，V_SENSE≈V_SET。',
          '取 V_SET=10mV，100mΩ 对应约 100mA，U4 回读约 0.20V。满码理想回读约 4.96V，实际 U4 受 3.3V 供电限制。',
        ],
      },
      {
        id: 'tr-ccs-ac',
        label: '高频本地反馈',
        kind: 'control',
        summary: 'C_F 在高频为 U3 提供更短的反馈路径。',
        pathChain: ['U3 输出', 'C_F', 'U3(−)', 'R_FB 隔开低阻采样端'],
        highlightBlockIds: ['blk-loop'],
        steps: [
          'R_FB×C_F=22µs，对应约 7.2kHz 的 RC 特征频率。环路实际交越还取决于运放、MOSFET 和负载。',
          'R_FB 短接会削弱本地反馈，开路则切断直流反馈。检查记录中的 V_SET、栅压和采样压降，区分设定滤波与环路振铃。',
        ],
      },
      {
        id: 'tr-otp-shut',
        label: '过温钳位与冷却释放',
        kind: 'fault',
        summary: 'NTC 在下臂，升温使 U5 反相输入下降。',
        pathChain: ['RT1 降阻', 'V_NTC < V_TH', 'U5 释放输出', 'R_PU 上拉 Q2.G', 'Q2 拉低 Q1.G', '负载电流下降'],
        highlightBlockIds: ['blk-otp', 'blk-loop', 'blk-pass'],
        steps: [
          '常温 U5 灌电流，Q2.G 为低。过温时开集电极截止，R_PU 把 Q2.G 拉高。R_H 使 V_TH 升高，形成迟滞。',
          '冷却后 U5 会再次拉低 Q2.G。若指令未清零，电流可能自动恢复。另设独立锁存、清零和人工复位，切勿把 MCU 推挽输出并到此节点。',
        ],
      },
    ],

    interfaceTraps: [
      {
        boundary: '模块 B（U3）↔ 模块 D（R_SENSE）',
        glueParts: '串联反馈电阻 R_FB',
        whyNeeded: 'R_FB 为直流采样提供通路，也隔开低阻的 R_SENSE 与高频反馈节点。',
        ifIgnored: '短接 R_FB 会削弱 C_F 的作用。若 R_FB 开路，U3 可能饱和，电流失控。',
      },
      {
        boundary: '模块 D（回读）↔ ADC',
        glueParts: 'U4 固定增益与设定上限',
        whyNeeded: '3.3V/20=165mV 只是理想边界，尚未扣除输出摆幅和误差。可将 V_SET 限到 150mV（100mΩ 时 1.5A、理想回读 3.0V），再校核最坏余量。',
        ifIgnored: '仅换 50mΩ 不改变满码采样压降。若保留 2.48A，需配套限至约 0.124V，或保留 100mΩ 改用 10× 回读级。',
      },
      {
        boundary: '模块 B、E ↔ J_DUT 接入与恢复',
        glueParts: '独立待机联锁、故障锁存与软启动（图外）',
        whyNeeded: '未接 DUT 时若指令非零，U3 会向正轨饱和。即使设零，失调也可能留下电流。',
        ifIgnored: 'Q2 只响应温控。误把它当作待机联锁会留下热插拔和冷却后自动重启风险。禁止带载插拔。',
      },
    ],
    debugOrder: [
      '断电并放电后核对极性、Kelvin 取样和 R_PU 通路。先断开 DUT，用仿真或已有记录检查 RT1 等效阻值双向变化时的 V_NTC、V_TH、Q2.G 和 Q1.G。',
      '仅在独立联锁、限流和散热已验证的低压台架上，断电接线并从零设定开始。小信号例为 10mV、100mA、回读 0.20V。万用表跨 Kelvin 端，示波器用合规差分探测比较栅源和采样波形。',
      '异常先禁用并断电。严禁热插拔、强加满载、停风扇或加热功率级制造故障。冷却释放后先复核零设定和联锁，再人工复位。',
    ],

  },

  /* =========================================================================
   * 10. 10_PD_BB4SW — Wide-Range 4-Switch Buck-Boost + USB-PD Power Stage
   * ========================================================================= */
  {
    id: 'comp-usbpdbuckboost-wide',
    code: 'SYS-10',
    sheetName: '10_PD_BB4SW.SCH',
    domain: '宽压四开关升降压与 USB-PD',
    difficulty: '工业高频',
    title: '宽压四开关 Buck-Boost + USB-PD 双向升降压电源整图',
    subtitle: '便携大功率电源与多电压适配器核心：一套 H 桥 + 一颗共享电感，自动在降压 / 升降压 / 升压三态间无缝平滑切换',
    summary:
      '本图仅为外置四开关功率拓扑教学（SC8815，SPR 5～20V）。双向 USB-PD 需要控制器之外的主控协议策略、实际端口保护与充电管理，外围未展开，不能按图直接接电芯或发起反向供电。28V EPR 与集成四开关方案需重新选型。',
    partCount: 24,
    combinedCount: 5,
    blindReadStrategy: [
      '先看整张图的「对称蝴蝶造型」：正中央横着唯一一颗共享大电感 L1；左边是一竖排上管 Q1 + 下管 Q2（Buck 桥臂，中点 SW1）；右边是一竖排上管 Q3 + 下管 Q4（Boost 桥臂，中点 SW2）。',
      '再看最左侧与最右侧两颗“守门员”：最左 USB-C J1 与 U1 负责 CC 和 BMC，主控通过 I2C 读取协议状态，再配置 U2 及外置隔离开关。最右是 Q_OUT 与 C_OUT。主控策略和实际保护驱动另画。',
      '认出下方核心大脑 U2（四开关控制器）：它同时伸出 4 根驱动线推 Q1～Q4，外加两颗独立自举电容 C_BT1（左高边 Q1）和 C_BT2（右高边 Q3），以及左右对称的两颗毫欧检流电阻 R_SNS1（输入限流）和 R_SNS2（输出恒流）。',
      '把三种工作模式装进脑子：V_IN > V_OUT 时左臂开关、Q3 常通（纯 Buck）；V_IN < V_OUT 时 Q1 常通、右臂开关（纯 Boost）；V_IN ≈ V_OUT 时左右协同四管同切（平滑过渡 Buck-Boost，消除跳变抖动）。',
    ],
    subBlocks: [
      {
        id: 'blk-pd',
        tag: '模块 A',
        title: 'USB-PD 协议协商与入口开关',
        refdes: ['J1 (USB-C)', 'U1 (PD PHY)', 'Q_IN (阻断管)'],
        role: '经 CC/BMC 与充电头协商可用 SPR 电压及电流。FUSB302B 配主控协议栈；额外 CC 短路防护、VBUS 放电和开关驱动须按参考设计补齐。',
        principle:
          'Type-C 源端确认附着后才建立默认5V。FUSB302B 提供 CC/BMC 与 FIFO，由主控读取 PDO、发送 Request、等待 Accept/PS_RDY，再按照实测 VBUS 与协商限值配置 U2 和 Q_IN。HUSB238 是仅受电端控制器，不能直接实现双角色反向供电。',
        linkedCircuitId: 'usbc-cc',
      },
      {
        id: 'blk-leg-l',
        tag: '模块 B',
        title: '左侧 Buck 桥臂（Q1 / Q2）',
        refdes: ['Q1', 'Q2', 'C_BT1', 'C_IN', 'C_IN_B', 'R_SNS1'],
        role: '负责降压斩波与输入侧能量控制，在 Boost 模式下 Q1 锁死常通、Q2 锁死关断。',
        principle:
          'C_IN（22µF/50V X7R ×4 无极性 MLCC）紧贴 Q1/Q2 组成左侧高频热环路，并联固态大电容 C_IN_B（100µF/35V）提供低频储能与阻尼；R_SNS1 实时监测输入电流，输入限值由协议档位和系统允许值共同决定。仍须验证启动浪涌、DPM 动作和源端保护。',
        linkedCircuitId: 'buck-basic',
      },
      {
        id: 'blk-ind',
        tag: '模块 C',
        title: '共享中心主功率电感',
        refdes: ['L1', 'SW1', 'SW2'],
        role: '在降压、直通过渡、升压乃至双向反向放电全部工况中承担核心磁能中转。',
        principle:
          '正因为 L1 两端（SW1 与 SW2）分别连接左右两个独立半桥，只需改变四个开关的导通组合，就能实现非反相（输出与输入同极性）的任意升降压与极高效率。',
        linkedCircuitId: 'buck-boost-4sw',
      },
      {
        id: 'blk-leg-r',
        tag: '模块 D',
        title: '右侧 Boost 桥臂（Q3 / Q4）与输出',
        refdes: ['Q3', 'Q4', 'C_BT2', 'C_OUT', 'C_OUT_B', 'R_SNS2', 'Q_OUT'],
        role: '负责升压斩波与输出侧同步整流，在 Buck 模式下 Q3 锁死常通、Q4 锁死关断。',
        principle:
          'C_OUT（22µF/35V X7R ×4 无极性 MLCC）紧贴 Q3/Q4 组成右侧高频热环路，并联固态大电容 C_OUT_B（100µF/35V）平抑低频脉动与负载阶跃；R_SNS2 提供输出电流反馈；Q_OUT 的双向隔离能力取决于实际背靠背接法、驱动和故障控制。',
        linkedCircuitId: 'boost-basic',
      },
      {
        id: 'blk-bb-ctrl',
        tag: '模块 E',
        title: '四开关控制器与双环管理',
        refdes: ['U2 (SC8815)'],
        role: '统管四个栅极驱动、双路自举刷新、输入/输出双电流环、电压环与 I2C 动态调参。',
        principle:
          '最容易被忽视的精妙之处在于：当 Q3（Buck 模式）或 Q1（Boost 模式）需要“常通”时，普通自举电容会掉电，因此 需选能在常通侧维持驱动电压的控制器，按实际型号核对充电泵、刷新脉冲和自举欠压限制。SC8815 是外置 MOS 双向充电控制器；BQ25792 自带四开关和环路补偿，应另按其参考图设计。',
        linkedCircuitId: 'buck-boost-4sw',
      },
    ],
    traces: [
      {
        id: 'tr-mode-buck',
        label: '降压模式（V_IN > V_OUT）',
        kind: 'power',
        summary: '左臂高频开关、右臂上管 Q3 常通直连，开关损耗减半。',
        pathChain: ['V_IN → R_SNS1', 'Q1 / Q2 交替斩波', 'L1 储能释能', 'Q3 常通 (Q4 常关)', 'R_SNS2 → V_OUT'],
        highlightBlockIds: ['blk-leg-l', 'blk-ind', 'blk-leg-r'],
        steps: [
          '右臂 Q4 始终关断、Q3 始终低阻导通（由 U2 内部电荷泵/刷新维持），彻底省去右臂开关损耗。',
          '此时整机等效为标准同步 Buck，高频脉冲电流热环路集中在左侧 C_IN → Q1 → Q2。',
        ],
      },
      {
        id: 'tr-mode-boost',
        label: '升压模式（V_IN < V_OUT）',
        kind: 'power',
        summary: '左臂上管 Q1 常通直连、右臂高频开关抬升电压。',
        pathChain: ['V_IN → Q1 常通 (Q2 常关)', 'L1 (Q4 导通储能 / Q3 导通泵升)', 'C_OUT', 'R_SNS2 → V_OUT'],
        highlightBlockIds: ['blk-leg-l', 'blk-ind', 'blk-leg-r'],
        steps: [
          'Q4 导通把 SW2 拉地，输入直接给 L1 充磁；Q4 关断 Q3 导通，L1 感应电动势叠加输入电压泵向 C_OUT。',
          '此时高频脉冲电流热环路转移到右侧 Q3 → Q4 → C_OUT！',
        ],
      },
      {
        id: 'tr-mode-bb',
        label: '过渡模式（V_IN ≈ V_OUT）与双向 PD 握手',
        kind: 'control',
        summary: '消除最小导通/关断时间死区，实现无抖动无缝穿越。',
        pathChain: ['U1 处理 CC/BMC', '主控解析 PDO 并配置 U2', 'U2 判定 V_IN ≈ V_OUT', '协同调制左右桥臂', '核对模式切换波形'],
        highlightBlockIds: ['blk-pd', 'blk-bb-ctrl', 'blk-ind'],
        steps: [
          '由于受 t_ON(min) 与 t_OFF(min) 限制，纯 Buck 无法做到 100% 占空比、纯 Boost 无法做到 0% 占空比。',
          'U2 在 V_IN ≈ V_OUT 窄窗内自动切入 Buck-Boost 过渡调制（如交替 Buck/Boost 周期或四管协同），保证输出电压平滑过渡不出现剧烈跳动。',
        ],
      },
    ],
    interfaceTraps: [
      {
        boundary: '模块 B（C_IN 热环）↔ 模块 D（C_OUT 热环）',
        glueParts: '左右**两套**独立极小高频热环路（缺一不可！）',
        whyNeeded: 'Buck 模式的热环路在左侧（C_IN-Q1-Q2），Boost 模式的热环路在右侧（C_OUT-Q3-Q4）。',
        ifIgnored: '新人常只记得紧贴布局 C_IN 却把 C_OUT 摆得很远，结果降压很安静、一切到升压模式 SW2 立刻剧烈振铃炸管且 EMI 爆表！',
      },
      {
        boundary: '模块 A（PD 控制器 U1）↔ 模块 B（U2 限流）',
        glueParts: 'SPR 协商档位、端口耐压与动态功率管理（DPM）',
        whyNeeded: '本图 FUSB302B 需主控实现 SPR 协商策略，典型 5～20V 档位；EPR 不在此方案范围。各档功率不同，连接器、线缆与输入限流一起确定可用功率。',
        ifIgnored: '若用仅 25V 耐压器件跑 20V PD 或忘了按协商 PDO 同步收紧 R_SNS1 输入限流，插小功率充电头会反复打嗝掉电重启。',
      },
      {
        boundary: '模块 C（L1）↔ 最恶劣饱和电流工况',
        glueParts: 'L1 的 I_sat 必须按**最低 V_IN + 最高 V_OUT（Boost 满载）**校核！',
        whyNeeded: 'Boost 模式下电感电流等于输入电流，远大于输出电流（I_L ≈ I_OUT × V_OUT / (η × V_IN)）。',
        ifIgnored: '若只按输出电流选电感 I_sat，降压正常、一进入最低电压升压满载 L1 立刻磁饱和炸毁 Q3/Q4！',
      },
    ],
    debugOrder: [
      '先在纸面或仿真确认功率路径、主控 PD 消息、驱动电源和实际开关状态；根据真实参考设计再开展限能小信号验证。',
      '用仿真或已有低风险波形对照 V_IN 高于、等于和低于 V_OUT 的三态与输出纹波。',
      '分别按协商电压、电流与效率计算每档可用输出功率和峰值电感电流，再决定可测范围；图例不授权接电芯或超合同加载。',
    ],
  },

  /* =========================================================================
   * 11. 11_HS_ETH_QSPI — High-Speed QSPI Flash & Ethernet RMII PHY Subsystem
   * ========================================================================= */
  {
    id: 'comp-eth-rmii-qspi',
    code: 'SYS-11',
    sheetName: '11_HS_ETH_QSPI.SCH',
    domain: '高速存储与以太网 PHY',
    difficulty: '整板实战',
    title: '高速数字存储（QSPI）与以太网 RMII PHY 子系统整图',
    subtitle: '嵌入式与工业联网板高速信号完整性必修：50MHz 共用时钟匹配 + PHY 配置脚 + 网络变压器 + Bob Smith 端接',
    summary:
      '很多板子低速 IO、电源、串口全通，一到外部 QSPI Flash 跑高频 XIP 或百兆以太网网口就出现“时断时续、狂丢包、完全 Ping 不通或过不了网口浪涌/EMC”。本合图把 QSPI 高速存储、50MHz 共用参考时钟、RMII PHY、带共模扼流圈的网络变压器（1:1 Magnetics）与 Bob Smith 高压端接完整合在同一张图上，讲清高速边沿与双域隔离的每一个细节。',
    partCount: 23,
    combinedCount: 5,
    blindReadStrategy: [
      '先画左右两大区域：左侧是数字高速域（SoC U1 + 上方 QSPI Flash U2 + 中下方 50MHz 有源晶振 Y1 + 以太网 PHY 芯片 U3）；右侧是跨隔离网口模拟域（网络变压器 T1 → Bob Smith 端接 → RJ45 接口 J1）。',
      '看清 T1 中间的「1500V 电气隔离带」：左侧是芯片差分对（TD±/RD±），右侧是完全隔离的网线侧（含 Bob Smith 的 4 颗 75Ω 电阻汇合后经 2kV 高压电容 C_HV 下机壳地 CHASSIS_GND）！',
      '盯住 50MHz 红色生命线（RMII REF_CLK）：它既喂给 U3（PHY），又喂给 U1（MAC），并且两路起点都紧贴驱动端串着源端匹配电阻 R_T1/R_T2——因为 RMII 所有 TX/RX 数据全部踩着同一颗 50MHz 时钟沿采样！',
      '别漏掉 U3 身上那几颗不起眼的小电阻：精准 1% 的 R_BIAS（设定 PHY 内部发射基准电流）、复用在功能脚上的上下拉 Bootstrap（复位瞬间决定 PHY 地址与模式），以及 MDIO 上拉电阻（开漏管理总线）。',
    ],
    subBlocks: [
      {
        id: 'blk-soc',
        tag: '模块 A',
        title: 'SoC 与 QSPI 高速 Flash',
        refdes: ['U1 (MCU/SoC)', 'U2 (QSPI Flash)', 'R_SER', 'R_CS/WP/HOLD'],
        role: '以四线并行高速接口扩展外部大容量固件/资源存储，支持片外直接执行（XIP）。',
        principle:
          '四根数据线（IO0～IO3）与 CLK 紧耦合短距离等长走线，输出端紧贴源端串接小阻尼电阻 R_SER 抑制反射振铃；片选 CS# 上拉防复位期间误写入，且在四线模式下 IO2(WP#)/IO3(HOLD#) 绝不能死接地或死接电源（必须连往 MCU 或弱上拉，否则芯片锁死或失去四线能力）。',
        linkedCircuitId: 'spi-flash-jtag',
      },
      {
        id: 'blk-clk',
        tag: '模块 B',
        title: '50MHz 共用时钟与源端匹配',
        refdes: ['Y1 (50MHz 有源晶振)', 'R_T1', 'R_T2', 'FB1'],
        role: '为 MAC（U1）与 PHY（U3）提供低抖动、严精度（≤±50ppm）同源 50MHz RMII 参考时钟。',
        principle:
          '源端串联电阻 R_T 必须紧贴时钟驱动源引脚放置（而不是放在接收端！），使“驱动器输出内阻 + R_T ≈ PCB 走线特征阻抗 50Ω”，吸收从高阻接收端反射回来的二次反射波，消除振铃防止出现虚假双时钟沿。',
        linkedCircuitId: 'highspeed-termination',
      },
      {
        id: 'blk-phy',
        tag: '模块 C',
        title: '以太网 RMII PHY 与配置脚',
        refdes: ['U3 (LAN8720/DP83848)', 'R_BIAS (1%)', 'MDIO/MDC', 'R_MDIO'],
        role: '实现 MAC 数字 RMII 接口到双绞线物理层模拟差分波形的编解码与自适应协商。',
        principle:
          'MDIO/MDC 是类似 I2C 的双线管理总线，软件靠它读写 PHY 寄存器确认网线是否插好（MDIO 为开漏需外部上拉）。R_BIAS 为 PHY 内部电流型 DAC 提供基准，精度直接决定网口发射幅度是否符合 IEEE 802.3 眼图模板。',
        linkedCircuitId: 'ethernet-rmii-phy',
      },
      {
        id: 'blk-mag',
        tag: '模块 D',
        title: '网络变压器与中心抽头退耦',
        refdes: ['T1 (1:1 Mag + CMC)', 'R_PU1~4 (49.9Ω)', 'C_CT1/C_CT2'],
        role: '提供 1500Vrms 网口电气隔离、抑制共模干扰并完成 100Ω 差分阻抗匹配。',
        principle:
          '对于电流型驱动 PHY（如常见 LAN8720/DP83848），TD± 与 RD± 必须经 49.9Ω 1% 电阻上拉至 AVDD（或中心抽头接 AVDD + 紧贴去耦电容）提供直流偏置与 100Ω 差分端接；若是电压型驱动 PHY，中心抽头则**绝不能接电源**，只能接电容到地！（选错直接烧毁或无波形。）',
        linkedCircuitId: 'emc-common-mode',
      },
      {
        id: 'blk-rj45',
        tag: '模块 E',
        title: 'Bob Smith 端接与 RJ45 防护',
        refdes: ['R_BS (75Ω×4)', 'C_HV (2kV)', 'D_ESD (超低容)', 'J1 (RJ45)'],
        role: '为网线侧共模噪声与未使用线对提供低阻泄放通道，并抵御插拔 ESD 与雷击浪涌。',
        principle:
          '网线侧变压器中心抽头及未用线对（4/5、7/8）经各自 75Ω 电阻星型汇合，再经一颗高压 2kV/1nF 电容 C_HV 接到隔离的机壳保护地 CHASSIS_GND：对共模 EMI 呈低阻泄放改善辐射，同时保持对数字地 GND 的 1500V+ 高压绝缘。',
        linkedCircuitId: 'esd-tvs-protect',
      },
    ],
    traces: [
      {
        id: 'tr-rmii-tx',
        label: 'RMII 发送与网口隔离输出链',
        kind: 'control',
        summary: '以太网数据包从 SoC 经 PHY 与变压器变成双绞线差分波形。',
        pathChain: ['U1 (TXD0/1, TX_EN)', 'R_SER 源端匹配', 'U3 (PHY 编码)', 'TD± (49.9Ω 上拉 / 100Ω 差分)', 'T1 磁耦隔离', 'D_ESD', 'J1 (RJ45 1/2)'],
        highlightBlockIds: ['blk-soc', 'blk-phy', 'blk-mag', 'blk-rj45'],
        steps: [
          'U1 踩着 50MHz REF_CLK 把两位宽数据与 TX_EN 送给 U3，同时 U3 内部完成 4B/5B 编码与 MLT-3 三电平调制。',
          '差分信号穿过 T1 隔离变压器与内部共模扼流圈（CMC），跨过 1500V 隔离沟槽经超低容 ESD 出 RJ45。',
        ],
      },
      {
        id: 'tr-clk-sync',
        label: '50MHz 同源时钟分配链',
        kind: 'feedback',
        summary: '为什么 MAC 与 PHY 的时钟必须同源且等长匹配。',
        pathChain: ['FB1 滤波供电 → Y1 (50MHz ±50ppm)', 'R_T1 → U1.REF_CLK', 'R_T2 → U3.XTAL1/REF_CLK'],
        highlightBlockIds: ['blk-clk', 'blk-soc', 'blk-phy'],
        steps: [
          '以太网协议严格要求时钟频偏在 ±50ppm 以内，否则长帧接收会出现缓冲区滑码丢包。',
          '若用两路不同源晶振分别喂 MAC 和 PHY，必然失步；若用单路 Y1 分两路，须紧贴 Y1 各自串独立 R_T 并保持到 U1/U3 的走线延迟满足建立/保持时间窗口。',
        ],
      },
      {
        id: 'tr-emi-eth',
        label: '网口共模 EMI 与 ESD 泄放链',
        kind: 'fault',
        summary: '网线引入的共模噪声与静电如何安全导走而不污染数字地。',
        pathChain: ['RJ45 外部共模/ESD', 'D_ESD 限压 / T1 次级中心抽头', '75Ω×4 (Bob Smith)', 'C_HV (2kV / 1nF)', 'CHASSIS_GND 机壳地'],
        highlightBlockIds: ['blk-mag', 'blk-rj45'],
        steps: [
          '高频共模干扰被 T1 内置共模扼流圈拦住，经 Bob Smith 网络与 C_HV 泄放入机壳大地。',
          '注意 T1 隔离缝下方数字地 GND 与 CHASSIS_GND 之间绝不能直接铜皮短接，否则 1500V 高压隔离测试直接击穿！',
        ],
      },
    ],
    interfaceTraps: [
      {
        boundary: '模块 C（PHY）↔ 模块 D（T1 中心抽头）',
        glueParts: '电流型 PHY vs 电压型 PHY 中心抽头接法完全不同！',
        whyNeeded: '电流型 PHY（如 LAN8720）需中心抽头接 AVDD 提供直流偏置；电压型 PHY（如 RTL8201F 部分/千兆）内部已自带偏置。',
        ifIgnored: '把电压型 PHY 的中心抽头错接到 3.3V 会直接烧毁 PHY 驱动级；把电流型 PHY 中心抽头漏接 3.3V 则网口完全无发射波形！',
      },
      {
        boundary: '模块 C（PHY 复位瞬间）↔ Bootstrap 复用脚',
        glueParts: 'RXER/LED/RXD 引脚上拉下拉电阻',
        whyNeeded: 'PHY 在复位释放瞬间采样这些脚来锁定 PHYAD 地址、RMII 模式与时钟方向。',
        ifIgnored: '若 MCU 复位期间内部上下拉强过外部电阻，或错把 LED 接成反极性改变电平，PHY 会跑进错误地址或错误模式导致 MDIO 读不到芯片！',
      },
      {
        boundary: '模块 A（QSPI Flash）↔ IO2 / IO3',
        glueParts: 'WP# (IO2) 与 HOLD# (IO3) 严禁死接电源/地',
        whyNeeded: '单线 SPI 时代常把 WP#/HOLD# 直接接 3.3V，但四线 QSPI 下它们是高速双向数据脚。',
        ifIgnored: '若顺手把 IO2/IO3 直接接死到 3.3V，切到四线模式瞬间数据总线与电源硬短路，不仅读写失败还可能烧毁芯片引脚。',
      },
    ],
    debugOrder: [
      '先调管理口再调数据口：确认 U3 复位释放后，MCU 经 MDIO/MDC 能正确读出 PHY 厂商 ID 寄存器（读不到先查供电、复位与 Bootstrap 地址）。',
      '用高带宽示波器测 50MHz REF_CLK 幅度、频率（±50ppm 内）与过冲振铃，确认 U1 与 U3 两端均有干净单调边沿。',
      '插上网线观察 Link LED 亮起并读取 Link Status 寄存器；若 Link 正常却 Ping 丢包，重点查 RMII 信号线序、时钟方向/相位与 TD±/RD± 的 49.9Ω 端接及中心抽头接法。',
    ],
  },

  /* =========================================================================
   * 12. 12_ACDC_FLYBACK — Offline Isolated AC-DC Flyback Power Supply
   * ========================================================================= */
  {
    id: 'comp-acdc-flyback-iso',
    code: 'SYS-12',
    sheetName: '12_ACDC_FLYBACK.SCH',
    domain: '离线 AC-DC 反激开关电源',
    difficulty: '工业高频',
    title: '离线式 AC-DC 反激开关电源完整整图（市电 → EMI → RCD → 反激 → TL431+光耦）',
    subtitle: '硬件工程师电源终极必修（安全警示：含致命高压！）：从交流 220V 市电到安规隔离低压直流的完整闭环',
    summary:
      '几乎所有插市电的小中功率充电器、工业 24V 电源与板载辅助电源，底层都是离线式反激（Flyback）拓扑。本合图把致命高压初级侧（EMI 滤波 → 整流桥 → 高压大电容 → PWM 芯片/MOSFET/RCD 钳位）与隔离低压次级侧（反激变压器 → 次级整流 π 滤波 → TL431 + 光耦跨隔离闭环反馈；是否满足可触及 ES1 等级须按适用产品标准经整机强化绝缘与安规实测判定）完整拆解，并重点标注安规爬电距离与 RCD 漏感钳位原理。',
    partCount: 25,
    combinedCount: 6,
    blindReadStrategy: [
      '第一眼锁定「致命高压红线」（强化绝缘隔离带）：横跨红线的只有三样安规器件——上方高频反激变压器 T1、下方跨缝安规 Y 电容 C_Y、以及底部反馈光耦 U3！红线左侧全部带致命高压（约 310V～380V 直流，严禁直接触摸或接普通示波器地夹！）。',
      '沿左半边（热地 Primary）从左到右切三块：AC 入口防护与共模 EMI 滤网（F1/MOV1/NTC1/CX1/L_CM）→ 整流桥 DB1 与高压大电解 C_BULK → 反激驱动核心（PWM 芯片 U1 + 高压 MOSFET Q1 + 检流 R_CS + 挂在原边绕组旁的 RCD 钳位三角形）。',
      '看清 T1 三个绕组的「同名端黑点」：反激最核心的特征是原边 Np 与次级 Ns 同名端**相反**！这意味着 Q1 导通时能量只存进变压器磁芯（次级二极管反偏不导通），Q1 关断时才释放给次级——反激变压器本质是一颗带隔离的耦合储能电感！',
      '沿右半边（冷地 Secondary）画闭环：Ns → D_SEC → π 滤波（C_O1/L_F/C_O2）输出隔离低压 V_OUT（是否满足可触及安规等级须按目标标准实装核验）；从 V_OUT 分压（R_TOP/R_BOT）喂给精密基准 U2（TL431）控制光耦 U3 发光强弱，把误差信号跨过隔离带送回初级 U1.FB 稳住输出！',
    ],
    subBlocks: [
      {
        id: 'blk-emi',
        tag: '模块 A',
        title: 'AC 入口防护与共模 EMI 滤波',
        refdes: ['F1 (慢断安规)', 'MOV1 (压敏)', 'NTC1 (防浪涌)', 'CX1', 'L_CM'],
        role: '拦截市电雷击浪涌与开机大电容冲击电流，同时阻挡内部高频开关噪声倒灌进电网。',
        principle:
          '冷态开机瞬间 C_BULK 等效短路，负温度系数热敏电阻 NTC1 冷态高阻先扛住浪涌冲击，随后自身微热阻值骤降减少稳态损耗；X 电容 CX1 滤除 L/N 间差模噪声（须配泄放电阻防拔插头电人），共模扼流圈 L_CM 对共模噪声呈现极高阻抗。',
        linkedCircuitId: 'acdc-rectifier-front',
      },
      {
        id: 'blk-rect',
        tag: '模块 B',
        title: '整流桥与高压直流母线',
        refdes: ['DB1 (整流桥)', 'C_BULK (400V/450V)', 'HV+', 'PGND'],
        role: '将交流市电（如 85～264Vac 宽压）全波整流并滤波成高压直流母线 HV+。',
        principle:
          '通用宽压市电最高 264Vac 经全波整流后的峰值高达 264 × √2 ≈ 373Vdc！C_BULK 必须在交流过零谷底期间独自撑住整机功率，因此其耐压通常选 400V～450V 且必须保留足够纹波电流与寿命余量。',
        linkedCircuitId: 'acdc-rectifier-front',
      },
      {
        id: 'blk-pri',
        tag: '模块 C',
        title: 'PWM 控制器、高压 MOS 与 RCD 钳位',
        refdes: ['U1 (UC384x/PWM)', 'Q1 (650V MOS)', 'R_CS', 'R_C / C_C / D_C'],
        role: '高速斩波控制原边励磁电流，并吸收变压器漏感在关断瞬间产生的致命高压尖峰。',
        principle:
          '变压器原边总存在无法耦合到次级的寄生漏感 L_lk。Q1 瞬间关断时，L_lk 中储存的能量 1/2·L_lk·I_pk² 无法释放到次级，会在 Q1 漏极炸出极高尖峰；D_C 导通把漏感能量导入钳位电容 C_C 并由 R_C 持续耗散掉，把 Q1 漏极死死保在安全耐压内。',
        linkedCircuitId: 'flyback-isolated',
      },
      {
        id: 'blk-tx',
        tag: '模块 D',
        title: '反激变压器、辅助绕组与 Y 电容',
        refdes: ['T1 (Np / Ns / Naux)', 'D_AUX', 'C_AUX', 'C_Y (Y1 安规)'],
        role: '兼具能量存储、电压变换与数千伏强化安规隔离三大使命，并经 Naux 给 U1 持续供电。',
        principle:
          '开气隙磁芯防止高直流偏置磁饱和。上电初期由 HV+ 经高压启动电阻（或 U1 内部高压启动源）给 C_AUX 充电唤醒 U1；一旦起振，辅助绕组 Naux 经 D_AUX 接管 U1 供电，彻底甩掉高损耗启动电阻。C_Y 跨接热地与冷地为高频共模噪声提供回流桥。',
        linkedCircuitId: 'flyback-isolated',
      },
      {
        id: 'blk-sec',
        tag: '模块 E',
        title: '次级整流与 π 型滤波输出',
        refdes: ['D_SEC (肖特基/同步)', 'C_O1 (低 ESR)', 'L_F', 'C_O2'],
        role: '仅在 Q1 关断期间将变压器磁能整流为平稳、低纹波的安全低压直流 V_OUT。',
        principle:
          '反激次级输出电流是剧烈的不连续三角脉冲，因此第一颗输出电容 C_O1 必须选高频低 ESR 电解/固态电容以扛住高纹波电流；后级小型 L_F 与 C_O2 进一步抹平高频开关尖峰。',
        linkedCircuitId: 'pi-lc-filter',
      },
      {
        id: 'blk-fb',
        tag: '模块 F',
        title: 'TL431 + 光耦跨隔离闭环反馈',
        refdes: ['U2 (TL431)', 'U3 (PC817)', 'R_TOP / R_BOT', 'R_COMP / C_COMP'],
        role: '跨越强化绝缘隔离带，将次级 V_OUT 的微小误差精准传回初级 U1 调节占空比。',
        principle:
          'TL431 本质是一颗“内置精密 2.5V 基准的高增益误差放大器”。当 V_OUT 略微偏高，TL431 阴极拉低电流增大 → 光耦 U3 原边 LED 更亮 → 副边光敏管导通更强拉低初级 U1.FB → U1 立即缩小占空比把 V_OUT 拉回设定点；R_COMP/C_COMP 负责补偿环路相位防振荡。',
        linkedCircuitId: 'tl431-reference',
      },
    ],
    traces: [
      {
        id: 'tr-fly-on',
        label: '半周期 1：Q1 导通（原边存磁、次级截止）',
        kind: 'power',
        summary: '反激与正激最本质的区别：开关闭合时次级并不向负载传能。',
        pathChain: ['HV+ → T1.Np (上正下负)', 'Q1 导通', 'R_CS 电流斜坡采样', 'PGND（同时 Ns 反偏 D_SEC 截止，C_O1 独自撑负载）'],
        highlightBlockIds: ['blk-rect', 'blk-pri', 'blk-tx'],
        steps: [
          'U1 拉高 Q1.G，原边电流沿斜坡上升并把电能存入 T1 磁芯气隙中；R_CS 实时把电流送回 U1.CS 实现逐周期峰值限流。',
          '因同名端相反，此时次级 Ns 感应电压使 D_SEC 处于反偏截止态，全部输出负载暂由 C_O1 电容供电。',
        ],
      },
      {
        id: 'tr-fly-off',
        label: '半周期 2：Q1 关断（次级释能 + RCD 吃漏感）',
        kind: 'power',
        summary: '变压器绕组极性瞬间翻转，磁能冲向次级，漏感能量冲向 RCD。',
        pathChain: ['Q1 关断', 'T1 极性翻转', '主磁能：Ns → D_SEC → C_O1/L_F → V_OUT', '漏感能量：L_lk → D_C → C_C/R_C 耗散'],
        highlightBlockIds: ['blk-pri', 'blk-tx', 'blk-sec'],
        steps: [
          'Q1 关断瞬间 T1 各绕组电压极性反转，D_SEC 正偏导通把储存磁能倾泻给 C_O1 与负载；同时 Naux 给 C_AUX 补电维持 U1 运行。',
          '此时 Q1 漏极承受三重叠加高压：V_DS(peak) = HV+ + V_OR(反射电压) + V_spike(漏感尖峰，由 RCD 限制)！',
        ],
      },
      {
        id: 'tr-tl431-fb',
        label: 'TL431 + 光耦跨隔离稳压闭环',
        kind: 'feedback',
        summary: '次级电压升高一点点时，负反馈如何跨越高压缝把占空比压回去。',
        pathChain: ['V_OUT↑', 'R_TOP/R_BOT↑', 'U2(TL431) 导通电流↑', 'U3 LED 更亮', 'U3 副边拉低 U1.FB', 'U1 缩小占空比', 'V_OUT↓ 稳住'],
        highlightBlockIds: ['blk-fb', 'blk-pri'],
        steps: [
          '整个闭环是标准的“负反馈”：V_OUT 升 → FB 降 → 占空比降 → V_OUT 降。',
          '务必在 U3 LED 两端并联一颗微小电流旁路电阻（供 TL431 满足最小阴极工作电流 ≥ 1mA），否则轻载/空载时 TL431 退出稳压态导致输出飘高！',
        ],
      },
    ],
    interfaceTraps: [
      {
        boundary: '模块 C（Q1）↔ 模块 D（T1 反射电压 + 漏感）',
        glueParts: 'RCD 钳位网络与 Q1 耐压（切勿按 310V 选 400V MOS！）',
        whyNeeded: 'Q1 关断峰值 = HV+(max) + V_OR（典型 80~120V）+ V_spike（典型 50~100V），在 264Vac 下轻松飙升到 500V 以上！',
        ifIgnored: '264Vac 宽压反激若只选 400V/500V MOS 或删掉 RCD 钳位，一上电或带载瞬间漏极雪崩炸毁，同时炸断 F1 与 U1！通常需选 650V～700V MOS。',
      },
      {
        boundary: '模块 F（TL431）↔ 光耦 U3',
        glueParts: '跨在光耦 LED 两端的最小偏置电阻（保证 I_K(TL431) ≥ 1mA）',
        whyNeeded: 'TL431 内部电路需要至少约 1mA 阴极电流才能正常工作；若所有电流都只经光耦 LED 流过，极轻载/重载临界时 LED 还没需要发光 TL431 就“饿死”了。',
        ifIgnored: '输出出现轻载漂移、环路低频振荡或开机过冲。',
      },
      {
        boundary: '热地（PGND）↔ 冷地（SGND）',
        glueParts: '强化绝缘爬电距离（典型 ≥ 6.4mm～8mm）与安规 X/Y 电容',
        whyNeeded: '直接连接市电的一侧带致命电击风险；必须通过安规认证的 X2 电容、Y1 电容、三层绝缘线变压器与长脚/宽体光耦（必要时 PCB 开槽）。',
        ifIgnored: '普通电容击穿或爬电距离不足会导致次级外壳直接带 220V 市电，引发致命触电事故！',
      },
    ],
    debugOrder: [
      '练习限于原理图、仿真和已有波形，勿自行接通市电或操作储能电容。C_BULK 断电后仍可能带危险电压，隔离变压器不能替代合规测量，严禁断开 PE 或把普通地夹接到热地。',
      '在仿真中扫过目标输出，跟踪 TL431 阴极电流、光耦 LED 电流与 U1.FB。先查手册确认 FB 的控制方向，再判断反馈是否抑制过压。',
      '用既有记录核对 Q1 漏极峰值、D_SEC 反向峰值与 RCD 温升。现场操作仅限合格人员按规程使用额定差模、共模和测量类别适用的高压差分探头或隔离输入设备。',
    ],
  },
];
