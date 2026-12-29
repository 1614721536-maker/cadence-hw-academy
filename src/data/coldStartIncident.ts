/**
 * Comprehensive 4-stage cold-start / power-part-change fault lab (v57).
 *
 * Implements two hidden root-cause variants sharing an identical first-screen
 * symptom & boot log, forcing hypothesis falsification via synchronized scope
 * waveforms, same-condition (-20°C / 12V / 600mA TX) retest verification, and
 * a Round-2 supplier-switch / compressed-schedule shock that gates PVT release.
 *
 * Persistence: compact 16-slot string array under studioKey('cold-case'),
 * staying well within storage.ts limits (<= 40 items, <= 400 chars/item).
 */

export type ColdVariantId = 'A' | 'B';

export interface ColdTraceChannel {
  label: string;
  color: string;
  points: [number, number][]; // [time_us, volts]
}

export interface ColdProbeData {
  id: 'vin' | 'vout' | 'reset' | 'log' | 'bom';
  label: string;
  summary: string;
  detail: string;
  trace?: {
    axis: string;
    limits: [number, number];
    ticks: number[];
    reference: { value: number; label: string };
    channels: ColdTraceChannel[];
  };
}

export interface ColdVariantSpec {
  id: ColdVariantId;
  blindLabel: string;
  hiddenTitle: string;
  numericPrompt: string;
  numericUnit: string;
  expectedValue: number;
  tolerance: number;
  correctCausalId: string;
  correctFixId: string;
  retestSummary: string;
  retestReadings: string;
  remainingRisk: string;
  probes: ColdProbeData[];
}

export const COLD_SCENARIO_BRIEF = {
  code: 'COLD-2026',
  title: '综合排障 · 电源换料后低温启动发数偶发重启（含隐藏双变体 + 二轮换供冲击）',
  symptom:
    '四层 STM32 工业控制板（Rev B1）对 12 V → 3.3 V 主供电链路更换了一颗电源器件。样机常温（25 °C）空载及通信全通；-20 °C 低温箱冷浸 2 小时后上电，空载可启动，但一旦触发串口/CAN 数据突发（负载电流由 120 mA 阶跃至 600 mA）即偶发重启。',
  assets:
    '可用实物与仪器：旧版正常板（Rev B0）1 块、新版异常板（Rev B1）2 块、新旧两版 BOM 对照表；四通道 200 MHz 数字示波器（配短地弹簧）、可控高低温箱、12.0 V 程控直流电源、串口启动日志终端、数字万用表。',
};

export const COLD_HYPOTHESES = [
  {
    id: 'h_cap_esr',
    text: '假设 H1：输出电容在 -20 °C 下 ESR 飙升、有效容值缩水，600 mA 突发阶跃瞬间把 3.3 V 拽破 MCU 欠压复位门限（2.90 V）。',
    plausible: true,
  },
  {
    id: 'h_vin_drop',
    text: '假设 H2：12 V 输入侧更换的电源路径器件（PMOS/限流件）在 -20 °C 压降激增，重载阶跃先把调压器输入 V_IN 拉破 UVLO（8.0 V），继而导致 3.3 V 失电复位。',
    plausible: true,
  },
  {
    id: 'h_fw_wdg',
    text: '假设 H3：固件在低温发送中断中触发软件看门狗（IWDG）或晶振起振异常导致软复位，与电源跌落无关。',
    plausible: true,
  },
  {
    id: 'h_silkscreen',
    text: '假设 H4：板卡表面丝印油墨在低温收缩引发重启。',
    plausible: false,
  },
] as const;

export const COLD_FALSIFY_CRITERIA = [
  {
    id: 'f_sync_order',
    text: '在同一触发时刻同步抓 V_IN、3.3 V 负载端与 RESET_N：若阶跃瞬间 V_IN 稳在 11.9 V 而 3.3 V 先现垂降台阶并早于 RESET_N 跌破 2.90 V，则排除输入路径跌落与看门狗；若 V_IN 先跌破 8.0 V UVLO 再引起 3.3 V 下滑，则排除纯输出电容 ESR 主因。',
    correct: true,
  },
  {
    id: 'f_dmm_dc',
    text: '用数字万用表直流电压档在空载状态下分别测 12 V 和 3.3 V 均值，只要读数正常即可排除电源问题。',
    correct: false,
    feedback: '万用表积分时间长达百毫秒级，无法捕捉微秒级负载阶跃塌陷，且空载无突发电流，不能排除电源瞬态跌落。',
  },
  {
    id: 'f_blind_swap',
    text: '直接把异常板上所有电源器件全部换回旧版 BOM，只要不重启就算定位成功。',
    correct: false,
    feedback: '整批盲换无法区分具体哪一颗失效，更无法提供定量边界来评估后续改版或二供替代风险。',
  },
] as const;

