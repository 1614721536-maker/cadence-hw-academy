import { assessDesign, brief, fmt, numberOf, put } from './studio';

export type WaveSceneId = 'afe-step' | 'pmos-miller' | 'buck-loop' | 'txline-term';

export interface WaveParamSpec {
  key: string;
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  initial: number;
}

export interface WavePreset {
  id: string;
  label: string;
  note: string;
  values: Record<string, number>;
}

export interface WaveSeries {
  label: string;
  color: string;
  unit: string;
  points: [number, number][];
}

export interface WaveMetric {
  label: string;
  value: string;
  status?: 'ok' | 'warn' | 'bad';
  detail: string;
}

export interface WaveEvaluation {
  xLabel: string;
  xTicks: number[];
  yLabel: string;
  yRange: [number, number];
  refLine?: { value: number; label: string };
  event?: { time: number; label: string };
  precharge?: { tauUs: number; finalV: number; t90Us: number };
  series: WaveSeries[];
  metrics: WaveMetric[];
  verdict: string;
  alert: boolean;
  currentPath: string;
  benchMethod: string;
  reference?: { title: string; url: string };
}

export interface WaveQuestion {
  prompt: string;
  kind: 'number' | 'choice';
  unit?: string;
  expected: number;
  tol?: number;
  options?: string[];
  hint: string;
  explanation: string;
  gapTag: string;
}

export interface WaveScene {
  id: WaveSceneId;
  code: string;
  title: string;
  subtitle: string;
  domain: string;
  syncDesign?: boolean;
  derivations: { step: string; formula: string; physicalMeaning: string }[];
  params: WaveParamSpec[];
  presets: WavePreset[];
  evaluate: (values: Record<string, number>) => WaveEvaluation;
  questions: [WaveQuestion, WaveQuestion];
}

// Include switching instants and extrema even when they fall between display samples.
function sampleTimes(end: number, events: number[], count = 100) {
  const uniform = Array.from({length: count + 1}, (_, i) => end * (i / count));
  return [...new Set([...uniform, ...events.filter(t => t >= 0 && t <= end)])].sort((a,b) => a-b);
}

// Error relative to this front end's own final value, just BEFORE the ADC switch closes.
// The reference and resolution describe a teaching budget, not a specific MCU's timing.
export function prechargeBudget(input: NonNullable<WaveEvaluation['precharge']>, delayUs: number) {
  const lsb = 3.3 / 4096;
  const errorV = input.finalV * Math.exp(-delayUs / input.tauUs);
  const requiredUs = Math.max(0, input.tauUs * Math.log(2 * input.finalV / lsb));
  return { lsb, requiredUs, errorV, errorCodes: errorV / lsb, settled: delayUs >= requiredUs };
}

