import type { ReactNode } from 'react';
import { Close, Refresh, Spinner } from '@/components/icons';
import type { ReferenceImage } from '@/lib/types';
import { cn } from 'cn';

interface ReferenceTileProps {
  reference: ReferenceImage;
  label: string;
  onRemove: () => void;
  onRetry: () => void;
  badge?: ReactNode;
  action?: ReactNode;
  className?: string;
}

const ReferenceTile = ({
  reference,
  label,
  onRemove,
  onRetry,
  badge,
  action,
  className = 'size-12',
}: ReferenceTileProps) => {
  return (
    <div className={cn('group/tile relative shrink-0 overflow-hidden rounded-control border border-white/10', className)}>
      <img src={reference.previewUrl} alt={label} className="h-full w-full object-cover" />
      {reference.status === 'uploading' && (
        <span className="absolute inset-0 grid place-items-center bg-black/60" title="Uploading…">
          <Spinner className="size-4 animate-spin text-white" />
        </span>
      )}
      {reference.status === 'failed' && (
        <button
          type="button"
          onClick={onRetry}
          aria-label={`Retry ${label}: ${reference.error ?? 'upload failed'}`}
          title={`${reference.error ?? 'Upload failed'} — click to retry`}
          className="absolute inset-0 grid place-items-center bg-destructive/40 text-white ring-1 ring-destructive ring-inset transition-colors duration-150 hover:bg-destructive/60"
        >
          <Refresh className="size-4" />
        </button>
      )}
      {badge}
      {action}
      <button
        type="button"
        aria-label={`Remove ${label}`}
        onClick={onRemove}
        className="absolute top-0.5 right-0.5 grid size-5 place-items-center rounded-full bg-black/70 text-white opacity-0 transition-opacity duration-150 group-hover/tile:opacity-100 focus-visible:opacity-100"
      >
        <Close className="size-2.5" />
      </button>
    </div>
  );
};

export default ReferenceTile;
