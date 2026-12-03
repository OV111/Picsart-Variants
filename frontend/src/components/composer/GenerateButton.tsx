import { Coins, Sparkle, Spinner } from '@/components/icons';

interface GenerateButtonProps {
  disabled: boolean;
  loading: boolean;
  cost: number;
  /** Shown as the tooltip, e.g. "5s × 1080p (×1.5) × 4 variations = 30 credits". */
  costBreakdown: string;
  /** Why generating is blocked, if it is. */
  blockedReason?: string | null;
  onClick: () => void;
}

export function GenerateButton({
  disabled,
  loading,
  cost,
  costBreakdown,
  blockedReason,
  onClick,
}: GenerateButtonProps) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      title={blockedReason ?? costBreakdown}
      className="flex h-10 items-center gap-2 rounded-control bg-white px-4 text-sm font-semibold text-black transition-[background-color,opacity] duration-200 hover:bg-white/90 disabled:opacity-40"
    >
      {loading ? (
        <Spinner className="size-4 animate-spin" />
      ) : (
        <Sparkle className="size-4" weight="fill" />
      )}
      {loading ? 'Generating…' : 'Generate'}
      {!loading && (
        <span className="flex items-center gap-0.5 rounded-full bg-black/10 px-1.5 py-0.5 text-xs">
          <Coins className="size-3" />
          {cost}
        </span>
      )}
    </button>
  );
}
