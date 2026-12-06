import type { ComposerSettings, JobObjectPick, ReferenceKind, StudioMode, VariationStyle } from './generation';

export type JobStatus = 'QUEUED' | 'PROCESSING' | 'SUCCEEDED' | 'FAILED' | 'CANCELED';

export type VariationStatus = 'PENDING' | 'PROCESSING' | 'SUCCEEDED' | 'FAILED' | 'CANCELED';

export interface JobView {
  id: string;
  videoId: string;
  mode: 'MOTION_TRANSFER' | 'OBJECT_SWAP';
  model: string;
  prompt: string;
  /** Jobs created before the audio setting existed have no keepAudio. */
  settings: Omit<ComposerSettings, 'keepAudio'> & { keepAudio?: boolean };
  references: { referenceId: string; kind: ReferenceKind; url: string }[];
  /** Missing on jobs from before object picks were sent. */
  objectPicks?: JobObjectPick[];
  status: JobStatus;
  progress: number;
  error: string | null;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
  variations: {
    id: string;
    status: VariationStatus;
    url: string | null;
    thumbnailUrl: string | null;
    error: string | null;
    style: string | null;
    styleIntensity: string | null;
  }[];
}

export interface CreateJobBody {
  videoId: string;
  mode: StudioMode;
  model: string;
  prompt: string;
  settings: ComposerSettings;
  /** Max 4, no duplicate ids. Style first — the backend addresses them as @Image1… in order. */
  references: { referenceId: string; kind: ReferenceKind }[];
  variations?: VariationStyle[];
  objectPicks: JobObjectPick[];
}

export interface UploadedReference {
  id: string;
  url: string;
  width: number;
  height: number;
}

export interface UploadVideoOptions {
  trimStartSeconds?: number;
  trimLengthSeconds?: number;
}

export interface DemoScenario {
  id: string;
  feature: string | null;
  prompt: string | null;
  source: string;
  aliases: string[];
  resultCount: number;
}