export const COLD_FIRST_PROBES = [
  {
    id: 'p_sync_rails',
    text: '首选：同步观测 V_IN + V_OUT(3.3 V) + RESET_N（示波器多通道同触发，一眼划分前级输入 vs 后级输出 vs 软复位边界）',
    correct: true,
  },
  {
    id: 'p_log_only',
    text: '仅先查看串口启动日志，靠文字打印直接锁定硬件根因。',
    correct: false,
    feedback: '无论输入掉电还是输出 ESR 跌落，MCU 都会记录相同的 BOR 欠压标志，单靠日志无法区分两种硬件根因。',
  },
  {
    id: 'p_dmm_cold',
    text: '仅在常温空载下用万用表测量各点对地电阻。',
    correct: false,
    feedback: '常温空载样机本身正常，无法复现 -20 °C 重载突发时的瞬态压降。',
  },
] as const;

export const COLD_SCOPE_SETUPS = [
  {
    id: 's_proper',
    text: '10:1 无源探头配短地弹簧就近接本地 PGND/AGND；DC 耦合 + 20 MHz 带宽限制；RESET_N（或 V_OUT < 3.0 V）下降沿单次触发，预触发 50%，采样率 ≥ 10 MSa/s（时基 50 µs/div）。',
    correct: true,
  },
  {
    id: 's_long_clip',
    text: '1:1 探头加 15 cm 长鳄鱼夹地线夹在机壳地，AC 耦合自动连续扫描，时基 500 ms/div。',
    correct: false,
    feedback: '长地夹会引入假开关振铃，AC 耦合丢失绝对 2.90 V/8.0 V 直流门限，500 ms/div 采样率过低会彻底漏掉 180 µs 窄跌落。',
  },
  {
    id: 's_high_bw_no_trig',
    text: 'DC 耦合但使用 Auto 自动触发、不设预触发，仅靠人眼暂停截图。',
    correct: false,
    feedback: '偶发重启事件极短，不用单次下降沿触发 + 预触发会丢失复位前 20~50 µs 决定因果顺序的关键前沿波形。',
  },
] as const;

export const COLD_CAUSAL_CHOICES = [
  {
    id: 'c_esr_root',
    text: '证据链：V_IN 在 600 mA 阶跃时稳于 11.88~12.00 V（排除输入路径 H2）→ V_OUT 瞬现 0.55 V 台阶并跌至 2.68 V（< 2.90 V BOR）→ RESET_N 滞后 25 µs 拉低且日志为 BOR=1/IWDG=0（排除软件看门狗 H3）→ 锁定输出电容低温 ESR 飙升。',
  },
  {
    id: 'c_vin_root',
    text: '证据链：V_IN 在 600 mA 阶跃瞬间率先深跌至 7.45 V（< 8.0 V UVLO，比 3.3 V 塌陷早 40 µs，排除纯输出电容 ESR H1）→ Buck 欠压停机致 V_OUT 滑落至 2.55 V → RESET_N 滞后 30 µs 拉低且 BOR=1/IWDG=0（排除 H3）→ 锁定输入路径器件低温压降超标。',
  },
  {
    id: 'c_fw_root',
    text: '证据链：日志在发送阶段中断，说明一定是 MCU 固件死机触发看门狗，电源波形跌落只是复位后的伴随现象。',
  },
] as const;

