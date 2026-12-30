import { useEffect, useRef, useState } from 'react';
import type { CircuitBlockId } from '../types';
import { loadTutorConfig } from '../utils/tutor';
import { evidence, qualityCriteria, reviewWithTutor, runQuality } from '../utils/benchTutor';

function failure(e:unknown){
  const message=e instanceof Error ? e.message : '';
  const code=message.match(/接口返回 (\d{3})/)?.[1];
  if(code==='401' || code==='403') return '接口拒绝授权（'+code+'），请检查助教设置中的服务与密钥。';
  if(code) return '接口异常（'+code+'），请核对模型、额度和请求频率。';
  return message.startsWith('此浏览器') ? message : '未获得有效回答，请检查网络、模型与接口配置。';
}

export function TutorAcceptance(){
  const [replies,setReplies]=useState<string[]>([]);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [model,setModel]=useState('');
  const stop=useRef(false);
  useEffect(()=>()=>{stop.current=true;},[]);
  const run=async()=>{
    if(busy) return;
    const config=loadTutorConfig();
    const redact=(s:string)=>config.apiKey.trim()?s.split(config.apiKey.trim()).join('[已隐藏]'):s;
    setModel(config.provider==='offline'?'':redact(config.model));
    setBusy(true); setReplies([]); setError(''); stop.current=false;
    try {
      await runQuality(config,reply=>setReplies(prev=>[...prev,redact(reply)]),()=>stop.current);
    } catch(e){ setError(failure(e)); }
    finally { setBusy(false); }
  };
  const download=()=>{
    const body=qualityCriteria.map((criterion,i)=>[
      String(i+1)+'. '+criterion,
      replies[i] ? (evidence(i,replies[i])?'命中要点，待人工核对':'需复核') : '未评估',
      replies[i] || '暂无回答',
    ].join('\n')).join('\n\n');
    const file=new Blob(['\uFEFF硬件学习站 · 外接 AI 四题实测\n',model+' · '+replies.length+'/4\n\n',body],{type:'text/plain;charset=utf-8'});
    const url=URL.createObjectURL(file);
    const link=document.createElement('a');
    link.href=url;
    link.download='硬件助教实测.txt';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  return <details open={typeof window!=='undefined' && new URLSearchParams(window.location.search).get('check')==='ai'}>
    <summary>外接 AI · 四题实测</summary>
    <div className="stack-sm" style={{overflowWrap:'anywhere'}}>
      <small>使用本浏览器配置的模型，最多调用 4 次，可能消耗额度。仅发送固定题目、课件和本轮口试记录。结果不自动保存，可下载报告。</small>
      <div className="study-actions">
        <button className="btn btn-sm" disabled={busy} onClick={run}>{busy?'实测中…':'开始四题实测'}</button>
        {busy && <button className="btn btn-sm" onClick={()=>{stop.current=true;setError('本题结束后停止。');}}>停止后续请求</button>}
        {!busy && replies.length>0 && <button className="btn btn-sm" onClick={download}>下载实测报告</button>}
      </div>
      <div role="status">{model} 已收到 {replies.length}/4 份回答。关键词仅供初筛，请展开核对原文。{error}</div>
      {qualityCriteria.map((criterion,i)=><details key={i}>
        <summary>{i+1}. {replies[i] ? (evidence(i,replies[i])?'命中要点':'需复核'):'未评估'} · {criterion}</summary>
        <div style={{whiteSpace:'pre-wrap'}}>{replies[i] || '暂无回复'}</div>
      </details>)}
    </div>
  </details>;
}

export function TutorPlanReview({id,part,condition,note}:{id:CircuitBlockId;part:string;condition:string;note:string}){
  const [result,setResult]=useState('');
  const [busy,setBusy]=useState(false);
  const ask=async()=>{
    if(busy) return;
    setBusy(true); setResult('');
    try { setResult(await reviewWithTutor(loadTutorConfig(),id,part,condition,note)); }
    catch(e){ setResult(failure(e)); }
    finally { setBusy(false); }
  };
  return <div className="stack-sm">
    <small>点击后会把此方案和相关课件发送给已配置的外接模型，可能消耗额度。请先去除敏感信息，回复仅供参考，不计入成绩。</small>
    <button className="btn btn-sm" disabled={busy||!note.trim()} onClick={ask}>{busy?'复核中…':'请外接 AI 复核方案'}</button>
    {result && <div role="status" style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{result}</div>}
  </div>;
}
