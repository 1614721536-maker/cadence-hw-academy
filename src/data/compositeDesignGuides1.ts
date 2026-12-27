import type { CompositeDesignGuide } from '../types';

export const COMPOSITE_DESIGN_GUIDES_1: Record<
  'comp-power-tree-24v' | 'comp-mcu-usbc-powerpath' | 'comp-ate-prog-port',
  CompositeDesignGuide
> = {
  /* =========================================================================
   * SYS-01: 24V Dual-Stage Power Tree
   * ========================================================================= */
  'comp-power-tree-24v': {
    designGoal:
      '能独立把一份“输入 24V、同时带数字主控与精密模拟负载”的工业板电源需求，从空白 OrCAD 原理图完整画成具备浪涌防护、低损防反接、UVLO 启停、两级降压、PG→EN 时序联锁、首板调试断开点与分域接地的量产级电源页。',
    architectureWhy: [
      {
        naiveIdea: '为什么不用一颗 LDO 直接从 24V 降到 3.3V？省电感、省芯片、面积小。',
        whyItFails:
          '线性稳压器本质是靠内部串联调整管把多余电压以热量形式消耗掉，效率受限于 V_OUT / V_IN 且损耗正比于 (V_IN − V_OUT) × I_OUT。高压差下哪怕很小的负载电流也会让调整管功耗剧增，封装结温迅速撞上热关断门槛，整板不仅发烫还会反复重启。',
        howThisSolvesIt:
          '采用“Buck + LDO”混合架构：先由同步 Buck 通过电感储能换能高效砍掉绝大部分压差（降到中间轨 +5V_MAIN），再由 LDO 承担小压差二次降压与纹波抑制，同时兼顾高效率与低噪声。',
      },
      {
        naiveIdea: '为什么不直接让 Buck 从 24V 一步降到 3.3V 给数字和模拟一起用？',
        whyItFails:
          '一是 Buck 开关节点高频切换必然在输出叠加开关纹波与极窄的寄生振铃毛刺，直接喂给 ADC 参考、运放或 PLL 会抬高底噪、引入时钟抖动；二是板卡常同时需要 +5V 供继电器/运放/接口芯片，单级 3.3V 无法满足；三是极低占空比下易撞上 Buck 芯片的最小导通时间限制。',
        howThisSolvesIt:
          'Buck 负责产出宽裕高效的 +5V_MAIN，再由后级 LDO 利用 PSRR 剥离中低频纹波得到 +3V3，最后对最敏感的模拟域补一级磁珠 π 滤波（FB1 + C8/C9）耗散高频毛刺。',
      },
      {
        naiveIdea: '为什么不把 U2（LDO）的 EN 脚直接短接到 +5V_MAIN 上，还要多加 R6/R7/C6？',
        whyItFails:
          '直连 EN 后，只要 +5V_MAIN 刚爬到 LDO 开启门槛（通常远低于 5V 稳态），U2 就会抢跑启动；此时前级 Buck 还在软启动或可能带过冲、跌落，不仅可能触发双电源器件的闩锁风险，还会让后级在 +5V 尚未稳住时叠加浪涌电流，造成两级互相拉垮。',
        howThisSolvesIt:
          '利用 U1 的开漏 PG（Power Good）信号把“+5V 确实站稳”作为后级启动的唯一前置条件，配合 R7/C6 延后跨越 U2.EN 阈值；一旦 +5V 异常跌落，PG 主动拉低同步撤掉 +3V3，形成硬件级上电与掉电联锁。',
      },
    ],
    stateWalkthrough: [
      {
        phase: '阶段 1 · 上电前冷态与插电瞬间',
        trigger: '外部 24V 刚接入端子 J1，输入线缆寄生电感与板端电容尚未充电平衡。',
        causalChain: [
          '电流先穿过保险丝 F1；若热插拔引发瞬态高压尖峰超过 TVS（D1）击穿阈值，D1 立即进入雪崩导通把能量就近泄放到 PGND。',
          'PMOS（Q1）初始沟道关闭，电流先经其 D→S 方向内部体二极管流向 +24V_PROT，瞬间抬高 S 极电位。',
          '由于 Q1 栅极 G 经 R1 拉向地，V_GS 迅速变为负值，同时稳压管 D2 反向齐纳击穿把 |V_GS| 钳死在栅极氧化层安全窗口内，Q1 沟道完全导通并旁路体二极管，压降骤降。',
          '此时 +24V_PROT 刚开始爬坡，R2/R3 分压尚未达到 U1.EN 阈值，U1 保持关断，且内部 PG 开漏管导通把后级 U2.EN 死死摁在低电平。',
        ],
        keyNodeState: 'Q1 已低阻导通；+24V_PROT 爬坡中；U1.EN < 阈值；U1.PG = 低；+5V_MAIN = 0；+3V3 = 0。',
      },
      {
        phase: '阶段 2 · Buck 软启动与建立 +5V_MAIN',
        trigger: '+24V_PROT 升至设定欠压释放点，R2/R3 分压越过 U1.EN 上升阈值。',
        causalChain: [
          'U1 解除闭锁，内部软启动基准斜坡缓慢上升，避免启动瞬间占空比拉满引发输入大浪涌与输出过冲。',
          'U1 内部下管先短暂导通把 SW 拉近 PGND，内部稳压轨经片内自举二极管给 C3 充电，为高边 NMOS 建立浮地驱动电源。',
          '上下管交替开关，电感 L1 电流呈三角波逐周期爬升，向 C4/C5 输送电荷建立 +5V_MAIN；同时 R4/R5 把输出比例送回 FB 参与闭环比较。',
          '在 +5V_MAIN 跨入内部 Power-Good 窗口前，U1.PG 维持低电平，U2 仍完全休眠。',
        ],
        keyNodeState: 'SW 出现高频方波；C3 两端维持浮地压差；+5V_MAIN 单调爬升；U1.PG 仍为低；+3V3 = 0。',
      },
      {
        phase: '阶段 3 · PG 释放与 LDO 延时上电',
        trigger: '+5V_MAIN 稳定落入 U1.PG 合格窗口并走完芯片内部消抖延时。',
        causalChain: [
          'U1 内部 PG 开漏管截止释放高阻态。',
          '+5V_MAIN 经上拉电阻 R6 与串联电阻 R7 向电容 C6 充电，由于电容电压不能突变，U2.EN 呈指数曲线平滑上升。',
          '越过 U2.EN 开启阈值后，LDO 内部误差放大器驱动调整管导通，平滑建立 +3V3，经 0Ω 跳线 R8 送往数字域，再经 FB1 与 C8/C9 建立低噪 AVDD_3V3。',
        ],
        keyNodeState: 'U1.PG = 高；C6 充电完成；U2 导通；+3V3 与 AVDD_3V3 稳定就绪，严格晚于 +5V_MAIN。',
      },
      {
        phase: '阶段 4 · 稳态运行与负载阶跃瞬态',
        trigger: '数字主控或外设突发大电流切换，引起 +5V_MAIN / +3V3 瞬时下冲。',
        causalChain: [
          '在最初几十纳秒到微秒内，Buck 与 LDO 闭环尚来不及响应，高频突变电流完全由紧贴负载的陶瓷去耦电容与 C4/C5/C7 电荷就地补齐。',
          '紧接着 +5V_MAIN 的微小跌落经 R4/R5 传回 U1.FB，误差放大器立即拉宽上管导通占空比，提高 L1 平均电流把电压拉回设定点。',
          '数字域 +3V3 上伴随的高频开关毛刺在穿过 FB1 时被其高频电阻分量转为极微量热能耗散，并被 C8/C9 旁路至 AGND，避免污染模拟参考。',
        ],
        keyNodeState: '闭环动态调节占空比与 LDO 导通阻抗；PGND 承载高频脉冲回路，AGND 保持安静基准。',
      },
      {
        phase: '阶段 5 · 异常反接、过压浪涌或跌落掉电',
        trigger: '外部电源反接、母线跌落或后级 +5V/+3V3 发生过载短路。',
        causalChain: [
          '若外部 24V 反接：Q1 体二极管反偏阻断，同时 S 极无法被抬高且 G 极经 D2/R1 钳位使 V_GS ≈ 0，沟道彻底锁死，后级 Buck 与所有电解电容完全免受负压击穿。',
          '若持续高压侵入：D1 雪崩强行钳位母线并导通大电流，迫使前置 F1 率先熔断切断能量输入。',
          '若输入掉电或 +5V_MAIN 过载跌出窗口：U1.PG 立即重新拉低，C6 经 R7 向 PG 放电。若忽略 PG 导通电阻，放电时间常数约 100kΩ × 100nF = 10ms。U2.EN 跌破关断阈值后 U2 停止供电，还需核对两轨实际掉电时序和倒灌。',
        ],
        keyNodeState: '故障被逐级隔离：反接挡在 Q1 前、过压断在 F1、欠压停在 U1.EN、掉轨联锁断在 U2.EN。',
      },
    ],
    designFromScratch: [
      {
        stepTitle: '第 1 步：画电源树框图并锁死最恶劣边界',
        specToConfirm: '输入电压范围（最小/标称/最大/浪涌）、各路输出电压与容差、连续最大电流与峰值电流、上电先后顺序。',
        principleAndRule:
          '动手选任何芯片前，先用一张纸从右往左反推：把每颗 IC 的耗电与纹波要求汇总到各电源轨，再按效率估算前级所需电流。工业 24V 电源必须考虑适配器漂移、长线压降与热插拔尖峰。',
        keyConstraint: 'I_in(max) ≈ P_out(max) / (η × V_IN(min))；最恶劣输入电流发生在 V_IN 最低且负载最重时！',
        datasheetFocus: '核对所有后级芯片的 Absolute Maximum Ratings、上电时序章节（Power Supply Sequencing）与上电期间禁止倒灌条款。',
        commonMistake: '只按标称 24V 选器件耐压，完全忽略电源热插拔尖峰与 TVS 实际钳位电压远高于标称值。',
      },
      {
        stepTitle: '第 2 步：设计入口 F1 + TVS（D1）+ PMOS 防反接（Q1/D2/R1）',
        specToConfirm: '持续工作电流、允许的浪涌能量等级、防反接允许的最大导通压降与温升。',
        principleAndRule:
          '耐压必须满足一条严苛的递进链：输入最大稳态电压 < TVS 截止电压 V_RWM < TVS 击穿电压 V_BR < TVS 最大钳位电压 V_C < 后级 Q1 与 U1 的极限耐压。PMOS 必须 D 进 S 出，且因为 24V 往往超过 PMOS 最大 |V_GS|，必须用 D2 把 V_GS 钳在安全区间。',
        keyConstraint: 'V_IN(max) < V_RWM；V_C(max) < V_IN_abs_max(U1)；|V_Zener| < |V_GS(max)| 且 |V_Zener| 足以让 Q1 充分增强进入低阻欧姆区。',
        datasheetFocus: 'TVS 看 V_RWM、V_C@I_PP 与单向/双向（有防反接且防负向浪涌常选双向或按极性配合）；PMOS 看 V_DSS、V_GS(max)、R_DS(on)@|V_Zener| 与 SOA 曲线。',
        commonMistake: '把 F1 画在 D1 后面（TVS 导通时保险丝根本不断，直接烧焦）；或者漏掉 D2 导致 24V 直接击穿 PMOS 栅极氧化层。',
      },
      {
        stepTitle: '第 3 步：选型同步 Buck（U1）并配置 UVLO（R2/R3）与自举（C3）',
        specToConfirm: '开关频率 f_SW、最小导通时间 t_ON(min)、期望的 UVLO 开启与关断迟滞电压。',
        principleAndRule:
          '高频可缩小电感体积但会增加开关损耗，同时高降压比下必须验算实际导通时间 D / f_SW 是否大于芯片 t_ON(min)，否则 Buck 会被迫跳脉冲导致纹波激增。R2/R3 利用芯片 EN 脚内部上升/下降阈值（及滞回电流）设定欠压启停点，防止输入带载拉低后反复抽搐。',
        keyConstraint: 'D ≈ V_OUT / (η × V_IN)；t_ON = D / f_SW > t_ON(min)；UVLO 开启点 > 电池/适配器最低工作点 + 线损余量。',
        datasheetFocus: 'Pin Functions 中 EN 脚的滞回电流 I_HYS、内部上拉特性、绝对最大耐压（能否直连分压）以及 BST 脚推荐自举电容值。',
        commonMistake: '把 R2/R3 选成几百欧姆白白发热，或选成几十兆欧姆导致漏电流与湿气污染让 UVLO 漂移；C3 选太小导致高边驱动在低占空比外欠压。',
      },
      {
        stepTitle: '第 4 步：计算 Buck 电感 L1、输入/输出电容与反馈分压 R4/R5',
        specToConfirm: '目标电感纹波电流率 r（典型 ΔI_L / I_OUT）、输出纹波上限与瞬态跌落容忍度。',
        principleAndRule:
          '电感既决定纹波电流也决定饱和上限：饱和电流 I_sat 必须压过最大负载叠加半个纹波（更严苛要看芯片逐周期限流点 I_LIM），否则磁芯一旦饱和电感量骤降，电流瞬间失控炸管。输入电容 C1/C2 要扛住高频 RMS 脉冲电流且留足耐压降额；输出电容 C4/C5 要按直流偏压降容后的真实有效容值估算，并用 1% 或更高精度电阻搭 R4/R5。',
        keyConstraint: 'L ≥ V_OUT × (1 − D) / (f_SW × ΔI_L)；I_sat > I_LIM(max)；V_OUT = V_FB × (1 + R4 / R5)。',
        datasheetFocus: '电感看 I_sat（电感量跌落比例）与 I_rms（温升电流）双指标；MLCC 必须查厂商 DC Bias 曲线与温度特性（优先 X7R/X5R，严禁 Y5V/Z5U）。',
        commonMistake: '只看电感量不看 I_sat；只看电容标称容值不看直流偏压衰减；把 24V 轨上的 MLCC 错选成 25V 耐压（降额不足且偏压衰减严重）。',
      },
      {
        stepTitle: '第 5 步：搭建 PG→EN 联锁（R6/R7/C6）、后级 LDO（U2）与模拟滤波',
        specToConfirm: '期望的延时时长、U2.EN 逻辑门槛、U2 功耗与散热能力、模拟域敏感频段。',
        principleAndRule:
          'PG 是开漏脚，必须靠 R6 上拉到不高于 U1.PG 与 U2.EN 两者耐压下限的电源轨（此处接 +5V_MAIN）。U2 选型重点看压差 V_DO、目标频段 PSRR、输出噪声与热阻 θ_JA 下的温升。FB1 额定电流需留余量防直流偏置磁饱和，并与 C8/C9 配合避免在开关频率附近产生高 Q 值 LC 谐振峰。',
        keyConstraint: 'R6 上拉轨 ≤ min(V_PG_max, V_EN_max)；P_LDO = (V_IN − V_OUT) × I_OUT + V_IN × I_Q；T_J = T_A + P_LDO × θ_JA < T_J(max)。',
        datasheetFocus: 'LDO 看 PSRR vs Frequency 曲线、稳定所需的最小/最大输出电容 ESR 范围；磁珠看阻抗-频率曲线（R 分量需在目标噪声频段高于 X 分量）及直流偏置衰减。',
        commonMistake: '漏贴 R6 导致后级永远不启机；错把老式要求特定 ESR 的 LDO 全部换上超低 ESR 陶瓷电容引发环路振荡；忘了给磁珠后端留足够阻尼导致电源谐振放大纹波。',
      },
      {
        stepTitle: '第 6 步：预留首板调试断开点（R8）与分域单点汇合（R9）',
        specToConfirm: '首板空载/分块调试方案、各功能域回流电流路径。',
        principleAndRule:
          '每条关键主电源轨出口都应串联一颗载流匹配的 0Ω 电阻（或短接焊盘），方便首板先空载验证电压、测整板静态电流以及二分法定位短路。原理图上用 PGND、GND、AGND 区分三类回流意义，在 PCB 上只通过唯一低阻单点连接（或利用统一完整地平面配合严格分区布局实现自然不交叉回流）。',
        keyConstraint: '0Ω 电阻的额定电流（及最大阻值）必须大于该支路峰值负载电流；严禁在两个不同地之间拉出多个环路点。',
        datasheetFocus: '核对 0Ω 跳线电阻的封装额定电流（通常 0603/0805 差异明显，大电流可用双颗并联或专用跳线）与 Buck 推荐 Layout 图。',
        commonMistake: '整板没有 0Ω 断开点，一旦 3.3V 对地短路只能盲目全板拆芯片；或者用细长导线连接 PGND 与 GND 造成严重地弹。',
      },
    ],
    componentMatrix: [
      {
        refDes: 'F1',
        name: '输入保险丝（快断/自恢复 PTC）',
        whyHere: '作为整板第一道能量切断阀，在 TVS 强钳位或后级硬短路时主动断开回路防止起火。',
        keySpec: '额定电压、保持电流 I_hold（需按最高环境温度降额）、分断能力、熔断特性。',
        ifRemoved: 'TVS 击穿或 Buck 短路时外部电源持续灌流，直接烧毁 PCB 走线与线缆。',
        ifWrongPart: 'I_hold 选太小会在高温或上电冲击下误跳断；选太大则线路烧红了保险丝还不断。',
      },
      {
        refDes: 'D1',
        name: '入口瞬态抑制二极管 TVS',
        whyHere: '纳秒级雪崩导通，把外部高压浪涌与热插拔尖峰钳位在后级耐压以下。',
        keySpec: '反向截止电压 V_RWM、最大钳位电压 V_C@I_PP、峰值脉冲功率 P_PP、极性方向。',
        ifRemoved: '一次电源热插拔或工业电网耦合尖峰即可直接击穿 Q1 与 Buck 芯片。',
        ifWrongPart: 'V_RWM 低于最高工作电压会持续漏电发烫；V_C 高于 U1 耐压则等于形同虚设。',
      },
      {
        refDes: 'Q1',
        name: '防反接 P 沟道 MOSFET',
        whyHere: '相比串联二极管，利用极低 R_DS(on) 实现近乎无压降的低损耗防反接保护。',
        keySpec: 'V_DSS（需高于 V_C）、V_GS(max)、R_DS(on)@实际 V_GS、连续电流 I_D、封装热阻。',
        ifRemoved: '失去防反接保护，或改用普通二极管导致发热大且损失压降。',
        ifWrongPart: 'D/S 接反后插反电会经体二极管直通烧板；R_DS(on) 过大导致大电流下严重发热。',
      },
      {
        refDes: 'D2 / R1',
        name: 'PMOS 栅极保护稳压管与下拉电阻',
        whyHere: 'R1 为 G 极提供泄放与偏置下拉使 Q1 正接导通，D2 把 |V_GS| 钳死在氧化层耐压内。',
        keySpec: 'D2 稳压值 V_Z（小于 |V_GS(max)| 且足以将 Q1 充分增强至低阻欧姆区）、R1 阻值与耐压功率。',
        ifRemoved: '删 R1 后 G 极悬空 Q1 无法可靠导通；删 D2 后 24V 直接灌在 G-S 间瞬间击穿栅极。',
        ifWrongPart: 'V_Z 选太高仍会击穿栅极；V_Z 选太低则 Q1 停留在沟道未充分增强的高阻过渡区（饱和区/高阻欧姆区），温升急剧升高。',
      },
      {
        refDes: 'C1 / C2',
        name: 'Buck 输入高频去耦电容组',
        whyHere: 'Buck 上管导通时输入电流是陡峭的矩形脉冲，C1/C2 在芯片引脚就地闭环提供高频脉冲电流。',
        keySpec: '耐压（留足降额）、介质（X7R）、直流偏压后真实容值、额定纹波电流与低 ESL。',
        ifRemoved: '高频脉冲被迫沿长电源线来回奔跑，输入母线剧烈振铃击穿 U1 且 EMI 彻底超标。',
        ifWrongPart: '只放普通电解电容不并小容量 MLCC，高频 ESR/ESL 过高无法抑制开关边沿尖峰。',
      },
      {
        refDes: 'R2 / R3',
        name: 'EN 脚欠压锁定 UVLO 分压网络',
        whyHere: '在 +24V_PROT 站稳前封锁 Buck，避免低压软爬坡或带载跌落时芯片打嗝与过流。',
        keySpec: '精度（通常 1%）、阻值量级（兼顾低静态损耗与抗 EN 漏电流/噪声）、温度系数。',
        ifRemoved: 'EN 悬空（视芯片内部是否有上拉可能随机启停或永远不启）；直连 24V 可能超引脚耐压。',
        ifWrongPart: '开启点设太低会导致输入未稳先强抽大电流；阻值过大导致漏电流与湿气让阈值飘移。',
      },
      {
        refDes: 'C3',
        name: '高边自举升压电容（BST-SW）',
        whyHere: '随 SW 节点上下浮升，为同步 Buck 内部高边 N-MOSFET 提供高于母线的栅极驱动电压。',
        keySpec: '推荐容值（严格按 Datasheet）、低 ESR X7R、耐压（留余量高于内部驱动轨）。',
        ifRemoved: '高边 NMOS 无法抬高栅极电位充分导通，Buck 无法正常升压输出或直接过热损坏。',
        ifWrongPart: '容值过大增加片内自举二极管充电冲击；容值过小在导通后期电压塌陷使上管半导通。',
      },
      {
        refDes: 'L1',
        name: '主功率储能电感',
        whyHere: '上管导通时将电能转为磁能限制电流斜率，下管导通时释放磁能维持连续输出电流。',
        keySpec: '电感量 L、饱和电流 I_sat、温升电流 I_rms、直流电阻 DCR、屏蔽结构（抑 EMI）。',
        ifRemoved: 'SW 高频高压方波直接砸向输出电容，上管与电容瞬间大电流短路烧毁。',
        ifWrongPart: 'I_sat 偏小在大载或启动瞬间磁饱和，电流陡增炸管；非屏蔽工字电感辐射干扰邻近模拟线。',
      },
      {
        refDes: 'R4 / R5',
        name: '输出反馈采样分压电阻',
        whyHere: '把 +5V_MAIN 精确按比例缩小到内部基准 V_FB，是 Buck 闭环稳压的“眼睛”。',
        keySpec: '高精度（1% 或 0.1%）、低温漂、低寄生电容，采样点必须取在 C4/C5 之后。',
        ifRemoved: 'FB 悬空或失准，芯片误判输出偏低而将占空比拉满，+5V_MAIN 冲高烧毁全板后级！',
        ifWrongPart: '阻值上下焊反导致输出严重超压；采样点误接在 L1 焊盘前引入巨幅开关噪声造成振荡。',
      },
      {
        refDes: 'R6 / R7 / C6',
        name: 'PG→EN 上拉与 RC 时序延时网络',
        whyHere: '将 U1 开漏 PG 转为有效高电平，并利用 RC 充电延时确保 +5V 彻底稳住后再开启 U2。',
        keySpec: 'R6 上拉电源轨耐压匹配、R7/C6 时间常数、C6 漏电流与稳定介质（X7R/C0G）。',
        ifRemoved: 'R6 开路使 PG 失去外部上拉。R7 开路使 U2.EN 与 PG 断开，EN 电平取决于漏电和内部偏置。把 R7 短接或漏装 C6 才会缩短延时，增加毛刺误触发的风险。',
        ifWrongPart: 'R6 错接 +24V 击穿 PG/EN；C6 太大且无 R7 限流会在 PG 拉低放电瞬间过冲损伤开漏管。',
      },
      {
        refDes: 'FB1 / C8 / C9',
        name: '磁珠 π 型高频滤波网络',
        whyHere: '在不显著损失直流压降的前提下，把 +3V3 数字轨上的高频毛刺拦在模拟域 AVDD 之外。',
        keySpec: 'FB1 目标频段阻抗、额定直流电流、DCR；C8/C9 组合容值（大容低频 + 小容高频）与阻尼。',
        ifRemoved: '数字开关毛刺直灌 ADC/PLL，系统底噪抬高、时钟抖动增大。',
        ifWrongPart: 'FB1 额定电流偏小在直流下磁饱和失效；盲目改用高 Q 值功率电感可能引发电源 LC 谐振放大纹波。',
      },
    ],
    pcbLayoutRules: [
      {
        rule: '死锁 Buck 高频热环路面积最小化（VIN → C1/C2 → U1 上下管 → PGND）',
        reason: '该环路承载电流变化率 di/dt 最大的不连续脉冲，环路面积直接决定寄生电感与电磁辐射强度，并引起 SW 节点剧烈过冲振铃。',
      },
      {
        rule: 'SW 节点铜皮“短、粗、不铺大片”，严禁走线从下方或旁边穿过',
        reason: 'SW 既是最大 dv/dt 电压跳变源又是大电流节点：太细损效率，面积太大则变成高效电容耦合天线，把噪声耦合进邻近模拟与反馈线。',
      },
      {
        rule: 'R4/R5 紧贴 U1.FB 引脚摆放，长线拉往 +5V_MAIN 输出电容后端（而非把 FB 节点拉长）',
        reason: 'FB 节点阻抗高、极其敏感，缩短 FB 走线且远离 L1 与 SW；输出侧低阻抗走线从 C4/C5 后端取样才能反映真实稳态电压。',
      },
      {
        rule: '入口 D1（TVS）与 F1 严禁绕过：走线必须“先过 F1、再经 D1 焊盘中心、再进 Q1”',
        reason: '若 TVS 用一条长细支线挂在旁边（T 型残桩），其寄生电感会在纳秒浪涌下压出极高感应电压，让浪涌直接绕开 TVS 砸进后级。',
      },
      {
        rule: 'PGND、GND、AGND 严格分区，回流不交叉，仅在唯一低阻星型点汇合',
        reason: '防止 Buck 剧烈脉冲回流穿过 U1.FB 参考地、U2 地或模拟地铜皮，避免共阻抗耦合把开关噪声叠加进参考基准。',
      },
    ],
    selfDesignChallenges: [
      {
        scenario: '客户突然要把输入从 24V 改成 48V 工业母线（需考虑瞬态高压），整张 SYS-01 你必须同步核查并改动哪些器件？为什么不能只换一颗 60V Buck 芯片？',
        hint: '沿着能量流从 J1 一路扫到 U1.FB，别忘了防反接、输入电容、最小导通时间与 UVLO！',
        answer:
          '① D1（TVS）必须同步抬高 V_RWM 与 V_C，且要保证最高钳位电压 V_C 低于新 Buck 芯片极限耐压（48V 瞬态下 60V 耐压 Buck 通常余量严重不足，往往需选 75V~100V 级）；② Q1 的 V_DSS 必须同步抬高，且检查 R1 在 48V 下的静态功耗 P ≈ (V_IN − V_Z)² / R1 避免电阻烧毁；③ C1/C2 耐压需大幅提升（留足降额，如 100V 级）；④ 重新核算 Buck 占空比 D ≈ 5/48 与最小导通时间 t_ON(min)，必要时降低开关频率；⑤ 重新调整 R2/R3 使 UVLO 与新母线匹配并确认 EN 耐压；⑥ 重新按更高压差校核 L1 电感量与纹波电流。',
      },
      {
        scenario: '首板焊接完成，拆掉 R8 空载上电，测得 +5V_MAIN 纹丝不动为正常 5V，但 +3V3 始终为 0V。请列出最短的 3 步排查路径与可能原因。',
        hint: '顺着“控制使能链”查，别一上来就怀疑 LDO 芯片坏了！',
        answer:
          '① 测 U2.EN 对地电压：若为低电平，说明 U2 被禁止启动（芯片大概率没坏）；继续测 U1.PG——若 PG 也为低，检查 R6 是否漏贴/焊错阻值、U1 是否误报 PG 异常或 C6 短路；若 PG 为高而 U2.EN 为低，检查 R7 是否开路或 C6 短路。② 若 U2.EN 为高而 +3V3 仍为 0V，断电测 U2.OUT（R8 左侧）与 C7 是否对地焊锡短路。③ 若无短路且 U2.IN = 5V、U2.EN = 高，最后复核 U2 丝印/封装引脚顺序与焊接虚焊。',
      },
      {
        scenario: '如果在 SYS-01 基础上，要求把 R4/R5 分压支路的静态功耗降到极低（如电池供电），能无限制把 R4/R5 放大到几十兆欧姆吗？会触发什么物理问题？',
        hint: '想想芯片 FB 脚内部漏电流、PCB 助焊剂漏电和高频噪声耦合。',
        answer:
          '不能。① FB 引脚存在微弱输入偏置/漏电流 I_FB，电阻越大，I_FB × (R4 // R5) 带来的直流输出电压误差越大；② PCB 表面在潮湿环境下若残留助焊剂，并联绝缘电阻会与几十兆欧分压电阻分流，造成输出电压随湿度严重飘移；③ 超高阻节点对旁边 SW/L1 的寄生电容耦合极其敏感，且与引脚寄生电容形成低频极点破坏环路相位裕度。若需超低静态功耗，应在允许误差上限内选几百 kΩ 级并保持极短净空，或选用自带低漏电/固定输出分压的 Buck 芯片。',
      },
    ],
  },

  /* =========================================================================
   * SYS-02: USB-C / Li-Ion Power Path + STM32 Minimum System
   * ========================================================================= */
  'comp-mcu-usbc-powerpath': {
    designGoal:
      '能独立从零画出一张“双头 Type-C 稳定取电 + USB/锂电无缝自动切换 + STM32 可靠启机与救砖调试”的主控核心页，一次投板就能让 SWD 顺利连上并稳定跑起代码。',
    architectureWhy: [
      {
        naiveIdea: '锂电池供电时，为什么不直接把充电芯片输出、电池正极和系统负载全部并在一起？省掉 Q1/D1/R3。',
        whyItFails:
          '充电芯片判断“电池已充满并停充”的依据是检测自身输出电流是否降到截止阈值。若系统负载直接并接在电池端，芯片分不清流出的电流是进了电池还是被系统吃掉了：只要系统耗电大于截止电流，充电器就永远停不下来，使锂电池长期处于恒压浮充态，加速鼓包老化甚至触发安全风险；且电池过放保护后插 USB 无法立即开机。',
        howThisSolvesIt:
          '加入由 Q1、D1、R3 构成的分立路径管理（或集成 Power-Path PMIC）：插 USB 时自动断开电池与 VSYS，由 USB 经 D1 直供系统，让充电芯片 U1 专心且准确地独立管理电池；拔 USB 时 Q1 瞬间导通，电池无缝接管。',
      },
      {
        naiveIdea: '为什么不用普通的 1117 线性稳压器给锂电池系统降压到 3.3V？',
        whyItFails:
          '老式双极型 1117 的压差（Dropout Voltage）高达 1V 以上，且静态电流高达毫安级。单节锂电池大部分可用电量分布在 3.6V~4.0V 区间，用 1117 在电池还有大半电量时就已退出稳压态导致 MCU 掉电重启，且待机时几天就把电池耗干。',
        howThisSolvesIt:
          '必须选用低压差（Dropout 仅百毫伏级）、低静态电流（微安级）的 CMOS LDO，确保锂电池放电到接近 3.3V 末端仍能稳住主控供电，同时大幅延长休眠续航。',
      },
      {
        naiveIdea: '我的项目完全不用 ADC，能不能把 MCU 的 VDDA 悬空不接、VCAP 直接连到 +3V3？',
        whyItFails:
          '绝对不行！在大多数 STM32 架构中，上电复位监控（POR/PDR）、掉电检测（BOR）与内部时钟振荡器/PLL 都挂在 VDDA 域，VDDA 悬空会导致芯片永远卡在复位态无法启动。而 VCAP 是芯片内部降压内核稳压器的输出脚（供低电压内核），外部接电容是给它稳环；若错接 +3V3，轻则内部保护死机、重则直接过压烧毁芯片内核。',
        howThisSolvesIt:
          '哪怕不用 ADC，VDDA 也必须经磁珠 FB1 或直接连至 +3V3 并就近去耦；VCAP 必须按 Datasheet 要求独立接指定容值与低 ESR 的陶瓷电容到地，绝不接任何电源轨。',
      },
    ],
    stateWalkthrough: [
      {
        phase: '阶段 1 · 插入 USB-C 与双 CC 握手',
        trigger: '用 USB-C to USB-C 线缆把板卡接入支持 PD 的充电头或电脑。',
        causalChain: [
          'Type-C 源端默认保持 VBUS 冷插关断（无电压），周期性在 CC 线上施加弱上拉探测受电设备。',
          '线缆内只导通一根 CC 线（取决于正反插）；板端 J1 的 CC1、CC2 各自独立经 R1、R2（Rd）下拉至地，源端检测到唯一有效 Rd 下拉后判定为合法受电端（Sink）。',
          '源端合闸输出 VBUS 后，经 R10（10kΩ）与 R11（15kΩ）分压得到约 3.0V 送入 U3 的 PA9 检测脚，同时 D+（A6=B6）、D−（A7=B7）经 D2（USBLC6-2SC6）低容 ESD 直通至 PA12/PA11；固件确认 VBUS 有效才使能 USB 内部上拉启动枚举。',
        ],
        keyNodeState: '插入前 VBUS = 0；CC 识别成功后 VBUS 合闸建立；PA9 ≈ 3.0V；D± 经 D2 通往 PA12/PA11。',
      },
      {
        phase: '阶段 2 · 插 USB 路径切换（电池自动隔离）',
        trigger: 'VBUS 建立并高于锂电池当前电压 VBAT。',
        causalChain: [
          'VBUS 一路经肖特基二极管 D1 正偏导通，抬高后级母线 VSYS = VBUS − V_F(D1)。',
          'VBUS 另一路同时加到 Q1 的栅极 G（克服 R3 下拉），使 V_G = VBUS > V_S = VSYS，即 V_GS > 0，PMOS 沟道立即彻底关断。',
          '同时 Q1 内部体二极管朝向为 D(VBAT) → S(VSYS)，因 VBAT < VSYS 而处于反偏截止态，彻底阻断 USB 电流直接倒灌进电池！',
          '充电芯片 U1 从 VBUS 取电，完全不受系统负载干扰地按“涓流→恒流→恒压→截止”曲线给 J2 电池充电。',
        ],
        keyNodeState: 'D1 导通供电；Q1 沟道关断且体二极管反偏；U1 独立充电；VSYS ≈ VBUS − V_F。',
      },
      {
        phase: '阶段 3 · 拔掉 USB 瞬间（电池接管与跌落）',
        trigger: '外部 USB-C 线缆被突然拔出，VBUS 迅速回落。',
        causalChain: [
          'D1 立即反偏阻断，防止电池反向倒灌回 USB 口。',
          '在 VBUS 跌落的极短过渡瞬间，VSYS 节点储能电容 C1 率先顶住 LDO 输入，防止电压瞬间塌陷触发 MCU 复位。',
          'R3 和 R10/R11 检测支路共同泄放 VBUS 及栅电荷。VSYS 跌至可使体二极管正偏时，它先提供电流；待 V_GS 足够负，Q1 沟道开始导通并旁路体二极管。切换是否无复位取决于实际跌落及持续时间。',
        ],
        keyNodeState: 'D1 反偏后仍有反向漏电；V_G 下降，Q1 沟道可能导通；VSYS 带载约为 VBAT 减路径压降。若低于 U2 稳压余量，+3V3 可能跌落。',
      },
      {
        phase: '阶段 4 · MCU 上电复位、锁存 BOOT0 与晶振起振',
        trigger: 'U2 经输出电容 C2 稳压输出 +3V3，再经 FB1 与旁路电容 C3 同步建立 VDDA。',
        causalChain: [
          'VDD 与 VDDA 上升的同时，U3（STM32F407VGT6）内部内核稳压器开始通过 VCAP1（49 脚）和 VCAP2（73 脚）对外置低 ESR 稳环电容 C7、C8 充电建立稳定内核电压。',
          '上电瞬间电容 C4 两端电压不能突变，暂时把 NRST 摁在低电平确保内核完成内部复位初始化；随后 R4 给 C4 缓慢充电。',
          '当 NRST 越过逻辑高门槛释放芯片的瞬间，U3 硬件锁存 BOOT0 电平（被 R6 牢牢拉低），决定从内部主 Flash 开始执行用户程序（此后运行中再改 BOOT0 不影响本次启动）。',
          '内核先靠内部 RC 振荡器启动，随后固件开启外部皮尔斯振荡电路，驱动 Y1 与两颗独立负载电容 C5/C6 起振并锁入 PLL。',
        ],
        keyNodeState: 'VDD/VDDA 稳定；C7/C8 建立双路 VCAP 核压；NRST 由低转高；BOOT0 = 低；Y1 稳定起振。',
      },
      {
        phase: '阶段 5 · 按键手动复位、SWD 调试救砖与心跳指示',
        trigger: '按下复位键 SW1，或下载器经 J3、R7、R8 连接 SWD 准备烧录/强行接管芯片。',
        causalChain: [
          '按下常开按键 SW1 时，C4 经串联限流电阻 R5 放电，NRST 被平滑拉低触发硬件复位；R5 限制瞬间峰值放电电流，保护按键镀层触点且滤除机械弹跳毛刺。',
          '调试器通过 J3.VTref 仅用于读取本板 +3V3 逻辑电平以匹配自身驱动器，绝不靠它反向给整板供电；SWDIO 与 SWCLK 分别经 33Ω 阻尼电阻 R7、R8 接入 U3，抑制长排线反射振铃。',
          '若固件误将 SWDIO/SWCLK 复用为普通 GPIO，下载器可在“Connect under Reset”模式下先拉低 J3.NRST 摁住 U3，在代码尚未运行前接管内核完成擦除救砖；程序正常跑起后由 PD12 输出高电平经 R9 点亮 LED1。',
        ],
        keyNodeState: 'NRST 可被 SW1 或 J3 可靠拉低；R7/R8 保持清晰边沿；PD12 高电平时 LED1 以约 1.3mA 点亮。',
      },
    ],
    designFromScratch: [
      {
        stepTitle: '第 1 步：核对 24Pin 全功能 USB-C 母座脚位、受电握手与接口防护',
        specToConfirm: '全功能 24Pin 封装焊盘（贴片双排 SMD 或前贴后插）、5V/PD 取电方案、仅用 USB 2.0 还是需要 USB 3.x / Alt-Mode。',
        principleAndRule:
          '24Pin 全功能座必须将 4 颗 VBUS（A4/A9/B4/B9）与 4 颗 GND（A1/A12/B1/B12）及外壳固定脚分别可靠连接；CC1（A5）与 CC2（B5）各自独立接 5.1kΩ 1% 下拉到地；D+（A6=B6）、D-（A7=B7）紧贴焊盘短接并直通低容 ESD 进 MCU。本板 STM32 无 USB 3.x PHY，8 根高速脚（TX1± A2/A3、RX1± B11/B10、TX2± B2/B3、RX2± A11/A10）和 SBU1/2（A8/B8）必须放置 No-Connect（X），严禁短接或接地；若项目用 USB 3.x 主控，则必须通过高速 MUX/Redriver 按 CC 翻转通道，并严格依据具体 PHY/MUX/Redriver 数据手册确定 TX/RX 隔直电容的颗数、容值、放置位置与共模端接，不得固定套用四颗 100nF。',
        keyConstraint: 'CC1(A5)/CC2(B5) 独立 5.1kΩ；4×VBUS 与 4×GND 全连；高速 TX/RX 严禁像 D± 直接短接！',
        datasheetFocus: '24Pin 全功能 USB-C 座子的双排焊盘（A1~A12 / B1~B12）间距与禁布区、定位柱孔径、以及 ESD 结电容 C_j（USB 2.0 ≤3pF，USB 3.x 须 ≤0.3pF）。',
        commonMistake: '① 漏接对角 VBUS/GND 导致正插有电反插掉压；② 把 CC1/CC2 短接共用一颗电阻导致 C-to-C 线无电；③ 仿照 D+/D- 把 TX1 与 TX2 直接短接造成 5Gbps 残桩彻底失效，或误把未用 SS/SBU 脚短接到 GND。',
      },
      {
        stepTitle: '第 2 步：设计双源路径管理（Q1 / D1 / R3）与充电回路（U1）',
        specToConfirm: '最大系统负载电流、充电电流、电池包是否自带 NTC 温度检测与保护板。',
        principleAndRule:
          'Q1 必须满足“D 接电池 VBAT、S 接系统 VSYS”，保证体二极管方向只允许电池流向系统、绝不允许 USB 倒灌电池。D1 选低正向压降肖特基以减少发热与压降；R3 需确保拔掉 USB 后能迅速拉低栅极，同时兼顾插 USB 时的静态泄放电流。',
        keyConstraint: 'V_BUS − V_F(D1) > V_BAT(max)；|V_GS(th)| 与 R_DS(on) 必须按电池最低放电电压校核（而非标称电压）！',
        datasheetFocus: 'PMOS 看低 V_GS 下的 R_DS(on)（如逻辑电平 MOS，确认在 −2.5V 或 −3.0V 仍能充分增强进入低阻欧姆区）；肖特基看高温下的反向漏电流 I_R（漏电过大会把电池倒灌进 VBUS 抬高 Q1.G！）。',
        commonMistake: 'Q1 画反导致插 USB 时 5V 经体二极管直灌锂电池引发安全事故；或者肖特基高温漏电太大，把 VBUS 微微顶起导致 R3 拉不动 Q1.G、电池无法导通。',
      },
      {
        stepTitle: '第 3 步：选定低功耗 LDO（U2）并规划 VDD / VDDA / VBAT / VCAP',
        specToConfirm: 'MCU 满载与外设总电流、休眠待机电流预算、ADC 精度需求。',
        principleAndRule:
          '选择低压差 CMOS LDO 保证电池末端不掉电。MCU 的每一对 VDD/VSS 电源脚都必须各自配一颗紧贴引脚的去耦电容（切勿多脚共用一颗远端电容）。VDDA 经磁珠 FB1 与去耦电容接入；核对所选 MCU 型号的 VCAP 引脚数量与总容值及 ESR 上下限。',
        keyConstraint: 'V_BAT(min) − V_DO(LDO) ≥ V_DD(min)；每对 VDD/VSS 就近配去耦电容；VCAP 仅接电容到地。',
        datasheetFocus: 'STM32 Datasheet 的 “Power supply scheme” 整图与 “Embedded regulator” 表格（明确是否需要外置 VCAP 以及 VDDA 与 VDD 的上电/压差限制）。',
        commonMistake: '把老型号无 VCAP 的画法照搬到带 VCAP 的型号上，或误把 VCAP 标成电源网络连到 +3V3。',
      },
      {
        stepTitle: '第 4 步：确定复位网络（NRST）与启动模式引脚（BOOT0）',
        specToConfirm: '复位保持时间、是否需要按键复位与调试器硬件复位。',
        principleAndRule:
          '查阅 MCU 手册确认 NRST 内部是否自带弱上拉；即使自带，工业环境下外加一颗 R4 上拉与 C4 滤波电容更稳妥。C4 容值不可过大，必须保证调试器能轻松拉低实现硬件复位。BOOT0 必须有确定下拉（不要悬空），如需现场串口升级可串联跳线/按键上拉到 +3V3。',
        keyConstraint: 'C4 容值遵循厂商硬件指南上限（通常不随意增大到微法级）；BOOT0 严禁浮空。',
        datasheetFocus: 'AN4488 / AN4661 等官方 “Getting started with hardware development” 中的推荐 NRST 原理图与内部弱上拉阻值范围。',
        commonMistake: 'C4 放成几十微法导致 ST-Link 拉不动 NRST 连接失败；按下按键时未串 R5 导致电容直接硬短路磨损触点。',
      },
      {
        stepTitle: '第 5 步：匹配无源晶振 Y1 与负载电容 C5 / C6',
        specToConfirm: '目标主频与串口/USB 对时钟精度的要求（ppm）、晶振标称负载电容 C_L、最大 ESR 与驱动功率 DL。',
        principleAndRule:
          '晶振两颗外部电容 C5、C6 从晶振两端看进去是串联关系，再与 PCB 走线及芯片引脚杂散电容 C_stray 并联等于标称 C_L。同时必须核算芯片内部反相器跨导 g_m 是否满足起振增益裕量，且晶振实际功耗不超过其最大驱动电平 DL。',
        keyConstraint: 'C5 = C6 ≈ 2 × (C_L − C_stray)；增益裕量 Gain_margin = g_m / g_m(crit) ≥ 5；必须选用 C0G/NP0 材质电容！',
        datasheetFocus: 'ST 应用笔记 AN2867（振荡器设计指南）与晶振手册的 C_L、ESR（R_m）、C_0、最大 Drive Level。',
        commonMistake: '误把标称 C_L 直接当成 C5/C6 的值（忘记乘以 2 且减杂散电容）；错用 X5R/X7R 电容导致频偏随温度剧烈漂移；把 4 脚无源晶振的两个金属外壳地脚焊错。',
      },
      {
        stepTitle: '第 6 步：引出 5 线完整 SWD 调试口与最小状态指示 LED1',
        specToConfirm: '所用调试器线序、是否需要串口打印日志（顺带引出 UART TX/RX 测试点）。',
        principleAndRule:
          'SWD 座绝不只引 SWDIO/SWCLK 两根线，标准至少引出 VTref、SWDIO、SWCLK、GND、NRST 五线（带防呆缺口）。在 SWDIO/SWCLK 串接小阻尼电阻改善长排线反射，并加一颗心跳 LED1（串限流电阻 R9）用于最快验证 MCU 供电、时钟与固件运行。',
        keyConstraint: 'SWD 必须包含 GND 与 NRST；LED1 限流电阻 R9 = (V_DD − V_F) / I_LED，控制电流在安全指示范围。',
        datasheetFocus: 'MCU 引脚复用表（确认未误把外部外设接到 SWDIO/SWCLK/NRST）与 LED 正向压降 V_F。',
        commonMistake: '省掉 NRST 导致固件误锁调试口后只能上热风枪或飞线救砖；省掉 VTref 导致隔离/电平自适应下载器拒绝工作；LED 极性画反。',
      },
    ],
    componentMatrix: [
      {
        refDes: 'J1',
        name: '24Pin 全功能 USB-C 母座（本板按 USB 2.0 接线）',
        whyHere: '引入 4×VBUS、4×GND、独立 CC1/CC2 与双面镜像并联的 D+/D−，满足正反盲插取电与 USB 2.0 通信。',
        keySpec: '24Pin 双排焊盘封装图、A4/A9/B4/B9 与 A1/A12/B1/B12 全连、额定载流、屏蔽壳与定位柱机械强度。',
        ifRemoved: '失去外部 USB 供电与通信入口，无法充电或枚举，只能靠已装电池独立运行。',
        ifWrongPart: '漏接对角电源/地脚或漏并 A6/B6、A7/B7 会导致单面有电或单面无法枚举；未用 SS/SBU 误短接会破坏接口。',
      },
      {
        refDes: 'R1 / R2',
        name: 'USB-C 独立 CC1/CC2 下拉电阻 (Rd)',
        whyHere: '向 Type-C 源端声明受电身份以合闸 VBUS，两颗独立确保正反插与带芯片线缆均正常握手。',
        keySpec: '标准 Rd 阻值、1% 精度（容差过宽可能被严格源端拒认）。',
        ifRemoved: '插任何标准双头 USB-C 线缆时 VBUS 永久为 0V，整板毫无反应。',
        ifWrongPart: '两脚短接共用一颗会在 eMarker 线缆下失灵；阻值偏差过大触发错误供电模式或无法握手。',
      },
      {
        refDes: 'D2',
        name: 'USB 2.0 双路低容 ESD 保护阵列（USBLC6-2SC6）',
        whyHere: '紧贴 J1 串联在 D+/D− 直通路径上（1↔6 走 D+、3↔4 走 D−，5 脚接 VBUS，2 脚接地），就近泄放热插拔静电脉冲。',
        keySpec: '低结电容（USB 2.0 需 ≤3pF）、钳位电压低于 PA11/PA12 极限耐压、直通引脚排布。',
        ifRemoved: '按开路分析 D+/D− 直通路径断开无法枚举；若仅飞线旁路不贴则失去端口静电防护。',
        ifWrongPart: '结电容过大畸变 USB 眼图导致丢包；引脚焊反或击穿短路会把 D+/D− 拉死，能取电却不枚举。',
      },
      {
        refDes: 'R10',
        name: 'VBUS 插入检测分压上臂电阻',
        whyHere: '与 R11 组成安全分压网络，将 5V VBUS 缩放到约 3.0V 送入 PA9，供自供电状态下固件判断主机是否在线。',
        keySpec: '10kΩ 1% 精度，与下臂 R11 配合确保 5V 时高于逻辑高门槛且不超 GPIO 电压限制。',
        ifRemoved: 'R10 开路，PA9 仍由 R11 下拉，插线也约 0V。拔线后按 PA9 高阻、仅有 D1 漏电 100µA 估算，Q1.G≈1.0V，PA9≈0V。',
        ifWrongPart: '阻值偏大拉低 PA9 导致高电平裕量不足；短接会把 5V 直接加在 PA9 上。',
      },
      {
        refDes: 'R11',
        name: 'VBUS 插入检测分压下臂电阻',
        whyHere: '与 R10 确定 PA9 分压比例并在拔线后把 PA9 可靠拉回低电平，同时辅助泄放 VBUS 残余电荷。',
        keySpec: '15kΩ 1% 精度（5V × 15 / 25 = 3.0V），兼顾低静态耗电与拔线回落速度。',
        ifRemoved: 'R11 开路，插线时 PA9 经 R10 趋近 VBUS，须核容限。拔线后 PA9 仍经 R10、R3 接地。若 PA9 高阻、仅有 D1 漏电 100µA，R10 几乎无压降，PA9 和 Q1.G 均约 1.0V。',
        ifWrongPart: '阻值过小会使 5V 输入时 PA9 达不到逻辑高；阻值过大则分压偏高并易受漏电干扰。',
      },
      {
        refDes: 'U1',
        name: '单节锂电线性充电控制器（TP4056）',
        whyHere: '在插 USB 时由 VBUS 独立向 J2 电池按涓流/恒流/恒压/截止曲线充电，不受 VSYS 系统负载干扰。',
        keySpec: '输入耐压、充电截止电压 4.2V 精度、PROG 充电电流设定、散热焊盘热阻与温度保护引脚。',
        ifRemoved: '电池无法经 USB 充电，系统仅能靠 USB 经 D1 供电或消耗电池存量。',
        ifWrongPart: '充电电流设得超过电芯允许倍率或缺失外围保护与散热会引起过热风险；本教学图省略了外围设定与保护网络。',
      },
      {
        refDes: 'J2',
        name: '受保护单节 3.7V 锂电池接口',
        whyHere: '接入自带保护板（PCM）的单节 3.7V 锂电池组，为离网运行提供能量来源并配合防呆插头防反接。',
        keySpec: '防呆极性定义、额定载流、配合带过充/过放/过流保护板的电池包（严禁直连裸电芯）。',
        ifRemoved: '拔掉 USB 后整板立刻断电，仅能作为纯 USB 供电板工作。',
        ifWrongPart: '线序正负反接会直接烧毁充电芯片 U1 与路径管 Q1，接触电阻过大会导致带载跌压复位。',
      },
      {
        refDes: 'D1',
        name: 'VBUS 路径隔离肖特基二极管',
        whyHere: '插 USB 时低损耗把 VBUS 送向 VSYS；拔 USB 时反偏阻断电池倒灌回 USB 口与 Q1 栅极。',
        keySpec: '正向压降 V_F、连续电流 I_F、高温下反向漏电流 I_R、反向耐压 V_R。',
        ifRemoved: 'USB 无法供电给系统，或拔 USB 后电池倒灌 USB 接口并抬高 Q1 栅极。',
        ifWrongPart: '普通硅管 V_F 过高导致发热大且压差不足；高温漏电大的肖特基会微微顶起 Q1.G 使电池切不过来。',
      },
      {
        refDes: 'Q1',
        name: '电池路径切换 PMOS（D 接电池、S 接 VSYS）',
        whyHere: '拔 USB 时低阻接通电池供系统；插 USB 时彻底关断，让充电芯片独立准确管理电池。',
        keySpec: '低 V_GS 逻辑电平型、R_DS(on)@电池最低电压、V_DSS、I_D。',
        ifRemoved: '拔掉 USB 后整板立刻断电，无法由电池供电。',
        ifWrongPart: 'D/S 反接会导致插 USB 时 5V 经体二极管直灌锂电池引发鼓包危险；|V_GS(th)| 过高导致电池半导通发烫掉压。',
      },
      {
        refDes: 'R3',
        name: 'Q1 栅极下拉泄放电阻',
        whyHere: '与 R10/R11 检测分压支路共同泄放 VBUS 与 Q1.G。按 PA9 高阻、忽略其余支路估算，下拉等效阻值为 10kΩ∥25kΩ≈7.14kΩ。',
        keySpec: '阻值需兼顾泄放速度、抵抗 D1 反向漏电流能力与插 USB 时的静态损耗。',
        ifRemoved: '拔掉 USB 后仍可经 R10+R11（25kΩ）下拉，泄放变慢、漏电引起的栅压升高。是否复位取决于 VSYS、V_GS、C1、负载与 U2 压差余量。',
        ifWrongPart: 'R3 增大使 VBUS 等效泄放电阻变大但受 R10/R11 支路限制；D1 的反向漏电可能抬高 Q1.G。复核带载 V_GS 和温度。',
      },
      {
        refDes: 'C1',
        name: 'VSYS 与 LDO 输入储能去耦电容',
        whyHere: '在拔掉 USB 到 Q1 完全导通的微秒切换窗口兜住 VSYS，同时稳住 U2 输入端。',
        keySpec: '耐压留余量、足够有效容值（按偏压后算）、低 ESR。',
        ifRemoved: '热拔 USB 瞬间 VSYS 产生深跌落，MCU 立刻掉电复位。',
        ifWrongPart: '容值过小兜不住切换瞬态；容值过大则插 USB 瞬间产生过大浪涌冲击触发前级限流。',
      },
      {
        refDes: 'U2',
        name: '3.3V 低压差 CMOS LDO（RT9013-33）',
        whyHere: '将波动的 VSYS（3.5V~4.8V）线性稳压为低噪声 +3V3，在电池放电末端仍保持足够稳压余量。',
        keySpec: '带载压差 V_DO（如 0.2V 需 VSYS ≥ 3.5V）、静态电流 I_Q、PSRR、封装热阻与输出电流能力。',
        ifRemoved: '+3V3 与 VDDA 全部失电，U3 及所有 3.3V 外设停止工作。',
        ifWrongPart: '错用压差 >1V 的 1117 会在电池高电量时就提前跌出稳压区触发复位；引脚序选错直接烧毁。',
      },
      {
        refDes: 'C2',
        name: 'LDO 输出稳环与储能电容',
        whyHere: '紧贴 U2.VOUT 接地，满足 LDO 闭环相位裕度要求并就近吸收 +3V3 负载阶跃电流。',
        keySpec: '10µF/10V X7R，核对直流偏压后有效容值及 U2 手册要求的 ESR 稳定窗口。',
        ifRemoved: 'LDO 环路易振荡或带载阶跃下陷加深，导致 U3 随机复位。',
        ifWrongPart: '容值过小或 ESR 落在稳定区外会引发持续高频纹波；耐压过低导致偏压衰减严重。',
      },
      {
        refDes: 'FB1',
        name: 'VDD → VDDA 模拟域隔离磁珠',
        whyHere: '衰减数字核与 IO 切换叠加在 +3V3 上的高频噪声，为 MCU 内部 ADC 与 PLL 提供安静电源。',
        keySpec: '低 DCR（避免 VDDA 与 VDD 压差超手册限制）、目标频段阻抗、额定电流。',
        ifRemoved: '开路会使 VDDA 失电导致整颗 MCU 卡在复位态无法启动；直连则可开机但模拟底噪与 PLL 抖动上升。',
        ifWrongPart: '错焊成普通电阻或高 DCR 磁珠导致 VDDA 显著低于 VDD，违反芯片压差规范甚至触发闩锁。',
      },
      {
        refDes: 'C3',
        name: 'VDDA 模拟域本地旁路电容',
        whyHere: '紧贴 U3 的 VDDA/VSSA 脚就近旁路高频毛刺，为内部 POR、PLL 与 ADC 参考提供低阻抗退耦。',
        keySpec: '1µF/10V X7R 低 ESL（投板时再按手册并联高频小容），回流直连 VSSA。',
        ifRemoved: 'FB1 后端失去低阻退耦，ADC 采样跳动增大且 PLL 抗干扰能力下降。',
        ifWrongPart: '容值过小或回流路径绕远会削弱模拟域滤波，高 ESR 电容易在开关毛刺下抬高底噪。',
      },
      {
        refDes: 'U3',
        name: 'STM32F407VGT6 主控 MCU（LQFP100）',
        whyHere: '整板核心控制器，经 PA11/PA12 处理 USB 2.0 FS 通信、PA9 检测 VBUS、PD12 驱动心跳灯并经 SWD 调试。',
        keySpec: 'LQFP100 封装引脚定义、双 VCAP 接法、全组 VDD/VSS 就近去耦，无备份电池时 VBAT 接 +3V3 切勿接锂电。',
        ifRemoved: '无主控运行，USB 枚举、逻辑控制与心跳指示全部停止。',
        ifWrongPart: '封装或型号换错会改变 VCAP 数量与引脚映射；把 VBAT 误接 4.2V 锂电会超出引脚耐压上限。',
      },
      {
        refDes: 'R4 / C4 / R5',
        name: 'NRST 上电复位与按键消抖网络',
        whyHere: '保证电源就绪后再释放复位，过滤外界干扰脉冲，R5 限制按 SW1 时 C4 的瞬态放电电流。',
        keySpec: 'C4 容值上限（须适配调试器拉低能力）、R4 上拉阻值、R5 限流阻值。',
        ifRemoved: '删 C4 易受静电或电源毛刺误复位；删 R4 若芯片无强上拉则复位脚易飘移。',
        ifWrongPart: 'C4 选太大导致下载器拉不动 NRST 无法进入复位连接；R5 选太大则按下按键拉不到逻辑低电平。',
      },
      {
        refDes: 'SW1',
        name: '常开机械复位按键',
        whyHere: '人工调试或死机恢复时经 R5 将 C4 放电并把 NRST 拉低，实现可靠硬件重启。',
        keySpec: '常开（NO）触点结构、四脚内部连通关系核对、额定机械寿命与接触电阻。',
        ifRemoved: '失去手动按键复位功能，仍可依赖上电复位和 J3 调试器复位。',
        ifWrongPart: '四脚按键旋转 90 度焊错到常通对脚会把 NRST 永久锁死在低电平，MCU 无法启动。',
      },
      {
        refDes: 'Y1 / C5 / C6',
        name: '无源晶振与独立负载匹配电容',
        whyHere: '与 MCU 内部反相器构成皮尔斯振荡器，提供高精度、低温漂系统主时钟。',
        keySpec: 'C_L 与 C5/C6 按 2×(C_L − C_stray) 匹配、Y1 最大 ESR 与 DL、电容必须为 C0G/NP0 材质。',
        ifRemoved: '外部高速时钟无法起振（只能退回精度较低的内部 RC，USB 与高精度串口易误码）。',
        ifWrongPart: 'C5/C6 错用 X7R 导致温漂频偏；容值不匹配导致频偏或起振裕量不足、低温停振。',
      },
      {
        refDes: 'C7',
        name: 'VCAP1（49 脚）内部核压稳环电容',
        whyHere: '为 STM32F407VGT6 内部内核稳压器 VCAP1 支路提供闭环相位补偿与高频瞬态支撑。',
        keySpec: '严格按手册选 2.2µF 低 ESR（X5R/X7R）陶瓷电容，紧贴 49 脚就近接地。',
        ifRemoved: '内部内核稳压器失稳或无法建立核压，芯片死机且 SWD 失联。',
        ifWrongPart: '错把 VCAP1 连到 +3V3 会直接过压锁死或烧毁内核；ESR 过高导致低温随机死机。',
      },
      {
        refDes: 'C8',
        name: 'VCAP2（73 脚）内部核压稳环电容',
        whyHere: '与 C7 成对为 LQFP100 封装第二路 VCAP2 核压输出提供低阻稳环补偿，不可省略或与 C7 远端共用。',
        keySpec: '2.2µF/10V 低 ESR（X5R/X7R），紧贴 73 脚就近接地，绝不接任何外部电源轨。',
        ifRemoved: '核压稳环总容值减半且局部去耦缺失，高主频或上电瞬间易掉核压死机。',
        ifWrongPart: '误接 +3V3 会损坏内核；仅按单 VCAP 型号少贴一颗或 ESR 超标都会破坏稳压环路。',
      },
      {
        refDes: 'R6',
        name: 'BOOT0 启动模式下拉电阻',
        whyHere: '在复位释放锁存瞬间把 BOOT0 牢牢钉在低电平，保证每次上电都从主 Flash 运行程序。',
        keySpec: '阻值须足以可靠拉低且允许外接跳线/按键上拉时安全覆盖。',
        ifRemoved: 'BOOT0 悬空，CMOS 输入脚受静电或手指感应随机变高，板子时好时坏不跑程序。',
        ifWrongPart: '阻值选成 0Ω 死接地后，将来需要进入系统 Bootloader 救砖时会失去串口升级入口。',
      },
      {
        refDes: 'J3',
        name: 'SWD 五线调试座（VTref/SWDIO/SWCLK/GND/NRST）',
        whyHere: '引出标准五线调试接口，既支持常规在线烧录与单步仿真，也支持按住 NRST 强行救砖。',
        keySpec: '防呆线序标注、包含 VTref 与 NRST、良好接地回流，VTref 仅采样不反供整板。',
        ifRemoved: '无法通过调试器烧录固件或在线排查寄存器状态。',
        ifWrongPart: '省掉 NRST 导致锁死调试脚后无法硬件救砖；SWDIO/SWCLK 线序交叉或漏接 GND 会报找不到目标。',
      },
      {
        refDes: 'R7',
        name: 'SWDIO 串联阻尼电阻',
        whyHere: '串接在 U3 与 J3 的 SWDIO 之间，吸收杜邦线/排线反射过冲并在插拔异常时提供轻微限流。',
        keySpec: '33Ω 0402/0603，紧靠信号源或排针端布置。',
        ifRemoved: 'SWDIO 数据通道完全开路，下载器无法与内核握手读取 IDCODE。',
        ifWrongPart: '阻值选到几千欧姆会拖垮上升沿导致高频 SWD 通信失败；过大容性负载下需降低 SWD 时钟。',
      },
      {
        refDes: 'R8',
        name: 'SWCLK 串联阻尼电阻',
        whyHere: '串接在 SWCLK 时钟线上，抑制长排线边沿振铃防止时钟回勾引起多次误采样。',
        keySpec: '33Ω 0402/0603，保证时钟边沿单调无明显过冲。',
        ifRemoved: 'SWCLK 时钟路径中断，调试器无法驱动内核同步通信。',
        ifWrongPart: '阻值过大导致时钟边沿过缓在较高下载速率下校验失败；与 SWDIO 交叉接错直接失联。',
      },
      {
        refDes: 'R9',
        name: '心跳 LED1 限流电阻',
        whyHere: '限制 PD12 高电平点亮 LED1 时的支路电流，避免超过 GPIO 灌/拉电流上限并控制合适亮度。',
        keySpec: '1kΩ（PD12=3.3V、绿灯 V_F≈2.0V 时电流约 1.3mA），兼顾功耗与清晰指示。',
        ifRemoved: 'LED1 支路开路不亮，无法通过板载指示灯观察固件心跳。',
        ifWrongPart: '短接或阻值过小会使 GPIO 过流发烫甚至烧坏 LED；阻值过大导致微亮难以辨认。',
      },
      {
        refDes: 'LED1',
        name: '绿色高电平心跳指示灯',
        whyHere: '采用 PD12 → R9 → LED1 → GND 高电平有效接法，上电闪灯即可直观确认供电、时钟与固件存活。',
        keySpec: '0603 绿色贴片 LED，核对正向压降 V_F（约 2.0V）与阴极丝印极性。',
        ifRemoved: '失去肉眼可见的心跳状态指示，但 MCU 本身仍可继续执行代码。',
        ifWrongPart: '正负极反贴会导致 PD12 正常输出高电平时仍常灭（R9 两端压降接近 0V），易误判为芯片未运行。',
      },
    ],
    pcbLayoutRules: [
      {
        rule: '每对 VDD/VSS 与 VCAP 电容必须“先过电容焊盘、再进 MCU 引脚”，严禁远端共用',
        reason: '走线和过孔的寄生电感会隔绝高频去耦效果；电容引脚到 MCU 引脚及地平面的总回路必须压缩到最短。',
      },
      {
        rule: '晶振 Y1 与 C5/C6 紧贴 OSC_IN/OSC_OUT，走线等长对称、外圈包地、正下方禁走任何其他信号线',
        reason: '晶振回路是高阻抗微小信号，杂散电容会直接拉偏频率，外部噪声串入会引起时钟抖动甚至停振；包地屏蔽且下方保持完整参考地。',
      },
      {
        rule: '24Pin USB-C 座子双排小间距焊盘严格按手册控阻焊桥，D+/D−（及若启用的 SS 高速对）到 ESD 必须“一字直通”无长残桩',
        reason: '24Pin 全功能座内排引脚间距极窄（典型 0.5mm 级），易连锡桥接；ESD 支线残桩会引入寄生电感削弱抗静电并恶化 90Ω 差分阻抗；未用 SS/SBU 焊盘只留孤立焊盘不拉多余铜线。',
      },
      {
        rule: '路径管理大电流路径（VBUS → D1 → VSYS 与 J2 → Q1 → VSYS）铺短粗铜皮',
        reason: '降低充电与峰值放电下的压降与温升，同时减小寄生电感避免拔插切换瞬间产生过冲振铃。',
      },
      {
        rule: 'NRST 与 BOOT0 走线远离开关电源电感、SW 节点与外部接口',
        reason: '高阻复位线一旦感应到尖峰毛刺，会导致整机在看似正常的工作中发生莫名其妙的随机重启。',
      },
    ],
    selfDesignChallenges: [
      {
        scenario: '同事画的 SYS-02 在插着 USB 时工作正常，拔掉 USB 后整板瞬间灭灯；但量电池明明满电，量 Q1.G 却发现还有接近 1V 以上的诡异电压。问题最可能出在哪里？',
        hint: '想想是谁在拔掉 USB 后还能偷偷往 Q1 栅极送电流！',
        answer:
          '先断电核对 D1 方向、R3/R10/R11 和 Q1 接脚。按 PA9 高阻且忽略其他泄放或回灌，VBUS=Q1.G 到地为 R3∥(R10+R11)=7.14kΩ。若假设 D1 漏电 100µA，则 V_G≈0.714V；R3 开路时仍经 25kΩ 泄放，估算约 2.5V。分别测 V_G、V_S、VBAT 和 VSYS，计算 V_GS 并查 AO3401A 的导通电阻测试条件；若仍不稳，还要查其他漏电、C1 有效容值、负载和 U2 压差。100µA 是纸面题设，不是二极管的保证漏电值。',
      },
      {
        scenario: '板子在常温办公室一切正常，一放进 −20°C 高低温箱就再也跑不起来，串口无输出。硬件上最先重点排查 SYS-02 里的哪两个子模块？',
        hint: '低温下哪些器件参数会发生剧烈恶化？',
        answer:
          '① 晶振回路（模块 E）：低温下晶振 ESR 升高且电容容值/芯片跨导变化，若设计时起振增益裕量不足或 C5/C6 错用了 X5R/X7R（而非 C0G），极易低温停振或频偏。② 电源路径与 LDO（模块 B/C）：锂电池低温内阻激增导致瞬态压降变大，若 U2 压差余量太紧或 Q1 在低 V_GS 下 R_DS(on) 偏大、或者 VCAP 电容低温 ESR 暴涨/容值塌陷，都会造成内核欠压死机。',
      },
      {
        scenario: '你在做首板 Bring-up，ST-Link 提示 “No target connected”，但量 +3V3 正常。请按因果顺序说出 4 个最快的排查点。',
        hint: '对照「上电开机启动链」和「SWD 排查链」逐个排除。',
        answer:
          '① 核对 VDDA 与 VCAP：VDDA 是否因 FB1 虚焊/漏贴而掉电，VCAP 是否出现正常的低内核压（若等于 0V 或 3.3V 说明 VCAP 短路/错接）；② 核对 NRST 电平：是否被 C4 短路、SW1 焊反或外围拉死在低电平；③ 核对 J3.VTref 与 GND：是否可靠接通，且 SWDIO/SWCLK 线序未交叉；④ 尝试在调试器开启 “Connect under Reset” 按住复位再连接，排除芯片内既有代码误关闭调试引脚或进入深度休眠。',
      },
    ],
  },

  /* =========================================================================
   * SYS-03: ATE Programmable Anti-Backfeed DUT Supply + Level-Shifted IO
   * ========================================================================= */
  'comp-ate-prog-port': {
    designGoal:
      '能独立设计一条面向多电压域待测板（DUT）的 ATE/治具测试通道：支持软件精准调压、阻断外部带电倒灌、高边无损测流，以及自动跟随 DUT 电压、顶牛不烧片的显式方向数字 IO。',
    architectureWhy: [
      {
        naiveIdea: '为什么不直接用两颗普通电阻搭固定 LDO，或者用一颗数字电位器替换 R1/R2 来调压？',
        whyItFails:
          '固定 LDO 无法适配不同电压域的 DUT；而廉价数字电位器往往存在绝对阻值容差大（±20%）、滑动端接触电阻随温度飘移、且引脚耐压受限的问题，更关键的是很多数字电位器上电默认在不确定档位。',
        howThisSolvesIt:
          '精密分压 R1/R2 设定基线，DAC 经 R3 注入偏置，调压斜率由 −R1/R3 决定。DAC 高阻时输出约 2.67V，可能高于 DUT 额定电压，须先锁住 U2.EN。',
      },
      {
        naiveIdea: '为什么一定要买贵的显式方向芯片（74LVC1T45），还要浪费 MCU 一根 DIR 引脚？用自动双向电平转换（如 TXB0108）多省事！',
        whyItFails:
          '自动双向芯片本质靠内部极弱的维持驱动配合边沿单稳态加速器工作：一旦接上 ATE 治具长排线（分布电容大）、串联限流电阻 R4、或遇到外部上拉电阻，微弱驱动就会被外电路拉偏，触发双方来回误判方向引发高频自激振荡，波形彻底失真。',
        howThisSolvesIt:
          '借鉴 Glasgow 与 Bus Pirate 5 等成熟开源测试工具：对单向/半双工高速信号坚持使用显式 DIR 方向控制（74LVC1T45/2T45/8T245），提供强推挽驱动、干净边沿与极佳容性负载耐受度，同时自带 I_off 掉电高阻特性。',
      },
      {
        naiveIdea: '为什么不在本板和 DUT 之间直接串联一颗采样电阻测电流，反而要用高边采样（R_SHUNT + INA180）放在正极轨？',
        whyItFails:
          '如果把采样电阻放在地线（低边），DUT 的地电位会被 I_DUT × R_SHUNT 抬高且随电流实时波动：一方面抬高后的地会破坏单端数字 IO 的逻辑低电平参考，另一方面只要 DUT 同时插了示波器地夹、USB 线或治具金属屏蔽壳，就会把采样电阻直接旁路短路，测流彻底失效。',
        howThisSolvesIt:
          '高边采样把 R_SHUNT 串在正电源轨上，保持本板与 DUT 共享同一低阻参考地，既不破坏 IO 逻辑电平参考，又不会被外部共地旁路，还能真实检测到 DUT 对地短路故障电流。',
      },
    ],
    stateWalkthrough: [
      {
        phase: '阶段 1 · 上电初始化与防高压冲顶（最容易烧 DUT 的时刻！）',
        trigger: '测试治具主控刚通电，尚未通过 I2C 配置 DAC（U1）。',
        causalChain: [
          '在三电阻星型注入拓扑中，V_DUT 与 V_DAC 呈**反向**线性关系：DAC 输出越低（如上电默认 0V），R3 从 FB 抽走越多电流，LDO 会把 V_DUT 推到**最高**输出电压！',
          '复位时由 R_EN 将 U2.EN 下拉。此举会关断稳压器，输出电容、外接供电及 DAC 经 R3 与 R1 的路径仍可能使 V_DUT 有残压。',
          'MCU 启动后先通过 I2C 把 DAC 写入安全低电压对应的目标值，确认就绪后再拉高 U2.EN 启用 V_DUT。',
        ],
        keyNodeState: 'U2.EN 为低，实测 V_DUT 和 VCCB。只有满足 U4 的供电隔离条件才可按高阻态分析。',
      },
      {
        phase: '阶段 2 · DAC 动态调压稳态（KCL 电流平衡）',
        trigger: 'U2.EN 拉高使能，U1 输出受控偏置电压 V_DAC。',
        causalChain: [
          '在输入裕量、负载、温度和输出范围允许的闭环工况下，FB 接近 V_FB，以下近似忽略反馈脚输入电流。',
          '由基尔霍夫电流定律（KCL），流入 FB 的支路电流之和等于零：因此流经 R1 的电流必须精确平衡 R2 对地电流与 R3 支路电流的代数和。',
          '当 MCU 命令 V_DAC 升高时，经 R3 注入 FB 的电流增加（或抽走减少），为维持 FB 电位不变，U2 必须压低 V_DUT 使 R1 下流电流等量减少；反之 V_DAC 降低则 V_DUT 精准升高。',
        ],
        keyNodeState: 'FB≈1.204V；在线性调节范围内 U2.OUT 反向跟随 V_DAC。J1 处 V_DUT 还要扣除分流电阻压降，调档后核对稳定时间。',
      },
      {
        phase: '阶段 3 · 高边电流采样与 IO 电平自适应跟踪',
        trigger: 'V_DUT 建立并经 J1 给待测板供电，同时主控与 DUT 通信。',
        causalChain: [
          'DUT 工作电流经 R_SHUNT 产生微小压差 V_sense = I_DUT × R_SHUNT；INA180（U3）从焊盘内侧四线 Kelvin 取样，在承受高共模母线电压 V_DUT 的同时，仅将差模压差按固定增益放大送往主控 ADC。',
          '与此同时，V_DUT 的分支接入电平转换芯片 U4 的 VCCB 电源脚：在 U4 推荐供电范围内（图示 74LVC1T45 覆盖 1.65~5.5V），B 侧输出逻辑高电平随 V_DUT 同步跟踪；若测试 1.2V 低压 DUT（低于 LVC 1.65V 下限），须改选 SN74AXC1T45（0.65~3.6V）并复核引脚、DIR 参考域与时序。',
          'MCU 先把 DIR 设为目标方向，再在 A 侧（固定 +3V3）收发数据，U4 以强推挽在 B 侧（跟踪 V_DUT）输出干净波形。',
        ],
        keyNodeState: 'U3 读到流过 R_SHUNT 的合计电流，包含 U4.VCCB 支路。用假负载校验斜率，做微电流判断前先量空载基线。',
      },
      {
        phase: '阶段 4 · 接错/方向冲突（双推挽顶牛故障态）',
        trigger: '因脚本 Bug 或 DIR 切换时序错位，U4 的 B 脚输出高电平而 DUT 引脚同时强输出低电平。',
        causalChain: [
          '若用导线旁路 R4，冲突电流主要受两端输出级及连线阻抗限制，可能损坏引脚。R4 开路则会直接断开通信路径。',
          'R4 串接时 I_fault≈V_DUT/(R4+R_on1+R_on2)。即使估算只有 10mA，也要核查双方引脚能力、持续时间及热应力，不能靠串阻长期允许方向冲突。',
          '同时 R4 与紧贴 J1 的低容 ESD（D1）配合，在插拔静电冲击时分担电流进一步保护 U4。',
        ],
        keyNodeState: '检查 R4 两端压差及 DIR 切换时刻。在故障记录中寻找持续冲突，不用实板故意对驱。',
      },
      {
        phase: '阶段 5 · 治具断电而 DUT 仍带电（双道防倒灌拦截）',
        trigger: '维修或调试时关闭了本治具供电，但 J1 上仍插着自带电池或外接电源的 DUT。',
        causalChain: [
          '电源侧查 U2.OUT→IN 的反向漏电规格。在 VEN≤0.5V、0V≤VIN≤VOUT 的手册条件下，I_REV 上限为 10µA；还要检查外部反馈电阻到 DAC 的支路。',
          '信号侧核对 U4.VCCA 是否真的到地、B 侧电压是否合规，依据供电隔离与 I_off 条件判断高阻和漏电。',
          '采样侧单独核查 U3 掉电时的输入容限和偏置路径。高共模工作范围不能代替掉电条件的核对。',
        ],
        keyNodeState: '分别记录治具 +5V、+3V3 残压和 DUT 的额外耗流，结合各支路的漏电上限判断。',
      },
    ],
    designFromScratch: [
      {
        stepTitle: '第 1 步：推导三电阻星型注入方程并锁死调压窗口',
        specToConfirm: '期望 V_DUT(min) 与 V_DUT(max)、DAC 输出范围 [0, V_DAC(max)]、DAC 掉电/高阻时的安全默认电压。',
        principleAndRule:
          '在 FB 节点列 KCL 即可得到精确闭式公式，绝不用盲凑！注意：先由 R1/R2 决定 DAC 高阻时的默认电压，再由 R1/R3 决定 DAC 的调压斜率（灵敏度）。让 R1/R2/R3 保持在合理阻值区间并选用 0.1% 或 1% 低温漂电阻。',
        keyConstraint: 'U2.OUT ≈ V_FB(1 + R1/R2 + R1/R3) − V_DAC·R1/R3，V_DUT ≈ U2.OUT − I_shunt·R_SHUNT。仅在线性调节范围内成立。',
        datasheetFocus: 'DAC 的上电复位默认输出（Zero-scale 还是 Mid-scale！）与输出阻抗/驱动能力；LDO 的 V_FB 精度与最小输出电压。',
        commonMistake: '忘记 V_DAC = 0 对应 V_DUT 最大值，没把 U2.EN 默认下拉，结果每次开机瞬间先输出高压把低压 DUT 烧穿。',
      },
      {
        stepTitle: '第 2 步：选型防倒灌可调 LDO（U2）并核对热损耗',
        specToConfirm: '最高输入电压 +5V_IN、最低输出电压 V_DUT(min) 与最大 DUT 电流 I_DUT(max)。',
        principleAndRule:
          '逐条核查 Datasheet 是否明确标注 “Reverse Current Protection” 或 “No parasitic body diode”——普通 LDO（如 1117）绝对不合格！同时核算当 V_DUT 调到最低且电流最大时的最恶劣功耗 (V_IN − V_DUT(min)) × I_DUT(max)。',
        keyConstraint: '必须具备 V_OUT > V_IN 时的反向电流阻断；V_IN − V_DUT(max) ≥ V_DO；T_J < T_J(max)。',
        datasheetFocus: 'TPS731xx 等手册的内部框图（确认 PMOS/NMOS 衬底切换结构）、Reverse Current 指标、EN 脚是否带内部下拉及最小负载电流。',
        commonMistake: '用普通 LDO 冒充防倒灌，并在外部带电接入时把电流倒灌进本板 +5V 造成整台治具半上电发烫；只按最高输出算发热（实际最低输出时压差最大最热！）。',
      },
      {
        stepTitle: '第 3 步：选定 R_SHUNT 与高边检流放大器（U3）',
        specToConfirm: '待测电流范围、允许加在 R_SHUNT 上的最大压降（压降太大会拉低 J1 端真实电压）、ADC 满量程。',
        principleAndRule:
          'R_SHUNT 需在“测量信噪比（压降越大越抗失调）”与“供电精度（压降越小 V_DUT 越准）”之间折中。高边放大器 U3 必须支持 0V 到高于 V_DUT(max) 的宽共模输入（Zero-Drift 更佳），并在其输出端预留 RC 抗混叠与 ADC 保护。',
        keyConstraint: 'V_OUT(U3) = I_DUT × R_SHUNT × Gain ≤ V_ADC(max)；P_shunt = I_DUT(max)² × R_SHUNT（需充分降额）。',
        datasheetFocus: 'INA180/INA190/INA240 的共模电压范围（含负压耐受）、输入失调电压 V_OS（决定微小电流盲区）、掉电无倒灌特性与带宽。',
        commonMistake: '把 R_SHUNT 放在 LDO 之后却忘了它造成的压降会导致大载时 DUT 端电压偏低；或者把普通运放直接当高边检流放大器（共模电压超轨直接饱和失效）。',
      },
      {
        stepTitle: '第 4 步：匹配显式方向 + I_off 电平转换器（U4）与去耦',
        specToConfirm: 'B 侧最低/最高工作电压、最高通信速率、通道方向组合（单向还是双向半双工）。',
        principleAndRule:
          '确认 U4 的 VCCA 与 VCCB 支持彼此独立且无需固定上电顺序，且两者的电压下限覆盖你最严苛的低压 DUT（如 1.2V 或 1.8V）。两侧电源脚各自紧贴独立去耦电容（CA 对 GND，CB 对 GND）。',
        keyConstraint: '明确支持 I_off（Partial Power-Down）；DIR 引脚参考哪一侧电源域必须按手册连接（如 74LVC1T45 的 DIR 参考 VCCA！）。',
        datasheetFocus: '74LVC1T45/2T45/8T245/SN74AXC1T45（若需低至 0.65V）的 V_CCA/V_CCB 范围、I_off 漏电流、DIR 参考域与最大切换速率。',
        commonMistake: '把 DIR 脚错接到 B 侧（VCCB 变化时逻辑阈值失配）；忘记在 VCCB 侧紧贴 CB 去耦电容导致 B 侧切换振铃严重。',
      },
      {
        stepTitle: '第 5 步：权衡防顶牛串阻 R4 阻值与低容 ESD（D1）',
        specToConfirm: 'U4 绝对最大输出电流 I_O(max)、外部排线寄生电容 C_cable、目标最高信号频率。',
        principleAndRule:
          'R4 是一把双刃剑：下限由安全决定（必须把 V_DUT(max) / R4 钳在 I_O(max) 之下），上限由速度决定（R4 × C_total 不能把信号上升沿拖垮导致 SPI/UART 误码）。若需兼顾极高速度与保护，可用专用限流开关或在高速口降低 R4 并严格控好 DIR。',
        keyConstraint: 'R4 ≥ V_DUT(max) / I_O(max)；f_c = 1 / (2π × R4 × C_total) ≫ 最高基频（通常 ≥ 5×~10×）。',
        datasheetFocus: 'U4 的 Continuous Output Current 极限值；ESD 器件的反向截止电压 V_RWM（须大于 V_DUT(max)）与结电容 C_j。',
        commonMistake: '省掉 R4 一次手滑顶牛烧掉多颗通道芯片；或者在高速 SPI 线上串了十几 kΩ 电阻把方波磨成正弦波。',
      },
      {
        stepTitle: '第 6 步：补充自供电 DUT 兼容与安全默认状态',
        specToConfirm: '是否需要测试“外部自供电、不需要治具出电”的 DUT。',
        principleAndRule:
          '如果 DUT 自己带电，关断 U2.EN 并让 J1 的 V_REF/V_DUT 由 DUT 侧反向输入给 U4.VCCB 即可实现电平自动跟踪；但必须确保 U4.VCCB 与 U3 不会超出最高耐压（可在入口加适当过压保护与 TVS）。',
        keyConstraint: 'U2.EN 必须加硬件下拉电阻确保 MCU 复位/未初始化时默认关断；DIR 也应设默认安全方向（通常默认为接收态 B→A，避免开机主动向外推电平顶牛！）。',
        datasheetFocus: 'MCU 复位期间 GPIO 默认态（高阻态），确保每个关键控制脚都有外部确定上下拉。',
        commonMistake: '把 DIR 默认拉成输出态，治具刚开机就把电平往外推，与正在工作的 DUT 发生短暂顶牛。',
      },
    ],
    componentMatrix: [
      {
        refDes: 'U1',
        name: 'I2C/SPI 偏置注入 DAC',
        whyHere: '把主控数字设定值转为连续可控直流电压，经 R3 精密调节 LDO 输出 V_DUT。',
        keySpec: '分辨率、INL/DNL 精度、上电复位默认输出（Zero/Mid）、是否带内部缓冲与输出范围。',
        ifRemoved: '失去可编程调压能力，V_DUT 退化为固定由 R1/R2 决定的单一电压。',
        ifWrongPart: '无缓冲 DAC 输出阻抗高，会被 R3 负载拉偏导致严重非线性；掉电上电态不明易冲高 V_DUT。',
      },
      {
        refDes: 'R3',
        name: 'DAC 偏置注入电阻',
        whyHere: '把 DAC 的电压变化按精确比例转为注入/抽离 FB 节点的电流变化，决定调压范围与步进灵敏度。',
        keySpec: '精度（0.1% 或 1%）、低温漂、阻值与 R1 的比值决定斜率。',
        ifRemoved: 'DAC 与 LDO 断开，R1/R2 使 U2.OUT 约 2.67V。对低压 DUT 有过压风险。',
        ifWrongPart: '阻值太小导致 DAC 稍微漂移就让 V_DUT 剧烈跳变甚至超出 DAC 驱动电流；太大则调不动电压。',
      },
      {
        refDes: 'U2',
        name: '防倒灌可调 LDO',
        whyHere: '产生低噪可调电源轨 V_DUT，并在本板断电而 DUT 带电时阻断反向电流。',
        keySpec: '反向电流保护、推荐连续输出上限（150mA）与过流保护范围区分（TPS731 手册 Rev.P 第5页在 90% V_NOM 下 I_CL 为最小 150、典型 360、最大 500mA，典型限流值不可当连续负载！）。',
        ifRemoved: '无法向无源 DUT 提供可控洁净电源。',
        ifWrongPart: '错用普通带寄生体二极管的 LDO，外部带电 DUT 会把电流倒灌进本板 +5V 引发半上电故障或烧片；混贴固定输出版会使 4 脚变为 NR 丧失调压。',
      },
      {
        refDes: 'R_EN',
        name: 'U2.EN 使能脚默认下拉电阻',
        whyHere: '在 MCU 复位或尚未初始化 DAC（U1）时将 U2.EN 可靠拉低关断输出，防止 V_DAC=0V 对应最高 V_DUT 在开机瞬间冲伤低压 DUT。',
        keySpec: '100kΩ（0402/0603），保证高阻态可靠拉低且不显著增加 MCU GPIO 拉高负载。',
        ifRemoved: 'U2.EN 在 MCU 复位高阻期悬空，若误开启且 DAC 尚处低电位，会直接向待测板打出最高档电压。',
        ifWrongPart: '错焊成上拉至 +5V_IN 会让 U2 上电即强行开启，失去先写 DAC 再开输出的保护时序。',
      },
      {
        refDes: 'R1 / R2',
        name: 'LDO 基准反馈分压电阻',
        whyHere: '建立 U2 反馈。DAC 高阻时约 1.204×(1+10/8.2)=2.67V，接入低压 DUT 前仍要验证输出。',
        keySpec: '高精度（0.1%/1%）、低温漂，三电阻需按 KCL 联合求解。',
        ifRemoved: 'R1 开路使输出反馈中断，有冲高风险。R2 开路则失去对地下拉，设定点改变，需重新分析 DAC 经 R3 的电流及调节范围。',
        ifWrongPart: '精度差或温漂大导致设定电压与实测电压偏差显著；阻值不匹配使默认电压超标。',
      },
      {
        refDes: 'C1 / C2',
        name: 'LDO 输入与输出本地去耦电容',
        whyHere: 'C1 紧贴 U2.IN 提供瞬态旁路，C2 紧贴 U2.OUT 缓冲 DUT 负载阶跃。TPS731 本身支持无输出电容稳定工作。',
        keySpec: 'C1: 1µF/10V X7R · C2: 2.2µF/10V X7R（核对直流偏压后有效容值，输出电容不宜过大以免拖慢调压步进斜率）。',
        ifRemoved: '漏装 C2 在动态调压或负载跳变时易诱发环路振铃与下冲；漏装 C1 在长线供电下易引发输入跌落。',
        ifWrongPart: 'C2 盲目贴上百微法大电容会使 V_DUT 下调时放电极慢，导致高低档快速切换测试判限失真。',
      },
      {
        refDes: 'R_SHUNT',
        name: '高边电流采样电阻',
        whyHere: '把流向 DUT 的电流线性转为微小压差，不破坏公共地参考即可实现全天候测流与过流告警。',
        keySpec: '阻值、精度、低温漂（合金电阻优先）、额定功率降额、尽量采用四线 Kelvin 封装/焊盘。',
        ifRemoved: '供电回路开路（若改用 0Ω 短接则失去电流监测与静态功耗筛查能力）。',
        ifWrongPart: '阻值太大导致大载下 V_DUT 显著跌落；用普通高 TCR 贴片电阻会因自热漂移严重失准。',
      },
      {
        refDes: 'U3',
        name: '高边检流放大器（如 INA180）',
        whyHere: '抑制高共模母线电压，精准放大 R_SHUNT 两端微小差模压差送给 ADC。',
        keySpec: '共模电压范围、固定增益、CMRR、输入失调电压 V_OS、带宽与掉电无倒灌。',
        ifRemoved: 'MCU 无法读取高边微小差分电压（普通 ADC 直接测会淹没在共模电压与量化误差里）。',
        ifWrongPart: '用普通运放替代会因共模超轨饱和；增益选太大在大电流下输出削顶，选太小小电流分辨不出。',
      },
      {
        refDes: 'U4',
        name: '显式 DIR + I_off 电平转换器',
        whyHere: '跨固定 +3V3 与动态 V_DUT 两域实现强推挽通信，并在任一侧掉电时自动高阻隔离。',
        keySpec: 'VCCA/VCCB 独立电压范围（SN74LVC1T45 推荐 1.65~5.5V，1.2V 档不适用须换 SN74AXC1T45 0.65~3.6V）、I_off 规范、DIR 始终参考 VCCA。',
        ifRemoved: '高压/低压两域直接对接会引发逻辑误判或经芯片内部保护二极管烧毁 IO 口。',
        ifWrongPart: '拿 LVC1T45 强测 1.2V DUT 会因低于 1.65V 下限而电平/时序失灵；换成自动双向 TXB 在长排线或串阻 R4 下极易自激振荡。',
      },
      {
        refDes: 'CA / CB',
        name: '电平转换器双电源域本地去耦电容',
        whyHere: 'CA 紧贴 U4.VCCA（+3V3）接地，CB 紧贴 U4.VCCB（V_DUT）接地，就近提供推挽边沿瞬态充电电流并保持回流闭合。',
        keySpec: '100nF/16V X7R ×2（0402/0603），紧贴各自电源引脚与公共地平面过孔。',
        ifRemoved: '漏装 CB 会使长跟踪走线电感在 B 侧高速翻转时在 VCCB 上砸出电源塌陷与边沿振铃，严重恶化抖动。',
        ifWrongPart: 'CB 选过大（如数十微法）会显著加重 V_DUT 程控调压负担；耐压不足在 5V 扩展工况下降额不够。',
      },
      {
        refDes: 'R4',
        name: '防双推挽顶牛串联限流电阻',
        whyHere: '用电阻限制两端输出冲突时的电流。3.3V/330Ω≈10mA，须分别核对 U4 与 DUT 的引脚能力和持续时间。',
        keySpec: '阻值（安全下限与速率上限折中）、额定脉冲耐受功率。',
        ifRemoved: '开路时 U4 与 DUT 的数据路径中断。改成 0Ω 时可通信，但失去这一级冲突限流。',
        ifWrongPart: '阻值过大配合排线电容形成过低截止频率，导致高速通信边沿变圆误码。',
      },
      {
        refDes: 'D1',
        name: '端口低结电容 ESD 保护二极管',
        whyHere: '紧贴 J1 端子把插拔测试夹具带来的人体静电与瞬态脉冲就近泄放到地。',
        keySpec: 'V_RWM > V_DUT(max)、超低结电容 C_j、低钳位电压 V_C。',
        ifRemoved: '频繁插拔待测板极易在干燥季节静电击穿 U4 的 B 侧 CMOS 引脚。',
        ifWrongPart: '错用高结电容电源 TVS 会与 R4 一起彻底拖垮高速信号边沿；V_RWM 太低会在高 V_DUT 时漏电拉偏电平。',
      },
    ],
    pcbLayoutRules: [
      {
        rule: 'R_SHUNT 必须采用四线 Kelvin 对称取样，走线从两焊盘正内侧中心引出并紧耦合平行走往 U3',
        reason: '大电流铜皮与焊锡本身的毫欧级电阻若被包含进采样环路，会引入远超 R_SHUNT 标称精度的测流误差与严重温漂。',
      },
      {
        rule: 'FB 三电阻星型节点（R1/R2/R3 交汇点）压缩到极限，紧贴 U2.FB 引脚摆放',
        reason: '该节点是高阻抗精密误差输入端，长走线会拾取开关噪声并直接放大反映到 V_DUT 纹波上。',
      },
      {
        rule: 'U4 的 VCCA 与 VCCB 各自紧贴独立去耦电容（CA/CB）就近下地，不要混用同一电源层',
        reason: '双电源域各自需要独立的瞬态电荷回流路径，且 V_DUT 是动态变化轨，缺去耦会造成输出边沿下冲与串扰。',
      },
      {
        rule: 'D1（ESD）紧贴 J1 接插件引脚，顺序为“J1 → D1 → R4 → U4”',
        reason: '让 D1 在静电刚进板口就先泄放绝大部分能量，剩余残压再经 R4 限流，保护能力远胜把 D1 放在 R4 后面。',
      },
      {
        rule: '多通道并行扩展时，每条通道的 V_DUT 与信号线间保持清晰间距，高边电源走线适当加宽',
        reason: '降低通道间容性串扰，并减小大电流测试时从 LDO 到 J1 端子的额外直流压降。',
      },
    ],
    selfDesignChallenges: [
      {
        scenario: '在三电阻星型注入电路中，如果测试人员想在软件里把 V_DUT 调高，他应该把 DAC 输出电压调高还是调低？如果 DAC 上电默认输出 0V，为什么极其危险？',
        hint: '在 FB 节点套用 KCL：V_FB 永远被 LDO 闭环钉死不变！',
        answer:
          '应该把 DAC 输出电压**调低**！因为 FB 电位恒等于 V_FB，流向 R2 的电流恒定；DAC 降低后经 R3 从 FB 抽走的电流增大（或注入减少），U2 必须把 V_DUT 推高让 R1 多送电流来维持 KCL 平衡。正因为这种反向关系，DAC 上电默认 0V 恰好对应整条曲线的**最高** V_DUT，若此时 U2.EN 未被硬件下拉封锁，开机瞬间会直接把最高电压砸向低压 DUT 导致烧毁。',
      },
      {
        scenario: '某位新人想省掉 U4 的 DIR 线，换成自动双向电平转换芯片后发现：空载测波形很漂亮，一插上 30cm 测试排线和 R4 电阻，SPI 时钟线上全是疯狂的高频毛刺。原因是什么？',
        hint: '回顾自动双向芯片内部“弱维持 + 单稳态边沿加速”的物理机制。',
        answer:
          '自动双向芯片（如 TXB 系列）依靠极弱的静态维持驱动和短暂边沿脉冲工作。30cm 排线的分布电容与 R4 串联后，使边沿加速脉冲结束时总线电压还没爬到另一端阈值，或引起信号反射回弹，芯片误以为是对方发起翻转，立即反向触发单稳态加速脉冲，于是形成持续自激振荡。解决方案是换回显式方向控制的 74LVC1T45/8T245（或针对 I2C 开漏改用专用带缓冲 I2C 转换器）。',
      },
      {
        scenario: '实测发现 DUT 在大电流工作时，U2.OUT 焊盘测得的电压非常准，但 J1 端子处（DUT 真正吃到的电压）明显偏低。怎么从 SYS-03 原理图定位原因并改进？',
        hint: '看看 U2.OUT 到 J1 之间串着什么器件，以及 R1 的上端接在了哪里。',
        answer:
          '原因在于压降掉在了 R_SHUNT 及高边走线电阻上（ΔV = I_DUT × (R_SHUNT + R_trace)），而 R1 采样点接在 R_SHUNT 之前（只稳住了 U2.OUT）。改进方案：① 在满足测流精度前提下适当减小 R_SHUNT 阻值；② 在保证环路稳定且防开路的前提下，把 R1 采样点移到 R_SHUNT 之后（远端 Kelvin Sense 到 J1 附近，同时在 U2.OUT 到 R1 间留小防开路保护）；③ 或用软件根据 U3 实时测得的 I_DUT 动态微调 DAC 补偿线损。',
      },
    ],
  },
};
