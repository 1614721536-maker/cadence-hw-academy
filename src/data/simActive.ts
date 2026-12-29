import { fmt, sampledSeries, type SimulationModel, type SimulationParam, type SimulationPoint, type SimulationResult, type SimulationSeries, type SimulationValues } from './simulationTypes';

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Default missing input to the teaching example; the controls define the model envelope. */
function input(values: SimulationValues, parameters: SimulationParam[], key: string): number {
  const param = parameters.find(item => item.key === key)!;
  const value = values[key];
  return Number.isFinite(value) ? clamp(value, param.min, param.max) : param.initial;
}

function seriesAt(label: string, color: SimulationSeries['color'], times: number[], calc: (x: number) => number): SimulationSeries {
  return { label, color, points: times.map(x => ({ x, y: calc(x) })) };
}

function sortedTimes(times: number[]) {
  return Array.from(new Set(times)).sort((a, b) => a - b);
}

const mosfetParameters: SimulationParam[] = [
  { key: 'vin', label: '负载电源', unit: 'V', min: 3, max: 24, step: 1, initial: 12, hint: '提高供电时，通态电流和交越期间损耗通常增加。' },
  { key: 'load', label: '纯电阻负载 R_L', unit: 'Ω', min: 5, max: 100, step: 1, initial: 12, hint: '本例不接电机或继电器；电阻越小，开关电流越大。' },
  { key: 'vdrive', label: 'PWM 驱动高电平', unit: 'V', min: 1.8, max: 10, step: 0.1, initial: 5, hint: '假定示例管在 4.5V 驱动下有额定 R_DS(on)，低于此条件不能保证导通性能。' },
  { key: 'rg', label: '外部栅极串阻 R_G', unit: 'Ω', min: 0, max: 470, step: 1, initial: 47, hint: '与固定 25Ω 驱动器等效输出电阻串联；不等于栅源下拉。' },
  { key: 'cgate', label: '等效栅电容 C_G', unit: 'nF', min: 0.2, max: 10, step: 0.1, initial: 2, hint: '常数电容的 RC 教学模型，实际 MOS 需查 Q_g、Q_gd 和米勒区。' },
  { key: 'rds', label: '4.5V 时假设 R_DS(on)', unit: 'mΩ', min: 20, max: 200, step: 5, initial: 50, hint: '假定器件数据手册在规定栅压、电流及温度条件下的导通电阻；真实温升需另外核算。' },
  { key: 'freq', label: 'PWM 频率', unit: 'kHz', min: 1, max: 200, step: 1, initial: 20, hint: '周期越短，留给充放栅电荷的时间越少。' },
  { key: 'duty', label: '高电平占空比', unit: '%', min: 10, max: 90, step: 1, initial: 50, hint: '改变导通时间，同时影响稳态栅压高低边界。' },
];

