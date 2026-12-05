import type { Job, Variation } from '@prisma/client';

import type { StyleId, StyleIntensity } from '../generation/styles.js';
import type {
  JobReferenceInput,
  JobSettings,
  ObjectPick,
} from './jobs.schema.js';

export interface StoredJobReference extends JobReferenceInput {
  url: string;
}

/** A variation's own style image, snapshotted like the job's references. */
export interface StoredVariationReference {
  referenceId: string;
  url: string;
  kind: 'style';
}

export interface VariationView {
  id: string;
  status: Variation['status'];
  url: string | null;
  thumbnailUrl: string | null;
  error: string | null;
  style: StyleId | null;
  styleIntensity: StyleIntensity | null;
  prompt: string | null;
  reference: StoredVariationReference | null;
  /** How many times it was regenerated (0 for the first run). */
  attempt: number;
}

export interface JobView {
  id: string;
  videoId: string;
  mode: Job['mode'];
  model: string;
  prompt: string;
  settings: JobSettings;
  references: StoredJobReference[];
  objectPicks: ObjectPick[];
  status: Job['status'];
  progress: number;
  error: string | null;
  createdAt: Date;
  startedAt: Date | null;
  completedAt: Date | null;
  variations: VariationView[];
}

export interface JobPage {
  items: JobView[];
  nextCursor: string | null;
}

export type JobWithVariations = Job & { variations: Variation[] };

export function toJobView(job: JobWithVariations): JobView {
  return {
    id: job.id,
    videoId: job.videoId,
    mode: job.mode,
    model: job.model,
    prompt: job.prompt,
    settings: job.settings as JobSettings,
    references: job.references as unknown as StoredJobReference[],
    objectPicks: job.objectPicks as unknown as ObjectPick[],
    status: job.status,
    progress: job.progress,
    error: job.error,
    createdAt: job.createdAt,
    startedAt: job.startedAt,
    completedAt: job.completedAt,
    variations: job.variations.map((variation) => ({
      id: variation.id,
      status: variation.status,
      url: variation.url,
      thumbnailUrl: variation.thumbnailUrl,
      error: variation.error,
      style: variation.style as StyleId | null,
      styleIntensity: variation.styleIntensity as StyleIntensity | null,
      prompt: variation.prompt,
      reference:
        variation.reference as unknown as StoredVariationReference | null,
      attempt: variation.attempt,
    })),
  };
}
