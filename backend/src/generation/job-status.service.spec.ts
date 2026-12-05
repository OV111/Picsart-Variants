import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { PrismaService } from '../prisma/prisma.service.js';
import { JobStatusService } from './job-status.service.js';

const NOW = new Date('2026-01-01T12:00:00Z');

describe('JobStatusService', () => {
  const tx = {
    $queryRaw: vi.fn(),
    job: { findUnique: vi.fn(), update: vi.fn() },
  };
  const prisma = {
    $transaction: vi.fn((work: (client: typeof tx) => Promise<void>) =>
      work(tx),
    ),
  };
  const service = new JobStatusService(prisma as unknown as PrismaService);

  function jobWith(
    variations: { status: string; error?: string | null }[],
    startedAt: Date | null = null,
  ) {
    tx.job.findUnique.mockResolvedValue({
      startedAt,
      variations: variations.map((v) => ({ error: null, ...v })),
    });
  }

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ now: NOW });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('locks the job row before reading its variations', async () => {
    jobWith([{ status: 'PENDING' }]);

    await service.refresh('job_1');

    expect(tx.$queryRaw.mock.invocationCallOrder[0]).toBeLessThan(
      tx.job.findUnique.mock.invocationCallOrder[0],
    );
  });

  it('leaves a job with nothing started queued, without a start time', async () => {
    jobWith([{ status: 'PENDING' }, { status: 'PENDING' }]);

    await service.refresh('job_1');

    expect(tx.job.update).toHaveBeenCalledWith({
      where: { id: 'job_1' },
      data: { status: 'QUEUED', progress: 0, error: null, completedAt: null },
    });
  });

  it('records the start time once a variation is picked up', async () => {
    jobWith([{ status: 'PROCESSING' }, { status: 'PENDING' }]);

    await service.refresh('job_1');

    expect(tx.job.update).toHaveBeenCalledWith({
      where: { id: 'job_1' },
      data: expect.objectContaining({
        status: 'PROCESSING',
        startedAt: NOW,
        completedAt: null,
      }),
    });
  });

  it('keeps the original start time on later refreshes', async () => {
    jobWith([{ status: 'PROCESSING' }], new Date('2026-01-01T11:00:00Z'));

    await service.refresh('job_1');

    expect(tx.job.update.mock.calls[0][0].data).not.toHaveProperty('startedAt');
  });

  it.each(['SUCCEEDED', 'FAILED', 'CANCELED'])(
    'stamps completion when the job ends %s',
    async (status) => {
      jobWith([{ status }], NOW);

      await service.refresh('job_1');

      expect(tx.job.update).toHaveBeenCalledWith({
        where: { id: 'job_1' },
        data: expect.objectContaining({ status, completedAt: NOW }),
      });
    },
  );

  it('does nothing when the job no longer exists', async () => {
    tx.job.findUnique.mockResolvedValue(null);

    await service.refresh('job_gone');

    expect(tx.job.update).not.toHaveBeenCalled();
  });
});
