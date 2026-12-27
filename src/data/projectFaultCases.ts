export interface FaultProbePoint {
  id: string;
  label: string;
  refGround: string;
  mode: '上电直流' | '上电波形' | '断电无源' | '离线日志';
  predictPrompt: string;
  predictChoices: string[];
  expectedNormalChoice: number;
  normalBaseline: string;
  simulatedReading: string;
  diagnosticValue: 'high' | 'medium' | 'low';
  readingInterpretation: string;
}

export interface FaultOption {
  label: string;
  wrongFeedback: string;
}

export interface FaultEvidenceItem {
  id: string;
  text: string;
  required: boolean;
  forbidden?: boolean;
  requiredProbes?: string[];
  unmeasuredLabel?: string;
  note: string;
}

export interface ProjectFaultCase {
  id: string;
  projectId: 'proj-l1' | 'proj-l2' | 'proj-l3';
  code: string;
  title: string;
  difficulty: '初级排查' | '中级排查' | '进阶定界';
  safetyWarning: string;
  symptom: string;
  testCondition: string;
  minProbesToDiagnose: number;
  probes: FaultProbePoint[];
  rootCauseOptions: FaultOption[];
  correctRootCause: number;
  rootCauseExplanation: string;
  evidenceItems: FaultEvidenceItem[];
  repairOptions: FaultOption[];
  correctRepair: number;
  repairExplanation: string;
  postRepairChecks: string[];
  relatedBlockId: string;
  forbiddenLeakTerms: string[];
}