function evaluateMosfet(values: SimulationValues): SimulationResult {
  const read = (key: string) => input(values, mosfetParameters, key);
  const vin = read('vin'), load = read('load'), drive = read('vdrive');
  const rg = read('rg'), cgate = read('cgate'), rds = read('rds') / 1000;
  const frequency = read('freq'), duty = read('duty') / 100;
  const period = 1000 / frequency; // µs
  const onTime = period * duty;
  const offTime = period - onTime;
  const tau = (rg + 25) * cgate / 1000; // µs
  const vThreshold = 1.8;
  const ratedGate = 4.5;
  const decayOn = Math.exp(-onTime / tau);
  const decayOff = Math.exp(-offTime / tau);
  // Exact periodic starting condition; even a very slow gate may never reach 0 or Vdrive.
  const vLow = drive * (-Math.expm1(-onTime / tau)) * decayOff / (-Math.expm1(-period / tau));
  const vHigh = drive + (vLow - drive) * decayOn;
  const gateAt = (time: number) => time <= onTime
    ? drive + (vLow - drive) * Math.exp(-time / tau)
    : vHigh * Math.exp(-(time - onTime) / tau);
  // Illustrative static conductance curve, not a fitted MOSFET device equation.
  // Vth merely starts conduction; only the specified gate drive reaches G_on.
  const gateToConductance = (gate: number) =>
    clamp((gate - vThreshold) / (ratedGate - vThreshold), 0, 1) ** 2 / rds;
  const currentAt = (time: number) => {
    const conductance = gateToConductance(gateAt(time));
    return vin * conductance / (1 + load * conductance);
  };
  const drainAt = (time: number) => vin - load * currentAt(time);
  const powerAt = (time: number) => drainAt(time) * currentAt(time);

  // Capture the long PWM period and potentially much shorter RC edges without losing transitions.
  const times = Array.from({ length: 161 }, (_, i) => period * i / 160);
  times.push(onTime);
  for (let i = 0; i <= 100; i++) {
    const localTime = tau * i / 25; // dense through the first four time constants
    if (localTime <= onTime) times.push(localTime);
    if (localTime <= offTime) times.push(onTime + localTime);
  }
  for (const gate of [vThreshold, ratedGate]) {
    if (gate > vLow && gate < vHigh) {
      times.push(-tau * Math.log((drive - gate) / (drive - vLow)));
      times.push(onTime + tau * Math.log(vHigh / gate));
    }
  }
  const points = sortedTimes(times);
  let energy = 0, partialEnergy = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const averagePower = (powerAt(a) + 4 * powerAt((a + b) / 2) + powerAt(b)) / 6;
    const intervalEnergy = averagePower * (b - a);
    energy += intervalEnergy;
    const gate = gateAt((a + b) / 2);
    if (gate > vThreshold && gate < ratedGate) partialEnergy += intervalEnergy;
  }
  const averageLoss = energy / period;
  const transitionLoss = partialEnergy / period;
  const reachedRatedDrive = vHigh >= ratedGate;
  const turnsOff = vLow < vThreshold;
  const vLowDisplay = Math.abs(vLow) < 1e-4 ? 0 : vLow;
  const peakCurrent = currentAt(onTime);
  const driveSeries: SimulationSeries = {
    label: 'PWM 驱动命令', color: 'blue',
    points: [{ x: 0, y: 0 }, { x: 0, y: drive }, { x: onTime, y: drive }, { x: onTime, y: 0 }, { x: period, y: 0 }],
  };
  return {
    metrics: [
      { label: '栅压稳态范围', value: fmt(vLowDisplay, 3) + '～' + fmt(vHigh, 3) + ' V', detail: '按一整个 PWM 周期内稳态充放电求解。', tone: reachedRatedDrive && turnsOff ? 'good' : 'warn' },
      { label: '栅极 τ / 10–90% 边沿', value: fmt(tau, 3) + ' / ' + fmt(Math.log(9) * tau, 3) + ' µs', detail: '完整理想阶跃的栅压边沿；实际脉冲过短时不会完成。' },
      { label: '最高漏极电流', value: fmt(peakCurrent, 3) + ' A', detail: '纯电阻负载与示例管的瞬态导通电阻共同决定此值。' },
      { label: '电阻负载压降（导通末）', value: fmt(load * peakCurrent, 3) + ' V', detail: 'V_R=I_D·R_L；与同一时刻 V_DS 相加得到电源电压。' },
      { label: 'MOS 平均损耗（估算）', value: fmt(averageLoss, 4) + ' W', detail: '一个周期积分 V_DS·I_D；不含栅驱、输出电容、体二极管和寄生损耗。' },
      { label: '过渡及未充分驱动损耗（估算）', value: fmt(transitionLoss, 4) + ' W', detail: '仅累加示意过渡区（1.8V<V_GS<4.5V）耗散，驱动不足时也会计入持续部分导通；无法替代实测开关能量。', tone: !reachedRatedDrive || !turnsOff ? 'warn' : undefined },
    ],
    plots: [
      { title: '栅极充放电与漏源电压', xLabel: '单个 PWM 周期', xUnit: 'µs', yUnit: 'V', series: [driveSeries, seriesAt('V_GS', 'green', points, gateAt), seriesAt('V_DS', 'amber', points, drainAt)] },
      { title: '漏极电流', xLabel: '时间', xUnit: 'µs', yUnit: 'A', series: [seriesAt('I_D', 'green', points, currentAt)] },
      { title: '瞬时 MOS 耗散', xLabel: '时间', xUnit: 'µs', yUnit: 'W', series: [seriesAt('P_D=V_DS·I_D', 'red', points, powerAt)] },
    ],
    explanations: [
      '高电平期间驱动器经 R_G 给栅电容充电；低电平期间反向放电。栅压是连续的，电阻性负载电流由当前沟道导通状态决定。',
      '本模型只把 1.8V 当假设阈值起点，4.5V 才进入假设的低阻区；真实 V_GS(th) 是小电流条件，低边开关须查数据手册 R_DS(on) 测试栅压、电流及温度。',
      '关断时 V_DS 接近供电，导通时 V_DS 降低。切换时电压和电流同时存在，因此积分耗散增加；栅阻、栅电容和频率改变其时间，不代表真实管子米勒平台。',
      '若使用感性负载，必须另分析续流、钳位、MOS SOA 与瞬态耐压。这个电阻负载模型不能预测实板尖峰或安全功率。',
    ],
    labels: {
      vin: fmt(vin) + ' V', vdrive: fmt(drive) + ' V PWM', rg: fmt(rg) + ' Ω',
      cgate: fmt(cgate) + ' nF', load: fmt(load) + ' Ω', rds: fmt(read('rds')) + ' mΩ @ 4.5V',
      vg: fmt(vHigh, 3) + ' V 峰值', vds: fmt(drainAt(onTime), 3) + ' V（导通末）', id: fmt(peakCurrent, 3) + ' A',
    },
    status: !reachedRatedDrive
      ? '驱动不足：栅压未达到假设 R_DS(on) 测试条件。'
      : !turnsOff ? '关断不充分：下一周期开始时栅压仍未低于假设阈值。'
        : '达到示例栅极条件并完成关断；仍需按实际器件与热设计验证。',
    alert: !reachedRatedDrive || !turnsOff,
  };
}

