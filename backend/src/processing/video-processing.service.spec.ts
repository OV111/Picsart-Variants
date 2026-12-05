import { VideoStatus } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';

import type { FrameExtractorService } from '../media/frames/frame-extractor.service.js';
import { UnprocessableVideoError } from '../media/normalization/normalization.js';
import type { VideoNormalizerService } from '../media/normalization/video-normalizer.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { StorageService } from '../storage/storage.service.js';
import { VideoProcessingService } from './video-processing.service.js';

function setup() {
  const prisma = {
    video: {
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      findUnique: vi.fn().mockResolvedValue({
        id: 'video_1',
        url: 'https://cdn.example/original.mov',
        originalFilename: 'clip.mov',
        trimStartSeconds: 2.5,
        trimLengthSeconds: 6,
      }),
    },
  };
  const normalizer = {
    normalize: vi.fn().mockResolvedValue({ durationSeconds: 10 }),
  };
  const frames = {
    extract: vi.fn().mockResolvedValue({
      poster: '/tmp/poster.jpg',
      samples: ['/tmp/frame-0.jpg', '/tmp/frame-1.jpg'],
    }),
  };
  const storage = {
    putImageFile: vi.fn((_file: string, key: string) =>
      Promise.resolve(`https://cdn.example/${key}.jpg`),
    ),
    downloadVideo: vi.fn().mockResolvedValue(undefined),
    putVideoFile: vi.fn().mockResolvedValue({
      publicId: 'picsart-variants/processed/video_1',
      url: 'https://cdn.example/processed/video_1.mp4',
      thumbnailUrl: null,
    }),
  };

  const service = new VideoProcessingService(
    prisma as unknown as PrismaService,
    normalizer as unknown as VideoNormalizerService,
    frames as unknown as FrameExtractorService,
    storage as unknown as StorageService,
  );

  return {
    service,
    updateMany: prisma.video.updateMany,
    normalizer,
    frames,
    storage,
  };
}

const firstAttempt = { attempt: 1, maxAttempts: 3 };
const lastAttempt = { attempt: 3, maxAttempts: 3 };

describe('VideoProcessingService', () => {
  it('claims the video, normalizes it and stores the result under a fixed key', async () => {
    const { service, updateMany, normalizer, storage } = setup();

    await service.process('video_1', firstAttempt);

    expect(updateMany).toHaveBeenNthCalledWith(1, {
      where: {
        id: 'video_1',
        status: { in: [VideoStatus.UPLOADED, VideoStatus.PROCESSING] },
      },
      data: expect.objectContaining({
        status: VideoStatus.PROCESSING,
        processingAttempts: { increment: 1 },
        processingError: null,
      }),
    });

    const [source, output] = normalizer.normalize.mock.calls[0] as string[];
    expect(storage.downloadVideo).toHaveBeenCalledWith(
      'https://cdn.example/original.mov',
      source,
    );
    expect(source).toMatch(/source\.mov$/);
    expect(normalizer.normalize).toHaveBeenCalledWith(source, output, 2.5, 6);
    expect(storage.putVideoFile).toHaveBeenCalledWith(
      output,
      'processed/video_1',
    );

    expect(updateMany).toHaveBeenLastCalledWith({
      where: { id: 'video_1', status: VideoStatus.PROCESSING },
      data: expect.objectContaining({
        status: VideoStatus.READY,
        processedUrl: 'https://cdn.example/processed/video_1.mp4',
        processedDurationSeconds: 10,
        posterUrl: 'https://cdn.example/processed/video_1/poster.jpg',
        frameUrls: [
          'https://cdn.example/processed/video_1/frame-0.jpg',
          'https://cdn.example/processed/video_1/frame-1.jpg',
        ],
      }),
    });
  });

  it('extracts frames from the processed output, not the original', async () => {
    const { service, normalizer, frames } = setup();

    await service.process('video_1', firstAttempt);

    const [, output] = normalizer.normalize.mock.calls[0] as string[];
    expect(frames.extract).toHaveBeenCalledWith(output, 10, expect.any(String));
  });

  it('does not mark READY when a frame upload fails, so the retry redoes the whole asset', async () => {
    const { service, updateMany, storage } = setup();
    storage.putImageFile.mockRejectedValueOnce(new Error('cloudinary 500'));

    await expect(service.process('video_1', firstAttempt)).rejects.toThrow(
      'cloudinary 500',
    );

    expect(updateMany).toHaveBeenCalledTimes(1);
  });

  it('does nothing when the video is missing or already finished', async () => {
    const { service, updateMany, storage } = setup();
    updateMany.mockResolvedValueOnce({ count: 0 });

    await service.process('video_1', firstAttempt);

    expect(updateMany).toHaveBeenCalledTimes(1);
    expect(storage.downloadVideo).not.toHaveBeenCalled();
  });

  it('rethrows without marking FAILED while retries remain', async () => {
    const { service, updateMany, storage } = setup();
    storage.downloadVideo.mockRejectedValue(new Error('network reset'));

    await expect(service.process('video_1', firstAttempt)).rejects.toThrow(
      'network reset',
    );

    expect(updateMany).toHaveBeenCalledTimes(1);
  });

  it('marks the video FAILED with the error on the last attempt', async () => {
    const { service, updateMany, normalizer } = setup();
    normalizer.normalize.mockRejectedValue(new Error('ffmpeg exploded'));

    await expect(service.process('video_1', lastAttempt)).rejects.toThrow(
      'ffmpeg exploded',
    );

    expect(updateMany).toHaveBeenLastCalledWith({
      where: { id: 'video_1', status: VideoStatus.PROCESSING },
      data: { status: VideoStatus.FAILED, processingError: 'ffmpeg exploded' },
    });
  });

  it('marks an unprocessable video FAILED on the first attempt, without uploading', async () => {
    const { service, updateMany, normalizer, storage } = setup();
    normalizer.normalize.mockRejectedValue(
      new UnprocessableVideoError('aspect ratio too wide'),
    );

    await expect(
      service.process('video_1', firstAttempt),
    ).rejects.toBeInstanceOf(UnprocessableVideoError);

    expect(storage.putVideoFile).not.toHaveBeenCalled();
    expect(updateMany).toHaveBeenLastCalledWith({
      where: { id: 'video_1', status: VideoStatus.PROCESSING },
      data: {
        status: VideoStatus.FAILED,
        processingError: 'aspect ratio too wide',
      },
    });
  });
});
