import { PART_GUIDES } from './partGuides';
import { partRound } from './partRound';

// Single substitutions only. A missing component is an open branch, never a
// zero-ohm link. Each model uses the engineering units shown on the drawing.
type Part = {
  ref: string; unit: string; nominal: number; alternatives: number[];
  role: string; x: number; y: number;
};
type Reading = { name: string; unit: string; value: number };
type Result = { readings: Reading[]; reason: string };
export type Experiment = {
  id: string; title: string; subtitle: string; keywords: string;
  scope: string; path: string; formula: string;
  parts: Part[];
  calculate: (values: (number | null)[], selected: number) => Result;
  check: { question: string; choices: string[]; correct: number; reason: string };
  meter: string; scopeCheck: string;
  reference?: { title: string; url: string };
};

const part = (ref: string, x: number, y: number, nominal: number, unit: string, alternatives: number[], role: string): Part =>
  ({ ref, x, y, nominal, unit, alternatives, role });
const metric = (name: string, value: number, unit: string): Reading => ({ name, unit, value });
export const benchNumber = (n: number) => String(Number(n.toFixed(3)));
const parallel = (a: number | null, b: number | null) =>
  a === null ? b! : b === null ? a : (a * b) / (a + b);

const gate: Experiment = {
  id: 'part-sys02', title: 'SYS-02 · 拔掉 USB，栅压会降到多少？',
  subtitle: '沿 Q1.G 找出两条泄放路径，分清对地电压和栅源电压。',
  keywords: 'Q1 R3 R10 R11 双源切换 VBUS VGS 栅极 PMOS 漏电 PA9',
  scope: '拔掉 USB 后看稳态。假设 D1 向 VBUS 反向漏电 100 µA，PA9 高阻，Q1.S 固定 3.6 V。忽略其他漏电与电容。上述电流和源极电压仅为题设。',
  path: 'D1 漏电流注入 VBUS（Q1.G），经 R3 或 R10、R11 串联支路回到 GND。PA9 读两只串联电阻的中点。',
  formula: 'R下拉 = R3 ∥ (R10 + R11)；V_G = 0.1 mA × R下拉；V_GS = V_G − 3.6 V。开路支路不参与并联。',
  parts: [
    part('R3', 91, 118, 10, 'kΩ', [1, 47, 100], '直接泄放栅电荷。10 kΩ 在插入 5 V 时取 0.5 mA；减小阻值可降低漏电造成的抬升，却增加插线耗电。'),
    part('R10', 267, 76, 10, 'kΩ', [1, 22, 47], '从栅极网络引出检测电流。原设计配 15 kΩ 下臂，插入 5 V 时 PA9 约 3 V；上臂过小可能使检测电压超限。'),
    part('R11', 267, 165, 15, 'kΩ', [1, 10, 47], '为 PA9 提供对地路径，同时参与栅极泄放。原值让检测比例为 0.6；拔线和插线要分别验算。'),
  ],
  calculate([r3, r10, r11]) {
    const series = r10 === null || r11 === null ? null : r10 + r11;
    const req = parallel(r3, series);
    const vg = 0.1 * req;
    const branch = series === null ? 0 : 1000 * vg / series;
    const pa9 = r11 === null ? vg : branch * r11 / 1000;
    const i3 = r3 === null ? 0 : 1000 * vg / r3;
    return {
      readings: [
        metric('Q1.G 对地', vg, 'V'), metric('Q1 的 V_GS', vg - 3.6, 'V'),
        metric('PA9 对地', pa9, 'V'), metric('等效下拉', req, 'kΩ'),
        metric('R3 电流', i3, 'µA'), metric('R10、R11 电流', branch, 'µA'),
      ],
      reason: (r3 === null ? 'R3 开路后，R10 和 R11 仍串联到地，栅极没有浮空。'
        : r10 === null ? 'R10 断开，R11 将 PA9 拉到地，漏电只能走 R3。'
        : r11 === null ? 'R11 断开，检测支路无电流，PA9 经 R10 跟随栅极。'
        : '两支路分流，阻值越小的支路分到的电流越大。')
        + '两路合计 100 µA，栅压 = 0.1 × ' + benchNumber(req) + ' ≈ ' + benchNumber(vg)
        + ' V。栅压越高，V_GS 越接近零。要判断是否掉电，还需检查带载时的 VSYS 和开关压降。',
    };
  },
  check: {
    question: '只知道 Q1.G 的对地电压，还需同步测哪里才能求实际 V_GS？',
    choices: ['只测 PA9，按分压比还原栅压', '测 Q1.S 所在的 VSYS，用栅压减源压', '直接用电池标称电压代替源压'],
    correct: 1, reason: 'Q1.S 在系统侧。负载变化时 VSYS 可与电池电压不同，算 V_GS 要用同一时刻的 V_G 和 V_S。',
  },
  meter: '断电并确认放电后检查三只电阻，注意并联路径对在路阻值的影响。稳态再分别核对 Q1.G、PA9 和 VSYS 对系统地的电压。',
  scopeCheck: '取同一系统地，双通道看 Q1.G 与 VSYS，数学相减得到 V_GS。触发在拔线沿，核对 3V3 是否同时下跌。',
  reference: { title: 'AOS · AO3401A 导通电阻测试条件，表格第 2 页', url: 'https://www.aosmd.com/res/datasheets/AO3401A.pdf#page=2' },
};