const opampParameters: SimulationParam[] = [
  { key: 'vcc', label: '单电源 V_CC', unit: 'V', min: 3, max: 15, step: 0.5, initial: 5, hint: '模型使用固定输出余量 0.2V（两端），真实值看具体型号和输出负载。' },
  { key: 'bias', label: '输入直流偏置', unit: 'V', min: 0.2, max: 4, step: 0.05, initial: 0.5, hint: '同相输入正弦信号的中点电压。' },
  { key: 'vin', label: '输入交流峰值', unit: 'V', min: 0.02, max: 1.5, step: 0.01, initial: 0.2, hint: '输入峰峰值为 2×此值；低于地或超过供电时应另外核实输入共模。' },
  { key: 'rf', label: '反馈电阻 R_F', unit: 'kΩ', min: 0, max: 100, step: 1, initial: 20, hint: '与到地电阻共同设定反馈系数。' },
  { key: 'rg', label: '下臂电阻 R_G', unit: 'kΩ', min: 5, max: 50, step: 1, initial: 10, hint: 'R_G 开路会改变反馈分压，不能直接沿用原增益。' },
  { key: 'freq', label: '输入频率', unit: 'kHz', min: 1, max: 200, step: 1, initial: 10, hint: '靠近或超过闭环带宽时，幅值会下降并出现相位滞后。' },
  { key: 'gbw', label: '增益带宽积 GBW', unit: 'MHz', min: 0.5, max: 20, step: 0.1, initial: 1, hint: '单主极点、电压反馈运放的近似数值，不适用于所有拓扑。' },
  { key: 'sr', label: '压摆率 SR', unit: 'V/µs', min: 0.1, max: 10, step: 0.1, initial: 0.5, hint: '大信号输出变化率上限；频率和输出幅值同时决定所需斜率。' },
];

/** Exact first-order evolution for a constant target over an interval, allowing a slew-limited segment. */
function advanceLimited(from: number, target: number, dt: number, tau: number, slew: number) {
  const distance = Math.abs(target - from);
  const direction = Math.sign(target - from);
  const linearRegionDistance = slew * tau;
  if (distance <= linearRegionDistance) return target + (from - target) * Math.exp(-dt / tau);
  const slewTime = (distance - linearRegionDistance) / slew;
  if (dt <= slewTime) return from + direction * slew * dt;
  return target - direction * linearRegionDistance * Math.exp(-(dt - slewTime) / tau);
}

