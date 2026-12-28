// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { LAB_GROUP } from '../data/engineeringLabs';
import { examById, examFields } from '../data/designExam';
import { exportProgressJson, loadProgress, parseProgressBackup } from '../utils/storage';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let el: HTMLDivElement;

function clickButton(text: string) {
  const button = [...el.querySelectorAll('button')].find(b => b.textContent?.includes(text));
  if (!button) throw new Error('Missing button: ' + text);
  act(() => button.click());
}

function setInputValue(node: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto =
    node instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  act(() => {
    Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(node, value);
    node.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

function setSelectValue(node: HTMLSelectElement, value: string) {
  act(() => {
    node.value = value;
    node.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

describe('v47 interactive workbenches end-to-end integration', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    el = document.createElement('div');
    document.body.appendChild(el);
    root = createRoot(el);
    act(() => root.render(<App />));
  });

  afterEach(() => {
    act(() => root.unmount());
    el.remove();
    vi.restoreAllMocks();
  });

  it('opens the 1.2 V translator exercise from the SYS-03 schematic', () => {
    clickButton('进阶整图与设计');
    clickButton('SYS-03');
    clickButton('1.2 V 电平转换查表');
    expect(el.textContent).toContain('LVC 与 AXC · 核对电平转换替代料');
    expect(el.textContent).toContain('SN74AXC1T45DBVR');
    clickButton('对照 SYS-03 整图');
    expect(el.textContent).toContain('1.2 V 电平转换查表');
  });

  it('links the selected part to the right exercise on its own sheet', () => {
    clickButton('进阶整图与设计');
    for (const [sheet, ref, title] of [
      ['SYS-02', 'R3', '拔掉 USB，栅压会降到多少'],
      ['SYS-03', 'U3', 'INA180A3 · 检流通道换料复核'],
      ['SYS-06', 'JP1', 'RS-485 空闲偏置'],
    ]) {
      clickButton(sheet);
      const pill = [...el.querySelectorAll<HTMLButtonElement>('.composite-part-pill')].find(b => b.textContent === ref)!;
      act(() => pill.click());
      clickButton('配套练习');
      expect(el.textContent).toContain(title);
      clickButton('对照 ' + sheet + ' 整图');
    }
  });

  it('wires PartBench, DatasheetLab, and DesignExam through Dashboard, SearchModal, Tutor preview, and JSON backup round-trip', () => {
    // 1. Launch PartBench from Dashboard quick button
    clickButton('逐件拆改实验 · 8 组');
    expect(el.textContent).toContain('SYS-02 · 拔掉 USB，栅压会降到多少？');
    expect(el.textContent).toContain('实战台 0 / 15 项通过');

    // Default selected is R3 in open state; predict 2.5 V (100 µA × 25 kΩ = 2.5 V)
    const predInput = el.querySelector<HTMLInputElement>('input[aria-label^="预测Q1.G 对地"]')!;
    setInputValue(predInput, '2.5');
    clickButton('验证预测');
    expect(el.textContent).toContain('预测正确。');
    clickButton('测 Q1.S 所在的 VSYS，用栅压减源压');
    expect(el.textContent).toContain('本轮通过。');
    expect(el.textContent).toContain('实战台 1 / 15 项通过');
    expect(loadProgress().projectStepStatus?.[LAB_GROUP]?.['part-sys02']).toBe('guided');

    // Cross-link to Composite SYS-02 and jump into DatasheetLab ('sheet-pmos')
    clickButton('对照 SYS-02 整图');
    expect(el.textContent).toContain('进阶 · 联合整图拆解与独立设计');
    clickButton('练：AO3401A 手册查表');
    expect(el.textContent).toContain('AO3401A · 栅压能否支撑负载');

    // Complete DatasheetLab ('sheet-pmos')
    act(() => el.querySelector<HTMLInputElement>('input[name="sheet-pmos-q0"][value="drain"]')!.click());
    const sheetNums = el.querySelectorAll<HTMLInputElement>('.sheet-value input');
    setInputValue(sheetNums[0], '2.59');
    setInputValue(sheetNums[1], '85');
    setInputValue(sheetNums[2], '0.8');
    act(() => el.querySelector<HTMLInputElement>('input[name="sheet-pmos-q4"][value="need"]')!.click());
    clickButton('提交查表结果');
    expect(el.textContent).toContain('5 / 5 正确');
    expect(el.textContent).toContain('实战台 2 / 15 项通过');

    // 2. Navigate to DesignExam ('exam-ate') via global SearchModal (Ctrl+K)
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }));
    });
    const searchInput = el.querySelector<HTMLInputElement>('.modal-search-input')!;
    setInputValue(searchInput, '高边电流检测通道');
    const hit = [...el.querySelectorAll<HTMLButtonElement>('.search-result-item')].find(b =>
      b.textContent?.includes('5 V 电源高边电流检测通道')
    )!;
    act(() => hit.click());
    expect(el.textContent).toContain('独立设计闭卷考 · E3');

    // Ask tutor BEFORE submission -> spoiler-free guidance
    clickButton('获取思路提示');
    const tutorMsgsBefore = [...el.querySelectorAll('.tutor-msg.assistant')];
    const spoilerFreeReply = tutorMsgsBefore[tutorMsgsBefore.length - 1]?.textContent ?? '';
    expect(spoilerFreeReply).toContain('先提交你自己的连线');
    expect(spoilerFreeReply).not.toContain('INA180A3DBVR');

    // Fill all 17 fields + probe + long 110-char note for 'exam-ate' (19-element array in labResponses!)
    const spec = examById('exam-ate');
    const fields = examFields(spec);
    const values = [
      spec.parts[0].options![2], // INA180A3DBVR · 100 V/V
      '50',
      '5V_BUS',
      'DUT+',
      'ADC_IN',
      'GND',
      '5V_BUS',
      'DUT+',
      '+3V3',
      '+3V3',
      'GND',
      '20.2',
      '8.08',
      '2',
      '1.911',
      '2.091',
    ];
    values.forEach((val, idx) => {
      const f = fields[idx];
      const ctrl = document.getElementById(`exam-ate-${idx}`)!;
      if (f.options) {
        setSelectValue(ctrl as HTMLSelectElement, val);
      } else {
        setInputValue(ctrl as HTMLInputElement, val);
      }
    });
    act(() => {
      const radios = el.querySelectorAll<HTMLInputElement>('input[name="exam-ate-probe"]');
      radios[1].click();
    });
    const noteBox = el.querySelector<HTMLTextAreaElement>('.design-exam textarea')!;
    const longNote =
      '采用 50 mΩ ±1% 分流器配合 INA180A3 (100 V/V)，满载 400 mA 压降 20.2 mV ≤ 28 mV，Kelvin 内侧独立引线并就近放置 100 nF 去耦。';
    setInputValue(noteBox, longNote);

    clickButton('提交设计并验算');
    expect(el.textContent).toContain('本次方案通过');
    expect(el.textContent).toContain('实战台 3 / 15 项通过');

    // 3. Clicking "预览 AI 审图请求" MUST populate TutorDrawer draft textarea WITHOUT auto-sending!
    const userCountBeforePreview = el.querySelectorAll('.tutor-msg.user').length;
    clickButton('预览 AI 审图请求');
    expect(el.querySelectorAll('.tutor-msg.user').length).toBe(userCountBeforePreview);
    const draftTextarea = el.querySelector<HTMLTextAreaElement>('textarea[aria-label="向助教提问"]')!;
    expect(draftTextarea).not.toBeNull();
    expect(draftTextarea.value).toContain('请独立审核下列连线表');
    expect(draftTextarea.value).toContain('U1.3 IN+　5V_BUS');
    expect(draftTextarea.value).toContain(longNote);

    // Explicitly send the previewed audit request -> offline tutor returns structured check summary
    act(() => el.querySelector<HTMLButtonElement>('button[aria-label="发送问题"]')!.click());
    expect(el.querySelectorAll('.tutor-msg.user').length).toBe(userCountBeforePreview + 1);
    const lastAssistant = [...el.querySelectorAll('.tutor-msg.assistant')].pop()?.textContent ?? '';
    expect(lastAssistant).toContain('离线审图与器差复核');

    // 4. Verify full JSON progress backup export -> parseProgressBackup round-trip with 19-entry exam record
    const saved = loadProgress();
    expect(saved.labResponses?.['exam-ate']?.length).toBe(19);
    const exported = exportProgressJson(saved);
    const reparsed = parseProgressBackup(exported);
    expect(reparsed).toEqual({ ok: true, data: saved });

    // 5. Verify Dashboard "接着上次学" accurately describes & restores the active DesignExam
    clickButton('学习总览');
    expect(el.textContent).toContain('接着上次学 · 独立设计闭卷考');
    expect(el.textContent).toContain('5 V 电源高边电流检测通道');
    act(() => el.querySelector<HTMLButtonElement>('[data-testid="resume-last-btn"]')!.click());
    expect(el.textContent).toContain('本次方案通过');
  });
});
