import { useState } from 'react';
import {
  Check,
  Download,
  Film,
  Loader2,
  RefreshCw,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CompareView } from '@/components/studio/compare-view';
import { downloadVideo } from '@/lib/download';
import { TRANSFORMATION_LABELS } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Job, Variation, Video } from '@/lib/types';

interface ResultsPanelProps {
  job: Job;
  video: Video;
  onReset: () => void;
  onRegenerate: () => void;
}

export function ResultsPanel({
  job,
  video,
  onReset,
  onRegenerate,
}: ResultsPanelProps) {
  const succeeded = job.variations.filter(
    (variation) => variation.status === 'SUCCEEDED' && variation.url,
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected =
    succeeded.find((variation) => variation.id === selectedId) ??
    succeeded[0] ??
    null;

  async function handleDownload(variation: Variation, index: number) {
    if (!variation.url) return;
    await downloadVideo(variation.url, `picsart-variant-${index + 1}.mp4`);
    toast.success(`Variation ${index + 1} download started`);
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-2xl font-semibold tracking-tight">
              Your variations
            </h2>
            <Badge variant="secondary">
              <Sparkles />
              {succeeded.length} ready
            </Badge>
          </div>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            {TRANSFORMATION_LABELS[job.transformationType]} · {job.prompt}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={onRegenerate}>
            <RefreshCw />
            Regenerate
          </Button>
          <Button variant="outline" onClick={onReset}>
            <RotateCcw />
            New project
          </Button>
          <Button
            onClick={() => {
              if (selected) {
                const index = job.variations.findIndex(
                  (variation) => variation.id === selected.id,
                );
                void handleDownload(selected, index);
              }
            }}
            disabled={!selected}
            className="bg-gradient-to-r from-violet-600 to-fuchsia-500 text-white shadow-lg shadow-fuchsia-500/20 hover:from-violet-500 hover:to-fuchsia-400"
          >
            <Download />
            Export selected
          </Button>
        </div>
      </div>

      <Tabs defaultValue="grid" className="mt-6">
        <TabsList>
          <TabsTrigger value="grid">Grid</TabsTrigger>
          <TabsTrigger value="compare">Compare</TabsTrigger>
        </TabsList>

        <TabsContent value="grid" className="mt-4">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {job.variations.map((variation, index) => {
              const ready =
                variation.status === 'SUCCEEDED' && Boolean(variation.url);
              const isSelected = selected?.id === variation.id;

              return (
                <div
                  key={variation.id}
                  className={cn(
                    'group overflow-hidden rounded-xl border bg-card transition-shadow',
                    isSelected && 'ring-2 ring-violet-500',
                  )}
                >
                  <div className="relative aspect-video bg-black">
                    {ready && variation.url ? (
                      <video
                        src={variation.url}
                        poster={variation.thumbnailUrl ?? undefined}
                        muted
                        loop
                        playsInline
                        controls
                        preload="metadata"
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center">
                        {variation.status === 'FAILED' ? (
                          <span className="px-3 text-center text-xs text-destructive">
                            {variation.error ?? 'Generation failed'}
                          </span>
                        ) : (
                          <Loader2 className="size-5 animate-spin text-muted-foreground" />
                        )}
                      </div>
                    )}

                    <Badge
                      variant={isSelected ? 'default' : 'secondary'}
                      className="absolute top-2 left-2"
                    >
                      {isSelected && <Check />}V{index + 1}
                    </Badge>
                  </div>

                  <div className="flex items-center gap-2 p-2">
                    <Button
                      size="sm"
                      variant={isSelected ? 'default' : 'outline'}
                      className="flex-1"
                      disabled={!ready}
                      onClick={() => setSelectedId(variation.id)}
                    >
                      {isSelected ? (
                        <>
                          <Check />
                          Selected
                        </>
                      ) : (
                        'Select'
                      )}
                    </Button>
                    <Button
                      size="icon-sm"
                      variant="outline"
                      disabled={!ready}
                      aria-label={`Download variation ${index + 1}`}
                      onClick={() => void handleDownload(variation, index)}
                    >
                      <Download />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>

          {succeeded.length === 0 && (
            <div className="mt-4 rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
              <Film className="mx-auto mb-2 size-5" />
              No variations completed. Try regenerating.
            </div>
          )}
        </TabsContent>

        <TabsContent value="compare" className="mt-4">
          <CompareView
            key={selected?.id ?? 'none'}
            original={video}
            variation={selected}
          />

          {succeeded.length > 1 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {succeeded.map((variation) => {
                const index = job.variations.findIndex(
                  (item) => item.id === variation.id,
                );
                return (
                  <Button
                    key={variation.id}
                    size="xs"
                    variant={
                      selected?.id === variation.id ? 'default' : 'outline'
                    }
                    onClick={() => setSelectedId(variation.id)}
                  >
                    Variation {index + 1}
                  </Button>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
