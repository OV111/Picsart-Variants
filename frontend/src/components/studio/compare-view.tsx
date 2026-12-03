import { useRef, useState } from 'react';
import { Pause, Play, Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import type { Variation, Video } from '@/lib/types';

interface CompareViewProps {
  original: Video;
  variation: Variation | null;
}

export function CompareView({ original, variation }: CompareViewProps) {
  const originalRef = useRef<HTMLVideoElement>(null);
  const variationRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  function pauseBoth() {
    originalRef.current?.pause();
    variationRef.current?.pause();
    setPlaying(false);
  }

  function togglePlayback() {
    const originalVideo = originalRef.current;
    const variationVideo = variationRef.current;
    if (!originalVideo || !variationVideo) return;

    if (playing) {
      pauseBoth();
      return;
    }

    originalVideo.currentTime = 0;
    variationVideo.currentTime = 0;
    setPlaying(true);
    void Promise.all([
      originalVideo.play(),
      variationVideo.play(),
    ]).catch(() => setPlaying(false));
  }

  function syncVariation() {
    const originalVideo = originalRef.current;
    const variationVideo = variationRef.current;
    if (!originalVideo || !variationVideo) return;

    if (Math.abs(originalVideo.currentTime - variationVideo.currentTime) > 0.3) {
      variationVideo.currentTime = originalVideo.currentTime;
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <div className="mb-2 flex items-center justify-between">
            <Label>Original</Label>
            <Badge variant="outline">Source</Badge>
          </div>
          <div className="overflow-hidden rounded-xl bg-black ring-1 ring-foreground/10">
            <video
              ref={originalRef}
              src={original.url}
              poster={original.thumbnailUrl ?? undefined}
              controls
              playsInline
              onTimeUpdate={syncVariation}
              onPause={pauseBoth}
              onEnded={pauseBoth}
              className="aspect-video w-full object-contain"
            />
          </div>
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <Label>Variation</Label>
            <Badge>
              <Sparkles />
              AI variant
            </Badge>
          </div>
          {variation?.url ? (
            <div className="overflow-hidden rounded-xl bg-black ring-1 ring-foreground/10">
              <video
                ref={variationRef}
                src={variation.url}
                poster={variation.thumbnailUrl ?? undefined}
                controls
                playsInline
                onPause={pauseBoth}
                onEnded={pauseBoth}
                className="aspect-video w-full object-contain"
              />
            </div>
          ) : (
            <div className="grid aspect-video place-items-center rounded-xl border border-dashed text-sm text-muted-foreground">
              Select a variation to compare
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={togglePlayback} disabled={!variation?.url}>
          {playing ? <Pause /> : <Play />}
          {playing ? 'Pause both' : 'Play both'}
        </Button>
        <span className="text-xs text-muted-foreground">
          Playback stays synced to the original clip.
        </span>
      </div>
    </div>
  );
}
