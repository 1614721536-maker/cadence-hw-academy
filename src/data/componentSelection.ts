import type { ComponentSelectionGuide } from '../types';

/**
 * 10 practical, engineer-grade component selection playbooks for BOM & Datasheet work.
 * Every entry gives hard derating floors, real golden stock parts, 5-step screening flow,
 * catastrophic selection traps, and bench verification points.
 */
export const COMPONENT_SELECTION_GUIDES: ComponentSelectionGuide[] = [
  {
    id: 'sel-resistor',
    group: '阻容感与磁珠',
    badge: '电阻选型',
    title: '贴片电阻选型（功率降额、封装耐压、厚膜 vs 薄膜、合金采样电阻）',
    decisionRule:
      '别只看阻值！选电阻必须同时校核 4 项：阻值精度（5% vs 1% vs 0.1%）、功率 50% 降额、封装最大工作电压（0603 仅 75V！）以及温漂（采样/分压必看 ppm）。',
    keySpecs: [
      {
        param: '额定功率与 50% 降额',
        deratingFloor: '0402 ≤ 30mW｜0603 ≤ 50mW｜0805 ≤ 62mW｜1206 ≤ 125mW',
        whyMatters: '手册标称功率是 70°C 极限值；实板按 50% 降额算 P = V²/R = I²×R，例如 24V 接 2.2kΩ 发热 0.26W 会直接烤黑 0603！',
      },
      {
        param: '封装极限工作电压（易忽略！）',
        deratingFloor: '0402 ≤ 50V｜0603 ≤ 75V｜0805 ≤ 150V｜1206 ≤ 200V',
        whyMatters: '220V 市电（峰值 311V）泄放电阻绝不能用单颗 0603/0805，否则沿电阻体表面拉弧碳化开路，必须用两颗 1206 串联分压！',
      },
      {
        param: '工艺与温漂（厚膜 vs 薄膜 vs 合金）',
        deratingFloor: '普通上下拉：厚膜 1%~5%｜基准/运放/FB：薄膜 0.1%~1% (±25~50ppm)｜电流采样：锰铜合金 (±50ppm)',
        whyMatters: '厚膜电阻温漂高达 ±200ppm/°C 且电流噪声大，拿厚膜做仪表放大器 R_G 或 10mΩ 采样会导致温漂误差飙升！',
      },
      {
        param: 'E24 vs E96 标准阻值系列',
        deratingFloor: '常规优先选 E24（1k/2.2k/4.7k/10k/100k）降 BOM 种数；DC-DC FB 分压用 E96 1%',
        whyMatters: '尽量合并相近阻值（如全板统一 10kΩ 上下拉）能省大量 SMT 贴片机换料飞达费！',
      },
    ],
    goldenParts: [
      { scenario: '通用上下拉 / 串阻 / 分压（主力料）', partNumber: '厚膜 1%（国巨 RC0603FR / 风华）', pkg: '0402 / 0603', keyVal: '1% / ±100ppm，常备 0Ω/22Ω/100Ω/1k/2.2k/4.7k/10k/100k' },
      { scenario: '精密运放 / 仪表放大 R_G / ADC 分压', partNumber: '薄膜精密电阻（威世 / 国巨 RT 系列）', pkg: '0603 / 0805', keyVal: '0.1% / ±25ppm，低噪低温漂' },
      { scenario: '大电流高端/低边电流采样', partNumber: '合金采样电阻（大毅 WSL / 华德 STE）', pkg: '1206 / 2512', keyVal: '10mΩ~50mΩ / 1% / 1W~2W，推荐四端 Kelvin 封装' },
      { scenario: '220V 泄放 / 浪涌限流 / 触点 Snubber', partNumber: '抗浪涌厚膜或金属膜（1206 串联 / 1W 插件）', pkg: '1206×2 / 2512', keyVal: '耐压 ≥ 200V/颗，抗瞬态脉冲冲击' },
    ],
    selectionSteps: [
      '1. 先算阻值并靠拢 E24/E96 标准值（优先复用板上已有阻值减少 BOM 料号）。',
      '2. 算最恶劣工况功耗 P = max(V²/R, I²×R)，乘以 2 倍余量反查所需封装（0402/0603/0805/1206/2512）。',
      '3. 核对两端最高峰值电压是否低于该封装额定耐压（>100V 一律多颗 1206 串联）。',
      '4. 区分用途定工艺：普通数字用 1% 厚膜；模拟增益/基准用 0.1% 薄膜；毫欧电流采样必用合金电阻。',
      '5. 若需过浪涌脉冲（如继电器灭弧、充电限流），选标明“Anti-Surge 抗浪涌”系列。',
    ],
    traps: [
      '把 24V 电源指示灯限流电阻随手画成 2.2kΩ 0402：实算功耗 0.22W 是 0402 极限的 3.5 倍，通电 10 分钟板子发黄焦糊！',
      '用普通厚膜贴片电阻当 50mΩ 电流采样电阻：不仅温漂大到 ±400ppm，而且焊接锡膏电阻就把 50mΩ 精度吃掉一半。',
    ],
    benchVerify: '按批准的工况与安全规程，用非接触热像记录环境、负载和温升至热稳定，校核发射率。严禁手摸带电或高温器件。将实际功耗与具体料号在相应温度、焊盘条件下的降额曲线比较，不用统一壳温判废。精密分压还需计入电阻容差、温漂及仪表负载，按设计误差预算复核。',
  },
  {
    id: 'sel-capacitor',
    group: '阻容感与磁珠',
    badge: '电容选型',
    title: '贴片电容、电解与安规电容选型（C0G vs X7R 直流偏压衰减、耐压与 ESR）',
    decisionRule:
      '贴片 MLCC 最大的杀手是「直流偏压容量腰斩」：一颗 0402 10µF/6.3V X5R 加到 5V 直流时实际只剩 2µF！选电容必看：材质（C0G/X7R）、耐压 ≥ 2×V_rail、封装别一味求小！',
    keySpecs: [
      {
        param: '耐压降额（MLCC 与电解）',
        deratingFloor: '3.3V 轨选 ≥ 10V（推荐 16V）｜5V 轨选 ≥ 16V｜12V 轨选 ≥ 25V｜24V 轨选 ≥ 50V',
        whyMatters: '耐压余量太小不仅易被电源尖峰击穿短路起火，还会引发陶瓷电容严重的直流偏压容量缩水！',
      },
      {
        param: '介质材质选型（C0G vs X7R vs X5R vs Y5V）',
        deratingFloor: '晶振/滤波/运放补偿：必选 C0G(NP0)｜电源去耦/储能：首选 X7R（次选 X5R）｜严禁 Y5V/Z5U',
        whyMatters: 'C0G 零直流偏压、零温漂、无压电啸叫（小容量 ≤ 10nF 必选）；X7R 兼顾 -55~+125°C 与大容量；Y5V 温度一变容量掉 80% 直接报废电路！',
      },
      {
        param: '封装尺寸与直流偏压（DC Bias）',
        deratingFloor: '同样 10µF/25V：0805/1206 在 12V 下实际容值远大于 0603',
        whyMatters: '小封装里高介电陶瓷层更薄、电场强度更高，直流偏压衰减极惨；DC-DC 输入/输出大容值 MLCC 宁用 0805/1206 不用极限 0402！',
      },
      {
        param: '铝电解 / 固态 / 钽电容 ESR 与纹波电流',
        deratingFloor: '钽电容耐压必须 ≥ 2.5~3 × V_rail（12V 轨选 35V 钽！）｜铝电解选 105°C 低阻长寿命型',
        whyMatters: '二氧化锰钽电容极其怕开机浪涌和反压，耐压不够瞬间着火放烟花！开关电源输出大电容必须核对允许纹波电流 I_ripple。',
      },
    ],
    goldenParts: [
      { scenario: '全板 IC 引脚高频去耦（每脚 1 颗）', partNumber: '村田 GRM155R71C104K / 三星 CL05B104K', pkg: '0402 / 0603', keyVal: '0.1µF (100nF) / 16V~25V / X7R' },
      { scenario: '晶振负载电容 / TIA 补偿 / 有源滤波', partNumber: 'C0G / NP0 精密陶瓷（村田 / TDK）', pkg: '0402 / 0603', keyVal: '1pF~10nF / 50V / C0G ±5%（零偏压零温漂）' },
      { scenario: 'Buck / Boost 电源输入输出大容量陶瓷', partNumber: '三星 CL21A226 / 村田 GRM31CR61E226', pkg: '0805 / 1206', keyVal: '10µF~22µF / 25V~50V / X7R 或 X5R' },
      { scenario: '24V 入口储能 / 电机母线防泵升', partNumber: '红宝石 / 尼吉康 / 艾华 低阻高频铝电解', pkg: '直插/贴片 105°C', keyVal: '100µF~470µF / 50V（24V 轨留足 2 倍耐压）' },
      { scenario: '220V AC 入口 EMI 滤波（必须带安规认证）', partNumber: '法拉 / TDK X2 薄膜 + Y1/Y2 蓝片安规', pkg: '安规专用', keyVal: '0.22µF/275VAC (X2) + 1nF/3kV (Y2)' },
    ],
    selectionSteps: [
      '1. 按用途先定介质：时钟/模拟精密滤波/补偿死锁 C0G；电源去耦与储能用 X7R。',
      '2. 按母线最高电压 × 2 定额定耐压（24V 轨用 50V，钽电容直接 × 3）。',
      '3. 在村田 SimSurfing 或立创手册核查“DC Bias 曲线”：确认在工作电压下剩余有效容量仍 ≥ 设计目标！',
      '4. 核对自谐振频率（SRF）：100nF 0402 的 SRF 比 0805 更高，适合滤除几十~百 MHz 数字噪声。',
      '5. 若用于开关电源输出或长寿工业品，铝电解必选 105°C / 5000h 以上低 ESR 系列，切忌紧贴发热大功率管。',
    ],
    traps: [
      '用 16V 钽电容直接挂在 12V 热插拔电源口：浪涌冲击下二氧化锰钽电容瞬间短路起火烧穿 PCB！',
      '拿 0402 10µF/6.3V X5R 当 5V Buck 的输出电容：实际只剩不到 2µF，导致电源输出纹波飙升 4 倍甚至环路自激！',
    ],
    benchVerify: '查具体料号在工作偏压下的有效容值，配合对应条件的 LCR 测试。在允许共地的低压板上固定探测回路、带宽和负载，断电放电后再替换器件复测。纹波改善也可能来自 ESR 或安装电感变化。',
  },
  {
    id: 'sel-inductor-bead',
    group: '阻容感与磁珠',
    badge: '电感与磁珠',
    title: '功率电感与铁氧体磁珠选型（Isat vs Irms、屏蔽磁芯、磁珠直流饱和坑）',
    decisionRule:
      '电感烧芯片 90% 是没分清 Isat（饱和电流）和 Irms（温升电流）！功率电感必须同时满足 Isat ≥ 1.4 × I_peak 且选全屏蔽一体成型；磁珠则必须查“带直流偏置下的阻抗曲线”！',
    keySpecs: [
      {
        param: '饱和电流 I_sat（防止磁芯饱和变导线！）',
        deratingFloor: 'I_sat ≥ 1.4 × I_L_peak（且最好大于芯片逐周期限流阈值 I_LIM）',
        whyMatters: '一旦电流超过 I_sat，磁芯饱和电感量骤降 30%~80%，di/dt 瞬间失控飙升直接炸毁 Buck/Boost 开关芯片！',
      },
      {
        param: '温升电流 I_rms（防止铜线过热烧毁）',
        deratingFloor: 'I_rms ≥ 1.3 × I_L_avg（典型温升 ΔT = 40°C 定义）',
        whyMatters: '决定连续满载时电感的稳态发热（P_cu = I_rms² × DCR）；大电流选低 DCR（< 50mΩ）一体成型电感。',
      },
      {
        param: '磁屏蔽结构（一体成型 vs 工字非屏蔽）',
        deratingFloor: 'DC-DC 电源强制首选全屏蔽一体成型电感（Molded）或屏蔽磁罩型',
        whyMatters: '非屏蔽工字电感对外漏磁极大，会让邻近运放/晶振/通信线感应出强烈开关噪声，EMC 辐射直接超标！',
      },
      {
        param: '铁氧体磁珠直流偏置衰减（头号隐藏坑！）',
        deratingFloor: '磁珠额定电流 ≥ 3 × 实际工作电流（如跑 300mA 选 ≥ 1A~2A 磁珠！）',
        whyMatters: '很多 0603 600Ω@100MHz 磁珠在空载时 600Ω，一通 200mA 直流立刻磁饱和跌到只剩 40Ω，完全白焊！',
      },
    ],
    goldenParts: [
      { scenario: '中小功率 Buck/Boost（1A~3A，如 12V→3.3V）', partNumber: '顺络 SWPA4020S / 麦捷 / 科达嘉一体成型', pkg: '4×4×2mm (4020)', keyVal: '4.7µH~10µH，Isat ≥ 3.5A，DCR < 60mΩ' },
      { scenario: '大电流同步 Buck（5A~10A）', partNumber: '一体成型电感（如 IHLP2525 / 顺络 MWSA0603）', pkg: '6.5×6.5×3mm', keyVal: '2.2µH~4.7µH，Isat ≥ 12A，DCR < 15mΩ，软饱和特性好' },
      { scenario: '电源轨隔离滤波磁珠（AVDD / PLL / 继电器轨）', partNumber: '村田 BLM18PG121SN1D / 顺络 UPZ1608', pkg: '0603 / 0805', keyVal: '120Ω@100MHz / 2A~3A / DCR ≤ 0.05Ω（大电流不易饱和）' },
      { scenario: 'CAN / USB / 电源口共模扼流圈', partNumber: 'TDK ACT45B (CAN) / ACM2012 (USB) / 功率共模', pkg: '专用双绕组', keyVal: '51µH~100µH (CAN) / 90Ω@100MHz (USB)' },
    ],
    selectionSteps: [
      '1. 按 Buck/Boost 芯片手册推荐值（或本平台 DC-DC 计算器）算出目标电感量 L 与最大峰值电流 I_peak。',
      '2. 在商城筛选「全屏蔽/一体成型功率电感」，直接勾选 I_sat ≥ 1.4 × I_peak、I_rms ≥ 1.3 × I_avg。',
      '3. 在候选料里挑 DCR 最小、且自谐振频率 SRF ≥ 10 × f_sw 的型号。',
      '4. 选电源磁珠时不要迷信高阻抗（如 1000Ω），优先选 60Ω~220Ω@100MHz 且额定电流 ≥ 3 倍工作电流、DCR < 0.1Ω 的大电流型。',
      '5. 确认电感下方 PCB 区域（特别是半屏蔽型）不走敏感模拟/差分信号线。',
    ],
    traps: [
      '看错把标称电流 2A 的 0805 叠层片式电感当 2A Buck 主功率电感用：一上电满载立刻磁饱和、电感量归零烧爆电源芯片！',
      '把 600Ω/200mA 小信号磁珠串在 300mA 模拟电源上：直流压降 0.3V 发烫不说，磁芯早已彻底饱和毫无滤噪效果！',
    ],
    benchVerify: '满载时用示波器（或电流探头）看电感/采样电阻波形：正常电感电流是笔直的三角锯齿波；如果三角波顶端突然向上翘起成“鱼钩/尖刺状”，说明电感已开始磁饱和，必须立刻换更大 Isat 的电感！',
  },
  {
    id: 'sel-diode',
    group: '半导体与电源',
    badge: '二极管选型',
    title: '二极管全谱系选型（肖特基、超快恢复、稳压管与高温反向漏电陷阱）',
    decisionRule:
      '四大类绝不可混用：低压高效续流/防倒灌选肖特基（SS34/BAT54S）；高压高频自举/反激吸收必选超快恢复（ES1D/US1M，trr<35ns）；精准钳位/保护选稳压管（BZT52C）；工频整流才用慢管 1N4007！',
    keySpecs: [
      {
        param: '正向压降 Vf 与功耗（P = Vf × I_avg）',
        deratingFloor: '肖特基 0.3~0.5V｜硅管/快恢复 0.7~1.1V',
        whyMatters: '3A 续流时普通硅管发热 3W 直接烤化，换肖特基（0.45V）发热减半；同时注意低 Vf 肖特基往往反向耐压较低且漏电更大。',
      },
      {
        param: '反向恢复时间 trr（高频生死线！）',
        deratingFloor: '高频自举 / Boost / 反激吸收：trr < 35ns（超快恢复）或 0ns（肖特基）',
        whyMatters: '普通 1N4007 的 trr 高达 2000ns+！用在 100kHz 自举或开关电源里，反向恢复瞬间相当于短路直接拉爆 MOS 和驱动芯片！',
      },
      {
        param: '反向耐压 V_RRM（留足 1.5 倍余量）',
        deratingFloor: '12V 轨选 ≥ 30V｜24V 轨选 ≥ 40~60V｜48V 半桥自举选 ≥ 100V｜220V 整流选 1000V',
        whyMatters: '开关节点存在振铃过冲，24V 系统放 20V 肖特基（如 SS32）必击穿短路！',
      },
      {
        param: '肖特基高温反向漏电流 I_R（隐藏热失控！）',
        deratingFloor: '85°C~100°C 下核对手册 I_R 曲线，电池/高温 ORing 必选低漏电型（如 PMEG 系列或耐压留高一档）',
        whyMatters: '普通 SS34 在 25°C 漏电仅 0.1mA，但在 100°C 可暴涨到 10mA+，反向发热进一步升温形成恶性热失控击穿！',
      },
    ],
    goldenParts: [
      { scenario: '低压大电流防反接 / Boost / ORing', partNumber: 'SS34 (40V/3A) / SS54 (40V/5A) / B5819W (40V/1A)', pkg: 'SMA / SMB / SOD-123', keyVal: 'Vf ≈ 0.45V，零反向恢复，性价比最高' },
      { scenario: 'MCU ADC 端口双钳位 / 小信号防倒灌', partNumber: 'BAT54S (串联双肖特基) / BAT54C (共阴极)', pkg: 'SOT-23', keyVal: '30V / 200mA / Vf ≈ 0.32V，先于 MCU 内部管导通保命' },
      { scenario: '48V~400V 半桥自举 / 反激 RCD 吸收', partNumber: 'ES1D (200V/1A) / US1M (1000V/1A) / BAV21W', pkg: 'SMA / SOD-123', keyVal: '超快恢复 trr ≤ 35ns，绝不用 1N4007 替代！' },
      { scenario: '小信号开关 / 继电器续流 / 防反压', partNumber: '1N4148WS / BAS16', pkg: 'SOD-323 / SOT-23', keyVal: '75V~100V / 150mA / trr = 4ns 高速开关管' },
      { scenario: 'PMOS Vgs 钳位 / 继电器快泄稳压管', partNumber: 'BZT52C10 (10V) / BZT52C18 (18V)', pkg: 'SOD-123 (0.5W)', keyVal: '精准稳压钳位，记得串联限流电阻或配合开关管耐压' },
    ],
    selectionSteps: [
      '1. 先定工作频率：50Hz 工频整流可用 1N4007/MB10F；凡是开关电源/自举/信号口一律只看肖特基或超快恢复（trr < 35ns）。',
      '2. 定反向耐压：最高峰值电压 × 1.5（计入感性振铃过冲）。',
      '3. 定电流与热功耗：肖特基查热阻算 P = Vf × I_avg（超 0.8W 需 SMB/SMC 封装加铺铜散热）。',
      '4. 若工作环境温度 > 70°C 或接电池，必翻手册查 100°C 时的反向漏电流 I_R，过大则换高耐压一档（如 40V 换 60V SS36）或低漏电型号。',
      '5. 选稳压管做保护时核对反向漏流与测试电流 Iz（小阻值上拉配低电流稳压管如 BZX84C 系列）。',
    ],
    traps: [
      '在 48V 同步半桥自举或 100kHz Boost 上焊了一颗 1N4007：反向恢复大电流瞬间把驱动芯片烧成焦炭！',
      '用普通稳压管代替 TL431 当精密 ADC 基准：普通齐纳管公差 ±5% 且电流稍变电压狂飘 0.3V，完全不准。',
    ],
    benchVerify: '断电、确认放电，核对二极管档的电流和开路电压，再比较正反向与好板读数。低阻可能来自并联路径，OL 也可能是测试电压不够。按规程在额定工况用非接触热像检查温升并校对发射率，禁止手摸带电器件。',
  },
  {
    id: 'sel-mosfet-bjt',
    group: '半导体与电源',
    badge: 'MOS 与三极管',
    title: 'MOSFET 与三极管选型（别被 Vgs(th) 骗！逻辑电平、Rds×Qg 权衡与 SOA）',
    decisionRule:
      '挑 MOSFET 最致命的新手坑是只看 Vgs(th)！3.3V MCU 直驱必须看手册明确给出“Vgs = 2.5V 或 4.5V 时的 Rds(on)”；低频开关优先压低 Rds(on)，高频 PWM（>50kHz）必须兼顾低 Qg 减小开关损耗！',
    keySpecs: [
      {
        param: 'Vds 漏源耐压降额',
        deratingFloor: 'Vds_max ≥ 1.5 × V_bus_max（感性/电机/半桥留 1.8~2 倍：24V 选 40~60V，48V 选 100V）',
        whyMatters: '功率回路寄生电感在关断瞬间会激起 30%~50% 电压尖峰，耐压卡死边缘极易雪崩击穿！',
      },
      {
        param: '驱动电压与真实 Rds(on)（别信 Vgs(th)！）',
        deratingFloor: '3.3V 直驱：必须查 Vgs=2.5V 下的 Rds(on)｜12V 驱动：查 Vgs=10V 下的 Rds(on) 且 |Vgs_max| ≥ 20V',
        whyMatters: 'Vgs(th) 只是 250µA 微导通门槛！拿 10V 管（如 IRF540）接 3.3V MCU 会停在线性高阻区瞬间烤冒烟！',
      },
      {
        param: '导通损耗 vs 开关损耗（Rds(on) × Qg）',
        deratingFloor: '直流开关/防反接：只挑最小 Rds(on)｜高频 Buck/电机 PWM：挑 FOM = Rds(on) × Qg 最小的管子',
        whyMatters: '一味追求 1mΩ 超低内阻往往意味着芯片面积巨大、栅极电荷 Qg 暴涨，高频 PWM 下开关损耗反而把管子烤爆！',
      },
      {
        param: '真实热功耗与 SOA（别迷信标称 50A！）',
        deratingFloor: '按 P = I² × Rds(on)(100°C需×1.5!) × RθJA 算温升；缓启动/恒流源必查手册 SOA 安全工作区曲线',
        whyMatters: '很多 SOT-23/DFN 管标称 20A 是 25°C 理想散热极限，实际 PCB 上过 0.5W（SOT-23）或 1.5W（SO-8）就烫破 100°C！',
      },
    ],
    goldenParts: [
      { scenario: '3.3V MCU 低边直驱（< 3A，主力 NMOS）', partNumber: 'AO3400A (30V/5.7A) / SI2302 / IRLML2502', pkg: 'SOT-23', keyVal: 'Vgs=2.5V 时 Rds_on ≤ 45mΩ，3.3V 完美饱和' },
      { scenario: '12V/24V 高边开关与防反接（PMOS）', partNumber: 'AO3401A (30V/4A) / AOD4185 (-40V/40A) / SI4435', pkg: 'SOT-23 / TO-252 / SO-8', keyVal: '注意 |Vgs_max|=±20V，24V 轨必加 10V 稳压管钳位！' },
      { scenario: 'I2C 双向电平转换 / 60V 小信号开关', partNumber: 'BSS138 (50V/200mA) / 2N7002K (60V/300mA 带ESD)', pkg: 'SOT-23', keyVal: '小信号开关标配，注意 2N7002 仅适合小电流莫带大负载' },
      { scenario: '48V 半桥 / 大功率同步 Buck / 电机桥', partNumber: 'CSD19536 / IPD075N15N / HYG042N10', pkg: 'TO-252 / DFN5×6', keyVal: '100V~150V，超低 Rds_on × Qg，需配 10~12V 栅极驱动 IC' },
      { scenario: '低成本小电流三极管开关（< 300mA）', partNumber: 'MMBT3904(NPN) / MMBT3906(PNP) / S8050 / BCP56(1A)', pkg: 'SOT-23 / SOT-223', keyVal: '饱和驱动需给足 3~5 倍过驱动基极电流' },
    ],
    selectionSteps: [
      '1. 确定拓扑需要 NMOS（低边/半桥/驱动 IC）还是 PMOS（简易高边/防反接）。',
      '2. 按母线最高电压 × 1.5~2 倍筛选 Vds_max。',
      '3. 看手头驱动电压（3.3V 还是 10~12V），直接查手册对应 Vgs 下的真实 Rds(on)（不是 Vgs_th！）。',
      '4. 把室温 Rds(on) 乘以 1.5（高温恶化系数）算导通功耗 I²×R，确认不超过封装实际散热上限（SOT-23 ≤ 0.4W、SO-8 ≤ 1.2W、TO-252 ≤ 2.5W）。',
      '5. 若做缓启动、电子负载或恒流源，额外翻开手册 SOA 曲线确认脉冲时间内不越界。',
    ],
    traps: [
      '用 3.3V STM32 直接推 2N7002 去驱动 300mA 继电器：2N7002 在 3.3V 下内阻高达 5Ω+，发热发烫且继电器吸合无力！',
      '24V PMOS 高边防反接忘记放 10V 稳压管：开机 Vgs 冲到 -24V 直接击穿 ±20V 栅极氧化层，D-G-S 三脚瞬间全短！',
    ],
    benchVerify: '低压稳态下分别测栅源 V_GS 和漏源 V_DS，按实际驱动和温度查 R_DS(on)，用 I × R 估算压降。异常时检查源极参考、栅极幅度和焊点，并以非接触热像核对温升。',
  },
  {
    id: 'sel-power-ic',
    group: '半导体与电源',
    badge: '电源芯片选型',
    title: 'LDO 与 DC-DC 电源芯片选型决策树（功耗红线、PSRR、Buck / Boost / 4-SW）',
    decisionRule:
      '一条公式定生死：先算线性压差功耗 P = (VIN − VOUT) × IOUT！P ≤ 0.5W 且要极低噪声（ADC/运放/射频）选 LDO；P > 0.8W 或压差大（如 24V→5V）一律上 Buck；输入横跨输出（3.0~4.2V→3.3V）选四开关 Buck-Boost！',
    keySpecs: [
      {
        param: '输入推荐范围、绝对最大额定值与瞬态裕量',
        deratingFloor: '核对最低及最高持续输入（含电源容差），再按指定浪涌的钳位电压和布线过冲核对每个受压器件。',
        whyMatters: 'TPS54331 的 VIN 推荐上限为 28V，绝对最大值为 30V。若项目输入为 9～36V，即使没有浪涌也已越界，应直接排除。',
      },
      {
        param: 'LDO 压差（Dropout）与 PSRR / 噪声',
        deratingFloor: '3.7V 锂电池转 3.3V 选 Dropout < 0.25V（如 RT9013/ME6211）；精密模拟选高 PSRR 低噪（TPS7A20/LP5907）',
        whyMatters: '老式 AMS1117 压差高达 1.1V，电池用到 4.1V 就开始掉压稳不住 3.3V，且静态电流高达 5mA 极度耗电！',
      },
      {
        param: 'DC-DC 同步 vs 异步 & 开关频率',
        deratingFloor: '现代设计首选内置上下管的「同步 Buck」（省外部肖特基、效率高 5%~8%）；常见 400kHz~1.2MHz',
        whyMatters: '频率越高电感越小但开关损耗和 EMI 越高；工业 24V 转 5V 常用 400kHz~600kHz 兼顾效率与过 EMC。',
      },
      {
        param: '静态电流 I_q 与轻载模式（PFM vs FPWM）',
        deratingFloor: '电池休眠设备选超低 I_q（< 10µA）+ PFM 省电模式；精密模拟供电选 FPWM 强制连续模式防低频啸叫',
        whyMatters: 'PFM 轻载跳频虽然省电，但会把开关频率掉进几 kHz 音频段导致电容啸叫或干扰 ADC 频谱！',
      },
    ],
    goldenParts: [
      { scenario: '24V 工业主降压候选初筛（需另核输入保护）', partNumber: 'TPS54360（推荐输入 4.5～60V）', pkg: 'HSOIC-8', keyVal: '输入范围仅是一项筛选条件。还需核对钳位、最小导通时间、电流、热设计和外围器件，未核实时标为待确认。' },
      { scenario: '5V/12V 板内高集成降压（→ 3.3V/1.8V/1.2V）', partNumber: 'RY8411 / SY8089A (5.5V/2A) / TPS563201 (17V/3A)', pkg: 'SOT-23-5 / SOT-23-6', keyVal: '外围极简、同步整流、性价比高' },
      { scenario: '单节锂电 3.0~4.2V 稳出 3.3V（自动升降压）', partNumber: 'TPS63070 (2~16V/2A) / TPS63020 / ETA3409', pkg: 'QFN', keyVal: '四开关无死区无缝升降压，榨干电池最后 30% 电量' },
      { scenario: '常规 5V → 3.3V 低成本稳压（< 300mA）', partNumber: 'AMS1117-3.3 (经典大压差) / ME6211 / RT9013-33 (低压差)', pkg: 'SOT-223 / SOT-23-5', keyVal: '电池或低压差场景一律换 RT9013/ME6211 告别 AMS1117' },
      { scenario: '精密 ADC / 运放 / 射频超低噪声 LDO', partNumber: 'TPS7A2033 (低噪高PSRR) / LP5907 / TPS73101 (防倒灌)', pkg: 'SOT-23-5', keyVal: '噪声低至 6~10µVrms，给模拟域“最后一道净化”' },
    ],
    selectionSteps: [
      '1. 先列清 VIN_min / VIN_max、VOUT、IOUT_max 三组硬指标，算压差功耗定 LDO 还是 DC-DC。',
      '2. 确定拓扑：VIN 恒大于 VOUT → Buck；VIN 恒小于 VOUT → Boost；范围交叉 → 4-Switch Buck-Boost；需安规隔离 → Flyback / B0505S。',
      '3. 列一张入口耐压表。逐项填写持续输入、浪涌波形与源阻抗、TVS 在对应电流下的钳位、布线过冲，以及 MOS、电容和 Buck 的耐压和剩余裕量。缺数据标为待确认。',
      '4. 去 TI WEBENCH 或芯片 Datasheet 下载官方参考原理图与 EVM Layout 截图，核对外围电感、FB 基准、自举与环路补偿。',
      '5. 若需给高精度模拟/ADC 供电，采用「Buck（高效率先降到 4.0~5.0V）→ 低噪 LDO（或电容倍增器 + LDO 降到 3.3V）」黄金两级架构！',
    ],
    traps: [
      '反例练习。36V 已比 TPS54331 的 VIN 绝对最大值高 6V。SMBJ33A 的 33V 为反向工作电压，击穿电压下限为 36.7V，无法保护该输入。此组合仅用于读表纠错，不做 36V 上电测试。',
      '用 AMS1117 直接把 12V 降成 3.3V 给 300mA ESP32/Wi-Fi 供电：发热 2.6W 瞬间超 150°C 热保护，板子每 3 秒重启一次！',
    ],
    benchVerify: '先完成书面耐压与功耗核算。条件满足后在批准的电压和负载范围内，以本地地为参考记录 VIN、VOUT、FB 及温升。纹波注明带宽、探头接法和负载，再按项目限值验收。',
  },
  {
    id: 'sel-opamp-comp',
    group: '模拟与防护',
    badge: '运放与比较器',
    title: '运算放大器与比较器选型（轨到轨 I/O、GBW、输入偏置 I_B 与开漏红线）',
    decisionRule:
      '放大与滤波先核对运放的输入共模范围、输出摆幅、增益和带宽。电压窗口监控需核查比较器的输出结构。若两路直接线与，选开集电极或开漏输出并设计上拉。',
    keySpecs: [
      {
        param: '共模输入范围与输出摆幅（轨到轨 RRIO）',
        deratingFloor: '3.3V/5V 单电源接近 0V 或满轨采样：必选 Rail-to-Rail Input & Output (RRIO)',
        whyMatters: '老式 LM358 输入/输出顶部只能到 VCC − 1.5V（3.3V 供电最高只输出 1.8V！），单电源测 0~3.3V 直接削顶失真！',
      },
      {
        param: '增益带宽积（GBW）与压摆率（SR）',
        deratingFloor: 'GBW ≥ 10 × 闭环增益 G × f_max｜大信号需校验 SR ≥ 2π × f_max × V_peak',
        whyMatters: '1MHz 运放做 100 倍放大只剩 10kHz 带宽；压摆率不够会把高频正弦波削成三角波！',
      },
      {
        param: '失调电压 V_os 与输入偏置电流 I_B',
        deratingFloor: '毫伏级小信号/直流精密采样：零漂移斩波运放（Vos < 50µV）｜光电 TIA/高阻传感器：CMOS/FET 型（I_B < 10pA）',
        whyMatters: '普通运放 Vos 高达 5mV，放大 100 倍输出直接凭空多出 0.5V 固定死误差；高 I_B 运放接 1MΩ 电阻会产生几十毫伏温漂！',
      },
      {
        param: '专用比较器 vs 运放客串',
        deratingFloor: '电压监控/过压保护/窗比较器：必选专用比较器（LM393 / TLV1702），核对推挽 vs 开漏输出',
        whyMatters: '运放内部带相位补偿电容，饱和后恢复极慢（微秒级拖尾），且部分运放两输入端间有背靠背钳位二极管，开环比较时会相互拉电流烧前端！',
      },
    ],
    goldenParts: [
      { scenario: '3.3V/5V 单电源通用低成本轨到轨（替代 LM358）', partNumber: 'MCP6002 (1MHz) / TLV9062 (10MHz) / SGM321', pkg: 'SOIC-8 / SOT-23-5', keyVal: '真轨到轨输入输出，pA 级偏置，单电源首选' },
      { scenario: '精密直流微伏放大 / 基准缓冲 / 恒流源', partNumber: 'OPA333 (5V 零漂) / OPA192 (36V 精密) / AD8628', pkg: 'SOT-23-5 / SOIC-8', keyVal: 'Vos < 10µV~25µV，零温漂，彻底消灭直流零点漂移' },
      { scenario: '高速信号 / 光电二极管 TIA 跨阻放大', partNumber: 'OPA380 / OPA320 (20MHz) / AD8065 (145MHz FET)', pkg: 'SOIC-8 / SOT-23-5', keyVal: '高 GBW + 超低输入偏置电流 + 低输入电容' },
      { scenario: '精密惠斯通电桥 / 毫伏差分仪表放大', partNumber: 'INA333 (低功耗零漂) / AD620 / INA826 (宽压 36V)', pkg: 'MSOP-8 / SOIC-8', keyVal: '单电阻设增益，CMRR > 100dB，自带激光匹配电阻' },
      { scenario: '窗口比较器（两路输出线与）', partNumber: 'LM393 / LM393B（开集电极）', pkg: 'SOIC-8 等', keyVal: '配置外部上拉，验证两路释放与任一路拉低的读数。推挽输出如 TLV3501 不可直接并联。' },
    ],
    selectionSteps: [
      '1. 先分清任务：线性放大/滤波/缓冲选运放；阈值翻转/过压报警一律选专用比较器。',
      '2. 核对供电电压（单 3.3V/5V 还是 ±12V/24V）与信号是否逼近地或电源轨（逼近则勾选 RRIO）。',
      '3. 算带宽：GBW ≥ 10 × 增益 × 最高频率；高频大摆幅再算压摆率 SR。',
      '4. 算直流精度：如果输入信号 < 50mV，优先勾选零漂移（Vos < 50µV）；如果前级阻抗 > 100kΩ 或测光电流，勾选 CMOS/FET 输入（I_B < 10pA）。',
      '5. 如果需要驱动 > 50pF 大容性负载或基准电容，确认数据手册容性负载驱动能力或预留 R_iso + 双反馈焊盘。',
    ],
    traps: [
      '单 3.3V 给 LM358 供电做 0~3V 跟随器：输入升到 1.8V 后输出就死死顶死不再上升，白白浪费一半 ADC 量程！',
      '拿带内部输入钳位二极管的精密运放（如 OP07/OPA211）当比较器：两输入端压差超 0.7V 时内部钳位导通大电流直接拉偏基准源！',
    ],
    benchVerify: '运放线性工作时万用表测“+”与“−”两输入脚压差必须 < 2mV（否则已饱和或接成正反馈）；给小方波用示波器看输出上升沿，若出现 >15% 过冲或持续振铃说明相位裕度不足（容性负载或未加补偿电容 C_f）。',
  },
  {
    id: 'sel-protection',
    group: '模拟与防护',
    badge: '防护器件选型',
    title: 'TVS / ESD / 自恢复保险丝 PTC / 压敏电阻 MOV 选型（三电压线与结电容）',
    decisionRule:
      '先核对最高持续工作电压和 TVS 的 V_RWM，再看 V_BR 的测试电流。按实际浪涌波形、电流和温度核算钳位电压、脉冲能量及布线寄生过冲。高速接口另查结电容和信号完整性。',
    keySpecs: [
      {
        param: 'TVS 三大电压坐标（V_RWM / V_BR / V_C）',
        deratingFloor: 'V_RWM 覆盖最高持续工作电压。V_C 要注明脉冲电流与波形，并给下游全部器件的瞬态承受能力留余量。',
        whyMatters: 'V_BR 是规定测试电流下的击穿电压，不能直接用作浪涌时的钳位电压。额定功率也要和对应脉宽一起看。',
      },
      {
        param: '单向 vs 双向 TVS',
        deratingFloor: '单极性直流电源（+5V/+24V）：优先单向（负脉冲钳位仅 -0.7V 更护芯片）｜交流/RS485/CAN 正负摆幅：必选双向或非对称型',
        whyMatters: 'RS485（-7V~+12V）误贴普通 5V 单向 TVS 会直接把负半周通信波形钳死短路！',
      },
      {
        param: '高速 ESD 结电容 C_j',
        deratingFloor: 'USB2.0 / 以太网 / SPI > 20MHz：C_j ≤ 1~3pF｜USB3.0 / HDMI：C_j ≤ 0.3~0.5pF',
        whyMatters: '拿 600W 电源 TVS（C_j = 300pF~1000pF）挂在 USB D+/D− 上，480Mbps 信号直接被短路成一团直线彻底无法识别！',
      },
      {
        param: '自恢复保险丝（PPTC）保持电流 I_hold 与高温降额',
        deratingFloor: '选 I_hold ≥ 1.5 × 正常最大工作电流（注意 60°C 环境 I_hold 会再掉 30%！），动作电流 I_trip ≈ 2 × I_hold',
        whyMatters: 'PPTC 靠自发热变高阻保护，动作需几十毫秒~数秒（不能替代高速 eFuse 保护精密芯片，主要用于防起火烧线和限流配合 TVS）！',
      },
    ],
    goldenParts: [
      { scenario: '标称 24V 入口浪涌保护初筛', partNumber: 'SMBJ26A / SMBJ28A（单向）', pkg: 'SMB', keyVal: 'V_RWM 分别为 26V、28V。若持续输入可到 36V，两者都应排除。即使只用于 24V，也要复核电源正偏差与实际钳位。' },
      { scenario: '5V 电源入口防过压浪涌', partNumber: 'SMBJ5.0A / SMAJ5.0A（精密低压选低钳位如 TPD1E10B06）', pkg: 'SMA / SMB', keyVal: 'V_RWM = 5.0V，V_C ≈ 9.2V，搭配后级耐压 ≥ 12V 芯片' },
      { scenario: 'USB2.0 / 通用高速 IO 静电防护', partNumber: 'USBLC6-2SC6 (USB2.0) / SRV05-4 (4路) / TPD4E05U06 (0.5pF)', pkg: 'SOT-23-6 / USON', keyVal: 'C_j = 0.5pF~3pF，±15kV 空气 / ±8kV 接触 ESD' },
      { scenario: 'RS485 / CAN 工业总线专用 TVS', partNumber: 'SM712 (RS485 专用 -7V/+12V) / PESD1CAN (CAN)', pkg: 'SOT-23', keyVal: 'PESD1CAN 每路反向截止电压为 24 V，结电容最大 17 pF（0 V、1 MHz）。持续错接须另核对收发器耐压、故障电流和温升，故障期间通信可能中断。' },
      { scenario: '220V 市电入口防雷（必须放保险丝后！）', partNumber: '14D471K 压敏电阻 (MOV) + T2A/250V 慢熔保险丝', pkg: '直插 Ø14mm', keyVal: '压敏电压 470V（220Vrms 峰值 311V 留足裕量）' },
    ],
    selectionSteps: [
      '1. 先区分是“电源口扛大能量（看 W 瓦数与 V_C）”还是“高速信号口抗静电（看 IEC61000-4-2 ±8kV 与 C_j < 1pF）”。',
      '2. 核对单向还是双向（直流正轨选单向，交流/差分通信选双向或专用非对称型）。',
      '3. 从指定浪涌和源阻抗求 TVS 峰值电流，查相应 V_C，将钳位和寄生过冲与后级额定值逐项比较，超限则重选保护方案。',
      '4. 电源入口在 TVS 前加慢熔保险丝或 PPTC（按高温降额选 I_hold），防止持续过压时 TVS 长期短路烤着火。',
      '5. Layout 时强制「接插件 → TVS 焊盘 → 限流/退耦电阻 → 芯片」直通无长 Stub，地脚紧打粗过孔下完整地层！',
    ],
    traps: [
      '把 SMBJ33A 的 33V 当作钳位电压会低估后级应力。例见 Littelfuse SMBJ33A，V_RWM 为 33V，V_BR 下限为 36.7V，规定峰值电流下的 V_C 可达 53.3V。',
      '把 PPTC 当作极速短路保险丝保护 3.3V 单片机：PPTC 跳断需要几百毫秒，芯片 1 毫秒就烧透了！精确保护请用 eFuse。',
    ],
    benchVerify: '断电用万用表二极管档测端口对地确认 TVS 未击穿；上电后测正常最大电压下 TVS 支路几乎无温升和漏流；对高速口接示波器看眼图/边沿确认未因结电容过大造成波形变圆。',
  },
  {
    id: 'sel-interface-iso',
    group: '接口与时钟',
    badge: '接口与隔离',
    title: '电平转换、数字隔离、总线收发器与 PhotoMOS 选型',
    decisionRule:
      '先按信号类型选转换器。I2C 用适配开漏的器件，如 PCA9306。SPI、UART 排线优先按每根线的传输方向分配推挽通道，单侧可掉电时再核对 I_off 与电源隔离条件。跨地电位传输还须单独评估数字隔离器。',
    keySpecs: [
      {
        param: '电平转换类型（显式 DIR vs 开漏 vs 自动方向）',
        deratingFloor: 'SPI/UART/GPIO/长排线：显式 DIR + I_off（74LVCxT45）｜I2C：开漏（BSS138/TCA9406）｜慎用 TXB0108',
        whyMatters: 'TXB0108 支持 I_off，但弱保持驱动对线缆负载敏感。TI 给出的负载电容上限为 70pF，若用外部上拉或下拉，阻值应大于 50kΩ。强上拉、过大电容或反射可能造成电平异常或边沿反复触发。',
      },
      {
        param: '隔离通道方向配比与速率（SPI 往返延迟！）',
        deratingFloor: 'SPI 选 3+1 通道（ISO7741/ADuM1401）；UART 选 1+1（ISO7721）；安规强化绝缘选宽体 SOIC-16（爬电 ≥ 8mm）',
        whyMatters: '普通 PC817 超过 20kHz 波形塌方；数字隔离器单程 ~11ns，SPI 往返 22ns+ 决定稳定上限约 10~15MHz。',
      },
      {
        param: 'RS485 / CAN 逻辑电平匹配与共模耐压',
        deratingFloor: '3.3V MCU 直连必选 3.3V 型（SIT3088/SN65HVD230）或带独立 VIO 脚型号（TJA1051T/3）',
        whyMatters: '拿纯 5V 收发器（MAX485/TJA1050）的 5V RXD 直捅不耐 5V 的 3.3V MCU 引脚，轻则异常发热重则烧 IO！',
      },
      {
        param: 'PhotoMOS 光耦继电器选型（ATE 切换矩阵）',
        deratingFloor: '先核对输入失电时要常开还是常闭，再查 LED 推荐电流、输出耐压、电流及温度降额、R_on、漏电、C_off 与切换时间。',
        whyMatters: '导通时，通道串联电阻会带来 I × R_on 压降。关断时，漏电可能影响高阻测量，输出电容会把快速变化的信号耦合到另一端。',
      },
    ],
    goldenParts: [
      { scenario: '单向通道或整组同向传输', partNumber: 'SN74LVC1T45 / SN74LVC8T245', pkg: 'SOT-23-6 / TSSOP-24', keyVal: '两侧推荐 1.65–5.5V，支持 I_off。1T45 单通道、无 OE，8T245 八位共用 DIR 和低有效 OE。' },
      { scenario: '四线 SPI 三出一入', partNumber: 'SN74AXC4T774', pkg: 'TSSOP-16（PW）', keyVal: '两侧推荐 0.65–3.6V。四路独立 DIR，共用低有效 OE，支持 I_off。可连接 3.3V 和 1.8V 域，禁止接入 5V 电源。' },
      { scenario: '高速 SPI / UART 5kV 电气隔离', partNumber: 'ISO7741DW (3+1 容耦) / ADuM1401ARWZ (3+1 磁耦)', pkg: 'SOIC-16 宽体 (DW)', keyVal: '100Mbps，CMTI > 100kV/µs，5kVrms 强化绝缘' },
      { scenario: '隔离副边微功率供电（搭配数字隔离器）', partNumber: 'B0505S-1WR3 (经济) / SN6501 + 隔离变压器 + LDO (低噪)', pkg: 'SIP-4 / SOT-23-5', keyVal: '注意 B0505S 空载飙 6V，精密副边必须接后级 LDO！' },
      { scenario: '3.3V MCU 直连工业 RS485 / CAN', partNumber: 'SP3485 / SIT3088E (RS485)｜SN65HVD230 / TJA1051T/3 (CAN)', pkg: 'SOIC-8', keyVal: '支持 3.3V 逻辑直连，工业长线加隔离模块（ADM2483/ISO1042）' },
      { scenario: 'ATE 控制失电时需导通的支路', partNumber: 'TLP4176G（1-Form-B 常闭）', pkg: 'SOP-4', keyVal: '输入 LED 无电流时导通，驱动达标后断开。手册第 4 页在 25°C、120mA 下列 R_on 典型 15Ω、最大 25Ω。' },
    ],
    selectionSteps: [
      '1. 查总线类型：单向推挽（SPI/UART/PWM）选显式 DIR 转换器；双向开漏（I2C）选开漏专用转换器。',
      '2. 单独断电时查 I_off 的测试电压、漏流上限和 VCC 隔离条件。热插拔还须确认接触顺序、输出使能、瞬态过压及 ESD 防护。',
      '3. 需要跨地电位隔离时，按速率定器件：< 5kHz 开关量用 PC817，> 50kHz 或 SPI/高速串口一律用数字隔离器 + 宽体封装（爬电 ≥ 8mm）。',
      '4. 查具体隔离器的默认输出与供电条件。光继电器另列真值表，写明输入 LED 无电流和驱动达标时的输出状态，确认断线或掉电时的系统响应。',
      '5. 为跨隔离侧配独立电源（VCC2/GND2）并按手册在两侧电源脚就近去耦。',
      '6. ATE 纸面练习。通道要求控制失电时断开，允许串联压降 20mV，测试电流 10mA。若某开关在此工作点实测 R_on=15Ω，判断 TLP4176G 的默认状态及该阻值能否分别满足要求。',
    ],
    traps: [
      '只查 TXB0108 的标称速率，漏算连接器、排线和输入电容。应在接收端核对高低电平、振铃和采样时序，再比较缩短排线后的波形。',
      '数字隔离器两侧误用同一 GND 网名会合并隔离域。核对导出网表中每个地脚的实际归属。',
      '练习核对。TLP4176G 失电时导通，不符合默认断开的要求。压降预算只允许 20mV/10mA=2Ω，题设的 15Ω 将产生 150mV 压降。这个阻值是题设读数，不能照搬其他测试电流下的手册值。',
    ],
    benchVerify: '断电放电后核对隔离边界和实装料号。两地间读到 OL 只能排查明显短接。验证 I_off 按手册规定的端口和电压测漏电流。光继电器分别核对无驱动与有效驱动时的通断，再按通道电流和实测压降计算导通电阻。',
  },
  {
    id: 'sel-xtal-conn',
    group: '接口与时钟',
    badge: '晶振与接插件',
    title: '无源/有源晶振与接插件/继电器选型（CL 负载匹配、ppm 频偏与载流防呆）',
    decisionRule:
      '晶振起不起振看三件套：标称负载电容 C_L（选 12pF~18pF 易起振，严禁乱配电容）、频偏 ppm（USB/以太网必选 ≤ ±20~50ppm）、等效串联电阻 ESR；接插件必看单 Pin 真实载流（留 50% 余量且多 Pin 并联分配地线）与防呆键位！',
    keySpecs: [
      {
        param: '无源晶振负载电容 C_L 与匹配计算',
        deratingFloor: '外接 CL1 = CL2 = 2 × (C_L − C_stray)，C_stray 典型取 3~5pF（如 C_L=12pF → 外接 15~18pF C0G）',
        whyMatters: '不看晶振规格书 C_L 就瞎贴 22pF，会导致频率偏移超标（USB 枚举失败、以太网丢包）甚至低温下起振困难！',
      },
      {
        param: '频率精度与温漂（ppm）',
        deratingFloor: '普通串口/GPIO：±50ppm｜高速 USB/CAN/以太网 50MHz：≤ ±20~30ppm｜精密时钟/RTC：TCXO 温补晶振（±2ppm）',
        whyMatters: '以太网 RMII 规范硬性要求 50MHz 频偏 ≤ ±50ppm（含温漂与老化），超标直接随机断链！',
      },
      {
        param: '有源晶振（Oscillator）vs 无源晶体（Crystal）',
        deratingFloor: '单 MCU 用无源（便宜省电）；一拖多时钟（如 50MHz 同时喂 MCU + PHY）或 >40MHz 高频首选有源晶振！',
        whyMatters: '有源晶振自带振荡电路输出完整方波（配 0.1µF 去耦 + 33Ω 串阻即可），彻底免去起振裕量调试风险！',
      },
      {
        param: '接插件载流降额与防呆（防反插！）',
        deratingFloor: '2.54mm 排针单 Pin ≤ 1.5A｜XH2.54 ≤ 2A｜VH3.96 ≤ 5A｜XT30/KF301 大电流；每 2~3 根高速线伴随 1 根 GND',
        whyMatters: '大电流用单根排针接触电阻发热氧化直接烧黑塑壳；板间电源座必选带卡扣防呆的带锁接插件（XH/PH/MX3.0），杜绝现场插反烧板！',
      },
    ],
    goldenParts: [
      { scenario: 'MCU 主时钟 8MHz / 12MHz / 25MHz 无源晶振', partNumber: '扬兴 YSX321SL / 爱普生 TSX-3225', pkg: 'SMD 3225 (4脚)', keyVal: 'C_L = 12pF / ±20ppm / -40~+85°C（2/4 脚务必接地屏蔽！）' },
      { scenario: 'RTC 实时时钟 32.768kHz 低功耗晶振', partNumber: '爱普生 FC-135 (C_L=12.5pF 或 9pF)', pkg: 'SMD 3215 (2脚)', keyVal: '严格按 MCU 手册要求选 C_L（STM32 推荐 6pF~12.5pF 低负阻易起振型）' },
      { scenario: '以太网 / FPGA 高稳定 50MHz 有源晶振', partNumber: '扬兴 YSO110TR (3.3V CMOS 50.000MHz)', pkg: 'SMD 3225 / 5032', keyVal: '±25ppm，输出串 22Ω~33Ω 电阻直驱，零起振风险' },
      { scenario: '工业 24V / 电源端子与防呆接插件', partNumber: 'KF2EDGK 5.08mm 插拔端子 / JST XH2.54 / Molex Micro-Fit 3.0', pkg: '带防反插键位', keyVal: '强弱电接口绝不用同规格插座，从物理上彻底杜绝插错！' },
    ],
    selectionSteps: [
      '1. 判断是否需要一驱多或高可靠高速时钟：是则直接上 3.3V 有源晶振，否则选 SMD3225 四脚无源晶振（外壳两脚接地）。',
      '2. 查清规格书 C_L 值并算外接两颗 C0G 电容（绝不能用 X7R 电容配晶振！）。',
      '3. 核对频偏要求：带 USB/CAN/以太网直接买 ±20ppm 工业级（-40~+85°C），差价仅几毛钱却能免去冬天批量掉线！',
      '4. 选接插件按单 Pin 额定电流 × 0.6 降额，大电流电源多 Pin 并联（正负对称），且板卡上不同电压/功能接口故意选不同针数或不同间距实现硬件物理防呆！',
      '5. 机械继电器切感性负载时，触点额定电流按直流感性降额至标称阻性值的 30%~50%（如 10A 阻性继电器切 24V 直流电机最多按 3A 用）！',
    ],
    traps: [
      '把 24V 电源口和 5V 调试口都画成一模一样的 2Pin XH2.54 插座：产线工人顺手一插反，整批主板瞬间冒烟全灭！',
      '四脚无源 SMD3225 晶振把 2/4 金属外壳脚悬空没接地，且正下方走了 PWM 大电流线：不仅 EMI 辐射超标，晶振还随机停振死机！',
    ],
    benchVerify: '用 10X 示波器探头（严禁 1X 档！）测无源晶振 OSC_OUT 脚应有清晰稳定正弦波，用频率计核对频偏在 ±30ppm 内；大电流接插件满载 30 分钟摸端子温度，温升应 < 20°C。',
  },
];
