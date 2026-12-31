import { useEffect, useMemo, useState } from 'react';
import { physicalCases, physicalGroups, physicalKey, type PhysicalCase } from '../data/physicalCases';
import { changePhysical, checkPhysical, fieldNames, physicalCsv, readPhysical, statuses, type Field, type PhysicalRecord } from '../data/physicalRecord';
import { todayDay } from '../data/masteryProfile';
import type { StudySave } from '../data/dailyStudy';
import { rememberView, recallView } from '../utils/trainingView';
import { MeasurementCsv } from './MeasurementCsv';
import './physicalBench.css';

interface Props {
  initial?: string;
  records: Record<string,string[]>;
  save: StudySave;
  open: (item:PhysicalCase)=>void;
}

const ids = physicalCases.map(c=>c.id);
function exportList(items:PhysicalCase[], records:Props['records'], filename:string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([physicalCsv(items, records)], {type:'text/csv;charset=utf-8'}));
  link.download = filename + '-' + todayDay() + '.csv';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
}

export function PhysicalBench({initial, records, save, open}:Props) {
  const [active, setActive]=useState(()=>initial && ids.includes(initial) ? initial : recallView('bench',ids,ids[0]));
  const [group, setGroup]=useState('');
  const [status, setStatus]=useState('');
  const [query, setQuery]=useState('');
  const list=useMemo(()=>physicalCases.map(item=>{
    const row=readPhysical(records[physicalKey(item.id)]);
    return {item,row,check:checkPhysical(item,row)};
  }),[records]);
  const current=list.find(e=>e.item.id===active)!;
  const {item, row:r, check}=current;

  const report=r.mode==='report';
  const filtered=list.filter(({item:c,check:s})=>(!group||group===c.group) && (!status||status===s.status) &&
    (c.id+' '+c.title+' '+c.group+' '+c.focus).toLowerCase().includes(query.trim().toLowerCase()));
  const choose=(id:string)=>{
    setActive(id); rememberView('bench', id);
  };
  useEffect(()=>{
    rememberView('bench', active);
    document.getElementById('physical-bench')?.scrollIntoView?.({block:'start'});
  },[active]);
  const completed=list.filter(e=>e.check.status==='reviewed').length;
  const pending=list.filter(e=>['issue','uncertain'].includes(e.check.status)).length;
  const next=[...list.slice(ids.indexOf(active)+1),...list.slice(0,ids.indexOf(active))].find(e=>e.check.status!=='reviewed'&&filtered.includes(e));
  const change=(patch:Partial<PhysicalRecord>)=>{

    save(physicalKey(active),changePhysical(r,patch));
  };
  const field=(key:Field, placeholder='', type='text')=>{
    const attr={value:r[key],placeholder,maxLength:key==='unit'?16:400,
      onChange:(e:React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>)=>change({[key]:e.target.value})};
    return <label>{fieldNames[key]}
      {type==='area'?<textarea rows={2} {...attr}/>:<input {...attr} type={type} max={type==='date'?todayDay():undefined}/>}
    </label>;
  };
  const capture=(repeat:boolean)=>{
    const source=repeat?'second':'source', min=repeat?'min2':'min', max=repeat?'max2':'max';
    const result=repeat?'decision2':'decision';
    return <div className="box70" key={active+source}>
      <b>{repeat?'03　同工况复测':'02　初测与分析'}</b>
      <div className="physical-grid">
        {field(repeat?'again':'date','','date')}
        {field(source,'文件名和记录号、页码或时间区间')}
      </div>
      {report?<label>{fieldNames[result]}
        <select value={r[result]} onChange={e=>change({[result]:e.target.value})}>
          <option value="">按报告选择</option><option value="pass">符合约定判据</option>
          <option value="fail">未通过</option><option value="border">无法判定</option>
        </select>
      </label>:<>
        <div className="physical-grid">{field(min,r.unit)}{field(max,r.unit)}</div>
        <MeasurementCsv requiredUnit={r.unit} onApply={s=>{
          change({[source]:s.source,unit:s.unit,[min]:s.min,[max]:s.max});
        }}/>
      </>}
      {field(repeat?'finding':'action', repeat?'实测如何支持或推翻假设，仍有哪些限制？':'解释器件作用、预期差异与原因。若有改动，写明改动和版本。','area')}
    </div>;
  };
  return <section className="physical inside70" id="physical-bench" aria-label="实板验收记录">
    <div className="row70 between70"><h3>实板验收</h3><b>人工已复核 {completed} / {list.length} 项</b></div>
    <progress value={completed} max={list.length} aria-label="实物复核进度"/>
    <p>按检查项统计，同一块板可对应多项。{pending} 项超限或待定。仿真、教学样例和 AI 回答均不计入实测。</p>
    <div className="physical-filters">
      <label>筛选分类
        <select value={group} onChange={e=>setGroup(e.target.value)}>
          <option value="">全部分类</option>
          {physicalGroups.map(g=>{
            const members=list.filter(x=>x.item.group===g);
            return <option key={g} value={g}>{g} · {members.filter(x=>x.check.status==='reviewed').length}/{members.length}</option>;
          })}
        </select>
      </label>
      <label>筛选状态<select value={status} onChange={e=>setStatus(e.target.value)}><option value="">全部状态</option>
        {Object.entries(statuses).map(([k,v])=><option key={k} value={k}>{v} · {list.filter(x=>x.check.status===k).length}</option>)}
      </select></label>
      <label>查找项目<input type="search" value={query} placeholder="如 F001、Buck、USB" onChange={e=>setQuery(e.target.value)}/></label>
    </div>
    <label>切换检查项 · 找到 {filtered.length} 项
      <select value={filtered.includes(current)?active:''} onChange={e=>choose(e.target.value)}>
        {!filtered.includes(current)&&<option disabled value="">{filtered.length?'请选一项，下方仍是原记录':'无匹配结果，下方仍是原记录'}</option>}
        {filtered.map(({item:c,check:s})=><option key={c.id} value={c.id}>{c.id} · {c.title} · {statuses[s.status]}</option>)}
      </select>
    </label>
    <div className="row70">
      <button disabled={!next} onClick={()=>next&&choose(next.item.id)}>下一项待办</button>
      <button onClick={()=>{setGroup('');setStatus('');setQuery('')}}>清除筛选</button>
      <button disabled={!filtered.length} onClick={()=>exportList(filtered.map(x=>x.item),records,'实板验收记录')}>导出所选范围 CSV</button>
      <button onClick={()=>exportList(physicalCases,{},'实板空白清单')}>下载全量空白清单</button>
    </div>
    <small>在本浏览器自动保存。换电脑请导出并导入学习进度 JSON。CSV 用于查阅，包含所填记录，原始波形及报告请另存。不向外接 AI 发送这些记录。</small>
    <div className="physical-title">
      <div className="row70 between70"><b>{item.group} · {item.id}</b><span>{statuses[check.status]}</span></div>
      <h3>{item.title}</h3>
      <p>课程对照 · {item.focus}</p>
      <p className="bench-warning">{item.reportOnly?'本项仅核对已有实物报告，不复现题中故障。':'只记录经安全评估的实物数据。'} 高压、市电、浪涌、破坏性及安规项目只采用合格实验室报告。不要照搬课件数值作为实测或合格限值。</p>
      {(item.circuit||item.system||item.project)&&<button onClick={()=>open(item)}>查看对应电路或项目</button>}
    </div>
    <div className="box70">
      <b>01　确定板卡和判据</b>
      <div className="physical-grid">
        {field('board','样机编号、PCB 版次及配置')}
        <label>记录方式<select value={report?'report':'numeric'} onChange={e=>change({mode:e.target.value})}>
          <option value="numeric">定量 · 测量值或报告数据</option><option value="report">定性 · 按实物报告复核</option>
        </select></label>
        {field('condition','实际输入、负载、温度、工作状态')}
        {field('point','位号、引脚、信号与参考端')}
        {field('method','仪表编号、量程、带宽或检验方法')}
        {field('spec','规格条款、版次及判定条件')}
      </div>
      {(item.reportOnly||report)&&field('report','原始报告编号、版本与相关页码')}
      {!report&&<>
        <div className="physical-grid">{field('unit','两次测量共用，例如 V')}{field('margin','可选，与读数同单位')}{field('low','下限，允许单侧留空')}{field('high','上限，允许单侧留空')}</div>
        <small>每项对照一个关键量，完整多测点结果请附报告编号。两次测量用相同单位、方法与限值。单一读数的最小、最大值填相同数字。未提供不确定度时只比较读数。</small>
      </>}
      {item.evidence&&<>
        <details><summary>查看两项证据位置（会提示故障题思路）</summary>
          <p>仅用于索引既有报告，禁止照此操作。</p>
          {item.evidence.map((p,i)=><p key={i}>{i+1} · {p}</p>)}
        </details>
        <div className="physical-grid">{field('firstProof','记录一的实测现象与定位','area')}{field('secondProof','另一独立证据排除了什么？','area')}</div>
      </>}
    </div>
    {capture(false)}
    {capture(true)}
    <div className="box70">
      <b>04　复核原始证据</b>
      {field('reviewer','复核人或代号')}
      <div role="status"><b>{check.initial&&check.initial+' · '}{statuses[check.status]}</b>　{check.note}</div>
      {check.status==='reviewed'?<p>复核于 {new Date(r.review).toLocaleString()}。修改任一字段将取消复核。</p>:
        <button disabled={check.status!=='ready'} onClick={()=>change({review:new Date().toISOString()})}>我已对照原始证据并确认复测符合判据</button>}
      <small>本页核对记录完整性和输入范围。复核由填写人确认，不代表仪器联机采集或产品认证。</small>
      <div className="row70">
        <button onClick={()=>exportList([item],records,'实板-'+item.id)}>导出当前记录</button>
        <button disabled={!next} onClick={()=>next&&choose(next.item.id)}>下一项待办</button>
      </div>
    </div>
  </section>;
}
