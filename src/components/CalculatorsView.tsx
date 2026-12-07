import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CircleDot,
  Cpu,
  Lightbulb,
  Sliders,
  Zap,
} from 'lucide-react';
import type { CalcTab } from '../types';
import {
  calcDcdcDivider,
  calcImpedance,
  calcLedResistor,
  calcRcFilter,
  calcTraceWidth,
  calcViaParams,
} from '../utils/calculators';
import { ImpedanceSectionDiagram } from './diagrams/EngineeringDiagrams';

interface CalculatorsViewProps {
  activeTab: CalcTab;
  onTabChange: (tab: CalcTab) => void;
}

function parseNum(raw: string): number {
  if (raw.trim() === '') return Number.NaN;
  return Number(raw);
}

function formatFreq(hz: number): string {
  if (hz >= 1e6) return `${(hz / 1e6).toFixed(3)} MHz`;
  if (hz >= 1e3) return `${(hz / 1e3).toFixed(2)} kHz`;
  return `${hz.toFixed(2)} Hz`;
}

function formatOhm(ohm: number): string {
  if (ohm >= 1e6) return `${(ohm / 1e6).toFixed(2)} MΩ`;
  if (ohm >= 1e3) return `${(ohm / 1e3).toFixed(2)} kΩ`;
  return `${ohm.toFixed(1)} Ω`;
}

