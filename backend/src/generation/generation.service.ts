import path from 'node:path';

import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { GenerationMode } from '@prisma/client';

import type { Env } from '../config/env.schema.js';
import type {
  StoredJobReference,
  StoredVariationReference,
} from '../jobs/job-view.js';
import type { JobSettings, ObjectPick } from '../jobs/jobs.schema.js';
import { withTempDir } from '../media/temp-dir.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  GENERATION_PROVIDER,
  type GenerationProvider,
  ProviderError,
} from '../providers/generation-provider.js';
import {
  STORAGE_SERVICE,
  type StorageService,
} from '../storage/storage.service.js';
import { JobStatusService } from './job-status.service.js';
import { buildGenerationInput } from './prompt-builder.js';

const MAX_ERROR_LENGTH = 1_000;

/** Retrying cannot help: the provider rejected the input, the generation failed, or it timed out. */
export class GenerationFailedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GenerationFailedError';
  }
}

export interface GenerationAttempt {
  attempt: number;
  maxAttempts: number;
}

/** `poll-again`: the provider is still working, look again later. `done`: nothing left to do. */
export type GenerationStep = 'poll-again' | 'done';

interface ClaimedVariation {
  id: string;
  jobId: string;
  providerJobId: string | null;
  submittedAt: Date | null;
  attempt: number;
  style: string | null;
  styleIntensity: string | null;
  prompt: string | null;
  reference: unknown;
  job: {
    mode: GenerationMode;
    model: string;
    prompt: string;
    settings: unknown;
    references: unknown;
    objectPicks: unknown;
    video: { processedUrl: string | null; originalFilename: string };
  };
}

const ACTIVE_STATUSES = ['PENDING', 'PROCESSING'] as const;

