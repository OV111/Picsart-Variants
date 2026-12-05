import { Popover } from '@base-ui/react/popover';
import { ChevronDown, Spinner, Wand } from '@/components/icons';
import { ENHANCE_DIRECTIONS } from '@/lib/inspire';
import { cn } from 'cn';
import { ACTIVE_PILL_STYLE } from './modes';
import { controlText, popupClass } from './styles';

interface InspireButtonProps {
  hasPrompt: boolean;
  loading: boolean;
  disabled: boolean;
  onInspire: (directionId?: string) => void;
}

// The frosted pill is inline, so hover and open brighten it instead of swapping the background.
const buttonClass = `ml-auto flex h-8 shrink-0 items-center gap-1.5 rounded-[10px] border px-2.5 ${controlText} text-inspire transition-[filter,color] duration-200 hover:text-white hover:brightness-125 disabled:opacity-40 data-[popup-open]:text-white data-[popup-open]:brightness-125`;

/**
 * Empty prompt → "Inspire me" writes a fresh idea.
 * Prompt typed → "Enhance" opens "Enhance in a direction" (Just enhance, Cinematic, Anime…).
 * Icon-only below `sm`; the label lives in aria-label/title.
 */
export function InspireButton({ hasPrompt, loading, disabled, onInspire }: InspireButtonProps) {
  const icon = loading ? (
    <Spinner className="size-4 animate-spin" />
  ) : (
    <Wand className="size-4" />
  );

  if (!hasPrompt) {
    return (
      <button
        type="button"
        disabled={disabled || loading}
        onClick={() => onInspire()}
        aria-label="Inspire me — write a prompt idea"
        title="Write a prompt idea for this mode"
        className={buttonClass}
        style={ACTIVE_PILL_STYLE}
      >
        {icon}
        <span className="hidden sm:inline">{loading ? 'Thinking…' : 'Inspire me'}</span>
      </button>
    );
  }

  return (
    <Popover.Root>
      <Popover.Trigger
        disabled={disabled || loading}
        aria-label="Enhance prompt"
        title="Refine your prompt, optionally in a style direction"
        className={buttonClass}
        style={ACTIVE_PILL_STYLE}
      >
        {icon}
        <span className="hidden sm:inline">{loading ? 'Enhancing…' : 'Enhance'}</span>
        {!loading && <ChevronDown className="hidden size-3.5 sm:block" />}
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Positioner
          side="bottom"
          align="end"
          sideOffset={6}
          collisionPadding={8}
          className="z-50"
        >
          <Popover.Popup className={`${popupClass} max-h-[min(var(--available-height),26rem)] w-56 overflow-y-auto py-2`}>
            <Popover.Title className="px-3.5 pt-1 pb-2 text-xs font-semibold text-faint">
              Enhance in a direction
            </Popover.Title>
            {ENHANCE_DIRECTIONS.map((direction, index) => (
              <Popover.Close
                key={direction.id}
                onClick={() => onInspire(direction.id)}
                className={cn(
                  'flex h-9 w-full items-center px-3.5 text-left text-sm font-normal text-muted-foreground transition-colors duration-150 hover:bg-white/[0.06] hover:text-white',
                  index === 0 && 'mb-1 border-b border-border pb-1 font-semibold text-white',
                )}
              >
                {direction.label}
              </Popover.Close>
            ))}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
