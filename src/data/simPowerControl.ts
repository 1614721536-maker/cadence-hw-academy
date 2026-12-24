import {
  fmt,
  type SimulationModel,
  type SimulationParam,
  type SimulationPoint,
  type SimulationResult,
  type SimulationValues,
} from './simulationTypes';

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function input(values: SimulationValues, parameters: SimulationParam[], key: string): number {
  const param = parameters.find(item => item.key === key)!;
  const value = values[key];
  return Number.isFinite(value) ? clamp(value, param.min, param.max) : param.initial;
}

/* ============================================================================
 * 1. Buck 闭环反馈与负载阶跃瞬态（状态空间平均模型）
 * ============================================================================ */
const buckLoopParams: SimulationParam[] = [
  { key: 'vin', label: '输入母线 V_IN', unit: 'V', min: 6, max: 36, step: 0.5, initial: 12, hint: '稳态占空比 D ≈ V_OUT / V_IN；输入必须高于设定输出。' },
  { key: 'vref', label: '内部基准 V_REF', unit: 'V', min: 0.6, max: 1.25, step: 0.05, initial: 0.8, hint: '换芯片时必须按新数据手册核对 V_REF，不能直接沿用旧分压。' },
  { key: 'rTop', label: '反馈上臂 R_TOP', unit: 'kΩ', min: 5, max: 100, step: 0.25, initial: 31.25, hint: 'V_SET = V_REF × (1 + R_TOP / R_BOT)；增大上臂抬高目标输出。' },
  { key: 'rBot', label: '反馈下臂 R_BOT', unit: 'kΩ', min: 5, max: 50, step: 0.5, initial: 10, hint: '增大下臂降低目标输出；R_TOP 开路时由 R_BOT 把 FB 拉低。' },
  { key: 'l', label: '功率电感 L', unit: 'µH', min: 2.2, max: 47, step: 0.2, initial: 10, hint: '电感越大稳态纹波越小，但负载阶跃时的电感电流变化斜率 (V_IN−V_OUT)/L 越慢。' },
  { key: 'c', label: '有效输出电容 C_OUT', unit: 'µF', min: 10, max: 470, step: 5, initial: 45, hint: '请代入直流偏压后的有效容值而非标称容值；容值越大下冲越浅。' },
  { key: 'esr', label: '输出电容 ESR', unit: 'mΩ', min: 2, max: 150, step: 2, initial: 10, hint: '负载突增瞬间先产生 ΔI × ESR 垂直台阶压降，再由环路恢复。' },
  { key: 'iBase', label: '基础负载 I_BASE', unit: 'A', min: 0.1, max: 3, step: 0.1, initial: 0.5, hint: 't < 100 µs 与 t ≥ 350 µs 时的稳态负载电流。' },
  { key: 'iStep', label: '阶跃增量 ΔI_LOAD', unit: 'A', min: 0, max: 3, step: 0.1, initial: 1.5, hint: 't = 100 µs 施加正向阶跃、t = 350 µs 卸载恢复。' },
  { key: 'bw', label: '闭环带宽 f_c', unit: 'kHz', min: 5, max: 100, step: 5, initial: 35, hint: '等效电流模式闭环穿越频率（通常取开关频率的 1/10~1/5）。' },
  { key: 'damp', label: '环路阻尼 ζ', unit: '', min: 0.15, max: 1.4, step: 0.05, initial: 0.7, hint: 'ζ≈0.7 对应约 65° 相位裕度；ζ<0.3 补偿不足产生明显振铃。' },
  { key: 'iLim', label: '平均限流 I_LIM', unit: 'A', min: 1, max: 6, step: 0.2, initial: 3.5, hint: '负载超过 I_LIM 后电感电流被钳位，输出电压同步跌落。' },
  { key: 'fault', label: '教学故障 (0正常/1上臂开/2欠阻尼/3高ESR)', unit: '', min: 0, max: 3, step: 1, initial: 0, hint: '仅作离线模型推演，严禁实板断开反馈或人为短路。' },
];

function evaluateBuckLoop(values: SimulationValues): SimulationResult {
  const read = (k: string) => input(values, buckLoopParams, k);
  const vin = read('vin');
  const vref = read('vref');
  const rTop = read('rTop');
  const rBot = read('rBot');
  const L = read('l') * 1e-6;
  const fault = Math.round(read('fault'));
  const C = (fault === 3 ? Math.max(5, read('c') * 0.25) : read('c')) * 1e-6;
  const esr = (fault === 3 ? read('esr') * 5 : read('esr')) * 1e-3;
  const iBase = read('iBase');
  const iStep = read('iStep');
  const fc = read('bw') * 1e3;
  const zeta = fault === 2 ? 0.16 : read('damp');
  const iLim = read('iLim');

  const vSet = vref * (1 + rTop / rBot);
  const vMaxRail = vin * 0.95;
  const dropout = vSet > vMaxRail;
  const targetEff = Math.min(vSet, vMaxRail);
  const fbRatio = rBot / (rTop + rBot);
  const dSteady = clamp(targetEff / vin, 0.02, 0.95);

  // Outer voltage-loop PI gains matched to target crossover ω_c and damping ζ for averaged CMC plant
  const wc = 2 * Math.PI * fc;
  const kp = 2 * zeta * wc * C;
  const ki = wc * wc * C;
  const tauInner = Math.max(0.4e-6, 1 / (8 * wc));

  const tTotal = 600e-6; // 600 µs
  const steps = 1200; // dt = 0.5 µs (strictly within RK4 stability bound)
  const dt = tTotal / steps;

  const loadAt = (t: number) => (t >= 100e-6 && t < 350e-6 ? iBase + iStep : iBase);

  // Initial steady state at t = 0
  let vC = targetEff;
  let iL = Math.min(iBase, iLim);
  let iInt = iL;
  if (iBase > iLim) {
    // Overload droop estimate using equivalent load resistance R_eq = vSet / iBase
    const rEq = Math.max(0.2, vSet / iBase);
    vC = Math.min(targetEff, iLim * rEq);
  }

  const vOutPts: SimulationPoint[] = [];
  const vSetPts: SimulationPoint[] = [];
  const iLPts: SimulationPoint[] = [];
  const iLoadPts: SimulationPoint[] = [];

  let minDuringStep = Infinity;
  let maxDuringUnload = -Infinity;
  let maxVout = -Infinity;
  let hitLimit = false;
  let hitOvp = false;

  const deriv = (t: number, stVc: number, stIl: number, stInt: number) => {
    const iLd = loadAt(t);
    const vOutRaw = clamp(stVc + esr * (stIl - iLd), 0, vMaxRail * 1.08);
    // In fault=1 (R_TOP open), R_BOT pulls FB to 0 V after t >= 80 µs
    const fbOpenActive = fault === 1 && t >= 80e-6;
    const vFb = fbOpenActive ? 0 : vOutRaw * fbRatio;
    const vErr = (vref - vFb) / fbRatio; // referred to output voltage
    const iCmd = clamp(stInt + kp * vErr, 0, iLim);

    // Physical inductor volt-second slew limits
    const maxSlew = (vMaxRail - vOutRaw) / L;
    const minSlew = -Math.max(0.05, vOutRaw) / L;
    const rawDiDt = (iCmd - stIl) / tauInner;
    let diDt = clamp(rawDiDt, minSlew, maxSlew);
    if (stIl >= iLim && diDt > 0) diDt = 0;
    if (stIl <= 0 && diDt < 0) diDt = 0;

    // Anti-windup integrator
    let dIntDt = ki * vErr;
    if ((iCmd >= iLim && dIntDt > 0) || (iCmd <= 0 && dIntDt < 0)) dIntDt = 0;

    const dVcDt = (stIl - iLd) / C;
    return { dVcDt, diDt, dIntDt, vOutRaw, iLd };
  };

  const stride = 4; // 301 plotted points
  for (let idx = 0; idx <= steps; idx++) {
    const t = idx * dt;
    const iLd = loadAt(t);
    const vOut = clamp(vC + esr * (iL - iLd), 0, vMaxRail);
    if (iL >= iLim - 1e-3) hitLimit = true;
    if (vOut > vSet * 1.15 && !dropout) hitOvp = true;
    if (vOut > maxVout) maxVout = vOut;
    if (t >= 100e-6 && t < 350e-6 && vOut < minDuringStep) minDuringStep = vOut;
    if (t >= 350e-6 && vOut > maxDuringUnload) maxDuringUnload = vOut;

    if (idx % stride === 0) {
      const tUs = Number((t * 1e6).toFixed(2));
      vOutPts.push({ x: tUs, y: vOut });
      vSetPts.push({ x: tUs, y: vSet });
      iLPts.push({ x: tUs, y: iL });
      iLoadPts.push({ x: tUs, y: iLd });
    }

    if (idx < steps) {
      const k1 = deriv(t, vC, iL, iInt);
      const k2 = deriv(t + dt / 2, vC + (dt / 2) * k1.dVcDt, iL + (dt / 2) * k1.diDt, iInt + (dt / 2) * k1.dIntDt);
      const k3 = deriv(t + dt / 2, vC + (dt / 2) * k2.dVcDt, iL + (dt / 2) * k2.diDt, iInt + (dt / 2) * k2.dIntDt);
      const k4 = deriv(t + dt, vC + dt * k3.dVcDt, iL + dt * k3.diDt, iInt + dt * k3.dIntDt);
      vC = clamp(vC + (dt / 6) * (k1.dVcDt + 2 * k2.dVcDt + 2 * k3.dVcDt + k4.dVcDt), 0, vMaxRail);
      iL = clamp(iL + (dt / 6) * (k1.diDt + 2 * k2.diDt + 2 * k3.diDt + k4.diDt), 0, iLim);
      iInt = clamp(iInt + (dt / 6) * (k1.dIntDt + 2 * k2.dIntDt + 2 * k3.dIntDt + k4.dIntDt), 0, iLim);
    }
  }

  const undershootMv = Math.max(0, (targetEff - minDuringStep) * 1000);
  const overshootMv = Math.max(0, (maxDuringUnload - targetEff) * 1000);
  const esrJumpMv = iStep * esr * 1000;
  const maxSlewAUs = Math.max(0, (vMaxRail - targetEff) / L / 1e6);

  const alert = fault === 1 || fault === 2 || fault === 3 || dropout || hitLimit || hitOvp || undershootMv > targetEff * 80;
  const status = fault === 1
    ? '严重过压告警（模拟 R_TOP 开路）：FB 被 R_BOT 拉至 0 V，闭环把占空比推满上限，输出飙升至 ' + fmt(maxVout, 2) + ' V！'
    : dropout
      ? '输入余量不足：目标 ' + fmt(vSet, 2) + ' V 超过最大占空比输出 ' + fmt(vMaxRail, 2) + ' V，退出稳压。'
      : hitLimit
        ? '触发限流钳位：峰值负载 ' + fmt(iBase + iStep, 2) + ' A 触及 I_LIM=' + fmt(iLim, 2) + ' A，输出电压随之跌落。'
        : fault === 2 || zeta < 0.35
          ? '环路相位裕度不足（欠阻尼 ζ=' + fmt(zeta, 2) + '）：负载阶跃激发持续振铃，须重调 COMP 补偿网络。'
          : fault === 3
            ? '输出电容失容/高 ESR（教学模拟）：ESR 瞬态台阶与下冲显著恶化至 ' + fmt(undershootMv, 1) + ' mV。'
            : '闭环稳压正常：目标 ' + fmt(vSet, 2) + ' V，加载下冲 ' + fmt(undershootMv, 1) + ' mV，卸载过冲 ' + fmt(overshootMv, 1) + ' mV。';

  return {
    metrics: [
      { label: '设定目标 V_SET', value: fmt(vSet, 3) + ' V', detail: 'V_REF×(1+R_TOP/R_BOT)，理想占空比 D≈' + fmt(dSteady * 100, 1) + '%。', tone: dropout || hitOvp ? 'warn' : 'good' },
      { label: '加载最大下冲', value: fmt(undershootMv, 1) + ' mV', detail: '含 ESR 瞬态台阶 ' + fmt(esrJumpMv, 1) + ' mV 与电感斜率追赶缺口。', tone: undershootMv > targetEff * 50 ? 'warn' : 'good' },
      { label: '卸载最大过冲', value: fmt(overshootMv, 1) + ' mV', detail: 't=350 µs 突卸负载时电感余能充入 C_OUT 引起抬升。', tone: overshootMv > targetEff * 50 ? 'warn' : undefined },
      { label: '电感最大爬坡斜率', value: fmt(maxSlewAUs, 2) + ' A/µs', detail: '(0.95·V_IN − V_OUT) / L；电感过大拖慢阶跃响应。' },
      { label: '有效输出电容 / ESR', value: fmt(C * 1e6, 1) + ' µF / ' + fmt(esr * 1e3, 0) + ' mΩ', detail: 'C_OUT 决定储能缺口，ESR 决定阶跃初始垂直跳变。', tone: fault === 3 ? 'warn' : undefined },
      { label: '峰值输出电压', value: fmt(maxVout, 2) + ' V', detail: fault === 1 ? 'R_TOP 开路导致失控冲高（模拟教学，切勿实板开路反馈）。' : '全程最高瞬态电压，须低于后级芯片绝对耐压。', tone: hitOvp ? 'warn' : undefined },
    ],
    plots: [
      {
        title: 'Buck 闭环输出电压负载阶跃响应（t=100 µs 加载，350 µs 卸载）',
        xLabel: '时间', xUnit: 'µs', yUnit: 'V',
        series: [
          { label: 'V_OUT (平均)', color: 'green', points: vOutPts },
          { label: '设定 V_SET', color: 'blue', points: vSetPts },
        ],
      },
      {
        title: '电感平均电流与阶跃负载电流',
        xLabel: '时间', xUnit: 'µs', yUnit: 'A',
        series: [
          { label: '电感平均电流 I_L', color: 'amber', points: iLPts },
          { label: '负载电流 I_LOAD', color: 'purple', points: iLoadPts },
        ],
      },
    ],
    explanations: [
      '采用状态空间平均电流模式闭环模型：负载在 100 µs 突增 ΔI_LOAD 时，电感电流无法突变，瞬间差额全部由 C_OUT 供给，先出现 ΔI×ESR 垂直跌落再由误差环按带宽 f_c 与斜率 (V_IN−V_OUT)/L 追平。',
      '增大 C_OUT 或降低 ESR 可直接收窄下冲，但盲目改容值会改变实际电源环路极点位置，须配合补偿网络（COMP）重新核算相位裕度。',
      '当 R_TOP 开路（模拟故障 1）时，R_BOT 将 FB 死拉至 0 V，控制器误以为严重欠压而拉满占空比，输出快速冲向输入母线引发灾难性过压——因此高价值负载轨常配独立硬件 OVP。',
      '降低阻尼 ζ（模拟故障 2）对应相位裕度 < 30°，输出在每次负载跳变后发生显著衰减振铃，实板须用网络分析仪扫伯德图或做阶跃调优 COMP 阻容。',
    ],
    labels: {
      vin: fmt(vin, 1) + ' V',
      l: fmt(read('l'), 1) + ' µH',
      c: fmt(C * 1e6, 0) + ' µF / ' + fmt(esr * 1e3, 0) + ' mΩ',
      rTop: fault === 1 ? '开路!' : fmt(rTop, 2) + ' kΩ',
      rBot: fmt(rBot, 1) + ' kΩ',
      vout: fmt(fault === 1 ? maxVout : targetEff, 2) + ' V',
      vfb: fault === 1 ? '0 V!' : fmt(vref, 2) + ' V',
      iload: fmt(iBase, 1) + '→' + fmt(iBase + iStep, 1) + ' A',
    },
    status,
    alert,
  };
}

