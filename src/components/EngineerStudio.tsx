import type { UserProgress } from '../types';
import { PART_EXPERIMENTS, masteredParts } from '../data/partBench';
import { masteryKey } from '../utils/independentProgress';
import { incidentStatus } from '../data/incidentLab';
import { evidenceStatus, parseBoardHistory } from '../data/boardEvidence';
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
    boardHistRaw = get('board-hist'),
    srsRaw = get('srs');

  const ac = assessDesign(a, 'A'),
    bc = assessDesign(b, 'B'),
    tf = assessTradeoff(tradeoffRaw);
  const wave = waveSummary(waveRaw);
  const board = evidenceStatus(get('board'));
  const boardHistory = parseBoardHistory(boardHistRaw);
  const incidents = incidentStatus(get('incident'), true);
  const measurements = [msaStatus(get('msa')), msaStatus(get('msa').slice(6), true)].filter(s => s.passed).length;
  const profile = computeMasteryProfile(progress);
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
      title: '第三阶段 · Cadence 整板原理图与 PCB 审查',
      desc: '使用 OrCAD Capture 与 Allegro 完成整板原理图、网表与 DRC 检查，留存首版审查与问题记录。',
      status: `${board.stageLabel} · 已留存 ${boardHistory.length} 次改版快照`,
      done: board.complete,
      action: () => go('board'),
      label: '进入工程验收',
    },
    {
      title: '第四阶段 · 需求变更、可行性证明与零缺陷复验',
      desc: '数学证明 15 V / 180 µA 下直采不可行并完成多方案改版；关闭板卡严重网表与 DRC 违例后方可通过复验。',
      status:
        (tf.passed ? '可行性已证明' : '可行性待证明') +
        ' · ' +
        (bc.passed ? 'Rev B 通过' : 'Rev B 待完成') +
        ' · 复验：' +
        board.stageLabel,
      done: tf.passed && bc.passed && board.verifiedPass,
      action: () => (!tf.passed || !bc.passed ? go('design', 'B') : go('board')),
      label: !tf.passed || !bc.passed ? '完成 Rev B 与证明' : '整改并通过复验',
    },
    {
      title: '第五阶段 · 严格技术答辩、量产决策与长期掌握',
      desc: '围绕自己的 Rev B 方案完成 4 轮定量推演与 12 道连续工程追问，把暴露的知识漏洞闭环进 1/3/7/15/30 天复习。',
      status: `严格答辩 ${defended}/4 · 能力雷达 ${profile.overallReadiness}% · 到期复习 ${profile.dueSrs.length} 项`,
      done: defended === 4,
      action: () => !tf.passed || !bc.passed ? go('design', 'B') : defended < 4 ? go('defense', 'B', nextRound) : go('profile'),
      label: !tf.passed || !bc.passed ? '先完成 Rev B 与证明' : defended < 4 ? '进入严格答辩' : '查看能力档案',
    },
  ];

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
            通用高级硬件研发工程师成长主线：器件底层原理 → 动态波形分析 → Cadence 整板设计 → 可行性与复验闭环 → 技术答辩与量产（ATE 保留为选修专题）
          </p>
        </div>
        <button className="btn" onClick={report}>
          导出训练记录
        </button>
      </div>
      <nav className="st-tabs" aria-label="工程训练模块">
        {studioTabs.map(([id, t]) => (
          <button key={id} aria-current={id === tab ? 'page' : undefined} onClick={() => go(id, rev, id === 'wave' ? profile.nextWave : id === 'incident' ? incidents.next : id === 'defense' ? nextRound : i)}>
            {t}
            {id === 'defense' && weak ? ' · ' + weak : ''}
            {id === 'profile' && profile.dueSrs.length ? ' · 到期 ' + profile.dueSrs.length : ''}
          </button>
        ))}
      </nav>
      {tab === 'route' && (
        <>
          <section className="card st-hero">
            <div>
              <span className="badge badge-accent">通用产品研发主线 · 工业智能控制器模拟采集前端</span>
              <h2>输入从 12 V 升级到 15 V，为什么纯改电阻无解？</h2>
              <p>
                把器件底层推导、动态示波器波形、不可行性数学证明、多方案架构权衡、Cadence 五态工程复验与连续技术追问答辩串在同一个教学项目里。
              </p>
              <div className="flex-row flex-wrap" style={{ gap: '8px', marginTop: '14px' }}>
                <button className="btn btn-primary" onClick={() => go('wave', rev, 0)}>
                  先看波形与 ADC 采样 →
                </button>
                <button className="btn" onClick={() => go('design', ac.passed ? 'B' : 'A')}>
                  {ac.passed ? '进入 Rev B 可行性证明' : '开始 Rev A 设计'}
                </button>
                <button className="btn" onClick={() => go('profile')}>
                  个人能力雷达 ({profile.overallReadiness}%)
                </button>
              </div>
            </div>
            <div className="st-flow" aria-label="硬件研发核心闭环">
              {['原理与动态波形', '可行性与多方案', 'Cadence 五态复验', '连续追问与复习'].map((t, k) => (
                <div key={t}>
                  <small>0{k + 1}</small>
                  <b>{t}</b>
                </div>
              ))}
            </div>
          </section>
          <div className="st-bar">
            <h2>五阶段高级硬件研发路线</h2>
            <b>已达成 {steps.filter(q => q.done).length}/5</b>
          </div>
          <p className="text-muted">
            以通用电子产品研发工程师为主线（模拟/数字/电源/嵌入式/高速/Cadence/EMC/量产）。L4 工程验收须在网表 0 严重错误且 DRC 0 违例后方计通过；ATE 测量分析保留在右侧「ATE 选修 · GR&amp;R」标签页。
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
          save={v => save(rev, v)}
          saveTradeoff={v => save('tradeoff', v)}
          go={r => go('design', r)}
          defend={() => go('defense', 'B', nextRound)}
          openWave={() => go('wave', rev, 0)}
        />
      )}
      {tab === 'incident' && <IncidentLab initialCase={i} answers={get('incident')} onChange={v => save('incident', v)} />}
      {tab === 'board' && (
        <BoardEvidence
          answers={get('board')}
          onChange={v => save('board', v)}
          history={boardHistRaw}
          onHistoryChange={v => save('board-hist', v)}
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
