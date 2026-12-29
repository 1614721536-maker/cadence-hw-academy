import { useState } from 'react';
import type { UserProgress } from '../types';
import { PART_EXPERIMENTS, masteredParts } from '../data/partBench';
import { masteryKey } from '../utils/independentProgress';
import { incidentStatus } from '../data/incidentLab';
import { evidenceReport, parseBoardHistory } from '../data/boardEvidence';
import { SelectionLab } from './SelectionLab';
import { ProductDelivery } from './ProductDelivery';
import { DEFAULT_BOARD, productSpec } from '../data/productSpec';
import { productBoardState, productDeliverableText } from '../data/productBoard';
import { pendingScope, scopeStatus } from '../data/scopeRecord';
import { computeDesignReview, designReviewReport } from '../data/designReview';
import { circuitChanged, reviewDraft } from '../data/reviewDrafts';
import {
  assessDesign,
  assessTradeoff,
  designText,
  downloadRecord,
  studioKey,
  studioTab,
  studioTabs,
  type StudioTab,
} from '../data/studio';
import { msaStatus } from '../data/studioMsa';
import { defenseLabels } from '../data/defense';
import { waveSummary } from '../data/studioWave';
import { computeMasteryProfile, enqueueSrsItem } from '../data/masteryProfile';
import { StudioDesign } from './StudioDesign';
import { StudioWave } from './StudioWave';
import { StudioMsa } from './StudioMsa';
import { StudioDefense } from './StudioDefense';
import { StudioProfile } from './StudioProfile';
import { BoardEvidence } from './BoardEvidence';
import { IncidentLab } from './IncidentLab';
import { ColdStartIncidentLab } from './ColdStartIncidentLab';
import { ProductBoard } from './ProductBoard';
import { ScopeLab } from './ScopeLab';
import { DesignReview } from './DesignReview';
import './engineerStudio.css';

