import type {
  SimulationModel, SimulationParam, SimulationSeries, SimulationValues,
} from './simulationTypes';
import { fmt, sampledSeries } from './simulationTypes';

function valuesFor(parameters: SimulationParam[], values: SimulationValues): SimulationValues {
  return Object.fromEntries(parameters.map(parameter => {
    const value = Number.isFinite(values[parameter.key]) ? values[parameter.key] : parameter.initial;
    return [parameter.key, Math.min(parameter.max, Math.max(parameter.min, value))];
  }));
}

/**
 * Sample both halves of a pulse separately. The duplicated switching instant
 * captures a discontinuity in the source or resistor/inductor voltage; state
 * variables such as capacitor voltage and inductor current remain continuous.
 * Extra early points keep even fast time constants visible on a long time axis.
 */
function pulseSeries(
  label: string, color: SimulationSeries['color'], switchMs: number, endMs: number,
  tauMs: number, during: (timeMs: number) => number, after: (timeMs: number) => number,
): SimulationSeries {
  const phase = (start: number, end: number, calculate: (timeMs: number) => number) => {
    const uniform = sampledSeries(label, color, start, end, calculate, 100).points.map(point => point.x);
    const nearStart = [0.05, 0.1, 0.25, 0.5, 1, 2, 3, 5, 8]
      .map(multiple => start + multiple * tauMs)
      .filter(time => time > start && time < end);
    return [...new Set([...uniform, ...nearStart])].sort((a, b) => a - b)
      .map(x => ({ x, y: calculate(x) }));
  };
  return {
    label, color,
    points: [...phase(0, switchMs, during), ...phase(switchMs, endMs, after)],
  };
}

const dividerParameters: SimulationParam[] = [
  { key: 'vin', label: '输入电压 VIN', unit: 'V', min: 0, max: 24, step: 0.1, initial: 12, hint: '相对共同 GND 的理想稳压源。' },
  { key: 'rTop', label: '上臂 R_TOP', unit: 'kΩ', min: 0.1, max: 100, step: 0.1, initial: 30, hint: 'VIN 与 VOUT 之间的电阻。' },
  { key: 'rBottom', label: '下臂 R_BOT', unit: 'kΩ', min: 0.1, max: 100, step: 0.1, initial: 10, hint: 'VOUT 与 GND 之间的电阻。' },
  { key: 'rLoad', label: '负载 R_LOAD', unit: 'kΩ', min: 0, max: 100, step: 0.1, initial: 10, hint: 'VOUT 与 GND 之间；0 表示理想短路。' },
  { key: 'loadOn', label: '负载连接', unit: '', min: 0, max: 1, step: 1, initial: 1, hint: '1 为连接负载，0 为断开负载（开路）。' },
];

