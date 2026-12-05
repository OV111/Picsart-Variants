import { InjectQueue } from '@nestjs/bullmq';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { type GenerationMode, Prisma, VideoStatus } from '@prisma/client';
import type { Queue } from 'bullmq';

import type { Env } from '../config/env.schema.js';
import {
  GENERATE_VARIATION_JOB,
  GENERATION_QUEUE,
  type GenerateVariationJobData,
  generationQueueJobId,
} from '../generation/generation.constants.js';
import { JobStatusService } from '../generation/job-status.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { GENERATION_MODELS } from '../providers/generation-models.js';
import {
  type JobPage,
  type JobView,
  type JobWithVariations,
  type StoredJobReference,
  type StoredVariationReference,
  toJobView,
} from './job-view.js';
import {
  type CreateJobBody,
  type JobReferenceInput,
  type ListJobsQuery,
  OBJECT_SWAP_NO_STYLE,
  type RegenerateVariationBody,
  type VariationConfigInput,
} from './jobs.schema.js';

const WITH_VARIATIONS = {
  variations: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] },
} satisfies Prisma.JobInclude;

/** A variation can only be regenerated once it has stopped running. */
const FINISHED_STATUSES = ['SUCCEEDED', 'FAILED', 'CANCELED'] as const;

/** The variation-specific columns, as stored. */
interface VariationConfig {
  style: string | null;
  styleIntensity: string | null;
  prompt: string | null;
  reference: StoredVariationReference | null;
}

const GENERATION_MODES = {
  motion: 'MOTION_TRANSFER',
  object: 'OBJECT_SWAP',
} as const satisfies Record<CreateJobBody['mode'], GenerationMode>;

