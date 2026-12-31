import React, { useEffect, useMemo, useRef, useState } from 'react';
import { screenedTutorText } from '../utils/engineeringCautions';
import {
  Bot,
  Check,
  Copy,
  ExternalLink,
  Globe,
  GripHorizontal,
  Loader2,
  MessageCircleQuestion,
  RotateCcw,
  Send,
  Settings2,
  Sparkles,
  Trash2,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  AI_PROVIDER_PRESETS,
  modeGuide, changeService, approvedPreset, isFreeOnlyPresetId,
  answerOfflineQuestion,
  askRemoteTutor,
  askRemoteTutorDetailed,
  buildCopyableHandoffPrompt,
  compareTutorReply,
  getWebSearchSupport,
  loadTutorConfig,
  resolveStudyContext,
  saveTutorConfig,
  type StudyContext,
  type TutorConfig,
  type TutorMessage,
} from '../utils/tutor';
import {
  clampTutorWindowRect,
  getDefaultTutorWindowRect,
  loadTutorWindowRect,
  moveTutorWindowRect,
  resizeTutorWindowRect,
  saveTutorWindowRect,
  type TutorResizeEdge,
  type TutorWindowRect,
} from '../utils/tutorWindow';
import {
  loadDrawerSessions,
  saveDrawerDraft,
  saveDrawerThread,
} from '../utils/aiSessionStore';

type WindowInteraction =
  | {
      kind: 'drag';
      pointerId: number;
      startX: number;
      startY: number;
      startRect: TutorWindowRect;
      moved: boolean;
    }
  | {
      kind: 'resize';
      edge: TutorResizeEdge;
      pointerId: number;
      startX: number;
      startY: number;
      startRect: TutorWindowRect;
      moved: boolean;
    };

const RESIZE_EDGES: { edge: TutorResizeEdge; label: string }[] = [
  { edge: 'n', label: '向上调整高度' },
  { edge: 's', label: '向下调整高度' },
  { edge: 'e', label: '向右调整宽度' },
  { edge: 'w', label: '向左调整宽度' },
  { edge: 'nw', label: '从左上角调整窗口大小' },
  { edge: 'ne', label: '从右上角调整窗口大小' },
  { edge: 'sw', label: '从左下角调整窗口大小' },
  { edge: 'se', label: '从右下角调整窗口大小' },
];

const SENIOR_TUTOR_PILLARS: { label: string; title: string; prompt: string }[] = [
  {
    label: '逐件精讲',
    title: '把每个电阻、电容、二极管与有源器件的存在原因与删掉后果逐个讲透',
    prompt: '请逐器件深度讲解本图：把每个电阻、电容、二极管和有源器件的连接节点、存在原因、删掉/开路/短路的后果逐一讲透。',
  },
  {
    label: '公式推导',
    title: '从物理原理推导公式，并解释每个参数的含义与单位',
    prompt: '请从物理原理开始推导本电路的核心公式，逐个解释公式中每个参数的物理含义、单位、适用前提并代入本页条件核对。',
  },
  {
    label: '故障证伪',
    title: '针对典型异常给出至少两种竞争假设并设计判别测法',
    prompt: '请做故障证伪训练：针对本电路一个典型异常，至少提出两种相互竞争的合理假设，再设计能区分两者的测点、参考点与判定门槛（不把推测当成已确认）。',
  },
  {
    label: '参数推演',
    title: '推演阻值、电容或电感增大和减小两个方向的影响',
    prompt: '请做参数变化推演：分别说明把关键电阻、电容或电感增大和减小后，对纹波、带宽、损耗、温升、稳定性与响应速度的影响及拐点。',
  },
  {
    label: '取舍与替代',
    title: '分析成本、性能、温升、可靠性及替代料复核边界',
    prompt: '请做工程设计取舍分析：围绕成本、性能、温升、可靠性评估本电路选型，并列出选替代料时必须核对的参数边界与拒用条件。',
  },
];

interface TutorDrawerProps {
  studyContext: StudyContext;
  pendingPrompt?: { id: number; text: string; previewOnly?: boolean } | null;
  onConsumePendingPrompt?: () => void;
}

