import { recheckResult } from '../data/faultRecheck';

export function FaultRecheck({ id, answers, onChange }: {
  id: string; answers?: string[]; onChange: (a: string[]) => void;
}) {
  const [seed = '0', value = '', verdict = '', flag = ''] = answers ?? [];
  const checked = flag === 'checked';
  const result = recheckResult(id, answers ?? []);
  const canCheck = /^\d+(?:\.\d+)?$/.test(value.trim()) && !!verdict;
  return <form className="fault-recheck stack-sm" onSubmit={event => {
    event.preventDefault();
    if (!checked && canCheck) onChange([seed, value, verdict, 'checked']);
  }}>
    <h4>第三步 · 独立复验</h4>
    <p>换一组模拟数据，只判断这一项。计算和结论都答对才计入独立复验。</p>
    <p className="math-prompt">{result.prompt}</p>
    <div className="flex-row flex-wrap">
      <label>计算值 <input disabled={checked} maxLength={18} inputMode="decimal" placeholder="保留 2 位小数"
        value={value} onChange={e => onChange([seed, e.target.value, verdict, ''])} /> {result.unit}</label>
      {['合格', '不合格'].map((label, i) => {
        const v = i ? 'no' : 'yes';
        return <label key={v}><input type="radio" disabled={checked} name="recheck" checked={v === verdict}
          onChange={() => onChange([seed, value, v, ''])} /> {label}</label>;
      })}
      {!checked && <button disabled={!canCheck} className="btn btn-primary">提交复验</button>}
    </div>
    {checked && <div className={'fault-fb ' + (result.passed ? 'ok' : 'err')} role="status">
      <div>{result.passed ? '独立复验通过。' : '本次未通过。'}计算值 {result.expected.toFixed(2)} {result.unit}，本项{result.accept ? '合格' : '不合格'}。{result.explanation}</div>
    </div>}
    {checked && !result.passed && <button type="button" className="btn" onClick={() =>
      onChange([String((Number(seed) + 1) % 4), '', '', ''])}>换数据再验</button>}
  </form>;
}
