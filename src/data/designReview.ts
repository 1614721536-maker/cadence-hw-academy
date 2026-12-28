import { evidenceStatus, sameBoard } from './boardEvidence';
import { productBoardState } from './productBoard';
import type { ProductSpec } from './productSpec';
import { scopeStatus } from './scopeRecord';
import { assessDesign, assessTradeoff, fmt, put, writeup } from './studio';

export interface ReviewGateQuestion {
  id: string;
  dimension: string;
  prompt: string;
  options: [string, string, string];
  expected: 0 | 1 | 2;
  why: string;
}

export const REVIEW_CHECKLIST: ReviewGateQuestion[] = [
  {
    id: 'rv-bom',
    dimension: 'BOM 成本与二供可替代性',
    prompt: 'Rev B 从直采改为「分压 + 1× RRIO 缓冲」后，面向批量生产最稳妥的 BOM 选型策略是？',
    options: [
      '选通用 SOT23-5 脚位兼容的工业级 RRIO 运放（预留 2 家二供料号），R1/R2 选 E96 1% 低温漂薄膜，C1 保留 C0G/NP0',
      '为了省几毛钱把 C1 改回 Y5V 10 nF，运放选单源冷门封装以降低贴片种类',
      '直接去掉 U_BUF 去耦电容 C_BUF 和 R_ISO，把板面空位留给丝印',
    ],
    expected: 0,
    why: '通用 SOT23-5 脚位兼容 RRIO 运放（如 OPA376 / MCP6001 / TP2271 级）兼顾成本、二供与交付安全；C0G/NP0 10 nF 成本极低却能消除全温直流偏压漂移。',
  },
  {
    id: 'rv-wcca',
    dimension: 'WCCA 最坏容差与 12 位建立',
    prompt: '为什么高级工程师在设计评审中拒绝只看「25 °C 标称分压 3.000 V」和「t90 ≤ 460 µs」就签字放行？',
    options: [
      '因为 1% 电阻极端同向叠加、85 °C 漏电与运放失调会同步吃掉精度，且 t90 仍残留 10% 误差（远超 12 位 0.5 LSB 的 0.012%）',
      '因为示波器无法测量直流电压，只能看交流纹波',
      '因为分压电阻阻值越大，RC 时间常数越小',
    ],
    expected: 0,
    why: 'WCCA 必须按最坏角点同向叠加电阻公差、高温最大漏电与运放失调；动态采集须区分外部一阶建立与 12 位半 LSB 所需时间（约 9·τ）。',
  },
  {
    id: 'rv-derating',
    dimension: '−40~+85 °C 降额与可靠性',
    prompt: '在 −40~+85 °C 工业温宽下，对本采集通道器件降额表述最准确的是？',
    options: [
      '所有元件只核对 25 °C 额定值即可，工业温宽不会影响漏电与耐压',
      'R1 选 0805 保证脉冲耐压与爬电，C1 选 50 V C0G 降额充分，D_AIN 选 VRWM=18 V 留出 15 V 满量程余量并复核 85 °C 反向漏电',
      '把 TVS 选为 VRWM=12 V 以获得更低钳位电压，15 V 正常工作时漏电可以忽略',
    ],
    expected: 1,
    why: 'VRWM 必须高于最高连续工作电压 15 V 否则正常工况即漏电发热；同时应核对 85 °C 高温漏电乘以源阻引入的直流偏置误差与电阻脉冲耐压。',
  },
  {
    id: 'rv-emc',
    dimension: 'EMC / ESD 与四层回流风险',
    prompt: '评审四层工业控制板（L1 信号 / L2 完整 GND / L3 电源 / L4 补地）的模拟前端版图时，哪一项必须打回整改？',
    options: [
      'J_AIN 入口紧贴 D_AIN TVS 并打多孔下 L2，模拟区与 Buck 开关节点和 RS485 隔离槽分区摆放',
      'SENSE 高阻节点从 Buck 电感正下方穿过，且 L2 地平面在模拟区下方被割出长槽导致回流绕行',
      '+3V3_ANA 经磁珠与 100 nF 去耦后单点馈给 U_BUF 与 STM32 VDDA',
    ],
    expected: 1,
    why: '16 kΩ 级高阻节点穿行 Buck 强磁场或跨 L2 地割槽会直接耦合开关尖峰与共模噪声，属于典型的必须打回整改的版图硬伤。',
  },
];

