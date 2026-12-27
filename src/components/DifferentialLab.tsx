import { compareTrial, comparePassed, nextTrial, type Differential } from '../data/differentialLab';
import { displayChoices } from '../data/faultRecheck';
import './differentialLab.css';

export function DifferentialLab({ task, answers, change, onSelect }: {
  task: Differential; answers: string[]; change: (a: string[]) => void; onSelect: (id: string) => void;
}) {
  const state = compareTrial(task, answers);
  const { model, probe, measured, done, predicted, separate, passed } = state;
  const [variant, fault, point, a, b, , cause] = answers;
  const update = (patch: Record<number,string>) => change(Object.assign([...answers], patch));
  const fmt = (v: number) => String(Number(v.toFixed(2)));
  return <article className="card compare-lab stack-md">
    <div className="flex-between flex-wrap">
      <span className="badge badge-accent">同症状排故 · 单一故障</span>
      {comparePassed(task, answers) && <span className="badge badge-green">已独立通过</span>}
      <button className="btn btn-sm" onClick={() => onSelect(task.related)}>回看拆改实验</button>
    </div>
    <h2>{task.title}</h2>
    <div className="lab-case"><p>{model.symptom}</p><p>{model.route}</p></div>
    <div className="compare-pair">{model.hypotheses.map((h, i) =>
      <div key={h}><b>假设 {i === 0 ? 'A' : 'B'}</b><p>{h}</p></div>)}</div>
    {!state.valid ? <>
      <p>两种原因都能解释现象。抽一张未知故障卡，选一次最有用的测量，分别预测 A、B 的读数，再据模拟结果判断。全程离线，无需接触实板。</p>
      <button className="btn btn-primary" onClick={() => change(nextTrial(task, answers))}>抽取未知故障</button>
    </> : <>
      <fieldset disabled={measured} className="stack-sm">
        <legend>1　哪一次测量能区分两种原因？</legend>
        {displayChoices(model.probes, task.id + variant).map(({ item, index }) =>
          <label className="lab-choice" key={item.point}><input type="radio" name="compare-probe" value={index}
            checked={point === String(index)} onChange={() => update({ 2: String(index), 3: '', 4: '' })} />{item.point}</label>)}
      </fieldset>
      {probe && <form className="stack-sm" onSubmit={e => {
        e.preventDefault();
        if (state.numeric && !measured) update({5: separate ? 'read' : 'done'});
      }}>
        <h3>2　按两种假设分别算出读数</h3>
        <p>请填到小数点后两位，允许误差 ±0.005 {probe.unit}。读取后本轮预测锁定。</p>
        <div className="compare-pair">{[a, b].map((v, i) =>
          <label className="lab-input" key={i}>假设 {i ? 'B' : 'A'}
            <input inputMode="decimal" maxLength={18} value={v} disabled={measured} onChange={e => update({ [3 + i]: e.target.value })} />
            {probe.unit}</label>)}</div>
        {!measured && <button disabled={!state.numeric} className="btn btn-primary">锁定预测并读取</button>}
      </form>}
      {probe && measured && <>
        <p className="lab-signal-path" role="status">{probe.point}　模拟读数 <strong>{fmt(probe.reads[Number(fault)])} {probe.unit}</strong></p>
        {separate && <fieldset disabled={done} className="stack-sm">
          <legend>3　用本次读数排除一个假设</legend>
          {model.hypotheses.map((h, i) => <label className="lab-choice" key={h}>
            <input type="radio" name="compare-cause" value={i} checked={cause === String(i)} onChange={() => update({ 6: String(i) })} />
            {i ? 'B' : 'A'} · {h}</label>)}
          {!done && <button className="btn btn-primary" disabled={!cause} onClick={() => update({ 5: 'done' })}>提交归因</button>}
        </fieldset>}
        {done && <div className="stack-sm" role="status">
          <h3 className={passed ? 'text-green' : 'text-amber'}>{passed ? '独立通过' : !separate ? '这个测点无法区分两种原因' : !predicted ? '请复核两组预测' : '归因与读数不符'}</h3>
          <p>假设 A 应得 {fmt(probe.reads[0])} {probe.unit}，假设 B 应得 {fmt(probe.reads[1])} {probe.unit}。
            {separate && '本次读数支持假设 ' + (fault === '0' ? 'A' : 'B') + '。'}{probe.why}</p>
          {separate && <p>{model.verify}</p>}
          <button className="btn" onClick={() => change(nextTrial(task, answers))}>换一组条件重练</button>
        </div>}
      </>}
    </>}
  </article>;
}
