import { fmt, sampledSeries } from './simulationTypes';
import type { SimulationModel, SimulationPoint, SimulationValues } from './simulationTypes';

const SHUNT = 10;             // Ω，固定的高端分流电阻
const DRIVER_MAX = 4.2;       // V，教学假定的驱动摆幅上限
const MAX_LOAD = 1000;        // Ω
const MA = 0.001;

function commandCurrent(voltage: number, resistance: number): number {
  if (resistance > 0) return voltage / resistance;
  return voltage > 0 ? Infinity : 0;
}

export function pmuOperatingPoint(values: SimulationValues, load = values.rLoad) {
  const remote = values.sense >= 0.5;
  const currentMode = values.mode >= 0.5;
  const total = SHUNT + values.rPath + load;
  const sensedResistance = remote ? load : total;
  const requested = currentMode ? values.iSet * MA : commandCurrent(values.vSet, sensedResistance);
  const limits = [
    { label: '电流限制', amps: values.iLimit * MA },
    // 理想短路的远端感测电压永远为 0，电压限制此时不限制电流。
    { label: '感测限压', amps: sensedResistance > 0 ? values.vLimit / sensedResistance : Infinity },
    { label: '驱动摆幅限制', amps: DRIVER_MAX / total },
  ];
  const current = Math.min(requested, ...limits.map(limit => limit.amps));
  const vDut = current * load;
  const vDrive = current * total;
  const vSense = remote ? vDut : vDrive;
  const reached = currentMode
    ? Math.abs(current - values.iSet * MA) < 1e-9
    : Math.abs(vSense - values.vSet) < 1e-9;
  const limiting = limits.filter(limit => !reached && Math.abs(limit.amps - current) < 1e-9)
    .map(limit => limit.label);
  return { current, vDut, vDrive, vSense, vShunt: current * SHUNT,
    pathDrop: vDrive - vDut, reached, limiting };
}

