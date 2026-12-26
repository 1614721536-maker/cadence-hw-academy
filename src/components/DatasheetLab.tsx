import { useRef } from 'react';
import { BookMarked, CheckCircle2, ExternalLink, MessageCircle, SearchCheck } from 'lucide-react';
import { SHEET_TASKS, sheetAnswerCorrect, sheetAnswerValid, sheetReviewed } from '../data/datasheetLab';
import type { SheetTask } from '../data/datasheetLab';
import './datasheetLab.css';

type Props = {
  taskId: string;
  answers: string[];
  onChange: (next: string[]) => void;
  onPass: () => void;
  onAsk: (prompt: string) => void;
};

function SourceReader({ task }: { task: SheetTask }) {
  return <aside className="sheet-reader stack-md" aria-label="原厂资料与离线查表">
    <h3><BookMarked size={17} aria-hidden /> 原厂资料</h3>
    <p>按页码打开原厂 PDF。离线时可展开下方的查表摘要。若厂商更新版次，请按章节和参数名重新定位。</p>
    {task.sources.map(s => <section key={s.model} className="sheet-paper">
      <strong>{s.model}</strong>
      <span>{s.revision}</span>
      <div className="sheet-links">
        {s.facts.map(f => <a key={f.page} href={s.url + '#page=' + f.page} target="_blank" rel="noopener noreferrer"
          aria-label={s.model + ' 原厂 PDF 第 ' + f.page + ' 页 ' + f.section}>
          第 {f.page} 页 <ExternalLink size={13} aria-hidden />
        </a>)}
      </div>
      <details>
        <summary>离线查表 · {s.facts.length} 处依据</summary>
        {s.facts.map(f => <div key={f.page} className="sheet-fact">
          <strong>p.{f.page}　{f.section}</strong>
          <p>{f.fact}</p>
        </div>)}
      </details>
    </section>)}
    <p className="sheet-tip">查表顺序　核对完整料号与封装 → 找测试条件 → 分清最小、典型、最大值 → 读脚注。</p>
  </aside>;
}

export function DatasheetLab({ taskId, answers, onChange, onPass, onAsk }: Props) {
  const form = useRef<HTMLFormElement>(null);
  const task = SHEET_TASKS.find(t => t.id === taskId);
  if (!task) return <p role="status">请选择数据手册训练。</p>;
  const values = task.questions.map((_, i) => answers[i] ?? '');
  const grades = task.questions.map((q, i) => sheetAnswerCorrect(q, values[i]));
  const score = grades.filter(Boolean).length;
  const answered = task.questions.filter((q, i) => sheetAnswerValid(q, values[i])).length;
  const complete = answered === values.length;
  const checked = sheetReviewed(task, answers);
  const passed = checked && score === values.length;
  const focus = task.questions.find((q, i) => checked ? !grades[i] : !sheetAnswerValid(q, values[i]));
  const question = checked
    ? focus ? '请带我复查“' + focus.skill + '”的错误，解释原理、条件和复测方法。' : '请用一组新的工况，帮我复习选型边界和复测方法。'
    : '我尚未提交。请提示' + (focus ? '“' + focus.skill + '”该怎么查' : '我如何检查引脚、量纲与测试条件') + '，先不要给答案。';
  const edit = (i: number, value: string) => {
    onChange(values.map((current, index) => index === i ? value : current));
  };

  return <section key={taskId} className="sheet-lab stack-md" aria-label="数据手册查表练习">
    <p className="sheet-brief">{task.brief}</p>
    <div className="sheet-workspace">
      <SourceReader task={task} />
      <form ref={form} className="sheet-form stack-md" onSubmit={event => {
        event.preventDefault();
        if (!complete || checked) return;
        onChange([...values, 'reviewed']);
        if (score === values.length) onPass();
      }}>
        <div className="sheet-head">
          <h3><SearchCheck size={18} aria-hidden /> 查表与判断</h3>
          <span>已答 {answered} / {values.length}</span>
        </div>
        {task.questions.map((q, i) => {
          const fieldId = taskId + '-q' + i;
          const invalid = !!values[i] && !sheetAnswerValid(q, values[i]);
          return <fieldset key={fieldId} className="sheet-question">
            <legend><span>{i + 1} · {q.skill}</span>{q.prompt}</legend>
            {q.kind === 'number' ?
              <label className="sheet-value">
                <input type="text" inputMode="decimal" autoComplete="off" maxLength={20}
                  aria-label={q.prompt + '（' + q.unit + '）'} aria-invalid={invalid || (checked && !grades[i])}
                  placeholder="填写数值" value={values[i]} onChange={e => edit(i, e.target.value)} />
                <b>{q.unit}</b>
              </label>
              : <div className="sheet-options">
                {Object.entries(q.options).map(([value, label]) => <label key={value}>
                  <input type="radio" name={fieldId} value={value} checked={values[i] === value}
                    onChange={() => edit(i, value)} />
                  {label}
                </label>)}
              </div>}
            {invalid && <p className="sheet-error" role="alert">{q.kind === 'number'
              ? '请仅输入非负数值，使用小数点，单位见输入框右侧。' : '该选项已失效，请重新选择。'}</p>}
            <details className="sheet-hint">
              <summary>查表提示</summary>
              <p>{q.locate}</p>
            </details>
            {checked && <div className={'sheet-feedback ' + (grades[i] ? 'sheet-right' : 'sheet-retry')}>
              <strong>{grades[i] ? '正确' : '需复查'}　{q.kind === 'choice' ? q.options[q.expected] : q.expected + ' ' + q.unit}</strong>
              <p>{q.reason}</p>
            </div>}
          </fieldset>;
        })}
        <div className="sheet-submit stack-sm">
          <div role="status">
            {checked ? <strong>{score} / {values.length} 正确　{passed ? '本组通过' : '请查看解析，修改后重新提交。'}</strong>
              : complete ? '已填完，提交后逐题核对依据。' : '还需完成 ' + (values.length - answered) + ' 题，填完后一起核对。'}
          </div>
          <div className="sheet-actions">
            {!checked && <button type="submit" className="btn btn-primary" disabled={!complete}>提交查表结果</button>}
            {checked && !passed && <button type="button" className="btn btn-primary" onClick={() => {
              const field = form.current?.querySelectorAll('fieldset')[grades.indexOf(false)];
              field?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
              field?.querySelector<HTMLInputElement>('input:checked, input[type=text]')?.focus({ preventScroll: true });
            }}>查看首个错项</button>}
            <button type="button" className="btn" onClick={() => onAsk(task.title + '。' + question)}>
              <MessageCircle size={15} aria-hidden /> {checked ? '请助教复盘' : '问助教怎么查'}
            </button>
          </div>
        </div>
        {checked && <section className="sheet-verify stack-sm">
          <h3><CheckCircle2 size={17} aria-hidden /> 从手册回到测点</h3>
          <p>{task.verify}</p>
          <p><b>复核边界　</b>{task.warning}</p>
        </section>}
      </form>
    </div>
  </section>;
}
