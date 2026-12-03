import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';

const STORAGE_KEY = 'variants.prompt.height';
/** Two lines of 16px text. */
export const DEFAULT_PROMPT_HEIGHT = 56;
const MIN_HEIGHT = 48;
const MAX_HEIGHT = 480;
const KEY_STEP = 24;

/** Tallest the prompt may grow: never more than about half the window. */
function maxHeight() {
  return Math.max(MIN_HEIGHT, Math.min(MAX_HEIGHT, Math.round(window.innerHeight * 0.5)));
}

function clamp(height: number) {
  return Math.min(maxHeight(), Math.max(MIN_HEIGHT, Math.round(height)));
}

function readStored() {
  try {
    const stored = Number(window.localStorage.getItem(STORAGE_KEY));
    return stored ? clamp(stored) : DEFAULT_PROMPT_HEIGHT;
  } catch {
    return DEFAULT_PROMPT_HEIGHT;
  }
}

/**
 * Drag handle on the composer's top edge: drag up = taller prompt, down = shorter.
 * Double-click resets; arrows / Home / End from the keyboard; height is remembered.
 */
export function usePromptResize() {
  const [height, setHeight] = useState(readStored);
  const [dragging, setDragging] = useState(false);
  const start = useRef({ y: 0, height: 0 });

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, String(height));
    } catch {
      // Storage unavailable — the height still applies for this visit.
    }
  }, [height]);

  // Keep it inside the limits when the window gets shorter.
  useEffect(() => {
    const onResize = () => setHeight((current) => clamp(current));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (!dragging) return;
    const { cursor, userSelect } = document.body.style;
    document.body.style.cursor = 'var(--cursor-resize-y)';
    document.body.style.userSelect = 'none';
    return () => {
      document.body.style.cursor = cursor;
      document.body.style.userSelect = userSelect;
    };
  }, [dragging]);

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    start.current = { y: event.clientY, height };
    setDragging(true);
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!dragging) return;
    // The card is anchored at the bottom, so dragging up grows it.
    setHeight(clamp(start.current.height + (start.current.y - event.clientY)));
  }

  function onPointerUp(event: PointerEvent<HTMLDivElement>) {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    setDragging(false);
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const moves: Record<string, () => number> = {
      ArrowUp: () => height + KEY_STEP,
      ArrowDown: () => height - KEY_STEP,
      Home: () => MIN_HEIGHT,
      End: () => maxHeight(),
    };
    if (event.key in moves) {
      event.preventDefault();
      setHeight(clamp(moves[event.key]()));
    }
  }

  return {
    height,
    dragging,
    handleProps: {
      role: 'separator' as const,
      'aria-orientation': 'horizontal' as const,
      'aria-label': 'Resize prompt box',
      'aria-valuemin': MIN_HEIGHT,
      'aria-valuemax': MAX_HEIGHT,
      'aria-valuenow': height,
      tabIndex: 0,
      title: 'Drag to resize · double-click to reset',
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel: onPointerUp,
      onDoubleClick: () => setHeight(DEFAULT_PROMPT_HEIGHT),
      onKeyDown,
    },
  };
}
