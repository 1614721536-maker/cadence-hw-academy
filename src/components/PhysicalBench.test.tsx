// @vitest-environment jsdom
import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { benchId, physicalCases, physicalKey } from '../data/physicalCases';
import { changePhysical, readPhysical } from '../data/physicalRecord';
import { PhysicalBench } from './PhysicalBench';

const host = document.createElement('div');
let root: Root;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  window.history.replaceState(null, '');
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.history.replaceState(null, '');
});

const vin = 'TP_VIN', sense = 'TP_SENSE';
const seed = {
  board: 'SN-A017 Rev C', condition: '空载 25 ℃', point: 'TP_VIN 对 TP_AGND', method: 'DMM01',
  spec: 'S03 §2', low: '3', high: '3.6', margin: '0.02', unit: 'V',
  date: '2024-02-01', source: 'a.csv', min: '2.9', max: '3.2', action: '调整夹具，复查接触电阻',
  again: '2024-02-02', second: 'b.csv', min2: '3.2', max2: '3.3', finding: '电压稳定', reviewer: 'L2',
};
const review = '我已对照原始证据并确认复测符合判据';

function mount(initial: string, records: Record<string, string[]> = {}) {
  const open = vi.fn();
  function Harness() {
    const [rows, setRows] = useState(records);
    return <PhysicalBench initial={initial} records={rows} open={open} save={(key, row) => {
      records = { ...records, [key]: row };
      setRows(records);
    }}/>;
  }
  act(() => root.render(<Harness/>));
  return {
    open, records: () => records,
    get: (id = initial) => readPhysical(records[physicalKey(id)]),
  };
}

function control(label: string, within: Element = host) {
  const wrap = Array.from(within.querySelectorAll('label')).find(l => l.firstChild?.textContent?.trim().startsWith(label));
  if (!wrap?.control) throw new Error('缺少表单项 ' + label);
  return wrap.control as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
}
function fill(label: string, value: string, within: Element = host) {
  const input = control(label, within);
  act(() => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event(input instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
  });
}
function button(text: string, within: Element = host) {
  const match = Array.from(within.querySelectorAll('button')).find(b => b.textContent === text);
  if (!match) throw new Error('缺少按钮 ' + text);
  return match;
}
const click = (text: string, within = host as Element) => act(() => button(text, within).click());
const status = () => host.querySelector('div[role=status]')!.textContent;
const progress = () => host.querySelector('progress')!;

it('复测落入不确定区时阻止复核，复测通过且人工确认后才计数，修改记录撤销确认', () => {
  const { get } = mount(vin, { [physicalKey(vin)]: changePhysical(readPhysical(), { ...seed, max2: '' }) });
  expect(progress().max).toBe(physicalCases.length);
  expect(status()).toContain('初测未通过');
  expect(button(review).disabled).toBe(true);
  fill('复测最大值', '3.59');
  expect(status()).toContain('边界待定');
  expect(button(review).disabled).toBe(true);
  fill('复测最大值', '3.3');
  expect(status()).toContain('初测未通过 · 待复核');
  expect(progress().value).toBe(0);
  click(review);
  expect(get().review).toMatch(/Z$/);
  expect(progress().value).toBe(1);
  expect(status()).toContain('人工已复核');
  fill('复测分析与遗留风险', '待核对热机数据');
  expect(get().review).toBe('');
  expect(progress().value).toBe(0);
  expect(button(review).disabled).toBe(false);
});

it('故障题的报告与两项证据缺一不可，切换定量模式后不能沿用定性复核', () => {
  const { get } = mount('F001', { [physicalKey('F001')]: changePhysical(readPhysical(), seed) });
  expect(host.textContent).toContain('不复现题中故障');
  fill('记录方式', 'report');
  expect(host.querySelector('input[type=file]')).toBeNull();
  fill('初测报告结论', 'fail');
  fill('复测报告结论', 'pass');
  fill('实物报告编号与页码', 'R-01 p2–3');
  fill('证据一', '输入通道正常');
  expect(button(review).disabled).toBe(true);
  fill('证据二', '输出跌落');
  click(review);
  expect(progress().value).toBe(1);
  fill('记录方式', 'numeric');
  expect(get().review).toBe('');
  expect(control('初测最小值').value).toBe(seed.min);
  expect(progress().value).toBe(0);
});

