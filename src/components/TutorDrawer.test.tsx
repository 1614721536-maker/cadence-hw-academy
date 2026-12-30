// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { TutorDrawer } from './TutorDrawer';
import { loadTutorConfig } from '../utils/tutor';
import { TUTOR_WINDOW_STORAGE_KEY } from '../utils/tutorWindow';

// Enable React act() environment flag for jsdom
(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function firePointer(
  target: EventTarget,
  type: string,
  init: { clientX: number; clientY: number; pointerId?: number; button?: number }
) {
  const evt = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX: init.clientX,
    clientY: init.clientY,
    button: init.button ?? 0,
  });
  Object.defineProperty(evt, 'pointerId', { value: init.pointerId ?? 1 });
  Object.defineProperty(evt, 'pointerType', { value: 'mouse' });
  target.dispatchEvent(evt);
}

describe('TutorDrawer drag, resize, and reset interactions', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    localStorage.clear();
    localStorage.removeItem(TUTOR_WINDOW_STORAGE_KEY);
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1440 });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 900 });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it('opens, drags by header, resizes from west edge, persists layout, and resets cleanly', () => {
    act(() => {
      root.render(
        <TutorDrawer
          studyContext={{
            section: 'circuits',
            lessonId: 's0-1',
            circuitBlockId: 'pmos-reverse',
            projectId: 'proj-l0',
          }}
        />
      );
    });

    // Open via FAB
    const fab = container.querySelector('.tutor-fab') as HTMLButtonElement;
    expect(fab).not.toBeNull();
    act(() => {
      fab.click();
    });

    const panel = container.querySelector('.tutor-panel') as HTMLElement;
    const header = container.querySelector('.tutor-header-draggable') as HTMLElement;
    expect(panel).not.toBeNull();
    expect(header).not.toBeNull();

    const initialLeft = parseInt(panel.style.left, 10);
    const initialTop = parseInt(panel.style.top, 10);
    const initialWidth = parseInt(panel.style.width, 10);

    // Drag header left by 200px and up by 80px
    act(() => {
      firePointer(header, 'pointerdown', { clientX: 1000, clientY: 200 });
      firePointer(header, 'pointermove', { clientX: 800, clientY: 120 });
      firePointer(header, 'pointerup', { clientX: 800, clientY: 120 });
    });

    expect(parseInt(panel.style.left, 10)).toBe(initialLeft - 200);
    expect(parseInt(panel.style.top, 10)).toBe(initialTop - 80);
    expect(localStorage.getItem(TUTOR_WINDOW_STORAGE_KEY)).not.toBeNull();

    // Reset button appears after custom move
    const resetBtn = container.querySelector(
      'button[aria-label="复位问答窗口位置"]'
    ) as HTMLButtonElement;
    expect(resetBtn).not.toBeNull();

    // Resize from west edge (+60px narrows width by 60px while keeping right edge pinned)
    const westHandle = container.querySelector('.tutor-resize-w') as HTMLElement;
    expect(westHandle).not.toBeNull();
    const leftBeforeResize = parseInt(panel.style.left, 10);
    act(() => {
      firePointer(westHandle, 'pointerdown', { clientX: leftBeforeResize, clientY: 300 });
      firePointer(westHandle, 'pointermove', { clientX: leftBeforeResize + 60, clientY: 300 });
      firePointer(westHandle, 'pointerup', { clientX: leftBeforeResize + 60, clientY: 300 });
    });
    expect(parseInt(panel.style.left, 10)).toBe(leftBeforeResize + 60);
    expect(parseInt(panel.style.width, 10)).toBe(initialWidth - 60);

    // Click reset button restores default placement and clears saved layout
    act(() => {
      resetBtn.click();
    });
    expect(parseInt(panel.style.left, 10)).toBe(initialLeft);
    expect(parseInt(panel.style.top, 10)).toBe(initialTop);
    expect(parseInt(panel.style.width, 10)).toBe(initialWidth);
    expect(localStorage.getItem(TUTOR_WINDOW_STORAGE_KEY)).toBeNull();
  });

  it('does not start drag when clicking header action buttons', () => {
    act(() => {
      root.render(
        <TutorDrawer
          studyContext={{
            section: 'circuits',
            lessonId: 's0-1',
            circuitBlockId: 'pmos-reverse',
            projectId: 'proj-l0',
          }}
        />
      );
    });

    act(() => {
      (container.querySelector('.tutor-fab') as HTMLButtonElement).click();
    });

    const panel = container.querySelector('.tutor-panel') as HTMLElement;
    const initialLeft = parseInt(panel.style.left, 10);
    const settingsBtn = container.querySelector(
      'button[aria-label="配置大模型 API"]'
    ) as HTMLButtonElement;

    act(() => {
      firePointer(settingsBtn, 'pointerdown', { clientX: 1200, clientY: 200 });
      firePointer(settingsBtn, 'pointermove', { clientX: 900, clientY: 200 });
      firePointer(settingsBtn, 'pointerup', { clientX: 900, clientY: 200 });
    });

    expect(parseInt(panel.style.left, 10)).toBe(initialLeft);
    expect(localStorage.getItem(TUTOR_WINDOW_STORAGE_KEY)).toBeNull();
  });

  it('keeps context-aware follow-up chips synced to the active section after replying', () => {
    act(() => {
      root.render(
        <TutorDrawer
          studyContext={{
            section: 'senior',
            lessonId: 's0-1',
            circuitBlockId: null,
            seniorTopicId: 'sr-emc-debug-sop',
            projectId: 'proj-l0',
          }}
        />
      );
    });

    act(() => {
      (container.querySelector('.tutor-fab') as HTMLButtonElement).click();
    });

    const firstChip = container.querySelector('.tutor-chip') as HTMLButtonElement;
    expect(firstChip).not.toBeNull();
    act(() => {
      firstChip.click();
    });

    const chipTexts = Array.from(container.querySelectorAll('.tutor-chip')).map((el) =>
      el.textContent?.trim()
    );
    expect(chipTexts.some((t) => t?.includes('本专题'))).toBe(true);
    expect(chipTexts.some((t) => t?.includes('万用表测哪几个关键点'))).toBe(false);
  });
  it('prepares single-part questions, remembers follow-ups and keeps identical refdes on different sheets separate', () => {
    const pm = {section: 'circuits' as const, circuitBlockId: 'pmos-reverse' as const,
      lessonId: 's0-1', projectId: 'proj-l0'};
    act(() => root.render(<TutorDrawer studyContext={pm}/>));
    act(() => container.querySelector<HTMLButtonElement>('.tutor-fab')!.click());
    const pick = () => container.querySelector<HTMLSelectElement>('select[aria-label="选择要讲解的器件"]')!;
    const input = () => container.querySelector<HTMLInputElement>('input[aria-label="向助教提问"]')!;
    const send = () => act(() => container.querySelector<HTMLButtonElement>('button[aria-label="发送问题"]')!.click());
    const lastReply = () => [...Array.from(container.querySelectorAll('.tutor-msg.assistant'))].pop()?.textContent;
    act(() => {
      pick().value = Array.from(pick().options).find(o => o.value.startsWith('F1'))!.value;
      pick().dispatchEvent(new Event('change', {bubbles: true}));
    });
    expect(input().value).toContain('F1');
    expect(container.querySelector('.tutor-msg.user')).toBeNull();
    send();
    expect(lastReply()).toContain('F1');
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input(), '那去掉它呢？');
      input().dispatchEvent(new Event('input', {bubbles: true}));
    });
    send();
    expect(lastReply()).toContain('F1');
    act(() => root.render(<TutorDrawer studyContext={{...pm, section: 'projects'}}/>));
    expect(container.querySelector('.tutor-msg.user')).toBeNull();
    expect(pick().options.length).toBe(19);
    act(() => container.querySelector<HTMLButtonElement>('.tutor-parts button')!.click());
    expect(lastReply()).toContain('KEY_SIG');
    act(() => root.render(<TutorDrawer studyContext={pm}/>));
    expect(lastReply()).toContain('F1');
    expect(lastReply()).not.toContain('KEY_SIG');

    // Follow-up pronouns must also retain underscored / non-digit refdes such as C_BST.
    act(() => root.render(<TutorDrawer studyContext={{...pm, circuitBlockId: 'buck-basic'}}/>));
    act(() => {
      pick().value = 'C_BST';
      pick().dispatchEvent(new Event('change', {bubbles: true}));
    });
    send();
    expect(lastReply()).toContain('BST 与 SW');
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input(), '那去掉它呢？');
      input().dispatchEvent(new Event('input', {bubbles: true}));
    });
    send();
    expect(lastReply()).toContain('BST 与 SW');
    expect(lastReply()).toContain('C_BST');
  });

  it('shows web search toggle for supported providers and guides unsupported ones to presets', () => {
    localStorage.setItem(
      'cadence-hw-academy:tutor-config:v1',
      JSON.stringify({
        provider: 'openai-compat',
        apiKey: 'sk-test-key',
        baseUrl: 'https://api.deepseek.com/v1',
        model: 'deepseek-chat',
        depth: 'practical',
        webSearch: false,
      })
    );
    const ctx = { section: 'composite' as const, compositeCircuitId: 'comp-mcu-usbc-powerpath' as const, lessonId: 's0-1', circuitBlockId: 'pmos-reverse' as const, projectId: 'proj-l0' };
    act(() => root.render(<TutorDrawer studyContext={ctx} />));
    act(() => container.querySelector<HTMLButtonElement>('.tutor-fab')!.click());

    // Unsupported provider shows "不可联网(切预设)" button that opens settings
    const unsupportedBtn = container.querySelector<HTMLButtonElement>('button[aria-label="查看可联网模型设置"]')!;
    expect(unsupportedBtn.textContent).toContain('不可联网');
    act(() => unsupportedBtn.click());
    expect(container.textContent).toContain('DeepSeek 官方 / 硅基流动等纯推理 API 本身不带搜索引擎');

    // Clicking "切到 Gemini(搜索可选)" switches preset and enables webSearch
    const switchBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('切到 Gemini(搜索可选)')
    )!;
    act(() => switchBtn.click());
    expect(loadTutorConfig().apiKey).toBe('');
    const field=container.querySelector<HTMLInputElement>('input[type="password"]')!;
    act(()=>{
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(field,'mock-provider-only');
      field.dispatchEvent(new Event('input',{bubbles:true}));
    });
    const toggleBtn = container.querySelector<HTMLButtonElement>('button[aria-label="切换实时联网搜索"]')!;
    expect(toggleBtn.textContent).toContain('联网: 开');
    act(() => toggleBtn.click());
    expect(toggleBtn.textContent).toContain('联网: 关');
  });

  it('v66: exposes all 5 senior-engineer teaching pillars and answers each offline without misses', () => {
    localStorage.clear();
    const ctx = {
      section: 'circuits' as const,
      circuitBlockId: 'buck-basic' as const,
      lessonId: 's0-1',
      projectId: 'proj-l0',
    };
    act(() => root.render(<TutorDrawer studyContext={ctx} />));
    act(() => container.querySelector<HTMLButtonElement>('.tutor-fab')!.click());

    const pillars = Array.from(container.querySelectorAll<HTMLButtonElement>('.tutor-pillar-btn'));
    expect(pillars.map((b) => b.textContent?.trim())).toEqual([
      '逐件精讲',
      '公式推导',
      '故障证伪',
      '参数推演',
      '取舍与替代',
    ]);

    const expectedSnippets = [
      '每个器件为什么放在这里',
      '计算依据',
      '故障证伪训练',
      '参数变化双向推演',
      '工程设计取舍与替代料复核清单',
    ];
    pillars.forEach((btn, idx) => {
      act(() => btn.click());
      const last = Array.from(container.querySelectorAll('.tutor-msg.assistant')).pop()?.textContent ?? '';
      expect(last).not.toContain('没有直接命中');
      expect(last).toContain(expectedSnippets[idx]);
    });
  });

  it('v67: preserves TutorDrawer conversation and draft across unmount/remount and schematic switches', () => {
    const buckCtx = {
      section: 'circuits' as const,
      circuitBlockId: 'buck-basic' as const,
      lessonId: 's0-1',
      projectId: 'proj-l0',
    };
    act(() => root.render(<TutorDrawer studyContext={buckCtx} />));
    act(() => container.querySelector<HTMLButtonElement>('.tutor-fab')!.click());

    const inputEl = container.querySelector<HTMLInputElement>('input[aria-label="向助教提问"]')!;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(inputEl, 'C_BST 为什么不能接地？');
      inputEl.dispatchEvent(new Event('input', { bubbles: true }));
    });
    act(() => container.querySelector<HTMLButtonElement>('button[aria-label="发送问题"]')!.click());
    expect(container.textContent).toContain('C_BST 为什么不能接地？');

    // Type an unsent follow-up draft before remounting (simulating reload)
    const inputAfter = container.querySelector<HTMLInputElement>('input[aria-label="向助教提问"]')!;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(inputAfter, '如果耐压只选 6.3V 呢');
      inputAfter.dispatchEvent(new Event('input', { bubbles: true }));
    });

    // Unmount and remount fresh instance (simulates browser reload)
    act(() => root.unmount());
    root = createRoot(container);
    act(() => root.render(<TutorDrawer studyContext={buckCtx} />));
    act(() => container.querySelector<HTMLButtonElement>('.tutor-fab')!.click());

    expect(container.textContent).toContain('C_BST 为什么不能接地？');
    expect(container.querySelector<HTMLInputElement>('input[aria-label="向助教提问"]')!.value).toBe(
      '如果耐压只选 6.3V 呢'
    );
  });

  it('v71: disables non-whitelisted preset buttons when freeOnly cost guard is enabled', () => {
    localStorage.clear();
    const ctx = {
      section: 'circuits' as const,
      circuitBlockId: 'buck-basic' as const,
      lessonId: 's0-1',
      projectId: 'proj-l0',
    };
    act(() => root.render(<TutorDrawer studyContext={ctx} />));
    act(() => container.querySelector<HTMLButtonElement>('.tutor-fab')!.click());

    const settingsBtn = container.querySelector<HTMLButtonElement>('button[aria-label="配置大模型 API"]')!;
    act(() => settingsBtn.click());

    const openaiBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('国内直连 / OpenAI 兼容')
    )!;
    act(() => openaiBtn.click());

    const freeCheckbox = container.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
    act(() => freeCheckbox.click());

    const allowedBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('智谱 GLM-4.7-Flash')
    )!;
    const blockedBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('硅基DeepSeek')
    )!;
    expect(allowedBtn.disabled).toBe(false);
    expect(blockedBtn.disabled).toBe(true);
  });
});
