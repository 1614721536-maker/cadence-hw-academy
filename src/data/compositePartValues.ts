import type { CompositeCircuitId } from '../types';

export interface CompositeSinglePart {
  refDes: string;
  shortVal: string;
  name: string;
}

/**
 * Representative operating conditions for each of the 12 composite schematics.
 * All listed part values are ONE self-consistent engineering reference set for
 * BOM comparison — always recalculate for your own rail, load, and datasheet.
 */
export const COMPOSITE_REF_CONDITIONS: Record<CompositeCircuitId, string> = {
  'comp-power-tree-24v':
    '参考工况：24V 工业输入 → +5V/1.5A → +3.3V/0.5A（U1 按 LMR36015，V_FB=1.0V，V_EN_RISE=1.23V）',
  'comp-mcu-usbc-powerpath':
    '参考工况：USB-C 24Pin 全功能母座 5V（A4/A9/B4/B9 并联 VBUS，A5/B5 独立 5.1kΩ，A6=B6/A7=B7 D±，本板 STM32 仅 USB 2.0 故 SS/SBU 置 NC）/ 1S 3.7V 锂电 → +3.3V（STM32F407VGT6 · LQFP100，内部稳压开启，8MHz 晶振 C_L=12pF）',
  'comp-ate-prog-port':
    '参考工况：+5V_IN → V_DUT，TPS73101 连续输出上限 150mA，须按结温降额。调节下限为 V_FB（典型 1.204V），1.2V 为名义目标，须核对容差、负载与分流压降。图示 U4 SN74LVC1T45 推荐 1.65~5.5V，1.2V 档须另选如 SN74AXC1T45（0.65~3.6V）。',
  'comp-halfbridge-ocp-drive':
    '纸面工况：+VBUS=24V、+12V_DRV、低边检流 10mΩ；3.3V 上拉与120mV参考，理想动作/恢复门限约151/119mV（15.1/11.9A），本图无故障锁存。',
  'comp-sensor-afe-chain':
    '参考工况：+5V_SW → 低噪 AVDD=3.3V、V_EXC=2.5V、INA333 增益 ≈201、Sallen-Key f_c≈1.07kHz',
  'comp-isolated-comm-ch':
    '参考工况：C1 在 +5V_PRI/GND1，C2 在 +5V_ISO_RAW/GND_ISO，C3 在 +3V3_ISO/GND_ISO。RS485 双端 120Ω 并联为 60Ω。端口保护参考 GND_ISO，本图未画 PE 接线。',
  'comp-plc-dido-isolated':
    '参考工况：24V DI 采用双向输入光耦，先辨认 DI 与 COM，再推算两种接法。DO 线圈 24V，栅极驱动轨 12V，触点负载须另核。',
  'comp-redundancy-efuse-wdt':
    '纸面算例：双路 12V 冗余供电，eFuse 限流约 5A。V_REF 取 2.500V，窗口约 10.73～13.10V。24V 需重新选型。',
  'comp-precision-ccs-eload':
    '纸面工况：2.5V 外参、V_SET 满码约 0.248V、R_SENSE=100mΩ，理想吸收约 2.48A。U4 固定 20× 需约 4.96V，3.3V 供电及 ADC 均不支持满量程。30V 与 2.48A 不能直接作为连续额定值。',
  'comp-usbpdbuckboost-wide':
    '纸面工况：SPR USB-PD 5~20V 与 4S 锂电名义端电压12~16.8V。FUSB302B 加主控协议栈，SC8815 外置四开关，目标功率上限由协商档位和功率级较低者决定。未实现 EPR 28V。',
  'comp-eth-rmii-qspi':
    '参考工况：3.3V QSPI NOR Flash + 50MHz 同源时钟 + LAN8720A 百兆 RMII 以太网',
  'comp-acdc-flyback-iso':
    '参考工况：通用 85~265Vac → 隔离 12V/2A（24W，TL431 V_REF=2.495V，f_sw≈65kHz，Np:Ns≈6:1）',
};

/**
 * Typical reference values keyed by exact `componentMatrix[i].refDes` strings
 * across all 12 composite sheets (120 cards total).
 */