const pmu: SimulationModel = {
  id: 'pmu',
  title: 'PMU 电压/电流反馈与限值',
  summary: '比较 Force/Sense 取样位置，观察 FVMI、FIMV 面对负载变化、限流、限压及摆幅不足时的实际工作点。',
  category: 'ATE 精密测试',
  circuitIds: ['constant-current-source', 'current-sense-highside'],
  lessonIds: ['s5-1', 's6-2'],
  parameters: [
    { key: 'mode', label: '主反馈模式', unit: '（0=FVMI，1=FIMV）', min: 0, max: 1, step: 1, initial: 0, hint: 'FVMI 调感测电压、测实际电流；FIMV 调分流压差对应的电流、测实际电压。' },
    { key: 'sense', label: '电压取样位置', unit: '（0=驱动端，1=DUT 端）', min: 0, max: 1, step: 1, initial: 1, hint: 'DUT 端为远端取样；驱动端为近端取样，分流器、接点和去回线压降得不到补偿。本模型电压限制也采用所选位置。' },
    { key: 'vSet', label: '电压设定', unit: 'V', min: 0, max: 4.2, step: 0.05, initial: 3, hint: '只在 FVMI 模式作为主反馈目标。' },
    { key: 'iSet', label: '电流设定', unit: 'mA', min: 0, max: 30, step: 0.5, initial: 15, hint: '只在 FIMV 模式作为主反馈目标，独立保护仍然生效。' },
    { key: 'iLimit', label: '电流保护上限', unit: 'mA', min: 0, max: 30, step: 0.5, initial: 20, hint: '检测 R_SH 的压差。此静态教学模型按限流处理。' },
    { key: 'vLimit', label: '感测电压保护上限', unit: 'V', min: 0, max: 4.2, step: 0.05, initial: 3, hint: '对已选择的 Sense 位置实施电压限制。' },
    { key: 'rPath', label: '继电器及去回线合计电阻', unit: 'Ω', min: 0, max: 100, step: 1, initial: 10, hint: '另有固定的 10 Ω 分流电阻，本值只包括接点与载流去回路径。' },
    { key: 'rLoad', label: 'DUT 等效电阻', unit: 'Ω', min: 0, max: MAX_LOAD, step: 5, initial: 150, hint: '0 Ω 为理想短路，用于观察限制器的静态计算。' },
  ],
  presets: [
    { label: '远端稳压', values: { mode: 0, sense: 1, vSet: 3, iSet: 15, iLimit: 20, vLimit: 3, rPath: 10, rLoad: 200 }, note: '15 mA 流过 20 Ω 串联路径，驱动端 3.3 V，DUT 实得 3 V。' },
    { label: '误取驱动端', values: { mode: 0, sense: 0, vSet: 3, iSet: 15, iLimit: 20, vLimit: 3, rPath: 10, rLoad: 200 }, note: '其他参数不变。Sense 读数达到 3 V，但 DUT 扣除了载流路径压降。' },
    { label: '负载短路', values: { mode: 0, sense: 1, vSet: 3, iSet: 15, iLimit: 20, vLimit: 3, rPath: 10, rLoad: 0 }, note: 'DUT 无法达到设定电压，电流受到独立限值约束。本理想模型不代表设备可承受真实短路。' },
    { label: 'FIMV 限压', values: { mode: 1, sense: 1, vSet: 3, iSet: 15, iLimit: 20, vLimit: 3, rPath: 10, rLoad: 300 }, note: '15 mA × 300 Ω 需要 4.5 V，但 DUT 限压为 3 V，实际电流为 10 mA。' },
    { label: '接触阻抗过大', values: { mode: 0, sense: 1, vSet: 3, iSet: 15, iLimit: 30, vLimit: 4.2, rPath: 100, rLoad: 150 }, note: '远端取样能补偿正常压降，但 4.2 V 驱动摆幅不足以达到该工作点。' },
  ],
  scope: '正向电流、纯电阻负载的理想静态 PMU。R_SH 固定 10 Ω，加入电流、感测电压限制及 4.2 V 驱动摆幅；未模拟控制环补偿与稳定性、热、四象限吸收、DUT 反向供电及 Sense 真正断线的硬件关断。短路仅为计算情形。',
  formula: [
    'R_total = 10 Ω + R_PATH + R_DUT；R_sense = R_DUT（远端）或 R_total（近端）。',
    'FVMI 中 I_req = V_SET/R_sense；FIMV 中 I_req = I_SET。',
    'I_DUT = min(I_req, I_LIM, V_LIM/R_sense, 4.2 V/R_total)。除零按理想短路物理边界处理。',
    'V_DUT = I_DUT·R_DUT；V_FORCE = I_DUT·R_total；V_SHUNT = I_DUT·10 Ω；P_SHUNT = I_DUT²·10 Ω。',
  ],
  benchCheck: '断电放电后用引脚合同核对 Force/Sense 的物理位置及 R_SH Kelvin 取样。经批准的低压限能台架使用已知电阻负载，分别记录驱动端及 DUT 两端电压，用分流压差反算电流，并保留仪器限制状态。不靠提高目标或取消限制来掩盖故障；真正的 Sense 开路应单独验证保护。',
  references: [
    { title: 'ADI AD5522 手册 Rev F，PPMU 的 FVMI、FIMV 与限制器（第 30 页）', url: 'https://www.analog.com/media/en/technical-documentation/data-sheets/ad5522.pdf#page=30' },
    { title: 'TI 精密可编程电压/电流源的输出、控制及测量架构', url: 'https://www.ti.com/document-viewer/lit/html/SSZT178/GUID-9B06F923-195F-4CA5-B2A7-013D89FCB0CC' },
  ],
  evaluate(values) {
    const p = pmuOperatingPoint(values);
    const currentMode = values.mode >= 0.5;
    const remote = values.sense >= 0.5;
    const sense = remote ? '远端 DUT' : '驱动端';
    const mode = currentMode ? 'FIMV' : 'FVMI';
    const localDrop = !remote && p.pathDrop > 0.001;
    const status = p.reached
      ? localDrop && !currentMode ? '主反馈已达标，但 DUT 有额外压降' : '主反馈达到设定'
      : (p.limiting.join('、') || '无法达到设定') + '，工作点未达到指令';
    const currentMa = p.current / MA;
    return {
      status,
      alert: !p.reached || localDrop,
      metrics: [
        { label: 'DUT 实际电压', value: fmt(p.vDut) + ' V', detail: '从负载物理端点测量。', tone: localDrop ? 'warn' : undefined },
        { label: 'DUT 实际电流', value: fmt(currentMa) + ' mA', detail: '等于流过分流器、继电器及负载的回路电流。' },
        { label: '驱动器端电压', value: fmt(p.vDrive) + ' V', detail: '需同时供给串联路径与 DUT，本模型最高 4.2 V。' },
        { label: 'Sense 回读', value: fmt(p.vSense) + ' V', detail: '当前取自' + sense + '；电压反馈和感测限压使用该读数。' },
        { label: 'R_SH 压差', value: fmt(p.vShunt * 1000) + ' mV', detail: '10 Ω 分流器的耗散约 ' + fmt(p.current ** 2 * SHUNT * 1000) + ' mW。' },
        { label: '驱动端至 DUT 压降', value: fmt(p.pathDrop * 1000) + ' mV', detail: '包含 10 Ω 分流器及 ' + fmt(values.rPath) + ' Ω 附加载流路径。' },
      ],
      plots: [
        {
          title: '负载扫描 · ' + mode + ' 电压工作点', xLabel: 'DUT 电阻', xUnit: 'Ω', yUnit: 'V',
          series: [
            sampledSeries('DUT 实际电压', 'blue', 0, MAX_LOAD, r => pmuOperatingPoint(values, r).vDut),
            sampledSeries('驱动器端电压', 'green', 0, MAX_LOAD, r => pmuOperatingPoint(values, r).vDrive),
            sampledSeries('感测限压', 'amber', 0, MAX_LOAD, () => values.vLimit),
          ],
        },
        {
          title: '负载扫描 · ' + mode + ' 电流工作点', xLabel: 'DUT 电阻', xUnit: 'Ω', yUnit: 'mA',
          series: [
            sampledSeries('DUT 实际电流', 'purple', 0, MAX_LOAD, r => pmuOperatingPoint(values, r).current / MA),
            sampledSeries('独立限流', 'red', 0, MAX_LOAD, () => values.iLimit),
            ...(currentMode ? [sampledSeries('电流指令', 'green', 0, MAX_LOAD, () => values.iSet)] : []),
          ],
        },
      ],
      labels: {
        mode, r_sh: '10 Ω', r_path: fmt(values.rPath) + ' Ω', dut: fmt(values.rLoad) + ' Ω',
        v_force: fmt(p.vDrive) + ' V', v_sense: fmt(p.vSense) + ' V', sense_position: sense,
        i_dut: fmt(currentMa) + ' mA', v_dut: fmt(p.vDut) + ' V',
        VSET: fmt(values.vSet) + ' V', ISET: fmt(values.iSet) + ' mA',
        V_FORCE: fmt(p.vDrive) + ' V', R_SH: '10 Ω', V_SHUNT: fmt(p.vShunt * 1000) + ' mV',
        R_PATH: fmt(values.rPath) + ' Ω', DUT: fmt(values.rLoad) + ' Ω', V_DUT: fmt(p.vDut) + ' V',
        I_DUT: fmt(currentMa) + ' mA', SENSE: sense, V_SENSE: fmt(p.vSense) + ' V',
        MODE: mode, LIMIT: p.reached ? '已达标' : p.limiting.join(' / ') || '未达标',
      },
      explanations: [
        mode + ' 仅一个主反馈环参与调节，当前取样点为' + sense + '，主反馈目标为 ' +
          (currentMode ? fmt(values.iSet) + ' mA' : fmt(values.vSet) + ' V') + '。',
        '在 ' + fmt(values.rLoad) + ' Ω 负载上，实际电流为 ' + fmt(currentMa) +
          ' mA，串联路径损失 ' + fmt(p.pathDrop) + ' V。保持负载不变，对比近端和远端取样，查看驱动器摆幅。',
        status + '。测试程序应保留实际回读及限制状态，区分达到目标、进入限制和接错测点。',
      ],
    };
  },
};

