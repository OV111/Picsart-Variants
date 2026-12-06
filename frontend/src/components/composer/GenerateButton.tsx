import { Coins, Sparkle, Spinner } from '@/components/icons';
import type { GeneratePhase } from '@/lib/types';

interface GenerateButtonProps {
  phase: GeneratePhase;
  uploadPercent: number | null;
  disabled: boolean;
  cost: number;
  costBreakdown: string;
  blockedReason?: string | null;
  onClick: () => void;
  onBlockedClick?: () => void;
}

const busyLabels: Record<Exclude<GeneratePhase, 'ready'>, string> = {
  uploading: 'Uploading…',
  preparing: 'Preparing…',
  generating: 'Generating…',
};

const GenerateButton = ({
  phase,
  uploadPercent,
  disabled,
  cost,
  costBreakdown,
  blockedReason,
  onClick,
  onBlockedClick,
}: GenerateButtonProps) => {
  const busy = phase !== 'ready';
  const label =
    phase === 'uploading' && uploadPercent !== null
      ? `Uploading ${uploadPercent}%`
      : busy
        ? busyLabels[phase]
        : 'Generate';

  // A blocked button stays clickable so the click can point at what's missing.
  const blocked = !busy && disabled;
  return (
    <button
      type="button"
      disabled={busy}
      aria-disabled={blocked}
      onClick={blocked ? onBlockedClick : onClick}
      title={busy ? label : (blockedReason ?? costBreakdown)}
      aria-live="polite"
      className="relative flex h-12 w-full items-center justify-center gap-2 overflow-hidden rounded-[14px] bg-action px-4 text-[15px] font-semibold text-black shadow-[0_8px_24px_rgba(255,71,255,0.25)] transition-[background-color,opacity,box-shadow] duration-200 [&:not([aria-disabled=true])]:enabled:hover:bg-action-hover aria-disabled:opacity-35 aria-disabled:shadow-none data-[busy=true]:opacity-70"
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
          className="absolute bottom-0 left-0 h-0.5 bg-black/40 transition-[width] duration-150"
          style={{ width: `${uploadPercent}%` }}
        />
      )}
    </button>
  );
};

export default GenerateButton;
