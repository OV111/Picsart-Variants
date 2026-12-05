import type { ConfigService } from '@nestjs/config';

import { DelayedError, type Job, UnrecoverableError } from 'bullmq';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GenerationProcessor } from './generation.processor.js';
import {
  GenerationFailedError,
  type GenerationService,
} from './generation.service.js';

describe('GenerationProcessor', () => {
  const generation = { process: vi.fn() };
  const moveToDelayed = vi.fn();
  let processor: GenerationProcessor;

  const job = {
    data: { variationId: 'var_1' },
    attemptsMade: 1,
    opts: { attempts: 5 },
    moveToDelayed,
  } as unknown as Job<{ variationId: string }>;

  beforeEach(() => {
    vi.resetAllMocks();
    processor = new GenerationProcessor(
      generation as unknown as GenerationService,
      { get: () => 5_000 } as unknown as ConfigService<never, true>,
    );
  });

  it('passes the attempt number and limit to the service', async () => {
    generation.process.mockResolvedValue('done');

    await processor.process(job, 'token');

    expect(generation.process).toHaveBeenCalledWith('var_1', {
      attempt: 2,
      maxAttempts: 5,
    });
    expect(moveToDelayed).not.toHaveBeenCalled();
  });

  it('reschedules itself to poll again instead of holding a worker', async () => {
    generation.process.mockResolvedValue('poll-again');
    const before = Date.now();

    await expect(processor.process(job, 'token')).rejects.toBeInstanceOf(
      DelayedError,
    );

    const [runAt, token] = moveToDelayed.mock.calls[0];
    expect(token).toBe('token');
    expect(runAt - before).toBeGreaterThanOrEqual(5_000);
  });

  it('stops retrying when the failure is permanent', async () => {
    generation.process.mockRejectedValue(new GenerationFailedError('rejected'));

    await expect(processor.process(job, 'token')).rejects.toBeInstanceOf(
      UnrecoverableError,
    );
  });

  it('lets transient errors through so BullMQ retries with backoff', async () => {
    generation.process.mockRejectedValue(new Error('connection reset'));

    const error = await processor
      .process(job, 'token')
      .catch((caught: unknown) => caught);

    expect(error).not.toBeInstanceOf(UnrecoverableError);
    expect((error as Error).message).toBe('connection reset');
  });
});
