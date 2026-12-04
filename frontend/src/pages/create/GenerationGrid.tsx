import { VariationTile, variationStatusLabel } from '@/components/results';
import { MODE_LABELS } from '@/lib/options';
import type { Generation } from '@/lib/types';
import { cn } from 'cn';

interface GenerationGridProps {
  generations: Generation[];
  /** Open the before/after viewer on this variation. */
  onOpen: (generation: Generation, index: number) => void;
  onStop: (generation: Generation) => void;
}

export function GenerationGrid({ generations, onOpen, onStop }: GenerationGridProps) {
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
              <div className="aspect-video">
                <VariationTile
                  generation={generation}
                  variation={variation}
                  index={index}
                  onOpen={onOpen}
                  onStop={onStop}
                />
              </div>

              <div className="p-3">
                <p className="line-clamp-2 text-sm text-muted-foreground">
                  {generation.prompt}
                </p>
                <div className="mt-2 flex items-center justify-between text-xs text-faint">
                  <span>{MODE_LABELS[generation.mode]}</span>
                  <span
                    className={cn(
                      variation.status === 'succeeded' && 'text-white',
                      variation.status === 'failed' && 'text-destructive',
                    )}
                  >
                    {variationStatusLabel(generation, variation)}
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
