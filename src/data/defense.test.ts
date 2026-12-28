import { describe, expect, it } from 'vitest';
import { DEFENSE_PROBES, defenseProbesState, defenseRound } from './defense';
import { designText, put } from './studio';
import { createDefaultProgress, exportProgressJson, parseProgressBackup } from '../utils/storage';

const note = '对照手册核查误差，并在最高温度下实测。';
const b = ['buffer', '80', '20', '10', 'VIN', 'SENSE', 'SENSE', 'GND', 'GND', 'SENSE',
  '2.948', '3.053', '151.52', '409.31', note, note, 'reviewed'];

function firstGate(design: string[], i = 0, retry = false) {
  const start = defenseRound(design, [], i);
  const r = retry ? defenseRound(design, start.retry(), i) : start;
  return defenseRound(design, r.update({ 2: String(r.q.expected), 3: note, 4: 'review', 5: 'confirmed' }), i);
}

function submit(probes: string[], round: ReturnType<typeof firstGate>, i = 0) {
  for (const k of [0, 1, 2] as const) {
    probes = defenseProbesState(probes, i, round).update(k, String(DEFENSE_PROBES[i][k].expected));
  }
  return defenseProbesState(probes, i, round).update(3, 'checked');
}

describe('严格答辩方案隔离', () => {
  it('旧记录保留选项，进入当前设计后须完成第一关并重新提交', () => {
    const old = ['0', '1', '0', 'checked'];
    const pending = defenseProbesState(old, 0, defenseRound(b, [], 0));
    expect(pending.passed).toBe(false);
    expect(pending.update(3, 'checked')).toEqual(old);
    const r = firstGate(b);
    const draft = defenseProbesState(old, 0, r);
    expect(draft.chosen).toEqual(old.slice(0, 3));
    expect(draft.passed).toBe(false);
    expect(defenseProbesState(draft.update(3, 'checked'), 0, r).passed).toBe(true);
  });

  it('新方案和新工况需要重新追问，输入首项不会带入旧项', () => {
    const probes = submit([], firstGate(b));
    const changed = put(put(b, 3, '9', 17), 13, '368.38', 17);
    for (const round of [firstGate(changed), firstGate(b, 0, true)]) {
      expect(round.actual && round.passed).toBe(true);
      const state = defenseProbesState(probes, 0, round);
      expect(state.passed).toBe(false);
      expect(defenseProbesState(state.update(0, '0'), 0, round).chosen).toEqual(['0', '', '']);
      expect(defenseProbesState(submit(probes, round), 0, round).passed).toBe(true);
    }
  });

  it('示例与正式成绩分别保存，四轮均能通过 JSON 往返', () => {
    let probes: string[] = [];
    for (let i = 0; i < 4; i++) {
      probes = submit(probes, firstGate([], i), i);
      expect(defenseProbesState(probes, i, firstGate(b, i)).passed).toBe(false);
      probes = submit(probes, firstGate(b, i), i);
    }
    const progress = createDefaultProgress();
    progress.labResponses = { 'studio50-probe': probes };
    const restored = parseProgressBackup(exportProgressJson(progress));
    if (!restored.ok) throw Error(restored.error);
    const data = restored.data.labResponses!['studio50-probe'];
    for (let i = 0; i < 4; i++) {
      for (const design of [b, []]) expect(defenseProbesState(data, i, firstGate(design, i)).passed).toBe(true);
    }
  });

  it('导出 B 版保留证明与候选架构', () => {
    const proof = ['84.18', '13.13', 'infeasible', 'ext-adc', '评估多通道输入量程和转换延迟。', 'checked'];
    expect(designText(b, 'B', proof)).toContain('84.18 / 13.13 kΩ');
    expect(designText(b, 'B', proof)).toContain(proof[4]);
    expect(designText(b, 'A', proof)).not.toContain(proof[4]);
  });
});
