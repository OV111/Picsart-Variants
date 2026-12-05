import { Processor, WorkerHost } from '@nestjs/bullmq';
import type { OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { type Job, UnrecoverableError } from 'bullmq';

import type { Env } from '../config/env.schema.js';
import { UnprocessableVideoError } from '../media/normalization/normalization.js';
import {
  type ProcessVideoJobData,
  VIDEO_PROCESSING_QUEUE,
} from './processing.constants.js';
import { VideoProcessingService } from './video-processing.service.js';

@Processor(VIDEO_PROCESSING_QUEUE)
export class VideoProcessingProcessor
  extends WorkerHost
  implements OnApplicationBootstrap
{
  constructor(
    private readonly videoProcessing: VideoProcessingService,
    private readonly config: ConfigService<Env, true>,
  ) {
    super();
  }

  // @Processor options are static, so concurrency from env is applied once the worker exists.
  onApplicationBootstrap(): void {
    this.worker.concurrency = this.config.get('VIDEO_PROCESSING_CONCURRENCY', {
      infer: true,
    });
  }

  async process(job: Job<ProcessVideoJobData>): Promise<void> {
    try {
      await this.videoProcessing.process(job.data.videoId, {
        attempt: job.attemptsMade + 1,
        maxAttempts: job.opts.attempts ?? 1,
      });
    } catch (error) {
      // Tells BullMQ to skip the remaining retries: the same input fails the same way.
      if (error instanceof UnprocessableVideoError) {
        throw new UnrecoverableError(error.message);
      }
      throw error;
    }
  }
}