export type ReviewVerdict = 'draft' | 'blocked' | 'conditional' | 'approved_pvt';

export const REVIEW_VERDICT_META: Record<
  ReviewVerdict,
  { label: string; tone: 'accent' | 'red' | 'amber' | 'green'; summary: string }
> = {
  draft: {
    label: '草稿 · 待提交评审结论',
    tone: 'accent',
    summary: '请先补齐下方技术自检与评审说明，再生成正式放行建议。',
  },
  blocked: {
    label: '暂缓放行 · 存在阻塞项',
    tone: 'red',
    summary: '检测到未闭环硬阻塞项（如 Rev B 未过、网表严重错误、非零/未知 DRC、实测波形超差或评审项未通过），禁止进入试产放行。',
  },
  conditional: {
    label: '有条件试产 · 待补齐同板实测/复验闭环',
    tone: 'amber',
    summary: '设计与评审说明无活跃阻塞项，但尚缺同板 Cadence 零缺陷复验或真实示波器实测通过记录，仅可限范围打样摸底，禁止批量放行。',
  },
  approved_pvt: {
    label: '准予进入 PVT 试产评审（站内证据齐备）',
    tone: 'green',
    summary: '同板 Rev B 证明、四层整板核对、Cadence 零缺陷复验、TP_SENSE 实测与六维设计评审全部闭环（正式量产仍须人工会签原始 EDA/实验文件）。',
  },
};

export interface ReviewEvidencePillar {
  id: 'design' | 'product' | 'board' | 'scope' | 'form';
  title: string;
  status: 'pass' | 'pending' | 'block';
  detail: string;
  actionTab: 'design' | 'product' | 'board' | 'scope' | 'review';
  actionLabel: string;
}

export interface RevDeltaRow {
  item: string;
  revA: string;
  revB: string;
  impact: string;
}

export interface DesignReviewInput {
  spec: ProductSpec;
  designA: string[];
  designB: string[];
  tradeoff: string[];
  productRaw: string[];
  boardRaw: string[];
  scopeRaw: string[];
  reviewRaw: string[];
}