export const COMPOSITE_CARD_VALUES: Record<CompositeCircuitId, Record<string, string>> = {
  'comp-power-tree-24v': {
    F1: '2A / 60V 快断保险丝（1206）',
    D1: 'SMBJ28A（单向 TVS，V_RWM=28V，V_C=45.4V，600W）',
    Q1: 'AOD417（-60V / -24A PMOS，V_GS=±20V，48mΩ）',
    'D2 / R1': 'D2: BZT52C12（12V 稳压管） · R1: 10kΩ（0805，24V 时 I_Z≈1.2mA / 14.4mW）',
    'C1 / C2': 'C1: 10µF/50V X7R（1210） · C2: 100nF/50V X7R（0603）',
    'R2 / R3': 'R2: 130kΩ 1% · R3: 10kΩ 1%（V_EN=1.23V → UVLO≈17.2V 开启）',
    C3: '100nF / 16V X7R（0402/0603，紧贴 BST-SW）',
    L1: '10µH / I_sat≥3A（一体屏蔽电感，@400kHz~1MHz）',
    'R4 / R5': 'R4: 40.2kΩ 1% · R5: 10kΩ 1%（V_FB=1.0V → 5.02V）',
    'R6 / R7 / C6': 'R6: 10kΩ · R7: 100kΩ · C6: 100nF/16V X7R（τ≈11ms 延时）',
    'FB1 / C8 / C9': 'FB1: 600Ω@100MHz（≥500mA） · C8: 10µF/10V · C9: 100nF/16V',
  },
  'comp-mcu-usbc-powerpath': {
    'R1 / R2': '5.1kΩ 1% ×2（0402/0603，CC1/CC2 独立下拉 Rd）',
    J1: 'USB-C 24P · 全脚位母座 · USB 2.0',
    D2: 'USBLC6-2SC6 · 双路低容 ESD 阵列',
    R10: '10kΩ 1% · VBUS 检测上臂',
    R11: '15kΩ 1% · VBUS 检测下臂',
    U1: 'TP4056 · 单节充电控制器',
    J2: '3.7V 1S · 受保护单节电池接口',
    U2: 'RT9013-33 · 3.3V 低压差稳压器',
    C2: '10µF/10V · LDO 输出电容',
    C3: '1µF/10V · VDDA 旁路',
    U3: 'STM32F407VGT6 · 主控 · LQFP100',
    SW1: 'NO · 常开复位键',
    C7: '2.2µF/10V · VCAP1 稳环电容',
    C8: '2.2µF/10V · VCAP2 稳环电容',
    J3: 'SWD 5P · 五线调试座',
    R7: '33Ω · SWDIO 串阻',
    R8: '33Ω · SWCLK 串阻',
    R9: '1kΩ · LED 限流电阻',
    LED1: '0603 绿 · 高电平心跳灯',
    D1: 'B5819W / MBR120（1A 肖特基，低 V_F）',
    Q1: 'AO3401A（-30V / -4A 逻辑电平 PMOS，85mΩ@-2.5V）',
    R3: '10kΩ（0402/0603，插 USB 仅耗 0.5mA，另核热漏电）',
    C1: '10µF / 10V X7R',
    FB1: '600Ω@100MHz（0603，DCR≤0.3Ω，≥300mA）',
    'R4 / C4 / R5': 'R4: 10kΩ 上拉 · C4: 100nF/16V X7R · R5: 100Ω（按键串阻）',
    'Y1 / C5 / C6': 'Y1: 8MHz（C_L=12pF） · C5/C6: 18pF/50V C0G（按 C_stray≈3pF）',
    R6: '10kΩ（0402/0603，BOOT0 下拉）',
  },
  'comp-ate-prog-port': {
    U1: 'MCP4725（12-bit I2C DAC，0~3.3V 输出）',
    R3: '12kΩ 0.1%（0603 低温漂薄膜电阻）',
    U2: 'TPS73101（推荐连续 ≤150mA，V_FB=1.204V；90% V_NOM 下 I_CL=150/360/500mA）',
    R_EN: '100kΩ（0402/0603，U2.EN 默认下拉防开机高压冲击）',
    'R1 / R2': 'R1: 10kΩ 0.1% · R2: 8.2kΩ 0.1%（配 R3=12k，V_DAC 0.45~2.97V → 3.3~1.2V）',
    'C1 / C2': 'C1: 1µF/10V X7R（U2.IN） · C2: 2.2µF/10V X7R（U2.OUT 瞬态去耦）',
    R_SHUNT: '100mΩ 1%（1206 无感合金，0.5W，4 线 Kelvin）',
    U3: 'INA180A3（固定增益 100V/V，配 100mΩ → 10mV/mA）',
    U4: 'SN74LVC1T45（推荐 1.65~5.5V，带 I_off；1.2V 档不适用，须改 SN74AXC1T45 0.65~3.6V）',
    'CA / CB': 'CA: 100nF/16V X7R（紧贴 U4.VCCA） · CB: 100nF/16V X7R（紧贴 U4.VCCB）',
    R4: '330Ω（0603，3.3V 顶牛限流 ≈10mA）',
    D1: 'PESD5V0U1UL（5V 低容 ESD，C_j≤0.5pF）',
  },
  'comp-halfbridge-ocp-drive': {
    U1: 'IR2104S（600V 半桥驱动，内置约 520ns 死区）',
    D_BOOT: 'ES1D（200V / 1A 超快恢复，t_rr≤35ns；更高母线改 US1M）',
    C_BOOT: '470nF / 25V X7R（0603/0805，紧贴 VB-VS）',
    'R_G1 / R_G2': '10Ω ×2（0805，按实测振铃在 4.7~22Ω 微调）',
    D_OFF: '1N4148W（100V，t_rr=4ns，适配 IR2104 灌电流）',
    'Q1 / Q2': 'BSC060N06NS / STP55NF06 ×2（60V 功率 NMOS）',
    C_HF: '1µF / 50V X7R（0805/1206 无极性陶瓷，紧贴 Q1.D 与 PGND）',
    C_BUS: '470µF / 50V 低 ESR 铝电解（有极性，高纹波电流额定）',
    R_S: '10mΩ 1%（2512 无感合金，3W；10A 时 1.0W，15A → 150mV）',
    'R_F / C_F': 'R_F: 100Ω · C_F: 1nF/50V C0G（τ=100ns LEB 消隐）',
    U2: 'LM393（开集电极输出，参考120mV；TLV3501 为推挽，不能照搬）',
    'R_REF / R_H / R_PU': '10kΩ / 1MΩ / 10kΩ，V_REF=120mV，V_PU=3.3V，理想动作151.2mV，恢复118.8mV',
  },
  'comp-sensor-afe-chain': {
    'R_F1 / R_F2': '1kΩ 0.1% ×2（严格等值匹配）',
    C_DIFF: '10nF / 50V C0G（配每侧 C_CM=1nF，忽略桥输出电阻时差模极点约7.58kHz）',
    'C_CM1 / C_CM2': '1nF/50V C0G ×2（按容差匹配）',
    U1: 'INA333（零漂移仪放，G = 1 + 100kΩ / R_G）',
    R_G: '499Ω 0.1% 25ppm（G = 201.4）',
    U2: 'OPA333 / OPA2333（零漂移跟随，输出 VREF/2=1.25V）',
    'R1 / R2 / C1 / C2': 'R1/R2: 10kΩ 1% · C1: 22nF C0G · C2: 10nF C0G（f_c≈1.07kHz，Q≈0.74）',
    U3: 'OPA376（低噪轨到轨，GBW=5.5MHz ≫ f_c）',
    'R_ISO / C_ADC': 'R_ISO: 47Ω · C_ADC: 1nF/50V C0G（τ=47ns）',
    D1: 'BAT54S（串联双肖特基；1脚GND，2脚AVDD，3脚ADC_IN；核对实际温度/反压下漏电、正向压降与注入电流）',
    'Q1 / R_B / C_B': 'Q1: BC847C · R_B: 1kΩ · C_B: 47µF/10V（无负载近似 f_c≈3.4Hz）',
    'R_STOP / C_OUT': 'R_STOP: 100Ω · C_OUT: 10µF/10V（射极侧有效容值及稳定性另核）',
  },
  'comp-isolated-comm-ch': {
    U2: 'B0505S-1WR3（1W 非稳压隔离模块，空载可达 ~6V）',
    'C1 / C2 / C3': 'C1 4.7µF/16V · C2 10µF/16V · C3 2.2µF/10V 铝电解（校核 ESR）',
    'C4 / C5': 'C4 100nF/16V（VCC1） · C5 100nF/16V（VCC2）',
    U3: 'SPX3819M5-3.3（耐压 16V，稳出 +3.3V_ISO）',
    U1: 'ISO7741DWR（宽体 SOIC-16W，5kVrms，3+1 通道）',
    C_Y: '1nF / Y1 安规电容（250Vac / 4kV）',
    R_S1: '33Ω（0402/0603，源端串联阻尼）',
    U4: 'SN65HVD72 / MAX3485（3.3V 半双工 RS485）',
    'R_PU / R_PD': '390Ω ×2（@3.3V 并 60Ω 终端得 236mV；仅主机端安装）',
    'R_TERM / JP1': '120Ω 1%（0805/1206）+ 2Pin 跳线帽（仅两端安装）',
    'PTC1 / PTC2': '100mA / 60V 自恢复 PTC ×2（同批冷阻匹配）',
    SM712: 'Littelfuse SM712-02HTG（V_RWM −7V / +12V，600W 峰值，8/20µs）',
  },
  'comp-plc-dido-isolated': {
    D1: 'SMBJ33CA（双向 TVS，V_RWM=33V，V_C=53.3V）',
    R1: '4.7kΩ 0.5W（24V、V_F 假设 1.2V 时，I_F≈4.85mA，P_R1≈0.111W）',
    C1: '100nF / 100V X7R（无极性 MLCC）',
    U1: 'PC814（交流输入，内部两颗 LED 反并联。须按实装型号核对引脚、双向 CTR 和隔离参数）',
    U2: 'SN74LVC1G14（单路施密特触发反相器）',
    R4: '20kΩ（0603，栅极下拉防悬空误吸合）',
    Q1: 'BSS123 / DMN10H220L（100V 低边 NMOS，余量 >1.3×53.5V）',
    'D3 / D4': 'D3: 1N4148W / US1M · D4: BZT52C24（24V 稳压管）',
    'R_SN / C_SN': 'R_SN: 100Ω（1206 抗脉冲） · C_SN: 100nF / 275Vac（安规 X2）',
    F1: '3A / 250Vac 保险丝（低于继电器 5A 触点额定）',
  },
  'comp-redundancy-efuse-wdt': {
    'U1 / U2': 'LM74700-Q1 ×2（3.2~65V 理想二极管控制器）',
    'Q1 / Q2': 'BSC010N04LS / AON6504 ×2（40V 低阻 NMOS，S→D）',
    U3: 'TPS259824LNRGE（TPS25982 系列推荐输入 2.7～24V。本例选限流型，输入过压关断典型值 16.9V，仅用于此 12V 算例）',
    C_DVDT: '10nF / 25V C0G/X7R（按有效值 10nF 估算，典型斜率 0.46V/ms，升至 12V 约 26ms）',
    R_ILIM: '301Ω 1%（I_LIM≈1460/301 + 0.11≈4.96A，实际门槛须核对公差与温度）',
    'R1 / R2 / R3': 'R1: 76.8kΩ · R2: 4.22kΩ · R3: 19.1kΩ，均 1%（按标称阻值和 V_REF=2.500V 得 10.73～13.10V）',
    'U4A / U4B': 'LM393 双比较器，开集电极输出共用 R_PU=10kΩ。取独立 2.500V 基准做推算，实际核对基准偏差和共模范围。',
    Q3: '2N7002 / AO3400 + R_DIS=47Ω 1W（脉冲限流泄放）',
    U6: 'TPS3823-33（t_WD≈1.6s；需开漏线与选 TPS3828）',
    JP_WDT: '2.54mm 2Pin 跳线帽 / 0Ω 预留（量产短接）',
  },
  'comp-precision-ccs-eload': {
    'U1 / U2': 'REF3025 提供 2.500V 外参，MCP4921 用 5V 供电、SPI、12 位、增益 1。满码输出理想值为 2.5×4095/4096 V。',
    'R1 / R2 / C1': 'R1=90.9kΩ、R2=10kΩ（均 0.1%）、C1=100nF C0G。满码 V_SET≈0.248V。',
    U3: 'OPA188（+12V 单电源，输入共模含 0V）',
    R_ISO: '100Ω，隔离栅容。钳位时按实测两端压差和持续时间校核电阻与驱动级功耗。',
    C_F: '2.2nF / 50V C0G，补偿初值需验证。',
    R_FB: '10kΩ 1%，R_FB·C_F=22µs。',
    Q1: 'IXTH75N10L2（100V 线性 MOSFET），按壳温核对直流安全工作区。',
    R_GS: '100kΩ 跨接 Q1 栅源，失驱时泄放栅电荷。',
    'J_DUT / F1 / D1': 'J_DUT 正端经 F1（5A/60V 示意）到 Q1 漏极，D1（SMBJ36A）阴极接保险后端、阳极接 PGND。负端回 PGND。',
    R_SENSE: '100mΩ 0.1% 四线无感合金。2.48A 约耗散 0.615W，按温升和降额选取。',
    U4: 'INA180A1 固定 20×，+3.3V 供电。100mA 时约 0.20V，2.48A 理想需 4.96V，实际输出饱和。',
    'RT1 / R3': '+5V → R3（10kΩ）→ V_NTC → RT1（10kΩ@25°C，B=3950K 示例）→ GND。',
    U5: 'LM393（+12V 对地供电），V_NTC 接反相端，V_TH 接同相端。具体温度取决于热敏曲线、迟滞网络和安装位置。',
    'R_TOP / R_BOT / R_H': 'R_TOP=82kΩ 接 +5V，R_BOT=10kΩ 接地，R_H=100kΩ 从 U5 输出正反馈。理想动作/释放门限约 0.499V / 0.893V。',
    R_PU: '4.7kΩ 接 +5V，为 U5 开集电极输出提供上拉，计入 R_H 负载后高态约 4.82V。',
    Q2: '2N7002，源极接地，漏极接 R_ISO 后的 Q1.G，栅极接 U5 输出。',

  },
  'comp-usbpdbuckboost-wide': {
    U1: 'FUSB302B（PD2.0 BMC 物理层/CC 控制，需主控协议与电源路径策略；HUSB238 仅 Sink）',
    'Q_IN / Q_OUT': 'BSC050N04LS / AON6512（40V 背靠背 NMOS ×2）',
    'Q1 / Q2': 'BSC035N04LS / AON6504 ×2（40V，低 Q_g / R_DS(on)）',
    'Q3 / Q4': 'BSC035N04LS / AON6504 ×2（40V，低 Q_g / R_DS(on)）',
    L1: '4.7µH / I_sat≥15A（一体屏蔽合金电感）',
    'C_IN / C_IN_B': 'C_IN: 22µF/50V X7R ×4（无极性 MLCC） · C_IN_B: 100µF/35V 固态（有极性，仅示例 SPR 20V 包络）',
    'C_OUT / C_OUT_B': 'C_OUT: 22µF/35V X7R ×4（无极性 MLCC） · C_OUT_B: 100µF/35V 固态（有极性）',
    'R_SNS1 / R_SNS2': '10mΩ 1% ×2（2512 无感合金，2W，Kelvin）',
    'C_BT1 / C_BT2': '100nF / 16V X7R ×2（紧贴 BST-SW）',
    U2: 'SC8815（外置四开关双向控制器；BQ25792 内置四开关，需按独立方案重新画图）',
  },
  'comp-eth-rmii-qspi': {
    U2: 'W25Q64JV / W25Q128JV（3.3V，133MHz QSPI Flash）',
    R_SER: '33Ω（0402 源端串阻，22~33Ω 按眼图微调）',
    Y1: '50MHz 有源晶振（3.3V，±25ppm，3225）',
    U3: 'LAN8720A（电流型 RMII PHY；或 DP83848）',
    R_BIAS: '12.1kΩ 1%（LAN8720A 专用；DP83848 用 4.87kΩ 1%）',
    R_MDIO: '1.5kΩ（0402/0603，上拉至 +3.3V）',
    'R_PU1~4': '49.9Ω 1% ×4（紧贴 PHY，上拉至 +3.3V_AVDD）',
    T1: 'H1102NL（100M 1:1 网络变压器 + CMC，1.5kVrms）',
    'R_BS / C_HV': 'R_BS: 75Ω 1% ×4 · C_HV: 1nF / 2kV（1206 接 CHASSIS）',
    D_ESD: 'SRV05-4 / USBLC6-4（C_j≤3pF，四通道低容）',
  },
  'comp-acdc-flyback-iso': {
    F1: 'T2A / 250Vac（慢断安规保险丝）',
    'MOV1 / NTC1': 'MOV1: 10D471K（300Vac 压敏） · NTC1: 5D-9（5Ω@25°C）',
    'CX1 / L_CM': 'CX1: 0.22µF/275Vac（X2 安规） · L_CM: 10mH/1A（共模）',
    'DB1 / C_BULK': 'DB1: KBP206（600V/2A） · C_BULK: 68µF/400V（105°C 电解）',
    'U1 / R_CS': 'U1: UC3842B / OB2263 · R_CS: 0.56Ω 1%（1W 无感合金）',
    Q1: '4N65 / 6N65（650V / 4~6A 高压开关 NMOS）',
    'R_C / C_C / D_C': 'R_C: 47kΩ/2W · C_C: 2.2nF/1kV · D_C: US1M/FR107（1kV 快恢复）',
    T1: 'EE25（L_p≈1.0mH，Np:Ns≈6:1，TIW 三层绝缘）',
    'D_SEC / C_O1': 'D_SEC: SB5100（100V 肖特基） · C_O1: 1000µF/25V（低 ESR）',
    'U2 / U3 / C_Y': 'U2: TL431（38.3k/10k→12.05V） · U3: PC817C（宽距） · C_Y: 2.2nF Y1',
  },
};

