import type { ReactNode } from 'react';
import { Popover } from '@base-ui/react/popover';
import useScrollClosingPopover from '@/hooks/useCloseOnScroll';
import { Bookmark, Trash } from '@/components/icons';
import { REFERENCE_KINDS } from '@/lib/options';
import { popupClass } from './styles';
import type { SavedReference } from '@/lib/types';

const kindLabel = (kind: SavedReference['kind']) =>
  REFERENCE_KINDS.find((item) => item.value === kind)?.label ?? kind;

interface LibraryButtonProps {
  library: SavedReference[];
  inUse: ReadonlySet<string>;
  disabled: boolean;
  onPick: (saved: SavedReference) => void;
  onRemove: (id: string) => void;
  className: string;
  label?: string;
  hint?: string;
  children: ReactNode;
}

const LibraryButton = ({
  library,
  inUse,
  disabled,
  onPick,
  onRemove,
  className,
  label,
  hint,
  children,
}: LibraryButtonProps) => {
  const popover = useScrollClosingPopover();
  return (
    <Popover.Root {...popover.root}>
      <Popover.Trigger ref={popover.triggerRef} disabled={disabled} aria-label={label} title={hint ?? label} className={className}>
        {children}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="bottom" align="start" sideOffset={6} collisionPadding={8} className="z-50">
          <Popover.Popup className={`${popupClass} w-[min(20rem,calc(100vw-2rem))] p-1`}>
            <Popover.Title className="px-2 pt-1.5 pb-1 text-[11px] font-semibold text-faint">
              Your library
            </Popover.Title>
            {library.length === 0 ? (
              <p className="px-2 pt-1 pb-3 text-xs font-normal text-muted-foreground">
                Nothing saved yet. Hover an uploaded reference and press{' '}
                <Bookmark className="inline size-3.5 align-[-2px]" /> to keep it for later runs.
              </p>
            ) : (
              <ul className="max-h-72 overflow-y-auto">
                {library.map((saved) => {
                  const added = inUse.has(saved.referenceId);
                  return (
                    <li key={saved.id} className="group/item flex items-center gap-1">
                      <Popover.Close
                        disabled={added}
                        onClick={() => onPick(saved)}
                        className="flex min-w-0 flex-1 items-center gap-2.5 rounded-md p-1.5 text-left transition-colors duration-150 hover:bg-white/[0.06] disabled:opacity-50 disabled:hover:bg-transparent"
                      >
                        <img src={saved.url} alt="" className="size-9 shrink-0 rounded-md object-cover" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-white">{saved.name}</span>
                          <span className="block text-[11px] font-normal text-faint">
                            {added ? 'Already added' : kindLabel(saved.kind)}
                          </span>
                        </span>
                      </Popover.Close>
                      <button
                        type="button"
                        onClick={() => onRemove(saved.id)}
                        aria-label={`Remove ${saved.name} from the library`}
                        className="grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground opacity-0 transition-[opacity,color] duration-150 group-hover/item:opacity-100 hover:text-white focus-visible:opacity-100"
                      >
                        <Trash className="size-4" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
};

export default LibraryButton;
