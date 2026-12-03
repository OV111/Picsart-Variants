import type { Video } from './video';

export type StudioMode = 'motion' | 'object';

export type GenerationStatus = 'processing' | 'succeeded' | 'failed';

export interface Variation {
  id: string;
  status: GenerationStatus;
  url: string | null;
  thumbnailUrl: string | null;
}

/** What a reference image shows — tells the model how to use it. */
export type ReferenceKind = 'character' | 'product' | 'clothing';

export interface Generation {
  id: string;
  videoId: string;
  videoName: string;
  /** Source clip — the "before" side of the compare view. */
  video: Video;
  mode: StudioMode;
  prompt: string;
  model: string;
  settings: ComposerSettings;
  referenceCount: number;
  referenceKinds: ReferenceKind[];
  status: GenerationStatus;
  progress: number;
  variations: Variation[];
  createdAt: string;
}

export interface ComposerSettings {
  resolution: string;
  aspect: string;
  duration: string;
  /** How many variations one generation produces (1–4). */
  variations: number;
  /** Fixed seed for reproducible results; `null` means random. */
  seed: number | null;
}

/** A reference image picked locally. Uploaded to storage once the AI jobs API exists. */
export interface ReferenceImage {
  id: string;
  file: File;
  previewUrl: string;
  kind: ReferenceKind;
}

export interface GenerationInput {
  video: Video;
  mode: StudioMode;
  prompt: string;
  model: string;
  settings: ComposerSettings;
  /** Only the kinds travel with a generation; files are uploaded per job (Stage 4). */
  references: Pick<ReferenceImage, 'kind'>[];
}