@Injectable()
export class GenerationService {
  private readonly logger = new Logger(GenerationService.name);
  private readonly timeoutMs: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jobStatus: JobStatusService,
    @Inject(GENERATION_PROVIDER) private readonly provider: GenerationProvider,
    @Inject(STORAGE_SERVICE) private readonly storage: StorageService,
    config: ConfigService<Env, true>,
  ) {
    this.timeoutMs = config.get('GENERATION_TIMEOUT_MS', { infer: true });
  }

  /**
   * Moves one variation a single step forward: submit it, or check on it, or store its result.
   * The database decides which step it is, so a retry or duplicate delivery repeats work
   * safely and never submits the same variation to the provider twice.
   */
  async process(
    variationId: string,
    { attempt, maxAttempts }: GenerationAttempt,
  ): Promise<GenerationStep> {
    const variation = await this.claim(variationId);

    if (!variation) {
      this.logger.warn(
        `Skipping variation ${variationId}: missing or finished`,
      );
      return 'done';
    }

    try {
      const step = await this.advance(variation);
      await this.jobStatus.refresh(variation.jobId);
      return step;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const isPermanent =
        error instanceof GenerationFailedError ||
        (error instanceof ProviderError && !error.isRetryable);

      if (isPermanent || attempt >= maxAttempts) {
        this.logger.error(
          `Variation ${variationId} failed on attempt ${attempt}/${maxAttempts}: ${message}`,
          error instanceof Error ? error.stack : undefined,
        );
        await this.markFailed(
          variation.id,
          variation.jobId,
          variation.attempt,
          message,
        );
      } else {
        this.logger.warn(
          `Variation ${variationId} failed attempt ${attempt}/${maxAttempts}, will retry: ${message}`,
        );
      }

      throw isPermanent && !(error instanceof GenerationFailedError)
        ? new GenerationFailedError(message)
        : error;
    }
  }

  /** Only the given attempt is failed: a regenerated variation is never touched by its past. */
  async markFailed(
    variationId: string,
    jobId: string,
    attempt: number,
    message: string,
  ): Promise<void> {
    await this.prisma.variation.updateMany({
      where: { id: variationId, attempt, status: { in: [...ACTIVE_STATUSES] } },
      data: { status: 'FAILED', error: message.slice(0, MAX_ERROR_LENGTH) },
    });
    await this.jobStatus.refresh(jobId);
  }

  private async advance(variation: ClaimedVariation): Promise<GenerationStep> {
    if (!variation.providerJobId) {
      await this.submit(variation);
      return 'poll-again';
    }

    return this.poll(variation, variation.providerJobId);
  }

  private async submit(variation: ClaimedVariation): Promise<void> {
    const { job } = variation;
    const videoUrl = job.video.processedUrl;
    if (!videoUrl) {
      throw new GenerationFailedError(
        'The source video has no processed copy.',
      );
    }

    const input = buildGenerationInput(
      job.mode,
      job.prompt,
      job.references as unknown as StoredJobReference[],
      {
        style: variation.style,
        styleIntensity: variation.styleIntensity,
        prompt: variation.prompt,
        reference:
          variation.reference as unknown as StoredVariationReference | null,
      },
      job.objectPicks as ObjectPick[],
    );
    const settings = job.settings as JobSettings;
    const providerJobId = await this.provider.submit({
      model: job.model,
      mode: job.mode,
      prompt: input.prompt,
      videoUrl,
      referenceImageUrls: input.imageUrls,
      // Jobs stored before the setting existed have no keepAudio: they always kept the sound.
      keepAudio: (settings as Partial<JobSettings>).keepAudio ?? true,
      output: {
        resolution: settings.resolution,
        aspect: settings.aspect,
        durationSeconds: Number.parseInt(settings.duration, 10),
        seed: settings.seed,
      },
      sourceFilename: job.video.originalFilename,
    });

    // `providerJobId: null` keeps the first recorded id if two workers ever race here.
    await this.prisma.variation.updateMany({
      where: {
        id: variation.id,
        attempt: variation.attempt,
        providerJobId: null,
      },
      data: { providerJobId, submittedAt: new Date() },
    });
  }

  private async poll(
    variation: ClaimedVariation,
    providerJobId: string,
  ): Promise<GenerationStep> {
    const status = await this.provider.getStatus(
      variation.job.model,
      providerJobId,
    );

    switch (status.state) {
      case 'queued':
      case 'running':
        this.assertWithinDeadline(variation);
        return 'poll-again';
      case 'failed':
        throw new GenerationFailedError(status.error);
      case 'succeeded':
        await this.store(variation, status.videoUrl);
        return 'done';
    }
  }

  private assertWithinDeadline({ submittedAt }: ClaimedVariation): void {
    if (submittedAt && Date.now() - submittedAt.getTime() > this.timeoutMs) {
      throw new GenerationFailedError(
        `The generation did not finish within ${Math.round(this.timeoutMs / 60_000)} minutes.`,
      );
    }
  }

  /** Copies the result into our own storage: provider URLs expire. */
  private async store(
    { id: variationId, attempt }: ClaimedVariation,
    providerVideoUrl: string,
  ): Promise<void> {
    const stored = await withTempDir(
      'variants-generation-',
      async (directory) => {
        const file = path.join(directory, 'result.mp4');
        await this.storage.downloadVideo(providerVideoUrl, file);
        // Keyed by variation and attempt: a retried job overwrites its own result instead of
        // duplicating it, and a regenerated one gets a new URL no cache has seen.
        const key = attempt === 0 ? variationId : `${variationId}-r${attempt}`;
        return this.storage.putVideoFile(file, `generations/${key}`);
      },
    );

    await this.prisma.variation.updateMany({
      where: { id: variationId, attempt, status: { in: [...ACTIVE_STATUSES] } },
      data: {
        status: 'SUCCEEDED',
        url: stored.url,
        thumbnailUrl: stored.thumbnailUrl,
        error: null,
      },
    });
  }

  // Finished variations are terminal: a late duplicate message must not reopen them.
  private async claim(variationId: string): Promise<ClaimedVariation | null> {
    const { count } = await this.prisma.variation.updateMany({
      where: { id: variationId, status: { in: [...ACTIVE_STATUSES] } },
      data: { status: 'PROCESSING' },
    });

    if (count === 0) {
      return null;
    }

    const variation = await this.prisma.variation.findUnique({
      where: { id: variationId },
      select: {
        id: true,
        jobId: true,
        providerJobId: true,
        submittedAt: true,
        attempt: true,
        style: true,
        styleIntensity: true,
        prompt: true,
        reference: true,
        job: {
          select: {
            mode: true,
            model: true,
            prompt: true,
            settings: true,
            references: true,
            objectPicks: true,
            video: { select: { processedUrl: true, originalFilename: true } },
          },
        },
      },
    });

    if (variation && !variation.providerJobId) {
      await this.jobStatus.refresh(variation.jobId);
    }

    return variation;
  }
}