const divider: SimulationModel = {
  id: 'divider',
  title: '分压与戴维南等效',
  summary: '改变输入、上下臂与负载电阻，对比空载和带载的节点电压、电流及输出阻抗。',
  category: '无源与测量',
  circuitIds: ['adc-conditioning', 'hysteresis-comparator', 'opamp-amp-buffer'],
  lessonIds: ['s0-f1', 's0-f2', 's0-f6', 's0-1'],
  parameters: dividerParameters,
  presets: [
    { label: '12V 带载基准', values: { vin: 12, rTop: 30, rBottom: 10, rLoad: 10, loadOn: 1 }, note: '带 10 kΩ 负载，读数约 1.714 V。' },
    { label: '负载开路', values: { vin: 12, rTop: 30, rBottom: 10, rLoad: 10, loadOn: 0 }, note: '断开负载，回到 3 V 空载值。' },
    { label: '输出短路（模拟）', values: { vin: 12, rTop: 30, rBottom: 10, rLoad: 0, loadOn: 1 }, note: '观察上臂成为限流路径。只做仿真。' },
    { label: '较低输出阻抗', values: { vin: 12, rTop: 3, rBottom: 1, rLoad: 10, loadOn: 1 }, note: '空载比例相同，带载改善，但输入电流增大约一个数量级。' },
  ],
  scope: '纯电阻线性直流模型，可离线计算。输入源理想、同地、忽略电阻公差及 ADC 动态采样；负载短路仅作为计算条件，不能据此判断实板可安全上电。',
  formula: [
    'VTH = VIN × R_BOT/(R_TOP + R_BOT)',
    'RTH = R_TOP∥R_BOT = R_TOP × R_BOT/(R_TOP + R_BOT)',
    'VOUT = VTH × R_LOAD/(RTH + R_LOAD)，负载开路时 VOUT = VTH',
    'I_TOP = (VIN−VOUT)/R_TOP = I_BOT + I_LOAD；P_TOP = I_TOP² × R_TOP',
  ],
  benchCheck: '断电确认电阻连接和实际阻值。仅在已知安全的限能低压电路中测 VIN、VOUT 和上臂压降，固定参考地，同时核对后级输入阻抗与量表输入阻抗。不可用电流档直接跨接节点或模拟实物短路。',
  references: [
    { title: 'MIT · 节点电压法与网孔法', url: 'https://ocw.mit.edu/courses/6-071j-introduction-to-electronics-signals-and-measurement-spring-2006/9d19116cbabeada1c98004a4367a0ee0_nodal_mesh_methd.pdf' },
    { title: 'MIT · 戴维南等效电路', url: 'https://ocw.mit.edu/courses/6-01sc-introduction-to-electrical-engineering-and-computer-science-i-spring-2011/b2d8cb0bb07414a21f5ec444fd00d608_MIT6_01SCS11_textbook.pdf#page=255' },
  ],
  evaluate(values) {
    const { vin, rTop, rBottom, rLoad, loadOn } = valuesFor(dividerParameters, values);
    const connected = loadOn >= 0.5;
    const shorted = connected && rLoad === 0;
    const vth = vin * rBottom / (rTop + rBottom);
    const rth = rTop * rBottom / (rTop + rBottom);
    const loadedAt = (load: number) => vth * load / (rth + load);
    const vout = connected ? loadedAt(rLoad) : vth;
    const iTop = (vin - vout) / rTop; // V/kΩ = mA
    const iBot = vout / rBottom;
    const iLoad = connected ? (shorted ? iTop - iBot : vout / rLoad) : 0;
    const pTop = iTop ** 2 * rTop; // mA^2*kΩ = mW
    const loss = vth - vout;
    return {
      metrics: [
        { label: 'VOUT 对地', value: fmt(vout) + ' V', detail: '上臂与并联的下臂、负载共同决定节点电压。', tone: shorted ? 'warn' : undefined },
        { label: '空载 VTH', value: fmt(vth) + ' V', detail: '断开负载后的开路端口电压。' },
        { label: '输出阻抗 RTH', value: fmt(rth) + ' kΩ', detail: '独立理想电压源在计算中置零后，R_TOP 与 R_BOT 并联。' },
        { label: '带载电压损失', value: fmt(loss) + ' V', detail: 'VTH−VOUT；不能只凭这一读数判断器件损坏。' },
        { label: '上臂 / 下臂 / 负载电流', value: [iTop, iBot, iLoad].map(current => fmt(current)).join(' / ') + ' mA', detail: 'I_TOP 流入节点，I_BOT 与 I_LOAD 向地流出。' },
        { label: '上臂耗散', value: fmt(pTop) + ' mW', detail: '须与真实电阻的功率、工作电压、温度降额比较；本模型不判定实物额定。' },
      ],
      plots: [{
        title: '扫负载阻值，比较空载基准',
        xLabel: 'R_LOAD（连接状态）', xUnit: 'kΩ', yUnit: 'V',
        series: [
          sampledSeries('带载 VOUT', 'blue', 0, 100, loadedAt),
          sampledSeries('空载 VTH', 'green', 0, 100, () => vth),
        ],
      }],
      explanations: [
        '主路径：VIN → R_TOP → VOUT，再由 R_BOT 和 R_LOAD 分流至 GND。下臂及负载具有相同的节点压差。',
        shorted
          ? '负载短路时 VOUT=0，R_BOT 没有压降；上臂电流约为 VIN/R_TOP，电源能否限流及器件能否承受不在模型内。'
          : connected
            ? '接入 R_LOAD 后，戴维南等效电源的 RTH 与负载产生附加分压。降低两臂阻值可减小 RTH，但同时增大静态电流。'
            : '负载已经断开，I_LOAD=0，输出回到空载分压值；扫负载曲线仍展示若重新接入负载的预测。',
        '用上臂电流减去下臂和负载电流检查 KCL。电流差较大时，应先验证量表参考点和漏电等未计入路径。',
      ],
      labels: {
        vin: fmt(vin) + ' V', rTop: fmt(rTop) + ' kΩ', rBottom: fmt(rBottom) + ' kΩ',
        rLoad: !connected ? '开路' : shorted ? '短路' : fmt(rLoad) + ' kΩ',
        vout: fmt(vout) + ' V', rth: fmt(rth) + ' kΩ',
        topI: fmt(iTop) + ' mA', botI: fmt(iBot) + ' mA', loadI: fmt(iLoad) + ' mA',
      },
      status: shorted ? '输出短路模型：VOUT=0，请核对上臂限流与功耗。' : connected ? '负载接通：VOUT 由负载与分压网络决定。' : '负载开路：VOUT 等于空载 VTH。',
      alert: shorted,
    };
  },
};

