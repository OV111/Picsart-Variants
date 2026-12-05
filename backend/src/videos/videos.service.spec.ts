import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';

import type { Queue } from 'bullmq';
import { describe, expect, it, vi } from 'vitest';

import type { Env } from '../config/env.schema.js';
import {
  UnreadableVideoError,
  type VideoProbeService,
} from '../media/probe/video-probe.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { StorageService } from '../storage/storage.service.js';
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
      updateMany: vi.fn().mockResolvedValue({ count: 2 }),
    },
  };

  const probe = {
    probe: vi.fn().mockResolvedValue({
      hasVideoStream: true,
      durationSeconds: 5,
      width: 640,
      height: 360,
      fps: 30,
      videoCodec: 'h264',
      hasAudio: true,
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

  const queue = { add: vi.fn().mockResolvedValue({ id: 'video_1' }) };
  const limits: Record<string, number> = {
    VIDEO_MIN_SECONDS: 4,
    VIDEO_MAX_SECONDS: 30,
  };
  const config = { get: (key: string) => limits[key] };

  const service = new VideosService(
    prisma as unknown as PrismaService,
    probe as unknown as VideoProbeService,
    storage as unknown as StorageService,
    queue as unknown as Queue,
    config as unknown as ConfigService<Env, true>,
  );

  return { service, prisma, probe, storage, queue };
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
        durationSeconds: 5,
        width: 640,
        height: 360,
        fps: 30,
        videoCodec: 'h264',
        hasAudio: true,
        trimStartSeconds: 0,
        trimLengthSeconds: null,
        sizeBytes: 23030,
        mimeType: 'video/mp4',
      },
    });
    expect(result).toMatchObject({
      id: 'video_1',
      url: 'https://cdn.example/video.mp4',
    });
  });

  it('enqueues processing keyed by the video id only after the row is saved', async () => {
    const { service, prisma, queue } = setup();

    await service.upload(file);

    expect(queue.add).toHaveBeenCalledWith(
      'process-video',
      { videoId: 'video_1' },
      { jobId: 'video_1' },
    );
    expect(prisma.video.create.mock.invocationCallOrder[0]).toBeLessThan(
      queue.add.mock.invocationCallOrder[0],
    );
  });

  it('still returns the saved video when enqueueing fails', async () => {
    const { service, queue } = setup();
    queue.add.mockRejectedValue(new Error('queue unavailable'));

    await expect(service.upload(file)).resolves.toMatchObject({
      id: 'video_1',
    });
  });

  it('does not enqueue when storing the file fails', async () => {
    const { service, storage, queue } = setup();
    storage.uploadVideo.mockRejectedValue(new Error('cloudinary down'));

    await expect(service.upload(file)).rejects.toThrow('cloudinary down');
    expect(queue.add).not.toHaveBeenCalled();
  });

  it('rejects an unreadable file with 400 before storing anything', async () => {
    const { service, probe, storage } = setup();
    probe.probe.mockRejectedValue(
      new UnreadableVideoError(new Error('exit 1')),
    );

    await expect(service.upload(file)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(storage.uploadVideo).not.toHaveBeenCalled();
  });

  it('rejects a video outside the duration limits before storing it', async () => {
    const { service, probe, storage } = setup();
    probe.probe.mockResolvedValue({
      ...(await probe.probe()),
      durationSeconds: 45,
    });

    await expect(service.upload(file)).rejects.toThrow(
      'must be between 4 and 30 s',
    );
    expect(storage.uploadVideo).not.toHaveBeenCalled();
  });

  it('stores the chosen trim start and length with the video', async () => {
    const { service, prisma } = setup();

    await service.upload(file, 1.5, 4);

    expect(prisma.video.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        trimStartSeconds: 1.5,
        trimLengthSeconds: 4,
      }),
    });
  });

  it('rejects a picked part shorter than 3 s before storing anything', async () => {
    const { service, storage } = setup();

    await expect(service.upload(file, 0, 2)).rejects.toThrow(
      'it must be between 3 and 10 s',
    );
    expect(storage.uploadVideo).not.toHaveBeenCalled();
  });

  it('rejects a trim start that leaves too little video, before storing it', async () => {
    const { service, storage } = setup();

    await expect(service.upload(file, 4)).rejects.toThrow(/leaves 1.0 s/);
    expect(storage.uploadVideo).not.toHaveBeenCalled();
  });

  it('rejects a video that is too wide for the model, before storing it', async () => {
    const { service, probe, storage } = setup();
    probe.probe.mockResolvedValue({
      ...(await probe.probe()),
      width: 1600,
      height: 400,
    });

    await expect(service.upload(file)).rejects.toThrow(/too wide/);
    expect(storage.uploadVideo).not.toHaveBeenCalled();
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

  it('lists only videos that are not deleted, newest first', async () => {
    const { service, prisma } = setup();
    prisma.video.findMany.mockResolvedValue([]);

    await service.findAll();

    expect(prisma.video.findMany).toHaveBeenCalledWith({
      where: { deletedAt: null },
      orderBy: { createdAt: 'desc' },
    });
  });

  it('soft-deletes only videos that are not deleted yet, so a retry is harmless', async () => {
    const { service, prisma } = setup();

    await expect(service.remove(['v1', 'v2'])).resolves.toEqual({ count: 2 });

    expect(prisma.video.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ['v1', 'v2'] }, deletedAt: null },
      data: { deletedAt: expect.any(Date) },
    });
  });

  it('restores only deleted videos', async () => {
    const { service, prisma } = setup();

    await service.restore(['v1']);

    expect(prisma.video.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ['v1'] }, deletedAt: { not: null } },
      data: { deletedAt: null },
    });
  });
});
