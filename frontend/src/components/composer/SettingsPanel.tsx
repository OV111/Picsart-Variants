import type * as React from 'react';
import { Popover } from '@base-ui/react/popover';
import { Dice, Sliders } from '@/components/icons';
import { cn } from 'cn';
import {
  ASPECT_RATIOS,
  type CostEstimate,
  DURATIONS,
  getModel,
  MAX_SEED,
  randomSeed,
  RESOLUTION_FACTOR,
  RESOLUTIONS,
  VARIATION_COUNTS,
} from '@/lib/options';
import type { ComposerSettings } from '@/lib/types';
import { pickerClass } from './styles';

interface SettingsPanelProps {
  model: string;
  settings: ComposerSettings;
  estimate: CostEstimate;
  onSettingsChange: (settings: ComposerSettings) => void;
}


export function SettingsPanel({
  model,
  settings,
  estimate,
  onSettingsChange,
}: SettingsPanelProps) {
  const modelOption = getModel(model);
  function update(patch: Partial<ComposerSettings>) {
    onSettingsChange({ ...settings, ...patch });
  }

  const { controls } = modelOption;
  const followsSource = !controls.resolution && !controls.aspect && !controls.duration;
  const summary = [
    controls.resolution ? settings.resolution : null,
    controls.aspect ? settings.aspect : null,
    controls.duration ? settings.duration : null,
    `×${settings.variations}`,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Popover.Root>
      <Popover.Trigger
        title={summary}
        className={`${pickerClass} max-w-[14rem] data-[popup-open]:text-white`}
        aria-label="Generation settings"
      >
        <Sliders className="size-4 shrink-0" />
        <span className="truncate">{summary}</span>
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Positioner side="top" align="end" sideOffset={10} className="z-50">
          <Popover.Popup className="w-[min(18rem,calc(100vw-2rem))] origin-[var(--transform-origin)] rounded-card border border-border bg-card p-4 text-sm shadow-[0_16px_48px_rgba(0,0,0,0.6)] transition-[transform,opacity] duration-150 data-[ending-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:scale-95 data-[starting-style]:opacity-0">
            <Popover.Title className="text-sm font-semibold">
              Generation settings
            </Popover.Title>

            <div className="mt-3 space-y-3">
              {followsSource && (
                <p className="rounded-control bg-white/[0.04] px-2.5 py-2 text-xs font-normal text-muted-foreground">
                  {modelOption.label} keeps your clip's length, framing and resolution.
                </p>
              )}

              {controls.resolution && (
              <Field label="Resolution">
                <Chips
                  options={RESOLUTIONS}
                  hints={RESOLUTIONS.map((resolution) =>
                    (RESOLUTION_FACTOR[resolution] ?? 1) === 1
                      ? '1 credit / second'
                      : `${RESOLUTION_FACTOR[resolution]} credits / second`,
                  )}
                  value={settings.resolution}
                  onChange={(resolution) => update({ resolution })}
                />
              </Field>
              )}

              {controls.aspect && (
              <Field label="Aspect ratio">
                <Chips
                  options={ASPECT_RATIOS}
                  value={settings.aspect}
                  onChange={(aspect) => update({ aspect })}
                />
              </Field>
              )}

              {controls.duration && (
              <Field label="Duration">
                <Chips
                  options={DURATIONS}
                  value={settings.duration}
                  onChange={(duration) => update({ duration })}
                />
              </Field>
              )}

              <Field label="Variations">
                <Chips
                  options={VARIATION_COUNTS.map(String)}
                  value={String(settings.variations)}
                  onChange={(count) => update({ variations: Number(count) })}
                />
              </Field>

              {controls.seed && (
              <Field label="Seed">
                <div className="flex items-center gap-2">
                  <Chips
                    options={['Random', 'Fixed']}
                    value={settings.seed === null ? 'Random' : 'Fixed'}
                    onChange={(choice) =>
                      update({ seed: choice === 'Random' ? null : randomSeed() })
                    }
                  />
                  {settings.seed !== null && (
                    <>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={MAX_SEED}
                        aria-label="Seed value"
                        value={settings.seed}
                        onChange={(event) => {
                          const next = Number.parseInt(event.target.value, 10);
                          update({
                            seed: Number.isNaN(next)
                              ? 0
                              : Math.min(MAX_SEED, Math.max(0, next)),
                          });
                        }}
                        className="h-7 w-full min-w-0 rounded-control border border-border bg-transparent px-2 text-xs tabular-nums outline-none focus-visible:border-muted-foreground"
                      />
                      <button
                        type="button"
                        aria-label="New random seed"
                        onClick={() => update({ seed: randomSeed() })}
                        className="grid size-7 shrink-0 place-items-center rounded-control border border-border bg-transparent text-muted-foreground transition-colors duration-200 hover:bg-white/[0.04] hover:text-white"
                      >
                        <Dice className="size-3" />
                      </button>
                    </>
                  )}
                </div>
                <p className="mt-1.5 text-xs font-normal text-faint">
                  Fix the seed to reproduce a result with the same prompt.
                </p>
              </Field>
              )}
            </div>

            <div className="mt-4 flex items-baseline justify-between gap-3 border-t border-border pt-3">
              <span className="text-xs font-normal text-muted-foreground">
                {estimate.isUpperBound ? 'up to ' : ''}
                {estimate.seconds}s
                {estimate.resolution &&
                  ` × ${estimate.resolution}${estimate.factor !== 1 ? ` (×${estimate.factor})` : ''}`}{' '}
                × {estimate.variations}
              </span>
              <span className="text-sm font-semibold whitespace-nowrap tabular-nums">
                {estimate.isUpperBound ? '≤ ' : ''}
                {estimate.credits} credits
              </span>
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 text-xs font-medium text-muted-foreground">{label}</p>
      {children}
    </div>
  );
}

interface ChipsProps {
  options: readonly string[];
  /** Optional tooltip per option, same order as `options`. */
  hints?: readonly string[];
  value: string;
  onChange: (value: string) => void;
}

export function Chips({ options, hints, value, onChange }: ChipsProps) {
  return (
    <div className="flex flex-wrap gap-1">
      {options.map((option, index) => {
        const active = option === value;
        return (
          <button
            key={option}
            type="button"
            aria-pressed={active}
            title={hints?.[index]}
            onClick={() => onChange(option)}
            className={cn(
              'h-7 rounded-control border px-2.5 text-xs font-semibold whitespace-nowrap transition-colors duration-200',
              active
                ? 'border-transparent bg-white text-black'
                : 'border-border bg-transparent text-muted-foreground hover:bg-white/[0.04] hover:text-white',
            )}
          >
            {option}
          </button>
        );
      })}
    </div>
  );
}
