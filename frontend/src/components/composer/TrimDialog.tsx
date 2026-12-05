import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Dialog } from '@base-ui/react/dialog';
import { Close, Pause, Play, Scissors } from '@/components/icons';
import { formatDuration } from '@/lib/format';
import { MIN_TRIM_WINDOW_SECONDS } from '@/lib/options';
import { captureFrames, type LocalVideoMeta } from '@/lib/video-file';
import { cn } from 'cn';

export interface PendingTrim {
  file: File;
  meta: LocalVideoMeta;
  /** The part the clip uses now, when it is being picked again. */
  startSeconds?: number;
  lengthSeconds?: number | null;
}

interface TrimDialogProps {
  pending: PendingTrim | null;
  /** Longest part the model takes (10 s for Kling O1 Edit and Seedance 2.5). */
  windowSeconds: number;
  /** Shortest part the model accepts. */
  minSeconds: number;
  onConfirm: (trimStartSeconds: number, trimLengthSeconds: number) => void;
  onCancel: () => void;
}

const FRAME_COUNT = 10;

/** Pick which part of a clip to use (3 s up to the model's maximum) before it is uploaded. */
export function TrimDialog({ pending, windowSeconds, minSeconds, onConfirm, onCancel }: TrimDialogProps) {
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
              pending={pending}
              windowSeconds={windowSeconds}
              minSeconds={minSeconds}
              onConfirm={onConfirm}
            />
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function TrimBody({
  pending,
  windowSeconds,
  minSeconds,
  onConfirm,
}: {
  pending: PendingTrim;
  windowSeconds: number;
  minSeconds: number;
  onConfirm: (start: number, length: number) => void;
}) {
  const { file, meta } = pending;
  const duration = meta.duration;
  const maxLength = Math.min(windowSeconds, duration);
  const minLength = Math.min(Math.max(MIN_TRIM_WINDOW_SECONDS, minSeconds), duration);

  const [range, setRange] = useState(() => initialRange(pending, maxLength));
  const { start, end } = range;
  const length = end - start;
  const [frames, setFrames] = useState<string[]>([]);
  const [playing, setPlaying] = useState(true);
  const [drag, setDrag] = useState<DragKind | null>(null);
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

  // Jump the preview to the part's start whenever it moves.
  useEffect(() => {
    const video = videoRef.current;
    if (video) video.currentTime = start;
  }, [start]);

  function moveTo(nextStart: number) {
    const clamped = clamp(nextStart, 0, duration - length);
    setRange({ start: round(clamped), end: round(clamped + length) });
  }

  function setStart(next: number) {
    const value = clamp(next, Math.max(0, end - maxLength), end - minLength);
    setRange({ start: round(value), end });
  }

  function setEnd(next: number) {
    const value = clamp(next, start + minLength, Math.min(duration, start + maxLength));
    setRange({ start, end: round(value) });
  }

  function secondsAt(clientX: number) {
    const rect = stripRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return 0;
    return ((clientX - rect.left) / rect.width) * duration;
  }

  function onGrab(kind: DragKind) {
    return (event: PointerEvent<HTMLElement>) => {
      if (event.button !== 0) return;
      event.stopPropagation();
      grabOffset.current = secondsAt(event.clientX) - start;
      event.currentTarget.setPointerCapture(event.pointerId);
      setDrag(kind);
    };
  }

  function onDragMove(event: PointerEvent<HTMLElement>) {
    if (!drag) return;
    const at = secondsAt(event.clientX);
    if (drag === 'move') moveTo(at - grabOffset.current);
    else if (drag === 'start') setStart(at);
    else setEnd(at);
  }

  /** Clicking the strip outside the part centers the part there. */
  function onStripPointerDown(event: PointerEvent<HTMLDivElement>) {
    moveTo(secondsAt(event.clientX) - length / 2);
  }

  function keyHandler(apply: (delta: number) => void) {
    return (event: KeyboardEvent<HTMLElement>) => {
      const step = event.shiftKey ? 2 : 0.5;
      const deltas: Record<string, number> = { ArrowLeft: -step, ArrowRight: step };
      if (event.key in deltas) {
        event.preventDefault();
        event.stopPropagation();
        apply(deltas[event.key]);
      }
    };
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
  const dragHandlers = {
    onPointerMove: onDragMove,
    onPointerUp: () => setDrag(null),
    onPointerCancel: () => setDrag(null),
  };

  return (
    <>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <Dialog.Title className="text-base font-semibold">Choose the part to use</Dialog.Title>
          <Dialog.Description className="mt-1 text-sm font-normal text-muted-foreground">
            This clip is {round(duration)}s — the model takes {round(minLength)}–{round(maxLength)}s.
            Drag the part to move it, or its edges to make it shorter or longer.
          </Dialog.Description>
        </div>
        <Dialog.Close
          aria-label="Cancel"
          className="grid size-8 shrink-0 place-items-center rounded-control text-muted-foreground transition-colors duration-200 hover:bg-white/[0.06] hover:text-white"
        >
          <Close className="size-5" />
        </Dialog.Close>
      </div>

      {/* Preview loops inside the chosen part */}
      <div className="relative mt-4 overflow-hidden rounded-control bg-black">
        <video
          ref={videoRef}
          src={url}
          muted
          autoPlay
          playsInline
          onTimeUpdate={(event) => {
            const video = event.currentTarget;
            if (video.currentTime >= end - 0.05 || video.currentTime < start - 0.25) {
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

      {/* Filmstrip with the draggable part */}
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

        {/* Dim everything outside the part */}
        <span className="pointer-events-none absolute inset-y-0 left-0 bg-black/65" style={{ width: `${left}%` }} />
        <span
          className="pointer-events-none absolute inset-y-0 right-0 bg-black/65"
          style={{ width: `${100 - left - width}%` }}
        />

        <div
          role="slider"
          tabIndex={0}
          aria-label="Move the part"
          aria-valuemin={0}
          aria-valuemax={round(duration - length)}
          aria-valuenow={start}
          aria-valuetext={`${start} to ${end} seconds`}
          onPointerDown={onGrab('move')}
          {...dragHandlers}
          onKeyDown={keyHandler((delta) => moveTo(start + delta))}
          className={cn(
            'absolute inset-y-0 rounded-control border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.4)] outline-none focus-visible:border-action',
            drag === 'move' ? 'cursor-grabbing' : 'cursor-grab',
          )}
          style={{ left: `${left}%`, width: `${width}%` }}
        >
          <span
            role="slider"
            tabIndex={0}
            aria-label="Part start"
            aria-valuemin={0}
            aria-valuemax={end - minLength}
            aria-valuenow={start}
            onPointerDown={onGrab('start')}
            {...dragHandlers}
            onKeyDown={keyHandler((delta) => setStart(start + delta))}
            className="absolute inset-y-0 -left-1 w-3 cursor-ew-resize rounded-l-control bg-white outline-none focus-visible:bg-action"
          />
          <span
            role="slider"
            tabIndex={0}
            aria-label="Part end"
            aria-valuemin={start + minLength}
            aria-valuemax={round(Math.min(duration, start + maxLength))}
            aria-valuenow={end}
            onPointerDown={onGrab('end')}
            {...dragHandlers}
            onKeyDown={keyHandler((delta) => setEnd(end + delta))}
            className="absolute inset-y-0 -right-1 w-3 cursor-ew-resize rounded-r-control bg-white outline-none focus-visible:bg-action"
          />
        </div>
      </div>

      <div className="mt-2 flex items-center justify-between text-xs font-normal text-muted-foreground tabular-nums">
        <span>0:00</span>
        <span className="font-semibold text-white">
          {start.toFixed(1)}s – {end.toFixed(1)}s · {round(length).toFixed(1)}s
        </span>
        <span>{formatDuration(duration)}</span>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
        <Dialog.Close className="flex h-10 items-center rounded-control border border-border px-4 text-sm font-semibold text-muted-foreground transition-colors duration-200 hover:text-white">
          Cancel
        </Dialog.Close>
        <button
          type="button"
          onClick={() => onConfirm(start, round(length))}
          className="flex h-10 items-center gap-2 rounded-control bg-white px-4 text-sm font-semibold text-black transition-colors duration-200 hover:bg-white/90"
        >
          <Scissors className="size-4" />
          Use this part
        </button>
      </div>
    </>
  );
}

type DragKind = 'move' | 'start' | 'end';

/** The part the clip uses now, or the longest part from the start for a new clip. */
function initialRange(pending: PendingTrim, maxLength: number) {
  const duration = pending.meta.duration;
  const start = clamp(pending.startSeconds ?? 0, 0, Math.max(0, duration - MIN_TRIM_WINDOW_SECONDS));
  const length = clamp(pending.lengthSeconds ?? maxLength, MIN_TRIM_WINDOW_SECONDS, maxLength);
  return { start: round(start), end: round(Math.min(duration, start + length)) };
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function round(value: number) {
  return Math.round(value * 10) / 10;
}
