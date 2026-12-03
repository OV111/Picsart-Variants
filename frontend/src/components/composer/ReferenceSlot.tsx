import { useState, type DragEvent } from 'react';
import { Popover } from '@base-ui/react/popover';
import { type AppIcon, Check, Close, ImageAdd, Tag, TShirt, User } from '@/components/icons';
import { cn } from 'cn';
import { REFERENCE_IMAGE_TYPES, REFERENCE_KINDS } from '@/lib/options';
import type { ReferenceImage, ReferenceKind } from '@/lib/types';
import { badgeClass, tileClass } from './styles';
import { UploadDialog } from './UploadDialog';

interface ReferenceSlotProps {
  references: ReferenceImage[];
  /** Model's reference-image cap. */
  max: number;
  onAdd: (files: File[]) => void;
  onRemove: (id: string) => void;
  onKindChange: (id: string, kind: ReferenceKind) => void;
}

const KIND_ICONS: Record<ReferenceKind, AppIcon> = {
  character: User,
  product: Tag,
  clothing: TShirt,
};

export function ReferenceSlot({
  references,
  max,
  onAdd,
  onRemove,
  onKindChange,
}: ReferenceSlotProps) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const full = references.length >= max;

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
        hint={`PNG, JPG or WebP · up to ${max} images`}
        onFiles={onAdd}
      />

      {references.map((reference, index) => (
        <div
          key={reference.id}
          className="group/tile relative size-12 shrink-0 overflow-hidden rounded-control border border-white/10"
        >
          <img
            src={reference.previewUrl}
            alt={`Reference ${index + 1}`}
            className="h-full w-full object-cover"
          />
          <KindTag
            kind={reference.kind}
            index={index}
            onChange={(kind) => onKindChange(reference.id, kind)}
          />
          <button
            type="button"
            aria-label={`Remove reference ${index + 1}`}
            onClick={() => onRemove(reference.id)}
            className="absolute top-0.5 right-0.5 grid size-4 place-items-center rounded-full bg-black/70 text-white opacity-0 transition-opacity duration-150 group-hover/tile:opacity-100 focus-visible:opacity-100"
          >
            <Close className="size-2.5" />
          </button>
        </div>
      ))}

      {!full && (
        <button
          type="button"
          aria-label={`Add reference images (${references.length}/${max})`}
          title={`Add your characters, products, or clothes — up to ${max} images (PNG, JPG, WebP)`}
          onClick={() => setDialogOpen(true)}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={cn(tileClass, dragging && 'border-white bg-white/[0.04] text-white')}
        >
          <ImageAdd className="mb-auto mt-2 size-4" />
          <span className="text-[10px] font-semibold">Image</span>
        </button>
      )}
    </>
  );
}

/** Small badge on a reference tile: shows what the image is, click to change it. */
function KindTag({
  kind,
  index,
  onChange,
}: {
  kind: ReferenceKind;
  index: number;
  onChange: (kind: ReferenceKind) => void;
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
