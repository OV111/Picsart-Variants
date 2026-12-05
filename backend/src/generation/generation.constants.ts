import type { DefaultJobOptions } from 'bullmq';

export const GENERATION_QUEUE = 'generation';
export const GENERATE_VARIATION_JOB = 'generate-variation';

export interface GenerateVariationJobData {
  variationId: string;
}

/**
 * Queue job id for one attempt of a variation. Ids dedupe enqueues, and a finished job keeps
 * its id until BullMQ prunes it, so each regenerate needs a fresh one. The first attempt keeps
 * the bare variation id, which is what jobs queued before regenerate existed use.
 * (BullMQ rejects ':' in custom ids.)
 */
export function generationQueueJobId(
  variationId: string,
  attempt: number,
): string {
  return attempt === 0 ? variationId : `${variationId}-r${attempt}`;
}

export const GENERATION_JOB_OPTIONS: DefaultJobOptions = {
  attempts: 5,
  backoff: { type: 'exponential', delay: 10_000 },
  removeOnComplete: { age: 24 * 60 * 60, count: 1_000 },
  // Failed jobs are the dead-letter record: keep them a week for inspection.
  removeOnFail: { age: 7 * 24 * 60 * 60 },
};

export const RECOVERY_INTERVAL_MS = 60_000;
// Give the create request time to enqueue before treating a PENDING variation as orphaned.
export const STALE_PENDING_AFTER_MS = 60_000;
// Only a hint for when to look: a variation with a live queue job is never touched, however long it runs.
export const STUCK_PROCESSING_AFTER_MS = 5 * 60_000;
export const RECOVERY_BATCH_SIZE = 100;
// In-flight variations fill the first pages, so the sweep must look past them to reach
// real orphans, but a single sweep still stays bounded.
export const RECOVERY_MAX_PAGES = 10;
