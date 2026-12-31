import { describe, expect, it } from 'vitest';
import { createDefaultProgress, exportProgressJson, parseProgressBackup } from '../utils/storage';
import { benchCases } from './benchReview';
import { CIRCUIT_BLOCKS } from './circuitBlocks';
import { FAULT100_CASES } from './fault100';
import { benchId, physicalCases, physicalGroups, physicalKey } from './physicalCases';
import { changePhysical, checkPhysical, fields, physicalCsv, readPhysical, type PhysicalRecord } from './physicalRecord';

describe('实板验收清单', () => {
  it('各类数量与课程覆盖一致，全部检查项使用独立的进度键', () => {
    const counts = {
      采集板测点: 5, 单元电路: 60, 百题故障: 100, 项目故障: 9, 系统联调: 12, 整板交付: 4,
      工程实训: 10, 选修实训: 15, 数据手册: 4, 软硬件联调: 10, 选型复核: 10, 高级专题: 6,
      器件实验: 8, 事故复盘: 5, 对照诊断: 6, 波形分析: 4, 独立设计: 3, 设计变题: 18, 换参复验: 8,
    };
    expect([...physicalGroups].sort()).toEqual(Object.keys(counts).sort());
    for (const [group, n] of Object.entries(counts)) {
      expect(physicalCases.filter(c => c.group === group), group).toHaveLength(n);
    }
    const ids = physicalCases.map(c => c.id);
    expect(ids).toHaveLength(Object.values(counts).reduce((a, b) => a + b));
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(ids.map(physicalKey)).size).toBe(ids.length);
    expect(physicalCases.filter(c => !c.id.trim() || !c.title.trim() || !c.focus.trim())).toEqual([]);
    expect(physicalKey('F001')).toBe('physical-v1-F001');
  });

  it('每个电路工况可单独定位，危险工况和百题故障需引用实物报告', () => {
    const byId = new Map(physicalCases.map(c => [c.id, c]));
    for (const { id } of CIRCUIT_BLOCKS) {
      for (const i of benchCases[id].keys()) {
        const item = byId.get(benchId(id, i));
        expect(item?.circuit).toBe(id);
        if (['flyback-isolated', 'acdc-rectifier-front', 'esd-tvs-protect', 'liion-charger-path',
          'emc-common-mode', 'halfbridge-bootstrap'].includes(id)) expect(item?.reportOnly).toBe(true);
      }
    }
    for (const { id, probes } of FAULT100_CASES) {
      const item = byId.get(id);
      expect(item?.reportOnly).toBe(true);
      const safe = probes.filter(p => p.discriminating && !p.hazardous);
      expect(new Set(item?.evidence).size, id).toBeGreaterThanOrEqual(2);
      expect(item?.evidence).toEqual(safe.map(p => p.point + '（参考 ' + p.ref + '）'));
    }
  });
});

const point = physicalCases.find(c => c.id === 'TP_VIN')!;
const fault = physicalCases.find(c => c.id === 'F001')!;
const review = '2024-03-04T12:00:00.000Z';
const measured: PhysicalRecord = {
  ...readPhysical(), board: 'A03 Rev B', point: 'TP_VIN 对 TP_AGND', condition: '25 ℃，空载',
  method: 'DMM-07 DCV', spec: 'S-07 Rev C §2', mode: 'numeric', unit: 'V', low: '3', high: '3.6', margin: '0.02',
  date: '2024-02-29', source: 'A03-1.csv', min: '3.24', max: '3.31', action: '检查接插件接触电阻',
  again: '2024-03-01', second: 'A03-2.csv', min2: '3.25', max2: '3.32', finding: '复测稳定，待高温验证',
  reviewer: 'HW-02',
};

const report: PhysicalRecord = {
  ...measured, mode: 'report', unit: '', low: '', high: '', margin: '', min: '', max: '', min2: '', max2: '',
  report: 'R-07 Rev B 页 3–4', source: '页 3', second: '页 4', decision: 'fail', decision2: 'pass',
  firstProof: '图 1 输入正常', secondProof: '图 2 输出异常',
};

