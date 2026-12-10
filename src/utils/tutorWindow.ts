export interface TutorWindowRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type TutorResizeEdge = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

/** Stored separately from UserProgress so exported progress JSON stays clean */
export const TUTOR_WINDOW_STORAGE_KEY = 'cadence-hw-academy:tutor-window:v1';

export const TUTOR_MIN_WIDTH = 320;
export const TUTOR_MIN_HEIGHT = 300;
export const TUTOR_VIEWPORT_MARGIN = 8;

function clamp(val: number, min: number, max: number): number {
  if (max < min) return min;
  return Math.min(Math.max(val, min), max);
}

/**
 * Clamp any floating tutor window rectangle so it always remains reachable
 * inside the current viewport (desktop, iPad rotation, or narrow mobile).
 */
export function clampTutorWindowRect(
  rect: TutorWindowRect,
  viewportWidth: number,
  viewportHeight: number
): TutorWindowRect {
  const vw = Math.max(240, Math.round(viewportWidth));
  const vh = Math.max(260, Math.round(viewportHeight));

  const maxW = Math.max(200, vw - TUTOR_VIEWPORT_MARGIN * 2);
  const maxH = Math.max(220, vh - TUTOR_VIEWPORT_MARGIN * 2);
  const minW = Math.min(TUTOR_MIN_WIDTH, maxW);
  const minH = Math.min(TUTOR_MIN_HEIGHT, maxH);

  const width = Math.round(clamp(rect.width, minW, maxW));
  const height = Math.round(clamp(rect.height, minH, maxH));
  const x = Math.round(clamp(rect.x, TUTOR_VIEWPORT_MARGIN, vw - width - TUTOR_VIEWPORT_MARGIN));
  const y = Math.round(clamp(rect.y, TUTOR_VIEWPORT_MARGIN, vh - height - TUTOR_VIEWPORT_MARGIN));

  return { x, y, width, height };
}

/**
 * Default bottom-right placement that adapts cleanly to desktop, iPad, and mobile.
 */
export function getDefaultTutorWindowRect(
  viewportWidth: number,
  viewportHeight: number
): TutorWindowRect {
  const vw = Math.max(240, Math.round(viewportWidth));
  const vh = Math.max(260, Math.round(viewportHeight));

  if (vw <= 640) {
    const margin = TUTOR_VIEWPORT_MARGIN;
    const width = vw - margin * 2;
    const height = Math.min(Math.round(vh * 0.78), 640, vh - margin * 2);
    return clampTutorWindowRect(
      {
        x: margin,
        y: vh - height - margin,
        width,
        height,
      },
      vw,
      vh
    );
  }

  const rightOffset = vw <= 840 ? 12 : 20;
  const bottomOffset = vw <= 840 ? 12 : 18;
  const width = Math.min(470, vw - rightOffset * 2);
  const height = Math.min(Math.round(vh * 0.84), 720, vh - bottomOffset * 2);

  return clampTutorWindowRect(
    {
      x: vw - width - rightOffset,
      y: vh - height - bottomOffset,
      width,
      height,
    },
    vw,
    vh
  );
}

/**
 * Translate a window rectangle by (dx, dy) while staying inside the viewport.
 */
export function moveTutorWindowRect(
  startRect: TutorWindowRect,
  dx: number,
  dy: number,
  viewportWidth: number,
  viewportHeight: number
): TutorWindowRect {
  return clampTutorWindowRect(
    {
      ...startRect,
      x: startRect.x + dx,
      y: startRect.y + dy,
    },
    viewportWidth,
    viewportHeight
  );
}

/**
 * Resize a window rectangle from any of its 4 edges or 4 corners while keeping
 * the opposite edge anchored and enforcing min size + viewport boundaries.
 */
export function resizeTutorWindowRect(
  startRect: TutorWindowRect,
  edge: TutorResizeEdge,
  dx: number,
  dy: number,
  viewportWidth: number,
  viewportHeight: number
): TutorWindowRect {
  const vw = Math.max(240, Math.round(viewportWidth));
  const vh = Math.max(260, Math.round(viewportHeight));

  const maxW = Math.max(200, vw - TUTOR_VIEWPORT_MARGIN * 2);
  const maxH = Math.max(220, vh - TUTOR_VIEWPORT_MARGIN * 2);
  const minW = Math.min(TUTOR_MIN_WIDTH, maxW);
  const minH = Math.min(TUTOR_MIN_HEIGHT, maxH);

  const startLeft = startRect.x;
  const startTop = startRect.y;
  const startRight = startRect.x + startRect.width;
  const startBottom = startRect.y + startRect.height;

  let left = startLeft;
  let right = startRight;
  let top = startTop;
  let bottom = startBottom;

  if (edge.includes('e')) {
    right = clamp(startRight + dx, startLeft + minW, vw - TUTOR_VIEWPORT_MARGIN);
  } else if (edge.includes('w')) {
    left = clamp(startLeft + dx, TUTOR_VIEWPORT_MARGIN, startRight - minW);
  }

  if (edge.includes('s')) {
    bottom = clamp(startBottom + dy, startTop + minH, vh - TUTOR_VIEWPORT_MARGIN);
  } else if (edge.includes('n')) {
    top = clamp(startTop + dy, TUTOR_VIEWPORT_MARGIN, startBottom - minH);
  }

  return clampTutorWindowRect(
    {
      x: left,
      y: top,
      width: right - left,
      height: bottom - top,
    },
    vw,
    vh
  );
}

export function loadTutorWindowRect(
  viewportWidth: number,
  viewportHeight: number
): TutorWindowRect | null {
  try {
    const raw = globalThis.localStorage?.getItem(TUTOR_WINDOW_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<TutorWindowRect>;
    if (
      typeof parsed.x !== 'number' ||
      typeof parsed.y !== 'number' ||
      typeof parsed.width !== 'number' ||
      typeof parsed.height !== 'number' ||
      !Number.isFinite(parsed.x) ||
      !Number.isFinite(parsed.y) ||
      !Number.isFinite(parsed.width) ||
      !Number.isFinite(parsed.height)
    ) {
      return null;
    }
    return clampTutorWindowRect(
      {
        x: parsed.x,
        y: parsed.y,
        width: parsed.width,
        height: parsed.height,
      },
      viewportWidth,
      viewportHeight
    );
  } catch {
    return null;
  }
}

export function saveTutorWindowRect(rect: TutorWindowRect | null): void {
  try {
    if (!rect) {
      globalThis.localStorage?.removeItem(TUTOR_WINDOW_STORAGE_KEY);
    } else {
      globalThis.localStorage?.setItem(TUTOR_WINDOW_STORAGE_KEY, JSON.stringify(rect));
    }
  } catch {
    // Ignore private mode / quota errors
  }
}