/**
 * Every individual clickable component rendered on each composite SVG.
 * Powers the quick-locate pill bar, fixed status readout, and Tab 1 tooltips.
 */
export const COMPOSITE_SINGLE_PARTS: Record<CompositeCircuitId, CompositeSinglePart[]> = {
  'comp-power-tree-24v': [
    { refDes: 'J1', shortVal: '24V 端子', name: '电源输入接口' },
    { refDes: 'F1', shortVal: '2A/60V', name: '快断保险丝' },
    { refDes: 'D1', shortVal: 'SMBJ28A', name: '入口 TVS' },
    { refDes: 'Q1', shortVal: 'AOD417 (-60V)', name: '防反接 PMOS' },
    { refDes: 'D2', shortVal: '12V 稳压', name: 'G-S 钳位稳压管' },
    { refDes: 'R1', shortVal: '10kΩ', name: 'PMOS 下拉电阻' },
    { refDes: 'C1/C2', shortVal: '10µF+0.1µF/50V', name: 'Buck 输入去耦' },
    { refDes: 'R2', shortVal: '130kΩ 1%', name: 'UVLO 上分压' },
    { refDes: 'R3', shortVal: '10kΩ 1%', name: 'UVLO 下分压' },
    { refDes: 'U1', shortVal: 'LMR36015', name: '同步 Buck 芯片' },
    { refDes: 'C3', shortVal: '100nF/16V', name: '自举电容 BST-SW' },
    { refDes: 'L1', shortVal: '10µH/3A', name: '主功率电感' },
    { refDes: 'C4/C5', shortVal: '22µF/16V ×2', name: 'Buck 输出电容' },
    { refDes: 'R4', shortVal: '40.2kΩ 1%', name: 'FB 上分压 (→5.02V)' },
    { refDes: 'R5', shortVal: '10kΩ 1%', name: 'FB 下分压' },
    { refDes: 'R6', shortVal: '10kΩ', name: 'PG 上拉电阻' },
    { refDes: 'R7', shortVal: '100kΩ', name: 'EN 延时电阻' },
    { refDes: 'C6', shortVal: '100nF/16V', name: 'EN 延时电容' },
    { refDes: 'U2', shortVal: 'RT9013-33', name: '3.3V 后级 LDO' },
    { refDes: 'C7', shortVal: '10µF/10V', name: 'LDO 输出电容' },
    { refDes: 'R8', shortVal: '0Ω', name: '调试断开电阻' },
    { refDes: 'FB1', shortVal: '600Ω@100MHz', name: '模拟域磁珠' },
    { refDes: 'C8/C9', shortVal: '10µF+0.1µF', name: 'AVDD 去耦电容' },
  ],
  'comp-mcu-usbc-powerpath': [
    { refDes: 'J1', shortVal: 'USB-C 24P', name: '全脚位母座 · USB 2.0' },
    { refDes: 'R1', shortVal: '5.1kΩ 1%', name: 'CC1 下拉 Rd' },
    { refDes: 'R2', shortVal: '5.1kΩ 1%', name: 'CC2 下拉 Rd' },
    { refDes: 'D2', shortVal: 'USBLC6-2SC6', name: '双路低容 ESD 阵列' },
    { refDes: 'R10', shortVal: '10kΩ 1%', name: 'VBUS 检测上臂' },
    { refDes: 'R11', shortVal: '15kΩ 1%', name: 'VBUS 检测下臂' },
    { refDes: 'U1', shortVal: 'TP4056', name: '单节充电控制器' },
    { refDes: 'J2', shortVal: '3.7V 1S', name: '受保护单节电池接口' },
    { refDes: 'D1', shortVal: 'B5819W', name: 'VBUS 隔离肖特基' },
    { refDes: 'Q1', shortVal: 'AO3401A', name: '电池切换 PMOS' },
    { refDes: 'R3', shortVal: '10kΩ', name: 'PMOS 下拉泄放' },
    { refDes: 'U2', shortVal: 'RT9013-33', name: '3.3V 低压差稳压器' },
    { refDes: 'C1', shortVal: '10µF/10V', name: 'VSYS 去耦电容' },
    { refDes: 'C2', shortVal: '10µF/10V', name: 'LDO 输出电容' },
    { refDes: 'FB1', shortVal: '600Ω@100MHz', name: 'VDDA 隔离磁珠' },
    { refDes: 'C3', shortVal: '1µF/10V', name: 'VDDA 旁路' },
    { refDes: 'U3', shortVal: 'STM32F407VGT6', name: '主控 · LQFP100' },
    { refDes: 'R4', shortVal: '10kΩ', name: 'NRST 上拉电阻' },
    { refDes: 'C4', shortVal: '100nF/16V', name: 'NRST 复位电容' },
    { refDes: 'R5', shortVal: '100Ω', name: '按键串阻' },
    { refDes: 'SW1', shortVal: 'NO', name: '常开复位键' },
    { refDes: 'Y1', shortVal: '8MHz', name: '无源晶振' },
    { refDes: 'C5', shortVal: '18pF C0G', name: 'OSC_IN 负载电容' },
    { refDes: 'C6', shortVal: '18pF C0G', name: 'OSC_OUT 负载电容' },
    { refDes: 'C7', shortVal: '2.2µF/10V', name: 'VCAP1 稳环电容' },
    { refDes: 'C8', shortVal: '2.2µF/10V', name: 'VCAP2 稳环电容' },
    { refDes: 'R6', shortVal: '10kΩ', name: 'BOOT0 下拉' },
    { refDes: 'J3', shortVal: 'SWD 5P', name: '五线调试座' },
    { refDes: 'R7', shortVal: '33Ω', name: 'SWDIO 串阻' },
    { refDes: 'R8', shortVal: '33Ω', name: 'SWCLK 串阻' },
    { refDes: 'R9', shortVal: '1kΩ', name: 'LED 限流电阻' },
    { refDes: 'LED1', shortVal: '0603 绿', name: '高电平心跳灯' },
  ],
  'comp-ate-prog-port': [
    { refDes: 'U1', shortVal: 'MCP4725', name: 'I2C 偏置 DAC' },
    { refDes: 'R3', shortVal: '12kΩ 0.1%', name: 'DAC 注入电阻' },
    { refDes: 'C1', shortVal: '1µF/10V', name: 'LDO 输入去耦' },
    { refDes: 'R_EN', shortVal: '100kΩ', name: 'U2.EN 默认下拉' },
    { refDes: 'U2', shortVal: 'TPS73101', name: '防倒灌可调 LDO' },
    { refDes: 'R1', shortVal: '10kΩ 0.1%', name: 'FB 上分压' },
    { refDes: 'R2', shortVal: '8.2kΩ 0.1%', name: 'FB 下分压' },
    { refDes: 'C2', shortVal: '2.2µF/10V', name: 'LDO 输出去耦' },
    { refDes: 'R_SHUNT', shortVal: '100mΩ 1%', name: '高边采样电阻' },
    { refDes: 'U3', shortVal: 'INA180A3', name: '检流放大器' },
    { refDes: 'CA', shortVal: '100nF/16V', name: 'VCCA 本地去耦' },
    { refDes: 'U4', shortVal: '74LVC1T45', name: '显式方向转换器' },
    { refDes: 'CB', shortVal: '100nF/16V', name: 'VCCB 跟踪去耦' },
    { refDes: 'R4', shortVal: '330Ω', name: '防顶牛限流电阻' },
    { refDes: 'D1', shortVal: '5V/0.5pF', name: '低容 ESD 管' },
    { refDes: 'J1', shortVal: 'DUT 端口', name: '待测板接插件' },
  ],
  'comp-halfbridge-ocp-drive': [
    { refDes: 'U1', shortVal: 'IR2104S', name: '半桥栅极驱动' },
    { refDes: 'D_BOOT', shortVal: 'ES1D', name: '自举二极管' },
    { refDes: 'C_BOOT', shortVal: '470nF/25V', name: '自举电容' },
    { refDes: 'R_G1', shortVal: '10Ω', name: '高边栅极电阻' },
    { refDes: 'D_OFF', shortVal: '1N4148W', name: '快关旁路管' },
    { refDes: 'R_G2', shortVal: '10Ω', name: '低边栅极电阻' },
    { refDes: 'Q1', shortVal: '60V NMOS', name: '高边功率管' },
    { refDes: 'Q2', shortVal: '60V NMOS', name: '低边功率管' },
    { refDes: 'C_HF', shortVal: '1µF/50V X7R', name: '高频陶瓷去耦电容' },
    { refDes: 'C_BUS', shortVal: '470µF/50V', name: '母线电解储能电容' },
    { refDes: 'R_S', shortVal: '10mΩ/3W', name: '低边采样电阻' },
    { refDes: 'R_F', shortVal: '100Ω', name: 'LEB 滤波电阻' },
    { refDes: 'C_F', shortVal: '1nF C0G', name: 'LEB 滤波电容' },
    { refDes: 'U2', shortVal: 'LM393', name: '硬件过流比较器' },
    { refDes: 'R_REF', shortVal: '10kΩ', name: '基准串联电阻' },
    { refDes: 'R_H', shortVal: '1MΩ', name: '迟滞反馈电阻' },
    { refDes: 'R_PU', shortVal: '10kΩ', name: '开集电极上拉' },
  ],
  'comp-sensor-afe-chain': [
    { refDes: 'BRIDGE', shortVal: '全桥传感器', name: '惠斯通电桥' },
    { refDes: 'R_F1', shortVal: '1kΩ 0.1%', name: 'RFI 滤波电阻+' },
    { refDes: 'R_F2', shortVal: '1kΩ 0.1%', name: 'RFI 滤波电阻−' },
    { refDes: 'C_DIFF', shortVal: '10nF C0G', name: '差模滤波电容' },
    { refDes: 'C_CM1', shortVal: '1nF C0G', name: '正输入共模滤波电容' },
    { refDes: 'C_CM2', shortVal: '1nF C0G', name: '负输入共模滤波电容' },
    { refDes: 'U1', shortVal: 'INA333', name: '仪表放大器' },
    { refDes: 'R_G', shortVal: '499Ω 0.1%', name: '增益电阻 (G≈201)' },
    { refDes: 'U2', shortVal: 'OPA333', name: 'REF 跟随器' },
    { refDes: 'R1', shortVal: '10kΩ 1%', name: '滤波电阻 1' },
    { refDes: 'R2', shortVal: '10kΩ 1%', name: '滤波电阻 2' },
    { refDes: 'C1', shortVal: '22nF C0G', name: 'Sallen-Key 电容 1' },
    { refDes: 'C2', shortVal: '10nF C0G', name: 'Sallen-Key 电容 2' },
    { refDes: 'U3', shortVal: 'OPA376', name: '抗混叠缓冲运放' },
    { refDes: 'R_ISO', shortVal: '47Ω', name: 'ADC 隔离电阻' },
    { refDes: 'C_ADC', shortVal: '1nF C0G', name: 'ADC 采样电容' },
    { refDes: 'D1', shortVal: 'BAT54S', name: '肖特基钳位管' },
    { refDes: 'R_B', shortVal: '1kΩ', name: '电容倍增偏置' },
    { refDes: 'C_B', shortVal: '47µF/10V', name: '基极滤波电容' },
    { refDes: 'Q1', shortVal: 'BC847C', name: '射随倍增三极管' },
    { refDes: 'R_STOP', shortVal: '100Ω', name: '基极阻尼电阻' },
    { refDes: 'C_OUT', shortVal: '10µF/10V', name: '射极输出旁路电容' },
  ],
  'comp-isolated-comm-ch': [
    { refDes: 'U2', shortVal: 'B0505S', name: '隔离 DC-DC' },
    { refDes: 'U3', shortVal: 'SPX3819-33', name: '副边后级 LDO' },
    { refDes: 'C1', shortVal: '4.7µF/16V', name: '原边输入滤波' },
    { refDes: 'C2', shortVal: '10µF/16V', name: '副边原始轨滤波' },
    { refDes: 'C3', shortVal: '2.2µF/10V', name: '副边 LDO 输出电容' },
    { refDes: 'C_Y', shortVal: '1nF Y1', name: '跨缝安规 Y 电容' },
    { refDes: 'R_S1', shortVal: '33Ω', name: '输入阻尼电阻' },
    { refDes: 'U1', shortVal: 'ISO7741', name: '宽体数字隔离器' },
    { refDes: 'C4', shortVal: '100nF/16V', name: 'VCC1 原边去耦' },
    { refDes: 'C5', shortVal: '100nF/16V', name: 'VCC2 副边去耦' },
    { refDes: 'U4', shortVal: 'SN65HVD72', name: 'RS485 收发器' },
    { refDes: 'R_PU', shortVal: '390Ω', name: 'A 线偏置上拉' },
    { refDes: 'R_PD', shortVal: '390Ω', name: 'B 线偏置下拉' },
    { refDes: 'JP1', shortVal: '2Pin 跳线', name: '终端跳线' },
    { refDes: 'R_TERM', shortVal: '120Ω 1%', name: '终端匹配电阻' },
    { refDes: 'PTC1', shortVal: '100mA/60V', name: 'A 线自恢复 PTC' },
    { refDes: 'PTC2', shortVal: '100mA/60V', name: 'B 线自恢复 PTC' },
    { refDes: 'SM712', shortVal: '-7V/+12V', name: 'RS485 专用 TVS' },
    { refDes: 'J1', shortVal: 'A / B 端子', name: 'RS485 接口' },
  ],
  'comp-plc-dido-isolated': [
    { refDes: 'J1', shortVal: '24V DI', name: '现场 DI 端子' },
    { refDes: 'D1', shortVal: 'SMBJ33CA', name: '双向 TVS' },
    { refDes: 'C1', shortVal: '100nF/100V', name: '无极性滤波电容' },
    { refDes: 'R1', shortVal: '4.7kΩ/0.5W', name: 'DI 限流电阻' },
    { refDes: 'U1', shortVal: 'PC814', name: '双向反并光耦' },
    { refDes: 'R2', shortVal: '10kΩ', name: '光耦输出上拉' },
    { refDes: 'C2', shortVal: '10nF/16V', name: '光耦输出滤波' },
    { refDes: 'U2', shortVal: '74LVC1G14', name: '施密特整形器' },
    { refDes: 'R_LED', shortVal: '330Ω', name: 'DO 光耦限流' },
    { refDes: 'U3', shortVal: 'PC817', name: 'DO 隔离驱动' },
    { refDes: 'R3', shortVal: '100Ω', name: '栅极串联电阻' },
    { refDes: 'R4', shortVal: '20kΩ', name: '栅极下拉电阻' },
    { refDes: 'Q1', shortVal: 'BSS123 100V', name: '低边驱动 NMOS' },
    { refDes: 'K1', shortVal: 'DC24V', name: '继电器线圈' },
    { refDes: 'D3', shortVal: '1N4148W', name: '续流二极管' },
    { refDes: 'D4', shortVal: '24V 稳压', name: '快断稳压管' },
    { refDes: 'F1', shortVal: '3A/250V', name: '触点保险丝' },
    { refDes: 'R_SN', shortVal: '100Ω', name: '灭弧电阻' },
    { refDes: 'C_SN', shortVal: '100nF X2', name: '灭弧 X2 电容' },
    { refDes: 'J2', shortVal: 'COM / NO', name: 'DO 触点端子' },
  ],
  'comp-redundancy-efuse-wdt': [
    { refDes: 'U1', shortVal: 'LM74700', name: 'A 路 OR-ing 控' },
    { refDes: 'Q1', shortVal: '40V NMOS', name: 'A 路通路管' },
    { refDes: 'U2', shortVal: 'LM74700', name: 'B 路 OR-ing 控' },
    { refDes: 'Q2', shortVal: '40V NMOS', name: 'B 路通路管' },
    { refDes: 'TVS', shortVal: 'SMBJ13A', name: '输入瞬态钳位' },
    { refDes: 'U3', shortVal: 'TPS259824LNRGE', name: '12V 算例的电子保险丝' },
    { refDes: 'R_ILIM', shortVal: '301Ω 1%', name: '限流设定电阻' },
    { refDes: 'C_DVDT', shortVal: '10nF/25V', name: '缓启动电容' },
    { refDes: 'D_FW', shortVal: 'SS34', name: '输出负压续流' },
    { refDes: 'C_OUT', shortVal: '220µF/25V', name: '母线输出电容' },
    { refDes: 'R1', shortVal: '76.8kΩ 1%', name: '窗口分压上阻' },
    { refDes: 'R2', shortVal: '4.22kΩ 1%', name: '窗口分压中阻' },
    { refDes: 'R3', shortVal: '19.1kΩ 1%', name: '窗口分压下阻' },
    { refDes: 'U4A', shortVal: 'LM393 (OV)', name: '过压比较器' },
    { refDes: 'U4B', shortVal: 'LM393 (UV)', name: '欠压比较器' },
    { refDes: 'R_PU', shortVal: '10kΩ', name: 'POK 线与上拉' },
    { refDes: 'U5', shortVal: 'LM3880', name: '多轨时序联锁' },
    { refDes: 'Q3', shortVal: '2N7002+47Ω', name: '掉电泄放管' },
    { refDes: 'U6', shortVal: 'TPS3823-33', name: '外部看门狗' },
    { refDes: 'JP_WDT', shortVal: '2Pin 跳线', name: '调试隔离跳线' },
  ],
  'comp-precision-ccs-eload': [
    { refDes: 'U1', shortVal: 'REF3025', name: '2.5V 精密基准' },
    { refDes: 'U2', shortVal: 'MCP4921', name: '设定 DAC' },
    { refDes: 'R1', shortVal: '90.9kΩ 0.1%', name: '衰减上电阻' },
    { refDes: 'R2', shortVal: '10kΩ 0.1%', name: '衰减下电阻' },
    { refDes: 'C1', shortVal: '100nF C0G', name: '设定滤波电容' },
    { refDes: 'U3', shortVal: 'OPA188', name: '误差运放' },
    { refDes: 'R_ISO', shortVal: '100Ω', name: '栅极隔离电阻' },
    { refDes: 'C_F', shortVal: '2.2nF C0G', name: '高频补偿电容' },
    { refDes: 'R_FB', shortVal: '10kΩ 1%', name: '反馈隔离电阻' },
    { refDes: 'R_GS', shortVal: '100kΩ', name: '栅极下拉电阻' },
    { refDes: 'Q1', shortVal: 'IXTH75N10L2', name: '线性功率 MOS' },
    { refDes: 'F1', shortVal: '5A/60V', name: '负载保险丝' },
    { refDes: 'D1', shortVal: 'SMBJ36A', name: '端口 TVS' },
    { refDes: 'J_DUT', shortVal: '被测电源±', name: '输入接线柱' },
    { refDes: 'R_SENSE', shortVal: '100mΩ 0.1%', name: 'Kelvin 合金电阻' },
    { refDes: 'U4', shortVal: 'INA180A1', name: '电流回读放大' },
    { refDes: 'R3', shortVal: '10kΩ 1%', name: 'NTC 上拉电阻' },
    { refDes: 'RT1', shortVal: '10kΩ NTC', name: '散热片热敏' },
    { refDes: 'U5', shortVal: 'LM393', name: '过温滞回比较器' },
    { refDes: 'R_TOP', shortVal: '82kΩ', name: '门限分压上臂' },
    { refDes: 'R_BOT', shortVal: '10kΩ', name: '门限分压下臂' },
    { refDes: 'R_H', shortVal: '100kΩ', name: '迟滞正反馈电阻' },
    { refDes: 'R_PU', shortVal: '4.7kΩ', name: '开集电极上拉' },
    { refDes: 'Q2', shortVal: '2N7002', name: '硬件急停下拉' },
  ],
  'comp-usbpdbuckboost-wide': [
    { refDes: 'J1', shortVal: 'USB-C', name: 'PD 输入接口' },
    { refDes: 'Q_IN', shortVal: '40V NMOS×2', name: '入口阻断管' },
    { refDes: 'U1', shortVal: 'FUSB302B', name: 'PD 协议芯片' },
    { refDes: 'R_SNS1', shortVal: '10mΩ 1%', name: '输入检流电阻' },
    { refDes: 'C_IN_B', shortVal: '100µF/35V', name: '输入固态储能电容' },
    { refDes: 'C_IN', shortVal: '22µF/50V×4', name: '输入高频 MLCC 组' },
    { refDes: 'Q1', shortVal: '40V NMOS', name: '左臂高边管' },
    { refDes: 'Q2', shortVal: '40V NMOS', name: '左臂低边管' },
    { refDes: 'L1', shortVal: '4.7µH/15A', name: '共享主电感' },
    { refDes: 'Q3', shortVal: '40V NMOS', name: '右臂高边管' },
    { refDes: 'Q4', shortVal: '40V NMOS', name: '右臂低边管' },
    { refDes: 'C_OUT', shortVal: '22µF/35V×4', name: '输出高频 MLCC 组' },
    { refDes: 'C_OUT_B', shortVal: '100µF/35V', name: '输出固态储能电容' },
    { refDes: 'R_SNS2', shortVal: '10mΩ 1%', name: '输出检流电阻' },
    { refDes: 'Q_OUT', shortVal: '40V NMOS×2', name: '出口隔离管' },
    { refDes: 'U2', shortVal: 'SC8815', name: '四开关控制器' },
    { refDes: 'C_BT1', shortVal: '100nF/16V', name: '左臂自举电容' },
    { refDes: 'C_BT2', shortVal: '100nF/16V', name: '右臂自举电容' },
  ],
  'comp-eth-rmii-qspi': [
    { refDes: 'U2', shortVal: 'W25Q128JV', name: 'QSPI Flash' },
    { refDes: 'R_SER', shortVal: '33Ω', name: '源端串联匹配' },
    { refDes: 'U1', shortVal: 'MCU / SoC', name: '主控 MAC' },
    { refDes: 'Y1', shortVal: '50MHz ±25ppm', name: '有源参考晶振' },
    { refDes: 'R_T1', shortVal: '33Ω', name: 'MAC 时钟串阻' },
    { refDes: 'R_T2', shortVal: '33Ω', name: 'PHY 时钟串阻' },
    { refDes: 'R_MDIO', shortVal: '1.5kΩ', name: 'MDIO 上拉电阻' },
    { refDes: 'U3', shortVal: 'LAN8720A', name: 'RMII PHY 芯片' },
    { refDes: 'R_BIAS', shortVal: '12.1kΩ 1%', name: '发射基准电阻' },
    { refDes: 'C_CR', shortVal: '1µF+470pF', name: 'VDDCR 稳环电容' },
    { refDes: 'R_PU1~4', shortVal: '49.9Ω 1%×4', name: '差分上拉电阻' },
    { refDes: 'T1', shortVal: 'H1102NL', name: '1:1 网络变压器' },
    { refDes: 'R_BS', shortVal: '75Ω 1%×4', name: 'Bob Smith 电阻' },
    { refDes: 'C_HV', shortVal: '1nF/2kV', name: '高压隔离电容' },
    { refDes: 'D_ESD', shortVal: 'SRV05-4', name: '低容 ESD 管' },
    { refDes: 'J1', shortVal: 'RJ45', name: '以太网口' },
  ],
  'comp-acdc-flyback-iso': [
    { refDes: 'F1', shortVal: 'T2A/250Vac', name: '慢断安规保险' },
    { refDes: 'MOV1', shortVal: '10D471K', name: '压敏电阻' },
    { refDes: 'CX1', shortVal: '0.22µF X2', name: '安规 X2 电容' },
    { refDes: 'L_CM', shortVal: '10mH/1A', name: '共模扼流圈' },
    { refDes: 'NTC1', shortVal: '5D-9 (5Ω)', name: '防浪涌热敏' },
    { refDes: 'DB1', shortVal: 'KBP206', name: '高压整流桥' },
    { refDes: 'C_BULK', shortVal: '68µF/400V', name: '母线大电解' },
    { refDes: 'U1', shortVal: 'UC3842B', name: 'PWM 控制器' },
    { refDes: 'Q1', shortVal: '4N65/650V', name: '初级高压 MOS' },
    { refDes: 'R_CS', shortVal: '0.56Ω/1W', name: '原边检流电阻' },
    { refDes: 'R_C', shortVal: '47kΩ/2W', name: 'RCD 吸收电阻' },
    { refDes: 'C_C', shortVal: '2.2nF/1kV', name: 'RCD 吸收电容' },
    { refDes: 'D_C', shortVal: 'US1M/FR107', name: 'RCD 快恢复管' },
    { refDes: 'T1', shortVal: 'EE25 6:1', name: '反激隔离变压器' },
    { refDes: 'C_Y', shortVal: '2.2nF Y1', name: '安规 Y1 电容' },
    { refDes: 'D_SEC', shortVal: 'SB5100', name: '次级肖特基' },
    { refDes: 'C_O1', shortVal: '1000µF/25V', name: '次级主滤波' },
    { refDes: 'L_F', shortVal: '4.7µH/3A', name: 'π 型滤波电感' },
    { refDes: 'C_O2', shortVal: '470µF/25V', name: '次级后滤波' },
    { refDes: 'U3', shortVal: 'PC817C', name: '宽距反馈光耦' },
    { refDes: 'U2', shortVal: 'TL431 (2.5V)', name: '精密基准稳压' },
    { refDes: 'R_TOP', shortVal: '38.3kΩ 1%', name: '反馈上分压' },
    { refDes: 'R_BOT', shortVal: '10kΩ 1%', name: '反馈下分压' },
  ],
};

