import type { Stage, Lesson } from '../types';

export const STAGES: Stage[] = [
  {
    id: 'stage-0',
    number: 0,
    title: '硬件电路原理基石与 Datasheet 抄图',
    subtitle: '零压力补齐阻容感、MOS 开关、LDO/Buck、MCU 最小系统、常用接口与看手册画图能力',
    badge: '阶段 00 · 电路原理速通',
  },
  {
    id: 'stage-1',
    number: 1,
    title: 'Cadence 环境与 OrCAD Capture 规范建库',
    subtitle: '掌握工程文件体系、多 Part 原理图建库、层级化设计与网表同步',
    badge: '阶段 01 · 原理图基石',
  },
  {
    id: 'stage-2',
    number: 2,
    title: 'Padstack 焊盘与 Allegro 封装制作',
    subtitle: '从 IPC-7351 焊盘计算、BGA/异形封装绘制到库路径排错全打通',
    badge: '阶段 02 · 封装与焊盘',
  },
  {
    id: 'stage-3',
    number: 3,
    title: 'Allegro PCB 叠层、规则约束（CM）与布局',
    subtitle: '建立 4/6/8 层叠层观念、精通 Constraint Manager 与模块化交互布局',
    badge: '阶段 03 · 叠层与约束',
  },
  {
    id: 'stage-4',
    number: 4,
    title: '高速布线、电源完整性（PI）与 EMC/EMI',
    subtitle: '吃透回流路径、差分等长、大电流开关热环路与模数隔离防护',
    badge: '阶段 04 · 高速与电源',
  },
  {
    id: 'stage-5',
    number: 5,
    title: 'PSpice 仿真基础、DFM 检查与生产出图',
    subtitle: '用仿真预判电路风险，零差错完成光绘、钻孔、拼板与 SMT 交付',
    badge: '阶段 05 · 仿真与投板',
  },
  {
    id: 'stage-6',
    number: 6,
    title: '硬件上电 Debug 与工业板卡排障实战',
    subtitle: '从首板上电铁律、示波器波形定位到 SI-V300 工业板卡真机排障复盘',
    badge: '阶段 06 · 调试与排障',
  },
];

