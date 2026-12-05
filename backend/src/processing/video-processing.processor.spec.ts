import type { ConfigService } from '@nestjs/config';

import { type Job, UnrecoverableError } from 'bullmq';
import { describe, expect, it, vi } from 'vitest';

import type { Env } from '../config/env.schema.js';
import { UnprocessableVideoError } from '../media/normalization/normalization.js';
import type { ProcessVideoJobData } from './processing.constants.js';
import { VideoProcessingProcessor } from './video-processing.processor.js';
import type { VideoProcessingService } from './video-processing.service.js';

describe('VideoProcessingProcessor', () => {
  it('passes the 1-based attempt number, since BullMQ counts failures so far', async () => {
    const videoProcessing = { process: vi.fn().mockResolvedValue(undefined) };
    const processor = new VideoProcessingProcessor(
      videoProcessing as unknown as VideoProcessingService,
      {} as ConfigService<Env, true>,
    );

    await processor.process({
      data: { videoId: 'video_1' },
      attemptsMade: 2,
      opts: { attempts: 3 },
    } as Job<ProcessVideoJobData>);

    expect(videoProcessing.process).toHaveBeenCalledWith('video_1', {
      attempt: 3,
      maxAttempts: 3,
    });
  });

  it('turns an unprocessable video into UnrecoverableError so BullMQ skips retries', async () => {
    const videoProcessing = {
      process: vi
        .fn()
        .mockRejectedValue(new UnprocessableVideoError('too wide')),
    };
    const processor = new VideoProcessingProcessor(
      videoProcessing as unknown as VideoProcessingService,
      {} as ConfigService<Env, true>,
    );

    await expect(
      processor.process({
        data: { videoId: 'video_1' },
        attemptsMade: 0,
        opts: { attempts: 3 },
      } as Job<ProcessVideoJobData>),
    ).rejects.toBeInstanceOf(UnrecoverableError);
  });
});
