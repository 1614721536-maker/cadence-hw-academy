import { useState } from 'react';
import type { CircuitBlockId } from '../types';
import { CORE_PART_DEEP_DIVES } from '../data/corePartDeepDive';
import { choices, rounds } from '../data/dailyStudy';
import { askRemoteTutor, loadTutorConfig, type TutorMessage } from '../utils/tutor';

export function PartCoach({id,part,miss,finish,experiment}:{
  id:CircuitBlockId; part:string; miss:()=>void; finish:()=>void; experiment:string;
}) {
  const [queue,setQueue] = useState(()=>rounds.map((_,i)=>i));
  const [picked,setPicked] = useState('');
  const [variation,setVariation] = useState(()=>Math.floor(Math.random()*1000));
  const [attempts,setAttempts] = useState<string[]>([]);
  const [draft,setDraft] = useState('');
  const [history,setHistory] = useState<TutorMessage[]>([]);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const parts = CORE_PART_DEEP_DIVES[id].parts;
  const index = queue[0];
  const [field,question] = rounds[index] ?? rounds[0];
  const right = picked===part;
  const config = loadTutorConfig();
  const canAsk = config.provider!=='offline' && !!config.apiKey.trim();
  const ask = async () => {
    if (!canAsk || busy || !draft.trim()) return;
    setBusy(true);
    setError('');
    const prompt = [
      '进行一对一口试。仅针对当前器件 '+part+'，结合学生刚才的回答和前一轮问题追问。',
      '本轮目标 '+question, '依据 '+parts[part][field],
      experiment && '教学模型实验记录（仅供类比） '+experiment,
      attempts.length ? '曾误选 '+attempts.join('、')+' 的描述，请区分它们和目标器件。' : '',
      '先用一句话具体指出正确处或遗漏，再只问一个短问题。答错就退回节点和电流路径给线索，答对就增加计算、故障或换料边界。不要直接给整套答案，不代替实测判定。',
      '本次学生回答 '+draft.trim(),
    ].filter(Boolean).join('\n');
    try {
      const reply = await askRemoteTutor(prompt,history.slice(-6),{
        section:'circuits',oralPractice:true,circuitBlockId:id,lessonId:'',projectId:'',
      },{...config,webSearch:false});
      if (!reply.trim()) throw new Error();
      const stamp = new Date().toISOString();
      setHistory(prev=>[...prev.slice(-4),
        {id:stamp+'q',role:'user',text:draft.trim(),createdAt:stamp},
        {id:stamp+'a',role:'assistant',text:reply,createdAt:stamp}]);
      setDraft('');
    } catch {
      setError('外接助教未返回有效回答。已保留草稿，可重试或继续下方离线练习。');
    } finally { setBusy(false); }
  };
  if (!queue.length) return <div className="stack-sm">
    <strong>{part} · 追问完成</strong>
    <p>合上答案，试着把这个器件换成另一种规格，重新说明最先变化的测点和合格条件。</p>
    <button className="btn btn-sm" onClick={()=>{setQueue(rounds.map((_,i)=>i));setHistory([]);}}>再练一次</button>
  </div>;
  return <div className="stack-sm">
    <small>第 {index+1} 关 · 剩余 {queue.length} 题（含错题复测）</small>
    <h3>{part} · {question}</h3>
    <details open={canAsk || undefined} className="study-dialogue">
      <summary>AI 口试 · {canAsk?'使用已配置的 '+config.model:'先在 AI 助教设置中启用外接模型'}</summary>
      <p>点击发送才会把回答、近期对话和本题资料交给已配置的模型。口试只作辅导，下面的辨析题记录进度。</p>
      {history.map(msg=><p key={msg.id}><b>{msg.role==='user'?'我':'助教'}　</b>{msg.text}</p>)}
      <textarea value={draft} maxLength={600} disabled={busy} aria-label="口试作答"
        placeholder="先写你的推理，再回答助教提出的下一个问题" onChange={e=>setDraft(e.target.value)}/>
      <button className="btn btn-sm" disabled={busy || !draft.trim() || !canAsk} onClick={ask}>
        {busy?'助教思考中…':'发送回答，继续追问'}</button>
      {error && <p role="alert">{error}</p>}
    </details>
    <strong>离线辨析 · 哪一项描述的是 {part}？</strong>
    {choices(id,part,field,variation).map((key,i)=><button key={key} className="study-option" disabled={right || attempts.includes(key)}
      aria-pressed={picked===key} onClick={()=>{
        setPicked(key);
        if (key!==part) {setAttempts(prev=>[...prev,key]);miss();}
        else if (queue.length===1 && !attempts.length) finish();
      }}>{String.fromCharCode(65+i)}　{parts[key][field]}</button>)}
    <div aria-live="polite">{picked && (right ?
      <p>选对了。{attempts.length?'稍后再测这一关。':''}对照依据　{parts[part][field]}</p> :
      <p>这条描述属于 {picked}。先从 {part} 的{index?'连接':'工作状态'}重新推导，再选一次。<br/>
        {index?parts[part].nodes:parts[part].states}</p>)}</div>
    {right && <button className="btn btn-sm" disabled={busy} onClick={()=>{
      if (attempts.length) setVariation(v=>v+1);
      setQueue([...queue.slice(1),...(attempts.length?[index]:[])]);
      setPicked('');setAttempts([]);setDraft('');setError('');
    }}>{queue.length===1 && !attempts.length?'完成追问':'下一问'}</button>}
  </div>;
}