export function buildRevDeltaRows(spec: ProductSpec, designA: string[], designB: string[]): RevDeltaRow[] {
  const a = assessDesign(designA, 'A');
  const b = assessDesign(designB, 'B');
  return [
    {
      item: '输入量程与架构',
      revA: `0–12 V · ${a.buffer ? '1× 缓冲' : '无运放直采'}`,
      revB: `0–${spec.vin} V · ${spec.ready ? '高阻分压 + 1× RRIO 缓冲' : '待定（推荐缓冲方案 B）'}`,
      impact: '量程扩大 25% 且源阻红线收紧到 12 kΩ，数学证明纯调阻直采无解，必须升级架构。',
    },
    {
      item: '关键阻容参数',
      revA: Number.isFinite(a.rt) ? `${a.rt}k / ${a.rb}k / ${a.c}nF` : '未完成 Rev A',
      revB: `${spec.r1}k / ${spec.r2}k / ${spec.c1}nF + U_BUF + 49.9Ω/1nF`,
      impact: `分压 R_TH = ${fmt((spec.r1 * spec.r2) / (spec.r1 + spec.r2), 2)} kΩ，标称 τ = ${fmt(spec.tauUs, 1)} µs。`,
    },
    {
      item: '估算单通道 BOM 成本增量',
      revA: '基线（≈ ¥0.18，2 阻 1 容 + TVS）',
      revB: '+¥1.6 ～ ¥2.8 / 通道（SOT23-5 运放 + 去耦 + 隔离 RC）',
      impact: '显著低于方案 C 外置高精度 Σ-Δ ADC + 基准源（+¥12~¥25），适合工业多通道批产。',
    },
    {
      item: '静态电流与功耗',
      revA: Number.isFinite(a.current) ? `分压上界 ${fmt(a.current, 1)} µA` : '≤ 180 µA 预算',
      revB: `分压上界 ${Number.isFinite(b.current) ? fmt(b.current, 1) : '151.5'} µA + 运放静态 50~200 µA`,
      impact: '分压支路满足 ≤ 180 µA 指标；评审须单独把运放静态功耗计入 +3V3_ANA 整板预算。',
    },
    {
      item: 'WCCA 满量程最坏输出窗',
      revA: Number.isFinite(a.low) ? `${fmt(a.low, 3)} ～ ${fmt(a.high, 3)} V` : '目标 2.90–3.10 V',
      revB: Number.isFinite(b.low) ? `${fmt(b.low, 3)} ～ ${fmt(b.high, 3)} V` : '参考 2.948 ～ 3.053 V',
      impact: '缓冲级将高阻侧漏电从 1 µA 降至 0.1 µA，明显拓宽高温 85 °C 裕度。',
    },
    {
      item: 'EMC / 降额与版图风险',
      revA: '直连 MCU ADC，防过压仅靠上臂限流',
      revB: 'D_AIN(18V) 入口第一站 + 0805 R1 + 50V C0G + L2 完整地',
      impact: '需严控 R_ISO 49.9 Ω 紧贴 U_BUF 输出防容性振铃，+3V3_ANA 经磁珠单点隔离。',
    },
  ];
}

