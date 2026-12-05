import { useState, type DragEvent } from 'react';
import { ChevronRight, Close, Palette } from '@/components/icons';
import { cn } from 'cn';
import { STYLE_INTENSITIES } from '@/lib/style-presets';
import type { ReferenceImage } from '@/lib/types';
import { ReferenceTile } from './ReferenceTile';
import { StyleSwatch } from './StylePicker';
import { cardClass } from './styles';
import type { StyleChoice } from './useStyleChoice';

interface StyleSlotProps {
  choice: StyleChoice;
  /** The user's own style image, if they uploaded one. */
  upload: ReferenceImage | null;
  /** False when the model's reference cap is already used up by Characters. */
  canUpload: boolean;
  onOpen: () => void;
  /** Dropping an image straight on the row uploads it, as before. */
  onUpload: (file: File) => void;
  onRemoveUpload: (id: string) => void;
  onRetryUpload: (id: string) => void;
}

/** The Style row: opens the picker and shows what's chosen (preset, Style Tour or own image). */
export function StyleSlot({
  choice,
  upload,
  canUpload,
  onOpen,
  onUpload,
  onRemoveUpload,
  onRetryUpload,
}: StyleSlotProps) {
  const [dragging, setDragging] = useState(false);

  function handleDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file && canUpload) {
      choice.clear();
      onUpload(file);
    }
  }

  const { presets, tour } = choice;
  const intensity = STYLE_INTENSITIES.find((item) => item.value === choice.intensity)?.label;
  const hasChoice = Boolean(upload) || presets.length > 0;

  function clear() {
    choice.clear();
    if (upload) onRemoveUpload(upload.id);
  }

  return (
    // The row glows faintly: it is the one optional step that changes the look the most.
    <div
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      className={cn(
        cardClass,
        'style-glow flex h-16 w-full items-center gap-1 pr-2 transition-colors duration-200 hover:bg-white/[0.06]',
        dragging && 'border-white/40 bg-white/[0.05]',
      )}
    >
      {/* Outside the open button: the tile has its own remove / retry buttons. */}
      {upload && (
        <ReferenceTile
          reference={upload}
          label="Style image"
          className="ml-3 size-10"
          onRemove={() => onRemoveUpload(upload.id)}
          onRetry={() => onRetryUpload(upload.id)}
        />
      )}
      <button
        type="button"
        onClick={onOpen}
        aria-label="Choose a style"
        className={cn('flex h-full min-w-0 flex-1 items-center gap-3 text-left', upload ? 'pl-2' : 'pl-3')}
      >
        {upload ? null : presets.length > 0 ? (
          <SwatchStack presets={presets} />
        ) : (
          <EmptyStack />
        )}

        <span className="min-w-0 flex-1">
          {hasChoice ? (
            <>
              <span className="flex items-center gap-2">
                <span className="text-[15px] leading-5 font-semibold">
                  {tour && presets.length > 0 ? 'Style tour' : 'Style'}
                </span>
              </span>
              <span className="block truncate text-xs font-normal text-faint">
                {upload
                  ? upload.status === 'uploading'
                    ? 'Uploading…'
                    : 'Your image'
                  : tour
                    ? `${presets.length} styles · ${intensity}`
                    : `${presets[0].name} · ${intensity}`}
              </span>
            </>
          ) : (
            <span className="flex items-center gap-2">
              <span className="text-[15px] leading-5 font-semibold">Style</span>
              <span className="rounded-md bg-action/15 px-1.5 py-0.5 text-[11px] font-semibold text-action">
                Optional
              </span>
            </span>
          )}
        </span>

        {!hasChoice && (
          <span className="flex items-center gap-1 text-sm font-medium text-muted-foreground">
            Apply
            <ChevronRight className="size-4" />
          </span>
        )}
      </button>

      {hasChoice && (
        <button
          type="button"
          aria-label="Remove style"
          onClick={clear}
          className="grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors duration-150 hover:bg-white/[0.06] hover:text-white"
        >
          <Close className="size-4" />
        </button>
      )}
    </div>
  );
}

/** Picked presets as a small fanned stack (one card per Style Tour style). */
function SwatchStack({ presets }: { presets: StyleChoice['presets'] }) {
  const shown = presets.slice(0, 3);
  return (
    <span className="relative grid size-10 shrink-0 place-items-center">
      {shown.map((preset, index) => {
        const offset = index - (shown.length - 1) / 2;
        return (
          <StyleSwatch
            key={preset.id}
            preset={preset}
            className="absolute size-9 rounded-[9px] border border-white/20 shadow-[0_2px_6px_rgba(0,0,0,0.4)]"
            style={{ transform: `translateX(${offset * 6}px) rotate(${offset * 9}deg)` }}
          />
        );
      })}
    </span>
  );
}

function EmptyStack() {
  return (
    <span className="relative grid size-10 shrink-0 place-items-center">
      <span className="absolute size-8 -translate-x-1.5 -rotate-12 rounded-[8px] bg-gradient-to-br from-action/70 to-action/20" />
      <span className="absolute size-8 translate-x-1.5 rotate-12 rounded-[8px] bg-gradient-to-br from-action-hover/50 to-action/10" />
      <span className="relative grid size-8 place-items-center rounded-[8px] border border-white/15 bg-[#1d1d22]">
        <Palette className="size-4" />
      </span>
    </span>
  );
}
