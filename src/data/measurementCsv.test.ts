import { describe, expect, it } from 'vitest';
import { extractMeasurement, parseMeasurementCsv } from './measurementCsv';

describe('measurements from local CSV', () => {
  it('handles quoted headers, BOM, comments, unit rows and signed instrument notation', () => {
    const preview = parseMeasurementCsv('\uFEFF# scope\r\nTime,"COUT, node ""C""",Status\r\nus,mV,\r\n0,-2.8e-1,ok\r\n1,+.2,ok\r\n');
    expect(preview.count).toBe(2);
    expect(extractMeasurement(preview, 'run.csv', 1, 'mV', 'range')).toEqual({
      min: '-0.28', max: '0.2', unit: 'mV', source: 'CSV run.csv · 第 2 列 COUT, node "C" · 2 点 · 原始极值 · mV',
    });
    expect(() => extractMeasurement(preview, 'run.csv', 1, 'V', 'range')).toThrow('单位与文件');
    expect(() => extractMeasurement(preview, 'run.csv', 2, 'V', 'range')).toThrow('第 4 行');
  });

  it('does not round peak-to-peak values across a decimal limit or lose the filename suffix', () => {
    const preview = parseMeasurementCsv('Time;CH1 [V]\n0;3.30\n1;3.31\n2;3.30');
    const pp = extractMeasurement(preview, 'C:\\private\\' + 'x'.repeat(500) + 'cal-1.csv', 1, 'V', 'pp');
    expect(pp.min).toBe('0.01');
    expect(pp.max).toBe('0.01');
    expect(pp.source).toContain('cal-1.csv');
    expect(pp.source).not.toContain('private');
    expect(pp.source.length).toBeLessThanOrEqual(260);
    const negative = parseMeasurementCsv('Time\tCurrent (µA)\n0\t-2e-8\n1\t-1e-8\n');
    expect(extractMeasurement(negative, 'iff.tsv', 1, 'uA', 'pp').min).toBe('1e-8');
  });

  it('accepts one meter reading as a range only, never computes a waveform from it', () => {
    const preview = parseMeasurementCsv('Reading\n-2.12');
    expect(extractMeasurement(preview, 'a.csv', 0, 'V', 'range')).toMatchObject({ min: '-2.12', max: '-2.12' });
    expect(() => extractMeasurement(preview, 'a.csv', 0, 'V', 'pp')).toThrow('至少需要');
    expect(() => extractMeasurement(preview, 'a.csv', 0, ' ', 'range')).toThrow('单位');
    expect(() => extractMeasurement(preview, 'a.csv', 1, 'V', 'range')).toThrow('请选择');
  });

  it.each(['', 'OL', 'NaN', 'Infinity', '1e999', '5e-999', '#N/A', '12 V', '0x1', '"1,2"'])('never silently drops a bad channel reading %s', cell => {
    const preview = parseMeasurementCsv('T,Value\n0,' + cell + '\n1,1.2');
    expect(() => extractMeasurement(preview, 'a.csv', 1, 'A', 'range')).toThrow('第 2 行');
  });

  it.each([
    ['# CADENCE-HW-ACADEMY-SYNTHETIC normal\nTime,CH1\n0,1.2', '合成样例'],
    ['time,value\n0,1\n2', '列数'],
    ['Reading\n1.2\n\n3.4', '缺失读数'],
    ['time\tvalue\n0\t1\n\t\n2\t2', '缺失读数'],
    ['time,value\n0,"1', '引号不完整'],
    ['time,value\n0,1"x"2', '引号格式'],
    ['time,value\n0,\0', 'UTF-8'],
    ['0,1\n1,2', '列名'],
    ['Time,CH1 [V]\ns,mV\n0,1', '不一致'],
    ['time,value', '缺少'],
    ['x'.repeat(5 * 1024 * 1024 + 1), '5 MB'],
  ])('rejects malformed or unsuitable input %#', (text, message) => {
    expect(() => parseMeasurementCsv(text)).toThrow(message);
  });
});
