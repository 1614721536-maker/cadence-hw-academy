// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { AutomationView } from './AutomationView';

describe('ATE preview and download controls', () => {
  it('removes stale scripts on invalid edits and restores only the new settings', () => {
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    try {
      act(() => root.render(<AutomationView activeTab="scripts" />));
      const panel = container.querySelector<HTMLElement>('[data-testid="ate-generator"]')!;
      const inputs = panel.querySelectorAll('input');
      const buttons = [...panel.querySelectorAll('button')];
      expect(buttons).toHaveLength(2);

      const edit = (i: number, value: string) => {
        act(() => {
          const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
          setter.call(inputs[i], value);
          inputs[i].dispatchEvent(new Event('input', { bubbles: true }));
        });
      };
      const expectBlocked = () => {
        expect(panel.querySelector('pre')).toBeNull();
        expect(panel.querySelector('[role="alert"]')).toBeTruthy();
        expect(buttons.every((button) => button.disabled)).toBe(true);
      };

      edit(1, '');
      expectBlocked();
      edit(1, '0');
      edit(2, '10');
      expectBlocked();
      edit(1, '5');
      expect(buttons.every((button) => !button.disabled)).toBe(true);
      expect(panel.querySelector('pre')?.textContent).toContain('VIN_TARGET_V = 5.000');
      expect(panel.querySelector('pre')?.textContent).toContain('CURRENT_LIMIT_A = 0.010');
      edit(2, '0.5');
      expectBlocked();
      edit(2, '150');
      edit(4, 'VCC=');
      expectBlocked();
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });
});
