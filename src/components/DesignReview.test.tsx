// @vitest-environment jsdom
import { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import { createDefaultProgress, exportProgressJson, parseProgressBackup } from '../utils/storage';
import { productSpec } from '../data/productSpec';
import { analyzeScope, makeScopeCsv, parseScopeCsv } from '../data/scopeCsv';
import { saveScopeRecord } from '../data/scopeRecord';
import { PRODUCT_CHECKS, productBoardState } from '../data/productBoard';
import { REVIEW_CHECKLIST, computeDesignReview, type DesignReviewInput } from '../data/designReview';
import { studioKey } from '../data/studio';
import { DesignReview } from './DesignReview';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const NOTE = '按最坏容差与高温 85°C 漏电边界复核，实测 TP_SENSE 与 TP_ADC 均在 2.90–3.10 V 窗口内。';
const RETEST = '更换 C0G 10 nF 并用 10× 短地弹簧重测 0→15 V 阶跃，确认 t10–t90 回归 351 µs ±20%。';
const PASS_A = [
  'direct', '60', '20', '10', 'VIN', 'SENSE', 'SENSE', 'GND', 'GND', 'SENSE',
  '2.940', '3.060', '151.52', '383.73', NOTE, RETEST, 'reviewed',
];
const PASS_B = [
  'buffer', '80', '20', '10', 'VIN', 'SENSE', 'SENSE', 'GND', 'GND', 'SENSE',
  '2.948', '3.053', '151.52', '409.31', NOTE, RETEST, 'reviewed',
];
const PASS_PROOF = ['84.18', '13.13', 'infeasible', 'buffer', NOTE, 'checked'];
const CAPTURE = { probe: '10× 短地弹簧', channel: 'CH1 DC 20 MHz', scale: '1 V/div · 200 µs/div', rate: '50 MSa/s' };

function makeBoard(boardName: string, ts = '2026-12-28T10:00:00.000Z') {
  return [
    boardName,
    'P1 核对 VIN/SENSE/PA0 路径与 L2 完整地回流完成。',
    '抽查 R1/R2/C1/U_BUF 端点连接与网表一致。',
    '核实 Allegro DRC 报告总数为 0，未布线为 0。',
    '整改完成后重新导出同版三件套与 DRC 复验。',
    '已完成 TP_VIN、TP_SENSE、TP_AMP 与 TP_ADC 复核。',
    'PDF · 24576 字节',
    '28 个器件 · 34 个网络 · 严重 0 · 警告 0 · 未检查规则 0',
    '120 行 · DRC 报告总数 0',
    ts,
  ];
}

function makeBaseInput(boardName = 'CTRL-MAIN Rev B', boardTs = '2026-12-28T10:00:00.000Z'): DesignReviewInput {
  const spec = productSpec('CTRL-MAIN Rev B', PASS_B, PASS_PROOF);
  let productRaw: string[] = [];
  PRODUCT_CHECKS.forEach((q, idx) => {
    productRaw = productBoardState(productRaw, spec).update(1 + idx, String(q.expected));
  });
  productRaw = productBoardState(productRaw, spec).update(6, 'L2 完整连续地平面，模拟区远离 Buck 电感与 RS485 隔离槽。');
  productRaw = productBoardState(productRaw, spec).update(7, 'R1 选 0805 1% 25ppm，C1 选 50V C0G，U_BUF 按手册核对。');
  productRaw = productBoardState(productRaw, spec).update(8, '冷态核阻后限流上电复测 TP_3V3A、TP_SENSE 与 TP_ADC。');
  productRaw = productBoardState(productRaw, spec).update(9, 'checked');

  const csv = makeScopeCsv(spec, 'normal').split('\r\n').slice(1).join('\n');
  const scopeRaw = saveScopeRecord([], spec, analyzeScope(parseScopeCsv(csv), spec), 'declared', NOTE, RETEST, CAPTURE);

  let reviewRaw: string[] = [];
  const step = () => computeDesignReview({
    spec, designA: PASS_A, designB: PASS_B, tradeoff: PASS_PROOF,
    productRaw, boardRaw: makeBoard(boardName, boardTs), scopeRaw, reviewRaw,
  });
  REVIEW_CHECKLIST.forEach((q, idx) => {
    reviewRaw = step().update(1 + idx, String(q.expected));
  });
  reviewRaw = step().update(5, '15 V 与 180 µA 下总阻下限 84.18 kΩ，源阻下限 13.13 kΩ 超 12 kΩ 上限，纯调阻无解。');
  reviewRaw = step().update(6, '外置高阻 Σ-Δ ADC 与独立基准增加单通道 BOM 成本且通信驱动复杂，不适合当前控板定位。');
  reviewRaw = step().update(7, '按手册分别核算 OPA376 静态电流与 MCP6001 失调温漂，C1 保持 50 V C0G 消除偏压衰减。');
  reviewRaw = step().update(8, 'SMBJ18CA 放入口第一站多孔下 L2 完整地，远离 Buck SW 与 RS485 隔离槽，+3V3_ANA 磁珠隔离。');
  reviewRaw = step().update(9, '尚需首板回厂后完成高低温箱 −40~+85°C 温漂与 IEC 61000-4-2 静电摸底复测。');
  reviewRaw = step().update(10, '硬件主责 · 模拟前端 Owner');
  reviewRaw = step().update(11, '必须满足 OrCAD 网表 0 严重、Allegro DRC=0、TP_SENSE 实测 6 项合格且无未闭环阻塞项。');

  return {
    spec,
    designA: PASS_A,
    designB: PASS_B,
    tradeoff: PASS_PROOF,
    productRaw,
    boardRaw: makeBoard(boardName, boardTs),
    scopeRaw,
    reviewRaw,
  };
}

function setField(el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, value: string) {
  const proto =
    el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : el instanceof HTMLSelectElement
        ? HTMLSelectElement.prototype
        : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, value);
  el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
}

