// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MeasurementCsv } from './MeasurementCsv';

const host = document.createElement('div');
const apply = vi.fn();
let root: Root;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  root = createRoot(host);
  apply.mockReset();
  act(() => root.render(<MeasurementCsv onApply={apply}/>));
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

async function upload(name: string, text: () => Promise<string>, size = 32) {
  await act(async () => {
    const input = host.querySelector('input[type=file]')!;
    Object.defineProperty(input, 'files', { configurable: true, value: [{ name, size, text }] });
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
}
function select(index: number, value: string) {
  act(() => {
    const sel = host.querySelectorAll('select')[index];
    sel.value = value;
    sel.dispatchEvent(new Event('change', { bubbles: true }));
  });
}
function setUnit(value: string) {
  act(() => {
    const input = host.querySelector('input[type=text]')!;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

it('requires a new column, explicit unit, method and preview confirmation without uploading data', async () => {
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  await upload('rev-B.csv', async () => 'Time,OUT (mV)\n0,-3\n1,11');
  expect(host.querySelector('button')).toBeNull();
  select(0, '1');
  select(1, 'pp');
  expect(host.querySelector('button')).toBeNull();
  setUnit('V');
  expect(host.querySelector('[role=alert]')?.textContent).toContain('单位与文件');
  expect(host.querySelector('button')).toBeNull();
  setUnit('mV');
  expect(host.textContent).toContain('峰峰值 14 mV');
  expect(apply).not.toHaveBeenCalled();
  act(() => host.querySelector('button')!.click());
  expect(apply).toHaveBeenCalledOnce();
  expect(apply).toHaveBeenCalledWith({
    source: 'CSV rev-B.csv · 第 2 列 OUT (mV) · 2 点 · 峰峰值 · mV', unit: 'mV', min: '14', max: '14',
  });
  expect(host.querySelector('button')).toBeNull();
  expect(fetch).not.toHaveBeenCalled();
});

it('invalidates stale reads, prior previews and oversize files before parsing', async () => {
  let resolve!: (text: string) => void;
  await upload('stale.csv', () => new Promise<string>(done => { resolve = done; }));
  await upload('current.csv', async () => 'CH1\n1');
  await act(async () => resolve('CH1\n999'));
  expect(host.textContent).not.toContain('stale.csv');
  expect(host.textContent).toContain('current.csv');
  select(0, '0');
  setUnit('V');
  select(1, 'range');
  expect(host.textContent).toContain('范围 1 至 1 V');
  const read = vi.fn(async () => 'CH1\n2');
  await upload('too-large.csv', read, 5 * 1024 * 1024 + 1);
  expect(read).not.toHaveBeenCalled();
  expect(host.querySelector('button')).toBeNull();
  expect(host.textContent).toContain('不能超过');
  await upload('sample.csv', async () => '# CADENCE-HW-ACADEMY-SYNTHETIC normal\nCH1\n2');
  expect(host.textContent).toContain('合成样例');
  expect(apply).not.toHaveBeenCalled();
});