function evaluateOpamp(values: SimulationValues): SimulationResult {
  const read = (key: string) => input(values, opampParameters, key);
  const vcc = read('vcc'), bias = read('bias'), amplitude = read('vin');
  const rf = read('rf'), rg = read('rg'), frequency = read('freq');
  const gbw = read('gbw'), slew = read('sr');
  const gain = 1 + rf / rg;
  const bandwidth = gbw * 1000 / gain; // kHz
  const tau = 1000 / (2 * Math.PI * bandwidth); // µs
  const period = 1000 / frequency;
  const samples = 480;
  const dt = period / samples;
  const vMin = 0.2, vMax = vcc - 0.2;
  const vinAt = (t: number) => bias + amplitude * Math.sin(2 * Math.PI * t / period);
  const targetAt = (t: number) => gain * vinAt(t);
  let voltage = clamp(gain * bias, vMin, vMax);
  // Settle the first-order trajectory before plotting one full periodic cycle.
  const warmupCycles = Math.max(8, Math.ceil(8 * tau / period));
  for (let i = 0; i < warmupCycles * samples; i++) {
    voltage = clamp(advanceLimited(voltage, targetAt((i + 0.5) * dt), dt, tau, slew), vMin, vMax);
  }
  const actual: SimulationPoint[] = [{ x: 0, y: voltage }];
  let clippedCount = 0, maxSlope = 0;
  for (let i = 0; i < samples; i++) {
    const target = targetAt((i + 0.5) * dt);
    const next = clamp(advanceLimited(voltage, target, dt, tau, slew), vMin, vMax);
    if (next >= vMax - 1e-7 || next <= vMin + 1e-7) clippedCount++;
    maxSlope = Math.max(maxSlope, Math.abs(next - voltage) / dt);
    voltage = next;
    actual.push({ x: (i + 1) * dt, y: voltage });
  }
  const actualMin = Math.min(...actual.map(p => p.y));
  const actualMax = Math.max(...actual.map(p => p.y));
  const smallSignalRatio = 1 / Math.sqrt(1 + (frequency / bandwidth) ** 2);
  const linearAmplitude = gain * amplitude * smallSignalRatio;
  const requiredSlew = 2 * Math.PI * frequency / 1000 * linearAmplitude;
  const slewWarn = requiredSlew > slew;
  const inputOutsideRails = bias - amplitude < 0 || bias + amplitude > vcc;
  const violatesOutputSwing = clippedCount > 0;
  let status = '在示例输入/输出范围内；一阶闭环模型正常。';
  if (frequency >= bandwidth) status = '输入达到或超过小信号闭环带宽，幅值明显下降。';
  if (slewWarn) status = '线性目标所需输出斜率超过 SR，大信号波形受限。';
  if (violatesOutputSwing) status = '受示例供电摆幅限制，输出出现削顶；虚短近似不再成立。';
  if (inputOutsideRails) status = '输入已经超出供电轨；仅展示数学模型，实际输入保护和共模范围必须另核。';
  return {
    metrics: [
      { label: '低频闭环增益', value: fmt(gain, 3) + ' V/V', detail: '理想负反馈的增益为 1+R_F/R_G。' },
      { label: '近似小信号闭环带宽', value: fmt(bandwidth, 2) + ' kHz', detail: 'GBW/A_v；单主极点近似。' },
      { label: '无动态限制的目标输出范围', value: fmt(gain * (bias - amplitude), 3) + '～' + fmt(gain * (bias + amplitude), 3) + ' V', detail: '若目标超出输出摆幅，等比例放大公式不能直接确定实际输出。' },
      { label: '模型输出范围', value: fmt(actualMin, 3) + '～' + fmt(actualMax, 3) + ' V', detail: '同时考虑闭环时间常数、压摆率和假设的供电摆幅。', tone: violatesOutputSwing ? 'warn' : 'good' },
      { label: '小信号幅值比与相位滞后', value: fmt(smallSignalRatio * 100, 1) + '% / ' + fmt(Math.atan(frequency / bandwidth) * 180 / Math.PI, 1) + '°', detail: '仅线性近似；发生削顶/压摆失真时不能当作真实正弦幅相。' },
      { label: '所需 / 模型最大输出斜率', value: fmt(requiredSlew, 3) + ' / ' + fmt(maxSlope, 3) + ' V/µs', detail: '先按线性衰减后的正弦幅值计算 2πfA，再对比实际模型最大斜率与 SR。', tone: slewWarn ? 'warn' : undefined },
    ],
    plots: [
      { title: '同相输入与反馈采样电压', xLabel: '时间', xUnit: 'µs', yUnit: 'V', series: [sampledSeries('V_IN+', 'blue', 0, period, vinAt, samples), { label: 'V_IN−=V_OUT/A_v', color: 'purple', points: actual.map(p => ({ x: p.x, y: p.y / gain })) }] },
      { title: '目标输出与带宽/摆幅/SR 受限输出', xLabel: '时间', xUnit: 'µs', yUnit: 'V', series: [sampledSeries('理想低频目标', 'blue', 0, period, targetAt, samples), { label: '受限模型 V_OUT', color: 'green', points: actual }, { label: '上摆幅', color: 'amber', points: [{ x: 0, y: vMax }, { x: period, y: vMax }] }, { label: '下摆幅', color: 'amber', points: [{ x: 0, y: vMin }, { x: period, y: vMin }] }] },
    ],
    explanations: [
      '当输入共模、输出摆幅和动态条件均满足时，负反馈促使 V_IN− 接近 V_IN+。R_F 与 R_G 将输出按比例分压，决定同相放大倍数。',
      '升高增益会减小反馈系数，也会降低单主极点近似的闭环带宽；输入频率接近带宽时，反相端不再紧跟同相端。',
      '供电轨附近无法继续输出所需电压时出现削顶。大信号变化太快时，达到 SR 限制的区段更接近斜线；输出器件实际摆幅、共模范围、负载能力、失真和稳定性要查手册。',
      '当前时间模型用分段的一阶响应 dV_OUT/dt=(A_v·V_IN−V_OUT)/τ，限制斜率与电压范围。未模拟多极点、饱和恢复、噪声、输入保护和实际电流限制。',
    ],
    labels: {
      vcc: '+' + fmt(vcc) + ' V', vin: fmt(bias) + ' ± ' + fmt(amplitude) + ' V',
      rf: fmt(rf) + ' kΩ', rg: fmt(rg) + ' kΩ', gain: '×' + fmt(gain, 3),
      vout: fmt(actualMin, 2) + '～' + fmt(actualMax, 2) + ' V', vminus: 'V_OUT/' + fmt(gain, 3),
    },
    status,
    alert: inputOutsideRails || violatesOutputSwing || slewWarn || frequency >= bandwidth,
  };
}

