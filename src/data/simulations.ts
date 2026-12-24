import type { SimulationModel, SimulationResult, SimulationValues } from './simulationTypes';
import { startingValues } from './simulationTypes';
import { PASSIVE_SIMULATIONS } from './simPassive';
import { ACTIVE_SIMULATIONS } from './simActive';
import { ATE_SIMULATIONS } from './simAte';
import { POWER_CONTROL_SIMULATIONS } from './simPowerControl';

export const SIMULATIONS: SimulationModel[] = [
  ...PASSIVE_SIMULATIONS,
  ...ACTIVE_SIMULATIONS,
  ...ATE_SIMULATIONS,
  ...POWER_CONTROL_SIMULATIONS,
];

export const simulationById = (id?: string) => SIMULATIONS.find(model => model.id === id) ?? SIMULATIONS[0];
export const simulationsForCircuit = (id: string) => SIMULATIONS.filter(model => model.circuitIds.includes(id));
export const simulationsForLesson = (id: string) => SIMULATIONS.filter(model => model.lessonIds.includes(id));

export function normalizeParameter(value: number, parameter: SimulationModel['parameters'][number]): number {
  if (!Number.isFinite(value)) return parameter.initial;
  const bounded = Math.max(parameter.min, Math.min(parameter.max, value));
  const snapped = Math.round((bounded - parameter.min) / parameter.step) * parameter.step + parameter.min;
  return Math.max(parameter.min, Math.min(parameter.max, Number(snapped.toPrecision(12))));
}

export function normalizeValues(model: SimulationModel, values: SimulationValues = {}): SimulationValues {
  return Object.fromEntries(model.parameters.map(parameter => [
    parameter.key, normalizeParameter(values[parameter.key] ?? parameter.initial, parameter),
  ]));
}

export function scenarioValues(model: SimulationModel, preset: SimulationValues): SimulationValues {
  return normalizeValues(model, { ...startingValues(model), ...preset });
}

export function simulationText(model: SimulationModel, values: SimulationValues, result: SimulationResult) {
  return [
    model.title,
    '模型假设 · ' + model.scope,
    '当前设置',
    ...model.parameters.map(p => p.label + ' = ' + values[p.key] + ' ' + p.unit),
    '计算状态 · ' + result.status,
    ...result.metrics.map(m => m.label + ' = ' + m.value + '。' + m.detail),
    '公式与推导', ...model.formula,
    '工作过程与故障推断', ...result.explanations,
    '台架复核 · ' + model.benchCheck,
    ...(model.references ?? []).map(reference => reference.title + ' ' + reference.url),
  ].join('\n');
}

export function simulationCsv(model: SimulationModel, values: SimulationValues, result: SimulationResult) {
  const escape = (value: string | number) => '"' + String(value).replace(/"/g, '""') + '"';
  const rows: (string | number)[][] = [
    ['由教学模型计算', model.title, '不代表实测波形'],
    ['参数', '数值', '单位'],
    ...model.parameters.map(p => [p.label, values[p.key], p.unit]),
    ['图表', '曲线', '横轴单位', '纵轴单位', '横坐标', '纵坐标'],
    ...result.plots.flatMap(plot => plot.series.flatMap(series =>
      series.points.map(point => [plot.title, series.label, plot.xUnit, plot.yUnit, point.x, point.y])
    )),
  ];
  return rows.map(row => row.map(escape).join(',')).join('\r\n');
}
