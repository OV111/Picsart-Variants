import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * A popover follows its trigger, so when the panel holding the trigger scrolls, the popup
 * drifts over unrelated controls and gets cut off. Close it instead, like a native select.
 * Only scrolling of something that contains the trigger counts: scrolling inside the popup's
 * own list (it lives in a portal) leaves it open.
 */
export const useCloseOnScroll = <T extends HTMLElement = HTMLButtonElement>(
  open: boolean,
  close: () => void,
) => {
  const triggerRef = useRef<T>(null);
  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  });

  useEffect(() => {
    if (!open) return;
    const onScroll = (event: Event) => {
      const trigger = triggerRef.current;
      const scrolled = event.target;
      if (!trigger) return;
      if (scrolled === document || (scrolled instanceof Node && scrolled.contains(trigger))) {
        closeRef.current();
      }
    };
    // Scroll doesn't bubble; capture sees every scroller on the page.
    document.addEventListener('scroll', onScroll, { capture: true, passive: true });
    return () => document.removeEventListener('scroll', onScroll, { capture: true });
  }, [open]);

  return triggerRef;
};

/** Open state for a `Popover.Root` that closes on scroll: spread `root`, put `triggerRef` on the trigger. */
const useScrollClosingPopover = <T extends HTMLElement = HTMLButtonElement>() => {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const triggerRef = useCloseOnScroll<T>(open, close);
  const onOpenChange = useCallback((next: boolean) => setOpen(next), []);
  return { root: { open, onOpenChange }, triggerRef, close };
};

export default useScrollClosingPopover;