export const COLD_FIX_OPTIONS = [
  {
    id: 'fix_cap_esr',
    label: '方案 1 · 改阻容（更换为低温低 ESR 固态/聚合物电容 + 就近补 22 µF X7R）',
    cost: '+¥0.35 / 板，不改 PCB',
    risk: '低（需核对额定纹波、DC 偏压与低温/高温寿命）',
    retestScope: '同一块板在 12.0 V / -20 °C / 600 mA TX 下复测 V_OUT 谷底与 200 次突发，外加 +85 °C 纹波/环路稳定性核查。',
  },
  {
    id: 'fix_path_part',
    label: '方案 2 · 换回全温低阻输入路径器件（逻辑电平 PMOS + 低温低阻限流件）',
    cost: '+¥0.55 / 板，同封装 Pin-to-Pin 替换',
    risk: '中（需复核低温 Vgs 驱动裕量、浪涌电流与最高温导通热耗）',
    retestScope: '同一块板在 12.0 V / -20 °C / 600 mA TX 下复测 V_IN/V_OUT 谷底，外加上电浪涌与短路保护验证。',
  },
  {
    id: 'fix_layout_only',
    label: '方案 3 · 仅重画 PCB 加粗走线、不更换异常物料',
    cost: '改版打样 2 周 + ¥3,500 工程费',
    risk: '极高（铜皮减阻仅数毫欧，完全治不了 1.15 Ω 低温 ESR 或高阈值 PMOS 欠驱动）',
    retestScope: '改版周期长且无法消除核心失效机理，属于高成本误修。',
  },
] as const;

export const COLD_RETEST_CHOICES = [
  {
    id: 'r_same_cond',
    text: '严格在相同条件（12.0 V、-20 °C 冷浸 2 小时、600 mA 突发发送）下对比复测谷底波形与连续 200 次无复位，同时记录剩余风险（高温寿命/批次离散度/单样本不代表批量），且明确标注“实板低温箱验证待完成”。',
    correct: true,
  },
  {
    id: 'r_room_temp',
    text: '换料后在 25 °C 常温台架测 5 分钟通信正常即可直接结论通过并放行试产。',
    correct: false,
    feedback: '原异常板常温本就正常！脱离 -20 °C 冷浸与 600 mA 突发同条件对照，复测完全没有证伪效力。',
  },
  {
    id: 'r_lower_load',
    text: '在 -20 °C 下把发送电流调低到 150 mA 通过测试，作为放行依据。',
    correct: false,
    feedback: '降低负载改变了工况，掩盖了 600 mA 额定突发电流下的真实压降，不能算有效复测。',
  },
] as const;

export const COLD_SHOCK_VALIDITY = [
  {
    id: 'sv_invalidated',
    text: '原结论的“失效机理”仍成立，但原型号的低温实测波形、谷底余量与寿命证据全部失效——绝不能把原厂料号的 -20 °C 复测数据直接套用到二供新料号上。',
    correct: true,
  },
  {
    id: 'sv_still_valid',
    text: '只要二供标称容值/耐压和封装一致，原低温复测结论依然 100% 有效，无需补测。',
    correct: false,
    feedback: '不同厂商的电解液配方或 MOS 阈值温度系数差异巨大，同标称常温参数在 -20 °C 下 ESR 或 Rds(on) 可能相差数倍。',
  },
  {
    id: 'sv_ignore_mech',
    text: '换供应商后旧根因分析也作废，必须推翻此前关于 BOR 欠压的物理机理。',
    correct: false,
    feedback: '系统的物理约束（BOR 2.90 V / UVLO 8.0 V / 600 mA 阶跃需求）仍然成立，失效的是与旧料号强绑定的实测验证数据。',
  },
] as const;

export const COLD_SHOCK_GATE = [
  {
    id: 'sg_block_pvt',
    text: '必须阻止 PVT 试产放行：缺少二供料号全温（-20 °C 冷浸 + +85 °C）同条件实测、未核对二供规格书低温阻抗/阈值角点，且常温抽测 2 小时无法覆盖低温失效；需给出“维持旧合格料小批 / 二供补齐低温复测后再切 / 不达标自动回退”三项硬门禁。',
    correct: true,
  },
  {
    id: 'sg_approve_waiver',
    text: '为保交期先放行 PVT 试产 500 套，等发货给客户后再补做低温箱验证。',
    correct: false,
    feedback: '已知低温重启风险未闭环直接放行 PVT 会导致批量返工甚至现场停机事故，属于高危试产放行违例。',
  },
  {
    id: 'sg_room_burnin',
    text: '把常温老化时间从 2 小时延长到 24 小时即可替代 -20 °C 低温箱复测放行 PVT。',
    correct: false,
    feedback: '常温老化无法激发低温电解液阻抗激增或低温阈值抬升，时间再长也替代不了低温边界实测。',
  },
] as const;

