import type { MouseEvent } from 'react';
import { ArrowRight, Close, Crosshair } from '@/components/icons';
import { type ObjectPick, type ReferenceImage, type Video, videoPlaybackUrl } from '@/lib/types';
import { cn } from 'cn';
import { cardClass } from './styles';

interface ObjectPickerProps {
  source: Video;
  picks: ObjectPick[];
  /** Characters-box references, in the order the box numbers them. */
  references: ReferenceImage[];
  onAdd: (x: number, y: number) => void;
  onUpdate: (id: string, patch: Partial<Pick<ObjectPick, 'label' | 'referenceId'>>) => void;
  onRemove: (id: string) => void;
}

const MAX_PICKS = 4;

/**
 * Object swap: click what to replace on the first frame. Each click becomes a slot,
 * named by the user and tied to a reference, e.g. "Car → Ref 1".
 */
export function ObjectPicker({ source, picks, references, onAdd, onUpdate, onRemove }: ObjectPickerProps) {
  const ratio = source.width && source.height ? `${source.width} / ${source.height}` : '16 / 9';
  const full = picks.length >= MAX_PICKS;

  function handleClick(event: MouseEvent<HTMLButtonElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const clamp = (value: number) => Math.min(1, Math.max(0, value));
    onAdd(clamp((event.clientX - rect.left) / rect.width), clamp((event.clientY - rect.top) / rect.height));
  }

  return (
    <section className={cn(cardClass, 'p-3')} aria-label="Objects to swap">
      <div className="flex items-center gap-2 pl-1">
        <h3 className="text-[15px] font-semibold">Pick what to swap</h3>
        <span className="text-xs font-normal text-muted-foreground tabular-nums">
          {picks.length}/{MAX_PICKS}
        </span>
      </div>

      <div className="relative mt-2 overflow-hidden rounded-[12px] bg-black" style={{ aspectRatio: ratio }}>
        {/* The #t fragment makes the browser paint frame one instead of a blank element. */}
        <video
          src={`${videoPlaybackUrl(source)}#t=0.001`}
          poster={source.posterUrl ?? undefined}
          muted
          playsInline
          preload="auto"
          aria-hidden
          className="h-full w-full object-cover"
        />
        <button
          type="button"
          disabled={full}
          onClick={handleClick}
          aria-label={full ? `Up to ${MAX_PICKS} objects` : 'Click the object to swap'}
          className="absolute inset-0 cursor-crosshair disabled:cursor-not-allowed"
        />
        {picks.map((pick, index) => (
          <span
            key={pick.id}
            className="pointer-events-none absolute grid size-6 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-white bg-action text-[11px] font-bold text-black shadow-[0_2px_8px_rgba(0,0,0,0.5)]"
            style={{ left: `${pick.x * 100}%`, top: `${pick.y * 100}%` }}
          >
            {index + 1}
          </span>
        ))}
        {picks.length === 0 && (
          <span className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-center gap-1.5 bg-gradient-to-t from-black/80 to-transparent px-3 pt-6 pb-2 text-xs font-medium text-white/90">
            <Crosshair className="size-3.5" />
            Click the object you want to swap
          </span>
        )}
      </div>

      {picks.length > 0 && (
        <ul className="mt-2 space-y-1.5">
          {picks.map((pick, index) => (
            <li key={pick.id} className="flex items-center gap-2">
              <span className="grid size-5 shrink-0 place-items-center rounded-full bg-action text-[10px] font-bold text-black">
                {index + 1}
              </span>
              <input
                value={pick.label}
                maxLength={40}
                onChange={(event) => onUpdate(pick.id, { label: event.target.value })}
                placeholder={`Object ${index + 1}`}
                aria-label={`Name of object ${index + 1}`}
                className="h-8 min-w-0 flex-1 rounded-control border border-border bg-transparent px-2 text-xs outline-none placeholder:text-faint focus-visible:border-muted-foreground"
              />
              <ArrowRight className="size-3.5 shrink-0 text-muted-foreground" />
              <select
                value={pick.referenceId ?? ''}
                onChange={(event) => onUpdate(pick.id, { referenceId: event.target.value || null })}
                aria-label={`Reference for object ${index + 1}`}
                className="h-8 w-28 shrink-0 rounded-control border border-border bg-[#202024] px-1.5 text-xs outline-none focus-visible:border-muted-foreground"
              >
                <option value="">No reference</option>
                {references.map((reference, refIndex) => (
                  <option key={reference.id} value={reference.id}>
                    Ref {refIndex + 1}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => onRemove(pick.id)}
                aria-label={`Remove object ${index + 1}`}
                className="grid size-8 shrink-0 place-items-center rounded-control text-muted-foreground transition-colors duration-150 hover:bg-white/[0.06] hover:text-white"
              >
                <Close className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {picks.length > 0 && references.length === 0 && (
        <p className="mt-2 px-1 text-[11px] font-normal text-faint">
          Add a reference below to say what each object becomes.
        </p>
      )}
    </section>
  );
}
