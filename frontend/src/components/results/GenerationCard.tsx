import { Image } from '@/components/icons';
import { Progress } from '@/components/ui/progress';
import { formatRelativeTime } from '@/lib/format';
import { MODE_LABELS, settingsTags } from '@/lib/options';
import type { Generation, ReferenceKind } from '@/lib/types';
import { cn } from 'cn';
import { VariationTile } from './VariationTile';

interface GenerationCardProps {
  generation: Generation;
  onOpen: (generation: Generation, index: number) => void;
  onStop?: (generation: Generation) => void;
}

/** One run: its prompt and settings once, with every variation side by side underneath. */
export function GenerationCard({ generation, onOpen, onStop }: GenerationCardProps) {
  return (
    <article className="rounded-card bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-sm">{generation.prompt}</p>
          <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] text-muted-foreground">
            {[MODE_LABELS[generation.mode], ...settingsTags(generation.model, generation.settings)].map(
              (tag) => (
                <span key={tag} className="rounded-full bg-black/60 px-2 py-0.5 font-semibold">
                  {tag}
                </span>
              ),
            )}
            {generation.referenceCount > 0 && (
              <span className="flex items-center gap-1 rounded-full bg-black/60 px-2 py-0.5 font-semibold">
                <Image className="size-3" />
                {describeKinds(generation.referenceKinds)}
              </span>
            )}
          </div>
        </div>
        <div className="text-right text-[11px] text-muted-foreground">
          <p className="truncate" title={generation.videoName}>
            {generation.videoName}
          </p>
          <p
            className={cn(
              'mt-0.5',
              generation.status === 'succeeded' && 'text-white',
              generation.status === 'failed' && 'text-destructive',
            )}
          >
            {jobStatusLabel(generation)}
          </p>
        </div>
      </div>

      {(generation.status === 'queued' || generation.status === 'processing') && (
        <Progress value={generation.progress} className="mt-3" />
      )}

      {generation.status === 'failed' && generation.error && (
        <p role="note" className="mt-3 text-xs text-destructive">
          {generation.error} Use “More like this” on a variation or generate again to retry.
        </p>
      )}

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {generation.variations.map((variation, index) => (
          <div key={variation.id} className="aspect-video overflow-hidden rounded-control">
            <VariationTile
              generation={generation}
              variation={variation}
              index={index}
              onOpen={onOpen}
              onStop={onStop}
              dense
            />
          </div>
        ))}
      </div>
    </article>
  );
}

/** ['character', 'product', 'product'] → "1 character · 2 products" */
function describeKinds(kinds: ReferenceKind[]): string {
  const counts = new Map<ReferenceKind, number>();
  for (const kind of kinds) counts.set(kind, (counts.get(kind) ?? 0) + 1);
  return [...counts]
    .map(([kind, count]) => `${count} ${kind}${count === 1 || kind === 'clothing' ? '' : 's'}`)
    .join(' · ');
}

function jobStatusLabel(generation: Generation): string {
  switch (generation.status) {
    case 'queued':
      return 'Queued';
    case 'processing':
      return `Generating… ${generation.progress}%`;
    case 'failed':
      return 'Failed';
    case 'canceled':
      return `Stopped · ${formatRelativeTime(generation.createdAt)}`;
    case 'succeeded': {
      const failed = generation.variations.filter((variation) => variation.status === 'failed').length;
      const age = formatRelativeTime(generation.createdAt);
      return failed > 0 ? `Ready · ${failed} of ${generation.variations.length} failed · ${age}` : `Ready · ${age}`;
    }
  }
}