/* ============================================================================
 * 2. LDO 线性稳压仿真（压差 / 限流 / 热估算 / 输出电容与 ESR 稳定区）
 * ============================================================================ */
const ldoParams: SimulationParam[] = [
  { key: 'vin', label: '输入电压 V_IN', unit: 'V', min: 2.5, max: 24, step: 0.1, initial: 5.0, hint: '压差越大散热越重，压差低于 V_DO 时退出稳压区。' },
  { key: 'voutSet', label: '目标输出 V_OUT(set)', unit: 'V', min: 1.2, max: 12, step: 0.1, initial: 3.3, hint: '固定或反馈分压设定的标称稳压值。' },
  { key: 'vdo', label: '满载压差 V_DO', unit: 'V', min: 0.05, max: 1.5, step: 0.05, initial: 0.35, hint: 'CMOS 低压差常见 0.15~0.35 V；经典 AMS1117 满载可达 1.2~1.3 V。' },
  { key: 'iLoad', label: '稳态负载 I_LOAD', unit: 'A', min: 0.01, max: 1.5, step: 0.01, initial: 0.4, hint: '同时决定热功耗 P_D=(V_IN−V_OUT)·I 与是否触发限流。' },
  { key: 'iStep', label: '瞬态阶跃 ΔI_STEP', unit: 'A', min: 0, max: 0.8, step: 0.05, initial: 0.3, hint: 't = 50 µs 突增负载，观察输出电容与 ESR 对下冲和振铃的影响。' },
  { key: 'iLim', label: '内部限流 I_LIM', unit: 'A', min: 0.2, max: 2.0, step: 0.05, initial: 0.8, hint: '超过 I_LIM 进入恒流限幅，输出电压按负载电阻跌落。' },
  { key: 'thetaJa', label: '封装热阻 θ_JA', unit: '°C/W', min: 25, max: 220, step: 5, initial: 70, hint: 'SOT-23-5 约 180~220 °C/W，SOT-223 铺铜约 60~80 °C/W，TO-252 约 35~50 °C/W。' },
  { key: 'tAmb', label: '环境温度 T_A', unit: '°C', min: 15, max: 85, step: 5, initial: 30, hint: '密闭机箱内部往往比室温高 15~30 °C。' },
  { key: 'cout', label: '输出电容 C_OUT', unit: 'µF', min: 1, max: 100, step: 1, initial: 10, hint: '有效容值过小会加深阶跃下冲并破坏相位裕度。' },
  { key: 'esr', label: '输出电容 ESR', unit: 'Ω', min: 0.01, max: 5.0, step: 0.01, initial: 0.05, hint: 'MLCC 约 0.01~0.05 Ω，固体钽约 0.5~2.0 Ω。' },
  { key: 'ldoType', label: '架构 (0 CMOS陶瓷稳定 / 1 经典1117型)', unit: '', min: 0, max: 1, step: 1, initial: 0, hint: '经典 1117 依赖 0.3~3 Ω ESR 零点稳定，换超低 ESR MLCC 易振荡。' },
];