export const LESSONS: Lesson[] = [
  // =========================================================================
  // STAGE 0: 硬件电路原理基石与 Datasheet 抄图
  // =========================================================================
  {
    id: 's0-1',
    stageId: 'stage-0',
    code: '0.1',
    title: '阻容感与二极管实战本质：上下拉、分压、去耦、防反接与 TVS',
    durationMin: 35,
    difficulty: '入门',
    summary:
      '告别课本纯理论推公式，用工程直觉彻底弄懂原理图里 80% 的电阻、电容、电感/磁珠和二极管到底为什么摆在那里、常用什么阻容值、删掉会发生什么。',
    objectives: [
      '一眼分辨原理图中电阻的五大实战角色：限流、上拉/下拉、分压、串联阻尼与 0Ω 跳线',
      '理解“10µF 大电容 + 0.1µF 小电容”电源去耦黄金搭档的底层原因与摆放距离要求',
      '分清功率电感（储能）与磁珠 Ferrite Bead（高频滤波）的本质差异，不再混用',
      '掌握普通二极管、肖特基二极管、稳压管与 TVS 静电保护管各自的应用场景',
    ],
    diagramId: 'rc-decouple',
    recommendedCalc: 'rc',
    concepts: [
      {
        title: '电阻在板级原理图里的 5 种高频角色（别再当成普通耗电件）',
        body: '真实原理图里电阻数量往往超过器件总数的一半，但它绝大多数时候不是用来发热，而是用来“建立确定电位、限制瞬态电流、设定比例关系、吸收传输线反射或隔离调试域”。看懂一颗电阻，先看它一端接谁、另一端接谁，再看它的阻值量级（几十欧、几千欧还是几十千欧）。',
        mechanism: [
          '上拉 / 下拉（中阻值，如千欧至十千欧级）：数字 CMOS 输入引脚内部是绝缘栅极，输入阻抗极高。当按键松开、总线空闲或 MCU 复位处于高阻态时，引脚像天线一样随空间电场随机漂移在高低电平之间，既会误触发逻辑，又会让内部上下晶体管同时半导通产生静态贯通电流发热。上/下拉电阻提供一条微弱但确定的泄放通路，把空闲引脚稳稳锚定在电源或地；当主动驱动级输出相反电平时，因驱动内阻远小于上拉电阻，可以轻松压倒它。',
          '限流电阻（串联在非线性器件回路）：LED、光耦红外管、三极管 BE 结和稳压管都是“电压稍微抬高一点、电流就指数级暴涨”的非线性器件。串联电阻的本质是把多余电压转化为自身的线性压降，强行把回路电流钳死在器件安全工作区内。',
          '分压电阻（两颗串联从高电位到地）：把高于芯片耐压或基准的电压按阻值比例缩小，专门送给 ADC 采样、DC-DC 的 FB 反馈脚或 EN 使能/UVLO 欠压门槛脚。阻值太小则静态功耗大，阻值太大则输出内阻高、极易受电磁干扰和后级输入漏电流拉偏。',
          '源端串联阻尼电阻（几十欧级，紧贴发送端）：高速数字芯片的边沿上升时间只有纳秒级，输出内阻又远低于 PCB 走线特征阻抗。串联小电阻补齐输出内阻与走线阻抗的差值，把从远端反射回来的电磁波吸收在源端，防止波形过冲和时钟回勾双触发。',
          '0Ω 电阻（零欧跨接 / 调试隔离点）：用来把首板电源输出与后级整板负载物理断开（先测电源再焊上防一锅端）、实现功能二选一兼容配置（配合 DNP 标明默认不贴），或在原理图上显式标记 PGND / GND / AGND 单点汇合位置。',
        ],
        whyNotSimple:
          '不能只看阻值忽略功率和封装耐压：高压轨上的小封装电阻可能虽未超电流，却因表面爬电耐压不够拉弧碳化，或因持续压降发热烤黑焊盘。精密分压与电流采样也不能混用高噪声、高湿温漂的普通厚膜电阻。',
        inRealSchematic:
          '拿到复杂整图时，看到几十欧电阻紧贴芯片输出脚 → 串阻端接；看到千欧级电阻一头挂芯片脚一头挂 VCC/GND → 上下拉默认态；看到两颗 1% 电阻竖着串在电源和地中间、中点拐进 IC → 立刻切分为分压采样/反馈/UVLO。',
        benchCheck:
          '断电用万用表测在板电阻时注意“并联支路影响”——实测值只会小于等于标称值；若测出远大于标称值，基本可判定电阻开路或虚焊。上电排查时直接测电阻两端压差即可立刻反推该支路是否真的有电流流过。',
      },
      {
        title: '电容的物理本质：为什么必须“大电容 + 小电容”并联？',
        body: '理想电容阻抗随频率升高无限趋近于零，但真实贴片电容内部必然存在寄生串联电感（ESL）和寄生串联电阻（ESR），构成一个 RLC 串联网络。正是 ESL 决定了单个电容无法通吃全频段噪声。',
        mechanism: [
          '自谐振频率（SRF）转折：低于 SRF 时电容呈容性，频率越高阻抗越低；到达 SRF 时阻抗跌至最低点（等于 ESR）；超过 SRF 后寄生电感 ESL 反客为主，电容反而变成了一颗“电感”，频率越高阻抗越高、彻底失去旁路滤波能力！',
          '为什么 10µF 必须配 0.1µF：大容量电容容值大但内部极板与封装带来的 ESL 也大，SRF 较低，擅长应对中低频负载阶跃并维持局部电源电位稳定；小容量陶瓷电容（0.1µF/100nF，尤其是小封装 0402）ESL 极小，SRF 推高到数十兆赫兹，能在芯片内部晶体管纳秒级同步翻转瞬间提供极低阻抗的局部高频电流回路，防止走线寄生电感引起电源引脚瞬态塌陷（地弹/轨塌陷）。',
          '旁路回路距离铁律：芯片翻转的高频瞬态电流必须在“芯片 VDD 引脚 → 0.1µF 电容 → 芯片 VSS 引脚”构成的最小闭环内就地打转。如果电容放远了，哪怕多出几毫米走线，走线自身新增的寄生电感就会把 0.1µF 的高频低阻优势全部抵消。',
          '隔直耦合与直流偏压衰减：串联在信号通路里的电容阻断直流偏置、放行交流变化（AC 耦合）；而 X7R/X5R 类高介电常数陶瓷电容在承受接近额定耐压的直流电压时，内部电介质极化饱和会导致有效容值大幅缩水（DC Bias），因此电源 MLCC 必须留足耐压余量，精密滤波与晶振则必须使用零偏压、零温漂的 C0G/NP0 材质。',
        ],
        whyNotSimple:
          '为什么不能只放一颗 10µF 省掉所有 0.1µF？因为 10µF 在几十兆赫兹已经呈感性高阻，数字芯片高速翻转的瞬态电流根本无法从它那里及时取到，最终导致 MCU 随机跑飞或 EMI 辐射超标。',
        inRealSchematic:
          '原理图里成排画在芯片 VDD 引脚旁、一端接电源一端接地的 0.1µF + 10µF 全是电源去耦；看图时可以先把它们在脑中“暂时屏蔽”，等抓完核心信号骨架再回头逐脚核对去耦是否漏贴。',
        benchCheck:
          '用万用表二极管/电阻档测电源对地若发现短路，大概率是某颗大容值 MLCC 陶瓷裂纹或极性钽电容击穿；排查纹波时必须用示波器 AC 耦合 + 20MHz 限宽 + 短接地弹簧针直接顶在芯片旁 0.1µF 电容两端测量。',
      },
      {
        title: '电感、铁氧体磁珠与四类常用二极管的本质区别',
        body: '电感与磁珠外形相似、常被新手混用，但前者是“储能不耗能”、后者是“把高频噪声转成热能吃掉”；四种二极管则分别对应低压整流、高频开关、反向钳位与瞬态浪涌泄放，绝不能互相替代。',
        mechanism: [
          '功率电感（储能元件，核心定律 V = L·di/dt）：电流变化时在磁芯中建立或释放磁场，核心物理特征是“流经电感的电流不能突变”。在开关电源里用来平滑脉冲能量；选型必须同时盯着饱和电流 Isat（一旦超限磁芯饱和，电感量骤降退化为导线烧毁开关管）与温升电流 Irms，且优先选用全屏蔽一体成型结构减少对外漏磁。',
          '铁氧体磁珠（耗散型高频滤波器）：低频段呈感性、阻值极小，到了数十至数百兆赫兹频段转为纯电阻性损耗，把高频数字毛刺直接耗散为微热，因此不像纯电感那样容易与陶瓷电容发生高 Q 谐振放大噪声。注意致命坑：大直流电流会让磁珠磁芯偏置饱和、阻抗大幅下跌，必须留足电流裕量。',
          '肖特基二极管（金属-半导体结）：没有少数载流子存储效应，因此正向压降低、几乎零反向恢复时间，非常适合低压续流、电源 ORing 与 ADC 入口抢先钳位；代价是耐压相对较低，且高温下反向漏电流会急剧增大。',
          '普通硅管 vs 超快恢复管 vs 稳压管 vs TVS：普通工频整流管（如 1N4007）反向恢复极慢，严禁用于高频开关或半桥自举；高频高压场合必须用超快恢复管（trr 极短）；稳压管专门工作在反向齐纳/雪崩击穿区提供钳位参考（必须串联限流）；TVS 则是承受巨大瞬态脉冲功率的雪崩保护管，纳秒级把高压浪涌钳位泄放。',
        ],
        whyNotSimple:
          '把磁珠当开关电源主电感会因感量极小且饱和烧毁芯片；把普通慢管 1N4007 当半桥自举二极管，会在开关管高速翻转的反向恢复期间瞬间把高压倒灌进低压驱动电源。',
        inRealSchematic:
          '串在开关芯片 SW 脚后的大体积元件 → 功率电感；串在 +3V3 与 AVDD/VDDA 之间的小元件 → 磁珠；接在对外接插件口对地 → TVS；接在 PMOS 栅源之间 → 稳压管；接在线圈两端反向并联 → 续流保护管。',
        benchCheck:
          '断电用万用表二极管档量正反向压降即可快速分辨肖特基（正向偏低）与普通硅管（正向更高），若正反均为接近零说明已击穿短路；对运行中的开关电源，若电感电流三角波顶端突然翘起成尖刺说明已开始磁饱和。',
      },
    ],
    cadenceSteps: [
      {
        menuPath: 'OrCAD Capture → Place → Part (快捷键 P)',
        detail: '调用电阻 R、无极性电容 CAP NP、有极性电容 CAP POL、电感 INDUCTOR 和二极管符号时，养成习惯立即把 Value 改成工程完整写法（如 10k_1%、0.1uF/16V/X7R）。',
      },
      {
        menuPath: '原理图去耦电容摆放规范',
        detail: '在原理图上把芯片所有 VDD 引脚的 0.1µF 去耦电容画在对应芯片电源 Part 旁边，别堆到另一页角落里，方便 Allegro 交互布局（Cross-Probe）时一键框选就近摆放。',
      },
      {
        menuPath: 'BOM 备注不贴器件（DNP / NC）',
        detail: '遇到预留的 RC 滤波或 0Ω 切换电阻，在 Value 后标注 DNP 或在属性栏填 Populate=NO，避免贴片厂误贴导致短路。',
      },
      {
        menuPath: '借助平台计算器核验参数',
        detail: '遇到按键 RC 消抖、信号滤波或 LED 限流不确定阻容值时，直接点上方按钮跳到「RC 滤波」或「LED 限流」计算器，立刻拿到标称阻值与封装功率建议。',
      },
    ],
    pitfalls: [
      '把陶瓷电容耐压卡死在刚好等于工作电压（例如 5V 电源选 6.3V 的 0402 10µF 电容）：由于 MLCC 直流偏置效应，5V 下实际容量会缩水到只剩 2~3µF！建议耐压至少按工作电压 2 倍选。',
      '给主电源大电流路径（如 2A）误串了一颗 0603 小磁珠（额定仅 200mA）：一上电带载磁珠直接发红烧断。',
      '把有极性电解/钽电容正负极画反：钽电容反接或过压上电会瞬间爆裂冒烟，原理图和封装的“+”号必须双人复核。',
      '所有电阻不管功率全用 0402：0402 额定功率仅 1/16W（62.5mW），24V 电源指示灯限流电阻用 0402 会直接烤糊，大压差限流需换 0805/1206。',
    ],
    practiceTask:
      '打开本平台「硬件计算器 → RC 滤波与边沿」输入 R=1kΩ、C=100nF，观察截止频率 fc 与时间常数 τ；再切到「LED 限流」算一下 5V 和 24V 点亮红灯（5mA）各自需要多大阻值和封装。',
  },
  {
    id: 's0-2',
    stageId: 'stage-0',
    code: '0.2',
    title: '三极管（NPN/PNP）与 MOSFET 开关电路：低边/高边实战驱动',
    durationMin: 35,
    difficulty: '入门',
    summary:
      '搞懂为什么单片机不能直接推继电器和大负载，彻底掌握日常画板最常用的 NMOS 低边开关、PMOS 高边开关与 NPN 三极管驱动的标准画法与防炸管细节。',
    objectives: [
      '看懂 NMOS（低边接地开关）与 PMOS（高边断电源开关）的引脚定义、导通条件与体二极管方向',
      '分清 Vgs(th) 开启门槛陷阱与真实 Rds(on)@Vgs 选型条件，不再拿非逻辑电平管直连 3.3V MCU',
      '牢记“栅极 100Ω 串阻 + 10kΩ 上/下拉 + 感性负载续流二极管”三保险画法',
      '能够一眼分辨三极管电流驱动（需基极限流电阻）与 MOSFET 电压驱动的实战选型差异',
    ],
    diagramId: 'mosfet-switch',
    recommendedCalc: 'led',
    concepts: [
      {
        title: '为什么首选 MOSFET 当电子开关？低边（NMOS）vs 高边（PMOS）与体二极管',
        body: '三极管是电流控制型器件（必须持续向基极灌入电流维持导通，且饱和时仍存在固有压降与存储时间）；MOSFET 是电压控制型器件（靠栅极氧化层下方感应电场形成导电沟道，静态直流栅流几乎为零，且完全导通后呈纯电阻特性 Rds(on)）。',
        mechanism: [
          'NMOS 低边开关（最常用）：源极 S 固定接地，负载串在正电源与漏极 D 之间。因为 S 电位恒为零，控制电压 Vgs 直接等于栅极对地电压，低压 MCU 轻松控制高压负载的接地回路。代价是关断时负载本身依然挂在正电源高压端。',
          'PMOS 高边开关（需彻底切断正电源时）：源极 S 接输入正电、漏极 D 接负载。PMOS 要求栅极电位显著低于源极（Vgs 为负）才导通；当栅极与源极等电位（Vgs = 0）时彻底关断，让下游负载与高压源完全脱开。',
          '体二极管的方向规律与妙用：所有分立 MOSFET 工艺上都自带一颗寄生体二极管（NMOS 指向 S→D，PMOS 指向 D→S）。正常做开关时必须让体二极管处于反向截止态（靠沟道受控通断）；唯独做 PMOS 防反接时，刻意倒置为 D 进 S 出，利用正接时体二极管先导通建立参考电位、反接时体二极管反偏阻断的特性！',
          'Vgs(th) 头号选型陷阱：手册里的 Vgs(th) 只是漏极刚渗出微弱电流时的“微开启门槛”，绝不是满载饱和电压！若栅压只卡在 Vgs(th) 附近，MOSFET 会停留在高阻线性区，同时承受高 Vds 和大电流瞬间烧毁。选管必须查手册明确标出的“对应驱动电压下的 Rds(on)”。',
        ],
        whyNotSimple:
          '用三极管驱动大电流时需消耗不小的基极过驱动电流（必须给足临界值的数倍强制深度饱和，否则停在放大区发热），而用普通高压 MOSFET 接低压 MCU 又会打不开沟道；认清驱动电压与体二极管方向是避免炸管的第一步。',
        inRealSchematic:
          '在复杂图里看到 PMOS 接在电源正轨且 G-S 间跨着稳压管、D 朝向输入 → 防反接；看到 S 朝向输入、G 向下连着一颗小 NMOS/NPN → 受控高边开关；看到两颗 MOS 背靠背串联 → 双向防倒灌开关。',
        benchCheck:
          '导通态测开关管两端的 Vds（或 Vce）是最快好坏判据：真正饱和的 MOSFET 压降极低；若带载时两端压降明显偏大且发烫，说明驱动不足、误选非逻辑电平管或三极管基极电阻过大未深度饱和。',
      },
      {
        title: 'MOSFET 开关电路的“三保险”与高频米勒平台',
        body: '真实工程里绝不会把 MCU 引脚直接裸连到 MOS 栅极。围绕栅极与负载的三颗小器件分别解决“瞬态尖峰、上电悬空误触发、感性关断反峰”三大致命失效。',
        mechanism: [
          '栅极串联电阻（R_G）：MOS 栅极本质是一颗寄生电容（C_iss），加上走线寄生电感构成 LC 谐振环。R_G 一方面限制边沿跳变瞬间的充放电冲击电流保护驱动脚，另一方面提供阻尼消除栅极高速振铃。',
          '栅源偏置下拉/上拉（R_GS）：MCU 复位、烧录或掉电时引脚处于高阻浮空态。R_GS 为栅极电容提供泄放通路，确保无人驱动时 Vgs 严格归零关死，避免空间干扰或静电把继电器/电机误打开。注意下拉电阻应放在 MCU 侧而非 R_G 后端，避免分压损失驱动电压。',
          '米勒平台（开关过渡期）：MOS 导通瞬间，随着漏极电压快速下降，栅漏寄生电容 C_gd 需要吸收大量电荷，导致栅压短暂停平（米勒平台）。高频大功率场合常在 R_G 上反并一颗快关二极管，实现“慢开抑振铃、快关抽走米勒电荷防误导通”。',
          '感性负载反电动势吸收：切断继电器线圈或电磁阀电流的瞬间，电感感应出极高反向电动势击穿开关管。单并续流二极管虽能保管，但因钳位电压极低会导致线圈退磁极慢、机械触点拉弧粘连；高可靠设计常采用“续流管串联稳压管”抬高泄放电压加速退磁。',
        ],
        whyNotSimple:
          '删掉 R_GS 可能在板子正常运行时毫无察觉，但一到冷启动复位或手碰板面就会出现负载偶发误动作；删掉续流支路则可能开关几十次后突然永久击穿。',
        inRealSchematic:
          '在合图里，看到感性负载（线圈/电机/蜂鸣器）与开关管漏极交界处反向挂着一颗二极管（或二极管串稳压管），就立刻归类为反电动势泄放支路，它只在关断瞬间起作用。',
        benchCheck:
          '示波器钩住低边开关管漏极、设为上升沿触发反复通断感性负载，亲眼确认关断尖峰被干脆钳位在开关管额定耐压的安全余量以内。',
      },
      {
        title: '高边 PMOS 跨电压域控制（电平转换反相驱动）',
        body: '当低压主控要控制高压正轨上的 PMOS 时，绝不能直连栅极——因为主控输出高电平时依然远低于高压源极，PMOS 会永远处于死导通状态无法关断，且高压会经上拉电阻倒灌进主控引脚烧毁芯片。',
        mechanism: [
          '引入低边小信号管（NMOS 或 NPN）做隔离与反相：主控先控制接地的小管，由小管的漏极/集电极经分压电阻或稳压管去拉低高压 PMOS 的栅极。',
          '关断态：主控输出低 → 小管截止 → 上拉电阻把 PMOS 栅极拉至与高压源极等电位（Vgs = 0）→ PMOS 彻底关断。',
          '导通态：主控输出高 → 小管导通接地 → 把 PMOS 栅极向下拉低；同时利用电阻分压或 G-S 间稳压管把栅源压差钳位在氧化层安全极限以内，PMOS 饱和导通。',
          '扩展为缓启动：在 PMOS 的 G-S（或 G-D）间并入一颗小电容，利用电容电压不能突变与限流电阻配合，让栅压在毫秒级平缓下降，即可将普通高边开关升级为抑制开机浪涌的软启动电路。',
        ],
        whyNotSimple:
          '若在高压轨 PMOS 上省略分压/稳压钳位直接让小管把栅极拉死到地，超标的栅源负压会瞬间击穿脆弱的栅极氧化层导致三脚全短。',
        inRealSchematic:
          '这是一个极高频的双管复合结构：遇到“一颗小三极管/NMOS 下面接地，集电极连着两颗电阻往上捅进一颗大 PMOS 的栅极”，不要逐脚迷茫，直接整体识别为「低压控高压高边开关」！',
        benchCheck:
          '分别在控制端为低和高两种状态下测量 PMOS 的 G-S 压差：关断态应严格接近零，导通态应落在安全钳位范围内且远低于氧化层击穿极限。',
      },
    ],
    cadenceSteps: [
      {
        menuPath: 'OrCAD Capture → 核对 SOT-23 引脚编号（G/D/S）',
        detail: '建库或调用 MOSFET 符号时，务必翻 Datasheet 第 1 页确认 SOT-23 的 Pin 1=Gate、Pin 2=Source、Pin 3=Drain（绝大多数常用 NMOS/PMOS 如此，但极少数非标型号不同，绝不可盲猜！）。',
      },
      {
        menuPath: '体二极管（Body Diode）方向复核',
        detail: '检查符号内部体二极管箭头：NMOS 从 S 指向 D（平时反偏截止）；PMOS 正常高边开关从 D 指向 S，而用于防反接时要故意反过来让 D 进 S 出。',
      },
      {
        menuPath: '在电路积木图鉴中对照标准画法',
        detail: '画原理图遇到驱动外设或防反接时，直接打开本平台「电路积木图鉴」对照 NMOS 低边开关和 PMOS 防反接标准图照着连。',
      },
      {
        menuPath: '标注控制逻辑有效电平',
        detail: '把驱动网络命名为 LED_DRV_H（高有效）或 PWR_EN_L（低有效），让写固件的同事或未来的自己一眼看懂高低电平动作。',
      },
    ],
    pitfalls: [
      '选了高开启电压的工业大管（如 IRF540，需要 Vgs=10V 才完全导通）直接拿 3.3V 单片机推：管子半开不开，内阻几欧姆直接烫手烧毁。',
      '驱动继电器或电磁阀忘画续流二极管：单次测试可能没发现，开关十几次后反电动势直接把 MOS 击穿短路。',
      '把下拉电阻 10kΩ 放在栅极限流电阻后面且串阻选太大（如 10kΩ）：形成 1/2 分压导致 Vgs 只剩 1.65V，驱动严重不足。正确做法是下拉电阻放在 MCU 侧（串阻前面）或串阻远小于下拉（100Ω vs 10kΩ）。',
      '三极管驱动漏接基极限流电阻（把 MCU IO 直接短到 B 极）：相当于把 3.3V 直接接到 0.7V 的 BE 二极管上，立刻拉死电源或烧毁 MCU 引脚。',
    ],
    practiceTask:
      '打开本平台「电路积木图鉴」，对比查看「NMOS 低边开关驱动电路」和「PMOS 防反接保护电路」两张原理图，自己用纸笔默画一遍“3.3V 单片机控制 12V 继电器”的完整电路（含全部电阻和续流二极管）。',
  },
  {
    id: 's0-3',
    stageId: 'stage-0',
    code: '0.3',
    title: '电源电路入门：LDO vs Buck 原理图怎么照着 Datasheet 抄',
    durationMin: 40,
    difficulty: '入门',
    summary:
      '电源是整块板子的地基，电源画错整板白干。本节教你 3 分钟判断该选 LDO 还是 Buck，并手把手演示如何从芯片 Datasheet 里零差错抄出一套稳如老狗的供电电路。',
    objectives: [
      '会算 LDO 功耗 P = (Vin - Vout) × Iout，准确判断什么时候用 LDO、什么时候必须上 Buck',
      '彻底搞懂 Buck 典型电路中 VIN、EN、BST、SW、L、COUT、FB 七大关键引脚/器件的作用',
      '掌握 Buck 输出电压分压公式 Vout = Vref × (1 + Rtop/Rbot) 与电感/电容选型底线',
      '学会核对多电源轨板卡的上电顺序与 Power Good（PG）级联使能方法',
    ],
    diagramId: 'ldo-vs-buck',
    recommendedCalc: 'dcdc',
    concepts: [
      {
        title: 'LDO 与 Buck 的本质差异：线性耗散 vs 高频斩波储能',
        body: 'LDO 与 Buck 都能降压，但能量转换机理完全不同，决定了它们各自的发热、效率、纹波与 PCB 复杂度边界。工程上往往不是二选一，而是“前级 Buck 高效大降压 + 后级 LDO 二次降噪”的两级电源树协同。',
        mechanism: [
          'LDO（线性低压差稳压器）：内部把串联调整管当作一个受闭环误差放大器实时调节的可变电阻，输入电流几乎等于输出电流，因此所有多余压差都以热量形式耗散在芯片封装上。优点是无开关切换、无电磁辐射、纹波极低、外围极简；缺点是压差大或电流大时效率极低、迅速触发过温保护。',
          'Buck（开关降压变换器）：内部上下开关管交替工作在全通（压降极低）与全断（电流为零）两种状态，把直流输入切碎成高频方波，再依靠电感储能释能与电容平滑滤波提取直流平均值。因为开关管几乎不停留在“既有高压又有大电流”的线性区，能量转换效率极高；代价是存在剧烈跳变的高频开关电流环路与输出纹波。',
          'LDO 稳定性与压差（Dropout）细节：老式线性稳压器压差大且依赖输出电容适度 ESR 维持环路相位裕度（纯陶瓷电容易引发振荡）；现代 CMOS LDO 压差极低且针对纯 MLCC 稳定做了补偿。同时注意普通 LDO 在高频开关频段的纹波抑制比（PSRR）会显著衰减。',
        ],
        whyNotSimple:
          '大压差大电流硬上 LDO 会因热关断反复重启；而精密模拟或低噪射频直接挂在 Buck 开关轨上则会被高频纹波抬高底噪。两者串联互补才是工业主力方案。',
        inRealSchematic:
          '看电源页只需一眼：芯片旁边带大电感与 SW/BST 引脚 → 开关电源（Buck/Boost）；芯片旁边只有输入/输出几颗电容、无电感 → 线性稳压 LDO。',
        benchCheck:
          'LDO 重点查满载温升与压差是否够用；Buck 重点用示波器查 SW 节点方波是否干净规整、无剧烈振铃过冲，并核对 FB 引脚是否稳定等于手册内部基准。',
      },
      {
        title: 'Buck 降压电路 7 个核心外围元件的因果协同',
        body: '任意一颗同步 Buck 芯片手册的典型应用图，剥开外壳都是围绕“能量传递、高边驱动、闭环稳压、安全启停”四条主线展开的 7 组元件。',
        mechanism: [
          '输入电容 CIN（高频脉冲源头）：上管导通时骤然吸取电流、关断时骤然归零，CIN 与内部上下管、PGND 构成变化最剧烈的“热环路”。CIN 必须死死紧贴 VIN 与 PGND 引脚，把高频脉冲关在芯片脚边，不让它窜回上游母线。',
          '电感 L 与输出电容 COUT（能量平滑与平均值提取）：上管导通时电感承受正向压差储能、电流线性上升；上管关断后电感电流不可突变迫使 SW 翻负，下管（或肖特基管）接替续流释放磁能、电流线性下降；COUT 吸收交流三角纹波电流，把平稳直流交给负载。',
          '自举电容 C_BST（跨接 BST 与 SW）：内部高边采用导通内阻更低的 NMOS，导通后源极 SW 被抬升到输入高压。下管导通把 SW 拉低时给 C_BST 充电；上管导通 SW 抬高时，C_BST 两端压差不变顺势把驱动电压浮升到高于输入母线，确保上管深度饱和。严禁误接到 GND！',
          '反馈分压 Rtop/Rbot（与可选前馈电容 Cff）：把输出端电容后的真实电压按比例送回 FB 脚与内部固定基准对比，动态微调占空比形成负反馈闭环。Cff 并联在 Rtop 上为高频瞬态变化提供超前相位，改善负载突变响应（需严格按手册推荐，不可乱加）。',
          '使能与欠压锁定（EN / UVLO）及 PG：用两颗分压电阻把 EN 接到输入母线，确保输入电源彻底站稳后才开启芯片；PG（Power Good）开漏引脚在输出达标后释放，用于联动唤醒下一级电源实现有序上电。',
        ],
        whyNotSimple:
          '这 7 组元件环环相扣：删掉 C_BST 上管无法饱和；FB 采样点错接在电感焊盘而非输出电容后端会把高频噪声引入闭环引发抖动；EN 悬空可能永远不开机。',
        inRealSchematic:
          '去「核心电路大全 → 联合子系统整图拆解 → SYS-01」可以直接看到这 7 组元件是如何与防反接、PG→EN 延时联锁和后级 LDO 串成一张真实 01_POWER 原理图的。',
        benchCheck:
          '若 Buck 输出电压明显偏离目标但芯片未发烫，先测 FB 脚：若 FB 等于手册基准而输出不对，说明 Rtop/Rbot 比例错；若 FB 远低于基准，说明输出过载短路或芯片未正常起振。',
      },
      {
        title: '电源树多级联锁与照着 Datasheet 抄图的闭环核对',
        body: '真实板卡很少只有一路电源，抄完单颗芯片后必须站在整板视角核对“电压依赖关系、基准核对、首板隔离断开点与接地回流”。',
        mechanism: [
          '核对基准电压而非盲背阻值：不同厂商 Buck 的内部基准各不相同，直接套用别的芯片分压电阻会让输出成倍偏移烧毁后级芯片。',
          '核对 PG → EN 级联方向：前级电源的 PG 脚属于开漏输出，必须加上拉电阻（且上拉到耐压安全的目标轨），必要时加 RC 延时避开前级过冲后再开启后级 EN。',
          '预留首板 0Ω 断开点与测试点：在每路稳压输出与主控/外设负载之间串一颗 0Ω 电阻并留测试点。首次上电先断开后级负载，确认所有电源轨电压精准、顺序单调无误后再合闸，彻底避免“一颗电源画错带走整板芯片”。',
        ],
        whyNotSimple:
          '省略 0Ω 断开点时一旦某路电源轨异常，根本分不清是电源芯片本身坏了、反馈阻值错了，还是后级某颗 IC 或电容短路拖垮了它。',
        inRealSchematic:
          '多级电源页通常遵循“从左到右电压逐级降低、从上到下按数字/模拟/隔离分支”，所有 PG→EN 细线横向串联形成阶梯状启动链。',
        benchCheck:
          '用多通道示波器同时监控所有主电源轨与复位信号，以第一级电源上升沿单次触发，确认各轨严格按预定先后顺序单调上升且无中途回勾。',
      },
    ],
    cadenceSteps: [
      {
        menuPath: 'OrCAD Capture → 单独建立一页 01_POWER 电源页',
        detail: '把所有外部电源输入、防反接、Buck、LDO 集中画在独立的电源页，输入从左到右流向输出，用醒目的电源网络名（VIN_24V → PWR_5V0 → PWR_3V3）标明每一级电压。',
      },
      {
        menuPath: '使用本平台「DC-DC 分压 (E96)」计算器配阻值',
        detail: '输入手册的 Vref、目标 Vout 和 Rbot（常用 10kΩ），直接拿到最精确的 E96 1% 标称 Rtop 值，并核对分压电流是否在 10~500µA 抗干扰区间。',
      },
      {
        menuPath: '标注关键 BOM 参数（耐压 / 饱和电流 / 1% 精度）',
        detail: '在原理图上把电感标注为 6.8uH_4A_屏蔽、输入电容标注为 10uF/50V/X7R、分压电阻标注为 45.3k_1%，防止采购买错低耐压或 5% 阻值。',
      },
      {
        menuPath: '为每路电源轨加指示灯或测试点 TP',
        detail: '在每个电源输出后接一个测试点（标注 TP_3V3、TP_5V0）和微电流电源 LED，首板调试一秒判断哪路电没出来。',
      },
    ],
    pitfalls: [
      '把不同 Buck 芯片的基准电压 Vref 混为一谈：有的芯片 Vref 是 0.6V，有的是 0.8V，直接套别人的分压电阻会让 3.3V 变成 4.4V 瞬间烧毁后级 3.3V 单片机！',
      'EN 引脚悬空不接：有些芯片内部不带 EN 上拉，悬空时默认关机，量半天输出是 0V。',
      '电感只看电感量（如 10µH）不看饱和电流 Isat：买了 0805 贴片信号电感用在 2A 电源里，一带载立刻磁饱和烧芯片。',
      '首板电源直接死连 MCU/FPGA 不留 0Ω 断开点：万一电源画错输出 5V，一上电就把几百块的主控芯片一起带走。',
    ],
    practiceTask:
      '打开本平台「硬件计算器 → DC-DC 分压 (E96)」，假设芯片 Vref = 0.6V、Rbot = 10kΩ，分别算出输出 3.3V、1.8V 和 1.0V 对应的 E96 上分压电阻；再试着算一下 12V→3.3V@0.5A 如果硬用 LDO 会有多少瓦发热。',
  },
  {
    id: 's0-4',
    stageId: 'stage-0',
    code: '0.4',
    title: 'MCU 最小系统四件套：供电去耦、上电复位、晶振起振与 SWD/BOOT',
    durationMin: 35,
    difficulty: '入门',
    summary:
      '面对上百个引脚的 STM32/GD32 别慌！不管芯片多大，想让它上电跑起来其实只需要画对四周的“最小系统四件套”，其余引脚都是按需接外设的普通 IO。',
    objectives: [
      '掌握 MCU 最小系统四件套的完整组成：供电与去耦、上电复位、时钟晶振、下载口与 BOOT 启动配置',
      '理解数字电源 VDD 与模拟电源 VDDA 为什么要经磁珠隔离滤波，以及 VCAP 内部稳压电容的作用',
      '会按晶振标称负载电容 CL 正确计算外部两颗匹配电容 C1/C2 的容值',
      '避免 BOOT0 悬空、SWD 缺供电/缺地、VDDA 漏接等导致“下载器永远连不上芯片”的新手惨案',
    ],
    diagramId: 'mcu-min-sys',
    concepts: [
      {
        title: '件套 ① 供电与去耦：一个 VDD 脚都别漏接！',
        body: 'STM32 这类 MCU 通常有 4~8 组 VDD/VSS 引脚以及模拟电源 VDDA/VSSA、备份电源 VBAT 和内核稳压脚 VCAP。新手常犯的错是以为芯片内部已经连好了只接一个 VDD，结果上电芯片直接不工作！铁律：全部 VDD 必须连到 3.3V 且每对 VDD/VSS 旁配一颗 0.1µF 去耦电容（总入口再配一颗 10µF）；VDDA 必须接电（哪怕你不用 ADC，很多芯片的复位/PLL 时钟也靠 VDDA 供电！），推荐经一颗 600Ω 磁珠从 3.3V 引入并配 1µF + 0.1µF；STM32F4 等芯片的 VCAP1/VCAP2 引脚必须按手册接 2.2µF 陶瓷电容到地（绝不能接 3.3V！）。',
      },
      {
        title: '件套 ② 上电复位（NRST）与 件套 ③ 无源晶振（OSC）',
        body: '上电复位一般采用 10kΩ 上拉到 3.3V + 0.1µF 电容到 GND，再并联一颗轻触复位按键到 GND（注意 STM32 内部虽有弱上拉，但外部保留 0.1µF 是稳定抗干扰标配，电容别大于 1µF 否则下载器拉不动）。时钟晶振方面，无源晶振（常见 8MHz/25MHz）需要两颗 C0G 材质的匹配电容 C1/C2 接地，容值按公式 C1 = C2 ≈ 2 × (CL - Cstray) 计算（假设晶振手册标称 CL=12pF，PCB 杂散电容 Cstray≈3~4pF，则 C1=C2≈16~18pF）。',
        code: `【晶振匹配电容速算示例】
目标晶振：8MHz 或 25MHz，手册标称负载电容 CL = 12pF
PCB 走线 + 引脚杂散电容 Cstray ≈ 3 ~ 5pF
计算：C1 = C2 = 2 × (12 - 4) = 16pF → 选用标准值 15pF 或 18pF（C0G/NP0）
注意：3225 四脚贴片晶振通常是 Pin1/Pin3 为信号脚、Pin2/Pin4 为外壳接地脚，
画图前必须核对所买晶振的 Datasheet！`,
      },
      {
        title: '件套 ④ SWD 下载调试口与 BOOT 启动引脚',
        body: '现代 ARM 单片机不需要庞大的 20 针 JTAG，只需要 4~5 根线的 SWD 接口就能高速下载和单步仿真：3.3V（供下载器参考电平）、SWDIO、SWCLK、GND（可选接 NRST 实现硬件复位连接）。同时千万别忘 BOOT0 引脚：正常从内部 Flash 启动代码时 BOOT0 必须为低电平，因此务必通过一颗 10kΩ 下拉电阻接到 GND（需要串口 ISP 烧录时再用跳线帽短接到 3.3V），绝不可让 BOOT0 悬空！',
      },
    ],
    cadenceSteps: [
      {
        menuPath: 'OrCAD Capture → 按功能分区摆放四件套',
        detail: '在 MCU 原理图页四周按“左上电源去耦、左下复位/BOOT、右上晶振、右下 SWD 下载口”分区摆放，整张图立刻清爽可读。',
      },
      {
        menuPath: '核对芯片 Datasheet 的 Getting Started 硬件指南',
        detail: 'ST/GD/NXP 官网都有专门的《Getting Started with Hardware Development》应用笔记（如 AN4488），里面直接给出了完整的最小系统参考原理图，照抄核对最稳。',
      },
      {
        menuPath: '在 SWD 排针旁加丝印脚序备注',
        detail: '原理图里把 SWD 排针 1~4 脚固定成统一顺序（如 3V3 / SWDIO / SWCLK / GND），后期在 Allegro 里把这四个字印在丝印层，调试再也不用翻图纸。',
      },
      {
        menuPath: '预留 1 颗心跳 LED + 1 路调试串口排针',
        detail: '哪怕你的板子不需要串口和灯，也强烈建议顺手在空闲 GPIO 上接一颗心跳 LED 和一路 UART TX/RX 测试排针，上电后看灯闪、打日志能省 80% 调试时间。',
      },
    ],
    pitfalls: [
      '把 STM32F4 的 VCAP 引脚当成了电源输入直接连到 3.3V：一上电直接把 1.2V 内核烧穿短路！VCAP 只能接 2.2µF 电容到 GND。',
      '忘了接 VDDA 或 VBAT 引脚：芯片内部电源监控电路检测不到模拟电压，直接卡死在复位状态，ST-Link 报 No Target Connected。',
      'BOOT0 悬空没接 10kΩ 下拉：手一碰板子偶尔能启动、偶尔进 Bootloader 不跑程序，极其折磨人。',
      '把 3225 四脚晶振引脚接错或用错了 0.1µF 电容代替 18pF：晶振不起振，外部高速时钟 HSE 初始化直接卡死。',
    ],
    practiceTask:
      '打开本平台「电路积木图鉴 → MCU 上电复位与无源晶振起振电路」，核对四件套所有关键阻容值，并算一算如果晶振标称 CL = 18pF，匹配电容 C1/C2 应该选多少 pF？',
  },
  {
    id: 's0-5',
    stageId: 'stage-0',
    code: '0.5',
    title: '常用板级通信接口电路：UART / I2C / SPI / USB / RS485 为什么长那样',
    durationMin: 35,
    difficulty: '入门',
    summary:
      '板子上芯片之间、板卡与电脑/工业现场之间全靠通信接口对话。本节用大白话讲透 5 大最常见接口的连线规则、必备外围元件和新人最常连反的坑。',
    objectives: [
      '掌握 UART（交叉直连）、I2C（开漏必须上拉）、SPI（四线一主多从）三大板内接口的原理图规范',
      '理解 USB 2.0（90Ω 差分 + 5.1kΩ CC）与 RS485（半双工差分 A/B + 120Ω 终端 + 偏置）为什么这样接',
      '能够一眼识别 3.3V 与 5V 不同电压域接口直接相连的倒灌烧毁风险及电平转换方法',
      '形成所有对外接口都加 ESD/浪涌防护和串联阻尼电阻的工程习惯',
    ],
    recommendedCalc: 'impedance',
    concepts: [
      {
        title: '板内三剑客：UART、I2C、SPI 怎么连才不翻车',
        body: '① UART（异步串口）：记住“发接必须交叉”——主控 TXD 接对端 RXD、主控 RXD 接对端 TXD，并且两头必须共 GND！② I2C（两线总线）：SCL 和 SDA 都是开漏输出，整条总线必须在某处接一对上拉电阻（100kHz 用 4.7kΩ，400kHz 用 2.2kΩ）到 3.3V，SCL 接 SCL、SDA 接 SDA 不要交叉！③ SPI（高速四线）：SCLK、MOSI（主出从入）、MISO（主入从出）全部同名直连，每个从机单独占一根低有效片选 CS_n（建议 CS_n 加 10kΩ 上拉到 3.3V，防止上电初始化前多个从机误响应抢总线）。',
        code: `【五大接口连线铁律速查】
- UART  : TX ↔ RX（交叉） + GND；不同电压域加电平转换或串 1kΩ 保护
- I2C   : SCL → SCL，SDA → SDA（直连）+ 整总线一对 4.7kΩ/2.2kΩ 上拉到 VCC
- SPI   : SCK→SCK, MOSI→MOSI, MISO→MISO（直连）+ 独立 CS_n（10kΩ 上拉）
- USB2.0: D+ → D+，D- → D-（90Ω 差分紧耦合）+ 超低电容 ESD + USB-C 独立双 5.1kΩ CC
- RS485 : A → A，B → B（120Ω 差分）+ 末端 120Ω 匹配电阻 + 三级防雷浪涌保护`,
      },
      {
        title: '板外双主力：USB 与工业 RS485 为什么比串口多那么多外围？',
        body: '板内几厘米走线噪声小，直接走单端 3.3V 电平即可；但一出板子拖几米甚至上千米电缆，电磁干扰和两地电位差会瞬间淹没单端信号。所以 USB 和 RS485 都采用“差分信号”（靠两根线的电压差传数据，外界干扰同时打在两根线上相减抵消）。RS485 还需要：在收发器 A/B 两端预留 120Ω 终端匹配电阻（消除长线反射，通常用跳线帽可选）、A 上拉 4.7kΩ / B 下拉 4.7kΩ 失效保护偏置电阻（保证总线空闲时不乱收乱码），以及 GDT+PTC+TVS 三级防雷防护！',
      },
      {
        title: '跨电压域连接与局部掉电倒灌的本质（为什么慎用自动方向转换）',
        body: '当不同电压域芯片直连、或一块板断电维修而另一块板依然带电时，几乎所有常规 CMOS 芯片引脚内部都自带指向自身 VDD 的 ESD 钳位二极管。外部高电平会顺着这颗二极管把电流灌入断电侧的电源轨（幽灵供电），把本应关机的 MCU 顶到半上电状态卡死，甚至烧毁 ESD 保护结构。',
        mechanism: [
          '开漏双向总线（如 I2C）：适合用单颗低阈值 NMOS（如 BSS138）或专用开漏转换器。因为总线高电平靠各自上拉电阻独立决定、低电平靠任意一侧拉地触发导通，天然免方向控制且不会冲突。',
          '推挽高速总线（SPI / UART / PWM / ATE 排线）：必须优先选用带显式 DIR 方向控制且支持 I_off（局部掉电高阻隔离）的双电源收发器（如 SN74LVC1T45 / 8T245）。显式 DIR 保证强推挽单向驱动不误判，I_off 保证任一侧电源归零时所有引脚自动高阻切断倒灌通路。',
          '为什么慎用自动方向芯片（TXB0108 / TXS0108）：它们靠极弱的内部维持电流与边沿加速器探测哪一侧发起跳变；一旦外部接了较强上拉电阻、长排线较大分布电容或容性负载，极易发生误判并在边沿处产生高频持续自激振荡！',
          '跨板防顶牛与共地隔离：对于外部可插拔测试 IO，常在缓冲器出口再串一颗小限流电阻防双推挽顶牛短路；若两台设备地电位存在较大压差，则必须升级为数字隔离器或隔离收发器彻底断开直连导线。',
        ],
        whyNotSimple:
          '用简单电阻分压降电平只适合慢速单向信号，且无法解决反向升压与局部掉电倒灌问题；在长排线场景盲用 TXB0108 是导致随机丢包和自激的高发元凶。',
        inRealSchematic:
          '在「核心电路大全 → 联合子系统整图拆解 → SYS-03」中，可以看到 74LVC1T45 如何与可编程防倒灌 LDO 和防顶牛串阻协同工作。',
        benchCheck:
          '做 I_off 黄金验证：拔掉一侧供电，让另一侧保持高电平，用万用表测断电侧电源轨与所有信号脚，必须严格接近零伏；若被顶起明显电压说明存在隐性倒灌路径。',
      },
    ],
    cadenceSteps: [
      {
        menuPath: 'OrCAD Capture → UART 网络命名避坑法',
        detail: '不要只写 TXD / RXD！强烈建议写成 MCU_TX_TO_USB_RX 或标明方向后缀（如 UART1_TX_OUT），每次连接前默念一遍“输出连输入”，能消灭 95% 的画反事故。',
      },
      {
        menuPath: 'I2C / SPI 总线属性与串阻预留',
        detail: '对超过 10MHz 的 SPI（如 QSPI Flash）在主控输出端串联 22Ω~33Ω 阻尼电阻；对 I2C 总线把一对上拉电阻画在主控旁，避免多个子模块重复上拉。',
      },
      {
        menuPath: 'RS485 终端电阻用 2Pin 跳线帽预留',
        detail: 'RS485 只有总线最头尾两台设备需要接 120Ω 终端电阻，中间节点不能接；在原理图上把 120Ω 串一个 2.54mm 跳线排针，现场装机插拔即生效。',
      },
      {
        menuPath: '核对电平与耐压表',
        detail: '检查相连两颗芯片的 VOH/VIH 和绝对最大输入电压（Absolute Maximum Ratings），发现电压域不一致立刻加电平转换芯片。',
      },
    ],
    pitfalls: [
      'UART 接错成 TX 连 TX、RX 连 RX：这是硬件新人几乎人人都踩过一次的经典坑，首版最好在 TX/RX 线上串两颗 0Ω 电阻，万一画反用烙铁交叉飞一下就能救活！',
      'I2C 忘记接外部上拉电阻，或用 100kΩ 超大阻值上拉：示波器上根本看不到方波，传感器死活无应答。',
      '把 USB D+/D- 接反或经过大电容普通 TVS：电脑弹出“无法识别的 USB 设备”。',
      'RS485 只画了 A/B 两根线却忘了留隔离地或共模参考地，且未做隔离：工业现场两台设备地电位差十几伏，一插线 RS485 芯片当场烧冒烟。',
    ],
    practiceTask:
      '检查本平台「电路积木图鉴」里的「I2C 开漏总线」、「USB-C 5.1kΩ CC」和「三级浪涌 ESD 防护」三块积木，思考一下：为什么在 Level 1 实战板里，我们要在 TX/RX 线上先过数字隔离器再引出排针？',
  },
  {
    id: 's0-6',
    stageId: 'stage-0',
    code: '0.6',
    title: '芯片 Datasheet 四页速读抄图法：不翻 80 页也能把原理图画对 90%',
    durationMin: 30,
    difficulty: '入门',
    summary:
      '看到上百页全英文芯片手册就头大？老工程师从来不从第 1 页读到第 100 页！掌握“四页速读法”，15 分钟就能从陌生芯片手册里提取出建库、画原理图和 Layout 所需的全部关键信息。',
    objectives: [
      '掌握阅读英文 Datasheet 的“四页直奔法”：第 1 页典型应用、引脚定义表、极限参数表、Layout 指南',
      '学会利用 Pin Description 表格逐脚核对“未用引脚怎么处理”（悬空 / 上拉 / 接地）',
      '能看懂芯片封装机械图（Package Outline）里的 Top View / Bottom View 与 EPAD 散热盘说明',
      '建立“官方评估板原理图（EVM / Demo Board）是最强抄图老师”的工程习惯',
    ],
    concepts: [
      {
        title: '老工程师读 Datasheet 只盯这 4 个核心章节',
        body: '拿到一颗完全没用过的芯片（比如 TPS54202、LAN8720A 或 LTM4657），直接用 PDF 目录跳到这 4 处：① 第 1 页 Features & Simplified Schematic（30 秒确认电压/电流/接口是否满足需求，看一眼最简外围长得复不复杂）；② Pin Configuration & Functions（建符号库和连线的圣经，逐脚看 I/O 类型、供电归属以及“不用时该接哪”）；③ Absolute Maximum Ratings & Recommended Operating Conditions（看清绝对不能超的电压底线，留出安全余量）；④ Application & Implementation + Layout Guidelines（里面直接给出了标准典型电路、阻容公式、推荐元件型号和 PCB 布局示范图！）。',
        code: `【Datasheet 15 分钟速读清单（按顺序跳着看）】
Step 1 → Page 1 "Typical Application"     : 先照抄典型电路骨架，确认需要哪些外围器件
Step 2 → "Pin Functions / Pin Description": 逐脚打钩检查（尤其 EN、PG、NC、EPAD 怎么接）
Step 3 → "Recommended Operating Conditions": 核对工作电压/温区/电流余量（不看极限当常用！）
Step 4 → "Layout Example" + "Package Info": 照着官方 Layout 示例摆电容电感，核对封装尺寸`,
      },
      {
        title: '最宝藏的捷径：去芯片官网搜“芯片型号 + EVM / Evaluation Board”',
        body: 'TI、ADI、ST、Microchip 等大厂几乎为每一颗主力芯片都发布了官方评估板（EVM / Evaluation Kit / Reference Design）用户手册，里面附带了经过实测验证的完整原理图、BOM 表（精确到电容电感料号！）甚至 4 层 PCB 布局截图。新人与其对着文字苦思冥想，不如直接搜官方 EVM 文档，对照着把你需要的模块完整抄进 OrCAD，再结合本平台学的原理弄明白每一颗阻容的作用，成功率直接拉满！',
      },
      {
        title: '逐脚审查（Pin-by-Pin Check）：新手防漏线的终极武器',
        body: '画完一颗芯片的外围电路后，拿一张清单对着 Datasheet 的 Pin Table 从第 1 脚划钩到最后一脚，重点盯死四类引脚：① NC（No Connect，内部悬空）与 DNC（Do Not Connect，内部测试脚绝不能乱接电或地！）；② EPAD / Thermal Pad（底部大散热焊盘——多数芯片接 GND，但极少数如 AMS1117 接 VOUT 或某些高压芯片接 SW/负压，必须以手册文字为准！）；③ 配置/使能脚（EN、MODE、ADDR、BOOT，必须明确上拉或下拉）；④ 电源与地脚（确认无遗漏、每个电源域去耦到位）。',
      },
      {
        title: '拆开懂、合起来蒙？真实百器件整板原理图「五步拆图法」',
        body: '老工程师看陌生复杂原理图从来不是从左上角第一颗电阻逐颗往下读，而是先做“战略切块与降噪”，把 200 颗器件的大图瞬间压缩成 5～8 个你早已滚瓜烂熟的单元积木。',
        mechanism: [
          '第一步（先找接插件、隔离带与大芯片定骨架）：扫一眼全图圈出对外端子、跨缝隔离器件（光耦/数字隔离器/变压器）、大电感（开关电源）和最大矩形 IC（MCU/FPGA）。先画出电源域与地域（PGND / GND / AGND / GND_ISO / PE）边界。',
          '第二步（暂时屏蔽去耦电容与上/下拉“背景噪点”）：整图里一半以上的器件是电源脚旁成排的 0.1µF 去耦电容、指示灯 LED 和 10kΩ 默认上下拉。第一遍读图时在脑中直接忽略它们，主骨架立刻清爽一倍！',
          '第三步（先顺电源树从粗到细、再顺主信号从输入到输出）：顺着接插件→防护→防反接→Buck→LDO 画出整板电源树；再顺着传感器/总线→滤波→放大/转换→主控→驱动追踪主信号链。',
          '第四步（专门抓取「跨模块胶水线」）：整图最容易让人卡壳的永远不是模块内部，而是模块交界处的几根细线——如 PG→EN 时序联锁、DAC 注入 FB 的偏置电阻、比较器拉低 SD# 的过流关断线、V_DUT 喂给电平转换器 VCCB 的跟踪供电线。认出它们，整张图立刻活起来！',
          '第五步（用“删掉/短路假设”反推隐藏功能）：遇到一颗看不懂的小电阻或二极管，在脑中假设把它删掉或让端口反接/短路/掉电，观察哪条回路会失控或倒灌——90% 的疑惑都会迎刃而解。',
        ],
        whyNotSimple:
          '如果像读小说一样逐颗器件从左读到右，大脑很快会被几十颗去耦电容和交叉连线撑爆；先切地域与模块、后追联锁细线，是唯一可扩展到多层整板的识图方法。',
        inRealSchematic:
          '立刻切到左侧「进阶整图与设计」板块（或点下方按钮直达），打开「盲看练眼力（隐藏分区框）」用这五步法亲手拆解 12 套真实工程整图！',
      },
    ],
    cadenceSteps: [
      {
        menuPath: '第一步：在立创商城 / 芯片官网下载 PDF 手册与官方参考图',
        detail: '先下载芯片 Datasheet PDF，顺手搜索“型号 + EVM schematic”或立创开源平台成熟工程作为对照参考（注意只参考大厂官方设计，个人开源板也要用手册逐脚核验）。',
      },
      {
        menuPath: '第二步：先画“功能块框图”，再一块块在 OrCAD 拼积木',
        detail: '千万别一上来就画整板连线！先把你的板子拆成“电源入口 → 稳压 → 主控最小系统 → 接口/驱动”4 个块，每画完一块对照 Datasheet 逐脚打钩，整板自然就画顺了。',
      },
      {
        menuPath: '第三步：用 OrCAD 的 Place Text 在芯片旁记下关键公式',
        detail: '把该芯片的 Vref、输出电压计算公式、I2C 地址配置表直接用注释文字贴在原理图空白处，半年后回头 Debug 自己会感谢自己！',
      },
      {
        menuPath: '第四步：从本平台 Level 0 热身板开始练第一遍闭环',
        detail: '学完阶段 0 后，立刻去「实战工坊 → Level 0 热身板 → 原理图逐块拆解」照着 4 个小块画出你的第一张完整原理图。',
      },
    ],
    pitfalls: [
      '把 Absolute Maximum Ratings（绝对最大额定值，例如耐压 6.0V）当成正常工作电压来设计：极限值是“超过就烧坏”的红线，正常设计必须以 Recommended Operating Conditions（例如 5.5V 以内）并再留 20% 余量为准！',
      '看封装引脚图时把 Bottom View（仰视图）当成 Top View（俯视图）画封装：整颗芯片焊上去引脚全部镜像反掉，整批 PCB 直接报废。',
      '看到芯片底部大散热焊盘（EPAD）习惯性直接连 GND 不看手册说明：遇到某些 LDO 或运放/高压芯片 EPAD 接 VOUT/VEE 会直接上电炸板。',
      '盲信网上的二手简化原理图（别人为了省成本删掉了 ESD、保险丝、去耦电容），自己照抄导致板子极不稳定。',
    ],
    practiceTask:
      '任选一颗 Level 0 或 Level 1 里用到的芯片（如 AMS1117-3.3 或 TPS54202），用“四页速读法”找出它的：① 典型应用电路；② 每个引脚的功能与 Tab 归属；③ 推荐工作电压范围；④ 官方 Layout 建议。',
    relatedCompositeId: 'comp-power-tree-24v',
  },

  // =========================================================================
  // STAGE 1: Cadence 环境与 OrCAD Capture 规范建库
  // =========================================================================
  {
    id: 's1-1',
    stageId: 'stage-1',
    code: '1.1',
    title: 'Cadence 17.4/22.1/23.1 工具链文件体系与工程目录规范',
    durationMin: 30,
    difficulty: '入门',
    summary:
      '彻底厘清 OrCAD Capture CIS、Padstack Editor 与 Allegro PCB Editor 之间的文件流转关系，建立可版本管理、团队协同零冲突的企业级硬件工程目录。',
    objectives: [
      '准确说出 .opj/.dsn/.olb/.dra/.psm/.pad/.brd 七类核心文件的职责、生成方与消费方',
      '能够独立搭建符合 Git/SVN 版本管理与投板归档要求的标准化硬件工程目录树',
      '理解 17.4、22.1、23.1 三大版本在数据库格式、UI 菜单及向下兼容上的关键差异',
      '区分设计源文件与派生中间文件，避免误删源库导致后续无法改板',
    ],
    diagramId: 'cadence-flow',
    concepts: [
      {
        title: '七大核心文件与数据单向流转链路',
        body: 'Cadence SPB 套件不像 Altium 那样把原理图和 PCB 绑在单一壳子里，而是由多个独立进程通过明确的文件契约协同工作。前端由 OrCAD Capture 管理原理图工程（.opj）与原理图数据库（.dsn），器件符号存放在原理图库（.olb）中；后端由 Padstack Editor 制作焊盘栈（.pad），由 Allegro Package Symbol Editor 绘制可编辑封装源码（.dra）并编译生成二进制封装文件（.psm）与闪焊盘/机械符号（.fsm/.bsm）。当 Capture 执行 Create Netlist 输出第一方网表（pstxnet.dat / pstxprt.dat / pstchip.dat）后，Allegro PCB Editor 读取网表并按 psmpath/padpath 拉取 .psm 与 .pad，最终组装成 PCB 工程文件（.brd）。记住铁律：.dra 是源码、.psm 是编译产物，丢了 .dra 就再也改不动封装；.dsn 是原理图本体，.opj 只是工程外壳配置。',
        code: `【前端 OrCAD Capture】
  *.olb (符号库) ──▶ *.dsn (原理图核心数据库) ◀── *.opj (工程配置文件)
                         │
                         ▼ Create Netlist (allegro/)
        pstxnet.dat + pstxprt.dat + pstchip.dat (第一方网表三件套)
                         │
【后端 Allegro PCB】     ▼ Import Logic / Update Layout
  *.pad (焊盘) + *.dra ─编译─▶ *.psm (封装) ──▶ *.brd (PCB 设计文件)
                         │
                         ▼ Artwork / NC Drill / Placement
        Gerber (*.art) + Drill (*.drl) + IPC-356 + 坐标 BOM (投板交付)`,
      },
      {
        title: '企业级工程目录规范与路径铁律',
        body: '硬件研发中最常见的低级灾难，就是把所有文件平铺在桌面或带有中文/空格的文件夹里（如“C:\\Users\\张三\\桌面\\新板子 v2 终版”）。Cadence 底层沿袭 Unix 基因，路径中一旦出现中文字符、全角括号或空格，导网表、出光绘、调用 PSpice 仿真器时极易触发诡异报错（如 ERROR(ORCAP-32042) 或 Allegro 脚本截断）。推荐采用纯英文、下划线分隔、分层清晰的目录结构，并在 Git/SVN 中忽略自动生成的 .bak、.log、.jrl 及临时锁定文件（.lck）。',
        code: `PRJ_SI_V300_REV1P0/
├── 01_doc/               # 需求规格书、框图、电源树、芯片 Datasheet
├── 02_sch/               # OrCAD 原理图 (*.opj, *.dsn)
│   ├── allegro/          # 第一方网表输出目录 (pst*.dat, netrev.lst)
│   └── output/           # PDF 原理图、BOM Excel、DRC 报告
├── 03_lib/
│   ├── sch_lib/          # 项目专用原理图库 (*.olb)
│   ├── padstack/         # 焊盘库 (*.pad)
│   └── footprint/        # 封装库 (*.dra, *.psm, *.bsm, *.fsm, *.txt)
├── 04_pcb/               # Allegro PCB (*.brd), env, art_param.txt
│   └── artwork/          # 光绘 Gerber、钻孔、钢网、IPC 网表
├── 05_sim/               # PSpice 仿真工程与 SI 拓扑提取
└── 06_release/           # 按日期冻结的投板压缩包与 PCBA 交付物`,
      },
      {
        title: '17.4 / 22.1 / 23.1 版本演进与协同兼容策略',
        body: '目前工业界主力版本集中在 SPB 17.4（经典稳定）、22.1（引入暗色主题与新版 UI 刷新）和 23.1（增强 3D Canvas、AI 辅助与统一设计同步）。需要特别警惕数据库单向升级问题：用 22.1/23.1 保存过的 .brd 文件无法直接在 17.4 中打开，必须执行 File → Export → Downrev design 降版本保存（且会丢失新版本特性如新版 Backdrill/3D 约束）。同样，Capture 17.4-S017 之后的 .dsn 若启用了新属性或新版网表（PCB → Update Layout），在旧版打开时需确认版本补丁号（Hotfix）。团队协同务必统一大版本号与最低 Hotfix 级别。',
      },
    ],
    cadenceSteps: [
      {
        menuPath: 'Windows 环境变量 → CDSROOT / HOME / ALLEGRO_SITE',
        detail:
          '安装完成后检查系统环境变量：确认 HOME 指向纯英文路径（例如 D:\\Cadence_Home），Allegro 的个性化配置目录 pcbenv 会自动生成在 %HOME%\\pcbenv 下，避免落入带中文用户名的 C:\\Users 目录。',
      },
      {
        menuPath: 'OrCAD Capture: File → New → Project (17.4/22.1/23.1 通用)',
        detail:
          '在 02_sch 目录下新建工程，类型选择 Enable PSpice Simulation（若仅画板可选 Schematic / PC Board Wizard；22.1/23.1 默认直接新建统一工程并勾选是否启用 PSpice），工程名不含空格与中文。',
      },
      {
        menuPath: 'OrCAD Capture: Options → Preferences → Miscellaneous',
        detail:
          '勾选 Auto Recovery（如每 15 分钟自动保存），在 Grid Display 中将原理图栅格保持默认的 0.1 inch（Pin-to-Pin 步进），严禁随意改为毫米或关闭 Snap to Grid，否则后续引脚连线全部虚接。',
      },
      {
        menuPath: 'Allegro PCB Editor: Setup → User Preferences → Paths → Library',
        detail:
          '预先查看 padpath、psmpath、devpath 与 steppath 的默认搜索顺序，理解项目局部库与公司公共库如何通过路径优先级隔离。',
      },
      {
        menuPath: 'Allegro PCB Editor: File → Export → Downrev design (跨版本协作)',
        detail:
          '当外协 Layout 工程师或客户使用 17.4 而你使用 22.1/23.1 时，通过此菜单将 .brd 降级输出为 17.4 格式，并在降级后重新用目标版本打开检查 DRC 状态。',
      },
    ],
    pitfalls: [
      '把 .opj 发给同事却漏发 .dsn：.opj 只是一个几 KB 的文本索引，真正包含电路图的是 .dsn，单发 .opj 对方打开是一片空白。',
      '直接拷贝别人的 .brd 却不带封装库：.brd 内部虽然缓存了已放置封装的图形数据，但一旦执行 Refresh Symbol 或重新导网表，若缺少 .psm/.pad 就会直接报错丢失器件。',
      '在路径或工程名中使用空格、中文、括号或过长嵌套路径：Windows MAX_PATH (260 字符) 与 Cadence 脚本解析器会共同发难，导致 Export Gerber 或 Create Netlist 莫名失败。',
      '误把 .dra 删掉只留 .psm：虽然能导网表布板，但后期发现焊盘偏了或丝印压焊盘时无法编辑修改，只能靠 File → Export → Libraries 从 .brd 反导抢救。',
    ],
    practiceTask:
      '在本地 D:\\Work\\PRJ_DEMO_REV1P0 下按企业规范创建 01_doc 至 06_release 六个目录，使用 OrCAD Capture 新建 demo_board.opj，确认生成 .dsn 后关闭软件，再检查 %HOME%\\pcbenv 目录是否存在并记录你的 Cadence 精确版本号（Help → About）。',
  },
  {
    id: 's1-2',
    stageId: 'stage-1',
    code: '1.2',
    title: 'OrCAD 符号建库实战：Heterogeneous 多 Part 拆分与 BOM 属性规范',
    durationMin: 40,
    difficulty: '入门',
    summary:
      '学会规范绘制标准器件与大型 BGA/FPGA 符号，掌握 Homogeneous 与 Heterogeneous 多 Part 拆分法则，并用标准化 BOM 属性打通采购与贴片环节。',
    objectives: [
      '理解 Homogeneous（同构，如四运放 LM324）与 Heterogeneous（异构，如 FPGA/MCU）多 Part 符号的应用边界',
      '能够以 Xilinx Artix-7 XC7A35T-FGG484 为例，按 Bank / Power / GND / Configuration 合理拆分 Part 并批量导入引脚',
      '严格配置引脚 Electrical Type（Input/Output/Bidirectional/Power/Passive）以避免原理图 DRC 误报或漏报',
      '建立包含 Value、PCB Footprint、MPN、Manufacturer、Description 的规范 BOM 属性模板',
    ],
    concepts: [
      {
        title: 'Homogeneous vs Heterogeneous：大芯片拆 Part 的黄金法则',
        body: '当芯片引脚数超过 64 Pin（尤其是 484-ball FPGA、MPU 或多排高速连接器）时，绝不能画成一个顶天立地的巨型方块。在 OrCAD 中，Parts per Pkg > 1 时提供两种模式：Homogeneous（所有子模块图形和引脚定义完全一致，适合双运放、四路缓冲器 74LVC244 或多通道光耦）；Heterogeneous（每个子模块形状、引脚数、功能各异，共享同一个位号如 U1A/U1B/U1C...）。以工业板卡常用的 Xilinx Artix-7 XC7A35T-FGG484 为例，484 个焊球通常拆为 6~8 个 Part：按 IO Bank（Bank 14/15/16/34/35）、配置与时钟（Bank 0 / JTAG / CCLK / DONE / INIT_B / PROGRAM_B）、XADC 模拟核、以及独立的 VCCINT/VCCAUX/VCCBRAM/VCCO 电源 Part 和 GND Part。这样电源去耦电容可直接画在电源页，各接口外设紧贴对应 Bank，原理图可读性倍增。',
        code: `【XC7A35T-FGG484 推荐拆 Part 规划（共 7 Part）】
U1A : Bank 0 (Config/JTAG/CFGBVS) + Bank 14 (SPI Flash / 启动配置 IO)
U1B : Bank 15 (3.3V 通用外设 / 拨码开关 / LED / 联锁监测)
U1C : Bank 16 (高速差分 LVDS / 时钟输入 MRCC/SRCC)
U1D : Bank 34 (DDR3 / 扩展背板高速总线)
U1E : Bank 35 (低速通信 UART / SPI / I2C / 光耦控制)
U1F : POWER (VCCINT 1.0V, VCCBRAM 1.0V, VCCAUX 1.8V, VCCO_0/14/15/16/34/35)
U1G : GND   (所有 GND 焊球按列分组排列，便于直接接数字地平面)`,
      },
      {
        title: '引脚属性（Pin Type）与隐藏电源脚避坑指南',
        body: 'OrCAD 的电气规则检查（DRC）完全依赖你在建库时给每个 Pin 指定的 Type。常见类型有 Passive（阻容感、连接器、跳线）、Input、Output、Bidirectional、3-State、Open Collector、Power。初学者常犯的错是把所有引脚都设成 Passive 逃避报错，结果两个输出脚短接（Output-to-Output）或输入脚悬空在画图阶段根本查不出来！另一个经典大坑是 Power Pin 的可见性：切忌使用“Invisible Power Pin（隐藏电源脚）”！在现代多电源域板卡（3.3V_SYS、3.3V_ISO、1.8V_FPGA、1.0V_CORE）中，隐藏电源脚会自动按引脚名强行连到同名全局网络，极易把模拟供电和数字供电悄悄短在一起。务必把所有 Power/GND 引脚设为 Visible（可见）并显式连线。',
      },
      {
        title: '生产级 BOM 属性字段与 Capture 批量建库技巧',
        body: '一个合格的企业符号库不仅要能导网表，更要能一键吐出采购和 SMT 工厂直接能用的 BOM。必须在符号属性中固化 PCB Footprint（与 Allegro .psm 名称完全一致，区分大小写）、Value、MPN（原厂料号）、Manufacturer（品牌）、Part_Number（公司内部物料编码）及 DNP/NC 贴片状态字段。对于 484 Pin 级别的 FPGA，千万别手敲引脚：先从 AMD/Xilinx 官网下载 FGG484 Package Pinout CSV，在 Excel 中整理出 Pin Number、Pin Name、Type、Section（Part 编号）四列，利用 OrCAD 的 New Part From Spreadsheet 或 Part Developer 一键生成多 Part 符号，效率提升 10 倍且零笔误。',
        code: `# OrCAD 符号必备 User Properties 标准字段示例
PCB Footprint : BGA484C100P22X22_2300X2300X260
Value         : XC7A35T-2FGG484I
MPN           : XC7A35T-2FGG484I
Manufacturer  : AMD Xilinx
Description   : IC FPGA 250 I/O 484FBGA Industrial
ERP_Code      : 1020-00484-01
BOM_Ignore    : NO    # 贴片空贴件填 DNP，测试点/定位孔填 YES`,
      },
    ],
    cadenceSteps: [
      {
        menuPath: 'OrCAD Capture: File → New → Library',
        detail:
          '新建项目专属符号库（如 03_lib/sch_lib/si_v300.olb），右键 .olb 文件选择 New Part 或 New Part From Spreadsheet 启动符号向导。',
      },
      {
        menuPath: 'New Part Properties 对话框 → Parts per Pkg & Part Packaging',
        detail:
          '设置 Name（如 XC7A35T_FGG484）、Part Reference Prefix（U）、PCB Footprint；多 Part 器件勾选 Heterogeneous，输入子 Part 数量（如 7）并选择 Alphabetic（U1A/U1B...）。',
      },
      {
        menuPath: 'Symbol Editor: View → Package / Ctrl+N / Ctrl+B',
        detail:
          '在多 Part 编辑界面中，用 View → Package 俯瞰全部子块，用 Ctrl+N / Ctrl+B 在 Part A~G 之间切换；通过 Place → Pin Array 批量摆放连续总线引脚，或从 Excel 直接粘贴到 Edit → Pins 表格。',
      },
      {
        menuPath: 'Symbol Editor: Options → Part Properties',
        detail:
          '点击 New 添加自定义 BOM 字段（MPN、Manufacturer、Description），设置显示模式为 Do Not Display（避免原理图密密麻麻全是字，但导出 BOM 时字段完整保留）。',
      },
      {
        menuPath: '原理图页维护: Design Cache → 右键器件 → Update Cache / Replace Cache',
        detail:
          '修改完 .olb 库后，原理图不会自动刷新！必须展开工程树下的 Design Cache，选中对应符号执行 Update Cache（改引脚/外形）或 Replace Cache（替换库来源）。',
      },
    ],
    pitfalls: [
      'Heterogeneous 多 Part 器件出现重号引脚却浑然不知：如果 A1 球不小心同时画在 Part A 和 Part F，导网表时会直接报 Duplicate Pin Number 错误；务必在 View → Package 中打开 Edit → Pins 排序核对总引脚数与封装焊球数一致。',
      'Pin Grid 偏离 0.1 inch：画封装外框时关闭了网格对齐，导致引脚端点没落在 0.1 inch 格点上，后续在原理图里无论怎么连线都会出现绿色虚接点或导网表丢连接。',
      '在多 Part 符号中漏填某个 Part 的 PCB Footprint，或把电源脚画成 Hidden（隐藏）：前者会导致打包失败，后者会导致不同电压域隐性短路。',
      'Value 字段里写入非法字符（如双引号、逗号或空格过长）：在生成第一方网表 pstchip.dat 时，特殊字符可能截断器件属性解析，建议仅使用字母、数字、下划线、连字符和点号。',
    ],
    practiceTask:
      '新建自定义库 practice.olb，用 Heterogeneous 模式创建一个 3-Part 虚拟微控制器符号（Part A：数字 IO 与 SPI；Part B：ADC 模拟接口；Part C：VDD/VDDA/GND 电源地），为所有引脚正确设置 Electrical Type（全部可见），添加 MPN 与 PCB Footprint 属性，并放到原理图页中验证 U1A/U1B/U1C 位号联动。',
  },
  {
    id: 's1-3',
    stageId: 'stage-1',
    code: '1.3',
    title: '层级原理图、Bus 总线、Off-Page Connector 与信号命名规范',
    durationMin: 35,
    difficulty: '入门',
    summary:
      '掌握平坦式（Flat）与层次式（Hierarchical）原理图的架构选型，规范使用总线、分页连接符与低有效后缀，让复杂多板/多通道原理图如代码般清晰可维护。',
    objectives: [
      '准确区分 Flat（平坦式多页）与 Hierarchical（层次式）原理图的网络作用域与适用场景',
      '熟练使用 Place Bus、Bus Entry 和 Net Alias 完成地址/数据/差分总线的高效互连',
      '彻底弄清 Net Alias、Off-Page Connector、Hierarchical Port 与 Global Power 四者的作用域边界',
      '制定并执行统一的信号命名规范（电源域、低有效后缀 #/_B/_N、差分对 _P/_N、通道索引）',
    ],
    concepts: [
      {
        title: 'Flat（平坦式）vs Hierarchical（层次式）架构与四大连接符作用域',
        body: '中小型单板（10 页以内，如电源+MCU+常规外设）最推荐使用 Flat 平坦式结构：一个 Root Schematic Folder 下平铺多个 Page（01_Block_Diagram、02_Power_Tree、03_MCU、04_Interface...），页间通信全靠 Off-Page Connector。当板卡包含大量完全相同的复用通道（例如 8 路隔离采集通道、4 颗同型 FPGA 模块、或像 SI-V300 那样多路重复功放/监测单元）时，Hierarchical 层次式原理图威力巨大：只需画一次子页模板，在顶层图放多个 Hierarchical Block 复用，配合 Allegro 的 Room 模块复用可把 Layout 工时砍半！理解网络作用域是防短路的生命线：\n1) Net Alias（快捷键 N）：仅在当前 Page 内有效，跨页同名不相连！\n2) Off-Page Connector：在同一 Schematic Folder 内的所有 Flat Page 间互连。\n3) Hierarchical Port：用于子图（Sub-schematic）与上层 Block Pin 之间的接口穿透。\n4) Power Symbol（如 GND、+3V3_SYS）：默认全局（Global）连通，跨所有层级与页面！因此模拟地 AGND、隔离地 GND_ISO 必须使用不同名字的 Power Symbol。',
        code: `【四大网络符号作用域速查】
Net Alias (N)          ──▶ 仅当前 Page 内部连通
Off-Page Connector     ──▶ 同 Schematic Folder 下的多页连通 (Flat 设计主力)
Hierarchical Port      ──▶ 子原理图 ↔ 顶层 Hierarchical Block 引脚连通
Power Symbol (VCC/GND) ──▶ 全局连通 (跨 Folder/跨层级! 不同地域必须改名!)`,
      },
      {
        title: 'Bus 总线与差分对的规范画法',
        body: '总线（Bus）在 OrCAD 中只是一条视觉汇聚线，本身不具备电气连接属性，真正的连接取决于支线上的 Net Alias 与总线名称的严格匹配！总线命名必须采用“前缀[高位..低位]”格式（方括号内用两个英文句点 ..，注意不能用冒号或短横线），例如 FPGA_D[15..0] 或 SPI_BUS[3..0]；支线上通过 Bus Entry（斜线）引出后，再标注对应位名的 Net Alias（如 FPGA_D0、FPGA_D15）。如果是异构信号合并总线，可以直接用逗号枚举，例如 I2C0_SCL,I2C0_SDA。此外，严禁把两个不同页面的总线只画粗线却不加 Off-Page Connector，否则跨页完全断开。',
        code: `【正确总线命名示例】
同族索引总线 : DDR3_DQ[15..0]      --> 支线别名: DDR3_DQ0 ~ DDR3_DQ15
异构打包总线 : SPI1[CS_N,SCK,MOSI,MISO] --> 或直接分列: SPI1_CS_N,SPI1_SCK
低有效信号   : RST_N / RESET# / FPGA_DONE_B / PROG_B
差分对命名   : ETH0_TX_P / ETH0_TX_N   (严禁混用 +/- 与 _P/_N!)
电源网络命名 : +3V3_SYS, +1V0_FPGA_CORE, +24V_IN, +5V0_ISO, GND_ISO`,
      },
      {
        title: '工业级信号命名规范：让人一眼读懂方向、电压域与有效电平',
        body: '好的网络名就是最好的注释。资深硬件工程师看一份原理图，光扫一眼 Net Name 就能判断逻辑极性与跨时钟/跨电源域风险：第一，低电平有效（Active-Low）必须统一后缀，工程上推荐 _N 或 #（如 FLASH_CS_N、SYS_RST_N，切忌同一张图里一会儿 _B 一会儿 _L 一会儿 nRST）；注意 OrCAD 支持用反斜杠包裹字母显示上划线（如 R\\S\\T\\），但在导出网表和 Allegro 检索时反斜杠极难输入，强烈建议放弃上划线而用 _N！第二，电源网络不要只写 VCC、VDD，必须带标称电压与域后缀（如 +3V3_IO、+3V3_A、+12V_FAN），3V3 写法用 V 代替小数点，避免某些 EDA 工具把小数点当作分隔符。第三，信号流向与所属模块前置，如 MCU_TO_FPGA_SPI_MOSI 或 PCNTV_INTERLOCK_N。',
      },
    ],
    cadenceSteps: [
      {
        menuPath: 'OrCAD Capture: Place → Bus (快捷键 B) & Place → Bus Entry (快捷键 E)',
        detail:
          '先用 Place Bus 画出粗蓝总线并贴上 Net Alias（如 DATA[7..0]），再用 Bus Entry 引出斜线，按 F4 键可等距重复复制支线；随后用 Place Net Alias 给首条支线命名 DATA0，再按 F4 自动递增生成 DATA1~DATA7。',
      },
      {
        menuPath: 'OrCAD Capture: Place → Off-Page Connector (Flat 多页跨页)',
        detail:
          '选用 CAPSYM.OLB 中的 OFFPAGELEFT-L / OFFPAGELEFT-R 区分输入输出方向，确保源页与目的页的名称完全一致（大小写敏感度取决于网表设置，建议全大写）。',
      },
      {
        menuPath: 'OrCAD Capture: Place → Hierarchical Block & Place → Hierarchical Pin',
        detail:
          '在顶层页画一个矩形块，Implementation Type 选 Schematic View，Implementation Name 填子图 Folder 名称；右键该 Block 选择 Descend Hierarchy 即可自动创建/进入子图，并在子图中放置同名 Hierarchical Port。',
      },
      {
        menuPath: 'OrCAD Capture: Tools → Create Inter-Sheet References (22.1/23.1: Tools → Cross Reference)',
        detail:
          '为所有 Off-Page Connector 自动标注“页码跳转坐标”（如 [3, 5]），打印成 PDF 后审图和实验室拿图纸修板时，一眼就能翻到信号的去向页。',
      },
    ],
    pitfalls: [
      '误以为跨页放两个同名的 Net Alias 就能连上：默认 Flat 模式下 Net Alias 仅在当前页生效，结果导完网表发现整条控制总线全断成单端网络（Single Node Net）！',
      '用反斜杠画低有效上划线（如 C\\S\\）：虽然图纸好看，但导到 Allegro 后网络名充满转义符，在 Constraint Manager 写规则或搜网络时痛苦不堪。',
      '在层次式设计里复制了同一个 Block，却把子图里的器件位号改乱（Occurrence vs Instance 冲突）：层次复用务必保持 Mode 为 Occurrences，不要手动强改单一页的 Instance 位号。',
      '把模拟地 AGND 和数字地 DGND 都画成了名为 GND 的 Power Symbol，仅靠文字备注区分：由于 Power Symbol 全局同名短接，两块地在网表里已经焊死了。',
    ],
    practiceTask:
      '在一个两页 Flat 工程中，Page 1 放置一颗 MCU 并通过总线 SPI1_BUS（或 4 根带规范命名的信号 SPI1_SCK、SPI1_MOSI、SPI1_MISO、SPI1_CS_N）接出 Off-Page Connector，Page 2 放置一颗 SPI Flash 接收这些信号并接出 +3V3_SYS 与 GND；最后运行 Inter-Sheet References，检查页码互指标注是否正确生成。',
  },
  {
    id: 's1-4',
    stageId: 'stage-1',
    code: '1.4',
    title: '原理图 DRC 电气检查、Annotate 编号、BOM 导出与第一方网表同步',
    durationMin: 40,
    difficulty: '入门',
    summary:
      '打通原理图到 PCB 的“最后一公里”：彻底清零 DRC 隐患、执行有序位号重排（Annotate）、生成可采购 BOM，并零报错完成第一方网表导入 Allegro。',
    objectives: [
      '能正确配置 Design Rules Check (DRC) 规则矩阵，精准甄别单端网络、重复位号、未连接引脚与电源冲突',
      '掌握增量编号（Incremental）与全量重排（Unconditional）的适用时机，避免改板阶段洗乱已有 PCB 位号',
      '熟练配置 Bill of Materials 字段格式并导出带合并位号的标准化 Excel/CSV BOM',
      '掌握 OrCAD 17.4 Create Netlist 与 22.1/23.1 Update Layout（Live Sync）同步网表流程并读懂 netrev.lst 日志',
    ],
    concepts: [
      {
        title: 'Annotate 位号重排铁律：首版全排 vs 改板增量',
        body: '原理图画完后，器件位号往往带有问号（R?、C?、U?）或按画图顺序杂乱无章。首版投板前，建议按页分区编号（例如 Page 1 器件为 100 段 R101/C101，Page 2 为 200 段 R201/C201，或直接按从左到右、从上到下顺序编号），这样后期拿万用表修板时，看位号就知道在原理图哪一页！但切记一条铁律：一旦板子已经进入 Layout 阶段甚至已经打样过一版，严禁执行 Unconditional Reference Update（全量重排）！全量重排会把原板上的 R12 变成 R87，导致重新导网表时 Allegro 把已布好线的器件全部拆毁重摆。改板阶段只允许选 Incremental Reference Update（增量编号），只给新增的 ? 器件分配新号。',
      },
      {
        title: '原理图 DRC 必查项与“零警告”思维',
        body: '很多新手只求导网表不报错，直接跳过原理图 DRC，把致命 Bug 带到 PCB 生产线上。执行 DRC 时必须重点勾选：Check single node nets（抓出写错名字的 Off-Page Connector 或漏连的线——这是原理图拼写错误最强的探测器！）、Check unconnected pins（抓出忘了接 No-Connect 叉号或漏接线的引脚）、Check duplicate reference（防重复位号）、Check duplicate pin numbers、Check PCB Footprint validity（检查是否漏填封装名）。对于真正悬空的芯片脚，必须手动放上 Place → No Connect (X 符号)，让 DRC 清零；绝不能因为嫌红叉碍眼而关掉检查规则。',
      },
      {
        title: '第一方网表（Create Netlist）三剑客与 netrev.lst 排错法',
        body: 'OrCAD 给 Allegro 生成的第一方网表存放在 allegro/ 目录下，核心由三个 ASCII 文本文件组成：pstchip.dat（器件逻辑引脚与封装映射）、pstxprt.dat（所有器件实例的位号、Value 与 BOM 属性）、pstxnet.dat（所有网络的节点连接表）。在 17.4 中常用 Tools → Create Netlist；在 22.1/23.1 中 Cadence 主推 PCB → Update Layout（底层仍是同套网表引擎，但免去繁琐弹窗并支持 Design Sync 双向差异预览）。每次导网表无论成败，都要打开 netrev.lst 文件，直接 Ctrl+F 搜索 ERROR 和 WARNING，它是定位封装缺失、引脚不匹配、非法字符的第一现场证据。',
        code: `# netrev.lst 典型日志结构解析
------ Oversights/Warnings/Errors ------
#1   ERROR(SPMHNI-196): Symbol 'SOIC8_127P600X175-8N' for device 'OPAMP_SOIC8'
     not found in PSMPATH or must be "dbdoctor"ed.
     --> 定位: 库路径缺 .psm 文件，或封装名拼写错误

#2   WARNING(SPMHNI-192): Device/Symbol check warning detected.
     WARNING(SPMHNI-194): Symbol 'CAP0603' for device 'CAP_0603_100NF'
     not found in PSMPATH...
     --> 定位: 0603 电容封装未编译出 .psm，仅存在 .dra 源码

------ Summary Statistics ------
#2   run stopped because errors were detected   <-- 必须看到 0 errors 才能继续布局!`,
      },
    ],
    cadenceSteps: [
      {
        menuPath: 'OrCAD Capture: 选中 .dsn → Tools → Annotate',
        detail:
          '首版选 Reset part references to "?" 后再选 Incremental（或直接 Unconditional）；改板务必仅选 Incremental reference update。可在 Extended Preferences 中勾选按页分段（如每页起始步长 100）。',
      },
      {
        menuPath: 'OrCAD Capture: 选中 .dsn → Tools → Design Rules Check (DRC)',
        detail:
          '勾选 Electrical Rules 与 Physical Rules（17.4/22.1/23.1 界面含 Online DRC 与 Batch DRC），重点开启 Check single node nets、Check off-page connector connections 与 Check missing/illegal PCB Footprint，逐条清零后进入下一步。',
      },
      {
        menuPath: 'OrCAD Capture: 选中 .dsn → Tools → Bill of Materials',
        detail:
          'Header 填入 Item\\tQuantity\\tReference\\tValue\\tPCB Footprint\\tMPN\\tManufacturer\\tDescription，Combined property string 填入 {Item}\\t{Quantity}\\t{Reference}\\t{Value}\\t{PCB Footprint}\\t{MPN}\\t{Manufacturer}\\t{Description}，勾选 Open in Excel 并导出为 .xls/.csv。',
      },
      {
        menuPath: 'OrCAD Capture 17.4: Tools → Create Netlist → PCB Editor 页签',
        detail:
          '勾选 Create PCB Editor Netlist，Netlist Files Directory 指向 02_sch/allegro；勾选 Create or Update PCB Editor Board (Netrev)，指定 Input Board（首次留空，更新时选现有 .brd）与 Output Board，点击确定。',
      },
      {
        menuPath: 'OrCAD Capture 22.1/23.1: PCB → New Layout / Update Layout (Design Sync)',
        detail:
          '使用新版 Design Sync 向导，先点击 Sync 查看原理图与 PCB 的增删改差异清单（Net/Component Diff），确认无误后点击应用，自动拉起 Allegro 并同步最新逻辑。',
      },
    ],
    pitfalls: [
      '没有选中工程树里的 .dsn 根文件导致 Tools 菜单下的 DRC / Annotate / Create Netlist 全是灰色的：这是 OrCAD 新手头号高频困惑，点击选中 xxx.dsn 即可激活全部菜单。',
      '改板时误点 Unconditional Annotate：位号全部重排后同步到 Allegro，原有布局大面积被删掉重新吐出，返工代价惨重。',
      '忽略 DRC 里的 Single Node Net 警告：往往是两页的 Off-Page Connector 少敲了一个下划线（如 SPI_CSN vs SPI_CS_N），软件觉得只是两个孤立信号不拦导网表，结果板子回来整条线断路飞线。',
      'BOM 导出时忘了在 Combined property string 合并同料号器件，或者把 Value 写得五花八门（100nF / 0.1uF / 104 混用）：导致同一颗 0603 电容在 BOM 里拆成三行，贴片机多占三个飞达站位还增加备料成本。',
    ],
    practiceTask:
      '打开你创建的测试原理图，刻意制造三个典型错误（一个未连接的输入引脚、一组拼错名字的 Off-Page Connector、一个空的 PCB Footprint），运行 DRC 观察报错描述并逐一修复至 0 Error 0 Warning；接着导出合并 BOM，并生成第一方网表打开 allegro/pstxnet.dat 阅读网络表文本结构。',
  },

  // =========================================================================
  // STAGE 2: Padstack 焊盘与 Allegro 封装制作
  // =========================================================================
  {
    id: 's2-1',
    stageId: 'stage-2',
    code: '2.1',
    title: 'IPC-7351 焊盘计算与 Padstack Editor 实战',
    durationMin: 45,
    difficulty: '入门',
    summary:
      '从焊接冶金学与 IPC-7351 标准出发，精确计算 SMD 表贴、PTH 通孔及散热焊盘（Thermal Relief）尺寸，熟练使用 Padstack Editor 构建零立碑、零连锡的高可靠焊盘栈。',
    objectives: [
      '掌握 IPC-7351 焊盘三档密度（M/N/L）及 Toe/Heel/Side 焊脚延伸量的工程计算方法',
      '独立使用 Padstack Editor 制作表贴 SMD 焊盘、通孔 PTH 焊盘与标准过孔（Via）',
      '准确配置 Begin Layer、Default Internal、End Layer、SolderMask、PasteMask 与 Anti-Pad/Thermal 参数',
      '理解散热焊盘（Exposed Pad / EPAD）的钢网开窗分格（Window Pane）与导热过孔设计规范',
    ],
    concepts: [
      {
        title: 'IPC-7351 焊盘设计底层逻辑与三大关键尺寸',
        body: '焊盘画太大容易吸锡导致器件漂移/连锡，画太小则焊脚吃锡不足产生虚焊或抗震脱落。IPC-7351B/C 标准根据元器件引脚公差、PCB 制造公差和贴片机精度，定义了三档密度等级：Level A（Most，最大焊盘，适合手工焊接与强震动工业/车载板）、Level B（Nominal，标称中等，通用工业与消费板首选）、Level C（Least，最小焊盘，适合高密度便携设备）。\n对于表贴片式元件（阻容感）和翼形引脚 IC（SOIC/QFP），焊盘尺寸核心取决于引脚外伸趾部（Toe）、内缩跟部（Heel）和侧面（Side）的焊料润湿角。而通孔插装焊盘（PTH）则需遵循“成品孔径 = 引脚最大直径（或对角线）+ 0.20~0.30 mm”，表层焊环（Annular Ring）单边不小于 0.15~0.20 mm（即外径通常比孔径大 0.4~0.5 mm），防止钻偏破环。',
        code: `【工程实用速算参考（单位: mm，Nominal 中等密度）】
1. 0603 阻容 (体长 1.60 x 体宽 0.80):
   单焊盘: 0.90 x 0.95  | 中心距: 1.50 ~ 1.60  | 焊盘内间距: 0.65 ~ 0.75
2. 0402 阻容 (体长 1.00 x 体宽 0.50):
   单焊盘: 0.55 x 0.60  | 中心距: 0.95 ~ 1.00  | 焊盘内间距: 0.40 ~ 0.45
3. 常用过孔 (常规 4/6 层板工艺):
   8/16 mil (钻孔 0.20mm / 焊盘 0.40mm) -> 高密 BGA 扇出
   10/20 mil 或 12/24 mil (钻孔 0.30mm / 焊盘 0.60mm) -> 通用电源/信号过孔
4. 阻焊开窗 (SolderMask):
   常规焊盘: 单边外扩 +0.05 ~ +0.075 mm (2~3 mil)，细间距 IC/BGA 需查阻焊桥极限 (>= 0.08 mm!)
5. 钢网开窗 (PasteMask):
   常规 SMD: 与铜皮 1:1；大面积散热 EPAD: 拆分为田字格，覆盖面积控制在 50% ~ 70%`,
      },
      {
        title: 'Padstack Editor 六大页签核心字段拆解',
        body: '打开 Cadence Padstack Editor（17.4+ 全新统一界面，告别老版 Pad Designer），一个焊盘文件（.pad）的核心配置分布在 Start、Drill、Drill Symbol、Design Layers、Mask Layers 五大页签：\n- Start：选择 Padstack Usage（SMD Pin / Thru Pin / Via / Mounting Hole）和默认图形。\n- Drill：设置成品孔径（Finished Diameter）、镀铜属性（Plated / Non-Plated，固定螺丝孔若不接地务必选 Non-Plated！）、孔公差（通常 +/-0.075 mm）。\n- Design Layers：SMD 焊盘只填 Begin Layer；通孔和过孔必须同时填 Begin Layer、Default Internal（内层连接盘）、End Layer，并强烈建议填好 Thermal Pad（花焊盘/十字连接，防大铜皮吸热虚焊）与 Anti Pad（反焊盘/负片避让区，通常比钻孔大 0.5~0.6 mm，防止短接内层电源地平面）。\n- Mask Layers：表贴件必须填 SOLDERMASK_TOP 和 PASTEMASK_TOP；通孔件只填 SOLDERMASK_TOP/BOTTOM，不填 PASTEMASK（除非采用通孔回流焊 THR 工艺）。',
      },
      {
        title: '散热焊盘（EPAD）钢网分格与过孔防漏锡',
        body: 'QFN、DFN、LDO 与 DCDC 电源芯片底部常带大面积裸露散热焊盘（Exposed Pad）。如果钢网（PasteMask）按 1:1 整块开窗，过回流焊炉时过多锡膏熔化产生表面张力，会把芯片整个“浮起来”，导致周围细间距引脚大面积空焊！正确做法是在 Allegro 封装编辑器中将 EPAD 对应的 PasteMask_Top 改为矩阵分格（如 2x2 或 3x3 网格），总面积控制在铜盘面积的 50%~70%。同时，散热焊盘上打的导热过孔（通常 0.25~0.30 mm 孔径，间距 1.0~1.2 mm）必须向 PCB 厂提出“过孔塞油（Via Tenting）”或“树脂塞孔+电镀填平（POFV）”要求，否则锡膏会顺着过孔漏到板子背面，形成空洞与背面锡珠短路！',
      },
    ],
    cadenceSteps: [
      {
        menuPath: '开始菜单 → Cadence PCB Utilities → Padstack Editor',
        detail:
          '启动新版 Padstack Editor，在底部或菜单 Tools → Options 中将单位统一设为 Millimeter（小数精度 4 位），避免 mil 与 mm 混算出错。',
      },
      {
        menuPath: 'Start 页签 → Padstack usage 选择 SMD Pin / Thru Pin / Via',
        detail:
          '依据器件类型选定用途；对于矩形表贴焊盘推荐选择 Rounded Rectangle（圆角矩形，角半径设 0.05~0.10 mm），可显著改善锡膏脱模与降低立碑概率。',
      },
      {
        menuPath: 'Design Layers 页签 → Begin Layer / Default Internal / End Layer',
        detail:
          '填入 Regular Pad 尺寸；若是通孔或过孔，同步填入 Thermal Pad（比 Regular Pad 大 0.25~0.30 mm）和 Anti Pad（比钻孔大 0.50~0.60 mm），保证正负片均安全。',
      },
      {
        menuPath: 'Mask Layers 页签 → SOLDERMASK_TOP & PASTEMASK_TOP',
        detail:
          'SMD 焊盘将 SOLDERMASK_TOP 在铜盘基础上单边扩大 0.05 mm（总宽总高各 +0.10 mm），PASTEMASK_TOP 默认与铜盘等大（细间距 0.4 mm QFP 可微缩 0.02~0.03 mm 防连锡）。',
      },
      {
        menuPath: 'File → Save As（规范命名入库）',
        detail:
          '按“类型+外形+尺寸”规则保存至 03_lib/padstack/，例如：smd_r090x095.pad（表贴圆角矩形 0.90x0.95 mm）、pth_c160_d100.pad（外径 1.60 孔径 1.00 通孔）、via_c050_d025.pad（0.50/0.25 过孔）。',
      },
    ],
    pitfalls: [
      '把 PasteMask 填成了和 SolderMask 一样大，或者给通孔插针加了 PasteMask：前者导致锡膏印到绿油上回流炸出满板锡珠，后者让贴片机往插件孔里刷锡膏。',
      '细间距 IC（如 0.5 mm Pitch LQFP）阻焊开窗扩太大（例如单边扩 0.1 mm）：相邻两焊盘间剩余绿油宽度小于 0.075 mm，PCB 厂无法成型阻焊桥（Solder Mask Dam），直接改成群窗开孔，SMT 过炉连锡率飙升！',
      '非金属化安装孔（NPTH）忘了勾选 Non-Plated，或忘了设足够大的 Keepout/Anti-Pad：螺丝拧紧瞬间直接刮破内层电源地平面造成全板硬短路！',
      '焊盘命名随意（如 pad1.pad、my_via.pad）：项目做大后根本分不清尺寸，不同工程合并库时同名不同尺寸互相覆盖，直接毁掉整块板。',
    ],
    practiceTask:
      '使用 Padstack Editor 按毫米单位规范创建 3 个焊盘文件并保存到 03_lib/padstack/：1) 0603 表贴焊盘 smd_r090x095.pad；2) 2.54 mm 排针通孔焊盘 pth_c160_d100.pad（含 Thermal 与 Anti-Pad）；3) 通用过孔 via_c050_d025.pad，然后用 File → Check 检查零报错。',
  },
  {
    id: 's2-2',
    stageId: 'stage-2',
    code: '2.2',
    title: '常规阻容/QFP/SOIC 与高密度 BGA / 异形连接器封装绘制',
    durationMin: 45,
    difficulty: '进阶',
    summary:
      '掌握从器件 Datasheet 机械尺寸图（POD）精准转化为 Allegro 封装（.dra/.psm）的全流程，攻克 484-ball 1.0mm/0.8mm BGA 与异形定位柱连接器的绘制难点。',
    objectives: [
      '能看懂芯片 Datasheet 末尾的 Package Outline Drawing (POD) 与 Recommended Land Pattern',
      '熟练使用 Allegro Package Symbol Wizard 快速构建标准 SOIC/QFP/BGA 封装并手动修正细节',
      '掌握 1.0 mm / 0.8 mm 间距 BGA（如 FGG484）的 NSMD 焊盘计算、字母跳号规则与极性标识',
      '能够独立手绘带非金属定位柱（NPTH）、槽孔（Slot）与板边悬伸结构的异形连接器封装',
    ],
    concepts: [
      {
        title: 'BGA 封装核心：NSMD vs SMD 焊盘与 JEDEC 字母跳号法则',
        body: '面对 XC7A35T-FGG484（22x22 阵列，1.0 mm 间距）或 0.8 mm 间距高密 BGA，新手最容易搞混的两个概念是焊盘定义和行号字母。\n第一，优先采用 NSMD（Non-Solder Mask Defined，非阻焊限定）焊盘：即绿油开窗比铜焊盘大一圈（单边大 0.05~0.075 mm），焊球熔化时能包裹铜盘顶面与侧面，抗机械跌落和热疲劳远强于 SMD（阻焊压铜）焊盘。以 1.0 mm Pitch（焊球直径 0.6 mm）为例，NSMD 铜盘直径通常取 0.45~0.50 mm（约焊球直径的 80%），阻焊开窗 0.55~0.60 mm；对于 0.8 mm Pitch（焊球直径 0.45~0.5 mm），铜盘取 0.35~0.40 mm，确保两盘间能走过 4 mil 线或打下 8/16 mil 扇出过孔。\n第二，JEDEC 标准规定 BGA 行编号从 A 开始，但必须跳过 6 个易混淆字母：I、O、Q、S、X、Z！所以第 20 行之后不是 U/V/W/X，而是直接进入 AA、AB……切记在 Package Symbol Wizard 里核对是否勾选 Skip I,O,Q,S,X,Z，否则 484 颗焊球从第 9 行开始全盘错位！',
        code: `【1.0 mm vs 0.8 mm Pitch BGA 关键设计参数对照】
参数项目          | 1.0 mm Pitch (如 FGG484) | 0.8 mm Pitch (高密 BGA)
------------------+--------------------------+-------------------------
典型焊球直径      | 0.60 mm                  | 0.45 ~ 0.50 mm
NSMD 铜焊盘直径   | 0.45 ~ 0.50 mm           | 0.35 ~ 0.40 mm
SolderMask 开窗   | 0.55 ~ 0.60 mm           | 0.45 ~ 0.50 mm
PasteMask 开窗    | 0.45 ~ 0.50 mm (1:1)     | 0.35 ~ 0.40 mm (1:1)
扇出过孔推荐      | 10/20 mil 或 8/16 mil    | 8/16 mil (0.20/0.40 mm)
行号跳过字母      | 跳过 I, O, Q, S, X, Z (共 20 个单字母后进 AA, AB...)`,
      },
      {
        title: 'Datasheet 尺寸图三核对原则（Top View / Bottom View 陷阱）',
        body: '把连接器或 QFN 画成镜像（Mirror），是硬件新人上板后最绝望的事故之一！芯片和连接器 Datasheet 中同时存在 Top View（俯视图，即贴装到 PCB 顶层时你看到的样子）和 Bottom View（仰视图，看芯片肚子）。Allegro 封装编辑器永远是在 Top View 俯视视角下绘制顶层封装！拿到任何连接器、光耦（如 TLP4176G / TLP3215）、MOSFET 或工业背板接插件（如 20-pin PCNTV 牛角座/欧式连接器）手册时，必须先确认视图方向，再核对三件事：1) Pin 1 所在象限与逆时针/蛇形编号顺序（连接器常见 1-2-3-4 交叉两排，而 IC 是逆时针一圈！）；2) 塑料定位柱（Locating Peg）是 NPTH 非金属孔，孔径公差给足 +0.10 mm；3) 侧插接口（USB、RJ45、DB9、板边连接器）在丝印与 Assembly 层明确标出 PCB 板边对齐线（Board Edge Line）。',
      },
      {
        title: '槽孔（Slot）与机械固定脚处理技巧',
        body: '大电流端子、Type-C 接口金属屏蔽壳和工业接插件经常带有椭圆槽孔（Oval Slot）或长方形固定脚。在 Padstack Editor 中，Drill 页签的 Hole Type 可以直接选 Oval Slot 或 Rectangle Slot（填入 Slot Size X/Y）。需要注意：部分低成本快板厂不支持非电镀异形方孔或过窄槽孔（最小槽宽一般要求 ≥ 0.65 mm，长宽比 ≥ 2:1），并且导出钻孔文件时，除了普通圆孔文件（NC Drill），还必须额外勾选输出 NC Route 铣槽文件，否则工厂会把槽孔漏加工，板子回来连接器根本插不进去！',
      },
    ],
    cadenceSteps: [
      {
        menuPath: 'Allegro PCB Editor: File → New → Package symbol (wizard) / Package symbol',
        detail:
          '规则 IC（SOIC/QFP/BGA）可选用 Wizard 向导快速搭架子，但生成后必须手动复核丝印与 Place_Bound；阻容和异形连接器建议直接新建 Package symbol 手绘更精准。',
      },
      {
        menuPath: 'Setup → Design Parameters (快捷键 pr) → Design 页签',
        detail:
          '将 User Units 设为 Millimeter，Accuracy 设为 4；Drawing Extents 适当设大（如 Left X -100, Lower Y -100, Width 200, Height 200），保证坐标系原点 (0,0) 位于画布正中。',
      },
      {
        menuPath: 'Layout → Pins (或 Wizard 中配置 Pin Array)',
        detail:
          '在右侧 Options 面板选择已做好的 Padstack，设置 Qty X/Y、Spacing X/Y 和 Pin # 起始号；对异形引脚直接在底部 Command 命令行输入精确绝对坐标 x 1.27 2.54 落点，杜绝肉眼估算！',
      },
      {
        menuPath: '绘制封装外形与禁止区后 → File → Save (自动编译生成 .psm)',
        detail:
          '保存 .dra 时 Allegro 会自动调用 create symbol 在同目录生成同名 .psm 文件；注意观察底部命令行是否提示 Symbol xxx.psm created，若有红色报错说明缺少 RefDes 文本或封装越界，此时 .psm 并未更新！',
      },
    ],
    pitfalls: [
      '把连接器的 Bottom View 推荐封装直接照抄成 Top View：结果所有奇偶排引脚左右镜像，回板后插上线束电源反接瞬间烧芯片！',
      '双排排针/牛角座按 IC 的逆时针规律编引脚号（1-2-3-4-5 在一排，6-7-8-9-10 绕回来）：实际上绝大多数双排连接器（如 IDC 20-pin / PCNTV）采用锯齿交叉编号（1-3-5... 在一排，2-4-6... 在另一排），必须以官方图纸为准。',
      'BGA 忘了跳过 I/O/Q/S/X/Z 字母，或把列号/行号顺序搞反（字母为行从上到下，数字为列从左到右）：导网表时会直接报上百个 Pin Not Found 错误。',
      '只保存了 .dra 但因为少放了位号文字（RefDes）导致 .psm 没有生成：进 PCB 导网表始终报 Symbol not found，却百思不得其解。',
    ],
    practiceTask:
      '下载任意一款 2x10 (20-pin, 2.54mm 或 2.0mm) 工业牛角座连接器 Datasheet，用 Allegro 手动绘制封装：通过命令行 x 坐标精准放置 20 个通孔焊盘（验证锯齿形引脚号 1~20），绘制防呆缺口标识，并成功编译生成 .psm 文件。',
  },
  {
    id: 's2-3',
    stageId: 'stage-2',
    code: '2.3',
    title: '封装必备图层规范（Assembly / Silkscreen / Place_Bound / 原点定位）',
    durationMin: 30,
    difficulty: '入门',
    summary:
      '区分“能导网表的野路子封装”与“能零缺陷上 SMT 贴片线的工程级封装”：系统掌握封装必备的 6 大图形层、DFA 边界、Pin 1 标识与 IPC 原点定位规范。',
    objectives: [
      '掌握 Assembly_Top、Silkscreen_Top、Place_Bound_Top、DFA_Bound_Top 四大核心层的职责与尺寸差',
      '规范放置 REF DES（Assembly 与 Silkscreen 两套位号）和 Pin 1 极性防呆标识',
      '掌握不同封装类型的原点（Origin）定位标准（几何中心 vs Pin 1 中心）以满足 SMT 贴片坐标要求',
      '熟练使用 Place_Bound_Top 的 Package_Height_Max 属性实现结构限高与 3D 干涉预检',
    ],
    concepts: [
      {
        title: '封装必画的六大元素：缺一不可的工程清单',
        body: '一个合格的 Allegro 封装绝不只是几颗焊盘加一个框！它必须严格分门别类地包含六个要素，放在对应的 Class / Subclass 下：\n1) Package Geometry / Assembly_Top：器件真实物理本体外框（1:1 实体最大尺寸，线宽 0.05~0.10 mm），用于生成装配图给产线目检、返修和确认器件真实占板轮廓。\n2) Package Geometry / Silkscreen_Top：印在 PCB 绿油表面的白油丝印框（线宽 ≥ 0.127~0.15 mm，太细印不出来）。铁律：丝印严禁压到任何焊盘铜皮和阻焊开窗（至少留出 0.15~0.20 mm 间隙），因此对于小型阻容和 QFN，丝印框往往画成半开放的“括号”或四角 L 形标记，避开焊盘！\n3) Package Geometry / Place_Bound_Top：用闭合 Shape（Filled Rectangle/Polygon）填充，决定 Allegro 的 Package-to-Package 布局干涉 DRC 边界，通常包住本体与焊盘外沿再外扩 0.15~0.25 mm，并挂载 PACKAGE_HEIGHT_MAX 高度属性。\n4) Ref Des / Silkscreen_Top & Assembly_Top：两套位号占位文本（如 U*、R*），前者出丝印给维修看，后者放在器件中心出装配图给贴片核对。\n5) Pin 1 / 极性标识：在 Silkscreen_Top 和 Assembly_Top 同时绘制实心圆点、斜切角或二极管阴极竖杠，且焊上器件后依然能在器件外侧看到！\n6) 3D STEP 模型绑定（可选但强烈推荐）：通过 Setup → Step Package Mapping 关联官方 STEP 模型，提前拦截外壳撞件。',
        code: `【Allegro 封装 Class / Subclass 速查表】
Class             | Subclass           | 线宽/形态           | 工程用途
------------------+--------------------+---------------------+-------------------------------
Package Geometry  | Assembly_Top       | Line 0.05~0.10 mm   | 器件物理实体轮廓、装配图
Package Geometry  | Silkscreen_Top     | Line 0.15 mm        | PCB 表面白油丝印 (严禁压焊盘!)
Package Geometry  | Place_Bound_Top    | Filled Shape        | 布局碰撞 DRC + 器件限高属性
Package Geometry  | DFA_Bound_Top      | Filled Shape        | 可制造性(间距/波峰焊阴影)检查
Ref Des           | Silkscreen_Top     | Text (如 U*, R*)    | PCB 表面丝印位号
Ref Des           | Assembly_Top       | Text (置于中心)     | PDF 装配图位号`,
      },
      {
        title: '封装原点（Origin）定位铁律：为了 SMT 贴片机不抓歪',
        body: 'SMT 高速贴片机（Pick-and-Place）导出坐标文件（XY Placement）时，输出的正是每个封装的原点坐标！IPC-7351 强烈规定：所有表贴器件（SMD 阻容、IC、QFN、BGA、贴片连接器）的原点必须设在器件本体的几何中心（Centroid），而非 Pin 1！这样贴片机吸嘴才能直接对准芯片重心吸取，无需 SMT 工程师手工逐个偏移校正坐标。而对于传统直插通孔器件（PTH 排针、电解电容、接线端子），传统习惯允许放在 Pin 1 中心（方便按 2.54 mm 网格对齐）或几何中心，但同一企业库内部务必保持统一规范并在交付说明中注明。',
      },
      {
        title: 'Pin 1 标识与二极管/电解电容极性的血泪教训',
        body: '如果把 Pin 1 圆点画在芯片肚子底下，或者在丝印上只画了正号 + 却忘了标清楚贴片 LED 的阴极（Cathode）方向，SMT 试产时操作员极易贴反！行业通用铁律：1) IC 的 Pin 1 圆点画在器件外侧左上角，同时在 Assembly 层切 45° 斜角；2) 贴片二极管、TVS、LED（如工业板卡状态灯 CF3_LED）丝印必须同时标明清晰的方向箭头或阴极加粗竖杠（| 或 [ 开口朝阳极），并核对 Datasheet 中实物绿点/色带指向的是阴极还是阳极；3) 钽电容有色带端是正极（+），而铝电解电容黑边和二极管色带端是负极（-）——这个反直觉差异每年都在全球实验室里炸掉无数颗电容！',
      },
    ],
    cadenceSteps: [
      {
        menuPath: 'Add → Line / Add → Rectangle（绘制 Assembly 与 Silkscreen）',
        detail:
          '在右侧 Options 面板先选好 Class=Package Geometry、Subclass=Assembly_Top，画完实体框；再切换到 Silkscreen_Top，设置 Line Width=0.15 mm，沿焊盘外侧留出 ≥0.20 mm 安全间隙画丝印框与 Pin 1 实心点。',
      },
      {
        menuPath: 'Shape → Rectangular / Polygon（绘制 Place_Bound_Top）',
        detail:
          '将 Class 设为 Package Geometry，Subclass 设为 Place_Bound_Top，Shape Fill 选择 Static Solid，绘制完全包络器件实体与焊盘的闭合区域。',
      },
      {
        menuPath: 'Setup → Areas → Package Height',
        detail:
          '点击刚刚画好的 Place_Bound_Top 图形，在右侧 Options 面板输入 Min Height（通常 0）和 Max Height（如芯片最大厚度 1.75 mm），为后续整板限高区检查打基础。',
      },
      {
        menuPath: 'Layout → Labels → RefDes',
        detail:
          '分别在 Ref Des / Silkscreen_Top 和 Ref Des / Assembly_Top 放置位号占位符（例如输入 U*）；丝印字号建议高 0.8~1.0 mm、线宽 0.15 mm，确保印制清晰。',
      },
      {
        menuPath: 'Setup → Change Drawing Origin（校准封装原点）',
        detail:
          '若建库过程中原点偏了，可执行 Change Drawing Origin，或直接通过 pr（Design Parameters）调整 Move Origin 到器件几何中心坐标 (0, 0)，最后保存重新生成 .psm。',
      },
    ],
    pitfalls: [
      '把丝印画在 Board Geometry / Silkscreen_Top 而不是 Package Geometry / Silkscreen_Top：出光绘时如果只勾选了 Package 丝印，或者翻面放置器件（Mirror）时，Board Geometry 的图形不会随封装一起翻到 Bottom 层！',
      '忘记画 Place_Bound_Top：结果在 Allegro 里把两颗电阻重叠摆在一起竟然没有任何 DRC 报错，投板贴片时物理打架撞飞！',
      '丝印线宽设为 0 mm：很多新手画线没改 Line Width，默认 0 线宽在屏幕上能看见，但导出 Gerber 时会被自动过滤或被板厂退单，必须确保 Silkscreen 线宽 ≥ 0.127 mm (5 mil)。',
      '把钽电容丝印极性按铝电解电容的惯性标反：上电瞬间钽电容直接起火冒烟（钽电容正极才是色带横杠端！）。',
    ],
    practiceTask:
      '打开上一节制作的 20-pin 连接器或一个 SOIC-8 封装 .dra，严格补齐 Assembly_Top、Silkscreen_Top（避开所有焊盘 ≥0.2 mm）、Place_Bound_Top（赋予真实 Max Height）、两套 RefDes 文本以及位于器件外侧可见的 Pin 1 圆点，然后校准原点到几何中心并保存验证 .psm 编译成功。',
  },
  {
    id: 's2-4',
    stageId: 'stage-2',
    code: '2.4',
    title: 'psmpath / padpath 库路径配置与导网表常见封装报错定位',
    durationMin: 35,
    difficulty: '进阶',
    summary:
      '打通 OrCAD 与 Allegro 之间的库检索机制，彻底解决导网表时令人抓狂的“Symbol not found”、“Pin mismatch”和“Padstack not found”三大报错，学会用环境配置文件实现团队库一键复用。',
    objectives: [
      '精通 Allegro 中 padpath、psmpath、devpath、steppath 四大路径的作用与优先级检索顺序',
      '掌握通过 User Preferences GUI 与手写 env 文件两种方式管理公司公共库与项目本地库',
      '能够读懂 SPMHNI / SPMHGE 系列错误码，在 3 分钟内定位并修复 95% 以上的导网表封装报错',
      '学会利用 Update Symbols 与 DB Doctor 维护已导入 PCB 中的封装同步与数据库修复',
    ],
    concepts: [
      {
        title: 'Allegro 库路径检索机制与优先级陷阱',
        body: '当 Allegro 读取网表中的某个器件（例如 PCB Footprint = BGA484_1P0）时，它会严格按照 User Preferences → Paths → Library 中的列表从上到下依次扫描：\n- psmpath：检索 .psm（封装）、.bsm（机械符号）、.fsm（闪焊盘）、.osm（格式框）、.ssm（异形焊盘图形）。\n- padpath：检索 .pad 焊盘栈文件。\n- devpath：检索第三方网表所需的 .txt Device 文件（第一方网表通常不强依赖）。\n- steppath：检索 3D .step/.stp 模型文件。\n核心原则是“项目私有库置顶，公司公共库居中，系统默认库垫底”！因为 Allegro 一旦在排在前面的目录里找到同名文件，就会立刻停止向下搜索。如果你改了项目目录里的 R0603.psm，但路径列表里 Cadence 安装目录自带的默认库排在最前面，那你无论怎么刷新看到的永远是旧封装！',
        code: `# %HOME%/pcbenv/env 文件中的路径配置规范示例
# 注意: $psmpath 表示保留系统默认路径，项目路径放在最前面拥有最高优先级!
set padpath = ./padstack ../03_lib/padstack D:/Cadence_Common_Lib/padstack $padpath
set psmpath = ./footprint ../03_lib/footprint D:/Cadence_Common_Lib/footprint $psmpath
set steppath = ../03_lib/step3d D:/Cadence_Common_Lib/step3d $steppath

# 顺手配置高频快捷键别名 (env 中直接生效)
alias F2 done
alias F3 oops
alias F4 cancel
alias ~R angle 90`,
      },
      {
        title: '导网表四大高频报错码秒级排错对照表',
        body: '导网表失败时千万别盲目重装软件，打开 netrev.lst 对照错误码即可一针见血：\n1) ERROR(SPMHNI-196): Symbol xxx not found in PSMPATH：最常见！原因有四：① psmpath 未包含该封装目录；② 目录里只有 .dra 没有编译出 .psm；③ OrCAD 里的 PCB Footprint 拼写多了一个空格或写错下划线；④ 封装由更高版本 Allegro 保存导致当前版本读不出来。\n2) ERROR(SPMHGE-82) / Pin mismatch（原理图与封装引脚不匹配）：例如二极管原理图引脚号是 1, 2，而封装引脚号画成了 A, K；或者 MOSFET 原理图是 G, D, S，封装是 1, 2, 3！切记：原理图 Pin Number 与封装 Pin Number 必须逐字完全一致（包括电源封装里的散热焊盘 Pin，如 QFN-32+EPAD 要么都编成 Pin 33，要么原理图里显式加上第 33 脚 GND，绝不能封装多一个有编号焊盘而原理图没有！）。\n3) ERROR(SPMHNI-175) / Padstack not found：封装 .psm 里引用的某颗 .pad 没放进 padpath。\n4) ERROR(ORCAP-36004) / Illegal character in property：原理图 Value 或网络名包含非法符号（如 /、*、"、中文标点）。',
      },
      {
        title: '改完封装如何同步到已布板的 .brd（Refresh Symbol）',
        body: '一个极易被新手忽略的机制：.brd 文件一旦通过网表导入了某封装，该封装的副本就被内嵌进 .brd 数据库里了。之后就算你修改了硬盘上的 .dra 并重新生成了 .psm，直接打开 .brd 是不会自动变样的！你必须在 Allegro 中执行 Place → Update Symbols，勾选需要更新的封装，并视情况勾选 Update symbol padstacks（同步更新焊盘尺寸）和 Reset symbol text locations and sizes（慎选！勾选会把你精心摆好的丝印位号全部复位！）。',
      },
    ],
    cadenceSteps: [
      {
        menuPath: 'Allegro PCB Editor: Setup → User Preferences → Paths → Library',
        detail:
          '分别点开 padpath 和 psmpath 右侧的 ... 按钮，点击新建图标添加项目目录 03_lib/padstack 与 03_lib/footprint，并用向上箭头将它们拖到列表最顶端（或使用相对路径 ../03_lib/footprint 方便工程整体拷贝）。',
      },
      {
        menuPath: 'Allegro PCB Editor: File → Import → Logic (17.4) / 或直接由 OrCAD Design Sync 触发',
        detail:
          '选择 Design entry CIS，指定 Import directory 为 02_sch/allegro，勾选 Create user-defined properties（保留 BOM 属性），点击 Import Cadence 并紧盯弹出日志。',
      },
      {
        menuPath: '核验封装是否可摆放: Place → Components Manually',
        detail:
          '若导网表 0 Error，在 Placement List 勾选待摆器件即可在左下角预览窗口实时看到封装缩略图；若某器件看不见预览，立刻检查 netrev.lst 里的警告信息。',
      },
      {
        menuPath: '封装修改后刷新: Place → Update Symbols',
        detail:
          '展开 Package symbols 勾选修改过的封装，勾选 Update symbol padstacks 与 Ignore FIXED property（若器件已固定），取消勾选 Reset symbol text locations 避免弄乱已有丝印，点击 Refresh。',
      },
      {
        menuPath: '数据库异常修复: 开始菜单 → DB Doctor (dbdoctor)',
        detail:
          '当报错提示 must be "dbdoctor"ed 或升级旧库文件时，运行 DB Doctor 选中整个封装目录（支持通配符 *.dra / *.psm / *.pad）一键批量检查修复并升级数据库结构。',
      },
    ],
    pitfalls: [
      '修改了 psmpath 却没有重启或没有点 OK 保存：虽然大部分时候即时生效，但在某些版本下若从 OrCAD 后台调用 netrev，读取的是 %HOME%\\pcbenv\\env 文件里的静态路径，因此改完路径务必确认已写入 env。',
      'QFN/LDO 底部散热焊盘（EPAD）在封装里编成了 Pin 9（或 Pin 33），原理图符号却只画了 8 脚（或 32 脚）：导网表必报引脚数量不匹配！正确做法是原理图同步加上 EPAD 引脚并接到 GND，绝不要把散热焊盘改成 Mechanical Pin（机械孔无法连接网络，会导致无法打 GND 散热过孔且铺铜避让）。',
      '在 Update Symbols 时随手勾了 Reset symbol text locations and sizes：辛辛苦苦调了一下午的 500 个丝印位号一秒全部弹回焊盘上面！',
      '不同工程用了同名但尺寸不同的封装（比如都叫 LED0603.psm，但阳极阴极方向相反），公共库又排在本地库前面：投板回来全板 LED 极性贴反。',
    ],
    practiceTask:
      '故意把测试工程中一个电阻的 PCB Footprint 改为不存在的名字，再把一个二极管的封装引脚号改成 A/K（原理图为 1/2），执行导网表操作；打开 netrev.lst 准确找出两条报错信息，修复库路径与引脚号后重新同步至 0 Error，并在 Allegro 中执行一次 Update Symbols 验证热更新流程。',
  },

  // =========================================================================
  // STAGE 3: Allegro PCB 叠层、规则约束（CM）与布局
  // =========================================================================
  {
    id: 's3-1',
    stageId: 'stage-3',
    code: '3.1',
    title: '2 / 4 / 6 / 8 层典型叠层规划、参考平面连续性与 20H 原则',
    durationMin: 40,
    difficulty: '进阶',
    summary:
      '叠层决定了整块板的信号完整性、电源平面电容与 EMI 辐射底线。深入拆解 2/4/6/8 层对称结构、阻抗控制、正负片选择及 20H 电源内缩准则。',
    objectives: [
      '根据引脚密度、信号速率与电源轨数量，合理评估并选定 2/4/6/8 层叠层方案',
      '熟练掌握 Allegro Cross-section Editor 配置介质厚度、Er 介电常数、铜厚与阻抗参数',
      '深刻理解信号紧耦合完整参考平面的物理意义，以及 20H 原则与法拉第屏蔽缝合过孔的应用边界',
      '分清正片（Positive）与负片（Negative）平面层的优缺点及大电流工业板卡的首选方案',
    ],
    diagramId: 'stackup-4-6',
    concepts: [
      {
        title: '2 / 4 / 6 / 8 层工业经典叠层结构与对称法则',
        body: '多层板叠层设计第一条物理铁律是上下完全对称（铜厚对称、PP 半固化片与 Core 芯板对称），否则过 250°C 无铅回流焊炉时热膨胀系数失配，板子会翘曲成“薯片”，导致 BGA 大面积虚焊或连锡！第二条铁律是每个高速信号层都必须紧邻一个完整参考平面（首选 GND），并尽量缩短信号层到参考平面的介质厚度 H（通常 3~5 mil），压缩电磁场分布。\n- 2 层板：适合低速控制/纯电源/成本极度敏感板卡。核心技巧是 Top 走主线、Bottom 尽量维持一整片完整 GND，减少底层跳线割裂地回流。\n- 4 层板（最经典 SIG-GND-PWR-SIG）：L2 为完整 GND，L3 为电源层（尽量少分割或仅做大块分区）。Top 层所有高速线（时钟、USB、SPI）以 L2 为参考，且 Top 与 L2 间介质最薄（如 JLC04161H-7628 的 0.21 mm 或 3313 结构的 0.11 mm），阻抗极易控制。\n- 6 层板（高速工业板主力，推荐双地思路：SIG1 - GND2 - SIG3 - PWR4 - GND5 - SIG6）：宁可采用双地平面（L2 GND + L5 GND）加单电源层，也不要用容易产生层间串扰的“SIG-GND-SIG-SIG-PWR-SIG”——除非 L3 与 L4 严格正交布线且加大芯板间距。双地 6 层板中 L1/L3 参考 L2，L6 参考 L5，L4 电源与 L5 GND 构成超薄平板高频去耦电容，EMC 极佳！\n- 8 层板（多 FPGA / DDR3 / 高速背板工业卡标配）：典型如 SIG1 - GND2 - SIG3 - PWR4 - GND5 - SIG6 - GND7 - SIG8（或双电源层），实现所有信号层全部紧邻完整地平面，且电源地紧密耦合。',
        code: `【主流 4 层 & 6 层对称叠层结构对比（总厚 1.6 mm，FR-4 Er≈4.2~4.5）】
--- 经典 4 层板 (1.6mm) ---          --- 优选 6 层 EMC 叠层 (1.6mm) ---
L1 Top    (1oz) : 关键信号+器件      L1 Top    (1oz) : 器件+高速信号
   PP 7628/3313 : ~0.11~0.21 mm         PP 2116      : ~0.12 mm (紧耦合!)
L2 GND    (1oz) : 完整主地平面       L2 GND1   (1oz) : 完整主地平面
   Core 芯板    : ~1.0~1.2 mm           Core 1       : ~0.36 mm
L3 PWR    (1oz) : 电源平面/次要线    L3 SIG_IN (0.5oz): 内层高速线(参考L2)
   PP 7628/3313 : ~0.11~0.21 mm         PP 2x7628    : ~0.40 mm
L4 Bottom (1oz) : 次要信号+器件      L4 PWR    (1oz) : 主电源分割层
                                        Core 2       : ~0.13 mm (超薄电源地电容!)
                                     L5 GND2   (1oz) : 完整第二地平面
                                        PP 2116      : ~0.12 mm
                                     L6 Bottom (1oz) : 器件+高速信号`,
      },
      {
        title: '20H 原则与电源边缘辐射抑制',
        body: '电源平面（PWR）与地平面（GND）构成一对平行板波导，高速芯片翻转产生的电源噪声会在板边向外侧边缘辐射（Edge Radiation）。所谓 20H 原则，是指把电源平面相对地平面边缘向内缩进 20 × H（其中 H 是电源层与相邻地层之间的介质厚度）。例如 H = 4 mil 时，电源铜皮比地铜皮内缩 80 mil（约 2.0 mm），可将约 70% 的边缘电场束缚在地平面内部！工程实用经验：常规 4/6 层板通常设置 Route Keepin 内缩板边 20~40 mil，GND 平面内缩板边 15~20 mil，而电源平面再相对板边内缩 40~60 mil（即比 GND 多缩 20~40 mil），同时沿 PCB 四周板边每隔 λ/20（通常 5~10 mm）打一圈 GND 缝合过孔（Via Stitching），形成天然“法拉第笼”。',
      },
      {
        title: '正片（Positive）vs 负片（Negative）内电层选型',
        body: 'Allegro 内电层支持两种艺术形态：Negative（负片，默认整层是铜，画 Anti-Pad 和 Anti-Etch 割开）和 Positive（正片，画 Dynamic Copper Shape 动态铺铜）。老一代教科书常教负片省内存，但现代工业设计（尤其是 17.4/22.1/23.1 多电源域板卡）强烈推荐全板使用正片（Positive）动态铜皮！原因有三：第一，所见即所得，无需脑补反色逻辑，杜绝忘了做 Flash 焊盘或 Anti-Pad 太小导致隐性短路；第二，同一内层同时分割 5~6 种电源（如 3.3V、1.8V、1.0V、12V、5V）时，正片动态铜自动避让焊盘、自动检查间距 DRC 并实时计算残铜孤岛；第三，输出 Gerber 时正片与所有板厂 CAM 兼容性 100%，不会因负片极性设错整批板子报废！',
      },
    ],
    cadenceSteps: [
      {
        menuPath: 'Allegro PCB Editor: Setup → Cross-section (快捷键 xsection)',
        detail:
          '在打开的 Cross-section Editor 中右键已有层选择 Add Layer Above / Below 添加内层（如 GND02、SIG03、PWR04、GND05），全部设为 Conductor（正片动态铜方案，或 Plane 仅用于纯负片）。',
      },
      {
        menuPath: 'Cross-section Editor: 填入真实板厂叠层参数',
        detail:
          '先向目标 PCB 厂（如嘉立创、生益/深南/兴森）索取对应板厚的官方叠层参数表，准确填入每层铜厚（如 1 oz = 0.035 mm，外层电镀后约 0.043~0.050 mm）、PP/Core 厚度及介电常数 Dk（如 FR-4 7628 约 4.4~4.6，2116 约 4.1~4.2）。',
      },
      {
        menuPath: 'Cross-section Editor: View → Physical / Signal Integrity 勾选阻抗列',
        detail:
          '勾选 Show Impedance 即可实时看到每层走线对应的单端特征阻抗 Z₀ 与差分阻抗 Zdiff 计算值，快速验证 50Ω 单端与 90Ω/100Ω 差分线宽线距（也可联合 Polar Si9000 复核）。',
      },
      {
        menuPath: 'Setup → Areas → Route Keepin / Package Keepin',
        detail:
          '利用 Edit → Z-Copy（Shape 模式，Contract 向内缩进），基于 Board Geometry / Design_Outline（17.4+ 替代老版 Outline）一键向内复制生成 Route_Keepin（缩 0.5 mm）和 Package_Keepin（缩 1.0~2.0 mm，给 SMT 传送导轨留夹持边）。',
      },
    ],
    pitfalls: [
      '把顶层和底层介质厚度随便填成默认 10 mil 就开始按软件算出的线宽走阻抗线：实际板厂 4 层板外层 PP 往往是 4 mil 或 8 mil，阻抗偏差超过 30%，高速 USB/以太网/DDR 眼图直接闭合！',
      '设计出不对称叠层（比如 L1/L2 用 2 oz 铜而 L3/L4 用 0.5 oz 铜）：过回流焊后板卡弯成弓形，484 脚 BGA 四角焊球拉裂开路。',
      '把 17.4+ 的板框画在老旧的 Board Geometry / Outline 而不是 Board Geometry / Design_Outline：新版 Allegro 的 3D 视图、板边 DRC 和部分自动功能强依赖 Design_Outline（且必须严格闭合、无重叠线段）。',
      '盲目把 L3 和 L4 做成相邻信号层又平行走长距离总线：两层之间没有地平面隔离，宽边耦合串扰（Broadside Crosstalk）比同层串扰更难排查。',
    ],
    practiceTask:
      '查阅嘉立创（或你常用 PCB 厂）官网 4 层 1.6 mm 标准阻抗叠层参数（如 JLC04161H-3313），在 Allegro Cross-section Editor 中完整录入该 4 层叠层，打开阻抗预览，反推出 Top/Bottom 层 50Ω 单端、90Ω USB 差分和 100Ω 以太网差分的准确线宽与线距并记录在笔记中。',
  },
  {
    id: 's3-2',
    stageId: 'stage-3',
    code: '3.2',
    title: 'Constraint Manager 物理与间距规则（Physical / Spacing / Region）',
    durationMin: 45,
    difficulty: '进阶',
    summary:
      'Allegro 最强大的武器就是 Constraint Manager（CM）。彻底吃透 Physical、Spacing、Same Net Spacing 与 Region 局部规则的四维体系，让布线全程受工业级规则护航。',
    objectives: [
      '理清 CSet（规则集）、Net Class（网络类）与 Net 之间的“模板—分组—继承”三层映射关系',
      '熟练配置 Physical（线宽、差分线宽间距、可用过孔 Via List）与 Spacing（线距、焊盘距、铜皮距）规则',
      '掌握 BGA 扇出与高密连接器必备的 Region（局部区域规则）配置，解决全局宽规则与局部细间距的矛盾',
      '合理开启并配置 Same Net Spacing 与高压爬电间距（Net Class-to-Class）规则',
    ],
    concepts: [
      {
        title: 'Constraint Manager 核心数据模型：CSet → Net Class → Net',
        body: '初学者打开 CM 往往对着几百列数字发晕，其实它的底层设计非常优雅，只需记住三个层次：\n1) Constraint Set（CSet，规则模板）：相当于编程语言里的“类/模板”。比如在 Physical 下建 PCS_DEFAULT（常规 6 mil 线）、PCS_PWR_20MIL（中电流 20 mil 线）、PCS_PWR_50MIL（大电流 50 mil 线）、PCS_DIFF_100（100Ω 差分）；在 Spacing 下建 SCS_DEFAULT（6 mil 间距）、SCS_HIGH_VOLT（24V/48V 或隔离区 25~60 mil 间距）。\n2) Net Class（网络分组）：把同属性网络打包成组（例如 PWR_MAIN 包含 +24V、+12V、+5V，ISO_PRIMARY 包含隔离原边所有网络），然后直接给 Net Class 指派对应 CSet。\n3) Layer-specific Override & Region（按层/按区覆写）：同一条 50Ω 信号在表层需要 7.5 mil 线宽，钻到内层参考双平面时只需要 4.8 mil，在 CSet 中展开各层即可分别设定，切层换孔时 Allegro 会自动无缝变换线宽！',
        code: `【工业 4/6 层板 CM 规则集规划模板】
Physical CSet:
  DEFAULT      : Min=5mil, Neck=4mil, Via=VIA_10_20
  PCS_50OHM    : Top/Bot=7.5mil, Inner=5.0mil, Via=VIA_8_16
  PCS_DIFF_90  : Top/Bot Width=6.5mil, Gap=5.5mil (USB)
  PCS_DIFF_100 : Top/Bot Width=5.5mil, Gap=6.5mil (ETH/PCIe)
  PCS_PWR_MID  : Min=20mil, Max=60mil, Via=VIA_12_24
  PCS_PWR_HIGH : Min=40mil, Max=120mil, Via=VIA_16_32

Spacing CSet:
  DEFAULT      : Line-to-Line/Pin/Via=5mil, Shape-to-All=8mil (防铜皮吃锡/易加工)
  SCS_3W_CLK   : Line-to-Line=15mil (时钟敏感线强制 3W 隔离!)
  SCS_HV_24V   : All-to-All=20mil (24V 工业母线安全余量)
  SCS_ISO_2KV  : Class-to-Class (PRIMARY <-> SECONDARY) = 100mil (2.5mm 隔离带!)`,
      },
      {
        title: 'Region（区域规则）：化解 BGA 扇出与整板宽规则的终极方案',
        body: '工业板卡通常希望整板采用宽松、高良率的制造规则（例如全局 6 mil 线宽 / 6 mil 间距 / 10-20 mil 过孔），但板子中央放了一颗 0.8 mm Pitch 的 484-ball BGA，焊盘间隙只够塞下 4 mil 线、4 mil 间距和 8/16 mil 过孔！如果为了这颗 BGA 把全板默认规则都改成 4/4 mil，不仅增加板厂加价风险，还会降低整板良率。此时 Region 区域规则完美破局：在 CM 的 Physical → Region 与 Spacing → Region 中新建 REG_BGA，赋予 4/4 mil 与 8/16 过孔 CSet；再回到 PCB 画布，在 Constraint Region / All 层框住 BGA 焊盘阵列并赋予 REG_BGA 属性。从此线走进 BGA 框内自动缩细为 4 mil、允许打小过孔，一出框立刻恢复 6 mil 强壮走线！',
      },
      {
        title: 'Same Net Spacing（同网络间距）与 Class-to-Class 隔离矩阵',
        body: '除了不同网络间的短路保护，还有两项高级间距规则在工业板上极其关键：\n第一，Same Net Spacing（默认可能是关闭的！）：如果不检查同网络间距，两颗同网络的过孔紧贴在一起会钻破孔壁（Drill-to-Drill < 8~10 mil 造成断钻头或铜壁开裂），或者同一根线拐出极窄的“酸角（Acute Angle）”导致蚀刻过度断线！务必在 Analysis Modes 中开启 Same Net Drill-to-Drill ≥ 10 mil 及 Pin-to-Via 保护。\n第二，Net Class-to-Class（类间间距矩阵）：专门用来守护高低压边界或光耦原副边隔离带（如 24V 强电域 vs 3.3V 逻辑域，或隔离地 GND_ISO vs 系统地 GND）。在 Spacing → Net → Net Class-Class 中勾选两个 Class 创建交叉规则，赋予 80~160 mil（2~4 mm）隔离间距，哪怕你手滑把原边走线拉近副边，Allegro 会瞬间弹出醒目 DRC 拦停！',
      },
    ],
    cadenceSteps: [
      {
        menuPath: 'Allegro PCB Editor: Setup → Constraints → Constraint Manager (快捷键 cm)',
        detail:
          '打开 CM 窗口；左侧大纲依次分为 Electrical、Physical、Spacing、Same Net Spacing、Properties、Manufacturing 六大工作区。',
      },
      {
        menuPath: 'CM: Physical → Physical Constraint Set → All Layers',
        detail:
          '右键 Design 名 → Create → Physical CSet 创建电源与阻抗规则集；在 Vias 列点击配置该类网络允许使用的过孔列表（如大电流仅允许 12/24 过孔，防止误打小过孔烧毁）。',
      },
      {
        menuPath: 'CM: Spacing → Spacing Constraint Set → All Layers',
        detail:
          '重点关注 Shape To 相关列（将 Shape-to-Line/Pin/Via/Thru Pin 适当放宽至 8~10 mil，显著提升 PCB 制造良率）；随后在 Net → All Layers 中多选网络右键 Create → Class，并指派对应 Physical 与 Spacing CSet。',
      },
      {
        menuPath: 'CM: Physical/Spacing → Region → Create Region + PCB 画布绘制区域',
        detail:
          '先在 CM 建好 Region 名（如 REG_BGA）并关联细间距 CSet，再在 PCB 界面执行 Shape → Rectangular，Options 面板选 Class=Constraint Region、Subclass=All、Assign to region=REG_BGA，框住目标芯片即可生效。',
      },
      {
        menuPath: 'CM: Analyze → Analysis Modes (开启实时 DRC 检测开关)',
        detail:
          '非常重要！写了规则不代表自动报警：必须在 Analysis Modes 中勾选 Physical、Spacing 及 Same Net 对应子项（绿色勾选），且确保 Setup → Constraints → Modes 中在线 DRC 未被禁用。',
      },
    ],
    pitfalls: [
      '在 CM 里辛辛苦苦设了一堆 Same Net 或 Electrical 规则，却忘了去 Analyze → Analysis Modes 里打开对应检查开关：结果规则全是灰色的摆设，违背规则毫无提示！',
      '给电源网络设了 Min Line Width = 40 mil，却忘了设 Neck Width（例如 8~10 mil）：结果走线连到 0603 去耦电容或细间距芯片电源脚时根本拉不出来，处处报 Line-to-Pin 冲突。合理设置 Neck Width + Max Neck Length 即可在出焊盘时局部细颈、出后自动加粗！',
      '只改了全局 DEFAULT 的 Line-to-Line 间距，却把 Shape-to-Pin/Via 留成了极小的 4 mil：整板铺铜死死贴在所有引脚边上，焊接维修时烙铁稍微带一点锡就和周边大铜皮连锡短路。',
      '把 Via 列表里的过孔填反顺序：走线双击换层时 Allegro 默认优先调用 Via List 列表中的第一颗过孔，所以要把最常用的标准过孔拖到最上面！',
    ],
    practiceTask:
      '在你的测试 .brd 中打开 Constraint Manager，创建 3 个 Physical CSet（DEFAULT 6mil、PWR_25MIL、BGA_4MIL）和 2 个 Spacing CSet（DEFAULT 6mil/Shape 8mil、ISO_80MIL）；将所有电源网络归入 PWR_NETS Class，在芯片周围绘制一个 Constraint Region 应用 BGA_4MIL，并在 Analysis Modes 中开启 Same Net Drill-to-Drill 检查验证报警效果。',
  },
  {
    id: 's3-3',
    stageId: 'stage-3',
    code: '3.3',
    title: 'Electrical 电气约束：差分对、相对等长组（Match Group）与拓扑',
    durationMin: 45,
    difficulty: '进阶',
    summary:
      '迈入真正高速 PCB 设计的门槛：精通 Allegro Electrical 约束域中的 Diff Pair 耦合定义、Pin Pair 提取、Relative Propagation Delay 等长组与 T-Branch / Fly-by 拓扑管理。',
    objectives: [
      '掌握在 OrCAD 或 Allegro CM 中批量创建差分对（Differential Pair）并配置线宽、耦合间距与静态/动态相位容差',
      '理解 Total Etch Length、Pin Pair（引脚对）与 Relative Propagation Delay（相对传播延时/等长）的核心区别',
      '能够独立为 DDR/SPI/并行数据总线创建 Match Group 并正确设置 Target 基准线与 Delta/Tolerance 容差',
      '了解菊花链（Fly-by）与 T 型（T-Branch）多负载拓扑及 XNet（跨越串阻/电容的广义网络）的概念与创建方法',
    ],
    concepts: [
      {
        title: '差分对（Diff Pair）电气约束与 XNet 跨阻难题',
        body: '定义差分对远不只是在 Physical 里设好线宽线距（例如 5.5 mil 线宽 / 6.5 mil 耦合间距满足 100Ω），更要在 Electrical → Routing → Differential Pair 中设定电气约束：\n- Primary Gap / Neck Gap：主耦合间距与进出 BGA/连接器时的允许收窄间距。\n- Uncoupled Length（最大允许非耦合长度）：差分对绕障或出焊盘时难免分开，限制其总非耦合长度（通常 ≤ 150~250 mil）以维持共模抑制比。\n- Static Phase（静态相位差，即对内等长）：同一对 P/N 两条线从起点到终点的总长度差，USB2.0 通常要求 ±10~25 mil，PCIe/千兆网/LVDS 要求 ±5 mil。\n- Dynamic Phase（动态相位差）：不仅总长相等，要求在走线任意位置（如拐弯后）错位长度立即就地补偿，避免高频共模转差模辐射！\n特别关键的 XNet（Extended Net）概念：PCIe、SGMII、高速 LVDS 往往串联着 AC 耦合电容（0.1 μF）或端接电阻（22Ω/33Ω）。在普通网表眼里，电容前后是两个独立网络（PCIE_TX_P 和 PCIE_TX_C_P），无法整体做等长！在 Allegro 中，只要给这颗串联电容/电阻赋上 Signal Model（Discrete 模型），软件就会自动将串联器件两端的网络合并为一条 XNet，实现从发射端芯片球到接收端金手指的全链路端到端等长！',
        code: `【常见高速接口等长与相位容差工程参考】
接口类型        | 差分阻抗 | 对内等长 (Intra-pair) | 组间/对间等长 (Inter-pair)
----------------+----------+-----------------------+-----------------------------
USB 2.0 (HS)    | 90 Ω     | ±10 ~ 25 mil          | 单对无组间要求
1000M RGMII     | 50 Ω单端 | N/A                   | TX/RX 各组内 ±50 mil (相对 CLK)
1000M SGMII/MDI | 100 Ω    | ±5 mil                | 对间 ±50 ~ 100 mil
PCIe Gen2/Gen3  | 85/100 Ω | ±5 mil (动态相位!)    | Lane 间很宽松 (靠接收端弹性缓存)
DDR3 DQ/DQS     | 50 Ω/100Ω| DQS 对内 ±5 mil       | 同 Byte Lane DQ 对 DQS ±10~20 mil
DDR3 Addr/Cmd   | 50 Ω单端 | N/A                   | 相对 CK ±50~100 mil (Fly-by)`,
      },
      {
        title: 'Pin Pair 与 Relative Propagation Delay（相对等长组）',
        body: '为什么要区分 Net 长度和 Pin Pair（引脚对）长度？对于一驱一（Point-to-Point）信号，Net 长度等于 Pin Pair 长度；但只要一条网络上挂了串联电阻、下拉电阻、测试点或多个接收芯片（一驱多），整条 Net 的总长度会把分支线全算进去，毫无物理意义！真正决定信号到达时序的是“驱动引脚 → 接收引脚”这段具体路径，即 Pin Pair。\n在 CM 的 Electrical → Net → Routing → Relative Propagation Delay 中，你可以把同一时钟域的所有关键 Pin Pair（如 RGMII_TXD[0..3]、RGMII_TX_CTL 与 RGMII_TXC）右键编入同一个 Match Group，把最难绕长或最长的那根设成基准（Target），设置 Delta:Tolerance 为 0 mil : 50 mil（也可以用时间单位如 0 ns : 0.01 ns，注意 Allegro 支持按每层不同传播速度自动换算时间延时，跨层走线时用 ns/ps 比单纯看 mil 更精准！）。',
      },
      {
        title: '高阶拓扑规划：Fly-by（菊花链）vs T-Branch（等臂星型）',
        body: '当一颗 FPGA 或主控需要驱动多颗外设（例如 2 颗 DDR3 颗粒，或 4 颗从机 FPGA 的 CCLK 配置时钟）时，拓扑结构直接决定信号会不会振铃到无法采样：\n- T 型对称拓扑（T-Branch）：适合 2 负载且频率中等（如早期 DDR2、双片同步时钟），要求主干到 T 节点的长度一致，两条分支严格等长对称，确保反射波同时折返。\n- 菊花链拓扑（Fly-by）：DDR3/DDR4 地址命令总线及多负载高速时钟首选。信号像糖葫芦一样依次经过芯片 1 → 芯片 2 → 芯片 3 → 末端并联上拉端接电阻（VTT），严禁留长支线（Stub 必须压到最短，理想 < 50~100 mil），把支线反射扼杀在摇篮里。',
      },
    ],
    cadenceSteps: [
      {
        menuPath: 'CM: Logic → Assign Differential Pair（或 CM 内 Objects → Create → Differential Pair）',
        detail:
          '在 Auto Generate 界面输入正负后缀（如 _P 和 _N），一键批量扫描整板成对网络生成差分对；若差分线含串联耦合电容，先通过 Analyze → Model Assignment 给串联阻容赋予默认 Discrete 模型生成 XNet。',
      },
      {
        menuPath: 'CM: Electrical → Electrical Constraint Set → Routing → Differential Pair',
        detail:
          '新建 ECSET_DIFF_100，填入 Uncoupled Length、Static Phase Tolerance（如 5 mil）和 Dynamic Phase 参数；同时在 Physical 页签确认该差分对关联了正确的线宽与 Primary Gap。',
      },
      {
        menuPath: 'CM: Electrical → Net → Routing → Relative Propagation Delay',
        detail:
          '右键选中的多条信号网络或 Pin Pair → Create → Match Group（例如命名 MG_RGMII_TX），右键基准时钟线设为 Target，其余信号在 Delta:Tolerance 列填入 0 mil : 50 mil（或 0 ns : 0.008 ns）。',
      },
      {
        menuPath: 'CM: Analyze → Analysis Modes → Electrical → 勾选 Diff Pair & Relative Propagation Delay',
        detail:
          '务必开启电气实时检测！开启后，在 Allegro 布线界面拖动 Route → Delay Tune 绕蛇形线时，光标旁边会实时弹出红/绿进度条（Timing Vision / HUD Gauge），一进入容差立刻变绿！',
      },
    ],
    pitfalls: [
      '只在 Physical 里设了差分线宽线距，忘了在 Electrical 里打开 Diff Pair Phase 检查：结果走完板子才发现 P/N 两条线差了 80 mil，高速通信频繁丢包。',
      '串联端接电阻或 AC 耦合电容两侧没有做 XNet：只对电阻到芯片前半段做了等长，忽略了后半段长度差，导致整条链路实际严重不等长！',
      '跨层走线（比如一部分走表层微带线，一部分走内层带状线）只按几何长度 mil 做严苛等长（如 ±5 mil）：表层空气+FR4 混合介质有效介电常数低、波速快（约 6.0~6.5 mil/ps），内层纯 FR4 波速慢（约 5.5~5.8 mil/ps），高速总线应尽量同层走线，或直接在 CM 中用延时单位 ps/ns 并勾选 Propagate Delay 约束！',
      '给一驱多网络建 Match Group 时忘了指定具体 Pin Pair：软件拿包含所有分支的总铜长去算等长，越绕越错。',
    ],
    practiceTask:
      '在测试 .brd 中挑选一组 4 位并行信号与 1 根时钟线（如 SPI_SCK/MOSI/MISO/CS_N），再挑选一对差分信号（如 USB_DP/DN）：1) 自动创建差分对并配置 ±10 mil Static Phase 约束；2) 为 4 根总线创建 Match Group，以 SPI_SCK 为 Target、设置 ±50 mil 容差；3) 打开 Analysis Modes 中的 Electrical 开关并运行 Tools → Update DRC 验证 CM 表格实时变红/变绿状态。',
  },
  {
    id: 's3-4',
    stageId: 'stage-3',
    code: '3.4',
    title: '模块化交互布局：Cross-Probing、Room 复用、分区与散热规划',
    durationMin: 40,
    difficulty: '进阶',
    summary:
      '业界名言“布局定生死，布线只是体力活”。掌握 OrCAD 与 Allegro 双向交互布局（Cross-Probing）、Room 模块复用、功能/干扰分区与大功率器件散热通道设计。',
    objectives: [
      '熟练打通 OrCAD Capture 与 Allegro 的双向 Cross-Probing（交互高亮与快速摆件）',
      '掌握“先固定结构件 → 再定大芯片与接口 → 再按功能分区排电源/模拟/数字”的工业布局六步法',
      '学会利用 OrCAD Room 属性与 Allegro Place Replicate 实现多通道重复电路的一键布局布线复用',
      '建立热设计意识，合理安排 DCDC 模块、FPGA、MOSFET 发热源与散热风道、热敏感器件（晶振/基准源）的隔离',
    ],
    concepts: [
      {
        title: '工业板卡布局六步法与黄金分区法则',
        body: '拿到几百上千个器件的新板，千万不要像拼图一样挨个乱扔！资深硬件工程师遵循严密的六步推进节奏：\n1) 结构先定死（Lock Mechanical）：先放安装孔、定位柱、背板连接器（如 20-pin PCNTV、金手指、RJ45、USB、拨码开关、状态 LED 灯排）、散热器螺柱，核对结构 DXF 图无误后全部打上 Fix 锁死，严禁后续误碰。\n2) 画“一字/L 字”信号流主轴：把核心芯片（FPGA/MCU/PHY）摆在几何中心或最顺畅的数据流走廊上，通过旋转芯片角度观察飞线（Ratsnest）交叉度，把交叉线压到最少。\n3) 硬分区隔离（干净区 vs 噪声区）：将板面划分为四大领地——高功率开关电源区（DCDC/电感/输入电解电容，远离模拟与板边 I/O）、高速数字核心区（FPGA/DDR/晶振）、精密模拟与采集区（运放/ADC/电压基准源，严禁被数字线穿透）、接口防护与隔离区（TVS/共模扼流圈/光耦紧贴板边连接器放置，形成“门口安检站”）。\n4) 就近贴身原则：去耦电容紧贴电源引脚（先大后小，0.1 μF 最小容值离芯片球最近！）；晶振紧贴时钟引脚且下方禁走线；串联端接电阻紧靠发送端（Source）放置；上拉/下拉匹配电阻靠近末端。\n5) 通道预留与布线可行性预演：在大 BGA 周边、电源输出端预留足够的扇出与大铜皮走廊，避免摆得严丝合缝导致后期根根线被堵死。\n6) 可测试与可维护性（DFT/DFM）：常用调试排针（JTAG/UART）、拨码开关、核心电源测试点（TP）留出表笔/夹子操作空间，热风枪返修大芯片周边 3 mm 内尽量不放极易吹飞的 0402 小器件。',
      },
      {
        title: 'OrCAD-Allegro 交互布局（Cross-Probing）与 Room 复用威力',
        body: '把原理图页面按模块切好后，开启 OrCAD 与 Allegro 的 Enable Intertool Communication，直接在原理图上框选一个功能子电路（例如一路 LTM4657 电源模块及其外围电阻电容），Allegro 里对应的一整组器件瞬间高亮并自动吸附到鼠标上，按顺序一一摆好，效率比在列表里一个个找快 5 倍！\n更强大的是 Place Replicate（模块复用）：当板卡上有 4 组完全相同的采集通道或 8 路一模一样的光耦联锁电路时，只需精心摆好并布通第 1 组电路，选中它们右键创建 Place Replicate Create 保存为 .mdd 模块模板，再选中剩余 7 组电路执行 Place Replicate Apply，几秒钟内 7 组电路连同过孔、走线、铺铜和丝印位置全部 100% 精确克隆！',
      },
      {
        title: '板级热管理规划：让热源远离晶振与电解电容',
        body: '工业设备通常要求 7x24 小时满载运行且环境温度高达 55~70°C。布局阶段必须把热分布画在脑子里：第一，大功率发热件（FPGA、DCDC 电源模块、大电流 LDO、功率电阻）分散排布，并顺着机箱风道放置在出风口下游；第二，温度敏感器件坚决远离热源——铝电解电容温度每升高 10°C 寿命减半（阿伦尼乌斯定律），晶体振荡器（XO/TCXO）和精密基准源（REF3025）受热会产生严重频偏与温漂，绝不能紧挨大功率电感或 LDO！第三，利用 PCB 内层大面积 GND 铜皮和散热过孔阵列（Thermal Via Array）充当天然散热片，必要时在器件顶面/背面阻焊开窗配合导热硅胶垫贴合金属外壳。',
      },
    ],
    cadenceSteps: [
      {
        menuPath: 'OrCAD Capture: Options → Preferences → Miscellaneous → Enable Intertool Communication',
        detail:
          '勾选开启跨工具通信；同时确保 Allegro 已打开对应 .brd 文件，在 Allegro 中点击 Place → Components Manually 并开启隐藏框（Hide）后，即可在 OrCAD 中点击任意器件或框选一片电路，直接切回 Allegro 连续落子！',
      },
      {
        menuPath: 'Allegro PCB Editor: Display → Blank Rats / Show Rats (按模块清爽布局)',
        detail:
          '推荐先用 Display → Blank Rats → All 隐藏杂乱全板飞线，再用 Display → Show Rats → Components 只显示当前正在摆的芯片飞线，布局视野瞬间清爽。',
      },
      {
        menuPath: '锁定结构件: Edit → Property (或工具栏 Fix 图标)',
        detail:
          '在 Find 面板仅勾选 Symbols，选中安装孔、连接器与定位件点击 Fix，命令行提示已添加 FIXED 属性；需要解除时用 Unfix。',
      },
      {
        menuPath: '模块复用 (需要 Placement Edit 模式): Setup → Application Mode → Placement Edit',
        detail:
          '完成第 1 通道布局布线后，框选该通道所有器件/走线/过孔，右键 Place replicate create，按提示选基准元件并保存 .mdd 文件；再选中目标通道器件（按 Room 或 OrCAD 框选），右键 Place replicate apply 选择刚保存的模板一键克隆。',
      },
      {
        menuPath: '3D 实时结构碰撞预检: View → 3D Canvas (17.4/22.1/23.1)',
        detail:
          '布局初稿完成后，立刻打开 3D Canvas 导入机箱外壳 STEP 模型（Setup → Step Package Mapping），检查高器件（电感、电解电容、连接器）是否与顶盖、导轨或散热片发生干涉。',
      },
    ],
    pitfalls: [
      '把接口保护器件（TVS、ESD 管、共模电感）摆在芯片旁边而不是紧贴板边连接器门口：静电/浪涌脉冲沿着几十毫米长的 PCB 走线横穿半块板子才到 TVS，沿途早已通过辐射耦合打死相邻数字芯片！',
      '布局时把晶振摆在板边或紧贴开关电源电感：板边机械应力与电源交变磁场直接注入时钟电路，导致系统偶发死机、通信丢帧且极难定位。',
      '两颗大功率 DCDC 或 LDO 紧紧扎堆摆在一起，且下方全是密密麻麻的信号线把铜皮割得支离破碎：局部热点冲破 110°C 触发芯片过温保护（OTP）反复重启。',
      '忘了给 JTAG 仿真器插头、大体积连接器卡扣（如牛角座两边的耳扣）预留拔插空间：板子焊接好后才发现旁边立着一颗高电解电容，仿真器插头根本插不下去！',
    ],
    practiceTask:
      '打开测试工程，启用 OrCAD 与 Allegro 双向 Cross-Probing，按“先固定结构与接插件 → 隐藏全板飞线 → 按模块框选交互摆件 → 显示关键器件飞线优化角度”流程完成整板初版布局，锁定全部接插件与安装孔，并用 3D Canvas 检查器件高度与拔插干涉。',
  },

  // =========================================================================
  // STAGE 4: 高速布线、电源完整性（PI）与 EMC/EMI
  // =========================================================================
  {
    id: 's4-1',
    stageId: 'stage-4',
    code: '4.1',
    title: '高速数字信号布线铁律（回流路径、3W 原则、换层地孔与端接）',
    durationMin: 45,
    difficulty: '进阶',
    summary:
      '抛开“只要导通就行”的低频思维，从麦克斯韦电磁场视角建立高速回流路径观念：彻底掌握 3W 串扰控制、严禁跨分割、换层伴随地过孔与端接电阻摆放铁律。',
    objectives: [
      '理解高频信号“最小电感（而非最小电阻）”回流路径原理，能一眼识别跨分割引发的 EMI 天线效应',
      '掌握 3W 原则抑制同层近端/远端串扰，及高速线拐角（45° / 圆弧）与过孔残桩（Stub）的基本控制',
      '养成高频信号换层时就近放置伴随回流地过孔（Stitching Via）的肌肉记忆',
      '分清源端串联端接、末端并联端接及戴维南端接的原理与 PCB 精确摆放位置',
    ],
    concepts: [
      {
        title: '高频第一铁律：信号不是靠单根线传输，而是靠“信号+回流”闭合环路',
        body: '很多新手以为只要频率低于几百 MHz 就不算高速信号——大错特错！决定信号是否为“高速”的不是时钟频率 f，而是边沿上升时间 tr！哪怕是一根 10 MHz 的 SPI 时钟，只要芯片 IO 驱动能力强、上升时间 tr = 1 ns，其等效最高谐波带宽高达 f_knee = 0.5 / tr = 500 MHz！\n在高频下，返回电流不再走直流最短直线，而是紧贴信号走线正下方的参考平面（通常是相邻 GND 层）原路返回，使整个电流环路电感 L 最小。一旦该信号跨过参考平面的分割缝（例如从 DGND 跨到 AGND，或从 3.3V 电源铜皮跨到 5V 铜皮的沟槽），返回电流被迫绕行一大圈，环路面积瞬间暴增几十倍，引发三大恶果：\n1) 特征阻抗突变 → 产生严重信号反射与振铃（可能触发误采样甚至过冲打穿芯片 ESD）；\n2) 共阻抗与互感串扰 → 绕行回流穿过其他电路区域，把噪声灌入邻近通道；\n3) 高效缝隙天线 → 辐射发射（RE）测试在 30~300 MHz 频段直接超标 10~20 dB！',
        code: `【高速信号临界长度与回流经验公式】
1. 信号拐点带宽:   f_knee ≈ 0.5 / tr  (tr = 1 ns => f_knee = 500 MHz)
2. 传输线临界长度: L_crit ≈ tr × v / 6  (FR-4 中 v ≈ 6 in/ns, tr=1ns => L_crit ≈ 1 inch ≈ 25mm)
   结论: 走线超过 25 mm 且上升沿 <= 1 ns，就必须按高速传输线处理!
3. 3W 串扰抑制原则:
   中心距 >= 3 × 线宽 W (即边到边间距 >= 2W) => 可减少约 70% 线间电场串扰
   时钟/复位/精密模拟线建议 4W~5W，或两侧包地并间隔打 GND 过孔`,
      },
      {
        title: '换层伴随地过孔（Return Path Via）：打通层间回流高速公路',
        body: '当一条高速信号从 L1（参考 L2 GND）通过信号过孔换层到 L6（参考 L5 GND）时，信号顺着过孔畅通无阻地穿过去了，但它的高频返回电流呢？如果 L2 GND 和 L5 GND 之间在信号过孔附近没有 GND 过孔连通，返回电流只能漫无目的地满板找最近的一颗地过孔绕过去，同样造成巨大的感性回流环！\n铁律：高速时钟、差分对、高速总线（SPI/QSPI/RMII/DDR）每次跨参考平面换层，必须在信号过孔旁 50~100 mil（1.2~2.5 mm）以内就近打 1~2 颗伴随 GND 过孔（差分对则对称打 2 颗 GND 过孔）；如果信号从参考 GND 层换到参考 PWR 层，则必须在旁边放一颗 0.01~0.1 μF 的跨平面高频缝合电容（Stitching Cap）为返回电流提供交流通路！',
      },
      {
        title: '端接电阻摆放铁律与常见布线禁区',
        body: '端接（Termination）的核心是消除驱动端、传输线特征阻抗 Z₀（通常 50Ω）与高阻接收端之间的阻抗失配反射：\n- 源端串联端接（Series Termination，最省电最常用）：例如驱动内阻 Rs ≈ 17 Ω，串联一颗 Rt = 33 Ω 使 Rs + Rt ≈ Z₀ = 50 Ω。摆放铁律：必须紧贴发射端（Driver）引脚摆放（距离 < 200~300 mil）！很多新手错把串口/SPI/时钟串联电阻摆在接收端，结果毫无阻抗匹配效果，反射波照样来回震荡！\n- 末端并联端接（Parallel / Thevenin，如 DDR3 Fly-by 末端接 VTT 或 CAN 120Ω）：必须紧贴最后一个接收端引脚摆放，且严禁在端接电阻后面留长段死铜残桩（Stub）。\n- 布线形态铁律：一律使用 45° 钝角或圆弧走线，严禁 90° 直角和锐角（防酸蚀与寄生电容突变）；晶振下方所有层局部净空（或仅在紧邻层铺完整孤立 GND 屏蔽），严禁任何高速/电源线从晶振肚子下穿过！',
      },
    ],
    cadenceSteps: [
      {
        menuPath: 'Allegro PCB Editor: Route → Connect (快捷键 F3 或命令行 add connect)',
        detail:
          '在右侧 Options 面板设置 Line Lock 为 Line、Angle 为 45（高速极高频板可选 Arc 圆弧），开启 Bubble: Shove preferred（推挤布线）与 Smooth: Full（自动修顺冗余拐角）。',
      },
      {
        menuPath: '布线中一键换层并伴随打地孔: 右键 → Add Via / 或执行 Fanout',
        detail:
          '双击左键放置信号过孔换层后，立刻切换到 GND 网络在距离信号过孔 1.5 mm 内放置伴随地过孔；可在 CM 的 Via List 中预设好适合的高速小过孔（如 8/16 或 10/20 mil）。',
      },
      {
        menuPath: '排查跨分割风险: Display → Color/Visibility (快捷键 c)',
        detail:
          '勾选打开某信号层（如 Top）与其紧邻参考平面层（如 GND02/PWR03），关闭其余无关层，配合高亮命令（Highlight）逐根肉眼扫查时钟、复位、高速通信线是否跨越了铜皮分割槽或密集过孔形成的“瑞士奶酪”缺口！',
      },
      {
        menuPath: '修线与去毛刺: Route → Slide (快捷键 slide) & 包地防护',
        detail:
          '用 Slide 推平锯齿线并拉大平行线间距满足 3W 原则；对于敏感时钟线，可手动两侧包地并每 5 mm 打一颗 GND 过孔（切记：不打地孔的浮空包地线反而会变成耦合天线！）。',
      },
    ],
    pitfalls: [
      '认为“我板子时钟才 25 MHz，随便跨个电源分割槽没事”：芯片现代工艺的 CMOS 上升沿常常只有 0.5~1 ns，高频谐波早已冲到 500 MHz 以上，跨分割一样导致 EMC 辐射不过或系统偶发误码。',
      '在一排密集 BGA 或连接器过孔阵里强行穿线，把内层 GND 平面打成了一道连续的“排孔裂缝”（反焊盘相连切开了地平面）：看起来地层没分割，实则已经完全断流！必须错开过孔间距确保相邻 Anti-Pad 之间至少留出 ≥ 6~8 mil 连续地铜桥。',
      '把源端串联匹配电阻（22Ω/33Ω）摆在了接收芯片门口，或者摆在布线正中间：失去了吸收二次反射的物理位置意义。',
      '高速时钟两侧包了地线却只在起点连了一下 GND，中间长达几厘米悬空不打过孔：这段浮空地线形成寄生四分之一波长谐振天线，EMC 辐射不降反升！',
    ],
    practiceTask:
      '在测试 .brd 中布通一组高速 SPI（SCK/MOSI/MISO/CS_N）和 1 根 25 MHz 晶振时钟：确保串联匹配电阻距驱动脚 < 5 mm、时钟满足 3W 间距、晶振下方禁走任何其他信号、所有换层信号 2 mm 内配置伴随 GND 过孔；最后开启双层透视检查，确认参考平面零跨分割、零“排孔裂缝”。',
  },
  {
    id: 's4-2',
    stageId: 'stage-4',
    code: '4.2',
    title: '差分信号实战（USB 90Ω / Ethernet & PCIe 100Ω、绕线与参考层开窗）',
    durationMin: 45,
    difficulty: '进阶',
    summary:
      '系统掌握差分传输的抗干扰原理与 Allegro 差分实战技法：精准掌控 90Ω/100Ω 阻抗设计、紧耦合与松耦合权衡、Phase Tuning 对内相位补偿及大焊盘参考层挖空（Anti-Pad）工艺。',
    objectives: [
      '掌握 USB 2.0 (90Ω)、Ethernet / PCIe / LVDS / HDMI (100Ω/85Ω) 差分对的布线全流程规范',
      '熟练使用 Allegro Diff Pair 布线、Single Trace Mode 出线、Phase Tune 对内补偿与 Delay Tune 对间等长',
      '掌握差分线对内相位差（Skew）“哪里产生、就在哪里就地补偿”的黄金法则',
      '理解高速连接器与 AC 耦合电容大焊盘下方的参考层开窗（Void/Cutout）减容降反射技术',
    ],
    concepts: [
      {
        title: '差分对布线五大铁律：对称、紧耦合、就地补偿',
        body: '差分信号靠 Vdiff = V+ - V- 携带信息，天然抑制外部共模干扰并大幅降低对外 EMI，但前提是 P 和 N 两条线所经历的物理电磁环境高度对称：\n1) 全程等距对称：进出焊盘时尽量从同一方向对称引出，严禁一根从上面绕、一根从下面绕；换层时 P/N 两颗过孔并排对称打，且外侧对称放 2 颗伴随 GND 过孔，绝不许一根换层另一根留在原层！\n2) 耦合间距与组间间距：对内间距 S 严格按叠层阻抗计算（典型如 1.2~2 倍线宽），但差分对与其他信号或另一对差分线之间的间距必须 ≥ 3W~4W（最好 ≥ 20~25 mil），防止对间串扰。\n3) 严禁在差分对中间穿插其他走线或塞地铜孤岛：一旦中间插入无关导体，差分耦合场立刻畸变。\n4) 就地相位补偿（Phase Tuning）：差分对拐 90° 大弯时，外侧线天然比内侧线长出一小截；必须在拐弯出口处立刻用微小凸起（Bump）把内侧线补平，而不是拖到终点再绕一大坨蛇形线！否则中间十几厘米全程存在相位偏移，差模能量持续转化为共模电磁辐射。\n5) 对称跨接串联器件：AC 耦合电容（优先选 0402 甚至 0201，减小焊盘寄生电容！）和共模扼流圈（CMC）必须并排对齐、对称接入。',
        code: `【蛇形绕线（Delay Tune / Phase Tune）几何参数铁律】
1. 对内相位补偿 (Phase Tune):
   - 优先选用锯齿状微凸 (Sawtooth / Single Bump)，直接打在产生长度差的拐角附近
   - 凸起高度 Max Amplitude 约 2~3W，斜边 45°

2. 对间/组间等长绕线 (Delay Tune / Accordion):
   - 蛇形线相邻平行臂间距 Gap >= 3W ~ 4W (防止自耦合导致有效延时缩短、阻抗跌落!)
   - 平行臂高度不宜过高，尽量多段小振幅而非单段“大长腿”
   - 严禁在高速差分对的接收端外部把一整段绕成密集弹簧，绕线保持对称`,
      },
      {
        title: '大焊盘阻抗突降与参考层开窗（Reference Plane Cutout）',
        body: '在千兆网口、PCIe Gen3（8 Gbps）或高速 SerDes 链路中，一条 5 mil 宽的 100Ω 差分走线，突然焊上了一颗 0603（甚至 0805）的 AC 耦合电容，或者连到了一个宽大的连接器 SMT 焊盘。由于焊盘面积比走线宽 4~8 倍，它与正下方紧邻的 L2 GND 参考平面之间会瞬间形成一颗高达 0.3~0.8 pF 的寄生平板电容！TDR（时域反射计）波形在此处会猛砸出一个低阻抗深坑（例如从 100Ω 骤降到 65Ω），严重恶化高速回波损耗（Return Loss）。\n高级解决办法：1) 高速串联电容优先缩小封装至 0402/0201；2) 对于 PCIe Gen3+/USB3.0/HDMI2.0 等 ≥ 5 Gbps 信号，在 L2 参考层上把焊盘正下方挖空一块略大于焊盘的开窗（Dynamic Shape Void），让焊盘改以更深一层的 L3/L4 平面为参考，增大介质距离 H 来抵消焊盘宽度的电容增量，使整段链路阻抗拉平回 100Ω！（注意：USB 2.0 480 Mbps 与百兆/千兆网 125 MHz 速率尚温和，通常选 0402 电容即可，无需强行挖空以免破坏回流完整性。）',
      },
      {
        title: 'USB 2.0 / 以太网 MDI 差分实战要点',
        body: '- USB 2.0 (90Ω)：D+/D- 尽量全程走顶层或同一内层、不换层或最多换一次层；ESD 防护芯片（如 USBLC6-2 / TPD2E2U06）采用“直通流过式（Flow-Through）”封装紧贴 USB 座子门口摆放，严禁用 T 型长分支拉线去接 ESD 管！\n- 以太网 MDI (100Ω)：PHY 芯片到网络变压器（Magnetic）之间走 100Ω 差分，变压器初级中心抽头退耦电容紧靠引脚；核心红线：网络变压器下方及网口 RJ45 侧的 Bob-Smith 端接/Chassis GND 与系统数字 GND 之间必须彻底挖空所有内层铜皮（至少留出 2~3 mm 隔离沟），满足 1500 Vrms 耐压与雷击浪涌认证要求！',
      },
    ],
    cadenceSteps: [
      {
        menuPath: 'Allegro PCB Editor: Route → Connect (选中差分对任一引脚自动双线拉出)',
        detail:
          '已建好 Diff Pair 后，点选 P 或 N 任一引脚即自动成对耦合出线；当进入 BGA 焊盘或过窄区域需要单独微调其中一根时，右键选 Single Trace Mode 独立出线，汇合后再右键取消即可自动吸附成对！',
      },
      {
        menuPath: '布线中一键放对称过孔: 右键 → Add Via (差分对模式)',
        detail:
          '在右侧 Options 面板可调整两颗过孔的排布模式（垂直对齐、平行对齐或斜交），并设定 Via-to-Via 间距；落孔后立刻在两孔外侧对称加放两颗 GND 伴随过孔。',
      },
      {
        menuPath: '对内相位补偿: Route → Phase Tune (17.4/22.1/23.1)',
        detail:
          '在右侧 Options 选择 Bump 样式（Sawtooth 锯齿或 Accordion），设置 Gap 与 Max Amplitude（如 3W），光标点在拐弯后需要补长的短线上拖动，观察实时抬头显示（HUD）静态/动态相位差归零变绿即可。',
      },
      {
        menuPath: '对间/组间等长绕线: Route → Delay Tune',
        detail:
          '在 Options 选择 Trombone 或 Accordion，勾选 Centered（对称绕线），设置 Gap ≥ 3W、Corner=45°，点选需要加长的差分对或单端线拖拽拉出蛇形波，实时观察绿色靶区达标。',
      },
      {
        menuPath: '高速焊盘参考层挖空: Shape → Manual Void/Cavity → Rectangular',
        detail:
          '切换至相邻参考平面层（如 GND02），点击该层动态铜皮后，在高速连接器或 AC 耦合电容焊盘正下方精准框画矩形挖空区（或直接在封装中制作 Route Keepout 到指定内层实现自动批量挖空）。',
      },
    ],
    pitfalls: [
      '给 ESD 防护管接了一段 10 mm 长的 T 型分支（Stub）而不是“线从 ESD 焊盘直穿过去”：高频信号碰到 Stub 产生强烈反射，同时大浪涌来临时分支寄生电感抬高残压，直接击穿后端主控芯片！',
      '网络变压器下方忘了挖空地平面和电源平面，或者把保护地（Chassis GND / FG）和数字地直接大面积焊死：过不了 1.5 kV 耐压测试，且外部网线干扰直灌数字核心！',
      '蛇形绕线为了省空间把 Gap 设成 1W 密密麻麻挤成一团：高频电磁场直接从相邻平行臂之间抄近路跳过去（自串扰），实际延时根本没加上去，阻抗还跌落 15%！',
      '差分线一端接芯片时发现 P/N 交叉了，居然在顶层打过孔强行翻面换位绕一圈：应优先检查芯片是否支持软件极性翻转（PCIe/SerDes/部分以太网支持 Polarity Swap），或在原理图阶段就优化管脚分配（Pin Swap）避免交叉！',
    ],
    practiceTask:
      '在测试 .brd 中布通 1 对 USB 2.0 (90Ω) 与 2 对千兆以太网/LVDS (100Ω) 差分对：串联 0402 电容对称摆放，穿经直通式 ESD 器件，故意制造一处 90° 大转弯后使用 Phase Tune 就地把对内长度差修到 ≤ ±5 mil，再用 Delay Tune（Gap ≥ 3W）将两对 100Ω 差分对间等长修到 ≤ ±50 mil。',
  },
  {
    id: 's4-3',
    stageId: 'stage-4',
    code: '4.3',
    title: '电源树与大电流设计（DCDC 热环路、LTM4657/4656 模块、Kelvin Sense 与去耦）',
    durationMin: 50,
    difficulty: '实战',
    summary:
      '系统架构中 70% 的不稳定与死机源于电源完整性（PI）缺陷。深度剖析 Buck 开关热环路、μModule 模块电源（LTM4657/LTM4656）大电流布局、Kelvin 远端采样与多级去耦策略。',
    objectives: [
      '能一眼圈出 Buck DCDC 电路中的高频交流“热环路（Hot Loop）”，并将其面积压到物理极限',
      '掌握 μModule 模块电源（如 ADI LTM4657 8A 降压、多相并联/LTM4650 25A+ 核电，以及 LTM4656 24V→31V 升压模块）的铜皮载流计算、散热过孔阵与输入输出电容布局',
      '彻底掌握 Kelvin 远端反馈采样（Remote Sense / DIFFP-DIFFN）与 AGND/PGND 单点星型接地技巧',
      '科学设计芯片多级去耦电容网络（Bulk 电解 + 中频 10μF + 高频 0.1μF/0.01μF）并规避反谐振峰',
    ],
    diagramId: 'buck-loop',
    concepts: [
      {
        title: 'Buck DCDC 开关热环路（Hot Loop）最小化铁律',
        body: '同步降压（Buck）转换器工作在几百 kHz 到 2 MHz 的高频硬开关状态。其中最致命的 EMI 与过冲噪声源不是输出电感环路，而是输入高频交流热环路（Hot Loop）：即 输入陶瓷去耦电容 CIN 正极 → 上管 MOSFET → 开关节点 SW → 下管 MOSFET → CIN 负极（PGND）！在这条环路上，电流以几十安培/微秒（di/dt）剧烈跳变。只要这条环路多长出 5 mm 走线，多出来的 5 nH 寄生电感就能产生 V = L · (di/dt) 高达数伏的尖峰毛刺，直接炸穿 MOS 管或让整板 EMI 超标！\n布板铁律：1) 高频陶瓷输入电容（如 10 μF / 22 μF X7R + 0.1 μF）必须与芯片 VIN 和 PGND 摆在同一层、零过孔紧贴焊接，形成极小闭合面积；2) SW 开关节点铜皮面积要“既够载流又尽量小”——它是高 dv/dt 电场辐射源，电感必须紧贴芯片 SW 脚，SW 铜皮严禁大面积向外铺展，也绝不能在 SW 下方走敏感反馈线或模拟线！',
        code: `【PCB 铜皮载流与过孔电流工程速算（IPC-2152 经验，温升 ΔT=10~20°C）】
外层 1 oz (35 μm) 铜皮 : 约 1 A / 20~25 mil (每 1 mm 宽约过 1.5~2 A)
外层 2 oz (70 μm) 铜皮 : 约 1 A / 10~15 mil (每 1 mm 宽约过 3~4 A)
内层 1 oz 铜皮散热较差 : 载流按外层约 50% ~ 60% 折减!
单个标准过孔过流能力   :
  - 10/20 mil (0.25mm孔): 约 0.5 ~ 0.8 A (按 0.5 A 留余量更安全)
  - 12/24 mil (0.30mm孔): 约 0.8 ~ 1.0 A
  - 16/32 mil (0.40mm孔): 约 1.2 ~ 1.5 A
实战案例: 单颗 8 A Buck (如 LTM4657) 需至少 10~12 颗 12/24 过孔换层；
         25 A+ 大电流核电 (如多相并联 LTM4657 或 LTM4650) 需 25~35 颗过孔，
         且采用顶层+内层+底层多层大面积实心铺铜并联分流!`,
      },
      {
        title: '高集成大电流模块电源实战（LTM4657 / LTM4656）与 Kelvin 远端采样',
        body: '在工业 FPGA 板卡（如 SI-V300 核心板、高密度通信卡）上，1.0V/1.8V/3.3V 降压核电常选用 ADI LTM4657（单路 8A 高密降压 Buck μModule，大电流场景可多相并联或采用 LTM4650 承担 25A+ 核电），而 24V→31V 等高压升压轨则选用 ADI LTM4656（高功率升压 Boost μModule，均采用 BGA 封装并内置控制器、MOS 和电感）。这类大电流模块布板成败取决于三大细节：\n1) 多层宽铜皮 + 过孔矩阵：以 1.0 V FPGA 核心电源为例，即便 8 A 电流流经 5 mΩ 铜皮阻抗就会产生 40 mV 压降（25 A 并联大电流场景下 4 mΩ 更是高达 100 mV，而 1.0 V 核电 ±3% 容差总计仅 ±30 mV，极易欠压重启！）。因此 VOUT 与 GND 必须使用尽可能宽的实心多边形铜皮（Shape）并借助多内层并行输电，所有大电流焊盘禁止使用十字花焊盘（改设 Full Contact 全连接！）；同时 LTM4656 升压模块的输出高压电容必须紧贴 VOUT 与 PGND 形成最小输出热环路。\n2) Kelvin 远端采样（Remote Sense，VOSNS+ / VOSNS- 或 FB）：切忌直接在电源模块门口把反馈电阻接到 VOUT！由于大电流走线存在 IR Drop，模块门口是 1.00 V，传到 10 cm 外的 FPGA 脚底可能只剩 0.94 V！正确做法是从负载芯片（如 FPGA 中心去耦电容）的正负两端引出一对细差分采样线（如 6 mil 并排伴行，远离电感与 SW），直接连回 LTM4657 的 VOSNS+ 与 VOSNS-（或单端 FB 电阻上端），让模块自动抬高出口电压，精准把负载端稳在 1.000 V！\n3) AGND（信号静地）与 PGND（功率噪地）单点汇合：反馈分压电阻、软启动电容 TRACK/SS、频率设定电阻 FREQ 和补偿网络 COMP 的接地端必须先汇聚到模块的 SGND/AGND 静地岛，再通过一颗 0Ω 电阻或单点净铜桥在模块底部中心仅与 PGND 焊盘汇合一次，杜绝大电流地弹噪声窜入反馈环路！',
      },
      {
        title: '去耦电容（Decoupling）摆放策略与环路电感控制',
        body: '电容不是接在网上就能滤波，焊盘到过孔的每一毫米引线都带有约 1 nH 寄生电感，在 100 MHz 以上足以让电容失效变成电感！正确去耦法则：\n- 就近阶梯排布：最小封装/最小容值的高频瓷片电容（0402 0.1 μF / 0.01 μF，谐振频率高）紧贴芯片电源脚（走线 < 2 mm）；中容值（10 μF/22 μF）放在芯片周围；大容量 Bulk 电解/钽电容放在电源模块出口或板卡入口提供低频储能。\n- 宽短引出、双孔就近下地：去耦电容焊盘直接加粗短线（≥ 10~15 mil）在焊盘侧面打 1~2 颗过孔直达内部电源/地平面，严禁细长绕线后再去蹭旁边芯片的远端地过孔！',
      },
    ],
    cadenceSteps: [
      {
        menuPath: 'Allegro PCB Editor: Shape → Polygon (绘制大电流实心电源铜皮)',
        detail:
          '电源输出干道不要用普通走线（Connect）拼接！使用 Shape → Polygon 绘制 Dynamic Copper，在右侧 Options 指定网络（如 +1V0_FPGA），沿大电流路径拉出宽阔流畅的梯形/矩形铜面。',
      },
      {
        menuPath: '大电流焊盘全连接设置: Shape → Global Dynamic Params → Thermal relief connects',
        detail:
          '或选中特定大电流焊盘/过孔右键 Property Edit 添加 DYN_THERMAL_CON_TYPE = FULL_CONTACT（全连接），消除花焊盘十字细颈的瓶颈电阻与发热点（注意：手工焊的普通阻容仍保留默认十字花焊盘防立碑虚焊）。',
      },
      {
        menuPath: '大电流过孔矩阵批量摆放: Layout → Via Arrays → Matrix',
        detail:
          '选中电源铜皮或模块散热焊盘区域，设置过孔型号（如 12/24 mil）、X/Y 步距（1.0~1.2 mm），一键整齐打出均匀的导流与散热过孔阵。',
      },
      {
        menuPath: 'Kelvin Sense 差分采样线保护: Constraint Manager 设为 Diff Pair 或专用 Net Class',
        detail:
          '将 VOSNS+ / VOSNS-（或 FB 反馈线）设为敏感保护类，从负载去耦电容处紧贴地平面内层走回电源模块，全路径远离 SW 开关节点与大功率电感至少 3~5 mm。',
      },
    ],
    pitfalls: [
      '把 Buck 芯片的反馈分压电阻（R1/R2）摆在了远离芯片、靠近负载输出端的位置，拖了一根 50 mm 长的 FB 高阻线穿回芯片：FB 节点阻抗高达几十 kΩ，极易拾取电感磁场噪声导致输出剧烈振荡甚至电压飙飞烧毁后级芯片！正确做法是分压电阻 R1/R2 紧贴芯片 FB 脚，用低阻抗的 VOUT 采样线从负载拉回来接在 R1 上端！',
      '大电流 10A/25A 路径看似铺了很宽的铜皮，结果中间被一排过孔切得只剩 20 mil 细桥，或者换层只打了 2 颗小过孔：上电带载后局部铜皮/过孔瞬间发红熔断！',
      '把输入电容 CIN 摆在板子背面，通过两颗细过孔连到顶层 DCDC 芯片：两颗过孔串联进热环路增加 2~3 nH 寄生电感，SW 振铃峰值暴增 5 V 以上！',
      '在 BGA 下方对去耦电容使用细长“串联菊花链”共享同一颗地过孔：寄生电感翻倍，FPGA 高速翻转时核电轨道瞬间跌落（Rail Collapse）引发随机复位。',
    ],
    practiceTask:
      '查阅 LTM4657 或一款常用 5A+ 同步 Buck 芯片（如 TPS54560 / MP2315）的官方 Datasheet Recommended PCB Layout，在 Allegro 中独立完成其布局布线：标出高频热环路（确认 CIN 与芯片同层零过孔紧贴）、布置全连接大电流铜皮与过孔矩阵、将反馈电阻紧贴 FB 脚并引出远端 Kelvin 采样线至负载电容处。',
  },
  {
    id: 's4-4',
    stageId: 'stage-4',
    code: '4.4',
    title: '模数混合隔离与接口防护（光耦隔离带、模拟护环、TVS/共模扼流圈）',
    durationMin: 40,
    difficulty: '实战',
    summary:
      '工业现场充满变频器浪涌、静电放电（ESD ±8kV/±15kV）与地环路共模干扰。掌握模数混合接地、光耦/数字隔离器净空带、微弱模拟护环（Guard Ring）及门口三级防护布局精髓。',
    objectives: [
      '破除“模拟地和数字地必须割开”的教条，掌握何时统一完整地分区布局、何时必须物理割裂隔离',
      '掌握光耦（如 TLP4176G / TLP3215）与隔离电源（DC-DC 隔离砖）下方的原副边净空带与爬电距离（Creepage）规范',
      '学会为高阻抗运放/精密采样节点绘制等电位护环（Guard Ring）以消除 PCB 表面漏电流',
      '掌握接口防雷/防静电“先防护 → 后滤波 → 再进芯片”的一字型流向布局铁律',
    ],
    concepts: [
      {
        title: '模数接地真相：同地分区 vs 电气隔离（Galvanic Isolation）',
        body: '硬件圈争论最多的莫过于“AGND 和 DGND 要不要分割”。核心答案取决于是否需要电气隔离：\n1) 非隔离型混合信号板（如 MCU + 12/16-bit ADC/DAC）：强烈推荐采用一整片连续完整的统一 GND 平面，绝对不要随便在中间砍一刀！正确做法是在布局上严格划分“模拟区”和“数字区”，模拟器件和走线全待在模拟区，数字器件和走线全待在数字区，依靠高频电流自动就近回流的天然特性，两股回流互不踩脚；反而如果在中间砍一刀再放磁珠连接，一旦有一根 ADC 的 SPI 线跨过分割槽，瞬间变成辐射天线！仅在超精密 24-bit 纳伏级测控且能保证零跨槽走线时，才在 ADC 芯片正下方采用单点净桥连接。\n2) 电气隔离型工业接口（如 24V 工业 IO、RS-485 隔离、光耦报警链、电源原副边）：必须彻底、干净地物理切割所有铜皮层（Top/Inner/Bottom 全层净空！），形成一条贯穿整个隔离边界的“无人隔离带（Isolation Barrier）”，宽度按安规爬电距离（Creepage）与电气间隙（Clearance）要求留足 2.5~8 mm（对应 1.5 kV~5 kV 隔离耐压）。必要时还在光耦正下方直接铣出物理镂空槽（Milling Slot）彻底阻断沿面漏电！',
        code: `【工业接口“门口安检站”一字型标准防护流向】
外部接插件 (RJ45 / DB9 / 20-pin PCNTV / USB)
    │  (距离 <= 5 mm，绝不走回头路!)
    ▼
[1级 粗保护] TVS 二极管 / 气体放电管 GDT (直接短粗泄放到机壳地 FG / Chassis GND)
    │
    ▼
[2级 共模滤波] 共模扼流圈 CMC / 磁珠 (横跨防护区与系统区边界)
    │
    ▼
[3级 精钳位/隔离] 精保护 ESD 管 / 串联限流电阻 / 光耦 (TLP4176G/TLP3215)
    │
    ▼
内部核心芯片 (MCU / FPGA / PHY)   <-- 绝对远离板边干扰入口!`,
      },
      {
        title: '精密模拟护环（Guard Ring）：对抗 PCB 表面漏电流的隐形盾牌',
        body: '当你的电路处理高阻抗微弱信号（如 pA 级光电二极管、热电偶、pH 电极或 10 MΩ 级别的高阻运放同相输入端）时，哪怕 FR-4 表面残留一丁点助焊剂或空气潮气，从旁边 3.3V/12V 走线渗透过来的微安级表面漏电流（Surface Leakage Current）就足以彻底淹没真实信号！\n解决办法是绘制等电位护环（Guard Ring）：用一根闭合裸铜线（甚至可选择开阻焊窗露铜）把高阻抗输入引脚和焊盘严密包围起来，切记：护环绝不是随便接到 GND，而是接到与该高阻节点电位完全相等的低阻抗缓冲点（例如同相放大器的反相端或电压跟随器输出端）！由于护环与敏感节点之间压差 ΔV ≈ 0 V，根据欧姆定律，漏电流被彻底归零！',
      },
      {
        title: '光耦隔离带与 TVS 泄放地布局红线',
        body: '工业控制卡（如后文 Stage 6 的 SI-V300 联锁报警链）广泛使用光继电器/光耦（如常闭型 TLP4176G、常开型 TLP3215）。布局时所有跨隔离带的光耦、隔离芯片和隔离 DC-DC 模块必须一字排开骑跨在隔离沟正中央，左侧全是干净的系统逻辑域，右侧全是恶劣的现场外部域，严禁任何测试点、丝印（碳黑油墨微弱导电！）或安装孔铜环侵占隔离带！\n对于接口处的 TVS 和 ESD 器件，其泄放电流高达数十安培，TVS 接地脚必须用宽短铜皮配合多颗过孔直接灌入机壳保护地（Chassis GND / PG）或大面积主地，严禁经过细长地线串联绕过敏感模拟电路再回地——否则浪涌一打过来，整片模拟参考地被瞬间抬高十几伏！',
      },
    ],
    cadenceSteps: [
      {
        menuPath: 'Allegro PCB Editor: Setup → Areas → Route Keepout (绘制全层隔离禁布带)',
        detail:
          '在隔离边界（如光耦与隔离电源下方）绘制 Route Keepout / All 区域（宽度 2.5~6 mm），再执行铺铜更新，系统自动在所有导体层切出绝对干净的隔离沟，严防任何走线或动态铜误闯！',
      },
      {
        menuPath: 'CM: Spacing → Net → Net Class-Class (建立原副边强隔离规则)',
        detail:
          '分别将系统侧所有网络归入 CLASS_SYS、现场隔离侧所有网络归入 CLASS_ISO，创建 Class-to-Class 间距规则赋值为 100~200 mil（2.5~5 mm），任何跨界违规即时报错。',
      },
      {
        menuPath: '接口安检带布局: TVS → CMC → 限流电阻 → 芯片一字线性摆放',
        detail:
          '利用 Display → Element 核实接口连接器到 TVS 的走线长度 < 5 mm，且 TVS 焊盘采用“直穿式”布线不留分支；在 Board Geometry / Cutout（如有高压要求）绘制物理隔离铣槽并标注制板说明。',
      },
      {
        menuPath: '精密模拟 Guard Ring 绘制: Add → Line (Etch 层闭合环)',
        detail:
          '在 Etch / Top（及需要时的 Bottom）围绕高阻输入端绘制闭合走线，右键 Assign Net 将其赋予低阻等电位驱动网络（同相端护环接反相端/输出缓冲），同时在正下方内层对应清除无关噪声信号线。',
      },
    ],
    pitfalls: [
      '把共模扼流圈（CMC）下方地平面铺得满满当当：输入端和输出端的噪声直接通过下方连续铜皮电容耦合绕过了共模电感，共模抑制效果直接废掉一半！CMC 正下方及隔离区应局部挖空铜皮。',
      '盲目把单片非隔离 ADC 板子的地平面对半砍断，只用一颗 0Ω 电阻连在角落，却让 8 根数字控制线直接跨过地缝：EMC 辐射测试瞬间爆表，ADC 采样底噪比完整地还差 10 dB！',
      'TVS 管放对了门口位置，但进线先经过 TVS 再绕回连接器附近走了一段平行线才进系统（“受污染线与干净线并行”）：未经防护的脏线把浪涌脉冲直接感性耦合到后面的干净线上，TVS 形同虚设！',
      '在光耦原副边隔离带之间印了长条丝印标线，或让一颗未注意的固定螺丝铜盘探进了隔离区：高压打耐压（Hi-Pot）测试时沿表面打火拉弧直接报废！',
    ],
    practiceTask:
      '设计一个 2 路光耦隔离输入接口局部 Layout（含外部 24V 接插件 → TVS → 限流电阻 → 光耦 → 3.3V 系统侧）：在 Allegro 中用 Route Keepout / All 切出 3 mm 全层隔离带，配置 CLASS_ISO 对 CLASS_SYS 的 100 mil Class-to-Class 间距规则，确保所有光耦骑跨在隔离沟正中央且原副边铜皮零入侵。',
  },

  // =========================================================================
  // STAGE 5: PSpice 仿真基础、DFM 检查与生产出图
  // =========================================================================
  {
    id: 's5-1',
    stageId: 'stage-5',
    code: '5.1',
    title: 'PSpice 实用电路仿真入门（RC 扫频、DCDC 瞬态与 MOS/光耦开关验证）',
    durationMin: 40,
    difficulty: '进阶',
    summary:
      '学会在画板投产前用 OrCAD PSpice 抓出设计缺陷：掌握直流偏置、交流频响扫频（AC Sweep）、时域瞬态（Transient）仿真，验证 RC 滤波器、MOSFET 防反接/开关及光耦时序波形。',
    objectives: [
      '掌握在 OrCAD Capture 中搭建可仿真工程（区分带 PSpice 模型库与普通无模型符号，必放 0 号地 0/CAPSYM）',
      '能独立配置并运行 Time Domain (Transient) 瞬态仿真与 AC Sweep/Noise 交流扫频分析',
      '能够实操验证 RC 滤波器的 -3dB 截止频率与相移、MOS 开关米勒平台与光耦上升/下降延时',
      '学会利用 Parametric Sweep（参数扫描）快速优化限流电阻、RC 缓冲吸收或分压反馈网络',
    ],
    concepts: [
      {
        title: 'PSpice 仿真的三大铁律（为什么新手一点 Run 就报错？）',
        body: '很多人在 OrCAD 里画完原理图直接点 PSpice → Run，立刻满屏红字报错，90% 是踩了以下三个基础规则：\n1) 必须存在名为 0 的仿真参考地（0/CAPSYM 或 0/SOURCE）：普通原理图里常用的 GND、AGND、GND_SIGNAL 符号在 SPICE 引擎眼里只是普通悬浮网络名，SPICE 求解基尔霍夫节点电压方程时找不到零电位参考节点，必然报 ERROR(ORPSIM-15142): Node xxx is floating！\n2) 所有器件必须带 PSpice 模型：建仿真电路必须从 tools\\capture\\library\\pspice\\ 目录调用器件（ANALOG.OLB 里的 R/C/L、SOURCE.OLB 里的 VDC/VAC/VPULSE、EVAL.OLB 或厂商官网下载的 .lib 模型），并且记得把第三方 .lib 文件挂进 Simulation Profile → Configuration Files → Library！\n3) 数值单位不区分大小写，慎防 M 与 MEG 致命乌龙：SPICE 语法诞生于大写年代，1M 代表 1m（毫 = 10⁻³），绝不是兆欧（10⁶）！写 1 兆欧必须写成 1MEG！同时，电阻/电容值后面不要加 Ω 或 F（例如写 10k、100n、4.7u，保持纯净后缀最稳妥）。',
        code: `【SPICE 引擎单位后缀防坑速查表（大小写不敏感!）】
f = 1e-15 (飞)    | p = 1e-12 (皮)    | n = 1e-9  (纳)
u = 1e-6  (微)    | m = 1e-3  (毫!!)  | k = 1e3   (千)
meg = 1e6 (兆!!)  | g = 1e9   (吉)    | t = 1e12  (太)

【高频实用激励源参数设置（SOURCE.OLB）】
1. VPULSE (方波测试 MOS / 光耦开关速度):
   V1=0V, V2=3.3V, TD=10u, TR=10n, TF=10n, PW=50u, PER=100u
2. VAC (RC / RLC 滤波器交流幅频相频扫描):
   ACMAG=1V, ACPHASE=0  --> 在 Probe 中画 dB(V(OUT)) 直接看 -3dB 截止点!
3. RC 一阶低通截止频率校验公式:
   f_c = 1 / (2 * pi * R * C)   例: R=1k, C=100n => f_c ≈ 1.59 kHz`,
      },
      {
        title: '工程四大高价值仿真场景：把板子烧在电脑里',
        body: '硬件工程师不需要拿 PSpice 仿真整颗 FPGA，但以下四类局部电路在投板前花 10 分钟仿一遍，能帮你省掉一次改板费用和两周交期：\n1) RC 抗混叠/去抖滤波器（AC Sweep）：用 VAC=1V 从 10 Hz 扫到 10 MHz（Logarithmic Decade，每十倍频 100 点），用 dB(V(OUT)) 与 P(V(OUT)) 曲线直观读取 -3 dB 带宽与相移余量。\n2) DCDC / LDO 上电浪涌与软启动时序（Transient）：使用 TI/ADI 官网提供的 PSpice 加密/非加密模型（或 PSpice for TI），观察输入热插拔浪涌电流（Inrush Current）、输出过冲、以及多路电源（如 3.3V → 1.8V → 1.0V）的上电单调性与 PGOOD 延时。\n3) PMOS/NMOS 开关与光耦驱动波形（Transient）：工业板卡中常拿光耦或三极管驱动 MOSFET 做电源使能或报警输出。通过 VPULSE 驱动，实测栅极充放电时间、米勒平台持续时间与功耗峰值 P(t) = VDS(t) · ID(t)，及早发现上拉电阻太大导致关断拖尾长达几十微秒、MOS 管烧毁的隐患！\n4) Parametric Sweep（参数扫描）：给上拉电阻阻值设为 {R_PULL}，配合 PARAM 模块扫描 1k, 4.7k, 10k, 47k，一张图叠加对比 4 条波形，一眼选中功耗与边沿速度最佳平衡点。',
      },
      {
        title: '收敛失败（Convergence Error）急救三招',
        body: '做开关电源或带非线性二极管/MOS 模型瞬态仿真时，偶尔会碰到 ERROR(ORPSIM-15138): Convergence problem in transient analysis。无需慌张，三招立解：1) 给理想电感/电容补上真实世界的小寄生参数（电容加 10m Ω ESR 串联电阻，电感加 50m Ω DCR），消除数值无穷大振荡；2) 在 Simulation Settings → Options → Analog Simulation 中勾选 AutoConverge，适当放宽 RELTOL 至 0.005 或减小 Maximum Step Size（例如设为开关周期的 1/50）；3) 上电瞬态勾选 Skip the initial transient bias point calculation (SKIPBP)，让电容电压从 0 V 真实爬坡起振！',
      },
    ],
    cadenceSteps: [
      {
        menuPath: 'OrCAD Capture: File → New → Project → 勾选 Enable PSpice Simulation',
        detail:
          '建立独立仿真工程（存放于 05_sim/ 目录），选择 Create a blank project，避免污染正式投板原理图库。',
      },
      {
        menuPath: 'Place → Part (从 .../library/pspice/ 添加 ANALOG / SOURCE 库) + Place → Ground (选 0/CAPSYM)',
        detail:
          '搭建 RC 滤波或 MOS/光耦开关电路，确保至少放置一个 0 号仿真地，并用 Net Alias 为待测关键节点命名（如 VIN、VOUT、GATE），方便在波形窗精准识别。',
      },
      {
        menuPath: 'PSpice → New Simulation Profile (配置分析类型)',
        detail:
          '时域波形选 Time Domain (Transient)，填好 Run to time（如 5ms）与 Maximum step size（如 1us）；频响扫频选 AC Sweep/Noise、Logarithmic/Decade（10 Hz ~ 10 MHz，100 pts/decade）。',
      },
      {
        menuPath: '工具栏放置探针 (Voltage / Current / Power Marker) → PSpice → Run (快捷键 F11)',
        detail:
          '可在原理图上直接点选节点放电压探针、点选引脚放电流探针（放导线中间不生效，必须点在器件引脚端点！），按 F11 运行并自动弹出 PSpice A/D 波形窗；用 Cursor 光标精确读出 -3dB 频率、上升时间与功耗峰值。',
      },
    ],
    pitfalls: [
      '把 1 兆欧电阻写成 1M：PSpice 把它当成 0.001 Ω（1 毫欧）直接短到地，仿出几千安培电流却百思不得其解！牢记必须写 1MEG。',
      '用普通原理图库（如 DISCRETE.OLB）的电阻或普通 GND 符号搭仿真电路：缺少 PSpice Template 属性与 0 节点参考，根本跑不起来。',
      'Transient 仿真不填 Maximum Step Size：PSpice 默认步长过粗，导致 1 MHz 开关波形或高频振铃被完全采样漏掉，画出一条假平滑直线！',
      '电流探针点在了导线（Wire）上而不是器件引脚（Pin）末端：软件弹出提示 Current markers must be placed on pins，务必对准元件腿最外端点击。',
    ],
    practiceTask:
      '在 05_sim/ 新建 PSpice 仿真工程，搭建一个“3.3V VPULSE 经 100Ω 栅极电阻驱动 NMOS（如 IRF540 或 2N7002），漏极接 12V 与 1kΩ 负载电阻”的开关电路 + 一级 RC 低通滤波（1kΩ + 100nF）：1) 跑 Transient 仿真测出漏极电压上升/下降时间并扫描栅极电阻（10Ω / 100Ω / 1kΩ）观察开关速度变化；2) 跑 AC Sweep 验证 RC 滤波器 -3dB 点是否在 1.59 kHz。',
  },
  {
    id: 's5-2',
    stageId: 'stage-5',
    code: '5.2',
    title: 'Allegro 投板前终检（零 Unrouted/DRC、死铜清理、丝印规避与 DFM）',
    durationMin: 40,
    difficulty: '进阶',
    summary:
      '投板前最后一道也是最值钱的防线！系统演练 Allegro 投板终检全清单：核对 Status 双零指标、清理死铜孤岛与多余过孔、精准调整丝印避让焊盘并完成 DFM 可制造性自查。',
    objectives: [
      '熟练检查 Display → Status 面板，确保 Unplaced=0、Unrouted=0、DRC=0、Out-of-date Shapes=0',
      '掌握清除动态铺铜孤岛（Islands）、悬空线头（Dangling Lines/Vias）和尖锐铜皮碎屑的操作流程',
      '掌握使用 Silkscreen 规避焊盘（Auto Silkscreen 或手动微调）并核对极性、版本号与方向标识',
      '建立完整的投板前 DFM（线宽线距、孔环、阻焊桥、板边间距、器件间距）自查体系',
    ],
    concepts: [
      {
        title: 'Status 终检“四零铁律”：投板前不可妥协的红线',
        body: '打开 Display → Status（快捷键可自定义或直接菜单进入），在点击出光绘之前，面板上以下四项核心状态灯必须全部是绿色且归零：\n1) Unplaced symbols = 0：确认没有遗漏任何器件（包括隐藏在板框外远处的阻容或测试点）。\n2) Unrouted nets = 0 / Unrouted connections = 0：哪怕只剩 1 根微小的 GND 飞线，也可能是某个孤立焊盘完全没接上地！必须逐个点击定位彻底连死。\n3) Out of date shapes = 0：铺铜一旦处于“过期（Out of date）”状态，屏幕上看到的铺铜与实际避让可能脱节，必须点击 Update to Smooth 强制刷新所有层铜皮。\n4) DRC errors = 0（点击 Update DRC 全板重算）：如果确实存在极少数经工程师人工评审确认无害的假报警（例如异形连接器自检重叠），必须通过 Waive DRC 写明豁免理由并复查确认，绝不许带着几十上百个未审红叉盲目投板！',
        code: `【Allegro 投板前 8 步黄金 Check 清单】
[1] Tools → Update DRC                  -> 全板重算 DRC，核查 0 Error
[2] Display → Status                    -> 确认 Unplaced=0, Unrouted=0, Shapes=Smooth
[3] Shape → Delete Islands              -> 逐层清理悬空死铜孤岛 (防天线耦合!)
[4] Tools → Reports → Dangling Lines    -> 清除遗留悬空死线头 (Stub) 与废过孔
[5] Display → Show / Color              -> 逐层检查丝印: 0 压焊盘, 0 盖极性, 标注板名/版本/日期
[6] Setup → Check → Design for Fab/Assy -> 核对最小线宽/线距/焊环/孔壁间距
[7] Tools → Database Check (DBDoctor)   -> 修复潜在数据库碎片与孤立节点
[8] 导出前保存备份 + 核对 3D Canvas     -> 确认定位孔/接插件/高器件零机械干涉`,
      },
      {
        title: '死铜孤岛（Dead Copper）与悬空线头（Dangling Line）的隐蔽危害',
        body: '动态铺铜在芯片密集处或过孔群缝隙中，经常会切出一块块没有接到任何过孔、孤零零悬浮在板面上的“死铜孤岛（Islands）”。这些死铜既不能提供屏蔽（没有接地！），反而在高频信号附近充当寄生电容和二次辐射天线，在过波峰焊或高压耐压测试时还可能成为尖端放电跳火点！同样，布线删改过程中残留的“悬空线头（Dangling Lines / Stubs）”和废过孔不仅破坏高速信号完整性，还会在生产中诱发酸蚀缺陷。投板前必须执行 Shape → Delete Islands（删净所有层孤岛）和 Tools → Reports → Dangling Lines, Via and Antenna Report（逐条点击坐标一键清除所有死线头和废过孔！）。',
      },
      {
        title: '丝印整容规范与工业板必备标注要素',
        body: '一块板卡做得专不专业，拿到实物第一眼看的就是丝印！规范的丝印不仅美观，更决定着后续实验室 Debug 和工厂维修的效率：\n- 绝不压焊盘、尽量不压过孔：丝印白油印在焊盘上会导致虚焊（多数板厂 CAM 会直接暴力削掉压焊盘的丝印，结果你的位号 R108 被削成 10，修板时根本认不出来！）。\n- 统一阅读方向：所有丝印位号只允许“水平从左到右”和“垂直从下到上”两种方向，杜绝上下颠倒。\n- 字号与线宽下限：丝印文字高度 ≥ 0.8 mm（推荐 1.0 mm / 40 mil），线宽 ≥ 0.15 mm（6 mil），太细印出来全是糊的。\n- 板卡“身份证”标注：在空白处清晰标注板卡型号、硬件版本号（如 SI-V300_REV1.2）、设计日期、极性/电压说明（如 24V IN +/-、拨码开关 ON/1-4 定义、LED 功能丝印如 PWR / RUN / ERR / CF3_LED），甚至在板子背面印上核心电源测试点电压标称值！',
      },
    ],
    cadenceSteps: [
      {
        menuPath: 'Allegro PCB Editor: Display → Status → Update to Smooth & Update DRC',
        detail:
          '先点 Update to Smooth 刷新全部动态铜皮，再点 Update DRC 全板重算，确认四项关键计数器全部亮绿归零；若有剩余 Unrouted，点击左侧小方块直接拉出报告定位坐标。',
      },
      {
        menuPath: 'Shape → Delete Islands（全层清理死铜孤岛）',
        detail:
          '在右侧 Options 面板点击 Delete All on Layer 或 Delete All on Design，一键清除所有未接入目标网络的悬空碎铜皮。',
      },
      {
        menuPath: 'Tools → Reports → Dangling Lines, Via and Antenna Report',
        detail:
          '勾选该报告点击 Generate；弹窗中每一行蓝色坐标都可以直接点击自动缩放居中定位到画布上的残留废线头或废过孔，随手删净后重跑报告直至空表！',
      },
      {
        menuPath: '丝印全局整理: Display → Color/Visibility (仅开焊盘、阻焊、丝印与板框)',
        detail:
          '用 Move 命令配合 Find 面板仅勾选 Text 快速拖动规整所有位号，避开焊盘与过孔；也可使用 Manufacture → Silkscreen 生成自动避让后的 Manufacturing / Autosilk_Top 丝印层（注意生成后仍需人工抽查防止字被切碎）。',
      },
      {
        menuPath: 'Tools → Database Check (等同内置 DBDoctor)',
        detail:
          '勾选全部修复项运行数据库完整性检查，清除隐藏的无效图形对象，最后 Ctrl+S 冻结投板版 .brd。',
      },
    ],
    pitfalls: [
      '看到屏幕上没飞线就以为 100% 布通了，忘了看 Display → Status：有时因为之前顺手关了飞线显示（Blank Rats）或者在某个隐藏层存在微小断线，实际还有 3 根 Unrouted，板子回来只能满板飞漆包线！',
      '铺铜被切碎后留下大量锐角细长“铜丝（Slivers）”，板厂蚀刻时铜丝脱落飘在板面上造成邻近走线短路：务必在 Shape → Global Dynamic Params → Void controls 中把 Minimum aperture for gap width 和 Suppress shapes less than 设为合理阈值（如 10~20 mil）！',
      '直接在 Manufacture → Silkscreen 生成 Autosilk 丝印后不检查就出光绘：自动裁剪程序有时会把 C12 削掉一半只剩个 C，或者漏勾选了 Package Geometry / Silkscreen_Top 的极性点，导致贴片时不知道芯片第 1 脚朝哪！',
      '忘了检查板边禁布区与 V-Cut 边缘距离：元件或走线贴板边太近（< 0.5 mm 走线，< 2.0 mm 贴片 MLCC 电容），分板掰开瞬间直接把陶瓷电容掰出微裂纹，上电几个月后短路起火！',
    ],
    practiceTask:
      '对你的测试 .brd 执行完整的 8 步投板前终检：刷新动态铜、运行 Delete Islands、运行 Dangling Lines 报告并清零、整理所有丝印确保 0 压焊盘且添加版本号/接口功能标注、检查 Display → Status 全部亮绿归零并截图留档。',
  },
  {
    id: 's5-3',
    stageId: 'stage-5',
    code: '5.3',
    title: '光绘文件完整输出（Artwork Gerber RS-274X / ODB++、钻孔与装配图）',
    durationMin: 45,
    difficulty: '进阶',
    summary:
      '将辛勤完成的 .brd 设计无损转化为 PCB 工厂和 SMT 产线认得懂的工业标准语言：精通 Gerber RS-274X（274X）层组配置、NC Drill 钻孔/铣槽、IPC-356 测试网表、坐标与 PDF 装配图输出。',
    objectives: [
      '掌握 Gerber RS-274X（274X）格式与精度参数（公制 3:4 或英制 2:5）的配置要点及每张光绘底片的必选图层',
      '正确生成 NC Parameters、NC Drill 钻孔表、NC Route 异形槽孔文件及 Drill Legend 钻孔符号图',
      '学会导出 SMT 贴片必需的 Placement 坐标文件、IPC-D-356 飞针测试网表与高清 PDF 装配图',
      '了解 ODB++ 一键智能交付包的优势及与传统 Gerber 的适用场景对比',
    ],
    concepts: [
      {
        title: '标准 4 层板 Gerber RS-274X 必出 11 张光绘底片清单',
        body: 'PCB 工厂不直接收 .brd（虽然部分快板厂支持直接解析，但极易因版本差异或铜皮规则解析偏差出事故，正规硬件工程师永远自己出光绘并用 CAM 核对后再发厂！）。最通用的工业标准是 Gerber RS-274X（内嵌光圈表，告别老旧 274D 缺光圈的悲剧）。每张光绘（Film）本质上是把 Allegro 里指定的几个 Class/Subclass 图层叠在一起拍一张黑白照。以经典 4 层板为例，必须完整输出以下 11 张底片（6 层板多 L3/L4 两张内层铜皮）：',
        code: `【4 层板标准 Gerber RS-274X 光绘 Film 组成表】
Film 名称      | 必选 Allegro Class / Subclass 组合
---------------+-----------------------------------------------------------------------
L1_TOP.art     | Etch/Top + Pin/Top + Via Class/Top + Board Geometry/Design_Outline(可选)
L2_GND.art     | Etch/GND02 + Pin/GND02 + Via Class/GND02   (正片正像!)
L3_PWR.art     | Etch/PWR03 + Pin/PWR03 + Via Class/PWR03
L4_BOT.art     | Etch/Bottom + Pin/Bottom + Via Class/Bottom
SOLD_TOP.art   | Pin/Soldermask_Top + Via Class/Soldermask_Top* + Package/Board Soldermask_Top
SOLD_BOT.art   | Pin/Soldermask_Bottom + Via Class/Soldermask_Bottom* + Package/Board Soldermask_Bottom
PAST_TOP.art   | Pin/Pastemask_Top + Package Geometry/Pastemask_Top   (SMT 钢网顶层!)
PAST_BOT.art   | Pin/Pastemask_Bottom + Package Geometry/Pastemask_Bottom
SILK_TOP.art   | Package Geometry/Silkscreen_Top + Ref Des/Silkscreen_Top + Board/Silkscreen_Top
SILK_BOT.art   | Package Geometry/Silkscreen_Bottom + Ref Des/Silkscreen_Bottom + Board/Silkscreen_Bottom
OUTLINE.art    | Board Geometry/Design_Outline + Board Geometry/Cutout (外形与铣槽!)

*注: 常规板要求“过孔盖油(Via Tenting)”，因此 SOLD_TOP/BOT 中通常不勾选 Via Class/Soldermask!
     若需过孔开窗做测试点，则单独给该过孔焊盘加 Soldermask 或勾上对应项。`,
      },
      {
        title: '光绘与钻孔精度铁律：严防错位与缩水',
        body: '发给板厂后最可怕的故障之一，就是“钻孔和焊盘对不齐，整张钻孔图放大了 10 倍或者偏到十万八千里外”！根源在于 Artwork 光绘单位/精度 与 NC Drill 钻孔单位/精度 不一致，或者忘了关掉零抑制混乱配置。\n绝对安全黄金配置：\n- 如果你的 .brd 是 Millimeter（毫米）单位：Artwork 格式选 Gerber RS274X，Integer places = 3，Decimal places = 4（或 3:5），Suppress 勾选 Leading zeroes，Coordinates 选 Absolute；NC Parameters 同样选 Metric，Integer = 3，Decimal = 4（3:4），勾选 Enhanced Excellon format！\n- 如果 .brd 是 Mils（英制）单位：Artwork 与 NC Drill 统一选 2:5（2 位整数 5 位小数）。\n同时在每一张 Film 的参数里，必须把 Undefined line width 设为 0.15 mm（或 6 mil）——防止你画的 0 线宽板框或丝印在出图时隐身消失！',
      },
      {
        title: '除了 Gerber，专业交付包还必须含哪 4 样文件？',
        body: '1) NC Drill（.drl）与 NC Route（.rou，如有槽孔）：包含所有镀铜孔（PTH）与非镀铜安装孔（NPTH），务必在 NC Drill 对话框勾选 Separate files for plated/non-plated holes，防止工厂把非金属螺丝孔误镀铜短接！\n2) IPC-D-356 电气测试网表（Export → IPC 356）：PCB 厂用来做飞针测试/治具开短路终检的金标准基准网表！有了它，工厂不是盲测 Gerber 连通性，而是拿你原始电路逻辑去校验实物板开短路，能抓出 CAM 处理失误！\n3) SMT 坐标文件（Export → Placement）：输出每个元件的 RefDes、X/Y 原点坐标、旋转角度（Rotation）、顶/底层（Top/Bottom）与封装名，贴片机编程必备。\n4) 高清 PDF 装配图（Assembly Drawing）与制板说明（Readme/Fab Drawing）：装配图展示 1:1 实体框与器件中心位号（顶底各一页，底层镜像查看），制板说明写明板厚、层叠顺序、铜厚、阻焊颜色、表面工艺（无铅喷锡 HASL / 沉金 ENIG）、过孔盖油/塞油及阻抗控制清单。',
      },
    ],
    cadenceSteps: [
      {
        menuPath: 'Allegro PCB Editor: Manufacture → NC → NC Parameters & NC Drill (输出钻孔)',
        detail:
          '先在 NC Parameters 确认单位与光绘一致（如 Metric 3:4）、勾选 Enhanced Excellon；再打开 NC Drill 勾选 Auto tool select、Repeat codes、Separate files for plated/non-plated，点击 Drill 生成 .drl 文件；若有长圆槽孔，额外运行 Manufacture → NC → NC Route。',
      },
      {
        menuPath: 'Manufacture → NC → Drill Legend (生成钻孔符号统计表，可选加入制板图)',
        detail:
          '在板框外空白处放置钻孔符号汇总表（自动统计各类孔径、数量、PTH/NPTH 属性与公差），方便板厂人工复核。',
      },
      {
        menuPath: 'Manufacture → Artwork (输出 Gerber RS-274X)',
        detail:
          '在 General Parameters 页签选择 Gerber RS274X，设置 Format 3:4（公制）或 2:5（英制）；切回 Film Control 页签，右键配置好全部 11+ 张底片的图层，将每张 Film 的 Undefined line width 设为 0.15 mm，勾选 Select all 点击 Create Artwork 并检查弹窗无 ERROR。',
      },
      {
        menuPath: 'File → Export → IPC 356 & File → Export → Placement',
        detail:
          '分别导出飞针测试网表 .ipc 和 SMT 坐标文件 .txt（Placement Origin 选 Body Center 或 Symbol Origin，与建库原点规范一致！）。',
      },
      {
        menuPath: 'File → Export → ODB++ (22.1/23.1 内置，17.4 需装 ODB++ Inside 插件)',
        detail:
          '对于大厂（深南/兴森/富士康等）或高速复杂板，推荐额外输出一份 ODB++ 压缩包，它自带叠层、网表、元件属性、钻孔与全部图层，彻底杜绝层序和孔表搞反！',
      },
    ],
    pitfalls: [
      '把 Undefined line width 保持默认的 0.000：结果画板框时线宽默认是 0，导出 OUTLINE.art 后是一张彻底的空白图，板厂根本不知道你的板子外形多大！',
      '输出内电层（GND/PWR）时把 Plot Mode 选成了 Negative（而你实际上画的是正片动态铜皮），或者反过来：直接导致整张铜皮黑白反转、全板短成一块铁板！正片设计全选 Positive。',
      '阻焊层（Soldermask）随手勾上了 Via Class / Soldermask_Top/Bottom：满板几百个过孔全部开窗露铜，过波峰焊或手焊时到处吸锡连锡，BGA 底下更是灾难！常规过孔默认盖油，不勾 Via Soldermask。',
      '忘了勾 Separate files for plated/non-plated holes 且钻孔表未标注 NPTH：板厂把固定外壳用的非金属定位孔全部沉铜导通，金属螺丝一拧进去把邻近信号短到外壳。',
    ],
    practiceTask:
      '在你的测试 .brd 中按规范配置完整 Artwork 光绘层组（保存配置模板 film_setup.txt 供以后一键复用），输出全部 Gerber RS-274X 文件、分离式 PTH/NPTH NC Drill 钻孔文件、IPC-356 测试网表和 SMT Placement 坐标文件到 04_pcb/artwork/ 目录，并打开 photoplot.log 核实 0 Error。',
  },
  {
    id: 's5-4',
    stageId: 'stage-5',
    code: '5.4',
    title: 'CAM350 / 嘉立创 DFM 核图、拼板（V-Cut / 邮票孔）与 SMT 交付包整理',
    durationMin: 35,
    difficulty: '实战',
    summary:
      '永远不要把刚吐出来的 Gerber 直接打包扔给板厂！学会用 CAM350 / 嘉立创 DFM 进行出厂前独立复检，掌握 V-Cut 与邮票孔拼板规范，并输出一线大厂水准的 PCBA 交付包。',
    objectives: [
      '能够独立用 CAM350 或嘉立创 DFM 导入全套 Gerber 与钻孔，核查层对齐、阻焊桥、孔壁距与丝印压盘',
      '掌握 SMT 贴片拼板工艺：工艺边（Break-away Rail）、Mark 点（Fiducial）、定位孔及 V-Cut vs 邮票孔选型',
      '能够整理一份零歧义、让 PCB 厂和 SMT 厂零电话追问的完整生产交付压缩包',
      '熟悉表面处理工艺选型（有铅/无铅喷锡 HASL、沉金 ENIG、OSP）对 BGA 与工业可靠性的影响',
    ],
    concepts: [
      {
        title: 'CAM 独立核图六必查：模拟工厂视角抓出最后一颗雷',
        body: '在 Allegro 内部看自己的图永远自带“作者滤镜”，换一个完全独立的 CAM 工具（CAM350 或免费国产神器 嘉立创 DFM）重新导入所有 .art 和 .drl 文件，能瞬间暴露 99% 的出图配置失误！导入后严格执行六必查：\n1) 板框与钻孔精确重合度：叠开 L1_TOP、OUTLINE 与 NC Drill，放大检查每个过孔、BGA 焊盘和安装孔是否严丝合缝落在铜盘正中（如果孔图飞到远处或缩成一团，就是 3:4 与 2:5 精度不匹配！）。\n2) 阻焊开窗（Soldermask）核查：叠开 L1_TOP 与 SOLD_TOP，确认所有焊盘都有阻焊开窗、所有普通过孔没有误开窗、细间距 QFP/BGA 焊盘之间存在 ≥ 0.08 mm 绿油阻焊桥。\n3) 钢网层（Pastemask）核查：叠开 L1_TOP 与 PAST_TOP，核实表贴焊盘都有钢网开窗、通孔插针没有误开钢网、QFN 散热焊盘已做田字格分窗！\n4) 丝印核查：确认没有丝印盖住焊盘，Pin 1 极性点与二极管阴极线清晰无缺损，底层丝印从板底看是正向可读（从顶视透视看呈镜像属正常！）。\n5) 内层铜皮极性与隔离沟：核实正片内层所有电源分割完整、光耦/网口隔离带全层彻底净空。\n6) 最小线宽/线距/环宽/板边铜距扫描：一键跑 DFM 规则分析，消除 < 3.5 mil 碎铜、过孔破环或铜皮距板边 < 0.3 mm 隐患。',
      },
      {
        title: 'SMT 拼板规范：V-Cut vs 邮票孔、工艺边与光学 Mark 点',
        body: '当单板尺寸过小（< 50 mm × 50 mm）、外形不规则，或者边沿密布悬伸器件影响 SMT 贴片机皮带夹持时，必须做拼板（Panelization）并加 5 mm 宽工艺边（Break-away Rail）：\n- V-Cut（V 型槽）：适合规则矩形板、直边对接；拼板间隙 0 mm，残厚约总板厚 1/3。铁律：V-Cut 线两侧至少 1.5~2.0 mm 内严禁放置脆性 MLCC 陶瓷电容（极易在掰板/分板机受力时内裂短路！）及高大元件；V-Cut 只能拉通直线，不能中途拐弯！\n- 邮票孔（Stamp Holes / Mouse Bites）：适合异形板、弧形边或板边有伸出连接器（如 USB/RJ45 突出板框）的情况。典型参数：相邻子板铣槽间距 1.6~2.0 mm，连接桥宽 2.5~3.5 mm，桥上打 4~5 颗直径 0.5~0.6 mm、中心距 0.8~1.0 mm 的非金属化圆孔，且孔中心微微向板内缩 0.1 mm 避免掰断后毛刺突出外形。\n- 光学基准点（Fiducial / Mark 点）与定位孔：每张拼板的工艺边对角至少放 3 个（非对称防呆！）光学 Mark 点（实心铜圆直径 1.0 mm，阻焊开窗直径 2.0 mm，周围 3 mm 净空无铜无丝印），外加 4 角直径 2.0 mm 的非金属定位孔；若板上有 0.4 mm 细间距 QFP 或 BGA，还需在该芯片对角放置 2 个局部 Mark 点！',
        code: `【工业级 PCBA 生产交付包目录结构（直接打包为 ZIP 发厂）】
PRJ_SI_V300_REV1P2_20261205_RELEASE.zip
├── 01_PCB_Gerber/
│   ├── L1_TOP.art ... OUTLINE.art       # 全套 RS-274X 光绘
│   ├── drill_pth.drl, drill_npth.drl    # 分离式钻孔 + 槽孔 .rou
│   ├── board_ipc356.ipc                 # 飞针测试电气基准网表
│   └── PCB_Fab_Note_Readme.txt          # 工艺说明: 层数/叠层/板厚/铜厚/沉金ENIG/阻抗表
├── 02_SMT_Assembly/
│   ├── SI_V300_REV1P2_BOM.xlsx          # 含位号/料号MPN/品牌/封装/用量/DNP标记
│   ├── SI_V300_REV1P2_PickPlace.csv     # 单位明确(mm)、原点明确(中心)的贴片坐标
│   ├── Assembly_Top_Bottom.pdf          # 1:1 高清丝印+装配对照图 (标明特殊工艺件)
│   └── SMT_Special_Note.txt             # 重点极性件/不贴件(DNP)/后焊插件清单
└── 03_Reference/
    └── SI_V300_REV1P2_SCH.pdf           # 加密或受控原理图供测试/质量备查`,
      },
      {
        title: '表面处理工艺怎么选？喷锡（HASL）vs 沉金（ENIG）',
        body: '下板单时板厂会让你选表面处理工艺：\n- 无铅喷锡（Lead-Free HASL）：便宜、焊锡润湿性极好，适合常规 2/4 层板与以插件、SOIC、0603/0805 为主的低成本板；缺点是表面平整度差，严禁用于 BGA（如 FGG484）和 0.4 mm 超细间距 QFN/QFP，否则喷锡厚薄不均导致贴片焊球大面积架空虚焊！\n- 化镍沉金（ENIG，俗称沉金）：表面极度平整、抗氧化寿命长（可存放半年以上）、耐多次回流焊、接触电阻低，是 BGA、高速多 FPGA 工业板卡和金手指连接器的绝对标准配置！常规厚度选 1~2 μ" 沉金（插拔金手指则选耐磨镀硬金 Hard Gold）。',
      },
    ],
    cadenceSteps: [
      {
        menuPath: 'CAM350: File → Import → AutoImport (指向 04_pcb/artwork 目录)',
        detail:
          '一键自动识别导入所有 .art 与 .drl 文件；若钻孔比例异常，进入 File → Import → Drill Data 手动把格式精度对齐为与 Allegro 一致的 Metric 3:4 或 Imperial 2:5。',
      },
      {
        menuPath: '嘉立创 DFM (免费高效替代): 打开软件 → 直接拖入 Gerber 压缩包或 .brd',
        detail:
          '利用自带的一键 DFM 隐患分析，重点核验开短路检查、最小间距、阻焊桥、孔环大小与 3D 渲染仿真图（极其直观地发现丝印裁切、阻焊漏开窗与器件极性问题！）。',
      },
      {
        menuPath: '核对 SMT 坐标与 BOM 一致性 (DFM 装配分析 / Excel 核对)',
        detail:
          '把导出的 BOM 与 Pick-and-Place 坐标同时导入嘉立创 DFM 装配预览，检查每一个器件（特别是二极管、电解电容、QFN、连接器）的虚拟贴片方向与 Pin 1 是否与丝印 100% 吻合，提前拦截 90% 的 SMT 贴反事故！',
      },
      {
        menuPath: '编写 PCB_Fab_Note_Readme.txt 并归档至 06_release/',
        detail:
          '逐项写明：成品板厚（1.6mm ±10%）、层叠顺序与阻抗控制要求（如 50Ω±10%、90Ω±10%、100Ω±10%）、内外层铜厚、表面处理（ENIG 沉金 2u"）、阻焊绿油/白丝印、过孔处理（塞油/盖油）、拼板方式与 IPC-6012 Class 2（工业/高可靠可选 Class 3）。',
      },
    ],
    pitfalls: [
      '发给 SMT 厂的 BOM 里忘了把测试点（TP）、定位孔（MH）、散热片和空贴电阻（DNP）区分清楚：贴片厂以为漏料停线追问，或者把你标注预留兼容用的 0Ω 空贴电阻全给你焊上，直接造成两路电源短路！',
      '贴片坐标文件导出后不验证旋转角度零位定义：不同封装建库时 Pin 1 初始朝向各异（有的朝左上、有的朝左下），如果不配合 DFM 仿真核对装配图，贴片机批量把整板 500 颗 IC 全部转偏 90° 贴坏！',
      '含 484-ball BGA 的 6 层板为了省几十块钱打样费选了“无铅喷锡”：回流焊后 BGA 底下随机虚焊 5~6 颗球，调试半个月查不出原因，最后 X-Ray 一照全部返工报废！',
      '把陶瓷 MLCC 电容平行贴着 V-Cut 分板边摆放：工厂分板掰开时板材受弯矩应力，电容内部陶瓷介质瞬间暗裂，出厂测试完好，发到客户现场运行一个月突然冒烟烧板！',
    ],
    practiceTask:
      '将上一节导出的全套 Gerber 与钻孔压缩后导入嘉立创 DFM（或 CAM350），执行完整六项核查（叠层对齐、阻焊桥、钢网开窗、丝印避让、钻孔对齐、3D 渲染）；随后按标准目录整理出一份包含 01_PCB_Gerber、02_SMT_Assembly、PCB_Fab_Note_Readme.txt 的规范交付 ZIP 包放入 06_release/。',
  },

  // =========================================================================
  // STAGE 6: 硬件上电 Debug 与工业板卡排障实战
  // =========================================================================
  {
    id: 's6-1',
    stageId: 'stage-6',
    code: '6.1',
    title: '新板首次上电铁律（镜检 → 静态阻值 → 限流源上电 → 逐级起电）',
    durationMin: 40,
    difficulty: '实战',
    summary:
      '拿到新回来的第一块 PCBA 千万别急着插大功率电源！建立老练硬件工程师的“首板上电四步救命流程”，把可能瞬间冒烟炸毁几千元 FPGA/模块的致命隐患扼杀在上电前。',
    objectives: [
      '掌握回板后“不急通电、先做显微镜目检”的重点排查清单（极性件、细间距连锡、立碑、漏贴）',
      '熟练执行全板所有电源轨对地静态电阻与二极管档压降排查，建立正常阻值参考基准表',
      '掌握程控可调限流电源（CC/CV）的电压与限流阈值设定技巧，学会通过静态电流与热成像捕捉微短路',
      '学会按电源树顺序“先电源、后时钟复位、再烧录外设”逐级验证每一条轨的电压精度与上电时序',
    ],
    concepts: [
      {
        title: '首板上电“四步救命铁律”：宁慢十分钟，不烧第一板',
        body: '实验室里最贵的一缕青烟，就是新板到手直接插上原装 24V/10A 适配器“啪”一声炸飞主芯片。无论多赶进度，新回来的每一块首板都必须严格走完这四步：\n- 第一步：显微镜外观全面目检（Visual Inspection）：先核对所有有极性器件——电解电容、钽电容、二极管/TVS、LED、IC 的 Pin 1 圆点是否与装配图 100% 一致；再用体视显微镜扫视所有 0.4/0.5 mm 细间距 QFP/QFN、连接器插针和 0402 阻容，抓出连锡桥接、立碑、锡珠、歪针与本应 DNP 空贴却被误焊的跳线电阻！\n- 第二步：冷态（断电）全电源轨对地阻值体检：用万用表电阻档（及二极管档）逐一测量主输入口（如 +24V、+12V）和每一路二级电源轨（+5V、+3.3V、+1.8V、+1.0V_CORE）对 GND 的静态阻值，并顺手测相邻电源轨之间的互阻（防相邻引脚连锡把 12V 灌进 3.3V！）。注意：核心低压大电流轨（如多 FPGA 的 1.0V VCCINT）由于芯片内部漏电和海量去耦电容并联，正常冷态阻值可能只有十几欧姆到几十欧姆，切忌误判为短路；但若接近 0~2 Ω，则必有硬短路！\n- 第三步：限流可调直流电源“试探性上电”：绝不用无保护适配器！使用实验室双路可调稳压电源，先将电压设为标称值，电流限流（Current Limit / OCP）保守设在预期空载静态电流的 1.5~2 倍（例如小板先设 0.2A~0.5A，大工业多 FPGA 板先设 0.5A~1.0A）。合闸瞬间眼睛死盯电源面板的电流表和 CV/CC 指示灯——一旦掉入 CC 恒流保护且电压被拉死，立刻断电！同时用红外热像仪（或手指背轻触探测）迅速锁定局部发烫元凶。\n- 第四步：逐级电源树核验（Voltage → PGOOD → Clock → Reset）：静态电流正常后，按供电层级从入口到末端逐一实测各电源轨电压精度（通常要求 ±2%~±3% 以内）、检查每路 DCDC 的 EN 使能和 PGOOD 状态信号、用示波器确认主晶振已稳定起振、复位信号 RST_N 正常释放拉高，最后再连接 JTAG 仿真器烧录代码！',
        code: `【新板首检冷态体检记录表模板（每块首板必记，后续修板极宝贵基准!）】
电源轨网络     | 预期冷态阻值 | 红表笔GND/黑表笔轨(二极管档) | 实测上电电压 | 纹波 Vpp | 状态
---------------+--------------+------------------------------+--------------+----------+------
+24V_IN        | > 10 kΩ      | 0.55 ~ 0.65 V (TVS/体二极管) | 24.02 V      | < 50 mV  | OK
+5V0_SYS       | > 1 kΩ       | 0.45 ~ 0.60 V                | 5.01 V       | < 25 mV  | OK
+3V3_SYS       | 200 Ω ~ 5 kΩ | 0.40 ~ 0.55 V                | 3.305 V      | < 18 mV  | OK
+1V8_AUX       | 150 Ω ~ 2 kΩ | 0.35 ~ 0.50 V                | 1.802 V      | < 15 mV  | OK
+1V0_FPGA_CORE | 15 Ω ~ 150 Ω | 0.20 ~ 0.40 V (大核正常偏低) | 1.003 V      | < 12 mV  | OK`,
      },
      {
        title: '“烧机大法（电流注入法）”精准抓捕隐藏短路点',
        body: '当冷态测出 +3V3_SYS 对地阻值仅 0.3 Ω（硬短路），板上却并联了 80 颗去耦电容和 12 颗芯片，难道要一颗颗全拆下来排查吗？绝对不用！工程上最高效的绝招是可控低电压大电流热成像法：先确认这路轨上最低耐压芯片的电压（3.3V 轨就绝不能超过 3.3V，甚至设 1.0V~1.5V 更安全！），把直流电源调至 1.0V / 1.0A~2.0A 限流，正负鳄鱼夹直接夹在 3.3V 和 GND 测试点上通电。由于短路点电阻集中了绝大部分焦耳热 P = I²R，不到 3 秒钟，红外热像仪画面里那颗击穿的 MLCC 电容或连锡芯片脚就会像黑夜里的灯泡一样爆亮发光！若无热像仪，在板面轻喷一层酒精或涂松香烟雾，最先瞬间蒸发融化的那颗器件就是元凶！（警告：切忌对 1.0V 核电注入超过 1.0V 的电压，否则没坏的 FPGA 会被你亲手烧死！）',
      },
      {
        title: '电源隔离磁珠/0Ω 跨接电阻：为自己留好“分段断电”后路',
        body: '老练的硬件工程师早在画原理图阶段，就会在每一路核心 DCDC 输出端到负载域之间预留一颗 0Ω 隔离开关电阻（或大电流磁珠/焊盘跳线桥）。这样做在首板上电时简直如神助：首次上电前先拆掉负载侧 0Ω 电阻，单独给 DCDC 电源空载上电，确认 1.0V/1.8V/3.3V 全部精准达标、无过冲飙压后，再焊回 0Ω 电阻接入几千块钱的 FPGA 负载！就算某天电源轨真短路了，吹掉一颗 0Ω 电阻瞬间把故障一分为二，立刻锁定是“电源前级坏”还是“后级负载坏”！',
      },
    ],
    cadenceSteps: [
      {
        menuPath: '准备调试双图: OrCAD 原理图 PDF + Allegro 智能装配视图 (或双屏打开 .dsn/.brd)',
        detail:
          '调试桌必备两样电子工具：支持搜索位号和网络高亮的 OrCAD/Allegro 工程（开启 Cross-Probing 点原理图看 PCB 位置），以及上一节导出的测试点分布图。',
      },
      {
        menuPath: 'Step 1 & 2: 体视显微镜全板扫描 → 万用表 Ω 档与二极管档测所有电源轨',
        detail:
          '特别核查钽电容色带端是否为正极、LTM4657/FPGA 周边 0402 电容有无锡珠桥接；测量时注意大电容充电过程会导致阻值从小往大缓慢爬升，待读数稳定后记入基准表。',
      },
      {
        menuPath: 'Step 3: 直流限流电源设为 标称电压 + 保守限流 (如 0.5A) → 接通电源观察电流',
        detail:
          '接通电源后 1 秒内紧盯电流与电压显示，确认稳定在 CV 恒压模式且无异常发热点；若为多级电源卡，记录整板空载静态功耗并与理论估算值对比。',
      },
      {
        menuPath: 'Step 4: 逐级点测电压 → 示波器抓上电单调性与时钟/复位波形',
        detail:
          '用万用表记录全板所有电源轨电压并对比手册容差；用示波器 4 通道单次触发（Single Trigger）抓取 3.3V/1.8V/1.0V 上电时序曲线，确认上升沿平滑单调无回勾、无过冲超标。',
      },
    ],
    pitfalls: [
      '测冷态阻值时看到 1.0V 轨只有 30 Ω 吓得不敢上电，或者看到 +24V 刚碰上去显示 50 Ω 然后飞快跳到 200 kΩ 误判短路：前者是大型 FPGA/MPU 内核正常低静态电阻，后者是大容量输入电解电容被万用表电池充电的正常瞬态现象！',
      '新板首次上电直接插上 24V/15A 的工业大电源开关箱：一旦有一颗电容贴反或焊锡桥接，瞬间几十安培大电流直接把内层 PCB 铜皮烧成碳化焦黑洞，整块昂贵的 6 层板直接报废！',
      '热拔插 JTAG 下载器或调试线缆（尤其是两台设备未共地、各自插在不同市电插座时）：两地之间存在几十伏 Y 电容漏电浮地压差，带电一碰瞬间打穿 FPGA 的 JTAG IO 脚（TCK/TMS 对地阻值直接跌到几欧姆）！',
      '忘了检查板子上电前的跳线帽与拨码开关状态：比如把主从模式或电源选择跳线帽插错，直接把外部 5V 和内部 3.3V 短到了一起。',
    ],
    practiceTask:
      '拿手头任意一块开发板或工业单板，模拟真实首板体检流程：不插电先用万用表电阻档和二极管档完整测量并记录所有主要电源轨（如 5V / 3.3V / 1.8V / Core）的对地阻值与正反向压降，绘制出你的《冷态体检基准表》；再用可调限流电源设定 200~500 mA 限流上电，核验各级电压精度并记录空载电流。',
  },
  {
    id: 's6-2',
    stageId: 'stage-6',
    code: '6.2',
    title: '万用表与示波器排障秘籍（0.64V ESD 旁路、短地弹簧测纹波与总线抓取）',
    durationMin: 45,
    difficulty: '实战',
    summary:
      '仪器用不对，测出来的全是假象！传授硬件老兵压箱底的实测绝技：识破万用表在板二极管档 0.64V ESD 寄生旁路假象、用短地弹簧精准测出真实电源纹波，以及高效抓取 SPI/JTAG/时钟异常波形。',
    objectives: [
      '彻底理解万用表二极管档“红黑表笔反接（红接 GND、黑测引脚）测芯片内部 ESD 钳位二极管 ~0.64V”的底层原理及误判陷阱',
      '掌握电源纹波（Ripple & Noise）的黄金测试四要素（20 MHz 带宽限制、AC 耦合、1X 探头、短地弹簧）',
      '能够一眼识别探头长鳄鱼夹接地引入的假振铃与假纹波，精准分辨真实开关噪声与示波器底噪',
      '熟练配置示波器边沿/脉宽/总线触发，高效抓取时钟起振、SPI 通信、JTAG 与偶发毛刺故障',
    ],
    concepts: [
      {
        title: '万用表在板排障神技与“0.64V ESD 旁路”真相',
        body: '数字万用表的二极管档是修板查“芯片是否烧毁、BGA 是否虚焊开路”的超级透视眼！现代几乎所有 CMOS 芯片（MCU/FPGA/PHY/光耦逻辑侧）的每个 IO 引脚内部，都集成了一对向 GND 和 VDD 钳位的 ESD 保护二极管。断电状态下，把红表笔接 PCB 的 GND，黑表笔点测任意 IO 引脚（注意：数字表二极管档红表笔输出正电压、黑表笔为负！）：\n- 正常导通压降约 0.45 V ~ 0.72 V（典型值约 0.60~0.64 V）：说明该引脚通过芯片内部下管 ESD 硅二极管可靠连到了芯片硅片，BGA 焊球没虚焊、走线没断路、该脚也没对地击穿！\n- 读数 OL（开路无穷大）：说明走线断了、串联电阻开路，或者 BGA 焊球虚焊根本没连上芯片！\n- 读数 < 0.15 V 甚至 0.00 V：说明该引脚内部 ESD 已被静电/过压打穿对地短路！\n但这里暗藏一个无数人踩坑的“0.64V 在板测量假象”：当你用二极管档在板测量一颗贴片 LED、普通二极管或光耦时，测出来的 0.64 V 压降未必是这颗 LED/光耦本身的导通压降！因为 LED 正向压降高达 1.8~3.0 V（白/蓝/绿 LED 甚至超出了很多万用表二极管档的开路测试电压，直接显示 OL！），而如果你测的方向刚好顺着并联在网络上的芯片内部 ESD 二极管或并联保护管形成旁路，万用表显示的 0.64 V 其实是芯片 ESD 的压降，让你误以为“LED 没坏”或“光耦没开路”！铁律：在板测电阻、二极管、LED 读数反常时，必须结合原理图排查所有并联支路（尤其是芯片 ESD 二极管），必要时焊起一端脱离电路（孤立测量）一锤定音！',
        code: `【在板二极管档排障（红笔接 GND，黑笔测被测引脚）速查结论】
实测压降值      | 物理含义与大概率定位
----------------+------------------------------------------------------------
0.45 ~ 0.72 V   | 正常硅 PN 结压降 (CMOS IO 内部对地 ESD 二极管完好，通路正常)
0.20 ~ 0.38 V   | 正常肖特基二极管 / 低压大核芯片(如 1.0V FPGA Core) 特征压降
0.00 ~ 0.10 V   | 严重击穿短路 (ESD 打穿 / 焊锡桥接 / MLCC 击穿)
OL (溢出开路)   | 走线断路 / 串联阻容未焊 / BGA 虚焊 / 隔离光耦无对地 ESD 支路
[高危陷阱提醒]  | 测 2.0V 红/绿 LED 或高阻支路若读到 ~0.64V，极可能是同网络
                | 另一颗 IC 的对地 ESD 二极管或 TVS 形成的寄生旁路，切勿误判!`,
      },
      {
        title: '示波器测电源纹波四铁律：扔掉长地线鳄鱼夹！',
        body: '把 10 cm 长的探头黑色鳄鱼夹随便夹在板卡边缘的螺丝孔上，测出来的 3.3V 电源纹波高达 180 mVpp，吓得团队以为 DCDC 坏了准备改板——这其实是硬件界最经典的测量伪影乌龙！长地线鳄鱼夹和探针构成一个十几平方厘米的环形接收天线，把周围 DCDC 电感的开关磁场全部耦合成了虚假的高频毛刺！\n精准测量电源纹波的四大工业标准铁律：\n1) 拆掉长鳄鱼夹，换上短地弹簧（Ground Spring）：把探针尖和弹簧顶直接点在同一颗输出滤波电容的正负两极焊盘上，把测量环路面积压到 < 10 mm²！\n2) 开启示波器 20 MHz 硬件带宽限制（BW Limit = 20 MHz）：滤除与电源纹波无关的高频数字串扰与示波器前端宽带白噪声（业内数据手册标称纹波均在 20 MHz 带宽下定义）。\n3) 使用 1X 衰减档探头（而非 10X！）：10X 探头会把微弱的 15 mV 纹波再衰减 10 倍变成 1.5 mV，直接淹没在示波器自身底噪里再放大 10 倍显示，底噪虚高数倍！\n4) 耦合方式设为 AC 交流耦合（滤掉直流偏置，把垂直刻度打到 10 mV/div 或 20 mV/div 放大看清细节），若要看负载跳变瞬态跌落（Load Transient）则改用 DC 耦合加垂直 Offset 偏移。',
      },
      {
        title: '时钟、复位与 SPI/JTAG 抓波技巧',
        body: '用示波器查数字故障讲究“快准狠”：\n- 测有源/无源晶振：切记必须切回 10X 高阻低容探头（1X 探头输入电容高达 50~100 pF，一碰无源晶振的 XI/XO 引脚直接把晶振拉停振！）；优先测晶振输出端 XO（驱动端），避免干扰敏感的输入端 XI。\n- 抓上电复位与 SPI/I2C/JTAG 偶发错误：善用示波器的 Normal / Single 单次触发、下降沿触发（如抓看门狗异常拉低 RST_N 或抓取上电瞬间 SPI Flash 读 ID 的前 1 ms 波形），把存储深度（Memory Depth）拉满到 10M+ pts，先一网打尽抓下长时窗，再放大时间轴逐比特解码核对 CS_N、SCK、MOSI、MISO 的建立/保持时间与电平幅度！',
      },
    ],
    cadenceSteps: [
      {
        menuPath: '实验台工具 1: 数字万用表切至 二极管/蜂鸣档',
        detail:
          '断电后红表笔固定夹紧主 GND，黑表笔逐个点测待查芯片引脚或连接器针脚，与同型号好板（Golden Board）或同芯片对称通道对比压降，30 秒定位虚焊或 ESD 击穿引脚。',
      },
      {
        menuPath: '实验台工具 2: 示波器通道设置 → 1X 探头 + AC 耦合 + 20MHz 带宽限制',
        detail:
          '拔掉探头帽钩与鳄鱼夹，套上随箱附赠的金属短地弹簧，针尖抵住电源输出陶瓷电容正端、弹簧抵住同一颗电容负端，刻度调至 10~20 mV/div，时基对准开关周期（如 2 us/div）读取真实纹波峰峰值 Vpp。',
      },
      {
        menuPath: '实验台工具 3: 示波器多通道抓取 SPI / JTAG / 上电时序',
        detail:
          '全部探头拨回 10X 档（带宽 ≥ 100~300 MHz），CH1 接 CS_N（或 TCK / 上电触发主轨）设为 Trigger 源，选择 Single 单次触发，按动板卡复位或上电，抓捕完整瞬态数字帧并核对高电平是否达到 3.3V、低电平是否彻底拉到 < 0.3V、边沿有无过冲回勾（Non-monotonic Edge）。',
      },
      {
        menuPath: '进阶触发: 欠幅脉冲触发 (Runt) / 脉宽触发 (Pulse Width)',
        detail:
          '遇到系统偶尔几小时莫名复位或报警线误触发时，将示波器挂在 RST_N 或 PG 线上设置下降沿/欠幅触发（例如 < 2.0V 且宽度 > 100ns），挂机守株待兔，直接捕获罪魁祸首瞬态毛刺！',
      },
    ],
    pitfalls: [
      '用 1X 探头去测 25 MHz 无源晶体引脚：探头高达 80 pF 的并联负载电容瞬间把晶体拉停振，然后你得出错误结论“晶振坏了”，换了三颗新晶振依然不起振！测高速数字与晶体一律用 10X 探头！',
      '测电源纹波挂着 15 cm 鳄鱼夹+10X 探头+全带宽：测出 250 mVpp 惊天纹波，其实换上短地弹簧+1X+20MHz 带宽后真实纹波才 14 mVpp！',
      '在板用万用表二极管档测一颗并联了芯片 IO 的 LED，看到表显 0.64 V 就认为“LED 导通正常”，实际上那是同网络芯片的 ESD 保护二极管形成的旁路压降，真正的 LED 早已焊反或内部开路！',
      '在示波器接地夹直接夹到隔离电源原边高压热地（或者夹到浮地系统的非 GND 节点）：示波器探头地线与交流电源插座大地（PE）内部硬短接！一夹下去瞬间“砰”一声火花四溅，烧毁示波器通道和被测板！（测非共地高压电路必须使用高压差分探头！）',
    ],
    practiceTask:
      '在同一块已上电电路板的 3.3V 电源输出电容上做一组对比实验：先用“10X 探头 + 长鳄鱼夹 + 全带宽”测一次纹波 Vpp 并拍图，再换成“1X 探头 + 短地弹簧 + 20MHz 带宽限制 + AC 耦合”测同一颗电容并拍图，定量记录两种测法的峰峰值差距；随后断电用万用表二极管档（红接 GND、黑测引脚）测一组 MCU/FPGA IO 口的 ESD 压降并记录在册。',
  },
  {
    id: 's6-3',
    stageId: 'stage-6',
    code: '6.3',
    title: '电源与联锁报警链典型故障（9 路并联线或 TB_PG、常闭/常开光耦极性与振荡）',
    durationMin: 45,
    difficulty: '实战',
    summary:
      '工业自动化与测试机台板卡的核心安全防线就是电源好（Power-Good）与联锁报警链。深度剖析多路并联线或/线与（Wired-OR/AND）TB_PG 报警链路、常闭 TLP4176G 与常开 TLP3215 光耦选型极性陷阱及自锁环路振荡排障。',
    objectives: [
      '彻底吃透 9 路电源轨 PGOOD 开漏（Open-Drain）并联汇总的线与/线或 TB_PG 联锁逻辑',
      '准确区分常闭型（1-Form-B，如 TLP4176G）与常开型（1-Form-A，如 TLP3215）光继电器在失效安全（Fail-Safe）设计中的电平极性差异',
      '掌握“一粒老鼠屎坏了一锅汤”的多路并联开漏拉低故障的二分定位法（压降排查、测拉低电流与分段隔离）',
      '识别并消除由电源使能（EN）与报警链交叉反馈引发的“打嗝式环路振荡（Hiccup Oscillation）”',
    ],
    diagramId: 'tb-pg-chain',
    concepts: [
      {
        title: '9 路并联开漏 TB_PG 电源好报警链的工作机制与排查死角',
        body: '在一块多电源域大型工业板卡（例如包含 9 路独立 DCDC/模块电源 LTM4657、LTM4656 及辅助 LDO）中，系统要求只有当全部 9 路电源电压均稳定在窗口内时，才允许释放全局电源就绪信号 TB_PG，否则立即向主控机箱发出故障联锁停机信号。\n经典硬件实现是 9 路开漏（Open-Drain）PGOOD 并联“线与（Wired-AND）”汇总：每一路电源芯片的 PGOOD 开漏输出脚全部连到同一根 TB_PG 总线上，仅由一颗公共上拉电阻（如 10 kΩ 上拉至 3.3V）拉高。平时正常时，9 颗芯片内部下拉 MOS 全部截止，TB_PG 被拉高至 3.3V；一旦其中任何 1 路电源欠压、过流、过温或使能丢失，该芯片内部 MOS 立刻导通将整条 TB_PG 死死拉低到 0V！\n排障难点：当现场发现 TB_PG = 0V 时，用万用表测 9 颗芯片的 PGOOD 脚，9 个点全都是 0V！新手常常一脸懵圈，根本不知道是 9 路里哪 1 路在拉低，甚至以为 9 颗芯片全坏了！\n老兵秒级定位三板斧：\n1) 先查全 9 路真实输出电压 VOUT 与使能脚 EN：绝大多数时候，真凶那一路的 VOUT 已经明显偏离标称值（例如缺电或跌到 0.4V），一眼锁定！\n2) 若 9 路 VOUT 全都正常，如何抓出误拉低的“内鬼”芯片？：用四位半/六位半高精度万用表（毫伏档 mV）逐一测 9 颗芯片 PGOOD 引脚对地电压！真正拉低的那颗内鬼芯片，其引脚到公共上拉电阻流过最大下拉电流，它的对地电位往往最低（例如 12 mV），而其余 8 颗未导通的芯片由于走线铜箔压降会略高几毫伏（如 16~20 mV）；更直接的办法是如果有预留串联隔离电阻（如每路串一颗 0Ω/100Ω 电阻汇入总线），逐个测电阻两端压降——有压降的那个就是正在吸电流的真凶！',
        code: `【9 路开漏 PGOOD 线与汇总 (TB_PG) 逻辑真值与排障速查】
  PGOOD_1 ─┐
  PGOOD_2 ─┤       +3.3V
    ...    ├───┬──[R_PU 10kΩ]
  PGOOD_9 ─┘   │
               └──▶ TB_PG ──▶ 联锁光耦驱动级 (TLP4176G / TLP3215) ──▶ PCNTV 报警口

正常态: 9 路全 OK -> 9 颗内部 OD MOS 全关断 -> TB_PG = 3.3V (高)
故障态: 任 1 路异常 -> 该路 OD MOS 导通拉地 -> 整条 TB_PG = 0.0V (低)
[最佳可测性设计 DFT]: 强烈建议每路 PGOOD 串联一颗 0Ω 电阻(或加 1 颗微型指示灯/测试点)
                     再汇入 TB_PG 总线，排障时测电阻两端或单颗拆开瞬间隔离真凶!`,
      },
      {
        title: '常闭光耦 TLP4176G（1-Form-B）vs 常开光耦 TLP3215（1-Form-A）极性铁律',
        body: '工业安全联锁接口（如急停、门禁、背板机箱报警总线）极度讲究 Fail-Safe（失效安全），因此常常同时出现两种极性截然相反的光继电器（PhotoRelay / MOSFET 输出光耦）：\n- 常开型 TLP3215（1-Form-A，Normally Open）：输入侧 LED 不通电（IF=0）时，输出端 3-4 脚断开（高阻开路）；给 LED 通入正向电流（典型 5~10 mA）时，输出端闭合导通（低阻几欧姆）。适用于“板卡上电且工作正常时主动闭合输出信号”的场景——万一板卡彻底断电或线缆拔掉，输出自然断开，主机立刻感知失联报警！\n- 常闭型 TLP4176G（1-Form-B，Normally Closed）：恰恰相反！输入侧 LED 不通电（IF=0）时，输出端 3-4 脚默认闭合导通（低阻几欧姆）；给 LED 通入正向电流时，输出端反而断开！常见于“正常供电时通电撑开报警触点，一旦断电或触发故障灭灯，触点自动弹回闭合把外部报警线拉低”的失效安全设计！\n血泪教训：两颗芯片封装都是极相似的 SOP4/DIP4，如果 BOM 贴混、或者维修人员手头没 TLP4176G 随手拿了颗 TLP3215 替换，整条联锁报警逻辑瞬间完全反转——板子明明全好却死活报“严重故障”，或者板子烧了却显示“一切正常”！',
      },
      {
        title: '联锁环路振荡（打嗝现象）：为什么电源一直在周期性重启？',
        body: '当 TB_PG 报警链不仅对外上报，还通过逻辑电路反向联锁去关断某路后级电源或总开关 EN 时，极易踩入时序死锁与打嗝振荡（Hiccup Oscillation）大坑：\n情景复盘：系统上电瞬间，第 1 路到第 8 路电源 2 ms 就起完了，但第 9 路带大电容负载的模块电源软启动需要 15 ms；如果联锁监测逻辑没有配置足够的上电屏蔽延时（Blanking Timer / RC Delay），在 5 ms 时发现 TB_PG 还没变高，立刻判定“电源故障”并拉低全局使能 EN_ALL 强行关机！关机 50 ms 后延时电容放完电，系统又尝试重新上电，结果 5 ms 后再次误杀关机……示波器上就会看到所有电源轨以固定周期（如 10 Hz）反复爬坡又跌零！解决方法：用示波器同时捕获 EN、VOUT_9 和 TB_PG 三条波形，确认各路软启动时间 tss，并在联锁报警触发前加入合理的 RC 延时或由上电复位芯片（Supervisor IC）完成延时释放。',
      },
    ],
    cadenceSteps: [
      {
        menuPath: '排查步 1: 核对原理图光耦型号与封装真值表 (TLP4176G vs TLP3215)',
        detail:
          '对着实物丝印逐一确认每颗光耦是 1-Form-B（常闭）还是 1-Form-A（常开）；断电用万用表电阻档直测光耦输出 3-4 脚——断电态下 TLP4176G 必呈低阻导通（< 30 Ω），TLP3215 必呈开路 OL，一秒揭穿贴错料！',
      },
      {
        menuPath: '排查步 2: 实测联锁总轨 TB_PG 电压 + 9 路独立 VOUT 与 EN',
        detail:
          '上电后先测 TB_PG 是否为 3.3V；若被拉低至 0V，立刻逐一测量全部 9 路电源的实际输出电压与对应芯片的 EN 使能脚，优先排查未起电或欠压的那一路。',
      },
      {
        menuPath: '排查步 3: 定位“VOUT 正常但 PGOOD 误拉低”的单一内鬼',
        detail:
          '使用高清毫伏档对比各路 PGOOD 引脚对地电压（最低者为灌电流源头），或逐个测量串联 0Ω 汇流电阻压降 / 依次吹下隔离开关电阻，精准隔离出损坏或门限漂移的单一芯片。',
      },
      {
        menuPath: '排查步 4: 示波器 4 通道联抓上电时序 (VIN / 最慢 VOUT / TB_PG / 联锁输出)',
        detail:
          '捕捉周期性重启或上电误报警瞬态，检查 TB_PG 变高时刻是否晚于联锁锁存检测窗口，以及驱动光耦 LED 的电流 IF = (VCC - VF) / R 是否满足手册最小触发电流（通常 ≥ 5 mA，留 2 倍裕量防高温衰减）。',
      },
    ],
    pitfalls: [
      '把常闭型 TLP4176G 和常开型 TLP3215 当成通用光耦互换使用，或在写硬件测试规范时没标清楚“LED 点亮态 vs 熄灭态”的输出通断逻辑：直接导致整机联锁逻辑颠倒。',
      '给 9 路并联开漏 TB_PG 总线配了一颗阻值过大的上拉电阻（如 100 kΩ 或 1 MΩ）：9 颗芯片开漏输出引脚的漏电流之和加上长走线分布电容，导致 TB_PG 上升沿慢如蜗牛甚至拉不到逻辑高电平门限，还极易被附近 DCDC 噪声干扰误触发！通常推荐 4.7 kΩ ~ 10 kΩ。',
      '驱动光耦输入侧 LED 时只按常温下限算限流电阻（比如只给了 1.5 mA 电流）：光耦电流传输比（CTR）和 LED 发光效率随高温（70°C）和多年老化会大幅衰减，几年后现场莫名出现驱动不动、联锁误报！必须按最差高温老化条件留足 2~3 倍驱动电流余量（典型 5~10 mA）。',
      '忘了给多路并联 PGOOD 预留 0Ω 隔离测试电阻：板子回来发现总线死在 0V 且 9 路电压全正常时，被迫连吹 9 颗 BGA/QFN 芯片排查，痛苦不堪！',
    ],
    practiceTask:
      '查阅 TLP4176G 与 TLP3215 的官方 Datasheet，手工画出一条“3 路开漏 PGOOD 线与汇总为 TB_PG → 经三极管反相/同相驱动 TLP4176G（要求：全部电源正常时输出触点断开，任一电源故障或整板断电时输出触点自动闭合报警）”的完整联锁电路，计算并校核 LED 限流电阻阻值与功耗，并用 PSpice 验证正常/故障/断电三种工况。',
  },
  {
    id: 's6-4',
    stageId: 'stage-6',
    code: '6.4',
    title: 'SI-V300 工业板卡真机拆解实战：双电源域、20-pin 联锁与 CF3_LED 欧姆定律复盘',
    durationMin: 55,
    difficulty: '实战',
    summary:
      '全课程压轴实战！以真实工业级多 FPGA 复杂板卡 SI-V300（搭载 TB128MPLUS 双电源域、PCNTV 20-pin 外部联锁与 4 颗 FPGA 配置链）为蓝本，完整复盘一起经典隐蔽故障——CF3_LED 阳极 3.3V、阴极 0V 却完全不亮的底层实证破案全过程！',
    objectives: [
      '从整板系统架构视角读懂大型工业板卡（SI-V300 / TB128MPLUS）的双电源域隔离、PCNTV 20-pin 联锁接口与 4 颗 FPGA 级联配置架构',
      '掌握 4 颗 FPGA 配置链（PROG_B、INIT_B、DONE、CCLK 及配置指示灯 CF0~CF3_LED）的联动机制与异常定位思路',
      '用最纯粹的欧姆定律与实测电压反推法彻底复盘“LED 阳极 3.3V、阴极 0V 却死活不亮”的真实硬件破案逻辑，彻底告别拍脑袋猜故障',
      '形成“先宏观架构分域 → 再微观定量测量 → 拒绝猜测用数据闭环”的高级硬件工程师排障心法',
    ],
    diagramId: 'tb-pg-chain',
    concepts: [
      {
        title: 'SI-V300 工业板卡整机架构解构：三大核心子系统',
        body: '面对一块几千个器件、6~8 层叠层、满板 BGA 的工业核心板卡（如 SI-V300 / TB128MPLUS），新手一打开 30 页原理图就会晕头转向。资深工程师拿到板子永远先用 10 分钟把它拆解成三大骨架模块：\n1) 双电源域架构（Dual Power Domains）：整板明确划分为待机/管理控制电源域（如持续供电的辅助 3.3V/5V，负责监测 PCNTV 联锁状态、通信与上电握手）和主功率/FPGA 核心计算电源域（由多颗模块电源如 LTM4657 降压产生 1.0V 核电、1.8V 辅助电、3.3V Bank IO 电，配合 LTM4656 升压产生 31V 业务供电，并通过 9 路 PGOOD 汇成 TB_PG 反馈总链）。两套电源域之间受严格的使能时序与隔离逻辑门控，未拿到外部安全联锁许可前，主功率域严禁盲目起电！\n2) PCNTV 20-pin 工业联锁与电源控制接插件：它是板卡与上级机柜/背板之间的“安全生死门”，集中了双电源域使能握手信号、外部急停/联锁回路、常闭/常开光耦（TLP4176G/TLP3215）反馈触点及隔离电源回流。如果台架单板独立调试时忘了按协议短接或给对 PCNTV 对应的联锁使能引脚，整块板子会卡在待机态纹丝不动！\n3) 4 颗 FPGA 配置链（Multi-FPGA Config Chain）：4 颗 FPGA（对应 CF0、CF1、CF2、CF3）共享上电配置控制总线（串联菊花链或并联同步加载），每颗芯片配置完成后由各自的 DONE 信号驱动一颗状态指示灯（CF0_LED ~ CF3_LED）。只要其中一颗 FPGA 核电异常、配置时钟 CCLK 振铃失真或 INIT_B 被拉死，对应及后续级联 FPGA 的加载灯就会熄灭报警！',
        code: `【SI-V300 / TB128MPLUS 现场排障顶层决策树】
[1] 检查 PCNTV 20-pin 联锁与双电源域使能握手
      ├─ 联锁未闭合/极性反(TLP4176G vs TLP3215) ──▶ 主域电源不使能，先修联锁!
      └─ 联锁 OK，进入 [2]
[2] 核查 9 路大电流电源轨 (LTM4657/4656) 与汇总 TB_PG
      ├─ TB_PG = 0V ──▶ 逐路查 VOUT 与毫伏压降抓出拉低内鬼!
      └─ TB_PG = 3.3V，进入 [3]
[3] 核查 4 颗 FPGA 配置链 (PROG_B / INIT_B / CCLK / DONE) 与 CF0~CF3_LED
      ├─ 全灭 ──▶ 查公共配置时钟 CCLK、Flash 供电、全局 PROG_B/INIT_B 线与冲突
      └─ 仅单颗灭 (如 CF3_LED 不亮，CF0~CF2 全亮!) ──▶ 进入微观定量电压/欧姆定律锁定!`,
      },
      {
        title: '真机经典破案复盘：CF3_LED 阳极 3.3V、阴极 0V 却死活不亮！',
        body: '真实实验室里曾出现过一个极其经典的“灵异现象”：SI-V300 上电后，电源全正常、TB_PG = 3.3V、前三颗 FPGA 的加载完成灯 CF0_LED、CF1_LED、CF2_LED 全都翠绿点亮，偏偏第四颗 CF3_LED 彻底熄灭！初学者第一反应往往是“坏了，第 4 颗 FPGA 没配置成功，快连 JTAG 查程序、换 Flash、怀疑 BGA 虚焊”！\n但老练工程师绝不猜，直接拿万用表测 CF3_LED 支路各节点电压，结果测出一组极其震撼的数据：\n- 限流电阻 Rlim（标称 330 Ω）上端接 +3.3V：实测 3.30 V；\n- CF3_LED 阳极（Anode，即限流电阻下端）：实测 3.30 V！\n- CF3_LED 阴极（Cathode，接驱动端/低有效 DONE 下拉开关）：实测 0.00 V！\n\n停下来，用初中物理的欧姆定律算两秒钟，真相瞬间大白！\n第一，既然限流电阻 Rlim 上端是 3.30 V，下端（LED 阳极）也是 3.30 V，那么限流电阻两端的压降 ΔVR = 3.30 - 3.30 = 0.00 V！根据欧姆定律：\nI_LED = ΔVR / Rlim = 0.00 V / 330 Ω = 0 mA！\n第二，既然 CF3_LED 阴极实测是 0.00 V，恰恰证明第 4 颗 FPGA 早已成功配置完成，驱动管已经稳稳导通把阴极拉到了地！根本不是 FPGA 没启动，也根本不是软件/Flash 问题！\n第三，为什么 LED 两端实实在在扛着整整 3.30 V 的正向压差（远超正常绿灯 ~2.1 V 的导通压降！），流过它的电流却精确等于 0 mA？唯一物理可能只有三个：① 这颗 CF3_LED 贴反了（反向截止！）② 这颗 LED 本体内部断路烧毁 ③ LED 焊盘虚焊脱焊！\n断电后用显微镜一看（或直接对 LED 两个焊盘反测二极管档）：果然，LED 贴反（或本体开路）！更隐蔽的是，如果之前用红黑表笔在板盲测它对地压降，甚至可能被并联路径的 0.64 V ESD 压降欺骗！而仅仅通过实测限流电阻两端压降 + 阳极/阴极两点电压，10 秒钟免拆芯片、零弯路一枪毙命，直接省下折腾三天重烧 FPGA 和重植 BGA 的冤枉工！',
        code: `【欧姆定律定量秒杀法：CF3_LED 支路电压实测对比】
正常点亮支路 (CF0~CF2_LED):
  +3.3V ──(3.30V)──[R 330Ω]──(2.15V 阳极)──|>|──(0.05V 阴极)──[导通下拉管]── GND
  => 电阻压降 ΔV = 3.30 - 2.15 = 1.15 V  => 电流 I = 1.15 / 330 ≈ 3.5 mA (正常发光!)

故障实测支路 (CF3_LED 不亮真机数据):
  +3.3V ──(3.30V)──[R 330Ω]──(3.30V 阳极)──|X|──(0.00V 阴极)──[导通下拉管]── GND
  => 电阻压降 ΔV = 3.30 - 3.30 = 0.00 V  => 电流 I = 0.00 mA!
  => 阴极=0.00V 铁证: FPGA 已完成加载且下拉电路完好!
  => 阳极-阴极=3.30V 却无电流 铁证: LED 本体开路 / 极性贴反 / 焊盘虚焊!`,
      },
      {
        title: '从单点排障到资深硬件思维：第一性原理与证据闭环',
        body: '回顾从 Stage 1 到 Stage 6 的完整硬件工程链路，你会发现真正拉开初级画板员与资深硬件架构师差距的，从来不是背了多少个快捷键，而是第一性原理思维（欧姆定律、基尔霍夫定律、麦克斯韦回流定律、热传导定律）与证据闭环意识：\n- 画原理图时，用规范建库、显式电源和清晰命名消灭“未出生就带病的网表”；\n- 做封装与 Layout 时，用 IPC 焊盘、对称叠层、紧耦合回流、最小开关热环路和净空隔离带筑牢物理护城河；\n- 投板前，用 PSpice 仿真、Status 四零检查和独立 CAM DFM 核图截杀制造隐患；\n- 回板 Debug 时，绝不被直觉和恐慌带着跑，用冷态基准表、短地弹簧实测波形和最朴素的欧姆定律压降测量，让每一条结论都有不可辩驳的实测数据支撑！',
      },
    ],
    cadenceSteps: [
      {
        menuPath: '复盘动作 1: 审图先画“单页系统架构速写” (电源域 + 联锁 + 主芯片配置链)',
        detail:
          '接手任何陌生工业板卡（如 30 页以上 OrCAD .dsn）时，先用 15 分钟在草稿纸上画出电源树、外部接插件（如 PCNTV 20-pin）联锁表和核心主芯片配置拓扑，做到胸有全局再动手测板。',
      },
      {
        menuPath: '复盘动作 2: 串联限流/采样电阻两端“跨测压降法”直接算电流',
        detail:
          '遇到 LED 不亮、光耦不动作、某支路疑似死锁时，无需拆器件剪走线，直接用万用表直流毫伏档跨接在串联限流电阻两端测 ΔV，立即算出真实支路电流 I = ΔV / R，一秒判断是“前级没给电、后级没拉低，还是中间器件开路/贴反”。',
      },
      {
        menuPath: '复盘动作 3: 4 颗 FPGA 配置链异常分段定位 (PROG_B / INIT_B / DONE / CCLK)',
        detail:
          '若确为 FPGA 未配置（阴极未拉低呈 3.3V），先测该颗 FPGA 的 1.0V/1.8V/3.3V 与独立 INIT_B（拉低说明 CRC 校验失败或供电未起），再用 10X 示波器抓 CCLK 边沿是否因菊花链反射出现非单调台阶（双触发导致位流错位！）。',
      },
      {
        menuPath: '复盘动作 4: 建立 ECO 改板闭环与缺陷复盘文档（反向加固建库与 DFM 检查表）',
        detail:
          '查出类似 CF3_LED 极性贴反或 TLP4176G 错料后，绝不只修好手头这一块板就结束：必须立刻反查 03_lib 封装丝印极性标识是否歧义、核对 SMT 坐标旋转角零位、更新企业 Checklist，确保同一个坑永远不在下一版硬件上重演！',
      },
    ],
    pitfalls: [
      '看到状态灯 CF3_LED 不亮就直接假设“第 4 颗 FPGA 挂了”，不测 LED 阳极/阴极电压就开始折腾软件、重烧 Flash 甚至拿热风枪把好好的 BGA FPGA 吹坏：永远先花 10 秒钟用万用表验证指示灯本身和串联电阻压降！',
      '台架单板调试工业卡时忘了核对外部连接器（如 PCNTV 20-pin）的联锁使能脚：板子一直卡在保护待机态，误以为电源模块坏了白忙半天。',
      '4 颗 FPGA 共享一根长距离菊花链 CCLK 配置时钟却忘了在末端做戴维南/并联匹配，或者中途引出很长的星型分支：示波器上看 CCLK 上升沿中间卡着一个明显的反射台阶，直接把 1 个时钟脉冲误采成 2 个时钟，导致配置位流错位、DONE 永远拉不高！',
      '定位出硬件缺陷并飞线修好样机后忘了及时在 OrCAD 原理图、BOM 和 Allegro .brd 中同步打上 ECO 记录：半年后量产直接拿老 Gerber 下单，原模原样把老 Bug 批量生产了 500 块！',
    ],
    practiceTask:
      '运用本课的“欧姆定律跨测压降法”，找一块带电源/状态 LED 的电路板进行实测演练：分别测量并记录限流电阻阻值 R、电阻两端压降 ΔVR、LED 阳极电压 VA、LED 阴极电压 VK，推算出真实驱动电流 I_LED 与 LED 正向压降 VF；接着撰写一份 1 页纸的《故障假设推演表》，列出以下 4 种实测电压组合各自对应的唯一物理根因：1) VA = 3.3 V, VK = 0 V；2) VA = 3.3 V, VK = 3.3 V；3) VA = 0 V, VK = 0 V；4) VA = 2.1 V, VK = 0.05 V。',
  },
];
