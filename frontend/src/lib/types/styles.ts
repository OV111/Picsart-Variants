import type { AppIcon } from '@/components/icons';

export type StyleMood = 'twists' | 'cozy' | 'epic' | 'funny' | 'premium' | 'retro' | 'artsy';

export interface StylePreset {
  id: string;
  name: string;
  tagline: string;
  /**
   * The look in words. Only the id is sent: the model's wording lives in the backend's
   * generation/styles.ts, so keep the two in step.
   */
  look: string;
  moods: StyleMood[];
  icon: AppIcon;
  swatch: string;
  /** The swatch is pale: the icon needs dark glass to stay visible. */
  light?: boolean;
  isNew?: boolean;
  /**
   * Changes what happens in the scene (era, day/night…) rather than how it is drawn.
   * The backend sends its own full instruction, so intensity doesn't apply.
   */
  twist?: boolean;
}

export type StyleIntensity = 'touch' | 'strong' | 'full';
