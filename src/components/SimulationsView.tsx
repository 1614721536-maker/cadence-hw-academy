import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Activity, ArrowUpRight, Download, RotateCcw, MessageCircleQuestion, SlidersHorizontal, TriangleAlert } from 'lucide-react';
import type { CircuitBlockId } from '../types';
import type { SimulationModel, SimulationParam, SimulationPlot, SimulationPoint, SimulationValues } from '../data/simulationTypes';
import { fmt } from '../data/simulationTypes';
import { SIMULATIONS, normalizeParameter, normalizeValues, scenarioValues, simulationCsv, simulationText } from '../data/simulations';
import { SimulationDiagram } from './diagrams/SimulationDiagram';
import './simulations.css';

interface Props {
  model: SimulationModel;
  values: SimulationValues;
  onSelect: (id: string) => void;
  onChange: (values: SimulationValues) => void;
  onOpenCircuit: (id: CircuitBlockId) => void;
  onOpenLesson: (id: string) => void;
  onAskTutor: (prompt: string) => void;
}

export function ParameterControl({ parameter, value, onChange, prefix = 'sim-' }: {
  parameter: SimulationParam;
  value: number;
  onChange: (value: number) => void;
  prefix?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft !== null && draft.trim() !== '' && Number.isFinite(Number(draft))) {
      onChange(normalizeParameter(Number(draft), parameter));
    }
    setDraft(null);
  };
  const hasLongUnit = parameter.unit.length > 6;
  return (
    <div className="sim-param">
      <div className="sim-param-title">
        <label htmlFor={prefix + parameter.key}>{parameter.label}</label>
        <div className="sim-number">
          <input id={prefix + parameter.key} type="number" min={parameter.min} max={parameter.max} step={parameter.step}
            value={draft ?? value}
            onFocus={() => setDraft(String(value))}
            onChange={event => {
              const raw = event.target.value;
              setDraft(raw);
              const parsed = Number(raw);
              if (raw.trim() !== '' && Number.isFinite(parsed) && parsed >= parameter.min && parsed <= parameter.max) {
                onChange(normalizeParameter(parsed, parameter));
              }
            }}
            onBlur={commit}
            onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); }} />
          {!!parameter.unit && !hasLongUnit && <span>{parameter.unit}</span>}
        </div>
      </div>
      <input type="range" aria-label={parameter.label + ' 滑块'} min={parameter.min} max={parameter.max} step={parameter.step}
        value={value} onChange={event => { setDraft(null); onChange(Number(event.target.value)); }} />
      <div className="sim-param-hint"><span>{parameter.hint}</span><span>{parameter.min}–{parameter.max}{parameter.unit ? ' ' + parameter.unit : ''}</span></div>
    </div>
  );
}

const colors = {
  blue: 'var(--accent)',
  green: 'var(--green)',
  amber: 'var(--amber)',
  purple: 'var(--sim-purple)',
  red: 'var(--red)',
};

function nearest(points: SimulationPoint[], x: number) {
  return points.reduce<SimulationPoint | undefined>((best, point) =>
    !best || Math.abs(point.x - x) < Math.abs(best.x - x) ? point : best, undefined);
}

