import { Processor, WorkerHost } from '@nestjs/bullmq';
import type { OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { DelayedError, type Job, UnrecoverableError } from 'bullmq';

import type { Env } from '../config/env.schema.js';
import {
  GENERATION_QUEUE,
  type GenerateVariationJobData,
} from './generation.constants.js';
import {
  GenerationFailedError,
  GenerationService,
  type GenerationStep,
} from './generation.service.js';

@Processor(GENERATION_QUEUE)
export class GenerationProcessor
  extends WorkerHost
  implements OnApplicationBootstrap
{
  private readonly pollIntervalMs: number;

  constructor(
    private readonly generation: GenerationService,
    private readonly config: ConfigService<Env, true>,
  ) {
    super();
    this.pollIntervalMs = config.get('GENERATION_POLL_INTERVAL_MS', {
      infer: true,
    });
  }

  // @Processor options are static, so concurrency from env is applied once the worker exists.
  onApplicationBootstrap(): void {
    this.worker.concurrency = this.config.get('GENERATION_CONCURRENCY', {
      infer: true,
    });
  }

  async process(
    job: Job<GenerateVariationJobData>,
    token?: string,
  ): Promise<void> {
    let step: GenerationStep;

    try {
      step = await this.generation.process(job.data.variationId, {
        attempt: job.attemptsMade + 1,
        maxAttempts: job.opts.attempts ?? 1,
      });
    } catch (error) {
      // Tells BullMQ to skip the remaining retries: the same input fails the same way.
      if (error instanceof GenerationFailedError) {
        throw new UnrecoverableError(error.message);
      }
      throw error;
    }

    if (step === 'poll-again') {
      // The same job runs again after the delay, so no worker slot is held while the
      // provider generates and the delay does not use up a retry attempt.
      await job.moveToDelayed(Date.now() + this.pollIntervalMs, token);
      throw new DelayedError();
    }
  }
}
