import type { KeyboardEvent } from 'react';
import { cn } from 'cn';
import type { StudioMode } from '@/lib/types';
import { ACTIVE_PILL_STYLE, MODES } from './modes';

interface ModeSwitchProps {
  value: StudioMode;
  onChange: (mode: StudioMode) => void;
}

/** Two equal tabs on a tinted track; a frosted pill slides behind the active one. */
export function ModeSwitch({ value, onChange }: ModeSwitchProps) {
  const activeIndex = Math.max(
    0,
    MODES.findIndex((mode) => mode.value === value),
  );

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const next =
      MODES[(activeIndex + (event.key === 'ArrowRight' ? 1 : MODES.length - 1)) % MODES.length];
    onChange(next.value);
    event.currentTarget.querySelector<HTMLButtonElement>(`[data-mode="${next.value}"]`)?.focus();
  }

  return (
    <div
      role="radiogroup"
      aria-label="Mode"
      onKeyDown={onKeyDown}
      className="relative grid h-12 grid-cols-2 rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-1"
    >
      <span
        aria-hidden="true"
        className="absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-[10px] border transition-transform duration-200 ease-out"
        style={{
          ...ACTIVE_PILL_STYLE,
          transform: `translateX(${activeIndex * 100}%)`,
        }}
      />

      {MODES.map((mode) => {
        const Icon = mode.icon;
        const active = mode.value === value;

        return (
          <button
            key={mode.value}
            type="button"
            role="radio"
            data-mode={mode.value}
            aria-checked={active}
            title={mode.hint}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(mode.value)}
            className={cn(
              'relative z-[1] flex items-center justify-center gap-2 rounded-[10px] text-sm font-semibold whitespace-nowrap transition-colors duration-200',
              active ? 'text-white' : 'text-white/45 hover:text-white/80',
            )}
          >
            <Icon className="size-4 shrink-0" />
            {mode.label}
          </button>
        );
      })}
    </div>
  );
}