export function EngineerStudio({
  progress,
  save,
  open,
  openQuiz,
  openLayout,
  preview,
}: {
  progress: UserProgress;
  save: (key: string, a: string[]) => void;
  open: (id: string, ref?: string) => void;
  openLayout: () => void;
  openQuiz: (id: string) => void;
  preview: (s: string) => void;
}) {
  const [incidentMode, setIncidentMode] = useState<'cold' | 'classic'>('cold');
  const data = progress.labResponses ?? {};
  const get = (k: string) => data[studioKey(k)] ?? [];
  const [page, revision, topic] = get('view');
  const tab = studioTab(page),
    rev = revision === 'B' ? 'B' : 'A',
    i = /^[0-3]$/.test(topic) ? Number(topic) : 0;
  const go = (to: StudioTab, r: string = rev, n = i) => {
    save('view', [to, r, String(n)]);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const a = get('A'),
    b = get('B'),
    tradeoffRaw = get('tradeoff'),
    waveRaw = get('wave'),
    probeRaw = get('probe'),
    boardRaw = get('board'),
    boardHistRaw = get('board-hist'),
    metaRaw = get('meta'),
    productRaw = get('product'),
    scopeRaw = get('scope'),
    srsRaw = get('srs'),
    coldRaw = get('cold-case'),
    retestRaw = get('retest');

  const boardInput = metaRaw[0] ?? DEFAULT_BOARD;
  const spec = productSpec(boardInput, b, tradeoffRaw);
  const draft = reviewDraft(data, spec);
  const withdrawn = get('board-withdrawn')[0];

  const ac = assessDesign(a, 'A'),
    bc = assessDesign(b, 'B'),
    tf = assessTradeoff(tradeoffRaw);
  const wave = waveSummary(waveRaw);
  const profile = computeMasteryProfile(progress);
  const { board, selection, delivery, faults } = profile;
  const boardHistory = parseBoardHistory(boardHistRaw);
  const incidents = incidentStatus(get('incident'), true);
  const product = productBoardState(productRaw, spec);
  const scope = scopeStatus(scopeRaw, spec);
  const reviewInput = {
    spec,
    designA: a,
    designB: b,
    tradeoff: tradeoffRaw,
    productRaw,
    boardRaw,
    scopeRaw,
    reviewRaw: draft.answers,
  };
  const review = computeDesignReview(reviewInput);
  const measurements = [msaStatus(get('msa')), msaStatus(get('msa').slice(6), true)].filter(s => s.passed).length;
  const { defenseId, rounds, probeStates, passedRounds } = profile.defense;
  const defended = profile.counts.strictDefPassed;
  const nextRound = Math.max(0, passedRounds.indexOf(false));

  const parts = PART_EXPERIMENTS.flatMap(t => {
    const done = masteredParts(t.id, data[masteryKey(t.id)] ?? []);
    return t.parts.map(p => ({ id: t.id, ref: p.ref, done: done.includes(p.ref) }));
  });
  const pending = parts.find(p => !p.done);

  const enqueueGaps = (items: { id: string; label: string }[]) => {
    let next = srsRaw;
    for (const item of items) {
      next = enqueueSrsItem(next, item.id, item.label);
    }
    save('srs', next);
  };

  const handleSaveDesign = (targetRev: 'A' | 'B', next: string[]) => {
    save(targetRev, next);
    if (targetRev === 'B' && circuitChanged(b, next)) {
      const marked = pendingScope(scopeRaw, spec);
      if (marked !== scopeRaw) save('scope', marked);
      // Reports acknowledge a specific circuit. Keep comments and the archived
      // receipt for comparison, but require fresh files after a physical edit.
      if (board.complete && !/\srev[. _-]*a(?:\d|\.|$)/i.test(boardRaw[0].trim())) {
        save('board', boardRaw.slice(0, 6));
        save('board-withdrawn', [boardRaw[0]]);
      }
    }
  };

  // A report can describe a different revision. Never infer the active design from a file or report.
  const changeTarget = (v:string) => save('meta',[v.slice(0,40)]);

  // Five-Stage General Hardware Product R&D Roadmap (ATE is elective, not blocking L5)
  const steps = [
    {
      title: '第一阶段 · 器件底层原理与回路推导',
      desc: '吃透每颗核心器件的物理机理、参数依据、换参后果与实测证伪，并完成底层方程与动态波形推导。',
      status: `器件吃透 ${parts.filter(p => p.done).length}/${parts.length} · 波形推导 ${wave.passed}/${wave.total}`,
      done: !pending && wave.passed === wave.total,
      action: () => (pending ? open(pending.id, pending.ref) : go('wave', rev, profile.nextWave)),
      label: pending ? '吃透 ' + pending.ref : '进入原理与波形',
    },
    {
      title: '第二阶段 · 单元电路设计与波形排障',
      desc: '独立完成通用 12 V 采集前端 Rev A 的选型、接线、最坏边界计算，以及电源和总线两项现场排障复测。ATE 夹具案例为选修。',
      status: (ac.passed ? 'Rev A 客观项通过' : 'Rev A 待完成') + ' · ' + incidents.summary,
      done: ac.passed && incidents.complete,
      action: () => (ac.passed ? go('incident', rev, incidents.next) : go('design', 'A')),
      label: ac.passed ? '进入现场排障' : '设计 Rev A',
    },
    {
      title: '第三阶段 · 四层控制板整板实战与 Cadence 审查',
      desc: '将 0–15 V 模拟通道接入 Level 2 四层工业控制板，落实 BOM 选型、四层回流与测点表，并用 OrCAD/Allegro 留存首版审查记录。',
      status: `选型 ${selection.count}/2 · 整板核对 ${product.score}/5 · ${board.stageLabel}（${boardHistory.length} 版）`,
      done: selection.passed && product.passed && board.verifiedPass && spec.ready && !review.overBudget,
      action: () => !spec.ready ? go('design','B') : review.overBudget || !selection.passed ? go('selection') : !product.passed ? go('product') : go('board'),
      label: !spec.ready ? '完成 Rev B 设计' : review.overBudget ? '检查全温预算' : !selection.passed ? '核算备选料' : !product.passed ? '进入整板实战' : '进入工程验收',
    },
    {
      title: '第四阶段 · 需求变更、实测 CSV 对照与零缺陷复验',
      desc: '数学证明 15 V / 180 µA 直采无解并完成 Rev B 改版；导入 TP_SENSE 示波器 CSV 验证阶跃指标，并清零严重网表与 DRC 违例。',
      status:
        (review.overBudget ? 'Rev B 全温预算超限' : tf.passed && bc.passed ? 'Rev B 与证明通过' : 'Rev B 待完成') +
        ' · 实测：' +
        scope.summary +
        ' · 复验：' +
        board.stageLabel,
      done: spec.ready && !review.overBudget && board.verifiedPass && scope.passed,
      action: () => review.overBudget ? go('selection') : (!tf.passed || !bc.passed ? go('design', 'B') : !scope.passed ? go('scope') : go('board')),
      label: review.overBudget ? '检查全温预算' : !tf.passed || !bc.passed ? '完成 Rev B 与证明' : !scope.passed ? '导入示波器波形' : '整改并通过复验',
    },
    {
      title: '第五阶段 · 综合设计评审、严格答辩与长期掌握',
      desc: '围绕同板 Rev A → Rev B 完成成本/降额/EMC/否决方案综合设计评审，通过 4 轮定量推演与 12 道连续追问并沉淀复习闭环。',
      status: `独立交付 ${delivery.count}/6 · 评审：${review.verdictMeta.label} · 严格答辩 ${defended}/4`,
      done: defended === 4 && delivery.complete && review.verdict === 'approved_pvt',
      action: () =>
        !tf.passed || !bc.passed
          ? go('design', 'B')
          : review.verdict !== 'approved_pvt'
            ? go('review')
            : defended < 4
              ? go('defense', 'B', nextRound)
              : !delivery.complete ? go('delivery') : go('profile'),
      label:
        !tf.passed || !bc.passed
          ? '先完成 Rev B 与证明'
          : review.verdict !== 'approved_pvt'
            ? '进入设计评审'
            : defended < 4
              ? '进入严格答辩'
              : !delivery.complete ? '归档独立项目' : '查看能力档案',
    },
  ];

  const projectRecord = [delivery.report, selection.report, faults.text, evidenceReport(boardRaw), scope.report, designReviewReport(reviewInput)].join('\n\n');
  const report = () =>
    downloadRecord(
      'Cadence-高级硬件研发训练记录',
      [
        'Cadence 通用高级硬件研发工程师 · 个人训练记录（非工程签核）',
        ...steps.map((s, n) => 'L' + (n + 1) + ' ' + s.title + '　' + s.status),
        '动态波形推导：' + wave.passed + '/' + wave.total,
        'Rev B 可行性证明：' + (tf.passed ? '已通过（证明纯调阻下限 13.13 kΩ > 12 kΩ）' : '待完成'),
        designText(a, 'A'),
        designText(b, 'B', tradeoffRaw),
        productDeliverableText(productRaw, spec),
        projectRecord,
        '板卡五态验收状态：' + board.stageLabel + '（累计提交 ' + boardHistory.length + ' 版）',
        ...rounds.map(
          (q, n) =>
            defenseLabels[n] +
            '　' +
            q.header +
            '\n' +
            q.q.text +
            '\n' +
            (q.value || '—') +
            ' ' +
            q.q.unit +
            '　' +
            q.text +
            '\n' +
            (!q.actual ? '示例演练，未计入正式答辩' : !tf.passed ? '待提交 Rev B 可行性证明' : passedRounds[n]
              ? '定量与三连追问全部通过'
              : q.issue || (probeStates[n].submitted && !probeStates[n].passed)
                ? '待补强漏洞'
                : '待作答')
        ),
        'ATE 选修 · 交叉 GR&R 测量分析：' + measurements + '/2 组通过',
        '请另附同版原理图、网表、DRC、实测和问题关闭记录。原始文件不在本报告中。',
      ].join('\n\n')
    );

  const weak = rounds.filter((q, idx) => q.issue || (probeStates[idx].submitted && !probeStates[idx].passed)).length;

  return (
    <div className="studio stack-md">
      <div className="page-header">
        <div>
          <h1 className="page-title">高级硬件研发训练</h1>
          <p className="page-subtitle">
            通用高级硬件研发工程师成长主线 · 从器件原理、手册选型和波形排障，到四层整板设计与独立项目交付。ATE 保留为选修专题。
          </p>
        </div>
        <button className="btn" onClick={report}>
          导出训练记录
        </button>
      </div>
      <nav className="st-tabs" aria-label="工程训练模块">
        {studioTabs.map(([id, t]) => (
          <button
            key={id}
            aria-current={id === tab ? 'page' : undefined}
            onClick={() =>
              go(
                id,
                rev,
                id === 'wave' ? profile.nextWave : id === 'incident' ? incidents.next : id === 'defense' ? nextRound : i
              )
            }
          >
            {t}
            {id === 'review' && (review.overBudget || review.riskBlocked || review.submitted || (board.complete && !board.verifiedPass) || (scope.measured && !scope.passed)) && review.verdict === 'blocked' ? ' · 阻塞' : ''}
            {id === 'defense' && weak ? ' · ' + weak : ''}
            {id === 'profile' && profile.dueSrs.length ? ' · 到期 ' + profile.dueSrs.length : ''}
          </button>
        ))}
      </nav>
      {withdrawn && !board.complete && ['design', 'board', 'review'].includes(tab) && (
        <div className="st-callout" role="status">
          Rev B 的架构、阻容或接线已变更，原板卡 {withdrawn} 的工程验收已退回草稿。评语和历史记录已保留，请重新导出并核对同版原理图、网表和 DRC 报告。
          {tab !== 'board' && <button className="btn" onClick={() => go('board')}>重新验收</button>}
        </div>
      )}
      {tab === 'route' && (
        <>
          <section className="card st-hero">
            <div>
              <span className="badge badge-accent">通用产品研发主线 · 四层工业控制板 0–15 V 模拟采集研发闭环</span>
              <h2>从 12 V 到 15 V 改版，独立交付一块工业控制板</h2>
              <p>
                先查两家运放的测试条件，再逐件推断开路、短接和错料的症状。用测量区分看起来一样的故障，最后带着同一版的 Cadence 报告与实测波形参加评审。
              </p>
              <div className="flex-row flex-wrap" style={{ gap: '8px', marginTop: '14px' }}>
                <button className="btn btn-primary" onClick={() => go('delivery')}>进入独立项目 →</button>
                <button className="btn" onClick={() => go('selection')}>手册选型与温漂</button>
                <button className="btn" onClick={() => go('product')}>
                  四层整板实战 →
                </button>
                <button className="btn" onClick={() => go('scope')}>
                  导入示波器 CSV
                </button>
                <button className="btn" onClick={() => go('review')}>
                  综合设计评审
                </button>
                <button className="btn" onClick={() => go('profile')}>
                  个人能力雷达 ({profile.overallReadiness}%)
                </button>
              </div>
            </div>
            <div className="st-flow" aria-label="硬件研发核心闭环">
              {['手册核算 '+selection.count+'/2','整板核对 '+product.score+'/5','故障盲测 '+faults.passed+'/'+faults.total,'项目归档 '+delivery.count+'/6'].map((t, k) => (
                <div key={t}>
                  <small>0{k + 1}</small>
                  <b>{t}</b>
                </div>
              ))}
            </div>
          </section>
          {/* 4-Stage Capability Acceptance Matrix anchored on the 4-layer STM32 Industrial Control Board (v57) */}
          <section className="card stack-sm" aria-label="四次能力验收标准" data-testid="four-stage-acceptance">
            <div className="st-bar">
              <div>
                <h2>四次能力验收（以四层 STM32 工业控制板为核心主线）</h2>
                <p className="text-muted" style={{ fontSize: '13px', margin: '4px 0 0' }}>
                  把 50 张基础图、12 张组合图、13 个仿真和 4 个分级项目串进同一块四层板；六层 FPGA 作为高速方向进阶，ATE 保留选修。
                </p>
              </div>
              <span className="badge badge-accent">{profile.evidenceLevelLabel}</span>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table className="table" style={{ width: '100%', fontSize: '13px' }}>
                <thead>
                  <tr>
                    <th>阶段</th>
                    <th>独立任务</th>
                    <th>验收时交什么</th>
                    <th>不通过时回到哪里</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><strong>1. 基础器件</strong></td>
                    <td>隐藏答案，沿电流路径解释供电、关断、故障三种状态；预测拆件或改值后哪个测点先变化。</td>
                    <td>带位号的电路图、预期读数、实测或仿真对照、误差解释。</td>
                    <td>
                      <button type="button" className="btn btn-sm" onClick={() => (pending ? open(pending.id, pending.ref) : go('wave', rev, 0))}>
                        器件卡与单元仿真 →
                      </button>
                    </td>
                  </tr>
                  <tr>
                    <td><strong>2. 模块设计</strong></td>
                    <td>只给输入、负载、允许误差、响应时间和预算；独立完成电源或接口并说明为何否决另一方案。</td>
                    <td>两套方案对比、手册条件、最坏情况计算、测试点与判据。</td>
                    <td>
                      <button type="button" className="btn btn-sm" onClick={() => go('selection')}>
                        手册选型 / 波形与改参 →
                      </button>
                    </td>
                  </tr>
                  <tr>
                    <td><strong>3. 独立整板</strong></td>
                    <td>从空白 OrCAD 工程开始，完成供电、复位、时钟、调试口、通信与采样路径；用 Allegro 检查回流和关键约束。</td>
                    <td>同版原理图、网表、布局批注、DRC、上电记录、一次故障定位及改版前后证据。</td>
                    <td>
                      <button type="button" className="btn btn-sm" onClick={() => go('product')}>
                        整板实战 / 验收与示波器 →
                      </button>
                    </td>
                  </tr>
                  <tr>
                    <td><strong>4. 高级研发</strong></td>
                    <td>面对换料、成本、温度与交期冲突，决定改板、补测还是暂缓试产；评审一份陌生设计。</td>
                    <td>风险排序、影响范围、改版差异、复验矩阵、试产结论和回退条件。</td>
                    <td>
                      <button type="button" className="btn btn-sm" onClick={() => { setIncidentMode('cold'); go('incident'); }}>
                        低温换供综合案 / 评审 →
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <div className="st-bar">
            <h2>五阶段高级硬件研发路线</h2>
            <b>已达成 {steps.filter(q => q.done).length}/5</b>
          </div>
          <p className="text-muted">
            以通用电子产品研发工程师为主线（模拟/数字/电源/嵌入式/高速/Cadence/EMC/量产）。L4 须网表 0 严重、DRC=0 且同板 TP_SENSE 阶跃实测通过；L5 须通过评审和答辩，完成独立项目归档；ATE 测量分析保留在右侧「ATE 选修 · GR&amp;R」标签页。
          </p>
          <div className="card">
            {steps.map((s, j) => (
              <div className="st-stage" key={s.title}>
                <b className={s.done ? 'text-green' : 'text-accent'}>
                  L{j + 1}
                  {s.done ? ' ✓' : ''}
                </b>
                <div>
                  <h3>{s.title}</h3>
                  <p>{s.desc}</p>
                  <small>{s.status}</small>
                </div>
                <button className="btn" onClick={s.action}>
                  {s.label}
                </button>
              </div>
            ))}
          </div>
          <div className="card flex-between flex-wrap" style={{ gap: '10px' }}>
            <div>
              <strong>选修专题 · ATE 测量系统分析（交叉 GR&amp;R）</strong>
              <p className="text-muted" style={{ fontSize: '13px', margin: '2px 0 0' }}>
                面向需要兼顾产线夹具与量测能力分析的工程师，已完成 {measurements}/2 组（不影响通用研发主线晋级）。
              </p>
            </div>
            <button className="btn btn-sm" onClick={() => go('msa')}>
              打开 ATE 选修实验
            </button>
          </div>
        </>
      )}
      {tab === 'wave' && (
        <StudioWave
          sceneIndex={i}
          pick={n => save('view', ['wave', rev, String(n)])}
          openLayout={openLayout}
          answers={waveRaw}
          designA={a}
          designB={b}
          save={v => save('wave', v)}
          onGaps={enqueueGaps}
          preview={preview}
        />
      )}
      {tab === 'design' && (
        <StudioDesign
          rev={rev}
          a={get(rev)}
          original={a}
          tradeoff={tradeoffRaw}
          save={v => handleSaveDesign(rev, v)}
          saveTradeoff={v => save('tradeoff', v)}
          go={r => go('design', r)}
          defend={() => go('defense', 'B', nextRound)}
          openWave={() => go('wave', rev, 0)}
        />
      )}
      {tab === 'selection' && <SelectionLab answers={get('selection')} spec={spec} save={v=>save('selection',v)} project={()=>go('delivery')}/>}
      {tab === 'delivery' && <ProductDelivery state={delivery} spec={spec} raw={get('delivery')} save={v=>save('delivery',v)}
        boardInput={boardInput} changeBoard={changeTarget} go={(to,r)=>go(to,r)}
        download={()=>downloadRecord('Cadence-工业控制板项目档案',[designText(a,'A'),designText(b,'B',tradeoffRaw),productDeliverableText(productRaw,spec),projectRecord].join('\n\n'))}/>}
      {tab === 'product' && (
        <ProductBoard
          spec={spec}
          answers={productRaw}
          faultAnswers={get('afe-fault')}
          saveFault={v => save('afe-fault', v)}
          save={v => save('product', v)}
          openLevel2={openLayout}
          goDesign={() => go('design', 'B')}
          goScope={() => go('scope')}
          goReview={() => go('review')}
          preview={preview}
        />
      )}
      {tab === 'incident' && (
        <div className="stack-md">
          <div className="card flex-between flex-wrap" style={{ gap: '8px', padding: '10px 14px' }}>
            <div className="flex-row flex-wrap" style={{ gap: '8px' }}>
              <button
                type="button"
                className={`btn btn-sm ${incidentMode === 'cold' ? 'btn-primary' : ''}`}
                data-testid="incident-mode-cold"
                onClick={() => setIncidentMode('cold')}
              >
                综合案 · 低温换料重启（COLD-2026 · 双隐藏变体 + 换供冲击）
              </button>
              <button
                type="button"
                className={`btn btn-sm ${incidentMode === 'classic' ? 'btn-primary' : ''}`}
                data-testid="incident-mode-classic"
                onClick={() => setIncidentMode('classic')}
              >
                专项 3 案 · PWR-07 / BUS-12 / ATE-03（{incidents.summary}）
              </button>
            </div>
            <span className="badge badge-amber">{profile.coldCase.summary}</span>
          </div>
          {incidentMode === 'cold' ? (
            <ColdStartIncidentLab answers={coldRaw} onChange={v => save('cold-case', v)} />
          ) : (
            <IncidentLab initialCase={i} answers={get('incident')} onChange={v => save('incident', v)} />
          )}
        </div>
      )}
      {tab === 'scope' && (
        <ScopeLab
          spec={spec}
          boardInput={boardInput}
          onBoardChange={changeTarget}
          answers={scopeRaw}
          save={v => save('scope', v)}
          goDesign={() => go('design', 'B')}
          goProduct={() => go('product')}
          goReview={() => go('review')}
          preview={preview}
        />
      )}
      {tab === 'board' && (
        <>
        <div className="st-callout st-bar"><div>项目目标　<b>{spec.board||'未设置'}</b>　·　报告中的板号不会更改目标。
          {board.complete && !board.verifiedPass && <p>{board.blockers.join('，')}</p>}</div>
          <button className="btn" onClick={()=>go('delivery')}>核对项目板号</button></div>
        <BoardEvidence
          answers={boardRaw}
          onChange={v => {
            save('board', v);
            if (v[9] && withdrawn) save('board-withdrawn', []);
          }}
          history={boardHistRaw}
          onHistoryChange={v => save('board-hist', v)}
        />
        </>
      )}
      {tab === 'review' && !spec.ready && (
        <p className="st-callout">当前为参考设计演练。请先完成 Rev B 并核对目标板号，演练记录与各版正式评审分别保存。</p>
      )}
      {tab === 'review' && draft.inherited && (
        <p className="st-callout" role="status">本版的另一组参数有阻塞项记录。已带入问题和责任人，请按当前设计重新复验，原有关闭凭证和签字不再适用。</p>
      )}
      {tab === 'review' && (
        <DesignReview
          input={reviewInput}
          save={v => draft.save(v, save)}
          goTab={(to, r) => go(to, r ?? rev, 0)}
          preview={preview}
        />
      )}
      {tab === 'msa' && (
        <StudioMsa a={get('msa')} save={v => save('msa', v)} calibrate={() => open('ate-channel-cal')} />
      )}
      {tab === 'defense' && (
        <StudioDefense
          proofPassed={tf.passed}
          a={get(defenseId)}
          b={b}
          probes={probeRaw}
          i={i}
          save={v => save(defenseId, v)}
          saveProbes={v => save('probe', v)}
          pick={n => go('defense', rev, n)}
          preview={preview}
          design={() => go('design', 'B')}
          onGaps={enqueueGaps}
        />
      )}
      {tab === 'profile' && (
        <StudioProfile
          progress={progress}
          srsRaw={srsRaw}
          saveSrs={v => save('srs', v)}
          retestRaw={retestRaw}
          saveRetest={v => save('retest', v)}
          goTab={(to, r, n) => go(to, r ?? rev, n ?? i)}
          openLab={open}
          openQuiz={openQuiz}
        />
      )}
      <small>
        记录自动保存在当前浏览器，可用首页 JSON 备份迁移。切换模块前请先保存工程验收记录，文件预览仅在本次页面内有效。
      </small>
    </div>
  );
}