function evaluateLdo(values: SimulationValues): SimulationResult {
  const read = (k: string) => input(values, ldoParams, k);
  const vin = read('vin');
  const vSet = read('voutSet');
  const vdoMax = read('vdo');
  const iLoad = read('iLoad');
  const iStep = read('iStep');
  const iLim = read('iLim');
  const thetaJa = read('thetaJa');
  const tAmb = read('tAmb');
  const coutUf = read('cout');
  const esr = read('esr');
  const classic1117 = Math.round(read('ldoType')) === 1;

  const iq = classic1117 ? 0.005 : 0.0001; // 5 mA vs 100 µA
  const rLoadEq = vSet / Math.max(0.001, iLoad);

  const vOutForVin = (vInPt: number, currReq: number) => {
    const iEff = Math.min(currReq, iLim);
    const vdoEff = vdoMax * clamp(iEff / Math.max(0.1, iLim), 0.2, 1.0);
    const vMaxPass = Math.max(0, vInPt - vdoEff);
    const vLimited = currReq > iLim ? iLim * (vSet / currReq) : vSet;
    return {
      vOut: Math.min(vSet, vMaxPass, vLimited),
      vdoEff,
      iEff,
      inDropout: vMaxPass < Math.min(vSet, vLimited) - 1e-4,
      inLimit: currReq > iLim + 1e-6,
    };
  };

  const dc = vOutForVin(vin, iLoad);
  const iActual = dc.inDropout ? dc.vOut / rLoadEq : dc.iEff;
  const pDiss = Math.max(0, (vin - dc.vOut) * iActual + vin * iq);
  const tJ = tAmb + pDiss * thetaJa;
  const eff = vin > 0 && iActual > 0 ? (dc.vOut * iActual) / (vin * (iActual + iq)) * 100 : 0;
  const headroom = vin - vSet - dc.vdoEff;
  const thermalWarn = tJ >= 125;
  const thermalHot = tJ >= 105;

  // Stability check
  const esrTooLow = classic1117 && esr < 0.25;
  const esrTooHigh = esr > 3.5;
  const capTooSmall = classic1117 ? coutUf < 10 : coutUf < 2.2;
  const unstable = esrTooLow || esrTooHigh || capTooSmall;

  // Sweep plot: V_OUT vs V_IN
  const vSweepMax = Math.max(vin * 1.35, vSet + vdoMax + 3.5);
  const sweepPts: SimulationPoint[] = [];
  const targetPts: SimulationPoint[] = [];
  for (let i = 0; i <= 160; i++) {
    const vx = (vSweepMax * i) / 160;
    const res = vOutForVin(vx, iLoad);
    sweepPts.push({ x: Number(vx.toFixed(3)), y: res.vOut });
    targetPts.push({ x: Number(vx.toFixed(3)), y: vSet });
  }

  // Transient load-step response (t in [0, 300 µs], step at 50 µs)
  const dcStep = vOutForVin(vin, iLoad + iStep);
  const effectiveDeltaI = Math.max(0, dcStep.iEff - iActual);
  const C = coutUf * 1e-6;
  const wn = 2 * Math.PI * (classic1117 ? 32e3 : 55e3) / Math.sqrt(Math.max(0.25, coutUf / 10));
  let zeta = 0.72;
  if (esrTooLow) zeta = 0.07; // sustained MLCC oscillation on classic 1117
  else if (capTooSmall) zeta = 0.18;
  else if (esrTooHigh) zeta = 0.25;
  else if (!classic1117) zeta = clamp(0.68 + 0.12 * esr, 0.45, 1.15);

  const wd = wn * Math.sqrt(Math.max(0.02, 1 - Math.min(0.98, zeta * zeta)));
  const transPts: SimulationPoint[] = [];
  let minTrans = dc.vOut;
  let maxTrans = dc.vOut;

  for (let i = 0; i <= 240; i++) {
    const tUs = (300 * i) / 240;
    let v = dc.vOut;
    if (tUs >= 50) {
      const dtS = (tUs - 50) * 1e-6;
      const steadyAfter = dcStep.vOut;
      const esrDrop = effectiveDeltaI * esr * Math.exp(-dtS * wn * 1.4);
      const capDip =
        effectiveDeltaI > 0
          ? (effectiveDeltaI / (C * wd)) * Math.exp(-zeta * wn * dtS) * Math.sin(wd * dtS)
          : 0;
      // Add self-sustained limit-cycle ripple when classic 1117 runs outside ESR window
      const oscRipple = esrTooLow ? 0.16 * Math.sin(wn * dtS) * (1 - Math.exp(-dtS * wn * 0.5)) : 0;
      v = clamp(steadyAfter - esrDrop - capDip + oscRipple, 0, vin);
    }
    if (v < minTrans) minTrans = v;
    if (v > maxTrans) maxTrans = v;
    transPts.push({ x: Number(tUs.toFixed(2)), y: v });
  }
  const droopMv = Math.max(0, (dc.vOut - minTrans) * 1000);

  const alert = dc.inDropout || dc.inLimit || thermalWarn || unstable;
  const status = thermalWarn
    ? '热关断风险：估算结温 T_J = ' + fmt(tJ, 1) + ' °C ≥ 125 °C，须降低压差/电流、改大散热铜皮或换 Buck！'
    : esrTooLow
      ? '经典 1117 环路振荡警告：ESR = ' + fmt(esr, 2) + ' Ω 过低（脱离 0.3~3 Ω 稳定窗），输出出现持续自激！'
      : dc.inDropout
        ? '压差不足（Dropout 区）：V_IN−V_OUT 低于 V_DO=' + fmt(dc.vdoEff, 2) + ' V，输出跌至 ' + fmt(dc.vOut, 2) + ' V。'
        : dc.inLimit
          ? '触发内部限流：需求电流超过 I_LIM=' + fmt(iLim, 2) + ' A，输出被压低至 ' + fmt(dc.vOut, 2) + ' V。'
          : unstable
            ? '输出电容参数越界（容值过小或 ESR 过高），阶跃振铃与跌落明显加剧。'
            : 'LDO 稳定工作：V_OUT=' + fmt(dc.vOut, 2) + ' V，功耗 ' + fmt(pDiss, 3) + ' W，结温 ' + fmt(tJ, 1) + ' °C，效率 ' + fmt(eff, 1) + '%。';

  return {
    metrics: [
      { label: '稳态输出 V_OUT', value: fmt(dc.vOut, 3) + ' V', detail: dc.inDropout ? '已进入压差区跟随 V_IN 下跌。' : dc.inLimit ? '处于恒流限幅塌陷态。' : '稳态锁定目标电压。', tone: dc.inDropout || dc.inLimit ? 'warn' : 'good' },
      { label: '压差余量', value: fmt(headroom, 2) + ' V', detail: 'V_IN − V_SET − V_DO(eff)；小于 0 V 即跌出稳压区。', tone: headroom < 0.15 ? 'warn' : 'good' },
      { label: '线性耗散 P_D / 效率', value: fmt(pDiss, 3) + ' W / ' + fmt(eff, 1) + '%', detail: 'P_D=(V_IN−V_OUT)·I + V_IN·I_Q；高压差下绝大部分能量转为热量。', tone: pDiss > 1.0 ? 'warn' : undefined },
      { label: '估算结温 T_J', value: fmt(tJ, 1) + ' °C', detail: 'T_A + P_D × θ_JA（红线 125 °C，工程建议 < 105 °C）。', tone: thermalHot ? 'warn' : 'good' },
      { label: '阶跃最大下冲', value: fmt(droopMv, 1) + ' mV', detail: 't=50 µs 突增 ΔI_STEP=' + fmt(iStep, 2) + ' A 时输出跌落幅度。', tone: droopMv > vSet * 60 ? 'warn' : undefined },
      { label: '环路稳定判定', value: unstable ? '不稳定/欠阻尼' : '稳定 (ζ≈' + fmt(zeta, 2) + ')', detail: classic1117 ? '1117 架构要求 ≥10 µF 且 ESR ∈ [0.25, 3.5] Ω。' : 'CMOS 架构兼容低 ESR 陶瓷电容（要求 ≥2.2 µF）。', tone: unstable ? 'warn' : 'good' },
    ],
    plots: [
      {
        title: 'LDO 直流输入扫描（压差区 → 稳压区）',
        xLabel: '输入电压 V_IN', xUnit: 'V', yUnit: 'V',
        series: [
          { label: '实测 V_OUT', color: 'green', points: sweepPts },
          { label: '设定 V_OUT(set)', color: 'blue', points: targetPts },
        ],
      },
      {
        title: '负载阶跃瞬态响应（t=50 µs 突加 ΔI_STEP，含 ESR 与电容影响）',
        xLabel: '时间', xUnit: 'µs', yUnit: 'V',
        series: [{ label: 'V_OUT(t)', color: unstable ? 'red' : 'amber', points: transPts }],
      },
    ],
    explanations: [
      'LDO 是串联线性调整管，输入电流近似等于输出电流，因此压差 (V_IN − V_OUT) 全部化作热量 P_D ≈ (V_IN − V_OUT) × I_LOAD。12 V 直接线性降 3.3 V @ 0.4 A 时耗散高达 3.5 W，绝大多数贴片封装都会热关断。',
      '压差余量 V_IN − V_SET 必须大于满载最大 V_DO（并扣减前级纹波谷底与电源容差）；锂电 3.7 V 转 3.3 V 绝不能用 V_DO≈1.2 V 的 AMS1117，必须用低压差 CMOS LDO。',
      '经典 NPN/PNP LDO（如 1117）依赖输出电容的 ESR 零点抵消主极点，误用 0.02 Ω 超低 ESR 陶瓷电容会丧失相位裕度引发持续高频振荡；现代“Ceramic Stable”CMOS LDO 已内部补偿，但仍要求最小有效容值（考虑直流偏压）。',
    ],
    labels: {
      vin: fmt(vin, 1) + ' V',
      vout: fmt(dc.vOut, 2) + ' V',
      pd: fmt(pDiss, 2) + ' W',
      tj: fmt(tJ, 0) + ' °C',
      cout: fmt(coutUf, 0) + ' µF',
      esr: fmt(esr, 2) + ' Ω',
      iload: fmt(iActual, 2) + ' A',
    },
    status,
    alert,
  };
}

/* ============================================================================
 * 3. ADC 采样保持建立仿真（精确 2×2 特征值双节点解析解）
 * ============================================================================ */
const adcShParams: SimulationParam[] = [
  { key: 'vSrc', label: '被测真值 V_SRC', unit: 'V', min: 0.1, max: 5.0, step: 0.1, initial: 2.5, hint: '希望 ADC 采样电容在窗口结束时精确建立到的目标电压。' },
  { key: 'vRef', label: 'ADC 基准 V_REF', unit: 'V', min: 1.8, max: 5.0, step: 0.1, initial: 3.3, hint: '决定 1 LSB = V_REF / 2^N 的绝对电压标尺。' },
  { key: 'bits', label: 'ADC 分辨率 N', unit: 'bit', min: 8, max: 16, step: 1, initial: 12, hint: '每增加 1 bit，允许建立误差 0.5 LSB 收紧一半。' },
  { key: 'vHold0', label: '采样前 C_SH 初值', unit: 'V', min: 0, max: 5.0, step: 0.1, initial: 0.0, hint: '多路复用切换上一通道残留电压；0 V→满度为最恶劣建立工况。' },
  { key: 'rSrc', label: '信号源内阻 R_SRC', unit: 'kΩ', min: 0.05, max: 50, step: 0.05, initial: 10, hint: '如分压电阻戴维南等效内阻 R1∥R2（未加运放缓冲时常达 10 kΩ+）。' },
  { key: 'rFilt', label: '串联滤波电阻 R_F', unit: 'kΩ', min: 0, max: 5, step: 0.05, initial: 1.0, hint: '与 C_F 构成抗混叠滤波并隔离驱动运放与容性负载。' },
  { key: 'cFilt', label: '外置电荷桶 C_F', unit: 'nF', min: 0, max: 100, step: 0.5, initial: 10, hint: '设为 0 表示无外置电容直驱；大 C_F 压低反冲跌落，但过慢会限制高采样率。' },
  { key: 'rSw', label: '片内开关阻 R_SW', unit: 'Ω', min: 50, max: 2000, step: 50, initial: 500, hint: 'MCU/SAR ADC 数据手册标出的内部采样开关导通电阻。' },
  { key: 'cSh', label: '片内采样容 C_SH', unit: 'pF', min: 2, max: 50, step: 1, initial: 10, hint: '典型 SAR ADC 为 5~25 pF；采样瞬间须从外部抽取电荷。' },
  { key: 'tAcq', label: '采样窗口 T_ACQ', unit: 'µs', min: 0.05, max: 20, step: 0.05, initial: 1.0, hint: '由 ADC 采样周期寄存器设定，延长 T_ACQ 是解决高源阻误差的最直接软件手段。' },
];

function solveAdcTwoNode(
  t: number,
  vSrc: number,
  vHold0: number,
  rExt: number,
  cFilt: number,
  rSw: number,
  cSh: number
): { vPin: number; vSh: number } {
  const dv0 = vHold0 - vSrc;
  if (cFilt <= 1e-15) {
    // Exact single-node RC
    const tau = (rExt + rSw) * cSh;
    const e = Math.exp(-t / tau);
    const vSh = vSrc + dv0 * e;
    const vPin = vSrc + (rExt / (rExt + rSw)) * dv0 * e;
    return { vPin, vSh };
  }
  const a11 = -(1 / rExt + 1 / rSw) / cFilt;
  const a12 = 1 / (rSw * cFilt);
  const a22 = -1 / (rSw * cSh);
  const tr = a11 + a22;
  const det = 1 / (rExt * rSw * cFilt * cSh);
  const disc = Math.sqrt(Math.max(0, tr * tr - 4 * det));
  const l1 = 0.5 * (tr - disc);
  const l2 = 0.5 * (tr + disc);
  const denom = l1 - l2; // strictly negative
  const e1 = Math.exp(l1 * t);
  const e2 = Math.exp(l2 * t);
  const alpha1 = Math.abs(denom) > 1e-18 ? (e1 - e2) / denom : t * e1;
  const alpha0 = Math.abs(denom) > 1e-18 ? (l1 * e2 - l2 * e1) / denom : (1 - l1 * t) * e1;
  const u1 = alpha1 * a12 * dv0;
  const u2 = (alpha0 + alpha1 * a22) * dv0;
  return { vPin: vSrc + u1, vSh: vSrc + u2 };
}