describe('DesignReview interactive blocker closure, revision match & stale evidence gates', () => {
  it.each([
    ['67.4', '16.8', '10', '2.941', '3.045', '179.95', '344.02', '分压上界'],
    ['80', '20.37', '10', '2.991', '3.098', '150.96', '415.34', '估算输出'],
    ['80', '20', '11.23', '2.948', '3.053', '151.52', '459.65', '最慢 t90'],
  ])('rechecks cold limits after a room-temperature pass for %s / %s / %s', (r1,r2,c,lo,hi,imax,t90,issue) => {
    const designB = [...PASS_B];
    designB.splice(1,3,r1,r2,c);
    designB.splice(10,4,lo,hi,imax,t90);
    const spec = productSpec('CTRL-MAIN Rev B', designB, PASS_PROOF);
    expect(spec.ready).toBe(true);
    const gate = computeDesignReview({...makeBaseInput(), spec, designB});
    const room = gate.thermal.corners[1];
    expect(room.current).toBeLessThan(180);
    expect(room.margin).toBeGreaterThan(0);
    expect(room.tDesign).toBeLessThan(460);
    expect(gate.hardBlockers.join('')).toContain('−40 °C ' + issue);
    expect(gate.closureEvidence).toBe(false);
    if (r1 === '67.4') expect(gate.thermal.worst.current).toBeCloseTo(180.24,2);
  });

  it('rejects copies of the same evidence with spacing or punctuation changes', () => {
    const input = makeBaseInput();
    input.reviewRaw[14] = 'clear';
    expect(computeDesignReview(input).formReady).toBe(true);
    input.reviewRaw[6] = input.reviewRaw[5].replace('15 V','１５Ｖ') + '！';
    expect(computeDesignReview(input).formReady).toBe(false);
    input.productRaw[8] = input.productRaw[6] + ' 。';
    const result = productBoardState(input.productRaw, input.spec);
    expect(result.duplicateNotes).toBe(true);
    expect(result.passed).toBe(false);
  });

  it('invalidates an earlier approval for a changed or incomplete Rev A baseline', () => {
    const base = makeBaseInput();
    const draft = computeDesignReview(base).update(14,'clear');
    const reviewRaw = computeDesignReview({...base,reviewRaw:draft}).submit();
    expect(computeDesignReview({...base,reviewRaw}).verdict).toBe('approved_pvt');
    const swapped = [...PASS_A];
    swapped[3]='9.1';
    swapped[13]='349.19';
    const changed = computeDesignReview({...base,reviewRaw,designA:swapped});
    expect(changed.baseline).toBeTruthy();
    expect(changed.stale).toBe(true);
    const partial = computeDesignReview({...base,reviewRaw,designA:['direct','60']});
    expect(partial.deltaRows.every(d=>!d.revA.includes('undefined'))).toBe(true);
    expect(partial.verdict).not.toBe('approved_pvt');
    expect(partial.submittedAt).toBe('');
  });

  it('flags explicit no-go notes and does not allow a self-verified, unsourced or recycled closure', () => {
    const base = makeBaseInput();
    const step = (reviewRaw: string[], patch: Partial<DesignReviewInput> = {}) =>
      computeDesignReview({...base, reviewRaw, ...patch});
    let a = step(base.reviewRaw).update(9,'发现电源短路与持续过温问题尚未解决，禁止试产。');
    a=step(a).update(14,'clear');
    expect(step(a).conflict).toBe(true);
    expect(step(a).formReady).toBe(false);
    for (const [i,value] of [[14,'open'],[15,'major'],[16,'2027-02-21'],[10,'李工'],[14,'closed'],
      [17,'已更换故障器件，按同一测试条件完成温升复测。'],[18,' 李 工 ']] as const) a=step(a).update(i,value);
    expect(step(a).sameReviewer).toBe(true);
    expect(step(a).closureReady).toBe(false);
    a=step(a).update(18,'王工');
    expect(step(a).closureReady).toBe(true);
    expect(step(a,{boardRaw:[]}).closureReady).toBe(false);
    expect(step(a,{scopeRaw:[]}).closureReady).toBe(false);
    const verified=step(a).update(19,'verified');
    expect(step(verified).confirmed).toBe(true);
    for(const changed of [step(verified).update(14,'open'),step(verified).update(9,'更换了新的问题描述，必须重新提供复核证据。')]){
      expect(step(changed).proof).toBe('');
      expect(step(changed).reviewer).toBe('');
      expect(step(changed).riskBlocked).toBe(true);
    }
  });

  it('enforces explicit risk declaration, blocks open issues, prevents erasing blockers, and requires closure proof + confirmation', () => {
    const base = makeBaseInput('CTRL-MAIN Rev B');
    const div = document.createElement('div');
    const root = createRoot(div);
    let latestRaw = base.reviewRaw;

    function Harness({ input }: { input: DesignReviewInput }) {
      const [raw, setRaw] = useState(input.reviewRaw);
      return (
        <DesignReview
          input={{ ...input, reviewRaw: raw }}
          save={next => {
            latestRaw = next;
            setRaw(next);
          }}
          goTab={() => {}}
          preview={() => {}}
        />
      );
    }

    const clickBtn = (label: string) =>
      act(() => {
        const btn = [...div.querySelectorAll('button')].find(b => b.textContent?.includes(label));
        if (!btn) throw new Error('Button not found: ' + label);
        btn.click();
      });

    const submitBtn = () =>
      [...div.querySelectorAll('button')].find(
        b => b.textContent?.includes('提交高级工程师设计评审') || b.textContent?.includes('重新提交评审结论')
      ) as HTMLButtonElement;

    try {
      act(() => root.render(<Harness input={base} />));

      // Initially risk status is undeclared -> submit MUST be disabled
      expect(submitBtn().disabled).toBe(true);

      // Declare explicit open blocker for power short & over-temperature
      const openIssuesArea = [...div.querySelectorAll('textarea')].find(t => t.value.includes('高低温箱'))!;
      act(() => setField(openIssuesArea, '发现明确阻塞项，电源短路与持续过温问题尚未解决，禁止试产。'));
      clickBtn('存在未关闭阻塞项');

      // Still disabled until severity + due date are filled
      expect(submitBtn().disabled).toBe(true);
      const sevSelect = div.querySelector<HTMLSelectElement>('select[aria-label="阻塞等级"]')!;
      const dueInput = div.querySelector<HTMLInputElement>('input[aria-label="整改期限"]')!;
      act(() => {
        setField(sevSelect, 'critical');
        setField(dueInput, '2026-12-31');
      });

      // Now can submit, and verdict MUST remain blocked (never approved_pvt!)
      expect(submitBtn().disabled).toBe(false);
      act(() => submitBtn().click());
      expect(div.textContent).toContain('暂缓放行 · 存在阻塞项');
      expect(div.textContent).not.toContain('准予进入 PVT 试产评审');

      // Once tracked as open blocker, "无阻塞项" button MUST be disabled and cannot erase blocker
      const clearBtn = [...div.querySelectorAll('button')].find(b => b.textContent?.includes('无阻塞项')) as HTMLButtonElement;
      expect(clearBtn.disabled).toBe(true);

      // Transition to closed: still disabled without proof + reviewer + confirmation checkbox
      clickBtn('阻塞项已整改并复验关闭');
      expect(submitBtn().disabled).toBe(true);
      const confirmBox = div.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
      expect(confirmBox.disabled).toBe(true);

      const proofArea = [...div.querySelectorAll('textarea')].find(t => t.placeholder.includes('重跑网表'))!;
      const reviewerInput = [...div.querySelectorAll<HTMLInputElement>('input[type="text"]')].find(i => i.placeholder.includes('主任工程师'))!;
      act(() => {
        setField(proofArea, 'Rev B.1 已定位电源滤波电容连锡并重跑网表 0 严重、DRC=0，满载连续运行 2 小时温升 < 18°C。');
        setField(reviewerInput, '李主任');
      });
      expect(confirmBox.disabled).toBe(false);
      act(() => confirmBox.click());
      expect(submitBtn().disabled).toBe(false);

      // Submit closed & verified -> unlocks approved_pvt
      act(() => submitBtn().click());
      expect(div.textContent).toContain('准予进入 PVT 试产评审');

      // Backup round-trip of full 40-slot studio50-review array
      expect(latestRaw.length).toBe(40);
      expect(latestRaw.every(v => v.length <= 400)).toBe(true);
      const backup = parseProgressBackup(
        exportProgressJson({ ...createDefaultProgress(), labResponses: { [studioKey('review')]: latestRaw } })
      );
      expect(backup.ok).toBe(true);

      // Updating upstream board evidence timestamp revokes approved_pvt and triggers stale alert
      const updatedInput: DesignReviewInput = {
        ...base,
        boardRaw: makeBoard('CTRL-MAIN Rev B', '2026-12-28T11:30:00.000Z'),
        reviewRaw: latestRaw,
      };
      act(() => root.render(<DesignReview input={updatedInput} save={() => {}} goTab={() => {}} preview={() => {}} />));
      expect(div.textContent).toContain('评审依据已变更');
      expect(div.textContent).not.toContain('准予进入 PVT 试产评审');

      // Cross-revision Rev A board evidence CANNOT pass Rev B review
      const revAInput: DesignReviewInput = {
        ...base,
        boardRaw: makeBoard('CTRL-MAIN Rev A'),
        reviewRaw: latestRaw,
      };
      const revARv = computeDesignReview(revAInput);
      expect(revARv.verdict).not.toBe('approved_pvt');
      expect(revARv.pillars.find(p => p.id === 'board')?.status).toBe('pending');
    } finally {
      act(() => root.unmount());
    }
  });
});
