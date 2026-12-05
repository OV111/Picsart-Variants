import { useState, type FormEvent, type ReactNode } from 'react';
import { Popover } from '@base-ui/react/popover';
import { Bookmark, Library, Trash } from '@/components/icons';
import { REFERENCE_KINDS } from '@/lib/options';
import type { SavedReference } from '@/lib/reference-library';
import { cn } from 'cn';
import { popupClass } from './styles';

const kindLabel = (kind: SavedReference['kind']) =>
  REFERENCE_KINDS.find((item) => item.value === kind)?.label ?? kind;

interface LibraryButtonProps {
  library: SavedReference[];
  /** referenceIds already in this run, shown as added. */
  inUse: ReadonlySet<string>;
  disabled: boolean;
  onPick: (saved: SavedReference) => void;
  onRemove: (id: string) => void;
  className: string;
  /** Accessible name when the trigger shows only an icon. */
  label?: string;
  children: ReactNode;
}

/** "From library": saved characters and products, so one look carries across a campaign. */
export function LibraryButton({
  library,
  inUse,
  disabled,
  onPick,
  onRemove,
  className,
  label,
  children,
}: LibraryButtonProps) {
  return (
    <Popover.Root>
      <Popover.Trigger disabled={disabled} aria-label={label} title={label} className={className}>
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
}

/** Small corner button on a reference tile: name it and keep it in the library. */
export function SaveToLibrary({
  defaultName,
  saved,
  onSave,
}: {
  defaultName: string;
  saved: boolean;
  onSave: (name: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(defaultName);

  function submit(event: FormEvent) {
    event.preventDefault();
    onSave(name);
    setOpen(false);
  }

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        if (next) setName(defaultName);
        setOpen(next);
      }}
    >
      <Popover.Trigger
        aria-label={saved ? 'Saved in library — rename' : 'Save to library'}
        title={saved ? 'Saved in library' : 'Save to library'}
        className={cn(
          'absolute top-0.5 left-0.5 grid size-5 place-items-center rounded-full bg-black/70 text-white transition-opacity duration-150 focus-visible:opacity-100 data-[popup-open]:opacity-100',
          saved ? 'opacity-100' : 'opacity-0 group-hover/tile:opacity-100',
        )}
      >
        <Bookmark className="size-2.5" weight={saved ? 'fill' : 'bold'} />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="bottom" align="start" sideOffset={6} collisionPadding={8} className="z-50">
          <Popover.Popup className={`${popupClass} w-60 p-3`}>
            <form onSubmit={submit}>
              <Popover.Title className="text-xs font-semibold text-muted-foreground">
                Save to library as
              </Popover.Title>
              <input
                autoFocus
                value={name}
                maxLength={40}
                onChange={(event) => setName(event.target.value)}
                aria-label="Name"
                placeholder="e.g. Model Anna"
                className="mt-2 h-8 w-full rounded-control border border-border bg-transparent px-2 text-sm outline-none placeholder:text-faint focus-visible:border-muted-foreground"
              />
              <button
                type="submit"
                className="mt-2 flex h-8 w-full items-center justify-center gap-1.5 rounded-control bg-white text-xs font-semibold text-black transition-colors duration-150 hover:bg-white/90"
              >
                <Library className="size-3.5" />
                Save
              </button>
            </form>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
