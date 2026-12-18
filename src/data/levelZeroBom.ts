/** One row per physical part, in the order used in the Capture walkthrough. */
export const LEVEL_ZERO_BOM = [
  { block: 1, ref: 'J1', value: '输入排针', pkg: '1×2 / 2.54 mm', wiring: '1 → VIN_5V_RAW，2 → GND' },
  { block: 1, ref: 'F1', value: 'PPTC 500 mA', pkg: '1206', wiring: 'VIN_5V_RAW → D1.A，核对保持电流与温度降额' },
  { block: 1, ref: 'D1', value: 'SS14', pkg: 'SMA', wiring: 'A 接 F1，K（色带端）接 5V_IN' },
  { block: 2, ref: 'U1', value: 'AMS1117-3.3', pkg: 'SOT-223', wiring: '1 → GND，2 与散热片 → 3V3，3 → 5V_IN' },
  { block: 2, ref: 'C1', value: '10 µF / 16 V', pkg: '0805', wiring: '5V_IN ↔ GND，靠近 U1.3' },
  { block: 2, ref: 'C2', value: '0.1 µF / 16 V', pkg: '0805', wiring: '5V_IN ↔ GND，靠近 U1.3' },
  { block: 2, ref: 'C3', value: '22 µF / 10 V 固体钽', pkg: '3528 B', wiring: '正极接 3V3，负极接 GND，靠近 U1.2' },
  { block: 2, ref: 'C4', value: '0.1 µF / 16 V', pkg: '0805', wiring: '3V3 ↔ GND，靠近 U1.2' },
  { block: 3, ref: 'SW1', value: '常开按键', pkg: '6×6 mm 直插', wiring: '3V3 ↔ KEY_SIG，确认按下才导通的两组引脚' },
  { block: 3, ref: 'R1', value: '100 Ω', pkg: '0805', wiring: 'KEY_SIG ↔ Q1.G' },
  { block: 3, ref: 'R2', value: '10 kΩ', pkg: '0805', wiring: 'KEY_SIG ↔ GND' },
  { block: 3, ref: 'C5', value: '0.1 µF / 16 V', pkg: '0805', wiring: 'KEY_SIG ↔ GND' },
  { block: 3, ref: 'Q1', value: 'AO3400', pkg: 'SOT-23', wiring: '1 (G) 接 R1，2 (S) 接 GND，3 (D) 接 LED2.K' },
  { block: 4, ref: 'R3', value: '1 kΩ', pkg: '0805', wiring: '3V3 ↔ LED1.A' },
  { block: 4, ref: 'LED1', value: '红色电源灯', pkg: '0805', wiring: 'A 接 R3，K 接 GND' },
  { block: 4, ref: 'R4', value: '1 kΩ', pkg: '0805', wiring: '5V_IN ↔ LED2.A' },
  { block: 4, ref: 'LED2', value: '绿色受控灯', pkg: '0805', wiring: 'A 接 R4，K 接 Q1.D' },
  { block: 4, ref: 'J2', value: '输出排针', pkg: '1×3 / 2.54 mm', wiring: '1 → 5V_IN，2 → 3V3，3 → GND' },
] as const;

export function levelZeroValues(block: (typeof LEVEL_ZERO_BOM)[number]['block']) {
  return LEVEL_ZERO_BOM.filter((p) => p.block === block).map((p) =>
    `${p.ref} · ${p.value} (${p.pkg})`
  );
}

