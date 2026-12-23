export type SimulationValues = Record<string, number>;

export interface SimulationParam {
  key: string;
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  initial: number;
  hint: string;
}

export interface SimulationPreset {
  label: string;
  values: SimulationValues;
  note: string;
}

export interface SimulationMetric {
  label: string;
  value: string;
  detail: string;
  tone?: 'good' | 'warn';
}

export interface SimulationPoint {
  x: number;
  y: number;
}

export interface SimulationSeries {
  label: string;
  color: 'blue' | 'green' | 'amber' | 'purple' | 'red';
  points: SimulationPoint[];
}

export interface SimulationPlot {
  title: string;
  xLabel: string;
  xUnit: string;
  yUnit: string;
  series: SimulationSeries[];
}

export interface SimulationResult {
  metrics: SimulationMetric[];
  plots: SimulationPlot[];
  explanations: string[];
  /** Labels on the teaching schematic; no requirement to include every key. */
  labels: Record<string, string>;
  status: string;
  alert?: boolean;
}

export interface SimulationModel {
  id: string;
  title: string;
  summary: string;
  category: string;
  circuitIds: string[];
  lessonIds: string[];
  parameters: SimulationParam[];
  presets: SimulationPreset[];
  scope: string;
  formula: string[];
  benchCheck: string;
  references?: { title: string; url: string }[];
  evaluate(values: SimulationValues): SimulationResult;
}

export const startingValues = (model: SimulationModel): SimulationValues =>
  Object.fromEntries(model.parameters.map(parameter => [parameter.key, parameter.initial]));

export function sampledSeries(
  label: string, color: SimulationSeries['color'], start: number, end: number,
  calculate: (x: number) => number, steps = 160,
): SimulationSeries {
  return {
    label, color,
    points: Array.from({ length: steps + 1 }, (_, index) => {
      const x = start + (end - start) * index / steps;
      return { x, y: calculate(x) };
    }),
  };
}

export function fmt(value: number, decimals = 3): string {
  if (!Number.isFinite(value)) return '未定义';
  if (value !== 0 && Math.abs(value) < 0.001) return value.toExponential(2);
  return Number(value.toFixed(decimals)).toString();
}