// Level 1–3 共 9 个未知故障训练案例（每级 3 个独立可重做案例）。
// 所有读数均为基于原理图正常模型与单一物理故障推导的离线模拟读数，严禁初始题干泄露根因。
export const PROJECT_FAULT_CASES: ProjectFaultCase[] = [
  // =========================================================================
  // LEVEL 1: 2 层 USB-C 供电与单路隔离 TTL 串口调试板 (3 案例)
  // =========================================================================
  {
    id: 'l1-f1',
    projectId: 'proj-l1',
    code: 'L1-A',
    title: 'USB-C 仅单面插接工作，翻转线头后整板无任何供电反应',
    difficulty: '初级排查',
    safetyWarning: '离线模拟案例。实板测阻值必须先拔除 USB 线并确认完全放电；禁止带电用电阻档触碰 USB-C 引脚。',
    symptom:
      '使用标准 USB-C 转 USB-C 数据线连接笔记本电脑：A 面朝上插入时电源灯亮、设备管理器稳定出现 1 个 COM 口；拔出并将插头翻转 180°（B 面朝上）重新插入后，电脑无任何设备提示音，整板疑似完全没有得电。换另一条已知正常的 C-to-C 线现象完全相同。',
    testCondition: '模拟工位：标准 5 V USB-C Source 端口 + 完整双面 C-to-C 线；原边直流参考地为 GND_USB，断电无源检测已拔线静置。',
    minProbesToDiagnose: 2,
    probes: [
      {
        id: 'tp1-both',
        label: 'TP1 (VBUS_RAW) 正反两面插接直流电压',
        refGround: 'GND_USB',
        mode: '上电直流',
        predictPrompt: '健康板卡正反两面插入 C-to-C 线时，TP1 对 GND_USB 应读到多少？',
        predictChoices: ['两面均约为 5.00 V', '仅正面 5.00 V，反面默认 0 V', '两面均约为 3.41 V'],
        expectedNormalChoice: 0,
        normalBaseline: '正面 5.00 V / 反面 5.00 V',
        simulatedReading: '正面插入 5.00 V；翻转 180° 后 0.00 V',
        diagnosticValue: 'high',
        readingInterpretation: '反面连上游连接器原始入口 TP1 都直接为 0.00 V，证明故障出在 Type-C Source 拒绝开放 VBUS（而非后级桥片或数据线问题）。',
      },
      {
        id: 'cc1-cc2-res',
        label: '断电测 J1.A5 (CC1) 与 J1.B5 (CC2) 各自对地阻值',
        refGround: 'GND_USB',
        mode: '断电无源',
        predictPrompt: '健康板卡拔线断电后，CC1 与 CC2 分别对 GND_USB 应测得多少阻值？',
        predictChoices: ['两路均约 5.1 kΩ（相互间约 10.2 kΩ）', '两路均接近 0 Ω 短路接地', 'CC1 约 5.1 kΩ，CC2 必须开路 OL'],
        expectedNormalChoice: 0,
        normalBaseline: 'CC1 = 5.10 kΩ，CC2 = 5.10 kΩ，CC1-CC2 间 = 10.20 kΩ',
        simulatedReading: 'CC1 对 GND_USB = 5.11 kΩ；CC2 对 GND_USB = OL（开路 > 10 MΩ）',
        diagnosticValue: 'high',
        readingInterpretation: '一锤定音！CC2 支路对地呈开路，反面插入时 C-to-C 供电端侦测不到 5.1 kΩ 受电端 Rd 下拉，严格按 USB-C 规范保持 VBUS 关闭（冷口 0 V）。',
      },
      {
        id: 'f1-cont',
        label: '断电测 F1 (PPTC) 两端导通电阻',
        refGround: '无源两端',
        mode: '断电无源',
        predictPrompt: '健康板卡冷态下 F1 两端电阻应为多少？',
        predictChoices: ['低于 1 Ω（冷态低阻导通）', '约 5.1 kΩ', '开路 OL'],
        expectedNormalChoice: 0,
        normalBaseline: '约 0.30 Ω',
        simulatedReading: '0.28 Ω（冷态完好）',
        diagnosticValue: 'medium',
        readingInterpretation: 'F1 完好，且正面能正常供电本就可排除 F1 永久开路。',
      },
      {
        id: 'dp-dn-diode',
        label: '断电测 USB_DP / USB_DN 对地二极管压降',
        refGround: 'GND_USB',
        mode: '断电无源',
        predictPrompt: '红表笔接 GND_USB、黑表笔接 D+/D−（反向钳位检查）正常读数范围？',
        predictChoices: ['约 0.55–0.75 V（保护二极管正偏一致）', '必须为 0.00 V', '必须完全开路 OL'],
        expectedNormalChoice: 0,
        normalBaseline: 'USB_DP = 0.64 V，USB_DN = 0.65 V',
        simulatedReading: 'USB_DP = 0.64 V，USB_DN = 0.65 V（与良板指纹一致）',
        diagnosticValue: 'low',
        readingInterpretation: '数据线 ESD 阵列与连接正常，无法解释反面连 5 V 入口供电都为 0 V 的现象。',
      },
      {
        id: 'vdd2-iso',
        label: '反面插接状态下测副边 VDD2 对 GND_ISO',
        refGround: 'GND_ISO',
        mode: '上电直流',
        predictPrompt: '正面正常时默认 3.3 V 档 VDD2 应为多少？',
        predictChoices: ['约 3.30 V', '约 5.00 V', '约 1.20 V'],
        expectedNormalChoice: 0,
        normalBaseline: '3.31 V（反面正常时也应 3.31 V）',
        simulatedReading: '反面插入时 0.00 V',
        diagnosticValue: 'low',
        readingInterpretation: '原边入口 VBUS 都未建立时去查副边电源属于低价值下游测点，不能定位入口故障根因。',
      },
    ],
    rootCauseOptions: [
      { label: 'F1 自恢复保险丝冷态开路，导致反面插接时母线断电', wrongFeedback: '矛盾：F1 串联在共用 VBUS 后方，既不会只影响反面，且无源实测 F1 为 0.28 Ω 完好。' },
      { label: 'B 面配置通道下拉电阻 R_CC2 开路/虚焊，反插时源端未检出 Rd 拒绝开放 VBUS', wrongFeedback: '' },
      { label: 'USB_DP/USB_DN 中 B 面引脚漏连，导致桥芯片反插无法枚举', wrongFeedback: '矛盾：若仅是 B 面数据脚漏连，C-to-C 仍能通过 CC2 正常建立 TP1 = 5.00 V，不会出现 TP1 = 0.00 V。' },
      { label: 'USBLC6-2SC6 内部静电管击穿短路，把反面供电拉死', wrongFeedback: '矛盾：USBLC6 击穿短路会同时拉死正反两面，且二极管档测得 D± 均正常 0.64 V。' },
    ],
    correctRootCause: 1,
    rootCauseExplanation:
      'C-to-C 线内部仅有一根 CC 芯线随插头翻转切换接入母座 A5(CC1) 或 B5(CC2)。R_CC2 开路使 B 面缺少 5.1 kΩ 下拉，Source 端判定未接入受电设备而保持 VBUS=0 V。',
    evidenceItems: [
      {
        id: 'e1',
        text: 'TP1 正面插接 5.00 V、翻转 180° 后跌为 0.00 V（上游未开放 VBUS）',
        required: true,
        requiredProbes: ['tp1-both'],
        unmeasuredLabel: 'TP1 (VBUS_RAW) 正反两面插接直流电压对比（需先测该点才展示读数并勾选）',
        note: '明确区分“未得电”与“有电不枚举”。',
      },
      {
        id: 'e2',
        text: '断电测 CC1 对地 5.11 kΩ 正常，而 CC2 对地呈 OL 开路',
        required: true,
        requiredProbes: ['cc1-cc2-res'],
        unmeasuredLabel: 'J1.A5 (CC1) 与 J1.B5 (CC2) 断电对地阻值实测（需先测该点才展示读数并勾选）',
        note: '直接锁定 B 面配置通道 Rd 支路开路。',
      },
      {
        id: 'e3',
        text: 'F1 冷态导通 0.28 Ω 与 D± 二极管档正常，排除共用保险丝与 ESD 击穿',
        required: false,
        requiredProbes: ['f1-cont', 'dp-dn-diode'],
        unmeasuredLabel: 'F1 冷态导通与 D+/D− 二极管压降排除记录（需先测这两点才展示读数）',
        note: '有价值的辅助排除证据，非强制必选但逻辑严谨。',
      },
      {
        id: 'e4',
        text: '反面插接时副边 VDD2 测得 0.00 V 证明隔离电源 U3 损坏',
        required: false,
        forbidden: true,
        requiredProbes: ['vdd2-iso'],
        unmeasuredLabel: '仅凭反面插接时副边无供电就断定隔离电源 U3 损坏',
        note: '错误归因！原边 VBUS=0 V 时副边必然为 0 V，不能证明 U3 损坏。',
      },
    ],
    repairOptions: [
      { label: '直接用飞线把 CC1 与 CC2 短接共用 R_CC1，省去 B 面电阻', wrongFeedback: '违背 USB-C 规范！两根 CC 误并会导致带 E-Marker 线缆被误判为调试附件或拒绝供电，必须各用独立 5.1 kΩ！' },
      { label: '补焊或更换 5.1 kΩ 独立电阻 R_CC2，断电复测 CC1/CC2 均约 5.1 kΩ（相互 10.2 kΩ）后双面插拔实测 TP1=5 V 与枚举', wrongFeedback: '' },
      { label: '更换 USB-C 入口的 USBLC6-2SC6 并短接 F1 保险丝', wrongFeedback: '针对错误目标且短接 F1 会丧失过流保护安全防线。' },
      { label: '改用 USB-A 转 USB-C 线缆规避问题并按合格板放行', wrongFeedback: 'USB-A 线始终常通 5 V，只能掩盖 R_CC2 开路缺陷，产品遇到标准 C-to-C 主机/充电器仍会彻底失效！' },
    ],
    correctRepair: 1,
    repairExplanation: '补焊/更换独立 5.1 kΩ 电阻 R_CC2 至 GND_USB，并在断电与双面插拔工况完成全项复验。',
    postRepairChecks: [
      '拔线断电复测：CC1→GND_USB ≈ 5.1 kΩ，CC2→GND_USB ≈ 5.1 kΩ，CC1↔CC2 ≈ 10.2 kΩ（确认未短并）。',
      'C-to-C 线正反两面分别插入主机：TP1 均稳定 5.00 V，TP2 ≈ 4.94 V，TP3 ≈ 3.41 V。',
      '两面插入均稳定枚举出 1 个 COM 口，且单路回环 115200 8N1 收发零错码。',
    ],
    relatedBlockId: 'l1-b1',
    forbiddenLeakTerms: ['R_CC2', '开路/虚焊'],
  },
  {
    id: 'l1-f2',
    projectId: 'proj-l1',
    code: 'L1-B',
    title: 'USB 供电与 3.3 V 内部稳压全正常，但接电脑始终无枚举反应',
    difficulty: '初级排查',
    safetyWarning: '离线模拟案例。原边测点以 GND_USB 为参考地；断电测分压电阻前务必拔除 USB 线确认放净电荷。',
    symptom:
      '将调测板插入电脑 USB 口后，入口供电与原边电源指示均表现正常，板面无明显异常温升，但操作系统设备管理器中完全看不到新串口（既无 COM 口也无未知设备报错）。换电脑与 USB 线现象不变。',
    testCondition: '模拟工位：电脑 USB 5.00 V 供电，原边所有测量均以 GND_USB 为参考地。',
    minProbesToDiagnose: 2,
    probes: [
      {
        id: 'tp1-tp2',
        label: 'TP1 (VBUS_RAW) 与 TP2 (5V_USB) 直流电压',
        refGround: 'GND_USB',
        mode: '上电直流',
        predictPrompt: '正常板卡在 5.00 V 供电下，TP1 与 TP2 预期为？',
        predictChoices: ['TP1 ≈ 5.00 V，TP2 ≈ 4.94 V（差值为 F1 压降）', 'TP1 ≈ 3.30 V，TP2 ≈ 3.30 V', 'TP1 ≈ 5.00 V，TP2 ≈ 0.00 V'],
        expectedNormalChoice: 0,
        normalBaseline: 'TP1 = 5.00 V，TP2 = 4.94 V',
        simulatedReading: 'TP1 = 5.00 V，TP2 = 4.94 V',
        diagnosticValue: 'medium',
        readingInterpretation: '连接器取电、CC 识别与 F1 供电通路全部正常。',
      },
      {
        id: 'vdd-rstb',
        label: 'U1.VDD (3V3_USB) 与 U1.9 (RSTb) 直流电压',
        refGround: 'GND_USB',
        mode: '上电直流',
        predictPrompt: 'CP2102N 上电稳态下 VDD 与 RSTb 应读到多少？',
        predictChoices: ['VDD ≈ 3.30 V，RSTb ≈ 3.30 V（复位已释放）', 'VDD ≈ 5.00 V，RSTb ≈ 0.00 V', 'VDD ≈ 1.80 V，RSTb ≈ 0.00 V'],
        expectedNormalChoice: 0,
        normalBaseline: 'VDD = 3.31 V，RSTb = 3.30 V',
        simulatedReading: 'VDD = 3.31 V，RSTb = 3.30 V',
        diagnosticValue: 'high',
        readingInterpretation: '内部 3.3 V 稳压器正常起振且复位已可靠释放，排除 U1 未供电或卡死在复位态。',
      },
      {
        id: 'tp3-vbus',
        label: 'TP3 (VBUS_SENSE 分压中点) 直流电压',
        refGround: 'GND_USB',
        mode: '上电直流',
        predictPrompt: '当 TP1 = 5.00 V 时，经 22.1 kΩ / 47.5 kΩ 分压后的 TP3 正常值约为？',
        predictChoices: ['约 3.41 V（5.00 × 47.5 / 69.6）', '约 5.00 V（直连 VBUS）', '约 0.00 V（下拉接地）'],
        expectedNormalChoice: 0,
        normalBaseline: '3.41 V',
        simulatedReading: '0.00 V（明显异常！）',
        diagnosticValue: 'high',
        readingInterpretation: '核心异常浮现！TP1 有 5.00 V 但分压中点 TP3 为 0.00 V，CP2102N 判定未插线不会拉高 D+ 上拉电阻，主机因此完全看不到设备插入！',
      },
      {
        id: 'divider-res',
        label: '断电分别测 TP1↔TP3 与 TP3↔GND_USB 电阻',
        refGround: '无源两端',
        mode: '断电无源',
        predictPrompt: '健康板卡断电后，分压上臂与下臂在板测量最接近？',
        predictChoices: ['上臂 ≈ 22.1 kΩ，下臂 ≈ 47.5 kΩ', '上臂 ≈ 0 Ω，下臂 ≈ 100 Ω', '上臂 ≈ 47.5 kΩ，下臂 ≈ 22.1 kΩ'],
        expectedNormalChoice: 0,
        normalBaseline: 'TP1↔TP3 = 22.1 kΩ，TP3↔GND_USB = 47.5 kΩ',
        simulatedReading: 'TP1↔TP3 = OL（开路）；TP3↔GND_USB = 47.4 kΩ',
        diagnosticValue: 'high',
        readingInterpretation: '精准锁死元凶！下臂 47.5 kΩ 对地无短路且阻值准确，上臂 TP1↔TP3 开路导致下臂把 TP3 死拉在 0.00 V。',
      },
      {
        id: 'v5-iso',
        label: '测副边 5V_ISO 对 GND_ISO 电压',
        refGround: 'GND_ISO',
        mode: '上电直流',
        predictPrompt: '原边 5V_USB 正常时，副边 5V_ISO 正常约为？',
        predictChoices: ['约 5.0–5.3 V', '约 0.00 V', '约 12.0 V'],
        expectedNormalChoice: 0,
        normalBaseline: '5.06 V',
        simulatedReading: '5.06 V（正常，与原边 USB 枚举无关）',
        diagnosticValue: 'low',
        readingInterpretation: '副边完全独立于原边枚举，即使副边掉电原边 CP2102N 依然应能被主机识别。',
      },
    ],
    rootCauseOptions: [
      { label: 'CP2102N 复位上拉 R_RST 开路导致芯片卡死在复位态', wrongFeedback: '矛盾：实测 U1.9 RSTb = 3.30 V 已正常释放为高。' },
      { label: '下臂电阻 R_BOT 焊桥对地短路，把 TP3 钳死在 0 V', wrongFeedback: '矛盾：断电测 TP3↔GND_USB = 47.4 kΩ 阻值精准，并不存在对地短路！' },
      { label: 'VBUS 检测分压上臂 R_TOP (22.1 kΩ) 开路，TP3 被下臂拉低至 0 V 致 U1 不触发枚举', wrongFeedback: '' },
      { label: '副边隔离电源 U3 异常拖垮原边通信', wrongFeedback: '矛盾：实测 5V_ISO = 5.06 V 且 TP2 = 4.94 V、VDD = 3.31 V 全部正常。' },
    ],
    correctRootCause: 2,
    rootCauseExplanation:
      'CP2102N 依赖 VBUS 检测脚（TP3）识别 USB 主机接入；R_TOP 开路使 TP3 被 47.5 kΩ 下臂稳拉至 0.00 V，芯片保持未连接挂起态不启用 D+ 内部上拉，主机自然完全不枚举。',
    evidenceItems: [
      {
        id: 'e1',
        text: 'TP1 = 5.00 V、TP2 = 4.94 V、VDD = 3.31 V、RSTb = 3.30 V（芯片已正常上电复位）',
        required: true,
        requiredProbes: ['tp1-tp2', 'vdd-rstb'],
        unmeasuredLabel: 'TP1/TP2 入口供电与 U1.VDD/RSTb 复位电平核查（需先测这两组点才展示读数）',
        note: '排除供电与复位链路故障。',
      },
      {
        id: 'e2',
        text: '上电测 TP3 = 0.00 V（远低于正常分压 3.41 V）',
        required: true,
        requiredProbes: ['tp3-vbus'],
        unmeasuredLabel: 'TP3 (VBUS_SENSE 分压中点) 上电直流读数（需先测该点才展示读数）',
        note: '揭示 VBUS 插入检测支路失灵。',
      },
      {
        id: 'e3',
        text: '断电测 TP1↔TP3 为 OL 开路，而 TP3↔GND_USB 为正常 47.4 kΩ',
        required: true,
        requiredProbes: ['divider-res'],
        unmeasuredLabel: '断电测 TP1↔TP3 与 TP3↔GND_USB 上下臂阻值（需先测该点才展示读数）',
        note: '彻底区分“上臂开路”与“下臂/引脚对地短路”。',
      },
      {
        id: 'e4',
        text: '副边 5V_ISO = 5.06 V 提示隔离器芯片损坏',
        required: false,
        forbidden: true,
        requiredProbes: ['v5-iso'],
        unmeasuredLabel: '用副边 5V_ISO 供电读数推断原边 USB 无法枚举是隔离器损坏',
        note: '无关推理，5V_ISO 正常且不影响原边 USB 枚举。',
      },
    ],
    repairOptions: [
      { label: '用 0 Ω 电阻直接把 TP1 短接到 TP3 绕过分压网络', wrongFeedback: '危险违规！TP3 直连 5 V 超过 CP2102N VBUS 脚绝对最大额定值（VIO + 2.5 V 在掉电态等边界有击穿风险，手册明确要求 22.1k/47.5k 分压）！' },
      { label: '补焊或更换 22.1 kΩ 1% 电阻 R_TOP，复测 TP3 ≈ 3.41 V 并验证主机稳定枚举 COM 口', wrongFeedback: '' },
      { label: '更换 CP2102N 主芯片并重烧 USB 固件', wrongFeedback: '芯片供电、稳压、复位均完好，盲换 QFN-24 芯片无法解决外部 R_TOP 开路！' },
      { label: '拆掉下臂 R_BOT 47.5 kΩ 让 TP3 悬空升高', wrongFeedback: '拆掉下臂既无法给开路的上臂通电，还会丧失拔线泄放与分压保护功能。' },
    ],
    correctRepair: 1,
    repairExplanation: '修复 22.1 kΩ 上臂电阻 R_TOP，确保 TP3 恢复 3.41 V 安全识别窗口后再插电脑复测枚举与回环。',
    postRepairChecks: [
      '断电复测：TP1↔TP3 ≈ 22.1 kΩ，TP3↔GND_USB ≈ 47.5 kΩ。',
      '上电对 GND_USB 核对：TP1 = 5.00 V，TP2 ≈ 4.94 V，TP3 ≈ 3.41 V（落于安全高电平窗且低于过压红线）。',
      '主机立即枚举出 1 个 CP2102N COM 口，拔插 5 次均无异常。',
    ],
    relatedBlockId: 'l1-b2',
    forbiddenLeakTerms: ['R_TOP', '22.1 kΩ', 'TP3=0'],
  },
  {
    id: 'l1-f3',
    projectId: 'proj-l1',
    code: 'L1-C',
    title: '电脑正常枚举 COM 口，短接 J2 做 TTL 回环却收不到任何字节',
    difficulty: '初级排查',
    safetyWarning: '离线模拟案例。严禁将原边 GND_USB 与副边 GND_ISO 跨接或共地测量！测量副边请务必将黑表笔接至 GND_ISO。',
    symptom:
      'USB-C 插入电脑后顺利识别出 1 个 COM 口。按规程拔掉外部目标板、断电用跳线短接副边排针 J2 的 TXD 与 RXD，上电打开串口助手（115200, 8N1, 关闭本地回显）连续发送测试字符串，发送计数正常增加但接收区始终 0 字节。',
    testCondition: '模拟工位：原边对 GND_USB 测量，副边对 GND_ISO 测量；J2.TXD 与 J2.RXD 已用短接线闭环。',
    minProbesToDiagnose: 2,
    probes: [
      {
        id: 'iso-rails',
        label: '测副边 5V_ISO 与 3V3_ISO 对 GND_ISO 直流电压',
        refGround: 'GND_ISO',
        mode: '上电直流',
        predictPrompt: '健康板卡副边隔离电源与 LDO 输出正常应为？',
        predictChoices: ['5V_ISO ≈ 5.06 V，3V3_ISO ≈ 3.31 V', '两路均为 0.00 V', '两路均应与原边 3V3_USB 短通'],
        expectedNormalChoice: 0,
        normalBaseline: '5V_ISO = 5.06 V，3V3_ISO = 3.31 V',
        simulatedReading: '5V_ISO = 5.06 V，3V3_ISO = 3.31 V',
        diagnosticValue: 'high',
        readingInterpretation: '说明隔离 DC-DC (U3) 与副边 3.3 V LDO (U4) 均工作正常，故障点位于副边电源分配之后！',
      },
      {
        id: 'vdd2-pin',
        label: '测隔离器副边供电脚 U2.VDD2 (VCC_IO / JP1 中脚)',
        refGround: 'GND_ISO',
        mode: '上电直流',
        predictPrompt: '默认 3.3 V 电平档下，U2.VDD2 对 GND_ISO 预期为？',
        predictChoices: ['约 3.31 V（由 JP1 选通 3V3_ISO）', '约 0.00 V（隔离器副边无须供电）', '约 5.00 V（固定直连）'],
        expectedNormalChoice: 0,
        normalBaseline: '3.31 V',
        simulatedReading: '0.00 V（关键异常！）',
        diagnosticValue: 'high',
        readingInterpretation: '3V3_ISO(3.31 V) 与 5V_ISO(5.06 V) 都有电，偏偏到达 U2.VDD2 的中点 VCC_IO 为 0.00 V！隔离器副边根本没通电！',
      },
      {
        id: 'txd-pri-wave',
        label: '发数期间测原边 TXD_PRI (U2.VIB) 波形',
        refGround: 'GND_USB',
        mode: '上电波形',
        predictPrompt: '串口助手持续发字节时，原边 TXD_PRI 正常应呈现？',
        predictChoices: ['空闲 3.3 V 高电平，发帧时出现 8.68 µs 位宽 UART 脉冲', '恒定 0.00 V 直流', '正负 ±12 V 对称 RS-232 波形'],
        expectedNormalChoice: 0,
        normalBaseline: '空闲 3.30 V，发送时清晰 0/3.3 V 脉冲帧',
        simulatedReading: '空闲 3.30 V，发送时可见清晰 115200 bit/s 脉冲帧',
        diagnosticValue: 'medium',
        readingInterpretation: '证实 CP2102N 发送端正常发出数据帧，原边链路完全健康。',
      },
      {
        id: 'rtx-rrx',
        label: '断电测副边串阻 R_TX 与 R_RX 阻值',
        refGround: '无源两端',
        mode: '断电无源',
        predictPrompt: '健康板卡串阻 R_TX / R_RX 标称初值为？',
        predictChoices: ['各约 100 Ω', '各约 100 kΩ', '开路 OL'],
        expectedNormalChoice: 0,
        normalBaseline: 'R_TX = 100 Ω，R_RX = 100 Ω',
        simulatedReading: 'R_TX = 99.8 Ω，R_RX = 100.2 Ω（均完好）',
        diagnosticValue: 'medium',
        readingInterpretation: '排除副边输出串阻开路断线。',
      },
      {
        id: 'jp1-cont',
        label: '断电核查 JP1 三针跳线中脚与外侧两脚通断',
        refGround: '无源两端',
        mode: '断电无源',
        predictPrompt: '默认 3.3 V 档下，JP1 中脚（VCC_IO）应与哪一脚导通？',
        predictChoices: ['与 3V3_ISO 脚导通（<0.5 Ω），与 5V_ISO 脚断开（OL）', '三脚全部短接在一起', '中脚与两侧均断开 OL'],
        expectedNormalChoice: 0,
        normalBaseline: '中脚↔3V3_ISO = 0.05 Ω，中脚↔5V_ISO = OL',
        simulatedReading: '中脚↔3V3_ISO = OL；中脚↔5V_ISO = OL',
        diagnosticValue: 'high',
        readingInterpretation: '彻底闭环确认：JP1 未插跳帽（或跳帽内部弹片失效），导致两路副边电源都未送进 U2.VDD2！',
      },
    ],
    rootCauseOptions: [
      { label: '副边电平选择跳线 JP1 缺失跳帽（或断路），导致 U2.VDD2 失电无副边输出', wrongFeedback: '' },
      { label: 'B0505S 隔离电源模块 U3 损坏，副边彻底无 5V_ISO 供电', wrongFeedback: '矛盾：实测 5V_ISO = 5.06 V 且 3V3_ISO = 3.31 V，U3 与 U4 均正常输出！' },
      { label: '排针前串阻 R_TX 开路导致发送信号传不到 J2', wrongFeedback: '矛盾：断电实测 R_TX = 99.8 Ω 完好，且 U2.VDD2 = 0.00 V 是更上游的供电缺失。' },
      { label: 'CP2102N 芯片内部 UART 模块损坏未发出字节', wrongFeedback: '矛盾：发数时原边 TXD_PRI 已抓到清晰的 115200 bit/s 数据脉冲帧。' },
    ],
    correctRootCause: 0,
    rootCauseExplanation:
      '数字隔离器 ADuM1201 的副边解码与输出级完全依赖 VDD2 供电；3V3_ISO 与 5V_ISO 虽已正常建立，但 JP1 未将中脚 VCC_IO 接通任一轨，导致 VDD2 = 0.00 V、整条副边收发静默。',
    evidenceItems: [
      {
        id: 'e1',
        text: '对 GND_ISO 测得 5V_ISO = 5.06 V、3V3_ISO = 3.31 V 均正常',
        required: true,
        requiredProbes: ['iso-rails'],
        unmeasuredLabel: '副边 5V_ISO 与 3V3_ISO 对 GND_ISO 供电核查（需先测该点才展示读数）',
        note: '证明隔离供电与 LDO 均工作正常。',
      },
      {
        id: 'e2',
        text: 'U2.VDD2 (VCC_IO) 实测 0.00 V，且断电测 JP1 中脚与两侧电源脚均呈 OL',
        required: true,
        requiredProbes: ['vdd2-pin', 'jp1-cont'],
        unmeasuredLabel: '隔离器副边 U2.VDD2 供电与 JP1 三针跳线断电通断核查（需先测这两点才展示读数）',
        note: '直接定界在 JP1 电平选择跳线断路。',
      },
      {
        id: 'e3',
        text: '原边 TXD_PRI 可抓到正常 115200 bit/s 波形且 R_TX/R_RX 约 100 Ω 完好',
        required: false,
        requiredProbes: ['txd-pri-wave', 'rtx-rrx'],
        unmeasuredLabel: '原边 TXD_PRI 发数波形与副边串阻 R_TX/R_RX 阻值核查（需先测这两点才展示读数）',
        note: '有力排除原边发数与排针串阻故障。',
      },
      {
        id: 'e4',
        text: '把原边 3V3_USB 直接飞线连到副边 VDD2 即可判断隔离器好坏',
        required: false,
        forbidden: true,
        note: '严重违背隔离原则！跨隔离带连线会彻底摧毁电气隔离。',
      },
    ],
    repairOptions: [
      { label: '不断电直接插上跳帽把 3V3_ISO、VCC_IO、5V_ISO 三脚全部短接提高余量', wrongFeedback: '严重错误！同时短接 3V3_ISO 与 5V_ISO 会引发两电源轨对冲烧毁 U4 LDO！且换档前须断电放电。' },
      { label: '将原边 3V3_USB 与 GND_USB 跨接至副边替代隔离供电', wrongFeedback: '绝对禁止！会彻底破坏隔离带绝缘与接地分离。' },
      { label: '更换一颗全新的 ADuM1201 芯片后重新测试', wrongFeedback: '未装 JP1 跳帽时换十颗隔离芯片 VDD2 依然为 0 V。' },
      { label: '断电放电后在 JP1 的 3V3_ISO 与 VCC_IO 间装好单个可靠跳帽，复测 VDD2 ≈ 3.31 V 后关闭本地回显跑通回环并拆线反证', wrongFeedback: '' },
    ],
    correctRepair: 3,
    repairExplanation: '断电在 JP1 仅装一个跳帽选通默认 3V3_ISO，复测 VDD2 电压后完成有回环线全通、拆回环线无回显双重验证。',
    postRepairChecks: [
      '断电核对 JP1 仅连接 3V3_ISO ↔ VCC_IO，与 5V_ISO 保持断开且无跨隔离带桥接。',
      '上电对 GND_ISO 测 U2.VDD2 ≈ 3.31 V，空闲态 J2.TXD ≈ 3.30 V。',
      '装回环线关闭本地回显发 1000 字节逐字节一致；断电拆回环线再发应 0 回显（排除假通过）。',
    ],
    relatedBlockId: 'l1-b3',
    forbiddenLeakTerms: ['JP1', '跳帽缺失', 'VDD2=0'],
  },

  // =========================================================================
  // LEVEL 2: 4 层 STM32 + RMII 以太网 + 隔离 RS485 工业控制板 (3 案例)
  // =========================================================================
  {
    id: 'l2-f1',
    projectId: 'proj-l2',
    code: 'L2-A',
    title: '24 V → 5 V 降压空载正常，加载至 0.6 A 立刻严重塌压且 U1 烫手',
    difficulty: '中级排查',
    safetyWarning: '离线模拟案例。仅使用受控限流 24 V 台架（严禁施加 36 V 超出 TPS54331 30 V 绝对上限）；禁止带电拆焊反馈电阻或短接 PH 节点！',
    symptom:
      '使用 24.0 V 限流台架上电，空载时 5V_SYS 测得 4.98 V 看似一切正常；一旦外接可控电子负载将 5V_SYS 电流拉升至 0.60 A，输出电压立刻跌落到 3.15 V，输入电流偏高且 TPS54331 (U1) 封装在 15 秒内迅速发烫，3V3_SYS 随之欠压导致 MCU 反复重启。',
    testCondition: '模拟工位：受控 24.0 V 直流台架（限流 1.0 A），功率地参考点 GND_PWR，可控假负载 0.60 A（低于 1 A 设计负载）。',
    minProbesToDiagnose: 2,
    probes: [
      {
        id: 'vin-24v',
        label: '加载 0.6 A 时测 U1.VIN (24V_BUS) 与 EN 电压',
        refGround: 'GND_PWR',
        mode: '上电直流',
        predictPrompt: '0.6 A 负载下（输入约 0.15~0.2 A），24V_BUS 正常应读到多少？',
        predictChoices: ['约 23.8–24.0 V（基本不掉压），EN 高于开启门槛', '跌到 10 V 以下', '升到 35 V 以上'],
        expectedNormalChoice: 0,
        normalBaseline: '24V_BUS = 23.90 V，EN = 3.20 V',
        simulatedReading: '24V_BUS = 23.85 V，EN = 3.18 V（前级输入完好）',
        diagnosticValue: 'medium',
        readingInterpretation: '排除台架限流、F1 升阻或 Q_REV 防反接导通不良导致的前级塌压。',
      },
      {
        id: 'boot-ph',
        label: '空载与 0.6 A 负载下核对 U1.BOOT 相对 U1.PH 压差（模拟差分记录）',
        refGround: 'U1.PH 浮动参考（模拟差分读数）',
        mode: '上电波形',
        predictPrompt: 'TPS54331 正常驱动内部高边 NMOS 进入低阻欧姆区时，BOOT−PH 压差应维持在？',
        predictChoices: ['约 5~6 V 稳定浮升驱动压差', '恒定 0.0 V（BOOT 与 PH 必须短接）', '大于 30 V'],
        expectedNormalChoice: 0,
        normalBaseline: 'V(BOOT − PH) ≈ 5.5 V 稳定，PH 导通高电平紧贴 23.8 V',
        simulatedReading: '0.6 A 加载时 V(BOOT − PH) 跌落抖动至 < 2.2 V，PH 高电平仅能爬升到约 17.5 V 且边沿拖尾！',
        diagnosticValue: 'high',
        readingInterpretation: '极其清晰的物理签名！高边 NMOS 导通期缺少足够浮升栅压，无法进入低阻欧姆区，导通压降高达 6 V+ 导致高功耗剧烈发热且带载塌压！',
      },
      {
        id: 'fb-check',
        label: '断电复核反馈分压 R_FB_HI 与 R_FB_LO 阻值',
        refGround: '无源两端',
        mode: '断电无源',
        predictPrompt: '5 V 输出（0.8 V 基准）对应的本板候选反馈电阻标称值为？',
        predictChoices: ['R_FB_HI ≈ 52.3 kΩ，R_FB_LO ≈ 10.0 kΩ', 'R_FB_HI ≈ 10.0 kΩ，R_FB_LO ≈ 52.3 kΩ', '两颗均为 100 Ω'],
        expectedNormalChoice: 0,
        normalBaseline: 'R_FB_HI = 52.3 kΩ，R_FB_LO = 10.0 kΩ',
        simulatedReading: 'R_FB_HI = 52.3 kΩ，R_FB_LO = 10.0 kΩ（准确无误）',
        diagnosticValue: 'medium',
        readingInterpretation: '排除了反馈电阻错值（若反馈错值空载也会偏离 4.98 V）。',
      },
      {
        id: 'cbst-inspect',
        label: '断电测 U1.BOOT 与 U1.PH 焊盘间电容值与焊接通断',
        refGround: '无源两端',
        mode: '断电无源',
        predictPrompt: '按 TPS54331 典型电路，BOOT 与 PH 之间应接什么器件？',
        predictChoices: ['约 0.1 µF 低 ESR 陶瓷自举电容（不可对地连接）', '一颗 0.1 µF 接向 GND_PWR 的滤波电容', '100 kΩ 电阻'],
        expectedNormalChoice: 0,
        normalBaseline: '约 100 nF 有效容值，焊盘导通良好',
        simulatedReading: '电桥测量仅 < 5 pF',
        diagnosticValue: 'high',
        readingInterpretation: '实锤落地！BOOT 与 PH 间自举电容虚焊开路，仅靠芯片内部寄生电容微弱耦合，空载勉强维持，一加载 0.6 A 高边管即失驱动进入高阻发热区。',
      },
      {
        id: 'dfw-diode',
        label: '断电用二极管档测续流肖特基 D_FW (GND → PH)',
        refGround: 'GND_PWR',
        mode: '断电无源',
        predictPrompt: '红表笔接 GND_PWR、黑表笔接 PH，正常肖特基续流管压降约为？',
        predictChoices: ['正偏约 0.25–0.45 V，反偏 OL/高阻', '正反均为 0.00 V', '正反均开路 OL'],
        expectedNormalChoice: 0,
        normalBaseline: '正向 0.34 V，反向高阻',
        simulatedReading: '正向 0.34 V，反向高阻（极性正确且未击穿）',
        diagnosticValue: 'medium',
        readingInterpretation: '排除了续流管反贴、击穿或开路故障。',
      },
    ],
    rootCauseOptions: [
      { label: '反馈分压电阻 R_FB_LO 误贴为 20 kΩ，导致稳压目标被错设在 2.89 V', wrongFeedback: '矛盾：若 R_FB_LO 误贴 20 kΩ，空载就不会读出 4.98 V，且断电已测得 10.0 kΩ 正确。' },
      { label: '外部续流肖特基 D_FW 极性反贴导致加载短路', wrongFeedback: '矛盾：D_FW 反贴会在上电瞬间引发大电流触发台架限流，不会空载稳出 4.98 V，且二极管档已确认极性正常。' },
      { label: '自举电容 C_BST (BOOT↔PH) 虚焊开路，高边 NMOS 无法进入低阻欧姆区而高损耗掉压发烫', wrongFeedback: '' },
      { label: '输出电感 L1 开路彻底断开 5V_SYS 供电路径', wrongFeedback: '矛盾：L1 开路则空载也完全无 4.98 V 输出。' },
    ],
    correctRootCause: 2,
    rootCauseExplanation:
      '高边 NMOS 的源极随开关节点 PH 浮升至接近 24 V，必须依赖 BOOT↔PH 间的 0.1 µF 自举电容提供高于 PH 约 5~6 V 的栅极驱动；C_BST 开路后高边管在带载时无法进入低阻欧姆区，产生巨大 V_DS 压降与剧烈发热。',
    evidenceItems: [
      {
        id: 'e1',
        text: '空载 4.98 V 正常、仅 0.6 A 轻中载即跌至 3.15 V 且 U1 迅速发烫（且 24V_BUS = 23.85 V 未塌陷）',
        required: true,
        requiredProbes: ['vin-24v'],
        unmeasuredLabel: '加载 0.6 A 时 U1.VIN (24V_BUS) 与 EN 供电稳定性核查（需先测该点才展示读数）',
        note: '锁定问题在 U1 内部高边导通损耗而非上游供电或反馈静态比例。',
      },
      {
        id: 'e2',
        text: '加载时模拟差分读数 V(BOOT−PH) 跌破 2.2 V，PH 高电平拖尾仅 17.5 V',
        required: true,
        requiredProbes: ['boot-ph'],
        unmeasuredLabel: 'U1.BOOT 相对 U1.PH 浮动驱动压差记录（需先测该点才展示读数）',
        note: '证明高边 NMOS 栅源驱动严重不足，未能进入低阻欧姆区。',
      },
      {
        id: 'e3',
        text: '断电测 BOOT↔PH 间容值 < 5 pF（虚焊开路），同时 D_FW 与反馈阻值均完好',
        required: true,
        requiredProbes: ['cbst-inspect', 'dfw-diode', 'fb-check'],
        unmeasuredLabel: '断电核查 BOOT↔PH 自举电容、续流管 D_FW 与反馈分压阻值（需先测这三点才展示读数）',
        note: '无源复测直接钉死故障元件位置。',
      },
      {
        id: 'e4',
        text: '把台架输入电压从 24 V 调高到 36 V 即可补足高边压降',
        required: false,
        forbidden: true,
        note: '危险！TPS54331 绝对最大额定值仅 30 V，36 V 已超过绝对最大额定值，有损坏风险，禁止这样测试。',
      },
    ],
    repairOptions: [
      { label: '把自举电容改接到 U1.BOOT 与 GND_PWR 之间增强滤波', wrongFeedback: '致命原理错误！自举电容一端必须接随 PH 浮动的节点，接地后彻底丧失浮升能力。' },
      { label: '断电补焊/更换 0.1 µF 耐压合规陶瓷电容于 U1.BOOT 与 U1.PH 焊盘间，限流复测空载与 1.0 A 满载波形及温升', wrongFeedback: '' },
      { label: '把输出电容 C_OUT 换成 1000 µF 电解电容拉住 5V_SYS 电压', wrongFeedback: '大输出电容无法修复高边开关驱动缺失，直流加载 0.6 A 依然塌压发烫且破坏环路补偿。' },
      { label: '将 R_FB_HI 调大强行抬高空载输出至 7 V 来抵消带载压降', wrongFeedback: '极其危险！空载 7 V 会直接过压烧毁下游 5 V 器件，且未解决高边管热失控！' },
    ],
    correctRepair: 1,
    repairExplanation: '断电重焊/更换紧贴 U1.BOOT 与 U1.PH 的 0.1 µF 低 ESR 陶瓷电容，随后在限流台架下完成空载与 1.0 A 满载复验。',
    postRepairChecks: [
      '断电电桥复测 BOOT↔PH 容值约 0.1 µF，确认焊点无立碑虚焊且无连锡。',
      '24 V 限流台架空载 5V_SYS ≈ 4.98 V；拉载 1.0 A 后 5V_SYS 保持 4.95–5.00 V，纹波 < 30 mVpp。',
      '示波器核对 PH 高电平紧贴 23.8 V 方波规整，持续满载 5 分钟 U1 温升平稳无烫手异常。',
    ],
    relatedBlockId: 'l2-b1',
    forbiddenLeakTerms: ['C_BST', '自举电容', 'BOOT'],
  },
  {
    id: 'l2-f2',
    projectId: 'proj-l2',
    code: 'L2-B',
    title: 'MCU 与 MDIO 通信完全正常，但百兆以太网始终不建链',
    difficulty: '中级排查',
    safetyWarning: '离线模拟案例。高速 50 MHz 时钟测量务必使用 10X 高带宽探头配合短地弹簧；断电测阻值前确认 24 V/5 V/3.3 V 已完全泄放。',
    symptom:
      'Level 2 工业核心板 5V_SYS、3V3_SYS、3V3_ANA 与 STM32F407 启动全部正常，SWD 在线调试通过 MDC/MDIO 能够稳定读出 LAN8720A 的芯片 ID 与基础状态寄存器；但插入百兆网线后网口 Link 灯常灭、MAC 侧收不到任何以太网帧、一直超时无法建链。',
    testCondition: '模拟工位：3V3_SYS = 3.30 V，LAN8720A 配置为外部 50 MHz REF_CLK 同步模式，参考地 GND。',
    minProbesToDiagnose: 2,
    probes: [
      {
        id: 'phy-vddcr',
        label: '测 LAN8720A (U4) 内部核压脚 VDDCR 与供电 3V3_SYS',
        refGround: 'GND',
        mode: '上电直流',
        predictPrompt: 'LAN8720A 内部稳压模式下，VDDCR 旁路脚正常直流电压约为？',
        predictChoices: ['约 1.20 V（内部核心稳压正常）', '约 3.30 V（必须直连 3V3_SYS）', '约 0.00 V'],
        expectedNormalChoice: 0,
        normalBaseline: '3V3_SYS = 3.30 V，VDDCR = 1.21 V',
        simulatedReading: '3V3_SYS = 3.30 V，VDDCR = 1.21 V（正常）',
        diagnosticValue: 'medium',
        readingInterpretation: 'PHY 主供电与内部 1.2 V 稳压核心均正常，与 MDIO 可读 ID 现象一致。',
      },
      {
        id: 'refclk-ends',
        label: '10X 短地弹簧分别测 50 MHz 时钟源输出端与 U4.REF_CLK 引脚端波形',
        refGround: 'GND',
        mode: '上电波形',
        predictPrompt: 'RMII 百兆正常建链时，时钟源出口与 PHY/MAC 接收端应看到什么波形？',
        predictChoices: ['两端均有稳定 50.00 MHz、0~3.3 V 单调方波', '仅在发包瞬间出现脉冲，空闲为 0 V', '固定 25 MHz 正弦波 0.1 Vpp'],
        expectedNormalChoice: 0,
        normalBaseline: '源端与 PHY 接收端均为清晰 50.00 MHz 方波',
        simulatedReading: '时钟源输出焊盘为清晰 50.00 MHz / 3.3 Vpp 方波；串联阻尼电阻后级至 U4.REF_CLK 侧为 0.00 V 死直线！',
        diagnosticValue: 'high',
        readingInterpretation: '决定性波形对比！时钟源本身完好起振，但 50 MHz 信号止步于源端串联阻尼电阻处，PHY 与 MAC 根本没有同步参考时钟！',
      },
      {
        id: 'rbias-res',
        label: '断电测 U4.24 RBIAS 偏置电阻对地阻值',
        refGround: 'GND',
        mode: '断电无源',
        predictPrompt: '按 Microchip LAN8720A 检查表，R_PHYBIAS 标称值应为？',
        predictChoices: ['12.1 kΩ ±1%', '49.9 Ω ±1%', '1.5 kΩ ±5%'],
        expectedNormalChoice: 0,
        normalBaseline: '12.10 kΩ',
        simulatedReading: '12.11 kΩ（准确）',
        diagnosticValue: 'medium',
        readingInterpretation: '排除了 RBIAS 偏置开路/错值引起的模拟收发瘫痪。',
      },
      {
        id: 'rclk-ohm',
        label: '断电测源端串联阻尼电阻两端阻值',
        refGround: '无源两端',
        mode: '断电无源',
        predictPrompt: '本板 REF_CLK 源端阻尼串阻初值标称为？',
        predictChoices: ['约 33 Ω（22–33 Ω 范围）', '约 12.1 kΩ', '开路 OL'],
        expectedNormalChoice: 0,
        normalBaseline: '33.0 Ω',
        simulatedReading: 'OL（> 20 MΩ）',
        diagnosticValue: 'high',
        readingInterpretation: '实锤定位：33 Ω 串联阻尼电阻开路，切断了 50 MHz 参考时钟通道。',
      },
      {
        id: 'rmdi-res',
        label: '断电核对 4 颗 MDI 差分端接电阻 (49.9 Ω 1%) 一致性',
        refGround: '无源两端',
        mode: '断电无源',
        predictPrompt: '四路 TX±/RX± 外部精密端接电阻标称应为？',
        predictChoices: ['四颗均为 49.9 Ω ±1%', '两颗 120 Ω、两颗 10 kΩ', '全部 0 Ω 直连'],
        expectedNormalChoice: 0,
        normalBaseline: '49.9 Ω ×4 对称一致',
        simulatedReading: '49.9 Ω、49.8 Ω、50.0 Ω、49.9 Ω（四路均完好）',
        diagnosticValue: 'low',
        readingInterpretation: '排除 MDI 侧差分端接缺失问题。',
      },
    ],
    rootCauseOptions: [
      { label: 'R_CLK (33 Ω) 源端串阻开路，切断 50 MHz REF_CLK 送往 PHY/MAC 致百兆无法建链', wrongFeedback: '' },
      { label: 'R_PHYBIAS (12.1 kΩ) 开路导致 LAN8720A 内部模拟偏置失效', wrongFeedback: '矛盾：断电实测 U4.24 对地 12.11 kΩ 精确达标。' },
      { label: 'R_MDIO (1.5 kΩ) 上拉漏装导致管理接口瘫痪', wrongFeedback: '矛盾：现象已明确说明 MCU 通过 MDIO 可稳定读出 LAN8720A 芯片 ID！' },
      { label: 'HR911105A 集成网变下方误铺铜导致 Link 灯完全不亮', wrongFeedback: '矛盾：未送入 50 MHz 时钟是硬逻辑停摆原因，网变铺铜主要劣化耐压/EMC 与高速丢包，不会让时钟端变成 0 V 死直线。' },
    ],
    correctRootCause: 0,
    rootCauseExplanation:
      'LAN8720A 的管理口 MDIO 仅靠 MCU 输出的 MDC 时钟即可工作，因此读 ID 正常并不代表 50 MHz RMII 主时钟到达！R_CLK 开路使 PHY 失去 50 MHz 参考时钟，物理层与 RMII 均无法建链。',
    evidenceItems: [
      {
        id: 'e1',
        text: 'VDDCR = 1.21 V 且 MDIO 读 ID 正常，证明 PHY 核心供电与管理口完好',
        required: true,
        requiredProbes: ['phy-vddcr'],
        unmeasuredLabel: 'LAN8720A 内部核压脚 VDDCR 与 3V3_SYS 供电核查（需先测该点才展示读数）',
        note: '缩小排查范围至高速时钟与 MDI 模拟链路。',
      },
      {
        id: 'e2',
        text: '10X 探头测时钟源输出有 50.00 MHz 方波，而串阻后端 U4.REF_CLK 为 0.00 V 直线',
        required: true,
        requiredProbes: ['refclk-ends'],
        unmeasuredLabel: '50 MHz 时钟源出口与 U4.REF_CLK 接收端波形对比（需先测该点才展示读数）',
        note: '跨器件前后对比直接框死断路点。',
      },
      {
        id: 'e3',
        text: '断电测源端串阻 R_CLK 呈 OL 开路，同时 R_PHYBIAS (12.11 kΩ) 与 R_MDI (49.9 Ω ×4) 均正常',
        required: true,
        requiredProbes: ['rclk-ohm', 'rbias-res', 'rmdi-res'],
        unmeasuredLabel: '断电核查源端串阻 R_CLK、RBIAS 偏置与 MDI 端接阻值（需先测这三点才展示读数）',
        note: '无源测量锁定元凶并排除其他常见百兆不建链原因。',
      },
      {
        id: 'e4',
        text: 'MDIO 能读到芯片 ID 说明 PHY 50 MHz 主时钟一定工作正常',
        required: false,
        forbidden: true,
        note: '经典误区！MDIO 使用独立低速 MDC 时钟，与 50 MHz REF_CLK 互相独立。',
      },
    ],
    repairOptions: [
      { label: '直接用锡珠把串阻焊盘短接成 0 Ω，越低阻力信号越好', wrongFeedback: '不规范！50 MHz 高速时钟直连 0 Ω 失去源端阻尼匹配，极易在接收端产生剧烈过冲与回勾导致丢包或 EMI 超标。' },
      { label: '断电更换 33 Ω 贴片电阻 R_CLK，上电用 10X 短地弹簧复核接收端 50 MHz 波形单调性并执行百兆长包 ping 验证', wrongFeedback: '' },
      { label: '在软件里把 RMII 强行改写为 MII 模式绕过 50 MHz 时钟', wrongFeedback: '物理引脚按 7 线 RMII 焊接，软件无法在硬件未连 MII 引脚时工作。' },
      { label: '更换 HR911105A 网口插座与全部四颗 49.9 Ω 端接电阻', wrongFeedback: 'MDI 端接四路完好，未修复 R_CLK 开路前换网口完全无效。' },
    ],
    correctRepair: 1,
    repairExplanation: '更换 33 Ω 源端匹配电阻 R_CLK，复验 PHY/MAC 接收端 50 MHz 时钟边沿质量与百兆满帧零丢包建链。',
    postRepairChecks: [
      '断电复测 R_CLK 两端约 33 Ω，时钟源至 PHY/MAC 通路连续无虚焊。',
      '上电用 10X 短地弹簧在接收端测得 50.00 MHz 方波（无明显回勾、过冲可控）。',
      '插入百兆网线 Link/Act 灯正常点亮闪烁，执行 10000 包长包 ping 测试 0 丢包。',
    ],
    relatedBlockId: 'l2-b3',
    forbiddenLeakTerms: ['R_CLK', '33 Ω', '串阻开路'],
  },
  {
    id: 'l2-f3',
    projectId: 'proj-l2',
    code: 'L2-C',
    title: '隔离 RS485 接入台架总线后无法收包，且同网其他正常节点全部通信瘫痪',
    difficulty: '中级排查',
    safetyWarning: '离线模拟案例。RS485 原边参考 GND、副边参考 GND_485；严禁使用普通共地示波器双通道同时分别夹住 GND 与 GND_485！',
    symptom:
      '本板 MCU 复位与串口软件日志均无报错，但一旦把本板 RS485 A/B 端子接入 485 测试总线，本机完全收不到从站回包，更严重的是原本正常互访的另外两台从站也立刻全部超时瘫痪；只要拔掉本板 A/B 端子，其余从站 1 秒内全部恢复通信！',
    testCondition: '模拟工位：主控未主动发送数据（总线理应处于空闲接收态），原边以 GND 为参考、副边以 GND_485 为参考独立测量。',
    minProbesToDiagnose: 2,
    probes: [
      {
        id: 'bus-vab-idle',
        label: '拔离外部总线、仅本板上电空闲态测副边 A−B 差分电压',
        refGround: 'GND_485',
        mode: '上电直流',
        predictPrompt: '本板处于空闲接收态（高阻释放总线）时，A−B 空闲偏置应接近？',
        predictChoices: ['微小正偏置（如 30–220 mV）或接近 0 V 高阻态，绝不强驱至 ±3 V', '强制锁死在 +3.8 V 大幅驱动态', '强制锁死在 −12 V'],
        expectedNormalChoice: 0,
        normalBaseline: '接收态总线释放，无强驱动（A−B 仅由轻微偏置决定，约 +0.05~0.21 V）',
        simulatedReading: '本板空闲时竟强力驱动 A = 4.35 V、B = 0.55 V（V_AB = +3.80 V 死锁输出！）',
        diagnosticValue: 'high',
        readingInterpretation: '真相呼之欲出！空闲期本板收发器并未释放总线，而是处于持续主动发送态，强行把整条共享半双工总线的差分电平锁死，导致其他所有从站发不出数据！',
      },
      {
        id: 'de-re-pin',
        label: '空闲与 MCU 复位期测原边 U5.DE/RE 方向控制脚电压',
        refGround: 'GND',
        mode: '上电直流',
        predictPrompt: '复位及空闲接收阶段，U5.DE/RE 相对 GND 应处于什么电平？',
        predictChoices: ['稳定低电平（0.00 V，强制处于接收释放态）', '恒定高电平（3.30 V，一直发送）', '24 V 高电平'],
        expectedNormalChoice: 0,
        normalBaseline: '0.00 V（低电平接收）',
        simulatedReading: 'MCU 复位保持与初始化态测得 DE/RE 漂浮在 2.85–3.15 V 高电平！',
        diagnosticValue: 'high',
        readingInterpretation: '半双工方向脚高电平有效（DE=1 开启发送器）！原边控制脚未拉低，直接让 ADM2483 强行霸占整条 RS485 总线！',
      },
      {
        id: 'rde-res',
        label: '断电测 U5.DE/RE 脚对原边 GND 电阻',
        refGround: 'GND',
        mode: '断电无源',
        predictPrompt: '本板原理图在 U5.DE/RE 脚对 GND 设计的默认下拉阻值为？',
        predictChoices: ['约 10 kΩ（确保复位高阻期可靠拉低接收）', '0 Ω 硬接地（永远不许发送）', '开路 OL（靠悬空自动判断）'],
        expectedNormalChoice: 0,
        normalBaseline: '10.0 kΩ',
        simulatedReading: 'OL（> 5 MΩ）',
        diagnosticValue: 'high',
        readingInterpretation: '实锤定界：10 kΩ 下拉电阻漏贴，叠加收发器输入内部微弱上拉/浮空感应使 DE 长期被抬高至逻辑 1！',
      },
      {
        id: 'sm712-diode',
        label: '断电测总线保护管 D_SM712 (A/B 对 GND_485) 与 PTC_485 通断',
        refGround: 'GND_485',
        mode: '断电无源',
        predictPrompt: '健康的细保护 TVS 与退耦 PTC 应表现为？',
        predictChoices: ['TVS 对地无击穿短路，两路 PTC 冷阻对称低阻导通', 'TVS 必须对地 0 Ω 短路', 'PTC 必须一通一断'],
        expectedNormalChoice: 0,
        normalBaseline: 'A/B 对 GND_485 高阻无短路，PTC 对称 < 2 Ω',
        simulatedReading: 'D_SM712 无短路，PTC_485 两路对称 1.2 Ω（均完好）',
        diagnosticValue: 'medium',
        readingInterpretation: '排除 TVS 击穿把总线拉死到地的常见误判（且 TVS 击穿是拉低 A/B 而非强驱出 +3.8 V 差压）。',
      },
      {
        id: 'rterm-check',
        label: '断电测总线终端跳线 120 Ω 接入状态',
        refGround: '无源两端',
        mode: '断电无源',
        predictPrompt: '中间节点接入多站 RS485 总线时，120 Ω 终端跳线应如何设置？',
        predictChoices: ['仅总线物理最远两端闭合，中间节点断开', '每个节点都必须闭合 120 Ω', '任何位置都绝不允许接 120 Ω'],
        expectedNormalChoice: 0,
        normalBaseline: '单端终端闭合约 120 Ω，双端并联约 60 Ω',
        simulatedReading: '跳线处于断开态（正常，不造成过载瘫痪）',
        diagnosticValue: 'low',
        readingInterpretation: '确认并非多节点误插 120 Ω 过载引起。',
      },
    ],
    rootCauseOptions: [
      { label: '细保护 TVS (D_SM712) 击穿对地短路，将整条总线拉死', wrongFeedback: '矛盾：D_SM712 击穿会把 A/B 钳死至接近 0 V，而非主动驱动出 V_AB = +3.80 V，且断电测得 TVS 完好。' },
      { label: '总线中间节点误插 120 Ω 终端电阻导致差分幅值归零', wrongFeedback: '矛盾：终端跳线处于断开态，且实测本板独立上电就在强驱 +3.80 V。' },
      { label: '方向控制脚下拉电阻 R_DE (10 kΩ) 漏装，DE/RE 悬空偏高使 U5 长期霸占总线发送态', wrongFeedback: '' },
      { label: '隔离电源 5V_485 失电导致 ADM2483 副边不工作', wrongFeedback: '矛盾：副边 A 脚能强驱至 4.35 V，充分说明 5V_485 供电完好！' },
    ],
    correctRootCause: 2,
    rootCauseExplanation:
      '半双工 RS485 同一时刻只允许一个节点拉高 DE 发送；R_DE 10 kΩ 下拉漏装后，MCU 复位或高阻态期间 DE/RE 被浮空抬升至逻辑高，ADM2483 持续强驱 A−B = +3.80 V 霸占整条共享总线，导致全网瘫痪。',
    evidenceItems: [
      {
        id: 'e1',
        text: '本板独立上电空闲态测得 V_AB = +3.80 V 强驱动输出（未释放总线）',
        required: true,
        requiredProbes: ['bus-vab-idle'],
        unmeasuredLabel: '拔离总线仅本板上电空闲态副边 A−B 差分电压核查（需先测该点才展示读数）',
        note: '一眼区分“霸占总线强驱”与“TVS 对地短路拉死”。',
      },
      {
        id: 'e2',
        text: '原边 U5.DE/RE 复位与空闲期实测 2.85–3.15 V 高电平，且断电对地呈 OL 漏装下拉',
        required: true,
        requiredProbes: ['de-re-pin', 'rde-res'],
        unmeasuredLabel: '原边 U5.DE/RE 方向控制脚电平与断电对地阻值核查（需先测这两点才展示读数）',
        note: '精准定位根因至 R_DE 下拉缺失。',
      },
      {
        id: 'e3',
        text: 'D_SM712 与 PTC_485 断电检查完好，排除防雷保护件击穿',
        required: false,
        requiredProbes: ['sm712-diode'],
        unmeasuredLabel: '总线保护管 D_SM712 与 PTC_485 断电通断核查（需先测该点才展示读数）',
        note: '严谨的排除项证据。',
      },
      {
        id: 'e4',
        text: '把 GND 与 GND_485 短接在一起以降低 DE 浮空电平',
        required: false,
        forbidden: true,
        note: '严重违规！跨接两地彻底摧毁工业 RS485 隔离屏障。',
      },
    ],
    repairOptions: [
      { label: '在总线上加装两颗 100 Ω 强偏置电阻压制本板输出', wrongFeedback: '治标不治本且过重加载总线，本板发射级依然在硬顶总线发热冲突！' },
      { label: '断电补焊 10 kΩ 下拉电阻 R_DE 至 GND，并核查固件发完最后一字节移位寄存器空后立刻拉低 DE，上电复验复位/空闲态释放总线与全网通信', wrongFeedback: '' },
      { label: '把 U5.DE 脚永久短接到 GND 彻底禁止本板发送', wrongFeedback: '本板将丧失发送功能，无法完成双工通信验收。' },
      { label: '拆掉 D_SM712 与 GDT1 以减轻总线负载', wrongFeedback: '保护件完好，拆除防雷器件会丧失工业浪涌防护能力。' },
    ],
    correctRepair: 1,
    repairExplanation: '补焊 10 kΩ 下拉电阻 R_DE 并在软件端核对 TC（发送完成）切回接收时序，复验复位与空闲期总线释放及多站通信。',
    postRepairChecks: [
      '断电复测 U5.DE/RE 对原边 GND 约 10 kΩ，原副边隔离带无任何误短接。',
      '示波器单域观察 MCU 复位保持与空闲期 DE/RE 始终稳在 0.00 V；发帧期间拉高、尾字节结束立刻回落 0 V。',
      '接入多节点 485 总线后所有从站恢复正常，连续收发 1000 帧无冲突、无丢包。',
    ],
    relatedBlockId: 'l2-b4',
    forbiddenLeakTerms: ['R_DE', '下拉漏装', 'DE/RE 悬空'],
  },

  // =========================================================================
  // LEVEL 3: 6 层 Artix-7 FPGA + 多轨模块 + 光耦联锁与 ATE 通道板 (3 案例)
  // =========================================================================
  {
    id: 'l3-f1',
    projectId: 'proj-l3',
    code: 'L3-A',
    title: 'FPGA 各电源轨 PGOOD 全高，但从 QSPI Flash 自加载中途失败且 DONE 常低',
    difficulty: '进阶定界',
    safetyWarning: '离线模拟案例。Level 3 涉及多轨电源与高密度 BGA，须按批准上电流程操作；测配置时钟 CCLK 须使用高带宽 10X 探头短地弹簧紧贴接收端测量。',
    symptom:
      '按批准流程上电后，1V0_CORE、1V8_AUX、3V3_IO 三轨模块 PGOOD 全部拉高，JTAG 链路能正常扫到 XC7A35T 与 MT25QL256 并成功烧录校验比特流；但每次断电重上电从 QSPI 自加载时，DONE 指示灯始终不亮，且状态寄存器回读显示加载中途失败（非空白镜像）。',
    testCondition: '模拟工位：单板 3.3 V Bank 14 配置域，已通过 JTAG 确认 Flash 镜像校验和正确，参考地 GND。',
    minProbesToDiagnose: 2,
    probes: [
      {
        id: 'cfg-status',
        label: '通过 JTAG 读取 FPGA CONFIG STATUS 寄存器及 MODE[2:0] 采样值',
        refGround: '数字状态读取',
        mode: '离线日志',
        predictPrompt: '正常从主 QSPI Flash 自加载成功时，STATUS 寄存器关键标志应为？',
        predictChoices: ['MODE=001 (Master SPI)，CRC_ERROR=0，INIT_B=1，DONE=1', 'MODE=101 (JTAG Only)，DONE=0', 'CRC_ERROR=1 属正常校验提醒'],
        expectedNormalChoice: 0,
        normalBaseline: 'MODE=001, CRC_ERROR=0, DONE=1',
        simulatedReading: 'MODE=001 (主 SPI 模式正确)，INIT_B 中途被拉低至 0，CRC_ERROR = 1，DONE = 0！',
        diagnosticValue: 'high',
        readingInterpretation: '关键定界！配置模式选对且已经开始读取比特流，但 FPGA 在半途检出位流 CRC 校验错误主动拉低 INIT_B 中止加载！',
      },
      {
        id: 'cclk-flash-end',
        label: '高带宽探头短地弹簧在 Flash 端 (U4.CLK) 抓取上电配置突发时钟波形',
        refGround: 'GND',
        mode: '上电波形',
        predictPrompt: '经正确 50 Ω 源端串联匹配后，Flash 接收端 CCLK 上升沿应呈现？',
        predictChoices: ['单调平滑跨过 VIH/VIL 门槛，无明显回勾台阶与剧烈过冲', '必须带有 >1.2 V 过冲尖峰与回勾台阶才能触发 Flash', '恒定 3.3 V 高电平无跳变'],
        expectedNormalChoice: 0,
        normalBaseline: '单调干净 0~3.3 V 方波，过冲 < 10%，无回勾',
        simulatedReading: 'U4.CLK 出现高达 4.4 V 剧烈过冲且上升沿中部在 1.5 V 门槛附近出现明显“非单调回勾台阶”（双沿震荡）！',
        diagnosticValue: 'high',
        readingInterpretation: '典型高速时钟反射双触发！非单调回勾在逻辑门槛处反复穿越，使 Flash 把 1 个时钟误认成 2 个时钟，移位数据整体错位触发 FPGA CRC_ERROR！',
      },
      {
        id: 'rcclk-res',
        label: '断电核查 FPGA CCLK 输出串联匹配电阻实际阻值',
        refGround: '无源两端',
        mode: '断电无源',
        predictPrompt: '本板在 U3.CCLK 源端设计的串联阻尼匹配电阻标称值为？',
        predictChoices: ['约 33 Ω（匹配 50 Ω 传输线消除反射）', '0 Ω 跨接电阻', '4.7 kΩ 上拉'],
        expectedNormalChoice: 0,
        normalBaseline: '33.0 Ω',
        simulatedReading: '0.04 Ω',
        diagnosticValue: 'high',
        readingInterpretation: '根因锁定！33 Ω 源端匹配电阻错贴为 0 Ω，约 55 mm 长的 50 Ω 配置时钟线末端开路全反射叠加，诱发严重回勾导致位流移位 CRC 失败。',
      },
      {
        id: 'u4-vcc',
        label: '示波器抓取配置期间 QSPI Flash 供电脚 U4.VCC 纹波',
        refGround: 'GND',
        mode: '上电波形',
        predictPrompt: 'MT25QL256 (L 系列) 工作在 3.3 V Bank 14 时，供电脚正常表现为？',
        predictChoices: ['稳定 3.30 V，高速读突发瞬间跌落 < 50 mV', '需为 1.80 V', '跌落到 1.5 V 属正常现象'],
        expectedNormalChoice: 0,
        normalBaseline: '3.30 V ± 30 mV',
        simulatedReading: '3.30 V，读取期间纹波 28 mVpp（供电与去耦均健康）',
        diagnosticValue: 'medium',
        readingInterpretation: '排除了 Flash 供电域不匹配（误混 U 系列 1.8 V）或去耦缺失引起的掉压位错。',
      },
      {
        id: 'r-cfg-pu',
        label: '断电核对 PROGRAM_B / INIT_B (4.7 kΩ) 与 DONE (330 Ω) 上拉电阻',
        refGround: '无源两端',
        mode: '断电无源',
        predictPrompt: '按 AMD UG470 规范，本板控制三线上拉电阻设计值为？',
        predictChoices: ['PROGRAM_B / INIT_B 各 4.7 kΩ，DONE 为 330 Ω 强上拉', '三根线全部悬空不接', '三根线全部 0 Ω 接地'],
        expectedNormalChoice: 0,
        normalBaseline: '4.7 kΩ / 4.7 kΩ / 330 Ω',
        simulatedReading: '4.71 kΩ、4.69 kΩ、331 Ω（全部正确）',
        diagnosticValue: 'low',
        readingInterpretation: '排除配置控制脚缺上拉造成的静态拉不起问题。',
      },
    ],
    rootCauseOptions: [
      { label: 'MODE[2:0] 上下拉画反导致 FPGA 进入 JTAG-Only 模式不读取 Flash', wrongFeedback: '矛盾：STATUS 寄存器已明确读出 MODE=001 主 SPI 模式，且实测已有 CCLK 突发与 CRC_ERROR！' },
      { label: 'DONE 330 Ω 上拉电阻漏贴导致配置完成后无法变高', wrongFeedback: '矛盾：STATUS 寄存器已报 CRC_ERROR=1 且 INIT_B 中途被拉低，配置根本未通过校验，并非 DONE 拉不起。' },
      { label: 'CCLK 源端匹配电阻 R_CCLK 错贴为 0 Ω，传输线反射引发时钟非单调回勾双沿误采样致 CRC_ERROR', wrongFeedback: '' },
      { label: 'QSPI Flash 误贴成 1.8 V 型号或去耦缺失导致供电跌落', wrongFeedback: '矛盾：JTAG 可正常读写校验 Flash，且读取突发期 U4.VCC 稳定 3.30 V、纹波仅 28 mVpp。' },
    ],
    correctRootCause: 2,
    rootCauseExplanation:
      '高速 FPGA 配置时钟驱动边沿极陡（< 1 ns），失去 33 Ω 源端串联匹配后，50 Ω 传输线发生剧烈反射并在 Flash 接收端形成跨越逻辑门槛的非单调回勾，触发双时钟采样移位并引发 CRC_ERROR。',
    evidenceItems: [
      {
        id: 'e1',
        text: 'CONFIG STATUS 报 MODE=001、INIT_B 中途拉低、CRC_ERROR=1、DONE=0（排除了模式错误与空白镜像）',
        required: true,
        requiredProbes: ['cfg-status'],
        unmeasuredLabel: 'JTAG 读取 FPGA CONFIG STATUS 寄存器及 MODE[2:0] 记录（需先读取该项才展示结果）',
        note: '明确问题出在传输过程中的位流采样错位。',
      },
      {
        id: 'e2',
        text: 'Flash 端 U4.CLK 实测出现 4.4 V 过冲及 1.5 V 逻辑门槛附近的非单调回勾台阶',
        required: true,
        requiredProbes: ['cclk-flash-end'],
        unmeasuredLabel: 'Flash 接收端 (U4.CLK) 上电配置时钟边沿波形核查（需先测该点才展示读数）',
        note: '高速信号完整性铁证。',
      },
      {
        id: 'e3',
        text: '断电复测 U3.CCLK 源端串阻实为 0.04 Ω 错料（设计要求 33 Ω）',
        required: true,
        requiredProbes: ['rcclk-res'],
        unmeasuredLabel: '断电核查 FPGA CCLK 输出串联匹配电阻阻值（需先测该点才展示读数）',
        note: '无源复测钉死 SMT 贴片错料根因。',
      },
      {
        id: 'e4',
        text: '只需把 Flash 芯片换成更低速的旧批次即可忽略时钟回勾',
        required: false,
        forbidden: true,
        note: '错误！时钟过冲与非单调回勾由发送端边沿速度与未匹配走线决定，换 Flash 无法消除反射！',
      },
    ],
    repairOptions: [
      { label: '在 Vivado 比特流设置里关闭 CRC 校验强行让 DONE 拉高', wrongFeedback: '极度危险！关闭 CRC 只会让错位损坏的逻辑强行加载进 FPGA，可能引起 IO 冲突或误动作烧板！' },
      { label: '在 Flash 端对地并联一颗 1 nF 大电容把过冲全部滤平', wrongFeedback: '错误！1 nF 并联电容会把 50 MHz 配置时钟边沿彻底拉缓失真并超 FPGA 引脚驱动负荷。' },
      { label: '把 DONE 脚直接飞线短接到 3.3 V 电源点亮完成指示灯', wrongFeedback: '荒谬且危险！短接 DONE 只是强行点灯，FPGA 内部根本没有运行用户逻辑且会与开漏引脚短路冲突。' },
      { label: '断电将错贴的 0 Ω 更换回 33 Ω 源端匹配电阻，复测 U4.CLK 边沿单调无回勾并完成连续 10 次冷启动自加载验证', wrongFeedback: '' },
    ],
    correctRepair: 3,
    repairExplanation: '恢复 33 Ω 源端串联阻尼电阻（并同步核查该批 SMT 料盘防呆），实测 CCLK 波形单调后做多次冷启验证。',
    postRepairChecks: [
      '断电核实 R_CCLK 实测 33 Ω，并核查同批次其他板卡 BOM/贴片料站是否混料。',
      '示波器 10X 短地弹簧在 U4.CLK 核对配置时钟：无回勾台阶、过冲 < 10%。',
      '连续冷启动断电再上电 10 次：每次均顺利自加载，INIT_B 保持高、CRC_ERROR=0、DONE 干脆拉高。',
    ],
    relatedBlockId: 'l3-b3',
    forbiddenLeakTerms: ['R_CCLK', '误贴 0Ω', '错贴为 0'],
  },
  {
    id: 'l3-f2',
    projectId: 'proj-l3',
    code: 'L3-B',
    title: '常电监控域联锁总轨 TB_PG 死锁 0.08 V，业务 +24 V 域禁止放行',
    difficulty: '进阶定界',
    safetyWarning: '离线模拟案例｜高压/联锁安全红线：本案例严格仅依据“经批准的常电监控离线记录 + 彻底断电放电后的无源支路核查”定位。严禁短接或旁路 TB_PG 联锁强行开启 +24 V/31 V 业务电源！',
    symptom:
      '新回焊的一块 ATE 工业控制板在经批准的常电 UPS+12V 监控域自检中，所有 9 路温控/门锁/电源传感器前置条件均已报安全正常，但 9 路线或联锁总轨 TB_PG 始终死锁在 0.08 V，硬件安全联锁拒绝放行业务 +24 V 主电源域。',
    testCondition: '模拟工位：严格分离的常电监控日志记录 + 彻底断电、放电、危险功率域物理断开后的离线无源检验（严禁带电绕过联锁）。',
    minProbesToDiagnose: 2,
    probes: [
      {
        id: 'tbpg-pullup',
        label: '离线断电测 TB_PG 上拉电阻 R_TBPU 阻值与常电监控端 3.3 V 日志',
        refGround: '断电无源 / 离线日志',
        mode: '离线日志',
        predictPrompt: '监控域正常时，上拉电阻 R_TBPU 上端电压及电阻本身应为？',
        predictChoices: ['上端 3.30 V 稳定，R_TBPU 阻值完好未开路（如 4.7 kΩ）', '上端必须为 24 V', 'R_TBPU 应为开路 OL'],
        expectedNormalChoice: 0,
        normalBaseline: '监控 3.3 V = 3.30 V，R_TBPU = 4.70 kΩ',
        simulatedReading: '监控日志显示监控 3.3 V = 3.30 V，断电复测 R_TBPU = 4.70 kΩ（上拉完好，说明确实有支路在把总轨强拉向地！）',
        diagnosticValue: 'high',
        readingInterpretation: '排除上拉电阻漏装/开路，确认总轨 0.08 V 是被 9 路并联输出中的某一路（或总轨对地短路）主动拉低。',
      },
      {
        id: 'branch-input-log',
        label: '查阅经批准的 9 路光耦输入侧 LED 电流记录（含常闭支路 Ch1~Ch5、常开支路 Ch6~Ch9）',
        refGround: '离线监控记录',
        mode: '离线日志',
        predictPrompt: '所有前置安全条件均成立时，常闭支路 (1-Form-B) 与常开支路 (1-Form-A) 的输入 LED 应分别处于？',
        predictChoices: ['常闭支路 LED 通电 (约 8~9 mA 使输出断开)；常开支路 LED 断电 (0 mA 使输出断开)', '9 路 LED 全部断电 0 mA', '9 路 LED 全部通电 10 mA'],
        expectedNormalChoice: 0,
        normalBaseline: 'Ch1~Ch5 (常闭) I_F ≈ 8.8 mA；Ch6~Ch9 (常开) I_F = 0 mA',
        simulatedReading: '离线日志显示 Ch1~Ch5 输入均正常通电 8.9 mA，Ch6~Ch9 均为 0.0 mA——9 路输入驱动条件全部达标！',
        diagnosticValue: 'high',
        readingInterpretation: '关键排除！证明第 1~5 路常闭支路的限流电阻 R_LED_NC 均未开路、输入电流充足，故障出在某一路光耦输出侧（选型错料或输出击穿）！',
      },
      {
        id: 'iso-res-check',
        label: '彻底断电放电、危险输出隔离后，按批准无源流程逐路排查 0 Ω 支路状态并恢复连接',
        refGround: '断电无源检验',
        mode: '断电无源',
        predictPrompt: '将 9 路隔离点断开后（待核查完毕必须全部复原），若单路输出击穿短路或极性反了会看到什么区别？',
        predictChoices: ['断电无输入时：正常常闭输出闭合、常开输出开路；可配合丝印核对型号与通断真值表', '9 路无论通断输入都必须全开路', '直接永久拆除异常路 0 Ω 电阻即可开机'],
        expectedNormalChoice: 0,
        normalBaseline: '无 LED 电流时：Ch1~Ch5 (1-Form-B) 输出低阻闭合；Ch6~Ch9 (1-Form-A) 输出高阻开路',
        simulatedReading: 'Ch4 无输入时输出端呈 OL。器件丝印对应 1-Form-A。',
        diagnosticValue: 'high',
        readingInterpretation: '彻底真相大白！Ch4 属于常闭（1-Form-B）支路，安全时输入 LED 正常通入 8.9 mA；因 SMT 混料误贴了常开（1-Form-A）光继电器，通电时输出反而闭合，把整条 TB_PG 总轨永久拉死在 0.08 V！',
      },
      {
        id: 'led-cf3',
        label: '查看面板状态灯 CF3_LED 与 FPGA DONE 状态日志',
        refGround: '离线日志',
        mode: '离线日志',
        predictPrompt: '当业务 +24 V 主电源被 TB_PG 联锁封锁未放行时，FPGA 与业务域灯预期状态？',
        predictChoices: ['业务域未上电，全部业务灯熄灭属联锁正常结果', 'FPGA 依然应该完成配置点亮 DONE', '灯灭证明 FPGA 芯片已烧毁'],
        expectedNormalChoice: 0,
        normalBaseline: '业务 +24 V 禁止放行时，下游 FPGA 均处于未上电安全态',
        simulatedReading: '业务 +24 V = 0.00 V，下游全部熄灭（属上游联锁阻断的预期保护态）',
        diagnosticValue: 'low',
        readingInterpretation: '下游未上电不能作为故障证据，必须专注排查常电监控域的 TB_PG 联锁链。',
      },
      {
        id: 'hv-31v-test',
        label: '检查 U2 (LTM4656 31 V 升压模块) 反馈电阻 R_FB31',
        refGround: '无源两端',
        mode: '断电无源',
        predictPrompt: '31 V 升压轨的理想反馈下臂标称阻值为？',
        predictChoices: ['约 8.90 kΩ', '约 60.4 kΩ', '约 330 Ω'],
        expectedNormalChoice: 0,
        normalBaseline: '8.90 kΩ',
        simulatedReading: '8.91 kΩ（完好，但该模块位于业务 +24 V 域，并非常电 TB_PG 拉低元凶）',
        diagnosticValue: 'low',
        readingInterpretation: '业务域未获放行时去测业务升压模块属于偏离故障域。',
      },
    ],
    rootCauseOptions: [
      { label: 'TB_PG 总线上拉电阻 R_TBPU 漏装开路，导致总轨无法拉高', wrongFeedback: '矛盾：断电复测 R_TBPU = 4.70 kΩ 且上端 3.30 V 完好。' },
      { label: 'Ch4 支路限流电阻 R_LED_NC 开路，导致常闭光耦 LED 无电流无法断开', wrongFeedback: '矛盾：离线日志已证实 Ch1~Ch5 输入 LED 电流均达 8.9 mA，且无源复核发现 Ch4 无电流时输出竟呈开路（常开逻辑）！' },
      { label: '业务域 31 V 升压模块短路反向拖垮常电域 TB_PG', wrongFeedback: '矛盾：业务 +24 V 域处于封锁未上电状态，且 R_FB31 完好。' },
      { label: 'Ch4 常闭安全支路混料误贴为常开光继电器（1-Form-A），安全态通电反而闭合拉死 TB_PG', wrongFeedback: '' },
    ],
    correctRootCause: 3,
    rootCauseExplanation:
      '常闭（1-Form-B，TLP4176G）设计为“安全时 LED 通电→输出断开释放 TB_PG，断线/故障时闭合拉低保护”；Ch4 混料误贴为常开（1-Form-A，TLP3215）后，安全态通入 8.9 mA 反而使其输出导通，将 9 路线或总轨 TB_PG 拉低至 0.08 V。',
    evidenceItems: [
      {
        id: 'e1',
        text: '常电 3.3 V 正常、R_TBPU = 4.70 kΩ 完好，且 9 路输入驱动电流全部符合安全真值表',
        required: true,
        requiredProbes: ['tbpg-pullup', 'branch-input-log'],
        unmeasuredLabel: 'TB_PG 上拉电阻复测与 9 路光耦输入 LED 电流日志核查（需先测这两项才展示结果）',
        note: '排除了上拉缺失与输入驱动不足（如 R_LED_NC 开路）。',
      },
      {
        id: 'e2',
        text: '彻底断电离线无源核查发现 Ch4 无电流时输出呈开路 OL，丝印确认为错贴常开型（1-Form-A）',
        required: true,
        requiredProbes: ['iso-res-check'],
        unmeasuredLabel: '彻底断电离线逐路无源排查 0 Ω 支路通断与器件丝印（需先测该项才展示结果）',
        note: '精确锁定混料贴错逻辑极性。',
      },
      {
        id: 'e3',
        text: '绝不拆除 0 Ω 电阻带电强行放行 +24 V，严格遵守停电排查与全链路复原流程',
        required: true,
        note: '关键安全纪律证据！',
      },
      {
        id: 'e4',
        text: '直接用镊子短接 TB_PG 到 3.3 V 可快速验证 +24 V 域好坏',
        required: false,
        forbidden: true,
        note: '严重违背高压/联锁安全红线！强行短接联锁既可能烧毁拉低光耦，更会绕过安全保护放行危险电压！',
      },
    ],
    repairOptions: [
      { label: '永久拆除 Ch4 支路的 0 Ω 排查电阻并交付使用，其余 8 路够用即可', wrongFeedback: '绝对禁止！拆除 Ch4 0 Ω 等于永久旁路该路安全联锁保护，构成重大安全事故隐患！' },
      { label: '直接用飞线把 TB_PG 强制短接到 3.3 V 放行业务 +24 V', wrongFeedback: '严禁绕过联锁！强接 3.3 V 会与导通光耦直接短路并彻底丧失整板安全关断能力！' },
      { label: '彻底断电返修更换为正确常闭型 TLP4176G，复原全部 0 Ω 电阻并核查封装/BOM 防呆，按批准流程离线逐路验证 9 路正常释放与单路故障触发拉低', wrongFeedback: '' },
      { label: '把 Ch4 输入 LED 驱动极性用软件取反，保留错贴的常开器件继续出货', wrongFeedback: '严重安全缺陷！常开件改软件反逻辑会丧失“断线/传感器掉电即自动闭合停机”的失效安全（Fail-Safe）属性！' },
    ],
    correctRepair: 2,
    repairExplanation: '严格按 BOM 更换回 1-Form-B 常闭光继电器并复原全部 0 Ω 隔离电阻，同时完成正常放行与逐路模拟故障可靠拉低双向验证（严禁旁路或软件反逻辑凑合）。',
    postRepairChecks: [
      '彻底断电核对 Ch4 丝印为规定常闭型 TLP4176G、引脚焊盘无连锡，9 颗 0 Ω 排查电阻全部焊回导通。',
      '按批准常电流程验证：9 路全安全时 TB_PG 干脆拉高至 3.30 V；任一单路触发离线安全测试条件时 TB_PG 均可靠跌至 < 0.2 V。',
      '同步发起 8D/ECO 复查该批次 SMT 料站与丝印位号防呆，防止常开/常闭料盘再次混装。',
    ],
    relatedBlockId: 'l3-b2',
    forbiddenLeakTerms: ['TLP3215', '混料', '误贴为常开'],
  },
  {
    id: 'l3-f3',
    projectId: 'proj-l3',
    code: 'L3-C',
    title: '1.0 V 核心轨模块输出正常且 PGOOD=1，但 FPGA 满载 6 A 时偶发内部复位',
    difficulty: '进阶定界',
    safetyWarning: '离线模拟案例。测量多轨核心电源请务必遵循批准流程并使用短地弹簧差分对比；严禁带电拆改 LTM4657 反馈电阻或将不同电压轨短接。',
    symptom:
      '某改版后的 Level 3 板卡按批准流程上电后，轻载待机一切正常，Vivado 也能顺利加载逻辑；但一旦开启 ATE 满速算法使 1V0_CORE 电流拉升至 6.0 A，FPGA 反复出现随机内部配置复位与逻辑报错。初步在电源模块 U1 输出焊盘读取直流电压为 1.002 V、PGOOD 保持高电平，貌似电源并无异常。',
    testCondition: '模拟工位：受控批准上电，12V_BUS = 12.00 V 稳定，对比轻载（0.5 A）与满载（6.0 A）下多处节点压差（Artix-7 VCCINT 允许窗 0.95 V ~ 1.05 V）。',
    minProbesToDiagnose: 2,
    probes: [
      {
        id: 'u1-mod-out',
        label: '满载 6.0 A 时测电源模块 U1 输出电容焊盘电压与 PGOOD',
        refGround: 'U1 本地 PGND',
        mode: '上电直流',
        predictPrompt: '当远端差分取样正确接入 FPGA 背面时，6.0 A 满载下模块端输出电压应比 1.000 V 如何变化？',
        predictChoices: ['主动抬高至约 1.05~1.07 V 以补偿 PCB 功率路径 IR 压降', '严格死锁在 1.000 V 不动', '自动降到 0.90 V 省电'],
        expectedNormalChoice: 0,
        normalBaseline: '若路径电阻 11 mΩ、6 A 时模块端应自动抬升至 1.066 V，使 FPGA 背面稳在 1.000 V',
        simulatedReading: '轻载 0.5 A 读 1.002 V，满载 6.0 A 仍死锁在 1.002 V（完全没有抬升补偿！），PGOOD = 1',
        diagnosticValue: 'high',
        readingInterpretation: '反常识关键线索！模块输出端从 0.5 A 到 6.0 A 纹丝不动维持 1.002 V，恰恰暴露了闭环根本没有在“远端负载处”采样！',
      },
      {
        id: 'fpga-back-1v0',
        label: '满载 6.0 A 时直接测 FPGA 背面 1V0_CORE 去耦电容两端压差',
        refGround: 'FPGA 背面本地 GND 焊盘',
        mode: '上电直流',
        predictPrompt: 'Artix-7 VCCINT 1.0 V 核压在满载 6 A 时的合格电压窗应为？',
        predictChoices: ['0.950 V ~ 1.050 V（标称 1.000 V，跌破 0.95 V 即危及内核稳定）', '0.70 V ~ 1.30 V 均可', '只要模块端正常，芯片背面不用测'],
        expectedNormalChoice: 0,
        normalBaseline: '0.998–1.002 V（经 Remote Sense 精准稳住）',
        simulatedReading: '轻载 0.5 A 读 0.996 V；满载 6.0 A 暴跌至 0.936 V',
        diagnosticValue: 'high',
        readingInterpretation: '铁证锁定故障机理！模块端 1.002 V 到 FPGA 背面 0.936 V 损失了 66 mV（等效往返路径电阻 66 mV / 6 A = 11 mΩ），芯片欠压诱发内部复位！',
      },
      {
        id: 'vosns-trace',
        label: '断电复核 U1.VOSNS+ / VOSNS− 差分取样网络在网表/板上的实际落点',
        refGround: '断电无源 / 网表核查',
        mode: '断电无源',
        predictPrompt: '按 LTM4657 手册，VOSNS+ 与 VOSNS− 应连接至何处？',
        predictChoices: ['成对走差分线直达 FPGA 背面核心去耦电容两端（负载采样点）', '就近直接短接在 LTM4657 模块输出焊盘旁', '交叉接到 1.8 V 辅助轨上'],
        expectedNormalChoice: 0,
        normalBaseline: 'VOSNS+/− 独立连接至 FPGA 负载端采样焊盘，无短接回模块出口的跳线',
        simulatedReading: '网表与板面显示 VOSNS+ / VOSNS− 分别落在 U1 输出电容的正端和负端。',
        diagnosticValue: 'high',
        readingInterpretation: '100% 根因坐实！远端取样错落回模块本地输出焊盘，使模块只稳住了自己门口的 1.002 V，把全部 66 mV 铜箔+过孔压降全甩给了 FPGA！',
      },
      {
        id: 'rfb-core',
        label: '断电测 U1 反馈下臂 R_FB_CORE 阻值',
        refGround: '无源两端',
        mode: '断电无源',
        predictPrompt: 'LTM4657 设定 1.0 V 输出时，表 1 推荐 R_FB_CORE 阻值为？',
        predictChoices: ['60.4 kΩ（VOUT = 0.5 × (1 + 60.4k/60.4k) = 1.0 V）', '23.2 kΩ（1.8 V 设定）', '10.7 kΩ（3.3 V 设定）'],
        expectedNormalChoice: 0,
        normalBaseline: '60.4 kΩ',
        simulatedReading: '60.4 kΩ（准确无误）',
        diagnosticValue: 'medium',
        readingInterpretation: '排除设定电阻错值（轻载 1.002 V 也已印证基准设定准确）。',
      },
      {
        id: 'v18-aux',
        label: '满载时测 U_AUX (1V8_AUX) 与 U_IO (3V3_IO) 直流电压',
        refGround: 'GND',
        mode: '上电直流',
        predictPrompt: '正常情况下辅助轨与 IO 轨直流电压应为？',
        predictChoices: ['1.80 V 与 3.30 V（独立模块供电，不受核心轨满载影响）', '随核心轨同步跌到 0.93 V', '两轨并联均输出 2.5 V'],
        expectedNormalChoice: 0,
        normalBaseline: '1V8_AUX = 1.801 V，3V3_IO = 3.302 V',
        simulatedReading: '1V8_AUX = 1.801 V，3V3_IO = 3.302 V（均稳定正常）',
        diagnosticValue: 'low',
        readingInterpretation: '两路辅助电源在该测量时刻读数正常。若要排除 12V_BUS 瞬态跌落，还需在同一次加载时观测该母线。',
      },
    ],
    rootCauseOptions: [
      { label: '1V0_CORE 反馈电阻 R_FB_CORE 误贴为 68 kΩ，导致静态电压偏低', wrongFeedback: '矛盾：轻载测得 1.002 V 且断电复测 R_FB_CORE = 60.4 kΩ 精准无误。' },
      { label: 'LTM4657 远端差分取样 VOSNS± 接在模块本地，未补偿满载路径压降，FPGA 端可能欠压', wrongFeedback: '' },
      { label: 'U_PRE (12V_BUS) 限流塌陷导致整板三轨同时掉压', wrongFeedback: '矛盾：辅助轨与模块输出未出现同时掉压的迹象。要排除短时输入异常还应同步检查 12V_BUS。' },
      { label: 'FPGA 内部 BGA 芯片损坏，只需更换一颗新 XC7A35T 即可恢复', wrongFeedback: '矛盾：实测 FPGA 背面核压跌至 0.936 V，低于本题 1.0 V 型号的 0.95 V 下限，盲换 BGA 无法修复供电路径压降！' },
    ],
    correctRootCause: 1,
    rootCauseExplanation:
      '大电流低压核轨（1.0 V @ 6 A）对毫欧级铜箔与过孔压降极度敏感：11 mΩ 路径就会吃掉 66 mV，把 FPGA 背面拉到 0.936 V（跌破 0.95 V 红线）。因 VOSNS± 错接在模块本地焊盘，模块误以为电压完美维持 1.002 V 且 PGOOD=1。',
    evidenceItems: [
      {
        id: 'e1',
        text: '6.0 A 满载时 U1 输出端维持 1.002 V 不抬升，但 FPGA 背面核心电容处跌至 0.936 V（压差 66 mV，跌破 0.95 V 下限）',
        required: true,
        requiredProbes: ['u1-mod-out', 'fpga-back-1v0'],
        unmeasuredLabel: '满载 6.0 A 下模块端输出焊盘与 FPGA 背面核心电容两端压差对比（需先测这两点才展示读数）',
        note: '同步双端对比直接暴露大电流路径 IR 压降未被闭环补偿。',
      },
      {
        id: 'e2',
        text: '断电与网表复核确认 VOSNS+ / VOSNS− 错落回模块本地输出焊盘，R_FB_CORE 实测 60.4 kΩ，与设计值相符',
        required: true,
        requiredProbes: ['vosns-trace', 'rfb-core'],
        unmeasuredLabel: '断电复核 VOSNS± 取样落点与反馈电阻 R_FB_CORE 阻值（需先测这两点才展示读数）',
        note: '坐实改版采样网连接错误。',
      },
      {
        id: 'e3',
        text: '模块端 PGOOD = 1 就能证明 FPGA 芯片端核压必然在规格窗内',
        required: false,
        forbidden: true,
        note: '典型排故盲区！PGOOD 仅监控模块误差放大器所看到的采样点，若采样点放错位置，PGOOD 会持续报绿灯放行欠压！',
      },
      {
        id: 'e4',
        text: '1V8_AUX 与 3V3_IO 在本次满载读数正常，可降低共用上游持续掉压的嫌疑',
        required: false,
        requiredProbes: ['v18-aux'],
        unmeasuredLabel: '满载时辅助轨 1V8_AUX 与接口轨 3V3_IO 供电稳定性核查（需先测该点才展示读数）',
        note: '有效的辅助排除证据。',
      },
    ],
    repairOptions: [
      { label: '把 R_FB_CORE 改小强行将模块空载调到 1.07 V 来迁就满载压降，忽略轻载过压风险', wrongFeedback: '极其危险！轻载 0.5 A 时 FPGA 核压会飙至 1.065 V 直接越过 1.05 V 上限风险区，必须用正确远端差分采样动态补偿！' },
      { label: '修正 VOSNS± 远端差分采样直连 FPGA 背面电容并优化过孔降阻，复测轻满载核压', wrongFeedback: '' },
      { label: '把 1V0_CORE 与 1V8_AUX 两个模块输出直接并联以增大满载驱动电流并减小压降', wrongFeedback: '毁灭性错误！绝不可将不同目标电压的模块并联，会立刻冲突过压烧毁 1.0 V 内核！' },
      { label: '关闭 FPGA 内部欠压监控告警位强行继续跑满载，只要外部模块不报警即可放行', wrongFeedback: '屏蔽监控无法让 0.936 V 下的逻辑时序满足建立时间，仍会随机算错数据甚至死机！' },
    ],
    correctRepair: 1,
    repairExplanation: '修正 VOSNS± 远端差分取样回到 FPGA 背面目标去耦电容，同时优化核心铜皮与过孔降阻，并在轻载与满载两端复核芯片背面真实电压与动态纹波。',
    postRepairChecks: [
      '核对改版网表与 Gerber：VOSNS+ / VOSNS− 仅连接至 FPGA 背面核心去耦电容两端，远离 SW 开关节点且无本地短接。',
      '批准流程复测：0.5 A 轻载与 6.0 A 满载下 FPGA 背面核压均稳在 0.995–1.005 V，6 A 时按改版后实际路径电阻核算模块端应抬升的电压（若仍为 11 mΩ，则约抬升 66 mV）。',
      '满载运行 ATE 算法压测 30 分钟零复位、零配置报错，纹波满足 Artix-7 手册规范。',
    ],
    relatedBlockId: 'l3-b1',
    forbiddenLeakTerms: ['VOSNS', '错接回模块', 'TP_SNS'],
  },
];

