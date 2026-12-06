import { Popover } from '@base-ui/react/popover';
import useScrollClosingPopover from '@/hooks/useCloseOnScroll';
import { Check, ChevronRight } from '@/components/icons';
import { getModel, MODELS } from '@/lib/options';
import { cn } from 'cn';
import { popupClass, rowClass } from './styles';

interface ModelPickerProps {
  model: string;
  onChange: (modelId: string) => void;
}

const ModelPicker = ({ model, onChange }: ModelPickerProps) => {
  const current = getModel(model);
  const popover = useScrollClosingPopover();

  return (
    <Popover.Root {...popover.root}>
      <Popover.Trigger
        ref={popover.triggerRef}
        aria-label={`Model: ${current.label} — change`}
        title={`${current.label} — click to change the model`}
        className={rowClass}
      >
        <img src={current.logo} alt="" className="size-5 shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-medium text-faint">Model</span>
          <span className="block truncate text-sm font-semibold text-white">{current.label}</span>
        </span>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="top" align="start" sideOffset={8} collisionPadding={8} className="z-50">
          <Popover.Popup className={cn(popupClass, 'max-h-[var(--available-height)] w-[var(--anchor-width)] overflow-y-auto rounded-[20px] p-2')}>
            <Popover.Title className="px-3 pt-1.5 pb-1 text-xs font-semibold text-faint">
              Model
            </Popover.Title>
            <div className="flex flex-col gap-1">
              {MODELS.map((option) => {
                const active = option.id === current.id;
                return (
                  <Popover.Close
                    key={option.id}
                    onClick={() => onChange(option.id)}
                    className={cn(
                      'flex w-full items-start gap-2.5 rounded-[12px] px-3 py-2.5 text-left transition-colors duration-150',
                      active
                        ? 'bg-white/[0.10] text-white'
                        : 'text-muted-foreground hover:bg-white/[0.06] hover:text-white',
                    )}
                  >
                    <img src={option.logo} alt="" className="mt-0.5 size-4 shrink-0" />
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
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
};

export default ModelPicker;
