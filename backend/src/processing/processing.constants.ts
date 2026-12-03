import type { DefaultJobOptions } from 'bullmq';

export const VIDEO_PROCESSING_QUEUE = 'video-processing';
export const PROCESS_VIDEO_JOB = 'process-video';

export interface ProcessVideoJobData {
  videoId: string;
}

// BullMQ keeps its tables in their own schema so Prisma migrations never see them.
export const QUEUE_DB_SCHEMA = 'bullmq';

// Each queue and worker opens its own pool; keep them small so Neon's connection limit holds.
export const QUEUE_DB_POOL_MAX = 5;

export const VIDEO_PROCESSING_JOB_OPTIONS: DefaultJobOptions = {
  attempts: 3,
  backoff: { type: 'exponential', delay: 5_000 },
  removeOnComplete: { age: 24 * 60 * 60, count: 1_000 },
  // Failed jobs are the dead-letter record: keep them a week for inspection.
  removeOnFail: { age: 7 * 24 * 60 * 60 },
};

export const RECOVERY_INTERVAL_MS = 60_000;
// Give the upload request time to enqueue before treating an UPLOADED video as orphaned.
export const STALE_UPLOADED_AFTER_MS = 60_000;
// Only a hint for when to look: an active job is never touched, however long it runs.
export const STUCK_PROCESSING_AFTER_MS = 5 * 60_000;
export const RECOVERY_BATCH_SIZE = 100;
// A backlog of healthy queued videos fills the first pages, so the sweep must look past them
// to reach real orphans, but a single sweep still stays bounded.
export const RECOVERY_MAX_PAGES = 10;