export const COLD_VARIANTS: Record<ColdVariantId, ColdVariantSpec> = {
  A: {
    id: 'A',
    blindLabel: '盲测异常板 #A',
    hiddenTitle: '隐藏根因 A：输出电解电容低温 ESR 飙升（-20 °C ESR = 1.15 Ω）',
    numericPrompt: '读出 600 mA 发送突发瞬间 3.3 V 负载端（V_OUT）的最低谷底电压',
    numericUnit: 'V',
    expectedValue: 2.68,
    tolerance: 0.05,
    correctCausalId: 'c_esr_root',
    correctFixId: 'fix_cap_esr',
    retestSummary:
      '保持 12.0 V / -20 °C 冷浸 2 h / 600 mA TX 突发不变，换装低温低 ESR 聚合物电容（-20 °C ESR ≤ 0.12 Ω）+ 22 µF X7R 后复测：',
    retestReadings:
      'V_IN = 11.90 V（稳）；V_OUT 阶跃瞬间仅跌至 3.19 V（ΔV = 110 mV，距 2.90 V BOR 留足 290 mV 余量）；RESET_N 恒高 3.30 V；连续 200 次突发 0 复位。',
    remainingRisk:
      '剩余风险：① 仅验证了 2 块样板，未覆盖电容批次离散度；② 需补测 +85 °C 高温纹波电流温升与环路相位裕度（低 ESR 可能改变补偿零点）；③ 需在真实低温箱对实板完成最终签核。',
    probes: [
      {
        id: 'vin',
        label: '示波器 CH1 · V_IN（Buck 输入 12 V 节点）',
        summary: '600 mA 突发瞬间维持 11.88~12.00 V（跌落仅 120 mV，远高于 8.0 V UVLO）',
        detail:
          't = 0 µs 突发启动时，V_IN 仅由 12.00 V 轻微下陷至 11.88 V，15 µs 内回稳至 11.94 V，全程距 8.0 V UVLO 门限有近 3.9 V 余量。与 Rev B0 正常板基本一致。',
        trace: {
          axis: '时间 / µs（t = 0 为 600 mA 发送阶跃起点）',
          limits: [6, 13],
          ticks: [-50, 0, 50, 100, 150, 200],
          reference: { value: 8.0, label: 'UVLO 8.0 V' },
          channels: [
            {
              label: 'V_IN (异常板)',
              color: '#73d5ff',
              points: [[-50, 12.0], [0, 12.0], [10, 11.88], [30, 11.93], [100, 11.94], [200, 11.95]],
            },
          ],
        },
      },
      {
        id: 'vout',
        label: '示波器 CH2 · V_OUT（3.3 V 负载端焊盘）',
        summary: 't = 0 µs 立即出现 0.55 V 垂直台阶，谷底跌至 2.68 V（跌破 2.90 V BOR）',
        detail:
          '阶跃电流 ΔI = 0.48 A 在 t = 0 µs 瞬间形成 ΔV_ESR ≈ 0.55 V 急坠台阶（推算低温等效 ESR ≈ 1.15 Ω），随后在 45 µs 探底至 2.68 V，低于 2.90 V 欠压复位门限持续 180 µs。',
        trace: {
          axis: '时间 / µs（短地弹簧贴 3.3 V 电容焊盘）',
          limits: [2.2, 3.5],
          ticks: [-50, 0, 50, 100, 150, 200],
          reference: { value: 2.9, label: 'MCU BOR 2.90 V' },
          channels: [
            {
              label: 'V_OUT (异常板)',
              color: '#ffd073',
              points: [[-50, 3.3], [0, 3.3], [4, 2.75], [45, 2.68], [120, 2.81], [185, 2.94], [200, 3.08]],
            },
            {
              label: 'V_OUT (正常板 Rev B0)',
              color: '#34d399',
              points: [[-50, 3.3], [0, 3.3], [6, 3.21], [45, 3.18], [120, 3.25], [200, 3.29]],
            },
          ],
        },
      },
      {
        id: 'reset',
        label: '示波器 CH3 · RESET_N（MCU 复位脚）',
        summary: 't = +25 µs 才由 3.30 V 陡降至 0.08 V（明确晚于 V_OUT 跌破 2.90 V）',
        detail:
          '在 V_OUT 于 t = 4 µs 跌破 2.90 V 后，经过监控芯片/内部 BOR 21 µs 滤波延时，RESET_N 于 t = +25 µs 主动拉低至 0.08 V 并保持 12 ms 复位脉宽。时序严格证明“先电源塌陷、后硬件复位”。',
        trace: {
          axis: '时间 / µs（同触发时基对比）',
          limits: [0, 3.6],
          ticks: [-50, 0, 50, 100, 150, 200],
          reference: { value: 2.9, label: 'BOR 2.90 V' },
          channels: [
            {
              label: 'V_OUT',
              color: '#ffd073',
              points: [[-50, 3.3], [0, 3.3], [4, 2.75], [45, 2.68], [185, 2.94], [200, 3.08]],
            },
            {
              label: 'RESET_N',
              color: '#f87171',
              points: [[-50, 3.3], [24, 3.3], [26, 0.08], [200, 0.08]],
            },
          ],
        },
      },
      {
        id: 'log',
        label: '串口启动日志 · UART Debug',
        summary: 'CSR 复位标志 BOR_FLAG=1、IWDG_FLAG=0（欠压复位，非看门狗）',
        detail:
          '[00:00.012] BOOT_OK TEMP=-20C\n[00:01.400] TX_BURST_START I_LOAD=600mA\n[00:01.401] TX_FRAME_0xA5...\n--- POWER LOST ---\n[00:01.445] MCU_BOOT RCC_CSR: BORRSTF=1, IWDGRSTF=0, SFTRSTF=0',
      },
      {
        id: 'bom',
        label: '新旧 BOM 对比 · Rev B0 vs Rev B1',
        summary: 'C_OUT 由低温低阻型（-40 °C ESR ≤ 0.18 Ω）降本替换为普通液态电解（常温 0.15 Ω，未标 -20 °C ESR）',
        detail:
          'Rev B0（正常板）：C_OUT = 220 µF/16 V 固态/低温低阻电解（-20 °C ESR 实测 0.14 Ω）。\nRev B1（异常板）：采购降本改为普通 85 °C 液态铝电解（25 °C 标称 0.15 Ω，LCR 低温箱实测 -20 °C 时 ESR 飙升至 1.15 Ω、容值跌至 98 µF）。其余主芯片与固件完全一致。',
      },
    ],
  },
  B: {
    id: 'B',
    blindLabel: '盲测异常板 #B（同现象隐藏变体）',
    hiddenTitle: '隐藏根因 B：输入路径器件换料后低温压降拖垮 V_IN（跌破 8.0 V UVLO）',
    numericPrompt: '读出 600 mA 发送突发瞬间调压器输入节点（V_IN）跌落到的最低谷底电压',
    numericUnit: 'V',
    expectedValue: 7.45,
    tolerance: 0.1,
    correctCausalId: 'c_vin_root',
    correctFixId: 'fix_path_part',
    retestSummary:
      '保持 12.0 V / -20 °C 冷浸 2 h / 600 mA TX 突发不变，换回全温低阻逻辑电平 PMOS 与合格限流件后复测：',
    retestReadings:
      'V_IN 阶跃谷底维持 11.72 V（距 8.0 V UVLO 留足 3.72 V 余量）；V_OUT 谷底 3.22 V；RESET_N 恒高 3.30 V；连续 200 次突发 0 复位。',
    remainingRisk:
      '剩余风险：① 仍须核对更换器件在 +85 °C 高温与最小输入 10.8 V 下的导通温升与短路关断能力；② 需补充低温冷启浪涌电流波形；③ 需在真实低温箱对实板完成最终签核。',
    probes: [
      {
        id: 'vin',
        label: '示波器 CH1 · V_IN（Buck 输入 12 V 节点）',
        summary: 't = 0 µs 突发瞬间率先深跌至 7.45 V（跌破 8.0 V UVLO，比 3.3 V 塌陷早 40 µs！）',
        detail:
          '空载时输入路径已压降 0.2 V（V_IN = 11.80 V）；600 mA 突发瞬间输入脉冲电流经高阻路径件与低温高阻限流件产生 >4.3 V 压降，V_IN 于 t = +8 µs 跌破 8.0 V UVLO 并在 +30 µs 探底至 7.45 V，迫使后级 Buck 主动停机！',
        trace: {
          axis: '时间 / µs（t = 0 为 600 mA 发送阶跃起点）',
          limits: [6, 13],
          ticks: [-50, 0, 50, 100, 150, 200],
          reference: { value: 8.0, label: 'Buck UVLO 8.0 V' },
          channels: [
            {
              label: 'V_IN (异常板)',
              color: '#73d5ff',
              points: [[-50, 11.8], [0, 11.8], [10, 7.9], [30, 7.45], [95, 7.75], [160, 9.6], [200, 11.4]],
            },
            {
              label: 'V_IN (正常板 Rev B0)',
              color: '#34d399',
              points: [[-50, 11.95], [0, 11.95], [15, 11.82], [100, 11.86], [200, 11.92]],
            },
          ],
        },
      },
      {
        id: 'vout',
        label: '示波器 CH2 · V_OUT（3.3 V 负载端焊盘）',
        summary: 't = 0 µs 无尖锐 ESR 台阶，在 V_IN 跌破 UVLO 后 40 µs 单调滑落至 2.55 V',
        detail:
          '注意与输出电容 ESR 故障的波形本质差异：t = 0 µs 时 V_OUT 仅轻微下降 ~60 mV（说明输出电容 ESR 正常），直到 t = +48 µs（滞后 V_IN 跌破 UVLO 约 40 µs）才因 Buck 停机而单调斜坡滑落至 2.55 V。',
        trace: {
          axis: '时间 / µs（对比 V_IN 跌落时刻）',
          limits: [2.2, 3.5],
          ticks: [-50, 0, 50, 100, 150, 200],
          reference: { value: 2.9, label: 'MCU BOR 2.90 V' },
          channels: [
            {
              label: 'V_OUT (异常板)',
              color: '#ffd073',
              points: [[-50, 3.3], [0, 3.3], [15, 3.24], [48, 2.88], [105, 2.55], [180, 2.68], [200, 2.95]],
            },
          ],
        },
      },
      {
        id: 'reset',
        label: '示波器 CH3 · RESET_N（MCU 复位脚）',
        summary: 't = +78 µs 拉低至 0.06 V（严格遵循 V_IN 跌破 UVLO → V_OUT 滑落 → RESET_N 复位）',
        detail:
          '因果链清晰：t = +8 µs V_IN 破 8.0 V UVLO → Buck 停机 → t = +48 µs V_OUT 破 2.90 V BOR → t = +78 µs RESET_N 拉低。单看复位脚与日志无法与变体 A 区分，全靠 CH1 V_IN 同步测量证伪。',
        trace: {
          axis: '时间 / µs（三通道先后因果关系）',
          limits: [0, 3.6],
          ticks: [-50, 0, 50, 100, 150, 200],
          reference: { value: 2.9, label: 'BOR 2.90 V' },
          channels: [
            {
              label: 'V_OUT',
              color: '#ffd073',
              points: [[-50, 3.3], [0, 3.3], [15, 3.24], [48, 2.88], [105, 2.55], [200, 2.95]],
            },
            {
              label: 'RESET_N',
              color: '#f87171',
              points: [[-50, 3.3], [76, 3.3], [78, 0.06], [200, 0.06]],
            },
          ],
        },
      },
      {
        id: 'log',
        label: '串口启动日志 · UART Debug',
        summary: '同样报 BOR_FLAG=1、IWDG_FLAG=0（与变体 A 日志几乎一致，单看日志必误判）',
        detail:
          '[00:00.014] BOOT_OK TEMP=-20C\n[00:01.398] TX_BURST_START I_LOAD=600mA\n[00:01.399] TX_FRAME_0xA5...\n--- POWER LOST ---\n[00:01.448] MCU_BOOT RCC_CSR: BORRSTF=1, IWDGRSTF=0, SFTRSTF=0',
      },
      {
        id: 'bom',
        label: '新旧 BOM 对比 · Rev B0 vs Rev B1',
        summary: '输入防反接/限流通道 PMOS 与串联限流件改为高阈值替代料，-20 °C 栅压余量不足致导通阻抗飙升',
        detail:
          'Rev B0（正常板）：低阈值 PMOS（Vgs(th) max = -2.0 V, Rds(on) = 35 mΩ）+ 低阻保护件。\nRev B1（异常板）：替换为高阈值通用 PMOS（低温 Vgs(th) 进一步升高，欠驱动进入高阻区）+ 低温电阻偏高的替代保险件，3.3 V 输出电容本身未改动。',
      },
    ],
  },
};

