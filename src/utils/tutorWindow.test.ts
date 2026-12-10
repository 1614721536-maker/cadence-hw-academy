import { describe, it, expect, beforeEach } from 'vitest';
import {
  TUTOR_MIN_HEIGHT,
  TUTOR_MIN_WIDTH,
  TUTOR_VIEWPORT_MARGIN,
  TUTOR_WINDOW_STORAGE_KEY,
  clampTutorWindowRect,
  getDefaultTutorWindowRect,
  loadTutorWindowRect,
  moveTutorWindowRect,
  resizeTutorWindowRect,
  saveTutorWindowRect,
} from './tutorWindow';

describe('tutorWindow geometry and persistence', () => {
  beforeEach(() => {
    globalThis.localStorage?.removeItem(TUTOR_WINDOW_STORAGE_KEY);
  });

  it('computes responsive default placement inside viewport on desktop and mobile', () => {
    const desktop = getDefaultTutorWindowRect(1440, 900);
    expect(desktop.width).toBe(470);
    expect(desktop.x + desktop.width).toBe(1440 - 20);
    expect(desktop.y + desktop.height).toBe(900 - 18);

    const mobile = getDefaultTutorWindowRect(390, 844);
    expect(mobile.x).toBe(TUTOR_VIEWPORT_MARGIN);
    expect(mobile.width).toBe(390 - TUTOR_VIEWPORT_MARGIN * 2);
    expect(mobile.y).toBeGreaterThanOrEqual(TUTOR_VIEWPORT_MARGIN);
    expect(mobile.y + mobile.height).toBeLessThanOrEqual(844 - TUTOR_VIEWPORT_MARGIN);
  });

  it('clamps out-of-bounds drag coordinates cleanly inside the viewport', () => {
    const start = getDefaultTutorWindowRect(1280, 800);

    const draggedFarTopLeft = moveTutorWindowRect(start, -5000, -5000, 1280, 800);
    expect(draggedFarTopLeft.x).toBe(TUTOR_VIEWPORT_MARGIN);
    expect(draggedFarTopLeft.y).toBe(TUTOR_VIEWPORT_MARGIN);
    expect(draggedFarTopLeft.width).toBe(start.width);
    expect(draggedFarTopLeft.height).toBe(start.height);

    const draggedFarBottomRight = moveTutorWindowRect(start, 5000, 5000, 1280, 800);
    expect(draggedFarBottomRight.x + draggedFarBottomRight.width).toBe(
      1280 - TUTOR_VIEWPORT_MARGIN
    );
    expect(draggedFarBottomRight.y + draggedFarBottomRight.height).toBe(
      800 - TUTOR_VIEWPORT_MARGIN
    );
  });

  it('keeps the opposite edge anchored when resizing from west/north/corners', () => {
    const start = { x: 800, y: 150, width: 460, height: 600 };

    // Shrink from left edge: right edge (1260) stays fixed
    const shrinkW = resizeTutorWindowRect(start, 'w', 100, 0, 1440, 900);
    expect(shrinkW.x).toBe(900);
    expect(shrinkW.width).toBe(360);
    expect(shrinkW.x + shrinkW.width).toBe(start.x + start.width);

    // Try shrinking past min width from left edge: stops at TUTOR_MIN_WIDTH with right edge fixed
    const overShrinkW = resizeTutorWindowRect(start, 'w', 400, 0, 1440, 900);
    expect(overShrinkW.width).toBe(TUTOR_MIN_WIDTH);
    expect(overShrinkW.x + overShrinkW.width).toBe(start.x + start.width);

    // Resize from top-left corner (nw)
    const growNW = resizeTutorWindowRect(start, 'nw', -120, -80, 1440, 900);
    expect(growNW.x).toBe(680);
    expect(growNW.y).toBe(70);
    expect(growNW.width).toBe(580);
    expect(growNW.height).toBe(680);
    expect(growNW.x + growNW.width).toBe(start.x + start.width);
    expect(growNW.y + growNW.height).toBe(start.y + start.height);

    // Resize from bottom-right corner (se) below min height stops at TUTOR_MIN_HEIGHT
    const overShrinkSE = resizeTutorWindowRect(start, 'se', -500, -500, 1440, 900);
    expect(overShrinkSE.x).toBe(start.x);
    expect(overShrinkSE.y).toBe(start.y);
    expect(overShrinkSE.width).toBe(TUTOR_MIN_WIDTH);
    expect(overShrinkSE.height).toBe(TUTOR_MIN_HEIGHT);
  });

  it('re-clamps saved coordinates when viewport shrinks (e.g. rotating iPad)', () => {
    const saved = { x: 900, y: 200, width: 500, height: 650 };
    const clamped = clampTutorWindowRect(saved, 768, 600);
    expect(clamped.width).toBe(500);
    expect(clamped.height).toBe(600 - TUTOR_VIEWPORT_MARGIN * 2);
    expect(clamped.x + clamped.width).toBeLessThanOrEqual(768 - TUTOR_VIEWPORT_MARGIN);
    expect(clamped.y + clamped.height).toBeLessThanOrEqual(600 - TUTOR_VIEWPORT_MARGIN);
  });

  it('persists and clears custom window geometry safely in localStorage', () => {
    const store = new Map<string, string>();
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
        removeItem: (k: string) => store.delete(k),
      },
    });

    const custom = { x: 40, y: 60, width: 420, height: 520 };
    saveTutorWindowRect(custom);
    expect(loadTutorWindowRect(1440, 900)).toEqual(custom);

    saveTutorWindowRect(null);
    expect(loadTutorWindowRect(1440, 900)).toBeNull();
  });
});
