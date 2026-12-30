import {expect,it} from 'vitest';
import {FAULT100_BY_ID,FAULT100_CASES,createEmptyFault100Entry,serializeFault100Record,parseFault100Record,evaluateFault100Entry} from './fault100';
import {createDefaultProgress,exportProgressJson,parseProgressBackup} from '../utils/storage';
import {caseChunks} from '../components/Path70';

it('keeps the divider feedback polarity, coil drop, loaded bus current and settling calculations consistent',()=>{
 const c=(id:string)=>FAULT100_BY_ID[id];
 expect(c('F001').causes[c('F001').correctCause]).toContain('R_top');
 expect(c('F001').retest.options[c('F001').retest.correctIndex]).toContain('VOUT-FB≈52.3kΩ');
 expect(c('F001').formula).toContain('4.98V');
 expect(c('F021').formula).toContain((6.4*(24-6.4)/12.1).toFixed(1)+'W');
 expect(c('F042').formula).toContain((3300/(550+290)).toFixed(1)+'mA');
 expect(c('F042').formula).toContain((3.3*290/840).toFixed(2)+'V');
 expect(c('F050').formula).toContain((5000*60/(510*2+60)).toFixed(0)+'mV');
 expect(c('F063').formula).toContain((2500*10/110*Math.exp(-200/110)).toFixed(1)+'mV');
 expect(c('F063').probes.every(p=>!p.evidence.includes('100ns'))).toBe(true);
 expect(c('F090').retest.options[c('F090').retest.correctIndex]).toContain('187V');
 for(const b of FAULT100_CASES)for(const p of b.probes){
   if(p.mode==='上电'&&!p.hazardous)expect(p.instrument,b.id).not.toMatch(/电阻[挡档]|通断[挡档]|二极管[挡档]|欧姆[挡档]/);
 }
});

it('round trips real evidence and graded choices for all hundred cases through a single progress backup',()=>{
 const all=Object.fromEntries(FAULT100_CASES.map(c=>{
   const entry=createEmptyFault100Entry(c.id);
   entry.hypotheses=[c.trueHypothesisIndex,(c.trueHypothesisIndex+1)%4];
   entry.hyposLocked=true;
   entry.probes=c.probes.flatMap((p,i)=>p.discriminating&&!p.hazardous?[i]:[]);
   entry.cause=c.correctCause;entry.fix=c.correctFix;entry.retest=c.retest.correctIndex;
   entry.status='passed';entry.attempts=1;entry.updatedAt='2026-12-31';
   expect(evaluateFault100Entry(c,entry).passed,c.id).toBe(true);
   expect(evaluateFault100Entry(c,{...entry,probes:entry.probes.slice(0,1)}).passed,c.id).toBe(false);
   return [c.id,entry];
 }));
 const labResponses=caseChunks(serializeFault100Record(all));
 const res=parseProgressBackup(exportProgressJson({...createDefaultProgress(),labResponses}));
 if(!res.ok)throw new Error(res.error);
 const back=parseFault100Record([0,1,2].flatMap(i=>res.data.labResponses!['case70-'+i]));
 expect(Object.keys(back)).toHaveLength(100);
 for(const c of FAULT100_CASES)expect(evaluateFault100Entry(c,back[c.id]).passed,c.id).toBe(true);
});
