import { useState, type DragEvent } from 'react';
import { Close, Spinner, VideoPlay } from '@/components/icons';
import { cn } from 'cn';
import { type Video, videoPoster } from '@/lib/types';
import { badgeClass, tileClass } from './styles';
import { UploadDialog } from './UploadDialog';

interface SourceSlotProps {
  source: Video | null;
  isUploading: boolean;
  uploadProgress: number;
  onUpload: (file: File) => void;
  onRemove: () => void;
}

export function SourceSlot({
  source,
  isUploading,
  uploadProgress,
  onUpload,
  onRemove,
}: SourceSlotProps) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dragging, setDragging] = useState(false);

  function handleDrop(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) onUpload(file);
  }

  if (source) {
    return (
      <div className="group/tile relative size-12 shrink-0 overflow-hidden rounded-control border border-white/10">
        {videoPoster(source) ? (
          <img src={videoPoster(source) ?? undefined} alt="" className="h-full w-full object-cover" />
        ) : (
          <VideoPlay className="m-auto mt-3.5 size-5 text-muted-foreground" />
        )}
        {(source.status === 'UPLOADED' || source.status === 'PROCESSING') && (
          <span
            className="absolute inset-0 grid place-items-center bg-black/60"
            title="Preparing your video…"
          >
            <Spinner className="size-4 animate-spin text-white" />
          </span>
        )}
        {source.status === 'FAILED' && (
          <span
            className="absolute inset-0 bg-destructive/30 ring-1 ring-destructive ring-inset"
            title={source.processingError ?? 'Processing failed'}
          />
        )}
        <span className={cn(badgeClass, 'absolute bottom-1 left-1/2 -translate-x-1/2 px-1.5 text-[8px]')}>
          Video
        </span>
        <button
          type="button"
          aria-label={`Remove ${source.originalFilename}`}
          title={source.originalFilename}
          onClick={onRemove}
          className="absolute top-0.5 right-0.5 grid size-4 place-items-center rounded-full bg-black/70 text-white opacity-0 transition-opacity duration-150 group-hover/tile:opacity-100 focus-visible:opacity-100"
        >
          <Close className="size-2.5" />
        </button>
      </div>
    );
  }

  return (
    <>
      <UploadDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        accept="video/mp4,video/quicktime,video/webm"
        hint="MP4, MOV or WebM"
        onFiles={([file]) => onUpload(file)}
      />
      <button
        type="button"
        aria-label="Upload a source video"
        disabled={isUploading}
        onClick={() => setDialogOpen(true)}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={cn(tileClass, dragging && 'border-white bg-white/[0.08] text-white')}
      >
        {isUploading ? (
          <>
            <Spinner className="mb-auto mt-2 size-4 animate-spin text-lavender" />
            <span className="text-[10px] font-semibold tabular-nums">{uploadProgress}%</span>
            <span
              className="absolute bottom-0 left-0 h-0.5 bg-lavender transition-[width] duration-150"
              style={{ width: `${uploadProgress}%` }}
            />
          </>
        ) : (
          <>
            <VideoPlay className="mb-auto mt-2 size-4" />
            <span className="text-[10px] font-semibold">Video</span>
          </>
        )}
      </button>
    </>
  );
}
