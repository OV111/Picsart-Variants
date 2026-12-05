import { VideoStatus } from '@prisma/client';
import type { Queue } from 'bullmq';
import { describe, expect, it, vi } from 'vitest';

import type { PrismaService } from '../prisma/prisma.service.js';
import type { VideoProcessingService } from './video-processing.service.js';
import { VideoRecoveryService } from './video-recovery.service.js';

const NOW = new Date('2026-12-03T12:00:00Z');

interface Row {
  id: string;
  status: VideoStatus;
  updatedAt: Date;
}

function setup(videos: Row[], jobStates: Record<string, string> = {}) {
  const removed: string[] = [];
  const prisma = { video: { findMany: vi.fn().mockResolvedValue(videos) } };
  const videoProcessing = { markFailed: vi.fn().mockResolvedValue(undefined) };
  const queue = {
    getJob: vi.fn((id: string) =>
      Promise.resolve(
        jobStates[id]
          ? {
              getState: () => Promise.resolve(jobStates[id]),
              remove: () => {
                removed.push(id);
                return Promise.resolve();
              },
            }
          : undefined,
      ),
    ),
    add: vi.fn().mockResolvedValue({}),
  };

  const service = new VideoRecoveryService(
    prisma as unknown as PrismaService,
    videoProcessing as unknown as VideoProcessingService,
    queue as unknown as Queue,
  );

  return { service, prisma, videoProcessing, queue, removed };
}

const OLD = new Date('2026-12-03T10:00:00Z');
const uploaded = (id: string): Row => ({
  id,
  status: VideoStatus.UPLOADED,
  updatedAt: OLD,
});
const processing = (id: string): Row => ({
  id,
  status: VideoStatus.PROCESSING,
  updatedAt: OLD,
});

describe('VideoRecoveryService', () => {
  it('only looks at UPLOADED videos older than 1 minute and PROCESSING ones older than 5', async () => {
    const { service, prisma } = setup([]);

    await service.recover(NOW);

    expect(prisma.video.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          AND: [{}],
          OR: [
            {
              status: VideoStatus.UPLOADED,
              updatedAt: { lt: new Date('2026-12-03T11:59:00Z') },
            },
            {
              status: VideoStatus.PROCESSING,
              updatedAt: { lt: new Date('2026-12-03T11:55:00Z') },
            },
          ],
        },
        orderBy: [{ updatedAt: 'asc' }, { id: 'asc' }],
        take: 100,
      }),
    );
  });

  it('pages past a full batch of healthy queued videos to reach an orphan', async () => {
    const queued = Array.from({ length: 100 }, (_, index) =>
      uploaded(`queued-${String(index).padStart(3, '0')}`),
    );
    const jobStates = Object.fromEntries(
      queued.map((video) => [video.id, 'waiting']),
    );
    const { service, prisma, queue } = setup([], jobStates);
    prisma.video.findMany
      .mockResolvedValueOnce(queued)
      .mockResolvedValueOnce([uploaded('orphan')]);

    const result = await service.recover(NOW);

    expect(prisma.video.findMany).toHaveBeenCalledTimes(2);
    expect(prisma.video.findMany.mock.calls[1][0].where.AND).toEqual([
      {
        OR: [
          { updatedAt: { gt: OLD } },
          { updatedAt: OLD, id: { gt: 'queued-099' } },
        ],
      },
    ]);
    expect(queue.add).toHaveBeenCalledWith(
      'process-video',
      { videoId: 'orphan' },
      { jobId: 'orphan' },
    );
    expect(result.requeued).toBe(1);
  });

  it('stops after the page limit so one sweep stays bounded', async () => {
    const full = Array.from({ length: 100 }, (_, index) =>
      uploaded(`v${index}`),
    );
    const jobStates = Object.fromEntries(
      full.map((video) => [video.id, 'active']),
    );
    const { service, prisma } = setup(full, jobStates);

    await service.recover(NOW);

    expect(prisma.video.findMany).toHaveBeenCalledTimes(10);
  });

  it('enqueues an UPLOADED video that never got a job', async () => {
    const { service, queue } = setup([uploaded('v1')]);

    const result = await service.recover(NOW);

    expect(queue.add).toHaveBeenCalledWith(
      'process-video',
      { videoId: 'v1' },
      { jobId: 'v1' },
    );
    expect(result).toEqual({ requeued: 1, failed: 0, errors: 0 });
  });

  it.each(['active', 'waiting', 'delayed'])(
    'leaves a video alone while its job is %s',
    async (state) => {
      const { service, queue, videoProcessing } = setup([processing('v1')], {
        v1: state,
      });

      await service.recover(NOW);

      expect(queue.add).not.toHaveBeenCalled();
      expect(videoProcessing.markFailed).not.toHaveBeenCalled();
    },
  );

  it('marks a PROCESSING video FAILED when its job exhausted retries, instead of looping', async () => {
    const { service, queue, videoProcessing } = setup([processing('v1')], {
      v1: 'failed',
    });

    const result = await service.recover(NOW);

    expect(videoProcessing.markFailed).toHaveBeenCalledWith(
      'v1',
      expect.stringContaining('stopped unexpectedly'),
    );
    expect(queue.add).not.toHaveBeenCalled();
    expect(result.failed).toBe(1);
  });

  it('removes a finished job record before requeueing, since add() would dedupe on its id', async () => {
    const { service, queue, removed } = setup([uploaded('v1')], {
      v1: 'failed',
    });

    await service.recover(NOW);

    expect(removed).toEqual(['v1']);
    expect(queue.add).toHaveBeenCalledTimes(1);
  });

  it('keeps going when one video fails to recover', async () => {
    const { service, queue } = setup([uploaded('broken'), uploaded('ok')]);
    queue.add.mockRejectedValueOnce(new Error('db hiccup'));

    const result = await service.recover(NOW);

    expect(queue.add).toHaveBeenCalledTimes(2);
    expect(result).toEqual({ requeued: 1, failed: 0, errors: 1 });
  });
});