// Stored in studio50-review (14 slots, each <= 400 chars):
// [0] spec.key
// [1..4] checklist answers ('0'|'1'|'2'|'')
// [5] rejectSchemeA (>=12 chars)
// [6] rejectSchemeC (>=12 chars)
// [7] costDeratingNote (>=12 chars)
// [8] emcNote (>=12 chars)
// [9] openIssues (>=12 chars)
// [10] owner (>=2 chars)
// [11] releaseGate (>=12 chars)
// [12] 'submitted' | ''
// [13] timestamp ISO | ''
export function computeDesignReview(input: DesignReviewInput) {
  const { spec, designA, designB, tradeoff, productRaw, boardRaw, scopeRaw, reviewRaw } = input;
  const fresh = Boolean(reviewRaw[0]) && reviewRaw[0] !== spec.key;
  const a = fresh ? [] : reviewRaw;

  const chosen = [0, 1, 2, 3].map(i => a[1 + i] ?? '');
  const marks = REVIEW_CHECKLIST.map((q, i) => chosen[i] === String(q.expected));
  const rejectSchemeA = a[5] ?? '';
  const rejectSchemeC = a[6] ?? '';
  const costDeratingNote = a[7] ?? '';
  const emcNote = a[8] ?? '';
  const openIssues = a[9] ?? '';
  const owner = a[10] ?? '';
  const releaseGate = a[11] ?? '';
  const submitted = a[12] === 'submitted';
  const submittedAt = a[13] ?? '';

  const notesComplete =
    writeup(rejectSchemeA) &&
    writeup(rejectSchemeC) &&
    writeup(costDeratingNote) &&
    writeup(emcNote) &&
    writeup(openIssues) &&
    owner.trim().length >= 2 &&
    writeup(releaseGate);

  const formReady = chosen.every(v => v !== '') && notesComplete;
  const formPassed = submitted && formReady && marks.every(Boolean);

  const b = assessDesign(designB, 'B');
  const tf = assessTradeoff(tradeoff);
  const product = productBoardState(productRaw, spec);
  const board = evidenceStatus(boardRaw);
  const boardNameSaved = (boardRaw[0] ?? '').trim();
  const boardMatches = board.complete && Boolean(spec.board) && sameBoard(boardNameSaved, spec.board);
  const boardVerifiedSame = board.verifiedPass && boardMatches;
  const scope = scopeStatus(scopeRaw, spec);
  const scopeFailed = scope.measured && !scope.passed;

  const pillars: ReviewEvidencePillar[] = [
    {
      id: 'design',
      title: '1. Rev B 缓冲设计 + 可行性证明',
      status: spec.ready ? 'pass' : 'block',
      detail: spec.ready
        ? `已锁定 ${spec.board}（${spec.r1}k / ${spec.r2}k / ${spec.c1}nF，证明与 WCCA 双通过）`
        : !tf.passed
          ? '尚未完成 15 V 直采不可行性数学证明'
          : !b.passed || !b.buffer
            ? 'Rev B 须选用缓冲输入级并通过全部客观项检查'
            : '请输入有效的板卡代号（如 CTRL-MAIN Rev B）',
      actionTab: 'design',
      actionLabel: '前往 Rev B',
    },
    {
      id: 'product',
      title: '2. 四层工业控制板整板核对',
      status: product.passed ? 'pass' : 'pending',
      detail: product.passed
        ? 'BOM 选型、四层回流分区与测点自检 5/5 通过'
        : `当前进度 ${product.score}/5，待补齐整板回流/降额/测点说明`,
      actionTab: 'product',
      actionLabel: '前往整板实战',
    },
    {
      id: 'board',
      title: '3. 同板 Cadence 网表与 DRC 复验',
      status: boardVerifiedSame ? 'pass' : board.complete && !board.verifiedPass ? 'block' : 'pending',
      detail: boardVerifiedSame
        ? `板卡 ${boardNameSaved} 已通过零严重网表与零 DRC 复验`
        : board.complete && !board.verifiedPass
          ? `存在阻塞项：${board.blockers.join('；')}`
          : board.complete && !boardMatches
            ? `已验板卡「${boardNameSaved}」与当前评审板号「${spec.board || '未填'}」不一致，禁止跨板放行`
            : '尚未提交同版原理图、OrCAD 网表与 Allegro DRC 复核',
      actionTab: 'board',
      actionLabel: '前往工程验收',
    },
    {
      id: 'scope',
      title: '4. 同板 TP_SENSE 示波器阶跃实测',
      status: scope.passed ? 'pass' : scopeFailed ? 'block' : 'pending',
      detail: scope.summary,
      actionTab: 'scope',
      actionLabel: '前往示波器实测',
    },
    {
      id: 'form',
      title: '5. 六维设计评审（成本/降额/EMC/否决理由/放行门禁）',
      status: formPassed ? 'pass' : submitted && !formPassed ? 'block' : 'pending',
      detail: formPassed
        ? `4/4 评审核查通过，责任人：${owner.trim()}`
        : submitted
          ? `评审自检 ${marks.filter(Boolean).length}/4，请修正未通过项或补全说明`
          : '待完成 4 项评审核查与 6 项评审写明项并提交',
      actionTab: 'review',
      actionLabel: '完成下方表单',
    },
  ];

  const hardBlockers: string[] = [];
  if (!spec.ready) hardBlockers.push('Rev B 缓冲方案、直采不可行性证明或有效板号未就绪');
  if (board.complete && !board.verifiedPass) hardBlockers.push(...board.blockers);
  if (scopeFailed) hardBlockers.push(`TP_SENSE 实测波形超差（${scope.summary}），必须整改复测`);
  if (submitted && !formPassed) hardBlockers.push('设计评审自检题未全部通过或评审写明项不完整');

  const pendingItems: string[] = [];
  if (!product.passed) pendingItems.push('四层工业控制板整板核对（5/5）未完成');
  if (!board.complete) pendingItems.push('同板 Cadence 原理图、网表与 Allegro DRC 尚未提交');
  else if (!boardMatches) pendingItems.push(`工程验收板卡「${boardNameSaved}」与当前板号「${spec.board || '未填'}」不一致`);
  if (!scope.passed && !scopeFailed) pendingItems.push(`尚缺同板真实示波器实测通过记录（当前：${scope.summary}）`);
  if (!submitted) pendingItems.push('尚未提交本轮高级工程师设计评审结论');

  let verdict: ReviewVerdict;
  if (hardBlockers.length > 0) {
    verdict = 'blocked';
  } else if (!submitted) {
    verdict = 'draft';
  } else if (pendingItems.length > 0) {
    verdict = 'conditional';
  } else {
    verdict = 'approved_pvt';
  }

  const update = (slot: number, value: string): string[] => {
    const base = fresh ? Array(14).fill('') : Array.from({ length: 14 }, (_, k) => a[k] ?? '');
    base[0] = spec.key;
    const next = put(base, slot, value, 14);
    if (slot !== 12 && slot !== 13) {
      next[12] = '';
      next[13] = '';
    }
    return next;
  };

  const submit = (): string[] => {
    const base = fresh ? Array(14).fill('') : Array.from({ length: 14 }, (_, k) => a[k] ?? '');
    base[0] = spec.key;
    base[12] = 'submitted';
    base[13] = new Date().toISOString();
    return base.map(v => v.slice(0, 400));
  };

  return {
    fresh,
    chosen,
    marks,
    score: marks.filter(Boolean).length,
    rejectSchemeA,
    rejectSchemeC,
    costDeratingNote,
    emcNote,
    openIssues,
    owner,
    releaseGate,
    submitted,
    submittedAt,
    formReady,
    formPassed,
    pillars,
    hardBlockers,
    pendingItems,
    verdict,
    verdictMeta: REVIEW_VERDICT_META[verdict],
    deltaRows: buildRevDeltaRows(spec, designA, designB),
    update,
    submit,
  };
}

