import { useState, type DragEvent } from 'react';
import { Popover } from '@base-ui/react/popover';
import { type AppIcon, Check, Library, Plus, Tag, TShirt, User } from '@/components/icons';
import { cn } from 'cn';
import { REFERENCE_IMAGE_TYPES, REFERENCE_KINDS } from '@/lib/options';
import type { SavedReference } from '@/lib/reference-library';
import type { ElementKind, ReferenceImage } from '@/lib/types';
import { LibraryButton, SaveToLibrary } from './ReferenceLibrary';
import { ReferenceTile } from './ReferenceTile';
import { FrostedBubble } from './FrostedBubble';
import { badgeClass, cardClass, dropZoneClass, popupClass } from './styles';
import { UploadDialog } from './UploadDialog';

interface ReferenceSlotProps {
  /** Characters-box images only (no 'style'). */
  references: ReferenceImage[];
  /** How many more images fit under the model's total cap. */
  room: number;
  onAdd: (files: File[]) => void;
  onRemove: (id: string) => void;
  onKindChange: (id: string, kind: ElementKind) => void;
  onRetry: (id: string) => void;
  library: SavedReference[];
  onAddFromLibrary: (saved: SavedReference) => void;
  onSaveToLibrary: (id: string, name: string) => void;
  onRemoveFromLibrary: (id: string) => void;
}

const KIND_ICONS: Record<ElementKind, AppIcon> = {
  character: User,
  product: Tag,
  clothing: TShirt,
};

/** "Add your characters, products, or clothes": a drop zone, then a grid of tagged images. */
export function ReferenceSlot({
  references,
  room,
  onAdd,
  onRemove,
  onKindChange,
  onRetry,
  library,
  onAddFromLibrary,
  onSaveToLibrary,
  onRemoveFromLibrary,
}: ReferenceSlotProps) {
  const inUse = new Set(
    references.flatMap((reference) => (reference.referenceId ? [reference.referenceId] : [])),
  );
  const savedIds = new Set(library.map((saved) => saved.referenceId));
  const libraryProps = {
    library,
    inUse,
    disabled: room === 0,
    onPick: onAddFromLibrary,
    onRemove: onRemoveFromLibrary,
  };

  const [dialogOpen, setDialogOpen] = useState(false);
  const [dragging, setDragging] = useState(false);

  function handleDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    setDragging(false);
    const files = Array.from(event.dataTransfer.files ?? []);
    if (files.length && room > 0) onAdd(files);
  }

  const dropProps = {
    onDragOver: (event: DragEvent<HTMLElement>) => {
      event.preventDefault();
      setDragging(true);
    },
    onDragLeave: () => setDragging(false),
    onDrop: handleDrop,
  };

  return (
    <div className={cn(cardClass, 'p-2')}>
      <UploadDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        multiple
        accept={REFERENCE_IMAGE_TYPES.join(',')}
        hint={`Characters, products or clothes · PNG, JPG or WebP · up to ${room} more`}
        onFiles={onAdd}
      />

      {references.length === 0 ? (
        <button
          type="button"
          disabled={room === 0}
          onClick={() => setDialogOpen(true)}
          {...dropProps}
          className={cn(dropZoneClass, 'h-40', dragging && 'dash-border-active bg-white/[0.05]')}
        >
          <ReferenceIcon />
          <span className="mt-2 text-[15px] leading-5 font-semibold text-white">
            Add your characters, products, or clothes
          </span>
          <span className="text-xs font-normal text-faint">
            {room > 0 ? `Up to ${room} images · optional` : 'Reference limit reached'}
          </span>
        </button>
      ) : null}
      {references.length === 0 && (
        <LibraryButton
          {...libraryProps}
          className="mt-2 flex h-9 w-full items-center justify-center gap-2 rounded-[12px] bg-white/[0.04] text-xs font-semibold text-muted-foreground transition-colors duration-200 hover:bg-white/[0.08] hover:text-white disabled:opacity-40 data-[popup-open]:bg-white/[0.08] data-[popup-open]:text-white"
        >
          <Library className="size-4" />
          From library
          {library.length > 0 && <span className="text-faint tabular-nums">{library.length}</span>}
        </LibraryButton>
      )}
      {references.length > 0 && (
        <div
          {...dropProps}
          className={cn(
            'grid grid-cols-5 gap-2 rounded-[12px] p-1 transition-colors duration-200',
            dragging && 'bg-white/[0.05]',
          )}
        >
          {references.map((reference, index) => (
            <ReferenceTile
              key={reference.id}
              reference={reference}
              label={`Reference ${index + 1}`}
              className="aspect-square w-full"
              onRemove={() => onRemove(reference.id)}
              onRetry={() => onRetry(reference.id)}
              action={
                reference.status === 'ready' &&
                reference.url &&
                reference.kind !== 'style' && (
                  <SaveToLibrary
                    defaultName={
                      library.find((saved) => saved.referenceId === reference.referenceId)?.name ??
                      `${REFERENCE_KINDS.find((item) => item.value === reference.kind)?.label ?? 'Reference'} ${index + 1}`
                    }
                    saved={savedIds.has(reference.referenceId ?? '')}
                    onSave={(name) => onSaveToLibrary(reference.id, name)}
                  />
                )
              }
              badge={
                reference.kind !== 'style' && (
                  <KindTag
                    kind={reference.kind}
                    index={index}
                    onChange={(kind) => onKindChange(reference.id, kind)}
                  />
                )
              }
            />
          ))}
          {room > 0 && (
            <button
              type="button"
              aria-label={`Add more references (${room} left)`}
              title={`${room} more`}
              onClick={() => setDialogOpen(true)}
              className="grid aspect-square w-full place-items-center rounded-control border border-dashed border-white/[0.15] text-muted-foreground transition-colors duration-200 hover:border-white/40 hover:text-white"
            >
              <Plus className="size-5" />
            </button>
          )}
          {room > 0 && (
            <LibraryButton
              {...libraryProps}
              label="Add from library"
              className="grid aspect-square w-full place-items-center rounded-control border border-dashed border-white/[0.15] text-muted-foreground transition-colors duration-200 hover:border-white/40 hover:text-white data-[popup-open]:border-white/40 data-[popup-open]:text-white"
            >
              <Library className="size-5" />
            </LibraryButton>
          )}
        </div>
      )}
    </div>
  );
}

