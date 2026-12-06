import type {
  Generation,
  GenerationStatus,
  Video, JobStatus, VariationStatus, JobView, CreateJobBody } from '@/lib/types';
import { request } from './client';

export const createJob = (body: CreateJobBody): Promise<JobView> => {
  return request<JobView>('/api/jobs', { method: 'POST', body: JSON.stringify(body) });
};

export const getJob = (id: string): Promise<JobView> => {
  return request<JobView>(`/api/jobs/${encodeURIComponent(id)}`);
};

export const listJobs = (
  options: { limit?: number; cursor?: string | null } = {},
): Promise<{ items: JobView[]; nextCursor: string | null }> => {
  const params = new URLSearchParams({ limit: String(options.limit ?? 20) });
  if (options.cursor) params.set('cursor', options.cursor);
  return request(`/api/jobs?${params}`);
};

export const cancelJob = (id: string): Promise<JobView> => {
  return request(`/api/jobs/${id}/cancel`, { method: 'POST' });
};

const JOB_STATUS: Record<JobStatus, GenerationStatus> = {
  QUEUED: 'queued',
  PROCESSING: 'processing',
  SUCCEEDED: 'succeeded',
  FAILED: 'failed',
  CANCELED: 'canceled',
};

const VARIATION_STATUS: Record<VariationStatus, GenerationStatus> = {
  PENDING: 'queued',
  PROCESSING: 'processing',
  SUCCEEDED: 'succeeded',
  FAILED: 'failed',
  CANCELED: 'canceled',
};

export const isActive = (status: GenerationStatus): boolean => {
  return status === 'queued' || status === 'processing';
};

export const toGeneration = (job: JobView, video: Video): Generation => {
  const references = job.references.map(({ referenceId, kind }) => ({ referenceId, kind }));
  return {
    id: job.id,
    videoId: job.videoId,
    videoName: video.originalFilename,
    video,
    mode: job.mode === 'OBJECT_SWAP' ? 'object' : 'motion',
    prompt: job.prompt,
    model: job.model,
    settings: { ...job.settings, keepAudio: job.settings.keepAudio ?? true },
    referenceCount: references.length,
    referenceKinds: references.map((reference) => reference.kind),
    references,
    objectPicks: job.objectPicks ?? [],
    status: JOB_STATUS[job.status],
    progress: job.progress,
    error: job.error,
    variations: job.variations.map((variation) => ({
      id: variation.id,
      status: VARIATION_STATUS[variation.status],
      url: variation.url,
      thumbnailUrl: variation.thumbnailUrl,
      error: variation.error,
      style: variation.style,
      styleIntensity: variation.styleIntensity,
    })),
    createdAt: job.createdAt,
  };
};
