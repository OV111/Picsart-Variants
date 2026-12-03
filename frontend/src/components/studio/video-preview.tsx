import {
  Clock,
  Film,
  HardDrive,
  Monitor,
  RefreshCw,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  formatBytes,
  formatDuration,
  formatResolution,
} from '@/lib/format';
import type { Video } from '@/lib/types';

interface VideoPreviewProps {
  video: Video;
  onReplace: () => void;
}

function Meta({
  icon: Icon,
  label,
  value,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-lg border bg-muted/30 p-2.5">
      <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
        <Icon className="size-3.5" />
        {label}
      </p>
      <p className="mt-1 truncate text-sm font-medium tabular-nums">{value}</p>
    </div>
  );
}

export function VideoPreview({ video, onReplace }: VideoPreviewProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Source clip</CardTitle>
        <CardDescription>
          Motion, camera angles and timing stay intact.
        </CardDescription>
        <CardAction>
          <Button variant="outline" size="sm" onClick={onReplace}>
            <RefreshCw />
            Replace
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="overflow-hidden rounded-xl bg-black ring-1 ring-foreground/10">
          <video
            key={video.id}
            src={video.url}
            poster={video.thumbnailUrl ?? undefined}
            controls
            playsInline
            preload="metadata"
            className="aspect-video w-full object-contain"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary" className="max-w-full">
            <Film />
            <span className="truncate">{video.originalFilename}</span>
          </Badge>
          <Badge variant="outline">
            <ShieldCheck />
            Motion preserved
          </Badge>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Meta
            icon={Clock}
            label="Duration"
            value={formatDuration(video.durationSeconds)}
          />
          <Meta
            icon={Monitor}
            label="Resolution"
            value={formatResolution(video.width, video.height)}
          />
          <Meta
            icon={HardDrive}
            label="Size"
            value={formatBytes(video.sizeBytes)}
          />
          <Meta
            icon={Film}
            label="Format"
            value={(video.mimeType ?? 'video').replace('video/', '').toUpperCase()}
          />
        </div>
      </CardContent>
    </Card>
  );
}