/** Normalize a raw chip or refDes label like "D1 (TVS)" -> "D1" */
export function normalizeCompositeRefDes(raw: string): string {
  return raw
    .replace(/[（(][^）)]*[）)]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Split a combined card refDes such as "R6 / R7 / C6" into clickable individual tokens. */
export function splitCompositeRefDes(refDes: string): string[] {
  const cleaned = normalizeCompositeRefDes(refDes);
  if (!cleaned) return [];
  const parts = cleaned
    .split(/\s*[/+]\s*/)
    .map((s) => s.trim())
    .filter(Boolean);
  return Array.from(new Set(parts));
}

const REF_ALIASES: Record<string, string[]> = {
  D_SM712: ['SM712'],
  SM712: ['D_SM712'],
  C_BLK: ['C_BULK'],
  C_BULK: ['C_BLK'],
  R_PU1: ['R_PU1~4'],
  'R_PU1~4': ['R_PU1', 'R_PU2', 'R_PU3', 'R_PU4'],
  RCD: ['R_C', 'C_C', 'D_C'],
  R_C: ['RCD'],
  C_C: ['RCD'],
  D_C: ['RCD'],
  C_CT: ['T1'],
  C_CT1: ['C_CT', 'T1'],
  C_CT2: ['C_CT', 'T1'],
  'R_PU/R_PD': ['R_PU', 'R_PD'],
};

export function expandCompositeAliases(ref: string): string[] {
  const norm = normalizeCompositeRefDes(ref).toUpperCase();
  if (!norm) return [];
  const out = new Set<string>([norm]);
  for (const [k, vals] of Object.entries(REF_ALIASES)) {
    if (k.toUpperCase() === norm) {
      vals.forEach((v) => out.add(v.toUpperCase()));
    }
  }
  return Array.from(out);
}

/** Look up a single-part entry (refDes, shortVal, name) for status bar & tooltips. */
export function lookupCompositeSinglePart(
  compositeId: CompositeCircuitId,
  rawRef: string
): CompositeSinglePart | null {
  const list = COMPOSITE_SINGLE_PARTS[compositeId];
  if (!list || list.length === 0) return null;
  const cleaned = normalizeCompositeRefDes(rawRef).toUpperCase();
  if (!cleaned) return null;
  const candidates = expandCompositeAliases(cleaned);

  // 1. Exact refDes match
  const exact = list.find((item) => candidates.includes(item.refDes.toUpperCase()));
  if (exact) return exact;

  // 2. Sub-token match against paired SVG labels like "C1/C2" or "C5/C6"
  const paired = list.find((item) =>
    item.refDes
      .toUpperCase()
      .split('/')
      .some((seg) => candidates.includes(seg.trim()))
  );
  if (paired) return paired;

  return null;
}

/** Return the exact `componentMatrix` card refDes that owns a clicked/focused single refDes. */
export function findOwningCardRefDes<T extends { refDes: string }>(
  cards: T[],
  rawRef: string
): T | null {
  if (!rawRef || cards.length === 0) return null;
  const cleaned = normalizeCompositeRefDes(rawRef).toUpperCase();
  if (!cleaned) return null;

  // Exact match (e.g. clicking a whole card "R6 / R7 / C6")
  const exact = cards.find((c) => normalizeCompositeRefDes(c.refDes).toUpperCase() === cleaned);
  if (exact) return exact;

  // Split query tokens (e.g. "C1/C2" -> ["C1", "C2"])
  const qTokens = new Set<string>();
  for (const seg of splitCompositeRefDes(rawRef)) {
    for (const a of expandCompositeAliases(seg)) {
      qTokens.add(a);
    }
  }

  for (const card of cards) {
    const cardTokens = splitCompositeRefDes(card.refDes).flatMap((seg) =>
      expandCompositeAliases(seg)
    );
    if (cardTokens.some((ct) => qTokens.has(ct))) {
      return card;
    }
  }
  return null;
}
