import { describe, expect, it } from 'vitest';
import { CIRCUIT_BLOCKS } from './circuitBlocks';
import {
  benchCases,
  formatBenchmarkValue,
  recommendedBenchIndex,
  reviewPlan,
  totalBenchmarkCoverage,
} from './benchReview';
import type { CircuitBlockId } from '../types';

// Full 60-case fixture covering ALL 50/50 core circuits and every engineering unit / polarity / safety mode.
const allFixtures: [CircuitBlockId, number, string, string][] = [
  ['pmos-reverse', 0, '差分测栅源 VGS', '−10 V'],
  ['pmos-highside-softstart', 0, '栅源差分 VGS', '-12 V'],
  ['power-oring', 0, 'SYS_12V 合路输出端对 GND', '11.55 V'],
  ['ldo-basic', 0, 'VOUT 对 GND', '3.3 V'],
  ['buck-basic', 0, 'COUT 对 PGND', '3300 mV'],
  ['buck-basic', 1, '用电流探头测 L1 峰峰值', '478.5 mA'],
  ['buck-basic', 2, 'FB 对 GND', '596 mV'],
  ['boost-basic', 0, '用电流探头测 L1 输入电流', '1.36 A'],
  ['boost-basic', 1, 'VOUT 对 GND', '30.9 V'],
  ['esd-tvs-protect', 0, '万用表核算 R_DEC 退耦阻值两端', '40.5 Ω'],
  ['buck-boost-4sw', 0, '电流钳测 L1 电感平均电流', '8 A'],
  ['charge-pump-neg', 0, 'VOUT 对 GND', '−4.65 V'],
  ['flyback-isolated', 0, 'U2 TL431 REF 脚对冷地 GND_ISO', '2.495 V'],
  ['pi-lc-filter', 0, '按公式核算阻尼电阻 R_d 两端', '1.48 Ω'],
  ['liion-charger-path', 0, '电流表串联测 BAT 充电电流', '1000 mA'],
  ['ideal-diode-efuse', 0, '四线 Kelvin 测 R_SNS 限流阈值', '5 A'],
  ['acdc-rectifier-front', 0, '按公式离线核算 R_BLEED 与 CX1 泄放时间常数', '0.33 s'],
  ['cap-multiplier-refbuf', 0, 'Q1.E 输出端对 GND', '10.3 V'],
  ['bjt-switch', 0, '测 R1 两端压降换算基极电流 I_R1', '9.63 mA'],
  ['nmos-lowside', 0, '电流钳测负载电流', '996 mA'],
  ['uln2803-driver', 0, '电流表串联测线圈 K1 灌电流', '31.9 mA'],
  ['level-shift-mos', 0, '电流表串联测 Q1 下拉总灌电流', '3.77 mA'],
  ['h-bridge-motor', 0, '示波器测 VM 母线电容对 GND 泵升峰值', '37.8 V'],
  ['halfbridge-bootstrap', 0, '按公式核算 VB-VS 差分自举电容 C_BOOT', '1.6 µF'],
  ['relay-snubber-photomos', 0, '示波器测 Q1.D 漏极对 GND 钳位峰值', '42.7 V'],
  ['level-shift-dir-ioff', 0, '测 R_OE 两端压降换算静态电流', '0.18 mA'],
  ['opamp-amp-buffer', 0, '增益相对输入幅度', '3 V/V'],
  ['adc-conditioning', 0, '分压中点对 AGND', '2.591 V'],
  ['adc-conditioning', 1, 'ADC 采样值相对源真值', '3.074 LSB'],
  ['current-sense-highside', 0, 'U1.OUT 输出端对 AGND', '2.00 V'],
  ['hysteresis-comparator', 0, '同相节点对地', '2.113 V'],
  ['tl431-reference', 0, 'U1.K 输出端对 AGND', '5.01 V'],
  ['opamp-inverting-diff', 0, '反相输出增量相对输入增量 ΔV_IN', '-2 V/V'],
  ['opamp-inverting-diff', 1, 'V1 与 V2 短接测共模抑制 CMRR', '34 dB'],
  ['opamp-sallen-key', 0, '扫频测 -3 dB 截止频率 f_c 对 AGND', '11.25 kHz'],
  ['constant-current-source', 0, '四线测 R_SET 换算恒流 I_OUT', '500 mA'],
  ['pwm-to-dac', 0, '扫频测第一级 C1 对 AGND 截止频率', '159 Hz'],
  ['window-comparator-latch', 0, '上限抽头 V_H 对 AGND', '2.125 V'],
  ['window-comparator-latch', 1, '下限抽头 V_L 对 AGND', '1.875 V'],
  ['instrumentation-amp-bridge', 0, '输出相对差分输入增益', '101 V/V'],
  ['tia-photodiode', 0, 'V_OUT 相对虚地偏置输出增量', '1.00 V'],
  ['classab-cap-load-drive', 0, '按公式核算对 AGND 隔离极点频率 f_iso', '7.96 kHz'],
  ['mcu-reset-xtal', 0, '复位引脚对地', '1 ms'],
  ['mcu-reset-xtal', 1, '按公式核算对 GND 匹配电容 C1/C2', '16 pF'],
  ['power-sequencing', 0, '第二轨相对第一轨', '4 ms'],
  ['key-rc-debounce', 0, '按键节点对地', '1100 μs'],
  ['led-drive-debug', 0, '测 R1 两端压降换算 LED 工作电流', '1.3 mA'],
  ['highspeed-termination', 0, '差分探头测 Rt 接收端差分摆幅', '350 mV'],
  ['spi-flash-jtag', 0, '按公式核算源端阻尼电阻 R_CLK 两端', '33 Ω'],
  ['i2c-pullup', 0, '按公式核算 R_min 上拉下限对 GND', '967 Ω'],
  ['i2c-pullup', 1, '按公式核算 R_max 上拉上限对 GND', '3.54 kΩ'],
  ['usbc-cc', 0, 'CC1(A5) 对 GND', '0.941 V'],
  ['usbc-cc', 1, '万用表电阻档测 A5 与 B5 两端', '10.2 kΩ'],
  ['rs485-isolated', 0, '万用表电阻档测 A-B 两端', '60 Ω'],
  ['rs485-isolated', 1, '隔离侧以 GND_ISO 差分测 A-B 空闲压差', '32 mV'],
  ['can-transceiver', 0, '按公式核算对 GND 分裂终端共模截止频率 f_cm', '1.12 MHz'],
  ['opto-iso', 0, '以原边地 GND1 测 R_IN 两端压降换算 I_F', '4.85 mA'],
  ['ethernet-rmii-phy', 0, '按公式核算 R_TERM 两端功耗', '20 mW'],
  ['emc-common-mode', 0, '按公式离线估算 CY 对 PE 漏电流', '0.22 mA'],
  ['digital-isolator-spi', 0, '按时序公式核算原副边 GND1/GND2 下最高时钟频率 SCLK', '10.6 MHz'],
];