const rc: Experiment = {
  id: 'part-rc', title: 'RC 延时 · 使能脚会提前启动吗？',
  subtitle: '改变充电电阻或电容，对照 1 ms 时的电压和门限时刻。',
  keywords: 'EN 启动 RC 使能 上拉 R1 C1 瞬态 电容 时序',
  scope: '输入在 0 ms 从 0 跳到 3.3 V，C1 初始电压为零。设 EN 为高阻，启动门限 2.0 V。理想一阶模型忽略漏电、寄生电容与门限回差。',
  path: '3.3 V 经 R1 给 C1 充电，C1 下端接 GND。EN 读取 C1 上端，电压升高后充电电流减小。',
  formula: 'τ(ms) = R1(kΩ) × C1(nF) / 1000；V_EN(t) = 3.3 × [1 − exp(−t/τ)]。若缺 C，EN 跟随输入；若缺 R，电容保持初值。',
  parts: [
    part('C1', 238, 146, 100, 'nF', [10, 47, 220, 1000], '承担储能。100 nF 搭配 10 kΩ 形成 1 ms 时间常数。容量过小时，短脉冲也可能让 EN 越过门限。'),
    part('R1', 147, 63, 10, 'kΩ', [1, 4.7, 47], '限制最初的充电电流，原值让初始电流约 0.33 mA。过大时实板的输入漏电也会改变终值。'),
  ],
  calculate([c, r]) {
    const tau = r === null ? null : r * (c ?? 0) / 1000;
    const v = (ms: number) => tau === null ? 0 : tau === 0 ? 3.3 : -3.3 * Math.expm1(-ms / tau);
    const crossing = tau === null ? null : -tau * Math.log(1 - 2 / 3.3);
    return {
      readings: [
        metric('EN 在 1 ms', v(1), 'V'), metric('EN 在 0.2 ms', v(0.2), 'V'),
        metric('EN 在 5 ms', v(5), 'V'), metric('1 ms 的充电电流', r === null ? 0 : (3.3 - v(1)) * 1000 / r, 'µA'),
      ],
      reason: crossing === null ? 'R1 开路，没有充电路径。理想电容保持 0 V，无法越过门限。实板浮置节点会受漏电与探头影响。'
        : crossing === 0 ? 'C1 拆除，EN 在理想模型中立即跟随输入。此时 R1 没有持续压降，实板仍有寄生延迟。'
        : 'τ = ' + benchNumber(tau!) + ' ms。令 V_EN = 2.0 V，得到 t = −τ × ln(1 − 2/3.3) ≈ '
          + benchNumber(crossing) + ' ms。' + (crossing > 1 ? '1 ms 时尚未启动。' : '1 ms 时已过门限。'),
    };
  },
  check: {
    question: '示波器如何量出这个使能延迟？',
    choices: ['只取 EN 最终的直流均值', '读取 EN 上升时间的 10% 至 90% 区间', '从输入阶跃沿量到 EN 首次越过 2.0 V'],
    correct: 2, reason: '上升时间的定义可能和器件门限不同，延迟必须从指定起点量到题设门限。',
  },
  meter: '确认放电后核对 R1、C1 的实际数值。万用表可核对输入和 EN 终值，难以捕捉毫秒级延迟。',
  scopeCheck: '以输入上升沿触发，在 EN 上放 2.0 V 水平游标，量首次交点的时刻。若拆除 C1 后延迟依旧，检查探头和走线电容。',
};

