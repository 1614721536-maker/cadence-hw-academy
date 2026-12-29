// @vitest-environment jsdom
import { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import { createDefaultProgress, exportProgressJson, parseProgressBackup } from '../utils/storage';
import { circuitChanged, reviewDraft } from '../data/reviewDrafts';
import { productSpec } from '../data/productSpec';
import { computeMasteryProfile } from '../data/masteryProfile';
import { evidenceStatus } from '../data/boardEvidence';
import { studioKey } from '../data/studio';
import { EngineerStudio } from './EngineerStudio';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const note = '已检查模拟输入链路，并记录相应测点及误差。';
const proof = ['84.18','13.13','infeasible','buffer',note,'checked'];
const design = ['buffer','80','20','10','VIN','SENSE','SENSE','GND','GND','SENSE',
  '2.948','3.053','151.52','409.31',note,note,'reviewed'];
const initial = productSpec('CTRL-MAIN Rev B', design, proof);
const variant = productSpec(initial.board, design.map((v,i)=>i===3?'8.2':i===13?'335.63':v),proof);
const stored = (key: string, risk: string) => {
  const a = Array<string>(40).fill('');
  a[0] = key;
  a[5] = note;
  a[9] = '电源支路存在过温风险，需要检查 C_BUF 短路。';
  a[10] = '硬件主责';
  a[14] = risk;
  a[15] = 'critical';
  a[16] = '2027-02-01';
  if (risk==='closed') {
    a[12]='submitted'; a[13]='2026-12-28T09:00:00.000Z';
    a[17]='原有复测数据、签名不得带到改版后'; a[18]='李工'; a[19]='verified';
  }
  return a;
};

describe('independent review drafts and design edits', () => {
  it('retains the v54 blocker through another board, another revision, a demo and a backup round trip', () => {
    const old = stored(initial.key, 'open');
    const data: Record<string,string[]> = {[studioKey('review')]:old};
    const save = (id:string, next:string[]) => { data[studioKey(id)] = next; };
    for (const name of ['OTHER Rev B','CTRL-MAIN Rev C','','CTRL-MAIN Rev A']) {
      const spec = productSpec(name,design,proof);
      const draft = reviewDraft(data,spec);
      expect(draft.answers[14]).not.toBe('open');
      draft.save(stored(spec.key,'clear'),save);
    }
    const bad = reviewDraft(data,initial);
    bad.save(stored('', 'clear'),save);
    bad.save(stored(initial.key,'clear'),save);
    expect(reviewDraft(data,initial).answers).toEqual(old);
    expect(reviewDraft(data,productSpec('OTHER Rev B',design,proof)).answers[14]).toBe('clear');
    const edited = old.map((v,i)=>i===5?'更新后的设计说明，原记录仍保留在旧备份中。':v);
    bad.save(edited,save);
    expect(data[studioKey('review')]).toEqual(old);
    expect(reviewDraft(data,initial).answers).toEqual(edited);
    const result = parseProgressBackup(exportProgressJson({...createDefaultProgress(), labResponses:{
      ...data, [studioKey('B')]: design, [studioKey('tradeoff')]: proof,
    }}));
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.error);
    expect(reviewDraft(result.data.labResponses!,initial).answers).toEqual(edited);
    const p = computeMasteryProfile(result.data);
    expect(p.weakItems.some(w=>w.id==='review-blocked')).toBe(true);
    expect(p.portfolio.find(w=>w.tab==='review')?.status).toContain('存在阻塞');
  });

  it('reopens tracked risk on a different BOM, without copying signoff or overwriting per-design notes', () => {
    const data: Record<string,string[]> = {};
    const save = (id:string, next:string[]) => { data[studioKey(id)] = next; };
    expect(variant.ready).toBe(true);
    const revised = stored(variant.key,'clear');
    revised[5] = '调整滤波器，须重新核算实际采样与动态响应。';
    reviewDraft(data,variant).save(revised,save);
    const closed = stored(initial.key,'closed');
    reviewDraft(data,initial).save(closed,save);
    const inherited = reviewDraft(data,variant);
    expect(inherited.inherited).toBe(true);
    expect(inherited.answers[5]).toBe(revised[5]);
    expect(inherited.answers.slice(9,11)).toEqual(closed.slice(9,11));
    expect(inherited.answers.slice(12,17)).toEqual(['','','open','critical','2027-02-01']);
    expect(inherited.answers.slice(17).some(Boolean)).toBe(false);
    expect(reviewDraft(data,productSpec('ctrl-main rev_b',design,proof)).inherited).toBe(true);
    inherited.save(inherited.answers,save);
    const back = reviewDraft(data,initial);
    expect(back.answers[5]).toBe(note);
    expect(back.answers[14]).toBe('open');
    expect(back.answers[19]).toBeFalsy();
  });

  it('compares electrical contents, not formatting, calculations or rationale', () => {
    const change = (idx:number,v:string) => circuitChanged(design,design.map((s,i)=>i===idx?v:s));
    expect(change(3,'10.0')).toBe(false);
    expect(change(1,'080')).toBe(false);
    expect(change(10,'3.0')).toBe(false);
    expect(change(14,'更新说明')).toBe(false);
    expect(change(0,'direct')).toBe(true);
    expect(change(2,'21')).toBe(true);
    expect(change(4,'GND')).toBe(true);
  });

  it('returns submitted reports to draft only after a physical edit, retaining annotations and history', () => {
    const board = [initial.board,note,note,note,note,note,'PDF · 24576 字节',
      '28 个器件 · 34 个网络 · 严重 0 · 警告 0 · 未检查规则 0','120 行 · DRC 报告总数 0','2026-12-28T10:00:00.000Z'];
    expect(evidenceStatus(board).verifiedPass).toBe(true);
    const original: Record<string,string[]> = {
      [studioKey('board')]:board,[studioKey('B')]:design,[studioKey('tradeoff')]:proof,
      [studioKey('view')]:['design','B','0'],[studioKey('board-hist')]:['preserved'],
    };
    const div = document.createElement('div');
    const root = createRoot(div);
    let latest = original;
    function Harness() {
      const [data, setData] = useState(original);
      latest = data;
      return <EngineerStudio progress={{...createDefaultProgress(),labResponses:data}}
        save={(id, values)=>setData(prev=>({...prev,[studioKey(id)]:values}))}
        open={()=>{}} openLayout={()=>{}} openQuiz={()=>{}} preview={()=>{}}/>;
    }
    try {
      act(()=>root.render(<Harness/>));
      const control = div.querySelector('input[aria-label="C1 / nF"]')!;
      const edit = (text:string) => act(()=>{
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(control,text);
        control.dispatchEvent(new Event('input',{bubbles:true}));
      });
      edit('10.0');
      expect(latest[studioKey('board')]).toEqual(board);
      edit('8.2');
      expect(latest[studioKey('board')]).toEqual(board.slice(0,6));
      expect(latest[studioKey('board-hist')]).toEqual(['preserved']);
      expect(div.textContent).toContain('工程验收已退回草稿');
    } finally {
      act(()=>root.unmount());
    }
  });
});
