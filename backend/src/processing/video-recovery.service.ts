import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger } from '@nestjs/common';

import { VideoStatus } from '@prisma/client';
import type { JobState, Queue } from 'bullmq';

import { PrismaService } from '../prisma/prisma.service.js';
import {
  PROCESS_VIDEO_JOB,
  type ProcessVideoJobData,
  RECOVERY_BATCH_SIZE,
  RECOVERY_MAX_PAGES,
  STALE_UPLOADED_AFTER_MS,
  STUCK_PROCESSING_AFTER_MS,
  VIDEO_PROCESSING_QUEUE,
} from './processing.constants.js';
import { VideoProcessingService } from './video-processing.service.js';

const IN_FLIGHT_STATES: ReadonlySet<JobState | 'unknown'> = new Set([
  'active',
  'waiting',
  'delayed',
  'prioritized',
  'waiting-children',
]);

interface Candidate {
  id: string;
  status: VideoStatus;
  updatedAt: Date;
}

type Outcome = 'in-flight' | 'requeued' | 'failed';

export interface RecoveryResult {
  requeued: number;
  failed: number;
  errors: number;
}

/**
 * Video.status is the source of truth; this repairs the cases where the queue lost track of it:
 * an enqueue that failed after the row was saved, or a job that died without recording its result.
 * Safe to run on every instance at once: enqueues are deduped by jobId and updates are conditional.
 */
@Injectable()
export class VideoRecoveryService {
  private readonly logger = new Logger(VideoRecoveryService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly videoProcessing: VideoProcessingService,
    @InjectQueue(VIDEO_PROCESSING_QUEUE)
    private readonly queue: Queue<ProcessVideoJobData>,
  ) {}

  async recover(now = new Date()): Promise<RecoveryResult> {
    const result: RecoveryResult = { requeued: 0, failed: 0, errors: 0 };

    let after: Candidate | undefined;

    for (let page = 0; page < RECOVERY_MAX_PAGES; page++) {
      const batch = await this.findCandidates(now, after);

      for (const video of batch) {
        // One broken video must not block the rest; it stays a candidate for the next sweep.
        try {
          const outcome = await this.recoverOne(video);
          if (outcome === 'requeued') result.requeued++;
          if (outcome === 'failed') result.failed++;
        } catch (error) {
          result.errors++;
          this.logger.error(
            `Could not recover video ${video.id}`,
            error instanceof Error ? error.stack : String(error),
          );
        }
      }

      if (batch.length < RECOVERY_BATCH_SIZE) break;
      after = batch.at(-1);
    }

    if (result.requeued || result.failed || result.errors) {
      this.logger.warn(
        `Recovery sweep: ${result.requeued} requeued, ${result.failed} marked failed, ${result.errors} errors`,
      );
    }

    return result;
  }

  // Keyset paging on (updatedAt, id) captured before the page was processed: rows that change
  // while we work (marked FAILED, re-claimed) cannot shift the next page.
  private findCandidates(now: Date, after?: Candidate): Promise<Candidate[]> {
    const olderThan = (ms: number) => new Date(now.getTime() - ms);
    const afterPrevious = after
      ? {
          OR: [
            { updatedAt: { gt: after.updatedAt } },
            { updatedAt: after.updatedAt, id: { gt: after.id } },
          ],
        }
      : {};

    return this.prisma.video.findMany({
      where: {
        AND: [afterPrevious],
        OR: [
          {
            status: VideoStatus.UPLOADED,
            updatedAt: { lt: olderThan(STALE_UPLOADED_AFTER_MS) },
          },
          {
            status: VideoStatus.PROCESSING,
            updatedAt: { lt: olderThan(STUCK_PROCESSING_AFTER_MS) },
          },
        ],
      },
      select: { id: true, status: true, updatedAt: true },
      orderBy: [{ updatedAt: 'asc' }, { id: 'asc' }],
      take: RECOVERY_BATCH_SIZE,
    });
  }

  private async recoverOne(video: Candidate): Promise<Outcome> {
    const job = await this.queue.getJob(video.id);
    const state = job ? await job.getState() : undefined;

    if (state && IN_FLIGHT_STATES.has(state)) {
      return 'in-flight';
    }

    // The job used up its retries but died before recording the result (crash, stall).
    // Requeueing it would retry forever, so the failure is final.
    if (state === 'failed' && video.status === VideoStatus.PROCESSING) {
      await this.videoProcessing.markFailed(
        video.id,
        'Processing stopped unexpectedly (worker crashed or stalled)',
      );
      return 'failed';
    }

    // A finished job keeps its id until BullMQ prunes it, and add() with that id is a no-op,
    // so the old record has to go before the video can be queued again.
    await job?.remove();
    await this.queue.add(
      PROCESS_VIDEO_JOB,
      { videoId: video.id },
      { jobId: video.id },
    );
    return 'requeued';
  }
}
