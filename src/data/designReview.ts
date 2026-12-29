import { evidenceStatus, sameBoardRevision } from './boardEvidence';
import { productBoardState } from './productBoard';
import { baselineKey, type ProductSpec } from './productSpec';
import { scopeEvidenceKey, scopeStatus } from './scopeRecord';
import { industrialBudget } from './selectionLab';
import { assessDesign, assessTradeoff, fmt, noteKey, put, repeatedNote, writeup } from './studio';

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
      '按完整料号核对主备运放的脚位、共模、摆幅、功耗、失调和温漂，R1/R2 选 1% 低温漂薄膜，C1 保留 C0G/NP0',
      '为了省几毛钱把 C1 改回 Y5V 10 nF，运放选单源冷门封装以降低贴片种类',
      '直接去掉 U_BUF 去耦电容 C_BUF 和 R_ISO，把板面空位留给丝印',
    ],
    expected: 0,
    why: 'OPA376 与 MCP6001 仅作候选。前者需复核静态电流，后者需复核失调。封装相同也须核对引脚，在 3.3 V 供电、接近 3 V 输出和目标温度下验证摆幅、精度、功耗和容性驱动。可在「手册选型」逐项核算。',
  },
  {
    id: 'rv-wcca',
    dimension: 'WCCA 最坏容差与 12 位建立',
    prompt: '为什么高级工程师在设计评审中拒绝只看「25 °C 标称分压 3.000 V」和「t90 ≤ 460 µs」就签字放行？',
    options: [
      'R1 偏高而 R2 偏低时分压最低，还需核对高温漏电与失调。t90 仍残留阶跃幅度的 10%，满量程阶跃下远超 12 位半 LSB',
      '因为示波器无法测量直流电压，只能看交流纹波',
      '因为分压电阻阻值越大，RC 时间常数越小',
    ],
    expected: 0,
    why: '两臂等比例变化不改变分压比。输出最低取 R1 高、R2 低，最高反之。分压电流最大取两臂都低。分别计入高温漏电与失调的最坏方向。满量程一阶响应进入 12 位半 LSB 约需 9τ。',
  },
  {
    id: 'rv-derating',
    dimension: '−40~+85 °C 降额与可靠性',
    prompt: '在 −40~+85 °C 工业温宽下，对本采集通道器件降额表述最准确的是？',
    options: [
      '所有元件只核对 25 °C 额定值即可，工业温宽不会影响漏电与耐压',
      'R1 选型须按手册核对脉冲耐压并按布局复核爬电距离，C1 选 50 V C0G 降额充分，D_AIN 选 VRWM=18 V 留出 15 V 满量程余量并复核 85 °C 反向漏电',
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
    label: '待复核 · 暂不进入试产评审',
    tone: 'amber',
    summary: '请核对板卡版本、工程复验、实测记录和本轮评审，补足证据并重新提交。',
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
  const base = a.passed;
  const direct = base && !a.buffer;
  const designReady = spec.ready && b.passed;
  const budget = industrialBudget(spec);
  return [
    {
      item: '输入量程与架构',
      revA: base ? `0–12 V · ${a.buffer ? '1× 缓冲' : '无运放直采'}` : '未完成 Rev A',
      revB: `0–${spec.vin} V · ${spec.ready ? '高阻分压 + 1× RRIO 缓冲' : '待定（推荐缓冲方案 B）'}`,
      impact: '量程扩大 25%，直采源阻上限收紧到 12 kΩ。纯调阻无法兼顾功耗与精度，需核对缓冲器。',
    },
    {
      item: '关键阻容参数',
      revA: base ? `${a.rt}k / ${a.rb}k / ${a.c}nF` : '未完成 Rev A',
      revB: designReady ? `${spec.r1}k / ${spec.r2}k / ${spec.c1}nF + U_BUF + 49.9Ω/1nF` : '待完成 Rev B',
      impact: `${designReady ? '' : '参考设计 · '}分压 R_TH = ${fmt((spec.r1 * spec.r2) / (spec.r1 + spec.r2), 2)} kΩ，标称 τ = ${fmt(spec.tauUs, 1)} µs。`,
    },
    {
      item: '估算单通道 BOM 成本增量',
      revA: direct ? '直采示例约 ¥0.18，2 阻 1 容 + TVS' : base ? '原方案已有缓冲，需逐项核对原 BOM' : '缺少基线',
      revB: direct ? '示例增加 ¥1.6 ～ ¥2.8 / 通道（运放、去耦、隔离 RC）' : '按实际新增与替换物料核算差额',
      impact: '示例仅用于练习。比较同采购量下的主料、二供、缺货替换成本与验证成本。',
    },
    {
      item: '25 °C 静态电流与功耗',
      revA: base ? `分压上界 ${fmt(a.current, 1)} µA` : '≤ 180 µA 预算',
      revB: Number.isFinite(b.current) ? `分压上界 ${fmt(b.current, 1)} µA${designReady ? '' : '（草稿）'}` : '待填写有效阻值',
      impact: (Number.isFinite(b.current) ? (b.current <= 180 ? '分压电流在 180 µA 以内。' : '分压电流超过 180 µA。') : '分压电流待核算。') + '运放静态功耗另计入 +3V3_ANA 预算。',
    },
    {
      item: '25 °C 满量程最坏输出窗',
      revA: base ? `${fmt(a.low, 3)} ～ ${fmt(a.high, 3)} V` : '目标 2.90–3.10 V',
      revB: designReady ? `${fmt(b.low, 3)} ～ ${fmt(b.high, 3)} V` : '待完成 Rev B',
      impact: '缓冲方案假定漏电上限 0.1 µA、失调 ±3 mV。需按具体料号与工作点验证高温误差。',
    },
    {
      item: '−40 至 85 °C 分压、输出与建立时间',
      revA: '12 V 基线只作室温对照',
      revB: designReady ? `最不利温差 65 °C · ${fmt(budget.worst.current, 3)} µA · ${fmt(budget.worst.low,4)}–${fmt(budget.worst.high,4)} V · t90 ${fmt(budget.worst.tDesign,2)} µs` : '待完成 Rev B',
      impact: '电阻独立计入 ±1% 与 25 ppm/°C，C1 计入 ±10%，按全温漏电 ≤0.1 µA、失调 ≤3 mV 估算。实际料号仍需独立验证。',
    },
    {
      item: 'EMC / 降额与版图风险',
      revA: direct ? '直采，核对 ADC 限流和钳位路径' : base ? '缓冲，核对输入保护及 ADC 采样回冲' : '待完成 Rev A',
      revB: 'D_AIN(18V) 入口第一站 + 0805 R1 + 50V C0G + L2 完整地',
      impact: '需严控 R_ISO 49.9 Ω 紧贴 U_BUF 输出防容性振铃，+3V3_ANA 经磁珠单点隔离。',
    },
  ];
}

// Each design has a keyed review draft. The first 14 fields keep v53 drafts readable.
// [0] spec.key; [1..4] answers; [5..11] rationale, risk, owner and gate;
// [12..13] submitted flag and date; [14..19] risk state, priority, due,
// proof, reviewer, confirmation; [20] baseline and measured capture identity;
// [21..30] board receipt and [31..39] product answers without the spec key.
// No raw files or config enter the backup. Limit: 40 fields of 400 chars.
const width = 40;
const validDue = (due: string) => /^\d{4}-\d\d-\d\d$/.test(due) &&
  Number.isFinite(Date.parse(due)) && new Date(due).toISOString().slice(0, 10) === due;

export function computeDesignReview(input: DesignReviewInput) {
  const { spec, designA, designB, tradeoff, productRaw, boardRaw, scopeRaw, reviewRaw } = input;
  const fresh = reviewRaw.length > 0 && (!reviewRaw[0] || reviewRaw[0] !== spec.key);
  const a = fresh ? [] : reviewRaw;
  const chosen = [0, 1, 2, 3].map(i => a[1 + i] ?? '');
  const marks = REVIEW_CHECKLIST.map((q, i) => chosen[i] === String(q.expected));
  const [rejectSchemeA, rejectSchemeC, costDeratingNote, emcNote, openIssues, owner, releaseGate] =
    Array.from({length: 7}, (_, i) => a[5 + i] ?? '');

  const b = assessDesign(designB, 'B');
  const tf = assessTradeoff(tradeoff);
  const product = productBoardState(productRaw, spec);
  const board = evidenceStatus(boardRaw);
  const boardNameSaved = (boardRaw[0] ?? '').trim();
  const boardMatches = board.complete && sameBoardRevision(boardNameSaved, spec.board) &&
    !/\srev[. _-]*a(?:\d|\.|$)/i.test(spec.board.trim());
  const boardVerifiedSame = board.verifiedPass && boardMatches;
  const scope = scopeStatus(scopeRaw, spec);
  const scopeFailed = scope.measured && !scope.passed;
  const baseline = baselineKey(designA);
  const thermal = industrialBudget(spec);
  const capture = scopeEvidenceKey(scopeRaw, spec);
  const evidence = [baseline + '|' + capture, ...Array.from({length: 10}, (_, i) => boardRaw[i] ?? ''),
    ...Array.from({length: 9}, (_, i) => productRaw[i + 1] ?? '')];
  const submitted = a[12] === 'submitted';
  const evidenceChanged = a.length !== width || evidence.some((v, i) => v !== a[20 + i]);
  const stale = submitted && (evidenceChanged || !Number.isFinite(Date.parse(a[13])));
  const submittedAt = submitted && !stale ? a[13] : '';

  const risk = a[14] ?? '';
  const severity = a[15] ?? '';
  const due = a[16] ?? '';
  const proof = evidenceChanged ? '' : a[17] ?? '';
  const reviewer = evidenceChanged ? '' : a[18] ?? '';
  const confirmed = a[19] === 'verified' && !evidenceChanged;
  const tracked = risk === 'open' || risk === 'closed';
  const assigned = (severity === 'critical' || severity === 'major') && validDue(due) && owner.trim().length >= 2;
  const normalize = (s: string) => s.normalize('NFKC').replace(/\s/g, '').toLowerCase();
  const sameReviewer = Boolean(normalize(owner)) && normalize(owner) === normalize(reviewer);
  const closureEvidence = Boolean(baseline) && spec.ready && thermal.passed && product.passed && boardVerifiedSame && scope.passed;
  const closureReady = closureEvidence && assigned && writeup(proof) && noteKey(proof) !== noteKey(openIssues)
    && normalize(reviewer).length >= 2 && !sameReviewer;
  // Only flag explicit contradictions for clarification. Free text never closes an issue.
  const conflict = risk === 'clear' && /(?:禁止|暂缓|不得)(?:进入)?(?:试产|放行)|(?:短路|过温|阻塞项)[^。，；]{0,10}(?:尚未|仍未|未)(?:解决|排除|关闭|消除|修复)/.test(normalize(openIssues));
  const riskBlocked = conflict || (tracked && !(risk === 'closed' && closureReady && confirmed));
  const notes = [rejectSchemeA, rejectSchemeC, costDeratingNote, emcNote, openIssues, releaseGate];
  const duplicateNotes = repeatedNote(notes);
  const notesComplete = !duplicateNotes && notes.every(writeup) && owner.trim().length >= 2;
  const formReady = chosen.every(v => v !== '') && notesComplete &&
    ((risk === 'clear' && !conflict) || (risk === 'open' && assigned) || (risk === 'closed' && closureReady && confirmed));
  const formPassed = submitted && !stale && formReady && !riskBlocked && marks.every(Boolean);

  const pillars: ReviewEvidencePillar[] = [
    {
      id: 'design',
      title: '1. Rev A 基线、Rev B 缓冲设计与可行性证明',
      status: !spec.ready || !thermal.passed ? 'block' : baseline ? 'pass' : 'pending',
      detail: !baseline ? '请先完成 12 V 基线设计并核对最坏情况，才能比较两版。' : !thermal.passed ? thermal.issues.join(' ') : spec.ready
        ? `已锁定 ${spec.board}（${spec.r1}k / ${spec.r2}k / ${spec.c1}nF，证明与 WCCA 双通过）`
        : !tf.passed
          ? '尚未完成 15 V 直采不可行性数学证明'
          : !b.passed || !b.buffer
            ? 'Rev B 须选用缓冲输入级并通过全部客观项检查'
            : '请输入有效的板卡代号（如 CTRL-MAIN Rev B）',
      actionTab: 'design',
      actionLabel: baseline ? '前往 Rev B' : '完成 Rev A 基线',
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
            ? `已验板卡「${boardNameSaved}」与本轮「${spec.board || '未填'}」不匹配或缺有效版本。两侧须写同一板号及明确修订版，如 CTRL-MAIN Rev B`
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
      status: formPassed ? 'pass' : riskBlocked || (submitted && !stale) ? 'block' : 'pending',
      detail: formPassed
        ? `4/4 评审核查通过，责任人：${owner.trim()}`
        : riskBlocked ? '存在阻塞项，须完成整改复验并人工确认关闭'
        : stale ? '旧评审或依据已变更，请核对后重新提交'
        : submitted
          ? `评审自检 ${marks.filter(Boolean).length}/4，请修正未通过项或补全说明`
          : '待完成 4 项评审核查与 6 项评审写明项并提交',
      actionTab: 'review',
      actionLabel: '完成下方表单',
    },
  ];

  const hardBlockers: string[] = [];
  if (!spec.ready) hardBlockers.push('Rev B 缓冲方案、直采不可行性证明或有效板号未就绪');
  if (spec.ready) hardBlockers.push(...thermal.issues);
  if (board.complete && !board.verifiedPass) hardBlockers.push(...board.blockers);
  if (scopeFailed) hardBlockers.push(`TP_SENSE 实测波形超差（${scope.summary}），必须整改复测`);
  if (conflict) hardBlockers.push('遗留问题与无阻塞声明冲突，请复核风险状态');
  else if (riskBlocked) hardBlockers.push('尚有阻塞项未关闭，须提供整改证据并人工复核');
  if (submitted && !stale && (!formReady || !marks.every(Boolean))) hardBlockers.push('设计评审自检题未全部通过或评审写明项不完整');

  const pendingItems: string[] = [];
  if (!baseline) pendingItems.push('缺少已通过核算的 Rev A 基线设计');
  if (!product.passed) pendingItems.push('四层工业控制板整板核对（5/5）未完成');
  if (!board.complete) pendingItems.push('同板 Cadence 原理图、网表与 Allegro DRC 尚未提交');
  else if (!boardMatches) pendingItems.push(`工程验收板卡「${boardNameSaved}」与当前板号「${spec.board || '未填'}」不一致或缺少有效修订版（Rev B 方案须用 Rev B 或后续版）`);
  if (!scope.passed && !scopeFailed) pendingItems.push(`尚缺同板真实示波器实测通过记录（当前：${scope.summary}）`);
  if (stale) pendingItems.push('旧版评审或所依据的记录已变化，须重新核对并提交');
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

  const draft = () => {
    const base = Array.from({ length: width }, (_, k) => a[k] ?? '');
    base[0] = spec.key;
    if (evidenceChanged) base[17] = base[18] = base[19] = '';
    base.splice(20, evidence.length, ...evidence);
    return base;
  };

  const update = (slot: number, value: string): string[] => {
    const next = put(draft(), slot, value, width);
    next[12] = next[13] = '';
    // An explicitly opened blocker cannot be erased by changing the selector.
    if (slot === 14 && tracked && value !== 'closed' && value !== 'open') next[14] = risk;
    if (slot === 9 && risk === 'clear') next[14] = '';
    if (slot === 9 || (slot === 14 && value === 'open')) next[17] = next[18] = '';
    if (slot !== 19 || risk !== 'closed' || !closureReady) next[19] = '';
    return next;
  };

  const submit = (): string[] => {
    if (!formReady) return a;
    const base = draft();
    base[12] = 'submitted';
    base[13] = new Date().toISOString();
    return base.map(v => v.slice(0, 400));
  };

  return {
    fresh, stale, risk, severity, due, proof, reviewer, tracked, closureReady, confirmed, riskBlocked,
    baseline, closureEvidence, sameReviewer, conflict, thermal, duplicateNotes,
    overBudget: spec.ready && !thermal.passed,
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
    `阻塞项：${rv.riskBlocked ? '未关闭' : rv.risk === 'closed' ? '已复验关闭' : rv.risk === 'clear' ? '已明确声明无阻塞' : '待核对'}`,
    `责任人：${rv.owner || '未填'}`,
    ...(rv.tracked ? [
      `等级：${rv.severity === 'critical' ? '严重' : rv.severity === 'major' ? '主要' : '待定'}，整改期限：${rv.due || '未填'}`,
      `整改与复验凭证：${rv.proof || '未填'}，复核人：${rv.reviewer || '未填'}`,
    ] : []),
    `本轮工程报告提交时间：${input.boardRaw[9] || '未提交'}，实测标识：${scopeEvidenceKey(input.scopeRaw, spec) || '无当前通过记录'}`,
    `明确放行条件：${rv.releaseGate || '未填'}`,
  ].join('\n');
}