const buckParameters: SimulationParam[] = [
  { key: 'vin', label: '输入电压', unit: 'V', min: 5, max: 24, step: 0.5, initial: 12, hint: '本例为理想非同步 Buck，输入电压为恒定直流值。' },
  { key: 'duty', label: '导通占空比', unit: '%', min: 10, max: 90, step: 0.5, initial: 42, hint: '固定开环占空比（步长 0.5%，可设 27.5% 对应 12V→3.3V）；没有反馈控制器，DCM 时输出不一定等于 D·V_IN。' },
  { key: 'freq', label: '开关频率', unit: 'kHz', min: 50, max: 1000, step: 10, initial: 500, hint: '频率越高，给定电感下的电流纹波通常更小。' },
  { key: 'L', label: '储能电感 L', unit: 'µH', min: 2, max: 100, step: 0.5, initial: 22, hint: '只有在电感未饱和且电感量有效时才适用。' },
  { key: 'C', label: '输出电容 C', unit: 'µF', min: 10, max: 470, step: 1, initial: 47, hint: '只计算理想电容充放电纹波；实际有效容值及 ESR/ESL 另算。' },
  { key: 'load', label: '电阻负载 R', unit: 'Ω', min: 1, max: 200, step: 0.05, initial: 5, hint: '步长 0.05 Ω（可设 1.65 Ω 对应 3.3V/2A）；增大 R 减轻负载，电流谷值降到零时进入断续导通。' },
];

interface BuckSegment {
  start: number;
  duration: number;
  initialCurrent: number;
  slope: number;
  switchNode: number;
}

