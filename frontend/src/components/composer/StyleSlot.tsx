import { useState, type DragEvent } from 'react';
import { ImageAdd, Palette } from '@/components/icons';
import { cn } from 'cn';
import { REFERENCE_IMAGE_TYPES } from '@/lib/options';
import type { ReferenceImage } from '@/lib/types';
import { ReferenceTile } from './ReferenceTile';
import { badgeClass, tileClass } from './styles';
import { UploadDialog } from './UploadDialog';

interface StyleSlotProps {
  /** The style image, if one was added. */
  reference: ReferenceImage | null;
  /** False when the model's reference cap is already used up by Characters. */
  canAdd: boolean;
  onAdd: (file: File) => void;
  onRemove: (id: string) => void;
  onRetry: (id: string) => void;
}

/** The Image box: one style / look reference (the vibe you want). Adding again replaces it. */
export function StyleSlot({ reference, canAdd, onAdd, onRemove, onRetry }: StyleSlotProps) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dragging, setDragging] = useState(false);

  function handleDrop(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) onAdd(file);
  }

  const dialog = (
    <UploadDialog
      open={dialogOpen}
      onOpenChange={setDialogOpen}
      accept={REFERENCE_IMAGE_TYPES.join(',')}
      hint="One style or look image · PNG, JPG or WebP"
      onFiles={(files) => files[0] && onAdd(files[0])}
    />
  );

  if (reference) {
    return (
      <>
        {dialog}
        <ReferenceTile
          reference={reference}
          label="Style image"
          onRemove={() => onRemove(reference.id)}
          onRetry={() => onRetry(reference.id)}
          badge={
            <span
              className={cn(badgeClass, 'pointer-events-none absolute bottom-1 left-1 grid size-5 place-items-center p-0')}
              title="Style reference"
            >
              <Palette className="size-3" />
            </span>
          }
        />
      </>
    );
  }

  return (
    <>
      {dialog}
      <button
        type="button"
        disabled={!canAdd}
        aria-label="Add a style image"
        title={
          canAdd
            ? 'Add a style or look reference — one image of the vibe you want'
            : 'The model’s reference limit is used up — remove a character first'
        }
        onClick={() => setDialogOpen(true)}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={cn(tileClass, 'disabled:opacity-40', dragging && 'border-white bg-white/[0.08] text-white')}
      >
        <ImageAdd className="mt-2 mb-auto size-4" />
        <span className="text-[10px] font-semibold">Image</span>
      </button>
    </>
  );
}