@Injectable()
export class JobsService {
  private readonly logger = new Logger(JobsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jobStatus: JobStatusService,
    @InjectQueue(GENERATION_QUEUE)
    private readonly queue: Queue<GenerateVariationJobData>,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async create(input: CreateJobBody): Promise<JobView> {
    const model = GENERATION_MODELS[input.model];
    const provider = this.config.get('GENERATION_PROVIDER', { infer: true });
    // Caught here, not at submit: a job the provider cannot run would only fail after queueing.
    if (provider !== 'mock' && model.provider !== provider) {
      throw new BadRequestException(
        `${model.label} is not available on this server.`,
      );
    }

    const maxReferences = model.maxReferenceImages;
    const inputs: (VariationConfigInput | null)[] =
      input.variations ??
      Array.from({ length: input.settings.variations }, () => null);

    for (const [index, config] of inputs.entries()) {
      const sent = countImagesSent(
        input.references,
        Boolean(config?.styleReferenceId),
      );
      if (sent > maxReferences) {
        throw new BadRequestException(
          inputs.length > 1
            ? `Variation ${index + 1} would send ${sent} reference images; this model accepts at most ${maxReferences}.`
            : `This model accepts at most ${maxReferences} reference images.`,
        );
      }
    }

    const clipSeconds = await this.requireReadyVideo(input.videoId);
    // A shorter clip than the model takes is rejected by the provider after we pay for it.
    if (clipSeconds !== null && clipSeconds < model.minSourceSeconds) {
      throw new BadRequestException(
        `${model.label} needs a clip of at least ${model.minSourceSeconds} s; this one is ${clipSeconds.toFixed(1)} s.`,
      );
    }
    const references = await this.resolveReferences(input.references);
    const styleImages = await this.resolveStyleImages(
      inputs.map((config) => config?.styleReferenceId ?? null),
    );

    const job = await this.prisma.job.create({
      data: {
        videoId: input.videoId,
        mode: GENERATION_MODES[input.mode],
        model: input.model,
        prompt: input.prompt,
        // The variation list is the source of truth for the count.
        settings: { ...input.settings, variations: inputs.length },
        references: references as unknown as Prisma.InputJsonValue,
        objectPicks: input.objectPicks,
        variations: {
          create: inputs.map((config, index) =>
            config ? toStoredConfig(config, styleImages[index]) : {},
          ),
        },
      },
      include: WITH_VARIATIONS,
    });

    await this.enqueueVariations(job);
    return toJobView(job);
  }

  async list({ limit, cursor }: ListJobsQuery): Promise<JobPage> {
    // One extra row tells us whether another page exists without a count query.
    const rows = await this.prisma.job.findMany({
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...(cursor && { cursor: { id: cursor }, skip: 1 }),
      include: WITH_VARIATIONS,
    });

    const page = rows.slice(0, limit);
    return {
      items: page.map(toJobView),
      nextCursor: rows.length > limit ? page[page.length - 1].id : null,
    };
  }

  async findOne(id: string): Promise<JobView> {
    const job = await this.prisma.job.findUnique({
      where: { id },
      include: WITH_VARIATIONS,
    });

    if (!job) {
      throw new NotFoundException(`Job ${id} not found`);
    }

    return toJobView(job);
  }

  /**
   * Stops what has not finished yet and keeps what has. The worker only ever moves
   * pending or processing variations, so a canceled one is skipped from then on, and a
   * result that lands after the cancel is not recorded. Canceling twice, or a finished
   * job, changes nothing.
   */
  async cancel(id: string): Promise<JobView> {
    const { count } = await this.prisma.variation.updateMany({
      where: { jobId: id, status: { in: ['PENDING', 'PROCESSING'] } },
      data: { status: 'CANCELED' },
    });

    if (count > 0) {
      await this.jobStatus.refresh(id);
    }

    return this.findOne(id);
  }

  /**
   * Runs one finished variation again, optionally with a new style or prompt, without
   * touching its siblings. The status check and reset are one conditional update, so a
   * double click or a second tab cannot start it twice; the bumped attempt fences off any
   * late write from the previous run.
   */
  async regenerate(
    jobId: string,
    variationId: string,
    changes: RegenerateVariationBody,
  ): Promise<JobView> {
    const current = await this.prisma.variation.findFirst({
      where: { id: variationId, jobId },
      select: {
        style: true,
        styleIntensity: true,
        prompt: true,
        reference: true,
        job: {
          select: {
            videoId: true,
            mode: true,
            model: true,
            prompt: true,
            references: true,
          },
        },
      },
    });
    if (!current) {
      throw new NotFoundException(`Variation ${variationId} not found`);
    }

    const { job } = current;
    const reference =
      changes.styleReferenceId === undefined
        ? (current.reference as unknown as StoredVariationReference | null)
        : (await this.resolveStyleImages([changes.styleReferenceId]))[0];
    const style = changes.style === undefined ? current.style : changes.style;
    const next: VariationConfig = {
      style,
      styleIntensity: style
        ? (changes.styleIntensity ?? current.styleIntensity ?? 'strong')
        : null,
      prompt:
        changes.prompt === undefined ? current.prompt : changes.prompt || null,
      reference,
    };

    if (job.mode === 'OBJECT_SWAP' && (next.style || next.reference)) {
      throw new BadRequestException(OBJECT_SWAP_NO_STYLE);
    }
    if (!job.prompt && !next.style && !next.prompt && !next.reference) {
      throw new BadRequestException('Give this variation a style or a prompt.');
    }
    const maxReferences =
      GENERATION_MODELS[job.model as keyof typeof GENERATION_MODELS]
        ?.maxReferenceImages ?? 0;
    const shared = job.references as unknown as StoredJobReference[];
    if (countImagesSent(shared, Boolean(next.reference)) > maxReferences) {
      throw new BadRequestException(
        `This model accepts at most ${maxReferences} reference images.`,
      );
    }
    await this.requireReadyVideo(job.videoId);

    const { count } = await this.prisma.variation.updateMany({
      where: { id: variationId, jobId, status: { in: [...FINISHED_STATUSES] } },
      data: {
        ...next,
        reference: next.reference
          ? (next.reference as unknown as Prisma.InputJsonValue)
          : Prisma.DbNull,
        status: 'PENDING',
        url: null,
        thumbnailUrl: null,
        providerJobId: null,
        submittedAt: null,
        error: null,
        attempt: { increment: 1 },
      },
    });
    if (count === 0) {
      throw new ConflictException('This variation is still generating.');
    }

    await this.jobStatus.refresh(jobId);
    await this.enqueueRegenerated(variationId);
    return this.findOne(jobId);
  }

  /** Returns the processed clip's length in seconds, when known. */
  private async requireReadyVideo(videoId: string): Promise<number | null> {
    const video = await this.prisma.video.findUnique({
      where: { id: videoId },
      select: {
        status: true,
        processedUrl: true,
        processedDurationSeconds: true,
        deletedAt: true,
      },
    });

    if (!video || video.deletedAt) {
      throw new NotFoundException(`Video ${videoId} not found`);
    }

    // The model only accepts the normalized copy; the original would be rejected after we pay for it.
    if (video.status !== VideoStatus.READY || !video.processedUrl) {
      throw new ConflictException(
        'The video is not ready yet. Wait for processing to finish.',
      );
    }
    return video.processedDurationSeconds;
  }

  /** Resolves ids to stored URLs so clients can never point the model at an arbitrary URL. */
  private async resolveReferences(
    inputs: JobReferenceInput[],
  ): Promise<StoredJobReference[]> {
    if (inputs.length === 0) return [];

    const ids = inputs.map((input) => input.referenceId);
    if (new Set(ids).size !== ids.length) {
      throw new BadRequestException(
        'The same reference image was added more than once.',
      );
    }

    const found = await this.prisma.referenceImage.findMany({
      where: { id: { in: ids } },
      select: { id: true, url: true },
    });
    const urlById = new Map(found.map((image) => [image.id, image.url]));

    return inputs.map((input) => {
      const url = urlById.get(input.referenceId);
      if (!url) {
        throw new BadRequestException(
          'A reference image was not found. Upload it again.',
        );
      }
      return { ...input, url };
    });
  }

  /** Resolves each variation's style image id (or null) to a stored snapshot. */
  private async resolveStyleImages(
    ids: (string | null)[],
  ): Promise<(StoredVariationReference | null)[]> {
    const wanted = [...new Set(ids.filter((id): id is string => Boolean(id)))];
    if (wanted.length === 0) return ids.map(() => null);

    const found = await this.prisma.referenceImage.findMany({
      where: { id: { in: wanted } },
      select: { id: true, url: true },
    });
    const urlById = new Map(found.map((image) => [image.id, image.url]));

    return ids.map((id) => {
      if (!id) return null;
      const url = urlById.get(id);
      if (!url) {
        throw new BadRequestException(
          'A style image was not found. Upload it again.',
        );
      }
      return { referenceId: id, url, kind: 'style' };
    });
  }

  /**
   * A failed enqueue is not fatal here: the variation is already PENDING, and the recovery
   * sweep queues stale PENDING variations within a couple of minutes.
   */
  private async enqueueRegenerated(variationId: string): Promise<void> {
    try {
      const { attempt } = await this.prisma.variation.findUniqueOrThrow({
        where: { id: variationId },
        select: { attempt: true },
      });
      await this.queue.add(
        GENERATE_VARIATION_JOB,
        { variationId },
        { jobId: generationQueueJobId(variationId, attempt) },
      );
    } catch (error) {
      this.logger.error(
        `Could not queue regenerated variation ${variationId}; recovery will pick it up`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  private async enqueueVariations(job: JobWithVariations): Promise<void> {
    try {
      // Ids dedupe: re-adding the same variation is a no-op, not a duplicate generation.
      await this.queue.addBulk(
        job.variations.map((variation) => ({
          name: GENERATE_VARIATION_JOB,
          data: { variationId: variation.id },
          opts: {
            jobId: generationQueueJobId(variation.id, variation.attempt),
          },
        })),
      );
    } catch (error) {
      this.logger.error(
        `Could not queue job ${job.id}`,
        error instanceof Error ? error.stack : String(error),
      );
      // Fail visibly now rather than leave a QUEUED job that nothing will ever pick up.
      await this.prisma.job.update({
        where: { id: job.id },
        data: {
          status: 'FAILED',
          error: 'Could not queue the generation.',
          completedAt: new Date(),
          variations: {
            updateMany: {
              where: {},
              data: {
                status: 'FAILED',
                error: 'Could not queue the generation.',
              },
            },
          },
        },
      });
      throw new ServiceUnavailableException(
        'Could not start the generation. Please try again.',
      );
    }
  }
}

/** Images one variation sends: shared ones, with its own style image replacing a shared one. */
function countImagesSent(
  shared: readonly { kind: string }[],
  hasOwnStyleImage: boolean,
): number {
  if (!hasOwnStyleImage) return shared.length;
  return shared.filter((reference) => reference.kind !== 'style').length + 1;
}

function toStoredConfig(
  config: VariationConfigInput,
  reference: StoredVariationReference | null,
): Prisma.VariationCreateWithoutJobInput {
  return {
    style: config.style,
    styleIntensity: config.style ? config.styleIntensity : null,
    prompt: config.prompt || null,
    ...(reference && {
      reference: reference as unknown as Prisma.InputJsonValue,
    }),
  };
}
