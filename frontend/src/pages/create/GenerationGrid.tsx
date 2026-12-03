import { ArrowsLeftRight, Sparkle } from '@/components/icons';
import { cn } from 'cn';
import type { Generation } from '@/lib/types';

interface GenerationGridProps {
  generations: Generation[];
  /** Open the before/after viewer on this variation. */
  onOpen: (generation: Generation, index: number) => void;
}

const modeLabels = {
  motion: 'Motion Transfer',
  object: 'Object Swap',
} as const;

export function GenerationGrid({ generations, onOpen }: GenerationGridProps) {
  return (
    <div>
      <div className="mb-4 flex items-center justify-end">
        <span className="text-xs text-faint">
          {generations.length} generation
          {generations.length === 1 ? '' : 's'}
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {generations.flatMap((generation) =>
          generation.variations.map((variation, index) => (
            <div
              key={variation.id}
              className="overflow-hidden rounded-card bg-card"
            >
              <div className="relative aspect-video bg-black">
                {generation.status === 'processing' ? (
                  <div className="shimmer absolute inset-0 flex items-center justify-center bg-hover">
                    <Sparkle className="size-5 text-faint" />
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => onOpen(generation, index)}
                    aria-label={`Compare variation ${index + 1} with the original`}
                    className="group block h-full w-full"
                  >
                    <video
                      src={variation.url ?? undefined}
                      muted
                      loop
                      autoPlay
                      playsInline
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute inset-0 grid place-items-center bg-black/40 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
                      <span className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-black">
                        <ArrowsLeftRight className="size-4" />
                        Compare
                      </span>
                    </span>
                  </button>
                )}
                <span className="pointer-events-none absolute top-2 left-2 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-semibold tracking-[0.4px] text-white">
                  V{index + 1}
                </span>
              </div>

              <div className="p-3">
                <p className="line-clamp-2 text-sm text-muted-foreground">
                  {generation.prompt}
                </p>
                <div className="mt-2 flex items-center justify-between text-xs text-faint">
                  <span>{modeLabels[generation.mode]}</span>
                  <span
                    className={cn(
                      generation.status === 'succeeded' && 'text-white',
                    )}
                  >
                    {generation.status === 'processing'
                      ? 'Generating…'
                      : 'Ready'}
                  </span>
                </div>
              </div>
            </div>
          )),
        )}
      </div>
    </div>
  );
}
