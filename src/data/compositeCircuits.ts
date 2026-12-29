import type { CompositeCircuit } from '../types';
import { COMPOSITE_CIRCUITS_2 } from './compositeCircuits2';

/**
 * 6 realistic, multi-module integrated subsystem schematics.
 * Designed specifically to bridge the gap between "understanding isolated unit circuits"
 * and "reading a dense real-world industrial / ATE / embedded schematic sheet".
 * Strictly principle-first: focuses on causal chains, module boundaries, glue networks,
 * ground-domain splits, and cascading fault propagation — zero shallow metaphors.
 */
export const COMPOSITE_CIRCUITS: CompositeCircuit[] = [
  /* =========================================================================
   * 1. 01_POWER — 24V Dual-Stage Power Tree with UVLO, PG->EN & Analog pi-Filter
   * ========================================================================= */
  {
    id: 'comp-power-tree-24v',
    code: 'SYS-01',
    sheetName: '01_POWER.SCH',
    domain: '电源树与上电时序',
    difficulty: '进阶联调',
    title: '24V 双级电源树合图（浪涌防护 → 防反接 → 同步 Buck → PG→EN 联锁 → LDO → 模拟 π 滤波）',
    subtitle: '工业/通用控制板第 1 页经典真图：把 6 个单元电路串成一条带时序联锁与调试断开点的完整供电链',
    summary:
      '真实板卡的电源页绝不是孤零零一颗 Buck 或 LDO。本合图把外部 24V 入口、防雷浪涌、PMOS 防反接、带 UVLO 欠压启停的同步 Buck（+5V）、PG→EN 延时上电联锁、低噪声 LDO（+3V3）以及给模拟/PLL 供电的磁珠 π 滤波（AVDD_3V3）完整连在一张图上，并标出首板 Debug 必留的 0Ω 隔离跳线与 PGND/GND/AGND 接地分域。',
    partCount: 24,
    combinedCount: 6,
    blindReadStrategy: [
      '先找「左右两端大块头」：最左侧端子 J1 进 24V，中间带大电感 L1 的必是开关电源 Buck（U1），右侧不带电感的三/五脚芯片必是线性稳压 LDO（U2），主骨架瞬间立住。',
      '再沿主电流从左向右切刀：J1 后面紧贴的保险丝 F1 + 对地 TVS（D1）切为「入口防护」；紧接着横跨在正轨上、带稳压管 D2 与下拉电阻 R1 的 PMOS（Q1）切为「防反接」。',
      '识别 U1 周围三组小支路：左下方两颗串联电阻 R2/R3 接 EN 脚 → 欠压启停 UVLO；跨在 BST 与 SW 间的孤立电容 C3 → 自举升压；右侧两颗分压电阻 R4/R5 接 FB → 稳压反馈环路。',
      '抓取跨模块「胶水信号线」：注意 U1 输出的 PG_5V 经上拉电阻 R6 与 RC 延时（R7/C6）连到 U2 的 EN 脚——这就是整张图的时序联锁纽带，不是电源主干道！',
      '收尾看最右侧分支：LDO 输出 +3V3 先过 0Ω 跳线 R8 再分两路，一路直接送数字域，另一路经磁珠 FB1 与电容 C8/C9 生成低噪 AVDD_3V3；同时盯住左下角 PGND、GND、AGND 三种地符号怎么单点汇合。',
    ],
    subBlocks: [
      {
        id: 'blk-entry',
        tag: '模块 A',
        title: '入口过流与浪涌防护',
        refdes: ['J1', 'F1', 'D1 (TVS)'],
        role: '拦截外部反接/短路过流与瞬态高压尖峰，保护整条后级电源链。',
        principle:
          '串联保险丝 F1 必须位于并联 TVS（D1）之前：正常供电时 D1 处于截止高阻态；一旦外部闯入高压浪涌或持续过压，D1 瞬间雪崩钳位将母线拉低，迫使 F1 熔断/跳断以彻底切断能量输入，避免 D1 长期过载起火。',
        linkedCircuitId: 'esd-tvs-protect',
      },
      {
        id: 'blk-rev',
        tag: '模块 B',
        title: 'PMOS 低损防反接',
        refdes: ['Q1', 'D2 (Zener)', 'R1'],
        role: '允许正向 24V 低压降通过，反接时彻底阻断负压进入 Buck。',
        principle:
          'Q1 采用 D 进 S 出接法。正接时电流先经体二极管抬高 S 极电位，R1 将栅极 G 下拉至地，同时稳压管 D2 将 G-S 压差钳位在栅极安全范围内，Q1 沟道完全导通并旁路体二极管；反接时体二极管反偏截止且 G 与 S 等电位，沟道锁死关断。',
        linkedCircuitId: 'pmos-reverse',
      },
      {
        id: 'blk-buck',
        tag: '模块 C',
        title: '带 UVLO 的同步 Buck (+5V)',
        refdes: ['U1', 'C1', 'C2', 'R2', 'R3', 'C3', 'L1', 'C4', 'C5', 'R4', 'R5'],
        role: '把高压 24V 高效率降压为 +5V_MAIN 主电源轨。',
        principle:
          '只有当分压网络 R2/R3 把 EN 脚抬过开启门槛后 U1 才启动（防止输入电压未稳时芯片反复抽搐）。工作时内部上下管交替导通，SW 产生高频方波；下管导通期间给 C3 充电，上管导通期间 C3 浮升确保高边 NMOS 充分增强工作于低阻欧姆区；L1 与 C4/C5 滤除高频分量得到平稳 +5V，R4/R5 将输出比例采样回 FB 闭环锁死占空比。',
        linkedCircuitId: 'buck-basic',
      },
      {
        id: 'blk-seq',
        tag: '模块 D',
        title: 'PG → EN 延时时序联锁',
        refdes: ['R6', 'R7', 'C6'],
        role: '保证 +5V 完全稳定后再延迟开启后级 +3V3，且 +5V 异常跌落时同步关断 +3V3。',
        principle:
          'U1 的 PG 引脚是开漏输出。在 +5V 尚未达到稳定门限前，PG 内部晶体管拉低，强行把 U2 的 EN 摁在低电平禁止启动；+5V 达标后 PG 释放高阻，由 R6 上拉并经 R7/C6 缓慢充电，避开前级上电过冲后才平滑跨越 U2 的开启阈值。',
        linkedCircuitId: 'power-sequencing',
      },
      {
        id: 'blk-ldo',
        tag: '模块 E',
        title: '低噪声 LDO (+3V3) 与调试断开点',
        refdes: ['U2', 'C7', 'R8 (0Ω)'],
        role: '将 +5V 二次稳压并降噪为 +3V3 数字主轨，预留首板断开隔离点。',
        principle:
          '利用前级 Buck 已把压差大幅降低的优势，LDO 只承担小压差线性稳压，发热极低且纹波远小于开关电源。出口串联 0Ω 电阻 R8 在原理图上把电源源头与后级整板负载物理切开，首板调试先不贴 R8 确认电压准确，再焊上防止烧毁昂贵主控。',
        linkedCircuitId: 'ldo-basic',
      },
      {
        id: 'blk-filt',
        tag: '模块 F',
        title: '磁珠 π 滤波模拟域 (AVDD)',
        refdes: ['FB1', 'C8', 'C9', 'R9 (0Ω)'],
        role: '从 +3V3 隔离出高频更洁净的 AVDD_3V3，供 ADC/运放/PLL 使用。',
        principle:
          '数字逻辑切换会在 +3V3 上叠加几十到几百兆赫兹毛刺。FB1 对直流几乎呈短路、对高频噪声呈高阻耗散特性，配合前后电容 C8/C9 形成二阶旁路，把高频噪声拦在数字侧。',
        linkedCircuitId: 'pi-lc-filter',
      },
    ],
    traces: [
      {
        id: 'tr-pwr',
        label: '主电源能量流',
        kind: 'power',
        summary: '能量从左侧高压入口依次经保护、开关降压、线性降噪流向数字与模拟终端。',
        pathChain: ['J1 (+24V_IN)', 'F1', 'Q1 (D→S)', 'U1 (VIN→SW)', 'L1', '+5V_MAIN', 'U2 (IN→OUT)', 'R8 (0Ω)', '+3V3', 'FB1', 'AVDD_3V3'],
        highlightBlockIds: ['blk-entry', 'blk-rev', 'blk-buck', 'blk-ldo', 'blk-filt'],
        steps: [
          '24V 先过 F1 与 Q1 变为受保护母线 +24V_PROT，再进入 U1 与输入去耦电容 C1/C2。',
          'U1 将连续直流切碎为 SW 高频脉冲，经 L1 储能释能转换为连续 +5V_MAIN。',
          'U2 以线性调整方式将 +5V_MAIN 压降至低噪 +3V3，经 R8 分支送入数字负载与 FB1 模拟滤波支路。',
        ],
      },
      {
        id: 'tr-ctrl',
        label: '使能与时序联锁流',
        kind: 'control',
        summary: '决定整板“谁先醒、谁后醒”的隐藏控制脉络，与主电源粗线分开看最清晰。',
        pathChain: ['+24V_PROT', 'R2/R3 (UVLO 分压)', 'U1.EN', 'U1 软启动', 'U1.PG 释放', 'R6 上拉 + R7/C6 延时', 'U2.EN', '+3V3 启动'],
        highlightBlockIds: ['blk-buck', 'blk-seq', 'blk-ldo'],
        steps: [
          '刚插电时 +24V_PROT 尚在爬坡，R2/R3 输出低于 U1.EN 门槛，U1 保持静默且 U1.PG 主动拉低。',
          '输入站稳后 U1.EN 越过阈值，+5V_MAIN 开始建立；此时因 PG 仍拉低，U2 纹丝不动。',
          '+5V_MAIN 达标后 U1.PG 释放，R6 经 R7 向 C6 充电，延迟一小段避开过冲后激活 U2.EN。',
        ],
      },
      {
        id: 'tr-fb',
        label: '闭环稳压与自举回路',
        kind: 'feedback',
        summary: '保证 Buck 自身不失控的两条核心局部闭环。',
        pathChain: ['+5V_MAIN', 'R4/R5 分压', 'U1.FB', 'PWM 占空比调节', 'U1.BST ↔ C3 ↔ SW'],
        highlightBlockIds: ['blk-buck'],
        steps: [
          'R4/R5 必须从输出电容 C4/C5 后端采样（而非 L1 焊盘），把真实稳定的输出比例送回 FB 脚。',
          '当负载突增导致 +5V_MAIN 略微下降，FB 同步略降，内部误差放大器立刻加宽上管导通占比补回电压。',
          'C3 随 SW 节点上下浮动，使高边驱动在 SW 抬高到母线电位时依然保有足够的正向栅源压差。',
        ],
      },
      {
        id: 'tr-fault',
        label: '故障传播与保护链',
        kind: 'fault',
        summary: '当任意一处短路或过压时，故障如何沿合图连锁传导并被拦截。',
        pathChain: ['场景 1: +3V3 负载短路', 'U2 限流/过温关断', '场景 2: +5V 跌落', 'U1.PG 拉低', '强制关断 U2.EN', '场景 3: 外部反接', 'Q1 锁死'],
        highlightBlockIds: ['blk-entry', 'blk-rev', 'blk-seq', 'blk-ldo'],
        steps: [
          '若 +3V3 后级电容击穿短路，U2 进入限流保护；拆除 R8（0Ω）即可一秒判断是 U2 本身坏还是后级板子短路。',
          '若 +5V_MAIN 过载跌出窗口，U1.PG 立即拉低并经 R7 放掉 C6，连锁关闭 U2.EN，防止后级出现 +5V 掉电而 +3V3 残留的倒灌态。',
          '若入口 D1 被高压浪涌打穿短路，F1 率先熔断隔离，保护 Q1 与 U1 免于连环烧毁。',
        ],
      },
    ],
    interfaceTraps: [
      {
        boundary: '模块 A（TVS）↔ 模块 C（Buck）',
        glueParts: 'D1 钳位电压 vs U1 极限耐压',
        whyNeeded: '浪涌来临时 D1 不会把电压钳在标称工作电压，而是钳在更高的钳位峰值。',
        ifIgnored: '若 D1 钳位峰值高于 U1 最大耐压，浪涌到来时 D1 还没完全动作，U1 就已率先击穿。',
      },
      {
        boundary: '模块 C（Buck）↔ 模块 D（PG 联锁）',
        glueParts: '上拉电阻 R6（接 +5V_MAIN 而非 +24V！）',
        whyNeeded: 'PG 是开漏脚，必须靠外部上拉产生高电平；且 U2.EN 耐压通常受限于自身供电轨。',
        ifIgnored: '漏贴 R6 会导致 +5V 正常但 +3V3 永远死在低电平；错把 R6 接到 +24V 会直接击穿 U2.EN 与 U1.PG。',
      },
      {
        boundary: '模块 C（PGND）↔ 模块 E/F（GND / AGND）',
        glueParts: '单点汇合 0Ω 电阻 R9 / 星型接地节点',
        whyNeeded: 'Buck 开关环路里流动着剧烈跳变的大脉冲电流，若直接穿过模拟地返回，会在地铜皮阻抗上压出噪声电压抬高模拟参考。',
        ifIgnored: 'PGND 噪声直接串入 LDO 反馈与 ADC 采样，导致后级模拟读数随开关负载跳动。',
      },
    ],
    debugOrder: [
      '第一步（断电冷测）：依次测 +24V_IN、+24V_PROT、+5V_MAIN、+3V3、AVDD_3V3 对地阻抗，排除焊锡桥接短路。',
      '第二步（隔离后级）：先拆除调试跳线 R8（0Ω），限流源缓慢上电，逐级核对 F1 后端、Q1 的 S 极、U1.EN、U1.SW 与 +5V_MAIN。',
      '第三步（核对联锁）：若 +5V_MAIN 正常但 +3V3 为零，立刻测 U1.PG 与 U2.EN——检查 R6 是否漏贴或 C6 短路。',
      '第四步（并入负载）：确认两级电源与上电先后顺序完全正常后，焊回 R8 并复测 +3V3 与 AVDD_3V3 纹波差异。',
    ],
  },

  /* =========================================================================
   * 2. 02_MCU_CORE — USB-C + Li-Ion Power Path + STM32 Minimum System
   * ========================================================================= */
  {
    id: 'comp-mcu-usbc-powerpath',
    code: 'SYS-02',
    sheetName: '02_MCU_CORE.SCH',
    domain: '主控核心与双源切换',
    difficulty: '整板实战',
    title: 'USB-C 供电与数据、单节电池切换和 STM32F407VGT6（6 模块）',
    subtitle: '逐网读图 · 双向插入、能充电但不枚举、拔线复位、SWD 与心跳排查',
    summary:
      '本图是 STM32F407VGT6（LQFP100、内部稳压开启）的分单元教学图。同名网络跨区相连。只做 USB 2.0 全速设备，电池也能给系统供电。省略充电器外围、电池保护与部分去耦，不能直接投板或接裸电芯试验。',
    partCount: 32,
    combinedCount: 6,
    blindReadStrategy: [
      '从 A 沿三条独立路径找终点。A5、B5 各自经 Rd 到地，VBUS 去供电和检测，D+、D− 经 D2 到 U3。看到 5V 只证明取电成功。',
      '从 B 的 D1 和 Q1 共用端找到 VSYS。比较带载时 VSYS 和 U2 所需的 3.3V 加压差，预测拔线会不会复位。',
      '从 C 找 U3 全部供电脚，再对照 D 的 NRST、E 的 BOOT0、VCAP1/2 和 HSE。器件型号、封装和内部稳压模式共同决定接法。',
      '从 F 追 J3 的五根线。VTref 让下载器读目标板电平。再沿 PD12 → R9 → LED1 → GND 判断哪种电平点亮。',
    ],
    subBlocks: [
      {
        id: 'blk-usbc',
        tag: '模块 A',
        title: 'USB-C 受电、VBUS 检测与 USB 2.0 FS 数据',
        refdes: ['J1', 'R1', 'R2', 'D2', 'R10', 'R11'],
        role: 'CC 负责识别，VBUS 给系统供电，D2 保护两条数据线。电池独立供电时还要判断主机是否在场。',
        principle:
          'J1 的 A4/A9/B4/B9 接 VBUS，A1/A12/B1/B12 接地，屏蔽壳按 EMC 方案处理。A5、B5 分别经 R1、R2 各 5.1kΩ 到地。座旁 A6/B6 并为 D+，经 D2 的 1↔6 到 PA12，A7/B7 并为 D−，经 3↔4 到 PA11。D2.5 接 VBUS、D2.2 接地。TX/RX 和 SBU 均 NC。R10、R11 分压接 PA9 作普通 GPIO，软件确认 VBUS 有效才连接 USB，拔线关掉内部 D+ 上拉。此例未实现 PD 或 Rp 电流档检测。',
        linkedCircuitId: 'usbc-cc',
      },
      {
        id: 'blk-path',
        tag: '模块 B',
        title: 'USB / 锂电自动路径管理',
        refdes: ['U1 (Charger)', 'J2 (BAT)', 'Q1 (PMOS)', 'D1 (Schottky)', 'R3'],
        role: '插 USB 时由 USB 直接供系统且独立给电池充电；拔线时实测 VSYS 最低值和持续时间。',
        principle:
          'VBUS 足够高时 D1 导通，Q1.G 高于 S，沟道关断，体二极管由电池 D 指向 VSYS 的 S，处于反偏。拔线后 R3 和检测支路泄放栅电荷，体二极管可能先导通，随后沟道接管。切换期间 C1 放电，负载和电池内阻都会影响跌落。',
        linkedCircuitId: 'liion-charger-path',
      },
      {
        id: 'blk-ldo33',
        tag: '模块 C',
        title: '低压差 LDO (+3V3) 与 VDDA',
        refdes: ['U2 (LDO)', 'C1', 'C2', 'FB1', 'C3', 'U3'],
        role: '检查 +3V3 的稳压余量与 FB1 两侧压差，区分电池正极和 U3 的备份电源。',
        principle:
          '若负载下 U2 压差为 0.2V，VSYS 至少 3.5V 才能维持 3.3V。U3 每处 VDD 就近补 100nF，另核总储能。无备份电池时 U3.VBAT 接 +3V3，切勿接单节锂电正极。VDDA、VREF+ 接 FB1 后，VSSA 接地，按手册另补高频旁路。',
        linkedCircuitId: 'ldo-basic',
      },
      {
        id: 'blk-rst',
        tag: '模块 D',
        title: '上电复位与按键消抖',
        refdes: ['R4', 'R5', 'C4', 'SW1'],
        role: '保证电源稳定后再释放 MCU 运行，并抑制机械按键弹跳引起的反复复位。',
        principle:
          '上电瞬间电容 C4 两端电压不能突变，先把 NRST 按在低电平；随后 R4 对 C4 充电使其平滑越过逻辑高门槛释放芯片。按下 SW1 时，串联电阻 R5 限制 C4 的瞬间放电冲击，防止触点氧化粘连。',
        linkedCircuitId: 'key-rc-debounce',
      },
      {
        id: 'blk-xtal',
        tag: '模块 E',
        title: '无源晶振与 VCAP / BOOT0',
        refdes: ['Y1', 'C5', 'C6', 'C7', 'C8', 'R6 (BOOT0)'],
        role: '提供精准系统时钟、稳定内部核压并锁定从 Flash 正常启动。',
        principle:
          'Y1 与 C5/C6 配合芯片内部反相器构成皮尔斯振荡回路；VCAP1（49）和 VCAP2（73）各就近接一颗低 ESR 2.2µF 到地，分别为 C7、C8；R6 把 BOOT0 锚定在低电平，防止引脚悬空导致上电随机跳进烧录模式不跑程序。',
        linkedCircuitId: 'mcu-reset-xtal',
      },
      {
        id: 'blk-swd',
        tag: '模块 F',
        title: 'SWD 调试口与心跳 LED',
        refdes: ['J3 (SWD)', 'R7', 'R8', 'R9', 'LED1'],
        role: '提供代码烧录、单步调试与硬件上电存活指示。',
        principle:
          'SWDIO/SWCLK 串接小阻尼电阻抑制排线反射，顺带引出 NRST 便于固件误关调试口时“复位下强行救砖”。PD12 高电平输出电流，经 R9 进 LED1 阳极，阴极接地。若输出 3.3V、正向压降 2.0V，电流约 (3.3−2.0)/1kΩ = 1.3mA。灯灭先测 PD12 和 R9 两端。',
        linkedCircuitId: 'spi-flash-jtag',
      },
    ],
    traces: [
      {
        id: 'tr-usb',
        label: '插 USB 供电与隔离流',
        kind: 'power',
        summary: '插上外部 USB-C 后，系统如何绕开电池直接吃电并让充电芯片专心管电池。',
        pathChain: ['J1.VBUS', 'D1 (正偏导通)', 'VSYS', 'U2 (LDO)', '+3V3', 'MCU.VDD / FB1→VDDA'],
        highlightBlockIds: ['blk-usbc', 'blk-path', 'blk-ldo33'],
        steps: [
          '源端检测到独立双 CC 下拉电阻后才合闸 VBUS。',
          'VBUS 经 D1 直接供给 VSYS，同时分一路去抬高 Q1 栅极切断电池直通通道。',
          'U1 独立按预充→恒流→恒压曲线管理电池，不再被系统负载电流干扰停充判断。',
        ],
      },
      {
        id: 'tr-usb-data',
        label: '能取电却不枚举',
        kind: 'control',
        summary: 'C-C 数据线正反各插一次，区分 CC、数据焊盘、检测电路和固件。',
        pathChain: ['J1.A6/B6 → D2.1↔6 → PA12', 'J1.A7/B7 → D2.3↔4 → PA11', 'VBUS → R10/R11 → PA9', 'USB FS 固件'],
        highlightBlockIds: ['blk-usbc', 'blk-ldo33', 'blk-xtal'],
        steps: [
          '断开 USB 和电池后，分别查两组同名焊盘到目标引脚的通断，再排除两线互短、对地短路。D2 是并联钳位，拆件后能否直通还取决于铜线。',
          '两面都有 5V 却只有一面枚举，先查该面 A6/A7 或 B6/B7。两面都失败，先用已知可用的数据线与主机口。',
          'PA9 按普通 GPIO 读取，5V 输入时约 3.0V。查固件是否随插拔连接和断开，确认 USB FS 的 48MHz 时钟、D+ 上拉和主机日志。万用表无法判读 USB 数据包。',
        ],
      },
      {
        id: 'tr-boot',
        label: '上电开机启动链',
        kind: 'control',
        summary: '从 +3V3 建立到 MCU 跑出第一行代码的完整时序依赖。',
        pathChain: ['+3V3 建立', 'VDDA 达标', 'VCAP 内部核压稳定', 'C4 充电释放 NRST', '采样 BOOT0=低', 'HSE/Y1 起振'],
        highlightBlockIds: ['blk-ldo33', 'blk-rst', 'blk-xtal'],
        steps: [
          '+3V3 与 VDDA 就位后，MCU 内部内核稳压器经 C7、C8 建立稳定核压。',
          'NRST 在 R4/C4 延迟后升为高电平，释放瞬间锁存 BOOT0 状态（由 R6 保证为低，从主 Flash 启动）。',
          '随后固件使能外部振荡器，Y1 与 C5/C6 起振供 PLL 倍频至主频，心跳灯 LED1 开始闪烁。',
        ],
      },
      {
        id: 'tr-swd-fail',
        label: '「连不上 SWD」故障排查链',
        kind: 'fault',
        summary: '下载器报找不到目标芯片时，按硬件依赖倒推的定位路径。',
        pathChain: ['J3.VTref / GND', '+3V3 与 VDDA', 'VCAP 是否误接电源', 'NRST 是否被死拉低', 'SWDIO/SWCLK 交叉检查'],
        highlightBlockIds: ['blk-ldo33', 'blk-rst', 'blk-xtal', 'blk-swd'],
        steps: [
          '断电核对 C7、C8 各自接地，若 VCAP 误接 +3V3，先纠正再上电。',
          '若 C4 击穿短路或复位键 SW1 焊反常通，NRST 永久拉低，芯片无法响应调试器。',
          '若 FB1 开路或漏接 VDDA，芯片内部复位监控持续挂起，同样无法连接。',
        ],
      },
    ],
    interfaceTraps: [
      {
        boundary: '模块 B（路径管理）↔ 模块 C（LDO）',
        glueParts: 'VSYS 节点储能电容 C1 与 Q1 体二极管朝向',
        whyNeeded: '拔掉 USB 瞬间需要由 C1 兜住微秒级空窗期直到 Q1 导通；Q1 必须 D 接电池、S 接 VSYS。',
        ifIgnored: 'Q1 若反画成 S 接电池、D 接 VSYS，插 USB 时 5V 会直接经 Q1 体二极管无控倒灌冲向锂电池引发鼓包起火！',
      },
      {
        boundary: '模块 C（+3V3）↔ 模块 E（VDDA & VCAP）',
        glueParts: '磁珠 FB1 与 VCAP 独立电容 C7、C8',
        whyNeeded: '隔离数字噪声进入模拟域，并为内部低阻内核稳压器提供环路补偿。',
        ifIgnored: 'VDDA 漏接或把 VCAP 当普通 VDD 接到 +3V3，芯片直接死机甚至烧毁内核。',
      },
      {
        boundary: '模块 D（NRST）↔ 模块 F（SWD 座）',
        glueParts: 'C4 容值上限（不宜过大）',
        whyNeeded: '调试器连接时需要主动拉低 NRST 引脚实现硬件复位。',
        ifIgnored: '若 C4 选得过大（如几十微法），下载器驱动能力拉不动大电容，硬件复位连接直接失败。',
      },
    ],
    debugOrder: [
      '插双头 Type-C 线若 VBUS 无电，优先断电量 J1 的 CC1、CC2 是否各自独立对地有下拉电阻。',
      '拔掉电池单插 USB，核对 VSYS、+3V3、VDDA 与 VCAP 均已建立且温升正常。',
      '测 NRST 默认为高、按 SW1 变低，测 BOOT0 确认为低电平，优先查 HSERDY 或分频时钟输出，避免探头负载令晶振停振。',
      '烧录最小闪烁程序验证 PD12 高时 LED1 亮，再用已知正常的数据线正反插验证枚举及拔线断开。',
    ],
  },

  /* =========================================================================
   * 3. 03_ATE_PORT — Programmable Anti-Backfeed DUT Supply + Level-Shifted IO
   * ========================================================================= */
  {
    id: 'comp-ate-prog-port',
    code: 'SYS-03',
    sheetName: '03_ATE_PORT.SCH',
    domain: 'ATE 与跨板接口通道',
    difficulty: '工业高频',
    title: 'ATE 可编程防倒灌供电 + 显式方向 IO 通道合图（借鉴 Glasgow / Bus Pirate 5）',
    subtitle: '工业测试治具与多电压域板间互联经典：DAC 动态调压 LDO + 高边电流采样 + I_off 防倒灌缓冲',
    summary:
      '面对不同电压域的待测板（DUT），先分析可调供电、反馈和高边电流采样，再核对数字 IO 的供电边界、方向和冲突限流。',
    partCount: 16,
    combinedCount: 5,
    blindReadStrategy: [
      '先分上下两条平行高速公路：上半条是「可编程电源轨 V_DUT」，下半条是「可调电平数字 IO」。',
      '盯住上半条里 LDO（U2）的 FB 脚：平时 FB 只接两颗电阻（R1 上拉、R2 下拉），这里却多出第三颗电阻 R3 连向 DAC（U1）——记住这个经典三电阻星型节点，只要看到它就是「DAC 偏置注入动态调压」！',
      '找连接上下两条路的「跟踪纽带」：V_DUT 不仅向右送给待测板端子 J1，还向下接到电平转换芯片 U4 的 VCCB 电源脚！这就是 IO 电平能自动跟着 DUT 电压走的秘密。',
      '看最右侧端子 J1 前的两道护盾：串联限流电阻 R4（防双推挽顶牛短路烧片）与紧贴引脚的低容 ESD（D1）。',
    ],
    subBlocks: [
      {
        id: 'blk-dac',
        tag: '模块 A',
        title: 'I2C DAC 偏置注入源',
        refdes: ['U1 (DAC)', 'R3 (R_DAC)'],
        role: '把主控发出的数字指令转为可控偏置电压，经 R3 注入 LDO 反馈节点。',
        principle:
          '在 LDO 正常闭环范围内，FB 接近内部基准。DAC 输出升高时，经 R3 注入 FB 的电流增加，LDO 压低输出以维持电流平衡。超出调节范围或进入限流后，不能继续套用线性关系。',
      },
      {
        id: 'blk-ldodut',
        tag: '模块 B',
        title: '防倒灌可调 LDO',
        refdes: ['U2 (TPS731xx)', 'R_EN', 'R1', 'R2', 'C1', 'C2'],
        role: '生成洁净可调的 V_DUT，默认由 R_EN 下拉封锁防上电冲高，并在本板断电而 DUT 带电时阻断反向电流。',
        principle:
          '先核对 U2 的反向漏电规格和 EN 状态，再检查 J1 经 R_SHUNT、R1、R3 到 DAC 的额外路径。反向电流保护只描述指定条件下的芯片行为。',
        linkedCircuitId: 'ideal-diode-efuse',
      },
      {
        id: 'blk-csense',
        tag: '模块 C',
        title: '高边 Kelvin 电流采样',
        refdes: ['R_SHUNT', 'U3 (INA180)'],
        role: '不破坏公共地前提下实时监测 DUT 消耗电流，用于静态电流点检与过流告警。',
        principle:
          'U3 从 R_SHUNT 焊盘正内侧对称取样微小压差，在承受高共模母线电压的同时只放大差模信号送回主控 ADC。',
        linkedCircuitId: 'current-sense-highside',
      },
      {
        id: 'blk-shift',
        tag: '模块 D',
        title: '显式 DIR + I_off 电平转换',
        refdes: ['U4 (74LVC1T45)', 'CA', 'CB'],
        role: '在本地 +3V3 主控与动态 V_DUT 之间实现强推挽电平转换与掉电隔离。',
        principle:
          'A 侧吃本地固定 +3V3，B 侧吃跟踪轨 V_DUT。由主控显式控制 DIR 脚锁死方向，杜绝自动方向芯片在长排线容性负载下的自激；任一侧供电归零时，I_off 机制使引脚呈高阻态切断倒灌。',
        linkedCircuitId: 'level-shift-dir-ioff',
      },
      {
        id: 'blk-prot',
        tag: '模块 E',
        title: '防顶牛串阻与低容 ESD',
        refdes: ['R4 (330Ω)', 'D1 (ESD)', 'J1 (DUT)'],
        role: '防止主控与 DUT 同时输出相反电平发生短路烧片，并吸收插拔静电。',
        principle:
          'R4 串联限流，在 3.3V 理想冲突下估算 10mA，须核对双方驱动能力。D1 在 J1 旁分流静电瞬态电流。',
        linkedCircuitId: 'esd-tvs-protect',
      },
    ],
    traces: [
      {
        id: 'tr-prog',
        label: 'DAC 动态调压因果链',
        kind: 'feedback',
        summary: '理解为什么 DAC 电压升高、输出 V_DUT 反而降低的基尔霍夫电流平衡。',
        pathChain: ['MCU (I2C)', 'U1.VOUT 升高', 'R3 灌入 FB 电流↑', 'U2 误差放大器压低 V_DUT', 'R1 下流电流↓ 恢复平衡'],
        highlightBlockIds: ['blk-dac', 'blk-ldodut'],
        steps: [
          'FB 节点接入 R1（上）、R2（下）、R3（DAC）三条支路，且 U2 输入端几乎不吃电流。',
          '正常闭环时 FB 约为 1.204V，因此流经 R2 的电流近似恒定。',
          'DAC 升高使 R3 向 FB 提供更多电流，R1 电流减小，输出下降。若 DAC 为高阻，R1/R2 设定约 2.67V，对低压 DUT 可能过高。',
        ],
      },
      {
        id: 'tr-track',
        label: 'IO 电压自适应跟踪链',
        kind: 'control',
        summary: '电源轨如何联动驱动数字接口域。',
        pathChain: ['V_DUT', 'U4.VCCB (+ CB 去耦)', 'MCU.DIR 锁向', 'MCU.IO → U4(A→B)', 'R4 限流', 'J1.DUT_IO'],
        highlightBlockIds: ['blk-ldodut', 'blk-shift', 'blk-prot'],
        steps: [
          '在 U4 推荐供电范围内（图示 74LVC1T45 为 1.65~5.5V）调整 V_DUT 时，B 侧逻辑高电平同步跟踪；若切至 1.2V 档（低于 LVC 1.65V 下限），须换用 SN74AXC1T45（0.65~3.6V）并复核引脚、DIR 参考域与时序。',
          '若测试外部自供电 DUT，关闭 U2 使 V_DUT 由外接参考提供（仍须落在 U4 推荐供电范围内），U4 即可跟踪该电平。',
        ],
      },
      {
        id: 'tr-backfeed',
        label: '外部带电倒灌拦截链',
        kind: 'fault',
        summary: '本板断电维修、而外部待测板依然带电时的双道防线。',
        pathChain: ['DUT 带电接入 J1', '核对 U2 反向漏电及反馈支路', '核对 U4 供电隔离与 I_off', '实测本地 +3V3 / +5V 残压'],
        highlightBlockIds: ['blk-ldodut', 'blk-shift', 'blk-prot'],
        steps: [
          '核对 U2 的 EN 与两端电压，检查反向漏电以及 R1、R3 到 DAC 的电流。',
          '核对 U4 的掉电高阻条件和输入容限，确认本地电源轨没有异常升高。',
        ],
      },
    ],
    interfaceTraps: [
      {
        boundary: '模块 A（DAC）↔ 模块 B（LDO.FB）',
        glueParts: '上电瞬间 DAC 未初始化时的状态',
        whyNeeded: 'MCU 刚上电尚未通过 I2C 配置 DAC 前，DAC 可能输出零电平（对应最高 V_DUT！）。',
        ifIgnored: '如果直接把 V_DUT 连向低压 DUT，开机瞬间可能先冲出高压烧毁待测芯片！必须在上电初期保持 U2.EN 拉低，等 DAC 设好安全低电压后再使能 U2。',
      },
      {
        boundary: '模块 D（U4）↔ 模块 E（R4）',
        glueParts: 'R4 阻值在保护与速率之间的权衡',
        whyNeeded: 'R4 与外部排线分布电容构成低通滤波，既限流又限制最高通信边沿速度。',
        ifIgnored: 'R4 太大导致高速 SPI 边沿变圆误码；R4 删掉则接错顶牛直接烧毁 U4。',
      },
    ],
    debugOrder: [
      '先保持 U2.EN 关断，用万用表验证 DAC 输出随 I2C 指令线性变化。',
      '断开 DUT，用已知假负载核对在线性调节范围内的 DAC 反向斜率、J1 电压与 U3 电流采样。',
      '做倒灌验证：断开本板电源，向 J1 外部施加工作电压，测本地 +5V 与 +3V3 必须保持归零。',
    ],
  },

  /* =========================================================================
   * 4. 04_POWER_DRIVE — Half-Bridge Bootstrap + Low-Side Shunt Hardware OCP Latch
   * ========================================================================= */
  {
    id: 'comp-halfbridge-ocp-drive',
    code: 'SYS-04',
    sheetName: '04_POWER_DRIVE.SCH',
    domain: '功率驱动与硬件保护',
    difficulty: '工业高频',
    title: '半桥自举驱动 + 低边采样 + 硬件过流关断联锁合图',
    subtitle: '低边采样、迟滞门限、关断传播延迟与保护盲区',
    summary:
      '教学合图：当电流经过低边 R_S，RC 滤波与比较器可直接触发驱动器 SD#。本例为有迟滞、无持续故障锁存的检测级，SW 对 PGND 的故障电流可能绕过 R_S。不能当完整短路保护设计或用实板硬短路验证。',
    partCount: 17,
    combinedCount: 4,
    blindReadStrategy: [
      '先认主功率竖柱：先按工作状态或故障状态找闭合路径。R_S 只测经过 Q2 源极回路的电流；上管导通向负载供电时，负载回流可能不经过 R_S。',
      '再看驱动芯片 U1 左侧与右侧：左侧吃 MCU 的 PWM 与保护脚 SD#；右侧 HO/LO 经不对称栅极电阻（R_G1 并反相快关管 D_OFF）推 Q1/Q2；上方 D_BOOT + C_BOOT 跨在 VB 与 SW 之间是经典自举升压。',
      '最后盯住从底部 R_S 上端向左下折返的细信号线：进 RC 滤波 → 进比较器 U2 与带迟滞参考节点比较 → 由 R_PU/R_H/R_REF 决定翻转门限，经 OCP_TRIP# 到 SD#。再看关断后电流归零时输出是否会释放。',
    ],
    subBlocks: [
      {
        id: 'blk-drv',
        tag: '模块 A',
        title: '半桥驱动与自举升压',
        refdes: ['U1 (IR2104)', 'D_BOOT', 'C_BOOT', 'R_G1', 'D_OFF', 'R_G2'],
        role: '将弱逻辑 PWM 转为高/低边强栅极驱动，内置死区并实现高边浮地供电。',
        principle:
          'Q2 导通把 SW 拉到地时，辅助电源经超快恢复管 D_BOOT 给 C_BOOT 充电；Q1 导通 SW 抬升至母线高压时，C_BOOT 随 SW 浮升保证高边 NMOS 充分增强工作于低阻欧姆区，D_BOOT 反偏阻断高压倒灌。R_G1 慢开抑振铃，反并 D_OFF 快关抽走米勒电荷防误导通。',
        linkedCircuitId: 'halfbridge-bootstrap',
      },
      {
        id: 'blk-bridge',
        tag: '模块 B',
        title: '半桥功率管与母线双电容储能',
        refdes: ['Q1', 'Q2', 'C_HF (1µF X7R)', 'C_BUS (470µF 电解)'],
        role: '交替将负载节点 SW 切换至高压母线与功率地，并由高低频双电容分工吸收换流尖峰与大脉冲能量。',
        principle:
          'C_HF（1µF/50V X7R 陶瓷）紧贴 Q1.D 与 PGND，凭极低 ESR/ESL 吸收 MHz 级开关边沿脉冲电流；C_BUS（470µF/50V 低 ESR 电解）就近并联承接大脉冲储能与感性回馈。未画 TVS/制动吸收，实设计另按最大能量核算，并确保驱动关断后感性电流有合法路径。',
        linkedCircuitId: 'h-bridge-motor',
      },
      {
        id: 'blk-shunt',
        tag: '模块 C',
        title: '低边采样与前沿消隐滤波',
        refdes: ['R_S (Shunt)', 'R_F', 'C_F'],
        role: '将流经下管的电流线性转为电压，并滤除导通瞬间反向恢复尖峰。',
        principle:
          'MOS 刚导通的几十纳秒内存在极窄的寄生电容充放电尖峰电流；若直接进高速比较器会误触发保护。R_F/C_F 构成低通，τ=100ns；输出达到门限的时间取决于尖峰幅值和宽度。它并非真正定时消隐。',
      },
      {
        id: 'blk-ocp',
        tag: '模块 D',
        title: '迟滞比较器故障检测（无锁存）',
        refdes: ['U2 (LM393)', 'R_REF', 'R_H', 'R_PU'],
        role: '将经过 R_S 的持续过流转换为低有效故障信号。LM393 传播延迟和驱动器关断延迟需另核。',
        principle:
          'LM393 开集电极截止时 R_PU 上拉，R_REF 与 R_H 形成正反馈门限。忽略输出漏电、偏置及失调，V_REF=120mV、R_REF=10kΩ、R_H=1MΩ、R_PU=10kΩ、上拉3.3V时，下降动作前门限约151mV，低输出近0V时恢复门限约119mV。电流降到0即可能释放 SD#；持续锁存须另设计明确置位、清零与上电默认状态。',
        linkedCircuitId: 'hysteresis-comparator',
      },
    ],
    traces: [
      {
        id: 'tr-boot-chg',
        label: '自举充电与浮升环',
        kind: 'power',
        summary: '高边 NMOS 为什么能持续打开的物理闭环。',
        pathChain: ['+12V_DRV', 'D_BOOT', 'C_BOOT', 'SW', 'Q2 (导通)', 'R_S', 'PGND'],
        highlightBlockIds: ['blk-drv', 'blk-bridge', 'blk-shunt'],
        steps: [
          '只有在 Q2 导通把 SW 拉低到接近 PGND 时，C_BOOT 才能完成充电；因此纯自举不能让 Q1 100% 占空比常通。',
          'Q2 先关断 → 经历死区 → Q1 导通，SW 猛升，D_BOOT 必须极速反偏关断，绝不可用慢管。',
        ],
      },
      {
        id: 'tr-ocp-trip',
        label: '微秒级硬件过流切断链',
        kind: 'fault',
        summary: '当故障电流确实经过 R_S 时，可直接通过比较器触发驱动器关断。',
        pathChain: ['过流经过 Q2/R_S', 'R_S 压降上升', 'R_F/C_F 滤波', 'U2 翻转拉低', 'U1.SD# = 低', 'HO/LO 关断'],
        highlightBlockIds: ['blk-shunt', 'blk-ocp', 'blk-drv'],
        steps: [
          '例：持续 16A 经 R_S=10mΩ 得160mV，经 RC 后超过约151mV 动作门槛。',
          'U2 拉低 SD#，驱动器关断 HO/LO；响应时间需包含 RC、比较器、驱动器及栅极放电。当电流跌到约11.9A 以下，比较器可能释放，须另有锁存才能保持停机。',
        ],
      },
      {
        id: 'tr-ocp-blind',
        label: '低边检流盲区与恢复',
        kind: 'fault',
        summary: 'SW 对 PGND 的故障不一定经过 R_S。未锁存的比较器也可能重复释放。',
        pathChain: ['+VBUS → Q1', 'SW → 故障支路 → PGND', '绕过 Q2/R_S', '需另用适合的检测方案'],
        highlightBlockIds: ['blk-bridge', 'blk-shunt', 'blk-ocp'],
        steps: ['Q1 导通时 SW 对 PGND 的故障回路可能完全绕开 R_S，采样电压不能证明无过流。参见 TI SBOA347A： https://www.ti.com/document-viewer/lit/html/SBOA347A/GUID-0959BA6C-735A-494C-855E-9A33B378EC4E 。', '另按风险核对高边/相电流检测、驱动器保护及锁存恢复策略。采用纸面或仿真检查，不制造实际短路。'],
      },
    ],
    interfaceTraps: [
      {
        boundary: '模块 B（Q2 源极）↔ 模块 C（R_S 与驱动地 COM）',
        glueParts: 'U1.COM 与 U2.GND 的单点接地位置',
        whyNeeded: '大电流流过 R_S 与 PGND 铜皮会产生地弹电压。',
        ifIgnored: '若 U2 参考地随便接在 R_S 上方或大电流走线中段，过流保护阈值会随电流飘移甚至失效。',
      },
      {
        boundary: '模块 C（R_F/C_F）↔ 模块 D（U2）',
        glueParts: 'R_F/C_F 时间常数过大或过小',
        whyNeeded: '既要滤掉开关导通瞬间的纳秒假尖峰，又不能拖慢真实短路的关断响应。',
        ifIgnored: '太小会频繁误保护停机；太大会让真实短路延迟太久导致 MOSFET 热击穿。',
      },
    ],
    debugOrder: [
      '使用已有记录或仿真，核对 U1 的 HO−VS、LO−COM 与死区。不能把接地探头夹到浮动 SW。',
      '纸面或低能量逻辑独立仿真扫 R_F 输入，找约151mV 上翻转与119mV 下恢复点。观测 SD# 低后的释放，记录传播延迟并核对有无独立锁存。',
      '在纸面分别追 Q2 导通电流、Q1 供电及 SW 对地短路路径。未经完整保护设计与工程验收，不接高压母线做故障实测。',
    ],
  },

  /* =========================================================================
   * 5. 05_ANALOG_AFE — Bridge -> RFI -> InAmp + REF Buf -> Sallen-Key -> ADC Clamp
   * ========================================================================= */
  {
    id: 'comp-sensor-afe-chain',
    code: 'SYS-05',
    sheetName: '05_ANALOG_AFE.SCH',
    domain: '精密模拟信号链',
    difficulty: '工业高频',
    title: '微弱传感器精密模拟采集全链路（电桥 → 仪表放大 → 低通滤波 → 钳位 ADC + 低噪电源）',
    subtitle: '毫伏差分测量：逐级检查增益、带宽、偏置、ADC 建立时间与保护电流',
    summary:
      '很多新人以为测传感器只要“接一颗运放进 ADC”，结果读数乱跳、温漂严重、手机一靠近就漂移。本合图把 6 级精密模拟前端完整串起来，展示共模抑制、射频滤波、低阻基准偏置、抗混叠陡降滤波、端口钳位与电容倍增低噪供电如何无缝协作。',
    partCount: 22,
    combinedCount: 5,
    blindReadStrategy: [
      '按「信号流从左到右」五刀切开：菱形电桥 → 对称 RC 射频滤网 → 仪表放大器 U1（配单电阻 R_G 与下方 REF 跟随器 U2）→ 二阶有源滤波 U3 → 肖特基钳位 D1 + ADC。',
      '看清每一级的“阻抗交接棒”：电桥内阻高 → 必须进超高输入阻抗的 U1；U1 基准脚 REF 内部接精密电阻网 → 必须由低输出阻抗跟随器 U2 驱动；U3 二阶滤波输出阻抗极低 → 轻松喂饱 SAR ADC 采样电容。',
      '顺便看顶部独立模拟电源条：来自数字侧带纹波的 +5V 先过电容倍增器（Q1 + R_B/C_B）压掉高频开关纹波，再经低噪 LDO 变成全链共享的洁净 AVDD。',
    ],
    subBlocks: [
      {
        id: 'blk-bridge',
        tag: '模块 A',
        title: '惠斯通电桥与 RFI 滤波',
        refdes: ['BRIDGE', 'R_F1', 'R_F2', 'C_DIFF', 'C_CM1', 'C_CM2'],
        role: '将微小阻值变化转为差分电压，并在进芯片前拦住射频干扰。',
        principle:
          'R_F1/R_F2=1kΩ 各自串联，C_DIFF=10nF 跨接两线，C_CM1/C_CM2=1nF 各自接模拟地。理想桥输出低阻、忽略运放负载时，纯差模等效容值为10nF+1nF/2=10.5nF，极点约 1/(2π·2kΩ·10.5nF)=7.58kHz；共模时 C_DIFF 近似无电流，每支路极点约159kHz。两只 C_CM 失配可能令共模转为差模。',
      },
      {
        id: 'blk-ina',
        tag: '模块 B',
        title: '仪表放大器与 REF 缓冲',
        refdes: ['U1 (INA333)', 'R_G', 'U2 (REF 跟随器)'],
        role: '超高阻抗高倍放大有用差模信号，剔除共模偏置并叠加精准中点偏置。',
        principle:
          '仅靠一颗低温漂电阻 R_G 设定放大倍数，内部激光修调电阻网实现极高共模抑制比。U2 电压跟随器为 REF 脚提供极低输出阻抗，避免外部电阻内阻破坏内部差分匹配。',
        linkedCircuitId: 'instrumentation-amp-bridge',
      },
      {
        id: 'blk-lpf',
        tag: '模块 C',
        title: 'Sallen-Key 二阶抗混叠滤波',
        refdes: ['R1', 'R2', 'C1', 'C2', 'U3'],
        role: '以陡峭斜率滤除高于有效频带的噪声，防止混叠进 ADC 频谱。',
        principle:
          '低频有用信号无损直通，超过截止频率的噪声被快速衰减；同时电容 C1/C2 必须选用 C0G 材质避免容值随电压和温度飘移破坏滤波平坦度。',
        linkedCircuitId: 'opamp-sallen-key',
      },
      {
        id: 'blk-adc',
        tag: '模块 D',
        title: 'ADC 入口 RC 与肖特基钳位',
        refdes: ['R_ISO', 'C_ADC', 'D1 (BAT54S)'],
        role: '隔离运放与采样电容防自激、就地提供采样瞬态电荷并防超压烧脚。',
        principle:
          'R_ISO 隔开 U3 输出级与 C_ADC，稳定性仍需验证。D1 的 BAT54S 1脚接地、2脚接 AVDD、3脚接 ADC_IN，正异常向 AVDD 分流、负异常由地端分流。必须核算电流、温度、ADC 注入限值和掉电回灌，不能由二极管型号认定保护合格。',
        linkedCircuitId: 'adc-conditioning',
      },
      {
        id: 'blk-avdd',
        tag: '模块 E',
        title: '电容倍增低噪模拟供电',
        refdes: ['Q1', 'R_B', 'C_B', 'R_STOP', 'C_OUT'],
        role: '把前级开关电源残留的高频纹波大幅压低，为整条模拟链提供洁净能量。',
        principle:
          '基极 RC 先剥离高频纹波，射极跟随器将基极滤波电容等效放大 β 倍同时扛起负载电流，R_STOP 防止射随器高频寄生自激；因本身不稳压，后级常再串一颗低噪 LDO。',
        linkedCircuitId: 'cap-multiplier-refbuf',
      },
    ],
    traces: [
      {
        id: 'tr-sig',
        label: '微弱信号接力放大链',
        kind: 'control',
        summary: '从微弱差分到单端洁净电压的逐级变换。',
        pathChain: ['电桥差分输出', 'RFI 滤网 (差模保留/射频滤除)', 'U1 放大 + U2 抬升偏置', 'U3 二阶陡降滤波', 'R_ISO / C_ADC', 'MCU.ADC'],
        highlightBlockIds: ['blk-bridge', 'blk-ina', 'blk-lpf', 'blk-adc'],
        steps: [
          '电桥输出微弱差模与较大共模，RFI 滤网先清掉带外射频。',
          'U1 剔除共模并按 R_G 放大差模，叠加在 U2 给出的稳定偏置电位上（便于单电源测正负双向变化）。',
          'U3 砍掉高频带外噪声，经 R_ISO/C_ADC 稳定送入 ADC 采样保持电容。',
        ],
      },
      {
        id: 'tr-noise',
        label: '共模与电源噪声崩溃路径',
        kind: 'fault',
        summary: '任何一个接口偷工减料都会摧毁整条精密链的信噪比。',
        pathChain: ['省掉 U2 直接电阻分压接 REF → CMRR 暴跌', '省掉 R_ISO 直挂大电容 → U3 自激', '省略 R_STOP → Q1 起振'],
        highlightBlockIds: ['blk-ina', 'blk-lpf', 'blk-adc', 'blk-avdd'],
        steps: [
          'REF 脚串联任何额外电阻都会破坏 U1 内部对称减法器，让工频共模干扰直接穿透输出。',
          '若 U3 输出直接挂大陶瓷电容不加 R_ISO，运放输出阻抗与电容构成滞后极点引发振铃。',
        ],
      },
    ],
    interfaceTraps: [
      {
        boundary: '模块 B（U2 缓冲）↔ 模块 B（U1.REF）',
        glueParts: 'U2 电压跟随器不可替换为两颗纯分压电阻',
        whyNeeded: 'REF 脚内部直接连入精密减法电阻网，要求驱动源内阻极低。',
        ifIgnored: '两颗分压电阻的等效内阻叠加进内部臂电阻，共模抑制比断崖式下跌。',
      },
      {
        boundary: '模块 C（U3）↔ 模块 D（C_ADC）',
        glueParts: '隔离电阻 R_ISO',
        whyNeeded: '避免 SAR ADC 入口大去耦电容直接拖垮 U3 相位裕度。',
        ifIgnored: '运放输出叠加持续高频振铃，ADC 读数抖动远超预期。',
      },
    ],
    debugOrder: [
      '先测电源：示波器 AC 耦合对比 Q1 集电极（前级纹波）与发射极（净化后）确认供电安静。',
      '做零差模测试：短接 U1 的 IN+ 与 IN− 并接到共模中点，测 U1 输出与 U3 输出均应精准等于 U2 给出的 REF 偏置。',
      '再逐级向后查波形，用小阶跃确认 U3 在 R_ISO 后无高频持续振铃。',
    ],
  },

  /* =========================================================================
   * 6. 06_ISO_COMM — High-Voltage Isolated SPI & RS485 Communication Channel
   * ========================================================================= */
  {
    id: 'comp-isolated-comm-ch',
    code: 'SYS-06',
    sheetName: '06_ISO_COMM.SCH',
    domain: '跨隔离域与工业总线',
    difficulty: '工业高频',
    title: '高压跨隔离供电 + 高速 SPI / 工业 RS485 通信通道合图',
    subtitle: '工业机柜与高压采集板看图必学：一眼分清 GND1、GND_ISO、PE 三个地域，绝不跨缝误短接',
    summary:
      '真实工业原理图最容易把新人看晕的，就是一条虚线隔离带把整张图劈成完全独立的两套电源和两套地（甚至右侧机壳还有第三套保护地 PE）。本合图把微功率隔离电源、后级稳压 LDO、容耦数字隔离器、半双工 RS485 收发器、失效偏置、120Ω 终端与跨缝 Y 电容完整呈现在一张图上。',
    partCount: 19,
    combinedCount: 5,
    blindReadStrategy: [
      '第一眼先画「垂直红线隔离带」：找到横跨左右两半的隔离电源模块 U2、数字隔离器 U1 和跨缝高压电容 C_Y，用一条竖线劈开——左边是原边（GND1），右边是彻底浮地的副边（GND_ISO）！',
      '检查「跨缝禁令」：除 U1、U2、C_Y 这三类安规隔离器件外，绝对不允许任何一根导线、电阻、普通电容或相同网络名跨过红线！',
      '右侧分上下看：下面 U2 + U3 给副边造出干净独立的 VCC_ISO；上面 U1 把原边信号跨缝传给隔离 RS485 收发器 U4（或高速隔离从机），最后经偏置电阻、120Ω 终端跳线与专用防护器件 SM712/PTC 出端子 J1。',
      '右下角 SM712 的参考地是 GND_ISO。机壳保护地 PE 是另一网络，本图没有画 PE 的连接，不能据此把它与 GND1 或 GND_ISO 短接。',
    ],
    subBlocks: [
      {
        id: 'blk-isopwr',
        tag: '模块 A',
        title: '隔离 DC-DC + 后级 LDO',
        refdes: ['U2 (B0505S)', 'U3 (LDO_ISO)', 'C1', 'C2', 'C3', 'C_Y'],
        role: '跨隔离带传递能量并在副边生成稳定、低纹波的浮地电源 VCC_ISO。',
        principle:
          'C1 接原边 5V 与 GND1，C2 接非稳压副边原始轨与 GND_ISO。U3 稳压后 C3 支撑 +3V3_ISO。只有经选型验证的跨域器件（如本图的 C_Y）才可跨隔离带。',
      },
      {
        id: 'blk-isoic',
        tag: '模块 B',
        title: '高速数字隔离器 (3+1)',
        refdes: ['U1 (ISO7741)', 'C4', 'C5', 'R_S1'],
        role: '在数千伏电气隔离下高速无失真传递数字信号（TX/RX/DE 或 SPI）。',
        principle:
          'U1 通过隔离屏障传递逻辑信号。C4 从 +3V3_PRI 回到 GND1，C5 从 +3V3_ISO 回到 GND_ISO，两个旁路电流回路相互独立。',
        linkedCircuitId: 'digital-isolator-spi',
      },
      {
        id: 'blk-rs485',
        tag: '模块 C',
        title: 'RS485 收发与失效偏置',
        refdes: ['U4 (RS485)', 'R_PU (A 上拉)', 'R_PD (B 下拉)'],
        role: '将单端逻辑转为长距离抗扰差分总线，并保证总线空闲态不乱码。',
        principle:
          'DE 与 RE# 并接时由单线控制方向。无人驱动时 R_PU、R_PD 和终端决定空闲差压，本例 3.3 V 与两只 390 Ω 配双端 120 Ω，理想差压约 236 mV。',
        linkedCircuitId: 'rs485-isolated',
      },
      {
        id: 'blk-term',
        tag: '模块 D',
        title: '120Ω 终端与端口防护',
        refdes: ['J1', 'JP1', 'R_TERM (120Ω)', 'PTC1', 'PTC2', 'SM712'],
        role: '消除长线特征阻抗反射，抵御外部雷击/浪涌，并为高频共模 EMI 提供回流桥。',
        principle:
          'J1 的 A、B 先各接 SM712 保护支路，钳位参考为 GND_ISO；再经 PTC1/PTC2 到达 U4 一侧。JP1 与 120Ω 的 R_TERM 串联成一条跨 A、B 的支路，仅总线物理首尾闭合。',
      },
    ],
    traces: [
      {
        id: 'tr-isopwr-flow',
        label: '跨缝浮地供电链',
        kind: 'power',
        summary: '原边能量如何彻底断开导线后在副边重建独立电源域。',
        pathChain: ['+5V_PRI / GND1', 'U2 隔离变压器磁耦', '+5V_ISO_RAW', 'U3 (LDO_ISO)', '+3V3_ISO / GND_ISO'],
        highlightBlockIds: ['blk-isopwr'],
        steps: [
          'U2 内部微变压器完成隔离能量搬运，两侧地参考完全解耦。',
          '核对 C2 上的输入峰值与 U3 耐压、谷值与压差。U3 正常稳压时，C3 两端约为 3.3V。',
        ],
      },
      {
        id: 'tr-data-flow',
        label: '跨缝高速差分通信链',
        kind: 'control',
        summary: '主控指令如何从单端逻辑跨过隔离带变成远传差分波形。',
        pathChain: ['MCU (TX/RX/DE)', 'R_S1 阻尼', 'U1 跨缝调制解调', 'U4 差分驱动', 'PTC1/PTC2', 'J1 (A/B 双绞线)'],
        highlightBlockIds: ['blk-isoic', 'blk-rs485', 'blk-term'],
        steps: [
          '主控先拉高 DE 切为发送态，数据经 U1 跨缝送入 U4，转为镜像对称的 A/B 差分信号。',
          '发送最后一位后拉低 DE/RE# 切回监听，检查线路稳定后 RX 是否保持高电平。',
        ],
      },
      {
        id: 'tr-iso-break',
        label: '隔离失效 / 轻载过压雷区',
        kind: 'fault',
        summary: '最常见的三种把隔离电路“画废”的错误。',
        pathChain: ['误把 GND_ISO 命名成 GND → 隔离全废', '省掉 U3 → 轻载高压伤 U1/U4', '中间节点全插 JP1 → 驱动被拉死'],
        highlightBlockIds: ['blk-isopwr', 'blk-isoic', 'blk-term'],
        steps: [
          '哪怕仅有一根同名地线或普通电容跨过隔离带，高压差就会顺着它直接倒灌击穿原边。',
          'PCB 隔离带下方所有内层铜皮必须彻底挖空，保证足够爬电距离。',
        ],
      },
    ],
    interfaceTraps: [
      {
        boundary: '模块 A（U2 隔离电源）↔ 模块 B/C（U1/U4 副边）',
        glueParts: '后级稳压 LDO（U3）',
        whyNeeded: '定压非稳压隔离模块在轻载时输出电压显著上漂，可能逼近或超过芯片耐压上限。',
        ifIgnored: '长时间空载运行导致副边隔离器与收发器过压加速失效。',
      },
      {
        boundary: '原边 GND1 ↔ 副边 GND_ISO',
        glueParts: '安规 Y 电容 C_Y（严禁换普通低耐压电容或 0Ω 电阻！）',
        whyNeeded: '既要维持数千伏安规工频隔离，又要给高频共模 EMI 提供回流路径。',
        ifIgnored: '普通电容耐压击穿会破坏安规隔离；极低漏电流医疗设备则需按规范省略 C_Y。',
      },
    ],
    debugOrder: [
      '断电先用万用表电阻档测 GND1 与 GND_ISO 之间阻值，必须为无穷大（OL）才允许上电。',
      '上电后分别以各自参考地测量：对 GND1 测 +5V_PRI/+3V3_PRI，对 GND_ISO 测 +3V3_ISO（严禁两支普通示波器探头地夹同时夹 GND1 和 GND_ISO！）。',
      '无人发送时测 A−B，对照偏置、实际端接与接收门限。发送已知数据检查方向切换和接收端差分幅度，不能只凭正负判断接反。',
    ],
  },
  ...COMPOSITE_CIRCUITS_2,
];
