import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { MotionTransfer, ObjectSwap } from '@/components/icons';
import { cn } from 'cn';
import type { StudioMode } from '@/lib/types';

const modes = [
  {
    value: 'motion',
    label: 'Motion transfer',
    icon: MotionTransfer,
    hint: 'Keeps only the motion. Everything else is new.',
  },
  {
    value: 'object',
    label: 'Object swap',
    icon: ObjectSwap,
    hint: 'Changes only what you pick. Everything else stays the same.',
  },
] as const;

interface ModeSwitchProps {
  value: StudioMode;
  onChange: (mode: StudioMode) => void;
}

/**
 * Mode tabs on a shared tinted track. Concentric corners (Higgsfield's values):
 * 40px bar with 12px radius and 4px inset, 32px tabs/pill with 8px radius.
 * Tabs keep the island's 10px side padding. A frosted pill slides and resizes
 * to sit behind the active tab.
 */
export function ModeSwitch({ value, onChange }: ModeSwitchProps) {
  const activeIndex = modes.findIndex((mode) => mode.value === value);
  const trackRef = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<{ left: number; width: number } | null>(null);

  // Measure the active tab so the pill matches its position and width.
  useLayoutEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const measure = () => {
      const tab = track.querySelector<HTMLButtonElement>(`[data-mode="${value}"]`);
      if (tab) setPill({ left: tab.offsetLeft, width: tab.offsetWidth });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(track);
    return () => observer.disconnect();
  }, [value]);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const next =
      modes[(activeIndex + (event.key === 'ArrowRight' ? 1 : modes.length - 1)) % modes.length];
    onChange(next.value);
    event.currentTarget.querySelector<HTMLButtonElement>(`[data-mode="${next.value}"]`)?.focus();
  }

  return (
    <div
      ref={trackRef}
      role="radiogroup"
      aria-label="Mode"
      onKeyDown={onKeyDown}
      className="relative flex h-10 items-center rounded-[12px] bg-white/[0.04] p-1"
    >
      {/* Sliding pill behind the active tab */}
      {pill && (
        <span
          aria-hidden="true"
          className="absolute inset-y-1 rounded-[8px] border border-white/[0.05] shadow-[0_2px_2px_rgba(0,0,0,0.12),inset_0_2px_3px_rgba(255,255,255,0.05)] transition-[left,width] duration-200 ease-out"
          style={{
            left: pill.left,
            width: pill.width,
            background:
              'linear-gradient(148.9deg, rgba(255,255,255,0.04) 22.6%, rgba(255,255,255,0.06) 51.3%, rgba(255,255,255,0.02) 79.9%), rgba(35,38,42,0.75)',
          }}
        />
      )}

      {modes.map((mode) => {
        const Icon = mode.icon;
        const active = mode.value === value;

        return (
          <button
            key={mode.value}
            type="button"
            role="radio"
            data-mode={mode.value}
            aria-checked={active}
            aria-label={mode.label}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(mode.value)}
            className={cn(
              // Higgsfield tab type: 12px / 500 / 16px line height; white when selected, 50% when not.
              'group/mode relative z-[1] hover:z-50 focus-visible:z-50 flex h-8 items-center gap-2 rounded-[8px] px-2.5 text-xs leading-4 font-medium tracking-normal whitespace-nowrap transition-colors duration-200 ease-out',
              active ? 'text-white' : 'text-white/50 hover:text-white/80',
            )}
          >
            <Icon className="size-4 shrink-0" />
            <span className="hidden sm:inline">{mode.label}</span>

            {/* Preview card. The gray box is the slot for the sample clip. */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-full left-0 z-20 mb-3 w-64 translate-y-1 rounded-[12px] border border-white/10 bg-[#1a1c20] p-2 text-left whitespace-normal opacity-0 shadow-[0_8px_24px_rgba(0,0,0,0.4)] transition-[opacity,translate] duration-150 ease-out group-hover/mode:translate-y-0 group-hover/mode:opacity-100 group-focus-visible/mode:translate-y-0 group-focus-visible/mode:opacity-100"
            >
              <span className="block aspect-video w-full rounded-[8px] bg-white/10" />
              <span className="mt-2 block px-1 pb-1 text-xs leading-4 font-normal text-white/70">
                {mode.hint}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