export interface ColdCaseState {
  variantId: ColdVariantId;
  variant: ColdVariantSpec;
  hypotheses: string[];
  falsifyId: string;
  firstProbeId: string;
  stage1Passed: boolean;
  revealedProbes: string[];
  scopeSetupId: string;
  numericInput: string;
  causalId: string;
  stage2Passed: boolean;
  fixId: string;
  retestId: string;
  stage3Passed: boolean;
  shockValidityId: string;
  shockGateId: string;
  passedVariants: ColdVariantId[];
  currentVariantPassed: boolean;
  anySimulatedPassed: boolean;
  realBoardPending: true;
  completedStepCount: number;
  summary: string;
}

const SLOTS = 16;

function normalizeSlots(raw: string[] = []): string[] {
  const out = Array.from({ length: SLOTS }, (_, idx) => (typeof raw[idx] === 'string' ? raw[idx] : ''));
  if (out[0] !== 'A' && out[0] !== 'B') out[0] = 'A';
  return out;
}

export function parseColdCase(raw: string[] = []): ColdCaseState {
  const s = normalizeSlots(raw);
  const variantId: ColdVariantId = s[0] === 'B' ? 'B' : 'A';
  const variant = COLD_VARIANTS[variantId];
  const hypotheses = s[1] ? s[1].split(',').filter(Boolean) : [];
  const falsifyId = s[2];
  const firstProbeId = s[3];
  const stage1Passed = s[4] === 'passed';
  const revealedProbes = s[5] ? s[5].split(',').filter(Boolean) : [];
  const scopeSetupId = s[6];
  const numericInput = s[7];
  const causalId = s[8];
  const stage2Passed = stage1Passed && s[9] === 'passed';
  const fixId = s[10];
  const retestId = s[11];
  const stage3Passed = stage2Passed && s[12] === 'passed';
  const shockValidityId = s[13];
  const shockGateId = s[14];
  const passedVariants = (s[15] ? s[15].split(',') : []).filter(
    (v): v is ColdVariantId => v === 'A' || v === 'B'
  );
  const currentVariantPassed = passedVariants.includes(variantId);
  const anySimulatedPassed = passedVariants.length > 0;
  const completedStepCount =
    Number(stage1Passed) + Number(stage2Passed) + Number(stage3Passed) + Number(currentVariantPassed);

  const summary = anySimulatedPassed
    ? `模拟训练已通过（变体 ${passedVariants.join('/')}）· 实板低温箱验证待完成`
    : `进行中 ${completedStepCount}/4 步 · 实板低温箱验证待完成`;

  return {
    variantId,
    variant,
    hypotheses,
    falsifyId,
    firstProbeId,
    stage1Passed,
    revealedProbes,
    scopeSetupId,
    numericInput,
    causalId,
    stage2Passed,
    fixId,
    retestId,
    stage3Passed,
    shockValidityId,
    shockGateId,
    passedVariants,
    currentVariantPassed,
    anySimulatedPassed,
    realBoardPending: true,
    completedStepCount,
    summary,
  };
}

