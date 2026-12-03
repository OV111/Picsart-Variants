import { ArrowsLeftRight, Grid, Image, Sparkle } from '@/components/icons';
import { CompareViewer } from '@/components/compare';
import { useCompareViewer } from '@/hooks/useCompareViewer';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { useComposer } from '@/hooks/useComposer';
import { navigate } from '@/hooks/useRoute';
import { formatRelativeTime } from '@/lib/format';
import { settingsTags } from '@/lib/options';
import { cn } from 'cn';
import { PageBody, PageHeader } from '../PageHeader';

const modeLabels = { motion: 'Motion Transfer', object: 'Object Swap' } as const;

export function GenerationsPage() {
  const { generations, moreLikeThis } = useComposer();
  const viewer = useCompareViewer(generations);

  return (
    <PageBody>
      <PageHeader
        title="All generations"
        description="Every run in this session, newest first."
      />

      {generations.length === 0 ? (
        <div className="flex flex-col items-center rounded-card border border-dashed border-border py-16 text-center">
          <Grid className="size-8 text-muted-foreground" />
          <p className="mt-3 text-sm font-medium">Nothing generated yet</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Your runs and their variations will collect here.
          </p>
          <Button size="sm" className="mt-4" onClick={() => navigate('create')}>
            <Sparkle />
            Start creating
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          {generations.map((generation) => (
            <article
              key={generation.id}
              className="rounded-card bg-card p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-sm">{generation.prompt}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] text-muted-foreground">
                    {[
                      modeLabels[generation.mode],
                      ...settingsTags(generation.model, generation.settings),
                    ].map((tag) => (
                      <span key={tag} className="rounded-full bg-black/60 px-2 py-0.5 font-semibold">
                        {tag}
                      </span>
                    ))}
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
                    )}
                  >
                    {generation.status === 'processing'
                      ? `Generating… ${generation.progress}%`
                      : `Ready · ${formatRelativeTime(generation.createdAt)}`}
                  </p>
                </div>
              </div>

              {generation.status === 'processing' && (
                <Progress value={generation.progress} className="mt-3" />
              )}

              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {generation.variations.map((variation, index) => (
                  <div
                    key={variation.id}
                    className="relative aspect-video overflow-hidden rounded-control bg-black"
                  >
                    {variation.status === 'processing' ? (
                      <div className="shimmer absolute inset-0 bg-hover" />
                    ) : (
                      <button
                        type="button"
                        onClick={() => viewer.show(generation, index)}
                        aria-label={`Compare variation ${index + 1} with the original`}
                        className="group block h-full w-full"
                      >
                        <video
                          src={variation.url ?? undefined}
                          muted
                          loop
                          playsInline
                          onMouseEnter={(event) => void event.currentTarget.play().catch(() => {})}
                          onMouseLeave={(event) => event.currentTarget.pause()}
                          className="h-full w-full object-cover"
                        />
                        <span className="absolute inset-0 grid place-items-center bg-black/40 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
                          <ArrowsLeftRight className="size-5 text-white" />
                        </span>
                      </button>
                    )}
                    <span className="pointer-events-none absolute top-1.5 left-1.5 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-semibold text-white">
                      V{index + 1}
                    </span>
                  </div>
                ))}
              </div>
            </article>
          ))}
        </div>
      )}
      <CompareViewer
        generation={viewer.generation}
        initialIndex={viewer.index}
        onClose={viewer.close}
        onMoreLikeThis={moreLikeThis}
      />
    </PageBody>
  );
}

/** ['character', 'product', 'product'] → "1 character · 2 products" */
function describeKinds(kinds: string[]): string {
  const counts = new Map<string, number>();
  for (const kind of kinds) counts.set(kind, (counts.get(kind) ?? 0) + 1);
  return [...counts]
    .map(([kind, count]) => `${count} ${kind}${count === 1 || kind === 'clothing' ? '' : 's'}`)
    .join(' · ');
}
