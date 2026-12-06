export const ghostHover =
  'bg-white/[0.04] transition-colors duration-200 hover:bg-white/[0.08] hover:text-white data-[popup-open]:bg-white/[0.08] data-[popup-open]:text-white';

export const controlText = 'text-xs leading-4 font-medium tracking-normal';

export const cardClass = 'rounded-[16px] border border-white/[0.06] bg-white/[0.03]';

export const dropZoneClass =
  'dash-border flex w-full flex-col items-center justify-center gap-1 rounded-[10px] border px-4 text-center transition-colors duration-200 hover:bg-white/[0.03] disabled:opacity-40 disabled:hover:bg-transparent';

export const rowClass = `flex w-full items-center gap-3 px-4 py-3 text-left ${cardClass} transition-colors duration-200 hover:bg-white/[0.06] data-[popup-open]:bg-white/[0.06]`;

export const badgeClass =
  'rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-semibold tracking-[0.4px] text-white uppercase';

export const bubbleClass =
  'grid size-11 place-items-center rounded-full border border-white/10 bg-white/[0.06] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]';

/**
 * Every dropdown in the studio panel. One step lighter than the panel (#151517), same cool hue,
 * so it reads as floating above it rather than blending in or looking like a different app.
 */
export const popupClass =
  'origin-[var(--transform-origin)] rounded-card border border-white/[0.08] bg-[#202024] shadow-[0_16px_48px_rgba(0,0,0,0.6)] outline-none transition-[transform,opacity] duration-150 data-[ending-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:scale-95 data-[starting-style]:opacity-0';
