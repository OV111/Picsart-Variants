import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Dialog } from '@base-ui/react/dialog';
import {
  ArrowsLeftRight,
  Close,
  Download,
  Pause,
  Play,
  Shuffle,
} from '@/components/icons';
import { downloadFile, variationFilename } from '@/lib/download';
import { formatDuration } from '@/lib/format';
import { settingsTags } from '@/lib/options';
import { type Generation, videoPlaybackUrl } from '@/lib/types';
import { cn } from 'cn';

interface CompareViewerProps {
  generation: Generation | null;
  /** Which variation to open on. */
  initialIndex: number;
  onClose: () => void;
  onMoreLikeThis: (generation: Generation) => boolean | Promise<boolean>;
}

const KEY_STEP = 5;
/** Re-align the "before" video when it drifts more than this from the "after" one. */
const MAX_DRIFT = 0.08;

/** Full-screen before/after viewer: synced playback, drag handle, variation switcher. */
export function CompareViewer({
  generation,
  initialIndex,
  onClose,
  onMoreLikeThis,
}: CompareViewerProps) {
  return (
    <Dialog.Root
      open={generation !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/85 transition-opacity duration-150 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
        <Dialog.Popup className="fixed inset-0 z-50 flex flex-col outline-none transition-opacity duration-150 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0">
          {generation && (
            <ViewerBody
              key={generation.id}
              generation={generation}
              initialIndex={initialIndex}
              onClose={onClose}
              onMoreLikeThis={onMoreLikeThis}
            />
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function ViewerBody({
  generation,
  initialIndex,
  onClose,
  onMoreLikeThis,
}: CompareViewerProps & { generation: Generation }) {
  const [index, setIndex] = useState(initialIndex);
  const [position, setPosition] = useState(50);
  const [dragging, setDragging] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [downloading, setDownloading] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const beforeRef = useRef<HTMLVideoElement>(null);
  const afterRef = useRef<HTMLVideoElement>(null);

  const variation = generation.variations[index];
  const video = generation.video;
  const ratio = video.width && video.height ? video.width / video.height : 16 / 9;

  // Switching variation restarts both clips together.
  useEffect(() => {
    const before = beforeRef.current;
    const after = afterRef.current;
    if (!before || !after) return;
    before.currentTime = 0;
    after.currentTime = 0;
    if (playing) {
      void after.play().catch(() => setPlaying(false));
      void before.play().catch(() => {});
    }
    // Only when the variation changes; play state is handled by togglePlay.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  function togglePlay() {
    const before = beforeRef.current;
    const after = afterRef.current;
    if (!before || !after) return;
    if (after.paused) {
      before.currentTime = after.currentTime;
      void after.play();
      void before.play().catch(() => {});
      setPlaying(true);
    } else {
      after.pause();
      before.pause();
      setPlaying(false);
    }
  }

  function seek(seconds: number) {
    if (afterRef.current) afterRef.current.currentTime = seconds;
    if (beforeRef.current) beforeRef.current.currentTime = seconds;
    setTime(seconds);
  }

  function handleTimeUpdate() {
    const before = beforeRef.current;
    const after = afterRef.current;
    if (!before || !after) return;
    setTime(after.currentTime);
    if (Math.abs(before.currentTime - after.currentTime) > MAX_DRIFT) {
      before.currentTime = after.currentTime;
    }
  }

  function positionFromPointer(clientX: number) {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    setPosition(Math.min(100, Math.max(0, ((clientX - rect.left) / rect.width) * 100)));
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
    positionFromPointer(event.clientX);
  }

  function handleSliderKey(event: KeyboardEvent<HTMLDivElement>) {
    const moves: Record<string, number> = {
      ArrowLeft: -KEY_STEP,
      ArrowRight: KEY_STEP,
      Home: -100,
      End: 100,
    };
    if (event.key in moves) {
      event.preventDefault();
      setPosition((current) => Math.min(100, Math.max(0, current + moves[event.key])));
    }
  }

  async function handleDownload() {
    if (!variation.url) return;
    setDownloading(true);
    await downloadFile(variation.url, variationFilename(generation.videoName, index));
    setDownloading(false);
  }

  return (
    <>
      {/* Header */}
      <header className="flex shrink-0 items-start gap-4 px-4 pt-4 sm:px-6">
        <div className="min-w-0 flex-1">
          <Dialog.Title className="line-clamp-2 text-base font-semibold text-white sm:line-clamp-1">
            {generation.prompt}
          </Dialog.Title>
          <Dialog.Description className="mt-1 text-xs font-normal text-faint">
            {settingsTags(generation.model, generation.settings).join(' · ')}
          </Dialog.Description>
        </div>
        <Dialog.Close
          aria-label="Close viewer"
          className="grid size-10 shrink-0 place-items-center rounded-control text-muted-foreground transition-colors duration-200 hover:bg-white/[0.06] hover:text-white"
        >
          <Close className="size-5" />
        </Dialog.Close>
      </header>

      {/* Stage */}
      <div className="flex min-h-0 flex-1 items-center justify-center px-4 py-4 sm:px-6">
        <div
          ref={stageRef}
          onPointerDown={handlePointerDown}
          onPointerMove={(event) => dragging && positionFromPointer(event.clientX)}
          onPointerUp={() => setDragging(false)}
          onPointerCancel={() => setDragging(false)}
          style={{
            aspectRatio: ratio,
            width: `min(100%, calc((100svh - 300px) * ${ratio}))`,
          }}
          className={cn(
            'relative touch-none overflow-hidden rounded-card bg-black select-none',
            dragging ? 'cursor-grabbing' : 'cursor-resize-x',
          )}
        >
          {/* Before: full frame underneath */}
          <video
            ref={beforeRef}
            src={videoPlaybackUrl(video)}
            muted
            loop
            playsInline
            autoPlay
            aria-label="Original video"
            className="absolute inset-0 h-full w-full object-contain"
          />
          {/* After: same frame on top, revealed right of the handle */}
          <video
            ref={afterRef}
            key={variation.id}
            src={variation.url ?? undefined}
            muted
            loop
            playsInline
            autoPlay
            aria-label={`Variation ${index + 1}`}
            onLoadedMetadata={(event) => setDuration(event.currentTarget.duration || 0)}
            onTimeUpdate={handleTimeUpdate}
            style={{ clipPath: `inset(0 0 0 ${position}%)` }}
            className="absolute inset-0 h-full w-full object-contain"
          />

          <span className="pointer-events-none absolute top-3 left-3 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-semibold tracking-[0.4px] text-white uppercase">
            Before
          </span>
          <span className="pointer-events-none absolute top-3 right-3 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-semibold tracking-[0.4px] text-white uppercase">
            After · V{index + 1}
          </span>

          {/* Handle */}
          <div
            className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white shadow-[0_0_12px_rgba(0,0,0,0.6)]"
            style={{ left: `${position}%` }}
          />
          <div
            role="slider"
            tabIndex={0}
            aria-label="Compare position"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(position)}
            aria-valuetext={`${Math.round(position)}% original`}
            onKeyDown={handleSliderKey}
            className="absolute top-1/2 grid size-10 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-black shadow-[0_4px_16px_rgba(0,0,0,0.5)] outline-none focus-visible:ring-2 focus-visible:ring-lavender focus-visible:ring-offset-2 focus-visible:ring-offset-black"
            style={{ left: `${position}%` }}
          >
            <ArrowsLeftRight className="size-5" />
          </div>
        </div>
      </div>

      {/* Controls */}
      <footer className="shrink-0 px-4 pb-4 sm:px-6">
        <div className="mx-auto flex w-full max-w-4xl items-center gap-3">
          <button
            type="button"
            onClick={togglePlay}
            aria-label={playing ? 'Pause' : 'Play'}
            className="grid size-10 shrink-0 place-items-center rounded-control text-white transition-colors duration-200 hover:bg-white/[0.06]"
          >
            {playing ? <Pause className="size-5" weight="fill" /> : <Play className="size-5" weight="fill" />}
          </button>
          <span className="w-10 shrink-0 text-xs tabular-nums text-muted-foreground">
            {formatDuration(time)}
          </span>
          <input
            type="range"
            min={0}
            max={duration || 0}
            step={0.01}
            value={Math.min(time, duration || 0)}
            onChange={(event) => seek(Number(event.target.value))}
            aria-label="Seek"
            className="h-1 min-w-0 flex-1 cursor-pointer accent-lavender"
          />
          <span className="w-10 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
            {formatDuration(duration)}
          </span>
        </div>

        <div className="mx-auto mt-3 flex w-full max-w-4xl flex-wrap items-center justify-between gap-3">
          {/* Variation switcher */}
          <div className="flex gap-2" role="radiogroup" aria-label="Variation">
            {generation.variations.map((item, itemIndex) => (
              <button
                key={item.id}
                type="button"
                role="radio"
                aria-checked={itemIndex === index}
                aria-label={`Variation ${itemIndex + 1}`}
                onClick={() => setIndex(itemIndex)}
                className={cn(
                  'relative h-12 w-16 overflow-hidden rounded-control border-2 transition-colors duration-200',
                  itemIndex === index ? 'border-white' : 'border-transparent opacity-70 hover:opacity-100',
                )}
              >
                {item.thumbnailUrl ? (
                  <img src={item.thumbnailUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  <span className="block h-full w-full bg-hover" />
                )}
                <span className="absolute bottom-0.5 left-0.5 rounded-full bg-black/60 px-1.5 text-[9px] font-semibold text-white">
                  V{itemIndex + 1}
                </span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                void Promise.resolve(onMoreLikeThis(generation)).then((started) => {
                  if (started) onClose();
                });
              }}
              title="Same prompt, references and settings — new seed"
              className="flex h-10 items-center gap-2 rounded-control border border-border bg-black px-3 text-sm font-semibold text-muted-foreground transition-colors duration-200 hover:text-white"
            >
              <Shuffle className="size-4" />
              More like this
            </button>
            <button
              type="button"
              onClick={handleDownload}
              disabled={!variation.url || downloading}
              className="flex h-10 items-center gap-2 rounded-control bg-white px-4 text-sm font-semibold text-black transition-[background-color,opacity] duration-200 hover:bg-white/90 disabled:opacity-40"
            >
              <Download className="size-4" />
              {downloading ? 'Saving…' : 'Download'}
            </button>
          </div>
        </div>
      </footer>
    </>
  );
}
