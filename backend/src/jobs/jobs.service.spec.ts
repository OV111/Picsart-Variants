import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { Queue } from 'bullmq';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { JobStatusService } from '../generation/job-status.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { createJobSchema, listJobsSchema } from './jobs.schema.js';
import type { CreateJobBody } from './jobs.schema.js';
import { JobsService } from './jobs.service.js';

const VIDEO_ID = 'cmx7w92b80000wzssuxba7ct1';
const REF_A = 'cmx7w92b80000wzssuxba7cta';
const REF_B = 'cmx7w92b80000wzssuxba7ctb';

const baseBody: CreateJobBody = {
  videoId: VIDEO_ID,
  mode: 'motion',
  model: 'kling-o1-edit',
  prompt: 'make it snow',
  settings: {
    resolution: '720p',
    aspect: '16:9',
    duration: '5s',
    variations: 3,
    seed: null,
  },
  references: [],
};

function stored(overrides: Record<string, unknown> = {}) {
  const now = new Date('2026-12-03T12:00:00Z');
  return {
    id: 'job_1',
    videoId: VIDEO_ID,
    status: 'QUEUED',
    mode: 'MOTION_TRANSFER',
    model: 'kling-o1-edit',
    settings: baseBody.settings,
    progress: 0,
    transformationType: null,
    prompt: 'make it snow',
    references: [],
    error: null,
    createdAt: now,
    updatedAt: now,
    startedAt: null,
    completedAt: null,
    variations: [
      {
        id: 'var_1',
        status: 'PENDING',
        url: null,
        thumbnailUrl: null,
        error: null,
      },
      {
        id: 'var_2',
        status: 'PENDING',
        url: null,
        thumbnailUrl: null,
        error: null,
      },
      {
        id: 'var_3',
        status: 'PENDING',
        url: null,
        thumbnailUrl: null,
        error: null,
      },
    ],
    ...overrides,
  };
}