export const CalculatorsView: React.FC<CalculatorsViewProps> = ({
  activeTab: tab,
  onTabChange: setTab,
}) => {

  // 1. Trace Width state
  const [twCurrent, setTwCurrent] = useState('2.0');
  const [twCopper, setTwCopper] = useState('1');
  const [twTempRise, setTwTempRise] = useState('10');
  const [twLayer, setTwLayer] = useState<'external' | 'internal'>('external');
  const [twLength, setTwLength] = useState('50');

  // 2. Impedance state
  const [impTopology, setImpTopology] = useState<'microstrip' | 'stripline'>('microstrip');
  const [impEr, setImpEr] = useState('4.3');
  const [impH, setImpH] = useState('4.0');
  const [impW, setImpW] = useState('6.5');
  const [impT, setImpT] = useState('1.4');
  const [impS, setImpS] = useState('6.0');

  // 3. Via state
  const [viaDrill, setViaDrill] = useState('0.3');
  const [viaPad, setViaPad] = useState('0.6');
  const [viaBoard, setViaBoard] = useState('1.6');
  const [viaCurrent, setViaCurrent] = useState('3.0');
  const [viaPlating, setViaPlating] = useState('1.0');

  // 4. DC-DC Divider state
  const [dcVout, setDcVout] = useState('3.3');
  const [dcVref, setDcVref] = useState('0.6');
  const [dcRbot, setDcRbot] = useState('10');

  // 5. RC Filter state
  const [rcR, setRcR] = useState('1000');
  const [rcC, setRcC] = useState('10');
  const [rcFreq, setRcFreq] = useState('100000');

  // 6. LED Resistor state
  const [ledVcc, setLedVcc] = useState('3.3');
  const [ledVf, setLedVf] = useState('1.8');
  const [ledMa, setLedMa] = useState('5');

  const traceResult = useMemo(
    () =>
      calcTraceWidth({
        currentA: parseNum(twCurrent),
        copperOz: parseNum(twCopper),
        tempRiseC: parseNum(twTempRise),
        layer: twLayer,
        lengthMm: parseNum(twLength),
      }),
    [twCurrent, twCopper, twTempRise, twLayer, twLength]
  );

  const impResult = useMemo(
    () =>
      calcImpedance({
        topology: impTopology,
        er: parseNum(impEr),
        hMil: parseNum(impH),
        wMil: parseNum(impW),
        tMil: parseNum(impT),
        sMil: parseNum(impS),
      }),
    [impTopology, impEr, impH, impW, impT, impS]
  );

  const viaResult = useMemo(
    () =>
      calcViaParams({
        drillMm: parseNum(viaDrill),
        padMm: parseNum(viaPad),
        boardThicknessMm: parseNum(viaBoard),
        totalCurrentA: parseNum(viaCurrent),
        platingMil: parseNum(viaPlating),
      }),
    [viaDrill, viaPad, viaBoard, viaCurrent, viaPlating]
  );

  const dcdcResult = useMemo(
    () =>
      calcDcdcDivider({
        vout: parseNum(dcVout),
        vref: parseNum(dcVref),
        rBotKohm: parseNum(dcRbot),
      }),
    [dcVout, dcVref, dcRbot]
  );

  const rcResult = useMemo(
    () =>
      calcRcFilter({
        rOhm: parseNum(rcR),
        cNf: parseNum(rcC),
        signalFreqHz: rcFreq.trim() === '' ? undefined : parseNum(rcFreq),
      }),
    [rcR, rcC, rcFreq]
  );

  const ledResult = useMemo(
    () =>
      calcLedResistor({
        supplyV: parseNum(ledVcc),
        vfV: parseNum(ledVf),
        targetMa: parseNum(ledMa),
      }),
    [ledVcc, ledVf, ledMa]
  );

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <h1 className="page-title">6 合 1 离线硬件工程计算工作台</h1>
          <p className="page-subtitle">
            100% 本地实时运算（内置完整 IEC E24/E96 标称电阻表、IPC-2221 / IPC-2141 公式与板级 Debug 电压提示）
          </p>
        </div>
      </div>

      {/* Calculator Selector Tabs */}
      <div className="tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'trace'}
          className={`tab-btn ${tab === 'trace' ? 'active' : ''}`}
          onClick={() => setTab('trace')}
        >
          <Zap size={15} />
          <span>线宽与压降 (IPC-2221)</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'impedance'}
          className={`tab-btn ${tab === 'impedance' ? 'active' : ''}`}
          onClick={() => setTab('impedance')}
        >
          <Sliders size={15} />
          <span>阻抗估算 (IPC-2141)</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'via'}
          className={`tab-btn ${tab === 'via' ? 'active' : ''}`}
          onClick={() => setTab('via')}
        >
          <CircleDot size={15} />
          <span>过孔载流与电感</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'dcdc'}
          className={`tab-btn ${tab === 'dcdc' ? 'active' : ''}`}
          onClick={() => setTab('dcdc')}
        >
          <Cpu size={15} />
          <span>DC-DC 分压 (E96)</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'rc'}
          className={`tab-btn ${tab === 'rc' ? 'active' : ''}`}
          onClick={() => setTab('rc')}
        >
          <Activity size={15} />
          <span>RC 滤波与边沿</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'led'}
          className={`tab-btn ${tab === 'led' ? 'active' : ''}`}
          onClick={() => setTab('led')}
        >
          <Lightbulb size={15} />
          <span>LED 限流与 Debug</span>
        </button>
      </div>

      {/* 1. Trace Width */}
      {tab === 'trace' && (
        <div className="grid-2">
          <div className="card stack-md">
            <h2 className="card-title">输入参数（IPC-2221）</h2>
            <div className="grid-2">
              <label className="field">
                <span className="field-label">载流大小 (A)</span>
                <input
                  type="number"
                  step="0.1"
                  className="input mono"
                  value={twCurrent}
                  onChange={(e) => setTwCurrent(e.target.value)}
                />
              </label>
              <label className="field">
                <span className="field-label">铜厚 (oz)</span>
                <select
                  className="select mono"
                  value={twCopper}
                  onChange={(e) => setTwCopper(e.target.value)}
                >
                  <option value="0.5">0.5 oz (17.5 µm)</option>
                  <option value="1">1.0 oz (35 µm)</option>
                  <option value="2">2.0 oz (70 µm)</option>
                  <option value="3">3.0 oz (105 µm)</option>
                </select>
              </label>
              <label className="field">
                <span className="field-label">允许温升 ΔT (°C)</span>
                <input
                  type="number"
                  step="1"
                  className="input mono"
                  value={twTempRise}
                  onChange={(e) => setTwTempRise(e.target.value)}
                />
              </label>
              <label className="field">
                <span className="field-label">走线长度 (mm)</span>
                <input
                  type="number"
                  step="5"
                  className="input mono"
                  value={twLength}
                  onChange={(e) => setTwLength(e.target.value)}
                />
              </label>
            </div>
            <div className="field">
              <span className="field-label">所在层位置</span>
              <div className="flex-row">
                <button
                  type="button"
                  className={`btn btn-sm ${twLayer === 'external' ? 'btn-primary' : ''}`}
                  onClick={() => setTwLayer('external')}
                >
                  外层表层（TOP / BOT）
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${twLayer === 'internal' ? 'btn-primary' : ''}`}
                  onClick={() => setTwLayer('internal')}
                >
                  内层（散热较差，需加倍宽）
                </button>
              </div>
            </div>
          </div>

          <div className="card stack-md">
            <h2 className="card-title">计算结果与压降评估</h2>
            {!traceResult.ok ? (
              <div className="callout callout-red">{traceResult.error}</div>
            ) : (
              <>
                <div className="grid-2">
                  <div className="card-elevated">
                    <div className="kpi-label">推荐最小线宽</div>
                    <div className="kpi-value text-accent" style={{ fontSize: '22px' }}>
                      {traceResult.widthMil.toFixed(1)} mil
                    </div>
                    <div className="kpi-sub mono">{traceResult.widthMm.toFixed(3)} mm</div>
                  </div>
                  <div className="card-elevated">
                    <div className="kpi-label">走线压降 / 直流电阻</div>
                    <div
                      className={`kpi-value ${
                        traceResult.voltageDropMv > 50 ? 'text-amber' : 'text-green'
                      }`}
                      style={{ fontSize: '22px' }}
                    >
                      {traceResult.voltageDropMv.toFixed(1)} mV
                    </div>
                    <div className="kpi-sub mono">
                      R = {(traceResult.resistanceOhm * 1000).toFixed(2)} mΩ · 功耗{' '}
                      {traceResult.powerLossMw.toFixed(1)} mW
                    </div>
                  </div>
                </div>
                <div className="callout callout-accent">{traceResult.advice}</div>
              </>
            )}
          </div>
        </div>
      )}

      {/* 2. Impedance */}
      {tab === 'impedance' && (
        <div className="stack-md">
          <div className="grid-2">
            <div className="card stack-md">
              <div className="flex-between flex-wrap">
                <h2 className="card-title">几何参数（单位：mil）</h2>
                <div className="flex-row flex-wrap" style={{ gap: '6px' }}>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      setImpTopology('microstrip');
                      setImpEr('4.3');
                      setImpH('4.0');
                      setImpW('6.5');
                      setImpT('1.4');
                      setImpS('6.0');
                    }}
                  >
                    4 层 50Ω 预设
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      setImpTopology('stripline');
                      setImpEr('4.2');
                      setImpH('12.0');
                      setImpW('4.2');
                      setImpT('0.7');
                      setImpS('5.5');
                    }}
                  >
                    6 层内层 100Ω 预设
                  </button>
                </div>
              </div>

              <div className="flex-row">
                <button
                  type="button"
                  className={`btn btn-sm ${impTopology === 'microstrip' ? 'btn-primary' : ''}`}
                  onClick={() => setImpTopology('microstrip')}
                >
                  外层微带线 (Microstrip)
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${impTopology === 'stripline' ? 'btn-primary' : ''}`}
                  onClick={() => setImpTopology('stripline')}
                >
                  内层对称带状线 (Stripline)
                </button>
              </div>

              <div className="grid-2">
                <label className="field">
                  <span className="field-label">介电常数 Er</span>
                  <input
                    type="number"
                    step="0.1"
                    className="input mono"
                    value={impEr}
                    onChange={(e) => setImpEr(e.target.value)}
                  />
                </label>
                <label className="field">
                  <span className="field-label">
                    {impTopology === 'microstrip' ? '介质厚度 H (mil)' : '双参考层总厚 H (mil)'}
                  </span>
                  <input
                    type="number"
                    step="0.2"
                    className="input mono"
                    value={impH}
                    onChange={(e) => setImpH(e.target.value)}
                  />
                </label>
                <label className="field">
                  <span className="field-label">单线宽 W (mil)</span>
                  <input
                    type="number"
                    step="0.2"
                    className="input mono"
                    value={impW}
                    onChange={(e) => setImpW(e.target.value)}
                  />
                </label>
                <label className="field">
                  <span className="field-label">铜厚 T (mil, 1oz≈1.4)</span>
                  <input
                    type="number"
                    step="0.1"
                    className="input mono"
                    value={impT}
                    onChange={(e) => setImpT(e.target.value)}
                  />
                </label>
                <label className="field">
                  <span className="field-label">差分线间距 S (mil)</span>
                  <input
                    type="number"
                    step="0.2"
                    className="input mono"
                    value={impS}
                    onChange={(e) => setImpS(e.target.value)}
                  />
                </label>
              </div>
            </div>

            <div className="card stack-md">
              <h2 className="card-title">特征阻抗结果</h2>
              {!impResult.ok ? (
                <div className="callout callout-red">{impResult.error}</div>
              ) : (
                <>
                  <div className="grid-2">
                    <div className="card-elevated">
                      <div className="kpi-label">单端特征阻抗 Z0</div>
                      <div className="kpi-value text-accent" style={{ fontSize: '24px' }}>
                        {impResult.z0.toFixed(1)} Ω
                      </div>
                      <div className="kpi-sub">典型目标：50 Ω ±10%</div>
                    </div>
                    <div className="card-elevated">
                      <div className="kpi-label">差分特征阻抗 Zdiff</div>
                      <div className="kpi-value text-green" style={{ fontSize: '24px' }}>
                        {impResult.zDiff.toFixed(1)} Ω
                      </div>
                      <div className="kpi-sub">USB 90 Ω / PCIe & Eth 100 Ω</div>
                    </div>
                  </div>
                  <div className="stack-sm" style={{ gap: '4px', fontSize: '12.5px' }}>
                    {impResult.standardHints.map((hint) => (
                      <div key={hint} className="text-muted">
                        • {hint}
                      </div>
                    ))}
                  </div>
                  <div className="callout callout-amber">{impResult.advice}</div>
                </>
              )}
            </div>
          </div>

          <ImpedanceSectionDiagram
            topology={impTopology}
            er={parseNum(impEr)}
            hMil={parseNum(impH)}
            wMil={parseNum(impW)}
            tMil={parseNum(impT)}
            sMil={parseNum(impS)}
          />
        </div>
      )}

      {/* 3. Via Params */}
      {tab === 'via' && (
        <div className="grid-2">
          <div className="card stack-md">
            <h2 className="card-title">过孔几何与载流参数</h2>
            <div className="grid-2">
              <label className="field">
                <span className="field-label">钻孔直径 Drill (mm)</span>
                <input
                  type="number"
                  step="0.05"
                  className="input mono"
                  value={viaDrill}
                  onChange={(e) => setViaDrill(e.target.value)}
                />
              </label>
              <label className="field">
                <span className="field-label">焊盘直径 Pad (mm)</span>
                <input
                  type="number"
                  step="0.05"
                  className="input mono"
                  value={viaPad}
                  onChange={(e) => setViaPad(e.target.value)}
                />
              </label>
              <label className="field">
                <span className="field-label">PCB 总板厚 (mm)</span>
                <input
                  type="number"
                  step="0.2"
                  className="input mono"
                  value={viaBoard}
                  onChange={(e) => setViaBoard(e.target.value)}
                />
              </label>
              <label className="field">
                <span className="field-label">换层总电流 (A)</span>
                <input
                  type="number"
                  step="0.5"
                  className="input mono"
                  value={viaCurrent}
                  onChange={(e) => setViaCurrent(e.target.value)}
                />
              </label>
              <label className="field">
                <span className="field-label">孔壁镀铜厚度 (mil, 常规 0.8~1.0)</span>
                <input
                  type="number"
                  step="0.1"
                  className="input mono"
                  value={viaPlating}
                  onChange={(e) => setViaPlating(e.target.value)}
                />
              </label>
            </div>
          </div>

          <div className="card stack-md">
            <h2 className="card-title">载流能力、孔环与寄生电感</h2>
            {!viaResult.ok ? (
              <div className="callout callout-red">{viaResult.error}</div>
            ) : (
              <>
                <div className="grid-2">
                  <div className="card-elevated">
                    <div className="kpi-label">建议并联过孔数（1.5x 降额）</div>
                    <div className="kpi-value text-green" style={{ fontSize: '24px' }}>
                      {viaResult.recommendedVias} 颗
                    </div>
                    <div className="kpi-sub mono">
                      单孔载流 ≈ {viaResult.singleViaCurrentA.toFixed(2)} A (ΔT=10°C)
                    </div>
                  </div>
                  <div className="card-elevated">
                    <div className="kpi-label">单孔寄生电感 / 单边孔环</div>
                    <div className="kpi-value text-accent" style={{ fontSize: '22px' }}>
                      {viaResult.inductanceNh.toFixed(2)} nH
                    </div>
                    <div
                      className="kpi-sub mono"
                      style={{
                        color: viaResult.annularRingMm < 0.1 - 1e-9 ? 'var(--red)' : 'var(--green)',
                      }}
                    >
                      单边孔环 = {viaResult.annularRingMm.toFixed(3)} mm
                    </div>
                  </div>
                </div>
                <div
                  className={`callout ${
                    viaResult.annularRingMm < 0.1 - 1e-9 ? 'callout-red' : 'callout-green'
                  }`}
                >
                  {viaResult.advice}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* 4. DC-DC Divider */}
      {tab === 'dcdc' && (
        <div className="grid-2">
          <div className="card stack-md">
            <div className="flex-between flex-wrap">
              <h2 className="card-title">DC-DC 反馈分压网络参数</h2>
              <div className="flex-row flex-wrap" style={{ gap: '6px' }}>
                {[
                  { label: '3.3V/0.6V', vout: '3.3', vref: '0.6', rbot: '10' },
                  { label: '1.8V/0.6V', vout: '1.8', vref: '0.6', rbot: '10' },
                  { label: '1.0V/0.6V', vout: '1.0', vref: '0.6', rbot: '10' },
                  { label: '5.0V/0.8V', vout: '5.0', vref: '0.8', rbot: '10' },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      setDcVout(preset.vout);
                      setDcVref(preset.vref);
                      setDcRbot(preset.rbot);
                    }}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid-3">
              <label className="field">
                <span className="field-label">目标输出 Vout (V)</span>
                <input
                  type="number"
                  step="0.1"
                  className="input mono"
                  value={dcVout}
                  onChange={(e) => setDcVout(e.target.value)}
                />
              </label>
              <label className="field">
                <span className="field-label">基准电压 Vref (V)</span>
                <input
                  type="number"
                  step="0.05"
                  className="input mono"
                  value={dcVref}
                  onChange={(e) => setDcVref(e.target.value)}
                />
              </label>
              <label className="field">
                <span className="field-label">下分压 Rbot (kΩ)</span>
                <input
                  type="number"
                  step="1"
                  className="input mono"
                  value={dcRbot}
                  onChange={(e) => setDcRbot(e.target.value)}
                />
              </label>
            </div>
            <p className="text-muted" style={{ fontSize: '12px' }}>
              计算公式：Vout = Vref × (1 + Rtop / Rbot)，自动匹配最接近的 IEC E96 1% 标称电阻。
            </p>
          </div>

          <div className="card stack-md">
            <h2 className="card-title">E96 1% 推荐选值与误差分析</h2>
            {!dcdcResult.ok ? (
              <div className="callout callout-red">{dcdcResult.error}</div>
            ) : (
              <>
                <div className="grid-2">
                  <div className="card-elevated">
                    <div className="kpi-label">推荐 E96 上电阻 Rtop</div>
                    <div className="kpi-value text-accent" style={{ fontSize: '24px' }}>
                      {dcdcResult.rTopE96Kohm} kΩ
                    </div>
                    <div className="kpi-sub mono">
                      理论精确值：{dcdcResult.rTopIdealKohm.toFixed(3)} kΩ
                    </div>
                  </div>
                  <div className="card-elevated">
                    <div className="kpi-label">实际输出电压 / 偏差</div>
                    <div className="kpi-value text-green" style={{ fontSize: '24px' }}>
                      {dcdcResult.actualVout.toFixed(4)} V
                    </div>
                    <div className="kpi-sub mono">
                      偏差 {dcdcResult.errorPct >= 0 ? '+' : ''}
                      {dcdcResult.errorPct.toFixed(2)}% · 分压电流{' '}
                      {dcdcResult.dividerCurrentUa.toFixed(1)} µA
                    </div>
                  </div>
                </div>
                <div className="callout callout-accent">{dcdcResult.advice}</div>
              </>
            )}
          </div>
        </div>
      )}

      {/* 5. RC Filter */}
      {tab === 'rc' && (
        <div className="grid-2">
          <div className="card stack-md">
            <h2 className="card-title">一阶 RC 低通滤波参数</h2>
            <div className="grid-3">
              <label className="field">
                <span className="field-label">串联电阻 R (Ω)</span>
                <input
                  type="number"
                  step="10"
                  className="input mono"
                  value={rcR}
                  onChange={(e) => setRcR(e.target.value)}
                />
              </label>
              <label className="field">
                <span className="field-label">对地电容 C (nF)</span>
                <input
                  type="number"
                  step="1"
                  className="input mono"
                  value={rcC}
                  onChange={(e) => setRcC(e.target.value)}
                />
              </label>
              <label className="field">
                <span className="field-label">目标信号频率 (Hz，选填)</span>
                <input
                  type="number"
                  step="1000"
                  className="input mono"
                  value={rcFreq}
                  onChange={(e) => setRcFreq(e.target.value)}
                  placeholder="留空不计算衰减"
                />
              </label>
            </div>
          </div>

          <div className="card stack-md">
            <h2 className="card-title">带宽、上升沿与信号衰减评估</h2>
            {!rcResult.ok ? (
              <div className="callout callout-red">{rcResult.error}</div>
            ) : (
              <>
                <div className="grid-2">
                  <div className="card-elevated">
                    <div className="kpi-label">-3dB 截止频率 fc</div>
                    <div className="kpi-value text-accent" style={{ fontSize: '22px' }}>
                      {formatFreq(rcResult.fcHz)}
                    </div>
                    <div className="kpi-sub mono">
                      τ = {rcResult.tauUs.toFixed(2)} µs · 上升时间 ≈ {rcResult.riseTimeUs.toFixed(2)} µs
                    </div>
                  </div>
                  <div className="card-elevated">
                    <div className="kpi-label">目标频点衰减</div>
                    <div
                      className={`kpi-value ${rcResult.warning ? 'text-red' : 'text-green'}`}
                      style={{ fontSize: '22px' }}
                    >
                      {rcResult.attenuationDb !== undefined
                        ? `${rcResult.attenuationDb.toFixed(2)} dB`
                        : '未输入频率'}
                    </div>
                    <div className="kpi-sub">建议数字信号满足 fc ≥ 3~5 × f_signal</div>
                  </div>
                </div>
                {rcResult.warning && (
                  <div className="callout callout-red flex-row" style={{ alignItems: 'flex-start' }}>
                    <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                    <span>{rcResult.warning}</span>
                  </div>
                )}
                <div className="callout callout-accent">{rcResult.advice}</div>
              </>
            )}
          </div>
        </div>
      )}

      {/* 6. LED Resistor */}
      {tab === 'led' && (
        <div className="grid-2">
          <div className="card stack-md">
            <div className="flex-between flex-wrap">
              <h2 className="card-title">LED 限流电阻与功耗参数</h2>
              <div className="flex-row flex-wrap" style={{ gap: '6px' }}>
                {[
                  { label: '红/黄 1.8V', vf: '1.8' },
                  { label: '翠绿 2.1V', vf: '2.1' },
                  { label: '蓝/白 3.0V', vf: '3.0' },
                ].map((c) => (
                  <button
                    key={c.label}
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setLedVf(c.vf)}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid-3">
              <label className="field">
                <span className="field-label">供电电压 VCC (V)</span>
                <input
                  type="number"
                  step="0.1"
                  className="input mono"
                  value={ledVcc}
                  onChange={(e) => setLedVcc(e.target.value)}
                />
              </label>
              <label className="field">
                <span className="field-label">正向压降 Vf (V)</span>
                <input
                  type="number"
                  step="0.1"
                  className="input mono"
                  value={ledVf}
                  onChange={(e) => setLedVf(e.target.value)}
                />
              </label>
              <label className="field">
                <span className="field-label">目标电流 If (mA)</span>
                <input
                  type="number"
                  step="1"
                  className="input mono"
                  value={ledMa}
                  onChange={(e) => setLedMa(e.target.value)}
                />
              </label>
            </div>
          </div>

          <div className="card stack-md">
            <h2 className="card-title">E24 选值、封装与实测电压对照</h2>
            {!ledResult.ok ? (
              <div className="callout callout-red">{ledResult.error}</div>
            ) : (
              <>
                <div className="grid-2">
                  <div className="card-elevated">
                    <div className="kpi-label">推荐 E24 限流电阻</div>
                    <div className="kpi-value text-accent" style={{ fontSize: '24px' }}>
                      {formatOhm(ledResult.rStandardOhm)}
                    </div>
                    <div className="kpi-sub mono">
                      理论值 {formatOhm(ledResult.rIdealOhm)} · 实测电流 {ledResult.actualMa.toFixed(2)} mA
                    </div>
                  </div>
                  <div className="card-elevated">
                    <div className="kpi-label">电阻功耗与推荐封装</div>
                    <div className="kpi-value text-green" style={{ fontSize: '24px' }}>
                      {ledResult.recommendedPkg}
                    </div>
                    <div className="kpi-sub mono">电阻发热功耗：{ledResult.powerMw.toFixed(1)} mW</div>
                  </div>
                </div>
                <div className="callout callout-amber">{ledResult.debugTip}</div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
