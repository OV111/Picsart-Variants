import { Coins, Sparkle, Spinner } from '@/components/icons';

/** What the button is waiting on, in the order the user meets it. */
export type GeneratePhase = 'uploading' | 'preparing' | 'generating' | 'ready';

interface GenerateButtonProps {
  phase: GeneratePhase;
  /** Video upload percent while phase is 'uploading' (null for reference-only uploads). */
  uploadPercent: number | null;
  disabled: boolean;
  cost: number;
  /** Shown as the tooltip, e.g. "8s × 4 variations = 32 credits". */
  costBreakdown: string;
  /** Why generating is blocked, if it is. */
  blockedReason?: string | null;
  onClick: () => void;
}

const busyLabels: Record<Exclude<GeneratePhase, 'ready'>, string> = {
  uploading: 'Uploading…',
  preparing: 'Preparing…',
  generating: 'Generating…',
};

/**
 * Primary action. While files upload or the video is processed it becomes a
 * progress pill ("Uploading 45%…", "Preparing…"), then turns into Generate.
 */
export function GenerateButton({
  phase,
  uploadPercent,
  disabled,
  cost,
  costBreakdown,
  blockedReason,
  onClick,
}: GenerateButtonProps) {
  const busy = phase !== 'ready';
  const label =
    phase === 'uploading' && uploadPercent !== null
      ? `Uploading ${uploadPercent}%`
      : busy
        ? busyLabels[phase]
        : 'Generate';

  return (
    <button
      type="button"
      disabled={busy || disabled}
      onClick={onClick}
      title={busy ? label : (blockedReason ?? costBreakdown)}
      aria-live="polite"
      className="relative flex h-10 animate-in items-center gap-2 overflow-hidden rounded-[12px] bg-white px-4 text-sm font-semibold text-black transition-[background-color,opacity] duration-200 fade-in-0 zoom-in-95 hover:bg-white/90 disabled:opacity-40 data-[busy=true]:opacity-70"
      data-busy={busy}
    >
      {busy ? (
        <Spinner className="size-4 animate-spin" />
      ) : (
        <Sparkle className="size-4" weight="fill" />
      )}
      <span className="tabular-nums">{label}</span>
      {!busy && (
        <span className="flex items-center gap-0.5 rounded-full bg-black/10 px-1.5 py-0.5 text-xs">
          <Coins className="size-3" />
          {cost}
        </span>
      )}
      {phase === 'uploading' && uploadPercent !== null && (
        <span
          aria-hidden="true"
          className="absolute bottom-0 left-0 h-0.5 bg-lavender transition-[width] duration-150"
          style={{ width: `${uploadPercent}%` }}
        />
      )}
    </button>
  );
}
