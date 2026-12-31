// @vitest-environment jsdom
import {act,useState} from 'react';
import {TutorAcceptance} from './TutorAcceptance';
import {saveAcceptanceSession,loadAcceptanceSession} from '../utils/aiSessionStore';
import {createRoot} from 'react-dom/client';
import {renderToStaticMarkup} from 'react-dom/server';
import {it,expect,afterEach,vi} from 'vitest';
import {Path70,caseChunks} from './Path70';
import {pathWeeks,nextWeek,stageKey,testOptions} from '../data/path70';
import {sweeps,matches,showNum} from '../data/sweep70';
import {benchCases} from '../data/benchReview';
import {CIRCUIT_BLOCKS} from '../data/circuitBlocks';
import {CORE_PART_DEEP_DIVES} from '../data/corePartDeepDive';
import {PartQuestions} from './ParamLab';
import {problems} from './EngineeringExam';
import {schedule70} from './LearnTools';
import {switchState} from './SwitchBench';
import {createDefaultProgress,exportProgressJson,parseProgressBackup} from '../utils/storage';
import {DEFAULT_TUTOR_CONFIG,saveTutorConfig,loadTutorConfig,approvedPreset,changeService,askRemoteTutorDetailed,AI_PROVIDER_PRESETS,modeGuide} from '../utils/tutor';
import {SimulationsView} from './SimulationsView';
import {SIMULATIONS,normalizeValues} from '../data/simulations';
import {LESSONS} from '../data/curriculum';
import {COMPOSITE_CIRCUITS} from '../data/compositeCircuits';
import {PROJECTS} from '../data/projects';

