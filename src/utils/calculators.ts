export interface CalcError {
  ok: false;
  error: string;
}

/** Standard IEC 60063 E24 (5%) resistor decade series (24 values). */
export const E24_SERIES: readonly number[] = [
  1.0, 1.1, 1.2, 1.3, 1.5, 1.6, 1.8, 2.0,
  2.2, 2.4, 2.7, 3.0, 3.3, 3.6, 3.9, 4.3,
  4.7, 5.1, 5.6, 6.2, 6.8, 7.5, 8.2, 9.1,
];

/** Standard IEC 60063 E96 (1%) resistor decade series (96 values). */
export const E96_SERIES: readonly number[] = [
  1.00, 1.02, 1.05, 1.07, 1.10, 1.13, 1.15, 1.18,
  1.21, 1.24, 1.27, 1.30, 1.33, 1.37, 1.40, 1.43,
  1.47, 1.50, 1.54, 1.58, 1.62, 1.65, 1.69, 1.74,
  1.78, 1.82, 1.87, 1.91, 1.96, 2.00, 2.05, 2.10,
  2.15, 2.21, 2.26, 2.32, 2.37, 2.43, 2.49, 2.55,
  2.61, 2.67, 2.74, 2.80, 2.87, 2.94, 3.01, 3.09,
  3.16, 3.24, 3.32, 3.40, 3.48, 3.57, 3.65, 3.74,
  3.83, 3.92, 4.02, 4.12, 4.22, 4.32, 4.42, 4.53,
  4.64, 4.75, 4.87, 4.99, 5.11, 5.23, 5.36, 5.49,
  5.62, 5.76, 5.90, 6.04, 6.19, 6.34, 6.49, 6.65,
  6.81, 6.98, 7.15, 7.32, 7.50, 7.68, 7.87, 8.06,
  8.25, 8.45, 8.66, 8.87, 9.09, 9.31, 9.53, 9.76,
];

function isPositiveFinite(value: number): boolean {
  return Number.isFinite(value) && value > 0;
}

function isNonNegativeFinite(value: number): boolean {
  return Number.isFinite(value) && value >= 0;
}

/**
 * Find the closest standard resistor value in a decade series across decades.
 * When `minRatio` is supplied (e.g. 0.9), only candidates >= target * minRatio are considered.
 */
function findStandardValue(
  target: number,
  series: readonly number[],
  minRatio = 0
): number {
  if (!isPositiveFinite(target)) return Number.NaN;

  const baseExp = Math.floor(Math.log10(target));
  if (!Number.isFinite(baseExp)) return Number.NaN;

  const minAllowed = target * minRatio;

  let bestValue = Number.NaN;
  let bestDiff = Number.POSITIVE_INFINITY;

  for (const exp of [baseExp - 1, baseExp, baseExp + 1]) {
    const scale = Math.pow(10, exp);
    if (!isPositiveFinite(scale)) continue;
    for (const mantissa of series) {
      const raw = mantissa * scale;
      if (!isPositiveFinite(raw)) continue;
      const candidate = Number(raw.toPrecision(6));
      if (!isPositiveFinite(candidate) || candidate < minAllowed) continue;
      const diff = Math.abs(candidate - target);
      if (Number.isFinite(diff) && diff < bestDiff) {
        bestDiff = diff;
        bestValue = candidate;
      }
    }
  }

  return bestValue;
}

/* -------------------------------------------------------------------------- */
/* 1. IPC-2221 PCB Trace Width & Voltage Drop Calculator                      */
/* -------------------------------------------------------------------------- */

export interface TraceWidthInput {
  currentA: number;
  copperOz: number;
  tempRiseC: number;
  layer: 'external' | 'internal';
  lengthMm: number;
}

export type TraceWidthResult =
  | {
      ok: true;
      areaMil2: number;
      thicknessMil: number;
      widthMil: number;
      widthMm: number;
      resistanceOhm: number;
      voltageDropMv: number;
      powerLossMw: number;
      advice: string;
    }
  | CalcError;

