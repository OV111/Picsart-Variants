/**
 * Shared composer control styles — the "Inspire me" look everywhere in the island:
 * no fill or border at rest, #E0E0E0 text; on hover a white 4% tint and white text (200ms).
 */
export const ghostHover =
  'transition-colors duration-200 hover:bg-white/[0.04] hover:text-white data-[popup-open]:bg-white/[0.04] data-[popup-open]:text-white';

/** 40px picker (model, settings). */
export const pickerClass = `flex h-10 items-center gap-2 rounded-control px-2.5 text-sm font-semibold text-inspire ${ghostHover}`;

/** 48×48 input tile (Video / Image): faint outline so it still reads as a drop target. */
export const tileClass = `group/tile relative flex size-12 shrink-0 flex-col items-center justify-end overflow-hidden rounded-control border border-white/10 pb-2 text-inspire ${ghostHover}`;

/** Small dark pill badge (black 60%, 2px 8px padding). */
export const badgeClass =
  'rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-semibold tracking-[0.4px] text-white uppercase';