export function updateColdSlot(raw: string[], index: number, value: string): string[] {
  const next = normalizeSlots(raw);
  next[index] = value.slice(0, 120);
  return next;
}

export function switchColdVariant(raw: string[], target: ColdVariantId): string[] {
  const prev = normalizeSlots(raw);
  const next = Array.from({ length: SLOTS }, () => '');
  next[0] = target;
  // Preserve already-passed variant record across blind variant switches
  next[15] = prev[15];
  return next;
}

export function evaluateColdStage1(state: ColdCaseState): { ok: boolean; message: string } {
  const plausibleSelected = state.hypotheses.filter(
    (id) => COLD_HYPOTHESES.find((h) => h.id === id)?.plausible
  );
  const implausibleSelected = state.hypotheses.some(
    (id) => COLD_HYPOTHESES.find((h) => h.id === id)?.plausible === false
  );
  if (implausibleSelected) {
    return { ok: false, message: '请剔除非物理机理假设（丝印收缩），保留合理的电路与固件竞争假设。' };
  }
  if (plausibleSelected.length < 2) {
    return { ok: false, message: '请至少选择 2 条合理的竞争假设（如输入路径跌落 vs 输出电容 ESR vs 软件看门狗）。' };
  }
  const falsify = COLD_FALSIFY_CRITERIA.find((f) => f.id === state.falsifyId);
  if (!falsify || !falsify.correct) {
    return { ok: false, message: falsify && 'feedback' in falsify ? falsify.feedback : '请选择一条能真正证伪竞争假设的定量判据。' };
  }
  const firstProbe = COLD_FIRST_PROBES.find((p) => p.id === state.firstProbeId);
  if (!firstProbe || !firstProbe.correct) {
    return { ok: false, message: firstProbe && 'feedback' in firstProbe ? firstProbe.feedback : '请按判断价值选择信息量最高的首个测点。' };
  }
  return { ok: true, message: '第 1 步通过：已建立竞争假设、证伪判据与最高价值首测点，现开放实测取证台。' };
}

