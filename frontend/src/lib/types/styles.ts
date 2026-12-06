import type { AppIcon } from '@/components/icons';

export interface StylePreset {
  id: string;
  name: string;
  tagline: string;
  /**
   * The look in words. Only the id is sent: the model's wording lives in the backend's
   * generation/styles.ts, so keep the two in step.
   */
  look: string;
  icon: AppIcon;
  swatch: string;
  /** The swatch is pale: the icon needs dark glass to stay visible. */
  light?: boolean;
  isNew?: boolean;
  /** Has /styles/<id>.jpg and /styles/<id>.mp4 in public/. */
  preview?: boolean;
  /**
   * Changes what happens in the scene (era, day/night…) rather than how it is drawn.
   * The backend sends its own full instruction, so intensity doesn't apply.
   */
  twist?: boolean;
}

export type StyleIntensity = 'touch' | 'strong' | 'full';
