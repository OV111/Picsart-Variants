import type { Video } from './video';

export type StudioMode = 'motion' | 'object';

/** UI status: queued (waiting for a worker) → processing → succeeded | failed | canceled (stopped by the user). */
export type GenerationStatus = 'queued' | 'processing' | 'succeeded' | 'failed' | 'canceled';

export interface Variation {
  id: string;
  status: GenerationStatus;
  url: string | null;
  thumbnailUrl: string | null;
  error?: string | null;
}

/** What a reference image shows — tells the model how to use it. */
/** 'style' = the Image box (look/vibe); the rest = the Characters box. */
export type ReferenceKind = 'character' | 'product' | 'clothing' | 'style';

/** Kinds the Characters box offers. */
export type ElementKind = Exclude<ReferenceKind, 'style'>;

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
  /** Sent with the job; reused by "More like this". */
  references: { referenceId: string | null; kind: ReferenceKind }[];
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
  /** How many variations one generation produces (1–4). */
  variations: number;
  /** Fixed seed for reproducible results; `null` means random. */
  seed: number | null;
}

/** A reference image picked locally. Uploaded to storage once the AI jobs API exists. */
export type ReferenceUploadStatus = 'uploading' | 'ready' | 'failed';

export interface ReferenceImage {
  /** Local id (tile key). */
  id: string;
  file: File;
  previewUrl: string;
  kind: ReferenceKind;
  status: ReferenceUploadStatus;
  /** Backend id from POST /api/references — what the job payload sends. */
  referenceId: string | null;
  error: string | null;
}

export interface GenerationInput {
  video: Video;
  mode: StudioMode;
  prompt: string;
  model: string;
  settings: ComposerSettings;
  /** Job payload shape: `{ referenceId, kind }` (the server resolves the URL). */
  references: { referenceId: string | null; kind: ReferenceKind }[];
}
