import type { StudioMode } from './generation';

export interface FeaturedCase {
  id: string;
  title: string;
  mode: StudioMode;
  category: string;
  addedAt: string;
  model: string;
  prompt: string;
  videoUrl: string;
  posterUrl: string;
  /** The card's width / height. Mixed shapes make the masonry; the clip is cropped to fill it. */
  aspect: string;
}

export interface Template {
  id: string;
  title: string;
  description: string;
  prompt: string;
  mode: StudioMode;
  gradient: string;
}
