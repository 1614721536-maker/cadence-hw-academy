import { useEffect, useMemo, useState } from 'react';
import type { UserProgress } from '../types';
import { budgets, dailyStudy, modes, planKey, type StudyLaunch, type StudySave } from '../data/dailyStudy';
import { CIRCUIT_BLOCKS } from '../data/circuitBlocks';
import { computeMasteryProfile, todayDay } from '../data/masteryProfile';
import './dailyStudy.css';

export function DailyStudy({progress,save,start,review}:{
  progress:UserProgress; save:StudySave; start:(launch:StudyLaunch)=>void; review:(id?:string)=>void;
}) {
  const [day,setDay] = useState(todayDay);
  useEffect(()=>{
    const tick = () => setDay(todayDay());
    const timer = window.setInterval(tick,30000);
    window.addEventListener('focus',tick);
    return ()=>{window.clearInterval(timer);window.removeEventListener('focus',tick);};
  },[]);
  const profile = useMemo(()=>computeMasteryProfile(progress,day),[progress,day]);
  const due = profile.dueSrs.length;
  const weak = profile.weakItems[0];
  const plan = dailyStudy(progress,due,!!weak,day);
  const {minutes,id,tasks,record} = plan;
  const savePlan = (time:number, target:string, reviewed=plan.reviewed, type=plan.reviewType) =>
    save(planKey,[String(time),day,target,reviewed || '',type || '']);
  const done = tasks.filter(t=>t.done).length;
  const next = tasks.find(t=>!t.done);
  const forReview = plan.review === 'due';
  return <section className="study61 card stack-sm" aria-label="每日学习计划">
    <div className="flex-between flex-wrap">
      <h2>今日学习计划 · {done}/{tasks.length}</h2>
      <div className="study-actions">{budgets.map(time=><button key={time} className="btn btn-sm"
        aria-pressed={time===minutes} onClick={()=>savePlan(time,id)}>{time} 分钟</button>)}</div>
    </div>
    <div className="study-actions">
      <select aria-label="今日主练电路" value={id} onChange={e=>savePlan(minutes,e.target.value)}>
        {CIRCUIT_BLOCKS.map(b=><option key={b.id} value={b.id}>{b.title}</option>)}
      </select>
      <small>{record[4] ? '上次卡在 '+record[4]+'，先重练该器件' :
        '优先到期复习和薄弱项，再练未完成的电路。可自行换题。'}</small>
    </div>
    <div className="study-tasks">{tasks.map(t=>{
      const key = t.key;
      const name = key === 'review' ? (forReview?'到期复习':'薄弱项回练') : modes[key];
      return <button key={key} className="btn" aria-current={t===next?'step':undefined}
        onClick={()=>{
          savePlan(minutes,id);
          if (key==='review') review(forReview?undefined:weak?.id);
          else start({id,mode:key});
        }}>{t.done?'✓ ':''}{name} · {t.minutes} 分</button>;
    })}</div>
    {plan.review && plan.reviewed!==day && <div className="study-actions">
      <small>{forReview ? '复习队列 '+due+' 项 · '+(profile.dueSrs[0]?.label ?? '') : weak?.title}</small>
      <button className="btn btn-sm" onClick={()=>savePlan(minutes,id,day,plan.review)}>已回练，记入今日</button>
    </div>}
    {!next && <strong>今日计划完成。下次优先复习错过的器件，掌握状态仍由你单独确认。</strong>}
  </section>;
}