export function PlotCard({ plot, cursor, onCursor }: {
  plot: SimulationPlot; cursor: number; onCursor: (value: number) => void;
}) {
  const plotRef = useRef<HTMLDivElement>(null);
  const [plotWidth, setPlotWidth] = useState(610);
  useEffect(() => {
    const node = plotRef.current;
    if (!node) return;
    const measure = () => setPlotWidth(Math.max(265, Math.round(node.clientWidth - 20)));
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(measure);
      observer.observe(node);
      return () => observer.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);
  const plane = useMemo(() => {
    const points = plot.series.flatMap(series => series.points).filter(p => Number.isFinite(p.x) && Number.isFinite(p.y));
    if (!points.length) return null;
    const minX = Math.min(...points.map(p => p.x));
    const maxX = Math.max(...points.map(p => p.x));
    const minY = Math.min(...points.map(p => p.y));
    const maxY = Math.max(...points.map(p => p.y));
    const yPadding = maxY === minY ? Math.max(Math.abs(maxY)*0.12,0.01) : (maxY-minY)*0.09;
    return { minX, maxX: maxX === minX ? minX + 1 : maxX, minY: minY-yPadding, maxY: maxY+yPadding };
  }, [plot]);
  if (!plane) return <div className="sim-plot">当前参数无法计算：{plot.title}</div>;

  const W = plotWidth;
  const H = W < 410 ? 220 : 230;
  const left = 64, right = W - 19, top = 22, bottom = H - 43;
  const sx = (x: number) => left + (x-plane.minX)/(plane.maxX-plane.minX)*(right-left);
  const sy = (y: number) => bottom - (y-plane.minY)/(plane.maxY-plane.minY)*(bottom-top);
  const xCursor = plane.minX + cursor*(plane.maxX-plane.minX);
  const tickCount = W < 410 ? 4 : 5;
  const ticks = Array.from({ length: tickCount }, (_, i) => i/(tickCount-1));
  const readouts = plot.series.map(series => ({ series, point: series.points.length && xCursor>=series.points[0].x && xCursor<=series.points[series.points.length-1].x ? nearest(series.points,xCursor) : undefined }));
  const chooseCursor = (event: React.PointerEvent<SVGSVGElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - bounds.left) * W / bounds.width;
    onCursor(Math.max(0, Math.min(1,(x-left)/(right-left))));
  };

  return (
    <div ref={plotRef} className="sim-plot">
      <div className="sim-plot-heading">
        <h3>{plot.title}</h3>
        <span>游标 {fmt(xCursor, 3)} {plot.xUnit}</span>
      </div>
      <svg className="sim-chart" viewBox={'0 0 '+ W +' '+ H} role="img" aria-label={plot.title + ' · ' + plot.yUnit}
        onPointerDown={chooseCursor}
        onPointerMove={event => { if (event.buttons & 1) chooseCursor(event); }}>
        <title>{plot.title}</title>
        <rect x={left} y={top} width={right-left} height={bottom-top} rx={3} fill="var(--sim-plot)" />
        {ticks.map(tick => {
          const x = left + tick*(right-left);
          const y = bottom - tick*(bottom-top);
          return <g key={tick}>
            <line x1={x} y1={top} x2={x} y2={bottom} className="sim-chart-grid" />
            <line x1={left} y1={y} x2={right} y2={y} className="sim-chart-grid" />
            <text x={x} y={bottom+17} textAnchor="middle" className="sim-chart-tick">{fmt(plane.minX + tick*(plane.maxX-plane.minX), 3)}</text>
            <text x={left-9} y={y+4} textAnchor="end" className="sim-chart-tick">{fmt(plane.minY + tick*(plane.maxY-plane.minY), 3)}</text>
          </g>;
        })}
        <text x={left} y={12} className="sim-chart-axis">{plot.yUnit}</text>
        <text x={(left+right)/2} y={H-7} textAnchor="middle" className="sim-chart-axis">{plot.xLabel} ({plot.xUnit})</text>
        {plot.series.map(series => {
          const path = series.points.filter(p => Number.isFinite(p.x) && Number.isFinite(p.y))
            .map((p,index) => (index ? 'L' : 'M') + sx(p.x).toFixed(2) + ' ' + sy(p.y).toFixed(2)).join(' ');
          return <path key={series.label} d={path} fill="none" stroke={colors[series.color]} strokeWidth={2.1} strokeDasharray={series.label.startsWith('基线 · ')?'5 4':undefined}
            strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />;
        })}
        <line x1={sx(xCursor)} y1={top} x2={sx(xCursor)} y2={bottom} stroke="var(--muted)" strokeDasharray="4 4" />
        {readouts.map(({series, point}) => point && <circle key={series.label} cx={sx(point.x)} cy={sy(point.y)} r={4} fill={colors[series.color]} stroke="var(--panel)" strokeWidth={1.5}/>)}
      </svg>
      <div className="sim-legend" aria-live="polite">
        {readouts.map(({series,point}) => <div key={series.label}>
          <span className="sim-legend-dot" style={{ backgroundColor:colors[series.color] }}/>
          <span>{series.label}</span>
          <strong>{point ? fmt(point.y,4) : '—'} {plot.yUnit}</strong>
        </div>)}
      </div>
    </div>
  );
}

