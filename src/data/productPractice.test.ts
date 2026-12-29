import { describe, it, expect } from 'vitest';
import { createDefaultProgress, exportProgressJson, parseProgressBackup } from '../utils/storage';
import { DEFAULT_BOARD, productSpec } from './productSpec';
import { selectionState, selectionBudget } from './selectionLab';
import { deliveryState, type DeliveryEvidence } from './productDelivery';
import { computeMasteryProfile } from './masteryProfile';
import { studioKey } from './studio';

const note = '说明测试条件、板号与现场复验的预期读数。';
const design = ['buffer','80','20','10','VIN','SENSE','SENSE','GND','GND','SENSE','2.948','3.053','151.52','409.31',note,note,'reviewed'];
const tradeoff = ['84.18','13.13','infeasible','buffer',note,'checked'];
const spec = productSpec(DEFAULT_BOARD,design,tradeoff);
const data: DeliveryEvidence = {
  spec,baseline:true,baselineKey:'A/direct/60/20/10',selection:true,product:true,verified:true,measured:true,fault:true,review:true,
  boardDate:'2026-01-01T00:00:00.000Z',measureDate:'2026-01-02T00:00:00.000Z',reviewDate:'2026-01-03T00:00:00.000Z',
};
const selection = ['5.225','60','max','静态电流','checked','0.935','120','typ','输入失调','checked'];
function completed() {
  const notes = Array.from({length:12},(_,i)=>note+' 工程编号 '+i);
  let raw=deliveryState([...notes,'7.50','9.28','8.2','131.2','335.6'],data).submitEco();
  for(let i=0;i<6;i++) raw=deliveryState(raw,data).phases[i].confirm();
  return raw;
}
describe('v54 independent engineering practice',()=>{
  it('flags repeated evidence across delivery phases, including formatting-only edits',()=>{
    const raw = completed();
    expect(deliveryState(raw,data).complete).toBe(true);
    raw[11]=raw[0].replace('0','０')+'！';
    const state=deliveryState(raw,data);
    expect(state.count).toBe(0);
    expect(state.phases[0].reason).toContain('重复');
    expect(state.phases[5].reason).toContain('重复');
  });
  it('requires an explicit non-baseline revision for new evidence',()=>{
    for (const name of ['CTRL-MAIN','CTRL-MAIN Rev A','CTRL-MAIN Rev A.2','CTRL-MAIN revA1']) {
      expect(productSpec(name,design,tradeoff).ready).toBe(false);
    }
    expect(productSpec('CTRL-MAIN Rev B.2',design,tradeoff).ready).toBe(true);
  });
  it('checks supply power vs drift and distinguishes typical values from limits',()=>{
    const s=selectionState(selection);
    expect(s.passed).toBe(true);
    const edited=s.rows[1].edit(2,'max');
    expect(selectionState(edited).count).toBe(1);
    expect(selectionState(selectionState(edited).rows[1].submit()).passed).toBe(false);
    expect(selectionState(['4.18','60','max','静态电流','checked']).count).toBe(0);
    expect(selectionState(selection.map(x=>x==='checked'?'':x)).count).toBe(0);
  });
  it('separates 10% guardband from 5% BOM and demonstrates temperature sensitivity',()=>{
    expect(spec.ready).toBe(true);
    const room = selectionBudget({...spec,c1:11.5},0,25);
    expect(room.tDesign).toBeCloseTo(470.70,2);
    expect(room.tBom).toBeCloseTo(449.31,2);
    const hot=selectionBudget(spec,1,85);
    expect(hot.estimated).toBe(true);
    expect(hot.vos).toBeCloseTo(4.62,3);
    expect(hot.margin).toBeLessThan(selectionBudget(spec,1,25).margin);
    expect(selectionBudget(spec,0,-40).vos).toBeCloseTo(.09,4);
  });
  it('verifies changed response time, recomputes boundaries, and guards all six confirmations',()=>{
    const raw=completed();
    const s=deliveryState(raw,data);
    expect(s.count).toBe(6);
    expect(s.eco.t90).toBeCloseTo(335.63,2);
    expect(s.eco.max).toBeCloseTo(9.284,3);
    expect(deliveryState(s.edit(14,'10'),data).count).toBe(4);
    expect(deliveryState(raw.map((a,i)=>i===14?'10':a),data).eco.passed).toBe(false);
    expect(deliveryState(s.edit(0,'新的输入条件与限制已经改变，必须重核'),data).count).toBe(0);
    expect(deliveryState(raw.map((v,i)=>i<12?note:v),data).count).toBe(0);
    expect(deliveryState([],data).report).not.toContain('NaN');
  });
  it('cannot inherit another revision, a new report or a withdrawn measurement',()=>{
    const raw=completed();
    for(const [overrides,expected] of [
      [{baseline:false},0],[{baselineKey:'A/direct/60/20/9.1'},0],[{selection:false},1],[{verified:false},2],[{boardDate:'replaced'},2],
      [{measureDate:'new'},3],[{measured:false},3],[{fault:false},3],[{review:false},5],[{reviewDate:'new'},5],
      [{spec:productSpec('ALT Rev B',design,tradeoff)},0],
    ] as const) expect(deliveryState(raw,{...data,...overrides}).count).toBe(expected);
  });
  it('reports a cold-corner failure in the profile and delivery even after both datasheet exercises pass',()=>{
    const progress=createDefaultProgress();
    const b=[...design];
    b.splice(1,3,'67.4','16.8','10');
    b.splice(10,4,'2.941','3.045','179.95','344.02');
    progress.labResponses = { [studioKey('B')]:b,[studioKey('tradeoff')]:tradeoff,[studioKey('selection')]:selection };
    const profile=computeMasteryProfile(progress);
    expect(profile.selection.passed).toBe(true);
    expect(profile.weakItems.find(w=>w.id==='review-blocked')?.reason).toContain('180.2396');
    expect(profile.delivery.phases[1].links[0][2]).toBe(false);
  });
  it('restores JSON drafts while evaluating readiness against current evidence',()=>{
    const progress=createDefaultProgress();
    progress.labResponses = { [studioKey('selection')]:selection,[studioKey('delivery')]:completed() };
    const backup = parseProgressBackup(exportProgressJson(progress));
    expect(backup.ok).toBe(true);
    if (!backup.ok) throw new Error(backup.error);
    const profile=computeMasteryProfile(backup.data);
    expect(profile.selection.passed).toBe(true);
    expect(profile.delivery.complete).toBe(false);
    expect(profile.delivery.report).toContain('工程编号 11');
  });
});