const rcParameters: SimulationParam[] = [
  { key: 'vin', label: '方波高电平 VIN', unit: 'V', min: 0, max: 12, step: 0.1, initial: 3.3, hint: '源在 t=0 进入高电平，在高电平时间结束后回到 0 V。' },
  { key: 'r', label: '串联电阻 R', unit: 'kΩ', min: 0.1, max: 100, step: 0.1, initial: 10, hint: 'VIN 与电容上端之间的电阻。' },
  { key: 'c', label: '电容有效容量 C', unit: 'nF', min: 10, max: 1000, step: 10, initial: 100, hint: '接在电容节点与 GND 之间；假设已考虑实际有效容量。' },
  { key: 'initialV', label: '电容初始电压', unit: 'V', min: 0, max: 12, step: 0.1, initial: 0, hint: '用于演示上次储能未完全释放。' },
  { key: 'onMs', label: '高电平持续时间', unit: 'ms', min: 0.1, max: 100, step: 0.1, initial: 5, hint: '此时刻源返回 0 V，保持 R 的放电路径。' },
  { key: 'probeMs', label: '读数时刻', unit: 'ms', min: 0, max: 100, step: 0.1, initial: 1, hint: '计算该时刻电容对地电压和从源经 R 的电流。' },
  { key: 'cFault', label: '电容连接状态', unit: '', min: 0, max: 2, step: 1, initial: 0, hint: '0 正常；1 开路；2 理想短路。故障只用于模拟。' },
];

const rcDefaults = { vin: 3.3, r: 10, c: 100, initialV: 0, onMs: 5, probeMs: 1, cFault: 0 };

