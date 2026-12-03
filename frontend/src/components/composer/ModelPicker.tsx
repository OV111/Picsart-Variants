import { Popover } from '@base-ui/react/popover';
import { Check, ChevronDown, Model } from '@/components/icons';
import { getModel, MODELS } from '@/lib/options';
import { cn } from 'cn';
import { pickerClass } from './styles';

interface ModelPickerProps {
  model: string;
  onChange: (modelId: string) => void;
}

/** Model pill (Picsart's "Seedance 2.5" slot) with each model's limits in the list. */
export function ModelPicker({ model, onChange }: ModelPickerProps) {
  const current = getModel(model);

  return (
    <Popover.Root>
      <Popover.Trigger
        aria-label={`Model: ${current.label}`}
        className={cn(pickerClass, 'max-w-[12rem] data-[popup-open]:text-white')}
      >
        <Model className="size-4 shrink-0" />
        <span className="truncate">{current.label}</span>
        <ChevronDown className="size-3.5 shrink-0" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="top" align="start" sideOffset={10} collisionPadding={8} className="z-50">
          <Popover.Popup className="w-72 origin-[var(--transform-origin)] rounded-card border border-border bg-card p-1.5 shadow-[0_16px_48px_rgba(0,0,0,0.6)] outline-none transition-[transform,opacity] duration-150 data-[ending-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:scale-95 data-[starting-style]:opacity-0">
            <Popover.Title className="px-2.5 pt-1.5 pb-1 text-xs font-semibold text-faint">
              Model
            </Popover.Title>
            {MODELS.map((option) => {
              const active = option.id === current.id;
              return (
                <Popover.Close
                  key={option.id}
                  onClick={() => onChange(option.id)}
                  className={cn(
                    'flex w-full items-start gap-2.5 rounded-control px-2.5 py-2 text-left transition-colors duration-150 hover:bg-white/[0.04]',
                    active ? 'text-white' : 'text-muted-foreground hover:text-white',
                  )}
                >
                  <Model className="mt-0.5 size-4 shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{option.label}</span>
                    <span className="mt-0.5 block text-xs font-normal text-faint">
                      {option.minSourceSeconds}–{option.maxSourceSeconds}s clips · up to{' '}
                      {option.maxReferenceImages} references
                      {!option.controls.resolution && ' · keeps source format'}
                    </span>
                  </span>
                  {active && <Check className="mt-0.5 size-4 shrink-0" />}
                </Popover.Close>
              );
            })}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