const ate: Experiment = {
  id: 'part-ate', title: 'SYS-03 · 分流电阻与电流回读',
  subtitle: '换一只采样电阻，分清 DUT 真实电流与放大器的输出。',
  keywords: 'ATE SYS-03 高边 检流 放大器 INA180A3 R_SHUNT 假负载 DUT Kelvin',
  scope: '抽取程控供电口的检流支路。假设稳压源 3.3 V、纯电阻假负载、检测输入高阻，INA180A3 增益按 100 V/V。忽略失调、走线和温漂，仅对线性区估算。',
  path: '3.3 V → R_SHUNT → DUT 供电点 → R_DUT → GND。U3 在 R_SHUNT 两个焊盘内侧分别取样。',
  formula: 'I(mA) = 3300 / [R_DUT(Ω) + R_SHUNT(Ω)]；ΔV(mV) = I(mA) × R_SHUNT(Ω)。拆掉电阻时先判断两端电位。',
  parts: [
    part('R_SHUNT', 190, 57, 0.1, 'Ω', [0.05, 0.2, 0.5, 1], '100 mΩ 让 100 mA 产生 10 mV 压降，放大 100 倍得到约 1 V。增大阻值会压低负载电压，还可能导致放大器饱和。'),
    part('R_DUT', 294, 150, 33, 'Ω', [27, 68, 330], '假负载把电源电压换成可估算的电流，33 Ω 对应约 100 mA。减小阻值前要重算功耗并核对电源能力。'),
  ],
  calculate([shunt, load]) {
    const ma = shunt === null || load === null ? 0 : 3300 / (load + shunt);
    const mv = shunt === null ? 3300 : ma * shunt;
    const requested = mv / 10;
    return {
      readings: [
        metric('IN+ 与 IN− 之差', mv, 'mV'), metric('DUT 供电点', 3.3 - mv / 1000, 'V'),
        metric('负载电流', ma, 'mA'), metric('假负载功耗', ma * (3.3 - mv / 1000), 'mW'),
      ],
      reason: shunt === null ? '采样电阻开路，假负载把下游拉到 0 V，上游保持 3.3 V。差分读数很大，负载电流却为零。已超出正常线性测量范围，不能据此换算电流。'
        : load === null ? '负载开路后没有电流，采样两端都为 3.3 V。理想差分为零，真实零点还会受输入失调与输出摆幅限制。'
        : '负载与采样电阻串联，ΔV = ' + benchNumber(ma) + ' mA × ' + shunt + ' Ω。'
          + (requested >= 3.3 ? '按增益反推所需输出已超过 3.3 V 供电，回读会饱和，不能再按比例换算。'
            : '线性估算 U3 输出约 ' + benchNumber(requested) + ' V，还要按数据手册核对实际输出摆幅。'),
    };
  },
  check: {
    question: '为区分采样电阻开路和假负载开路，应先看什么？',
    choices: ['对比采样电阻两端各自的对地电压', '两种故障电流都为零，因此只读电源电流', '只查软件设置的目标电压'],
    correct: 0, reason: '负载开路时两端同为 3.3 V。采样电阻开路时，上游 3.3 V、下游经假负载回到地。',
  },
  meter: '先核对两端对地电压，再取差分毫伏读数。断电隔离后用四线法检查低阻分流器。核实假负载的功率和温升余量。',
  scopeCheck: '用合适量程的差分测量观察采样压降，同步检查 U3 输出是否削顶。不能把接地夹接在高边采样端。',
  reference: { title: 'TI · INAx180 数据手册，第 1 页增益选项', url: 'https://www.ti.com/lit/ds/symlink/ina180.pdf' },
};

const bias: Experiment = {
  id: 'part-rs485', title: 'SYS-06 · RS-485 空闲偏置',
  subtitle: '改变偏置或拆下近端终端，计算 A、B 两线的静态差压。',
  keywords: 'RS485 偏置 A B 终端 R_PU R_PD JP1 R_TERM 120 Ω',
  scope: '本图 A 上拉、B 下拉，隔离侧 3.3 V；驱动器全部高阻。两端各 120 Ω，忽略接收器负载和线阻。只算空闲直流，不涵盖波形反射。',
  path: '3.3 V 经 R_PU 到 A，再经近端和远端两个并联终端到 B，最后经 R_PD 回到 GND_ISO。',
  formula: 'R_T = R_TERM ∥ R_FAR；I = 3.3 / (R_PU + R_T + R_PD)；V_AB = I × R_T。开路时先重新找回路。',
  parts: [
    part('R_TERM', 145, 135, 120, 'Ω', [60, 100, 240], '近端终端在 JP1 接通时参与偏置分压。打开 JP1 等同于在此模型拆下 R_TERM。原值按 120 Ω 线缆举例。'),
    part('R_FAR', 296, 135, 120, 'Ω', [60, 100, 240], '远端终端与近端并联。增加静态差压并不能证明传输质量更好，终端仍要按电缆和拓扑配置。'),
    part('R_PU', 88, 48, 390, 'Ω', [220, 680, 1000], '无人驱动时从隔离电源向 A 注入偏置电流。390 Ω 与原下拉共同设定空闲电平及共模位置。'),
    part('R_PD', 88, 215, 390, 'Ω', [220, 680, 1000], '把 B 拉向隔离侧参考地。阻值过大会减小偏置电流，阻值过小则增加驱动器负担。'),
  ],
  calculate([near, far, up, down]) {
    const rt = parallel(near, far);
    const ma = up === null || down === null ? 0 : 3300 / (up + rt + down);
    const va = up === null ? 0 : 3.3 - up * ma / 1000;
    const vb = down === null ? 3.3 : down * ma / 1000;
    return {
      readings: [
        metric('A − B', ma * rt, 'mV'), metric('并联终端', rt, 'Ω'),
        metric('A 对隔离地', va, 'V'), metric('B 对隔离地', vb, 'V'),
        metric('偏置电流', ma, 'mA'),
      ],
      reason: ma === 0 ? '偏置回路断开，两线通过终端趋于等电位。' + (up === null ? '剩余下拉令 A、B 都接近 0 V。' : '剩余上拉令 A、B 都接近 3.3 V。')
        : '终端等效为 ' + benchNumber(rt) + ' Ω，偏置电流约 ' + benchNumber(ma) + ' mA。'
          + (near === null || far === null ? '少一个终端后，静态差压增大，但电缆末端可能出现反射。'
            : '本例把 200 mV 作为课堂比较线，' + (ma * rt > 200 ? '标称差压高于该线。' : '标称差压已不高于该线。') + '还需核对收发器门限、容差和噪声。'),
    };
  },
  check: {
    question: '减少终端后，空闲差压增大就能断定通信改善吗？',
    choices: ['可以，直流差压决定一切', '不能，还要对照实际码率下边沿反射和接收时刻', '可以，只要总线共模电压没有变'],
    correct: 1, reason: '静态分压无法表示电缆传播延迟、阻抗不连续与采样时刻的波形。',
  },
  meter: '确认所有驱动端高阻，分别测 A、B 对 GND_ISO 的电压并相减。断电放电后测终端前要排除偏置支路和其他节点的并联影响。',
  scopeCheck: '用满足共模范围的差分探头看 A−B，在接收端对照空闲和发帧边沿。不要跨接隔离地和原边地。',
  reference: { title: 'TI · RS-485 设计指南 §4、§6', url: 'https://www.ti.com/lit/an/slla272d/slla272d.pdf' },
};

