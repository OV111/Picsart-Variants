import { ArrowsLeftRight, Sparkle, Stop, Warning } from '@/components/icons';
import { getStylePreset } from '@/lib/style-presets';
import type { Generation, Variation } from '@/lib/types';
import { cn } from 'cn';

interface VariationTileProps {
  generation: Generation;
  variation: Variation;
  index: number;
  onOpen: (generation: Generation, index: number) => void;
  /** Stops the whole generation; offered while this variation is still running. */
  onStop?: (generation: Generation) => void;
  /** Smaller text for dense grids. */
  dense?: boolean;
}

function variationStatusLabel(generation: Generation, variation: Variation): string {
  switch (variation.status) {
    case 'queued':
      return 'Queued';
    case 'processing':
      return generation.progress > 0 ? `Generating ${generation.progress}%` : 'Generating…';
    case 'failed':
      return 'Failed';
    case 'canceled':
      return 'Stopped';
    default:
      return 'Ready';
  }
}

/** One result: shimmer + Stop while queued/running, error when failed, "Stopped" when canceled, playable + Compare when ready. */
export function VariationTile({ generation, variation, index, onOpen, onStop, dense }: VariationTileProps) {
  const label = variationStatusLabel(generation, variation);
  const running = variation.status === 'queued' || variation.status === 'processing';

  return (
    <div className="relative h-full w-full overflow-hidden bg-black">
      {variation.status === 'succeeded' && variation.url ? (
        <button
          type="button"
          onClick={() => onOpen(generation, index)}
          aria-label={`Compare variation ${index + 1} with the original`}
          className="group block h-full w-full"
        >
          <video
            src={variation.url}
            poster={variation.thumbnailUrl ?? undefined}
            muted
            loop
            autoPlay
            playsInline
            className="h-full w-full object-cover"
          />
          <span className="absolute inset-0 grid place-items-center bg-black/40 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
            <span className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-black">
              <ArrowsLeftRight className="size-4" />
              {!dense && 'Compare'}
            </span>
          </span>
        </button>
      ) : variation.status === 'failed' ? (
        <div
          role="note"
          title={variation.error ?? 'This variation failed'}
          className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-destructive/10 p-3 text-center"
        >
          <Warning className="size-5 shrink-0 text-destructive" />
          <p className={cn('line-clamp-3 text-destructive', dense ? 'text-[10px]' : 'text-xs')}>
            {variation.error ?? 'This variation failed.'}
          </p>
        </div>
      ) : variation.status === 'canceled' ? (
        <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-hover p-3 text-center">
          <Stop className="size-5 text-faint" />
          <span className={cn('font-semibold text-muted-foreground', dense ? 'text-[10px]' : 'text-xs')}>
            {label}
          </span>
        </div>
      ) : (
        <div className="shimmer flex h-full w-full flex-col items-center justify-center gap-1.5 bg-hover">
          <Sparkle className="size-5 text-faint" />
          <span className={cn('font-semibold text-muted-foreground', dense ? 'text-[10px]' : 'text-xs')}>
            {label}
          </span>
          {running && onStop && (
            <button
              type="button"
              onClick={() => onStop(generation)}
              aria-label="Stop this generation"
              title="Stop this generation; finished variations are kept"
              className="mt-1 flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-black/80"
            >
              <Stop className="size-3" weight="fill" />
              Stop
            </button>
          )}
        </div>
      )}

      <span className="pointer-events-none absolute top-2 left-2 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-semibold tracking-[0.4px] text-white">
        V{index + 1}
        {/* Names the style so Time machine results read as eras, not just V1–V3. */}
        {variation.style && ` · ${getStylePreset(variation.style)?.name ?? variation.style}`}
      </span>
    </div>
  );
}
