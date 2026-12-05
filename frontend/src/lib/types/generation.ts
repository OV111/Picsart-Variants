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
  /** Preset style id this variation ran in, e.g. "era-1920s"; null when prompt-only. */
  style: string | null;
  styleIntensity: string | null;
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
  /** How many variations one generation produces (1–4). */
  variations: number;
  /** Fixed seed for reproducible results; `null` means random. */
  seed: number | null;
  /** Keep the source clip's soundtrack in the result. */
  keepAudio: boolean;
}

/** A reference image picked locally. Uploaded to storage once the AI jobs API exists. */
export type ReferenceUploadStatus = 'uploading' | 'ready' | 'failed';

export interface ReferenceImage {
  /** Local id (tile key). */
  id: string;
  /** The picked file; null when the image came from the reference library (already uploaded). */
  file: File | null;
  /** Blob URL for a local file, or the stored URL for a library image. */
  previewUrl: string;
  /** Stored URL once uploaded — what "Save to library" keeps. */
  url: string | null;
  kind: ReferenceKind;
  status: ReferenceUploadStatus;
  /** Backend id from POST /api/references — what the job payload sends. */
  referenceId: string | null;
  error: string | null;
}

/** One variation's own direction in a job payload. */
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
  /** Job payload shape: `{ referenceId, kind }` (the server resolves the URL). */
  references: { referenceId: string | null; kind: ReferenceKind }[];
  /** One entry per variation; when set, its length is the variation count. */
  variations?: VariationStyle[];
  /** Object swap only. */
  objectPicks: JobObjectPick[];
}

/** An object pick as the job payload carries it: the reference by its backend id. */
export interface JobObjectPick {
  x: number;
  y: number;
  label: string;
  referenceId: string | null;
}

/** An object clicked on the first frame (Object swap), and which reference replaces it. */
export interface ObjectPick {
  id: string;
  /** Click position as a fraction of the frame, 0–1. */
  x: number;
  y: number;
  /** What the user calls it, e.g. "Car". Empty until typed. */
  label: string;
  /** Local id of the reference that takes its place, or null if none is chosen yet. */
  referenceId: string | null;
}
