/**
 * Shared composer control styles, built on the "Inspire me" hover tint:
 * white 4% fill at rest, #E0E0E0 text; on hover / open a white 8% fill and white text (200ms).
 */
export const ghostHover =
  'bg-white/[0.04] transition-colors duration-200 hover:bg-white/[0.08] hover:text-white data-[popup-open]:bg-white/[0.08] data-[popup-open]:text-white';

/** 40px controls use 12px corners, matching the mode bar. */
export const controlRadius = 'rounded-[12px]';

/** Island control labels (mode tabs, pickers, Inspire me): 12px / 500 / 16px line height. Not Generate. */
export const controlText = 'text-xs leading-4 font-medium tracking-normal';

/** 40px picker (model, settings). */
export const pickerClass = `flex h-10 items-center gap-2 ${controlRadius} px-2.5 ${controlText} text-inspire ${ghostHover}`;

/** 48×48 input tile (Video / Image): faint outline so it still reads as a drop target. */
export const tileClass = `group/tile relative flex size-12 shrink-0 flex-col items-center justify-end overflow-hidden rounded-control border border-white/10 pb-2 text-inspire ${ghostHover}`;

/** Small dark pill badge (black 60%, 2px 8px padding). */
export const badgeClass =
  'rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-semibold tracking-[0.4px] text-white uppercase';
