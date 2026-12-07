import type { CircuitBlock } from '../types';

export const BUS_AND_INTERFACE_CIRCUITS: CircuitBlock[] = [
  {
    id: 'i2c-pullup',
    category: '总线与接口',
    difficulty: '基础必备',
    title: 'I2C 开漏总线完整电路（上拉阻值上下限精准计算）',
    subtitle: '不再凭感觉瞎选 4.7kΩ/10kΩ，算清上升沿电容极限与防多模块并联失误',
    summary:
      'I2C 总线仅靠 SCL 和 SDA 两根线挂载多颗外设，芯片端口均为开漏（Open-Drain）结构，只能拉低不能输出高电平。上拉电阻选太大上升沿太慢通信超时，选太小芯片拉不动低电平——必须落在 Rp(min) 与 Rp(max) 窗口之内！',
    whenToUse: 'EEPROM（AT24C02）、温湿度/惯性传感器、RTC 时钟、OLED 屏、电源管理芯片（PMIC / INA226）。',
    howItWorks: [
      '① 总线空闲时，所有挂载设备的内部 NMOS 关断，SCL/SDA 被外部一对上拉电阻 R_SCL/R_SDA 拉高至 +3.3V。',
      '② 任意主/从机发送“0”时，打开自身内部 NMOS 将总线强拉至 < 0.4V；发送“1”时关断 NMOS，靠上拉电阻对整条总线寄生电容 Cb 充电回到高电平！',
      '③ “线与”仲裁机制：因为没有推挽高电平输出，就算两个设备同时发信号（一个发 1 一个发 0），也不会发生电源对地短路烧 IO。',
    ],
    formulas: [
      {
        name: '上拉电阻最小值 Rp(min)（防止拉不低）',
        expr: 'Rp(min) = (VDD - VOL_max) / IOL（I2C 标准 VOL_max=0.4V，IOL=3mA）',
        example: 'VDD = 3.3V 时：Rp(min) = (3.3 - 0.4) / 3mA ≈ 967Ω → 绝不可小于 1kΩ！',
      },
      {
        name: '上拉电阻最大值 Rp(max)（防止上升沿太缓超时）',
        expr: 'Rp(max) = Tr_max / (0.8473 × Cb)（100kHz Tr≤1000ns；400kHz Tr≤300ns）',
        example: '400kHz 快速模式、假设板内 4 颗芯片+走线总电容 Cb = 100pF：Rp(max) = 300ns / (0.8473 × 100pF) ≈ 3.54kΩ → 选 2.2kΩ 最稳（100kHz 则常用 4.7kΩ）！',
      },
    ],
    designSpecs: [
      '整条 I2C 总线只放一对上拉电阻（通常放在主控附近），切勿每个子板/传感器模块都重复焊上拉导致并联总阻值跌破 1kΩ！',
      'I2C 死锁排查预防：如果从机在发数据时主控突然复位，可能把 SDA 永远锁死在低电平；软件启动初始化前应先控制 SCL 输出 9 个时钟脉冲释放总线！',
    ],
    keyParts: [
      { part: 'R_SCL / R_SDA', value: '4.7kΩ (100kHz) / 2.2kΩ (400kHz)', role: '决定总线上升沿速度与拉低灌电流' },
      { part: '串联阻尼电阻 (可选)', value: '22Ω ~ 33Ω（线长 > 15cm 或接插件引出时）', role: '抑制总线过冲并辅助 ESD 限流' },
    ],
    ifWrong: [
      '依赖 MCU 内部 40kΩ 弱上拉而不焊外部电阻：示波器上看 SCL/SDA 变成锯齿波，温度稍变或升到 400kHz 立刻 NACK 通信失败！',
      '把 I2C 当成 UART 交叉连接（SCL 接 SDA）：总线彻底瘫痪。',
    ],
    orcadTip: '在网络名中写明总线编号（如 I2C1_SCL / I2C1_SDA），并在同一页写清所有挂载从机的 7-bit I2C 地址表防地址冲突！',
  },
  {
    id: 'usbc-cc',
    category: '总线与接口',
    difficulty: '基础必备',
    title: 'USB-C 16Pin 独立双 5.1kΩ CC 取电 + 90Ω 直通 ESD 完整电路',
    subtitle: '支持双面正反盲插与 C-to-C 充电线稳定取电 5V，零反射 USB 2.0 硬件入口',
    summary:
      '现代电子设备已全面转向 USB-C。16Pin USB-C（支持 USB 2.0 与 5V/3A 取电）比 24Pin 更好画好焊，但必须严格遵循三条铁律：CC1/CC2 各自独立 5.1kΩ 下拉、A6/B6 与 A7/B7 交叉短接支持正反盲插、D+/D- 经过超低电容直通式 ESD（USBLC6-2SC6）无分叉进入芯片。',
    whenToUse: '开发板供电与调试口、USB 转串口工具板（Level 1）、便携仪器与测试治具。',
    howItWorks: [
      '① 插入双头 C-to-C 线时，电脑/充电头内部对 CC 脚提供弱上拉 Rp，当它检测到你的板子 CC1 或 CC2 上挂着 5.1kΩ 精密下拉电阻 Rd，就会立刻判定为有效受电设备并打开 VBUS 5V 供电！',
      '② 若使用带 E-Marker 芯片的 5A 100W 线缆，线缆内部会在另一根未用 CC 脚（VCONN）上自带约 1kΩ 下拉；如果板子把 CC1/CC2 短接共用一颗 5.1kΩ，会干扰 VCONN 识别导致充电头拒绝输出 5V！',
      '③ 正反插时 D+/D- 会分别走 A6/A7 或 B6/B7，在紧贴连接器处将 A6-B6、A7-B7 短接成对，即可实现正反盲插。',
    ],
    formulas: [
      {
        name: 'USB 2.0 差分阻抗与长度匹配规范',
        expr: 'Z_diff = 90Ω ± 10%；组内等长 ΔL ≤ ±10mil (0.25mm)',
        example: '在 4 层板（L1 到 L2 GND 介质 H=4.5mil、Er=4.3）上，用本平台阻抗计算器可得约 5.5~6mil 线宽、5~6mil 间距即可逼近 90Ω 差分阻抗。',
      },
    ],
    designSpecs: [
      'VBUS 入口总电容不可超过 USB 规范上限 10µF（实务一般放 4.7µF~10µF 陶瓷电容），否则热插拔瞬间浪涌电流过大触发电脑 USB 口过流断开！',
      'ESD 保护芯片的通道结电容必须 < 3pF（USBLC6-2SC6 约 2.5pF），且必须使用 Flow-Through 直通引脚封装紧贴 USB-C 接口摆放。',
      'USB-C 金属外壳 4 个固定槽孔（Shell）直接连 GND 或经 1MΩ // 4.7nF 接 GND，严禁浮空变天线！',
    ],
    keyParts: [
      { part: 'J1 (USB-C 座)', value: '16Pin 贴片带 4 固定槽孔 USB-C 母座', role: '5V 取电与 USB 2.0 差分数据入口' },
      { part: 'R_CC1 / R_CC2', value: '两颗独立的 5.1kΩ 1% (0603/0402)', role: '分别下拉 A5(CC1) 和 B5(CC2) 到 GND 请求 5V' },
      { part: 'U_ESD', value: 'USBLC6-2SC6 (SOT-23-6 直通)', role: '保护 D+/D- 与 VBUS 免受 ±8kV 插拔静电击穿' },
      { part: 'F1 (自恢复保险)', value: '1.5A PPTC (1206/0805)', role: '防止板内短路烧毁电脑主板 USB 口' },
    ],
    ifWrong: [
      '把 CC1 和 CC2 短接共用一颗 5.1kΩ：插普通 A-to-C 线能亮，换苹果/安卓 C-to-C 快充线直接没电！',
      '在 VBUS 上并联 470µF 大电解电容：每次往电脑一插，电脑就弹窗“USB 端口电涌”并直接断电！',
    ],
    orcadTip: '点右上角「打开阻抗估算计算器」核算当前叠层的 90Ω 线宽线距，并在原理图把 USB_DP / USB_DN 设为差分对。',
    recommendedCalc: 'impedance',
  },
  {
    id: 'rs485-isolated',
    category: '总线与接口',
    difficulty: '工业高频',
    title: '隔离 RS485 半双工完整工业电路（偏置 + 终端 + 三级防护）',
    subtitle: '千米级工厂现场稳定抗干扰通信，杜绝空闲乱码、抢总线与地电位差烧芯片',
    summary:
      'RS485 是工业控制（Modbus RTU、PLC、传感器组网）之王。一张真正能过工业现场考验的 RS485 原理图必须配齐五大件：磁耦/容耦电气隔离（切地环路）、DE/RE 方向下拉默认接收、A/B 失效保护上下拉偏置、120Ω 跳线终端电阻、以及专用抗浪涌 TVS（SM712）！',
    whenToUse: '工业 Modbus 总线、长距离（10m~1200m）多节点半双工通信（对应 Level 2 实战板）。',
    howItWorks: [
      '① 差分传输：发“1”时 A-B > +200mV，发“0”时 A-B < -200mV；外界共模干扰同时耦合在 A、B 上，接收器做减法将其彻底抵消。',
      '② 失效保护偏置（R_PU=4.7kΩ 接 A、R_PD=4.7kΩ 接 B）：当总线所有节点都处于接收高阻态（空闲）或断线时，靠上下拉把 (VA - VB) 牢牢撑在 +200mV 以上，强制接收端输出稳定高电平“1”，彻底消灭 UART 收到一堆 0x00/0xFF 乱码的怪病！',
      '③ 120Ω 终端电阻 RT：匹配双绞线 120Ω 特征阻抗消除长线反射回波，但只在总线物理最左端和最右端两台设备上接通（用跳线帽/拨码开关控制）。',
      '④ 方向脚 DE/RE 下拉 10kΩ：确保单片机上电复位或死机期间默认处于“只收不发”，绝不霸占总线拖死全网！',
    ],
    formulas: [
      {
        name: '空闲失效偏置电压计算（含 120Ω 终端并联）',
        expr: 'V_AB_idle = V_iso × R_T_eq / (R_PU + R_PD + R_T_eq)',
        example: '5V 隔离电源、双端各接 120Ω（并联 R_T_eq = 60Ω）：若想撑起 > 200mV 净偏置，需 R_PU=R_PD ≤ 680Ω（高集成新版收发器如 ADM2483/MAX13487 内部已带真实失效保护门槛 -50mV，此时外部配 4.7kΩ 即可既抗噪又省电！）。',
      },
    ],
    designSpecs: [
      '工业 RS485 专用 TVS 必须选非对称击穿电压的 SM712（+12V / -7V），精准贴合 RS485 协议允许的 -7V ~ +12V 宽共模电压范围！',
      '隔离器下方四层 PCB 全部挖空净空 ≥ 2.5mm，绝不可把 GND_MCU 与 GND_485 混接！',
    ],
    keyParts: [
      { part: 'U1 (隔离收发器)', value: 'ADM2483 / ISO3082 / CA-IS3082W', role: '2.5kV 隔离 + 半双工 RS485 差分驱动' },
      { part: 'R_PU / R_PD (偏置)', value: '4.7kΩ (内置失效保护芯片) 或 680Ω (老款 MAX485)', role: '锁定总线空闲逻辑为 1，防接收端出乱码' },
      { part: 'RT (终端电阻)', value: '120Ω (串联 2Pin 跳线帽可选)', role: '消除高速/长距离信号反射' },
      { part: 'TVS (RS485 专用)', value: 'SM712 (SOT-23, +12V/-7V 非对称)', role: '完美匹配 RS485 共模窗口的浪涌静电保护' },
    ],
    ifWrong: [
      '中间 10 台设备每台都焊死了 120Ω 终端电阻：10 颗并联等效负载只有 12Ω，收发器驱动电流爆表发烫且通信全部失败！',
      '把 A 和 B 接反：所有数据字节按位取反全变乱码（虽然一般不烧芯片，但现场极其耽误排查）。',
    ],
    orcadTip: '在原理图输出端子处清晰标出“RS485_A (+) / RS485_B (-) / GND_485”，并给 120Ω 终端加上 2Pin 跳线排针。',
  },
  {
    id: 'can-transceiver',
    category: '总线与接口',
    difficulty: '工业高频',
    title: 'CAN 总线工业收发器完整电路（分裂终端 + 共模扼流圈）',
    subtitle: '汽车电子与工业运动控制核心总线，吃透 60Ω+60Ω+4.7nF 抗 EMI 黄金结构',
    summary:
      'CAN 总线具备超强抗干扰能力与硬件非破坏性多主仲裁机制，广泛应用于新能源汽车、机器人关节与工业自动化设备。相比普通单颗 120Ω 终端，现代工业 CAN 标准推荐使用“分裂终端（60Ω + 60Ω + 中点 4.7nF 接地）”配共模扼流圈（CMC），把高频共模噪声直接短路入地！',
    whenToUse: '汽车 ECU、机器人伺服/电机控制、BMS 电池管理系统、工业高可靠多节点组网（≤1Mbps / CAN-FD 5Mbps）。',
    howItWorks: [
      '① 隐性态（逻辑 1）：收发器不驱动总线，CANH ≈ CANL ≈ 2.5V（压差 ≈ 0V）；显性态（逻辑 0）：驱动 CANH ≈ 3.5V、CANL ≈ 1.5V（压差 ≈ 2.0V）。',
      '② 分裂终端（60Ω + 60Ω + 4.7nF）：对有用的差模信号（CANH/CANL 反相变化），中点电位恒定在 2.5V，总终端阻抗依然是 60 + 60 = 120Ω；但对同相共模 EMI 干扰，中点 4.7nF 电容将其直接泄放到 GND，EMI 发射直降 10~15dB！',
      '③ 共模扼流圈（CMC，如 51µH/100µH）：对差模 CAN 信号呈现极低阻抗畅通无阻，对共模高频噪声呈现上千欧姆高阻直接挡在板外！',
    ],
    formulas: [
      {
        name: '分裂终端共模滤波截止频率',
        expr: 'R_term = R1 + R2 = 120Ω；fc_cm = 1 / (2π × (R1 || R2) × C_split)',
        example: 'R1 = R2 = 60.4Ω（1% E96，并联 30.2Ω）、C_split = 4.7nF/50V C0G：fc_cm ≈ 1.12MHz（完美放行低频共模漂移，滤除所有 MHz 级高频辐射！）。',
      },
    ],
    designSpecs: [
      'CAN-FD（2~5Mbps）对总线上并联的 ESD 结电容非常敏感，必须选用专用低电容 CAN ESD（如 PESD1CAN，Cj < 17pF，支持 -24V/+24V 防电源搭铁短路）。',
      '收发器供电注意区分：经典 TJA1051T/3 支持 5V 主供电 + 3.3V VIO 逻辑直连 3.3V MCU；若纯 3.3V 系统可选 SN65HVD230 / TJA1051T/E 家族。',
    ],
    keyParts: [
      { part: 'U1 (CAN 收发器)', value: 'TJA1051T/3 (5V+3.3V VIO) 或 SN65HVD230 (纯3.3V)', role: 'TTL 逻辑与 CAN 差分电平转换' },
      { part: 'R1 / R2 / C_SPLIT', value: '60.4Ω 1% × 2 + 4.7nF/50V C0G', role: '标准 120Ω 分裂终端匹配与共模噪声泄放' },
      { part: 'L_CMC (共模扼流圈)', value: 'ACT45B-510 (51µH CAN 专用共模电感)', role: '抑制外部共模干扰进入板内并降低辐射 EMI' },
      { part: 'D1 (CAN 专用 ESD)', value: 'PESD1CAN / NUP2105L (SOT-23)', role: '扛 ±30kV ESD 并兼容 24V 错接防烧' },
    ],
    ifWrong: [
      '把 3.3V MCU 的 CAN_RX 直接连到没有 VIO 脚的纯 5V 收发器（如旧款 TJA1050）：5V 信号直接灌进不耐 5V 的 MCU 引脚导致损伤。',
      '用两颗普通独立电感代替共模扼流圈：差模信号也会被高感量拦住，波形严重畸变！',
    ],
    orcadTip: '在 CANH/CANL 上设 120Ω 差分对约束，并确保“端子 → PESD1CAN → CMC → 分裂终端 → 收发器”直线紧凑布局。',
  },
  {
    id: 'opto-iso',
    category: '总线与接口',
    difficulty: '工业高频',
    title: '光耦隔离输入/输出与多路线或安全联锁（SI-V300 核心）',
    subtitle: '吃透 CTR 老化余量计算、24V 输入电阻功率核算与常开/常闭光继电器防混',
    summary:
      '光耦用“电→光→电”彻底斩断高压侧与控制侧的电气连线。画光耦绝不是随便串一颗 1kΩ 电阻就完事：必须核算发光管工作电流 If、考虑光耦使用 5 年后的 CTR（电流传输比）衰减余量，并在安全联锁链（如 SI-V300 TB_PG）中死守常闭（1-Form-B）与常开（1-Form-A）极性！',
    whenToUse: '24V 工业数字量 DI 输入、跨高压域隔离反馈、多电源轨 PowerGood 并联线或（Wired-OR）安全联锁链。',
    howItWorks: [
      '① 左侧 24V 信号经限流电阻 R_IN 流过内部红外 LED（正向压降 Vf ≈ 1.2V），驱动 LED 发光（推荐工作电流 If = 5~10mA）。',
      '② 光线穿过绝缘层照射右侧光敏三极管（或 PhotoMOS 开关），使其饱和导通，将上拉至 3.3V 的输出脚 TB_PG 拉低至 ~0.2V。',
      '③ SI-V300 9 路并联线或（Wired-OR）联锁：9 颗光耦输出集电极全部并联在一条上拉的 TB_PG 总线上——只要任意 1 路触发导通，整条 TB_PG 立刻被拉低报警停机！',
      '④ 常闭（TLP4176G，1-Form-B）与常开（TLP3215，1-Form-A）区别：TLP4176G 没电时触点默认闭合、通电时才断开（适合断线/掉电即自动告警的“失效安全 Fail-Safe”设计！）。',
    ],
    formulas: [
      {
        name: '24V 输入限流电阻阻值与发热功率核算',
        expr: 'R_IN = (Vin - 1.2V) / If；P_R = If² × R_IN = (Vin - 1.2V) × If',
        example: '24V 输入、目标 If = 9.5mA：R_IN = 22.8V / 9.5mA = 2.4kΩ；功耗 P = 22.8V × 9.5mA = 0.217W → 必须选 1206（0.25W~0.5W）或两颗 1.2kΩ 0805 串联分担功耗，绝不能用 0402/0603！',
      },
      {
        name: 'CTR 电流传输比老化余量校核（防用两年后不导通！）',
        expr: 'If × CTR_min × 0.5（老化降额） ≥ Ic_sat = Vcc / R_PU',
        example: '光耦最低档 CTR_min = 50%、按 50% 老化余量折算有效 CTR = 25%；If = 8mA 时可稳定驱动 Ic = 2mA；3.3V 上拉选 R_PU = 4.7kΩ（仅需 0.7mA），裕量高达 2.8 倍！',
      },
    ],
    designSpecs: [
      '普通晶体管光耦（PC817 / EL357）开关速度较慢（仅适合 ≤ 10~20kHz 开关量）；若是高速串口/SPI/CAN 隔离，必须改用高速光耦（6N137）或数字隔离器（ADuM1201 / CA-IS3722）！',
      '多路并联线或（如 TB_PG 9 路并联）每路输出进入总轨前务必串一颗 0Ω 排查电阻 + 测试点 TP，出故障时逐颗拆掉一分钟定位元凶！',
    ],
    keyParts: [
      { part: 'U_OPTO (隔离器件)', value: 'EL357/PC817 (通用)；TLP4176G (常闭NC) / TLP3215 (常开NO)', role: '实现 2.5kV~5kV 电气隔离与联锁触点逻辑' },
      { part: 'R_IN (输入限流)', value: '2.4kΩ 0.5W (1206) 对应 24V；470Ω 0603 对应 5V', role: '控制 LED 发光电流在 5~10mA 且不超功率发烫' },
      { part: 'R_PU (输出上拉)', value: '4.7kΩ ~ 10kΩ 到 3.3V_MCU', role: '控制饱和导通电流远低于 CTR 老化下限' },
    ],
    ifWrong: [
      '24V 输入用 0603 电阻（额定 0.1W）承受 0.22W 长期功耗：运行几周后电阻烤焦阻值漂移甚至开路！',
      '把常闭光耦（TLP4176G）误贴成常开（TLP3215）：正常上电联锁逻辑彻底反转，业务 24V 永远被锁死起不来！',
      '两侧地符号误用同名 GND：隔离墙形同虚设。',
    ],
    orcadTip: '在 OrCAD 中用醒目字体标注光耦触点类型（NC 常闭 / NO 常开），两侧地严格命名 GND_24V 与 GND_MCU，并给多路并联链路加上 0Ω 隔离测试点。',
    recommendedCalc: 'led',
  },
];
