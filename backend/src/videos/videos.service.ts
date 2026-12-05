import { InjectQueue } from '@nestjs/bullmq';
import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { Video } from '@prisma/client';
import type { Queue } from 'bullmq';

import type { Env } from '../config/env.schema.js';
import {
  UnreadableVideoError,
  type VideoMetadata,
  VideoProbeService,
} from '../media/probe/video-probe.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  PROCESS_VIDEO_JOB,
  type ProcessVideoJobData,
  VIDEO_PROCESSING_QUEUE,
} from '../processing/processing.constants.js';
import {
  STORAGE_SERVICE,
  type StorageService,
} from '../storage/storage.service.js';
import { type DurationLimits, findVideoProblem } from './video-validation.js';

@Injectable()
export class VideosService {
  private readonly logger = new Logger(VideosService.name);
  private readonly durationLimits: DurationLimits;

  constructor(
    private readonly prisma: PrismaService,
    private readonly probe: VideoProbeService,
    @Inject(STORAGE_SERVICE) private readonly storage: StorageService,
    @InjectQueue(VIDEO_PROCESSING_QUEUE)
    private readonly processingQueue: Queue<ProcessVideoJobData>,
    config: ConfigService<Env, true>,
  ) {
    this.durationLimits = {
      minSeconds: config.get('VIDEO_MIN_SECONDS', { infer: true }),
      maxSeconds: config.get('VIDEO_MAX_SECONDS', { infer: true }),
    };
  }

  async upload(
    file: Express.Multer.File | undefined,
    trimStartSeconds = 0,
    trimLengthSeconds: number | null = null,
  ): Promise<Video> {
    if (!file) {
      throw new BadRequestException(
        'A video file is required (multipart form field "file").',
      );
    }

    if (!file.buffer?.length) {
      throw new BadRequestException('The uploaded file is empty.');
    }

    // Probing before storing keeps broken or out-of-range files out of Cloudinary entirely.
    const metadata = await this.probeOrReject(
      file,
      trimStartSeconds,
      trimLengthSeconds,
    );
    const stored = await this.storage.uploadVideo(file.buffer, {
      filename: file.originalname,
      mimeType: file.mimetype,
    });

    const video = await this.prisma.video.create({
      data: {
        originalFilename: file.originalname,
        cloudinaryPublicId: stored.publicId,
        url: stored.url,
        thumbnailUrl: stored.thumbnailUrl,
        durationSeconds: metadata.durationSeconds,
        width: metadata.width,
        height: metadata.height,
        fps: metadata.fps,
        videoCodec: metadata.videoCodec,
        hasAudio: metadata.hasAudio,
        trimStartSeconds,
        trimLengthSeconds,
        sizeBytes: metadata.sizeBytes ?? file.size,
        mimeType: file.mimetype,
      },
    });

    await this.enqueueProcessing(video.id);
    return video;
  }

  findAll(): Promise<Video[]> {
    return this.prisma.video.findMany({
      where: { deletedAt: null },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string): Promise<Video> {
    const video = await this.prisma.video.findUnique({ where: { id } });

    if (!video) {
      throw new NotFoundException(`Video ${id} not found`);
    }

    return video;
  }

  /**
   * Hides videos from the library. Soft, so generations made from them keep their source
   * and the client can offer Undo. Idempotent: already-deleted or unknown ids are skipped.
   */
  async remove(ids: string[]): Promise<{ count: number }> {
    const { count } = await this.prisma.video.updateMany({
      where: { id: { in: ids }, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    return { count };
  }

  /** Undo for `remove`. Idempotent in the same way. */
  async restore(ids: string[]): Promise<{ count: number }> {
    const { count } = await this.prisma.video.updateMany({
      where: { id: { in: ids }, deletedAt: { not: null } },
      data: { deletedAt: null },
    });
    return { count };
  }

  private async probeOrReject(
    file: Express.Multer.File,
    trimStartSeconds: number,
    trimLengthSeconds: number | null,
  ): Promise<VideoMetadata> {
    let metadata: VideoMetadata;

    try {
      metadata = await this.probe.probe(file.buffer, file.originalname);
    } catch (error) {
      if (error instanceof UnreadableVideoError) {
        throw new BadRequestException(error.message);
      }
      throw error;
    }

    const problem = findVideoProblem(
      metadata,
      this.durationLimits,
      trimStartSeconds,
      trimLengthSeconds,
    );
    if (problem) {
      throw new BadRequestException(problem);
    }

    return metadata;
  }

  // The row is already saved as UPLOADED, so a failed enqueue must not fail the upload:
  // the recovery sweep re-enqueues any video left in UPLOADED.
  private async enqueueProcessing(videoId: string): Promise<void> {
    try {
      await this.processingQueue.add(
        PROCESS_VIDEO_JOB,
        { videoId },
        { jobId: videoId },
      );
    } catch (error) {
      this.logger.error(
        `Failed to enqueue processing for video ${videoId}; recovery will retry`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }
}