export function calcTraceWidth(input: TraceWidthInput): TraceWidthResult {
  const { currentA, copperOz, tempRiseC, layer, lengthMm } = input;

  if (
    !isPositiveFinite(currentA) ||
    !isPositiveFinite(copperOz) ||
    !isPositiveFinite(tempRiseC) ||
    !isPositiveFinite(lengthMm)
  ) {
    return {
      ok: false,
      error: '电流、铜厚、温升和走线长度必须为大于 0 的有限数值。',
    };
  }

  const k = layer === 'external' ? 0.048 : 0.024;
  const areaMil2 = Math.pow(
    currentA / (k * Math.pow(tempRiseC, 0.44)),
    1 / 0.725
  );
  const thicknessMil = copperOz * 1.378;
  const widthMil = areaMil2 / thicknessMil;
  const widthMm = widthMil * 0.0254;

  // Copper resistivity at 25°C + tempRiseC
  const rho = 1.72e-8 * (1 + 0.00393 * tempRiseC);
  const areaM2 = widthMm * 1e-3 * (copperOz * 35e-6);
  const resistanceOhm = (rho * (lengthMm * 1e-3)) / areaM2;
  const voltageDropMv = currentA * resistanceOhm * 1000;
  const powerLossMw = currentA * currentA * resistanceOhm * 1000;

  if (
    !isPositiveFinite(areaMil2) ||
    !isPositiveFinite(thicknessMil) ||
    !isPositiveFinite(widthMil) ||
    !isPositiveFinite(widthMm) ||
    !isPositiveFinite(resistanceOhm) ||
    !Number.isFinite(voltageDropMv) ||
    !Number.isFinite(powerLossMw)
  ) {
    return {
      ok: false,
      error: '输入参数超出可计算的合理数值范围（发生溢出或下溢），请检查单位与数量级。',
    };
  }

  let advice: string;
  if (widthMm > 2.5 || voltageDropMv > 50) {
    advice =
      '当前线宽较大或压降超过 50 mV，建议改用大面积动态铺铜（Dynamic Shape）、升级 2oz 铜厚或双面并联铺铜过孔阵列以降低温升与压降。';
  } else {
    advice =
      '常规走线可满足温升与压降要求；工程上建议按计算值留出 20%~30% 线宽余量，并在电源大电流端加泪滴与多过孔换层。';
  }

  return {
    ok: true,
    areaMil2,
    thicknessMil,
    widthMil,
    widthMm,
    resistanceOhm,
    voltageDropMv,
    powerLossMw,
    advice,
  };
}

/* -------------------------------------------------------------------------- */
/* 2. IPC-2141 Microstrip & Stripline Impedance Calculator                    */
/* -------------------------------------------------------------------------- */

export interface ImpedanceInput {
  topology: 'microstrip' | 'stripline';
  er: number;
  hMil: number;
  wMil: number;
  tMil: number;
  sMil: number;
}

export type ImpedanceResult =
  | {
      ok: true;
      z0: number;
      zDiff: number;
      standardHints: string[];
      advice: string;
    }
  | CalcError;

const IMPEDANCE_STANDARD_HINTS: string[] = [
  '单端通用（时钟 / RF / DDR 单端）：50 Ω',
  'USB 2.0 / USB 3.x 差分对：90 Ω',
  'Ethernet / PCIe / HDMI / LVDS / SATA 差分对：100 Ω',
];

export function calcImpedance(input: ImpedanceInput): ImpedanceResult {
  const { topology, er, hMil, wMil, tMil, sMil } = input;

  if (
    !isPositiveFinite(er) ||
    er < 1 ||
    !isPositiveFinite(hMil) ||
    !isPositiveFinite(wMil) ||
    !isPositiveFinite(tMil) ||
    !isPositiveFinite(sMil)
  ) {
    return {
      ok: false,
      error: '介电常数 Er（≥ 1）及所有几何尺寸（H、W、T、S）必须为大于 0 的有限数值。',
    };
  }

  let z0: number;
  let zDiff: number;

  if (topology === 'microstrip') {
    const logArg = (5.98 * hMil) / (0.8 * wMil + tMil);
    if (!Number.isFinite(logArg) || logArg <= 1) {
      return {
        ok: false,
        error:
          '微带线几何参数超出 IPC-2141 有效范围（线宽/铜厚相对介质厚度过大），请增大介质厚度 H 或减小线宽 W。',
      };
    }
    z0 = (87 / Math.sqrt(er + 1.41)) * Math.log(logArg);
    zDiff = 2 * z0 * (1 - 0.48 * Math.exp(-0.96 * (sMil / hMil)));
  } else {
    const logArg = (4 * hMil) / (0.67 * Math.PI * (0.8 * wMil + tMil));
    if (!Number.isFinite(logArg) || logArg <= 1) {
      return {
        ok: false,
        error:
          '对称带状线几何参数超出 IPC-2141 有效范围（线宽/铜厚相对两参考层总间距 H 过大），请增大介质总厚 H 或减小线宽 W。',
      };
    }
    z0 = (60 / Math.sqrt(er)) * Math.log(logArg);
    zDiff = 2 * z0 * (1 - 0.347 * Math.exp(-2.9 * (sMil / hMil)));
  }

  if (!Number.isFinite(z0) || !Number.isFinite(zDiff) || z0 <= 0 || zDiff <= 0) {
    return {
      ok: false,
      error: '阻抗计算结果异常，请检查输入几何参数是否合理。',
    };
  }

  const advice =
    'IPC-2141 适用于前期快速估算（常见目标：单端 50 Ω、USB 90 Ω、Ethernet/PCIe 100 Ω）。量产前务必向 PCB 板厂索取实际压合叠层参数并用 Polar Si9000 核算最终线宽/线距。';

  return {
    ok: true,
    z0,
    zDiff,
    standardHints: [...IMPEDANCE_STANDARD_HINTS],
    advice,
  };
}

