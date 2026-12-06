import type { ReactNode } from 'react';

/** Elements opt in with `data-tour="<target>"`; the tour finds them by that attribute. */
export type TourTarget = 'mode' | 'style' | 'inputs' | 'prompt' | 'generate';

export interface TourStep {
  target: TourTarget;
  title: string;
  body: ReactNode;
}

export interface TourBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface TourLayout {
  viewport: { w: number; h: number };
  hole: TourBox | null;
  cardHeight: number;
}