const lamps: Experiment = {
  id: 'part-led', title: 'Level 0 · 两颗指示灯的限流',
  subtitle: '改变电阻或 LED 的正向压降，判断哪一路电流改变。',
  keywords: 'R3 R4 LED1 LED2 指示灯 限流 低边开关 Level 0',
  scope: '按热身板示例，3V3 = 3.3 V、5V_IN = 4.8 V。按键按住，Q1 已导通，忽略其压降。LED 用固定正向压降近似，不推算实际亮度。',
  path: '3V3 → R3 → LED1 → 地。5V_IN → R4 → LED2 → Q1 → 地。两条电源轨在本模型中保持不变。',
  formula: 'I_LED(mA) = (供电电压 − V_F) / R(kΩ)；P_R(mW) = I_LED² × R(kΩ)。支路断开时电流为零。',
  parts: [
    part('R3', 96, 80, 1, 'kΩ', [0.5, 2.2, 10, 47], '电源指示灯的限流电阻。按红灯示例压降 1.8 V 和目标 1.5 mA，所需阻值为 1 kΩ。'),
    part('LED1', 96, 160, 1.8, 'V', [2.1, 2.8, 3], '3V3 建立后指示供电。相同电阻下换高压降灯珠，留给限流电阻的电压更小。'),
    part('R4', 286, 80, 1, 'kΩ', [0.5, 1.5, 10, 47], '受控指示灯的限流电阻。4.8 V 电源扣除 2.1 V 后，1 kΩ 将灯电流设在约 2.7 mA。'),
    part('LED2', 286, 160, 2.1, 'V', [1.8, 2.8, 3], '绿灯通过 Q1 回到地。更换型号后先核对实际工作电流下的正向压降，灯色不能代替手册。'),
  ],
  calculate([r3, vf1, r4, vf2], selected) {
    const i1 = r3 === null || vf1 === null ? 0 : (3.3 - vf1) / r3;
    const i2 = r4 === null || vf2 === null ? 0 : (4.8 - vf2) / r4;
    const first = metric('LED1 电流', i1, 'mA');
    const second = metric('LED2 电流', i2, 'mA');
    return {
      readings: [
        ...(selected < 2 ? [first, second] : [second, first]),
        metric('R3 功耗', i1 * i1 * (r3 ?? 0), 'mW'), metric('R4 功耗', i2 * i2 * (r4 ?? 0), 'mW'),
      ],
      reason: (i1 === 0 || i2 === 0 ? '所选支路开路，灯灭。开路器件的电流为零，两端仍可能有压差。'
        : '固定电源下，电阻增大或灯的正向压降升高，电流都会变小。')
        + '另一路电流保持不变。真实 LED 的正向压降还随电流和温度变化，选型需查伏安曲线。',
    };
  },
  check: {
    question: '假设 R4 完好且已知阻值，怎样估算按下时 LED2 的电流？',
    choices: ['用 3.3 V 除以 R4', '用 LED2 的正向压降除以 R4', '用 5V_IN 与 LED2.A 的实测电位差除以 R4'],
    correct: 2, reason: 'R4 与 LED2 串联，R4 两端分别是 5V_IN 和 LED2.A。只有电阻自身的压降适用于这一步计算。',
  },
  meter: '核对 3V3 和 5V_IN，对照两只灯阳极电位。从已确认的串联电阻压降估算电流。不可把电流档并到电源两端。',
  scopeCheck: '以板上 GND 为参考，触发在按键沿，观察 Q1.G、LED2.K 与 LED1.A，区分开关未导通和 3V3 供电波动。',
};