export const WAVE_SCENES: WaveScene[] = [
  {
    id: 'afe-step',
    code: 'W1',
    title: '采集前端阶跃建立与 ADC 采样回冲',
    subtitle: '直接联动你的 Rev A/B 分压滤波参数，推导 RC 充放电与采样开关闭合瞬态',
    domain: '模拟前端 · 瞬态响应',
    syncDesign: true,
    derivations: [
      {
        step: '01 戴维南等效回路',
        formula: 'V_TH = V_IN · R2 / (R1 + R2) ， R_TH = (R1 ∥ R2)',
        physicalMeaning: '对滤波电容 C1 而言，上游两颗分压电阻与输入源可合并为等效电压源 V_TH 串联内阻 R_TH；在采样开关断开、钳位未导通时，R_TH 与 C1 决定阶跃响应。',
      },
      {
        step: '02 零状态阶跃微分方程',
        formula: 'V_SENSE(t) = V_TH · (1 − e^(−t / τ)) ， τ = R_TH · C1 ， t90 = ln(10) · τ ≈ 2.303 τ',
        physicalMeaning: 't = 0+ 时电容电压不能突变，全部 V_TH 落在 R_TH 上产生最大初始充电电流 I_0 = V_TH / R_TH；随后电流指数衰减至零。',
      },
      {
        step: '03 ADC 采样回冲与缓冲对比',
        formula: '直采 ΔV_kick = −V_SENSE(t⁻) · C_SH / (C1 + C_SH)，τ_rec = R_TH · (C1 + C_SH)',
        physicalMeaning: '假设 20 pF 采样电容初始为 0 V。直采时先共享电荷，开关保持闭合后两电容并联充电。理想缓冲隔离了上游 SENSE，图中不模拟缓冲输出端的瞬态',
      },
    ],
    params: [
      { key: 'vin', label: '输入阶跃 V_IN', unit: 'V', min: 5, max: 20, step: 1, initial: 15 },
      { key: 'r1', label: '上臂 R1', unit: 'kΩ', min: 1, max: 220, step: 0.1, initial: 80 },
      { key: 'r2', label: '下臂 R2', unit: 'kΩ', min: 1, max: 220, step: 0.1, initial: 20 },
      { key: 'c1', label: '滤波电容 C1', unit: 'nF', min: 0.2, max: 100, step: 0.1, initial: 10 },
      { key: 'buffer', label: '输入级 (0 直采 / 1 缓冲)', unit: '', min: 0, max: 1, step: 1, initial: 1 },
      { key: 'fault', label: '故障注入 (0正常 1:R2开路 2:C1开路 3:漏电2µA)', unit: '', min: 0, max: 3, step: 1, initial: 0 },
    ],
    presets: [
      { id: 'revb-buf', label: 'Rev B 缓冲稳态 (15V)', note: '80k/20k + 10nF + 1×缓冲，建立平滑、回冲极小', values: { vin: 15, r1: 80, r2: 20, c1: 10, buffer: 1, fault: 0 } },
      { id: 'r2-open', label: '故障：R2 下臂虚焊开路', note: 'SENSE 失去对地分压，阶跃冲向 3.6 V 钳位线', values: { vin: 15, r1: 80, r2: 20, c1: 10, buffer: 0, fault: 1 } },
      { id: 'c1-open', label: '故障：C1 开路 + 直采回冲', note: '无 C1 电荷库，采样瞬间明显跌落且高频毛刺直通', values: { vin: 15, r1: 80, r2: 20, c1: 0.2, buffer: 0, fault: 2 } },
      { id: 'hot-leak', label: '高温 85°C 漏电 2 µA', note: '高源阻放大漏电偏移：2 µA × 16 kΩ = 32 mV', values: { vin: 15, r1: 80, r2: 20, c1: 10, buffer: 0, fault: 3 } },
    ],
    evaluate: (v) => {
      const vin = v.vin ?? 15;
      const r1 = Math.max(1, v.r1 ?? 80);
      const r2 = Math.max(1, v.r2 ?? 20);
      const c1 = Math.max(0.1, v.c1 ?? 10);
      const buffer = (v.buffer ?? 1) >= 0.5;
      const fault = Math.round(v.fault ?? 0);

      const r2Open = fault === 1;
      const c1Open = fault === 2;
      const hotLeak = fault === 3;

      const rth = r2Open ? r1 : (r1 * r2) / (r1 + r2);
      const cEff = c1Open ? 0.05 : c1; // 50 pF parasitic when C1 open
      const leakUa = hotLeak ? 2.0 : (buffer ? 0.1 : 1.0);
      const vLeakDrop = (leakUa * rth) / 1000;
      const vIdeal = r2Open ? vin : (vin * r2) / (r1 + r2);
      const vClamp = 3.6; // ESD clamp + 3.3V rail
      const unloaded = Math.max(0, vIdeal - vLeakDrop);
      const vTarget = Math.min(unloaded, vClamp);
      const tauUs = rth * cEff;
      const t90Us = -tauUs * Math.log1p(-0.9 * vTarget / unloaded);
      const tMax = Math.max(20, Math.ceil(t90Us * 2 / 4) * 4);
      const kickTime = tMax * 0.75;
      const preSample = (t: number) => Math.min(vClamp, unloaded * (1 - Math.exp(-t / tauUs)));
      const before = preSample(kickTime);
      const cSh = 0.02; // nF
      const kickAmp = buffer ? 0 : before * cSh / (cEff + cSh);
      const recTau = rth * (cEff + cSh);
      const sensePts: [number, number][] = [];
      const idealPts: [number, number][] = [];
      const nominalTau = (r1 * r2) / (r1 + r2) * c1;
      const nominalV = vin * r2 / (r1 + r2);
      for (const t of sampleTimes(tMax, [t90Us, kickTime, kickTime + recTau])) {
        if (t === kickTime && !buffer) sensePts.push([t, before]);
        const actual = t < kickTime || buffer ? preSample(t)
          : Math.min(vClamp, unloaded - (unloaded - before + kickAmp) * Math.exp(-(t - kickTime) / recTau));
        sensePts.push([t, actual]);
        idealPts.push([t, nominalV * (1 - Math.exp(-t / nominalTau))]);
      }

      const overVolt = r2Open || vTarget > 3.3;
      const slow = t90Us > 460;
      const limit = v.directLimit ?? brief('B').direct;
      const highZ = !buffer && rth > limit;
      const alert = overVolt || slow || highZ || c1Open || hotLeak;
      const verdict = r2Open
        ? `告警：R2 开路导致分压失效，SENSE 冲至 ${vClamp.toFixed(2)} V ESD 钳位线，经 R1 向 3.3 V 轨灌入 ${(((vin - vClamp) / r1) * 1000 - leakUa).toFixed(0)} µA`
        : c1Open
          ? `告警：C1 开路仅余 50 pF 寄生电容，SENSE 回冲 ${(kickAmp * 1000).toFixed(0)} mV，失去低通滤波`
          : hotLeak
            ? `告警：高温 2 µA 漏电经 ${rth.toFixed(1)} kΩ 等效源阻产生 ${(vLeakDrop * 1000).toFixed(1)} mV 直流偏移`
            : overVolt
              ? `告警：稳态输出 ${vTarget.toFixed(2)} V 超过 3.3 V ADC 量程`
              : highZ
                ? `告警：直采等效源阻 ${rth.toFixed(2)} kΩ 超过 ${limit} kΩ 上限，需复核采样窗内的恢复误差`
                : slow
                  ? `提示：建立时间 t90 = ${t90Us.toFixed(1)} µs 偏慢（> 460 µs），请缩小 C1 或优化阻抗`
                  : `标称响应：${buffer ? '缓冲驱动' : '直采'}稳态 ${vTarget.toFixed(3)} V，t90 = ${t90Us.toFixed(1)} µs，采样回冲 ${(kickAmp * 1000).toFixed(1)} mV`;

      return {
        xLabel: '时间 t / µs',
        event: { time: kickTime, label: '采样闭合' },
        precharge: fault === 0 && !overVolt ? { tauUs, finalV: vTarget, t90Us } : undefined,
        xTicks: [0, Math.round(tMax * 0.25), Math.round(tMax * 0.5), Math.round(tMax * 0.75), tMax],
        yLabel: '电压 / V',
        yRange: [0, Math.max(3.8, Number((Math.max(vTarget, nominalV, 3.4) + 0.3).toFixed(1)))],
        refLine: { value: 3.3, label: 'ADC 上限 3.30 V' },
        series: [
          { label: '实际 SENSE 节点', color: '#38bdf8', unit: 'V', points: sensePts },
          { label: '标称参考曲线', color: '#94a3b8', unit: 'V', points: idealPts },
        ],
        metrics: [
          { label: '等效源阻 R_TH', value: `${fmt(rth, 2)} kΩ`, status: highZ ? 'bad' : 'ok', detail: buffer ? '理想 1× 缓冲隔离 ADC 输入' : `直采源阻上限 ${limit} kΩ` },
          { label: '时间常数 τ / t90', value: `${fmt(tauUs, 1)} / ${fmt(t90Us, 1)} µs`, status: slow || c1Open ? 'warn' : 'ok', detail: '标称响应，t90 相对实际稳态值计算，未计器件容差' },
          { label: '稳态与漏电偏移', value: `${fmt(vTarget, 3)} V`, status: overVolt || hotLeak ? 'bad' : 'ok', detail: unloaded > vClamp ? '按 3.6 V 理想输入钳位估算' : `漏电偏移 −${fmt(vLeakDrop * 1000, 1)} mV` },
          { label: '采样瞬间回冲', value: `${fmt(kickAmp * 1000, 1)} mV`, detail: buffer ? '理想缓冲隔离，观察的是上游 SENSE' : `共享电荷后 τ_rec = ${fmt(recTau, 2)} µs` },
        ],
        verdict,
        alert,
        currentPath: r2Open
          ? 'VIN → R1 → SENSE → 输入钳位二极管 → +3V3 供电轨（无 R2 对地分压支路）'
          : `VIN → R1 → SENSE → R2 → GND；上升期同时给${c1Open ? '寄生电容' : ' C1 '}充电${unloaded > vClamp ? '，触及 3.6 V 后钳位支路分流' : ''}`,
        benchMethod: '故障仅在模型中注入。先核对输入额定值与共地条件。在合规低压台架上同时观察 SENSE 和采样触发标记，比较开、关 ADC 时的尖刺。若稳态偏差始终存在，应先查分压比、漏电和探头负载。',
      };
    },
    questions: [
      {
        prompt: '当 R1 = 80 kΩ、R2 = 20 kΩ、C1 = 10 nF 时，标称时间常数 τ 是多少 µs？',
        kind: 'number',
        unit: 'µs',
        expected: 160,
        tol: 0.5,
        hint: '先求并联等效电阻 R_TH = R1·R2/(R1+R2)，再乘以 C1（kΩ × nF = µs）。',
        explanation: 'R_TH = 80 × 20 / (80 + 20) = 16 kΩ，τ = 16 kΩ × 10 nF = 160 µs（t90 ≈ 368.4 µs）。',
        gapTag: 'RC 戴维南等效与建立时间',
      },
      {
        prompt: '若发现阶跃上升极快、但每次 ADC 触发采样瞬间 SENSE 节点出现向下尖刺回冲，最可能的硬件缺陷是？',
        kind: 'choice',
        expected: 1,
        options: [
          'R1 阻值被贴大了一倍',
          '滤波电容 C1 漏贴/开路，且前端源阻抗过高缺乏局部电荷库',
          '下臂 R2 对地短路',
        ],
        hint: '观察阶跃前沿变快说明时间常数骤减，采样瞬间跌落说明缺少就近提供瞬态电荷的电容。',
        explanation: 'C1 开路后时间常数骤降为寄生电容主导，上升极快；同时 ADC 采样开关合上时失去电荷库，高源阻来不及补电导致电压回冲跌落。',
        gapTag: '动态波形与示波器证伪',
      },
    ],
  },
  {
    id: 'pmos-miller',
    code: 'W2',
    title: '高边 PMOS 缓启动：米勒平台、浪涌与栅阻权衡',
    subtitle: '回答核心追问：为何选 PMOS、栅阻 10 kΩ 换 100 kΩ 会怎样、高温漏电还能关断吗？',
    domain: '电源开关 · 器件底层物理',
    derivations: [
      {
        step: '01 为何高边开关常用 PMOS 而非 NMOS',
        formula: 'PMOS 开始导通：|V_GS| ≥ |V_GS(th)|。栅极下拉后 |V_GS|∞ = min(10 V, V_IN · R_PU / (R_PU + R_G))',
        physicalMeaning: '高边 NMOS 通常要升压驱动，PMOS 可下拉栅极。阈值仅表示开始导通，低阻驱动要查 R_DS(on) 的测试条件。本例要求至少 4.5 V，假设 G-S 有 10 V 钳位。',
      },
      {
        step: '02 米勒平台与容性负载浪涌电流',
        formula: 'I_G ≈ (V_IN − |V_GP|) / R_G − |V_GP| / R_PU，t_M = Q_GD / I_G，I_inrush ≈ C_LOAD · V_IN / t_M',
        physicalMeaning: '示例取 |V_GP| = 2.8 V，Q_GD = 12 nC，C_iss = 1.5 nF。净电流须为正才能跨过平台。假设输出线性上升，忽略供电限流和寄生阻抗，所得浪涌是理想需求值。',
      },
      {
        step: '03 栅极上拉电阻 R_PU 与高温关断漏电约束',
        formula: '关断残余 |V_GS,off| ≈ min(V_IN, 10 V, I_leak · R_PU)，本例目标 < 0.9 V',
        physicalMeaning: '控制管关断后，R_PU 把栅极拉回源极。阻值越大，关断越慢，控制端漏电造成的压降也越大。删掉 R_PU 后栅极可能悬空，负载可能误上电。0.9 V 是本题按阈值幅度 1.8 V 的一半选的裕量。',
      },
    ],
    params: [
      { key: 'vin', label: '供电电压 V_IN', unit: 'V', min: 5, max: 24, step: 1, initial: 12 },
      { key: 'rg', label: '栅极驱动/下拉电阻 R_G', unit: 'kΩ', min: 1, max: 100, step: 1, initial: 12 },
      { key: 'cload', label: '后级容性负载 C_LOAD', unit: 'µF', min: 10, max: 470, step: 10, initial: 10 },
      { key: 'rpu', label: 'G-S 上拉关断电阻 R_PU', unit: 'kΩ', min: 10, max: 200, step: 10, initial: 10 },
      { key: 'ileak', label: '高温控制端漏电 I_leak', unit: 'µA', min: 0, max: 50, step: 2, initial: 2 },
    ],
    presets: [
      { id: 'nominal', label: '轻载开启 (12 V / 10 µF)', note: '比较栅极驱动余量和浪涌需求', values: { vin: 12, rg: 12, cload: 10, rpu: 10, ileak: 2 } },
      { id: 'fast-inrush', label: 'R_G 过小 (1 kΩ) 大浪涌', note: '开得太快导致 I_inrush 暴涨拉塌前级电源', values: { vin: 12, rg: 1, cload: 220, rpu: 10, ileak: 2 } },
      { id: 'slow-soa', label: 'R_G=100 kΩ 驱动不足', note: '上拉分压导致栅压无法达到米勒平台', values: { vin: 12, rg: 100, cload: 220, rpu: 10, ileak: 2 } },
      { id: 'hot-off-fail', label: 'R_PU=100 kΩ + 高温漏电 20 µA', note: '关断时 |V_GS|=2.0 V 踩到阈值，PMOS 关不断烧管', values: { vin: 12, rg: 10, cload: 100, rpu: 100, ileak: 20 } },
    ],
    evaluate: (v) => {
      const vin = v.vin ?? 12;
      const rg = Math.max(1, v.rg ?? 12);
      const cload = Math.max(10, v.cload ?? 10);
      const rpu = Math.max(10, v.rpu ?? 10);
      const ileak = Math.max(0, v.ileak ?? 2);

      // Teaching MOSFET model: Vth = -1.8V, Vgp = -2.8V, Qgd = 12nC, Ciss = 1.5nF
      const vth = 1.8;
      const vgp = 2.8;
      const qgdNc = 12;
      const cissNf = 1.5;
      const drive = vin * rpu / (rg + rpu);
      const vDrive = Math.min(10, drive);
      const tauUs = rg * rpu / (rg + rpu) * cissNf;
      const iGateMa = (vin - vgp) / rg - vgp / rpu;
      const stalled = iGateMa <= 1e-9;
      const tDelayUs = stalled ? 0 : -tauUs * Math.log1p(-vgp / drive);
      const tMillerUs = stalled ? 0 : qgdNc / iGateMa;
      const inrushA = stalled ? 0 : cload * vin / tMillerUs;
      const energyMj = 0.5 * cload * vin ** 2 / 1000;
      const vgsLeakOff = Math.min(10, vin, ileak * rpu / 1000);
      const tTotalUs = Math.ceil(tDelayUs + tMillerUs + 5 * tauUs);
      const voutPts: [number, number][] = [];
      const vgsMagPts: [number, number][] = [];
      for (const tUs of sampleTimes(tTotalUs, [tDelayUs, tDelayUs + tMillerUs])) {
        let vgsMag = 0;
        let vout = 0;
        if (stalled || tUs < tDelayUs) {
          vgsMag = Math.min(vDrive, drive * (1 - Math.exp(-tUs / tauUs)));
        } else if (tUs < tDelayUs + tMillerUs) {
          vgsMag = vgp;
          vout = vin * (tUs - tDelayUs) / tMillerUs;
        } else {
          const dt = tUs - (tDelayUs + tMillerUs);
          vgsMag = Math.min(vDrive, vgp + (drive - vgp) * (1 - Math.exp(-dt / tauUs)));
          vout = vin;
        }
        voutPts.push([tUs, vout]);
        vgsMagPts.push([tUs, vgsMag]);
      }

      const leakFail = vgsLeakOff >= vth * 0.5;
      const inrushHigh = inrushA > 6;
      const weak = vDrive < 4.5;
      const alert = weak || leakFail || inrushHigh;

      const verdict = stalled
        ? `告警：上拉分压使 |V_GS| 最高仅 ${vDrive.toFixed(2)} V，无法跨过米勒平台。图中 V_OUT 保持初值，实际可能部分导通，需实测。`
        : weak
          ? `告警：|V_GS| 仅 ${vDrive.toFixed(2)} V，低于本例 4.5 V 驱动要求，无法保证低导通电阻`
        : leakFail
          ? `告警：关断残压 ${vgsLeakOff.toFixed(2)} V 达到或超过 ${vth / 2} V 设计限值，需复核高温漏电`
        : inrushHigh
          ? `告警：R_G 过小导致米勒过渡仅 ${tMillerUs.toFixed(0)} µs，容性负载浪涌高达 ${inrushA.toFixed(2)} A，可能拉塌前级电源触发欠压复位`
          : `估算：米勒平台 ${tMillerUs.toFixed(1)} µs，浪涌 ${inrushA.toFixed(2)} A，关断残压 ${vgsLeakOff.toFixed(2)} V。需按实际器件复核 SOA。`;

      return {
        xLabel: '开启时间 t / µs',
        xTicks: [0, 0.25, 0.5, 0.75, 1].map(f => f * tTotalUs),
        yLabel: '电压 / V',
        yRange: [0, Math.max(14, vin + 2)],
        refLine: { value: vgp, label: `米勒平台 |V_GP| = ${vgp} V` },
        series: [
          { label: '输出电压 V_OUT', color: '#38bdf8', unit: 'V', points: voutPts },
          { label: '栅源压差 |V_GS|', color: '#fbbf24', unit: 'V', points: vgsMagPts },
        ],
        metrics: [
          { label: '米勒平台时长', value: stalled ? '未跨过' : `${fmt(tMillerUs, 2)} µs`, status: weak ? 'bad' : 'ok', detail: `最终 |V_GS| = ${fmt(vDrive, 2)} V，本例要求 ≥ 4.5 V` },
          { label: '估算浪涌电流 I_inrush', value: stalled ? '无法估算' : `${inrushA.toFixed(2)} A`, status: stalled || inrushHigh ? 'bad' : 'ok', detail: 'I_inrush = C_LOAD × dV_OUT/dt，示例限值 6 A' },
          { label: '单次开启耗散', value: stalled ? '无法估算' : `${energyMj.toFixed(2)} mJ`, detail: '纯容性负载约 ½ C_LOAD · V_IN²，另按脉宽、电压、电流查 SOA' },
          { label: '高温关断残压 |V_GS,off|', value: `${vgsLeakOff.toFixed(2)} V`, status: leakFail ? 'bad' : 'ok', detail: `设计限值 < 0.5 × ${vth} V` },
        ],
        verdict,
        alert,
        currentPath: '开启瞬态：V_IN → Q_PMOS(S→D) → C_LOAD → GND，同时栅极支路 由 R_PU 及 C_gs、C_gd 的瞬态电流共同流入 R_G，经低边控制 NMOS 回到 GND',
        reference: { title: 'Tektronix · 示波器浮地测量', url: 'https://www.tek.com/en/documents/technical-brief/floating-oscilloscope-measurements-and-operator-protection' },
        benchMethod: '在限流低压台架用额定范围合适的差分探头测 V_GS，同步抓 V_OUT 和浪涌电流，核对平台宽度。普通台式示波器的接地夹不能接高边源极，保留保护接地。关断时再核对 V_GS 和输出漏电。',
      };
    },
    questions: [
      {
        prompt: '当 G-S 上拉电阻 R_PU 被换成 100 kΩ，高温下控制端漏电流升至 20 µA 时，关断态残余 |V_GS| 是多少 V？',
        kind: 'number',
        unit: 'V',
        expected: 2,
        tol: 0.05,
        hint: '利用欧姆定律 |V_GS,off| = I_leak × R_PU，注意 µA × kΩ = mV。',
        explanation: '20 µA × 100 kΩ = 2000 mV = 2.00 V，已经踩到常见 PMOS 门槛电压，会导致高温误微导通甚至过热失效。',
        gapTag: 'MOSFET/开关驱动与漏电边界',
      },
      {
        prompt: '假设上拉支路电流可忽略、平台电压与栅电荷不变，把栅极串联电阻 R_G 从 10 kΩ 增大到 100 kΩ 后，开启波形最直接的变化和风险是？',
        kind: 'choice',
        expected: 2,
        options: [
          '米勒平台消失，浪涌电流增大 10 倍',
          '稳态导通内阻 R_DS(on) 永久增大 10 倍',
          '米勒平台时长拉长约 10 倍，浪涌变小但器件在线性区承受更长热应力',
        ],
        hint: '栅极充放电电流变小后，C_gd 的充放电时间会按比例拉长。',
        explanation: '增大 R_G 会减小栅极驱动电流，拉长米勒平台过渡时间，虽能抑制容性浪涌，但会让 MOSFET 在高 V_DS 与大电流同时存在的线性区停留过久，必须核对 SOA 热安全区。',
        gapTag: 'MOSFET/开关驱动与漏电边界',
      },
    ],
  },
  {
    id: 'buck-loop',
    code: 'W3',
    title: 'Buck 电源负载阶跃：电感纹波、相位裕度与振铃',
    subtitle: '直观分辨健康环路（PM 60°）、欠阻尼振铃（PM 20°）与电感饱和失控',
    domain: '电源环路 · PI/稳定性',
    derivations: [
      {
        step: '01 电感伏秒平衡与峰峰纹波电流',
        formula: 'D = V_OUT / V_IN ， ΔI_L = (V_IN − V_OUT) · D / (L · f_sw)',
        physicalMeaning: '按理想同步 Buck 强制 PWM 估算，允许轻载电流反向。上管导通时电流斜率为 (V_IN−V_OUT)/L，续流时为 −V_OUT/L。轻载跳脉冲或断续导通时须重新分析。',
      },
      {
        step: '02 负载阶跃瞬态与相位裕度 PM',
        formula: '示意模型 ζ ≈ PM / 100°，ω_d = ω_n √(1 − ζ²)，ΔV(t) = −ΔI · exp(−ζω_n t) · sin(ω_d t) / (C_OUT · ω_d)',
        physicalMeaning: '从负载阶跃起计时，取 C_OUT = 47 µF、自然频率 35 kHz，忽略 ESR。初始斜率为 −ΔI / C_OUT。电感仅用于估算稳态纹波和峰值，实际相位裕度需测量环路增益。',
      },
      {
        step: '03 电感饱和电流边界 I_sat',
        formula: 'I_peak = I_LOAD + ΔI_L / 2 < 0.8 × I_sat',
        physicalMeaning: 'I_sat 通常按电感量下降到规定比例定义。L 下降时相同电压下 di/dt 增大。查厂商的 L–I 曲线和温度条件，再按有效值核温升。0.8 是本题预留的裕量。',
      },
    ],
    params: [
      { key: 'vin', label: '输入电压 V_IN', unit: 'V', min: 8, max: 24, step: 1, initial: 12 },
      { key: 'vout', label: '输出电压 V_OUT', unit: 'V', min: 1.8, max: 5.0, step: 0.1, initial: 3.3 },
      { key: 'luh', label: '功率电感 L', unit: 'µH', min: 2.2, max: 22, step: 0.1, initial: 4.7 },
      { key: 'pm', label: '环路相位裕度 PM', unit: '°', min: 15, max: 75, step: 5, initial: 60 },
      { key: 'istep', label: '负载阶跃 ΔI_LOAD', unit: 'A', min: 0.5, max: 4.0, step: 0.5, initial: 1.5 },
    ],
    presets: [
      { id: 'healthy', label: '健康环路 (PM=60°, 4.7µH)', note: '小幅下冲后迅速回稳，无持续振铃', values: { vin: 12, vout: 3.3, luh: 4.7, pm: 60, istep: 1.5 } },
      { id: 'ringing', label: '欠阻尼环路 (PM=20° 振铃)', note: '陶瓷电容 ESR 过低或补偿失配，阶跃后剧烈振铃', values: { vin: 12, vout: 3.3, luh: 4.7, pm: 20, istep: 1.5 } },
      { id: 'heavy-step', label: '重负载大阶跃 (4 A)', note: '峰值电流迫近饱和边界，瞬态跌落超 ±5%', values: { vin: 12, vout: 3.3, luh: 2.2, pm: 55, istep: 4.0 } },
    ],
    evaluate: (v) => {
      const vin = v.vin ?? 12;
      const vout = v.vout ?? 3.3;
      const luh = Math.max(1, v.luh ?? 4.7);
      const pm = Math.max(10, Math.min(80, v.pm ?? 60));
      const istep = v.istep ?? 1.5;
      const fswKhz = 500;
      const duty = Math.min(0.95, vout / vin);
      const deltaIL = ((vin - vout) * duty) / (luh * 1e-6 * fswKhz * 1e3);
      const iPeak = (0.5 + istep) + deltaIL / 2;
      const isatLimit = 4.5;

      // Second-order transient deviation (mV) after step at t=20us
      const zeta = Math.max(0.12, pm / 100);
      const wn = 2 * Math.PI * 0.035; // rad/µs
      const wd = wn * Math.sqrt(1 - zeta * zeta);
      const baseDropMv = 1000 * istep / (47 * wd);
      const firstPeak = Math.acos(zeta) / wd;
      const vPts: [number, number][] = [];
      const refPts: [number, number][] = [];
      const tMax = 160;
      let maxDropMv = 0;
      let maxOverMv = 0;

      for (const t of sampleTimes(tMax, [20, 20 + firstPeak, 20 + firstPeak + Math.PI / wd])) {
        let dvMv = 0;
        if (t >= 20) {
          const dt = t - 20;
          dvMv = -baseDropMv * Math.exp(-zeta * wn * dt) * Math.sin(wd * dt);
          if (-dvMv > maxDropMv) maxDropMv = -dvMv;
          if (dvMv > maxOverMv) maxOverMv = dvMv;
        }
        vPts.push([Number(t.toFixed(1)), Number((vout + dvMv / 1000).toFixed(4))]);
        refPts.push([Number(t.toFixed(1)), vout]);
      }

      const ringBad = pm < 45;
      const dropBad = maxDropMv > vout * 50; // >5%
      const satBad = iPeak >= 0.8 * isatLimit;
      const alert = ringBad || dropBad || satBad;

      const verdict = iPeak >= isatLimit
        ? `危险：峰值电流 ${iPeak.toFixed(2)} A 达到或超过电感饱和边界 ${isatLimit} A，需检查限流与饱和后电流上升速率`
        : satBad
          ? `告警：峰值 ${iPeak.toFixed(2)} A 已用尽预留的 20% 饱和电流裕量，需复核电感选型`
        : ringBad
          ? `告警：相位裕度仅 ${pm}°（< 45° 红线），阶跃后出现明显过冲振铃 (+${maxOverMv.toFixed(0)} mV)，需重调补偿网络或 C_ff`
          : dropBad
            ? `告警：瞬态跌落 −${maxDropMv.toFixed(0)} mV 超过 ±5% 供电容差，应加大输出低 ESR 电容并检查带宽`
            : `正常：相位裕度 ${pm}° 阻尼充分，下冲 −${maxDropMv.toFixed(0)} mV 后振铃衰减`;

      return {
        xLabel: '时间 t / µs（t = 20 µs 施加电子负载阶跃）',
        xTicks: [0, 40, 80, 120, 160],
        yLabel: 'V_OUT / V',
        yRange: [vout - Math.max(0.35, maxDropMv / 1000 + 0.03), vout + Math.max(0.35, maxOverMv / 1000 + 0.03)],
        refLine: { value: vout * 0.95, label: '−5% 欠压红线' },
        series: [
          { label: '输出轨 V_OUT(t)', color: '#38bdf8', unit: 'V', points: vPts },
          { label: '目标标称轨', color: '#94a3b8', unit: 'V', points: refPts },
        ],
        metrics: [
          { label: '电感纹波 ΔI_L', value: `${deltaIL.toFixed(2)} A`, status: deltaIL > 2.2 ? 'warn' : 'ok', detail: `f_sw = 500 kHz，占空比 D = ${(duty * 100).toFixed(1)}%` },
          { label: '电感峰值 I_peak', value: `${iPeak.toFixed(2)} A`, status: satBad ? 'bad' : 'ok', detail: `初始负载 0.5 A，I_sat = ${isatLimit} A，预留 20% 裕量` },
          { label: '最大下冲 / 过冲', value: `−${maxDropMv.toFixed(0)} / +${maxOverMv.toFixed(0)} mV`, status: dropBad || ringBad ? 'bad' : 'ok', detail: `容差红线 ±${(vout * 50).toFixed(0)} mV` },
          { label: '环路相位裕度', value: `${pm}°`, status: ringBad ? 'bad' : 'ok', detail: '本题取 PM ≥ 45°，实板还需覆盖电压、负载和器件偏差' },
        ],
        verdict,
        alert,
        currentPath: '导通期：C_IN → 上管 HS-FET → L → C_OUT/负载 → PGND；续流期：PGND → 下管 LS-FET → L → C_OUT/负载',
        reference: { title: 'Coilcraft · 电感选型与饱和电流', url: 'https://www.coilcraft.com/getmedia/0216fb39-cc39-4cd9-a5b2-1578ce1c204e/Doc1189_Coilcraft_Basics-of-Inductor-Selection.pdf#page=2' },
        benchMethod: '在额定范围内做负载阶跃，用直流耦合和合适的偏置观察输出电容两端的压降与恢复，同步记录电流和变化率。对照不同带宽排查尖峰。振铃只能提示阻尼，穿越频率与相位裕度需另测环路增益。',
      };
    },
    questions: [
      {
        prompt: '在 V_IN = 12 V、V_OUT = 3.3 V、f_sw = 500 kHz、L = 4.7 µH 条件下，电感纹波电流 ΔI_L 约为多少 A（保留两位小数）？',
        kind: 'number',
        unit: 'A',
        expected: 1.02,
        tol: 0.03,
        hint: '先算占空比 D = 3.3/12 = 0.275，再算 ΔI_L = (12 − 3.3) × 0.275 / (4.7 × 10^-6 × 500 × 10^3)。',
        explanation: 'D = 0.275，ΔI_L = 8.7 × 0.275 / 2.35 ≈ 1.018 A。',
        gapTag: '电源环路与电感计算',
      },
      {
        prompt: '实测负载阶跃波形时，输出电压出现 4~5 个大幅往复振铃周期才逐渐稳定，应优先验证哪项原因？',
        kind: 'choice',
        expected: 0,
        options: [
          '环路相位裕度过低（欠阻尼），需调整反馈补偿网络或前馈电容',
          '输入滤波电容容量选得过大',
          '输出电压分压反馈电阻精度为 1% 而非 0.1%',
        ],
        hint: '先排除测量回路振铃，再问哪种电路行为可以解释衰减缓慢。仅凭周期数不能反算实板相位裕度。',
        explanation: '多次往复振铃提示闭环阻尼可能不足；改电阻精度无法改变环路相位，应结合波特图重新配置补偿零极点。',
        gapTag: '环路稳定与动态波形',
      },
    ],
  },
  {
    id: 'txline-term',
    code: 'W4',
    title: '高速信号反射与源端串阻匹配（SI 波形）',
    subtitle: '从反射系数 Γ_S / Γ_L 推导过冲、下冲与时钟回勾，决定串阻选值',
    domain: '高速 PCB · SI 完整性',
    derivations: [
      {
        step: '01 首次发射分压与终端全反射',
        formula: 'V_launch = V_DD · Z_0 / (R_out + R_S + Z_0) ， Γ_L = (Z_L − Z_0) / (Z_L + Z_0) ≈ +1',
        physicalMeaning: '驱动器边沿快于 2·t_pd 时，走线呈现特征阻抗 Z_0（如 50 Ω）。发射波沿线传到高阻 CMOS 接收端发生全反射，接收端首次跳变幅值为 2 · V_launch。',
      },
      {
        step: '02 源端匹配吸收二次反射',
        formula: 'Γ_S = (R_out + R_S − Z_0) / (R_out + R_S + Z_0) ；令 R_out + R_S = Z_0 则 Γ_S = 0',
        physicalMeaning: '以 Z_0 = 50 Ω、理想开路为例，若 R_S = 0 Ω 且 R_out = 15 Ω，则 V_launch = 0.77 V_DD，终端冲至 1.54 V_DD（严重过冲！），反射波回源端再次负反射（Γ_S = −0.54），产生往复振铃与回勾。',
      },
      {
        step: '03 走线延时与边沿时间',
        formula: '本例取 t_pd = 6.5 ps/mm × 线长，比较 2 · t_pd 与 0.35 ns 边沿时间',
        physicalMeaning: '120 mm 的往返延时为 1.56 ns，边沿结束后反射才回到源端。比较 0 Ω、33 Ω 和 82 Ω 三组波形，看接收端何时跨过门限。换叠层、边沿或负载后须重算。',
      },
    ],
    params: [
      { key: 'vdd', label: 'IO 电平 V_DD', unit: 'V', min: 1.8, max: 3.3, step: 0.3, initial: 3.3 },
      { key: 'z0', label: '走线特征阻抗 Z_0', unit: 'Ω', min: 40, max: 75, step: 5, initial: 50 },
      { key: 'rout', label: '驱动器输出内阻 R_out', unit: 'Ω', min: 8, max: 35, step: 1, initial: 17 },
      { key: 'rs', label: '源端串联阻尼电阻 R_S', unit: 'Ω', min: 0, max: 82, step: 1, initial: 33 },
      { key: 'len', label: 'PCB 走线长度', unit: 'mm', min: 30, max: 200, step: 10, initial: 120 },
    ],
    presets: [
      { id: 'matched', label: '理想源端匹配 (R_S = 33 Ω)', note: '17 + 33 = 50 Ω = Z_0，接收端一拍到位零过冲', values: { vdd: 3.3, z0: 50, rout: 17, rs: 33, len: 120 } },
      { id: 'unterminated', label: '未加串阻 (R_S = 0 Ω 严重过冲)', note: '理想开路模型峰值超过 4.5 V，实板需复核输入钳位', values: { vdd: 3.3, z0: 50, rout: 17, rs: 0, len: 120 } },
      { id: 'overdamped', label: '串阻过大 (R_S = 82 Ω 阶梯回勾)', note: '首次发射不足半幅，接收端要等多次反射才升到位', values: { vdd: 3.3, z0: 50, rout: 17, rs: 82, len: 120 } },
    ],
    evaluate: (v) => {
      const vdd = v.vdd ?? 3.3;
      const z0 = v.z0 ?? 50;
      const rout = v.rout ?? 17;
      const rs = v.rs ?? 33;
      const len = Math.max(30, Math.min(200, v.len ?? 120));
      const rSrc = rout + rs;
      const tpdNs = (len * 6.5) / 1000; // ns
      const gammaS = (rSrc - z0) / (rSrc + z0);
      const gammaL = 1; // ideal open circuit
      const vLaunch = vdd * (z0 / (rSrc + z0));

      // Lattice diagram reflection sum at receiver (x = len)
      const tMax = Math.max(4, Number((tpdNs * 7.5).toFixed(1)));
      const rxPts: [number, number][] = [];
      const srcPts: [number, number][] = [];
      const tr = 0.35; // ns edge
      const ramp = (t: number, t0: number) => Math.max(0, Math.min(1, (t - t0) / tr));

      let vPeak = 0;
      let firstStep = 0;
      const edges: number[] = [];
      for (let n = 0; n * tpdNs <= tMax; n++) edges.push(n * tpdNs, n * tpdNs + tr);
      for (const t of sampleTimes(tMax, edges)) {
        let vRx = 0;
        let vSrc = vLaunch * ramp(t, 0);
        let amp = vLaunch;
        for (let bounce = 0; (2 * bounce + 1) * tpdNs <= t; bounce++) {
          const tRxArr = (2 * bounce + 1) * tpdNs;
          const vIncRx = amp * (1 + gammaL);
          vRx += vIncRx * ramp(t, tRxArr);
          if (bounce === 0) firstStep = vIncRx;
          const reflected = amp * gammaL;
          vSrc += reflected * (1 + gammaS) * ramp(t, tRxArr + tpdNs);
          amp = reflected * gammaS;
        }
        if (vRx > vPeak) vPeak = vRx;
        rxPts.push([Number(t.toFixed(2)), Number(vRx.toFixed(3))]);
        srcPts.push([Number(t.toFixed(2)), Number(vSrc.toFixed(3))]);
      }

      const overshootPct = Math.max(0, ((vPeak - vdd) / vdd) * 100);
      const underStep = firstStep < vdd * 0.85;
      const alert = overshootPct > 15 || underStep;
      const idealRs = Math.max(0, z0 - rout);

      const verdict = overshootPct > 15
        ? `告警：源端欠阻尼 (Γ_S = ${gammaS.toFixed(2)})，接收端峰值冲至 ${vPeak.toFixed(2)} V（过冲 ${overshootPct.toFixed(0)}%），建议源端串联约 ${idealRs} Ω`
        : underStep
          ? `告警：串阻过大导致过阻尼 (Γ_S = +${gammaS.toFixed(2)})，接收端首次台阶仅 ${firstStep.toFixed(2)} V，时钟边沿易产生阶梯误触发`
          : `本例首跳达标：源端阻抗 ${rSrc} Ω 接近 Z_0=${z0} Ω（Γ_S = ${gammaS.toFixed(2)}），首跳偏差在 15% 以内，过冲 ${overshootPct.toFixed(1)}%`;

      return {
        xLabel: `时间 t / ns（单程传输延时 t_pd = ${tpdNs.toFixed(2)} ns）`,
        xTicks: [0, Number((tMax * 0.25).toFixed(1)), Number((tMax * 0.5).toFixed(1)), Number((tMax * 0.75).toFixed(1)), tMax],
        yLabel: '电压 / V',
        yRange: [0, Number(Math.max(vdd * 1.45, vPeak + 0.4).toFixed(1))],
        refLine: { value: vdd, label: `目标高电平 ${vdd.toFixed(1)} V` },
        series: [
          { label: '接收端 V_RX', color: '#38bdf8', unit: 'V', points: rxPts },
          { label: '发送端(串阻后)', color: '#fbbf24', unit: 'V', points: srcPts },
        ],
        metrics: [
          { label: '源端反射系数 Γ_S', value: gammaS.toFixed(2), status: alert ? 'bad' : 'ok', detail: `推荐匹配 R_S ≈ Z_0 − R_out = ${idealRs} Ω` },
          { label: '接收端峰值 V_peak', value: `${vPeak.toFixed(2)} V`, status: overshootPct > 15 ? 'bad' : 'ok', detail: `过冲幅度 ${overshootPct.toFixed(1)}%（红线 ≤ 15%）` },
          { label: '首跳到达电平', value: `${firstStep.toFixed(2)} V`, status: underStep ? 'warn' : 'ok', detail: '欠阻尼过冲，过阻尼出现中间台阶' },
          { label: '往返延时 2·t_pd', value: `${(2 * tpdNs).toFixed(2)} ns`, status: 'ok', detail: `${len} mm FR-4 微带线往返时间` },
        ],
        verdict,
        alert,
        currentPath: `驱动脚 → R_S → ${z0} Ω 走线 → 接收端，回流沿相邻参考平面返回。图中按高阻开路计算，忽略损耗、输入电容和钳位。`,
        reference: { title: 'TI SCAA045A · 时钟线端接示例', url: 'https://www.ti.com/lit/an/scaa045a/scaa045a.pdf#page=5' },
        benchMethod: '按边沿时间核对探头和示波器的组合带宽与输入电容。用低负载探头分别测串阻后和接收端焊盘，检查门限重复穿越、过冲持续时间及手册允许范围。',
      };
    },
    questions: [
      {
        prompt: '当走线阻抗 Z_0 = 50 Ω、驱动器内阻 R_out = 17 Ω 时，为了消除源端二次反射 (Γ_S = 0)，源端串联阻尼电阻 R_S 应选多少 Ω？',
        kind: 'number',
        unit: 'Ω',
        expected: 33,
        tol: 1,
        hint: '使源端总内阻 R_out + R_S 等于走线特征阻抗 Z_0。',
        explanation: 'R_S = Z_0 − R_out = 50 − 17 = 33 Ω（标准 E24 值），此时反射波返回源端被完全吸收，接收端一次到位无振铃。',
        gapTag: '高速反射与阻抗匹配',
      },
      {
        prompt: 'PCB 布局时，这颗源端串联阻尼电阻 R_S 必须摆放在走线的哪一端？',
        kind: 'choice',
        expected: 0,
        options: [
          '紧贴发送端（Driver）输出引脚，让驱动器与串阻尽量表现为一个匹配源',
          '紧贴接收端（Receiver）输入引脚',
          '摆在走线正中间以实现对称延迟',
        ],
        hint: '源端串联匹配吸收的是从高阻接收端反射回发送端的电磁波。',
        explanation: '把串阻靠近驱动脚，使电阻前的未匹配线段尽量短。若该段延时相对边沿已不可忽略，就要分段建模，复核源端与接收端波形。',
        gapTag: '高速反射与阻抗匹配',
      },
    ],
  },
];

