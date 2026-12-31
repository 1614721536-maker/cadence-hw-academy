// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import {
  SIDEBAR_COLLAPSED_KEY,
  STORAGE_KEY,
  createDefaultProgress,
  exportProgressJson,
} from '../utils/storage';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let el: HTMLDivElement;

function mountApp() {
  el = document.createElement('div');
  document.body.appendChild(el);
  root = createRoot(el);
  act(() => root.render(<App />));
}

function unmountApp() {
  act(() => root.unmount());
  el.remove();
}

describe('desktop collapsible sidebar rail', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  });

  afterEach(() => {
    if (el?.isConnected) {
      unmountApp();
    }
    vi.restoreAllMocks();
  });

  it('toggles sidebar collapsed state, persists separately from progress backups, and restores on reload', () => {
    mountApp();

    const shell = el.querySelector('.app-shell')!;
    const sidebar = el.querySelector('aside.sidebar')!;
    const collapseBtn = el.querySelector<HTMLButtonElement>('button[aria-label="收起左侧导航栏"]');

    expect(collapseBtn).not.toBeNull();
    expect(collapseBtn!.getAttribute('aria-expanded')).toBe('true');
    expect(shell.classList.contains('sidebar-collapsed')).toBe(false);
    expect(sidebar.classList.contains('collapsed')).toBe(false);
    expect(sidebar.textContent).toContain('v75');
    expect(sidebar.textContent).toContain('一、打基础主线');
    expect(sidebar.textContent).toContain('二、进阶与画板实战');
    expect(sidebar.textContent).toContain('三、随手工具箱');
    expect(sidebar.textContent).toContain('阅读·清单进度');
    expect(sidebar.textContent).toContain('独立复验');
    expect(sidebar.textContent).toContain('0/49');

    // Collapse sidebar
    act(() => collapseBtn!.click());

    expect(shell.classList.contains('sidebar-collapsed')).toBe(true);
    expect(sidebar.classList.contains('collapsed')).toBe(true);
    expect(localStorage.getItem(SIDEBAR_COLLAPSED_KEY)).toBe('1');
    // Must never pollute UserProgress storage or exported backups
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(exportProgressJson(createDefaultProgress())).not.toContain('sidebar');

    const expandBtn = el.querySelector<HTMLButtonElement>('button[aria-label="展开左侧导航栏"]');
    expect(expandBtn).not.toBeNull();
    expect(expandBtn!.getAttribute('aria-expanded')).toBe('false');

    // Simulate reload: unmount & remount with persisted localStorage
    unmountApp();
    mountApp();

    const reloadedShell = el.querySelector('.app-shell')!;
    const reloadedSidebar = el.querySelector('aside.sidebar')!;
    const reloadedExpandBtn = el.querySelector<HTMLButtonElement>('button[aria-label="展开左侧导航栏"]');

    expect(reloadedShell.classList.contains('sidebar-collapsed')).toBe(true);
    expect(reloadedSidebar.classList.contains('collapsed')).toBe(true);
    expect(reloadedExpandBtn).not.toBeNull();

    // Expand back
    act(() => reloadedExpandBtn!.click());

    expect(reloadedShell.classList.contains('sidebar-collapsed')).toBe(false);
    expect(reloadedSidebar.classList.contains('collapsed')).toBe(false);
    expect(localStorage.getItem(SIDEBAR_COLLAPSED_KEY)).toBe('0');
    expect(el.querySelector('button[aria-label="收起左侧导航栏"]')).not.toBeNull();
  });
});