const npn: Experiment = {
  id: 'part-npn', title: 'NPN 低边驱动 · 灯电流由谁决定？',
  subtitle: '用基极电流和负载上限判断 Q2 是否进入饱和区。',
  keywords: '三极管 NPN BJT Q2 R_B R_LED 放大区 饱和 基极 集电极 β LED',
  scope: 'GPIO 恒为 3.3 V，LED 电源 5 V，发射极接地。导通时按 V_BE = 0.7 V、LED 压降 2 V、最低 V_CE = 0.2 V 估算。Q2 标值为假设的直流增益 β，忽略漏电、温漂及动态过程。',
  path: 'GPIO → R_B → Q2 基极 → 发射极 → GND。另一回路从 5 V 经 R_LED、LED 到 Q2 集电极，再经发射极回地。',
  formula: '电阻用 kΩ，电流用 mA。I_B = (3.3 − 0.7) / R_B。I_LED = min(β × I_B, 2.8 / R_LED)。R_B 或 Q2 开路时无基极电流，负载回路断开时灯电流为零。',
  parts: [
    part('R_B', 100, 182, 10, 'kΩ', [4.7, 22, 47], '限制 GPIO 输出电流。10 kΩ 提供 0.26 mA 基极电流，按 β = 30 估算可支持 7.8 mA 集电极电流。'),
    part('Q2', 269, 182, 30, '倍', [15, 20, 60], 'NPN 把基极驱动转换为集电极电流。目标约 6 mA 时，按 0.26 mA 驱动，模型要求 β 至少约 23。'),
    part('R_LED', 269, 64, 0.47, 'kΩ', [0.22, 1, 2.2], '饱和时电阻分得 2.8 V。目标 6 mA 对应 0.467 kΩ，取 0.47 kΩ。继续减小阻值可能使 Q2 退出饱和。'),
  ],
  calculate([rb, beta, rl]) {
    const ib = rb === null || beta === null ? 0 : 2.6 / rb;
    const drive = (beta ?? 0) * ib;
    const limit = rl === null ? 0 : 2.8 / rl;
    const led = Math.min(drive, limit);
    const drop = led * (rl ?? 0);
    return {
      readings: [
        metric('LED 电流', led, 'mA'), metric('基极电流', ib, 'mA'),
        metric('β × I_B', drive, 'mA'), metric('R_LED 功耗', drop * led, 'mW'),
      ],
      reason: rb === null ? '基极路径断开，忽略漏电时 Q2 截止，灯灭。实板悬空基极可能拾取干扰。'
        : beta === null ? '拆除 Q2 后，两条回路同时断开。不能再用导通压降推算悬空焊盘的电位。'
        : rl === null ? '负载回路断开，灯灭。基极仍有 0.26 mA，不能仅凭基极有电流就判断灯正常。'
        : 'β × I_B = ' + benchNumber(drive) + ' mA，负载上限为 ' + benchNumber(limit) + ' mA。'
          + (drive >= limit ? '按饱和估算，增大 β 不再增加灯电流。' : '基极驱动限制灯电流，Q2 未饱和。')
          + '集电极对地约 ' + benchNumber(3 - drop) + ' V。',
    };
  },
  check: {
    question: '要区分基极驱动不足和负载支路开路，怎样复测？',
    choices: ['只量 5 V 电源', '核对 R_B、R_LED 压降并断电隔离检查负载通路', '只看 GPIO 是否为高'],
    correct: 1, reason: '两只电阻分别反映基极和负载电流。输出高电平不能保证两条回路都完整。',
  },
  meter: '对地核对 GPIO、基极和集电极。确认电阻完好后，分别用各自压降除以阻值，比较两条回路的电流。',
  scopeCheck: '以 GPIO 上升沿触发，观察集电极下降和 R_LED 压降建立的时刻。用两通道对板地测量后相减求电阻压降。',
};