// 4 scenes × 3 slots = 12 entries in studio50-wave: [q0, q1, 'checked'|'']
export function waveState(answers: string[], sceneIdx: number) {
  const scene = WAVE_SCENES[sceneIdx] ?? WAVE_SCENES[0];
  const base = sceneIdx * 3;
  const a0 = answers[base] ?? '';
  const a1 = answers[base + 1] ?? '';
  const ready = a0.trim() !== '' && a1.trim() !== '';
  const submitted = ready && answers[base + 2] === 'checked';
  const grade = (q: WaveQuestion, raw: string) => {
    if (q.kind === 'choice') return raw === String(q.expected);
    const n = numberOf(raw);
    return Number.isFinite(n) && Math.abs(n - q.expected) <= (q.tol ?? 0.05) + 1e-9;
  };
  const ok0 = grade(scene.questions[0], a0);
  const ok1 = grade(scene.questions[1], a1);
  const passed = submitted && ok0 && ok1;
  const update = (slot: 0 | 1 | 2, val: string) => {
    const next = put(answers, base + slot, val, WAVE_SCENES.length * 3);
    if (slot !== 2) next[base + 2] = '';
    return next;
  };
  return { scene, a0, a1, submitted, ready, ok0, ok1, passed, update };
}

export function waveSummary(answers: string[]) {
  const states = WAVE_SCENES.map((_, i) => waveState(answers, i));
  const passed = states.filter(s => s.passed).length;
  const gaps = states.flatMap(s => {
    if (!s.submitted) return [];
    const list: string[] = [];
    if (!s.ok0) list.push(s.scene.questions[0].gapTag);
    if (!s.ok1) list.push(s.scene.questions[1].gapTag);
    return list;
  });
  return { passed, total: WAVE_SCENES.length, gaps };
}

export function designParamsForWave(designA: string[], designB: string[]) {
  for (const rev of ['B', 'A'] as const) {
    const src = rev === 'B' ? designB : designA;
    const design = assessDesign(src, rev);
    if (!design.checks[0][1]) continue;
    const { vin, direct: directLimit } = brief(rev);
    return {
      rev, passed: design.passed,
      values: { vin, directLimit, r1: design.rt, r2: design.rb, c1: design.c, buffer: design.buffer ? 1 : 0, fault: 0 },
    };
  }
  return null;
}