/* -------------------------------------------------------------------------- */
/* 3. Via Current Capacity & Parasitic Inductance Calculator                  */
/* -------------------------------------------------------------------------- */

export interface ViaInput {
  drillMm: number;
  padMm: number;
  boardThicknessMm: number;
  totalCurrentA: number;
  platingMil?: number;
}

export type ViaResult =
  | {
      ok: true;
      areaMil2: number;
      annularRingMm: number;
      singleViaCurrentA: number;
      inductanceNh: number;
      recommendedVias: number;
      advice: string;
    }
  | CalcError;

export function calcViaParams(input: ViaInput): ViaResult {
  const { drillMm, padMm, boardThicknessMm, totalCurrentA } = input;
  const platingMil = input.platingMil ?? 1;

  if (
    !isPositiveFinite(drillMm) ||
    !isPositiveFinite(padMm) ||
    !isPositiveFinite(boardThicknessMm) ||
    !isPositiveFinite(totalCurrentA) ||
    !isPositiveFinite(platingMil)
  ) {
    return {
      ok: false,
      error: '钻孔径、焊盘径、板厚、总电流和孔壁镀铜厚度必须为大于 0 的有限数值。',
    };
  }

  if (padMm <= drillMm) {
    return {
      ok: false,
      error: '焊盘直径必须大于钻孔直径，以保证有效孔环（Annular Ring）。',
    };
  }

  const drillMil = drillMm / 0.0254;
  const areaMil2 = Math.PI * (drillMil * platingMil + platingMil * platingMil);
  // IPC-2221 conservative 10°C rise, external k = 0.048
  const singleViaCurrentA =
    0.048 * Math.pow(10, 0.44) * Math.pow(areaMil2, 0.725);

  const hIn = boardThicknessMm / 25.4;
  const dIn = drillMm / 25.4;
  const indFactor = Math.log((4 * hIn) / dIn) + 1;
  if (!Number.isFinite(indFactor) || indFactor <= 0) {
    return {
      ok: false,
      error: '板厚与钻孔径比值过小，无法使用标准过孔寄生电感近似公式。',
    };
  }

  const inductanceNh = 5.08 * hIn * indFactor;
  const recommendedVias = Math.max(
    1,
    Math.ceil((totalCurrentA * 1.5) / singleViaCurrentA)
  );
  const annularRingMm = (padMm - drillMm) / 2;

  if (
    !isPositiveFinite(areaMil2) ||
    !isPositiveFinite(annularRingMm) ||
    !isPositiveFinite(singleViaCurrentA) ||
    !isPositiveFinite(inductanceNh) ||
    !isPositiveFinite(recommendedVias)
  ) {
    return {
      ok: false,
      error: '过孔计算结果超出合理数值范围（发生溢出或下溢），请检查输入参数。',
    };
  }

  const advice =
    annularRingMm < 0.1 - 1e-9
      ? `单边孔环仅 ${annularRingMm.toFixed(3)} mm（建议 ≥ 0.10 mm），存在钻偏破环风险；电源换层建议均匀布置至少 ${recommendedVias} 颗过孔（已含 1.5x 降额余量）。`
      : `孔环余量良好（${annularRingMm.toFixed(2)} mm）；按 1.5x 安全降额建议并联至少 ${recommendedVias} 颗过孔，去耦电容回流孔应成对紧贴焊盘放置以压低寄生电感。`;

  return {
    ok: true,
    areaMil2,
    annularRingMm,
    singleViaCurrentA,
    inductanceNh,
    recommendedVias,
    advice,
  };
}

/* -------------------------------------------------------------------------- */
/* 4. DC-DC Feedback Divider Calculator (E96 1% Matching)                     */
/* -------------------------------------------------------------------------- */

