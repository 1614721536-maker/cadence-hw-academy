import { SCOPE_MAX_BYTES } from './scopeCsv';

export type MeasurementSample = { source: string; unit: string; min: string; max: string };
export type Extraction = 'range' | 'pp';
type Column = { name: string; unit: string; min: number; max: number; error?: string };
export type MeasurementPreview = { columns: Column[]; count: number };

const decimal = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;
const knownUnit = /^(?:[fpnuµμmkMGT]?(?:V|A|W|F|H|s|Hz|Ω|Ohm|J|C)|V\/V|°C|℃|%|dB[mV]?|LSB|rpm|VDC|VAC)$/;
const normalized = (s: string) => s.replace(/[μµ]/g, 'u').replace(/Ohm$/, 'Ω').replace('℃', '°C');

function splitRow(line: string, number: number, delimiter?: string) {
  const cells: string[] = [];
  let start = 0, quoted = false;
  for (let i = 0; i <= line.length; i++) {
    if (line[i] === '"') quoted = !quoted;
    if (quoted) continue;
    if (!delimiter && /[,;\t]/.test(line[i])) delimiter = line[i];
    if (i !== line.length && line[i] !== delimiter) continue;
    const raw = line.slice(start, i).trim();
    if (raw.includes('"') && !/^"(?:[^"]|"")*"$/.test(raw)) throw new Error('第 ' + number + ' 行的引号格式错误。');
    cells.push(raw.startsWith('"') ? raw.slice(1, -1).replace(/""/g, '"').trim() : raw);
    if (cells.length > 128) throw new Error('最多支持 128 列，请只保留需要分析的通道。');
    start = i + 1;
  }
  if (quoted) throw new Error('第 ' + number + ' 行引号不完整，不支持跨行字段。');
  return { cells, delimiter: delimiter ?? ',' };
}

// Reduce each channel once. Keep no waveform or instrument metadata after parsing.
export function parseMeasurementCsv(text: string): MeasurementPreview {
  if (text.length > SCOPE_MAX_BYTES || new TextEncoder().encode(text).length > SCOPE_MAX_BYTES) {
    throw new Error('CSV 文件不能超过 5 MB。');
  }
  if (/CADENCE-HW-ACADEMY-SYNTHETIC/i.test(text)) throw new Error('站内合成样例不能作为实板证据。');
  if (/[\0\uFFFD]/.test(text)) throw new Error('请使用 UTF-8 编码的 CSV 文本。');
  const columns: Column[] = [];
  let delimiter: string | undefined, count = 0, mayHaveUnits = true, number = 0;
  let end = text.length;
  while (end && (text[end - 1] === '\n' || text[end - 1] === '\r')) end--;
  for (const match of text.slice(0, end).matchAll(/[^\r\n]*(?:\r\n?|\n|$)/g)) {
    if (!match[0]) break;
    number++;
    const line = match[0].replace(/[\r\n]+$/, '');
    if (!columns.length && (!line.trim() || /^\s*#/.test(line))) continue;
    if (!line.trim()) throw new Error('第 ' + number + ' 行缺失读数，请核对原文件。');
    if (line.length > 8192) throw new Error('第 ' + number + ' 行过长，请检查文件分隔符。');
    const row = splitRow(line, number, delimiter);
    const cells = row.cells;
    if (!columns.length) {
      delimiter = row.delimiter;
      if (cells.some(c => !c || decimal.test(c) || c.length > 120)) {
        throw new Error('首行需为列名，请去掉仪器设置区，并保留每列的名称。');
      }
      for (const name of cells) {
        const tag = name.match(/(?:^|[\s[(])([^\s()[\]]+)[)\]]?$/)?.[1] ?? '';
        columns.push({ name, unit: knownUnit.test(tag) ? tag : '', min: Infinity, max: -Infinity });
      }
      continue;
    }
    if (cells.length !== columns.length) throw new Error('第 ' + number + ' 行列数与表头不一致。');
    if (mayHaveUnits && cells.some(Boolean) && cells.every(c => !c || knownUnit.test(c))) {
      cells.forEach((unit, i) => {
        if (!unit) return;
        if (columns[i].unit && normalized(unit) !== normalized(columns[i].unit)) {
          throw new Error('第 ' + (i + 1) + ' 列的表头和单位行不一致。');
        }
        columns[i].unit = unit;
      });
      mayHaveUnits = false;
      continue;
    }
    if (++count > 100000) throw new Error('最多支持 10 万行，请截取单次测量窗口。');
    cells.forEach((cell, i) => {
      const col = columns[i];
      if (col.error) return;
      const n = Number(cell);
      if (!decimal.test(cell) || !Number.isFinite(n) || (n === 0 && /[1-9]/.test(cell.split(/e/i)[0]))) {
        col.error = '第 ' + number + ' 行有空值、过载或无效数字，请核对原文件。';
        return;
      }
      col.min = Math.min(col.min, n);
      col.max = Math.max(col.max, n);
    });
  }
  if (!count) throw new Error('缺少数据，请提供首行为列名的 CSV 文件。');
  return { columns, count };
}

// Align decimal scales before subtraction so 3.31 − 3.30 at a 0.01 V limit
// does not become a false over-limit reading due to binary cancellation.
export function decimalDifference(a: number, b: number) {
  const parts = (n: number) => {
    const [s, exp] = String(n).split('e');
    return { value: BigInt(s.replace('.', '')), exp: Number(exp || 0) - (s.split('.')[1]?.length ?? 0) };
  };
  const hi = parts(a), lo = parts(b), exp = Math.min(hi.exp, lo.exp);
  const scale = (n: ReturnType<typeof parts>) => n.value * 10n ** BigInt(n.exp - exp);
  return Number(String(scale(hi) - scale(lo)) + 'e' + exp);
}

export function extractMeasurement(preview: MeasurementPreview, filename: string, index: number,
  unit: string, mode: Extraction): MeasurementSample {
  const col = preview.columns[index];
  if (!col) throw new Error('请选择数值列。');
  if (col.error) throw new Error(col.error);
  unit = unit.trim();
  if (!unit || unit.length > 16 || /[\r\n\t]/.test(unit)) throw new Error('请填写原始单位，最多 16 个字符。');
  if (col.unit && normalized(unit) !== normalized(col.unit)) throw new Error('单位与文件中的 ' + col.unit + ' 不符。这里不做单位换算。');
  if (mode === 'pp' && preview.count < 2) throw new Error('计算峰峰值至少需要两个读数。');
  const pp = mode === 'pp' ? decimalDifference(col.max, col.min) : undefined;
  if (pp !== undefined && !Number.isFinite(pp)) throw new Error('峰峰值超出可表示范围。');
  const name = filename.replace(/^.*[/\\]/, '').replace(/[\r\n\t]/g, ' ');
  const file = name.length > 110 ? name.slice(0, 90) + '…' + name.slice(-19) : name;
  const source = ['CSV ' + file, '第 ' + (index + 1) + ' 列 ' + col.name.slice(0, 60),
    preview.count + ' 点', mode === 'pp' ? '峰峰值' : '原始极值', unit].join(' · ');
  return { source, unit, min: String(pp ?? col.min), max: String(pp ?? col.max) };
}