function evaluateBuck(values: SimulationValues): SimulationResult {
  const read = (key: string) => input(values, buckParameters, key);
  const vin = read('vin'), duty = read('duty') / 100, frequency = read('freq');
  const inductance = read('L'), capacitance = read('C'), load = read('load');
  const period = 1000 / frequency; // µs
  const onTime = duty * period;
  const ccmVout = duty * vin;
  const ccmCurrent = ccmVout / load;
  const ccmRipple = (vin - ccmVout) * onTime / inductance;
  const candidateValley = ccmCurrent - ccmRipple / 2;
  const tolerance = 1e-10;
  const dcm = candidateValley < -tolerance;
  const boundary = Math.abs(candidateValley) <= tolerance;
  // Ideal DCM gain for fixed duty, constant load and small voltage ripple (TI SLVA057).
  const k = 2 * inductance / (load * period);
  const meanVout = dcm ? vin * 2 / (1 + Math.sqrt(1 + 4 * k / (duty * duty))) : ccmVout;
  const outputCurrent = meanVout / load;
  const valley = dcm || boundary ? 0 : candidateValley;
  const peak = valley + (vin - meanVout) * onTime / inductance;
  const diodeTime = dcm ? clamp(peak * inductance / meanVout, 0, period - onTime) : period - onTime;
  const segments: BuckSegment[] = [
    { start: 0, duration: onTime, initialCurrent: valley, slope: (vin - meanVout) / inductance, switchNode: vin },
    { start: onTime, duration: diodeTime, initialCurrent: peak, slope: -meanVout / inductance, switchNode: 0 },
  ];
  const idleTime = period - onTime - diodeTime;
  if (dcm && idleTime > tolerance) {
    segments.push({ start: onTime + diodeTime, duration: idleTime, initialCurrent: 0, slope: 0, switchNode: meanVout });
  }
  const segmentAt = (t: number) => segments.find(seg => t <= seg.start + seg.duration + tolerance) ?? segments[segments.length - 1];
  const inductorAt = (t: number) => {
    const seg = segmentAt(t);
    return Math.max(0, seg.initialCurrent + seg.slope * clamp(t - seg.start, 0, seg.duration));
  };
  // Integrate capacitor current i_C=i_L−I_out, preserving charge balance and zero-mean ripple.
  const startingCharge: number[] = [];
  let charge = 0, chargeArea = 0;
  for (const seg of segments) {
    const dt = seg.duration;
    const initialCapCurrent = seg.initialCurrent - outputCurrent;
    startingCharge.push(charge);
    chargeArea += charge * dt + initialCapCurrent * dt * dt / 2 + seg.slope * dt ** 3 / 6;
    charge += initialCapCurrent * dt + seg.slope * dt * dt / 2;
  }
  const meanCharge = chargeArea / period;
  const rippleAt = (t: number) => {
    const seg = segmentAt(t);
    const dt = clamp(t - seg.start, 0, seg.duration);
    const localCharge = startingCharge[segments.indexOf(seg)] + (seg.initialCurrent - outputCurrent) * dt + seg.slope * dt * dt / 2;
    return (localCharge - meanCharge) / capacitance;
  };
  const times = Array.from({ length: 241 }, (_, i) => period * i / 240);
  for (const seg of segments) {
    times.push(seg.start, seg.start + seg.duration);
    if (seg.slope !== 0) {
      const extremum = (outputCurrent - seg.initialCurrent) / seg.slope;
      if (extremum > 0 && extremum < seg.duration) times.push(seg.start + extremum);
    }
  }
  const points = sortedTimes(times);
  const rippleValues = points.map(rippleAt);
  const ripplePP = Math.max(...rippleValues) - Math.min(...rippleValues);
  const excessiveRipple = ripplePP > 0.1 * meanVout;
  const swPoints: SimulationPoint[] = [];
  for (const seg of segments) {
    swPoints.push({ x: seg.start, y: seg.switchNode }, { x: seg.start + seg.duration, y: seg.switchNode });
  }
  const mode = dcm ? 'DCM' : boundary ? 'BCM（临界）' : 'CCM';
  let status = 'CCM 连续导通：理想稳态 V_OUT≈D·V_IN。';
  if (dcm) status = 'DCM：电感电流存在归零区间。已切换到理想 DCM 开环模型，V_OUT 不再等于 D·V_IN。';
  else if (boundary) status = '临界导通：谷值恰为零，负载稍减即进入 DCM。';
  if (excessiveRipple) status += ' 电容估计纹波超出平均输出的10%，小纹波近似不可靠。';
  return {
    metrics: [
      { label: '导通模式', value: mode, detail: '按固定占空比的 CCM 候选谷值判断，候选谷值为 ' + fmt(candidateValley, 4) + ' A。', tone: dcm || boundary ? 'warn' : 'good' },
      { label: '平均输出电压（理想近似）', value: fmt(meanVout, 4) + ' V', detail: dcm ? '按 DCM 增益公式，包含 R、L、f、D；不能直接使用 CCM 的乘积关系。' : '由一个周期的电感伏秒平衡得到。', tone: excessiveRipple ? 'warn' : undefined },
      { label: '平均负载电流', value: fmt(outputCurrent, 4) + ' A', detail: '稳态电容平均电流为零。I_LOAD≈V_OUT/R。' },
      { label: '电感谷值 / 峰值', value: fmt(valley, 4) + ' / ' + fmt(peak, 4) + ' A', detail: '峰值减谷值即纹波；实际需结合电感饱和电流、温升和控制器限流。' },
      { label: '电感电流峰峰值', value: fmt(peak - valley, 4) + ' A', detail: '导通时斜率 (VIN−VOUT)/L，续流时斜率 −VOUT/L。' },
      { label: '电容纹波（无 ESR）', value: fmt(ripplePP * 1000, 3) + ' mVpp', detail: '按电容电流积分，未计 ESR、ESL 与负载波动。理想 CCM 可用 ΔIL/(8fC) 交叉核算。', tone: excessiveRipple ? 'warn' : undefined },
    ],
    plots: [
      { title: '电感电流与负载电流', xLabel: '开关周期', xUnit: 'µs', yUnit: 'A', series: [seriesAt('I_L', 'green', points, inductorAt), { label: 'I_LOAD 平均值', color: 'blue', points: [{ x: 0, y: outputCurrent }, { x: period, y: outputCurrent }] }] },
      { title: '开关节点 SW（理想）', xLabel: '时间', xUnit: 'µs', yUnit: 'V', series: [{ label: 'V_SW', color: 'amber', points: swPoints }] },
      { title: '输出电容纹波（相对平均 V_OUT）', xLabel: '时间', xUnit: 'µs', yUnit: 'mV', series: [seriesAt('V_OUT−平均值', 'purple', points, t => 1000 * rippleAt(t))] },
    ],
    explanations: [
      '开关导通时，电流从 V_IN 经开关和 L 到负载；理想 SW=V_IN，电感电流以 (V_IN−V_OUT)/L 增长。开关关断且电感仍有正电流时，续流二极管从地回到 SW，电感以 −V_OUT/L 降流。',
      '理想 CCM 用电感伏秒平衡得到 V_OUT=D·V_IN，再由负载确定平均电流。谷值必须始终为正。若算出负谷值，非同步拓扑的二极管会阻止反向续流，需使用 DCM 方程。',
      dcm ? '在 DCM 的零电流区，二极管和开关都截止，本理想模型以 V_SW≈V_OUT 表示零电感压差；实板浮置节点常受寄生电容和振铃影响。' : '此示例中续流区持续到周期结束，SW 在理想导通与续流电位间切换。',
      '电容电流为电感电流减去负载电流，积分得到相对平均输出的纹波。实际输出还取决于闭环反馈、最小导通时间、限流、二极管压降、ESR/ESL、磁芯损耗和布线寄生。',
    ],
    labels: {
      vin: fmt(vin) + ' V', duty: fmt(duty * 100, 1) + '%', freq: fmt(frequency) + ' kHz',
      L: fmt(inductance) + ' µH', C: fmt(capacitance) + ' µF',
      l: fmt(inductance) + ' µH', c: fmt(capacitance) + ' µF', load: fmt(load) + ' Ω',
      vout: (excessiveRipple ? '近似 ' : '') + fmt(meanVout, 3) + ' V', il: fmt(valley, 3) + '～' + fmt(peak, 3) + ' A',
      sw: dcm ? 'VIN / 0 / VOUT' : 'VIN / 0V', mode,
    },
    status,
    alert: dcm || boundary || excessiveRipple,
  };
}

