import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';

const COLLAPSED_KEY = 'variants.sidebar.collapsed';
const WIDTH_KEY = 'variants.sidebar.width';

/** Picsart: 280px default; narrowest ≈ 200px. */
export const DEFAULT_WIDTH = 280;
export const MIN_WIDTH = 200;
export const MAX_WIDTH = 420;
export const COLLAPSED_WIDTH = 64;
/** Below this width the footer switches to compact copy. */
export const COMPACT_WIDTH = 248;
/** Dragging this far left snaps the sidebar shut. */
const COLLAPSE_THRESHOLD = 140;
const KEYBOARD_STEP = 16;

function clampWidth(width: number) {
  return Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, Math.round(width)));
}

function read<T>(key: string, parse: (raw: string | null) => T, fallback: T): T {
  try {
    return parse(window.localStorage.getItem(key));
  } catch {
    return fallback;
  }
}

function write(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage unavailable (private mode): the setting still applies for this visit.
  }
}

export function useSidebarResize() {
  const [collapsed, setCollapsed] = useState(() =>
    read(COLLAPSED_KEY, (raw) => raw === '1', false),
  );
  const [width, setWidth] = useState(() =>
    read(WIDTH_KEY, (raw) => (Number(raw) ? clampWidth(Number(raw)) : DEFAULT_WIDTH), DEFAULT_WIDTH),
  );
  const [dragging, setDragging] = useState(false);
  const asideRef = useRef<HTMLElement>(null);

  useEffect(() => write(COLLAPSED_KEY, collapsed ? '1' : '0'), [collapsed]);
  useEffect(() => write(WIDTH_KEY, String(width)), [width]);

  useEffect(() => {
    if (!dragging) return;
    // Keep the resize cursor everywhere and stop text selection while dragging.
    const { cursor, userSelect } = document.body.style;
    document.body.style.cursor = 'var(--cursor-resize-x)';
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
    setDragging(true);
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!dragging) return;
    const left = asideRef.current?.getBoundingClientRect().left ?? 0;
    const next = event.clientX - left;

    if (next < COLLAPSE_THRESHOLD) {
      setCollapsed(true);
      return;
    }
    setCollapsed(false);
    setWidth(clampWidth(next));
  }

  function onPointerUp(event: PointerEvent<HTMLDivElement>) {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    setDragging(false);
  }

  function onDoubleClick() {
    setCollapsed(false);
    setWidth(DEFAULT_WIDTH);
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    switch (event.key) {
      case 'ArrowLeft':
      case 'ArrowRight': {
        event.preventDefault();
        const grow = event.key === 'ArrowRight';
        if (collapsed) {
          if (grow) setCollapsed(false);
        } else if (!grow && width <= MIN_WIDTH) {
          setCollapsed(true);
        } else {
          setWidth((current) => clampWidth(current + (grow ? KEYBOARD_STEP : -KEYBOARD_STEP)));
        }
        break;
      }
      case 'Home':
        event.preventDefault();
        setCollapsed(false);
        setWidth(MIN_WIDTH);
        break;
      case 'End':
        event.preventDefault();
        setCollapsed(false);
        setWidth(MAX_WIDTH);
        break;
      case 'Enter':
        event.preventDefault();
        setCollapsed((current) => !current);
        break;
    }
  }

  return {
    asideRef,
    collapsed,
    width: collapsed ? COLLAPSED_WIDTH : width,
    compact: width < COMPACT_WIDTH,
    dragging,
    toggle: () => setCollapsed((current) => !current),
    expand: () => setCollapsed(false),
    handleProps: {
      role: 'separator' as const,
      'aria-orientation': 'vertical' as const,
      'aria-label': 'Resize sidebar',
      'aria-valuemin': MIN_WIDTH,
      'aria-valuemax': MAX_WIDTH,
      'aria-valuenow': collapsed ? COLLAPSED_WIDTH : width,
      tabIndex: 0,
      title: 'Drag to resize · double-click to reset',
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel: onPointerUp,
      onDoubleClick,
      onKeyDown,
    },
  };
}
