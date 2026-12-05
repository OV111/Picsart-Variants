import { useState } from 'react';
import {
  MAX_TOUR_STYLES,
  STYLE_PRESETS,
  type StyleIntensity,
  type StylePreset,
  getStylePreset,
  TIME_MACHINE_IDS,
} from '@/lib/style-presets';

function shuffled<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * The preset style the user picked: one style, or a Style Tour of up to four
 * (one per variation). Generate turns it into one style per variation.
 */
export function useStyleChoice() {
  // Starts as a tour: picking one style is still just one style, and a second pick needs no mode switch.
  const [tour, setTourState] = useState(true);
  const [ids, setIds] = useState<string[]>([]);
  const [intensity, setIntensity] = useState<StyleIntensity>('strong');

  const presets = ids
    .map(getStylePreset)
    .filter((preset): preset is StylePreset => Boolean(preset));

  function toggle(id: string) {
    setIds((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id);
      if (!tour) return [id];
      return current.length < MAX_TOUR_STYLES ? [...current, id] : current;
    });
  }

  function setTour(next: boolean) {
    setTourState(next);
    // Leaving the tour keeps the first pick, so the user doesn't lose everything.
    if (!next) setIds((current) => current.slice(0, 1));
  }

  function surprise() {
    const pool = shuffled(STYLE_PRESETS.filter((preset) => !ids.includes(preset.id)));
    setIds(tour ? shuffled(STYLE_PRESETS).slice(0, MAX_TOUR_STYLES).map((p) => p.id) : [pool[0].id]);
  }

  /** Same scene in every era: a tour of the era stops. */
  function timeMachine() {
    setTourState(true);
    setIds(TIME_MACHINE_IDS);
  }

  return {
    tour,
    ids,
    presets,
    intensity,
    isFull: tour && ids.length >= MAX_TOUR_STYLES,
    toggle,
    setTour,
    setIntensity,
    surprise,
    timeMachine,
    clear: () => setIds([]),
  };
}

export type StyleChoice = ReturnType<typeof useStyleChoice>;
