import type { ConfigService } from '@nestjs/config';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { PrismaService } from '../prisma/prisma.service.js';
import {
  type GenerationProvider,
  ProviderError,
} from '../providers/generation-provider.js';
import type { StorageService } from '../storage/storage.service.js';
import {
  GenerationFailedError,
  GenerationService,
} from './generation.service.js';
import type { JobStatusService } from './job-status.service.js';

const TIMEOUT_MS = 10 * 60_000;
const FIRST_ATTEMPT = { attempt: 1, maxAttempts: 5 };
const SETTINGS = {
  resolution: '1080p',
  aspect: '9:16',
  duration: '10s',
  variations: 1,
  seed: 42,
  keepAudio: true,
};

function claimed(overrides: Record<string, unknown> = {}) {
  return {
    id: 'var_1',
    jobId: 'job_1',
    providerJobId: null,
    submittedAt: null,
    attempt: 0,
    style: null,
    styleIntensity: null,
    prompt: null,
    reference: null,
    job: {
      mode: 'MOTION_TRANSFER',
      model: 'kling-o1-edit',
      prompt: 'make it snow',
      settings: SETTINGS,
      references: [
        { referenceId: 'r1', kind: 'character', url: 'https://cdn/char.png' },
        { referenceId: 'r2', kind: 'style', url: 'https://cdn/style.png' },
      ],
      video: {
        processedUrl: 'https://cdn/processed.mp4',
        originalFilename: 'dancer.mp4',
      },
    },
    ...overrides,
  };
}