(globalThis as unknown as {IS_REACT_ACT_ENVIRONMENT:boolean}).IS_REACT_ACT_ENVIRONMENT=true;
const el=document.createElement('div');
let root:ReturnType<typeof createRoot>|undefined;
const render=(ui:React.ReactElement)=>act(()=>{root??=createRoot(el);root.render(ui)});
const button=(s:string)=>{
 const b=[...el.querySelectorAll('button')].find(b=>b.textContent?.includes(s));
 if(!b)throw new Error('Missing '+s);
 return b;
};
const press=(s:string)=>act(()=>button(s).click());
const input=(selector:string,value:string)=>act(()=>{
 const field=el.querySelector(selector)!;
 Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field),'value')!.set!.call(field,value);
 field.dispatchEvent(new Event(field.tagName==='SELECT'?'change':'input',{bubbles:true}));
});
function Site({sim}:{sim?:(id:string)=>void}={}){
 const [records,put]=useState<Record<string,string[]>>({});
 return <Path70 progress={{...createDefaultProgress(),labResponses:records}}
  save={(key,row)=>put(r=>({...r,[key]:row}))} lesson={vi.fn()} read={vi.fn()}
  go={vi.fn()} system={vi.fn()} project={vi.fn()} sim={sim} faults={rows=>rows.length}/>;
}
afterEach(()=>{act(()=>root?.unmount());root=undefined;history.replaceState(null,'');localStorage.clear();vi.unstubAllGlobals()});
it('resolves every daily resource and rotates options without changing the correct choice',()=>{
 expect(pathWeeks).toHaveLength(24);
 const resources=new Set<string>([...LESSONS.map(l=>l.code),...CIRCUIT_BLOCKS.map(l=>l.id),...COMPOSITE_CIRCUITS.map(c=>c.code),...PROJECTS.map(p=>p.id),'studio','senior','labs','quiz','automation','simulations','cheatsheet']);
 const records:Record<string,string[]>={};
 pathWeeks.forEach((w,i)=>{
   expect(w.links.length).toBeGreaterThan(0);
   for(const k of w.links)expect(resources.has(k),k).toBe(true);
   expect(new Set(w.tasks).size).toBe(6);
   expect(w.deliver&&w.check&&w.quiz[4]).toBeTruthy();
   expect(w.check.length, 'week '+(i+1)+' expanded check').toBeGreaterThanOrEqual(45);
   expect(w.quiz[4].length, 'week '+(i+1)+' expanded quiz rationale').toBeGreaterThanOrEqual(28);
   expect(w.check).not.toMatch(/undefined|NaN/);
   expect(new Set(testOptions(i,1)).size).toBe(3);
   expect(testOptions(i,0)).not.toEqual(testOptions(i,1));
   expect(nextWeek(records)).toBe(i);
   records[stageKey(i)]=['111111','本周报告','ok'];
 });
});
it('restores a selected circuit, problem and review on return without storing answers in history',()=>{
 render(<Site/>);
 press('50 电路推演');input('select[aria-label=选取推演电路]','adc-conditioning');
 render(<Site key="from-circuit"/>);
 expect(el.querySelector<HTMLSelectElement>('select[aria-label=选取推演电路]')?.value).toBe('adc-conditioning');
 press('计算闯关');input('select','5');
 render(<Site key="from-math"/>);
 expect(el.querySelector('select')?.value).toBe('5');
 press('项目评审');input('select','12');input('textarea','private evidence');
 render(<Site key="from-review"/>);
 expect(el.querySelector('select')?.value).toBe('12');
 expect(JSON.stringify(history.state)).not.toContain('private evidence');
 press('50 电路推演');expect(el.querySelector('select[aria-label=选取推演电路]')?.getAttribute('aria-label')).toBeTruthy();
 expect(el.querySelector<HTMLSelectElement>('select[aria-label=选取推演电路]')?.value).toBe('adc-conditioning');
});
it('offers waveforms from the whole week even when its first circuit has none',()=>{
 render(<Site sim={vi.fn()}/>);press('展开本周任务');input('select','2');
 expect(el.textContent).toContain('看动态波形仿真');
 expect(button('本周改参练习').textContent).toContain(CIRCUIT_BLOCKS.find(b=>b.id==='led-drive-debug')!.title);
});
it('requires work and evidence, rejects a wrong answer and advances after correction',()=>{
 render(<Site/>);press('展开本周任务');
 expect(el.textContent).not.toContain('切换节奏');
 expect(el.textContent).not.toContain('常规日 · 60 分钟');
 const q=pathWeeks[0].quiz;
 press(q[2]);expect(button('提交本周').disabled).toBe(true);
 for(const box of el.querySelectorAll<HTMLInputElement>('[type=checkbox]'))act(()=>box.click());
 input('textarea','第六天算得 N 点 3 V');
 press(q[2]);press('提交本周');expect(el.textContent).toContain('待复习');
 press(q[1]);press('提交本周');expect(el.textContent).toContain('周测达标 1 / 24');
 // v71 regression: editing notes after passing must NOT wipe passed status
 input('textarea','第六天算得 N 点 3 V，补充复核完成');
 expect(el.textContent).toContain('周测达标 1 / 24');
 press('继续未完成');expect(el.textContent).toContain(pathWeeks[1].title);
 input('select','0');expect(el.querySelector('textarea')?.value).toContain('补充复核完成');
});
it('matches every nominal reference and has a finite sweep and twelve answers per part',()=>{
 expect(CIRCUIT_BLOCKS).toHaveLength(50);
 let count=0;
 for(const block of CIRCUIT_BLOCKS){
   const id=block.id,s=sweeps[id],b=benchCases[id]![0];
   expect(Math.abs(s.calc(s.initial)-b.nominal),id).toBeLessThan(.001*Math.abs(b.nominal)+1e-9);
   for(let p=50;p<=150;p++){
     const x=s.initial*p/100;
     const v=s.calc(x);
     expect(matches(showNum(v),v),id+' at '+p).toBe(true);
     const stepText=s.step(x,v);
     expect(stepText,id+' step at '+p).toBeTruthy();
     expect(stepText,id+' step clean at '+p).not.toMatch(/undefined|NaN|Infinity/);
   }
   for(const part of Object.keys(CORE_PART_DEEP_DIVES[id].parts)){
     const html=renderToStaticMarkup(<PartQuestions block={block} part={part}/>);
     expect(html.match(/<summary>/g)).toHaveLength(13);
     expect(html).not.toMatch(/undefined|NaN|<p><\/p>/);
     expect(html).toContain('本器件规格与核算：');
     expect(html).toContain('本器件测点：');
     count++;
   }
 }
 expect(count).toBe(258);
 expect(matches('−10',-10)).toBe(true);
 for(const s of ['','10 V','0xA','-10','Infinity','NaN'])expect(matches(s,10)).toBe(false);
});
it('grades all engineering areas and requires a new problem after revealing a failed attempt',()=>{
 expect(problems).toHaveLength(12);expect(new Set(problems.map(p=>p[0])).size).toBe(8);
 for(const p of problems)for(let n=6;n<=14;n++){
   const x=p[3]*n/10,y=p[5](x);
   expect(Number.isFinite(y)).toBe(true);
   expect(p[9](x,y)).not.toMatch(/undefined|NaN|Infinity/);
 }
 render(<Site/>);press('计算闯关');input('input','0');press('核对');
 expect(el.textContent).toContain('当前参数逐步代入：');
 expect(el.querySelector('input')?.disabled).toBe(true);press('换参数');
 input('input',showNum(problems[0][5](6)));press('核对');expect(el.textContent).toContain('通过 1 / 12');
 expect(el.textContent).toContain('本题已通过');
 // v71 regression: retrying a passed problem with a wrong answer keeps prior pass record
 press('换参数');input('input','0');press('核对');
 expect(el.textContent).toContain('通过 1 / 12');
 expect(el.textContent).toContain('已保留历史通过记录');
});
it('responds to faults and shows live curves without leaking the solution in practice',()=>{
 expect(switchState(0,true,1000).current).toBeCloseTo(.0014,6);
 expect(switchState(1,true,1000).current).toBe(0);
 expect(switchState(2,false,1000).current).toBeGreaterThan(0);
 expect(switchState(3,true,1000).current).toBe(0);
 expect(switchState(4,true,1000).current).toBeCloseTo(.0007,6);
 const openSim=vi.fn();
 render(<Site sim={openSim}/>);press('50 电路推演');press('实时看曲线');
 input('.hw70 > .hw70:not(details) input[type=range]','150');
 expect(el.querySelector('[role=status]')?.textContent).toContain('4.95');
 expect(el.querySelector('[role=status]')?.textContent).toContain('当前参数代入：');
 press('看动态波形仿真 · 理想 Buck');expect(openSim).toHaveBeenCalledWith('buck');
 press('打开 MOSFET 栅极瞬态仿真');expect(openSim).toHaveBeenCalledWith('mosfet');
 press('切回独立');expect(el.querySelector('[role=status]')).toBeNull();
 input('select[aria-label=选取推演电路]','ldo-basic');
 input('.hw70 > .hw70:not(details) input[type=range]','150');expect(el.textContent).toContain('无法保证输出');
 // v71 regression: adc-conditioning exceeding 3.3V triggers physical over-range alert
 input('select[aria-label=选取推演电路]','adc-conditioning');
 input('.hw70 > .hw70:not(details) input[type=range]','150');expect(el.textContent).toContain('超量程警示');
});
it('pins and clears simulation comparisons',()=>{
 const model=SIMULATIONS[0],f=vi.fn();
 render(<SimulationsView model={model} values={normalizeValues(model)} onChange={f} onSelect={f} onOpenCircuit={f} onOpenLesson={f} onAskTutor={f}/>);
 press('固定当前波形');expect(el.textContent).toContain('虚线为基线');press('取消对比');expect(el.textContent).not.toContain('虚线为基线');
});
it('handles year rollover, review reset, evidence gating and all project review fields',()=>{
 let r:string[]=[],day='2026-12-31';
 for(const n of [1,3,7,15,30,30]){
   r=schedule70(r,day,true);
   expect(Date.parse(r[3])-Date.parse(day)).toBe(n*86400000);
   day=r[3];
 }
 expect(schedule70(r,day,false)[2]).toBe('0');
 render(<Site/>);press('能力档案');expect(button('有实测记录').disabled).toBe(true);
 input('textarea','实测文件编号');press('有实测记录');input('textarea','');expect(button('有实测记录').getAttribute('aria-pressed')).toBe('false');
 press('项目评审');expect(el.querySelectorAll('option')).toHaveLength(15);
 expect(el.querySelectorAll('textarea')).toHaveLength(3);
});
it('preserves all hundred fault rows through the existing backup while isolating credentials',()=>{
 const rows=Array.from({length:100},(_,i)=>String(i)+'x'.repeat(298));
 const labResponses={...caseChunks(rows),[stageKey(2)]:['111111','报告','ok'],'review70-4':['图','改','测']};
 saveTutorConfig({...DEFAULT_TUTOR_CONFIG,apiKey:'secret-for-test',freeOnly:true,tutorMode:modeGuide[1][0]});
 expect(loadTutorConfig()).toMatchObject({freeOnly:true,tutorMode:modeGuide[1][0]});
 const json=exportProgressJson({...createDefaultProgress(),labResponses});
 expect(json).not.toContain('secret-for-test');
 const back=parseProgressBackup(json);expect(back.ok&&back.data.labResponses).toEqual(labResponses);
});
it('keeps the prior model and human score when an offline retest fails',async()=>{
 saveAcceptanceSession('core4',{Q03:{id:'Q03',durationMs:5,reply:'模拟回答',testedModel:'offline-fixture',evalResult:{passed:true,redFlagged:false,label:'命中要点'}}});
 render(<TutorAcceptance/>);
 input('select[aria-label="Q03 人工评分"]','1');
 expect(el.textContent).toContain('人工已评 1/4 题 · 得分 1 / 2');
 await act(async()=>button('开始四题实测').click());
 expect(loadAcceptanceSession()?.results.Q03).toMatchObject({score:'1',testedModel:'offline-fixture'});
 expect(el.textContent).toContain('学生已经选对 COUT 和 PGND');
});
it('blocks unapproved model, address or search before network access',async()=>{
 const fetch=vi.fn();vi.stubGlobal('fetch',fetch);
 const preset=AI_PROVIDER_PRESETS.find(p=>p.id==='glm-flash')!;
 const cfg={...DEFAULT_TUTOR_CONFIG,...preset,webSearch:false,apiKey:'test-only',freeOnly:true};
 expect(approvedPreset(cfg)).toBe(true);expect(modeGuide).toHaveLength(6);
 expect(changeService(cfg,{baseUrl:'https://example.invalid'}).apiKey).toBe('');
 for(const change of [{model:'other'},{baseUrl:'https://example.invalid'},{webSearch:true}]){
   await expect(askRemoteTutorDetailed('hi',[],{section:'dashboard',lessonId:'',projectId:'',circuitBlockId:null},{...cfg,...change})).rejects.toThrow('费用保护');
 }
 expect(fetch).not.toHaveBeenCalled();
});