const rc: SimulationModel = {
  id: 'rc',
  title: 'RC 充放电与门限时序',
  summary: '调节 R、C、输入方波与初始电压，动态计算电容电压、电流、门限到达时间及故障波形。',
  category: '无源与瞬态',
  circuitIds: ['key-rc-debounce', 'adc-conditioning', 'mcu-reset-xtal', 'power-sequencing'],
  lessonIds: ['s0-f3', 's0-1', 's0-4'],
  parameters: rcParameters,
  presets: [
    { label: '标准充放电', values: { ...rcDefaults }, note: '时间常数 1 ms，在 1 ms 时充到约 2.086 V。' },
    { label: 'R 误装十倍', values: { ...rcDefaults, r: 100, probeMs: 1 }, note: '高电平时间保持不变，输出可能来不及达到门限。' },
    { label: '电容开路（模拟）', values: { ...rcDefaults, cFault: 1 }, note: '忽略寄生和负载时，节点随输入变化。' },
    { label: '电容短路（模拟）', values: { ...rcDefaults, cFault: 2 }, note: '节点被短接至地，R 上产生全部输入压降。' },
    { label: '起点仍有残压', values: { ...rcDefaults, initialV: 2 }, note: '电容从 2 V 开始，不能再用从零充电的曲线。' },
  ],
  scope: '离线一阶集总模型。正常状态下电容理想、无漏电，负载无限大，源切到 0 V 后仍通过 R 提供闭合放电路径；开路和短路为极限模型，不表示任意实物故障的行为。',
  formula: [
    'τ = R·C（kΩ×nF 对应 µs）',
    'V_C(t) = V_final + (V_initial−V_final)·exp(−t/τ)',
    'I_R(t) = [VIN(t)−V_C(t)]/R；fc = 1/(2πτ)',
    '若初始低于门限并且 VIN 高于门限，t_th = −τ·ln[(VIN−V_th)/(VIN−V_initial)]，还需验证高电平时间是否足够。',
  ],
  benchCheck: '低能量且允许共地的教学板上同步测 VIN 与电容节点，用 DC 耦合、明确触发与足够高输入阻抗的探头，核对起点、1τ 和最终电压。长期漂移、探头负载、施密特实际门限需另外验证。真实故障请断电查证，不通过短接电容试错。',
  references: [
    { title: 'Analog Devices · RC 阶跃响应教学实验', url: 'https://wiki.analog.com/university/courses/engineering_discovery/lab_2' },
  ],
  evaluate(values) {
    const { vin, r, c, initialV, onMs, probeMs, cFault } = valuesFor(rcParameters, values);
    const fault = Math.round(cFault);
    const normal = fault === 0;
    const open = fault === 1;
    const tauMs = r * c / 1000;
    const rise = (t: number) => normal ? vin + (initialV - vin) * Math.exp(-t / tauMs) : open ? vin : 0;
    const vAtOff = rise(onMs);
    const fall = (t: number) => normal ? vAtOff * Math.exp(-(t - onMs) / tauMs) : 0;
    const charging = probeMs < onMs;
    const vcap = charging ? rise(probeMs) : fall(probeMs);
    const sourceAtProbe = charging ? vin : 0;
    const ir = (sourceAtProbe - vcap) / r; // mA
    const fcHz = 1000 / (2 * Math.PI * tauMs);
    const endMs = Math.max(onMs + 5 * tauMs, probeMs, onMs + 0.1);
    // A fixed example threshold demonstrates timing, rather than asserting a real IC limit.
    const threshold = 0.7 * vin;
    let thresholdText: string;
    if (vin === 0) thresholdText = '无正向阶跃';
    else if (fault === 2) thresholdText = '不能达到';
    else if (open || initialV >= threshold) thresholdText = '0 ms（高段起点已达）';
    else {
      const crossing = -tauMs * Math.log((vin - threshold) / (vin - initialV));
      thresholdText = crossing <= onMs ? fmt(crossing) + ' ms' : '高电平内未达到';
    }
    return {
      metrics: [
        { label: 'RC 时间常数', value: normal ? fmt(tauMs) + ' ms' : '不适用', detail: '正常一阶电路 τ=RC。开路、短路模型不再拥有这一电容瞬态。' },
        { label: '读数时刻电压 V_C', value: fmt(vcap) + ' V', detail: '当前读数包含初始条件与充、放电阶段。', tone: fault !== 0 ? 'warn' : undefined },
        { label: '读数时刻电流 I_R', value: fmt(ir) + ' mA', detail: '正值从电源经 R 流向电容节点；负值表示放电流回 0 V 源。' },
        { label: '高段结束前的电压', value: fmt(vAtOff) + ' V', detail: '正常电容切换前后的电压连续。' },
        { label: '70% 输入门限到达', value: thresholdText, detail: 'VIH=0.7×VIN 仅为示例；实际数字门限需查手册。' },
        { label: '空载小信号截止频率', value: normal ? fmt(fcHz) + ' Hz' : '不适用', detail: '正常无负载 RC 的 −3 dB 频率，不等于数字门限延时。' },
      ],
      plots: [
        {
          title: '电容节点电压：升阶、保持与放电',
          xLabel: '时间', xUnit: 'ms', yUnit: 'V',
          series: [
            pulseSeries('VIN', 'amber', onMs, endMs, tauMs, () => vin, () => 0),
            pulseSeries('V_C', 'blue', onMs, endMs, tauMs, rise, fall),
            sampledSeries('70% 示例门限', 'green', 0, endMs, () => threshold),
          ],
        },
        {
          title: '串联电阻电流方向',
          xLabel: '时间', xUnit: 'ms', yUnit: 'mA',
          series: [
            pulseSeries('I_R（源→节点为正）', 'purple', onMs, endMs, tauMs, t => (vin - rise(t)) / r, t => -fall(t) / r),
          ],
        },
      ],
      explanations: [
        '高段：VIN → R → C → GND，电容吸收或释放电荷，取决于初始电压与 VIN 的差值；低段：C → R → 0 V 的源回流。',
        normal
          ? '正常电容的状态量是电压；在理想有限 R 下，源切换瞬间 V_C 连续而 I_R 可以跳变。理想一阶的误差经过 5τ 约剩 0.67%。'
          : open
            ? 'C 开路且忽略一切寄生和负载时，R 没有电流，输出紧跟源电压；真实高阻节点还需检查探头及输入负载。'
            : 'C 短路等效为 VOUT 对地短接，VIN/R 流过 R；此处忽略电源与故障支路的额定值和瞬态，禁止以带电短接验证。',
        '示波器判读先固定 VIN 的实际边沿和参考地，再检查 C 有效值、R、输入漏电和门限，避免以一种理想 τ 替代全工况设计。',
      ],
      labels: {
        vin: fmt(vin) + ' V', r: fmt(r) + ' kΩ',
        c: normal ? fmt(c) + ' nF' : open ? '开路' : '短路',
        tau: normal ? fmt(tauMs) + ' ms' : '—',
        vcap: fmt(vcap) + ' V', vout: fmt(vcap) + ' V', ir: fmt(ir) + ' mA',
        probeMs: fmt(probeMs) + ' ms',
      },
      status: normal ? (charging ? '高电平阶段：根据初始条件向 VIN 趋近。' : '放电阶段：根据关断时电压向 0 V 衰减。') : open ? '电容开路模型：理想无负载节点跟随输入。' : '电容短路模型：节点被拉至 GND。',
      alert: !normal,
    };
  },
};

