import { useEffect, useRef, useState } from 'react';
import { MODES } from '@/components/composer/modes';
import { Close } from '@/components/icons';
import type { StudioMode, TourTarget, TourStep, TourBox, TourLayout } from '@/lib/types';
import { cn } from 'cn';

const buildSteps = (mode: StudioMode, onModeChange: (mode: StudioMode) => void): TourStep[] => {
  const steps: TourStep[] = [
    {
      target: 'mode',
      title: 'Choose what to change',
      body: (
        <>
          <div role="radiogroup" aria-label="Mode" className="flex flex-col gap-2">
            {MODES.map((item) => {
              const Icon = item.icon;
              const active = item.value === mode;
              return (
                <button
                  key={item.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onModeChange(item.value)}
                  className={cn(
                    'flex gap-2.5 rounded-[12px] border p-2.5 text-left transition-colors duration-200',
                    active
                      ? 'border-action/60 bg-white/[0.06]'
                      : 'border-white/[0.06] bg-white/[0.02] hover:border-white/15 hover:bg-white/[0.04]',
                  )}
                >
                  <Icon className={cn('mt-0.5 size-4 shrink-0', active && 'text-action')} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-white">{item.label}</span>
                    <span className="text-muted-foreground">{item.hint}</span>
                  </span>
                </button>
              );
            })}
          </div>
          <p className="mt-2.5">Pick one here or in the studio. You can switch anytime.</p>
        </>
      ),
    },
  ];

  if (mode === 'motion') {
    steps.push({
      target: 'style',
      title: 'Pick a style',
      body: (
        <p>Pick a look or upload your own. With a style, the prompt is optional.</p>
      ),
    });
  }

  steps.push(
    {
      target: 'inputs',
      title: 'Add your video and characters',
      body: (
        <p>
          {mode === 'object'
            ? 'Upload a 4–30 s clip, click what to swap, then add an image of the new item.'
            : 'Upload a 4–30 s clip, then add characters, products or clothes to put in it.'}
        </p>
      ),
    },
    {
      target: 'prompt',
      title: 'Describe the change',
      body: (
        <p>
          Say what should change. Stuck? <b className="text-white">Inspire me</b> writes it for you.
        </p>
      ),
    },
    {
      target: 'generate',
      title: 'Generate',
      body: (
        <p>Make up to 4 variations at once. The credit cost shows on the button.</p>
      ),
    },
  );
  return steps;
};

const GAP = 14;
const EDGE = 16;
const HOLE_PAD = 6;
const HOLE_RADIUS = 18;
const CARD_WIDTH = 340;

const sameLayout = (a: TourLayout, b: TourLayout): boolean => {
  const box = (p: TourBox | null, q: TourBox | null) =>
    p === q || (!!p && !!q && p.x === q.x && p.y === q.y && p.w === q.w && p.h === q.h);
  return (
    a.viewport.w === b.viewport.w &&
    a.viewport.h === b.viewport.h &&
    a.cardHeight === b.cardHeight &&
    box(a.hole, b.hole)
  );
};

/** Full-screen rectangle minus a rounded hole; with evenodd the hole is cut out. */
const holePath = ({ w: vw, h: vh }: TourLayout['viewport'], { x, y, w, h }: TourBox): string => {
  const r = Math.min(HOLE_RADIUS, w / 2, h / 2);
  return (
    `M0 0H${vw}V${vh}H0Z ` +
    `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}` +
    `V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}` +
    `H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}` +
    `V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`
  );
};

/** Beside the target when there's room (desktop), otherwise below it, otherwise above. */
const placeCard = ({ viewport, hole, cardHeight }: TourLayout, width: number) => {
  const clamp = (value: number, max: number) => Math.max(EDGE, Math.min(value, max));
  if (!hole) {
    return { left: (viewport.w - width) / 2, top: (viewport.h - cardHeight) / 2 };
  }
  const maxTop = viewport.h - cardHeight - EDGE;
  const maxLeft = viewport.w - width - EDGE;
  if (hole.x + hole.w + GAP + width <= viewport.w - EDGE) {
    return { left: hole.x + hole.w + GAP, top: clamp(hole.y, maxTop) };
  }
  if (hole.y + hole.h + GAP + cardHeight <= viewport.h - EDGE) {
    return { left: clamp(hole.x, maxLeft), top: hole.y + hole.h + GAP };
  }
  return { left: clamp(hole.x, maxLeft), top: clamp(hole.y - GAP - cardHeight, maxTop) };
};

