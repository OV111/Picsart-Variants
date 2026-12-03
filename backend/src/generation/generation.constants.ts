import type { DefaultJobOptions } from 'bullmq';

export const GENERATION_QUEUE = 'generation';
export const GENERATE_VARIATION_JOB = 'generate-variation';

export interface GenerateVariationJobData {
  variationId: string;
}

export const GENERATION_JOB_OPTIONS: DefaultJobOptions = {
  attempts: 5,
  backoff: { type: 'exponential', delay: 10_000 },
  removeOnComplete: { age: 24 * 60 * 60, count: 1_000 },
  // Failed jobs are the dead-letter record: keep them a week for inspection.
  removeOnFail: { age: 7 * 24 * 60 * 60 },
};
