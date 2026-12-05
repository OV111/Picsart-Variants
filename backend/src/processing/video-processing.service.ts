import path from 'node:path';

import { Inject, Injectable, Logger } from '@nestjs/common';

import { VideoStatus } from '@prisma/client';

import { FrameExtractorService } from '../media/frames/frame-extractor.service.js';
import { UnprocessableVideoError } from '../media/normalization/normalization.js';
import { VideoNormalizerService } from '../media/normalization/video-normalizer.service.js';
import { withTempDir } from '../media/temp-dir.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  STORAGE_SERVICE,
  type StorageService,
} from '../storage/storage.service.js';

const MAX_ERROR_LENGTH = 1_000;

interface ProcessingAttempt {
  attempt: number;
  maxAttempts: number;
}

interface ProcessedAsset {
  processedUrl: string;
  processedDurationSeconds: number | null;
  posterUrl: string;
  frameUrls: string[];
}

interface SourceVideo {
  id: string;
  url: string;
  originalFilename: string;
  trimStartSeconds: number;
  trimLengthSeconds: number | null;
}

@Injectable()
export class VideoProcessingService {
  private readonly logger = new Logger(VideoProcessingService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly normalizer: VideoNormalizerService,
    private readonly frames: FrameExtractorService,
    @Inject(STORAGE_SERVICE) private readonly storage: StorageService,
  ) {}

  /**
   * Turns an uploaded video into a model-ready asset. Throws UnprocessableVideoError when retrying
   * cannot help (the video is already marked FAILED), any other error when a retry might.
   */
  async process(
    videoId: string,
    { attempt, maxAttempts }: ProcessingAttempt,
  ): Promise<void> {
    const video = await this.claim(videoId);

    if (!video) {
      this.logger.warn(
        `Skipping video ${videoId}: missing or already finished`,
      );
      return;
    }

    try {
      await this.markReady(videoId, await this.prepare(video));
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const isPermanent = error instanceof UnprocessableVideoError;

      if (isPermanent || attempt >= maxAttempts) {
        this.logger.error(
          `Video ${videoId} failed on attempt ${attempt}/${maxAttempts}: ${message}`,
          error instanceof Error ? error.stack : undefined,
        );
        await this.markFailed(videoId, message);
      } else {
        this.logger.warn(
          `Video ${videoId} failed attempt ${attempt}/${maxAttempts}, will retry: ${message}`,
        );
      }

      throw error;
    }
  }

  async markFailed(videoId: string, message: string): Promise<void> {
    await this.prisma.video.updateMany({
      where: { id: videoId, status: VideoStatus.PROCESSING },
      data: {
        status: VideoStatus.FAILED,
        processingError: message.slice(0, MAX_ERROR_LENGTH),
      },
    });
  }

  private prepare(video: SourceVideo): Promise<ProcessedAsset> {
    return withTempDir('variants-process-', async (directory) => {
      const extension = path.extname(video.originalFilename) || '.mp4';
      const source = path.join(directory, `source${extension}`);
      const output = path.join(directory, 'processed.mp4');

      await this.storage.downloadVideo(video.url, source);
      const normalized = await this.normalizer.normalize(
        source,
        output,
        video.trimStartSeconds,
        video.trimLengthSeconds,
      );
      // The normalizer has verified the output is at least 3 s long.
      const duration = normalized.durationSeconds ?? 0;
      const extracted = await this.frames.extract(output, duration, directory);

      // Fixed keys: a retried job overwrites its own uploads instead of adding new ones.
      const prefix = `processed/${video.id}`;
      const [stored, posterUrl, ...frameUrls] = await Promise.all([
        this.storage.putVideoFile(output, prefix),
        this.storage.putImageFile(extracted.poster, `${prefix}/poster`),
        ...extracted.samples.map((frame, index) =>
          this.storage.putImageFile(frame, `${prefix}/frame-${index}`),
        ),
      ]);

      return {
        processedUrl: stored.url,
        processedDurationSeconds: normalized.durationSeconds,
        posterUrl,
        frameUrls,
      };
    });
  }

  // Retries arrive with the video still PROCESSING, so both states are claimable.
  // READY and FAILED are terminal: a late duplicate job must not reopen them.
  private async claim(videoId: string): Promise<SourceVideo | null> {
    const { count } = await this.prisma.video.updateMany({
      where: {
        id: videoId,
        status: { in: [VideoStatus.UPLOADED, VideoStatus.PROCESSING] },
      },
      data: {
        status: VideoStatus.PROCESSING,
        processingStartedAt: new Date(),
        processingAttempts: { increment: 1 },
        processingError: null,
      },
    });

    if (count === 0) {
      return null;
    }

    return this.prisma.video.findUnique({
      where: { id: videoId },
      select: {
        id: true,
        url: true,
        originalFilename: true,
        trimStartSeconds: true,
        trimLengthSeconds: true,
      },
    });
  }

  private async markReady(
    videoId: string,
    asset: ProcessedAsset,
  ): Promise<void> {
    await this.prisma.video.updateMany({
      where: { id: videoId, status: VideoStatus.PROCESSING },
      data: { ...asset, status: VideoStatus.READY, readyAt: new Date() },
    });
  }
}