const rlParameters: SimulationParam[] = [
  { key: 'vin', label: '直流线圈电源 VIN', unit: 'V', min: 0, max: 24, step: 0.1, initial: 5, hint: '理想源，实际电源限流和器件耐压不在模型内。' },
  { key: 'r', label: '线圈等效串联电阻', unit: 'Ω', min: 10, max: 1000, step: 10, initial: 100, hint: '代表总串联电阻，如绕组电阻。' },
  { key: 'l', label: '线圈电感 L', unit: 'mH', min: 1, max: 100, step: 1, initial: 10, hint: '线性定值，不考虑磁芯饱和或继电器动作导致的电感变化。' },
  { key: 'onMs', label: '低边开关导通时间', unit: 'ms', min: 0.1, max: 30, step: 0.1, initial: 0.5, hint: '在此时刻关断开关，之后假设理想续流二极管导通。' },
  { key: 'probeMs', label: '读数时刻', unit: 'ms', min: 0, max: 100, step: 0.1, initial: 0.1, hint: '观察线圈电流、理想电感压差及磁场储能。' },
  { key: 'coilOpen', label: '线圈支路', unit: '', min: 0, max: 1, step: 1, initial: 0, hint: '0 正常，1 为线圈支路已断开，无闭合主回路。' },
];