function evaluateAdcSh(values: SimulationValues): SimulationResult {
  const read = (k: string) => input(values, adcShParams, k);
  const vSrc = read('vSrc');
  const vRef = read('vRef');
  const bits = Math.round(read('bits'));
  const vHold0 = read('vHold0');
  const rSrc = read('rSrc') * 1e3;
  const rFilt = read('rFilt') * 1e3;
  const rExt = Math.max(1, rSrc + rFilt);
  const cFilt = read('cFilt') * 1e-9;
  const rSw = read('rSw');
  const cSh = read('cSh') * 1e-12;
  const tAcq = read('tAcq') * 1e-6;

  const lsbV = vRef / Math.pow(2, bits);
  const halfLsbV = 0.5 * lsbV;
  const overRange = vSrc > vRef;

  const vPinPts: SimulationPoint[] = [];
  const vShPts: SimulationPoint[] = [];
  const vSrcPts: SimulationPoint[] = [];
  const errLsbPts: SimulationPoint[] = [];
  const halfLsbPts: SimulationPoint[] = [];

  let maxKickbackV = 0;
  const N = 200;
  for (let i = 0; i <= N; i++) {
    // Non-uniform + dense start to capture nanosecond kickback accurately
    const frac = i / N;
    const t = tAcq * (0.25 * frac * frac + 0.75 * frac);
    const { vPin, vSh } = solveAdcTwoNode(t, vSrc, vHold0, rExt, cFilt, rSw, cSh);
    const kick = Math.abs(vPin - vSrc);
    if (kick > maxKickbackV) maxKickbackV = kick;
    const tUs = Number((t * 1e6).toFixed(4));
    vPinPts.push({ x: tUs, y: vPin });
    vShPts.push({ x: tUs, y: vSh });
    vSrcPts.push({ x: tUs, y: vSrc });
    errLsbPts.push({ x: tUs, y: Math.abs(vSh - vSrc) / lsbV });
    halfLsbPts.push({ x: tUs, y: 0.5 });
  }

  const endState = solveAdcTwoNode(tAcq, vSrc, vHold0, rExt, cFilt, rSw, cSh);
  const endErrV = Math.abs(endState.vSh - vSrc);
  const endErrLsb = endErrV / lsbV;
  const settled = endErrLsb <= 0.5;

  // Binary search minimum T_ACQ to reach <= 0.5 LSB (up to 50 ms)
  let tMinUs = 0;
  if (Math.abs(vHold0 - vSrc) > halfLsbV) {
    let lo = 0;
    let hi = Math.max(tAcq * 4, 1e-4);
    while (hi < 0.05 && Math.abs(solveAdcTwoNode(hi, vSrc, vHold0, rExt, cFilt, rSw, cSh).vSh - vSrc) > halfLsbV) {
      hi *= 2;
    }
    for (let iter = 0; iter < 42; iter++) {
      const mid = 0.5 * (lo + hi);
      if (Math.abs(solveAdcTwoNode(mid, vSrc, vHold0, rExt, cFilt, rSw, cSh).vSh - vSrc) <= halfLsbV) {
        hi = mid;
      } else {
        lo = mid;
      }
    }
    tMinUs = hi * 1e6;
  }

  const tauExtUs = rExt * cFilt * 1e6;
  const fcKhz = cFilt > 0 ? 1 / (2 * Math.PI * rExt * cFilt) / 1e3 : Infinity;
  const chargeRatio = cFilt > 0 ? cFilt / cSh : 0;
  const bucketIdealMin = Math.pow(2, bits + 1);

  const alert = !settled || overRange;
  const status = overRange
    ? '输入超量程告警：V_SRC=' + fmt(vSrc, 2) + ' V 高于 V_REF=' + fmt(vRef, 2) + ' V，ADC 输出将满码饱和（需前置衰减或抬高基准）。'
    : !settled
      ? '建立不足：窗口末残余误差 ' + fmt(endErrLsb, 2) + ' LSB（' + fmt(endErrV * 1000, 3) + ' mV）> 0.5 LSB，至少需 T_ACQ ≥ ' + fmt(tMinUs, 2) + ' µs 或加运放缓冲/增大 C_F！'
      : '采样建立达标：T_ACQ=' + fmt(read('tAcq'), 2) + ' µs 末残余误差仅 ' + fmt(endErrLsb, 3) + ' LSB（≤ 0.5 LSB）。';

  return {
    metrics: [
      { label: '窗口末建立误差', value: fmt(endErrLsb, 3) + ' LSB', detail: '对应 ' + fmt(endErrV * 1000, 3) + ' mV（1 LSB = ' + fmt(lsbV * 1000, 3) + ' mV）。', tone: settled ? 'good' : 'warn' },
      { label: '达标最小 T_ACQ', value: fmt(tMinUs, 2) + ' µs', detail: '满足 ≤ 0.5 LSB 所需的最小采样窗口（当前设 ' + fmt(read('tAcq'), 2) + ' µs）。', tone: tMinUs > read('tAcq') ? 'warn' : 'good' },
      { label: '引脚反冲最大跌落', value: fmt(maxKickbackV * 1000, 2) + ' mV', detail: '采样开关闭合瞬间 C_SH 抽取电荷在外部引脚引发的电压跌落。', tone: maxKickbackV > halfLsbV * 20 ? 'warn' : undefined },
      { label: '电荷桶比 C_F / C_SH', value: cFilt > 0 ? fmt(chargeRatio, 0) + '×' : '0（无外置 C_F）', detail: '单次电荷分享 ≤0.5 LSB 经验门槛 2^(N+1) = ' + bucketIdealMin + '×。' },
      { label: '前端 RC 截止 f_c', value: Number.isFinite(fcKhz) ? fmt(fcKhz, 2) + ' kHz' : '无外置滤波', detail: cFilt > 0 ? '外置 τ_ext=(R_SRC+R_F)·C_F=' + fmt(tauExtUs, 2) + ' µs，采样率过高时电荷来不及补回。' : '直驱时间常数 τ=(R_ext+R_SW)·C_SH=' + fmt((rExt + rSw) * cSh * 1e6, 3) + ' µs。' },
      { label: '片内 RC 常数', value: fmt(rSw * cSh * 1e9, 2) + ' ns', detail: 'R_SW × C_SH 决定电荷桶向片内采样电容转移的快极点速度。' },
    ],
    plots: [
      {
        title: '采样保持阶段：引脚电压 V_PIN 与片内电容 V_SH',
        xLabel: '采样时间', xUnit: 'µs', yUnit: 'V',
        series: [
          { label: '外部引脚 V_PIN', color: 'amber', points: vPinPts },
          { label: '片内电容 V_SH', color: 'green', points: vShPts },
          { label: '目标真值 V_SRC', color: 'blue', points: vSrcPts },
        ],
      },
      {
        title: '片内电容残余误差（相对 0.5 LSB 验收红线）',
        xLabel: '采样时间', xUnit: 'µs', yUnit: 'LSB',
        series: [
          { label: '残余误差 (LSB)', color: settled ? 'purple' : 'red', points: errLsbPts },
          { label: '0.5 LSB 达标线', color: 'green', points: halfLsbPts },
        ],
      },
    ],
    explanations: [
      '采用两节点精确解析特征值模型：当 ADC 内部采样开关闭合，C_SH 首先以快时间常数 R_SW·C_SH 与外部 C_F 分享电荷（压出引脚反冲尖峰），随后由信号源经 R_SRC+R_F 缓慢补回损失电荷。',
      '若无外置电荷桶 C_F（设为 0 nF）且信号源内阻达 10 kΩ，全部建立时间由 (R_SRC+R_SW)·C_SH 决定，至少需 (N+1)·ln(2)·τ ≈ 9τ（12-bit）；若加了大 C_F 但采样率很高，切记两次采样间隔须足够让 R_ext 把 C_F 补回原值！',
      '解决高源阻建立误差有三大正道：① 加低输出阻抗运放电压跟随器把 R_SRC 压至几十 Ω；② 增大 ADC 采样周期寄存器 T_ACQ；③ 选配 C0G 材质电荷桶电容 C_F（防 X7R 压电/电压系数非线性失真）。',
    ],
    labels: {
      vsrc: fmt(vSrc, 2) + ' V',
      rsrc: fmt(read('rSrc'), 1) + ' kΩ',
      rfilt: fmt(read('rFilt'), 2) + ' kΩ',
      cfilt: cFilt > 0 ? fmt(read('cFilt'), 1) + ' nF' : '未装',
      rsw: fmt(rSw, 0) + ' Ω',
      csh: fmt(read('cSh'), 0) + ' pF',
      vpin: fmt(endState.vPin, 3) + ' V',
      vsh: fmt(endState.vSh, 3) + ' V',
      err: fmt(endErrLsb, 2) + ' LSB',
    },
    status,
    alert,
  };
}

/* ============================================================================
 * 4. PMOS 高边开关仿真（源极参考 V_GS / 体二极管 / 反接与倒灌 / 驱动方式）
 * ============================================================================ */
