import type {
  ComposerSettings,
  Generation,
  GenerationStatus,
  JobObjectPick,
  ReferenceKind,
  StudioMode,
  VariationStyle,
  Video,
} from '@/lib/types';
import { request } from './client';

/* ── Wire types (POST/GET /api/jobs) ─────────────────────────────────── */

type JobStatus = 'QUEUED' | 'PROCESSING' | 'SUCCEEDED' | 'FAILED' | 'CANCELED';
type VariationStatus = 'PENDING' | 'PROCESSING' | 'SUCCEEDED' | 'FAILED' | 'CANCELED';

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
  /** Per-variation styles; omitted for a plain prompt run of `settings.variations`. */
  variations?: VariationStyle[];
  /** Object swap: what was clicked on frame one; each referenceId must be in `references`. */
  objectPicks: JobObjectPick[];
}

/** 202: the job is queued. 400/404/409/503 carry a user-facing message. */
export function createJob(body: CreateJobBody): Promise<JobView> {
  return request<JobView>('/api/jobs', { method: 'POST', body: JSON.stringify(body) });
}

export function getJob(id: string): Promise<JobView> {
  return request<JobView>(`/api/jobs/${encodeURIComponent(id)}`);
}

export function listJobs(
  options: { limit?: number; cursor?: string | null } = {},
): Promise<{ items: JobView[]; nextCursor: string | null }> {
  const params = new URLSearchParams({ limit: String(options.limit ?? 20) });
  if (options.cursor) params.set('cursor', options.cursor);
  return request(`/api/jobs?${params}`);
}

/** Stops a running job (POST /api/jobs/:id/cancel); variations that already finished are kept. */
export function cancelJob(id: string): Promise<JobView> {
  return request(`/api/jobs/${id}/cancel`, { method: 'POST' });
}

/* ── Mapping to the UI model ─────────────────────────────────────────── */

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

export function isActive(status: GenerationStatus): boolean {
  return status === 'queued' || status === 'processing';
}

/** JobView + its source Video (the "before" side) → Generation. */
export function toGeneration(job: JobView, video: Video): Generation {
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
}
