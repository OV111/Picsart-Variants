import type { Video } from './video';

export type BoardTab = 'explore' | 'mine';

export type FeaturedSort = 'trending' | 'latest';

export type LibraryLoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; videos: Video[] };
