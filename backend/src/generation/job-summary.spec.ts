import type { VariationStatus } from '@prisma/client';
import { describe, expect, it } from 'vitest';

import { summarizeJob } from './job-summary.js';

const of = (...statuses: VariationStatus[]) =>
  statuses.map((status) => ({
    status,
    error: status === 'FAILED' ? 'it broke' : null,
  }));

describe('summarizeJob', () => {
  it('stays queued while nothing has started', () => {
    expect(summarizeJob(of('PENDING', 'PENDING'))).toEqual({
      status: 'QUEUED',
      progress: 0,
      error: null,
    });
  });

  it('is processing, with averaged progress, while any variation is unfinished', () => {
    expect(
      summarizeJob(of('SUCCEEDED', 'PROCESSING', 'PENDING', 'FAILED')),
    ).toEqual({
      status: 'PROCESSING',
      progress: 63,
      error: null,
    });
  });

  it('counts a failed variation as finished, not as lost progress', () => {
    expect(summarizeJob(of('FAILED', 'PROCESSING')).progress).toBe(75);
  });

  it('succeeds with partial results when at least one variation succeeded', () => {
    expect(summarizeJob(of('SUCCEEDED', 'FAILED', 'FAILED'))).toEqual({
      status: 'SUCCEEDED',
      progress: 100,
      error: null,
    });
  });

  it('fails, with the first error, only when every variation failed', () => {
    expect(summarizeJob(of('FAILED', 'FAILED'))).toEqual({
      status: 'FAILED',
      progress: 100,
      error: 'it broke',
    });
  });

  it('is canceled, not failed, when the user stopped it before anything succeeded', () => {
    expect(summarizeJob(of('CANCELED', 'FAILED', 'CANCELED'))).toEqual({
      status: 'CANCELED',
      progress: 100,
      error: null,
    });
  });

  it('keeps the results that finished before the user stopped the job', () => {
    expect(summarizeJob(of('SUCCEEDED', 'CANCELED')).status).toBe('SUCCEEDED');
  });

  it('treats a job with no variations as not started', () => {
    expect(summarizeJob([]).status).toBe('QUEUED');
  });
});
