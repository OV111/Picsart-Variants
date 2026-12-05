import type { JobStatus, VariationStatus } from '@prisma/client';

export interface VariationOutcome {
  status: VariationStatus;
  error: string | null;
}

export interface JobSummary {
  status: JobStatus;
  progress: number;
  error: string | null;
}

// A variation the provider has accepted is roughly halfway; the provider reports no finer progress.
const PROGRESS: Record<VariationStatus, number> = {
  PENDING: 0,
  PROCESSING: 50,
  SUCCEEDED: 100,
  FAILED: 100,
  CANCELED: 100,
};

/**
 * Derives the job's state from its variations. A job succeeds when at least one
 * variation does: partial results are still worth showing. Without any, a job the
 * user stopped is canceled rather than failed.
 */
export function summarizeJob(variations: VariationOutcome[]): JobSummary {
  // `every` is also true for an empty list, which is a job with nothing started.
  if (variations.every((v) => v.status === 'PENDING')) {
    return { status: 'QUEUED', progress: 0, error: null };
  }

  const progress = Math.round(
    variations.reduce((sum, v) => sum + PROGRESS[v.status], 0) /
      variations.length,
  );

  const unfinished = variations.some(
    (v) => v.status === 'PENDING' || v.status === 'PROCESSING',
  );
  if (unfinished) {
    return { status: 'PROCESSING', progress, error: null };
  }

  if (variations.some((v) => v.status === 'SUCCEEDED')) {
    return { status: 'SUCCEEDED', progress: 100, error: null };
  }

  if (variations.some((v) => v.status === 'CANCELED')) {
    return { status: 'CANCELED', progress: 100, error: null };
  }

  const firstError = variations.find((v) => v.error)?.error ?? null;
  return { status: 'FAILED', progress: 100, error: firstError };
}
