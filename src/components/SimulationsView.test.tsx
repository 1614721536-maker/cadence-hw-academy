// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { LESSONS } from '../data/curriculum';
import { CIRCUIT_BLOCKS } from '../data/circuitBlocks';
import { SIMULATIONS, normalizeValues, scenarioValues, simulationById, simulationCsv } from '../data/simulations';
import { answerOfflineQuestion, resolveStudyContext, type StudyContext } from '../utils/tutor';
import { loadLastVisited } from '../utils/storage';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('simulation models and teaching integration', () => {
  it('provides thirteen valid models with real course paths, finite series and downloadable data', () => {
    expect(SIMULATIONS.map(model => model.id)).toEqual([
      'divider','rc','rl','mosfet','opamp','buck','pmu','comparator',
      'buck-loop','ldo','adc-sh','pmos-highside','power-seq',
    ]);
    const circuitIds = new Set<string>(CIRCUIT_BLOCKS.map(block => block.id));
    const lessonIds = new Set(LESSONS.map(lesson => lesson.id));
    for (const model of SIMULATIONS) {
      expect(model.circuitIds.every(id => circuitIds.has(id)), model.id).toBe(true);
      expect(model.lessonIds.every(id => lessonIds.has(id)), model.id).toBe(true);
      const values = normalizeValues(model);
      const result = model.evaluate(values);
      expect(result.metrics.length).toBeGreaterThanOrEqual(3);
      expect(result.plots.length).toBeGreaterThanOrEqual(1);
      for (const input of [values,...model.presets.map(preset => scenarioValues(model,preset.values))]) {
        const evaluated = model.evaluate(input);
        expect(evaluated.plots.every(plot => plot.series.every(series => series.points.length && series.points.every(p => Number.isFinite(p.x) && Number.isFinite(p.y)))), model.id).toBe(true);
        expect(evaluated.metrics.some(metric => /NaN|Infinity/.test(metric.value)), model.id).toBe(false);
      }
      expect(simulationCsv(model, values, result)).toContain('由教学模型计算');
      expect(simulationCsv(model, values, result)).toContain(result.plots[0].title);
    }
  });

  it('passes the actual adjusted values and computed result into offline and external tutor context', () => {
    const simulationValues = normalizeValues(simulationById('divider'), { rTop: 33, loadOn: 0 });
    const ctx: StudyContext = {
      section: 'simulations', simulationId: 'divider', simulationValues, lessonId: 's0-f2', projectId: 'proj-l0', circuitBlockId: null,
    };
    expect(resolveStudyContext(ctx).summaryText).toContain('2.791 V');
    expect(answerOfflineQuestion('解释当前数值', ctx)).toContain('2.791 V');
    expect(resolveStudyContext(ctx).summaryText).toContain('R_TOP');

    const adcVals = normalizeValues(simulationById('adc-sh'), { rSrc: 25, cFilt: 0, tAcq: 0.5, bits: 12 });
    const adcCtx: StudyContext = {
      section: 'simulations', simulationId: 'adc-sh', simulationValues: adcVals, lessonId: 's0-4', projectId: 'proj-l0', circuitBlockId: null,
    };
    expect(resolveStudyContext(adcCtx).summaryText).toContain('LSB');
    expect(answerOfflineQuestion('解释当前建立误差', adcCtx)).toContain('建立不足');
  });
});

describe('simulation user interface', () => {
  let root: Root;
  let el: HTMLDivElement;
  const clickText = (text: string) => {
    const button = Array.from(el.querySelectorAll('button')).find(b => b.textContent?.trim().includes(text));
    if (!button) throw new Error('missing button ' + text);
    act(() => button.click());
  };
  beforeEach(() => {
    localStorage.clear();
    vi.spyOn(window,'scrollTo').mockImplementation(() => {});
    el = document.createElement('div');
    document.body.appendChild(el);
    root = createRoot(el);
    act(() => root.render(<App/>));
  });
  afterEach(() => {
    act(() => root.unmount());
    el.remove();
    vi.restoreAllMocks();
  });

  it('opens through the normal sidebar, updates the result with a preset, supports reset and opens each model', () => {
    clickText('交互式电路仿真');
    expect(el.querySelector('.sim-page')).not.toBeNull();
    expect(el.querySelector('.sim-metrics')?.textContent).toContain('1.714 V');
    clickText('负载开路');
    expect(el.querySelector('.sim-metrics')?.textContent).toContain('3 V');
    clickText('输出短路（模拟）');
    expect(el.querySelector('.sim-metrics')?.textContent).toContain('0 V');
    clickText('复位');
    expect(el.querySelector('.sim-metrics')?.textContent).toContain('1.714 V');
    for (const model of SIMULATIONS) {
      const selector = Array.from(el.querySelectorAll<HTMLButtonElement>('.sim-model-card')).find(button => button.textContent?.includes(model.title));
      if (!selector) throw new Error('missing model ' + model.id);
      act(() => selector.click());
      expect(el.querySelector('.sim-selected-header h2')?.textContent).toBe(model.title);
      expect(el.querySelector('.sim-plot svg')).not.toBeNull();
      expect(el.querySelector('.sim-metrics')?.textContent).not.toMatch(/NaN|undefined/);
    }
    expect(loadLastVisited()?.section).toBe('simulations');
    expect(loadLastVisited()?.simulationId).toBe('power-seq');
  });
});
