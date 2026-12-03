import type * as React from 'react';
import { MotionTransfer, ObjectSwap } from '@/components/icons';
import { cn } from 'cn';
import type { StudioMode } from '@/lib/types';

const modes = [
  { value: 'motion', label: 'Motion transfer', icon: MotionTransfer },
  { value: 'object', label: 'Object swap', icon: ObjectSwap },
] as const;

interface ModeSwitchProps {
  value: StudioMode;
  onChange: (mode: StudioMode) => void;
}

/**
 * Two equal tabs with a frosted pill that slides behind the active one.
 * 40px track (white 5% + white 10% border, 12px radius), 32px tabs, 8px pill.
 */
export function ModeSwitch({ value, onChange }: ModeSwitchProps) {
  const activeIndex = modes.findIndex((mode) => mode.value === value);

  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const next = modes[(activeIndex + (event.key === 'ArrowRight' ? 1 : modes.length - 1)) % modes.length];
    onChange(next.value);
    event.currentTarget.querySelector<HTMLButtonElement>(`[data-mode="${next.value}"]`)?.focus();
  }

  return (
    <div
      role="radiogroup"
      aria-label="Mode"
      onKeyDown={onKeyDown}
      className="relative grid h-10 grid-cols-2 gap-1 rounded-xl p-[3px] sm:w-[302px]"
    >
      {/* Sliding pill behind the active tab */}
      <span
        aria-hidden="true"
        className="absolute top-[3px] bottom-[3px] left-[3px] w-[calc(50%-5px)] rounded-control border border-white/[0.05] shadow-[0_2px_2px_rgba(0,0,0,0.12),inset_0_2px_3px_rgba(255,255,255,0.05)] transition-transform duration-200 ease-out"
        style={{
          transform: `translateX(${activeIndex === 0 ? '0' : 'calc(100% + 4px)'})`,
          background:
            'linear-gradient(148.9deg, rgba(255,255,255,0.04) 22.6%, rgba(255,255,255,0.06) 51.3%, rgba(255,255,255,0.02) 79.9%), rgba(35,38,42,0.75)',
        }}
      />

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
            title={mode.label}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(mode.value)}
            className={cn(
              'relative z-[1] flex h-8 items-center justify-center gap-1.5 rounded-control px-3 text-sm font-semibold whitespace-nowrap transition-colors duration-200 ease-out',
              active ? 'text-white' : 'text-inspire hover:bg-white/[0.04] hover:text-white',
            )}
          >
            <Icon className="size-4 shrink-0" />
            <span className="hidden sm:inline">{mode.label}</span>
          </button>
        );
      })}
    </div>
  );
}
