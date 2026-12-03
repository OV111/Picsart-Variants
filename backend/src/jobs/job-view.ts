import type { Job, Variation } from '@prisma/client';
import type { JobReferenceInput, JobSettings } from './jobs.schema.js';

export interface StoredJobReference extends JobReferenceInput {
  url: string;
}

export interface VariationView {
  id: string;
  status: Variation['status'];
  url: string | null;
  thumbnailUrl: string | null;
  error: string | null;
}

export interface JobView {
  id: string;
  videoId: string;
  mode: Job['mode'];
  model: string;
  prompt: string;
  settings: JobSettings;
  references: StoredJobReference[];
  status: Job['status'];
  progress: number;
  error: string | null;
  createdAt: Date;
  startedAt: Date | null;
  completedAt: Date | null;
  variations: VariationView[];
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
    })),
  };
}