const pmosHighsideParams: SimulationParam[] = [
  { key: 'vin', label: '输入电源 V_IN', unit: 'V', min: -24, max: 36, step: 1, initial: 24, hint: '支持调为负值（如 -24 V）直观验证正反接与体二极管阻断差异。' },
  { key: 'vOutExt', label: '输出外部倒灌源', unit: 'V', min: 0, max: 30, step: 1, initial: 0, hint: '设为高于 V_IN（如 V_IN=0 V, V_OUT_EXT=12 V）观察单管 PMOS 体二极管倒灌！' },
  { key: 'orientation', label: '管子接法 (0 S进D出开关 / 1 D进S出防反接)', unit: '', min: 0, max: 1, step: 1, initial: 0, hint: '体二极管恒由 D 指向 S：S 进 D 出做开关，D 进 S 出做防反接。' },
  { key: 'driveMode', label: '驱动方式 (0 NMOS+钳位 / 1 3.3V直连 / 2 关断EN=0)', unit: '', min: 0, max: 2, step: 1, initial: 0, hint: '对比正确跨压驱动、3.3V GPIO 直连陷阱与关断态。' },
  { key: 'rPull', label: 'G-S 上拉 R_PU', unit: 'kΩ', min: 10, max: 200, step: 5, initial: 100, hint: '关断时拉平 V_GS=0；导通时与 R_G 构成分压。' },
  { key: 'rDrive', label: '下拉/栅阻 R_G', unit: 'kΩ', min: 10, max: 200, step: 5, initial: 100, hint: '串在栅极与低边驱动 NMOS 之间，限制下拉电流与设定 V_GS。' },
  { key: 'vZener', label: 'G-S 钳位稳压 V_Z', unit: 'V', min: 0, max: 20, step: 1, initial: 12, hint: '设为 0 模拟漏装稳压管；须小于 |V_GS(max)|=20 V 且足以充分增强。' },
  { key: 'cGs', label: '缓启动电容 C_GS', unit: 'nF', min: 1, max: 220, step: 1, initial: 47, hint: '与戴维南电阻决定栅压斜率；过大拉长过渡期增加脉冲热应力。' },
  { key: 'rLoad', label: '负载电阻 R_LOAD', unit: 'Ω', min: 5, max: 200, step: 5, initial: 12, hint: '决定通态电流与过渡期最大功耗 P_pk。' },
];

function evaluatePmosHighside(values: SimulationValues): SimulationResult {
  const read = (k: string) => input(values, pmosHighsideParams, k);
  const vin = read('vin');
  const vOutExt = read('vOutExt');
  const orientRev = Math.round(read('orientation')) === 1; // 0: S->in D->out; 1: D->in S->out
  const driveMode = Math.round(read('driveMode')); // 0: proper NMOS, 1: 3.3V direct GPIO (trap), 2: OFF
  const rPull = read('rPull') * 1e3;
  const rDrive = read('rDrive') * 1e3;
  const vZener = read('vZener');
  const cGs = read('cGs') * 1e-9;
  const rLoad = read('rLoad');

  const vTh = 2.0; // |V_GS(th)|
  const vOhmic = 8.0; // |V_GS| fully enhanced into low-Rds(on) ohmic region
  const rdsOn = 0.025; // 25 mΩ ohmic region
  const vGsMax = 20.0; // Oxide breakdown limit
  const vfBody = 0.7;

  // Determine source reference node and body diode conduction
  let backfeed = false;
  let reverseBlocked = false;
  let reverseFail = false;

  // First evaluate static Source potential & body diode polarity
  // Orientation 0 (S=IN, D=OUT, body D->S = OUT->IN):
  //   - Backfeed if vOutExt > vin + vfBody
  //   - Reverse input if vin < -vfBody (0V load drives body D->S into negative input!)
  // Orientation 1 (D=IN, S=OUT, body D->S = IN->OUT):
  //   - Reverse input if vin < 0 and vOutExt === 0: body reverse biased -> blocked!
  //   - Normal vin > vfBody: body conducts first lifting S to vin - vfBody, then channel takes over
  if (!orientRev) {
    if (vOutExt > 0 && vOutExt > vin + vfBody) {
      backfeed = true;
    } else if (vin < -vfBody) {
      reverseFail = true;
    }
  } else {
    if (vin <= 0 && vOutExt <= 0) {
      reverseBlocked = true;
    }
  }

  // Compute source node baseline V_S and steady target V_GS = V_G - V_S
  const vSRef = !orientRev ? vin : Math.max(vOutExt, vin > vfBody ? vin : 0);
  let vGsSteady = 0;
  let gpioBackfeedTrap = false;

  if (reverseBlocked) {
    vGsSteady = 0;
  } else if (driveMode === 2) {
    vGsSteady = 0;
  } else if (driveMode === 1) {
    // 3.3V GPIO directly wired to Gate (even when GPIO outputs 3.3V trying to turn OFF!)
    const vGpio = 3.3;
    vGsSteady = vGpio - vSRef;
    if (vSRef > 3.6) gpioBackfeedTrap = true;
  } else {
    // Proper low-side NMOS + divider + optional Zener clamp across G-S
    if (vSRef > 0) {
      const dividerVgs = -vSRef * (rPull / (rPull + rDrive));
      vGsSteady = vZener > 0 ? Math.max(dividerVgs, -vZener) : dividerVgs;
    } else {
      vGsSteady = 0;
    }
  }

  const oxideOverstress = Math.abs(vGsSteady) > vGsMax;
  const rTh = driveMode === 1 ? 1000 : (rPull * rDrive) / (rPull + rDrive);
  const tauS = Math.max(1e-6, rTh * cGs);
  const tEndMs = clamp(tauS * 5 * 1000, 0.2, 60);

  const channelConductance = (vgs: number) => {
    const absVgs = -vgs; // PMOS conducts when V_GS < -V_th
    if (absVgs <= vTh) return 0;
    const frac = clamp((absVgs - vTh) / (vOhmic - vTh), 0, 1);
    return (frac * frac) / rdsOn;
  };

  const vgsPts: SimulationPoint[] = [];
  const voutPts: SimulationPoint[] = [];
  const vinPts: SimulationPoint[] = [];
  const pwrPts: SimulationPoint[] = [];

  let peakPwr = 0;
  let steadyVout = 0;
  let steadyI = 0;
  let steadyPwr = 0;
  const N = 200;

  for (let i = 0; i <= N; i++) {
    const tMs = (tEndMs * i) / N;
    const tS = tMs * 1e-3;
    const vgs = driveMode === 2 ? 0 : vGsSteady * (1 - Math.exp(-tS / tauS));
    const gCh = channelConductance(vgs);
    let vOut = 0;
    let iMos = 0;
    let vDsAbs = 0;

    if (reverseBlocked) {
      vOut = 0;
      iMos = 0;
      vDsAbs = Math.abs(vin);
    } else if (backfeed) {
      // Output external source backfeeds input through body diode (or open channel)
      const rBack = gCh > 0 ? 1 / (gCh + 1 / 0.15) : 0.15;
      const drop = gCh > 1 / 0.2 ? (vOutExt - vin) / (1 + 1 / (gCh * 1)) : vfBody;
      vOut = vOutExt;
      iMos = Math.max(0, (vOutExt - Math.max(vin, 0) - Math.min(vfBody, drop)) / Math.max(0.5, rBack + 0.5));
      vDsAbs = Math.max(0, vOutExt - vin);
    } else if (reverseFail) {
      // S-in D-out with negative VIN: body diode conducts from GND load into negative VIN!
      vOut = Math.min(0, vin + vfBody);
      iMos = Math.abs(vOut) / rLoad;
      vDsAbs = vfBody;
    } else if (!orientRev) {
      // Normal high-side switch (S=VIN, D=VOUT)
      if (gCh > 0) {
        const rCh = 1 / gCh;
        iMos = vin / (rLoad + rCh);
        vOut = iMos * rLoad;
        vDsAbs = Math.abs(vin - vOut);
      } else {
        vOut = vOutExt;
        iMos = 0;
        vDsAbs = Math.abs(vin - vOut);
      }
    } else {
      // Reverse-protection orientation (D=VIN, S=VOUT): body conducts in parallel with channel
      const iBody = Math.max(0, (vin - vfBody) / rLoad);
      const rCh = gCh > 0 ? 1 / gCh : 1e9;
      const iCh = vin / (rLoad + rCh);
      if (iCh >= iBody) {
        iMos = iCh;
        vOut = iCh * rLoad;
        vDsAbs = Math.abs(vin - vOut);
      } else {
        iMos = iBody;
        vOut = Math.max(0, vin - vfBody);
        vDsAbs = vfBody;
      }
    }

    const pMos = vDsAbs * iMos;
    if (pMos > peakPwr) peakPwr = pMos;
    if (i === N) {
      steadyVout = vOut;
      steadyI = iMos;
      steadyPwr = pMos;
    }
    const x = Number(tMs.toFixed(3));
    vgsPts.push({ x, y: vgs });
    voutPts.push({ x, y: vOut });
    vinPts.push({ x, y: vin });
    pwrPts.push({ x, y: pMos });
  }

  const absVgsSteady = Math.abs(vGsSteady);
  const regionLabel = reverseBlocked
    ? '反接阻断（体二极管反偏，沟道截止）'
    : backfeed
      ? '体二极管反向倒灌（失控！）'
      : reverseFail
        ? '反接直通失效（接法错，体二极管导通！）'
        : driveMode === 2
          ? '截止关断（V_GS=0 V）'
          : absVgsSteady >= vOhmic
            ? '欧姆区低阻导通'
            : absVgsSteady > vTh
              ? '未充分增强（高阻过渡发热区）'
              : '未开启（仅体二极管或截止）';

  const bodyState = backfeed
    ? 'D→S 正偏倒灌入电源（单管无法阻断）'
    : reverseFail
      ? 'D→S 正偏导通（反接保护彻底失效）'
      : reverseBlocked
        ? 'D→S 反偏阻断（成功防反接）'
        : orientRev && absVgsSteady < vOhmic && vin > vfBody
          ? 'D→S 持续承担主电流（约 0.7 V 发热！）'
          : orientRev
            ? '上电预充后被低阻沟道旁路'
            : '正常反偏截止';

  const alert = oxideOverstress || gpioBackfeedTrap || backfeed || reverseFail || (driveMode !== 2 && !reverseBlocked && absVgsSteady < vOhmic);
  const status = oxideOverstress
    ? '栅氧击穿风险：|V_GS|=' + fmt(absVgsSteady, 1) + ' V 超出 ±20 V 极限（请加 10~12 V 稳压管或重算分压）！'
    : gpioBackfeedTrap
      ? '3.3 V GPIO 直连陷阱：源极在 ' + fmt(vSRef, 1) + ' V，GPIO 即使输出 3.3 V 仍有 V_GS=' + fmt(vGsSteady, 1) + ' V 关不断且高压倒灌 MCU！'
      : backfeed
        ? '输出倒灌警告：外部 V_OUT=' + fmt(vOutExt, 1) + ' V 高于 V_IN，电流经体二极管 D→S 反向灌回电源（需改背靠背双 PMOS）！'
        : reverseFail
          ? '防反接失效：S 进 D 出接法在反接 V_IN=' + fmt(vin, 1) + ' V 时经体二极管直通负载（防反接须用 D 进 S 出）！'
          : reverseBlocked
            ? '防反接成功：D 进 S 出接法下体二极管反偏、V_GS=0 V，后级安全维持 0 V。'
            : '稳态 ' + regionLabel + '：V_GS=' + fmt(vGsSteady, 2) + ' V，V_OUT=' + fmt(steadyVout, 2) + ' V，稳态损耗 ' + fmt(steadyPwr, 3) + ' W。';

  return {
    metrics: [
      { label: '源极参考 V_GS', value: fmt(vGsSteady, 2) + ' V', detail: 'V_GS = V_G − V_S（PMOS 需负 V_GS 才导通，|V_GS|≤20 V）。', tone: oxideOverstress || gpioBackfeedTrap ? 'warn' : 'good' },
      { label: '沟道工作区', value: regionLabel, detail: '完全开关需进入低阻欧姆区（非 MOSFET 恒流饱和区）。', tone: alert ? 'warn' : 'good' },
      { label: '体二极管状态', value: bodyState, detail: '所有分立 PMOS 体二极管均由漏极 D 指向源极 S。', tone: backfeed || reverseFail ? 'warn' : 'good' },
      { label: '稳态输出 / 电流', value: fmt(steadyVout, 2) + ' V / ' + fmt(steadyI, 2) + ' A', detail: '欧姆区压降仅 I×25 mΩ；体二极管导通压降约 0.7 V。' },
      { label: '栅极常数 τ_G', value: fmt(tauS * 1000, 2) + ' ms', detail: '(R_PU∥R_G)×C_GS；决定开通缓启动时间。' },
      { label: '过渡峰值 / 稳态损耗', value: fmt(peakPwr, 2) + ' W / ' + fmt(steadyPwr, 3) + ' W', detail: '缓启动越慢，过渡期高 V_DS·I_D 脉冲能量越大，须核对 SOA。', tone: peakPwr > 15 || steadyPwr > 1.0 ? 'warn' : undefined },
    ],
    plots: [
      {
        title: 'PMOS 栅源压差 V_GS（源极参考）与输出建立过程',
        xLabel: '时间', xUnit: 'ms', yUnit: 'V',
        series: [
          { label: 'V_GS (V_G − V_S)', color: 'blue', points: vgsPts },
          { label: '输出 V_OUT', color: 'green', points: voutPts },
          { label: '输入 V_IN', color: 'amber', points: vinPts },
        ],
      },
      {
        title: 'PMOS 过渡期与稳态耗散功率（核对脉冲 SOA）',
        xLabel: '时间', xUnit: 'ms', yUnit: 'W',
        series: [{ label: '瞬时损耗 P_MOS', color: 'red', points: pwrPts }],
      },
    ],
    explanations: [
      'PMOS 的开启电压严格以源极 S 为参考（V_GS = V_G − V_S）：要可靠关断必须让 V_G = V_S（V_GS=0），要低阻导通必须把 V_G 拉到显著低于 V_S 使沟道进入低阻欧姆区，同时用稳压管把 |V_GS| 钳在 ±20 V 栅氧极限内。',
      '为什么 3.3 V MCU 不能直接连 24 V 高边 PMOS 栅极？因为哪怕 MCU 输出 3.3 V，V_GS = 3.3 − 24 = −20.7 V 依然死导通且击穿栅氧，同时 24 V 经上拉电阻倒灌 MCU 保护二极管烧毁芯片——必须由低边小 NMOS 隔离开关。',
      '体二极管方向（D→S）决定了接法成败：做可控高边开关用 S 进 D 出（关断时反偏），但无法阻断输出端更高电压倒灌；做防反接用 D 进 S 出（反接时反偏），但正接关断时无法截断通路。既要开关又要双向防倒灌必须用背靠背双 PMOS。',
    ],
    labels: {
      vin: fmt(vin, 0) + ' V',
      vout: fmt(steadyVout, 2) + ' V',
      vgs: fmt(vGsSteady, 1) + ' V',
      rpu: fmt(read('rPull'), 0) + ' kΩ',
      rg: driveMode === 1 ? '3.3V直连!' : fmt(read('rDrive'), 0) + ' kΩ',
      vz: vZener > 0 ? fmt(vZener, 0) + ' V 钳位' : '未装稳压!',
      orient: orientRev ? 'D进S出(防反接)' : 'S进D出(开关)',
    },
    status,
    alert,
  };
}