const feedback: Experiment = {
  id: 'part-feedback', title: '稳压反馈 · 为什么输出顶到上限？',
  subtitle: '从反馈分压比推算输出，再检查稳压器能否达到目标。',
  keywords: '反馈 稳压器 分压 FB VOUT R_TOP R_BOT 上臂 下臂 闭环',
  scope: '假设 5 V 输入，控制器提高或降低输出使高阻 FB 达到 0.8 V，输出最高 4.5 V。仅算稳态，忽略保护、漏电和负载变化。断反馈仅在模型内推演。',
  path: 'VOUT 经 R_TOP 到 FB，再经 R_BOT 回地。控制器读取 FB，低于参考电压时提高 VOUT，直到反馈平衡或到达上限。',
  formula: 'VOUT = min[0.8 × (1 + R_TOP / R_BOT), 4.5]。I = VOUT / (R_TOP + R_BOT)，V_FB = I × R_BOT。开路时按剩余连接判断。',
  parts: [
    part('R_TOP', 268, 85, 20, 'kΩ', [10, 33, 68], '把输出送到 FB。目标 2.4 V 时上臂分担 1.6 V，按 80 µA 分压电流选 20 kΩ。'),
    part('R_BOT', 268, 183, 10, 'kΩ', [2.2, 6.8, 22], '给反馈电流提供回路。0.8 V / 80 µA = 10 kΩ，阻值过小会要求稳压器输出更高电压。'),
  ],
  calculate([top, bottom]) {
    const out = top === null ? 4.5 : bottom === null ? 0.8 : Math.min(4.5, 0.8 * (1 + top / bottom));
    const ma = top === null || bottom === null ? 0 : out / (top + bottom);
    const fb = bottom === null ? out : ma * bottom;
    return {
      readings: [
        metric('VOUT 对地', out, 'V'), metric('FB 对地', fb, 'V'),
        metric('分压电流', ma * 1000, 'µA'), metric('分压总功耗', ma * out * 1000, 'µW'),
      ],
      reason: top === null ? '上臂断开，下臂把 FB 拉到 0 V。模型输出升至 4.5 V，实际故障响应取决于控制器保护。'
        : bottom === null ? '下臂断开，高阻 FB 使上臂无压降，FB 跟随输出，稳态约 0.8 V。'
        : out === 4.5 ? '输出达到 4.5 V 上限，按实际分压得到 FB 约 ' + benchNumber(fb) + ' V。此时不能再假定 FB 恒为 0.8 V。'
        : '反馈平衡，FB 为 0.8 V。上臂分担 ' + benchNumber(out - fb) + ' V，两只电阻流过相同电流。',
    };
  },
  check: {
    question: 'VOUT 已到 4.5 V。怎样判断上臂开路，还是分压比要求过高？',
    choices: ['测 FB，并在断电放电后隔离核对上臂', '只确认输入为 5 V', '只按 0.8 V 反推输出'],
    correct: 0, reason: '上臂开路时 FB 被下臂拉到地。两臂仍连通时，即使无法调到参考值，FB 仍分得一部分输出。',
  },
  meter: '核对输入、VOUT、FB 对地电压。确认放电后隔离测两臂阻值，比较实测分压比和理论值。',
  scopeCheck: '在正常反馈下以使能沿触发，同时观察 VOUT、FB 是否一起建立和稳定。用低电容探头，留意探头对反馈节点的影响。',
};

