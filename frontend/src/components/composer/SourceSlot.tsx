import { useEffect, useRef, useState, type DragEvent, type ReactNode } from 'react';
import { Close, Scissors, Spinner, VideoPlay } from '@/components/icons';
import { cn } from 'cn';
import { UPLOAD_MAX_SECONDS, UPLOAD_MIN_SECONDS } from '@/lib/options';
import { type Video, videoPoster } from '@/lib/types';
import { FrostedBubble } from './FrostedBubble';
import { bubbleClass, cardClass, dropZoneClass } from './styles';
import { UploadDialog } from './UploadDialog';

interface SourceSlotProps {
  source: Video | null;
  isUploading: boolean;
  uploadProgress: number;
  onUpload: (file: File) => void;
  onRemove: () => void;
  /** Reopens the part picker; absent when the clip's file is not at hand (e.g. from the library). */
  onEditTrim?: () => void;
  /** Output-format chips shown under the clip once it is added. */
  footer?: ReactNode;
  /** Each change makes the empty slot scroll into view and glow, e.g. after Recreate. */
  cue?: number;
}

const GLOW_MS = 1600;

/** The source clip: a big drop zone, then a poster preview once a video is added. */
export function SourceSlot({
  source,
  isUploading,
  uploadProgress,
  onUpload,
  onRemove,
  onEditTrim,
  footer,
  cue = 0,
}: SourceSlotProps) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [glowing, setGlowing] = useState(false);
  const emptySlotRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (cue === 0 || !emptySlotRef.current) return;
    emptySlotRef.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    setGlowing(true);
    const timer = window.setTimeout(() => setGlowing(false), GLOW_MS);
    return () => window.clearTimeout(timer);
  }, [cue]);

  function handleDrop(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) onUpload(file);
  }

  if (source) {
    const poster = videoPoster(source);
    const preparing = source.status === 'UPLOADED' || source.status === 'PROCESSING';

    return (
      <div className={cn(cardClass, 'p-2')}>
        <div className="group/tile relative aspect-video overflow-hidden rounded-[12px] bg-black">
          {poster ? (
            <img src={poster} alt="" className="h-full w-full object-cover" />
          ) : (
            <VideoPlay className="absolute inset-0 m-auto size-8 text-muted-foreground" />
          )}
          {preparing && (
            <span className="absolute inset-0 flex items-center justify-center gap-2 bg-black/60 text-xs font-semibold text-white">
              <Spinner className="size-4 animate-spin" />
              Preparing…
            </span>
          )}
          {source.status === 'FAILED' && (
            <span
              className="absolute inset-0 bg-destructive/30 ring-1 ring-destructive ring-inset"
              title={source.processingError ?? 'Processing failed'}
            />
          )}
          {onEditTrim && !preparing && (
            <button
              type="button"
              aria-label={`Choose which part of ${source.originalFilename} to use`}
              onClick={onEditTrim}
              className="absolute inset-0 flex items-center justify-center bg-black/0 opacity-0 transition-[opacity,background-color] duration-150 group-hover/tile:bg-black/50 group-hover/tile:opacity-100 focus-visible:bg-black/50 focus-visible:opacity-100 outline-none"
            >
              <span className="flex items-center gap-1.5 rounded-full bg-black/70 px-3 py-1.5 text-xs font-semibold text-white">
                <Scissors className="size-3.5" />
                Change part
              </span>
            </button>
          )}
          <span className="pointer-events-none absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/80 to-transparent px-3 pt-6 pb-2 text-xs font-medium text-white/90">
            {source.originalFilename}
          </span>
          <button
            type="button"
            aria-label={`Remove ${source.originalFilename}`}
            onClick={onRemove}
            className="absolute top-2 right-2 grid size-7 place-items-center rounded-full bg-black/60 text-white backdrop-blur-md transition-colors duration-150 hover:bg-black/80"
          >
            <Close className="size-3.5" />
          </button>
        </div>
        {footer && <div className="mt-2 flex flex-wrap gap-2">{footer}</div>}
      </div>
    );
  }

  return (
    <div
      ref={emptySlotRef}
      className={cn(
        cardClass,
        'p-2 transition-shadow duration-300',
        glowing && 'shadow-[0_0_0_2px_var(--color-action),0_0_24px_rgba(255,71,255,0.35)]',
      )}
    >
      <UploadDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        accept="video/mp4,video/quicktime,video/webm"
        hint="MP4, MOV or WebM"
        onFiles={([file]) => onUpload(file)}
      />
      <button
        type="button"
        disabled={isUploading}
        onClick={() => setDialogOpen(true)}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={cn(
          dropZoneClass,
          'relative h-44 overflow-hidden disabled:opacity-100',
          dragging && 'dash-border-active bg-white/[0.05]',
        )}
      >
        {isUploading ? (
          <>
            <span className={bubbleClass}>
              <Spinner className="size-5 animate-spin text-action" />
            </span>
            <span className="mt-2 text-sm font-semibold text-white tabular-nums">
              Uploading {uploadProgress}%
            </span>
            <span
              className="absolute bottom-0 left-0 h-0.5 bg-action transition-[width] duration-150"
              style={{ width: `${uploadProgress}%` }}
            />
          </>
        ) : (
          <>
            <SourceIcon />
            <span className="mt-2 text-[15px] leading-5 font-semibold text-white">
              Add a source video
            </span>
            <span className="text-xs font-normal text-faint">
              Drop it here · {UPLOAD_MIN_SECONDS} to {UPLOAD_MAX_SECONDS} seconds
            </span>
          </>
        )}
      </button>
    </div>
  );
}

/** Empty-slot icon: a frosted circle like the mode switch. */
function SourceIcon() {
  return (
    <FrostedBubble className="size-11">
      <VideoPlay className="size-5" weight="fill" />
    </FrostedBubble>
  );
}