export function faultCasesForProject(projectId: string): ProjectFaultCase[] {
  return PROJECT_FAULT_CASES.filter((c) => c.projectId === projectId);
}

const PERMUTATIONS_3: readonly (readonly [number, number, number])[] = [
  [0, 1, 2],
  [1, 0, 2],
  [1, 2, 0],
  [2, 0, 1],
  [2, 1, 0],
  [0, 2, 1],
];

/**
 * Deterministically permutes prediction choice display order per (caseId, probe.id)
 * while preserving each option's stable canonical `origIdx` for saved progress backups.
 */
export function shuffledPredictOptions(
  caseId: string,
  probe: FaultProbePoint
): { origIdx: number; label: string }[] {
  const n = probe.predictChoices.length;
  if (n !== 3) {
    return probe.predictChoices.map((label, origIdx) => ({ origIdx, label }));
  }
  const key = `${caseId}:${probe.id}`;
  let hash = 2166136261;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const perm = PERMUTATIONS_3[(hash >>> 0) % PERMUTATIONS_3.length];
  return perm.map((origIdx) => ({ origIdx, label: probe.predictChoices[origIdx] }));
}

export function isEvidenceProbesMeasured(
  ev: FaultEvidenceItem,
  revealedSet: ReadonlySet<string>
): boolean {
  return (ev.requiredProbes ?? []).every((pid) => revealedSet.has(pid));
}