const drain: Experiment = {
  id: 'part-drain', title: '开漏总线 · 放开低电平后多久能读高？',
  subtitle: '先看 Q3 拉低时的残压，再算释放 300 ns 后接收端读到的电压。',
  keywords: '开漏 总线 SDA 上拉 NMOS Q3 R_PULL C_BUS R_DS 导通电阻 电容 上升沿',
  scope: '3.3 V 上拉，接收端高阻。Q3 持续导通至稳态，0 ns 时瞬间关断。标值为导通电阻。C_BUS 表示总线总电容，课堂高门限取 2.31 V，忽略漏电与传输线效应。',
  path: '拉低时 3.3 V → R_PULL → SDA → Q3 → GND。释放后 Q3 断开，R_PULL 向 SDA 对地电容 C_BUS 充电。',
  formula: 'R = 1000 × R_PULL(kΩ)，r = Q3 导通电阻(Ω)。V_L = 3.3r / (R + r)。τ(ns) = R_PULL(kΩ) × C_BUS(pF)。V(t) = 3.3 − (3.3 − V_L) × exp(−t/τ)。',
  parts: [
    part('R_PULL', 186, 67, 2.2, 'kΩ', [1, 4.7, 10], '为高阻总线提供充电路径。2.2 kΩ 配 100 pF 得 220 ns 时间常数，同时把拉低电流限制在约 1.435 mA。'),
    part('Q3', 92, 181, 100, 'Ω', [20, 220, 470], 'NMOS 导通时吸收上拉电流。用 100 Ω 表示给定栅压下的导通通道，原值使 SDA 低电平约为 0.143 V。'),
    part('C_BUS', 284, 181, 100, 'pF', [33, 270, 470], '汇总走线、引脚和探头电容。按 100 pF 估算，释放后约 255 ns 跨过 2.31 V，距离采样约 45 ns。'),
  ],
  calculate([pull, ron, cap], selected) {
    const sink = pull === null || ron === null ? 0 : 3300 / (1000 * pull + ron);
    const low = ron === null ? 3.3 : sink * ron / 1000;
    const tau = pull === null ? null : pull * (cap ?? 0);
    const sample = tau === null ? low : tau === 0 ? 3.3 : 3.3 - (3.3 - low) * Math.exp(-300 / tau);
    const high = metric('释放 300 ns 时 SDA', sample, 'V');
    const initial = metric('释放前 SDA', low, 'V');
    return {
      readings: [
        ...(selected === 1 ? [initial, high] : [high, initial]),
        metric('拉低稳态电流', sink, 'mA'), metric('Q3 导通功耗', low * sink, 'mW'),
      ],
      reason: pull === null ? '上拉断开，Q3 关断后没有充电路径。理想电容维持 0 V，实际电位会受漏电和测量影响。'
        : ron === null ? '拆除 Q3 后总线无法被拉低，释放前已被上拉充至 3.3 V。读到高电平无法证明开关正常。'
        : cap === null ? '去掉全部等效电容后，理想 SDA 立即升至 3.3 V。真实走线和引脚仍有寄生电容。'
        : '从 ' + benchNumber(low) + ' V 开始充电，τ = ' + benchNumber(tau!) + ' ns。300 ns 时'
          + (sample >= 2.31 ? '已达到' : '仍低于') + '题设高门限。还需单独核对低电平是否合格。',
    };
  },
  check: {
    question: '空闲时 SDA 为 3.3 V，怎样确认接收端在 300 ns 时能读高？',
    choices: ['只量上拉的阻值', '只看空闲直流电压', '以释放沿触发，在接收端量 300 ns 处电压'],
    correct: 2, reason: '直流终值相同的总线可能有不同的上升时间。采样点电压还受初始低电平和总电容影响。',
  },
  meter: '保持持续拉低时量 SDA，以上拉压降除以阻值求吸收电流。再保持释放，检查静态高电平。',
  scopeCheck: '以 Q3 的关断控制沿触发，在接收端量 SDA 的起点及 300 ns 处电压。将探头电容计入总负载。',
};

export const PART_EXPERIMENTS: Experiment[] = [gate, rc, ate, bias, lamps, npn, feedback, drain];

export function parsePrediction(raw: string): number | null {
  const value = raw.trim();
  return /^(?:\d+\.?\d*|\.\d+)$/.test(value) && Number.isFinite(Number(value)) ? Number(value) : null;
}

function withinTolerance(value: number | null, target: number) {
  // Decimal endpoints such as 1.02 − 1 may round a few ulps above 0.02.
  const roundoff = Number.EPSILON * Math.max(1, Math.abs(target)) * 4;
  return value !== null && Math.abs(value - target) <= Math.max(0.001, Math.abs(target) * 0.02) + roundoff;
}

export function benchState(taskId: string, answers: string[]) {
  const task = PART_EXPERIMENTS.find(t => t.id === taskId) ?? gate;
  const [ref, key, prediction = '', checked, choice] = answers;
  const index = Math.max(0, task.parts.findIndex(p => p.ref === ref));
  const selected = task.parts[index];
  const options = [selected.nominal, ...selected.alternatives];
  const replacement = options.find(v => String(v) === key) ?? null;
  const baseline = replacement === selected.nominal;
  const initial = task.parts.map(p => p.nominal);
  const original = task.calculate(initial, index);
  const changed = task.calculate(initial.map((v, i) => i === index ? replacement : v), index);
  const predicted = parsePrediction(prediction);
  const revealed = checked === 'seen' && !baseline && predicted !== null;
  const target = changed.readings[0].value;
  const accurate = revealed && withinTolerance(predicted, target);
  const passed = accurate && choice === String(task.check.correct);
  const description = selected.ref + ' 从 ' + selected.nominal + ' ' + selected.unit
    + (baseline ? ' 恢复原值' : replacement === null ? ' 改为开路' : ' 改为 ' + replacement + ' ' + selected.unit);
  return { task, selected, index, options, replacement, description, baseline, original, changed, prediction, predicted, revealed, accurate, choice, passed };
}

