import type * as React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Check, Close, Refresh, Sparkle, Trash, Upload, VideoPlay } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useComposer } from '@/hooks/useComposer';
import { navigate } from '@/hooks/useRoute';
import { deleteVideos, getErrorMessage, listVideos, restoreVideos } from '@/lib/api';
import {
  formatBytes,
  formatDuration,
  formatRelativeTime,
  formatResolution,
} from '@/lib/format';
import { type Video, videoPoster } from '@/lib/types';
import { cn } from 'cn';
import { PageBody, PageHeader } from '../PageHeader';

type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; videos: Video[] };

export function LibraryPage() {
  const { source, selectSource, removeSource } = useComposer();
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const [reloadKey, setReloadKey] = useState(0);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  // Last card clicked without Shift: the other end of a Shift+click range.
  const anchor = useRef<string | null>(null);

  const videos = useMemo(() => (state.status === 'ready' ? state.videos : []), [state]);
  const allSelected = videos.length > 0 && selected.size === videos.length;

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

  const exitSelection = useCallback(() => {
    setSelecting(false);
    setSelected(new Set());
    anchor.current = null;
  }, []);

  const selectAll = useCallback(() => {
    setSelected(new Set(videos.map((video) => video.id)));
  }, [videos]);

  useEffect(() => {
    if (!selecting) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        exitSelection();
      } else if (event.key === 'a' && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        selectAll();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selecting, exitSelection, selectAll]);

  function reload() {
    exitSelection();
    setState({ status: 'loading' });
    setReloadKey((key) => key + 1);
  }

  function use(video: Video) {
    selectSource(video);
    navigate('create');
  }

  function toggle(id: string, extendRange: boolean) {
    setSelecting(true);
    setSelected((current) => {
      const next = new Set(current);
      const from = anchor.current ? videos.findIndex((video) => video.id === anchor.current) : -1;
      const to = videos.findIndex((video) => video.id === id);
      if (extendRange && from !== -1 && to !== -1) {
        const [start, end] = from < to ? [from, to] : [to, from];
        for (const video of videos.slice(start, end + 1)) next.add(video.id);
      } else if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
    if (!extendRange) anchor.current = id;
  }

  function putBack(removed: Video[]) {
    setState((current) =>
      current.status === 'ready'
        ? { status: 'ready', videos: newestFirst([...current.videos, ...removed]) }
        : current,
    );
  }

  async function deleteSelected() {
    const removed = videos.filter((video) => selected.has(video.id));
    if (removed.length === 0) return;
    const ids = removed.map((video) => video.id);

    // Optimistic: the grid updates at once, and Undo is the safety net instead of a confirm dialog.
    setState((current) =>
      current.status === 'ready'
        ? { status: 'ready', videos: current.videos.filter((video) => !selected.has(video.id)) }
        : current,
    );
    exitSelection();

    try {
      await deleteVideos(ids);
    } catch (error) {
      putBack(removed);
      toast.error("Couldn't delete", { description: getErrorMessage(error) });
      return;
    }
    // Only once the server agreed, so a failed delete leaves the composer as it was.
    if (source && ids.includes(source.id)) removeSource();

    toast(`${countLabel(removed.length)} deleted`, {
      description: 'Generations made from them are kept.',
      action: { label: 'Undo', onClick: () => void undoDelete(removed) },
    });
  }

  async function undoDelete(removed: Video[]) {
    try {
      await restoreVideos(removed.map((video) => video.id));
      putBack(removed);
    } catch (error) {
      toast.error("Couldn't restore", { description: getErrorMessage(error) });
    }
  }

  return (
    <div className="relative h-full">
      <PageBody>
        <PageHeader
          title="Library"
          description="Every video you have uploaded. Reuse one as a source."
          action={
            <div className="flex items-center gap-2">
              {videos.length > 0 && (
                <Button
                  variant={selecting ? 'secondary' : 'outline'}
                  size="sm"
                  onClick={selecting ? exitSelection : () => setSelecting(true)}
                >
                  {selecting ? 'Cancel' : 'Select'}
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={reload}
                disabled={state.status === 'loading'}
              >
                <Refresh />
                Refresh
              </Button>
            </div>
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
            <Button size="sm" variant="outline" className="mt-4" onClick={reload}>
              Try again
            </Button>
          </div>
        )}

        {state.status === 'ready' && videos.length === 0 && (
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

        {videos.length > 0 && (
          // Bottom padding keeps the last row clear of the selection bar.
          <div className={cn('grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4', selecting && 'pb-24')}>
            {videos.map((video) => (
              <VideoCard
                key={video.id}
                video={video}
                inComposer={source?.id === video.id}
                selecting={selecting}
                selected={selected.has(video.id)}
                onToggle={(extendRange) => toggle(video.id, extendRange)}
                onUse={() => use(video)}
              />
            ))}
          </div>
        )}
      </PageBody>

      {selecting && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center px-4 pb-6">
          <div
            role="toolbar"
            aria-label="Selection"
            className="composer-surface pointer-events-auto flex items-center gap-1 border border-white/10 p-1.5 shadow-[0_16px_48px_rgba(0,0,0,0.6)] animate-in fade-in-0 slide-in-from-bottom-2 duration-200"
          >
            <button
              type="button"
              aria-label="Cancel selection"
              title="Cancel (Esc)"
              onClick={exitSelection}
              className="grid size-9 place-items-center rounded-full text-muted-foreground transition-colors duration-200 hover:bg-white/[0.08] hover:text-white"
            >
              <Close className="size-4" />
            </button>
            <span aria-live="polite" className="min-w-24 px-2 text-sm font-medium tabular-nums">
              {selected.size === 0 ? 'Select videos' : `${selected.size} selected`}
            </span>
            <Button
              variant="ghost"
              size="sm"
              title={allSelected ? undefined : 'Select all (Ctrl+A)'}
              onClick={allSelected ? () => setSelected(new Set()) : selectAll}
            >
              {allSelected ? 'Deselect all' : 'Select all'}
            </Button>
            <Button
              variant="destructive"
              size="sm"
              disabled={selected.size === 0}
              onClick={() => void deleteSelected()}
            >
              <Trash />
              Delete
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

interface VideoCardProps {
  video: Video;
  inComposer: boolean;
  selecting: boolean;
  selected: boolean;
  onToggle: (extendRange: boolean) => void;
  onUse: () => void;
}

function VideoCard({ video, inComposer, selecting, selected, onToggle, onUse }: VideoCardProps) {
  const status = video.status ?? 'READY';
  const failed = status === 'FAILED';
  const preparing = status === 'UPLOADED' || status === 'PROCESSING';
  const poster = videoPoster(video);

  function handleCardClick(event: React.MouseEvent) {
    if (selecting) onToggle(event.shiftKey);
  }

  return (
    <div
      onClick={handleCardClick}
      className={cn(
        'group relative overflow-hidden rounded-card bg-card ring-2 transition-shadow duration-200',
        selected ? 'ring-lavender' : 'ring-transparent',
        selecting && 'cursor-pointer select-none',
      )}
    >
      <div className="relative aspect-video overflow-hidden bg-black">
        <div
          className={cn(
            'h-full w-full transition-transform duration-200',
            selected && 'scale-[0.92] overflow-hidden rounded-[10px]',
          )}
        >
          {poster ? (
            <img src={poster} alt="" loading="lazy" className="h-full w-full object-cover" />
          ) : (
            <div className="grid h-full place-items-center">
              <VideoPlay className="size-6 text-muted-foreground" />
            </div>
          )}
        </div>

        {/* Selection is a pointer shortcut on the card; this checkbox is the keyboard path. */}
        <button
          type="button"
          role="checkbox"
          aria-checked={selected}
          aria-label={`Select ${video.originalFilename}`}
          onClick={(event) => {
            event.stopPropagation();
            onToggle(event.shiftKey);
          }}
          className={cn(
            'absolute top-2 left-2 grid size-6 place-items-center rounded-full border-2 transition-[opacity,background-color,border-color] duration-200 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lavender',
            selected
              ? 'border-lavender bg-lavender text-black'
              : 'border-white/90 bg-black/30 text-transparent hover:bg-black/50',
            selecting || selected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100',
          )}
        >
          <Check weight="bold" className="size-3.5" />
        </button>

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
        {inComposer && (
          <span className="absolute bottom-2 left-2 rounded-full bg-lavender px-2 py-0.5 text-[10px] font-semibold tracking-[0.4px] text-black uppercase">
            In composer
          </span>
        )}
      </div>
      <div className="p-3">
        <p className="truncate text-sm font-medium" title={video.originalFilename}>
          {video.originalFilename}
        </p>
        <p className="mt-1 text-xs text-faint">
          {formatResolution(video.width, video.height)} · {formatBytes(video.sizeBytes)} ·{' '}
          {formatRelativeTime(video.createdAt)}
        </p>
        {failed && video.processingError && (
          <p className="mt-1 line-clamp-2 text-xs text-destructive">{video.processingError}</p>
        )}
        <Button
          size="sm"
          variant={inComposer ? 'secondary' : 'outline'}
          // While selecting, a click anywhere on the card selects it, this button included.
          tabIndex={selecting ? -1 : undefined}
          className={cn('mt-3 w-full', selecting && 'pointer-events-none opacity-50')}
          disabled={failed}
          onClick={onUse}
        >
          <Sparkle />
          {inComposer ? 'Open in Create' : 'Use as source'}
        </Button>
      </div>
    </div>
  );
}

function newestFirst(videos: Video[]): Video[] {
  return [...videos].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function countLabel(count: number): string {
  return count === 1 ? '1 video' : `${count} videos`;
}