export interface DcdcDividerInput {
  vout: number;
  vref: number;
  rBotKohm: number;
}

export type DcdcDividerResult =
  | {
      ok: true;
      rTopIdealKohm: number;
      rTopE96Kohm: number;
      actualVout: number;
      errorPct: number;
      dividerCurrentUa: number;
      advice: string;
    }
  | CalcError;

export function calcDcdcDivider(input: DcdcDividerInput): DcdcDividerResult {
  const { vout, vref, rBotKohm } = input;

  if (
    !isPositiveFinite(vout) ||
    !isPositiveFinite(vref) ||
    !isPositiveFinite(rBotKohm)
  ) {
    return {
      ok: false,
      error: '输出电压 Vout、基准电压 Vref 和下分压电阻 Rbot 必须为大于 0 的有限数值。',
    };
  }

  if (vout <= vref) {
    return {
      ok: false,
      error: '目标输出电压 Vout 必须严格大于芯片内部基准电压 Vref。',
    };
  }

  const rTopIdealKohm = rBotKohm * ((vout - vref) / vref);
  if (!isPositiveFinite(rTopIdealKohm)) {
    return {
      ok: false,
      error: '上分压电阻理想值超出可计算范围（发生溢出或下溢），请检查电压与 Rbot 数量级。',
    };
  }

  const rTopE96Kohm = findStandardValue(rTopIdealKohm, E96_SERIES);
  const actualVout = vref * (1 + rTopE96Kohm / rBotKohm);
  const errorPct = ((actualVout - vout) / vout) * 100;
  const dividerCurrentUa = (vout / (rTopE96Kohm + rBotKohm)) * 1000;

  if (
    !isPositiveFinite(rTopE96Kohm) ||
    !Number.isFinite(actualVout) ||
    !Number.isFinite(errorPct) ||
    !Number.isFinite(dividerCurrentUa)
  ) {
    return {
      ok: false,
      error: '分压计算结果超出可计算范围（发生溢出或下溢），请调整输入参数。',
    };
  }

  let advice: string;
  if (dividerCurrentUa < 10) {
    advice =
      '分压支路电流偏小（< 10 μA），FB 节点易受开关噪声和漏电流干扰；建议减小 Rbot 阻值，并确保反馈电阻紧靠芯片 FB/AGND 引脚做 Kelvin 采样。';
  } else if (dividerCurrentUa > 500) {
    advice =
      '分压支路静态电流较大（> 500 μA），低功耗场景建议适当增大 Rbot；请选用 1% 精度低温漂贴片电阻并远离电感与 SW 节点。';
  } else {
    advice =
      '分压支路电流处于理想抗干扰区间（10~500 μA）；请选用 1% E96 精度电阻，将分压网络紧贴芯片 FB 引脚，反馈线从输出电容后端独立 Kelvin 拉回。';
  }

  return {
    ok: true,
    rTopIdealKohm,
    rTopE96Kohm,
    actualVout,
    errorPct,
    dividerCurrentUa,
    advice,
  };
}

/* -------------------------------------------------------------------------- */
/* 5. First-Order RC Low-Pass Filter Calculator                               */
/* -------------------------------------------------------------------------- */

export interface RcFilterInput {
  rOhm: number;
  cNf: number;
  signalFreqHz?: number;
}

export type RcFilterResult =
  | {
      ok: true;
      tauUs: number;
      fcHz: number;
      riseTimeUs: number;
      attenuationDb?: number;
      warning?: string;
      advice: string;
    }
  | CalcError;

