import { useState } from 'react';
import { fmt } from '../data/studio';
import { prechargeBudget, type WaveEvaluation } from '../data/studioWave';

export function SettlingLab({ input, openLayout }: {
  input: WaveEvaluation['precharge'];
  openLayout: () => void;
}) {
  const [delay, setDelay] = useState<number | null>(null);
  const [prediction, predict] = useState<'enough' | 'wait' | null>(null);
  if (!input) return (
    <aside className="st-block">采样精度练习已暂停。请先取消故障注入，并让稳态落回 0～3.3 V 量程内。</aside>
  );
  const { tauUs, finalV, t90Us } = input;
  const time = delay ?? t90Us;
  const { lsb, requiredUs, errorV, errorCodes, settled } = prechargeBudget(input, time);
  const limit = Math.ceil(Math.max(tauUs * 11, time, 460));
  return (
    <section className="st-block stack-md" aria-label="ADC 采样前建立误差实验">
      <div>
        <h3>到达 90% 后，12 位 ADC 就能读准了吗？</h3>
        <p>沿用上方元件值，单独研究首次采样前的 SENSE。假设从 0 V 跳变，参考电压 3.3 V，分给外部 RC 的动态误差预算为半个最低有效位（½ LSB）。</p>
      </div>
      <div className="st-switch" role="group" aria-label="先预测 t90 时是否满足预算">
        <button className="btn btn-sm" aria-pressed={prediction === 'enough'} onClick={() => { predict('enough'); setDelay(null); }}>t90 已足够</button>
        <button className="btn btn-sm" aria-pressed={prediction === 'wait'} onClick={() => { predict('wait'); setDelay(null); }}>还要继续等</button>
      </div>
      {prediction && <>
        <p className="st-callout">
          <strong>{prediction === 'wait' ? '判断正确。' : '再看剩下的 10%。'}</strong>
          t90 时还差 {fmt(finalV * 100, 2)} mV，预算只有 {fmt(1000 * lsb / 2, 4)} mV。
          这里改变首次采样前的等待时间，上图的采样标记保持不变。
        </p>
        <label className="st-field">
          <span>等待时间 {fmt(time, 2)} µs　·　{fmt(time / tauUs, 2)} τ</span>
          <input type="range" min="0" max={limit} step="any" value={time}
            aria-label="采样前等待时间" onChange={e => setDelay(Number(e.target.value))} />
        </label>
        <div className="st-switch">
          <button className="btn btn-sm" onClick={() => setDelay(null)}>回到 t90</button>
          <button className="btn btn-sm" onClick={() => setDelay(460)}>等 460 µs</button>
          <button className="btn btn-sm" onClick={() => setDelay(Math.ceil(requiredUs))}>取整到足够的微秒数</button>
        </div>
        <div className="st-metrics" aria-live="polite">
          <div><small>SENSE 终值</small><strong>{fmt(finalV)} V</strong></div>
          <div><small>当前残差</small><strong>{fmt(errorV * 1000, 4)} mV</strong></div>
          <div><small>折算码差</small><strong>{fmt(errorCodes, 4)} LSB</strong></div>
          <div><small>外部 RC 预算</small><strong className={settled ? 'text-green' : 'text-amber'}>{settled ? '满足' : '超出'}</strong></div>
        </div>
        <div>
          <p>R1 和 R2 并联等效决定给 C1 充电的源阻。τ = (R1 ∥ R2) × C1 = {fmt(tauUs)} µs。残差 = 终值 × exp(−t/τ)，令它 ≤ 3.3 V / 8192，解得至少约 <b>{fmt(requiredUs, 2)} µs</b>。</p>
          <p>试着把 C1 加倍。相同误差需要等两倍时间。缓冲器可以隔离采样回冲，却不能让上游 C1 充得更快。460 µs 是原题的 t90 上限，这里单独考察更严格的动态误差。</p>
        </div>
        <details>
          <summary>迁移到四层控制板，怎样区分三种误差？</summary>
          <ol>
            <li><b>外部建立。</b>在 OrCAD 标出 SENSE、缓冲输出和 ADC 输入。在 Allegro 沿 C1 地端检查回流路径，与开关电源高 di/dt 回路对照。用触发标记对齐输入阶跃和首次采样，只改变触发延时，比较首码与稳定码的差值。</li>
            <li><b>内部采集。</b>等 SENSE 稳定后，固定触发延时和前一通道电压，只延长 ADC 采样窗口。如果偏差减小，复核采样电容充电、源阻与驱动器建立能力。</li>
            <li><b>静态偏差。</b>若两种延时都无效，用万用表核对稳态分压和参考电压，再查漏电、失调与阻值公差。记录测量不确定度和重复读数的离散程度。</li>
          </ol>
          <p>这是标称一阶模型，未预算噪声、参考源、器件容差或 ADC 本身的误差。达到动态预算不能证明整机有 12 位精度。下方项目需自行增画采集通道。</p>
          <div className="st-switch">
            <button className="btn btn-sm" onClick={openLayout}>查看 Level 2 控制板布局</button>
            <a href="https://www.st.com/resource/en/application_note/an2834-how-to-optimize-the-adc-accuracy-in-the-stm32-mcus-stmicroelectronics.pdf#page=17" target="_blank" rel="noreferrer">ST AN2834 · ADC 输入模型（联网）</a>
          </div>
        </details>
      </>}
    </section>
  );
}