describe('JobsService', () => {
  const prisma = {
    video: { findUnique: vi.fn() },
    referenceImage: { findMany: vi.fn() },
    variation: { updateMany: vi.fn() },
    job: {
      create: vi.fn(),
      update: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
    },
  };
  const addBulk = vi.fn();
  const jobStatus = { refresh: vi.fn() };
  let service: JobsService;

  beforeEach(() => {
    vi.resetAllMocks();
    prisma.video.findUnique.mockResolvedValue({
      status: 'READY',
      processedUrl: 'https://cdn.example/processed.mp4',
    });
    prisma.job.create.mockResolvedValue(stored());
    addBulk.mockResolvedValue([]);
    service = new JobsService(
      prisma as unknown as PrismaService,
      jobStatus as unknown as JobStatusService,
      { addBulk } as unknown as Queue,
    );
  });

  describe('create', () => {
    it('creates the job with one variation per requested and queues each one by its id', async () => {
      const view = await service.create(baseBody);

      expect(
        prisma.job.create.mock.calls[0][0].data.variations.create,
      ).toHaveLength(3);
      expect(addBulk.mock.calls[0][0]).toEqual([
        {
          name: 'generate-variation',
          data: { variationId: 'var_1' },
          opts: { jobId: 'var_1' },
        },
        {
          name: 'generate-variation',
          data: { variationId: 'var_2' },
          opts: { jobId: 'var_2' },
        },
        {
          name: 'generate-variation',
          data: { variationId: 'var_3' },
          opts: { jobId: 'var_3' },
        },
      ]);
      expect(view).toMatchObject({
        id: 'job_1',
        status: 'QUEUED',
        progress: 0,
      });
      expect(view.variations).toHaveLength(3);
    });

    it('stores reference URLs resolved from ids, never taken from the client', async () => {
      prisma.referenceImage.findMany.mockResolvedValue([
        { id: REF_A, url: 'https://cdn.example/a.png' },
        { id: REF_B, url: 'https://cdn.example/b.png' },
      ]);

      await service.create({
        ...baseBody,
        references: [
          { referenceId: REF_B, kind: 'product' },
          { referenceId: REF_A, kind: 'character' },
        ],
      });

      expect(prisma.job.create.mock.calls[0][0].data.references).toEqual([
        {
          referenceId: REF_B,
          kind: 'product',
          url: 'https://cdn.example/b.png',
        },
        {
          referenceId: REF_A,
          kind: 'character',
          url: 'https://cdn.example/a.png',
        },
      ]);
    });

    it.each([
      ['unknown video', null, NotFoundException],
      [
        'deleted video',
        {
          status: 'READY',
          processedUrl: 'https://cdn.example/p.mp4',
          deletedAt: new Date(),
        },
        NotFoundException,
      ],
      [
        'video still processing',
        { status: 'PROCESSING', processedUrl: null },
        ConflictException,
      ],
      [
        'ready video without a processed copy',
        { status: 'READY', processedUrl: null },
        ConflictException,
      ],
    ])('rejects a %s without writing anything', async (_name, video, error) => {
      prisma.video.findUnique.mockResolvedValue(video);

      await expect(service.create(baseBody)).rejects.toThrow(error);
      expect(prisma.job.create).not.toHaveBeenCalled();
      expect(addBulk).not.toHaveBeenCalled();
    });

    it.each([
      ['motion', 'MOTION_TRANSFER'],
      ['object', 'OBJECT_SWAP'],
    ] as const)('stores a %s request as %s', async (mode, stored) => {
      await service.create({ ...baseBody, mode });

      expect(prisma.job.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ mode: stored }),
        }),
      );
    });

    it('rejects a reference id that does not exist', async () => {
      prisma.referenceImage.findMany.mockResolvedValue([]);

      await expect(
        service.create({
          ...baseBody,
          references: [{ referenceId: REF_A, kind: 'product' }],
        }),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.job.create).not.toHaveBeenCalled();
    });

    it('rejects the same reference added twice', async () => {
      await expect(
        service.create({
          ...baseBody,
          references: [
            { referenceId: REF_A, kind: 'product' },
            { referenceId: REF_A, kind: 'character' },
          ],
        }),
      ).rejects.toThrow(/more than once/);
    });

    it('rejects more references than the model accepts', async () => {
      const ids = ['a', 'b', 'c', 'd', 'e'].map(
        (c) => `cmx7w92b80000wzssuxba7ct${c}`,
      );

      await expect(
        service.create({
          ...baseBody,
          references: ids.map((referenceId) => ({
            referenceId,
            kind: 'product' as const,
          })),
        }),
      ).rejects.toThrow(/at most 4/);
    });

    it('fails the job and its variations visibly when queueing fails', async () => {
      addBulk.mockRejectedValue(new Error('connection refused'));

      await expect(service.create(baseBody)).rejects.toThrow(
        ServiceUnavailableException,
      );

      const update = prisma.job.update.mock.calls[0][0];
      expect(update.where).toEqual({ id: 'job_1' });
      expect(update.data.status).toBe('FAILED');
      expect(update.data.variations.updateMany.data.status).toBe('FAILED');
    });
  });

  describe('findOne', () => {
    it('throws NotFound for an unknown id', async () => {
      prisma.job.findUnique.mockResolvedValue(null);

      await expect(service.findOne('missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('list', () => {
    const rows = (count: number) =>
      Array.from({ length: count }, (_, i) => stored({ id: `job_${i}` }));

    it('returns a cursor when another page exists, and fetches one extra row to know', async () => {
      prisma.job.findMany.mockResolvedValue(rows(3));

      const page = await service.list({ limit: 2 });

      expect(prisma.job.findMany.mock.calls[0][0].take).toBe(3);
      expect(page.items.map((job) => job.id)).toEqual(['job_0', 'job_1']);
      expect(page.nextCursor).toBe('job_1');
    });

    it('returns no cursor on the last page and skips the cursor row on the next one', async () => {
      prisma.job.findMany.mockResolvedValue(rows(2));

      const page = await service.list({ limit: 2, cursor: 'job_9' });

      expect(page.nextCursor).toBeNull();
      expect(prisma.job.findMany.mock.calls[0][0]).toMatchObject({
        cursor: { id: 'job_9' },
        skip: 1,
      });
    });
  });
  describe('cancel', () => {
    it('stops only unfinished variations and recomputes the job status', async () => {
      prisma.variation.updateMany.mockResolvedValue({ count: 2 });
      prisma.job.findUnique.mockResolvedValue(stored({ status: 'CANCELED' }));

      const view = await service.cancel('job_1');

      expect(prisma.variation.updateMany).toHaveBeenCalledWith({
        where: { jobId: 'job_1', status: { in: ['PENDING', 'PROCESSING'] } },
        data: { status: 'CANCELED' },
      });
      expect(jobStatus.refresh).toHaveBeenCalledWith('job_1');
      expect(view.status).toBe('CANCELED');
    });

    it('leaves a finished job as it is, so a double click is harmless', async () => {
      prisma.variation.updateMany.mockResolvedValue({ count: 0 });
      prisma.job.findUnique.mockResolvedValue(stored({ status: 'SUCCEEDED' }));

      const view = await service.cancel('job_1');

      expect(jobStatus.refresh).not.toHaveBeenCalled();
      expect(view.status).toBe('SUCCEEDED');
    });

    it('reports an unknown job as not found', async () => {
      prisma.variation.updateMany.mockResolvedValue({ count: 0 });
      prisma.job.findUnique.mockResolvedValue(null);

      await expect(service.cancel('job_missing')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});

describe('createJobSchema', () => {
  const valid = { ...baseBody };

  it('accepts the payload the frontend sends', () => {
    expect(createJobSchema.safeParse(valid).success).toBe(true);
  });

  it.each([
    ['0 variations', { settings: { ...valid.settings, variations: 0 } }],
    ['5 variations', { settings: { ...valid.settings, variations: 5 } }],
    ['a negative seed', { settings: { ...valid.settings, seed: -1 } }],
    ['an unknown model', { model: 'runway-aleph' }],
    ['a blank prompt', { prompt: '   ' }],
    [
      'a URL instead of a reference id',
      {
        references: [
          { referenceId: 'https://evil.example/x.png', kind: 'product' },
        ],
      },
    ],
    [
      'an unknown reference kind',
      { references: [{ referenceId: REF_A, kind: 'pet' }] },
    ],
  ])('rejects %s', (_name, override) => {
    expect(createJobSchema.safeParse({ ...valid, ...override }).success).toBe(
      false,
    );
  });

  it('accepts a style reference alongside character references', () => {
    const references = [
      { referenceId: REF_A, kind: 'style' },
      { referenceId: REF_B, kind: 'character' },
    ];

    expect(createJobSchema.safeParse({ ...valid, references }).success).toBe(
      true,
    );
  });

  it('defaults references to none and accepts a null seed', () => {
    const { references: _omitted, ...withoutReferences } = valid;

    expect(createJobSchema.parse(withoutReferences).references).toEqual([]);
  });
});

describe('listJobsSchema', () => {
  it('defaults the page size and caps it', () => {
    expect(listJobsSchema.parse({}).limit).toBe(20);
    expect(listJobsSchema.safeParse({ limit: '500' }).success).toBe(false);
  });
});
