import { Check, Clock, Film, Loader2, Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { TRANSFORMATION_LABELS } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Job, Video } from '@/lib/types';

interface JobProgressProps {
  job: Job | null;
  video: Video;
}

export function JobProgress({ job, video }: JobProgressProps) {
  const total = job?.variations.length ?? 4;
  const completed =
    job?.variations.filter((variation) => variation.status === 'SUCCEEDED')
      .length ?? 0;
  const failed =
    job?.variations.filter((variation) => variation.status === 'FAILED')
      .length ?? 0;
  const processed = completed + failed;
  const percent =
    job?.status === 'QUEUED'
      ? 5
      : Math.max(5, Math.round((processed / Math.max(total, 1)) * 100));

  const statusLabel =
    job?.status === 'QUEUED'
      ? 'Queued'
      : job?.status === 'FAILED'
        ? 'Failed'
        : 'Generating';

  const steps = [
    { label: 'Request accepted', done: true, active: false },
    {
      label: 'AI transformation',
      done: processed > 0,
      active: processed === 0,
    },
    {
      label: `Rendering ${total} variation${total === 1 ? '' : 's'}`,
      done: processed >= total,
      active: processed > 0 && processed < total,
    },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Generating variations</CardTitle>
        <CardDescription>
          This runs in the background. You can keep this tab open.
        </CardDescription>
        <CardAction>
          <Badge variant={job?.status === 'FAILED' ? 'destructive' : 'secondary'}>
            {job?.status === 'PROCESSING' && (
              <Loader2 className="animate-spin" />
            )}
            {statusLabel}
          </Badge>
        </CardAction>
      </CardHeader>

      <CardContent className="space-y-5">
        <div>
          <div className="mb-2 flex items-center justify-between text-sm">
            <span className="font-medium">
              {completed} of {total} ready
            </span>
            <span className="text-muted-foreground tabular-nums">
              {percent}%
            </span>
          </div>
          <Progress value={percent} />
        </div>

        <div className="space-y-2">
          {steps.map((step) => (
            <div
              key={step.label}
              className="flex items-center gap-2 text-sm"
            >
              <span
                className={cn(
                  'grid size-5 place-items-center rounded-full border',
                  step.done
                    ? 'border-emerald-500 bg-emerald-500 text-white'
                    : step.active
                      ? 'border-violet-500 text-violet-600'
                      : 'border-border text-muted-foreground',
                )}
              >
                {step.done ? (
                  <Check className="size-3" />
                ) : step.active ? (
                  <Loader2 className="size-3 animate-spin" />
                ) : (
                  <Clock className="size-3" />
                )}
              </span>
              <span
                className={cn(
                  step.done || step.active
                    ? 'text-foreground'
                    : 'text-muted-foreground',
                )}
              >
                {step.label}
              </span>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3">
          {Array.from({ length: total }).map((_, index) => {
            const variation = job?.variations[index];
            const ready =
              variation?.status === 'SUCCEEDED' && Boolean(variation.url);

            return (
              <div
                key={variation?.id ?? index}
                className="relative aspect-video overflow-hidden rounded-lg border bg-muted"
              >
                {ready && variation?.url ? (
                  <video
                    src={variation.url}
                    muted
                    loop
                    playsInline
                    autoPlay
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <>
                    <Skeleton className="absolute inset-0 rounded-none" />
                    <div className="relative flex h-full items-center justify-center">
                      <Loader2 className="size-5 animate-spin text-muted-foreground" />
                    </div>
                  </>
                )}
                <Badge
                  variant="secondary"
                  className="absolute top-1.5 left-1.5"
                >
                  V{index + 1}
                </Badge>
              </div>
            );
          })}
        </div>

        <div className="rounded-lg border bg-muted/30 p-3">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Film className="size-3.5" />
            <span className="truncate">{video.originalFilename}</span>
          </div>
          <div className="mt-2 flex items-center gap-2">
            <Sparkles className="size-3.5 text-violet-600" />
            <span className="text-sm font-medium">
              {TRANSFORMATION_LABELS[job?.transformationType ?? 'OTHER']}
            </span>
          </div>
          <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
            {job?.prompt}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