const rlDefaults = { vin: 5, r: 100, l: 10, onMs: 0.5, probeMs: 0.1, coilOpen: 0 };

const rl: SimulationModel = {
  id: 'rl',
  title: 'RL 线圈电流、储能与续流',
  summary: '理解继电器线圈导通时的电流上升与关断后的能量释放，比较纯电阻模型和理想 RL 模型。',
  category: '无源与驱动',
  circuitIds: ['relay-snubber-photomos', 'nmos-lowside', 'halfbridge-bootstrap'],
  lessonIds: ['s0-f3', 's0-f4', 's0-2', 's0-3'],
  parameters: rlParameters,
  presets: [
    { label: '5V/100Ω/10mH', values: { ...rlDefaults }, note: 'τ=0.1 ms，1τ 电流约 31.6 mA。' },
    { label: '切到续流阶段', values: { ...rlDefaults, probeMs: 0.6 }, note: '关断时电流连续，电感电压反向。' },
    { label: '电感增大五倍', values: { ...rlDefaults, l: 50, probeMs: 0.4 }, note: '上升及释放变慢，导通时间不够长可能达不到所需电流。' },
    { label: '等效电阻升高', values: { ...rlDefaults, r: 400, probeMs: 0.1 }, note: '最终电流下降；τ 同时发生变化。' },
    { label: '线圈支路开路（模拟）', values: { ...rlDefaults, coilOpen: 1 }, note: '假设尚未通电前已经断开，无线圈电流和初始储能。' },
  ],
  scope: '离线集总 RL 教学模型。低边开关理想，线圈为定值 R 和 L 串联，初始电流为零，关断后由反并联理想续流二极管（VF=0）形成闭合路径，使线圈端口电压约为 0 V。未建模开关损耗、实际钳位峰值、寄生电感、二极管反恢复和磁芯饱和。未提供续流时的峰值不能由本模型确定。',
  formula: [
    'τ = L/R（mH/Ω 对应 ms）',
    '导通：I(t)=(VIN/R)·[1−exp(−t/τ)]',
    '关断：I(t)=I_at_off·exp[−(t−t_off)/τ]（理想续流）',
    'V_L = VIN−I·R（导通），V_L = −I·R（关断）；E_L = 0.5·L·I²',
  ],
  benchCheck: '优先模拟测量。真实板仅在已经审查电源限流、续流器件、开关额定与测量参考后，使用合适的电流探头或已知分流电阻进行受控低压测量；普通接地探头不能任意夹到浮动开关节点。绝不拆掉续流二极管制造尖峰。',
  references: [
    { title: 'Analog Devices · RL 电路瞬态实验', url: 'https://wiki.analog.com/university/courses/electronics/rl_transient_response' },
  ],
  evaluate(values) {
    const { vin, r, l, onMs, probeMs, coilOpen } = valuesFor(rlParameters, values);
    const open = coilOpen >= 0.5;
    const tauMs = l / r;
    const steadyMa = open ? 0 : vin / r * 1000;
    const rise = (t: number) => steadyMa * (1 - Math.exp(-t / tauMs));
    const currentAtOff = rise(onMs);
    const fall = (t: number) => currentAtOff * Math.exp(-(t - onMs) / tauMs);
    const on = probeMs < onMs;
    const coilI = on ? rise(probeMs) : fall(probeMs);
    // mA × Ω / 1000 = V
    const inductorOn = (t: number) => vin - rise(t) * r / 1000;
    const inductorOff = (t: number) => -fall(t) * r / 1000;
    const vl = on ? inductorOn(probeMs) : inductorOff(probeMs);
    const energyUj = (currentMa: number) => 0.5 * l * currentMa ** 2 / 1000;
    const endMs = Math.max(onMs + 5 * tauMs, probeMs, onMs + 0.1);
    return {
      metrics: [
        { label: '线圈时间常数', value: open ? '不适用' : fmt(tauMs) + ' ms', detail: '正常线性 RL 电路中 τ=L/R。' },
        { label: '读数时刻线圈电流', value: fmt(coilI) + ' mA', detail: '电流正方向从 VIN 经线圈和低边开关流动，关断后经续流路径保持原方向。', tone: open ? 'warn' : undefined },
        { label: '理论最终导通电流', value: fmt(steadyMa) + ' mA', detail: 'VIN/R 是正常长时间导通时的近似极限，有限导通脉宽未必能达到。' },
        { label: '关断前电流', value: fmt(currentAtOff) + ' mA', detail: '开关关断后电感电流从这一值连续下降。' },
        { label: '电感两端 V_L', value: open ? '未定义' : fmt(vl) + ' V', detail: '只计算理想电感 L 上的压差，不等同于整个线圈端口或 MOS 漏源电压。' },
        { label: '读数时刻磁场储能', value: fmt(energyUj(coilI)) + ' µJ', detail: 'E=0.5·L·I²；理想续流时该能量主要通过本例的串联电阻耗散。' },
      ],
      plots: [
        {
          title: '线圈电流与纯电阻参考',
          xLabel: '时间', xUnit: 'ms', yUnit: 'mA',
          series: [
            pulseSeries('RL 线圈电流', 'blue', onMs, endMs, tauMs, rise, fall),
            pulseSeries('同 R 的纯电阻电流', 'amber', onMs, endMs, tauMs, () => vin / r * 1000, () => 0),
          ],
        },
        ...(!open ? [{
          title: '线圈端口与理想电感电压',
          xLabel: '时间', xUnit: 'ms', yUnit: 'V',
          series: [
            pulseSeries('整个线圈端口电压', 'green', onMs, endMs, tauMs, () => vin, () => 0),
            pulseSeries('V_L（电感元件）', 'purple', onMs, endMs, tauMs, inductorOn, inductorOff),
          ],
        }] : []),
      ],
      explanations: [
        '开通时：VIN → R 及 L → 理想低边开关 → GND，续流管反偏；纯电阻电流可以直接达到 VIN/R，而 RL 电流依赖初始磁场能量。',
        '关断时：电感原方向电流沿线圈 → 续流二极管（阳极在开关节点、阴极在 VIN）→ 线圈构成局部闭环。理想二极管将整个线圈压差钳至接近零，但单个电感因电流下降而呈负压。',
        open
          ? '预先存在的线圈支路开路无电流及储能，不能用正常 RL 方法确定断点内部电压，因此不画理想电感电压曲线。'
          : '如果没有合格的续流路径，真实峰值由开关、寄生参数及钳位网络共同决定。本模型没有计算该危险瞬态，不能据此放行选型。',
        '时间达到指定门限与继电器机械吸合、释放并不等价；还需核对实际线圈 I–V、温升和机械动作参数。',
      ],
      labels: {
        vin: fmt(vin) + ' V', r: fmt(r) + ' Ω', l: open ? '开路' : fmt(l) + ' mH',
        tau: open ? '—' : fmt(tauMs) + ' ms', coilI: fmt(coilI) + ' mA',
        vl: open ? '—' : fmt(vl) + ' V', energy: fmt(energyUj(coilI)) + ' µJ',
        probeMs: fmt(probeMs) + ' ms',
      },
      status: open ? '线圈支路预先开路：无主回路电流。' : on ? '低边开关导通：线圈建立磁场储能。' : '开关关断：假设理想二极管续流，线圈电流衰减。',
      alert: open,
    };
  },
};

export const PASSIVE_SIMULATIONS: SimulationModel[] = [divider, rc, rl];