export const ACTIVE_SIMULATIONS: SimulationModel[] = [
  {
    id: 'mosfet',
    title: 'NMOS 低边开关与栅极充放电',
    summary: '调节驱动栅压、栅阻和 PWM，占空比及栅电容；对照门极电压、漏极电流、V_DS 与过渡耗散。',
    category: '晶体管与驱动',
    circuitIds: ['nmos-lowside', 'halfbridge-bootstrap'],
    lessonIds: ['s0-2', 's0-f4', 's5-1'],
    parameters: mosfetParameters,
    presets: [
      { label: '正常驱动', values: { vdrive: 5, rg: 47, cgate: 2, freq: 20, duty: 50 }, note: '观察栅极到达假设低阻区、关断回到低电平的周期。' },
      { label: '3.3V 驱动不足', values: { vdrive: 3.3, rg: 47, cgate: 2, freq: 20, duty: 50 }, note: '该假设器件未满足额定低阻测试条件；不要把过阈值等同于充分导通。' },
      { label: '慢栅极 + 高频', values: { vdrive: 5, rg: 470, cgate: 10, freq: 200, duty: 50 }, note: '周期变短且栅时间常数变大，观察无法完成充放电与周期平均耗散。' },
    ],
    scope: '电阻性负载、理想 PWM 命令、固定25Ω驱动器输出电阻、定值等效栅电容、示意沟道电导，不含米勒电荷平台、真实器件转移特性、体二极管、寄生、温升与感性负载。不能以模拟值替代真实 MOS 数据手册或实板功耗校核。',
    formula: [
      'τ=(R_G+25Ω)·C_G；完整阶跃的 10–90% 栅压边沿≈ln(9)·τ。',
      '高段 V_G(t)=V_DRV+(V_G,0−V_DRV)e^(−t/τ)，低段 V_G(t)=V_G,peak·e^(−t/τ)；以周期边界相同求稳态。',
      '示意电导 G=clamp[(V_GS−1.8)/(4.5−1.8),0,1]²/R_DS(on)，I_D=V_IN·G/(1+R_L·G)，V_DS=V_IN−I_D·R_L。',
      '平均沟道损耗 P_D=(1/T)∫V_DS·I_D dt；只在示意部分导通区间的积分用于展示过渡/未充分驱动耗散。',
    ],
    benchCheck: '选低压限流的纯电阻负载与已核实驱动条件的 MOSFET，先算稳态电流和电阻功耗，再测 V_GS（参考源极）、V_DS 和电流边沿。断电后切换栅阻。感性负载和高压开关另查保护、差分探头及器件 SOA。',
    references: [{ title: 'TI：驱动器、电荷、栅极电阻与开关损耗', url: 'https://www.ti.com/document-viewer/lit/html/SSZTCI5/GUID-EF12166F-4A6D-479E-9690-E3235A3309F4' }],
    evaluate: evaluateMosfet,
  },
  {
    id: 'opamp',
    title: '同相运放：闭环增益、带宽与削顶失真',
    summary: '改变反馈电阻、供电、幅值、频率、GBW 与压摆率，观察实际模型输出如何偏离低频目标。',
    category: '模拟信号链',
    circuitIds: ['opamp-amp-buffer'],
    lessonIds: ['s0-f5', 's5-1'],
    parameters: opampParameters,
    presets: [
      { label: '线性放大', values: { vcc: 5, bias: 0.5, vin: 0.2, rf: 20, rg: 10, freq: 10, gbw: 1, sr: 0.5 }, note: '低频目标与受限输出接近，反馈端跟随输入。' },
      { label: '输出削顶', values: { vcc: 5, bias: 0.8, vin: 0.4, rf: 70, rg: 10, freq: 10, gbw: 5, sr: 5 }, note: '供电只有5V，却要求较高输出。增益计算不能绕过输出摆幅。' },
      { label: '带宽不足', values: { vcc: 10, bias: 0.4, vin: 0.2, rf: 90, rg: 10, freq: 180, gbw: 0.5, sr: 10 }, note: '输入频率超出闭环带宽，幅值衰减并滞后。' },
      { label: '压摆率限制', values: { vcc: 10, bias: 1, vin: 0.5, rf: 30, rg: 10, freq: 150, gbw: 20, sr: 0.2 }, note: '单主极点小信号带宽足够，但输出变化率远低于所需正弦斜率。' },
    ],
    scope: '单电源、假设轨内可用输出范围0.2V～(V_CC−0.2V)，单主极点电压反馈模型，硬限制 SR；输入共模只检查是否越过供电轨，任何真实运放还需查其手册。没有多极点相位裕量、恢复、失调、噪声或输出负载模型。',
    formula: ['A_v=1+R_F/R_G，V_−≈V_OUT/A_v（理想反馈分压）。', 'f_CL≈GBW/A_v，τ=1/(2πf_CL)，线性正弦幅值比≈1/√[1+(f/f_CL)²]。', 'dV_OUT/dt=(A_v·V_IN−V_OUT)/τ，并将斜率限制在 ±SR、输出限制在假定轨内。', '线性正弦所需压摆率≈2πf·V_OUT,peak。'],
    benchCheck: '按实际手册核对输入共模、输出摆幅和供电条件。在低压模拟板上从小幅度正弦信号开始，用同一参考地观察同相输入和输出。逐渐改变频率与幅值，区别带宽衰减、压摆率限制和供电削顶。',
    references: [
      { title: 'TI：闭环电压反馈及增益带宽关系', url: 'https://www.ti.com/document-viewer/lit/html/SSZTBU8/GUID-8FCBFCEF-E312-4D3F-9CDF-AD8A1A190D9F' },
      { title: 'TI SNOA852：运放压摆率受限的响应', url: 'https://www.ti.com/lit/an/snoa852/snoa852.pdf' },
    ],
    evaluate: evaluateOpamp,
  },
  {
    id: 'buck',
    title: '理想 Buck：电感电流、开关节点与 CCM/DCM',
    summary: '改变占空比、L、C、频率和负载，观察导通与续流回路、电感是否归零，并比较两种导通模式。',
    category: '开关电源',
    circuitIds: ['buck-basic'],
    lessonIds: ['s0-3', 's0-f3', 's5-1'],
    parameters: buckParameters,
    presets: [
      { label: '连续导通', values: { vin: 12, duty: 42, freq: 500, L: 22, C: 47, load: 5 }, note: '电感谷值大于零；V_OUT≈D·V_IN。' },
      { label: '跟随课件（12V→3.3V/2A）', values: { vin: 12, duty: 27.5, freq: 500, L: 10, C: 44, load: 1.65 }, note: '对应核心电路 Buck 课件（12V→3.3V、500kHz、10µH、2A）：理想 CCM 复现 3.30 V、2.00 A、0.479 A 峰峰值与 2.24 A 峰值。' },
      { label: '轻载进入 DCM', values: { vin: 12, duty: 42, freq: 500, L: 22, C: 47, load: 100 }, note: '减轻负载后电感电流归零；理想固定占空比下 V_OUT 会改变。' },
      { label: '小电感、高纹波', values: { vin: 12, duty: 42, freq: 100, L: 4, C: 10, load: 5 }, note: '观察较大峰值和输出纹波；小纹波假设可能不再适合。' },
    ],
    scope: '固定占空比、理想非同步 Buck，稳态纯电阻负载与不饱和线性 L。以恒定平均输出近似计算电感电流，再从电容电流积分小信号纹波；不含实际反馈环、器件压降、开关损耗、ESR/ESL 或启动/负载阶跃，DCM 浮置 SW 的实际振铃未建模。',
    formula: [
      'CCM：V_O=D·V_IN，I_O=V_O/R，ΔI_L=(V_IN−V_O)·D·T/L；须检查 I_O−ΔI_L/2>0。',
      'DCM：令 K=2L/(R·T)，理想固定占空比时 V_O=2·V_IN/(1+√(1+4K/D²))。',
      '导通电流斜率=(V_IN−V_O)/L，续流斜率=−V_O/L；DCM 二极管截止后 I_L=0。',
      'I_C=I_L−I_O，Δv_C=(1/C)∫I_C dt。CCM 理想纹波峰峰值≈ΔI_L/(8·f·C)。',
    ],
    benchCheck: '优先使用原厂已知低压非同步 Buck 评估板或已有波形。核对负载与限流后，在允许测量条件下比较 SW、输出纹波和电感电流；浮动节点必须按仪器额定范围选适当探头。不可由理想波形直接确定真实闭环设定值和安全温升。',
    references: [{ title: 'TI SLVA057：Buck 功率级的 CCM 与 DCM 稳态分析', url: 'https://www.ti.com/lit/an/slva057/slva057.pdf' }],
    evaluate: evaluateBuck,
  },
];