describe('定量判据', () => {
  it('不从课程或模拟记录填充读数，初测合格后仍须独立复测', () => {
    for (const c of physicalCases) expect(checkPhysical(c, readPhysical()).status).toBe('empty');
    expect(checkPhysical(point, { ...measured, min2: '', max2: '' }).status).toBe('partial');
    expect(checkPhysical(point, { ...measured, source: 'cadence-hw-academy-synthetic.csv', review }).status).toBe('partial');
  });

  it.each([
    { min: '2.99', max: '3.31', initial: '初测未通过', status: 'issue' },
    { min: '3.24', max: '3.61', initial: '初测未通过', status: 'issue' },
    { min: '3.01', max: '3.31', initial: '初测触及不确定区', status: 'uncertain' },
    { min: '3.24', max: '3.59', initial: '初测触及不确定区', status: 'uncertain' },
  ])('初测 $min 至 $max，复测合格后保留 $initial', ({ min, max, initial, status }) => {
    const r = { ...measured, min, max };
    expect(checkPhysical(point, { ...r, min2: '', max2: '' })).toMatchObject({ initial, status });
    expect(checkPhysical(point, r)).toMatchObject({ initial, status: 'ready' });
    expect(checkPhysical(point, { ...r, review })).toMatchObject({ initial, status: 'reviewed' });
  });

  it('复测超限或不确定时，即使带有旧复核时间也不能计为已复核', () => {
    expect(checkPhysical(point, { ...measured, min2: '2.99', review }).status).toBe('issue');
    expect(checkPhysical(point, { ...measured, max2: '3.59', review }).status).toBe('uncertain');
  });

  it('接受单侧限值、科学计数法、同日复测以及恰好等于限值的单点读数', () => {
    const r = { ...measured, high: '', min2: '+3e0', max2: '3', margin: '', again: measured.date };
    expect(checkPhysical(point, r).status).toBe('ready');
    expect(checkPhysical(point, { ...r, min2: '2.999' }).status).toBe('issue');
  });

  it('不确定度区间端点恰好等于十进制上限时允许提交复核', () => {
    const r = { ...measured, low: '', high: '0.3', margin: '0.2', min: '0.1', max: '0.1', min2: '0.1', max2: '0.1' };
    expect(checkPhysical(point, r).status).toBe('ready');
    expect(checkPhysical(point, { ...r, margin: '0.20001' }).status).toBe('uncertain');
  });

  it('拒绝非法数字、倒置范围及缺少判据的记录', () => {
    for (const patch of [
      { mode: 'unknown' }, { unit: ' ' }, { low: '', high: '' }, { low: '4' }, { high: '3.6V' },
      { margin: '-0.1' }, { margin: 'NaN' }, { min: '' }, { max: '0x4' }, { min2: '1e-500' },
      { max2: '1e500' }, { min: '3.4' }, { max2: '3.24' },
    ]) expect(checkPhysical(point, { ...measured, ...patch, review }).status, JSON.stringify(patch)).toBe('partial');
  });
});

