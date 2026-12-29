import type { CompositeDesignGuide } from '../types';

export const COMPOSITE_DESIGN_GUIDES_4: Record<
  'comp-usbpdbuckboost-wide' | 'comp-eth-rmii-qspi' | 'comp-acdc-flyback-iso',
  CompositeDesignGuide
> = {
  /* =========================================================================
   * SYS-10: Wide-Range 4-Switch Buck-Boost + USB-PD Power Stage
   * ========================================================================= */
  'comp-usbpdbuckboost-wide': {
    designGoal:
      '理解外置四开关的 Buck/Boost/过渡工作状态与双向能量路径。以 SPR 5～20V 纸面算例，把 PD 合同、功率级、电感电流及故障隔离连接起来；不把合图当可直接接电芯的完整设计。',
    architectureWhy: [
      {
        naiveIdea: '为什么不用“先 Buck 降到 5V、再 Boost 升到 12V”的两级串联方案，或者用一颗便宜的反相 Buck-Boost / SEPIC？',
        whyItFails:
          '两级串联方案效率是两级相乘（例如 0.9 × 0.9 = 0.81），在大功率（60W~140W）下损耗翻倍严重发烫，且要两颗笨重大电感。单管反相 Buck-Boost 输出是负压无法共地；SEPIC 虽然同极性但需要两颗电感（或耦合电感）和一颗扛全电流的串联高压耦合电容，大功率下效率偏低、器件应力高达 V_IN + V_OUT。',
        howThisSolvesIt:
          '四开关 H 桥 Buck-Boost 只需**一颗**共享电感，输出同极性，且 MOSFET 仅承受各自一侧的 V_IN 或 V_OUT（不叠加！）；更重要的是在 V_IN > V_OUT 或 V_IN < V_OUT 时只有一侧半桥开关、另一侧常通，效率轻易突破 95%～98%，在合适的双向控制器、电池管理与 PD 端口策略支持下才可反向供电。',
      },
      {
        naiveIdea: '既然在 Buck 模式下 Q3 常通、Boost 模式下 Q1 常通，那它是不是也会像 SYS-04 普通自举半桥一样 100% 占空比掉电炸管？',
        whyItFails:
          '如果拿两颗普通半桥驱动芯片自己乱拼，常通侧的自举电容确实会在几毫秒内漏干电，导致常通管滑入线性区瞬间炸裂！',
        howThisSolvesIt:
          '专用四开关控制器 U2 内部在设计上已专门解决常通侧供电问题：要么集成弱电荷泵持续给常通侧栅极维持高电位，要么每隔一定周期插入极短（纳秒级）的下管刷新脉冲瞬间给 C_BT 补电。',
      },
      {
        naiveIdea: '为什么 USB-C 入口还要加一颗背靠背/阻断管 Q_IN 和检流电阻 R_SNS1，不直接把 VBUS 连到 Q1 漏极？',
        whyItFails:
          '吸收超过协商或通告电流可能触发源端限流、降压或关断，具体行为取决于源端。双向模式切换时还须防止未确认角色、电压或开关状态时倒灌。',
        howThisSolvesIt:
          'Q_IN 需按主控策略管理入口和浪涌；R_SNS1 给 U2 提供输入电流反馈，使可用输出功率受合同和控制器限值约束。必须验证过载、热插拔和故障隔离是否有效。',
      },
    ],
    stateWalkthrough: [
      {
        phase: '阶段 1 · USB-C 插入与 PD 协议握手协商',
        trigger: '双头 Type-C 线缆接入支持 PD 的大功率充电头。',
        causalChain: [
          '源端确认 CC 附着后建立默认5V；入口大电容通电时机由浪涌限流和系统策略控制。',
          'FUSB302B 通过 CC/BMC 收发消息，主控读取 Source_Capabilities，按所需电压、电流及实际能力选择 Request。纸面示例以 5V/3A、9V/3A、15V/3A、20V/3A SPR 合同为范围，非所有供电端都提供这些档位。',
          '源端 Accept、切换 VBUS 后发出 PS_RDY。主控通过 FUSB302B 的 I2C/FIFO 获取状态，并通过独立 I2C 配置 SC8815 和入口开关驱动，核对 VBUS 与允许输入电流后使能功率级。',
        ],
        keyNodeState: 'CC 完成 BMC 协议握手；VBUS 升至协商档位；主控按实际合同配置 U2 输入限值，核对调节和故障响应。',
      },
      {
        phase: '阶段 2 · 纯降压模式（V_IN 显著高于 V_OUT）',
        trigger: '例如 20V PD 输入给 12V 系统/3 串锂电池供电。',
        causalChain: [
          'U2 将右侧 Boost 桥臂锁定：Q4 彻底关断，Q3 持续处于低阻欧姆区常通（由内部电荷泵/刷新维持），消除右臂开关损耗。',
          '左侧 Buck 桥臂 Q1/Q2 按占空比 D_buck ≈ V_OUT / V_IN 交替高频开关，SW1 剧烈跳变而 SW2 近似平稳等于 V_OUT。',
          '高频不连续脉冲热环路集中在**左侧**（C_IN → Q1 → Q2 → PGND），右侧输出电流连续平稳。',
        ],
        keyNodeState: 'Q1/Q2 开关；Q3 常通，Q4 常关；SW1 为方波，SW2 ≈ V_OUT；左环热、右环静。',
      },
      {
        phase: '阶段 3 · 平滑过渡模式（V_IN ≈ V_OUT 窄窗）',
        trigger: '例如 3 串电池充到 12.1V 时输入恰好为 12V，或 20V 输入微跌接近 20V 输出。',
        causalChain: [
          '在 V_IN ≈ V_OUT 附近，若强行维持纯 Buck 会撞上最小关断时间 t_OFF(min)，强行切纯 Boost 又会撞上最小导通时间 t_ON(min)，导致输出电压跳变甚至模式来回抽搐振荡。',
          'U2 自动切入 Buck-Boost 过渡模式（不同厂商采用交替 Buck/Boost 周期或四管协同调制），左右两臂均参与开关。',
          '输出电压无感平滑穿越 V_IN = V_OUT 边界，无剧烈纹波阶跃（注意此时因四管同时开关，效率略低于纯 Buck/Boost 态，且左右两环同时存在脉冲电流！）。',
        ],
        keyNodeState: 'SW1 与 SW2 同时出现脉冲切换；V_OUT 平滑穿越交界无跳变；效率略降 1~2%。',
      },
      {
        phase: '阶段 4 · 纯升压模式（V_IN 显著低于 V_OUT）',
        trigger: '例如 5V/9V 普通充电头给 16.8V（4 串锂电）或 24V 母线供电。',
        causalChain: [
          'U2 将左侧 Buck 桥臂锁定：Q2 彻底关断，Q1 持续处于低阻欧姆区常通，消除左臂开关损耗。',
          '右侧 Boost 桥臂 Q3/Q4 按 D_boost ≈ 1 − V_IN / V_OUT 交替高频开关：Q4 导通时 L1 从输入充磁，Q3 导通时 L1 叠加输入电压向 C_OUT 泵送能量。',
          '此时电感平均电流等于输入电流（远大于输出电流！），且高频不连续脉冲热环路**彻底转移到右侧**（Q3 → Q4 → C_OUT → PGND）！',
        ],
        keyNodeState: 'Q1 常通，Q2 常关；Q3/Q4 开关；SW1 ≈ V_IN，SW2 为方波；右环热、左环静。',
      },
      {
        phase: '阶段 5 · 动态功率管理（DPM）与反向放电 / 短路保护',
        trigger: '输出负载超过小功率充电头能力，或切入双向反向放电（DRP），或输出硬短路。',
        causalChain: [
          '若负载企图抽超过充电头 PDO 的电流，R_SNS1 检流先触发 U2 输入限流环（或输入电压跌至 V_INDPM），自动压低输出电流/电压保住充电头不重启。',
          '在真实 DRP/Source 策略允许、受电器附着、电池与功率级就绪且已确认供电合同后，主控才配置反向放电。本机不得在尚未成为有效源端或未收到合规 Request 时擅自给端口输出高压。',
          '输出短路时能否隔离需核对实际控制器的关断响应、Q_IN/Q_OUT 背靠背接法及所有 MOSFET 体二极管路径。储能电感、电容和电池在关断后仍可提供故障能量。',
        ],
        keyNodeState: '检流用于限制输入及输出电流；实际故障隔离和反向供电要在专门方案中验证。',
      },
    ],
    designFromScratch: [
      {
        stepTitle: '第 1 步：确立双向/宽压包络并核对 4 颗 MOSFET 最恶劣应力',
        specToConfirm: 'V_IN/V_OUT 上下限、协商档位和可用功率、电池工作范围及角色策略。本例为 SPR 5～20V，28V EPR 不在范围内。',
        principleAndRule:
          '按左、右桥臂各自最高连续及瞬态电压、温度和开关条件核算耐压余量，比较导通和开关损耗。进入 EPR 时需重新定义完整电源包络、协议、端口保护和所有器件选型，不是换耐压即可。',
        keyConstraint: '初筛时可取 1.4～1.5 倍额定持续电压，再核对最坏瞬态、SOA、降额及实际 V_DRV。',
        datasheetFocus: 'MOSFET 的 R_DS(on)@V_DRV（控制器内部 VCC 常为 5V 或 6V~10V）、Q_g、Q_gd 与反向恢复电荷 Q_rr。',
        commonMistake: '为了 20V PD 选了 25V MOS（振铃尖峰轻松过 28V 击穿）；或者没看 U2 内部驱动电压（仅 5V）却错选了需要 10V 才能导通的高阈值 MOS。',
      },
      {
        stepTitle: '第 2 步：按“最低压升压满载”核定共享电感 L1（最容易炸管的一步！）',
        specToConfirm: '开关频率 f_SW、目标纹波率 r（通常 0.3~0.4）、最低效率估算 η。',
        principleAndRule:
          '分别在“最高 V_IN 纯 Buck”和“最低 V_IN 纯 Boost”两种极端下计算所需电感量 L，取**两者较大值**。而饱和电流 I_sat **必须在每个允许的 V_IN/V_OUT 与协商限功率组合下核算峰值电流**来选！因为此时输入平均电流 = P_out / (η × V_IN_min)，可能比输出电流大出 3~4 倍！',
        keyConstraint: 'L = max(L_buck_maxVin, L_boost_minVin)；I_L_peak(max) = P_out/(η·V_IN_min) + ΔI_L/2；I_sat > 1.3 × I_L_peak(max)。',
        datasheetFocus: '一体成型/屏蔽合金功率电感的 I_sat（30% 跌落）、I_rms（40°C 温升）与高频交流损耗/DCR。',
        commonMistake: '不能将60W输出预算不变地代入5V/3A输入合同。按效率0.90时最多约13.5W输出（还未计辅助损耗），16.8V负载理想可供约0.80A；应设输入限流并逐档重算电感峰值。',
      },
      {
        stepTitle: '第 3 步：同时规划左右两套输入/输出电容（C_IN 与 C_OUT）',
        specToConfirm: 'Buck 模式最大输入纹波电流、Boost 模式最大输出纹波电流、允许的最大电压纹波与热插拔浪涌。',
        principleAndRule:
          '四开关在左右两侧**都要**扛住不连续脉冲大电流（Buck 时左侧脉冲、Boost 时右侧脉冲），因此 C_IN 与 C_OUT 必须按**同等严苛等级**配置：多颗低 ESR 高压 X7R MLCC（紧贴桥臂）并联大容量低 ESR 固态/电解电容（提供阻尼与大瞬态储能）。切勿只用纯陶瓷电容，适当阻尼可防热插拔 LC 振铃尖峰。',
        keyConstraint: 'C_IN 纹波电流 ≥ I_rms(buck_in)；C_OUT 纹波电流 ≥ I_rms(boost_out)；MLCC 耐压 ≥ 1.5~2 × 最高工作电压防直流偏压衰减。',
        datasheetFocus: '电容额定纹波电流（100kHz）与 MLCC DC Bias 曲线。',
        commonMistake: '用 25V MLCC 跑 20V 母线（直流偏压下有效容值跌掉 70% 以上，且无安全余量）；忽略 Boost 模式右侧 C_OUT 纹波电流导致输出电容发烫鼓包。',
      },
      {
        stepTitle: '第 4 步：匹配双侧检流电阻 R_SNS1 / R_SNS2 与 RC 滤网',
        specToConfirm: 'U2 允许的满量程检流压差（典型 40mV~60mV）、最大输入/输出电流。',
        principleAndRule:
          'R_SNS1 设定输入限流（保护充电头），R_SNS2 设定输出恒流/限流（保护电池与负载）。选低温漂 1% 合金检流电阻，紧贴 U2 的 CSP/CSN 引脚加对称小 RC 差分滤波（严格按手册，常为 10Ω + 100nF 级）滤除 SW 耦合进来的开关毛刺。',
        keyConstraint: 'R_SNS = V_CS_max / I_max；功率 P = I_max² × R_SNS（充分降额）；CSP/CSN 必须严格四线 Kelvin 平行走线。',
        datasheetFocus: '控制器手册的 I_INDPM / I_CHG 检流电阻公式与推荐滤波 RC 值。',
        commonMistake: '把 CSP/CSN 随便接在大电流铜皮上（开关尖峰直接误触发限流导致输出功率永远上不去）；两颗电阻阻值太小在轻载时受失调影响恒流不准。',
      },
      {
        stepTitle: '第 5 步：配置双路自举电容（C_BT1 / C_BT2）与可选栅极电阻/Snubber',
        specToConfirm: 'Q1~Q4 栅极电荷 Q_g、U2 内部 VCC 电压与去耦要求。',
        principleAndRule:
          'C_BT1（接 BT1-SW1）与 C_BT2（接 BT2-SW2）各自选 0.1µF~0.22µF 低 ESR X7R 电容，且预留串联 0Ω 栅极电阻焊盘（首板实测 SW1/SW2 振铃若偏大，可迅速换成几欧姆电阻柔和边沿过 EMC！）。同样建议在 SW1 与 SW2 对 PGND 各自预留一组 RC 吸收（Snubber）空焊盘备用。',
        keyConstraint: 'C_VCC(U2) ≥ 10 × (C_BT1 + C_BT2)；首板必留 4 颗栅极串阻与 2 组 SW RC Snubber 预留位。',
        datasheetFocus: '控制器 EVM（官方评估板）原理图与推荐 Layout！四开关电源务必直接参考原厂 EVM 设计。',
        commonMistake: '首板没留栅极串阻和 Snubber 预留位，过 EMC 测试辐射超标时只能用刀刮绿油飞线改板。',
      },
      {
        stepTitle: '第 6 步：核对 USB-PD 协议芯片（U1）、CC 耐压与 VBUS 泄放',
        specToConfirm: 'CC 与 VBUS 邻近触点，核对 20V SPR 包络下可能发生的短路、瞬态和拔插。另定义 Source/Sink/DRP 角色、协议栈、供电策略和端口放电。',
        principleAndRule:
          'FUSB302B 是 CC/BMC PHY（内部不承担完整协议策略），需主控软件、外部开关驱动、必要的 CC/SBU 过压保护与 VBUS 放电通路。先按原厂绝对最大值核对保护器件的残压、脉冲电流和地回流，再验证电压回落时间。HUSB238 仅 Sink，故不能支撑本双向演示的 Source/DRP 功能。',
        keyConstraint: 'CC1/CC2 必须耐受邻近 VBUS 意外短路（VBUS-to-CC Short Protection）；CC 线上并联电容总值严禁超 USB-PD 协议上限（否则毁掉 300kbps BMC 波形！）。',
        datasheetFocus: 'PD 协议芯片的 CC 绝对最大耐压、BMC 电容预算（cReceiver）与 I2C 上拉域。',
        commonMistake: '在 CC1/CC2 上随手挂了 100nF 大去耦电容（瞬间把 300kbps PD 通信信号吃光，永远协商不出高压！）；忽略 VBUS 短 CC 防护导致一插歪就烧毁 PD 芯片。',
      },
    ],
    componentMatrix: [
      {
        refDes: 'U1',
        name: 'USB-PD 协议控制器',
        whyHere: '提供 CC 和 BMC 收发，由主控解析 PDO、处理角色和保护状态，再配置 U2。',
        keySpec: 'FUSB302B（PD2.0，需主控软件实现协议/角色策略）：https://www.onsemi.com/download/data-sheet/pdf/fusb302b-d.pdf#page=11 。HUSB238 仅 Sink：https://en.hynetek.com/2421.html 。耐压和放电另查外围。',
        ifRemoved: '可能无法声明有效受电或供电端身份，VBUS 甚至不会建立；若另有符合规范的独立 Rd 才可讨论默认5V。',
        ifWrongPart: '把仅 Sink 的 HUSB238 当成 DRP、或遗漏 CC 对 VBUS 短路保护，都会改变端口功能与损坏风险。',
      },
      {
        refDes: 'Q_IN / Q_OUT',
        name: '入口/出口背靠背阻断隔离管',
        whyHere: '握手前隔离端口防打火与非法倒灌，故障时彻底物理切断与外部源/电池的连接。',
        keySpec: '低 R_DS(on)、V_DSS 留余量、按 U1/U2 驱动类型匹配（N 管配电荷泵或 P 管）。',
        ifRemoved: '热插拔易产生大浪涌打火，反向或短路时无法彻底隔离端口。',
        ifWrongPart: '单管体二极管方向错配导致关断态依然发生反向倒灌。',
      },
      {
        refDes: 'Q1 / Q2',
        name: '左侧 Buck 桥臂功率 NMOS',
        whyHere: '降压模式高频斩波，升压模式 Q1 常通、Q2 关断；同时在输出短路时提供真关断隔离。',
        keySpec: 'V_DSS ≥ 1.4~1.5×V_IN(max)、低 R_DS(on)@实际 V_DRV、低 Q_g 与 Q_rr。',
        ifRemoved: '无法降压且失去输出短路真关断能力。',
        ifWrongPart: '耐压不足或驱动阈值过高导致发热/击穿。',
      },
      {
        refDes: 'Q3 / Q4',
        name: '右侧 Boost 桥臂功率 NMOS',
        whyHere: '升压模式高频斩波泵升，降压模式 Q3 常通、Q4 关断（同步整流取代二极管大幅提效）。',
        keySpec: 'V_DSS ≥ 1.4~1.5×V_OUT(max)、低 R_DS(on)、低 Q_g 与 Q_rr。',
        ifRemoved: '无法升压或只能用损耗巨大的二极管替代 Q3。',
        ifWrongPart: '耐压不足在升压满载 SW2 振铃时率先击穿。',
      },
      {
        refDes: 'L1',
        name: '中心共享主功率电感',
        whyHere: '在全部降压、过渡、升压与双向工况中完成核心磁能中转。',
        keySpec: 'L 取极端较大值；**I_sat 按最低 V_IN 升压满载峰值选**；低 DCR 一体屏蔽结构。',
        ifRemoved: '开路时两桥臂能量通路被断开；控制器异常响应仍须核对。只有短接等故障才会失去受控储能并形成危险电流。',
        ifWrongPart: '按输出电流错选 I_sat 会在低压升压满载瞬间磁饱和炸管。',
      },
      {
        refDes: 'C_IN / C_IN_B',
        name: '左侧高频 MLCC + 固态储能输入电容组',
        whyHere: 'C_IN（22µF/50V ×4 无极性 MLCC）紧贴 Q1/Q2 承担 Buck 与过渡模式高频脉冲热环路；C_IN_B（100µF/35V 固态）并联提供热插拔阻尼与低频储能。',
        keySpec: '多颗低 ESR 高压 X7R MLCC 并联有极性固态电容、高纹波电流、耐压 ≥ 1.5~2×V_IN(max)。',
        ifRemoved: '降压模式 SW1 剧烈过冲振铃炸毁 Q1/Q2，缺 C_IN_B 阻尼热插拔易出现高 Q 振铃过压。',
        ifWrongPart: '只放固态不并 MLCC 高频阻抗过高；MLCC 耐压偏紧在 20V 直流偏压下有效容值暴跌。',
      },
      {
        refDes: 'C_OUT / C_OUT_B',
        name: '右侧高频 MLCC + 固态储能输出电容组',
        whyHere: 'C_OUT（22µF/35V ×4 无极性 MLCC）紧贴 Q3/Q4 吸收 Boost 与过渡模式高频脉冲热环路；C_OUT_B（100µF/35V 固态）平抑低频纹波与负载阶跃。',
        keySpec: '多颗低 ESR X7R MLCC 并联有极性固态电容、高纹波电流、耐压 ≥ 1.5~2×V_OUT(max)。',
        ifRemoved: '升压模式 SW2 剧烈过冲振铃炸毁 Q3/Q4，输出纹波与阶跃下冲爆炸。',
        ifWrongPart: 'C_OUT 摆得远离 Q3/Q4 导致降压安静、一升压立刻振铃炸管；C_OUT_B 极性反贴通电短路。',
      },
      {
        refDes: 'R_SNS1 / R_SNS2',
        name: '输入/输出双侧毫欧检流电阻',
        whyHere: 'R_SNS1 执行输入限流保护充电头（DPM）；R_SNS2 执行输出恒流/限流与过流保护。',
        keySpec: '1% 低温漂合金、无感、四线 Kelvin 对称采样加 RC 滤波。',
        ifRemoved: '失去电流环保护，超抽电流导致充电头掉线或输出短路烧管。',
        ifWrongPart: '未做 Kelvin 采样导致开关毛刺误触发限流，带载能力大打折扣。',
      },
      {
        refDes: 'C_BT1 / C_BT2',
        name: '双路高边自举电容',
        whyHere: '分别为高边 Q1（BT1-SW1）与高边 Q3（BT2-SW2）提供浮地栅极驱动电源。',
        keySpec: '0.1~0.22µF 低 ESR X7R、耐压高于内部驱动轨留余量、紧贴引脚。',
        ifRemoved: '对应侧高边 NMOS 无法抬高栅极充分导通。',
        ifWrongPart: '容值过小在刷新间隔掉压触发欠压保护或半导通发热。',
      },
      {
        refDes: 'U2',
        name: '四开关 Buck-Boost 控制器',
        whyHere: 'SC8815 外置 MOS 型双向电源管理控制器，协调四路开关、输入输出电压及电流，并通过主控 I2C 设置工作状态。',
        keySpec: 'SC8815 官方外置 MOS、典型应用60W：https://www.southchip.com/en/product/SC8815 。BQ25792 集成四 MOS、电流采样及环路补偿，不是图中外置 Q1–Q4 的可替换控制器：https://www.ti.com/lit/gpn/BQ25792#page=1 。',
        ifRemoved: '整套功率级失去大脑与互锁保护。',
        ifWrongPart: '无常通自举刷新或死区控制不良易在模式切换瞬间引发直通或电压跳变。',
      },
    ],
    pcbLayoutRules: [
      {
        rule: '左右**两大**高频热环路（C_IN-Q1-Q2 与 C_OUT-Q3-Q4）同等严格压缩到极致',
        reason: '四开关最经典的死法就是只顾左环不管右环；两个环路分别在 Buck 与 Boost 模式下承载最高 di/dt，缺一不可！',
      },
      {
        rule: 'SW1 与 SW2 铜皮对称、短粗、不铺成大片，紧贴 L1 两端焊盘并严禁下方走敏感线',
        reason: '控制大电流导通损耗的同时，最小化高 dv/dt 节点的寄生电容辐射面积。',
      },
      {
        rule: '四颗 MOSFET 与电感 L1 呈紧凑“一字或对称蝴蝶”排布，优先采用 4 层板（2oz 铜更佳）',
        reason: '第 2 层完整 PGND 地平面紧贴功率器件下方，极大降低热环路寄生电感并大幅增强散热能力。',
      },
      {
        rule: 'R_SNS1 与 R_SNS2 的 Kelvin 采样线紧耦合差分走线，避开 SW1/SW2 与 L1 底部直达 U2',
        reason: '防止强磁场在几毫伏级检流信号上感应出虚假过流尖峰。',
      },
      {
        rule: '模拟信号地（AGND，接 U2 基准/FB/补偿）与功率地（PGND，接 Q2/Q4 源极/C_IN/C_OUT）单点连接在 U2 底部散热焊盘',
        reason: '隔离大脉冲地弹噪声，保证输出电压精度与模式切换平滑无抖动。',
      },
    ],
    selfDesignChallenges: [
      {
        scenario: '纸面比较三档 SPR 合同5V/3A、9V/3A、20V/3A，假设效率90%、输出16.8V。分别算可用输出功率和电流，说明为什么不能要求每档均输出60W。若给定9V升压波形中 SW2 振铃大，先查哪些路径和器件？',
        hint: '功率守恒：P_OUT≤η×V_IN×I_IN(max)，然后查看 Buck/Boost 的热环路。',
        answer:
          '三档输出上限分别约13.5W、24.3W、54W，对应0.80A、1.45A、3.21A（未计辅助损耗）。9V 升压时检查 C_OUT→Q3/Q4 的换流路径、SW2 振铃与电感纹波、驱动死区及器件耐压，再与负载和温升记录比对。不能靠振铃单一现象认定电感饱和。',
      },
      {
        scenario: '普通 Boost 下管关断后为什么还可能向短路输出供电？四开关图的 Q1 能否阻断该路径等于全系统故障隔离吗？',
        hint: '沿着“输入 → 电感 → 输出”画一条直通路径，看看中间拦着谁！',
        answer:
          '普通 Boost 有输入→电感→整流二极管→输出路径；关断下管并不能阻断。四开关 Q1 关断时其体二极管阳极 SW1、阴极 VIN，阻断 VIN→SW1 的续供路径，但电池、输出电容及电感储能可能继续供故障电流。还须查 Q_IN/Q_OUT 接法、控制器故障策略与放电路径。',
      },
      {
        scenario: '为了防止静电干扰 PD 通信，同事在 USB-C 的 CC1 和 CC2 引脚对地各并了一颗 0.1µF（100nF）陶瓷电容。插上 100W 充电头后永远只能出 5V，协商不出 20V。为什么？',
        hint: 'USB-PD 在 CC 线上跑的是 300kbps 高速 BMC 编码信号！',
        answer:
          'USB-PD 协议规定 CC 线上的等效接收电容（cReceiver）必须在**几百皮法（典型 200pF~600pF）**以内！并上一颗 100,000pF（0.1µF）的大电容后，直接把 300kbps 的 BMC 通信波形短路磨平了，协议芯片和充电头互相根本听不见对方说话，只能停在最基础的 5V 默认档。防静电只能放结电容几十皮法以内的专用超低容 ESD/OVP 保护芯片！',
      },
    ],
  },

  /* =========================================================================
   * SYS-11: High-Speed QSPI Flash & Ethernet RMII PHY Subsystem
   * ========================================================================= */
  'comp-eth-rmii-qspi': {
    designGoal:
      '能独立设计高速嵌入式板卡的 QSPI 外部存储与百兆以太网 RMII PHY 子系统，掌握源端串联匹配、50MHz 同源时钟分配、电流型 vs 电压型 PHY 中心抽头区别、Bootstrap 复用脚陷阱与 Bob Smith 网口隔离端接。',
    architectureWhy: [
      {
        naiveIdea: '为什么 RMII 以太网不让 MCU 和 PHY 各自用一颗便宜的普通无源晶振，非要用同一颗 50MHz ±50ppm 同源参考时钟？',
        whyItFails:
          'RMII（精简介质独立接口）为了把引脚从 MII 的 16 根砍到 9 根，取消了独立的 TX_CLK 与 RX_CLK，强行要求发送（TXD0/1）和接收（RXD0/1）全部踩着**同一颗** 50MHz 参考时钟的上升沿同步采样！如果两端各自用独立晶振，哪怕仅差几个 ppm，几十个字节后时钟相位就会滑移错位导致 100% 校验错丢包；而且 IEEE 802.3 要求总体频偏 ≤ ±50ppm（普通 MCU 内部 RC 误差达 ±1%，完全不能用！）。',
        howThisSolvesIt:
          '使用一颗高精度（≤ ±25~50ppm）50MHz 有源晶振 Y1 经独立源端匹配电阻同时喂给 MAC 和 PHY（或由 25MHz 无源晶振喂 PHY，再由 PHY 内部 PLL 倍频输出 50MHz REF_CLK 喂给 MAC，具体看 PHY 手册配置）。',
      },
      {
        naiveIdea: '既然双绞线本来就有 100Ω 特性阻抗，为什么 PHY 到 RJ45 之间非要放一颗大个子网络变压器 T1？',
        whyItFails:
          '以太网电缆可能穿过整栋大楼长达 100 米连接两台不同配电箱的设备。IEEE 802.3 强制要求端口具备 **1500Vrms 电气隔离**：没有 T1 不仅会因楼宇地电位差烧毁 PHY 和主控，而且长网线拾取的强烈共模干扰会直接瘫痪通信并让你在 EMC 实验室一秒阵亡。',
        howThisSolvesIt:
          'T1 内部集成 1:1 隔离变压器（隔直且提供 1500V+ 隔离）、共模扼流圈 CMC（扼杀共模噪声、无损放行差分信号），并配合 Bob Smith 端接把网线侧共模 EMI 泄放到独立机壳地（也可直接选用集成变压器的 HR911105A 类 RJ45 座子节省面积）。',
      },
      {
        naiveIdea: '为什么要把串联匹配电阻 R_T1/R_T2 紧贴时钟源 Y1 放，而不是放在靠近接收端 MCU/PHY 的位置？',
        whyItFails:
          '高速信号沿在遇到高阻抗接收端时会发生近乎 100% 的正全反射，反射波沿着 PCB 走线原路折返。如果把电阻放在接收端，它串联在高阻输入前根本吸收不了反射波，反射波撞到低阻驱动源后会再次反射回去形成持续振铃（甚至产生虚假双时钟沿！）。',
        howThisSolvesIt:
          '源端串联匹配电阻紧贴驱动源引脚放置，使 R_out(驱动内阻) + R_T ≈ Z_0（走线阻抗 50Ω）：发射时先送出一半幅度，到接收端反射叠加刚好还原满幅，反射波折返到源端时被匹配好的 50Ω 彻底吸收，一劳永逸消除二次反射！',
      },
    ],
    stateWalkthrough: [
      {
        phase: '阶段 1 · 上电复位与 PHY Bootstrap 配置锁存',
        trigger: '数字 +3V3 与 PHY 模拟供电 AVDD 建立，PHY 硬件复位脚 nRST 释放拉高。',
        causalChain: [
          '在 nRST 由低变高的那一瞬间，U3（PHY）内部锁存器立即采样多个多功能复用引脚（如 RXER/PHYAD0、MODE0~2、LED1/nINTSEL 等）的高低电平。',
          '由此永久锁定本次上电的：MDIO 从机地址（如 PHYAD = 0 或 1）、接口模式（RMII vs MII）、50MHz 时钟方向（输入 vs 输出）以及是否开启自适应协商。',
          '若 MCU 在此时恰巧把对应引脚误拉成相反电平，或 LED 接法反向拉偏了电压，PHY 就会以错误模式启动导致软件完全失联！',
        ],
        keyNodeState: 'nRST 上升沿锁存 Bootstrap 电平；此后再改外部电平不影响模式（除非再次硬件复位）。',
      },
      {
        phase: '阶段 2 · MDIO/MDC 寄存器握手与 Link 自协商',
        trigger: 'MCU 完成初始化，通过 MDIO（双向开漏数据）与 MDC（时钟）轮询 PHY。',
        causalChain: [
          'MCU 按预设 PHY 地址发送读 ID 命令；若成功读回厂商 ID，证明 PHY 供电、时钟、复位、Bootstrap 地址与 MDIO 上拉全部正常！',
          '插上网线后，U3 经 TD± 向对端交换机发送快速链接脉冲（FLP）进行 10/100M 速率与全/半双工自动协商。',
          '协商成功后 Link LED 点亮，PHY 内部寄存器置位 Link Up，通知 MCU 协议栈（lwIP/Linux）可以开始收发数据包。',
        ],
        keyNodeState: 'MDIO 读 ID 正确；50MHz REF_CLK 稳定存在；Link LED 常亮。',
      },
      {
        phase: '阶段 3 · RMII 同步高速收发与变压器隔离',
        trigger: 'MCU 发送以太网帧。',
        causalChain: [
          'U1 同步于 50MHz REF_CLK，每个时钟周期送出 2 bit（TXD0/TXD1，2 × 50M = 100Mbps）并拉高 TX_EN。',
          'U3 对数据流执行 4B/5B 编码、加扰与 MLT-3 三电平调制（将基频压低至约 31.25MHz 以大幅降低双绞线辐射），以差分电流推向 TD±（由 49.9Ω 1% 电阻与中心抽头提供精准偏置与 100Ω 端接）。',
          '信号跨过 T1 隔离变压器与内置 CMC 共模扼流圈进入双绞线 1/2 脚（接收走 3/6 脚，支持 Auto-MDIX 时直连/交叉网线自动识别）。',
        ],
        keyNodeState: 'TD± 呈清晰对称 100Ω 差分 MLT-3 波形；跨过 1500V 隔离缝进入网线。',
      },
      {
        phase: '阶段 4 · QSPI 四线高速取指（XIP）',
        trigger: 'SoC 从外部 QSPI Flash U2 连续读取固件或 UI 字库。',
        causalChain: [
          'U1 拉低 CS#，通过四根双向数据线 IO0~IO3 配合高速 CLK（典型 50~133MHz）以四倍吞吐率并行传输数据。',
          '紧贴驱动源端串联的 R_SER（典型 22~33Ω）吸收高频反射振铃；IO0~IO3 与 CLK 保持极短等长确保建立/保持时间充足。',
          '注意在进入四线模式前（上电刚启机时），Flash 仍处于单线 SPI 模式，此时 WP#(IO2) 与 HOLD#(IO3) 的弱上拉保证芯片不会误进写保护或暂停态。',
        ],
        keyNodeState: 'CS# = 低；IO0~IO3 双向高速并行翻转；边沿单调无过冲。',
      },
      {
        phase: '阶段 5 · 网口 ESD / 浪涌与共模 EMI 泄放',
        trigger: '带静电的人手插拔网线，或长网线耦合环境高频共模干扰。',
        causalChain: [
          '超低结电容 ESD 保护器件 D_ESD（置于 T1 芯片侧或网线侧按浪涌方案定）钳位瞬态脉冲，保护娇嫩的 PHY 模拟前端。',
          '网线侧共模噪声经 T1 次级中心抽头与未用线对（4/5、7/8）汇入 Bob Smith 网络的 4 颗 75Ω 电阻，再经 2kV/1nF 高压电容 C_HV 泄放到隔离的机壳保护地 CHASSIS_GND。',
          '由于 GND 与 CHASSIS_GND 之间有完整净空隔离缝，共模干扰绝不会倒灌进数字地干扰 MCU。',
        ],
        keyNodeState: '共模 EMI 经 75Ω + C_HV 下 CHASSIS_GND；GND 与 CHASSIS_GND 保持 1500V+ 绝缘。',
      },
    ],
    designFromScratch: [
      {
        stepTitle: '第 1 步：确认 PHY 驱动类型（电流型 vs 电压型）与变压器匹配',
        specToConfirm: '所选 PHY 型号（如 LAN8720A、DP83848、IP101GR、RTL8201F）的驱动架构与集成/分立变压器规格。',
        principleAndRule:
          '这是画网口第一铁律：**必须逐字翻看 PHY 官方参考原理图！**电流型驱动 PHY（如 LAN8720A/DP83848）的 TD±/RD± 必须各自经 **49.9Ω 1%** 电阻上拉至洁净 AVDD（通常 3.3V），且变压器芯片侧中心抽头接 AVDD + 0.1µF 去耦到地；而电压型驱动 PHY（部分新芯片与多数千兆 PHY）内部自带上拉偏置，其中心抽头**严禁接电源**，只能接 0.1µF 电容到地！',
        keyConstraint: '电流型：49.9Ω×4 上拉至 AVDD + 中心抽头接 AVDD/去耦；电压型：中心抽头仅接电容到地（严禁接 AVDD！）；变压器选 1:1 且 CMC 位置匹配（CMC 放网线侧还是 PHY 侧依手册）。',
        datasheetFocus: 'PHY 手册的 “Typical Application Circuit / Magnetics Connection” 整图与变压器引脚图（特别核对集成 RJ45 座内部走线图，不同料号极易引脚兼容但内部反了！）。',
        commonMistake: '闭眼抄网上的 HR911105A 电路却换了一颗电压型 PHY，把 3.3V 直接灌进中心抽头瞬间烧毁芯片；或者把 TD+ 与 RD+ 交叉错接。',
      },
      {
        stepTitle: '第 2 步：锁定 50MHz RMII 时钟方案与 ±50ppm 精度',
        specToConfirm: '采用“外部 50MHz 有源晶振一分二”还是“25MHz 无源晶振 → PHY 输出 50MHz REF_CLK 喂 MAC”？',
        principleAndRule:
          '核对两件事：① 晶振总频偏（初始容差 + 温漂 + 老化）必须严格 ≤ **±50ppm**；② 时钟驱动走线必须紧贴驱动源串接源端匹配电阻 R_T（典型 22~33Ω，使 R_out + R_T ≈ 50Ω），且供电经磁珠 FB1 与电容滤波降抖动。若用 PHY 输出 50MHz 喂 MCU，别忘了核对芯片是否需要启用该功能的 Bootstrap 脚！',
        keyConstraint: '频偏 ≤ ±50ppm；R_T 紧贴**驱动源**摆放（绝不放接收端！）；R_out + R_T ≈ 50Ω。',
        datasheetFocus: 'MCU 的 RMII REF_CLK 建立/保持时间要求与 PHY 的 Clock Mode（nINTSEL）选择表。',
        commonMistake: '顺手买了 ±100ppm 的便宜晶振（长数据包疯狂丢包）；或者把 50MHz 用普通 MCU 内部 RC 经 PLL 倍频出来（温度一变直接断网！）；用 LAN8720A 时忘了 nINT/REFCLKO 复位拉高/拉低决定时钟方向。',
      },
      {
        stepTitle: '第 3 步：逐个列表核对 PHY Bootstrap 引脚、R_BIAS 与硬件复位',
        specToConfirm: '每个复位锁存脚的外部上下拉、MCU 复位期间对应引脚默认态、PHY 内部稳压器电容。',
        principleAndRule:
          '画一张表把 PHY 所有带 “Strap / Configuration” 标记的引脚全部列出来，逐一确认外部上下拉电阻是否与 MCU 复位态或 LED 极性打架！R_BIAS 必须按手册精确值选用 **1%** 低温漂电阻（如 LAN8720A 为 12.1kΩ 1%，DP83848 为 4.87kΩ 1%），紧贴引脚下地。同时强烈建议用 MCU 一根独立 GPIO 控制 PHY.nRST（并加 RC 延时），避免 MCU 没准备好而 PHY 已错过时序，且死机时软件可单独硬复位网口。',
        keyConstraint: 'R_BIAS 必须用手册指定 **1%** 精密阻值；MDIO 必加外部上拉电阻（典型 1.5kΩ~4.7kΩ）；独立 GPIO 控 PHY.nRST。',
        datasheetFocus: 'PHY 手册的 “Configuration Straps”、“RBIAS Resistor” 与 “Power-Up / Reset Timing” 章节。',
        commonMistake: '把 12.1kΩ 1% 凑合换成 12kΩ 5% 导致眼图超标；漏掉 MDIO 上拉导致软件永远读回 0xFFFF 或 0x0000；把 PHY 复位和 MCU 复位死绑在一起却没满足复位后 25ms 延时。',
      },
      {
        stepTitle: '第 4 步：配置 Bob Smith 端接（75Ω×4 + 2kV/1nF）与 ESD 防护',
        specToConfirm: '百兆（4/5、7/8 未用）vs 千兆（4 对全用）、ESD 结电容上限、是否支持 PoE。',
        principleAndRule:
          '百兆网口中，T1 次级两个中心抽头与未用线对 4/5、7/8 各经一颗 75Ω（1% 推荐，耐压封装宜 0805/0603 防浪涌）汇合，再经一颗 **2kV 或 3kV / 1nF** 高压瓷片/安规电容（1206 封装以上）接至 CHASSIS_GND。ESD 器件（如 SRV05-4 / TPD4E05U06）必须选超低结电容（≤ 1~3pF）以防破坏 100Ω 差分眼图，且一般放在变压器 PHY 侧（可顺带借 T1 扛住大部分共模雷击能量）。',
        keyConstraint: 'C_HV 耐压 ≥ 2kV（1206+ 封装）；GND 与 CHASSIS_GND 严禁直接短接；ESD 结电容极低且不接反电源。',
        datasheetFocus: 'RJ45 内部电路图（注意：很多集成 RJ45 座内部已经自带了 75Ω 电阻和 2kV 电容！别在外部重复再画一套！）。',
        commonMistake: '用普通 50V 0402 电容当 C_HV（1500V 耐压测试瞬间打穿炸黑！）；外部重复画了一套 Bob Smith 却忘了集成座里面已经焊好了。',
      },
      {
        stepTitle: '第 5 步：设计高速 QSPI Flash（U2）接口与电源去耦',
        specToConfirm: '供电电压（3.3V vs 1.8V，与 SoC IO 域一致！）、最大时钟频率、片选数量。',
        principleAndRule:
          '紧贴 SoC 驱动端在 CLK 与 IO0~IO3 上串接 22~33Ω 阻尼电阻（若双片走线极短 < 15mm 且实测干净可换 0Ω，但首板务必预留！）。CS# 加 10kΩ 上拉保证复位期间 Flash 绝对处于未选中态防误擦写；IO2(WP#) 与 IO3(HOLD#) 接向 SoC 对应引脚并各加 10kΩ 弱上拉（绝不死接 3.3V！）。紧贴 U2.VCC 放 0.1µF + 1µF 去耦。',
        keyConstraint: 'CS# 必上拉；IO2(WP#)/IO3(HOLD#) 仅可弱上拉，**严禁直接硬接 VCC 或 GND**；走线尽量 ≤ 50mm。',
        datasheetFocus: 'QSPI Flash（如 W25Q128JV）的四线模式使能位（QE bit）要求与建立/保持时间。',
        commonMistake: '沿用老式单线 SPI 习惯把 WP# 与 HOLD# 死接到 3.3V，开启四线模式瞬间硬短路烧脚；漏加 CS# 上拉导致上电瞬间 Flash 误把杂波当成擦除指令。',
      },
      {
        stepTitle: '第 6 步：核对 PHY 内部 1.2V 核压（VDDCR）与模拟供电隔离',
        specToConfirm: 'PHY 是否内置 1.2V 内核 LDO（类似 STM32 的 VCAP！）。',
        principleAndRule:
          '以 LAN8720A 为例，其 VDDCR 引脚是芯片内部 1.2V 稳压器的输出脚，只需紧贴引脚接 1µF/470pF 低 ESR 电容到地——**绝不能接到 3.3V！**同时给 PHY 的模拟供电 VDD1A/VDD2A 经磁珠与大/小电容从数字 3.3V 滤出，降低发射抖动。',
        keyConstraint: 'VDDCR 仅接推荐去耦电容到地（绝不接 3.3V！）；磁珠 DCR 需极低防压降超标。',
        datasheetFocus: 'LAN8720A 手册 VDDCR 电容容值与 ESR 要求（及官方勘误表）。',
        commonMistake: '把 VDDCR 当成 3.3V 电源输入脚连上去，一上电直接秒杀 PHY 芯片！',
      },
    ],
    componentMatrix: [
      {
        refDes: 'U2',
        name: '高速 QSPI NOR Flash',
        whyHere: '四线并行高速扩展外部固件、文件系统与 UI 资源，支持片外直接执行（XIP）。',
        keySpec: '供电电压（3.3V/1.8V）、最大时钟频率、支持 QPI/DTR 与 QE bit 状态。',
        ifRemoved: '无外部大容量非易失存储。',
        ifWrongPart: '1.8V 与 3.3V 型号混用瞬间烧毁；未区分 QE 预设导致冷启动 XIP 失败。',
      },
      {
        refDes: 'R_SER',
        name: 'QSPI / RMII 源端串联匹配电阻',
        whyHere: '紧贴驱动源端使 R_out + R_SER ≈ 50Ω，吸收高阻接收端折返的二次反射波。',
        keySpec: '典型 22~33Ω（首板必预留，依示波器眼图/过冲微调）。',
        ifRemoved: '长走线高速边沿出现剧烈过冲振铃，可能引发虚假时钟沿或 EMI 超标。',
        ifWrongPart: '摆错到接收端（吸收不了二次反射！）；阻值过大拖圆上升沿违背建立时间。',
      },
      {
        refDes: 'Y1',
        name: '50MHz 高精度有源晶振',
        whyHere: '为 RMII MAC 与 PHY 提供低抖动、严精度同源参考时钟。',
        keySpec: '**总频偏 ≤ ±50ppm**（含温漂老化）、低相位抖动、输出驱动能力与电压匹配。',
        ifRemoved: 'RMII 彻底失去同步时钟无法收发任何帧。',
        ifWrongPart: '±100ppm 廉价晶振或内部 RC 导致长帧滑码丢包断网。',
      },
      {
        refDes: 'U3',
        name: '以太网 RMII PHY 芯片',
        whyHere: '实现 MAC 数字 RMII 到双绞线模拟 MLT-3 差分波形的编解码与自协商。',
        keySpec: '确认电流型 vs 电压型、时钟方向、内部核压脚 VDDCR、Bootstrap 配置表。',
        ifRemoved: 'MCU MAC 无法直接驱动双绞线网口。',
        ifWrongPart: '混淆电流型/电压型中心抽头或把 VDDCR 错接 3.3V 直接烧片。',
      },
      {
        refDes: 'R_BIAS',
        name: 'PHY 发射基准精密电阻',
        whyHere: '设定 PHY 内部发射 DAC 基准电流，直接决定网口差分信号幅度与眼图合规度。',
        keySpec: '**必须严格按手册阻值选用 1% 精密低温漂电阻**（如 12.1kΩ / 4.87kΩ）。',
        ifRemoved: 'PHY 发射级无偏置电流，网口彻底无信号输出。',
        ifWrongPart: '用 5% 电阻或近似阻值导致发射幅度偏离 IEEE 802.3 模板，长网线丢包。',
      },
      {
        refDes: 'R_MDIO',
        name: 'MDIO 管理总线外部上拉电阻',
        whyHere: 'MDIO 为双向开漏总线，靠 R_MDIO 产生逻辑高电平供软件读写 PHY 寄存器。',
        keySpec: '典型 1.5kΩ~4.7kΩ 上拉至 IO 电源域（紧贴总线，满足 MDIO 时序）。',
        ifRemoved: 'MDIO 悬空或读回全 0/全 F，软件无法识别和配置 PHY。',
        ifWrongPart: '阻值过大（如 100kΩ）导致 2.5MHz MDC 时钟下上升沿太慢通信失败。',
      },
      {
        refDes: 'R_PU1~4',
        name: 'TD± / RD± 49.9Ω 1% 终端上拉电阻',
        whyHere: '（电流型 PHY 专用）提供精准 100Ω 差分终端匹配（49.9+49.9≈100Ω）与直流偏置。',
        keySpec: '49.9Ω **1% 精度**、紧贴 PHY 引脚成对对称摆放、接洁净 AVDD + 去耦。',
        ifRemoved: '电流型 PHY 失去直流偏置与阻抗匹配，网口无有效波形或严重反射。',
        ifWrongPart: '用 5% 电阻破坏差分平衡；在电压型 PHY 上误加会导致驱动异常甚至烧片。',
      },
      {
        refDes: 'T1',
        name: '1:1 网络隔离变压器（含 CMC）',
        whyHere: '提供 1500Vrms 端口电气隔离、隔直耦合与共模噪声扼流。',
        keySpec: '匝比 1:1、隔离耐压 ≥ 1500Vrms、确认集成 RJ45 内部接线图与 PHY 匹配。',
        ifRemoved: '失去安规隔离，楼宇地电位差与雷击直接烧毁 PHY 与整机。',
        ifWrongPart: '不同型号集成 RJ45 外形一样但内部变压器脚位反了，插网线毫无反应。',
      },
      {
        refDes: 'R_BS / C_HV',
        name: 'Bob Smith 端接（75Ω×4 + 2kV/1nF）',
        whyHere: '为网线侧共模 EMI 提供低阻泄放通道并保持 1500V+ 高压绝缘。',
        keySpec: '75Ω 电阻 + **≥ 2kV 1206+ 封装高压电容 C_HV** 接 CHASSIS_GND。',
        ifRemoved: '基本能通信，但网口高频共模 EMI 辐射明显升高，难过 EMC 测试。',
        ifWrongPart: 'C_HV 错用普通 50V 电容在 1500V 耐压测试瞬间击穿；忘了集成座已内置导致重复端接。',
      },
      {
        refDes: 'D_ESD',
        name: '网口超低结电容 ESD 保护器件',
        whyHere: '在不劣化 100Ω 差分高速眼图的前提下，钳位插拔网线引入的静电脉冲。',
        keySpec: '超低结电容（≤ 1~3pF）、轨对轨/低钳位电压、通道间电容对称。',
        ifRemoved: '干燥环境插拔网线极易静电击穿 PHY 娇嫩的模拟前端。',
        ifWrongPart: '错用高结电容 TVS 直接把高速眼图拉闭合导致 Link 不上或狂丢包。',
      },
    ],
    pcbLayoutRules: [
      {
        rule: 'TD± 与 RD± 严格按 100Ω 差分阻抗、等长（pair 内误差极小）、紧耦合对称走线，且不跨分割缝',
        reason: '任何阻抗突变、长度偏差或地平面断裂都会把差分信号转为共模辐射并闭合接收眼图。',
      },
      {
        rule: '网络变压器 T1 中心隔离缝正下方（直到 RJ45 外壳区域）所有层 100% 净空挖空',
        reason: '严格分隔数字地 GND 与网线侧 CHASSIS_GND，确保通过 1500Vrms 高压耐压测试。',
      },
      {
        rule: '50MHz REF_CLK 走线按 50Ω 单端控阻抗、尽量短直、下方完整地平面、两侧远离模拟与差分线并可包地',
        reason: '50MHz 高次谐波（150/250/350MHz）是工业板 EMC 辐射超标的头号常客！',
      },
      {
        rule: 'RMII 组内（TXD0/1/TX_EN 与 RXD0/1/CRS_DV）短而等长，QSPI 组内（CLK/IO0~3/CS#）紧贴短距等长',
        reason: '保障同步高速采样的建立与保持时间裕量，且源端匹配电阻 R_SER/R_T 紧贴发送端焊盘放置。',
      },
      {
        rule: '49.9Ω 端接电阻、R_BIAS 与 VDDCR 去耦电容紧贴 PHY 引脚，不跨层绕远路',
        reason: '减小残桩电感与高频噪声拾取，保证发射模板与内部核压绝对纯净。',
      },
    ],
    selfDesignChallenges: [
      {
        scenario: '你画的 STM32 + LAN8720A 板子回来后，插上网线 Link 灯压根不亮，软件通过 MDIO 读取 PHY 寄存器全都是 `0xFFFF`。请给出最短的 4 步硬件排查顺序！',
        hint: '读出 0xFFFF 说明 MDIO 线被上拉着但 PHY 根本没回应！',
        answer:
          '① 测 PHY 供电与 **VDDCR**：确认 3.3V 与 AVDD 到位，VDDCR 引脚出现正常的 ~1.2V（若为 0V 或 3.3V 说明虚焊或错接烧毁）；② 测 **nRST 复位脚**：确认已可靠释放为高电平，且复位脉宽足够；③ 测 **50MHz 时钟**：确认 PHY 与 MCU 均有干净 50MHz 波形；④ 核对 **Bootstrap 地址与 MDIO 线序**：确认 RXER/PHYAD0 在复位瞬间的实际电平与软件轮询的地址（0 还是 1）完全一致，且 MDIO/MDC 没有接反、MDIO 有有效上拉电阻！',
      },
      {
        scenario: '你把板子送去实验室做网口 1500Vrms 耐压（Hi-Pot）测试，刚升到 600V 就“啪”的一声击穿报警！检查 T1 变压器本身完好，最可能犯了哪两个低级 Layout / 选型错？',
        hint: '看看隔离缝下方铜皮和 Bob Smith 端接里的 C_HV！',
        answer:
          '① **C_HV 选错耐压**：把 Bob Smith 接向 CHASSIS_GND 的 1nF 电容错选成了普通 50V/500V 0402 电容（必须用 ≥ 2kV 且 1206+ 封装的高压电容）；② **T1 下方内层地平面忘了挖空**：Allegro 铺铜时 GND 顺手铺到了 RJ45 金属外壳焊盘附近，或把数字地 GND 与 CHASSIS_GND 直接用铜皮/0Ω 电阻短接了！③ 也可能 RJ45 旁 LED 走线或丝印/安装螺丝孔太靠近网线侧导致爬电击穿。',
      },
      {
        scenario: '为什么 QSPI Flash 的 WP#（IO2）和 HOLD#（IO3）引脚，很多单线 SPI 老教程教人“直接连到 3.3V”，但在 SYS-11 的四线 QSPI 里绝对不能这么干？',
        hint: '想想开启四线模式后，这两根引脚的角色发生了什么变化。',
        answer:
          '单线 SPI 下只用 MOSI/MISO 两根线，WP# 和 HOLD# 永远是只读控制输入，所以接 3.3V 表示“禁用写保护、不暂停”。但在四线 QSPI 下，WP# 就是 **IO2**、HOLD# 就是 **IO3**，它们会变成高速双向推挽数据脚！一旦 Flash 或 MCU 向外输出低电平 `0`，硬接 3.3V 会立刻造成电源对 IO 引脚硬短路，既读不出数据又烧毁芯片。正确做法是连往 MCU 对应脚并仅加 **10kΩ 弱上拉**（上电单线期保高电平，四线期可被推挽轻松拉低）。',
      },
    ],
  },

  /* =========================================================================
   * SYS-12: Offline Isolated AC-DC Flyback Power Supply
   * ========================================================================= */
  'comp-acdc-flyback-iso': {
    designGoal:
      '能独立读懂并按安规规范设计中小功率离线式 AC-DC 反激开关电源的核心架构：理解 EMI 滤波、反激同名端与储能机制、Q1 三重高压峰值与 RCD 漏感钳位、TL431+光耦跨隔离闭环反馈，以及最关键的致命高压安全与爬电距离铁律。',
    architectureWhy: [
      {
        naiveIdea: '为什么市电 220V 转 12V 不直接用一颗工频大铁芯变压器 + 整流桥 + 7812？结构那么简单。',
        whyItFails:
          '变压器磁芯体积与工作频率成**反比**！50Hz 工频变压器极其笨重巨大且耗铜量惊人；此外 7812 线性稳压效率极低，在 85~264Vac 全球宽压电网下输入电压翻三倍，线性稳压器发热直接爆炸无法工作。',
        howThisSolvesIt:
          '先整流成高压直流，再用 MOSFET 以几十到上百 kHz（比 50Hz 快上千倍！）高频斩波送入指甲盖大小的高频铁氧体反激变压器，同时靠闭环 PWM 占空比自适应 85~264Vac 全球宽压输入，实现体积缩小十倍、效率达 80%~90%。',
      },
      {
        naiveIdea: '为什么不在变压器次级直接用导线把分压电阻拉回初级 U1.FB 稳压？非要用 TL431 + 光耦 U3 绕一大圈？',
        whyItFails:
          '因为初级热地直接连着 220V 市电！哪怕拉回一根 0.1mm 细导线，都会瞬间把致命 220V 交流电导通到用户手摸得到的 USB/12V 次级输出端，引发**致命触电事故**并彻底违反所有安规标准！',
        howThisSolvesIt:
          '用光耦 U3 通过“光信号”跨越数毫米的强化绝缘沟槽传回误差，配合次级侧的精密基准误差放大器 TL431（U2）实现高精度稳压，既保命又稳压。',
      },
      {
        naiveIdea: '反激变压器原边已经把能量传给次级了，为什么还必须在原边绕组旁挂一套 RCD（R_C/C_C/D_C）白白消耗热量？',
        whyItFails:
          '物理上不存在 100% 完美耦合的变压器，原边总有约 1%~5% 的寄生漏感 L_lk。当 Q1 突然关断时，主励磁电感的能量能顺着磁芯传给次级，但 L_lk 的磁力线完全没穿过次级，其储存的能量 ½·L_lk·I_pk² 无处可去，会在 Q1 漏极炸出高达上千伏的瞬态尖峰，一开机就把 Q1 击穿炸裂！',
        howThisSolvesIt:
          'RCD 钳位在 Q1 漏极超过反射电压时由 D_C 导通，把漏感能量导入 C_C 并由 R_C 平缓耗散，把 Q1 漏极峰值死死摁在安全耐压区内（代价是牺牲 1%~3% 效率，所以变压器绕制要尽量压低漏感，如采用三明治绕法）。',
      },
    ],
    stateWalkthrough: [
      {
        phase: '阶段 1 · 上电冷启动（NTC 抑浪涌 + 高压启动）',
        trigger: '插头接入市电（85~264Vac），高压电解 C_BULK 与辅助供电电容 C_AUX 均为 0V。',
        causalChain: [
          '电流先经慢断安规保险丝 F1；冷态高阻的 NTC1 限制对空电容 C_BULK 的巨大开机浪涌，保护整流桥 DB1 与插座触点不打火（随后 NTC1 靠工作电流自身发热阻值大幅下降）。',
          'DB1 全波整流并把 C_BULK 充至高压直流母线 HV+（峰值 ≈ √2 × V_AC，264Vac 下高达 ~373Vdc！）。',
          '此时变压器尚未工作，HV+ 经高压启动电阻（或 U1 片内高压启动源）以微小电流缓慢给 C_AUX 充电；一旦 U1.VCC 越过启动 UVLO 门槛，U1 开始输出第一批 PWM 脉冲。',
        ],
        keyNodeState: 'HV+ 达 120~373Vdc（致命高压！）；C_AUX 充至启动门槛；U1 唤醒起振。',
      },
      {
        phase: '阶段 2 · Q1 导通半周期（原边充磁，次级截止）',
        trigger: 'U1 拉高 Q1 栅极，Q1 充分增强进入低阻欧姆区，把原边 Np 下端拉近热地 PGND。',
        causalChain: [
          'HV+ 全部加在原边绕组 Np 上（上正下负），励磁电流沿斜坡线性上升：di/dt = HV+ / L_m，电能以磁场形式储存在 T1 磁芯**气隙**中。',
          '因为反激同名端相反，此时次级绕组 Ns 感应出使整流管 D_SEC **反偏截止**的电压！所以次级**没有电流**，输出负载完全由已充满的 C_O1 暂时代为供电。',
          'R_CS 把原边电流斜坡实时转为电压送回 U1.CS 脚，实现峰值电流模式控制与逐周期过流保护（一旦撞上限流门槛立刻关断 Q1 防磁饱和）。',
        ],
        keyNodeState: 'Q1 导通；Np 电流斜坡上升存磁；D_SEC 反偏截止；C_O1 独自撑住负载。',
      },
      {
        phase: '阶段 3 · Q1 关断半周期（次级释能 + 漏感钳位 + 辅助自供电）',
        trigger: 'U1 达到闭环设定峰值电流或占空比，迅速拉低 Q1 栅极关断 Q1。',
        causalChain: [
          '磁场电流不能突变，T1 全部三个绕组极性**瞬间翻转**！',
          '主磁能：Ns 变为正偏，D_SEC 导通把磁芯能量以三角脉冲倾泻给 C_O1 → L_F → C_O2 输出隔离次级低压 V_OUT（是否满足可触及 ES1/SELV 须按目标安规标准与实装检验确认）；同时辅助绕组 Naux 经 D_AUX 给 C_AUX 补电，从此正式接管 U1 供电（甩掉高压启动源）。',
          '反射电压：次级 V_OUT 按匝比 n = Np/Ns 反射回原边形成 V_OR = n × (V_OUT + V_F)，叠加在 HV+ 上。',
          '漏感尖峰：漏感 L_lk 能量无法去次级，把 Q1 漏极继续向上顶出 V_spike，直到 D_C 导通把漏感能量导入 C_C 并经 R_C 耗散！',
        ],
        keyNodeState: 'Q1 承受三重压峰 V_DS = HV+ + V_OR + V_spike；D_SEC 导通释能；D_AUX 给 U1 续命。',
      },
      {
        phase: '阶段 4 · 负载减轻 → V_OUT 略升 → TL431 + 光耦负反馈稳压',
        trigger: '外部次级负载突然变轻，多余能量使 V_OUT 微微上升几毫伏。',
        causalChain: [
          '分压电阻 R_TOP / R_BOT 把 V_OUT 的微小上升传给 TL431（U2）的 REF 脚（高于内部 2.5V 基准）。',
          'U2 阴极（K）瞬间加大导通电流（电位下降），拉动串联的光耦 U3 原边 LED 发光变亮。',
          '光信号跨越高压绝缘沟槽照射 U3 副边光敏三极管，使其导通更强、迅速把初级 U1.FB 引脚电位拉低！',
          'U1 检测到 FB 降低，立即压低内部峰值电流门槛（缩小占空比），减少每个周期存进 T1 的能量，V_OUT 精准回落至设定值。',
        ],
        keyNodeState: 'V_OUT↑ → I_K(TL431)↑ → LED 变亮 → U1.FB↓ → 占空比↓ → V_OUT↓（严密负反馈）。',
      },
      {
        phase: '阶段 5 · 次级短路、反馈开路或市电雷击浪涌',
        trigger: '输出端硬短路、光耦意外损坏开路，或市电闯入雷击差模浪涌。',
        causalChain: [
          '若输出硬短路：V_OUT ≈ 0，导致 Naux 感应电压也跟着骤降！U1.VCC 很快跌破关断 UVLO 门槛，U1 停振进入“打嗝保护（Hiccup Mode）”，极低平均功耗避免整机烧毁。',
          '若光耦 U3 或 TL431 意外开路（反馈断线！）：U1.FB 失去下拉被拉到最高，U1 会把占空比拼命拉满导致 V_OUT 飙升失控！因此优秀设计必须配合 U1 的 Naux 过压保护（OVP）或次级稳压管在失控时强行锁死关机。',
          '若市电闯入差模高压浪涌：压敏电阻 MOV1 阻值骤降钳位浪涌；若持续过压（如误接 380V），MOV1 剧烈导通迫使前置慢断安规保险丝 F1 熔断保护。',
        ],
        keyNodeState: '短路靠 VCC 掉电打嗝保护；反馈断线靠 OVP 兜底防失控；浪涌靠 MOV1 + F1 拦截。',
      },
    ],
    designFromScratch: [
      {
        stepTitle: '第 1 步：确立宽压电网边界、最高 HV+ 与输出功率预算',
        specToConfirm: '输入范围（如 85~264Vac / 47~63Hz）、输出电压 V_OUT 与电流 I_OUT、目标效率 η（典型 80%~88%）、安规标准（IEC 62368-1）。',
        principleAndRule:
          '从第一天就把“最高压看 264Vac 峰值、最低压看 85Vac 谷底”刻进脑子！HV+(max) = √2 × V_AC(max)（约 373Vdc）；HV+(min) 必须扣除 85Vac 全波整流后 C_BULK 在半周期谷底的纹波跌落（通常跌至 90~100Vdc）。C_BULK 容值按经验约 2~3 µF/W（全球宽压）选 400V/450V 耐压。',
        keyConstraint: 'HV+(max) = √2 × 264 ≈ 373Vdc；P_in = P_out / η；宽压 C_BULK 经验 2~3 µF/W，耐压 ≥ 400V（推荐 450V）。',
        datasheetFocus: '高压电解电容的 105°C 寿命（如 5000h/10000h）与 120Hz 额定纹波电流。',
        commonMistake: '只按 220Vac × 1.414 = 311V 选了 350V/400V 无余量电容（264Vac 时瞬间逼近极限爆浆）；按 220Vac 算 C_BULK 导致接 110Vac 时谷底太低直接掉电重启。',
      },
      {
        stepTitle: '第 2 步：设计安规 EMI 前端（F1 / MOV1 / NTC1 / CX1 / L_CM）',
        specToConfirm: '整机最大输入电流（在 85Vac 满载！）、EMC 传导发射标准、是否需要二类（无 PE）还是三类（有 PE）。',
        principleAndRule:
          'F1 必须放在**最入口火线（L）**且位于 MOV1 之前，选慢断安规保险丝（防开机浪涌误断）！X 电容 CX1 必须选认证 **X2 安规电容**（若容值 ≥ 0.1µF，须按目标产品标准如 IEC 62368-1 / IEC 61010-1 及单故障条款配置高压串联泄放电阻，并实测插头残压衰减，不得仅凭经验作绝对防触电保证）。L/N 间加 MOV1（如 10D471K/14D471K）防差模雷击。',
        keyConstraint: 'F1 在 MOV1 之前；CX1 为 X2 安规（≥0.1µF 必配泄放电阻，且常用 2~3 颗电阻串联以满足单颗耐压与单一故障安规！）。',
        datasheetFocus: 'F1 的分断能力与 I²t 熔断积分；MOV1 的最大连续交流电压（≥ 275Vac/300Vac，如 471K）；X2/Y1 认证标志。',
        commonMistake: '把 MOV1 放在 F1 前面（雷击击穿 MOV1 直接炸翻墙壁空开甚至起火！）；只用一颗普通 0603 电阻当 X 电容泄放电阻（耐压仅 50~75V 瞬间沿面击穿！）。',
      },
      {
        stepTitle: '第 3 步：确定反射电压 V_OR、匝比 n 与反激变压器（T1）核心参数',
        specToConfirm: '工作模式（DCM 断续 vs CCM 连续，小功率常用 DCM/QR，中功率常用 CCM）、开关频率 f_SW（典型 65kHz）。',
        principleAndRule:
          '先选定反射电压 V_OR（宽压 650V MOS 典型取 80~110V）：V_OR 太高会逼爆 Q1 耐压，V_OR 太低会逼爆次级 D_SEC 反向耐压！由 V_OR 立即得出匝比 n = V_OR / (V_OUT + V_F)，进而定出最大占空比 D_max = V_OR / (V_OR + HV+_min)（通常控制在 ≤ 0.45~0.5 避免次谐波振荡）。同时核算原边励磁电感 L_m 与磁芯窗口、气隙防饱和。',
        keyConstraint: 'n = Np / Ns = V_OR / (V_OUT + V_F)；D_max = V_OR / (V_OR + HV+_min)；Naux 匝数按 U1.VCC 目标（如 15V）等比折算。',
        datasheetFocus: 'PWM 芯片原厂设计指南（如 TI SLUP127 / ONsemi AN-4137 / PI Expert），次级绕组**必须使用三层绝缘线（TIW）**或加足额挡墙胶带满足强化绝缘！',
        commonMistake: '把反激变压器同名端绕反（变成正激，Q1 导通瞬间经 D_SEC 直接硬短路炸管！）；没开磁芯气隙导致直流偏置瞬间磁饱和；忘了次级用三层绝缘线或挡墙导致安规耐压击穿。',
      },
      {
        stepTitle: '第 4 步：核对 Q1 / D_SEC 耐压与 RCD 钳位网络（R_C / C_C / D_C）',
        specToConfirm: '实测原边漏感 L_lk（将次级短接，用 LCR 表测原边电感即得 L_lk！通常要求 ≤ 2%~3% L_m）。',
        principleAndRule:
          'Q1 承受三重峰值：HV+_max + V_OR + V_spike，并要求严格落入 **80% 降额**（650V MOS 实测峰值 ≤ 520V！）。D_SEC 反向承受：V_OUT + HV+_max / n + 尖峰（同样 ≤ 80% 降额）。RCD 钳位电压 V_clamp 设为高于 V_OR（典型 1.4~1.8 × V_OR），绝不能低于 V_OR（否则会把主绕组正常能量当漏感全吃掉导致 R_C 冒烟效率暴跌！）。D_C 必须选**快恢复/超快恢复**高压管（如 US1M/FR107，绝不用慢管 1N4007）。',
        keyConstraint: 'V_DS(Q1) = HV+_max + V_OR + V_spike ≤ 0.8 × BVDSS；V_clamp(RCD) = V_OR + V_spike ≈ 1.5 × V_OR；P_RC ≈ ½·L_lk·I_pk²·f_SW·V_clamp/(V_clamp − V_OR)。',
        datasheetFocus: 'R_C 需按 P_RC 充分降额（常用 1W~2W 氧化膜或防浪涌电阻）；C_C 选高压低损耗薄膜或 1kV 陶瓷电容。',
        commonMistake: '把 V_clamp 设得太接近 V_OR，R_C 烫到 150°C 冒烟；错用 1N4007 慢管当 D_C（反向恢复反向抽干 C_C 造成巨大尖峰与损耗！）；把 500V MOS 用在 264Vac 宽压上。',
      },
      {
        stepTitle: '第 5 步：设计 TL431 + 光耦（U2 / U3）跨隔离补偿闭环',
        specToConfirm: 'TL431 基准 V_ref（2.495V）、光耦最小 CTR、U1.FB 内部上拉与工作范围。',
        principleAndRule:
          'R_TOP / R_BOT 设定输出电压：V_OUT = V_ref × (1 + R_TOP / R_BOT)（用 1% 精度电阻）。在光耦 LED 两端并联旁路电阻 R_bias ≈ V_F(LED) / 1mA（通常约 1kΩ），确保 TL431 永远拿到 ≥ 1mA 最小维持电流！再在 LED 支路串限流电阻 R_LED（兼顾重载时能把 U1.FB 拉低与异常时保护 LED/TL431）。最后通过跨接 TL431 K-REF 的 R_COMP/C_COMP（Type II 补偿）塑形环路相位裕度（特别注意 CCM 反激存在右半平面零点 RHPZ，穿越频率必须压在 1/3~1/5 f_RHPZ 以下！）。',
        keyConstraint: 'V_OUT = V_ref × (1 + R_TOP / R_BOT)；R_bias 并联于光耦 LED 两端保证 I_K(TL431) ≥ 1mA；f_c < f_RHPZ / 3（CCM 模式）。',
        datasheetFocus: 'TL431 手册的 I_K(min) = 1mA、V_K(min) = 2.5V（所以给 3.3V 低压输出做反馈时 LED+TL431 压降之和会超过 3.3V，需改用 1.24V 基准的 TLV431！）。',
        commonMistake: '漏掉跨在光耦 LED 两端的 1kΩ 旁路电阻导致轻载电压飘高；用普通 2.5V TL431 给 3.3V 输出做反馈（2.5V + 1.2V LED = 3.7V > 3.3V，根本推不动！必须换 TLV431）；给 U3 选了普通低速光耦却把补偿带宽设太高引发振荡。',
      },
      {
        stepTitle: '第 6 步：核对安规 Y 电容（C_Y）与强化绝缘爬电距离',
        specToConfirm: '产品安规等级（二类双绝缘通常要求强化绝缘：爬电距离 ≥ 6.4mm~8mm，耐压 3000Vac~4000Vac）。',
        principleAndRule:
          '跨接初级热地与次级冷地的 C_Y **必须使用认证安规 Y1 电容**（二类产品需 Y1，额定 250~400Vac / 耐压 4kVac），容值一般选 470pF~2.2nF（受限于接触漏电流标准，不可无限加大！）。光耦 U3 优先选长脚/宽体封装（如 EL817M/LTV-817S 脚距 ≥ 7.62mm 或 10mm），并在光耦与变压器下方 PCB 开 ≥ 1.5~2mm 宽的机械镂空槽！',
        keyConstraint: '初/次级强化绝缘爬电 ≥ 6.4~8mm（250Vac 污染等级 2）；C_Y 必须为认证 Y1 安规电容；光耦引脚间距 ≥ 7.62mm。',
        datasheetFocus: 'IEC 62368-1 电气间隙与爬电距离表；光耦 VDE/UL 认证尺寸图（DIP-4 宽距 vs SMD）。',
        commonMistake: '拿普通 0805 陶瓷电容跨接热地冷地（致命触电隐患！）；用窄距 SOP-4 光耦导致爬电仅 4mm 过不了安规；把 R_CS 到 U1.CS 走线拉太长导致前沿尖峰误触发。',
      },
    ],
    componentMatrix: [
      {
        refDes: 'F1',
        name: '慢断安规输入保险丝',
        whyHere: '位于全板最前端火线（MOV1 之前），在整流桥/Q1/MOV1 击穿短路时彻底切断市电防起火。',
        keySpec: '安规认证、慢断（T 型抗开机浪涌）、额定 250Vac+、足够分断能力。',
        ifRemoved: '任意高压短路直接引发剧烈爆炸、起火或烧毁上游墙壁线路。',
        ifWrongPart: '快断型易在每次冷开机 C_BULK 充电时误熔断；放在 MOV1 后面等于失灵。',
      },
      {
        refDes: 'MOV1 / NTC1',
        name: '压敏电阻与防浪涌 NTC 热敏电阻',
        whyHere: 'MOV1 钳位市电差模雷击浪涌；NTC1 冷态高阻抑制开机充电冲击、热态低阻降稳态损耗。',
        keySpec: 'MOV1 连续耐压 ≥ 275Vac（如 471K）；NTC1 冷阻值与稳态额定电流。',
        ifRemoved: '删 MOV1 易被市电浪涌击穿；删 NTC1 冷开机大浪涌冲击易烧整流桥与 F1。',
        ifWrongPart: 'MOV1 压敏电压选太低会在 264Vac 稳态下持续导通起火（注意：热拔插后马上重插时 NTC 还是热的，防浪涌能力暂降）。',
      },
      {
        refDes: 'CX1 / L_CM',
        name: '安规 X2 电容与共模扼流圈',
        whyHere: 'CX1 滤差模 EMI，L_CM 滤共模 EMI，阻挡内部高频开关噪声污染市电电网。',
        keySpec: 'CX1 必须认证 X2 安规（≥0.1µF 配串联高压泄放电阻）；L_CM 额定电流与共模感量。',
        ifRemoved: '电源仍能工作，但传导/辐射 EMI 全面爆表无法通过任何认证。',
        ifWrongPart: 'CX1 用普通电容会起火；漏配泄放电阻拔掉插头碰金属脚会被 300V 电击！',
      },
      {
        refDes: 'DB1 / C_BULK',
        name: '高压整流桥与母线储能大电解',
        whyHere: '将交流市电全波整流为直流 HV+，并在交流过零谷底撑住整机功率。',
        keySpec: 'DB1 耐压 ≥ 600V~1000V；C_BULK 耐压 400V~450V、105°C 长寿命、高 120Hz 纹波电流。',
        ifRemoved: '无法建立高压直流母线。',
        ifWrongPart: 'C_BULK 容值偏小在 85Vac 低压下谷底太深触发掉电重启；耐压不足在 264Vac 爆浆。',
      },
      {
        refDes: 'U1 / R_CS',
        name: 'PWM 控制器与原边逐周期检流电阻',
        whyHere: '实现峰值电流模式控制、软启动、UVLO、打嗝短路保护与逐周期限流防磁饱和。',
        keySpec: 'U1 内置/外置 LEB 前沿消隐与启动方式；R_CS 选**无感**功率电阻紧贴 Q1.S 下 PGND。',
        ifRemoved: '失去开关控制与磁饱和保护。',
        ifWrongPart: 'R_CS 错用绕线电阻，寄生电感尖峰导致每个周期提前误关断，输出功率出不来。',
      },
      {
        refDes: 'Q1',
        name: '初级高压开关 MOSFET（650V~700V）',
        whyHere: '高速斩波控制原边充磁，并在关断瞬间扛住 HV+ + V_OR + V_spike 三重高压。',
        keySpec: 'V_DSS ≥ 650V（宽压）、80% 降额（实测 ≤ 520V）、低 R_DS(on) 与低 C_oss/Q_g。',
        ifRemoved: '主功率级断开。',
        ifWrongPart: '错选 400V/500V MOS 在 264Vac 下瞬间雪崩炸裂，顺带炸断 F1 与 U1！',
      },
      {
        refDes: 'R_C / C_C / D_C',
        name: 'RCD 漏感能量钳位吸收网络',
        whyHere: '吸收 T1 原边寄生漏感在 Q1 关断瞬间的致命尖峰能量，保住 Q1 不被过压击穿。',
        keySpec: 'D_C 选快恢复高压管（US1M/FR107）；C_C 选 1kV 薄膜/陶瓷；R_C 按 P_RC 充分降额（V_clamp ≈ 1.5×V_OR）。',
        ifRemoved: '漏感尖峰瞬间冲破上千伏，一开机立刻秒杀 Q1！',
        ifWrongPart: 'D_C 用慢管 1N4007 导致严重损耗与失控；V_clamp 设低于 V_OR 让 R_C 冒烟效率暴跌。',
      },
      {
        refDes: 'T1',
        name: '高频反激隔离变压器（Np/Ns/Naux）',
        whyHere: '开气隙磁芯兼具储能电感、电压变换、辅助供电与强化安规隔离四大功能。',
        keySpec: 'Np/Ns 同名端相反、开气隙防饱和、漏感 ≤ 2~3% L_m、三层绝缘线/挡墙满足强化绝缘。',
        ifRemoved: '反激电源核心缺失。',
        ifWrongPart: '同名端绕反一开机瞬间炸管；漏感过大烤熟 RCD；绝缘不达标导致触电风险。',
      },
      {
        refDes: 'D_SEC / C_O1',
        name: '次级整流二极管与低 ESR 主滤波电容',
        whyHere: 'Q1 关断时整流释能，并在 Q1 导通次级截止期间由 C_O1 独自撑住全部负载电流。',
        keySpec: 'D_SEC 反向耐压 ≥ 1.25×(V_OUT + HV+_max/n)、快恢复/肖特基；C_O1 选高频低 ESR 扛大纹波电流。',
        ifRemoved: '次级无法输出平稳直流。',
        ifWrongPart: 'D_SEC 反向耐压不足瞬间击穿；C_O1 用普通低频电解很快因高纹波电流发热鼓包爆浆。',
      },
      {
        refDes: 'U2 / U3 / C_Y',
        name: 'TL431 + 光耦反馈与安规 Y1 电容',
        whyHere: 'U2/U3 跨隔离带精准传回误差稳压；C_Y 跨热/冷地为高频共模 EMI 提供安规回流桥。',
        keySpec: 'TL431 配 LED 并联 1kΩ 旁路电阻；3.3V 输出改 TLV431；U3 宽距脚 ≥ 7.62mm；C_Y 必须 Y1 认证。',
        ifRemoved: '删 U2/U3 闭环失控输出飙升炸机；删 C_Y 则共模 EMI 辐射剧增。',
        ifWrongPart: 'U3/C_Y 用非安规件或普通电容造成致命触电风险；漏掉 1kΩ 旁路导致轻载电压飘高。',
      },
    ],
    pcbLayoutRules: [
      {
        rule: '初级（热地）与次级（冷地）之间严格保留 ≥ 6.4~8mm 强化绝缘隔离带，全层净空并在光耦/变压器下开镂空槽',
        reason: '这是隔离红线：严禁任何铜皮、走线、螺丝孔、丝印或非安规器件侵入隔离带，并须对照目标产品标准（IEC 62368-1 / IEC 61010-1）的工作电压、污染等级、海拔系数与实装 Hi-Pot 及单一故障试验逐项确认，不以单一项尺寸做绝对合规保证。',
      },
      {
        rule: 'AC 入口 L 与 N 之间、保险丝 F1 两端焊盘之间留足基本绝缘间距（典型 ≥ 2.5~3.2mm）',
        reason: '确保 220Vac（及浪涌）下 L/N 之间不打火，且保险丝熔断后两端不会经空气/板面重新拉弧导通。',
      },
      {
        rule: '严控三大高频功率热环路面积最小：① 初级主环（C_BULK → Np → Q1 → R_CS → C_BULK）；② RCD 环（Np → D_C → C_C → Np）；③ 次级主环（Ns → D_SEC → C_O1 → Ns）',
        reason: '这三个环路承载最剧烈的断续脉冲电流，压缩面积能直接压低漏感尖峰、改善 Q1 耐压余量并让 EMI 辐射下降 10~20dB！',
      },
      {
        rule: '严格执行初级单点星型接地：C_BULK 负端为核心，分别引出 R_CS 功率地、U1 信号/C_AUX 地与 C_Y 地',
        reason: '防止大电流脉冲穿过 U1.CS 与 U1.FB 的参考地导致逐周期限流误动作或波形抖动。',
      },
      {
        rule: 'Y 电容 C_Y 就近跨接在 C_BULK 静地（而非 Q1 漏极！）与 C_O1 次级冷地之间；U2/U3 反馈线远离 T1 与 D_SEC',
        reason: '给共模噪声提供最短安静回流桥；防止高 dv/dt 节点直接耦合进高阻 TL431 REF 脚引起输出振荡。',
      },
    ],
    selfDesignChallenges: [
      {
        scenario: '你想用 SYS-12 的经典电路把输出改成 **3.3V / 2A**，依然照搬 12V 方案用一颗普通 TL431（V_ref = 2.5V）串联一颗 PC817 光耦 LED（V_F ≈ 1.2V）直接挂在 3.3V 输出下。为什么根本调不稳电压？怎么改？',
        hint: '把 TL431 最小工作压降和光耦 LED 正向压降加起来跟 3.3V 比一比！',
        answer:
          '因为普通 TL431 最低阴极电压 V_K(min) ≈ 2.5V，PC817 发光二极管正向压降 V_F ≈ 1.2V，两者串联光门槛就已经达到 **2.5V + 1.2V = 3.7V**（还没算限流电阻 R_LED 压降！），早就超过了 3.3V 目标输出！在 3.3V 时 LED 根本点不亮，反馈环路直接瘫痪，输出被迫冲到 4V 以上！解决：① 换用低基准 **TLV431**（V_ref = 1.24V，1.24 + 1.2 = 2.44V < 3.3V）；② 或在次级另绕一个小辅助供电轨（如 5V~6V）单独喂光耦 LED，而 R_TOP/R_BOT 依然采样 3.3V。',
      },
      {
        scenario: '一台全球宽压（85~264Vac）反激电源在 264Vac 下测得 HV+ = 373V，变压器反射电压 V_OR = 100V，漏感尖峰 V_spike = 80V。问：Q1 漏极最高承受多少伏？选 500V MOS 还是 650V MOS？如果把它接入 220V 市电调试，能用普通示波器探头地夹直接夹在 C_BULK 负端看 Q1 栅极波形吗？',
        hint: '先算三重压峰再看 80% 降额，最后想想 C_BULK 负端相对大地是什么电位！',
        answer:
          '① Q1 漏极峰值估算为 373 + 100 + 80 = **553 V**。按题设 80% 降额，所需额定耐压至少为 553 / 0.8 = 691.25 V，可先评估 700 V 或 750 V 器件。若选 650 V，必须先验证最坏峰值不超过 520 V。② C_BULK 负端是原边热地，普通地夹经 PE 可能形成短路。不得断开保护地或接普通地夹，隔离变压器不能代替安全测量。本题只分析已有波形，实测限合格人员按规程使用额定值和测量类别合适的高压差分探头或隔离输入设备。',
      },
      {
        scenario: '反激电源带重载时输出 12.00V 非常稳，但一旦把负载完全拔掉（空载），发现输出飘到 13.5V 甚至反复上下抖动，用万用表测 TL431 阴极发现几乎没电流。最先检查哪一颗小电阻？',
        hint: '想想 TL431 的最小阴极维持电流 I_K(min) = 1mA！',
        answer:
          '最先检查**跨接在光耦 U3 发光二极管两端的偏置旁路电阻（约 1kΩ）**是否漏贴或阻值太大（同时也可核对输出端是否需要一颗极小的假负载电阻）！TL431 内部基准电路至少需要约 1mA 阴极电流才能正常稳压，如果缺少跨接 LED 的 1kΩ 旁路电阻，当需要极小光耦电流或进入临界态时，TL431 阴极电流掉到 1mA 以下退出稳压区，引发输出飘移与低频抖动。',
      },
    ],
  },
};