/* ============================================================================
 * 5. 多轨电源时序仿真（EN / PGOOD / RC 延迟 / 启动关断与典型失效）
 * ============================================================================ */
const powerSeqParams: SimulationParam[] = [
  { key: 'vin', label: '主母线 V_IN', unit: 'V', min: 5, max: 24, step: 1, initial: 12, hint: '上游主电源，t = 2 ms 建立，t = t_OFF 触发关断。' },
  { key: 'v1Set', label: 'Rail 1 (Core)', unit: 'V', min: 0.8, max: 1.8, step: 0.1, initial: 1.0, hint: '最先上电的内核轨（如 FPGA VCCINT 1.0 V）。' },
  { key: 'v2Set', label: 'Rail 2 (AUX)', unit: 'V', min: 1.2, max: 2.5, step: 0.1, initial: 1.8, hint: '第二级辅助轨（由 PGOOD1 经 RC1 延时唤醒）。' },
  { key: 'v3Set', label: 'Rail 3 (I/O)', unit: 'V', min: 1.8, max: 5.0, step: 0.1, initial: 3.3, hint: '最后上电的接口轨（由 PGOOD2 经 RC2 延时唤醒）。' },
  { key: 'tss', label: '单轨软启 t_SS', unit: 'ms', min: 0.5, max: 8, step: 0.5, initial: 2.0, hint: '每路电源内部软启动从 0 爬升至目标值的时间。' },
  { key: 'rc1', label: '级间 RC 延时 τ_12', unit: 'ms', min: 0.5, max: 15, step: 0.5, initial: 4.0, hint: 'PGOOD1 上拉电阻与 EN2 电容决定的时间常数。' },
  { key: 'rc2', label: '级间 RC 延时 τ_23', unit: 'ms', min: 0.5, max: 15, step: 0.5, initial: 4.0, hint: 'PGOOD2 上拉电阻与 EN3 电容决定的时间常数。' },
  { key: 'pgTh', label: 'PGOOD 门槛', unit: '%', min: 85, max: 95, step: 1, initial: 92, hint: '输出超过标称值该比例释放开漏 PGOOD（带 4% 下降滞回）。' },
  { key: 'tOff', label: '断电时刻 t_OFF', unit: 'ms', min: 25, max: 50, step: 1, initial: 36, hint: '发出关机/主电撤除指令的时刻，观察各轨掉电次序。' },
  { key: 'tauDis', label: '主动泄放常数 τ_DIS', unit: 'ms', min: 1, max: 25, step: 1, initial: 3, hint: '关断后各轨放电衰减常数；常数过大易在快速重上电时留残压。' },
  { key: 'fault', label: '失效场景 (0正常/1 PG1漏上拉/2 跳联锁/3 Rail2掉压/4 Rail3慢泄放)', unit: '', min: 0, max: 4, step: 1, initial: 0, hint: '教学模拟 4 类高频多轨上电/掉电故障，严禁实板短接强启。' },
];

