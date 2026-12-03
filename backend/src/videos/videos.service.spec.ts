import { BadRequestException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { StorageService } from '../storage/storage.service.js';
import type { VideoProbeService } from './video-probe.service.js';
import { VideosService } from './videos.service.js';

const file = {
  originalname: 'clip.mp4',
  mimetype: 'video/mp4',
  buffer: Buffer.from('fake-video'),
  size: 10,
} as unknown as Express.Multer.File;

function setup() {
  const prisma = {
    video: {
      create: vi
        .fn()
        .mockImplementation((args: { data: Record<string, unknown> }) =>
          Promise.resolve({ id: 'video_1', ...args.data }),
        ),
      findMany: vi.fn(),
      findUnique: vi.fn(),
    },
  };

  const probe = {
    probe: vi.fn().mockResolvedValue({
      durationSeconds: 3,
      width: 640,
      height: 360,
      sizeBytes: 23030,
    }),
  };

  const storage = {
    uploadVideo: vi.fn().mockResolvedValue({
      publicId: 'picsart-variants/file_1',
      url: 'https://cdn.example/video.mp4',
      thumbnailUrl: 'https://cdn.example/video.jpg',
    }),
  };

  const service = new VideosService(
    prisma as unknown as PrismaService,
    probe as unknown as VideoProbeService,
    storage as unknown as StorageService,
  );

  return { service, prisma, probe, storage };
}

describe('VideosService', () => {
  it('probes, stores and persists an uploaded video', async () => {
    const { service, prisma, probe, storage } = setup();

    const result = await service.upload(file);

    expect(probe.probe).toHaveBeenCalledWith(file.buffer, file.originalname);
    expect(storage.uploadVideo).toHaveBeenCalledWith(file.buffer, {
      filename: file.originalname,
      mimeType: file.mimetype,
    });
    expect(prisma.video.create).toHaveBeenCalledWith({
      data: {
        originalFilename: 'clip.mp4',
        cloudinaryPublicId: 'picsart-variants/file_1',
        url: 'https://cdn.example/video.mp4',
        thumbnailUrl: 'https://cdn.example/video.jpg',
        durationSeconds: 3,
        width: 640,
        height: 360,
        sizeBytes: 23030,
        mimeType: 'video/mp4',
      },
    });
    expect(result).toMatchObject({
      id: 'video_1',
      url: 'https://cdn.example/video.mp4',
    });
  });

  it('rejects a missing file', async () => {
    const { service } = setup();

    await expect(service.upload(undefined)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('throws when a video does not exist', async () => {
    const { service, prisma } = setup();
    prisma.video.findUnique.mockResolvedValue(null);

    await expect(service.findOne('missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