// 反相开漏迟滞网络，采用刚性参考和低态恒定 VOL 的理想模型。
const PULLUP_V = 3.3;
const LOW_V = 0.1;
const CYCLES = 2;
const SAMPLES = 1000;
const NOISE_MULTIPLE = 20;

export function comparatorThresholds(values: SimulationValues) {
  if (values.feedback < 0.5) {
    return { high: values.vref, low: values.vref, highOut: PULLUP_V, lowOut: LOW_V, width: 0 };
  }
  // 释放高态：VPU → R_PU → VOUT → R_FB → V_PLUS → R_REF → VREF。
  const releasedCurrent = (PULLUP_V - values.vref) / (values.rPull + values.rFb + values.rRef);
  const highOut = PULLUP_V - releasedCurrent * values.rPull;
  const high = values.vref + releasedCurrent * values.rRef;
  const low = (values.vref * values.rFb + LOW_V * values.rRef) / (values.rRef + values.rFb);
  return { high, low, highOut, lowOut: LOW_V, width: high - low };
}

function triangle(t: number, period: number): number {
  const phase = (t / period) % 1;
  return phase < 0.5 ? -1 + 4 * phase : 3 - 4 * phase;
}

export function comparatorWaveform(values: SimulationValues) {
  const thresholds = comparatorThresholds(values);
  const input: SimulationPoint[] = [];
  const output: SimulationPoint[] = [];
  const active: SimulationPoint[] = [];
  let stateHigh = values.initialHigh >= 0.5;
  let transitions = 0;
  const transitionTimes: number[] = [];
  for (let index = 0; index <= SAMPLES; index++) {
    const t = (index / SAMPLES) * values.period * CYCLES;
    const vin = values.center + values.amplitude * triangle(t, values.period)
      + values.noise * Math.sin(2 * Math.PI * NOISE_MULTIPLE * t / values.period);
    const previous = stateHigh;
    // 仅在当前输出对应的门槛被越过时改变状态。
    if (stateHigh && vin > thresholds.high) stateHigh = false;
    else if (!stateHigh && vin < thresholds.low) stateHigh = true;
    input.push({ x: t, y: vin });
    if (index > 0 && previous !== stateHigh) {
      transitions++;
      transitionTimes.push(t);
      // 同一采样时刻的前后值明确绘出理想阶跃。
      output.push({ x: t, y: previous ? thresholds.highOut : thresholds.lowOut });
      active.push({ x: t, y: previous ? thresholds.high : thresholds.low });
    }
    output.push({ x: t, y: stateHigh ? thresholds.highOut : thresholds.lowOut });
    active.push({ x: t, y: stateHigh ? thresholds.high : thresholds.low });
  }
  return { input, output, active, transitions, transitionTimes, lastHigh: stateHigh, thresholds,
    inputMin: Math.min(...input.map(p => p.y)), inputMax: Math.max(...input.map(p => p.y)) };
}