export function designReviewReport(input: DesignReviewInput): string {
  const rv = computeDesignReview(input);
  const { spec } = input;
  return [
    `高级硬件工程师综合设计评审纪要（Rev A → Rev B）`,
    `板卡标识：${spec.board || '参考设计'}　|　方案键：${spec.key}`,
    `评审结论：${rv.verdictMeta.label}` + (rv.submittedAt ? `（提交于 ${rv.submittedAt}）` : ''),
    `诚实边界声明：本评审记录基于站内计算、自查与学员上传/声明材料生成，不替代物理实验室原始实测签核与公司 ECN/BOM 正式审批。`,
    '',
    '【一、同板 Rev A → Rev B 改版核心差异】',
    ...rv.deltaRows.map(r => `- ${r.item}｜Rev A：${r.revA} → Rev B：${r.revB}｜影响：${r.impact}`),
    '',
    '【二、五大同板证据门禁状态】',
    ...rv.pillars.map(p => `- [${p.status === 'pass' ? '通过' : p.status === 'block' ? '阻塞' : '待补'}] ${p.title}：${p.detail}`),
    ...(rv.hardBlockers.length ? ['', '【硬阻塞项（禁止放行）】', ...rv.hardBlockers.map(x => `- ${x}`)] : []),
    ...(rv.pendingItems.length ? ['', '【待补齐闭环项】', ...rv.pendingItems.map(x => `- ${x}`)] : []),
    '',
    '【三、否决备选方案与多维工程权衡】',
    `1. 为何否决方案 A（纯调阻直采）：${rv.rejectSchemeA || '未填'}`,
    `2. 为何暂不选方案 C（外置 PGA/Σ-Δ ADC）：${rv.rejectSchemeC || '未填'}`,
    `3. BOM 成本、二供与 −40~+85 °C 降额/温漂：${rv.costDeratingNote || '未填'}`,
    `4. EMC / ESD 与四层回流风险控制：${rv.emcNote || '未填'}`,
    '',
    '【四、遗留问题、责任人与放行条件】',
    `遗留问题：${rv.openIssues || '未填'}`,
    `责任人：${rv.owner || '未填'}`,
    `明确放行条件：${rv.releaseGate || '未填'}`,
  ].join('\n');
}
