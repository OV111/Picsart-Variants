/**
 * Shared studio panel styles, built on the "Inspire me" hover tint:
 * white 4% fill at rest, #E0E0E0 text; on hover / open a white 8% fill and white text (200ms).
 */
export const ghostHover =
  'bg-white/[0.04] transition-colors duration-200 hover:bg-white/[0.08] hover:text-white data-[popup-open]:bg-white/[0.08] data-[popup-open]:text-white';

/** Island control labels (mode tabs, pickers, Inspire me): 12px / 500 / 16px line height. Not Generate. */
export const controlText = 'text-xs leading-4 font-medium tracking-normal';

/** Panel section: one rounded block per step (source, references, prompt…). */
export const cardClass = 'rounded-[16px] border border-white/[0.06] bg-white/[0.03]';

/** Big dashed drop target inside a card. */
export const dropZoneClass =
  'dash-border flex w-full flex-col items-center justify-center gap-1 rounded-[10px] border px-4 text-center transition-colors duration-200 hover:bg-white/[0.03] disabled:opacity-40 disabled:hover:bg-transparent';

/** Clickable settings row: small label on top, value below, chevron on the right. */
export const rowClass = `flex w-full items-center gap-3 px-4 py-3 text-left ${cardClass} transition-colors duration-200 hover:bg-white/[0.06] data-[popup-open]:bg-white/[0.06]`;

/** Small dark pill badge (black 60%, 2px 8px padding). */
export const badgeClass =
  'rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-semibold tracking-[0.4px] text-white uppercase';

/** Round icon bubble used on drop zones. */
export const bubbleClass =
  'grid size-11 place-items-center rounded-full border border-white/10 bg-white/[0.06] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]';

/**
 * Every dropdown in the studio panel. One step lighter than the panel (#151517), same cool hue,
 * so it reads as floating above it rather than blending in or looking like a different app.
 */
export const popupClass =
  'origin-[var(--transform-origin)] rounded-card border border-white/[0.08] bg-[#202024] shadow-[0_16px_48px_rgba(0,0,0,0.6)] outline-none transition-[transform,opacity] duration-150 data-[ending-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:scale-95 data-[starting-style]:opacity-0';