const comparator: SimulationModel = {
  id: 'comparator',
  title: '迟滞比较器 · 正反馈、噪声与输出状态',
  summary: '让输入从低到高再回落，观察开漏上拉、两个翻转门槛及迟滞内的状态记忆。',
  category: 'ATE 精密测试',
  circuitIds: ['hysteresis-comparator', 'window-comparator-latch'],
  lessonIds: ['s0-1', 's5-1', 's6-2'],
  parameters: [
    { key: 'vref', label: '基准 V_REF', unit: 'V', min: 0.2, max: 3, step: 0.05, initial: 2, hint: '假设基准刚性；实际仍需核对输出驱动和参考误差。' },
    { key: 'rRef', label: '基准电阻 R_REF（R1）', unit: 'kΩ', min: 1, max: 100, step: 1, initial: 10, hint: '连接 V_REF 与同相端 (+)。与反馈电阻的比值决定门槛。' },
    { key: 'rFb', label: '正反馈电阻 R_FB（R_HYS）', unit: 'kΩ', min: 1, max: 1000, step: 1, initial: 100, hint: '连 VOUT 到同相端 (+)，值越大，反馈越弱。' },
    { key: 'rPull', label: '输出上拉 R_PU', unit: 'kΩ', min: 0.5, max: 100, step: 0.1, initial: 4.7, hint: '开漏释放的上拉会被反馈支路加载，也影响真实上升时间。' },
    { key: 'feedback', label: '反馈路径', unit: '（0=开路，1=接通）', min: 0, max: 1, step: 1, initial: 1, hint: '0 模拟 R_FB 漏装或开路，门槛重合。' },
    { key: 'center', label: '输入三角波中心', unit: 'V', min: 0.2, max: 3.1, step: 0.05, initial: 2, hint: '输入接反相端 (−)。' },
    { key: 'amplitude', label: '三角波峰值幅度', unit: 'V', min: 0.05, max: 1.5, step: 0.05, initial: 0.6, hint: '幅度过小可能无法跨过两道门槛。' },
    { key: 'noise', label: '叠加噪声峰值', unit: 'V', min: 0, max: 0.4, step: 0.01, initial: 0.03, hint: '用频率为三角波 20 倍的正弦纹波观察临界点。' },
    { key: 'period', label: '三角波周期', unit: 'ms', min: 2, max: 20, step: 1, initial: 10, hint: '观察两个周期，未模拟真实器件传播延迟。' },
    { key: 'initialHigh', label: '起始记忆状态', unit: '（0=低，1=高）', min: 0, max: 1, step: 1, initial: 1, hint: '起始输入在迟滞带内时前态决定输出，实际器件的上电状态需另查。' },
  ],
  presets: [
    { label: '正常迟滞', values: { vref: 2, rRef: 10, rFb: 100, rPull: 4.7, feedback: 1, center: 2, amplitude: 0.6, noise: 0.03, period: 10, initialHigh: 1 }, note: '输入跨过两阈值，正常每周期翻转两次。' },
    { label: 'R_FB 开路＋噪声', values: { vref: 2, rRef: 10, rFb: 100, rPull: 4.7, feedback: 0, center: 2, amplitude: 0.3, noise: 0.12, period: 10, initialHigh: 1 }, note: '门槛重合，叠加噪声可能引起反复翻转。' },
    { label: '反馈过弱', values: { vref: 2, rRef: 5, rFb: 1000, rPull: 4.7, feedback: 1, center: 2, amplitude: 0.2, noise: 0.08, period: 12, initialHigh: 1 }, note: '迟滞带窄于输入纹波，比较正常设置的翻转次数。' },
    { label: '迟滞过宽／输入不足', values: { vref: 2, rRef: 100, rFb: 10, rPull: 4.7, feedback: 1, center: 2, amplitude: 0.2, noise: 0, period: 10, initialHigh: 1 }, note: '输入无法跨过两道门槛。切换起始状态，观察带内记忆。' },
    { label: '上拉过大', values: { vref: 1.2, rRef: 10, rFb: 10, rPull: 100, feedback: 1, center: 1.2, amplitude: 0.7, noise: 0, period: 10, initialHigh: 1 }, note: '上拉被反馈支路加载，释放高态下降，需核对接收端 VIH。' },
  ],
  scope: '理想反相开漏比较器，V_PU=3.3 V，V_OL=0.1 V 为教学假定。释放高态由上拉和反馈网络联立求解，假设 V_REF 刚性、比较器无输入电流、无额外输出负载。未模拟真实输入共模、绝对最大值、失调、内部迟滞、传播延迟、上拉 RC 和灌电流引起的 VOL 变化。门槛计算不证明真实器件能在这些电平工作。0～3.3 V 仅用于本图输入越界提示，非真实额定范围。',
  formula: [
    '释放高态：I_H = (3.3 V−V_REF)/(R_PU+R_FB+R_REF)，V_OH = 3.3 V−I_H·R_PU。',
    '高→低门槛 V_TH_H = V_REF + I_H·R_REF；低→高门槛 V_TH_L = (V_REF·R_FB + V_OL·R_REF)/(R_REF+R_FB)。',
    'ΔV = V_TH_H−V_TH_L。VIN 接反相端，超过 V_TH_H 时高变低，低于 V_TH_L 时低变高，带内保持前态。',
    'R_FB 开路时两门槛都等于 V_REF，释放高态为 3.3 V（无额外负载）。恰好等于门槛时本数值模型约定保持。',
  ],
  benchCheck: '仅在已批准并符合器件输入共模及绝对额定值的低压台架上，缓慢上扫和下扫 VIN，记录 VIN、+ 端和 VOUT。用示波器查看噪声引起的异常翻转。断电核对 R_REF、R_FB、R_PU 的实际阻值与网络，考虑基准误差、输入失调、输出灌电流及接收器 VIH/VIL。',
  references: [
    { title: 'TI Inverting comparator with hysteresis（SNOA997A），反馈与门槛计算', url: 'https://www.ti.com/lit/ab/snoa997a/snoa997a.pdf' },
    { title: 'TI 有/无迟滞比较器参考设计及噪声影响', url: 'https://www.ti.com/tool/CIRCUIT060073' },
  ],
  evaluate(values) {
    const wave = comparatorWaveform(values);
    const th = wave.thresholds;
    const feedback = values.feedback >= 0.5;
    const outOfRange = wave.inputMin < 0 || wave.inputMax > PULLUP_V;
    const noFullCross = wave.inputMax <= th.high || wave.inputMin >= th.low;
    const chatter = wave.transitions > 2 * CYCLES;
    const alerts: string[] = [];
    if (!feedback) alerts.push('正反馈开路，迟滞消失');
    if (chatter) alerts.push('观察到额外翻转，检查噪声与迟滞');
    if (noFullCross) alerts.push('输入未跨过两道门槛');
    if (outOfRange) alerts.push('输入超过 0～3.3 V 教学范围');
    const status = alerts.length ? alerts.join('；') : '目前理想波形能跨越两个门槛';
    const rangeStart = Math.min(0, wave.inputMin, th.low);
    const rangeEnd = Math.max(PULLUP_V, wave.inputMax, th.high);
    const endTime = values.period * CYCLES;
    return {
      status, alert: alerts.length > 0,
      metrics: [
        { label: '上扫 · 高→低门槛', value: fmt(th.high) + ' V', detail: '输出释放高态时的同相端电压。' },
        { label: '下扫 · 低→高门槛', value: fmt(th.low) + ' V', detail: '输出低态时的同相端电压。' },
        { label: '迟滞宽度 ΔV', value: fmt(th.width * 1000) + ' mV', detail: '与输入噪声和其它误差共同决定门槛附近表现。', tone: feedback ? undefined : 'warn' },
        { label: '输出释放高态 V_OH', value: fmt(th.highOut) + ' V', detail: '反馈支路加载上拉，需核对接收端逻辑高门槛。' },
        { label: '两周期输出翻转次数', value: wave.transitions + ' 次', detail: '不含 t=0 初态调整，离散近似用于观察，不是实际时序保证。', tone: chatter || noFullCross ? 'warn' : 'good' },
        { label: '输入实际范围（模型）', value: fmt(wave.inputMin) + ' ～ ' + fmt(wave.inputMax) + ' V', detail: '包括所设纹波。超过教学范围只提示，未做钳位。', tone: outOfRange ? 'warn' : undefined },
      ],
      plots: [
        {
          title: '两周期输入、输出与当前有效门槛', xLabel: '时间', xUnit: 'ms', yUnit: 'V',
          series: [
            { label: 'VIN（含噪声）', color: 'blue', points: wave.input },
            { label: 'VOUT', color: 'green', points: wave.output },
            { label: 'V+ 当前门槛', color: 'red', points: wave.active },
            { label: 'V_TH_H', color: 'amber', points: [{ x: 0, y: th.high }, { x: endTime, y: th.high }] },
            { label: 'V_TH_L', color: 'purple', points: [{ x: 0, y: th.low }, { x: endTime, y: th.low }] },
          ],
        },
        {
          title: '理想传递曲线 · 门槛外开始的上扫与下扫', xLabel: '输入 VIN', xUnit: 'V', yUnit: 'V',
          series: [
            { label: '上扫轨迹', color: 'blue', points: [
              { x: rangeStart, y: th.highOut }, { x: th.high, y: th.highOut }, { x: th.high, y: th.lowOut }, { x: rangeEnd, y: th.lowOut },
            ] },
            { label: '下扫轨迹', color: 'purple', points: [
              { x: rangeStart, y: th.highOut }, { x: th.low, y: th.highOut }, { x: th.low, y: th.lowOut }, { x: rangeEnd, y: th.lowOut },
            ] },
          ],
        },
      ],
      labels: {
        vin: fmt(wave.inputMin) + '～' + fmt(wave.inputMax) + ' V', vref: fmt(values.vref) + ' V',
        r_ref: fmt(values.rRef) + ' kΩ', r_fb: feedback ? fmt(values.rFb) + ' kΩ' : '开路',
        r_pu: fmt(values.rPull) + ' kΩ', v_pu: PULLUP_V + ' V',
        vth_high: fmt(th.high) + ' V', vth_low: fmt(th.low) + ' V',
        vout: fmt(wave.lastHigh ? th.highOut : th.lowOut) + ' V',
        VIN: fmt(wave.inputMin) + '～' + fmt(wave.inputMax) + ' V', VREF: fmt(values.vref) + ' V',
        R_REF: fmt(values.rRef) + ' kΩ', R_FB: feedback ? fmt(values.rFb) + ' kΩ' : '开路',
        R_PU: fmt(values.rPull) + ' kΩ', V_PU: PULLUP_V + ' V',
        V_PLUS: fmt(wave.lastHigh ? th.high : th.low) + ' V',
        VTH_HIGH: fmt(th.high) + ' V', VTH_LOW: fmt(th.low) + ' V',
        VOUT: fmt(wave.lastHigh ? th.highOut : th.lowOut) + ' V', HYST: fmt(th.width * 1000) + ' mV',
      },
      explanations: [
        'VIN 接反相端；释放高态使同相端门槛较高，低态门槛较低。上、下扫的翻转电压取决于已有输出状态。',
        '当前两个门槛为 ' + fmt(th.high) + ' V 与 ' + fmt(th.low) + ' V，迟滞约 ' + fmt(th.width * 1000) +
          ' mV。迟滞带内保持前态；实际还受输入失调、噪声和传播延迟影响。',
        '保持输入设置，先改 R_FB 或模拟开路，再调整 R_PU，观察翻转次数和高电平变化。' + status +
          '。实际还需核对输出负载、输入共模及接收门槛。',
      ],
    };
  },
};

export const ATE_SIMULATIONS: SimulationModel[] = [pmu, comparator];

