import { describe, expect, it } from 'vitest';
import { analyzeScope, parseScopeCsv } from './scopeCsv';
import { productSpec } from './productSpec';

const spec = productSpec('', [], []);
const rows = (count = 901, pre = 100) => Array.from({ length: count }, (_, i) => {
  const t = (i - pre) * 4;
  return [t, 3 * -Math.expm1(-Math.max(t, 0) / 160)];
});
const csv = (points = rows()) => 'Time,CH1\nus,V\n' + points.join('\n');
const grade = (text: string) => analyzeScope(parseScopeCsv(text), spec);

describe('scope data boundaries and capture lengths', () => {
  it('keeps the same pre-trigger baseline when extra steady-state samples are recorded', () => {
    const reference = grade(csv());
    const longer = grade(csv(rows(10001)));
    expect(longer.pass).toBe(true);
    expect(longer.baselineV).toBe(0);
    expect(longer.riseUs).toBeCloseTo(reference.riseUs, 3);
    expect(longer.settleUs).toBeCloseTo(reference.settleUs, 3);
    // The sample exactly at t = 0 is the last baseline reading.
    expect(grade(csv(rows(901, 4))).pass).toBe(true);
    expect(() => grade(csv(rows(901, 3)))).toThrow(/基线数据不足/);
    expect(grade(csv(rows(10001).map(([t, v]) => [t, v + .08]))).issues).toContain('offset');
  });

  it('understands a unit row carrying numeric start/increment metadata', () => {
    const text = 'X,CH1,Start,Increment,\ns,Volt,-4.0000000000000e-04,4.0000000000000e-06,\n'
      + rows().map(([t,v]) => [t / 1e6, v, '', '', '']).join('\n');
    const table = parseScopeCsv(text);
    expect(table.firstLine).toBe(3);
    expect(table.columns.slice(0,2)).toEqual(['X','CH1']);
    expect(table.defaults).toMatchObject({ timeColumn: 0, voltageColumn: 1, timeUnit:'s', voltageUnit:'V' });
    expect(analyzeScope(table, spec).pass).toBe(true);
  });

  it('finds delimiters behind long instrument metadata and keeps channel headers', () => {
    const text = 'Archive;series\n'.repeat(75) + 'Time (us);CH1 (V)\n'
      + rows().map(([t,v]) => t + ';' + v).join('\n');
    const table = parseScopeCsv(text);
    expect(table.columns).toEqual(['Time (us)', 'CH1 (V)']);
    expect(analyzeScope(table, spec).pass).toBe(true);
  });

  it('separates numeric instrument settings from the data and handles an omitted voltage unit', () => {
    const head = 'Record Length,901,901\nSample Interval,4e-6,4e-6\nX,CH1\ns,\n';
    const table = parseScopeCsv(head + rows().map(([t,v])=>[t / 1e6, v]).join('\n'));
    expect(table.firstLine).toBe(5);
    expect(table.defaults.timeUnit).toBe('s');
    expect(analyzeScope(table, spec).pass).toBe(true);
  });

  it.each(['NaN,OVERRANGE', 'ERR,OL', ',', '#N/A,OVR'])('never drops an invalid record %s', row => {
    const text = csv().split('\n');
    for (const idx of [2, 40, text.length]) {
      const broken = [...text];
      broken.splice(idx, 0, row);
      expect(() => grade(broken.join('\n'))).toThrow(/采样数据不完整/);
    }
    expect(grade(csv() + '\n# end of file\n').pass).toBe(true);
  });

  it('cannot join the 10% of a short pulse to the 90% of a later fast edge', () => {
    const edge = rows().map(([t]) => [t, 3 * -Math.expm1(-Math.max(0,t-240) / 48)]);
    expect(grade(csv(edge)).issues).toContain('fast');
    const pulsed = edge.map(([t,v]) => [t, t > 0 && t <= 24 ? .6 : v]);
    expect(() => grade(csv(pulsed))).toThrow(/多个上升沿|回落至基线/);
  });
});
