// @vitest-environment jsdom
import { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  budgets,
  buildCircuitRecord,
  parseStudyState,
  parseMetricQuantity,
  choices,
  controls,
  dailyStudy,
  evaluatePrediction,
  layerOf,
  layers,
  linkedControl,
  planKey,
  recordKey,
  rounds,
  textbookExperiment,
  validateBenchPlan,
} from '../data/dailyStudy';
import { CIRCUIT_BLOCKS } from '../data/circuitBlocks';
import { CORE_PART_DEEP_DIVES } from '../data/corePartDeepDive';
import { normalizeValues, simulationById, simulationsForCircuit } from '../data/simulations';
import { resolveCoreDeepPartKey } from '../utils/schematicHighlight';
import { createDefaultProgress, exportProgressJson, parseProgressBackup } from '../utils/storage';
import { saveTutorConfig } from '../utils/tutor';
import { CircuitBlockDiagram } from './diagrams/CircuitBlockDiagrams';
import { DailyStudy } from './DailyStudy';
import { PartCoach } from './PartCoach';
import { StudyWorkbench } from './StudyWorkbench';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const el = document.createElement('div');
const mount = (ui: React.ReactElement) => {
  const root = createRoot(el);
  act(() => root.render(ui));
  return () => act(() => root.unmount());
};
afterEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
});
const press = (label: string) =>
  act(() => {
    const btn = [...el.querySelectorAll('button')].find((b) => b.textContent?.includes(label));
    if (!btn) throw Error('Missing ' + label);
    btn.click();
  });
const input = (selector: string, value: string) =>
  act(() => {
    const field = el.querySelector(selector)!;
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), 'value')!.set!.call(field, value);
    field.dispatchEvent(new Event('input', { bubbles: true }));
    field.dispatchEvent(new Event('change', { bubbles: true }));
  });
const selectOpt = (selector: string, value: string) =>
  act(() => {
    const field = el.querySelector<HTMLSelectElement>(selector)!;
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!.call(field, value);
    field.dispatchEvent(new Event('change', { bubbles: true }));
  });