it('分类、状态和搜索取交集，筛选时保留正在编辑的记录，下一项跳过已复核项目', () => {
  const { get, records } = mount(vin, {
    [physicalKey(sense)]: changePhysical(readPhysical(), { ...seed, review: '2024-02-03T12:00:00.000Z' }),
    F001: ['模拟作答'],
  });
  fill('筛选分类', '采集板测点');
  click('下一项待办');
  expect(control('切换检查项').value).toBe('TP_AMP');
  fill('筛选状态', 'reviewed');
  fill('查找项目', ' tp_sense ');
  expect(control('切换检查项').value).toBe('');
  expect(host.textContent).toContain('找到 1 项');
  fill('板号与版本', 'AMP-05');
  expect(get('TP_AMP').board).toBe('AMP-05');
  expect(get(sense).board).toBe(seed.board);
  fill('切换检查项', sense);
  expect(control('板号与版本').value).toBe(seed.board);
  fill('查找项目', 'F001');
  expect(button('导出所选范围 CSV').disabled).toBe(true);
  expect(button('下一项待办').disabled).toBe(true);
  click('清除筛选');
  fill('切换检查项', 'F001');
  expect(control('板号与版本').value).toBe('');
  fill('板号与版本', 'FAULT-03');
  expect(get('F001').board).toBe('FAULT-03');
  expect(records().F001).toEqual(['模拟作答']);
  expect(window.history.state.hardwareTraining.bench).toBe('F001');
});

it('指定电路工况优先于上次浏览记录，查看对应电路时传入该工况', () => {
  window.history.replaceState({ hardwareTraining: { bench: 'F001' } }, '');
  const id = benchId('buck-basic', 1);
  const { open, records } = mount(id);
  expect(control('切换检查项').value).toBe(id);
  click('查看对应电路或项目');
  expect(open).toHaveBeenCalledWith(expect.objectContaining({ id, circuit: 'buck-basic' }));
  expect(records()).toEqual({});
});

async function preview(phase: number, name: string, unit: string) {
  const csv = host.querySelectorAll('.meter-csv')[phase];
  const input = csv.querySelector('input[type=file]')!;
  const file = { name, size: 28, text: async () => 'CH1 (' + unit + ')\n3.12\n3.14159\n3.42' };
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  await act(async () => { input.dispatchEvent(new Event('change', { bubbles: true })); });
  fill('数据列', '0', csv);
  fill('确认原始单位', unit, csv);
  fill('提取方式', 'range', csv);
  return csv;
}

it('CSV 只写入指定轮次的摘要，单位不一致时拒写，切换检查项丢弃旧预览', async () => {
  const { get, records } = mount(vin);
  const apply = '确认填入当前记录';
  const first = await preview(0, 'initial.csv', 'V');
  expect(records()).toEqual({});
  click(apply, first);
  expect(get()).toMatchObject({ unit: 'V', min: '3.12', max: '3.42', second: '', min2: '', max2: '' });
  expect(get().source).toContain('initial.csv');
  const mismatch = await preview(1, 'wrong.csv', 'mV');
  expect(mismatch.querySelector('[role=alert]')?.textContent).toContain('单位与判据单位不一致');
  expect(mismatch.querySelector('button')).toBeNull();
  expect(get().second).toBe('');
  const second = await preview(1, 'repeat.csv', 'V');
  click(apply, second);
  expect(get().source).toContain('initial.csv');
  expect(get().second).toContain('repeat.csv');
  expect(get()).toMatchObject({ min2: '3.12', max2: '3.42' });
  expect(JSON.stringify(records())).not.toMatch(/3\.14159|wrong\.csv/);
  await preview(0, 'pending.csv', 'V');
  fill('切换检查项', sense);
  expect(host.textContent).not.toContain('pending.csv');
  expect(host.textContent).not.toContain(apply);
  expect(get(sense)).toEqual(readPhysical());
});

it('当前记录、筛选范围和全量空白清单分别导出，空白清单不泄露已填内容', async () => {
  mount(vin, {
    [physicalKey(vin)]: changePhysical(readPhysical(), seed),
    [physicalKey('F001')]: changePhysical(readPhysical(), { board: 'FAULT-98' }),
  });
  const blobs: Blob[] = [];
  const revoke = vi.fn();
  vi.stubGlobal('URL', { createObjectURL: (blob: Blob) => 'blob:test-' + blobs.push(blob), revokeObjectURL: revoke });
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  vi.useFakeTimers();
  fill('查找项目', 'F001');
  click('导出当前记录');
  click('导出所选范围 CSV');
  click('下载全量空白清单');
  vi.runAllTimers();
  vi.useRealTimers();
  expect(revoke).toHaveBeenCalledTimes(3);
  const [current, filtered, blank] = await Promise.all(blobs.map(blob => new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob);
  })));
  expect(current.split('\r\n')).toHaveLength(2);
  expect(current).toContain(seed.board);
  expect(current).not.toContain('FAULT-98');
  expect(filtered).toContain('FAULT-98');
  expect(filtered).not.toContain(seed.board);
  expect(blank.split('\r\n')).toHaveLength(physicalCases.length + 1);
  expect(blank).not.toContain(seed.board);
  expect(blank).not.toContain('FAULT-98');
});
