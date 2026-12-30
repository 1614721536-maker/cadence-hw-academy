import { useEffect, useState } from 'react';
import type { CircuitBlockId } from '../types';
import { CORE_PART_DEEP_DIVES } from '../data/corePartDeepDive';
import {
  choices,
  rounds,
  type CoachProgressState,
  type StudyAttemptStatus,
} from '../data/dailyStudy';
import { askRemoteTutor, loadTutorConfig, type TutorMessage } from '../utils/tutor';
import { oralPrompt } from '../utils/benchTutor';
import { clearOralSession, loadOralSession, saveOralSession } from '../utils/aiSessionStore';

const COACH_STATUS_TEXT: Record<StudyAttemptStatus, { label: string; cls: string }> = {
  idle: { label: '未开始', cls: '' },
  attempted: { label: '已尝试（进行中）', cls: 'badge-accent' },
  needs_correction: { label: '待纠错（须换项复测通过）', cls: 'badge-amber' },
  passed: { label: '独立通过', cls: 'badge-green' },
};

export function PartCoach({
  id,
  part,
  savedCoach,
  onProgress,
  miss,
  finish,
  experiment,
}: {
  id: CircuitBlockId;
  part: string;
  savedCoach?: CoachProgressState;
  onProgress?: (state: CoachProgressState) => void;
  miss: () => void;
  finish: () => void;
  experiment: string;
}) {
  const resumable = savedCoach && savedCoach.part === part && savedCoach.queue.length > 0;
  const [queue, setQueue] = useState<number[]>(() =>
    resumable ? savedCoach.queue : rounds.map((_, i) => i)
  );
  const [picked, setPicked] = useState('');
  const [variation, setVariation] = useState<number>(() => (resumable ? savedCoach.variation : (savedCoach?.variation ?? -1) + 1));
  const [missedRounds, setMissedRounds] = useState<number[]>(() => (resumable ? savedCoach.missed : []));
  const [status, setStatus] = useState<StudyAttemptStatus>(() =>
    savedCoach && savedCoach.part === part ? savedCoach.status : 'idle'
  );
  const [attempts, setAttempts] = useState<string[]>([]);

  // Remote AI oral dialogue persists ONLY in device-local aiSessionStore — NEVER in UserProgress or exported backups.
  const [draft, setDraft] = useState(() => loadOralSession(id, part).draft);
  const [history, setHistory] = useState<TutorMessage[]>(() => loadOralSession(id, part).history);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    saveOralSession(id, part, history, draft);
  }, [id, part, history, draft]);

  const parts = CORE_PART_DEEP_DIVES[id].parts;
  const index = queue[0];
  const [field, question] = rounds[index] ?? rounds[0];
  const right = picked === part;
  const isRetestRound = index !== undefined && missedRounds.includes(index);
  const config = loadTutorConfig();
  const canAsk = config.provider !== 'offline' && Boolean(config.apiKey.trim());

  const persist = (
    nextQueue: number[],
    nextVar: number,
    nextMissed: number[],
    nextStatus: StudyAttemptStatus
  ) => {
    setStatus(nextStatus);
    onProgress?.({
      part,
      queue: nextQueue,
      variation: nextVar,
      missed: nextMissed,
      status: nextStatus,
    });
  };

  const ask = async () => {
    if (!canAsk || busy || !draft.trim()) return;
    setBusy(true);
    setError('');
    const prompt = oralPrompt(part,question,parts[part][field],draft,experiment,attempts);
    try {
      const reply = await askRemoteTutor(
        prompt,
        history.slice(-6),
        {
          section: 'circuits',
          oralPractice: true,
          circuitBlockId: id,
          lessonId: '',
          projectId: '',
        },
        { ...config, webSearch: false }
      );
      if (!reply.trim()) throw new Error();
      const stamp = new Date().toISOString();
      setHistory((prev) => [
        ...prev.slice(-4),
        { id: stamp + 'q', role: 'user', text: draft.trim(), createdAt: stamp },
        { id: stamp + 'a', role: 'assistant', text: reply, createdAt: stamp },
      ]);
      setDraft('');
    } catch {
      setError('外接助教未返回有效回答。已保留草稿，可重试或继续下方离线练习。');
    } finally {
      setBusy(false);
    }
  };

  const badge = COACH_STATUS_TEXT[status];

  if (!queue.length) {
    return (
      <div className="stack-sm">
        <div className="flex-between flex-wrap" style={{ gap: '8px' }}>
          <strong>{part} · 追问完成</strong>
          <span className="badge badge-green">独立通过</span>
        </div>
        <p>合上答案，试着把这个器件换成另一种规格，重新说明最先变化的测点和合格条件。</p>
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => {
            const freshQueue = rounds.map((_, i) => i);
            const nextVar = variation + 1;
            setQueue(freshQueue);
            setVariation(nextVar);
            setMissedRounds([]);
            setHistory([]);
            setDraft('');
            clearOralSession(id, part);
            persist(freshQueue, nextVar, [], 'attempted');
          }}
        >
          换项再练一次
        </button>
      </div>
    );
  }

  const options = choices(id, part, field, variation);

  return (
    <div className="stack-sm">
      <div className="flex-between flex-wrap" style={{ gap: '8px' }}>
        <small>
          第 {index + 1} 关 · 剩余 {queue.length} 题（含错题换项复测）
        </small>
        <span className={`badge ${badge.cls}`} data-testid="coach-attempt-status">
          {badge.label}
        </span>
      </div>
      <h3>
        {part} · {question}
      </h3>
      {isRetestRound && (
        <small className="study-alert">
          错题复测：本题已更换干扰项与选项顺序，请从电流路径和设计边界重新推理，独立一次选对才解除「待纠错」。
        </small>
      )}
      <details open={canAsk || history.length > 0 || undefined} className="study-dialogue">
        <summary>
          AI 口试 · {canAsk ? '使用已配置的 ' + config.model : '先在 AI 助教设置中启用外接模型（离线亦可完成核心考核）'}
          {history.length > 0 ? ` · 已保存 ${Math.ceil(history.length / 2)} 轮对话` : ''}
        </summary>
        <p>点击发送才会把回答、近期对话和本题资料交给已配置的模型。对话与草稿自动暂存在本机浏览器（切去看原理图或刷新后自动恢复，不写入进度备份）；下方离线辨析记录掌握进度。</p>
        {history.map((msg) => (
          <p key={msg.id}>
            <b>{msg.role === 'user' ? '我' : '助教'}　</b>
            {msg.text}
          </p>
        ))}
        <textarea
          value={draft}
          maxLength={600}
          disabled={busy}
          aria-label="口试作答"
          placeholder="先写你的推理，再回答助教提出的下一个问题"
          onChange={(e) => setDraft(e.target.value)}
        />
        <div className="study-actions">
          <button type="button" className="btn btn-sm" disabled={busy || !draft.trim() || !canAsk} onClick={ask}>
            {busy ? '助教思考中…' : '发送回答，继续追问'}
          </button>
          {(history.length > 0 || draft.trim().length > 0) && (
            <button
              type="button"
              className="btn btn-sm"
              disabled={busy}
              onClick={() => {
                setHistory([]);
                setDraft('');
                setError('');
                clearOralSession(id, part);
              }}
            >
              清空本件口试记录
            </button>
          )}
        </div>
        {error && <p role="alert">{error}</p>}
      </details>

      <strong>离线辨析 · 哪一项描述的是 {part}？</strong>
      {options.map((key, i) => (
        <button
          key={key}
          type="button"
          className="study-option"
          disabled={right || attempts.includes(key)}
          aria-pressed={picked === key}
          onClick={() => {
            setPicked(key);
            if (key !== part) {
              const nextMissed = missedRounds.includes(index) ? missedRounds : [...missedRounds, index];
              setAttempts((prev) => [...prev, key]);
              setMissedRounds(nextMissed);
              // A reload after a miss should show a new set of choices, not the revealed answer.
              persist(queue, variation + 1, nextMissed, 'needs_correction');
              miss();
            } else if (queue.length === 1 && !attempts.length) {
              persist([], variation, [], 'passed');
              finish();
            } else if (status === 'idle') {
              persist(queue.slice(1), variation, missedRounds, 'attempted');
            } else if (!attempts.length) {
              const pending = missedRounds.filter(r=>r!==index);
              persist(queue.slice(1), variation, pending, pending.length?'needs_correction':'attempted');
            }
          }}
        >
          {String.fromCharCode(65 + i)}　{parts[key][field]}
        </button>
      ))}
      <div aria-live="polite">
        {picked &&
          (right ? (
            <p>
              选对了。{attempts.length ? '因本关曾误选，已排入后续换项复测。' : ''}对照依据　{parts[part][field]}
            </p>
          ) : (
            <p>
              这条描述属于 {picked}。先从 {part} 的{index ? '连接' : '工作状态'}重新推导，再选一次。
              <br />
              {index ? parts[part].nodes : parts[part].states}
            </p>
          ))}
      </div>
      {right && (
        <button
          type="button"
          className="btn btn-sm"
          disabled={busy}
          onClick={() => {
            const hadMiss = attempts.length > 0;
            const nextVar = hadMiss ? variation + 1 : variation;
            const nextQueue = [...queue.slice(1), ...(hadMiss ? [index] : [])];
            const nextMissed = hadMiss
              ? Array.from(new Set([...missedRounds, index]))
              : missedRounds.filter((r) => r !== index);
            const nextStatus: StudyAttemptStatus =
              nextQueue.length === 0 ? 'passed' : nextMissed.length > 0 ? 'needs_correction' : 'attempted';
            setVariation(nextVar);
            setQueue(nextQueue);
            setMissedRounds(nextMissed);
            setPicked('');
            setAttempts([]);
            setDraft('');
            setError('');
            persist(nextQueue, nextVar, nextMissed, nextStatus);
          }}
        >
          {queue.length === 1 && !attempts.length ? '完成追问' : '下一问'}
        </button>
      )}
    </div>
  );
}
