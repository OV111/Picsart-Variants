import { useRef, useState, type ChangeEvent, type DragEvent, type KeyboardEvent } from 'react';
import { ArrowRight, Clock, Film, Loader2, UploadCloud } from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { formatDuration, formatRelativeTime } from '@/lib/format';
import type { Video } from '@/lib/types';

interface UploadPanelProps {
  onUpload: (file: File) => void;
  isUploading: boolean;
  uploadProgress: number;
  recentVideos: Video[];
  isLoadingRecent: boolean;
  onSelectRecent: (video: Video) => void;
}

export function UploadPanel({
  onUpload,
  isUploading,
  uploadProgress,
  recentVideos,
  isLoadingRecent,
  onSelectRecent,
}: UploadPanelProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  function openPicker() {
    if (isUploading) return;
    inputRef.current?.click();
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) onUpload(file);
    event.target.value = '';
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) onUpload(file);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openPicker();
    }
  }

  return (
    <div className="space-y-8">
      <div
        role="button"
        tabIndex={0}
        aria-label="Upload a video"
        onClick={openPicker}
        onKeyDown={handleKeyDown}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={cn(
          'group relative flex cursor-pointer flex-col items-center justify-center overflow-hidden rounded-3xl border-2 border-dashed px-6 py-14 text-center transition-all outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:py-20',
          dragging
            ? 'border-violet-500 bg-violet-500/10'
            : 'border-border bg-card/60 hover:border-violet-400 hover:bg-violet-500/5',
          isUploading && 'cursor-wait',
        )}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_60%_at_50%_0%,rgba(139,92,246,0.12),transparent_70%)]"
        />
        <input
          ref={inputRef}
          type="file"
          accept="video/mp4,video/quicktime,video/webm"
          className="hidden"
          onChange={handleChange}
          disabled={isUploading}
        />

        <div className="relative flex flex-col items-center">
          <div className="mb-5 grid size-16 place-items-center rounded-2xl bg-gradient-to-br from-violet-600 to-fuchsia-500 text-white shadow-lg shadow-fuchsia-500/25 transition-transform group-hover:scale-105">
            {isUploading ? (
              <Loader2 className="size-7 animate-spin" />
            ) : (
              <UploadCloud className="size-7" />
            )}
          </div>

          {isUploading ? (
            <div className="w-full max-w-sm">
              <p className="text-base font-medium">Uploading your clip…</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {uploadProgress}% — keep this tab open.
              </p>
              <Progress value={uploadProgress} className="mt-4" />
            </div>
          ) : (
            <>
              <h2 className="text-xl font-semibold tracking-tight">
                Drop a video here
              </h2>
              <p className="mt-2 max-w-md text-sm text-muted-foreground">
                Or click to browse. We keep the motion, camera and timing, and
                change what you ask for.
              </p>
              <p className="mt-4 text-xs text-muted-foreground">
                MP4, MOV or WebM · up to 100 MB
              </p>
            </>
          )}
        </div>
      </div>

      <div>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-medium">Recent uploads</h3>
          <span className="text-xs text-muted-foreground">
            Click to reuse a clip
          </span>
        </div>

        {isLoadingRecent ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <Skeleton key={index} className="h-20 rounded-xl" />
            ))}
          </div>
        ) : recentVideos.length === 0 ? (
          <div className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
            No uploads yet. Your clips will appear here.
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {recentVideos.slice(0, 6).map((video) => (
              <button
                key={video.id}
                type="button"
                onClick={() => onSelectRecent(video)}
                className="group flex items-center gap-3 rounded-xl border bg-card p-2 text-left transition-colors hover:border-violet-400 hover:shadow-sm"
              >
                <div className="relative grid h-14 w-20 shrink-0 place-items-center overflow-hidden rounded-lg bg-black">
                  {video.thumbnailUrl ? (
                    <img
                      src={video.thumbnailUrl}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Film className="size-5 text-muted-foreground" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {video.originalFilename}
                  </p>
                  <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                    <Clock className="size-3" />
                    {formatDuration(video.durationSeconds)} ·{' '}
                    {formatRelativeTime(video.createdAt)}
                  </p>
                </div>
                <ArrowRight className="size-4 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
