import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { cn } from 'cn';

const SHOW_DELAY_MS = 400;
const WARM_WINDOW_MS = 300;
const GAP = 8;
const EDGE = 8;

type Tip = { text: string; target: HTMLElement };
type Position = { left: number; top: number; arrowLeft: number; side: 'top' | 'bottom' };

/**
 * One styled tooltip for every element with a `title`, mounted once at the app root.
 *
 * While an element is hovered its `title` is moved to `data-tooltip` so the browser's own
 * box doesn't show as well, and put back on leave. Icon-only buttons get a temporary
 * aria-label meanwhile, because removing the title would otherwise drop their accessible name.
 */
export const HoverTooltip = () => {
  const [tip, setTip] = useState<Tip | null>(null);
  const [position, setPosition] = useState<Position | null>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let current: HTMLElement | null = null;
    let timer: number | undefined;
    let visible = false;
    let lastHiddenAt = 0;
    let addedAriaLabel = false;

    // React only writes `title` when the prop changes; when it does mid-hover, take it again.
    const observer = new MutationObserver(() => {
      if (!current) return;
      const text = current.getAttribute('title')?.trim();
      if (text === undefined) return;
      current.removeAttribute('title');
      if (!text) return hide();
      current.dataset.tooltip = text;
      if (visible) setTip({ text, target: current });
    });

    const hide = () => {
      window.clearTimeout(timer);
      observer.disconnect();
      if (current) {
        const text = current.dataset.tooltip;
        delete current.dataset.tooltip;
        if (text && !current.hasAttribute('title')) current.setAttribute('title', text);
        if (addedAriaLabel) current.removeAttribute('aria-label');
        current = null;
      }
      addedAriaLabel = false;
      if (visible) lastHiddenAt = Date.now();
      visible = false;
      setTip(null);
    };

    const show = (element: HTMLElement) => {
      if (element === current) return;
      const text = element.getAttribute('title')?.trim();
      if (!text) return hide();

      const warm = visible || Date.now() - lastHiddenAt < WARM_WINDOW_MS;
      hide();

      current = element;
      element.dataset.tooltip = text;
      element.removeAttribute('title');
      if (!element.textContent?.trim() && !element.hasAttribute('aria-label') && !element.hasAttribute('aria-labelledby')) {
        element.setAttribute('aria-label', text);
        addedAriaLabel = true;
      }
      observer.observe(element, { attributes: true, attributeFilter: ['title'] });

      timer = window.setTimeout(
        () => {
          visible = true;
          setTip({ text, target: element });
        },
        warm ? 0 : SHOW_DELAY_MS,
      );
    };

    const onPointerOver = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      const target = event.target as Element | null;
      const element = target?.closest<HTMLElement>('[title], [data-tooltip]');
      if (!element) return hide();
      if (element !== current) show(element);
    };

    const onMouseOut = (event: MouseEvent) => {
      if (!event.relatedTarget) hide();
    };

    const onFocusIn = (event: FocusEvent) => {
      const target = event.target as HTMLElement;
      if (target.matches?.(':focus-visible') && target.hasAttribute('title')) show(target);
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') hide();
    };

    document.addEventListener('pointerover', onPointerOver);
    document.addEventListener('mouseout', onMouseOut);
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', hide);
    document.addEventListener('pointerdown', hide);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('scroll', hide, true);
    window.addEventListener('resize', hide);

    return () => {
      hide();
      document.removeEventListener('pointerover', onPointerOver);
      document.removeEventListener('mouseout', onMouseOut);
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', hide);
      document.removeEventListener('pointerdown', hide);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('resize', hide);
    };
  }, []);

  useLayoutEffect(() => {
    const bubble = bubbleRef.current;
    if (!tip || !bubble) return setPosition(null);

    const rect = tip.target.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = bubble;
    const side = rect.top - height - GAP >= EDGE ? 'top' : 'bottom';
    const center = rect.left + rect.width / 2;
    const left = Math.min(Math.max(center - width / 2, EDGE), window.innerWidth - width - EDGE);

    setPosition({
      side,
      left,
      top: side === 'top' ? rect.top - height - GAP : rect.bottom + GAP,
      arrowLeft: Math.min(Math.max(center - left, 10), width - 10),
    });
  }, [tip]);

  if (!tip) return null;

  return createPortal(
    <div
      ref={bubbleRef}
      role="tooltip"
      style={{
        left: position?.left ?? 0,
        top: position?.top ?? 0,
        visibility: position ? 'visible' : 'hidden',
      }}
      className={cn(
        'pointer-events-none fixed z-[100] max-w-64 rounded-md border border-border bg-popover px-2.5 py-1.5',
        'text-xs leading-snug font-medium whitespace-pre-line text-popover-foreground',
        'shadow-lg shadow-black/50 animate-in fade-in-0 zoom-in-95 duration-100',
        position?.side === 'bottom' ? 'slide-in-from-top-1' : 'slide-in-from-bottom-1',
      )}
    >
      {tip.text}
      <span
        aria-hidden
        style={{ left: position?.arrowLeft ?? 0 }}
        className={cn(
          'absolute size-2 -translate-x-1/2 rotate-45 border-border bg-popover',
          position?.side === 'bottom' ? '-top-1 border-t border-l' : '-bottom-1 border-r border-b',
        )}
      />
    </div>,
    document.body,
  );
};
