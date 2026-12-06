import type { Video } from './video';

export type StudioMode = 'motion' | 'object';

export type GenerationStatus = 'queued' | 'processing' | 'succeeded' | 'failed' | 'canceled';

export interface Variation {
  id: string;
  status: GenerationStatus;
  url: string | null;
  thumbnailUrl: string | null;
  error?: string | null;
  style: string | null;
  styleIntensity: string | null;
}

export type ReferenceKind = 'character' | 'product' | 'clothing' | 'style';

export type ElementKind = Exclude<ReferenceKind, 'style'>;

export interface Generation {
  id: string;
  videoId: string;
  videoName: string;
  video: Video;
  mode: StudioMode;
  prompt: string;
  model: string;
  settings: ComposerSettings;
  referenceCount: number;
  referenceKinds: ReferenceKind[];
  references: { referenceId: string | null; kind: ReferenceKind }[];
  objectPicks: JobObjectPick[];
  status: GenerationStatus;
  progress: number;
  variations: Variation[];
  error?: string | null;
  createdAt: string;
}

export interface ComposerSettings {
  resolution: string;
  aspect: string;
  duration: string;
  variations: number;
  seed: number | null;
  keepAudio: boolean;
}

export type ReferenceUploadStatus = 'uploading' | 'ready' | 'failed';

export interface ReferenceImage {
  id: string;
  file: File | null;
  previewUrl: string;
  url: string | null;
  kind: ReferenceKind;
  status: ReferenceUploadStatus;
  referenceId: string | null;
  error: string | null;
}

export interface VariationStyle {
  style: string | null;
  styleIntensity: string;
}

export interface GenerationInput {
  video: Video;
  mode: StudioMode;
  prompt: string;
  model: string;
  settings: ComposerSettings;
  references: { referenceId: string | null; kind: ReferenceKind }[];
  /** One entry per variation; when set, its length is the variation count. */
  variations?: VariationStyle[];
  objectPicks: JobObjectPick[];
}

export interface JobObjectPick {
  x: number;
  y: number;
  label: string;
  referenceId: string | null;
}

export interface ObjectPick {
  id: string;
  /** Click position as a fraction of the frame, 0–1. */
  x: number;
  y: number;
  label: string;
  referenceId: string | null;
}