/** The last step leaves the panel scrolled to Generate; take the user back to the top. */
const scrollStudioToTop = () => {
  // The panel scrolls on desktop, the whole page on mobile: reset every scroller above the top.
  let element = document.querySelector('[data-tour="mode"]')?.parentElement ?? null;
  while (element) {
    if (element.scrollTop > 0) element.scrollTo({ top: 0, behavior: 'smooth' });
    element = element.parentElement;
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

interface StudioTourProps {
  mode: StudioMode;
  onModeChange: (mode: StudioMode) => void;
  onFinish: () => void;
}

/**
 * First-run spotlight tour over the studio panel. The highlighted element stays clickable
 * (the dimmer has a hole cut out of it), so people can pick a mode or upload mid-tour.
 */
const StudioTour = ({ mode, onModeChange, onFinish }: StudioTourProps) => {
  const steps = buildSteps(mode, onModeChange);
  // Tracked by target, not index: switching mode adds or drops the Style step.
  const [current, setCurrent] = useState<TourTarget>(steps[0].target);
  const found = steps.findIndex((step) => step.target === current);
  const index = found === -1 ? 0 : found;
  const step = steps[index];
  const isLast = index === steps.length - 1;

  const cardRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const [layout, setLayout] = useState<TourLayout>({
    viewport: { w: window.innerWidth, h: window.innerHeight },
    hole: null,
    cardHeight: 0,
  });

  useEffect(() => {
    const element = document.querySelector(`[data-tour="${step.target}"]`);
    element?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    nextRef.current?.focus({ preventScroll: true });
  }, [step.target]);

  // Measured every frame: the target moves with scrolling, uploads and panels opening,
  // and no single observer catches all of that.
  useEffect(() => {
    let frame = 0;
    const tick = () => {
      const rect = document.querySelector(`[data-tour="${step.target}"]`)?.getBoundingClientRect();
      const next: TourLayout = {
        viewport: { w: window.innerWidth, h: window.innerHeight },
        hole:
          rect && rect.width > 0
            ? {
                x: Math.round(rect.left - HOLE_PAD),
                y: Math.round(rect.top - HOLE_PAD),
                w: Math.round(rect.width + HOLE_PAD * 2),
                h: Math.round(rect.height + HOLE_PAD * 2),
              }
            : null,
        cardHeight: cardRef.current?.offsetHeight ?? 0,
      };
      setLayout((prev) => (sameLayout(prev, next) ? prev : next));
      frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [step.target]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onFinish();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onFinish]);

  const width = Math.min(CARD_WIDTH, layout.viewport.w - EDGE * 2);
  const position = placeCard(layout, width);
  const go = (offset: number) => setCurrent(steps[index + offset].target);
  const startCreating = () => {
    scrollStudioToTop();
    onFinish();
  };

  return (
    <>
      {/* Clicking the dimmed area closes the tour; the hole lets clicks through to the target. */}
      <div
        aria-hidden="true"
        onClick={onFinish}
        className="fixed inset-0 z-50 bg-black/65"
        style={layout.hole ? { clipPath: `path(evenodd, '${holePath(layout.viewport, layout.hole)}')` } : undefined}
      />
      {layout.hole && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed z-50 rounded-[18px] shadow-[0_0_0_2px_var(--action),0_0_32px_rgba(255,71,255,0.35)]"
          style={{ left: layout.hole.x, top: layout.hole.y, width: layout.hole.w, height: layout.hole.h }}
        />
      )}

      <div
        ref={cardRef}
        role="dialog"
        aria-modal="false"
        aria-labelledby="studio-tour-title"
        className="fixed z-50 rounded-[20px] border border-white/[0.08] bg-[#202024] p-4 shadow-[0_16px_48px_rgba(0,0,0,0.6)]"
        style={{ ...position, width, visibility: layout.cardHeight ? 'visible' : 'hidden' }}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.4px] text-faint uppercase tabular-nums">
              Step {index + 1} of {steps.length}
            </p>
            <h2 id="studio-tour-title" className="mt-1 text-[17px] font-bold text-white">
              {step.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onFinish}
            aria-label="Skip the tour"
            className="grid size-7 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors duration-200 hover:bg-white/[0.08] hover:text-white"
          >
            <Close className="size-4" />
          </button>
        </div>

        <div key={step.target} className="mt-3 text-sm leading-5 text-muted-foreground animate-in fade-in duration-200">
          {step.body}
        </div>

        <div className="mt-4 flex items-center gap-2">
          <div className="flex gap-1" aria-hidden="true">
            {steps.map((item, itemIndex) => (
              <span
                key={item.target}
                className={cn(
                  'h-1.5 rounded-full transition-all duration-200',
                  itemIndex === index ? 'w-4 bg-white' : 'w-1.5 bg-white/20',
                )}
              />
            ))}
          </div>
          <div className="ml-auto flex gap-2">
            {index > 0 && (
              <button
                type="button"
                onClick={() => go(-1)}
                className="h-9 rounded-[12px] px-3 text-sm font-semibold text-muted-foreground transition-colors duration-200 hover:bg-white/[0.06] hover:text-white"
              >
                Back
              </button>
            )}
            <button
              ref={nextRef}
              type="button"
              onClick={isLast ? startCreating : () => go(1)}
              className="h-9 rounded-[12px] bg-white px-4 text-sm font-semibold text-black transition-colors duration-200 hover:bg-white/90"
            >
              {isLast ? 'Start creating' : 'Next'}
            </button>
          </div>
        </div>
      </div>
    </>
  );
};

export default StudioTour;