describe('实物报告与复核', () => {
  it('定性模式独立读取两次结论，未判定的报告不能用隐藏的数字代替', () => {
    const r = { ...measured, mode: 'report', report: report.report };
    expect(checkPhysical(point, r).status).toBe('partial');
    expect(checkPhysical(fault, report)).toMatchObject({ initial: '初测未通过', status: 'ready' });
    expect(checkPhysical(fault, { ...report, decision2: 'fail' }).status).toBe('issue');
    expect(checkPhysical(fault, { ...report, decision2: 'border' }).status).toBe('uncertain');
    expect(checkPhysical(fault, { ...report, decision: 'pass', decision2: '' }).status).toBe('partial');
  });

  it('定性模式和限报告项目均须报告定位，故障题还需两条独立证据', () => {
    expect(checkPhysical(point, { ...report, report: '' }).status).toBe('partial');
    const numeric = { ...measured, firstProof: report.firstProof, secondProof: report.secondProof };
    expect(checkPhysical(fault, numeric).status).toBe('partial');
    expect(checkPhysical(fault, { ...numeric, report: report.report }).status).toBe('ready');
    for (const patch of [{ firstProof: '' }, { secondProof: '' }, { secondProof: report.firstProof + ' ' }]) {
      expect(checkPhysical(fault, { ...report, ...patch, review }).status).toBe('partial');
    }
  });

  it('校验工况、仪器、原始证据、整改分析、日期及人员，不允许两次引用同一记录', () => {
    for (const k of ['board', 'condition', 'point', 'method', 'spec', 'date', 'again', 'source', 'second',
      'action', 'finding', 'reviewer']) {
      expect(checkPhysical(point, { ...measured, [k]: ' ', review }).status, k).toBe('partial');
    }
    for (const patch of [{ date: '2023-02-29' }, { date: '2024-03-02' }, { again: '2999-01-01' },
      { second: ' ' + measured.source }]) {
      expect(checkPhysical(point, { ...measured, ...patch, review }).status).toBe('partial');
    }
  });

  it('复核时间必须在复测后且不晚于当前时间，修改任何字段都要重新确认', () => {
    for (const stamp of ['', '2024-02-24T12:00:00.000Z', '2999-01-01T12:00:00.000Z', 'checked']) {
      expect(checkPhysical(point, { ...measured, review: stamp }).status).toBe('ready');
    }
    const signed = readPhysical(changePhysical(measured, { review }));
    expect(checkPhysical(point, signed).status).toBe('reviewed');
    for (const k of fields.filter(k => k !== 'review')) {
      const edited = readPhysical(changePhysical(signed, { [k]: signed[k] + 'x' }));
      expect(edited.review, k).toBe('');
    }
    expect(signed.review).toBe(review);
  });
});

describe('进度备份与 CSV 导出', () => {
  it('JSON 往返保留定量与定性记录的空位、重复值、复核时间和其他课程的原始进度', () => {
    const key = physicalKey(point.id), reportKey = physicalKey(fault.id);
    const labResponses = {
      [key]: changePhysical(measured, { min: measured.max, finding: '复'.repeat(450) }),
      [reportKey]: changePhysical(report, { review }),
      [fault.id]: ['模拟故障进度'],
    };
    const json = exportProgressJson({ ...createDefaultProgress(), labResponses });
    const backup = parseProgressBackup(json);
    if (!backup.ok) throw new Error(backup.error);
    const restored = backup.data.labResponses!;
    expect(restored).toEqual(labResponses);
    expect(readPhysical(restored[key])).toEqual({ ...measured, min: measured.max, finding: '复'.repeat(400) });
    expect(checkPhysical(fault, readPhysical(restored[reportKey])).status).toBe('reviewed');
    expect(parseProgressBackup(exportProgressJson(createDefaultProgress())).ok).toBe(true);
    for (const row of [Array(41).fill(''), ['x'.repeat(401)], [1]]) {
      expect(parseProgressBackup(JSON.stringify({ ...createDefaultProgress(), labResponses: { [key]: row } })).ok).toBe(false);
    }
  });

  it('导出仅含所选记录及白名单字段，保留初测判定，转义引号、控制字符和表格公式', () => {
    const row = changePhysical(measured, {
      board: '\t=1+1', reviewer: '＠user', action: '+SUM(1,2)', finding: '-A1', point: 'A,"B"\r\nC',
      min: '-2.5e-3', max: '+3.2', review,
    });
    const csv = physicalCsv([point], {
      [physicalKey(point.id)]: [...row, '额外列'],
      [physicalKey(fault.id)]: changePhysical(report, { board: '其他板号' }),
      [point.id]: ['模拟数据'],
    });
    expect(csv.startsWith('\uFEFF"编号"')).toBe(true);
    expect(csv.split(/\r\n|\r|\n/)).toHaveLength(2);
    expect(csv).toContain('"人工已复核","初测未通过"');
    expect(csv).toContain('"A,""B"" C"');
    for (const s of [' =1+1', '＠user', '+SUM(1,2)', '-A1']) expect(csv).toContain('"\'' + s + '"');
    expect(csv).toContain('"-2.5e-3","+3.2"');
    expect(csv).not.toMatch(/其他板号|额外列|模拟数据/);
  });
});
