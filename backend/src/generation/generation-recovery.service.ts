import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger } from '@nestjs/common';

import type { JobState, Queue } from 'bullmq';

import { PrismaService } from '../prisma/prisma.service.js';
import {
  GENERATE_VARIATION_JOB,
  GENERATION_QUEUE,
  type GenerateVariationJobData,
  generationQueueJobId,
  RECOVERY_BATCH_SIZE,
  RECOVERY_MAX_PAGES,
  STALE_PENDING_AFTER_MS,
  STUCK_PROCESSING_AFTER_MS,
} from './generation.constants.js';
import { GenerationService } from './generation.service.js';
import { JobStatusService } from './job-status.service.js';

const IN_FLIGHT_STATES: ReadonlySet<JobState | 'unknown'> = new Set([
  'active',
  'waiting',
  'delayed',
  'prioritized',
  'waiting-children',
]);

interface Candidate {
  id: string;
  jobId: string;
  status: 'PENDING' | 'PROCESSING';
  attempt: number;
  updatedAt: Date;
}

type Outcome = 'in-flight' | 'requeued' | 'failed';

export interface RecoveryResult {
  requeued: number;
  failed: number;
  reconciled: number;
  errors: number;
}

/**
 * Variation.status is the source of truth; this repairs the cases where the queue lost track of it:
 * an enqueue that failed after the row was saved, a job that died without recording its result,
 * or a job row left stale because a worker crashed between two writes.
 * Safe to run on every instance at once: enqueues are deduped by jobId and updates are conditional.
 */
@Injectable()
export class GenerationRecoveryService {
  private readonly logger = new Logger(GenerationRecoveryService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly generation: GenerationService,
    private readonly jobStatus: JobStatusService,
    @InjectQueue(GENERATION_QUEUE)
    private readonly queue: Queue<GenerateVariationJobData>,
  ) {}

  async recover(now = new Date()): Promise<RecoveryResult> {
    const result: RecoveryResult = {
      requeued: 0,
      failed: 0,
      reconciled: 0,
      errors: 0,
    };

    let after: Candidate | undefined;

    for (let page = 0; page < RECOVERY_MAX_PAGES; page++) {
      const batch = await this.findCandidates(now, after);

      for (const variation of batch) {
        // One broken variation must not block the rest; it stays a candidate for the next sweep.
        try {
          const outcome = await this.recoverOne(variation);
          if (outcome === 'requeued') result.requeued++;
          if (outcome === 'failed') result.failed++;
        } catch (error) {
          result.errors++;
          this.logger.error(
            `Could not recover variation ${variation.id}`,
            error instanceof Error ? error.stack : String(error),
          );
        }
      }

      if (batch.length < RECOVERY_BATCH_SIZE) break;
      after = batch.at(-1);
    }

    await this.reconcileJobs(now, result);

    if (
      result.requeued ||
      result.failed ||
      result.reconciled ||
      result.errors
    ) {
      this.logger.warn(
        `Recovery sweep: ${result.requeued} requeued, ${result.failed} marked failed, ` +
          `${result.reconciled} jobs reconciled, ${result.errors} errors`,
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

    return this.prisma.variation.findMany({
      where: {
        AND: [afterPrevious],
        OR: [
          {
            status: 'PENDING',
            updatedAt: { lt: olderThan(STALE_PENDING_AFTER_MS) },
          },
          {
            status: 'PROCESSING',
            updatedAt: { lt: olderThan(STUCK_PROCESSING_AFTER_MS) },
          },
        ],
      },
      select: {
        id: true,
        jobId: true,
        status: true,
        attempt: true,
        updatedAt: true,
      },
      orderBy: [{ updatedAt: 'asc' }, { id: 'asc' }],
      take: RECOVERY_BATCH_SIZE,
    }) as Promise<Candidate[]>;
  }

  private async recoverOne(variation: Candidate): Promise<Outcome> {
    const queueJobId = generationQueueJobId(variation.id, variation.attempt);
    const job = await this.queue.getJob(queueJobId);
    const state = job ? await job.getState() : undefined;

    if (state && IN_FLIGHT_STATES.has(state)) {
      return 'in-flight';
    }

    // The job used up its retries but died before recording the result (crash, stall).
    // Requeueing it would retry forever, so the failure is final.
    if (state === 'failed') {
      await this.generation.markFailed(
        variation.id,
        variation.jobId,
        variation.attempt,
        'Generation stopped unexpectedly (worker crashed or stalled)',
      );
      return 'failed';
    }

    // A finished job keeps its id until BullMQ prunes it, and add() with that id is a no-op,
    // so the old record has to go before the variation can be queued again. A variation that
    // already has a provider request id is polled, not submitted again.
    await job?.remove();
    await this.queue.add(
      GENERATE_VARIATION_JOB,
      { variationId: variation.id },
      { jobId: queueJobId },
    );
    return 'requeued';
  }

  /** A crash between saving a variation's result and updating its job leaves the job stale. */
  private async reconcileJobs(
    now: Date,
    result: RecoveryResult,
  ): Promise<void> {
    const staleJobs = await this.prisma.job.findMany({
      where: {
        status: { in: ['QUEUED', 'PROCESSING'] },
        updatedAt: { lt: new Date(now.getTime() - STUCK_PROCESSING_AFTER_MS) },
        variations: { none: { status: { in: ['PENDING', 'PROCESSING'] } } },
      },
      select: { id: true },
      take: RECOVERY_BATCH_SIZE,
    });

    for (const { id } of staleJobs) {
      try {
        await this.jobStatus.refresh(id);
        result.reconciled++;
      } catch (error) {
        result.errors++;
        this.logger.error(
          `Could not reconcile job ${id}`,
          error instanceof Error ? error.stack : String(error),
        );
      }
    }
  }
}