export function evaluateFaultDiagnosis(
  fc: ProjectFaultCase,
  state: {
    revealedProbes: string[];
    selectedRootCause?: number;
    selectedEvidence?: string[];
    selectedRepair?: number;
  }
) {
  const revealedSet = new Set<string>(state.revealedProbes);
  const selectedEv = state.selectedEvidence ?? [];
  const rootOk = state.selectedRootCause === fc.correctRootCause;
  const repairOk = state.selectedRepair === fc.correctRepair;
  const missingReqEv = fc.evidenceItems
    .filter((e) => e.required && (!selectedEv.includes(e.id) || !isEvidenceProbesMeasured(e, revealedSet)))
    .map((e) => e.id);
  const unmeasuredSelectedEv = fc.evidenceItems
    .filter((e) => !e.forbidden && selectedEv.includes(e.id) && !isEvidenceProbesMeasured(e, revealedSet))
    .map((e) => e.id);
  const pickedBadEv = fc.evidenceItems
    .filter((e) => Boolean(e.forbidden) && selectedEv.includes(e.id))
    .map((e) => e.id);
  const hasEnoughProbes = fc.probes.filter(p => revealedSet.has(p.id)).length >= fc.minProbesToDiagnose;
  const knownEvidence = selectedEv.every(id => fc.evidenceItems.some(item => item.id === id));
  const evidenceOk =
    hasEnoughProbes && knownEvidence && missingReqEv.length === 0 && unmeasuredSelectedEv.length === 0 && pickedBadEv.length === 0;
  return {
    rootOk,
    repairOk,
    missingReqEv,
    unmeasuredSelectedEv,
    pickedBadEv,
    evidenceOk,
    passed: rootOk && evidenceOk && repairOk,
  };
}