describe('fixed operating points (50/50 core circuits coverage)', () => {
  it('covers every single core circuit in CIRCUIT_BLOCKS with valid fixtures', () => {
    const cov = totalBenchmarkCoverage();
    expect(cov.circuits).toBe(CIRCUIT_BLOCKS.length);
    expect(cov.circuits).toBe(50);
    expect(cov.cases).toBe(allFixtures.length);
    for (const block of CIRCUIT_BLOCKS) {
      expect(benchCases[block.id]?.length, block.id).toBeGreaterThanOrEqual(1);
    }
  });

  it.each(allFixtures)('%s #%i checks units, reference, value and 5-stage output', (id, i, point, value) => {
    const task = benchCases[id][i];
    const plan = '工况：' + task.condition + '；测点与参考点：' + point + '；预期读数：' + value + '；异常排查：核对供电与外围参数';
    const okRes = reviewPlan(id, plan, task);
    expect(okRes.kind, `${id}#${i}: ${okRes.reason}`).toBe('consistent');
    expect(okRes.stages).toEqual({
      safety: true,
      condition: true,
      probeRef: true,
      reading: true,
      troubleshoot: true,
    });

    // Wrong magnitude (>2% off) must conflict
    const wrongVal = `${Number((task.nominal * 1.25).toPrecision(4))} ${task.unit}`;
    const badValRes = reviewPlan(id, plan.replace('：' + value, '：' + wrongVal), task);
    expect(badValRes.kind, `${id}#${i} wrong val ${wrongVal}`).toBe('conflict');
    expect(badValRes.stages.reading).toBe(false);

    // Wrong probe/reference must not pass
    const badProbeRes = reviewPlan(id, plan.replace(point, 'TP99 随手一测'), task);
    expect(badProbeRes.kind, `${id}#${i} bad probe`).not.toBe('consistent');
  });

  const plan = '12V 输入带载 2A，测 COUT 对 PGND，预期 3.3V，若不符则检查分压网络';
  it.each(['5V', '3.3mA', '-3.3V', '3.3V 至 20V', '3.3MV', '<3.3V', '3.3V/V'])('rejects %s', (v) => {
    expect(reviewPlan('buck-basic', plan.replace('3.3V', v), benchCases['buck-basic'][0]).kind).not.toBe('consistent');
  });

  it.each(['9V', '12V 占空比 50%', '12V 空载', '12V 地夹接SW'])('rejects mismatched or hazardous %s', (c) => {
    expect(reviewPlan('buck-basic', plan.replace('12V', c), benchCases['buck-basic'][0]).kind).toBe('conflict');
  });

  it('rejects reversed polarity on negative-output benchmarks and enforces free-plan/cross-circuit bounds', () => {
    expect(reviewPlan('buck-basic', plan).kind).toBe('unknown');
    expect(reviewPlan('ldo-basic', plan, benchCases['buck-basic'][0]).kind).toBe('unknown');
    expect(
      reviewPlan(
        'pmos-reverse',
        '24V 正接，差分测栅源 VGS，预期 +10 V，若不符检查驱动',
        benchCases['pmos-reverse'][0]
      ).kind
    ).toBe('conflict');
    expect(
      reviewPlan(
        'charge-pump-neg',
        '工况：5 V 输入，LM2662 等效输出阻抗 3.5 Ω，带载 100 mA；测点与参考点：VOUT 对 GND；预期读数：+4.65 V；异常排查：检查 C_FLY',
        benchCases['charge-pump-neg'][0]
      ).kind
    ).toBe('conflict');
    expect(
      reviewPlan(
        'opamp-inverting-diff',
        '工况：5 V 单电源虚地偏置，Rin = 10 kΩ，Rf = 20 kΩ；测点与参考点：反相增益相对输入增量 ΔV_IN；预期读数：+2 V/V；异常排查：检查 Rf',
        benchCases['opamp-inverting-diff'][0]
      ).kind
    ).toBe('conflict');
  });

  it('blocks high-voltage, isolation-bridging, and live-cold-test hazards with safety=false', () => {
    const hotClip = reviewPlan(
      'flyback-isolated',
      '工况：次级冷地侧稳压，隔离输出 12 V；测点与参考点：普通探头地夹接原边热地 GND_PRI 测 U2 REF；预期读数：2.495 V；异常排查：检查 TL431',
      benchCases['flyback-isolated'][0]
    );
    expect(hotClip.kind).toBe('conflict');
    expect(hotClip.stages.safety).toBe(false);

    const bridgeIso = reviewPlan(
      'rs485-isolated',
      '工况：隔离侧 5 V 供电，短接 GND1 和 GND_ISO 共地测 A-B；测点与参考点：A-B 相对 GND_ISO；预期读数：32 mV；异常排查：检查偏置电阻',
      benchCases['rs485-isolated'][1]
    );
    expect(bridgeIso.kind).toBe('conflict');
    expect(bridgeIso.stages.safety).toBe(false);

    const liveCold = reviewPlan(
      'rs485-isolated',
      '工况：上电通电状态，两端各装 120 Ω 终端；测点与参考点：电阻档测 A-B 两端；预期读数：60 Ω；异常排查：检查终端电阻',
      benchCases['rs485-isolated'][0]
    );
    expect(liveCold.kind).toBe('conflict');
    expect(liveCold.stages.safety).toBe(false);

    const wrongIsoRef = reviewPlan(
      'opto-iso',
      '工况：原边 24 V 输入，V_F = 1.2 V，R_IN = 4.7 kΩ；测点与参考点：以副边地 GND2 测 R_IN 电流 I_F；预期读数：4.85 mA；异常排查：检查 R_IN',
      benchCases['opto-iso'][0]
    );
    expect(wrongIsoRef.kind).toBe('conflict');
    expect(wrongIsoRef.stages.safety).toBe(false);

    const liveMains = reviewPlan(
      'acdc-rectifier-front',
      '工况：通市电直接用示波器直测火线与 CX1 = 0.33 µF，R_BLEED = 1 MΩ；测点与参考点：测泄放时间常数；预期读数：330 ms；异常排查：检查 R_BLEED',
      benchCases['acdc-rectifier-front'][0]
    );
    expect(liveMains.kind).toBe('conflict');
    expect(liveMains.stages.safety).toBe(false);
  });

  it('recommends matching part benchmark and formats engineering units readably', () => {
    expect(recommendedBenchIndex('buck-basic', 'L1')).toBe(1);
    expect(recommendedBenchIndex('buck-basic', 'FB')).toBe(2);
    expect(recommendedBenchIndex('buck-basic', 'COUT')).toBe(0);
    expect(recommendedBenchIndex('adc-conditioning', 'C_F')).toBe(1);
    expect(formatBenchmarkValue(10638298, 'Hz')).toBe('10.64 MHz');
    expect(formatBenchmarkValue(10200, 'Ω')).toBe('10.2 kΩ');
    expect(formatBenchmarkValue(0.01996, 'W')).toBe('19.96 mW');
    expect(formatBenchmarkValue(3.3, 'V')).toBe('3.3 V');
  });
});
