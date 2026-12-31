import { useRef, useState } from 'react';
import { SCOPE_MAX_BYTES } from '../data/scopeCsv';
import { extractMeasurement, parseMeasurementCsv, type Extraction, type MeasurementPreview, type MeasurementSample } from '../data/measurementCsv';

export function MeasurementCsv({ onApply, requiredUnit }: { requiredUnit?:string; onApply: (sample: MeasurementSample) => void }) {
  const request = useRef(0);
  const [file, setFile] = useState<{ name: string; data: MeasurementPreview }>();
  const [column, setColumn] = useState('');
  const [unit, setUnit] = useState('');
  const [mode, setMode] = useState<Extraction | ''>('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function read(next?: File) {
    const id = ++request.current;
    setFile(undefined);
    setColumn('');
    setUnit('');
    setMode('');
    setMessage('');
    setError('');
    if (!next) return;
    if (next.size > SCOPE_MAX_BYTES) {
      setError('CSV 文件不能超过 5 MB。');
      return;
    }
    setMessage('正在读取…');
    try {
      const text = await next.text();
      if (request.current !== id) return;
      setFile({ name: next.name, data: parseMeasurementCsv(text) });
    } catch (e) {
      if (request.current === id) setError(e instanceof Error ? e.message : '读取文件失败。');
    } finally {
      if (request.current === id) setMessage('');
    }
  }

  const selected = column === '' ? undefined : file?.data.columns[Number(column)];
  let sample: MeasurementSample | undefined, problem = error || selected?.error;
  if (file && selected && !problem && mode && unit.trim()) {
    try {
      sample = extractMeasurement(file.data, file.name, Number(column), unit, mode);
      if (requiredUnit?.trim() && sample.unit !== requiredUnit.trim()) {
        problem = '文件单位与判据单位不一致，未写入。请先在原始数据中统一单位。';
        sample = undefined;
      }
    } catch (e) {
      problem = e instanceof Error ? e.message : '读数提取失败。';
    }
  }

  return <details className="meter-csv">
    <summary>从仪表或示波器 CSV 提取读数</summary>
    <p>文件仅在本机解析。首行写列名，可另加一行单位，支持逗号、分号或制表符分列。使用小数点，最多 5 MB、10 万行。</p>
    <label>选择实测 CSV
      <input type="file" accept=".csv,.tsv,text/csv,text/tab-separated-values" onChange={e => {
        const next = e.target.files?.[0];
        e.target.value = '';
        void read(next);
      }}/>
    </label>
    {file && <>
      <p>{file.name} · {file.data.count} 个读数</p>
      <label>数据列
        <select value={column} onChange={e => {
          setColumn(e.target.value);
          setUnit('');
          setMode('');
        }}>
          <option value="">请选择读数所在列</option>
          {file.data.columns.map((col, i) => <option key={i} value={i}>{i + 1} · {col.name} {col.unit && ' [' + col.unit + ']'}</option>)}
        </select>
      </label>
      {selected && !selected.error && <>
        <p>原始最小值 {selected.min}，最大值 {selected.max}。{selected.unit && '文件标注 ' + selected.unit + '。'}</p>
        <label>确认原始单位
          <input type="text" value={unit} maxLength={16} placeholder={selected.unit || '例如 V 或 mA，不做换算'} onChange={e => setUnit(e.target.value)}/>
        </label>
        <label>提取方式
          <select value={mode} onChange={e => setMode(e.target.value as Extraction | '')}>
            <option value="">请选择与限值一致的指标</option>
            <option value="range">原始极值区间 · 最小至最大</option>
            <option value="pp">单一峰峰值 · 最大减最小</option>
          </select>
        </label>
      </>}
      {sample && <>
        <p role="status">预览 · {mode === 'pp' ? '峰峰值 ' + sample.min : '范围 ' + sample.min + ' 至 ' + sample.max} {sample.unit}</p>
        <p>使用所选列的全部读数。请核对通道、时段、探头倍率和单位。仅填入来源、单位及读数，原文件请另存。</p>
        <button type="button" onClick={() => {
          onApply(sample);
          setFile(undefined);
          setMessage('已提交读数，请核对表单和限值。');
        }}>确认填入当前记录</button>
      </>}
    </>}
    {problem && <p role="alert">{problem}</p>}
    {message && <p role="status">{message}</p>}
  </details>;
}
