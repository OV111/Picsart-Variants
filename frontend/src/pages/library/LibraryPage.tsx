import { useEffect, useState } from 'react';
import { Refresh, Sparkle, Upload, VideoPlay } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useComposer } from '@/hooks/useComposer';
import { navigate } from '@/hooks/useRoute';
import { getErrorMessage, listVideos } from '@/lib/api';
import {
  formatBytes,
  formatDuration,
  formatRelativeTime,
  formatResolution,
} from '@/lib/format';
import { type Video, videoPoster } from '@/lib/types';
import { PageBody, PageHeader } from '../PageHeader';

type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; videos: Video[] };

export function LibraryPage() {
  const { source, selectSource } = useComposer();
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    listVideos()
      .then((videos) => {
        if (!cancelled) setState({ status: 'ready', videos });
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setState({ status: 'error', message: getErrorMessage(error) });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  function reload() {
    setState({ status: 'loading' });
    setReloadKey((key) => key + 1);
  }

  function use(video: Video) {
    selectSource(video);
    navigate('create');
  }

  return (
    <PageBody>
      <PageHeader
        title="Library"
        description="Every video you have uploaded. Reuse one as a source."
        action={
          <Button
            variant="outline"
            size="sm"
            onClick={reload}
            disabled={state.status === 'loading'}
          >
            <Refresh />
            Refresh
          </Button>
        }
      />

      {state.status === 'loading' && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="aspect-[4/3] rounded-card" />
          ))}
        </div>
      )}

      {state.status === 'error' && (
        <div className="rounded-card border border-destructive/30 bg-destructive/5 p-6 text-center">
          <p className="text-sm font-medium">Couldn't load your library</p>
          <p className="mt-1 text-xs text-muted-foreground">{state.message}</p>
          <Button
            size="sm"
            variant="outline"
            className="mt-4"
            onClick={reload}
          >
            Try again
          </Button>
        </div>
      )}

      {state.status === 'ready' && state.videos.length === 0 && (
        <div className="flex flex-col items-center rounded-card border border-dashed border-border py-16 text-center">
          <VideoPlay className="size-8 text-muted-foreground" />
          <p className="mt-3 text-sm font-medium">No videos yet</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Upload a clip from the Create page and it shows up here.
          </p>
          <Button size="sm" className="mt-4" onClick={() => navigate('create')}>
            <Upload />
            Upload a video
          </Button>
        </div>
      )}

      {state.status === 'ready' && state.videos.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {state.videos.map((video) => {
            const selected = source?.id === video.id;
            const status = video.status ?? 'READY';
            const failed = status === 'FAILED';
            const preparing = status === 'UPLOADED' || status === 'PROCESSING';
            const poster = videoPoster(video);
            return (
              <div
                key={video.id}
                className="group overflow-hidden rounded-card bg-card"
              >
                <div className="relative aspect-video bg-black">
                  {poster ? (
                    <img
                      src={poster}
                      alt=""
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="grid h-full place-items-center">
                      <VideoPlay className="size-6 text-muted-foreground" />
                    </div>
                  )}
                  <span className="absolute right-2 bottom-2 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-white">
                    {formatDuration(video.durationSeconds)}
                  </span>
                  {preparing && (
                    <span className="absolute top-2 right-2 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-semibold tracking-[0.4px] text-white uppercase">
                      Processing
                    </span>
                  )}
                  {failed && (
                    <span
                      title={video.processingError ?? undefined}
                      className="absolute top-2 right-2 rounded-full bg-destructive px-2 py-0.5 text-[10px] font-semibold tracking-[0.4px] text-white uppercase"
                    >
                      Failed
                    </span>
                  )}
                  {selected && (
                    <span className="absolute top-2 left-2 rounded-full bg-lavender px-2 py-0.5 text-[10px] font-semibold tracking-[0.4px] text-black uppercase">
                      In composer
                    </span>
                  )}
                </div>
                <div className="p-3">
                  <p className="truncate text-sm font-medium" title={video.originalFilename}>
                    {video.originalFilename}
                  </p>
                  <p className="mt-1 text-xs text-faint">
                    {formatResolution(video.width, video.height)} ·{' '}
                    {formatBytes(video.sizeBytes)} ·{' '}
                    {formatRelativeTime(video.createdAt)}
                  </p>
                  {failed && video.processingError && (
                    <p className="mt-1 line-clamp-2 text-xs text-destructive">
                      {video.processingError}
                    </p>
                  )}
                  <Button
                    size="sm"
                    variant={selected ? 'secondary' : 'outline'}
                    className="mt-3 w-full"
                    disabled={failed}
                    onClick={() => use(video)}
                  >
                    <Sparkle />
                    {selected ? 'Open in Create' : 'Use as source'}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </PageBody>
  );
}
