import { assessDesign, fmt, numberOf, put } from './studio';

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
  series: WaveSeries[];
  metrics: WaveMetric[];
  verdict: string;
  alert: boolean;
  currentPath: string;
  benchMethod: string;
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
        physicalMeaning: '对滤波电容 C1 而言，上游两颗分压电阻与输入源可合并为等效电压源 V_TH 串联内阻 R_TH；所有充放电电流都受 R_TH 限制。',
      },
      {
        step: '02 零状态阶跃微分方程',
        formula: 'V_SENSE(t) = V_TH · (1 − e^(−t / τ)) ， τ = R_TH · C1 ， t90 = ln(10) · τ ≈ 2.303 τ',
        physicalMeaning: 't = 0+ 时电容电压不能突变，全部 V_TH 落在 R_TH 上产生最大初始充电电流 I_0 = V_TH / R_TH；随后电流指数衰减至零。',
      },
      {
        step: '03 ADC 采样回冲与缓冲对比',
        formula: 'ΔV_kick ≈ −V_SENSE · C_SH / (C1 + C_SH) ，恢复时间常数 τ_rec ≈ R_drive · (C1 ∥ C_SH)',
        physicalMeaning: 'SAR ADC 闭合采样开关瞬间，内部未充电的 C_SH (如 20 pF) 从 C1 瞬间抽走电荷；直采时靠 R_TH 慢速补电，若 C1 过小或 R_TH 过大，采样窗结束前电压恢复不及即产生采样误差。',
      },
    ],
    params: [
      { key: 'vin', label: '输入阶跃 V_IN', unit: 'V', min: 5, max: 20, step: 1, initial: 15 },
      { key: 'r1', label: '上臂 R1', unit: 'kΩ', min: 10, max: 160, step: 5, initial: 80 },
      { key: 'r2', label: '下臂 R2', unit: 'kΩ', min: 5, max: 60, step: 1, initial: 20 },
      { key: 'c1', label: '滤波电容 C1', unit: 'nF', min: 0.2, max: 50, step: 0.2, initial: 10 },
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
      const vTarget = r2Open ? Math.min(vIdeal, vClamp) : Math.max(0, vIdeal - vLeakDrop);
      const tauUs = rth * cEff;
      const t90Us = Math.log(10) * tauUs;
      const tMax = Math.max(600, Math.min(2000, Math.ceil((t90Us * 1.6) / 100) * 100));
      const kickTime = Math.round(tMax * 0.72);
      // Kickback magnitude (V) at ADC sampling switch closure
      const kickAmp = buffer ? 0.008 : Math.min(0.45, (vTarget * 0.04) / (cEff + 0.04) + (rth / 100) * 0.05);

      const sensePts: [number, number][] = [];
      const idealPts: [number, number][] = [];
      const steps = 60;
      for (let k = 0; k <= steps; k++) {
        const t = (tMax * k) / steps;
        const base = vTarget * (1 - Math.exp(-t / Math.max(0.5, tauUs)));
        let actual = base;
        if (t >= kickTime && t <= kickTime + tMax * 0.08) {
          const dt = t - kickTime;
          const recTau = buffer ? 6 : Math.max(12, rth * 1.1);
          actual = Math.max(0, base - kickAmp * Math.exp(-dt / recTau));
        }
        sensePts.push([Number(t.toFixed(1)), Number(actual.toFixed(3))]);
        const nomVal = ((vin * r2) / (r1 + r2)) * (1 - Math.exp(-t / Math.max(0.5, ((r1 * r2) / (r1 + r2)) * c1)));
        idealPts.push([Number(t.toFixed(1)), Number(nomVal.toFixed(3))]);
      }

      const overVolt = r2Open || vTarget > 3.3;
      const slow = t90Us > 460;
      const highZ = !buffer && rth > 12;
      const alert = overVolt || slow || highZ || c1Open || hotLeak;
      const verdict = r2Open
        ? `告警：R2 开路导致分压失效，SENSE 冲至 ${vClamp.toFixed(2)} V ESD 钳位线，经 R1 向 3.3 V 轨灌入 ${(((vin - vClamp) / r1) * 1000).toFixed(0)} µA`
        : c1Open
          ? `告警：C1 开路失去局部电荷库，采样回冲深达 ${(kickAmp * 1000).toFixed(0)} mV 且失去低通滤波`
          : hotLeak
            ? `告警：高温 2 µA 漏电经 ${rth.toFixed(1)} kΩ 等效源阻产生 ${(vLeakDrop * 1000).toFixed(1)} mV 直流偏移`
            : overVolt
              ? `告警：稳态输出 ${vTarget.toFixed(2)} V 超过 3.3 V ADC 量程`
              : highZ
                ? `告警：直采等效源阻 ${rth.toFixed(2)} kΩ 超过 12 kΩ 上限，采样窗口内回冲恢复不足`
                : slow
                  ? `提示：建立时间 t90 = ${t90Us.toFixed(1)} µs 偏慢（> 460 µs），请缩小 C1 或优化阻抗`
                  : `正常：${buffer ? '缓冲驱动' : '直采'}稳态 ${vTarget.toFixed(3)} V，t90 = ${t90Us.toFixed(1)} µs，采样回冲 ${(kickAmp * 1000).toFixed(1)} mV`;

      return {
        xLabel: '时间 t / µs（虚线处模拟 ADC 采样开关闭合）',
        xTicks: [0, Math.round(tMax * 0.25), Math.round(tMax * 0.5), Math.round(tMax * 0.75), tMax],
        yLabel: '电压 / V',
        yRange: [0, Math.max(3.8, Number((Math.max(vTarget, 3.4) + 0.3).toFixed(1)))],
        refLine: { value: 3.3, label: 'ADC 上限 3.30 V' },
        series: [
          { label: '实际 SENSE 节点', color: '#38bdf8', unit: 'V', points: sensePts },
          { label: '标称参考曲线', color: '#94a3b8', unit: 'V', points: idealPts },
        ],
        metrics: [
          { label: '等效源阻 R_TH', value: `${fmt(rth, 2)} kΩ`, status: highZ ? 'bad' : 'ok', detail: buffer ? '经 1× 缓冲隔离，ADC 看到的动态阻抗 < 100 Ω' : '直采直接受 R1∥R2 限制' },
          { label: '时间常数 τ / t90', value: `${fmt(tauUs, 1)} / ${fmt(t90Us, 1)} µs`, status: slow || c1Open ? 'warn' : 'ok', detail: 't90 = 2.303 × R_TH × C1' },
          { label: '稳态与漏电偏移', value: `${fmt(vTarget, 3)} V`, status: overVolt || hotLeak ? 'bad' : 'ok', detail: `漏电偏移 −${fmt(vLeakDrop * 1000, 1)} mV` },
          { label: '采样瞬间回冲', value: `${fmt(kickAmp * 1000, 1)} mV`, status: kickAmp > 0.04 ? 'bad' : 'ok', detail: '在采样开关闭合时刻由 C_SH 瞬态抽流引起' },
        ],
        verdict,
        alert,
        currentPath: r2Open
          ? 'VIN → R1 → SENSE → ADC 内部上钳位二极管 → +3V3 供电轨（无 R2 对地分压支路！）'
          : '阶跃上升期：VIN → R1 → (R2 ∥ C1) → GND；稳态期：VIN → R1 → R2 → GND（C1 电流归零）',
        benchMethod: '用 10× 探头配短接地弹簧测 SENSE 对局部 AGND；信号发生器给 0→VIN 方波，对比 ADC 触发采样瞬间是否出现尖刺回冲，并用热风枪局部加热 85 °C 复核漏电漂移。',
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
        formula: 'PMOS 导通条件 V_GS = V_G − V_S < V_GS(th)（如 −2.0 V）；NMOS 需 V_G > V_S + 4.5 V',
        physicalMeaning: '高边开关导通后源/漏端接近 V_IN（如 12 V）。用 NMOS 必须额外加升压自举/电荷泵把栅极抬到 16.5 V 以上；用 PMOS 只需下拉栅极低于 V_IN 即可完全进入低阻欧姆区。',
      },
      {
        step: '02 米勒平台与容性负载浪涌电流',
        formula: 'I_G ≈ (V_IN − |V_GP|) / R_G ， dV_OUT/dt ≈ I_G / C_gd ， I_inrush = C_LOAD · dV_OUT/dt',
        physicalMeaning: '当 |V_GS| 升至米勒平台 V_GP 后，栅极电流几乎全部用于对跨接栅漏的米勒电容 C_gd 充放电，V_GS 出现水平平台，同时 V_OUT 线性攀升。此时 PMOS 同时承受高 V_DS 与大 I_inrush，瞬时热应力最大。',
      },
      {
        step: '03 栅极上拉电阻 R_PU 与高温关断漏电约束',
        formula: '关断残余 |V_GS,off| = I_leak(T_J) · R_PU < 0.5 · |V_GS(th,min)|',
        physicalMeaning: 'R_PU 越大（如 100 kΩ），关断时泄放 C_iss 越慢，且高温下控制三极管/NMOS 或 PCB 污渍产生几十 µA 漏电就会在 R_PU 上抬出数伏压降，导致 PMOS 处于半导通线性区过热烧毁。',
      },
    ],
    params: [
      { key: 'vin', label: '供电电压 V_IN', unit: 'V', min: 5, max: 24, step: 1, initial: 12 },
      { key: 'rg', label: '栅极驱动/下拉电阻 R_G', unit: 'kΩ', min: 1, max: 100, step: 1, initial: 10 },
      { key: 'cload', label: '后级容性负载 C_LOAD', unit: 'µF', min: 10, max: 470, step: 10, initial: 100 },
      { key: 'rpu', label: 'G-S 上拉关断电阻 R_PU', unit: 'kΩ', min: 10, max: 200, step: 10, initial: 10 },
      { key: 'ileak', label: '高温控制端漏电 I_leak', unit: 'µA', min: 0, max: 50, step: 2, initial: 2 },
    ],
    presets: [
      { id: 'nominal', label: '推荐 10 kΩ 缓启 (12V/100µF)', note: '斜率适中、浪涌可控、高温关断余量充足', values: { vin: 12, rg: 10, cload: 100, rpu: 10, ileak: 2 } },
      { id: 'fast-inrush', label: 'R_G 过小 (1 kΩ) 大浪涌', note: '开得太快导致 I_inrush 暴涨拉塌前级电源', values: { vin: 12, rg: 1, cload: 220, rpu: 10, ileak: 2 } },
      { id: 'slow-soa', label: 'R_G=100 kΩ 过慢开关热应力', note: '米勒平台拉长数毫秒，器件长时间停在线性区过热', values: { vin: 12, rg: 100, cload: 220, rpu: 10, ileak: 2 } },
      { id: 'hot-off-fail', label: 'R_PU=100 kΩ + 高温漏电 20 µA', note: '关断时 |V_GS|=2.0 V 踩到阈值，PMOS 关不断烧管', values: { vin: 12, rg: 10, cload: 100, rpu: 100, ileak: 20 } },
    ],
    evaluate: (v) => {
      const vin = v.vin ?? 12;
      const rg = Math.max(1, v.rg ?? 10);
      const cload = Math.max(10, v.cload ?? 100);
      const rpu = Math.max(10, v.rpu ?? 10);
      const ileak = Math.max(0, v.ileak ?? 2);

      // Teaching MOSFET model: Vth = -1.8V, Vgp = -2.8V, Qgd = 12nC, Ciss = 1.5nF
      const vth = 1.8;
      const vgp = 2.8;
      const qgdNc = 12;
      const cissNf = 1.5;
      const vDrive = Math.min(10, vin); // clamped by zener at 10V
      const iGateMa = Math.max(0.05, (vDrive - vgp) / rg);
      const tDelayUs = rg * cissNf * Math.log(vDrive / Math.max(0.5, vDrive - vgp));
      const tMillerUs = (qgdNc / iGateMa); // nC / mA = us
      const dvdtVms = vin / Math.max(0.01, tMillerUs / 1000); // V / ms
      const inrushA = (cload * 1e-6) * (dvdtVms * 1e3); // F * V/s = A
      const energyMj = 0.5 * vin * inrushA * (tMillerUs * 1e-3); // V*A*ms = mJ
      const vgsLeakOff = (ileak * rpu) / 1000; // uA * kOhm = mV -> V

      const tTotalMs = Math.max(0.5, Math.min(20, Number(((tDelayUs + tMillerUs * 2.4) / 1000).toFixed(2))));
      const voutPts: [number, number][] = [];
      const vgsMagPts: [number, number][] = [];
      const steps = 60;
      for (let k = 0; k <= steps; k++) {
        const tMs = (tTotalMs * k) / steps;
        const tUs = tMs * 1000;
        let vgsMag = 0;
        let vout = 0;
        if (tUs < tDelayUs) {
          vgsMag = vDrive * (1 - Math.exp(-tUs / Math.max(1, rg * cissNf)));
          vout = 0;
        } else if (tUs < tDelayUs + tMillerUs) {
          const frac = (tUs - tDelayUs) / Math.max(1, tMillerUs);
          vgsMag = vgp;
          vout = vin * frac;
        } else {
          const dt = tUs - (tDelayUs + tMillerUs);
          vgsMag = vgp + (vDrive - vgp) * (1 - Math.exp(-dt / Math.max(1, rg * cissNf)));
          vout = vin;
        }
        voutPts.push([Number(tMs.toFixed(3)), Number(vout.toFixed(2))]);
        vgsMagPts.push([Number(tMs.toFixed(3)), Number(vgsMag.toFixed(2))]);
      }

      const leakFail = vgsLeakOff >= vth * 0.65;
      const inrushHigh = inrushA > 6;
      const soaRisk = tMillerUs > 1500 && energyMj > 15;
      const alert = leakFail || inrushHigh || soaRisk;

      const verdict = leakFail
        ? `危险：关断态高温漏电在 R_PU 上产生 |V_GS| = ${vgsLeakOff.toFixed(2)} V（逼近或超过阈值 ${vth} V），PMOS 无法可靠关断，极易停在线性区过热！`
        : inrushHigh
          ? `告警：R_G 过小导致米勒过渡仅 ${tMillerUs.toFixed(0)} µs，容性负载浪涌高达 ${inrushA.toFixed(2)} A，可能拉塌前级电源触发欠压复位`
          : soaRisk
            ? `告警：R_G 过大将米勒平台拖长至 ${(tMillerUs / 1000).toFixed(2)} ms，单次开启线性区热耗散 ${energyMj.toFixed(1)} mJ，需核查芯片 SOA 曲线`
            : `正常：米勒平台 ${tMillerUs.toFixed(0)} µs，浪涌 ${inrushA.toFixed(2)} A，关断漏电残压仅 ${vgsLeakOff.toFixed(2)} V（远低于 ${vth} V 阈值），完全进入低阻欧姆区`;

      return {
        xLabel: '开启时间 t / ms',
        xTicks: [0, Number((tTotalMs * 0.25).toFixed(2)), Number((tTotalMs * 0.5).toFixed(2)), Number((tTotalMs * 0.75).toFixed(2)), tTotalMs],
        yLabel: '电压 / V',
        yRange: [0, Math.max(14, vin + 2)],
        refLine: { value: vgp, label: `米勒平台 |V_GP| = ${vgp} V` },
        series: [
          { label: '输出电压 V_OUT', color: '#38bdf8', unit: 'V', points: voutPts },
          { label: '栅源压差 |V_GS|', color: '#fbbf24', unit: 'V', points: vgsMagPts },
        ],
        metrics: [
          { label: '米勒平台时长', value: tMillerUs >= 1000 ? `${(tMillerUs / 1000).toFixed(2)} ms` : `${tMillerUs.toFixed(0)} µs`, status: soaRisk ? 'bad' : 'ok', detail: 'V_OUT 线性上升与最高开关热应力阶段' },
          { label: '估算浪涌电流 I_inrush', value: `${inrushA.toFixed(2)} A`, status: inrushHigh ? 'bad' : 'ok', detail: 'I_inrush = C_LOAD × dV_OUT/dt' },
          { label: '单次开关能量', value: `${energyMj.toFixed(2)} mJ`, status: soaRisk ? 'warn' : 'ok', detail: '需落在 MOSFET 手册单脉冲 SOA 安全区内' },
          { label: '高温关断残压 |V_GS,off|', value: `${vgsLeakOff.toFixed(2)} V`, status: leakFail ? 'bad' : 'ok', detail: `由 I_leak × R_PU 决定，须远小于 V_GS(th)=${vth} V` },
        ],
        verdict,
        alert,
        currentPath: '开启瞬态：V_IN → Q_PMOS(S→D) → C_LOAD → GND，同时栅极支路 V_IN → C_gd / C_gs → R_G → 低边控制 NMOS → GND',
        benchMethod: '双通道示波器同时捕获 V_G（或差分测 V_GS）与 V_OUT，单次上升沿触发，核对米勒平台宽度与浪涌电流探头峰值；关断态下热风枪加热至 85 °C 测 V_GS 是否仍接近 0 V。',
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
        prompt: '把栅极串联电阻 R_G 从 10 kΩ 增大到 100 kΩ 后，开启波形最直接的变化和风险是？',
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
        physicalMeaning: '开关管导通期电感储能斜率 (V_IN−V_OUT)/L，关断期续流释放斜率 −V_OUT/L；工程常取纹波率 r = ΔI_L / I_LOAD ∈ [0.2, 0.4]。',
      },
      {
        step: '02 负载阶跃瞬态与相位裕度 PM',
        formula: '阻尼比 ζ ≈ PM / 100° ， PM < 35° 时阶跃响应出现明显多次衰减振铃甚至持续振荡',
        physicalMeaning: '突发加载瞬间电感电流来不及跃变，靠输出电容 COUT 顶住压降；随后误差放大器调大占空比拉回电压，相位裕度决定恢复过程是一拍稳住还是剧烈振铃。',
      },
      {
        step: '03 电感饱和电流边界 I_sat',
        formula: 'I_peak = I_LOAD + ΔI_L / 2 < 0.8 × I_sat',
        physicalMeaning: '一旦峰值电流越过磁芯饱和点，电感量断崖式跌落，di/dt 飙升产生尖峰电流触发逐周期限流或直接烧毁上管。',
      },
    ],
    params: [
      { key: 'vin', label: '输入电压 V_IN', unit: 'V', min: 8, max: 24, step: 1, initial: 12 },
      { key: 'vout', label: '输出电压 V_OUT', unit: 'V', min: 1.8, max: 5.0, step: 0.1, initial: 3.3 },
      { key: 'luh', label: '功率电感 L', unit: 'µH', min: 2.2, max: 22, step: 0.2, initial: 4.7 },
      { key: 'pm', label: '环路相位裕度 PM', unit: '°', min: 15, max: 75, step: 5, initial: 60 },
      { key: 'istep', label: '负载阶跃 ΔI_LOAD', unit: 'A', min: 0.5, max: 4.0, step: 0.5, initial: 1.5 },
    ],
    presets: [
      { id: 'healthy', label: '健康环路 (PM=60°, 4.7µH)', note: '单次小幅下冲后迅速单调回稳，无持续振铃', values: { vin: 12, vout: 3.3, luh: 4.7, pm: 60, istep: 1.5 } },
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
      const wn = 2 * Math.PI * 0.035; // rad/us (~35kHz crossover)
      const baseDropMv = (istep * 38) * (4.7 / Math.pow(luh, 0.35)) * (1 / Math.max(0.35, zeta));
      const vPts: [number, number][] = [];
      const refPts: [number, number][] = [];
      const tMax = 160;
      let maxDropMv = 0;
      let maxOverMv = 0;

      for (let k = 0; k <= 64; k++) {
        const t = (tMax * k) / 64;
        let dvMv = 0;
        if (t >= 20) {
          const dt = t - 20;
          const wd = wn * Math.sqrt(Math.max(0.05, 1 - zeta * zeta));
          dvMv = -baseDropMv * Math.exp(-zeta * wn * dt) * Math.sin(wd * dt);
          if (-dvMv > maxDropMv) maxDropMv = -dvMv;
          if (dvMv > maxOverMv) maxOverMv = dvMv;
        }
        vPts.push([Number(t.toFixed(1)), Number((vout + dvMv / 1000).toFixed(4))]);
        refPts.push([Number(t.toFixed(1)), vout]);
      }

      const ringBad = pm < 40;
      const dropBad = maxDropMv > vout * 50; // >5%
      const satBad = iPeak > isatLimit;
      const alert = ringBad || dropBad || satBad;

      const verdict = satBad
        ? `危险：峰值电流 ${iPeak.toFixed(2)} A 超过电感饱和边界 ${isatLimit} A，磁芯饱和将引发开关管过流`
        : ringBad
          ? `告警：相位裕度仅 ${pm}°（< 45° 红线），阶跃后出现明显过冲振铃 (+${maxOverMv.toFixed(0)} mV)，需重调补偿网络或 C_ff`
          : dropBad
            ? `告警：瞬态跌落 −${maxDropMv.toFixed(0)} mV 超过 ±5% 供电容差，应加大输出低 ESR 电容并检查带宽`
            : `正常：相位裕度 ${pm}° 阻尼充分，下冲 −${maxDropMv.toFixed(0)} mV 后迅速单调回稳`;

      return {
        xLabel: '时间 t / µs（t = 20 µs 施加电子负载阶跃）',
        xTicks: [0, 40, 80, 120, 160],
        yLabel: 'V_OUT / V',
        yRange: [Number((vout - 0.35).toFixed(2)), Number((vout + 0.35).toFixed(2))],
        refLine: { value: Number((vout * 0.95).toFixed(2)), label: '−5% 欠压红线' },
        series: [
          { label: '输出轨 V_OUT(t)', color: '#38bdf8', unit: 'V', points: vPts },
          { label: '目标标称轨', color: '#94a3b8', unit: 'V', points: refPts },
        ],
        metrics: [
          { label: '电感纹波 ΔI_L', value: `${deltaIL.toFixed(2)} A`, status: deltaIL > 2.2 ? 'warn' : 'ok', detail: `f_sw = 500 kHz，占空比 D = ${(duty * 100).toFixed(1)}%` },
          { label: '电感峰值 I_peak', value: `${iPeak.toFixed(2)} A`, status: satBad ? 'bad' : 'ok', detail: `示例电感饱和线 ${isatLimit} A` },
          { label: '最大下冲 / 过冲', value: `−${maxDropMv.toFixed(0)} / +${maxOverMv.toFixed(0)} mV`, status: dropBad || ringBad ? 'bad' : 'ok', detail: `容差红线 ±${(vout * 50).toFixed(0)} mV` },
          { label: '环路相位裕度', value: `${pm}°`, status: ringBad ? 'bad' : 'ok', detail: '工程量产目标 PM ≥ 45°（建议 55°~65°）' },
        ],
        verdict,
        alert,
        currentPath: '导通期：C_IN → 上管 HS-FET → L → C_OUT/负载 → PGND；续流期：PGND → 下管 LS-FET → L → C_OUT/负载',
        benchMethod: '示波器切 AC 耦合 + 20 MHz 带宽限制 + 探头接地弹簧直接点输出电容两端，施加 10%→90% 负载阶跃；数波形振铃周期判断相位裕度，并用 Bode 分析仪复核穿越频率与 PM。',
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
        prompt: '实测负载阶跃波形时，输出电压出现 4~5 个大幅往复振铃周期才逐渐稳定，最核心的根因是？',
        kind: 'choice',
        expected: 0,
        options: [
          '环路相位裕度过低（欠阻尼），需调整反馈补偿网络或前馈电容',
          '输入滤波电容容量选得过大',
          '输出电压分压反馈电阻精度为 1% 而非 0.1%',
        ],
        hint: '二阶闭环系统的振铃次数直接由阻尼比 ζ（对应相位裕度 PM）决定。',
        explanation: '多次往复振铃说明相位裕度远低于 45°，闭环阻尼不足；改电阻精度无法改变环路相位，应结合波特图重新配置补偿零极点。',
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
        physicalMeaning: '若 R_S = 0 Ω 且 R_out = 15 Ω，则 V_launch = 0.77 V_DD，终端冲至 1.54 V_DD（严重过冲！），反射波回源端再次负反射（Γ_S = −0.54），产生往复振铃与回勾。',
      },
      {
        step: '03 临界走线长度判据',
        formula: 't_pd ≈ 6.5 ps/mm (FR-4) ；当 2 · t_pd > t_rise / 2 必须按传输线端接',
        physicalMeaning: '时钟边沿 0.5 ns 时，走线超过 ~20 mm 即呈现显著传输线效应，源端串阻必须紧贴驱动端引脚（距芯片 < 5 mm）放置！',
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
      { id: 'matched', label: '完美源端匹配 (R_S = 33 Ω)', note: '17 + 33 = 50 Ω = Z_0，接收端一拍到位零过冲', values: { vdd: 3.3, z0: 50, rout: 17, rs: 33, len: 120 } },
      { id: 'unterminated', label: '未加串阻 (R_S = 0 Ω 严重过冲)', note: '峰值冲破 4.5 V 触发 ESD 钳位并产生下冲回勾', values: { vdd: 3.3, z0: 50, rout: 17, rs: 0, len: 120 } },
      { id: 'overdamped', label: '串阻过大 (R_S = 82 Ω 阶梯回勾)', note: '首次发射不足半幅，接收端要等多次反射才升到位', values: { vdd: 3.3, z0: 50, rout: 17, rs: 82, len: 120 } },
    ],
    evaluate: (v) => {
      const vdd = v.vdd ?? 3.3;
      const z0 = v.z0 ?? 50;
      const rout = v.rout ?? 17;
      const rs = v.rs ?? 33;
      const len = v.len ?? 120;
      const rSrc = rout + rs;
      const tpdNs = (len * 6.5) / 1000; // ns
      const gammaS = (rSrc - z0) / (rSrc + z0);
      const gammaL = 0.96; // high-Z CMOS receiver
      const vLaunch = vdd * (z0 / (rSrc + z0));

      // Lattice diagram reflection sum at receiver (x = len)
      const tMax = Math.max(4, Number((tpdNs * 7.5).toFixed(1)));
      const rxPts: [number, number][] = [];
      const srcPts: [number, number][] = [];
      const tr = 0.35; // ns edge
      const ramp = (t: number, t0: number) => Math.max(0, Math.min(1, (t - t0) / tr));

      let vPeak = 0;
      let firstStep = 0;
      for (let k = 0; k <= 70; k++) {
        const t = (tMax * k) / 70;
        let vRx = 0;
        let vSrc = 0;
        let amp = vLaunch;
        for (let bounce = 0; bounce < 5; bounce++) {
          const tRxArr = (2 * bounce + 1) * tpdNs;
          const vIncRx = amp * (1 + gammaL);
          vRx += vIncRx * ramp(t, tRxArr);
          if (bounce === 0) firstStep = vIncRx;

          const tSrcArr = 2 * bounce * tpdNs;
          const vSrcInc = bounce === 0 ? vLaunch : amp * (1 + gammaS);
          vSrc += vSrcInc * ramp(t, tSrcArr);
          amp = amp * gammaL * gammaS;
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
          : `正常：源端阻抗 ${rSrc} Ω 接近 Z_0=${z0} Ω（Γ_S = ${gammaS.toFixed(2)}），接收端单调建立，过冲仅 ${overshootPct.toFixed(1)}%`;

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
          { label: '源端反射系数 Γ_S', value: gammaS.toFixed(2), status: Math.abs(gammaS) > 0.22 ? 'bad' : 'ok', detail: `推荐匹配 R_S ≈ Z_0 − R_out = ${idealRs} Ω` },
          { label: '接收端峰值 V_peak', value: `${vPeak.toFixed(2)} V`, status: overshootPct > 15 ? 'bad' : 'ok', detail: `过冲幅度 ${overshootPct.toFixed(1)}%（红线 ≤ 15%）` },
          { label: '首跳到达电平', value: `${firstStep.toFixed(2)} V`, status: underStep ? 'warn' : 'ok', detail: '欠阻尼过冲，过阻尼出现中间台阶' },
          { label: '往返延时 2·t_pd', value: `${(2 * tpdNs).toFixed(2)} ns`, status: 'ok', detail: `${len} mm FR-4 微带线往返时间` },
        ],
        verdict,
        alert,
        currentPath: '高速上升沿瞬间信号与参考地平面构成闭环：驱动脚 → R_S → 50 Ω 走线 → 接收端寄生电容 C_in → 紧邻 GND 参考平面镜像回流',
        benchMethod: '使用高带宽有源探头或 500 MHz+ 10× 探头配合极短弹簧针直接点接收端芯片焊盘（避免长鳄鱼夹地线引入假振铃），检查单调性与过冲是否超芯片绝对最大耐压。',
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
          '紧贴发送端（Driver）输出引脚，确保反射波返回源端前先经过匹配电阻',
          '紧贴接收端（Receiver）输入引脚',
          '摆在走线正中间以实现对称延迟',
        ],
        hint: '源端串联匹配吸收的是从高阻接收端反射回发送端的电磁波。',
        explanation: '串联匹配电阻必须紧贴驱动源引脚（通常 < 5 mm），否则驱动脚到串阻之间会形成未匹配短桩并延迟源端吸收，无法消除过冲。',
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
  const submitted = answers[base + 2] === 'checked';
  const grade = (q: WaveQuestion, raw: string) => {
    if (q.kind === 'choice') return raw === String(q.expected);
    const n = numberOf(raw);
    return Number.isFinite(n) && Math.abs(n - q.expected) <= (q.tol ?? 0.05) + 1e-9;
  };
  const ok0 = grade(scene.questions[0], a0);
  const ok1 = grade(scene.questions[1], a1);
  const ready = a0.trim() !== '' && a1.trim() !== '';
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
  const bOk = assessDesign(designB, 'B');
  const aOk = assessDesign(designA, 'A');
  const useB = bOk.ready || designB.some(Boolean);
  const src = useB ? designB : designA;
  const rev: 'A' | 'B' = useB ? 'B' : 'A';
  const r1 = numberOf(src[1]);
  const r2 = numberOf(src[2]);
  const c1 = numberOf(src[3]);
  if (!Number.isFinite(r1) || !Number.isFinite(r2) || !Number.isFinite(c1)) return null;
  return {
    rev,
    passed: rev === 'B' ? bOk.passed : aOk.passed,
    values: {
      vin: rev === 'B' ? 15 : 12,
      r1: Math.max(10, Math.min(160, r1)),
      r2: Math.max(5, Math.min(60, r2)),
      c1: Math.max(0.2, Math.min(50, c1)),
      buffer: src[0] === 'buffer' ? 1 : 0,
      fault: 0,
    },
  };
}
