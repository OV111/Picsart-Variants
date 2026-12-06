import type * as React from 'react';
import { Popover } from '@base-ui/react/popover';
import useScrollClosingPopover from '@/hooks/useCloseOnScroll';
import { Check, ChevronRight, Sliders } from '@/components/icons';
import { cn } from 'cn';
import {
  ASPECT_RATIOS,
  DURATIONS,
  getModel,
  RESOLUTION_FACTOR,
  RESOLUTIONS,
  VARIATION_COUNTS,
} from '@/lib/options';
import type { ComposerSettings, CostEstimate, GridAxisItem } from '@/lib/types';
import { cellKey } from '@/lib/variation-grid';
import { popupClass, rowClass } from './styles';

interface VariationGridProps {
  rows: GridAxisItem[];
  columns: GridAxisItem[];
  cells: string[];
  max: number;
  onToggle: (cell: string) => void;
}

interface SettingsPanelProps {
  model: string;
  settings: ComposerSettings;
  estimate: CostEstimate;
  onSettingsChange: (settings: ComposerSettings) => void;
  variationCount: number;
  grid: VariationGridProps | null;
  creditLimit: number | null;
  onCreditLimitChange: (limit: number | null) => void;
  remaining: number;
  costIssue: string | null;
}

const DEFAULT_CREDIT_LIMIT = 50;

const SettingsPanel = ({
  model,
  settings,
  estimate,
  onSettingsChange,
  variationCount,
  grid,
  creditLimit,
  onCreditLimitChange,
  remaining,
  costIssue,
}: SettingsPanelProps) => {
  const modelOption = getModel(model);
  const popover = useScrollClosingPopover();
  const update = (patch: Partial<ComposerSettings>) => {
    onSettingsChange({ ...settings, ...patch });
  };

  const { controls } = modelOption;
  const followsSource = !controls.resolution && !controls.aspect && !controls.duration;
  const summary = [
    controls.resolution ? settings.resolution : null,
    controls.aspect ? settings.aspect : null,
    controls.duration ? settings.duration : null,
    `×${variationCount}`,
    settings.keepAudio ? null : 'Muted',
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Popover.Root {...popover.root}>
      <Popover.Trigger ref={popover.triggerRef} className={rowClass} aria-label={`Generation settings: ${summary}`}
        title="Resolution, aspect ratio, length and number of variations"
      >
        <Sliders className="size-5 shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-medium text-faint">Settings</span>
          <span className="block truncate text-sm font-semibold text-white">{summary}</span>
        </span>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
      </Popover.Trigger>

      <Popover.Portal>
        {/* Beside the panel, bottom-aligned with the row: too tall to sit above it. The offset
            clears the panel's own padding and border. No room on the right (phones) → above. */}
        <Popover.Positioner
          side="right"
          align="end"
          sideOffset={22}
          collisionPadding={8}
          collisionAvoidance={{ side: 'flip', align: 'shift', fallbackAxisSide: 'start' }}
          className="z-50"
        >
          <Popover.Popup
            className={cn(
              popupClass,
              'max-h-[var(--available-height)] overflow-y-auto p-4 text-sm',
              grid ? 'w-[min(24rem,calc(100vw-2rem))]' : 'w-[min(18rem,calc(100vw-2rem))]',
            )}
          >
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

              {grid ? (
                <Field label={`Variations · ${variationCount} of up to ${grid.max}`}>
                  <VariationGrid {...grid} />
                </Field>
              ) : (
                <Field label="Variations">
                  <Chips
                    options={VARIATION_COUNTS.map(String)}
                    value={String(settings.variations)}
                    onChange={(count) => update({ variations: Number(count) })}
                  />
                </Field>
              )}

              <Field label="Audio">
                <Chips
                  options={['Keep original', 'Mute']}
                  value={settings.keepAudio ? 'Keep original' : 'Mute'}
                  onChange={(choice) => update({ keepAudio: choice === 'Keep original' })}
                />
              </Field>
            </div>

            <div className="mt-3">
              <Field label="Credit limit">
                <div className="flex items-center gap-2">
                  <Chips
                    options={['No limit', 'Set']}
                    value={creditLimit === null ? 'No limit' : 'Set'}
                    onChange={(choice) =>
                      onCreditLimitChange(choice === 'Set' ? DEFAULT_CREDIT_LIMIT : null)
                    }
                  />
                  {creditLimit !== null && (
                    <input
                      type="number"
                      inputMode="numeric"
                      min={1}
                      aria-label="Most credits one run may cost"
                      value={creditLimit}
                      onChange={(event) => {
                        const next = Number.parseInt(event.target.value, 10);
                        onCreditLimitChange(Number.isNaN(next) ? 1 : Math.max(1, next));
                      }}
                      className="h-7 w-20 shrink-0 rounded-control border border-border bg-transparent px-2 text-xs tabular-nums outline-none focus-visible:border-muted-foreground"
                    />
                  )}
                </div>
                <p className="mt-1.5 text-xs font-normal text-faint">
                  Generate stays off when a run would cost more.
                </p>
              </Field>
            </div>

            <div className="mt-4 flex items-baseline justify-between gap-3 border-t border-border pt-3">
              <span className="text-xs font-normal text-muted-foreground">
                {estimate.isUpperBound ? 'up to ' : ''}
                {estimate.seconds}s
                {estimate.resolution &&
                  ` × ${estimate.resolution}${estimate.factor !== 1 ? ` (×${estimate.factor})` : ''}`}{' '}
                × {estimate.variations}
              </span>
              <span
                className={cn(
                  'text-sm font-semibold whitespace-nowrap tabular-nums',
                  costIssue && 'text-destructive',
                )}
              >
                {estimate.isUpperBound ? '≤ ' : ''}
                {estimate.credits} credits
              </span>
            </div>
            <p
              className={cn(
                'mt-1 text-right text-xs font-normal tabular-nums',
                costIssue ? 'text-destructive' : 'text-faint',
              )}
            >
              {costIssue ?? `${remaining} left${creditLimit !== null ? ` · limit ${creditLimit}` : ''}`}
            </p>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
};

export const Field = ({ label, children }: { label: string; children: React.ReactNode }) => {
  return (
    <div>
      <p className="mb-1.5 text-xs font-medium text-muted-foreground">{label}</p>
      {children}
    </div>
  );
};

interface ChipsProps {
  options: readonly string[];
  hints?: readonly string[];
  value: string;
  onChange: (value: string) => void;
}

export const Chips = ({ options, hints, value, onChange }: ChipsProps) => {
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
                : 'border-border bg-transparent text-muted-foreground hover:bg-white/[0.06] hover:text-white',
            )}
          >
            {option}
          </button>
        );
      })}
    </div>
  );
};