function evaluatePowerSeq(values: SimulationValues): SimulationResult {
  const read = (k: string) => input(values, powerSeqParams, k);
  const vin = read('vin');
  const v1Set = read('v1Set');
  const v2Set = read('v2Set');
  const v3Set = read('v3Set');
  const tss = read('tss');
  const rc1 = read('rc1');
  const rc2 = read('rc2');
  const pgRise = read('pgTh') / 100;
  const pgFall = Math.max(0.75, pgRise - 0.04);
  const tOff = read('tOff');
  const tauDis = read('tauDis');
  const fault = Math.round(read('fault'));

  const vPu = 3.3;
  const vEnTh = 1.2;
  const tTotal = 65; // ms
  const steps = 650; // dt = 0.1 ms
  const dt = tTotal / steps;

  let v1 = 0, v2 = 0, v3 = 0;
  let en2 = 0, en3 = 0;
  let pg1 = false, pg2 = false, pg3 = false;

  let tReady1 = NaN, tReady2 = NaN, tReady3 = NaN;
  let maxOffReverseDelta = 0;
  let orderViolation = false;
  let uvTriggered = false;

  const v1Pts: SimulationPoint[] = [];
  const v2Pts: SimulationPoint[] = [];
  const v3Pts: SimulationPoint[] = [];
  const en2Pts: SimulationPoint[] = [];
  const en3Pts: SimulationPoint[] = [];
  const sysPgPts: SimulationPoint[] = [];

  for (let i = 0; i <= steps; i++) {
    const t = i * dt;
    const masterOn = t >= 2 && t < tOff;

    // Reverse power-down order in normal mode (fault=0): drop Rail3 at tOff, Rail2 at tOff+3, Rail1 at tOff+6
    const allow1 = fault === 0 ? t >= 2 && t < tOff + 6 : masterOn;
    const allow2 = fault === 0 ? t >= 2 && t < tOff + 3 : masterOn;
    const allow3 = masterOn;

    // PGOOD hysteresis updates
    pg1 = pg1 ? v1 >= v1Set * pgFall : v1 >= v1Set * pgRise;
    pg2 = pg2 ? v2 >= v2Set * pgFall : v2 >= v2Set * pgRise;
    pg3 = pg3 ? v3 >= v3Set * pgFall : v3 >= v3Set * pgRise;

    if (pg1 && Number.isNaN(tReady1)) tReady1 = t;
    if (pg2 && Number.isNaN(tReady2)) tReady2 = t;
    if (pg3 && Number.isNaN(tReady3)) tReady3 = t;

    // Fault=2 skips interlock: all EN tied straight to masterOn (and lighter Rail3 ramps faster!)
    const targetEn2 = fault === 2 ? (allow2 ? vPu : 0) : fault === 1 ? 0 : (pg1 && allow2 ? vPu : 0);
    const targetEn3 = fault === 2 ? (allow3 ? vPu : 0) : (pg2 && allow3 ? vPu : 0);

    // RC charging when enabled, fast discharge via open-drain PGOOD when disabled
    const tau2Eff = targetEn2 > en2 ? (fault === 2 ? 0.2 : rc1) : 0.25;
    const tau3Eff = targetEn3 > en3 ? (fault === 2 ? 0.2 : rc2) : 0.25;
    en2 += ((targetEn2 - en2) / tau2Eff) * dt;
    en3 += ((targetEn3 - en3) / tau3Eff) * dt;

    // Mid-run Rail 2 UV fault between 22 ms and 28 ms
    const rail2UvFault = fault === 3 && t >= 22 && t <= 28;
    if (rail2UvFault) uvTriggered = true;

    // Rail 1 evolution (in fault=2 heavier core cap ramps slower 2.2*tss)
    const tss1 = fault === 2 ? tss * 2.2 : tss;
    if (allow1) {
      v1 = Math.min(v1Set, v1 + (v1Set / tss1) * dt);
    } else {
      v1 = Math.max(0, v1 - (v1 / tauDis) * dt);
    }

    // Rail 2 evolution
    if (en2 >= vEnTh && allow2) {
      const target2 = rail2UvFault ? v2Set * 0.65 : v2Set;
      if (v2 < target2) v2 = Math.min(target2, v2 + (v2Set / tss) * dt);
      else v2 = Math.max(target2, v2 - (v2Set / Math.max(0.5, tss * 0.4)) * dt);
    } else {
      v2 = Math.max(0, v2 - (v2 / tauDis) * dt);
    }

    // Rail 3 evolution (in fault=2 light IO rail ramps faster 0.6*tss; in fault=4 slow discharge tail!)
    const tss3 = fault === 2 ? Math.max(0.4, tss * 0.6) : tss;
    const tauDis3 = fault === 4 ? Math.max(22, tauDis * 7) : tauDis;
    if (en3 >= vEnTh && allow3) {
      v3 = Math.min(v3Set, v3 + (v3Set / tss3) * dt);
    } else {
      v3 = Math.max(0, v3 - (v3 / tauDis3) * dt);
    }

    // Check sequencing violations
    if (t < tOff && v3 > v3Set * 0.5 && v1 < v1Set * 0.85) orderViolation = true;
    if (t >= tOff) {
      const revDelta = v3 - v1;
      if (revDelta > maxOffReverseDelta && v1 < v1Set * 0.3) maxOffReverseDelta = revDelta;
    }

    if (i % 2 === 0) {
      const x = Number(t.toFixed(2));
      v1Pts.push({ x, y: v1 });
      v2Pts.push({ x, y: v2 });
      v3Pts.push({ x, y: v3 });
      en2Pts.push({ x, y: en2 });
      en3Pts.push({ x, y: en3 });
      sysPgPts.push({ x, y: pg1 && pg2 && pg3 ? 3.3 : 0 });
    }
  }

  const dt12 = Number.isFinite(tReady1) && Number.isFinite(tReady2) ? tReady2 - tReady1 : NaN;
  const dt23 = Number.isFinite(tReady2) && Number.isFinite(tReady3) ? tReady3 - tReady2 : NaN;
  const offBackfeedWarn = maxOffReverseDelta > 1.0;
  const lockedDown = Number.isNaN(tReady2) || Number.isNaN(tReady3);

  const alert = lockedDown || orderViolation || uvTriggered || offBackfeedWarn;
  const status = fault === 1 || lockedDown
    ? '级联锁死（模拟 PGOOD1 上拉缺失）：EN2 恒为 0 V，Rail 2 与 Rail 3 全部无法上电，SYS_PG=0！'
    : orderViolation
      ? '上电时序违例：跳过联锁后轻载 Rail 3 早于重载 Rail 1 达标，存在跨轨寄生二极管倒灌闩锁风险！'
      : uvTriggered
        ? '运行中欠压联动：t=22 ms Rail 2 跌落触发 PGOOD2 拉低，级联迅速关断 Rail 3 与 SYS_PG 保护后级。'
        : offBackfeedWarn
          ? '掉电倒灌风险（模拟 Rail 3 慢泄放）：Rail 1 已归零但 Rail 3 仍滞留 ' + fmt(maxOffReverseDelta, 2) + ' V，须加主动泄放开关！'
          : '顺上逆下时序正常：Rail1→2 间隔 ' + fmt(dt12, 2) + ' ms，Rail2→3 间隔 ' + fmt(dt23, 2) + ' ms，掉电安全归零。';

  return {
    metrics: [
      { label: 'Rail 1→2 达标间隔', value: Number.isFinite(dt12) ? fmt(dt12, 2) + ' ms' : '未就绪', detail: '含 RC1 充电至 1.2 V 延时 + Rail 2 软启动。', tone: !Number.isFinite(dt12) || dt12 <= 0 ? 'warn' : 'good' },
      { label: 'Rail 2→3 达标间隔', value: Number.isFinite(dt23) ? fmt(dt23, 2) + ' ms' : '未就绪', detail: '含 RC2 充电至 1.2 V 延时 + Rail 3 软启动。', tone: !Number.isFinite(dt23) || dt23 <= 0 ? 'warn' : 'good' },
      { label: '上电顺序判定', value: lockedDown ? '链条锁死' : orderViolation ? '次序倒置!' : '1 → 2 → 3 达标', detail: '内核轨须早于辅助与 I/O 轨达标，禁止 I/O 抢跑。', tone: lockedDown || orderViolation ? 'warn' : 'good' },
      { label: '全轨总就绪时刻', value: Number.isFinite(tReady3) ? fmt(tReady3, 2) + ' ms' : '未完成', detail: '系统复位芯片释放时间必须晚于此值。' },
      { label: '掉电最大逆差 (V3−V1)', value: fmt(maxOffReverseDelta, 2) + ' V', detail: '当 Rail 1 跌至 30% 以下时 Rail 3 残留压差，建议 < 1.0 V。', tone: offBackfeedWarn ? 'warn' : 'good' },
      { label: 'SYS_PG 状态', value: alert ? '异常 / 保护拉低' : '全部达标拉高', detail: '仅三轨全部满足 PGOOD 门限时释放系统复位。', tone: alert ? 'warn' : 'good' },
    ],
    plots: [
      {
        title: '三轨电源上电与断电时序（t=' + fmt(tOff, 0) + ' ms 关断）',
        xLabel: '时间', xUnit: 'ms', yUnit: 'V',
        series: [
          { label: 'Rail 1 Core (' + fmt(v1Set, 1) + 'V)', color: 'blue', points: v1Pts },
          { label: 'Rail 2 AUX (' + fmt(v2Set, 1) + 'V)', color: 'green', points: v2Pts },
          { label: 'Rail 3 I/O (' + fmt(v3Set, 1) + 'V)', color: 'amber', points: v3Pts },
        ],
      },
      {
        title: '级联 EN 爬升与系统总 PGOOD 信号',
        xLabel: '时间', xUnit: 'ms', yUnit: 'V',
        series: [
          { label: 'EN2 (RC1 充电)', color: 'green', points: en2Pts },
          { label: 'EN3 (RC2 充电)', color: 'amber', points: en3Pts },
          { label: 'SYS_PG (全轨就绪)', color: 'purple', points: sysPgPts },
        ],
      },
    ],
    explanations: [
      '上电阶段：开漏 PGOOD 释放后经上拉电阻给下游 EN 电容按 t_d = −τ·ln(1 − 1.2/3.3) ≈ 0.45·τ 充电，越过 EN 门限触发下一轨软启动，保证严格单调 1.0 V → 1.8 V → 3.3 V。',
      '故障 1（漏装 PGOOD 上拉电阻）是真实板卡极高频 Bug：前级 Buck 电压完全正常，但开漏 PGOOD 无法拉高 EN2，导致后级整条树全哑。',
      '故障 4 揭示了纯 RC 级联的天然短板：上电能顺次开启，但断电时轻载大电容的 3.3 V 轨掉得最慢，在 1.0 V 内核已归零后仍悬在 2 V+ 引起倒灌，因此复杂 FPGA 须采用专用时序器 + 主动泄放开关。',
    ],
    labels: {
      vin: fmt(vin, 0) + ' V',
      v1: fmt(v1Set, 1) + ' V',
      v2: fmt(v2Set, 1) + ' V',
      v3: fmt(v3Set, 1) + ' V',
      rc1: fault === 1 ? 'PG1漏上拉!' : 'τ=' + fmt(rc1, 1) + ' ms',
      rc2: 'τ=' + fmt(rc2, 1) + ' ms',
      pg: alert ? '异常/封锁' : 'SYS_PG OK',
    },
    status,
    alert,
  };
}

