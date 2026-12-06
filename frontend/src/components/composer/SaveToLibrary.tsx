import { useState, type FormEvent } from 'react';
import { Popover } from '@base-ui/react/popover';
import { useCloseOnScroll } from '@/hooks/useCloseOnScroll';
import { Bookmark, Library } from '@/components/icons';
import { cn } from 'cn';
import { popupClass } from './styles';

const SaveToLibrary = ({
  defaultName,
  saved,
  onSave,
}: {
  defaultName: string;
  saved: boolean;
  onSave: (name: string) => void;
}) => {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(defaultName);
  const triggerRef = useCloseOnScroll(open, () => setOpen(false));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSave(name);
    setOpen(false);
  };

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        if (next) setName(defaultName);
        setOpen(next);
      }}
    >
      <Popover.Trigger
        ref={triggerRef}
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
};

export default SaveToLibrary;
