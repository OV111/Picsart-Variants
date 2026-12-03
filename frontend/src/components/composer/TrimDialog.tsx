import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Dialog } from '@base-ui/react/dialog';
import { Close, Pause, Play, Scissors } from '@/components/icons';
import { formatDuration } from '@/lib/format';
import { captureFrames, type LocalVideoMeta } from '@/lib/video-file';
import { cn } from 'cn';

interface TrimDialogProps {
  pending: { file: File; meta: LocalVideoMeta } | null;
  /** Longest window the model takes (10 s for Kling O1 Edit). */
  windowSeconds: number;
  onConfirm: (trimStartSeconds: number) => void;
  onCancel: () => void;
}

const FRAME_COUNT = 10;

/** Pick which ≤10 s of a long clip to keep, before it is uploaded. */
export function TrimDialog({ pending, windowSeconds, onConfirm, onCancel }: TrimDialogProps) {
  return (
    <Dialog.Root
      open={pending !== null}
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm transition-opacity duration-150 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
        <Dialog.Popup className="fixed top-1/2 left-1/2 z-50 w-[min(720px,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-card border border-border bg-card p-5 shadow-[0_24px_64px_rgba(0,0,0,0.6)] outline-none transition-[opacity,transform] duration-150 data-[ending-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:scale-95 data-[starting-style]:opacity-0">
          {pending && (
            <TrimBody
              key={`${pending.file.name}-${pending.file.lastModified}`}
              file={pending.file}
              meta={pending.meta}
              windowSeconds={windowSeconds}
              onConfirm={onConfirm}
            />
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function TrimBody({
  file,
  meta,
  windowSeconds,
  onConfirm,
}: {
  file: File;
  meta: LocalVideoMeta;
  windowSeconds: number;
  onConfirm: (start: number) => void;
}) {
  const duration = meta.duration;
  const length = Math.min(windowSeconds, duration);
  const maxStart = Math.max(0, duration - length);

  const [start, setStart] = useState(0);
  const [frames, setFrames] = useState<string[]>([]);
  const [playing, setPlaying] = useState(true);
  const [dragging, setDragging] = useState(false);
  const [url] = useState(() => URL.createObjectURL(file));

  const videoRef = useRef<HTMLVideoElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const grabOffset = useRef(0);

  useEffect(() => () => URL.revokeObjectURL(url), [url]);

  useEffect(() => {
    const controller = new AbortController();
    void captureFrames(file, FRAME_COUNT, 72, controller.signal).then((result) => {
      if (!controller.signal.aborted) setFrames(result);
    });
    return () => controller.abort();
  }, [file]);

  // Jump the preview to the window start whenever it moves.
  useEffect(() => {
    const video = videoRef.current;
    if (video) video.currentTime = start;
  }, [start]);

  const clamp = (value: number) => Math.min(maxStart, Math.max(0, value));
  const round = (value: number) => Math.round(value * 10) / 10;

  function startFromClientX(clientX: number) {
    const rect = stripRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return start;
    return clamp(((clientX - rect.left - grabOffset.current) / rect.width) * duration);
  }

  function onWindowPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    event.stopPropagation();
    const rect = event.currentTarget.getBoundingClientRect();
    grabOffset.current = event.clientX - rect.left;
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
  }

  /** Clicking the strip outside the window centers the window there. */
  function onStripPointerDown(event: PointerEvent<HTMLDivElement>) {
    const rect = stripRef.current?.getBoundingClientRect();
    if (!rect) return;
    grabOffset.current = ((length / duration) * rect.width) / 2;
    setStart(round(startFromClientX(event.clientX)));
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const step = event.shiftKey ? 2 : 0.5;
    const moves: Record<string, number> = {
      ArrowLeft: start - step,
      ArrowRight: start + step,
      Home: 0,
      End: maxStart,
    };
    if (event.key in moves) {
      event.preventDefault();
      setStart(round(clamp(moves[event.key])));
    }
  }

  function togglePlay() {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      void video.play();
      setPlaying(true);
    } else {
      video.pause();
      setPlaying(false);
    }
  }

  const left = (start / duration) * 100;
  const width = (length / duration) * 100;

  return (
    <>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <Dialog.Title className="text-base font-semibold">Choose the part to use</Dialog.Title>
          <Dialog.Description className="mt-1 text-sm font-normal text-muted-foreground">
            This clip is {round(duration)}s — the model takes up to {windowSeconds}s. Drag the
            window to pick which part.
          </Dialog.Description>
        </div>
        <Dialog.Close
          aria-label="Cancel"
          className="grid size-8 shrink-0 place-items-center rounded-control text-muted-foreground transition-colors duration-200 hover:bg-white/[0.06] hover:text-white"
        >
          <Close className="size-5" />
        </Dialog.Close>
      </div>

      {/* Preview loops inside the chosen window */}
      <div className="relative mt-4 overflow-hidden rounded-control bg-black">
        <video
          ref={videoRef}
          src={url}
          muted
          autoPlay
          playsInline
          onTimeUpdate={(event) => {
            const video = event.currentTarget;
            if (video.currentTime >= start + length - 0.05 || video.currentTime < start - 0.25) {
              video.currentTime = start;
            }
          }}
          className="mx-auto max-h-[42svh] w-full object-contain"
        />
        <button
          type="button"
          onClick={togglePlay}
          aria-label={playing ? 'Pause preview' : 'Play preview'}
          className="absolute bottom-2 left-2 grid size-8 place-items-center rounded-full bg-black/60 text-white transition-colors duration-150 hover:bg-black/80"
        >
          {playing ? <Pause className="size-4" weight="fill" /> : <Play className="size-4" weight="fill" />}
        </button>
      </div>

      {/* Filmstrip with the draggable window */}
      <div
        ref={stripRef}
        onPointerDown={onStripPointerDown}
        className="relative mt-4 h-16 cursor-pointer touch-none overflow-hidden rounded-control bg-hover select-none"
      >
        <div className="flex h-full">
          {frames.length > 0
            ? frames.map((frame, index) => (
                <img key={index} src={frame} alt="" draggable={false} className="h-full min-w-0 flex-1 object-cover" />
              ))
            : Array.from({ length: FRAME_COUNT }, (_, index) => (
                <span key={index} className="shimmer h-full flex-1 border-r border-black/20" />
              ))}
        </div>

        {/* Dim everything outside the window */}
        <span className="pointer-events-none absolute inset-y-0 left-0 bg-black/65" style={{ width: `${left}%` }} />
        <span
          className="pointer-events-none absolute inset-y-0 right-0 bg-black/65"
          style={{ width: `${100 - left - width}%` }}
        />

        <div
          role="slider"
          tabIndex={0}
          aria-label="Clip start"
          aria-valuemin={0}
          aria-valuemax={round(maxStart)}
          aria-valuenow={round(start)}
          aria-valuetext={`${round(start)} to ${round(start + length)} seconds`}
          onPointerDown={onWindowPointerDown}
          onPointerMove={(event) => dragging && setStart(round(startFromClientX(event.clientX)))}
          onPointerUp={() => setDragging(false)}
          onPointerCancel={() => setDragging(false)}
          onKeyDown={onKeyDown}
          className={cn(
            'absolute inset-y-0 rounded-control border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.4)] outline-none focus-visible:border-lavender',
            dragging ? 'cursor-grabbing' : 'cursor-grab',
          )}
          style={{ left: `${left}%`, width: `${width}%` }}
        >
          <span className="absolute inset-y-0 left-0 w-1.5 bg-white" />
          <span className="absolute inset-y-0 right-0 w-1.5 bg-white" />
        </div>
      </div>

      <div className="mt-2 flex items-center justify-between text-xs font-normal text-muted-foreground tabular-nums">
        <span>0:00</span>
        <span className="font-semibold text-white">
          {round(start).toFixed(1)}s – {round(start + length).toFixed(1)}s
        </span>
        <span>{formatDuration(duration)}</span>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
        <Dialog.Close className="flex h-10 items-center rounded-control border border-border px-4 text-sm font-semibold text-muted-foreground transition-colors duration-200 hover:text-white">
          Cancel
        </Dialog.Close>
        <button
          type="button"
          onClick={() => onConfirm(round(start))}
          className="flex h-10 items-center gap-2 rounded-control bg-white px-4 text-sm font-semibold text-black transition-colors duration-200 hover:bg-white/90"
        >
          <Scissors className="size-4" />
          Use this part
        </button>
      </div>
    </>
  );
}