export const POWER_CONTROL_SIMULATIONS: SimulationModel[] = [
  {
    id: 'buck-loop',
    title: 'Buck 闭环反馈与负载阶跃',
    summary: '在设定分压、电感电容、ESR、闭环带宽阻尼与限流之间，动态推演加载下冲、卸载过冲及反馈/补偿失效。',
    category: '电源与闭环',
    circuitIds: ['buck-basic'],
    lessonIds: ['s0-3'],
    parameters: buckLoopParams,
    presets: [
      { label: '12V→3.3V 正常阶跃', values: {}, note: '典型同步 Buck 闭环参数，观察 0.5A→2.0A 阶跃下冲与卸载恢复。' },
      { label: '反馈上臂 R_TOP 开路（模拟）', values: { fault: 1 }, note: '模拟 R_TOP 开路后 FB 被 R_BOT 拉零，占空比失控冲向过压（仅教学，严禁实板操作）。' },
      { label: '补偿不足欠阻尼振铃（模拟）', values: { fault: 2 }, note: '模拟相位裕度过低时的衰减振铃，对比正常 ζ=0.70 响应。' },
      { label: '电容失容 / 高 ESR（模拟）', values: { fault: 3 }, note: '模拟输出电容有效容值缩水至 1/4 且 ESR 恶化 5 倍时的台阶深跌。' },
      { label: '重载触及限流 I_LIM', values: { iBase: 1.5, iStep: 2.5, iLim: 3.0 }, note: '峰值需求 4A 超过 3A 限流点，观察电感钳位与输出塌陷。' },
    ],
    scope: '状态空间平均电流模式闭环教学模型（含物理电感伏秒斜率限制、ESR 压降与平均限流）；不含逐开关周期高频纹波、死区及晶体管级 SPICE 行为。模拟故障仅供学习，严禁实板开路反馈或短路输出。',
    formula: [
      'V_SET = V_REF × (1 + R_TOP / R_BOT) ， D ≈ V_OUT / V_IN',
      'di_L/dt ∈ [ −V_OUT / L , (0.95·V_IN − V_OUT) / L ]',
      'V_OUT(t) = V_C(t) + ESR × (i_L(t) − i_LOAD(t))',
      '外环带宽与阻尼映射：K_P = 2·ζ·ω_c·C ， K_I = ω_c²·C',
    ],
    benchCheck: '限流台架上电先核 FB 脚稳锁 V_REF；电子负载做受控 10%~80% 阶跃，用短地弹簧 AC 耦合在输出电容焊盘测下冲与振铃周期，禁止带电拆除反馈电阻。',
    references: [
      { title: 'TI SLVA477 · Buck Power Stage Calculation', url: 'https://www.ti.com/lit/an/slva477b/slva477b.pdf' },
      { title: 'TI TPS54202 · 28V/2A Sync Buck Datasheet', url: 'https://www.ti.com/product/TPS54202' },
    ],
    evaluate: evaluateBuckLoop,
  },
  {
    id: 'ldo',
    title: 'LDO 压差、限流、热耗与电容 ESR',
    summary: '同屏对比 LDO 直流压差曲线、功耗结温热限以及输出电容/ESR 对负载阶跃稳定性的决定性影响。',
    category: '电源与闭环',
    circuitIds: ['ldo-basic'],
    lessonIds: ['s0-3'],
    parameters: ldoParams,
    presets: [
      { label: '5V→3.3V CMOS 稳健态', values: {}, note: '现代陶瓷稳定 CMOS LDO，压差与结温均留足安全裕量。' },
      { label: '经典 1117 误用 MLCC 振荡（模拟）', values: { ldoType: 1, vdo: 1.2, cout: 22, esr: 0.02 }, note: '模拟 AMS1117 换用 20 mΩ 超低 ESR 陶瓷电容跌出稳定窗引发持续自激。' },
      { label: '12V→3.3V 高压差过热（模拟）', values: { vin: 12, voutSet: 3.3, iLoad: 0.4, thetaJa: 70 }, note: '高压差线性降压耗散 3.5 W，结温突破 270 °C 触发热关断。' },
      { label: '锂电 3.5V 压差不足（Dropout）', values: { vin: 3.5, voutSet: 3.3, vdo: 0.5, iLoad: 0.4 }, note: '输入低于 V_SET + V_DO，调整管全开仍无法稳住 3.3 V。' },
      { label: '过载触及内部限流', values: { iLoad: 1.1, iLim: 0.8 }, note: '需求 1.1 A 超出 0.8 A 限流门限，输出按等效负载阻值塌陷。' },
    ],
    scope: '稳态压差/热阻集总模型结合二阶线性负载阶跃近似，揭示压差、热耗、限流与 ESR 稳定窗机理；实际 PSRR、热关断迟滞与真实极点分布请查阅具体 LDO 数据手册。',
    formula: [
      'V_OUT = min(V_SET , V_IN − V_DO(I) , I_LIM × R_LOAD)',
      'P_D = (V_IN − V_OUT) × I_OUT + V_IN × I_Q',
      'T_J = T_A + P_D × θ_JA < T_J(max) (典型 125 °C)',
      'ESR 零点 f_z = 1 / (2π · ESR · C_OUT)',
    ],
    benchCheck: '核对散热片 TAB 电气归属后限流上电，依次核查输入最低谷底、输出直流精度、满载红外壳温，并用短地弹簧 AC 耦合在轻载和重载下确认无周期振荡。',
    references: [
      { title: 'TI SLVA072 · Technical Review of Low Dropout Voltage Regulator', url: 'https://www.ti.com/lit/an/slva072/slva072.pdf' },
      { title: 'AMS1117 Datasheet · ESR Stability Window', url: 'http://www.advanced-monolithic.com/pdf/ds1117.pdf' },
    ],
    evaluate: evaluateLdo,
  },
  {
    id: 'adc-sh',
    title: 'ADC 采样保持与建立误差 (LSB)',
    summary: '精确求解源阻抗、外置电荷桶电容、片内开关/采样电容与采样时间 T_ACQ 耦合后的反冲跌落及 LSB 建立误差。',
    category: '模拟与采集',
    circuitIds: ['adc-conditioning'],
    lessonIds: ['s0-4'],
    parameters: adcShParams,
    presets: [
      { label: '10kΩ 分压配 10nF 电荷桶', values: {}, note: '默认 1 µs 采样窗下外部 10 nF 电荷桶压低反冲，但残余误差仍需核对 0.5 LSB。' },
      { label: '高源阻无电荷桶（建立超差）', values: { rSrc: 25, rFilt: 1, cFilt: 0, tAcq: 0.5, bits: 12 }, note: '26 kΩ 源阻直驱 10 pF 采样电容仅给 0.5 µs，残余误差严重超标。' },
      { label: '运放低阻缓冲 + 1nF 达标', values: { rSrc: 0.05, rFilt: 0.05, cFilt: 1, tAcq: 1.0, bits: 14 }, note: '加跟随器将源阻降至 50 Ω 配 50 Ω/1 nF，14-bit 轻松建立至 < 0.5 LSB。' },
      { label: '16-bit 高精度严苛边界', values: { bits: 16, rSrc: 1, rFilt: 0.1, cFilt: 4.7, tAcq: 1.5 }, note: '16-bit 0.5 LSB 仅 25 µV，需同时优化源阻、C_F 与采样时间。' },
    ],
    scope: '严格求解含 R_SRC+R_F、C_F、R_SW、C_SH 的两节点线性微分方程解析解（单次采样窗口内）；未计入电荷注入、多通道连续高采样率下的前周期未恢复残压及寄生封装电容。',
    formula: [
      '1 LSB = V_REF / 2^N ； 验收目标：|V_SH(T_ACQ) − V_SRC| ≤ 0.5 LSB',
      '单次瞬态电荷分享近似跌落 ΔV_kick ≈ (V_SRC − V_SH0) × C_SH / (C_F + C_SH)',
      '无外置 C_F 时 τ = (R_SRC + R_F + R_SW) × C_SH，达 0.5 LSB 需 T_ACQ ≥ (N+1)·ln(2)·τ',
    ],
    benchCheck: '对已知精密直流源连续采样并与高阻数字表比对；若高阻源通道比低阻通道读数明显偏低或受相邻通道串扰，先延长软件采样周期 T_ACQ，若立刻改善即证实源阻建立不足。',
    references: [
      { title: 'TI SBAA523 · SAR ADC Input Driver Design', url: 'https://www.ti.com/lit/an/sbaa523/sbaa523.pdf' },
    ],
    evaluate: evaluateAdcSh,
  },
  {
    id: 'pmos-highside',
    title: 'PMOS 高边开关与防反接 / 倒灌',
    summary: '定量区分源极参考 V_GS、体二极管 D→S 方向、S 进 D 出 vs D 进 S 出、3.3 V GPIO 直连陷阱与缓启动 SOA 功耗。',
    category: '开关与保护',
    circuitIds: ['pmos-highside-softstart', 'pmos-reverse'],
    lessonIds: ['s0-2'],
    parameters: pmosHighsideParams,
    presets: [
      { label: '24V 规范高边缓启动', values: {}, note: 'S 进 D 出 + 低边 NMOS + 12 V 稳压钳位，V_GS=−12 V 进入低阻欧姆区。' },
      { label: '3.3V GPIO 直连栅极陷阱（模拟）', values: { driveMode: 1, vin: 24, vZener: 0 }, note: 'GPIO 即使输出 3.3 V，V_GS=−20.7 V 依然死导通、超栅氧且倒灌 MCU！' },
      { label: '输出外部倒灌（体二极管导通）', values: { vin: 0, vOutExt: 12, driveMode: 2, orientation: 0 }, note: 'EN=0 关断态但输出挂 12 V 电池，电流经 D→S 体二极管反向倒灌回输入。' },
      { label: 'D进S出正确防反接（−24V）', values: { vin: -24, orientation: 1, driveMode: 0 }, note: '倒置接法反接 −24 V 时体二极管反偏、V_GS=0，后级安全归零。' },
      { label: '漏装稳压管栅氧超压（模拟）', values: { vin: 24, rPull: 180, rDrive: 20, vZener: 0 }, note: '分压达 −21.6 V 超出 ±20 V 栅氧极限。' },
    ],
    scope: '源极参考分段沟道电导 + 理想 0.7 V 体二极管教学模型（显式区分欧姆区低阻导通与未充分增强过渡区）；真实开关米勒平台与单脉冲 SOA 请查具体 PMOS 数据手册。',
    formula: [
      'V_GS = V_G − V_S （PMOS 导通须 V_GS < −V_th，低阻开关须充分增强进入欧姆区）',
      'τ_G = (R_PU ∥ R_G) × C_GS ； 稳态钳位 |V_GS| = min(V_Z , V_S · R_PU / (R_PU + R_G))',
      '体二极管方向恒为 D → S：开关用 S 进 D 出，防反接用 D 进 S 出，双向阻断须背靠背双管',
    ],
    benchCheck: '限流上电以源极 S 为参考用差分或浮地方式读 V_GS（勿直接把地夹接高压源极）；核对导通 V_DS 处于毫伏级欧姆区而非 0.7 V 体二极管压降。',
    references: [
      { title: 'TI SLVA139 · Reverse Current/Battery Protection Circuits', url: 'https://www.ti.com/lit/an/slva139/slva139.pdf' },
      { title: 'AOS AOD4185 (-40V P-MOSFET) Datasheet', url: 'https://www.aosmd.com/res/datasheets/AOD4185.pdf' },
    ],
    evaluate: evaluatePmosHighside,
  },
  {
    id: 'power-seq',
    title: '多轨电源时序 (EN / PGOOD / 掉电)',
    summary: '推演 1.0 V Core → 1.8 V AUX → 3.3 V I/O 三轨级联上电、PGOOD 滞回、RC 延迟、运行欠压联动与掉电慢泄放倒灌。',
    category: '电源与闭环',
    circuitIds: ['power-sequencing'],
    lessonIds: ['s0-3'],
    parameters: powerSeqParams,
    presets: [
      { label: '顺上逆下规范时序', values: {}, note: '严格 1.0V→1.8V→3.3V 上电，断电按 3.3V→1.8V→1.0V 逆序泄放。' },
      { label: 'PGOOD1 漏装上拉（全链锁死）', values: { fault: 1 }, note: '模拟开漏 PGOOD1 忘贴上拉电阻：Rail 1 正常但 Rail 2/3 永远不启机。' },
      { label: '跳过联锁同启（I/O 抢跑违例）', values: { fault: 2 }, note: '三轨 EN 直接并 VIN，轻载 3.3 V 早于重载 1.0 V 达标造成倒灌风险。' },
      { label: '运行中 Rail 2 欠压联动关断', values: { fault: 3 }, note: 't=22 ms Rail 2 跌破门限拉低 PGOOD2，迅速封锁 Rail 3 与 SYS_PG。' },
      { label: 'Rail 3 无主动泄放（掉电尾压）', values: { fault: 4 }, note: '断电后 Rail 1 已归零但轻载 Rail 3 仍悬高，快速重上电破坏时序。' },
    ],
    scope: '分段时域级联模型（EN 阈值 1.2 V、上拉 3.3 V、带 4% 滞回 PGOOD、线性软启动与指数泄放）；用于理解时序依赖与典型失效机制，实板须核对具体芯片 T_VCCO2VCCINT 规范与冷热循环实测。',
    formula: [
      'RC 级联开启延时 t_d = −τ · ln(1 − V_EN_th / V_PU) ≈ 0.45 · τ (@1.2V / 3.3V)',
      '总上电时间 T_total ≈ t_SS1 + t_d12 + t_SS2 + t_d23 + t_SS3 < t_RESET',
      '掉电主动泄放 V(t) = V_0 · exp(−t / τ_DIS)，须确保轻载大电容轨不滞留倒灌残压',
    ],
    benchCheck: '用四通道示波器同时观测三路电源与系统复位脚，分别抓取冷启动上升沿与快速断电重上电（Power Cycling）下降沿，核对全部单调无回勾且无次序翻转。',
    references: [
      { title: 'TI SLVA470 · Power Sequencing for FPGAs & Processors', url: 'https://www.ti.com/lit/an/slva470/slva470.pdf' },
      { title: 'TI LM3880 Simple Power Supply Sequencer Datasheet', url: 'https://www.ti.com/product/LM3880' },
    ],
    evaluate: evaluatePowerSeq,
  },
];
