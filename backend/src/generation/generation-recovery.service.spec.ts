import type { Queue } from 'bullmq';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { PrismaService } from '../prisma/prisma.service.js';
import { GenerationRecoveryService } from './generation-recovery.service.js';
import type { GenerationService } from './generation.service.js';
import type { JobStatusService } from './job-status.service.js';

const NOW = new Date('2026-12-04T12:00:00Z');

const candidate = (
  id: string,
  status: 'PENDING' | 'PROCESSING' = 'PENDING',
) => ({
  id,
  jobId: `job_of_${id}`,
  status,
  attempt: 0,
  updatedAt: new Date('2026-12-04T11:00:00Z'),
});

function queueJob(state: string) {
  return { getState: vi.fn().mockResolvedValue(state), remove: vi.fn() };
}

describe('GenerationRecoveryService', () => {
  const prisma = {
    variation: { findMany: vi.fn() },
    job: { findMany: vi.fn() },
  };
  const generation = { markFailed: vi.fn() };
  const jobStatus = { refresh: vi.fn() };
  const queue = { getJob: vi.fn(), add: vi.fn() };
  let service: GenerationRecoveryService;

  beforeEach(() => {
    vi.resetAllMocks();
    prisma.variation.findMany.mockResolvedValue([]);
    prisma.job.findMany.mockResolvedValue([]);
    service = new GenerationRecoveryService(
      prisma as unknown as PrismaService,
      generation as unknown as GenerationService,
      jobStatus as unknown as JobStatusService,
      queue as unknown as Queue,
    );
  });

  it.each(['active', 'waiting', 'delayed'])(
    'leaves a variation alone while its queue job is %s',
    async (state) => {
      prisma.variation.findMany.mockResolvedValue([
        candidate('v1', 'PROCESSING'),
      ]);
      queue.getJob.mockResolvedValue(queueJob(state));

      const result = await service.recover(NOW);

      expect(result).toMatchObject({ requeued: 0, failed: 0 });
      expect(queue.add).not.toHaveBeenCalled();
      expect(generation.markFailed).not.toHaveBeenCalled();
    },
  );

  it('requeues an orphan whose job was never created, under its own id', async () => {
    prisma.variation.findMany.mockResolvedValue([candidate('v1')]);
    queue.getJob.mockResolvedValue(undefined);

    const result = await service.recover(NOW);

    expect(result.requeued).toBe(1);
    expect(queue.add).toHaveBeenCalledWith(
      'generate-variation',
      { variationId: 'v1' },
      { jobId: 'v1' },
    );
  });

  it('removes a finished queue record before requeueing, because adding the same id would be a no-op', async () => {
    const finished = queueJob('completed');
    prisma.variation.findMany.mockResolvedValue([
      candidate('v1', 'PROCESSING'),
    ]);
    queue.getJob.mockResolvedValue(finished);

    await service.recover(NOW);

    expect(finished.remove.mock.invocationCallOrder[0]).toBeLessThan(
      queue.add.mock.invocationCallOrder[0],
    );
  });

  it('fails a variation whose job exhausted its retries without recording a result, instead of retrying forever', async () => {
    prisma.variation.findMany.mockResolvedValue([
      candidate('v1', 'PROCESSING'),
    ]);
    queue.getJob.mockResolvedValue(queueJob('failed'));

    const result = await service.recover(NOW);

    expect(result.failed).toBe(1);
    expect(generation.markFailed).toHaveBeenCalledWith(
      'v1',
      'job_of_v1',
      0,
      expect.stringContaining('stopped unexpectedly'),
    );
    expect(queue.add).not.toHaveBeenCalled();
  });

  it('keeps going when one variation cannot be recovered', async () => {
    prisma.variation.findMany.mockResolvedValue([
      candidate('v1'),
      candidate('v2'),
    ]);
    queue.getJob.mockRejectedValueOnce(new Error('queue unavailable'));
    queue.getJob.mockResolvedValueOnce(undefined);

    const result = await service.recover(NOW);

    expect(result).toMatchObject({ errors: 1, requeued: 1 });
    expect(queue.add.mock.calls[0][1]).toEqual({ variationId: 'v2' });
  });

  it('pages past a full batch of healthy variations to reach later orphans', async () => {
    const healthy = Array.from({ length: 100 }, (_, i) =>
      candidate(`healthy_${i}`, 'PROCESSING'),
    );
    prisma.variation.findMany
      .mockResolvedValueOnce(healthy)
      .mockResolvedValueOnce([candidate('orphan')]);
    queue.getJob.mockImplementation((id: string) =>
      Promise.resolve(id === 'orphan' ? undefined : queueJob('delayed')),
    );

    const result = await service.recover(NOW);

    expect(prisma.variation.findMany).toHaveBeenCalledTimes(2);
    expect(result.requeued).toBe(1);
  });

  it('refreshes jobs left stale by a crash between two writes', async () => {
    prisma.job.findMany.mockResolvedValue([{ id: 'job_a' }, { id: 'job_b' }]);

    const result = await service.recover(NOW);

    expect(result.reconciled).toBe(2);
    expect(jobStatus.refresh.mock.calls.map(([id]) => id)).toEqual([
      'job_a',
      'job_b',
    ]);
    // Only jobs with no unfinished variation are candidates: those are provably stale.
    expect(prisma.job.findMany.mock.calls[0][0].where.variations).toEqual({
      none: { status: { in: ['PENDING', 'PROCESSING'] } },
    });
  });

  it('looks up and requeues a regenerated variation under its attempt id', async () => {
    prisma.variation.findMany.mockResolvedValue([
      { ...candidate('v1'), attempt: 3 },
    ]);
    queue.getJob.mockResolvedValue(undefined);

    await service.recover(NOW);

    expect(queue.getJob).toHaveBeenCalledWith('v1-r3');
    expect(queue.add).toHaveBeenCalledWith(
      'generate-variation',
      { variationId: 'v1' },
      { jobId: 'v1-r3' },
    );
  });
});