export function evaluateColdStage2(state: ColdCaseState): { ok: boolean; message: string } {
  const needed = ['vin', 'vout', 'reset'] as const;
  const missing = needed.filter((id) => !state.revealedProbes.includes(id));
  if (missing.length > 0) {
    return {
      ok: false,
      message: '请至少先依次测完 V_IN、V_OUT 与 RESET_N 三条关键波形，才能建立完整的事件先后关系与证伪依据。',
    };
  }
  const setup = COLD_SCOPE_SETUPS.find((s) => s.id === state.scopeSetupId);
  if (!setup || !setup.correct) {
    return {
      ok: false,
      message: setup && 'feedback' in setup ? setup.feedback : '请正确配置示波器探头地线、耦合方式、触发与采样设置。',
    };
  }
  const num = Number(state.numericInput.trim());
  if (!state.numericInput.trim() || !Number.isFinite(num)) {
    return { ok: false, message: '请填写波形中读出的纯数值（不含单位）。' };
  }
  if (Math.abs(num - state.variant.expectedValue) > state.variant.tolerance) {
    return {
      ok: false,
      message: `读数 ${num} V 与当前盲板波形谷底不符，请仔细核对「${state.variant.numericPrompt}」。`,
    };
  }
  if (state.causalId !== state.variant.correctCausalId) {
    return {
      ok: false,
      message:
        '因果先后关系或排除的竞争解释与本盲板实测波形矛盾：请对照 CH1(V_IN) 是否先跌破 8.0 V、CH2(V_OUT) 是否在 t=0 现垂直台阶再重新判定。',
    };
  }
  return {
    ok: true,
    message: `第 2 步通过：你已用同步波形排除了竞争解释，精准锁定当前盲板根因（${state.variant.hiddenTitle}）。`,
  };
}