export const TutorDrawer: React.FC<TutorDrawerProps> = ({
  studyContext,
  pendingPrompt,
  onConsumePendingPrompt,
}) => {
  const [open, setOpen] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [config, setConfig] = useState<TutorConfig>(() => loadTutorConfig());
  const resolvedCtx = useMemo(() => resolveStudyContext(studyContext), [studyContext]);
  // A refdes is local to its sheet. Keep drafts, replies and the history sent to the model local too,
  // persisted in device-local aiSessionStore so viewing schematics or reloading never wipes conversations.
  const topic = [studyContext.section, resolvedCtx.badge, resolvedCtx.title].join('|');
  const [drafts, setDrafts] = useState<Record<string,string>>(() => loadDrawerSessions().drafts);
  const input = drafts[topic] ?? '';
  const setInput = (text: string) => {
    setDrafts(prev => ({ ...prev, [topic]: text }));
    saveDrawerDraft(topic, text);
  };
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement>(null);
  const [loading, setLoading] = useState(false);
  const [testingConn, setTestingConn] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; msg: string } | null>(null);
  const [copiedHandoff, setCopiedHandoff] = useState(false);
  const [windowRect, setWindowRect] = useState<TutorWindowRect | null>(() => {
    if (typeof window === 'undefined') return null;
    return (
      loadTutorWindowRect(window.innerWidth, window.innerHeight) ??
      getDefaultTutorWindowRect(window.innerWidth, window.innerHeight)
    );
  });
  const [isCustomLayout, setIsCustomLayout] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return loadTutorWindowRect(window.innerWidth, window.innerHeight) !== null;
  });
  const [isInteracting, setIsInteracting] = useState(false);
  const [threads, setThreads] = useState<Record<string, TutorMessage[]>>(() => loadDrawerSessions().threads);
  const [welcome] = useState<TutorMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: '想读懂这张图，先跟着电流走一遍，再看每个器件改变了哪一个节点。可以从下方选问题，也可以直接输入位号追问。',
      sourceLabel: '硬件实战导师',
      createdAt: new Date().toISOString(),
    },
  ]);

  const messages = threads[topic] ?? welcome;
  const setMessages = (next: React.SetStateAction<TutorMessage[]>) => {
    setThreads(prev => {
      const updated = typeof next === 'function' ? next(prev[topic] ?? welcome) : next;
      saveDrawerThread(topic, updated);
      return { ...prev, [topic]: updated };
    });
  };

  const panelRef = useRef<HTMLElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const lastConsumedPromptId = useRef<number>(0);
  const interactionRef = useRef<WindowInteraction | null>(null);
  const latestRectRef = useRef<TutorWindowRect | null>(windowRect);
  const isCustomLayoutRef = useRef<boolean>(isCustomLayout);

  useEffect(() => {
    latestRectRef.current = windowRect;
  }, [windowRect]);

  useEffect(() => {
    isCustomLayoutRef.current = isCustomLayout;
  }, [isCustomLayout]);

  // Keep floating panel inside viewport on browser resize / iPad rotation and on open
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const syncRectToViewport = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      setWindowRect((prev) => {
        if (!isCustomLayoutRef.current || !prev) {
          return getDefaultTutorWindowRect(vw, vh);
        }
        return clampTutorWindowRect(prev, vw, vh);
      });
    };

    if (open) {
      syncRectToViewport();
    }

    window.addEventListener('resize', syncRectToViewport);
    return () => window.removeEventListener('resize', syncRectToViewport);
  }, [open]);

  const getStartRect = (): TutorWindowRect => {
    if (latestRectRef.current) return latestRectRef.current;
    if (panelRef.current) {
      const domRect = panelRef.current.getBoundingClientRect();
      return {
        x: Math.round(domRect.left),
        y: Math.round(domRect.top),
        width: Math.round(domRect.width),
        height: Math.round(domRect.height),
      };
    }
    return getDefaultTutorWindowRect(window.innerWidth, window.innerHeight);
  };

  const handleResetWindow = () => {
    if (typeof window === 'undefined') return;
    const defRect = getDefaultTutorWindowRect(window.innerWidth, window.innerHeight);
    saveTutorWindowRect(null);
    setIsCustomLayout(false);
    isCustomLayoutRef.current = false;
    setWindowRect(defRect);
    latestRectRef.current = defRect;
  };

  const handleDragStart = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if ((e.target as HTMLElement).closest('button, input, textarea, select, a')) return;
    e.preventDefault();
    const startRect = getStartRect();
    interactionRef.current = {
      kind: 'drag',
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startRect,
      moved: false,
    };
    setIsInteracting(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore environments without pointer capture
    }
  };

  const handleResizeStart = (edge: TutorResizeEdge) => (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const startRect = getStartRect();
    interactionRef.current = {
      kind: 'resize',
      edge,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startRect,
      moved: false,
    };
    setIsInteracting(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore environments without pointer capture
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const active = interactionRef.current;
    if (!active || active.pointerId !== e.pointerId) return;
    const dx = e.clientX - active.startX;
    const dy = e.clientY - active.startY;
    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
      active.moved = true;
    }
    const nextRect =
      active.kind === 'drag'
        ? moveTutorWindowRect(active.startRect, dx, dy, window.innerWidth, window.innerHeight)
        : resizeTutorWindowRect(
            active.startRect,
            active.edge,
            dx,
            dy,
            window.innerWidth,
            window.innerHeight
          );
    latestRectRef.current = nextRect;
    setWindowRect(nextRect);
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const active = interactionRef.current;
    if (!active || active.pointerId !== e.pointerId) return;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
    if (active.moved && latestRectRef.current) {
      saveTutorWindowRect(latestRectRef.current);
      setIsCustomLayout(true);
      isCustomLayoutRef.current = true;
    }
    interactionRef.current = null;
    setIsInteracting(false);
  };

  useEffect(() => {
    const panel = scrollRef.current;
    if (!open || !panel) return;
    // A whole schematic explanation can span many screens. Land on the start of the answer.
    const rows = panel.querySelectorAll('.tutor-msg');
    const last = rows[rows.length - 1];
    panel.scrollTop = last
      ? panel.scrollTop + last.getBoundingClientRect().top - panel.getBoundingClientRect().top - 12
      : 0;
  }, [topic, messages, open, loading, showSettings]);

  useEffect(() => {
    if (loading || !pendingPrompt || pendingPrompt.id === lastConsumedPromptId.current) return;
    lastConsumedPromptId.current = pendingPrompt.id;
    setOpen(true);
    setShowSettings(false);
    if (pendingPrompt.previewOnly) {
      setDrafts((prev) => ({ ...prev, [topic]: pendingPrompt.text }));
      saveDrawerDraft(topic, pendingPrompt.text);
      onConsumePendingPrompt?.();
      setTimeout(() => inputRef.current?.focus(), 30);
      return;
    }
    void handleSend(pendingPrompt.text);
    onConsumePendingPrompt?.();
  }, [pendingPrompt, loading, topic]);

  const isLiveAiEnabled = config.provider !== 'offline' && config.apiKey.trim().length > 0;
  const webSearchSupport = useMemo(() => getWebSearchSupport(config), [config]);
  const webSearchActive = Boolean(config.webSearch) && webSearchSupport.supported;

  const updateConfig = (next: TutorConfig) => {
    const isolated=changeService(config,next);
    setConfig(isolated);
    saveTutorConfig(isolated);
    setTestResult(null);
  };

  const activePreset = useMemo(
    () =>
      AI_PROVIDER_PRESETS.find(
        (p) =>
          p.provider === config.provider &&
          p.baseUrl === config.baseUrl &&
          p.model === config.model
      ) ??
      AI_PROVIDER_PRESETS.find(
        (p) => p.provider === config.provider && p.baseUrl === config.baseUrl
      ) ??
      null,
    [config]
  );

  const handleTestConnection = async () => {
    if (testingConn) return;
    setTestingConn(true);
    setTestResult(null);
    try {
      await askRemoteTutor('请只回复四个字：连接成功', [], studyContext, { ...config, webSearch: false });
      setTestResult({
        ok: true,
        msg: `连接成功！已接通 ${config.model}${webSearchActive ? `（已启用${webSearchSupport.label}）` : ''}，可以返回直接提问。`,
      });
    } catch (err) {
      setTestResult({
        ok: false,
        msg: err instanceof Error ? err.message : '连接测试失败，请检查 Key 或切换预设。',
      });
    } finally {
      setTestingConn(false);
    }
  };

  const lastQuestion = [...messages].reverse().find(m => m.role === 'user')?.text ?? '';
  const contextualQuestion = (text: string) => {
    const q = text.trim();
    const options = resolvedCtx.partOptions;
    if (!options?.length || !/它|这[个颗只]|那[个颗只]|^那.{0,3}(去掉|拆掉|换成|改成|短路|开路)/.test(q)) return q;
    const hasTarget = (src: string, target: string) => {
      if (/[\u4e00-\u9fff]/.test(target)) return src.includes(target);
      const escaped = target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return new RegExp(`(?:^|[^A-Za-z0-9_])${escaped}(?=$|[^A-Za-z0-9_])`, 'i').test(src);
    };
    const refToken = /\b(?:[A-Za-z]{1,5}_[A-Za-z0-9_]+|[A-Za-z]{1,5}\d+[A-Za-z]?)\b/g;
    if (options.some((p) => hasTarget(q, p.target)) || refToken.test(q)) return q;
    const prevTargets = [...new Set(options.filter((p) => hasTarget(lastQuestion, p.target)).map((p) => p.target))];
    const prevRefs = prevTargets.length ? prevTargets : [...new Set(lastQuestion.match(refToken) ?? [])];
    return prevRefs.length === 1 ? '关于 ' + prevRefs[0] + '，' + q : q;
  };

  const handleSend = async (rawQuestion?: string) => {
    const q = (rawQuestion ?? contextualQuestion(input)).trim();
    if (!q || loading) return;

    const userMsg: TutorMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: q,
      createdAt: new Date().toISOString(),
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    if (!rawQuestion) setInput('');

    if (!isLiveAiEnabled) {
      const answer = answerOfflineQuestion(q, studyContext);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now() + 1}`,
          role: 'assistant',
          text: answer,
          sourceLabel: '离线知识库助教',
          createdAt: new Date().toISOString(),
        },
      ]);
      return;
    }

    setLoading(true);
    try {
      const result = await askRemoteTutorDetailed(q, messages, studyContext, config);
      const shown = screenedTutorText(result.text);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now() + 1}`,
          role: 'assistant',
          text: shown,
          sources: result.sources,
          comparison: compareTutorReply(q, shown, studyContext),
          sourceLabel: `AI 导师 · ${config.model}${result.searched ? ' · 已联网' : ''}`,
          createdAt: new Date().toISOString(),
        },
      ]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '请求大模型接口失败';
      const fallback = answerOfflineQuestion(q, studyContext);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now() + 1}`,
          role: 'assistant',
          text: `⚠️ 在线 AI 接口调用失败（${msg}）。\n已自动切回离线知识库先为你解答：\n\n${fallback}`,
          sourceLabel: '离线兜底解答',
          createdAt: new Date().toISOString(),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleCopyHandoff = async () => {
    const text = buildCopyableHandoffPrompt(contextualQuestion(input) || lastQuestion, studyContext, config.depth);
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopiedHandoff(true);
      setTimeout(() => setCopiedHandoff(false), 2200);
    } catch {
      setCopiedHandoff(false);
    }
  };

  return (
    <>
      {/* Floating Launcher Button */}
      {!open && (
        <button
          type="button"
          className="tutor-fab"
          onClick={() => setOpen(true)}
          aria-label="打开随身硬件助教问答窗"
        >
          <MessageCircleQuestion size={20} />
          <span className="tutor-fab-label">哪里不懂问我</span>
        </button>
      )}

      {/* Draggable & Resizable Floating Q&A Window */}
      {open && (
        <section
          ref={panelRef}
          className={`tutor-panel${isInteracting ? ' tutor-panel-interacting' : ''}`}
          style={
            windowRect
              ? {
                  left: `${windowRect.x}px`,
                  top: `${windowRect.y}px`,
                  width: `${windowRect.width}px`,
                  height: `${windowRect.height}px`,
                  right: 'auto',
                  bottom: 'auto',
                  maxWidth: 'none',
                }
              : undefined
          }
          role="dialog"
          aria-label="随身硬件助教问答窗"
        >
          {/* 8-way Edge & Corner Resize Handles */}
          {RESIZE_EDGES.map(({ edge, label }) => (
            <div
              key={edge}
              className={`tutor-resize-handle tutor-resize-${edge}`}
              role="presentation"
              title={label}
              onPointerDown={handleResizeStart(edge)}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerEnd}
              onPointerCancel={handlePointerEnd}
            />
          ))}

          {/* Draggable Header */}
          <div
            className={`tutor-header tutor-header-draggable${isInteracting ? ' dragging' : ''}`}
            title="按住拖动窗口位置（双击恢复默认位置）"
            onPointerDown={handleDragStart}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
            onDoubleClick={(e) => {
              if ((e.target as HTMLElement).closest('button')) return;
              handleResetWindow();
            }}
          >
            <div className="flex-row" style={{ gap: '8px', minWidth: 0, flex: 1 }}>
              <span className="tutor-drag-grip" aria-hidden="true">
                <GripHorizontal size={15} />
              </span>
              <span className="sidebar-brand-icon" style={{ width: '30px', height: '30px' }}>
                <Bot size={16} />
              </span>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div className="flex-row" style={{ gap: '6px' }}>
                  <span style={{ fontWeight: 700, fontSize: '13.5px', whiteSpace: 'nowrap' }}>
                    随身硬件助教
                  </span>
                  {(!windowRect || windowRect.width >= 410) && (
                    <span className="tutor-drag-hint">可拖动</span>
                  )}
                </div>
                <div className="flex-row" style={{ gap: '5px', fontSize: '11px', color: 'var(--muted)' }}>
                  {isLiveAiEnabled ? (
                    <>
                      <Wifi size={11} className="text-green" style={{ flexShrink: 0 }} />
                      <span className="text-green" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        AI 已接入 · {config.model}{webSearchActive ? ' · 联网开' : ''}
                      </span>
                    </>
                  ) : (
                    <>
                      <WifiOff size={11} className="text-accent" style={{ flexShrink: 0 }} />
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        离线助教 · 按课件讲解
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="flex-row" style={{ gap: '2px', flexShrink: 0 }}>
              {isCustomLayout && (
                <button
                  type="button"
                  className="btn btn-sm btn-ghost tutor-header-btn"
                  onClick={handleResetWindow}
                  title="复位默认位置与大小"
                  aria-label="复位问答窗口位置"
                >
                  <RotateCcw size={14} />
                </button>
              )}
              <button
                type="button"
                className={`btn btn-sm tutor-header-btn ${showSettings ? 'btn-primary' : 'btn-ghost'}`}
                onClick={() => setShowSettings((prev) => !prev)}
                title="配置 AI API Key"
                aria-label="配置大模型 API"
              >
                <Settings2 size={15} />
              </button>
              <button
                type="button"
                className="btn btn-sm btn-ghost tutor-header-btn"
                onClick={() =>
                  setMessages([
                    {
                      id: `clear-${Date.now()}`,
                      role: 'assistant',
                      text: `对话已清空。当前已自动锁定：${resolvedCtx.title}，直接问你没看懂的地方吧！`,
                      sourceLabel: isLiveAiEnabled ? `AI · ${config.model}` : '离线助教',
                      createdAt: new Date().toISOString(),
                    },
                  ])
                }
                title="清空对话"
                aria-label="清空对话"
                disabled={loading}
              >
                <Trash2 size={14} />
              </button>
              <button
                type="button"
                className="btn btn-sm btn-ghost tutor-header-btn"
                onClick={() => setOpen(false)}
                aria-label="收起问答窗口"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {/* Live Study Context Strip + Depth Toggle */}
          <div className="tutor-context-bar">
            <span className="badge badge-accent">{resolvedCtx.badge}</span>
            <span
              style={{
                fontSize: '12px',
                color: 'var(--text)',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                flex: '1 1 96px',
                minWidth: '96px',
              }}
            >
              {resolvedCtx.title}
            </span>
            {isLiveAiEnabled && (
              <div className="flex-row" style={{ gap: '6px', flexShrink: 0 }}>
                {webSearchSupport.supported ? (
                  <button
                    type="button"
                    className={`tutor-web-btn${webSearchActive ? ' active' : ''}`}
                    aria-pressed={webSearchActive}
                    aria-label="切换实时联网搜索"
                    title={webSearchSupport.hint}
                    disabled={!!config.freeOnly}
                    onClick={() => updateConfig({ ...config, webSearch: !config.webSearch })}
                  >
                    <Globe size={11} />
                    <span>{webSearchActive ? '联网: 开' : '联网: 关'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    className="tutor-web-btn unsupported"
                    aria-label="查看可联网模型设置"
                    title={webSearchSupport.hint}
                    onClick={() => setShowSettings(true)}
                  >
                    <Globe size={11} />
                    <span>不可联网(切预设)</span>
                  </button>
                )}
                <div className="tutor-depth-toggle" role="group" aria-label="讲解深度切换">
                  <button
                    type="button"
                    className={`tutor-depth-btn ${(config.depth ?? 'practical') === 'practical' ? 'active' : ''}`}
                    onClick={() => updateConfig({ ...config, depth: 'practical' })}
                    title="透彻拆解工作原理、每个器件作用、删掉后果与排查要点（推荐）"
                  >
                    原理拆解
                  </button>
                  <button
                    type="button"
                    className={`tutor-depth-btn ${config.depth === 'deep' ? 'active' : ''}`}
                    onClick={() => updateConfig({ ...config, depth: 'deep' })}
                    title="深挖底层物理机理、临界边界、寄生参数与失效机制"
                  >
                    深度机理
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Settings Sub-Panel */}
          {showSettings ? (
            <div className="tutor-body stack-md">
              <div className="callout callout-green" style={{ fontSize: '12px' }}>
                安全说明：你的 API Key 仅保存在当前设备浏览器本地，绝不上传 GitHub，也不会混入「导出进度 JSON」文件中。
              </div>

              <div className="field">
                <span className="field-label">问答模式选择</span>
                <div className="flex-row flex-wrap" style={{ gap: '6px' }}>
                  <button
                    type="button"
                    className={`btn btn-sm ${config.provider === 'offline' ? 'btn-primary' : ''}`}
                    onClick={() => updateConfig({ ...config, provider: 'offline' })}
                  >
                    离线助教（免 Key）
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${config.provider === 'openai-compat' ? 'btn-primary' : ''}`}
                    onClick={() => updateConfig(config.baseUrl.includes('generativelanguage.googleapis.com') ? {...config,provider:'openai-compat',model:'Qwen/Qwen3-8B',baseUrl:'https://api.siliconflow.cn/v1',webSearch:false} : { ...config, provider: 'openai-compat' })}
                  >
                    国内直连 / OpenAI 兼容
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${config.provider === 'gemini' ? 'btn-primary' : ''}`}
                    onClick={() =>
                      updateConfig({
                        ...config,
                        provider: 'gemini',
                        baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
                        model: config.model.includes('gemini') ? config.model : 'gemini-flash-latest',
                        webSearch: false,
                      })
                    }
                  >
                    Google Gemini
                  </button>
                </div>
              </div>

              {config.provider !== 'offline' && (
                <>
                  <div className="stack-sm">
                    <label className="field">随身导师方式
                      <select aria-label="随身导师方式" className="input" value={config.tutorMode??''} onChange={e=>updateConfig({...config,tutorMode:e.target.value})}>
                        <option value="">按课程自动选择</option>
                        {modeGuide.map(([mode])=><option key={mode}>{mode}</option>)}
                      </select>
                    </label>
                    <small>专项口试、方案复核与面试训练保留各自规则。更换接口地址会清空原密钥，请使用对应平台的密钥。</small>
                    <label><input type="checkbox" checked={!!config.freeOnly} onChange={e=>updateConfig({...config,freeOnly:e.target.checked,webSearch:false})}/> 费用保护 · 仅限指定 Flash 和千问预设，禁用联网搜索</label>
                    <small>{config.freeOnly?(approvedPreset(config)?'允许此预设。':'当前请求会被拦截，请选下方智谱 Flash 或硅基千问。'):'使用在线模型可能消耗额度。'}价格和免费资格以服务商实际账户为准。随身问答失败回到离线课件，不自动调用其他付费服务。</small>
                  </div>
                  <div className="stack-sm">
                    <span className="field-label">快捷服务预设（点一下自动填地址与模型）</span>
                    <div className="flex-row flex-wrap" style={{ gap: '6px' }}>
                      {AI_PROVIDER_PRESETS.map((preset) => {
                        const isSelected = activePreset?.id === preset.id;
                        const blockedByFreeOnly = Boolean(config.freeOnly) && !isFreeOnlyPresetId(preset.id);
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            className={`btn btn-sm ${isSelected ? 'btn-primary' : ''}`}
                            disabled={blockedByFreeOnly}
                            title={
                              blockedByFreeOnly
                                ? '已开启费用保护：仅开放智谱 Flash 与硅基千问预设（防止误切换清空当前密钥）'
                                : preset.label
                            }
                            onClick={() =>
                              updateConfig({
                                ...config,
                                provider: preset.provider,
                                baseUrl: preset.baseUrl,
                                model: preset.model,
                                webSearch: false,
                              })
                            }
                          >
                            {preset.shortLabel}
                          </button>
                        );
                      })}
                    </div>
                    {activePreset && (
                      <div className="callout callout-accent" style={{ fontSize: '12px' }}>
                        {activePreset.hint}
                      </div>
                    )}
                  </div>

                  <label className="field">
                    <span className="field-label">API Key（仅存本机）</span>
                    <input
                      type="password"
                      className="input mono"
                      value={config.apiKey}
                      onChange={(e) => updateConfig({ ...config, apiKey: e.target.value })}
                      placeholder={config.provider === 'gemini' ? 'AIzaSy...' : 'sk-...'}
                    />
                  </label>

                  <label className="field">
                    <span className="field-label">模型名称（Model）</span>
                    <input
                      type="text"
                      className="input mono"
                      value={config.model}
                      onChange={(e) => updateConfig({ ...config, model: e.target.value })}
                    />
                  </label>

                  <label className="field">
                    <span className="field-label">接口地址（Base URL）</span>
                    <input
                      type="text"
                      className="input mono"
                      value={config.baseUrl}
                      onChange={(e) => updateConfig({ ...config, baseUrl: e.target.value })}
                    />
                  </label>

                  <div className="field">
                    <span className="field-label">实时联网搜索（查标准 / 数据手册 / 引脚表）</span>
                    {webSearchSupport.supported ? (
                      <div className="stack-sm">
                        <button
                          type="button"
                          className={`btn btn-sm ${webSearchActive ? 'btn-success' : ''}`}
                          aria-pressed={webSearchActive}
                          disabled={!!config.freeOnly}
                          onClick={() => updateConfig({ ...config, webSearch: !config.webSearch })}
                        >
                          <Globe size={13} />
                          <span>
                            {webSearchActive
                              ? `已开启：${webSearchSupport.label}（点击关闭）`
                              : `未开启：点击启用 ${webSearchSupport.label}`}
                          </span>
                        </button>
                        <div className="text-muted" style={{ fontSize: '11.5px', lineHeight: 1.55 }}>
                          {webSearchSupport.hint}
                        </div>
                      </div>
                    ) : (
                      <div className="callout callout-amber stack-sm" style={{ fontSize: '12px' }}>
                        <div>{webSearchSupport.hint}</div>
                        <div className="flex-row flex-wrap" style={{ gap: '6px' }}>
                          {AI_PROVIDER_PRESETS.filter((p) => p.id === 'gemini' || p.id === 'openrouter-ds').map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              className="btn btn-sm"
                              disabled={!!config.freeOnly}
                              onClick={() =>
                                updateConfig({
                                  ...config,
                                  provider: p.provider,
                                  baseUrl: p.baseUrl,
                                  model: p.model,
                                  webSearch: true,
                                })
                              }
                            >
                              <Globe size={12} />
                              <span>切到 {p.shortLabel}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {testResult && (
                    <div
                      className={`callout ${testResult.ok ? 'callout-green' : 'callout-red'}`}
                      style={{ fontSize: '12px' }}
                    >
                      {testResult.msg}
                    </div>
                  )}
                </>
              )}

              <div className="flex-row flex-wrap" style={{ gap: '8px' }}>
                {config.provider !== 'offline' && (
                  <button
                    type="button"
                    className="btn"
                    disabled={testingConn || !config.apiKey.trim()}
                    onClick={handleTestConnection}
                  >
                    {testingConn ? <Loader2 size={14} /> : <Wifi size={14} />}
                    <span>{testingConn ? '测试中…' : '测试连接'}</span>
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ flex: 1 }}
                  onClick={() => setShowSettings(false)}
                >
                  <Sparkles size={15} />
                  <span>保存并返回提问</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Messages Stream */}
              <div ref={scrollRef} className="tutor-body stack-sm">
                {messages.map((m) => (
                  <div key={m.id} className={`tutor-msg ${m.role}`}>
                    {m.sourceLabel && (
                      <div style={{ fontSize: '10.5px', color: 'var(--muted)', marginBottom: '5px' }}>
                        {m.sourceLabel}
                      </div>
                    )}
                    <div className="tutor-msg-content">
                      {m.text.split('\n\n').map((block, bi) => {
                        const lines = block.split('\n');
                        const first = lines[0] ?? '';
                        const isSectionLead = /^(📌|🧩|🔍|💡|⚠️|📐|🎯|🔧|⚙️|【)/.test(first);
                        if (isSectionLead && lines.length > 1) {
                          return (
                            <div key={bi} className="tutor-block">
                              <div className="tutor-block-head">{first}</div>
                              <div className="tutor-block-body">{lines.slice(1).join('\n')}</div>
                            </div>
                          );
                        }
                        return (
                          <div
                            key={bi}
                            className={`tutor-block ${isSectionLead ? 'tutor-block-head' : ''}`}
                          >
                            {block}
                          </div>
                        );
                      })}
                      {m.sources && m.sources.length > 0 && (
                        <div className="tutor-sources">
                          <div className="tutor-sources-head">
                            <Globe size={11} />
                            <span>联网参考来源</span>
                          </div>
                          <div className="tutor-sources-list">
                            {m.sources.map((src) => (
                              <a
                                key={src.url}
                                href={src.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="tutor-source-link"
                              >
                                <ExternalLink size={11} style={{ flexShrink: 0 }} />
                                <span>{src.title}</span>
                              </a>
                            ))}
                          </div>
                        </div>
                      )}
                      {m.comparison && (
                        <details className="tutor-comparison">
                          <summary>{m.comparison.label}</summary>
                          {m.comparison.text}
                        </details>
                      )}
                    </div>
                  </div>
                ))}

                {loading && (
                  <div className="tutor-msg assistant flex-row" style={{ gap: '8px' }}>
                    <Loader2 size={15} className="text-accent" />
                    <span>
                      {config.depth === 'deep'
                        ? '正在深挖底层物理机理与边界条件…'
                        : '正在透彻拆解工作原理与器件作用…'}
                    </span>
                  </div>
                )}

                {/* Contextual Quick-Ask or Engineering Follow-up Chips */}
                <div className="stack-sm" style={{ paddingTop: '6px' }}>
                  <div style={{ fontSize: '11px', color: 'var(--muted)' }}>
                    {messages.length > 1 ? '继续深挖（点一下就行）：' : '点一下直接问：'}
                  </div>
                  <div className="flex-row flex-wrap" style={{ gap: '6px' }}>
                    {resolvedCtx.quickPrompts.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        className="tutor-chip"
                        disabled={loading}
                        onClick={() => handleSend(prompt)}
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Input & Handoff Footer */}
              <div className="tutor-footer">
                {['circuits', 'composite', 'projects', 'simulations', 'senior', 'labs'].includes(studyContext.section) && (
                  <div className="tutor-pillars" role="group" aria-label="高级工程师 5 维精讲">
                    {SENIOR_TUTOR_PILLARS.map((pillar) => (
                      <button
                        key={pillar.label}
                        type="button"
                        className="tutor-pillar-btn"
                        title={pillar.title}
                        disabled={loading}
                        onClick={() => handleSend(pillar.prompt)}
                      >
                        {pillar.label}
                      </button>
                    ))}
                  </div>
                )}
                {!!resolvedCtx.partOptions?.length && (
                  <div className="tutor-parts">
                    <button
                      type="button"
                      className="btn btn-sm"
                      disabled={loading}
                      onClick={() => handleSend(resolvedCtx.quickPrompts[0])}
                    >
                      逐件讲全图
                    </button>
                    <select
                      aria-label="选择要讲解的器件"
                      className="input"
                      value=""
                      disabled={loading}
                      onChange={e => {
                        const target = e.target.value;
                        if (!target) return;
                        setInput('请讲清 ' + target + ' 的作用、取值、删掉的后果和测法。');
                        inputRef.current?.focus();
                      }}
                    >
                      <option value="" disabled>选一个器件填入问题</option>
                      {resolvedCtx.partOptions.map(p =>
                        <option key={p.target} value={p.target}>{p.label}</option>
                      )}
                    </select>
                  </div>
                )}
                {input.includes('\n') && (
                  <div
                    role="status"
                    style={{
                      fontSize: '11.5px',
                      color: 'var(--accent)',
                      marginBottom: '6px',
                      lineHeight: 1.45,
                    }}
                  >
                    已生成审图请求草稿（不会自动外发）。可核对或删改后点右侧发送，或点下方复制带上下文提问。
                  </div>
                )}
                <form
                  className="flex-row"
                  style={{ gap: '8px', alignItems: input.includes('\n') ? 'flex-end' : 'center' }}
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSend();
                  }}
                >
                  {input.includes('\n') ? (
                    <textarea
                      rows={5}
                      className="input"
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      ref={inputRef as React.RefObject<HTMLTextAreaElement>}
                      aria-label="向助教提问"
                      style={{ resize: 'vertical', fontSize: '12.5px', lineHeight: 1.45 }}
                    />
                  ) : (
                    <input
                      type="text"
                      className="input"
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      ref={inputRef as React.RefObject<HTMLInputElement>}
                      aria-label="向助教提问"
                      placeholder="例如，去掉这颗电阻会怎样？"
                    />
                  )}
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={loading || !input.trim()}
                    aria-label="发送问题"
                  >
                    <Send size={15} />
                  </button>
                </form>

                <div className="flex-between flex-wrap" style={{ marginTop: '8px', gap: '6px' }}>
                  <span style={{ fontSize: '11px', color: 'var(--muted)' }}>
                    附本页资料和讲解要求
                  </span>
                  <button
                    type="button"
                    className={`btn btn-sm ${copiedHandoff ? 'btn-success' : ''}`}
                    onClick={handleCopyHandoff}
                  >
                    {copiedHandoff ? <Check size={12} /> : <Copy size={12} />}
                    <span>{copiedHandoff ? '已复制，粘贴到对话即可' : '复制带上下文提问'}</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
      )}
    </>
  );
};