export function SimulationsView({model, values, onSelect, onChange, onOpenCircuit, onOpenLesson, onAskTutor}: Props) {
  const [cursor, setCursor] = useState(0.5);
  const [preset, setPreset] = useState('');
  const [controlRevision, setControlRevision] = useState(0);
  const [selectedParam, setSelectedParam] = useState(model.parameters[0].key);
  const [showAllMobile, setShowAllMobile] = useState(false);
  const [diagramZoom, setDiagramZoom] = useState(false);
  const [waveFirst, setWaveFirst] = useState(model.id !== 'divider');
  const quickParam = model.parameters.find(p => p.key===selectedParam) ?? model.parameters[0];
  const result = useMemo(() => model.evaluate(values), [model, values]);
  const [baseline,pin]=useState<{id:string;values:SimulationValues}>();
  const original=useMemo(()=>baseline?.id===model.id ? model.evaluate(baseline.values):null,[model,baseline]);
  const charts=useMemo(()=>result.plots.map(plot=>{
    const before=original?.plots.find(p=>p.title===plot.title && p.xUnit===plot.xUnit && p.yUnit===plot.yUnit);
    if(!before)return plot;
    return {...plot,series:[...plot.series,...before.series.map(s=>({...s,label:'基线 · '+s.label}))]};
  }),[result,original]);
  const controlsChanged = (next: SimulationValues) => {
    setPreset('');
    onChange(normalizeValues(model, next));
  };
  const changeModel = (id: string) => {
    if (id === model.id) return;
    setPreset('');
    setCursor(0.5);
    setSelectedParam(SIMULATIONS.find(item => item.id===id)?.parameters[0]?.key ?? '');
    setControlRevision(revision => revision + 1);
    onSelect(id);
  };
  const choosePreset = (label: string, overrides: SimulationValues) => {
    setPreset(label);
    setControlRevision(revision => revision + 1);
    onChange(scenarioValues(model, overrides));
  };
  const reset = () => {
    setPreset('');
    setCursor(0.5);
    setControlRevision(revision => revision + 1);
    onChange(normalizeValues(model));
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob(['\uFEFF', simulationCsv(model, values, result)], { type: 'text/csv;charset=utf-8;' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'Cadence-simulation-' + model.id + '.csv';
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <article className="sim-page stack-md">
      <header className="sim-page-header card-elevated">
        <div>
          <div className="sim-eyebrow"><Activity size={18}/> 交互式电路仿真</div>
          <h1>改变参数，读懂电路</h1>
          <p className="text-muted">选择一套电路，改变阻容、激励或负载，实时观察计算结果和波形。先做预测，再用游标核对。</p>
        </div>
        <span className="badge badge-green">浏览器内计算 · 可离线</span>
      </header>
      <label className="sim-model-select card">
        <span>选择仿真电路 · {SIMULATIONS.length} 套</span>
        <select aria-label="选择仿真电路" value={model.id} onChange={event=>changeModel(event.target.value)}>
          {SIMULATIONS.map(item => <option value={item.id} key={item.id}>{item.title}</option>)}
        </select>
      </label>
      <div className="sim-model-picker" role="group" aria-label="选择仿真电路">
        {SIMULATIONS.map(item => (
          <button key={item.id} type="button" aria-pressed={model.id===item.id}
            className={'sim-model-card '+(model.id===item.id?'active':'')} onClick={() => changeModel(item.id)}>
            <span>{item.category}</span><strong>{item.title}</strong>
          </button>
        ))}
      </div>
      <section className="card stack-sm sim-selected-header">
        <div className="flex-between flex-wrap">
          <div><h2>{model.title}</h2><p className="text-muted">{model.summary}</p></div>
          <div className="flex-row flex-wrap">
            {model.circuitIds[0] && <button className="btn btn-sm" type="button" onClick={() => onOpenCircuit(model.circuitIds[0] as CircuitBlockId)}><ArrowUpRight size={14}/>核心电路</button>}
            {model.lessonIds[0] && <button className="btn btn-sm" type="button" onClick={() => onOpenLesson(model.lessonIds[0])}><ArrowUpRight size={14}/>系统课程</button>}
          </div>
        </div>
        <div className={'sim-status '+(result.alert?'warn':'')} role="status">
          {result.alert ? <TriangleAlert size={17}/> : <Activity size={17}/>}<span>{result.status}</span>
        </div>
      </section>
      <div className="sim-workbench">
        <section className="card sim-controls stack-md">
          <div className="flex-between"><h2><SlidersHorizontal size={17}/> 调节器件参数</h2><button className="btn btn-sm" type="button" onClick={reset}><RotateCcw size={14}/>复位</button></div>
          <div className="sim-presets"><strong>算例与故障预设</strong><div>{model.presets.map(item => (
            <button className={'btn btn-sm '+(preset===item.label?'btn-primary':'')} type="button" key={item.label}
              aria-pressed={preset===item.label} onClick={() => choosePreset(item.label,item.values)}>{item.label}</button>
          ))}</div>{preset && <p>{model.presets.find(item => item.label===preset)?.note}</p>}</div>
          <div className="sim-mobile-controls">
            <label className="sim-quick-label">快速调节
              <select value={quickParam.key} onChange={event => setSelectedParam(event.target.value)}>
                {model.parameters.map(p => <option key={p.key} value={p.key}>{p.label}</option>)}
              </select>
            </label>
            <ParameterControl key={quickParam.key+'-'+controlRevision} parameter={quickParam} prefix="quick-sim-" value={values[quickParam.key]}
              onChange={value => controlsChanged({...values,[quickParam.key]:value})}/>
            <div className="sim-compact-live" aria-live="polite">
              {result.metrics.slice(0, 3).map(metric => <div key={metric.label}><span>{metric.label}</span><strong>{metric.value}</strong></div>)}
            </div>
            <button type="button" className="btn btn-sm" aria-expanded={showAllMobile} onClick={() => setShowAllMobile(value => !value)}>
              {showAllMobile ? '收起全部参数' : '展开全部参数'}
            </button>
          </div>
          <div key={model.id+'-'+controlRevision} className={'sim-param-list sim-full-controls '+(showAllMobile?'sim-expanded':'')}>
            {model.parameters.map(parameter => <ParameterControl key={parameter.key} parameter={parameter} value={values[parameter.key]}
              onChange={value => controlsChanged({...values,[parameter.key]:value})}/>)}
          </div>
          <div className="sim-scope"><strong>模型假设</strong><p>{model.scope}</p></div>
        </section>
        <div className={'sim-output stack-md '+(waveFirst?'wave-first':'')}>
          <div className="sim-output-toolbar card">
            <div className="sim-output-readouts">
              {result.metrics.slice(0,3).map(metric=><div key={metric.label}><span>{metric.label}</span><strong>{metric.value}</strong></div>)}
            </div>
            <div className="flex-row flex-wrap">
              <button className={'btn btn-sm '+(!waveFirst?'btn-primary':'')} type="button" aria-pressed={!waveFirst} onClick={()=>setWaveFirst(false)}>原理图优先</button>
              <button className={'btn btn-sm '+(waveFirst?'btn-primary':'')} type="button" aria-pressed={waveFirst} onClick={()=>setWaveFirst(true)}>波形优先</button>
            </div>
          </div>
          <section className="card sim-circuit">
            <div className="flex-between flex-wrap"><h2>当前连接与节点</h2><button type="button" className="btn btn-sm" aria-expanded={diagramZoom} onClick={() => setDiagramZoom(value=>!value)}>{diagramZoom?'恢复图幅':'放大原理图'}</button></div>
            <div className={'sim-diagram-scroll '+(diagramZoom?'expanded':'')}><SimulationDiagram id={model.id} result={result} values={values}/></div>
            <div className="sim-metrics">
              {result.metrics.map(metric => <div key={metric.label} className={'sim-metric '+(metric.tone==='warn'?'warn':metric.tone==='good'?'good':'')}>
                <span>{metric.label}</span><strong>{metric.value}</strong><p>{metric.detail}</p>
              </div>)}
            </div>
          </section>
          <section className="card sim-waveforms stack-sm">
            <div className="flex-between flex-wrap">
              <h2>计算曲线</h2>
              <button type="button" className="btn btn-sm" onClick={download}><Download size={14}/>导出数据 CSV</button>
            </div>
            <p className="text-muted">拖动下方游标或点击曲线图，查看对应采样点的计算值。</p>
            <div className="flex-row flex-wrap">
             <button type="button" className="btn btn-sm" onClick={()=>pin({id:model.id,values:{...values}})}>固定当前波形</button>
             {original&&<button type="button" className="btn btn-sm" onClick={()=>pin(undefined)}>取消对比</button>}
            </div>
            {original&&baseline&&<div className="callout callout-accent">
              <b>虚线为基线，实线为当前结果。导出仅含当前数据。</b>
              <p>{model.parameters.filter(p=>baseline.values[p.key]!==values[p.key]).map(p=>p.label+' '+baseline.values[p.key]+' → '+values[p.key]+p.unit).join('、')||'调整参数或切换同一模型的故障预设，比较前后波形。'}</p>
              {original.metrics.map((m,i)=><div key={i}>{m.label}　{m.value} → {result.metrics.find(v=>v.label===m.label)?.value??'当前工况无此项'}</div>)}
            </div>}
            <label className="sim-cursor-label"><span>曲线游标 {Math.round(cursor*100)}%</span>
              <input type="range" aria-label="曲线游标" min={0} max={100} step={0.5} value={cursor*100} onChange={e => setCursor(Number(e.target.value)/100)}/>
            </label>
            {charts.map(plot => <PlotCard key={plot.title} plot={plot} cursor={cursor} onCursor={setCursor}/>)}
          </section>
          <section className="card stack-sm sim-explanation">
            <div className="flex-between flex-wrap"><h2>为什么参数变了，电路也会变？</h2>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => onAskTutor('请按目前交互仿真设置，逐步推导电路行为、解释每个器件的作用及故障如何影响节点。\n'+simulationText(model,values,result))}>
                <MessageCircleQuestion size={15}/>问 AI · 当前参数
              </button>
            </div>
            <div className="sim-formulas">{model.formula.map(line => <div key={line}>{line}</div>)}</div>
            <ul>{result.explanations.map(explanation => <li key={explanation}>{explanation}</li>)}</ul>
            <div className="callout callout-accent"><strong>台架复核</strong><p>{model.benchCheck}</p></div>
            {!!model.references?.length && <div className="sim-references"><strong>参考资料</strong>
              {model.references.map(reference => <a href={reference.url} key={reference.url} target="_blank" rel="noreferrer">{reference.title} ↗</a>)}
            </div>}
          </section>
        </div>
      </div>
    </article>
  );
}
