// @vitest-environment jsdom
import { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { Fault100 } from './Fault100';
import {
  FAULT100_BY_ID,
  FAULT100_MAX_ROWS,
  FAULT100_MAX_ROW_LEN,
  shuffledIndices,
} from '../data/fault100';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: ReturnType<typeof createRoot> | null = null;

afterEach(() => {
  history.replaceState(null,'');
  if (root) {
    act(() => {
      root?.unmount();
    });
    root = null;
  }
  if (container) {
    container.remove();
    container = null;
  }
});

function mountFault100(initialRecord: string[] = []) {
  const savedSnapshots: string[][] = [];
  let latestRecord = initialRecord;

  function Harness() {
    const [record, setRecord] = useState<string[]>(initialRecord);
    return (
      <Fault100
        record={record}
        save={(rows) => {
          latestRecord = rows;
          savedSnapshots.push(rows);
          setRecord(rows);
        }}
      />
    );
  }

  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root?.render(<Harness />);
  });

  return {
    el: container,
    getLatestRecord: () => latestRecord,
    getSnapshots: () => savedSnapshots,
  };
}

function clickButtonContaining(el: HTMLElement, text: string) {
  const btn = Array.from(el.querySelectorAll('button')).find((b) =>
    (b.textContent ?? '').includes(text),
  );
  if (!btn) {
    throw new Error(`未找到包含文本 "${text}" 的按钮`);
  }
  act(() => {
    btn.click();
  });
  return btn;
}

