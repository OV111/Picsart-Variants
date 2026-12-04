import { useState, type DragEvent } from 'react';
import { Popover } from '@base-ui/react/popover';
import { type AppIcon, Characters, Check, Tag, TShirt, User } from '@/components/icons';
import { cn } from 'cn';
import { REFERENCE_IMAGE_TYPES, REFERENCE_KINDS } from '@/lib/options';
import type { ElementKind, ReferenceImage } from '@/lib/types';
import { ReferenceTile } from './ReferenceTile';
import { badgeClass, tileClass } from './styles';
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
}

const KIND_ICONS: Record<ElementKind, AppIcon> = {
  character: User,
  product: Tag,
  clothing: TShirt,
};

/** The Characters box: "Add your characters, products, or clothes", each image tagged. */
export function ReferenceSlot({
  references,
  room,
  onAdd,
  onRemove,
  onKindChange,
  onRetry,
}: ReferenceSlotProps) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dragging, setDragging] = useState(false);

  function handleDrop(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault();
    setDragging(false);
    const files = Array.from(event.dataTransfer.files ?? []);
    if (files.length) onAdd(files);
  }

  return (
    <>
      <UploadDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        multiple
        accept={REFERENCE_IMAGE_TYPES.join(',')}
        hint={`Characters, products or clothes · PNG, JPG or WebP · up to ${room} more`}
        onFiles={onAdd}
      />

      {room > 0 && (
        <button
          type="button"
          aria-label="Add your characters, products, or clothes"
          title="Add your characters, products, or clothes"
          onClick={() => setDialogOpen(true)}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={cn(tileClass, 'w-auto px-2', dragging && 'border-white bg-white/[0.08] text-white')}
        >
          <Characters className="mt-2 mb-auto size-4" />
          <span className="text-[10px] font-semibold">Characters</span>
        </button>
      )}

      {references.map((reference, index) => (
        <ReferenceTile
          key={reference.id}
          reference={reference}
          label={`Reference ${index + 1}`}
          onRemove={() => onRemove(reference.id)}
          onRetry={() => onRetry(reference.id)}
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
    </>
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
          <Popover.Popup className="w-44 origin-[var(--transform-origin)] rounded-control border border-border bg-card p-1 shadow-[0_12px_32px_rgba(0,0,0,0.5)] outline-none transition-[transform,opacity] duration-150 data-[ending-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:scale-95 data-[starting-style]:opacity-0">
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
                    'flex h-8 w-full items-center gap-2 rounded-md px-2 text-left text-sm font-normal transition-colors duration-150 hover:bg-white/[0.04] hover:text-white',
                    active ? 'text-white' : 'text-muted-foreground',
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
