import { InjectQueue } from '@nestjs/bullmq';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { type GenerationMode, type Prisma, VideoStatus } from '@prisma/client';
import type { Queue } from 'bullmq';
import {
  GENERATE_VARIATION_JOB,
  GENERATION_QUEUE,
  type GenerateVariationJobData,
} from '../generation/generation.constants.js';
import { JobStatusService } from '../generation/job-status.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { GENERATION_MODELS } from '../providers/generation-models.js';
import {
  type JobView,
  type JobWithVariations,
  type StoredJobReference,
  toJobView,
} from './job-view.js';
import type {
  CreateJobBody,
  JobReferenceInput,
  ListJobsQuery,
} from './jobs.schema.js';

const WITH_VARIATIONS = {
  variations: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] },
} satisfies Prisma.JobInclude;

const MODES = {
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
  ) {}

  async create(input: CreateJobBody): Promise<JobView> {
    const maxReferences = GENERATION_MODELS[input.model].maxReferenceImages;
    if (input.references.length > maxReferences) {
      throw new BadRequestException(
        `This model accepts at most ${maxReferences} reference images.`,
      );
    }

    await this.requireReadyVideo(input.videoId);
    const references = await this.resolveReferences(input.references);

    const job = await this.prisma.job.create({
      data: {
        videoId: input.videoId,
        mode: MODES[input.mode],
        model: input.model,
        prompt: input.prompt,
        settings: input.settings,
        references: references as unknown as Prisma.InputJsonValue,
        variations: {
          create: Array.from({ length: input.settings.variations }, () => ({})),
        },
      },
      include: WITH_VARIATIONS,
    });

    await this.enqueueVariations(job);
    return toJobView(job);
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

  async list({ limit, cursor }: ListJobsQuery) {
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

  private async requireReadyVideo(videoId: string): Promise<void> {
    const video = await this.prisma.video.findUnique({
      where: { id: videoId },
      select: { status: true, processedUrl: true, deletedAt: true },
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

  private async enqueueVariations(job: JobWithVariations): Promise<void> {
    try {
      // jobId = variation id: re-adding the same variation is a no-op, not a duplicate generation.
      await this.queue.addBulk(
        job.variations.map((variation) => ({
          name: GENERATE_VARIATION_JOB,
          data: { variationId: variation.id },
          opts: { jobId: variation.id },
        })),
      );
    } catch (error) {
      this.logger.error(`Could not queue job ${job.id}`, error);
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