describe('Fault100 交互证伪工作台与错题重练流程', () => {
  it('returns to the case selected on this browser entry', () => {
    history.replaceState({hardwareTraining:{case:'F042'}},'');
    const {el}=mountFault100();
    expect(el.querySelector('.f100-case-title')?.textContent).toBe(FAULT100_BY_ID.F042.title);
  });

  it('在未开始筛选下选择第一条假设后不跳到其他题', () => {
    const {el}=mountFault100();
    const current=FAULT100_BY_ID.F001;
    clickButtonContaining(el,'未开始');
    clickButtonContaining(el,current.hypotheses[0].text);
    expect(el.querySelector('.f100-case-title')?.textContent).toBe(current.title);
  });
  it('初始严格隐藏答案、物理公式与测点读数，且展示教学模拟声明和 9 大域配额', () => {
    const { el } = mountFault100([]);
    const c = FAULT100_BY_ID.F001;
    const text = el.textContent ?? '';

    expect(text).toContain('教学模拟');
    expect(text).toContain('非真实板卡实测');
    expect(text).toContain('电源0/20');
    expect(text).toContain('MOS驱动0/10');
    expect(text).toContain('通信0/15');
    expect(text).toContain('综合0/5');

    // 未取证前答案、复盘面板、公式、复测解析、整改选项与测点读数全部隐藏
    expect(el.querySelector('.f100-analysis-grid')).toBeNull();
    expect(text).not.toContain('故障分支归属');
    expect(text).not.toContain('物理模型公式与代入推导');
    expect(text).not.toContain(c.formula);
    expect(text).not.toContain(c.falsificationNote);
    expect(text).not.toContain(c.retest.rationale);
    expect(text).not.toContain(c.fixes[c.correctFix]);
    expect(text).not.toContain(c.probes[0].reading);
    expect(text).not.toContain(c.probes[1].reading);
    expect(text).not.toContain('执行此模拟测点');
  });

  it('严格执行门禁：锁定>=2竞争假设 -> 拦截高危测点 -> 取足>=2关键测点 -> 错题记录 -> 换序重练并验收通过', () => {
    const { el, getLatestRecord } = mountFault100([]);
    const c = FAULT100_BY_ID.F001;

    // 1. 仅选 1 条假设时，锁定按钮仍禁用
    clickButtonContaining(el, c.hypotheses[0].text);
    const lockBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      (b.textContent ?? '').includes('锁定竞争假设'),
    ) as HTMLButtonElement;
    expect(lockBtn.disabled).toBe(true);

    // 选第 2 条假设并锁定
    clickButtonContaining(el, c.hypotheses[1].text);
    expect(lockBtn.disabled).toBe(false);
    act(() => {
      lockBtn.click();
    });
    expect(el.textContent).toContain('执行此模拟测点');

    // 2. 点击 F001 的高危操作测点（带电电阻档），触发红色安全拦截且不计入安全取证
    const hazardProbe = c.probes.find((p) => Boolean(p.hazardous))!;
    const probeCards = Array.from(el.querySelectorAll('.f100-probe-card'));
    const hazardCard = probeCards.find((card) =>
      (card.textContent ?? '').includes(hazardProbe.point),
    )!;
    const hazardBtn = hazardCard.querySelector('button')!;
    act(() => {
      hazardBtn.click();
    });
    expect(el.textContent).toContain('安全门禁拦截');
    expect(el.textContent).toContain('关键区分证据 0/2');

    // 仅测 1 个低区分测点时，根因判断仍锁定
    const lowProbe = c.probes.find((p) => !p.discriminating && !p.hazardous)!;
    const lowCard = probeCards.find((card) =>
      (card.textContent ?? '').includes(lowProbe.point),
    )!;
    act(() => {
      lowCard.querySelector('button')!.click();
    });
    expect(el.textContent).toContain('关键区分证据 0/2');
    expect(el.textContent).toContain('禁止盲猜');

    // 测 2 个高区分安全测点后解锁步骤 3-5
    const discProbes = c.probes.filter((p) => p.discriminating && !p.hazardous);
    for (const dp of discProbes) {
      const card = Array.from(el.querySelectorAll('.f100-probe-card')).find((node) =>
        (node.textContent ?? '').includes(dp.point),
      )!;
      act(() => {
        card.querySelector('button')!.click();
      });
      expect(el.textContent).toContain(dp.reading);
    }
    expect(el.textContent).toContain('关键区分证据 2/2');

    // 3. 故意选错根因提交 -> 记入错题待复练，且不直接泄露完整公式（除非手动点查看解析）
    const wrongCauseIdx = (c.correctCause + 1) % 4;
    clickButtonContaining(el, c.causes[wrongCauseIdx]);
    clickButtonContaining(el, c.fixes[c.correctFix]);
    clickButtonContaining(el, c.retest.options[c.retest.correctIndex]);
    clickButtonContaining(el, '提交诊断并复测验收');

    expect(el.textContent).toContain('验收未通过 · 已记入错题待复练');
    expect(el.textContent).toContain('根因判断与测点证据不吻合');
    expect(el.textContent).not.toContain(c.formula);
    expect(el.textContent).toContain('专攻错题 (1)');

    const wrongRows = getLatestRecord();
    expect(wrongRows).toHaveLength(1);
    expect(wrongRows[0]).toContain('F001|1|w|');
    expect(wrongRows[0].length).toBeLessThanOrEqual(FAULT100_MAX_ROW_LEN);

    // 4. 点击“换序重练本题” -> 洗牌变化（variation=1）、清空答题并保留在错题队列
    const orderBefore = shuffledIndices(c.id, 'cause', 4, 0);
    const orderAfter = shuffledIndices(c.id, 'cause', 4, 1);
    expect(orderBefore).not.toEqual(orderAfter);

    clickButtonContaining(el, '换序重练本题');
    expect(el.textContent).toContain('换序第 2 轮');
    expect(el.textContent).toContain('错题换序重练已就绪');
    expect(el.textContent).toContain('专攻错题 (1)');

    // 5. 重练并全部做对 -> 记录通过、移出错题队列并解锁完整物理解析
    clickButtonContaining(el, c.hypotheses[0].text);
    clickButtonContaining(el, c.hypotheses[2].text);
    clickButtonContaining(el, '锁定竞争假设');

    for (const dp of discProbes) {
      const card = Array.from(el.querySelectorAll('.f100-probe-card')).find((node) =>
        (node.textContent ?? '').includes(dp.point),
      )!;
      act(() => {
        card.querySelector('button')!.click();
      });
    }

    clickButtonContaining(el, c.causes[c.correctCause]);
    clickButtonContaining(el, c.fixes[c.correctFix]);
    clickButtonContaining(el, c.retest.options[c.retest.correctIndex]);
    clickButtonContaining(el, '提交诊断并复测验收');

    expect(el.textContent).toContain('验收通过 · 已记录通过');
    expect(el.textContent).toContain(c.formula);
    expect(el.textContent).toContain(c.falsificationNote);
    expect(el.textContent).toContain('已通过 1/100');
    expect(el.textContent).toContain('专攻错题 (0)');

    const passedRows = getLatestRecord();
    expect(passedRows.length).toBeLessThanOrEqual(FAULT100_MAX_ROWS);
    expect(passedRows).toHaveLength(1);
    expect(passedRows[0]).toContain('F001|1|p|');
    expect(passedRows[0].length).toBeLessThanOrEqual(FAULT100_MAX_ROW_LEN);

    // 6. 卸载后用相同 record 重新挂载，完整恢复通过记录
    act(() => {
      root?.unmount();
    });
    root = null;
    container?.remove();
    container = null;

    const remounted = mountFault100(passedRows);
    expect(remounted.el.textContent).toContain('已通过 1/100');
    expect(remounted.el.textContent).toContain('验收通过 · 已记录通过');
    expect(remounted.el.textContent).toContain(c.formula);
  });

  it('领域筛选与关键词搜索仅匹配公开信息且准确过滤题目数量', () => {
    const { el } = mountFault100([]);

    // 切换到“综合”应恰好匹配 5 题
    clickButtonContaining(el, '综合0/5');
    expect(el.textContent).toContain('匹配 5 题');
    expect(el.textContent).toContain('F096');
    expect(el.textContent).toContain('F100');

    // 切回“全部”并按编号搜 F047
    clickButtonContaining(el, '全部0/100');
    const input = el.querySelector('.f100-search-input') as HTMLInputElement;
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(input, 'F047');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(el.textContent).toContain('匹配 1 题');
    expect(el.textContent).toContain('USB-C');
  });
});