describe('daily practice', () => {
  it('grades the displayed bands at their precise limits and declines ambiguous readings',()=>{
    const check=(n:number,band:'flat'|'medium'|'small'|'large')=>evaluatePrediction({
      oldValue:'100 mV',newValue:n+' mV',estimate:'',selectedBand:band,selectedDir:n<102?'flat':'up',
    }).verdict;
    expect(check(101,'flat')).toBe('passed');
    expect(check(102,'small')).toBe('passed');
    expect(check(115,'medium')).toBe('passed');
    expect(check(160,'medium')).toBe('passed');
    expect(check(161,'large')).toBe('passed');
    expect(check(140,'small')).toBe('needs_correction');
    expect(check(200,'medium')).toBe('needs_correction');
    expect(check(110,'flat')).toBe('needs_correction');
    expect(parseMetricQuantity('1 → 2 → 3 达标')).toBeNull();
    expect(parseMetricQuantity('2.3 V / 1.2 A')).toBeNull();
    expect(parseMetricQuantity('−220 μA')).toBeCloseTo(-0.00022,7);
  });

  it('normalizes all aligned textbook parameters without rounding any design value',()=>{
    let n=0;
    for(const b of CIRCUIT_BLOCKS) for(const m of simulationsForCircuit(b.id)){
      const profile=textbookExperiment(b.id,m.id);
      if(!profile.aligned || !profile.values) continue;
      n++;
      expect(normalizeValues(m,profile.values),b.id).toMatchObject(profile.values);
    }
    expect(n).toBeGreaterThanOrEqual(13);
  });

  it('requires an actual expected output and recognizes a Chinese waveform description',()=>{
    expect(validateBenchPlan('输入12V，示波器对地测输出，若异常则查焊接。').ok).toBe(false);
    expect(validateBenchPlan('上电稳态时用示波器对地测输出，预计应为方波，若异常断电检查焊接。').ok).toBe(true);
    expect(validateBenchPlan('工况：输入12V；测点与参考点：输出；预期读数：3.3V；异常排查：检查焊点').ok).toBe(false);
  });

  it('resumes each paused quiz and keeps full operating points through bounded backup rows',()=>{
    const coach={part:'U1',queue:[2,3,4,5],missed:[],variation:1,status:'attempted' as const};
    let rec=buildCircuitRecord([],{}, {coach});
    rec=buildCircuitRecord(rec,{}, {coach:{...coach,part:'C1',queue:[4,5]}});
    const values=Object.fromEntries(Array.from({length:14},(_,i)=>['testOperatingValue'+i,1000+i]));
    rec=buildCircuitRecord(rec,{}, {sim:{model:'buck-loop',param:'l',part:'L1',presetMode:'example',
      values,status:'needs_correction',failedParam:'l',failedValue:10,failedIncrease:false}});
    const state=parseStudyState(rec);
    expect(state.sim?.values).toEqual(values);
    expect(state.sim?.failedIncrease).toBe(false);
    expect(state.otherCoaches?.[0]).toEqual(coach);
    expect(state.coach?.part).toBe('C1');
    expect(rec.every(line=>line.length<=400)).toBe(true);
  });

  it('changes retest choices for all cards and lets skipped tasks return tomorrow',()=>{
    for(const b of CIRCUIT_BLOCKS) for(const k of Object.keys(CORE_PART_DEEP_DIVES[b.id].parts)){
      for(const [field] of rounds) expect(choices(b.id,k,field,1)).not.toEqual(choices(b.id,k,field,0));
    }
    const p=createDefaultProgress();
    p.labResponses={[planKey]:['60','2026-12-14','adc-conditioning','','','key-rc-debounce'],
      [recordKey('key-rc-debounce')]:['','','','','R1']};
    expect(dailyStudy(p,0,false,'2026-12-15').id).toBe('key-rc-debounce');
  });

  it('fits every budget, prioritizes overdue review, resumes missed parts and rolls the day locally', () => {
    const progress = createDefaultProgress();
    const day = '2026-12-15';
    for (const id of ['adc-conditioning', 'power-oring'])
      for (const budget of budgets)
        for (const due of [0, 1]) {
          progress.labResponses = { [planKey]: [String(budget), day, id], [recordKey(id)]: [day] };
          const p = dailyStudy(progress, due, false, day);
          expect(p.tasks.reduce((total, t) => total + t.minutes, 0)).toBe(budget);
          expect(p.tasks[0].key).toBe(due ? 'review' : 'read');
          expect(p.tasks.some((t) => t.key === 'sim')).toBe(id === 'adc-conditioning');
          expect(p.tasks.find((t) => t.key === 'read')?.done).toBe(true);
        }
    progress.labResponses = { [recordKey('buck-basic')]: [day, '', '', '', 'COUT'] };
    const next = dailyStudy(progress, 0, true, '2026-12-16');
    expect(next.id).toBe('buck-basic');
    expect(next.review).toBe('weak');
    expect(next.tasks.some((t) => t.done)).toBe(false);
    expect(parseProgressBackup(exportProgressJson(progress)).ok).toBe(true);
  });

  it('has multiple stages, distinct non-cyclic options and valid controls throughout the catalogue', () => {
    const models = new Set<string>();
    let cyclicCount = 0;
    let multiRoundParts = 0;
    for (const b of CIRCUIT_BLOCKS) {
      const parts = CORE_PART_DEEP_DIVES[b.id].parts;
      const keys = Object.keys(parts);
      expect(new Set(keys.map((k) => layerOf(b.id, k))).size, b.id).toBeGreaterThan(1);
      const sims = simulationsForCircuit(b.id);
      sims.forEach((s) => models.add(s.id));
      for (const key of keys) {
        const positions: number[] = [];
        for (const [field] of rounds) {
          const options = choices(b.id, key, field, 0);
          expect(options).toContain(key);
          expect(new Set(options.map((k) => parts[k][field])).size).toBeGreaterThan(1);
          // Stable across repeated reads with the same variation
          expect(choices(b.id, key, field, 0)).toEqual(options);
          positions.push(options.indexOf(key));
        }
        // Check that correct answer index does NOT follow a fixed +1 mod 3 cyclic step
        if (keys.length >= 3) {
          multiRoundParts++;
          const isFixedPlusOneCycle = positions.every((pos, idx) => idx === 0 || pos === (positions[idx - 1] + 1) % 3);
          if (isFixedPlusOneCycle) cyclicCount++;
        }
        const link = linkedControl(b.id, key);
        if (link) expect(sims.find((s) => s.id === link[0])?.parameters.some((p) => p.key === link[1])).toBe(true);
      }
    }
    expect(models.size).toBe(13);
    expect(multiRoundParts).toBeGreaterThan(200);
    // Under independent per-question shuffling, fixed +1 cycling should occur only rarely by chance (~1/243), never 100%
    expect(cyclicCount).toBeLessThan(Math.max(5, Math.floor(multiRoundParts * 0.05)));
  });

  it('reveals layers, persists intermediate layer without premature credit, clicks C1, predicts and records RC response', () => {
    const block = CIRCUIT_BLOCKS.find((b) => b.id === 'key-rc-debounce')!;
    const save = vi.fn();
    const open = vi.fn();
    const props = { block, tools: { record: [], open, save, back: vi.fn() }, source: '', setActive: vi.fn() };
    const close = mount(<StudyWorkbench active="read" {...props} />);
    expect(el.querySelector('[data-schematic-part="C1"]')?.getAttribute('data-study-layer')).toBe('future');
    press('已理清本层');
    expect(el.querySelector('[data-schematic-part="C1"]')?.getAttribute('data-study-layer')).toBe('current');
    const lastCall = () => save.mock.calls[save.mock.calls.length - 1];
    // Intermediate layer progress is persisted, while completion date slot [0] remains empty until all layers finish
    expect(lastCall()[1][0]).toBe('');
    press('已理清本层');
    press('已理清本层');
    expect(lastCall()[1][0]).toMatch(/^\d{4}-/);
    close();

    const callsAfterRead = save.mock.calls.length;
    const end = mount(<StudyWorkbench active="sim" {...props} />);
    act(() => {
      el.querySelector('[data-schematic-part="C1"]')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(el.querySelector('#study-c')).toBeTruthy();
    input('[aria-label="我的预测"]', '时间常数增加一倍');
    press('锁定预测');
    const callsAfterLock = save.mock.calls.length;
    press('记录预测与结果');
    expect(save).toHaveBeenCalledTimes(callsAfterLock);
    input('#study-c', '200');
    expect(el.querySelector('.study-output')?.textContent).toContain('1 ms → 2 ms');
    press('记录预测与结果');
    expect(save.mock.calls.length).toBeGreaterThan(callsAfterRead);
    expect(lastCall()[1][6]).toContain('时间常数增加一倍');
    expect(lastCall()[1][1]).toMatch(/^\d{4}-/);
    press('带入完整实验室');
    expect(open).toHaveBeenCalledWith('rc', expect.objectContaining({ c: 200 }));
    end();
  });

  it('retests mistakes before granting credit', () => {
    const miss = vi.fn();
    const finish = vi.fn();
    const close = mount(<PartCoach id="pmos-reverse" part="R1" experiment="" miss={miss} finish={finish} />);
    const detail = CORE_PART_DEEP_DIVES['pmos-reverse'].parts.R1;
    const wrong = [...el.querySelectorAll<HTMLButtonElement>('button.study-option')].find(
      (b) => !b.textContent?.includes(detail.nodes)
    )!;
    act(() => {
      wrong.click();
    });
    expect(miss).toHaveBeenCalledOnce();
    for (const [field] of rounds) {
      press(detail[field]);
      press('下一问');
    }
    expect(finish).not.toHaveBeenCalled();
    press(detail.nodes);
    expect(finish).toHaveBeenCalledOnce();
    close();
  });

  it('sends follow-up context only on demand and preserves offline practice after service failure', async () => {
    saveTutorConfig({
      provider: 'openai-compat',
      apiKey: 'mock-key',
      baseUrl: 'https://example.invalid/v1',
      model: 'mock',
    });
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ choices: [{ message: { content: '请说明回流节点' } }] })))
      .mockRejectedValueOnce(new Error('offline'));
    vi.stubGlobal('fetch', fetcher);
    const close = mount(<PartCoach id="pmos-reverse" part="R1" experiment="" miss={vi.fn()} finish={vi.fn()} />);
    input('textarea', '从栅极往下拉');
    expect(fetcher).not.toHaveBeenCalled();
    await act(async () => {
      press('发送回答');
    });
    expect(el.textContent).toContain('请说明回流节点');
    expect(fetcher.mock.calls[0][1].body).toContain('硬件研发口试教练');
    input('textarea', '回到功率地');
    await act(async () => {
      press('发送回答');
    });
    expect(fetcher.mock.calls[1][1].body).toContain('请说明回流节点');
    expect(el.querySelector('textarea')?.value).toBe('回到功率地');
    expect(el.querySelector('[role="alert"]')).toBeTruthy();
    expect(el.querySelectorAll('.study-option').length).toBeGreaterThan(1);
    close();
  });

  it('v62 #1: reproduces exact Buck textbook CCM condition (3.30V, 2.00A, 0.479A pp, 2.24A peak) and documents unmodeled parts', () => {
    const buck = simulationById('buck');
    const profile = textbookExperiment('buck-basic', 'buck');
    expect(profile.aligned).toBe(true);
    expect(profile.values).toMatchObject({ vin: 12, duty: 27.5, freq: 500, L: 10, load: 1.65 });
    const normalized = normalizeValues(buck, profile.values);
    expect(normalized.duty).toBe(27.5);
    expect(normalized.load).toBe(1.65);

    const res = buck.evaluate(normalized);
    expect(res.metrics[0].value).toBe('CCM');
    expect(res.metrics[1].value).toBe('3.3 V');
    expect(res.metrics[2].value).toBe('2 A');
    expect(parseFloat(res.metrics[4].value)).toBeCloseTo(0.4785, 3);
    expect(parseFloat(res.metrics[3].value.split('/')[1])).toBeCloseTo(2.239, 2);

    // Interactive toggle between 跟随课件 and 模型示例 in StudyWorkbench
    const buckBlock = CIRCUIT_BLOCKS.find((b) => b.id === 'buck-basic')!;
    const close = mount(
      <StudyWorkbench
        block={buckBlock}
        tools={{ record: [], save: vi.fn(), back: vi.fn(), open: vi.fn() }}
        source=""
        active="sim"
        setActive={vi.fn()}
      />
    );
    press('L1 ↗');
    expect(el.textContent).toContain('不参与计算的实际器件');
    expect(el.textContent).toContain('模型假设');
    press('跟随课件');
    expect(el.textContent).toContain('0.4785 A');
    press('Rtop ↗');
    expect((el.querySelector('#study-rTop') as HTMLInputElement).value).toBe('45.3');
    expect(el.textContent).toContain('3.296 V');
    press('L1 ↗');
    expect(el.textContent).toContain('0.4785 A');
    press('模型示例');
    expect(el.textContent).toContain('0.2657 A');
    close();
  });

  it('v62 #2: re-binds all 40 mapped controls on consecutive clicks, model return, and manual param changes', () => {
    let checked = 0;
    for (const [circuitId, partMap] of Object.entries(controls)) {
      const block = CIRCUIT_BLOCKS.find((b) => b.id === circuitId)!;
      const sims = simulationsForCircuit(circuitId);
      const close = mount(
        <StudyWorkbench
          block={block}
          tools={{ record: [], save: vi.fn(), back: vi.fn(), open: vi.fn() }}
          source=""
          active="sim"
          setActive={vi.fn()}
        />
      );
      try {
        for (const [partKey, [expectedModel, expectedParam]] of Object.entries(partMap!)) {
          const partBtn = [...el.querySelectorAll('button')].find((b) => b.textContent?.startsWith(partKey));
          expect(partBtn, `${circuitId}.${partKey} button`).toBeTruthy();
          act(() => partBtn!.click());
          const modelSel = el.querySelector<HTMLSelectElement>('[aria-label="关联模型"]')!;
          const paramSel = el.querySelector<HTMLSelectElement>('[aria-label="改动参数"]')!;
          expect(modelSel.value, `${circuitId}.${partKey} model`).toBe(expectedModel);
          expect(paramSel.value, `${circuitId}.${partKey} param`).toBe(expectedParam);

          // 1. Manually change parameter to a different one, then click the SAME part again -> must re-focus!
          const otherParam = [...paramSel.options].find((o) => o.value !== expectedParam);
          if (otherParam) {
            selectOpt('[aria-label="改动参数"]', otherParam.value);
            expect(paramSel.value).toBe(otherParam.value);
            act(() => partBtn!.click());
            expect(paramSel.value, `${circuitId}.${partKey} re-click after param change`).toBe(expectedParam);
          }

          // 2. Switch to another model (if circuit has >=2 models), verify detached notice, return -> restores mapped param!
          const otherModel = sims.find((s) => s.id !== expectedModel);
          if (otherModel) {
            selectOpt('[aria-label="关联模型"]', otherModel.id);
            expect(modelSel.value).toBe(otherModel.id);
            expect(el.textContent).toContain('已取消与');
            selectOpt('[aria-label="关联模型"]', expectedModel);
            expect(paramSel.value, `${circuitId}.${partKey} return model`).toBe(expectedParam);
            // Click same part again while already selected -> remains exact mapped param
            act(() => partBtn!.click());
            expect(paramSel.value, `${circuitId}.${partKey} consecutive same-part click`).toBe(expectedParam);
          }
          checked++;
        }
      } finally {
        close();
      }
    }
    expect(checked).toBe(40);
  });

  it('v62 #3: catches wrong Buck ripple prediction into needs_correction loop and rejects nonsense bench notes', () => {
    // Unit checks on prediction & bench validator
    const badPred = evaluatePrediction({
      selectedDir: '',
      selectedBand: '',
      estimate: '电感增大，纹波一定增大',
      oldValue: '0.2657 A',
      newValue: '0.1244 A',
    });
    expect(badPred.verdict).toBe('needs_correction');
    expect(validateBenchPlan('1111111111').ok).toBe(false);
    expect(
      validateBenchPlan(
        '12V 限流上电带载 2A，短地弹簧接本地 PGND 测 COUT 焊盘，预期输出 3.30V ±2% 且纹波 <30mVpp；若无输出则断电排查 L1 虚焊与 EN 分压。'
      ).ok
    ).toBe(true);

    // End-to-end stateful Buck wrong prediction -> cause question -> different-value retest -> pass, plus bench rejection
    const buckBlock = CIRCUIT_BLOCKS.find((b) => b.id === 'buck-basic')!;
    let storedRecord: string[] = [];
    function StatefulHarness({ initialMode }: { initialMode: 'sim' | 'bench' }) {
      const [rec, setRec] = useState<string[]>(storedRecord);
      const [mode, setMode] = useState<'read' | 'sim' | 'coach' | 'bench' | undefined>(initialMode);
      return (
        <StudyWorkbench
          block={buckBlock}
          tools={{
            record: rec,
            save: (_, vals) => {
              storedRecord = vals;
              setRec(vals);
            },
            back: vi.fn(),
            open: vi.fn(),
          }}
          source=""
          active={mode}
          setActive={setMode}
        />
      );
    }

    const close = mount(<StatefulHarness initialMode="sim" />);
    // Select L1 (ideal Buck L) and make an intentionally wrong prediction: 22 -> 47 µH reduces ripple, NOT increases it!
    press('L1 ↗');
    input('[aria-label="我的预测"]', '电感增大，纹波一定增大');
    press('锁定预测');
    input('#study-L', '47');
    press('记录预测与结果');
    expect(el.textContent).not.toContain('✓ 今日已记录');
    expect(el.querySelector('[data-testid="sim-attempt-status"]')?.textContent).toContain('待纠错');
    expect(el.querySelector('[data-testid="sim-correction-box"]')).toBeTruthy();
    expect(storedRecord[1]).toBe('');

    // Answer cause question correctly
    const correctOpt = [...el.querySelectorAll<HTMLButtonElement>('[data-testid="sim-correction-box"] button')].find(
      (b) => b.textContent?.includes('分母')
    )!;
    act(() => correctOpt.click());

    // The original prediction cannot be reused, nor can a different parameter clear the error.
    input('#study-L','10');
    press('记录预测与结果');
    expect(storedRecord[1]).toBe('');
    press('COUT ↗');
    selectOpt('[aria-label="预测方向"]','down');
    press('锁定预测');
    input('#study-C','100');
    press('记录预测与结果');
    expect(storedRecord[1]).toBe('');
    press('回到错题');
    input('#study-L','47');
    selectOpt('[aria-label="预测方向"]','down');
    press('锁定预测');
    // Retest with a DIFFERENT value (47 -> 10 µH, ripple increases) -> earns 独立通过!
    press('重新预测');
    input('[aria-label="我的预测"]', '电感减小后纹波增大');
    press('锁定预测');
    input('#study-L', '10');
    press('记录预测与结果');
    expect(el.textContent).toContain('✓ 今日已记录');
    expect(el.querySelector('[data-testid="sim-attempt-status"]')?.textContent).toContain('独立通过');
    expect(storedRecord[1]).toMatch(/^\d{4}-/);

    // Switch to bench -> '1111111111' MUST be rejected and NOT show ✓ 今日已记录
    press('验证方案');
    input('[aria-label="验证方案笔记"]', '1111111111');
    press('保存方案');
    expect(el.textContent).not.toContain('✓ 今日已记录');
    expect(el.querySelector('[role="alert"]')).toBeTruthy();
    expect(storedRecord[3]).toBe('');

    // Valid 4-part bench plan passes
    input(
      '[aria-label="验证方案笔记"]',
      '12V 限流上电带载 2A，示波器短地弹簧接本地 PGND 测 COUT 两端，预期输出 3.30V 且纹波 <30mVpp；若无输出则断电检查 L1 焊接与 EN 分压。'
    );
    press('保存方案');
    expect(el.textContent).toContain('✓ 今日已记录');
    expect(storedRecord[3]).toMatch(/^\d{4}-/);
    expect(el.textContent).toContain('主读数符合算例');
    expect(parseStudyState(storedRecord).bench?.caseIndex).toBe(0);
    input('[aria-label="验证方案笔记"]','12 V 上电，测 COUT 对 PGND，预期 5 V，若不符则检查分压网络');
    expect(el.textContent).not.toContain('✓ 今日已记录');
    press('保存方案');
    expect(storedRecord[3]).toBe('');
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('3.3 V');
    selectOpt('[aria-label="校验方式"]','-1');
    press('保存方案');
    expect(storedRecord[3]).toBe('');
    expect(parseStudyState(storedRecord).bench?.status).toBe('attempted');
    input('[aria-label="验证方案笔记"]','12 V 上电，测 COUT 对 PGND，预期 3.3 V，若不符则检查分压网络');
    press('已自行核算');
    expect(el.textContent).toContain('已自行对照课件');
    expect(el.textContent).not.toContain('主读数符合算例');
    expect(parseStudyState(storedRecord).bench?.caseIndex).toBe(-1);
    close();
  });

  it('v62 #4: preserves read layer, coach round, sim value across exit/reload/backup, and prompts unfinished tasks next day with skip', () => {
    // 1. LDO read layer & coach round survive unmount + remount + JSON backup round-trip without leaking AI key/chat
    const ldoBlock = CIRCUIT_BLOCKS.find((b) => b.id === 'ldo-basic')!;
    let ldoRec: string[] = [];
    function LdoHarness({ mode }: { mode: 'read' | 'coach' }) {
      const [rec, setRec] = useState<string[]>(ldoRec);
      const [active, setActive] = useState<'read' | 'sim' | 'coach' | 'bench' | undefined>(mode);
      return (
        <StudyWorkbench
          block={ldoBlock}
          tools={{
            record: rec,
            save: (_, v) => {
              ldoRec = v;
              setRec(v);
            },
            back: vi.fn(),
            open: vi.fn(),
          }}
          source=""
          active={active}
          setActive={setActive}
        />
      );
    }

    let unmount = mount(<LdoHarness mode="read" />);
    // Layer 1 on LDO must highlight U1 directly
    expect(el.querySelector('h3')?.textContent).toContain('U1 · 主通路');
    expect(el.querySelectorAll('[data-study-layer="current"]').length).toBeGreaterThanOrEqual(1);
    press('已理清本层');
    expect(el.querySelector('h3')?.textContent).toContain('滤波与储能');
    unmount();

    // Re-enter read -> stays on Layer 2!
    unmount = mount(<LdoHarness mode="read" />);
    expect(el.querySelector('h3')?.textContent).toContain('滤波与储能');
    unmount();

    // Coach: advance to 第 2 关, exit & re-enter -> stays on 第 2 关!
    unmount = mount(<LdoHarness mode="coach" />);
    expect(el.textContent).toContain('第 1 关');
    const u1Detail = CORE_PART_DEEP_DIVES['ldo-basic'].parts.U1;
    press(u1Detail.nodes);
    press('下一问');
    expect(el.textContent).toContain('第 2 关');
    unmount();

    unmount = mount(<LdoHarness mode="coach" />);
    expect(el.textContent).toContain('第 2 关');
    unmount();

    // 2. Buck simulation value (47 µH) survives exit & re-entry + JSON backup without leaking AI config
    saveTutorConfig({
      provider: 'openai-compat',
      apiKey: 'secret-should-never-export',
      baseUrl: 'https://example.invalid/v1',
      model: 'mock',
    });
    const buckBlock = CIRCUIT_BLOCKS.find((b) => b.id === 'buck-basic')!;
    let buckRec: string[] = [];
    function BuckHarness() {
      const [rec, setRec] = useState<string[]>(buckRec);
      return (
        <StudyWorkbench
          block={buckBlock}
          tools={{
            record: rec,
            save: (_, v) => {
              buckRec = v;
              setRec(v);
            },
            back: vi.fn(),
            open: vi.fn(),
          }}
          source=""
          active="sim"
          setActive={vi.fn()}
        />
      );
    }
    unmount = mount(<BuckHarness />);
    press('L1 ↗');
    input('[aria-label="我的预测"]', '电感增大，纹波减小');
    press('锁定预测');
    input('#study-L', '47');
    press('记录预测与结果');
    unmount();

    const pBackup = createDefaultProgress();
    pBackup.labResponses = { [recordKey('ldo-basic')]: ldoRec, [recordKey('buck-basic')]: buckRec };
    const exportedJson = exportProgressJson(pBackup);
    expect(exportedJson).not.toContain('secret-should-never-export');
    const parsedBackup = parseProgressBackup(exportedJson);
    expect(parsedBackup.ok).toBe(true);
    if (parsedBackup.ok) {
      buckRec = parsedBackup.data.labResponses![recordKey('buck-basic')];
    }

    unmount = mount(<BuckHarness />);
    expect((el.querySelector('#study-L') as HTMLInputElement).value).toBe('47');
    unmount();

    // 3. Next-day continuity: finishing ONLY coach on key-rc-debounce keeps key-rc-debounce with unfinished prompt & explicit skip
    const pCross = createDefaultProgress();
    pCross.labResponses = { [recordKey('key-rc-debounce')]: ['', '', '2026-12-15', ''] };
    const nextDay = dailyStudy(pCross, 0, false, '2026-12-16');
    expect(nextDay.id).toBe('key-rc-debounce');
    expect(nextDay.hasEarlierActivity).toBe(true);
    expect(nextDay.unfinished).toEqual(['read', 'sim', 'bench']);

    // Explicit skip button advances to next circuit (adc-conditioning)
    let savedPlan: string[] = [];
    unmount = mount(
      <DailyStudy
        progress={pCross}
        save={(k, vals) => {
          if (k === planKey) savedPlan = vals;
        }}
        start={vi.fn()}
        review={vi.fn()}
      />
    );
    expect(el.querySelector('[data-testid="daily-skip-btn"]')).toBeTruthy();
    press('跳过本电路，换下一课');
    expect(savedPlan[2]).toBe('adc-conditioning');
    expect(savedPlan[5]).toContain('key-rc-debounce');
    unmount();
  });

  it('v62 #5: every drawn layer across all 50 circuits highlights >=1 SVG group and off-diagram layers are explicitly labeled', () => {
    const offDiagramLayers: string[] = [];
    for (const b of CIRCUIT_BLOCKS) {
      const html = renderToStaticMarkup(<CircuitBlockDiagram blockId={b.id} />);
      const svgRefs = [...html.matchAll(/data-schematic-part="([^"]+)"/g)].map((m) => m[1]);
      const keys = Object.keys(CORE_PART_DEEP_DIVES[b.id].parts);
      const stages = layers
        .map((_, i) => keys.filter((k) => layerOf(b.id, k) === i))
        .map((items, i) => ({ items, i }))
        .filter((s) => s.items.length);

      for (const s of stages) {
        const hits = svgRefs.filter((r) => {
          const resolved = resolveCoreDeepPartKey(r, keys, [], b.keyParts).key;
          return resolved && layerOf(b.id, resolved) === s.i;
        });
        if (hits.length === 0) {
          offDiagramLayers.push(`${b.id}:${layers[s.i][0]}`);
        }
      }
    }
    // Only the 2 genuinely off-diagram expansion layers have 0 drawn symbols — all other 135/137 layers highlight >=1 SVG group!
    expect(offDiagramLayers).toEqual(['ideal-diode-efuse:故障保护', 'i2c-pullup:信号完整性与 EMC']);

    // Verify off-diagram layer renders explicit 「拓展说明，图中未画出」 label in StudyWorkbench
    const i2cBlock = CIRCUIT_BLOCKS.find((b) => b.id === 'i2c-pullup')!;
    const close = mount(
      <StudyWorkbench
        block={i2cBlock}
        tools={{ record: [], save: vi.fn(), back: vi.fn(), open: vi.fn() }}
        source=""
        active="read"
        setActive={vi.fn()}
      />
    );
    press('信号完整性与 EMC');
    expect(el.textContent).toContain('拓展说明，图中未画出');
    expect(el.querySelector('[data-testid="off-diagram-badge"]')).toBeTruthy();
    close();
  });

  it('v66: renders 30-question 6-domain AI acceptance UI, 50/50 bench coverage, non-spoiler template, and offline review prompt', async () => {
    // 1. DailyStudy -> TutorAcceptance exposes 4-question baseline, 30-question full bank, and 6 domain batches
    const p = createDefaultProgress();
    const unmountDaily = mount(<DailyStudy progress={p} save={vi.fn()} start={vi.fn()} review={vi.fn()} />);
    expect(el.textContent).toContain('模型验收题库（4 题基线 / 30 题全专题）');
    expect(el.textContent).toContain('快速 4 题基线');
    expect(el.textContent).toContain('全量 30 题');
    press('全量 30 题');
    expect(el.textContent).toContain('已收到 0/30 份回答');
    expect(el.textContent).toContain('Q30');
    press('EMC (0/5)');
    expect(el.textContent).toContain('已收到 0/5 份回答');
    expect(el.textContent).toContain('Q21');
    unmountDaily();

    // 2. StudyWorkbench on newly added circuit (i2c-pullup): shows 50/50 coverage, fills non-spoiler condition template, and checks Ω units
    const i2cBlock = CIRCUIT_BLOCKS.find((b) => b.id === 'i2c-pullup')!;
    let savedI2c: string[] = [];
    function I2cBenchHarness() {
      const [rec, setRec] = useState<string[]>(savedI2c);
      return (
        <StudyWorkbench
          block={i2cBlock}
          tools={{
            record: rec,
            save: (_, v) => {
              savedI2c = v;
              setRec(v);
            },
            back: vi.fn(),
            open: vi.fn(),
          }}
          source=""
          active="bench"
          setActive={vi.fn()}
        />
      );
    }
    const unmountBench = mount(<I2cBenchHarness />);
    expect(el.querySelector('[data-testid="bench-coverage-badge"]')?.textContent).toContain('50/50');
    expect(el.textContent).toContain('I2C 上拉电阻下限 R_min');
    press('填入本题工况模板');
    const textarea = el.querySelector<HTMLTextAreaElement>('[aria-label="验证方案笔记"]')!;
    expect(textarea.value).toContain('3.3 V 总线');
    expect(textarea.value).not.toContain('967'); // Strictly zero spoiler!

    input(
      '[aria-label="验证方案笔记"]',
      '工况：3.3 V 总线，低电平上限 V_OL_max = 0.4 V，灌电流上限 I_OL = 3 mA；测点与参考点：按公式核算 R_min 上拉下限对 GND；预期读数：967 Ω；异常排查：若 ACK 低电平高于 0.4 V 则检查并联上拉总阻值是否过小。'
    );
    press('保存方案并检查');
    expect(el.textContent).toContain('主读数符合算例');
    expect(el.textContent).toContain('复制评审提示词（离线可用）');
    unmountBench();
  });

  it('v67: preserves PartCoach AI Q&A, draft, and active part when switching back to schematic/原图 or reloading, and offers inline schematic peek', async () => {
    saveTutorConfig({
      provider: 'openai-compat',
      apiKey: 'sk-v67-secret',
      baseUrl: 'https://example.invalid/v1',
      model: 'deepseek-chat',
    });
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            choices: [{ message: { content: '方向正确，请再核算 2 A 满载时的电感峰值电流 I_pk 是多少？' } }],
          })
        )
      )
    );

    const buckBlock = CIRCUIT_BLOCKS.find((b) => b.id === 'buck-basic')!;
    let storedRec: string[] = [];
    function CoachSwitchHarness({ initialMode = 'coach' as 'coach' | 'read' | undefined }) {
      const [rec, setRec] = useState<string[]>(storedRec);
      const [mode, setMode] = useState<'read' | 'sim' | 'coach' | 'bench' | undefined>(initialMode);
      return (
        <StudyWorkbench
          block={buckBlock}
          tools={{
            record: rec,
            save: (_, v) => {
              storedRec = v;
              setRec(v);
            },
            back: vi.fn(),
            open: vi.fn(),
          }}
          source=""
          active={mode}
          setActive={setMode}
        />
      );
    }

    let unmount = mount(<CoachSwitchHarness />);
    // Select L1 and send an oral answer to AI
    press('L1');
    input('[aria-label="口试作答"]', '电感从 10µH 增大到 20µH 后纹波减半');
    await act(async () => {
      press('发送回答，继续追问');
    });
    expect(el.textContent).toContain('电感峰值电流 I_pk 是多少？');

    // Type half-finished reply, then peek inline schematic WITHOUT leaving coach
    input('[aria-label="口试作答"]', '平均 2A 加上半纹波');
    press('对照看原理图（不丢失当前对话）');
    expect(el.querySelector('[data-schematic-part="L1"]')).toBeTruthy();
    expect(el.textContent).toContain('电感峰值电流 I_pk 是多少？');
    expect(el.querySelector<HTMLTextAreaElement>('[aria-label="口试作答"]')?.value).toBe('平均 2A 加上半纹波');

    // Now switch all the way to 原图 (unmounts PartCoach!), then 分层读图, then back to 连续追问
    press('原图');
    expect(el.querySelector('[aria-label="口试作答"]')).toBeNull();
    press('分层读图');
    press('连续追问');

    // Must return straight to L1 with BOTH AI follow-up question AND half-typed draft intact!
    expect(el.textContent).toContain('L1 ·');
    expect(el.textContent).toContain('电感峰值电流 I_pk 是多少？');
    expect(el.querySelector<HTMLTextAreaElement>('[aria-label="口试作答"]')?.value).toBe('平均 2A 加上半纹波');

    // Even after full unmount & remount (browser refresh), AI oral conversation still restores
    unmount();
    unmount = mount(<CoachSwitchHarness />);
    expect(el.textContent).toContain('电感峰值电流 I_pk 是多少？');
    expect(el.querySelector<HTMLTextAreaElement>('[aria-label="口试作答"]')?.value).toBe('平均 2A 加上半纹波');

    // Exported UserProgress backup must NEVER contain AI transcripts or API keys
    const p = createDefaultProgress();
    p.labResponses = { [recordKey('buck-basic')]: storedRec };
    const exported = exportProgressJson(p);
    expect(exported).not.toContain('电感峰值电流 I_pk');
    expect(exported).not.toContain('sk-v67-secret');
    unmount();
  });
});