describe('GenerationService', () => {
  const prisma = {
    variation: { updateMany: vi.fn(), findUnique: vi.fn() },
  };
  const provider = { submit: vi.fn(), getStatus: vi.fn() };
  const storage = { downloadVideo: vi.fn(), putVideoFile: vi.fn() };
  const jobStatus = { refresh: vi.fn() };
  let service: GenerationService;

  beforeEach(() => {
    vi.resetAllMocks();
    prisma.variation.updateMany.mockResolvedValue({ count: 1 });
    prisma.variation.findUnique.mockResolvedValue(claimed());
    provider.submit.mockResolvedValue('req-1');
    storage.putVideoFile.mockResolvedValue({
      publicId: 'p',
      url: 'https://cdn/result.mp4',
      thumbnailUrl: 'https://cdn/result.jpg',
    });
    service = new GenerationService(
      prisma as unknown as PrismaService,
      jobStatus as unknown as JobStatusService,
      provider as unknown as GenerationProvider,
      storage as unknown as StorageService,
      { get: () => TIMEOUT_MS } as unknown as ConfigService<never, true>,
    );
  });

  function updatesWith(status: string) {
    return prisma.variation.updateMany.mock.calls.filter(
      ([args]) => args.data.status === status,
    );
  }

  it('submits a new variation with the processed video and an ordered prompt, then asks to poll', async () => {
    const step = await service.process('var_1', FIRST_ATTEMPT);

    expect(step).toBe('poll-again');
    expect(provider.submit).toHaveBeenCalledWith({
      model: 'kling-o1-edit',
      mode: 'MOTION_TRANSFER',
      prompt:
        'make it snow Match the visual style of @Image1. @Image2 is a character to feature.',
      videoUrl: 'https://cdn/processed.mp4',
      referenceImageUrls: ['https://cdn/style.png', 'https://cdn/char.png'],
      keepAudio: true,
      output: {
        resolution: '1080p',
        aspect: '9:16',
        durationSeconds: 10,
        seed: 42,
      },
      sourceFilename: 'dancer.mp4',
    });
    const recordRequestId = prisma.variation.updateMany.mock.calls.find(
      ([args]) => args.data.providerJobId,
    );
    expect(recordRequestId?.[0]).toMatchObject({
      where: { id: 'var_1', providerJobId: null },
      data: { providerJobId: 'req-1' },
    });
  });

  it("passes the job's audio choice to the provider", async () => {
    prisma.variation.findUnique.mockResolvedValue(
      claimed({
        job: { ...claimed().job, settings: { ...SETTINGS, keepAudio: false } },
      }),
    );

    await service.process('var_1', FIRST_ATTEMPT);

    expect(provider.submit.mock.calls[0][0].keepAudio).toBe(false);
  });

  it('keeps the sound for jobs stored before the audio setting existed', async () => {
    prisma.variation.findUnique.mockResolvedValue(
      claimed({
        job: {
          ...claimed().job,
          settings: { ...SETTINGS, keepAudio: undefined },
        },
      }),
    );

    await service.process('var_1', FIRST_ATTEMPT);

    expect(provider.submit.mock.calls[0][0].keepAudio).toBe(true);
  });

  it('tells the model to keep the rest of the scene when the job is an object swap', async () => {
    prisma.variation.findUnique.mockResolvedValue(
      claimed({
        job: { ...claimed().job, mode: 'OBJECT_SWAP', references: [] },
      }),
    );

    await service.process('var_1', FIRST_ATTEMPT);

    expect(provider.submit.mock.calls[0][0].prompt).toMatch(
      /^make it snow Replace only what is described\./,
    );
  });

  it('never submits a variation twice: one that already has a request id is only polled', async () => {
    prisma.variation.findUnique.mockResolvedValue(
      claimed({ providerJobId: 'req-1', submittedAt: new Date() }),
    );
    provider.getStatus.mockResolvedValue({ state: 'running' });

    expect(await service.process('var_1', FIRST_ATTEMPT)).toBe('poll-again');
    expect(provider.submit).not.toHaveBeenCalled();
    expect(provider.getStatus).toHaveBeenCalledWith('kling-o1-edit', 'req-1');
  });

  it('skips a variation that already finished, without touching the provider', async () => {
    prisma.variation.updateMany.mockResolvedValue({ count: 0 });

    expect(await service.process('var_1', FIRST_ATTEMPT)).toBe('done');
    expect(provider.submit).not.toHaveBeenCalled();
    expect(provider.getStatus).not.toHaveBeenCalled();
  });

  it('copies a finished result into our storage under the variation id and marks it succeeded', async () => {
    prisma.variation.findUnique.mockResolvedValue(
      claimed({ providerJobId: 'req-1', submittedAt: new Date() }),
    );
    provider.getStatus.mockResolvedValue({
      state: 'succeeded',
      videoUrl: 'https://fal.media/out.mp4',
    });

    expect(await service.process('var_1', FIRST_ATTEMPT)).toBe('done');

    expect(storage.downloadVideo.mock.calls[0][0]).toBe(
      'https://fal.media/out.mp4',
    );
    expect(storage.putVideoFile.mock.calls[0][1]).toBe('generations/var_1');
    expect(updatesWith('SUCCEEDED')[0][0].data).toMatchObject({
      url: 'https://cdn/result.mp4',
      thumbnailUrl: 'https://cdn/result.jpg',
    });
    expect(jobStatus.refresh).toHaveBeenCalledWith('job_1');
  });

  it("sends the variation's own style and prompt along with the shared prompt", async () => {
    prisma.variation.findUnique.mockResolvedValue(
      claimed({ style: 'noir', styleIntensity: 'full', prompt: 'at night' }),
    );

    await service.process('var_1', FIRST_ATTEMPT);

    expect(provider.submit.mock.calls[0][0].prompt).toMatch(
      /^make it snow at night Transform the entire scene completely into this style: black and white film noir/,
    );
  });

  it('writes only to the attempt it claimed, so a late result cannot land on a regenerated variation', async () => {
    prisma.variation.findUnique.mockResolvedValue(
      claimed({ attempt: 2, providerJobId: 'req-1', submittedAt: new Date() }),
    );
    provider.getStatus.mockResolvedValue({
      state: 'succeeded',
      videoUrl: 'https://fal.media/out.mp4',
    });

    await service.process('var_1', FIRST_ATTEMPT);

    expect(updatesWith('SUCCEEDED')[0][0].where).toMatchObject({
      id: 'var_1',
      attempt: 2,
    });
    // A new key per attempt: the regenerated video gets a URL no browser has cached.
    expect(storage.putVideoFile.mock.calls[0][1]).toBe('generations/var_1-r2');
  });

  it('fails only the attempt it claimed', async () => {
    prisma.variation.findUnique.mockResolvedValue(
      claimed({ attempt: 1, providerJobId: 'req-1', submittedAt: new Date() }),
    );
    provider.getStatus.mockResolvedValue({ state: 'failed', error: 'nope' });

    await service.process('var_1', FIRST_ATTEMPT).catch(() => undefined);

    expect(updatesWith('FAILED')[0][0].where).toMatchObject({
      id: 'var_1',
      attempt: 1,
    });
  });

  it('fails permanently when the provider reports a failed generation', async () => {
    prisma.variation.findUnique.mockResolvedValue(
      claimed({ providerJobId: 'req-1', submittedAt: new Date() }),
    );
    provider.getStatus.mockResolvedValue({
      state: 'failed',
      error: 'Content policy violation',
    });

    await expect(service.process('var_1', FIRST_ATTEMPT)).rejects.toThrow(
      GenerationFailedError,
    );
    expect(updatesWith('FAILED')[0][0].data.error).toBe(
      'Content policy violation',
    );
  });

  it('gives up on a generation that outlives the deadline', async () => {
    prisma.variation.findUnique.mockResolvedValue(
      claimed({
        providerJobId: 'req-1',
        submittedAt: new Date(Date.now() - TIMEOUT_MS - 1_000),
      }),
    );
    provider.getStatus.mockResolvedValue({ state: 'running' });

    await expect(service.process('var_1', FIRST_ATTEMPT)).rejects.toThrow(
      /did not finish within 10 minutes/,
    );
    expect(updatesWith('FAILED')).toHaveLength(1);
  });

  it('fails a variation whose source video lost its processed copy, without calling the provider', async () => {
    prisma.variation.findUnique.mockResolvedValue(
      claimed({
        job: {
          ...claimed().job,
          video: { processedUrl: null, originalFilename: 'dancer.mp4' },
        },
      }),
    );

    await expect(service.process('var_1', FIRST_ATTEMPT)).rejects.toThrow(
      GenerationFailedError,
    );
    expect(provider.submit).not.toHaveBeenCalled();
  });

  describe('provider errors', () => {
    it('rethrows an outage for a retry and leaves the variation open', async () => {
      provider.submit.mockRejectedValue(new ProviderError('fal.ai down', true));

      await expect(service.process('var_1', FIRST_ATTEMPT)).rejects.toThrow(
        'fal.ai down',
      );
      expect(updatesWith('FAILED')).toHaveLength(0);
    });

    it('fails the variation when the last retry is used up', async () => {
      provider.submit.mockRejectedValue(new ProviderError('fal.ai down', true));

      await expect(
        service.process('var_1', { attempt: 5, maxAttempts: 5 }),
      ).rejects.toThrow('fal.ai down');
      expect(updatesWith('FAILED')).toHaveLength(1);
    });

    it('fails at once, and as a permanent error, when the provider rejects the input', async () => {
      provider.submit.mockRejectedValue(
        new ProviderError('fal.ai submit failed (422): bad video', false),
      );

      await expect(service.process('var_1', FIRST_ATTEMPT)).rejects.toThrow(
        GenerationFailedError,
      );
      expect(updatesWith('FAILED')).toHaveLength(1);
    });
  });
});
