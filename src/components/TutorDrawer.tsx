import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  Check,
  Copy,
  Loader2,
  MessageCircleQuestion,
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
  answerOfflineQuestion,
  askRemoteTutor,
  buildCopyableHandoffPrompt,
  loadTutorConfig,
  resolveStudyContext,
  saveTutorConfig,
  type StudyContext,
  type TutorConfig,
  type TutorMessage,
} from '../utils/tutor';

interface TutorDrawerProps {
  studyContext: StudyContext;
  pendingPrompt?: { id: number; text: string } | null;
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
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [testingConn, setTestingConn] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; msg: string } | null>(null);
  const [copiedHandoff, setCopiedHandoff] = useState(false);
  const [messages, setMessages] = useState<TutorMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: '你好！我已经同步了你当前在看的电路/课程。\n直接点下面问题，或打字问我——我会用 3 句大白话讲清楚，绝不啰嗦！',
      sourceLabel: '极简白话助教',
      createdAt: new Date().toISOString(),
    },
  ]);

  const scrollRef = useRef<HTMLDivElement>(null);
  const lastConsumedPromptId = useRef<number>(0);
  const resolvedCtx = useMemo(() => resolveStudyContext(studyContext), [studyContext]);

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open, loading]);

  useEffect(() => {
    if (!pendingPrompt || pendingPrompt.id === lastConsumedPromptId.current) return;
    lastConsumedPromptId.current = pendingPrompt.id;
    setOpen(true);
    setShowSettings(false);
    void handleSend(pendingPrompt.text);
    onConsumePendingPrompt?.();
  }, [pendingPrompt]);

  const isLiveAiEnabled = config.provider !== 'offline' && config.apiKey.trim().length > 0;

  const updateConfig = (next: TutorConfig) => {
    setConfig(next);
    saveTutorConfig(next);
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
      await askRemoteTutor('请只回复四个字：连接成功', [], studyContext, config);
      setTestResult({ ok: true, msg: `连接成功！已接通 ${config.model}，可以返回直接提问。` });
    } catch (err) {
      setTestResult({
        ok: false,
        msg: err instanceof Error ? err.message : '连接测试失败，请检查 Key 或切换预设。',
      });
    } finally {
      setTestingConn(false);
    }
  };

  const handleSend = async (rawQuestion?: string) => {
    const q = (rawQuestion ?? input).trim();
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
      const reply = await askRemoteTutor(q, messages, studyContext, config);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now() + 1}`,
          role: 'assistant',
          text: reply,
          sourceLabel: `AI 导师 · ${config.model}`,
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
    const lastUserMsg = [...messages].reverse().find((m) => m.role === 'user')?.text ?? '';
    const text = buildCopyableHandoffPrompt(input.trim() || lastUserMsg, studyContext);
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
          <span>哪里不懂问我</span>
        </button>
      )}

      {/* Slide-up Q&A Drawer Panel */}
      {open && (
        <section
          className="tutor-panel"
          role="dialog"
          aria-label="随身硬件助教问答窗"
        >
          {/* Header */}
          <div className="tutor-header">
            <div className="flex-row" style={{ gap: '8px', minWidth: 0 }}>
              <span className="sidebar-brand-icon" style={{ width: '30px', height: '30px' }}>
                <Bot size={16} />
              </span>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: '13.5px' }}>随身硬件助教</div>
                <div className="flex-row" style={{ gap: '5px', fontSize: '11px', color: 'var(--muted)' }}>
                  {isLiveAiEnabled ? (
                    <>
                      <Wifi size={11} className="text-green" />
                      <span className="text-green">AI 已接入 · {config.model}</span>
                    </>
                  ) : (
                    <>
                      <WifiOff size={11} className="text-accent" />
                      <span>离线白话助教（点 ⚙ 可接真 AI）</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="flex-row" style={{ gap: '4px' }}>
              <button
                type="button"
                className={`btn btn-sm ${showSettings ? 'btn-primary' : 'btn-ghost'}`}
                onClick={() => setShowSettings((prev) => !prev)}
                title="配置 AI API Key"
                aria-label="配置大模型 API"
              >
                <Settings2 size={15} />
              </button>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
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
              >
                <Trash2 size={14} />
              </button>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => setOpen(false)}
                aria-label="收起问答窗口"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {/* Live Study Context Strip */}
          <div className="tutor-context-bar">
            <span className="badge badge-accent">{resolvedCtx.badge}</span>
            <span
              style={{
                fontSize: '12px',
                color: 'var(--text)',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                flex: 1,
              }}
            >
              {resolvedCtx.title}
            </span>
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
                    onClick={() => updateConfig({ ...config, provider: 'openai-compat' })}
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
                    <span className="field-label">快捷服务预设（点一下自动填地址与模型）</span>
                    <div className="flex-row flex-wrap" style={{ gap: '6px' }}>
                      {AI_PROVIDER_PRESETS.map((preset) => {
                        const isSelected = activePreset?.id === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            className={`btn btn-sm ${isSelected ? 'btn-primary' : ''}`}
                            onClick={() =>
                              updateConfig({
                                ...config,
                                provider: preset.provider,
                                baseUrl: preset.baseUrl,
                                model: preset.model,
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
                        const isSectionLead = /^(📌|🔍|💡|⚠️|📐|🎯)/.test(first);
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
                    </div>
                  </div>
                ))}

                {loading && (
                  <div className="tutor-msg assistant flex-row" style={{ gap: '8px' }}>
                    <Loader2 size={15} className="text-accent" />
                    <span>正在整理 3 句大白话回答…</span>
                  </div>
                )}

                {/* Contextual Quick-Ask or Beginner Follow-up Chips */}
                <div className="stack-sm" style={{ paddingTop: '6px' }}>
                  <div style={{ fontSize: '11px', color: 'var(--muted)' }}>
                    {messages.length > 1 ? '继续追问（点一下就行）：' : '点一下直接问：'}
                  </div>
                  <div className="flex-row flex-wrap" style={{ gap: '6px' }}>
                    {(messages.length > 1
                      ? [
                          '还是没懂，换个更简单的比喻',
                          '举个具体数值例子',
                          '画错会烧板吗？',
                          ...resolvedCtx.quickPrompts.slice(0, 1),
                        ]
                      : resolvedCtx.quickPrompts
                    ).map((prompt) => (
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
                <form
                  className="flex-row"
                  style={{ gap: '8px' }}
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSend();
                  }}
                >
                  <input
                    type="text"
                    className="input"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="输入不懂的地方，比如：为什么这里要加10k电阻？"
                  />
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
                    想直接来 Antigravity 问我？
                  </span>
                  <button
                    type="button"
                    className={`btn btn-sm ${copiedHandoff ? 'btn-success' : ''}`}
                    onClick={handleCopyHandoff}
                  >
                    {copiedHandoff ? <Check size={12} /> : <Copy size={12} />}
                    <span>{copiedHandoff ? '已复制，可粘回对话发我' : '复制带上下文提问'}</span>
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