const VariationGrid = ({ rows, columns, cells, max, onToggle }: VariationGridProps) => {
  const full = cells.length >= max;
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-separate border-spacing-1 text-xs">
        <thead>
          <tr>
            <th scope="col" className="w-16" />
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                title={column.label}
                className="max-w-20 truncate px-1 text-center font-medium text-muted-foreground"
              >
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              <th scope="row" className="truncate pr-1 text-left font-medium text-muted-foreground">
                {row.label}
              </th>
              {columns.map((column) => {
                const cell = cellKey(row.key, column.key);
                const on = cells.includes(cell);
                const locked = on ? cells.length === 1 : full;
                return (
                  <td key={column.key} className="p-0">
                    <button
                      type="button"
                      aria-pressed={on}
                      aria-label={`${row.label} × ${column.label}`}
                      title={
                        locked && !on
                          ? `Up to ${max} variations per run`
                          : `${row.label} × ${column.label}`
                      }
                      disabled={locked}
                      onClick={() => onToggle(cell)}
                      className={cn(
                        'grid h-8 w-full place-items-center rounded-control border transition-colors duration-200',
                        on
                          ? 'border-transparent bg-white text-black'
                          : 'border-border text-muted-foreground hover:bg-white/[0.06] hover:text-white',
                        locked && !on && 'opacity-40 hover:bg-transparent',
                        locked && on && 'cursor-default',
                      )}
                    >
                      {on && <Check className="size-3.5" weight="bold" />}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default SettingsPanel;