export function evaluateColdStage3(state: ColdCaseState): { ok: boolean; message: string } {
  if (!state.fixId) {
    return { ok: false, message: '请先权衡成本、风险与复验范围，选定一项针对当前根因的整改措施。' };
  }
  if (state.fixId === 'fix_layout_only') {
    return { ok: false, message: '仅重画 PCB 无法解决低温 ESR 飙升或高阈值器件欠驱动，成本最高且不治本。' };
  }
  if (state.fixId !== state.variant.correctFixId) {
    return {
      ok: false,
      message:
        state.variantId === 'A'
          ? '本盲板 V_IN 全程稳于 11.9 V，更换输入路径器件无法消除 3.3 V 输出电容的 1.15 Ω 低温 ESR 台阶！'
          : '本盲板 3.3 V 输出电容 ESR 正常，是输入 V_IN 先跌破 8.0 V UVLO；只换输出电容无法阻止 Buck 欠压停机！',
    };
  }
  const retest = COLD_RETEST_CHOICES.find((r) => r.id === state.retestId);
  if (!retest || !retest.correct) {
    return {
      ok: false,
      message: retest && 'feedback' in retest ? retest.feedback : '请选择严格同条件下的复测对照与剩余风险声明。',
    };
  }
  return {
    ok: true,
    message: '第 3 步通过：已在相同输入/温度/负载条件下完成复测对照，现进入第二轮供应链/交期冲击考验。',
  };
}

export function evaluateColdStage4(state: ColdCaseState): { ok: boolean; message: string } {
  const validity = COLD_SHOCK_VALIDITY.find((v) => v.id === state.shockValidityId);
  if (!validity || !validity.correct) {
    return {
      ok: false,
      message: validity && 'feedback' in validity ? validity.feedback : '请明确判定二供换料后原结论与原实测证据的有效边界。',
    };
  }
  const gate = COLD_SHOCK_GATE.find((g) => g.id === state.shockGateId);
  if (!gate || !gate.correct) {
    return {
      ok: false,
      message: gate && 'feedback' in gate ? gate.feedback : '请明确哪些未验证风险必须阻止 PVT 试产放行。',
    };
  }
  return {
    ok: true,
    message:
      '第 4 步通过：本盲板模拟排障与 PVT 风险把关全部通过！注意：模拟训练通过仅计入「能排故」，真实板卡低温箱实测仍维持「待完成」。',
  };
}
