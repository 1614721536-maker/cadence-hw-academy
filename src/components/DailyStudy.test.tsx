// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { budgets, choices, dailyStudy, layerOf, linkedControl, planKey, recordKey, rounds } from '../data/dailyStudy';
import { CIRCUIT_BLOCKS } from '../data/circuitBlocks';
import { CORE_PART_DEEP_DIVES } from '../data/corePartDeepDive';
import { simulationsForCircuit } from '../data/simulations';
import { createDefaultProgress, exportProgressJson, parseProgressBackup } from '../utils/storage';
import { saveTutorConfig } from '../utils/tutor';
import { PartCoach } from './PartCoach';
import { StudyWorkbench } from './StudyWorkbench';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const el = document.createElement('div');
const mount = (ui: React.ReactElement) => {
  const root = createRoot(el);
  act(()=>root.render(ui));
  return ()=>act(()=>root.unmount());
};
afterEach(()=>{localStorage.clear();vi.unstubAllGlobals();});
const press = (label:string) => act(()=>{
  const btn = [...el.querySelectorAll('button')].find(b=>b.textContent?.includes(label));
  if (!btn) throw Error('Missing '+label);
  btn.click();
});
const input = (selector:string,value:string) => act(()=>{
  const field = el.querySelector(selector)!;
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field),'value')!.set!.call(field,value);
  field.dispatchEvent(new Event('input',{bubbles:true}));
});

describe('daily practice',()=>{
  it('fits every budget, prioritizes overdue review, resumes missed parts and rolls the day locally',()=>{
    const progress = createDefaultProgress();
    const day = '2026-12-15';
    for (const id of ['adc-conditioning','power-oring']) for (const budget of budgets) for (const due of [0,1]) {
      progress.labResponses = {[planKey]:[String(budget),day,id], [recordKey(id)]:[day]};
      const p = dailyStudy(progress,due,false,day);
      expect(p.tasks.reduce((total,t)=>total+t.minutes,0)).toBe(budget);
      expect(p.tasks[0].key).toBe(due?'review':'read');
      expect(p.tasks.some(t=>t.key==='sim')).toBe(id==='adc-conditioning');
      expect(p.tasks.find(t=>t.key==='read')?.done).toBe(true);
    }
    progress.labResponses = {[recordKey('buck-basic')]:[day,'','','','COUT']};
    const next = dailyStudy(progress,0,true,'2026-12-16');
    expect(next.id).toBe('buck-basic');
    expect(next.review).toBe('weak');
    expect(next.tasks.some(t=>t.done)).toBe(false);
    expect(parseProgressBackup(exportProgressJson(progress)).ok).toBe(true);
  });

  it('has multiple stages, distinct options and valid controls throughout the catalogue',()=>{
    const models = new Set<string>();
    for (const b of CIRCUIT_BLOCKS) {
      const parts = CORE_PART_DEEP_DIVES[b.id].parts;
      const keys = Object.keys(parts);
      expect(new Set(keys.map(k=>layerOf(b.id,k))).size,b.id).toBeGreaterThan(1);
      const sims = simulationsForCircuit(b.id);
      sims.forEach(s=>models.add(s.id));
      for (const key of keys) {
        for (const [field] of rounds) {
          const options = choices(b.id,key,field);
          expect(options).toContain(key);
          expect(new Set(options.map(k=>parts[k][field])).size).toBeGreaterThan(1);
        }
        const link = linkedControl(b.id,key);
        if (link) expect(sims.find(s=>s.id===link[0])?.parameters.some(p=>p.key===link[1])).toBe(true);
      }
    }
    expect(models.size).toBe(13);
  });

  it('reveals layers, clicks actual C1, predicts and records a changed RC response',()=>{
    const block = CIRCUIT_BLOCKS.find(b=>b.id==='key-rc-debounce')!;
    const save = vi.fn(), open = vi.fn();
    const props = {block, tools:{record:[],open,save,back:vi.fn()},source:'',setActive:vi.fn()};
    const close = mount(<StudyWorkbench active="read" {...props}/>);
    expect(el.querySelector('[data-schematic-part="C1"]')?.getAttribute('data-study-layer')).toBe('future');
    press('已理清本层');
    expect(el.querySelector('[data-schematic-part="C1"]')?.getAttribute('data-study-layer')).toBe('current');
    expect(save).not.toHaveBeenCalled();
    press('已理清本层');press('已理清本层');
    expect(save.mock.calls[0][1][0]).toMatch(/^\d{4}-/);
    close();
    const end = mount(<StudyWorkbench active="sim" {...props}/>);
    act(()=>{el.querySelector('[data-schematic-part="C1"]')!.dispatchEvent(new MouseEvent('click',{bubbles:true}));});
    expect(el.querySelector('#study-c')).toBeTruthy();
    input('[aria-label="我的预测"]','时间常数增加一倍');press('锁定预测');
    press('记录预测与结果');
    expect(save).toHaveBeenCalledTimes(1);
    input('#study-c','200');
    expect(el.querySelector('.study-output')?.textContent).toContain('1 ms → 2 ms');
    press('记录预测与结果');
    expect(save.mock.calls[1][1][6]).toContain('时间常数增加一倍');
    press('带入完整实验室');
    expect(open).toHaveBeenCalledWith('rc',expect.objectContaining({c:200}));
    end();
  });

  it('retests mistakes before granting credit',()=>{
    const miss=vi.fn(), finish=vi.fn();
    const close = mount(<PartCoach id="pmos-reverse" part="R1" experiment="" miss={miss} finish={finish}/>);
    const detail = CORE_PART_DEEP_DIVES['pmos-reverse'].parts.R1;
    const wrong = [...el.querySelectorAll<HTMLButtonElement>('button.study-option')].find(b=>!b.textContent?.includes(detail.nodes))!;
    act(()=>{wrong.click();});
    expect(miss).toHaveBeenCalledOnce();
    for(const [field] of rounds) {press(detail[field]);press('下一问');}
    expect(finish).not.toHaveBeenCalled();
    press(detail.nodes);
    expect(finish).toHaveBeenCalledOnce();
    close();
  });

  it('sends follow-up context only on demand and preserves offline practice after service failure',async()=>{
    saveTutorConfig({provider:'openai-compat',apiKey:'mock-key',baseUrl:'https://example.invalid/v1',model:'mock'});
    const fetcher=vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({choices:[{message:{content:'请说明回流节点'}}]})))
      .mockRejectedValueOnce(new Error('offline'));
    vi.stubGlobal('fetch',fetcher);
    const close=mount(<PartCoach id="pmos-reverse" part="R1" experiment="" miss={vi.fn()} finish={vi.fn()}/>);
    input('textarea','从栅极往下拉');
    expect(fetcher).not.toHaveBeenCalled();
    await act(async()=>{press('发送回答');});
    expect(el.textContent).toContain('请说明回流节点');
    expect(fetcher.mock.calls[0][1].body).toContain('硬件研发口试教练');
    input('textarea','回到功率地');
    await act(async()=>{press('发送回答');});
    expect(fetcher.mock.calls[1][1].body).toContain('请说明回流节点');
    expect(el.querySelector('textarea')?.value).toBe('回到功率地');
    expect(el.querySelector('[role="alert"]')).toBeTruthy();
    expect(el.querySelectorAll('.study-option').length).toBeGreaterThan(1);
    close();
  });
});