/** Small badge on a reference tile: shows what the image is, click to change it. */
function KindTag({
  kind,
  index,
  onChange,
}: {
  kind: ElementKind;
  index: number;
  onChange: (kind: ElementKind) => void;
}) {
  const Icon = KIND_ICONS[kind];
  const label = REFERENCE_KINDS.find((item) => item.value === kind)?.label ?? kind;

  return (
    <Popover.Root>
      <Popover.Trigger
        aria-label={`Reference ${index + 1} is a ${label.toLowerCase()} — change`}
        title={`${label} — click to change`}
        className={cn(
          badgeClass,
          'absolute bottom-1 left-1 grid size-5 place-items-center p-0 transition-colors duration-150 hover:bg-black/90 data-[popup-open]:bg-white data-[popup-open]:text-black',
        )}
      >
        <Icon className="size-3" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="bottom" align="start" sideOffset={6} className="z-50">
          <Popover.Popup className={`${popupClass} w-44 p-1`}>
            <Popover.Title className="px-2 pt-1 pb-1.5 text-[11px] font-semibold text-faint">
              This image is a…
            </Popover.Title>
            {REFERENCE_KINDS.map((item) => {
              const ItemIcon = KIND_ICONS[item.value];
              const active = item.value === kind;
              return (
                <Popover.Close
                  key={item.value}
                  onClick={() => onChange(item.value)}
                  className={cn(
                    'flex h-8 w-full items-center gap-2 rounded-md px-2 text-left text-sm font-normal transition-colors duration-150',
                    active
                      ? 'bg-white/[0.10] text-white'
                      : 'text-muted-foreground hover:bg-white/[0.06] hover:text-white',
                  )}
                >
                  <ItemIcon className="size-4 shrink-0" />
                  <span className="flex-1">{item.label}</span>
                  {active && <Check className="size-4 shrink-0" />}
                </Popover.Close>
              );
            })}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

/** Empty-slot icon: overlapping frosted circles for each kind. */
function ReferenceIcon() {
  return (
    <span className="flex -space-x-2.5">
      {[User, TShirt, Tag].map((Icon, index) => (
        <FrostedBubble key={index} className="size-10">
          <Icon className="size-4" weight="fill" />
        </FrostedBubble>
      ))}
    </span>
  );
}