export function levelZeroCsv() {
  const rows = [
    ['模块', '位号', '型号或规格', '参考封装', '数量', '连线核对'],
    ...LEVEL_ZERO_BOM.map((p) => [String(p.block), p.ref, p.value, p.pkg, '1', p.wiring]),
  ];
  return '\uFEFF' + rows.map(row => row.map(cell => '"' + cell.replace(/"/g, '""') + '"').join(',')).join('\r\n');
}

export interface LevelZeroStepGuide {
  id: string;
  menuPath: string;
  expectedScreen: string;
  deliverable: string;
  commonMistake: string;
}

export const LEVEL_ZERO_STEP_GUIDES: readonly LevelZeroStepGuide[] = [
  {
    id: 'l0-s1',
    menuPath: 'OrCAD Capture: File → New → Project → Place Part (P) → Tools → Annotate → Tools → Design Rules Check',
    expectedScreen: `画布内出现全部 ${LEVEL_ZERO_BOM.length} 个已编号位号（无 "?"），DRC 窗口显示 Errors = 0。`,
    deliverable: '已编号的 Level0.dsn 原理图页与零报错 DRC 截图。',
    commonMistake: 'AMS1117 散热片误接 GND，或四脚轻触开关 SW1 接到了内部常通的两脚。',
  },
  {
    id: 'l0-s2',
    menuPath: 'OrCAD Capture: 选中 .dsn → Ctrl+E 编辑属性 → Tools → Create Netlist → 勾选 Create/Update PCB Editor Board',
    expectedScreen: 'allegro/ 目录下生成 pstchip.dat、pstxprt.dat、pstxnet.dat，Session Log 无 ALG0036/ORCAP-1608。',
    deliverable: '核对后的 BOM 表与完整三件套网表文件。',
    commonMistake: 'PCB Footprint 含空格或中文，或把 C3 仍写成无极性 0805 焊盘而未核对 3528 B 固体钽。',
  },
  {
    id: 'l0-s3',
    menuPath: 'Allegro PCB Editor: Setup → Design Parameters → Shape/Line (Board Geometry/Design_Outline) → Place → Manually',
    expectedScreen: '50 mm × 35 mm 板框与四角 M3 定位孔就位，18 个器件按 J1 → U1 → SW1/Q1 → LED/J2 从左到右摆放整齐。',
    deliverable: '完成布局的 Level0_placed.brd 顶层视图截图。',
    commonMistake: '去耦电容 C1~C4 离 U1 引脚过远，或 J1/J2 排针放在板子中央挡住布线与测量。',
  },
  {
    id: 'l0-s4',
    menuPath: 'Allegro PCB Editor: Setup → Constraints → Constraint Manager → Route → Connect (F3)',
    expectedScreen: '5V_IN 与 3V3 主干线宽 ≥ 25 mil，KEY_SIG 控制线 10–12 mil，无明显锐角和跨焊盘碰线。',
    deliverable: '完成电源与信号走线的顶层视图（仅剩 GND 飞线待铺铜）。',
    commonMistake: '主电源先绕远路再回接 C1/C3，未先经过滤波电容焊盘；电源线误用 6 mil 细线。',
  },
  {
    id: 'l0-s5',
    menuPath: 'Allegro PCB Editor: Shape → Rectangular (Etch/Bottom, 赋网 GND) → 在 GND 焊盘旁双击打 12/24 mil 过孔',
    expectedScreen: 'L2 底层形成完整 GND 动态铜皮，所有 GND 飞线消失，U1 的 3V3 Tab 周边有局部散热铜皮。',
    deliverable: '更新平滑后的顶/底层铺铜图与孤岛清理记录。',
    commonMistake: '把顶层 U1 Tab 散热铜皮误赋网为 GND（导致 3V3 直接短路），或漏执行 Update to Smooth。',
  },
  {
    id: 'l0-s6',
    menuPath: 'Allegro PCB Editor: Display → Status → Manufacture → Artwork / NC → NC Drill',
    expectedScreen: 'Status 面板 Unplaced=0、Unrouted=0、DRC=0、Out of date shapes=0；CAM 叠加钻孔与焊盘同心。',
    deliverable: 'Gerber RS-274X + NC Drill 压缩包及文本 DRC 核对记录。',
    commonMistake: 'Artwork 与 NC Drill 单位/小数精度不一致（如 2:5 配 2:4）导致钻孔偏移，或丝印压在焊盘上。',
  },
];

export const LEVEL_ZERO_NETLIST_SAMPLE = {
  pstchip: `FILE_TYPE=LIBRARY_PARTS;
{ Level 0 reference netlist sample: 18 unique refdes, simplified for auditor study }
primitive 'HDR_1X2_2P54';
  pin '1': PIN_NUMBER='(1)'; '2': PIN_NUMBER='(2)'; end_pin;
  body PART_NAME='HDR_1X2'; JEDEC_TYPE='HDR_1X2_2P54'; VALUE='HDR_1X2'; end_body;
end_primitive;
primitive 'HDR_1X3_2P54';
  pin '1': PIN_NUMBER='(1)'; '2': PIN_NUMBER='(2)'; '3': PIN_NUMBER='(3)'; end_pin;
  body PART_NAME='HDR_1X3'; JEDEC_TYPE='HDR_1X3_2P54'; VALUE='HDR_1X3'; end_body;
end_primitive;
primitive 'PPTC_1206_500MA';
  pin '1': PIN_NUMBER='(1)'; '2': PIN_NUMBER='(2)'; end_pin;
  body PART_NAME='PPTC'; JEDEC_TYPE='F1206'; VALUE='500mA'; end_body;
end_primitive;
primitive 'SS14_SMA';
  pin 'A': PIN_NUMBER='(1)'; 'K': PIN_NUMBER='(2)'; end_pin;
  body PART_NAME='SS14'; JEDEC_TYPE='SMA_DO214AC'; VALUE='SS14_40V'; end_body;
end_primitive;
primitive 'AMS1117_3V3_SOT223';
  pin 'GND': PIN_NUMBER='(1)'; 'VOUT': PIN_NUMBER='(2)'; 'VIN': PIN_NUMBER='(3)'; 'TAB': PIN_NUMBER='(4)'; end_pin;
  body PART_NAME='AMS1117-3.3'; JEDEC_TYPE='SOT223'; VALUE='AMS1117-3.3'; end_body;
end_primitive;
primitive 'CAP_0805_10UF_16V';
  pin '1': PIN_NUMBER='(1)'; '2': PIN_NUMBER='(2)'; end_pin;
  body PART_NAME='CAP'; JEDEC_TYPE='C0805'; VALUE='10uF_16V'; end_body;
end_primitive;
primitive 'CAP_0805_100NF_16V';
  pin '1': PIN_NUMBER='(1)'; '2': PIN_NUMBER='(2)'; end_pin;
  body PART_NAME='CAP'; JEDEC_TYPE='C0805'; VALUE='100nF_16V'; end_body;
end_primitive;
primitive 'CAP_3528B_22UF_10V';
  pin '1': PIN_NUMBER='(1)'; '2': PIN_NUMBER='(2)'; end_pin;
  body PART_NAME='CAP_TANT'; JEDEC_TYPE='CASE_B_3528'; VALUE='22uF_10V'; end_body;
end_primitive;
primitive 'SW_TACT_6X6';
  pin '1': PIN_NUMBER='(1)'; '2': PIN_NUMBER='(2)'; end_pin;
  body PART_NAME='SW_PUSH'; JEDEC_TYPE='SW_6X6_TH'; VALUE='TACT_NO'; end_body;
end_primitive;
primitive 'RES_0805_100R';
  pin '1': PIN_NUMBER='(1)'; '2': PIN_NUMBER='(2)'; end_pin;
  body PART_NAME='RES'; JEDEC_TYPE='R0805'; VALUE='100R'; end_body;
end_primitive;
primitive 'RES_0805_10K';
  pin '1': PIN_NUMBER='(1)'; '2': PIN_NUMBER='(2)'; end_pin;
  body PART_NAME='RES'; JEDEC_TYPE='R0805'; VALUE='10K'; end_body;
end_primitive;
primitive 'RES_0805_1K';
  pin '1': PIN_NUMBER='(1)'; '2': PIN_NUMBER='(2)'; end_pin;
  body PART_NAME='RES'; JEDEC_TYPE='R0805'; VALUE='1K'; end_body;
end_primitive;
primitive 'AO3400_SOT23';
  pin 'G': PIN_NUMBER='(1)'; 'S': PIN_NUMBER='(2)'; 'D': PIN_NUMBER='(3)'; end_pin;
  body PART_NAME='AO3400'; JEDEC_TYPE='SOT23_3'; VALUE='AO3400'; end_body;
end_primitive;
primitive 'LED_0805_RED';
  pin 'A': PIN_NUMBER='(1)'; 'K': PIN_NUMBER='(2)'; end_pin;
  body PART_NAME='LED'; JEDEC_TYPE='LED0805'; VALUE='LED_RED'; end_body;
end_primitive;
primitive 'LED_0805_GRN';
  pin 'A': PIN_NUMBER='(1)'; 'K': PIN_NUMBER='(2)'; end_pin;
  body PART_NAME='LED'; JEDEC_TYPE='LED0805'; VALUE='LED_GREEN'; end_body;
end_primitive;
END.`,
  pstxprt: `FILE_TYPE=EXPANDEDPARTLIST;
PART_NAME J1 'HDR_1X2_2P54':;
PART_NAME F1 'PPTC_1206_500MA':;
PART_NAME D1 'SS14_SMA':;
PART_NAME U1 'AMS1117_3V3_SOT223':;
PART_NAME C1 'CAP_0805_10UF_16V':;
PART_NAME C2 'CAP_0805_100NF_16V':;
PART_NAME C3 'CAP_3528B_22UF_10V':;
PART_NAME C4 'CAP_0805_100NF_16V':;
PART_NAME SW1 'SW_TACT_6X6':;
PART_NAME R1 'RES_0805_100R':;
PART_NAME R2 'RES_0805_10K':;
PART_NAME C5 'CAP_0805_100NF_16V':;
PART_NAME Q1 'AO3400_SOT23':;
PART_NAME R3 'RES_0805_1K':;
PART_NAME LED1 'LED_0805_RED':;
PART_NAME R4 'RES_0805_1K':;
PART_NAME LED2 'LED_0805_GRN':;
PART_NAME J2 'HDR_1X3_2P54':;
END.`,
  pstxnet: `FILE_TYPE=EXPANDEDNETLIST;
NET_NAME 'GND' '@L0:GND':;
NODE_NAME J1 2 '@L0:J1': '2':;
NODE_NAME U1 1 '@L0:U1': 'GND':;
NODE_NAME C1 2 '@L0:C1': '2':;
NODE_NAME C2 2 '@L0:C2': '2':;
NODE_NAME C3 2 '@L0:C3': '2':;
NODE_NAME C4 2 '@L0:C4': '2':;
NODE_NAME R2 2 '@L0:R2': '2':;
NODE_NAME C5 2 '@L0:C5': '2':;
NODE_NAME Q1 2 '@L0:Q1': 'S':;
NODE_NAME LED1 2 '@L0:LED1': 'K':;
NODE_NAME J2 3 '@L0:J2': '3':;

NET_NAME 'VIN_5V_RAW' '@L0:RAW':;
NODE_NAME J1 1 '@L0:J1': '1':;
NODE_NAME F1 1 '@L0:F1': '1':;

NET_NAME 'FUSE_OUT' '@L0:FOUT':;
NODE_NAME F1 2 '@L0:F1': '2':;
NODE_NAME D1 1 '@L0:D1': 'A':;

NET_NAME '5V_IN' '@L0:5V':;
NODE_NAME D1 2 '@L0:D1': 'K':;
NODE_NAME U1 3 '@L0:U1': 'VIN':;
NODE_NAME C1 1 '@L0:C1': '1':;
NODE_NAME C2 1 '@L0:C2': '1':;
NODE_NAME R4 1 '@L0:R4': '1':;
NODE_NAME J2 1 '@L0:J2': '1':;

NET_NAME '3V3' '@L0:3V3':;
NODE_NAME U1 2 '@L0:U1': 'VOUT':;
NODE_NAME U1 4 '@L0:U1': 'TAB':;
NODE_NAME C3 1 '@L0:C3': '1':;
NODE_NAME C4 1 '@L0:C4': '1':;
NODE_NAME SW1 1 '@L0:SW1': '1':;
NODE_NAME R3 1 '@L0:R3': '1':;
NODE_NAME J2 2 '@L0:J2': '2':;

NET_NAME 'KEY_SIG' '@L0:KEY':;
NODE_NAME SW1 2 '@L0:SW1': '2':;
NODE_NAME R1 1 '@L0:R1': '1':;
NODE_NAME R2 1 '@L0:R2': '1':;
NODE_NAME C5 1 '@L0:C5': '1':;

NET_NAME 'Q1_GATE' '@L0:QG':;
NODE_NAME R1 2 '@L0:R1': '2':;
NODE_NAME Q1 1 '@L0:Q1': 'G':;

NET_NAME 'LED1_A' '@L0:L1A':;
NODE_NAME R3 2 '@L0:R3': '2':;
NODE_NAME LED1 1 '@L0:LED1': 'A':;

NET_NAME 'LED2_A' '@L0:L2A':;
NODE_NAME R4 2 '@L0:R4': '2':;
NODE_NAME LED2 1 '@L0:LED2': 'A':;

NET_NAME 'LED2_K' '@L0:L2K':;
NODE_NAME LED2 2 '@L0:LED2': 'K':;
NODE_NAME Q1 3 '@L0:Q1': 'D':;
END.`,
} as const;

export function levelZeroNetlistBundleText() {
  return [
    '# Level 0 参考 OrCAD 网表三件套（教学示例，18 个位号）',
    '# 按下方分隔线分别保存为 pstchip.dat / pstxprt.dat / pstxnet.dat，或直接点“在审图器中打开”。',
    '',
    '=== pstchip.dat ===',
    LEVEL_ZERO_NETLIST_SAMPLE.pstchip,
    '',
    '=== pstxprt.dat ===',
    LEVEL_ZERO_NETLIST_SAMPLE.pstxprt,
    '',
    '=== pstxnet.dat ===',
    LEVEL_ZERO_NETLIST_SAMPLE.pstxnet,
    '',
  ].join('\r\n');
}

export function levelZeroDrcSampleText() {
  return [
    '============================================================',
    'Level 0 DRC / Status 核对报告样本（参考模板，非真实 Allegro 导出）',
    'Board: Level0_5V_to_3V3_Warmup (50 mm x 35 mm, 2-Layer FR4)',
    `Unique RefDes: ${LEVEL_ZERO_BOM.length} (${LEVEL_ZERO_BOM.map((p) => p.ref).join(', ')})`,
    '============================================================',
    '',
    '[1] OrCAD Capture DRC (示例目标值)',
    '  - Reporting Unconnected Pins: 0 errors, 0 warnings',
    '  - Unannotated RefDes (?):     0',
    '  - Netlist Export:             pstchip.dat / pstxprt.dat / pstxnet.dat OK',
    '  - Netlist Auditor (本平台):   0 CRITICAL / 1 WARNING',
    '    * 预期提示: R07-DUT-LDO-BACKFEED (U1 -> 3V3 接 J2.2)',
    '      说明: J2 为裸露排针，严禁在 J1 断电时从 J2.2 倒灌外部 3.3 V 电源。',
    '',
    '[2] Allegro Display -> Status 四零目标',
    '  - Unplaced symbols:           0 / 18',
    '  - Unrouted nets:              0',
    '  - DRC errors (Total):         0',
    '  - Out of date shapes:         0  (执行 Update to Smooth 后复核)',
    '',
    '[3] 常见人工复核项（打样前逐条勾选）',
    '  [ ] U1 Pin 4 (Tab) 与 Pin 2 同接 3V3，未短接到 GND',
    '  [ ] D1 (SS14) 阴极色带朝向 5V_IN',
    '  [ ] C3 (22 uF/10 V, 3528 B 固体钽) 正极朝向 3V3',
    '  [ ] Artwork 与 NC Drill 单位/精度一致（推荐英制 2:5 或公制 3:4）',
    '  [ ] 丝印已标清 J1(5V/GND)、J2(5V/3V3/GND)、LED1/LED2 极性及版本号',
    '',
  ].join('\r\n');
}