export function calcRcFilter(input: RcFilterInput): RcFilterResult {
  const { rOhm, cNf, signalFreqHz } = input;

  if (!isPositiveFinite(rOhm) || !isPositiveFinite(cNf)) {
    return {
      ok: false,
      error: '电阻 R（Ω）和电容 C（nF）必须为大于 0 的有限数值。',
    };
  }

  if (signalFreqHz !== undefined && !isNonNegativeFinite(signalFreqHz)) {
    return {
      ok: false,
      error: '信号频率必须为非负有限数值。',
    };
  }

  const cF = cNf * 1e-9;
  const tauUs = rOhm * cF * 1e6;
  const fcHz = 1 / (2 * Math.PI * rOhm * cF);
  const riseTimeUs = 2.2 * tauUs;

  if (
    !isPositiveFinite(tauUs) ||
    !isPositiveFinite(fcHz) ||
    !isPositiveFinite(riseTimeUs)
  ) {
    return {
      ok: false,
      error: 'RC 滤波参数超出可计算范围（发生溢出或下溢），请检查 R 与 C 数量级。',
    };
  }

  let attenuationDb: number | undefined;
  let warning: string | undefined;

  if (signalFreqHz !== undefined && signalFreqHz > 0) {
    attenuationDb = -20 * Math.log10(Math.hypot(1, signalFreqHz / fcHz));
    if (!Number.isFinite(attenuationDb)) {
      return {
        ok: false,
        error: '信号频率衰减计算超出合理数值范围，请检查频率与 RC 参数。',
      };
    }
    if (signalFreqHz > fcHz / 3) {
      warning = `信号频率（${signalFreqHz.toFixed(1)} Hz）超过截止频率的 1/3（${(fcHz / 3).toFixed(1)} Hz），该 RC 滤波器会明显磨圆数字信号边沿并引入较大幅度衰减！`;
    }
  }

  const advice = warning
    ? '建议减小 R 或 C 以提高截止频率 fc（数字总线通常需 fc ≥ 3~5 倍信号基频，避免上升沿过缓导致逻辑误触发）。'
    : '滤波器带宽对当前信号充裕；滤波电容建议优先选用 C0G/NP0 材质并紧靠接收端引脚接地。';

  return {
    ok: true,
    tauUs,
    fcHz,
    riseTimeUs,
    ...(attenuationDb !== undefined ? { attenuationDb } : {}),
    ...(warning !== undefined ? { warning } : {}),
    advice,
  };
}

/* -------------------------------------------------------------------------- */
/* 6. LED Current-Limiting Resistor Calculator (E24 5% Matching)              */
/* -------------------------------------------------------------------------- */

export interface LedInput {
  supplyV: number;
  vfV: number;
  targetMa: number;
}

export type LedPackage = '0402' | '0603' | '0805' | '1206';

export type LedResult =
  | {
      ok: true;
      rIdealOhm: number;
      rStandardOhm: number;
      actualMa: number;
      powerMw: number;
      recommendedPkg: LedPackage;
      debugTip: string;
    }
  | CalcError;

export function calcLedResistor(input: LedInput): LedResult {
  const { supplyV, vfV, targetMa } = input;

  if (
    !isPositiveFinite(supplyV) ||
    !isNonNegativeFinite(vfV) ||
    !isPositiveFinite(targetMa)
  ) {
    return {
      ok: false,
      error: '供电电压、目标电流必须大于 0，LED 正向压降 Vf 必须为非负有限数值。',
    };
  }

  if (supplyV <= vfV) {
    return {
      ok: false,
      error: '供电电压必须严格大于 LED 正向导通压降 Vf，否则 LED 无法正常点亮。',
    };
  }

  const dropV = supplyV - vfV;
  const rIdealOhm = (dropV / targetMa) * 1000;
  if (!isPositiveFinite(rIdealOhm)) {
    return {
      ok: false,
      error: '限流电阻理想值超出可计算范围（发生溢出或下溢），请检查输入参数。',
    };
  }

  const rStandardOhm = findStandardValue(rIdealOhm, E24_SERIES, 0.9);
  const actualMa = (dropV / rStandardOhm) * 1000;
  const powerMw = dropV * actualMa;

  if (
    !isPositiveFinite(rStandardOhm) ||
    !Number.isFinite(actualMa) ||
    !Number.isFinite(powerMw)
  ) {
    return {
      ok: false,
      error: 'LED 限流电阻计算结果超出合理数值范围（发生溢出或下溢），请调整输入参数。',
    };
  }

  let recommendedPkg: LedPackage;
  if (powerMw < 30) {
    recommendedPkg = '0402';
  } else if (powerMw < 50) {
    recommendedPkg = '0603';
  } else if (powerMw < 100) {
    recommendedPkg = '0805';
  } else {
    recommendedPkg = '1206';
  }

  const debugTip = `板级 Debug 电压对照（低边驱动 VCC→R→LED→Driver，参考 SI-V300 CF3_LED 案例）：点亮（ON）时阳极（Anode）≈ ${vfV.toFixed(2)} V、阴极（Cathode）≈ 0.0~0.2 V；熄灭（OFF）时阳极与阴极均应拉高至 ≈ ${supplyV.toFixed(2)} V。若熄灭时阴极电压异常偏低或微亮，需重点排查驱动端漏电、串扰或芯片内部 ESD 二极管钳位旁路。`;

  return {
    ok: true,
    rIdealOhm,
    rStandardOhm,
    actualMa,
    powerMw,
    recommendedPkg,
    debugTip,
  };
}