export function partCoach(taskId: string, answers: string[]): string {
  const b = benchState(taskId, answers);
  const { task, selected, description, changed } = b;
  return [
    task.title, task.scope, task.path, '当前条件：' + description,
    '其余器件按原值。' + task.parts.map(p => p.ref + ' 原值 ' + p.nominal + ' ' + p.unit).join('，'),
    selected.ref + ' 的作用：' + selected.role, task.formula,
    ...(b.revealed ? [
      '学生预测 ' + b.prediction + ' ' + changed.readings[0].unit + '。模拟值如下。',
      changed.readings.map(m => m.name + ' ' + benchNumber(m.value) + ' ' + m.unit).join('，'),
      changed.reason, '万用表核查：' + task.meter, '示波器核查：' + task.scopeCheck,
      b.choice ? task.check.reason : '引导学生选择能区分故障的测点，请保留复测题答案。',
    ] : ['请从电流回路和单位入手，引导预测“' + changed.readings[0].name + '”，先不给结果或复测答案。']),
  ].join('\n');
}

// Three header slots [taskId, ref, view] followed by seven per component:
// [replacement, intermediate, prediction, diagnosis, probe, submitted, last passing attempt].
// Never trust an imported "passed" flag. Re-grade the saved attempt against its task and part.
const width = 7;
const startOf = (index: number) => 3 + width * index;
const taskFor = (id: string) => PART_EXPERIMENTS.find(task => task.id === id);

function masteryRecord(task: Experiment, answers: string[]) {
  return Array.from({ length: startOf(task.parts.length) }, (_, i) =>
    answers[0] === task.id && typeof answers[i] === 'string' && answers[i].length <= 128 ? answers[i] : '');
}

function grade(task: Experiment, index: number, attempt: string[]) {
  const [key, a = '', b = '', diagnosis, probe] = attempt;
  const round = partRound(task, index, key);
  if (!round) return null;
  const numbers = [a, b].map(v => v.length <= 14 ? parsePrediction(v) : null);
  const choices = [diagnosis, probe];
  const ready = numbers.every(n => n !== null) && choices.every(v => /^[012]$/.test(v));
  const marks = [
    ...round.readings.map((m, i) => withinTolerance(numbers[i], m.value)),
    ...round.questions.map((q, i) => q.correct === choices[i]),
  ];
  return { ...round, marks, ready, passed: ready && marks.every(Boolean) };
}

export function masteredParts(taskId: string, answers: string[]): string[] {
  const task = taskFor(taskId);
  if (!task || !answers.length) return [];
  const record = masteryRecord(task, answers);
  return task.parts.filter((part, i) => {
    const [id, ref, ...attempt] = record[startOf(i) + 6].split('|');
    return id === taskId && part.ref === ref && attempt.length === 5 && grade(task, i, attempt)?.passed;
  }).map(part => part.ref);
}

export function openPartMastery(taskId: string, ref: string, answers: string[]): string[] {
  const task = taskFor(taskId);
  if (!task || !task.parts.some(p => p.ref === ref)) return answers;
  return [taskId, ref, 'learn', ...masteryRecord(task, answers).slice(3)];
}

export function partMasteryActive(taskId: string, answers: string[]): boolean {
  return answers[0] === taskId && answers[2] === 'test' && !!taskFor(taskId)?.parts.some(p => p.ref === answers[1]);
}

export function partMasteryState(task: Experiment, answers: string[]) {
  const record = masteryRecord(task, answers);
  const index = task.parts.findIndex(p => p.ref === record[1]);
  const current = task.parts[Math.max(0, index)];
  const start = startOf(Math.max(0, index));
  const guide = PART_GUIDES[task.id][current.ref];
  const attempt = record.slice(start, start + 5);
  const round = index < 0 ? null : grade(task, index, attempt);
  const submitted = !!round?.ready && record[start + 5] === 'seen';
  const view = index < 0 ? 'practice' : record[2] === 'test' && round ? 'test'
    : record[2] === 'learn' ? 'learn' : 'practice';
  const done = masteredParts(task.id, record);
  const update = (offset: number, ...changes: string[]) => {
    const next = [...record];
    next.splice(offset, changes.length, ...changes);
    return next;
  };
  return {
    view, guide, current, round, submitted, done, fields: attempt.slice(1),
    learn: (ref: string) => openPartMastery(task.id, ref, record),
    practice: () => update(2, 'practice'),
    begin() {
      if (round && !submitted) return update(2, 'test');
      // Draw once, only at the start of an attempt. Re-rendering and refreshing keep the same question.
      const pool = guide.variants.filter(value => value !== round?.replacement);
      const key = String(pool[Math.floor(Math.random() * pool.length)]);
      const next = update(start, key, '', '', '', '', '');
      next.splice(0, 3, task.id, current.ref, 'test');
      return next;
    },
    edit(field: number, value: string) {
      if (view !== 'test' || submitted || ![0, 1, 2, 3].includes(field)) return record;
      return update(start + 1 + field, value.slice(0, 14));
    },
    submit() {
      if (view !== 'test' || submitted || !round?.ready) return record;
      const evidence = round.passed ? [task.id, current.ref, ...attempt].join('|') : record[start + 6];
      return update(start + 5, 'seen', evidence);
    },
  };
}
