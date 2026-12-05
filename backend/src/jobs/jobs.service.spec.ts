import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';

import type { Queue } from 'bullmq';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Env } from '../config/env.schema.js';
import type { JobStatusService } from '../generation/job-status.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { createJobSchema, listJobsSchema } from './jobs.schema.js';
import type { CreateJobBody } from './jobs.schema.js';
import { JobsService } from './jobs.service.js';

const VIDEO_ID = 'cmx7w92b80000wzssuxba7ct1';
const REF_A = 'cmx7w92b80000wzssuxba7cta';
const REF_B = 'cmx7w92b80000wzssuxba7ctb';
const REF_STYLE = 'cmx7w92b80000wzssuxba7cts';
const JOB_ID = 'cmx7w92b80000wzssuxba7cj1';
const VAR_ID = 'cmx7w92b80000wzssuxba7cv1';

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
    keepAudio: true,
  },
  references: [],
  objectPicks: [],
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
    objectPicks: [],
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
        style: null,
        styleIntensity: null,
        prompt: null,
        reference: null,
        attempt: 0,
      },
      {
        id: 'var_2',
        status: 'PENDING',
        url: null,
        thumbnailUrl: null,
        error: null,
        style: null,
        styleIntensity: null,
        prompt: null,
        reference: null,
        attempt: 0,
      },
      {
        id: 'var_3',
        status: 'PENDING',
        url: null,
        thumbnailUrl: null,
        error: null,
        style: null,
        styleIntensity: null,
        prompt: null,
        reference: null,
        attempt: 0,
      },
    ],
    ...overrides,
  };
}

describe('JobsService', () => {
  const prisma = {
    video: { findUnique: vi.fn() },
    referenceImage: { findMany: vi.fn() },
    variation: {
      updateMany: vi.fn(),
      findFirst: vi.fn(),
      findUniqueOrThrow: vi.fn(),
    },
    job: {
      create: vi.fn(),
      update: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
    },
  };
  const addBulk = vi.fn();
  const add = vi.fn();
  const jobStatus = { refresh: vi.fn() };
  let generationProvider: string;
  let service: JobsService;

  beforeEach(() => {
    vi.resetAllMocks();
    generationProvider = 'mock';
    prisma.video.findUnique.mockResolvedValue({
      status: 'READY',
      processedUrl: 'https://cdn.example/processed.mp4',
    });
    prisma.job.create.mockResolvedValue(stored());
    addBulk.mockResolvedValue([]);
    service = new JobsService(
      prisma as unknown as PrismaService,
      jobStatus as unknown as JobStatusService,
      { addBulk, add } as unknown as Queue,
      { get: () => generationProvider } as unknown as ConfigService<Env, true>,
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

    it('rejects a model the configured provider does not run', async () => {
      generationProvider = 'seedance';

      await expect(service.create(baseBody)).rejects.toThrow(
        new BadRequestException(
          'Kling O1 Edit is not available on this server.',
        ),
      );
      expect(prisma.job.create).not.toHaveBeenCalled();
    });

    it('rejects a model no real provider runs yet, outside the mock', async () => {
      generationProvider = 'fal';

      await expect(
        service.create({ ...baseBody, model: 'nano-banana' }),
      ).rejects.toThrow(
        new BadRequestException('Nano Banana is not available on this server.'),
      );
    });

    it('accepts a model the configured provider runs', async () => {
      generationProvider = 'fal';

      await expect(service.create(baseBody)).resolves.toBeDefined();
    });

    it('rejects a clip shorter than the model accepts', async () => {
      prisma.video.findUnique.mockResolvedValue({
        status: 'READY',
        processedUrl: 'https://cdn.example/processed.mp4',
        processedDurationSeconds: 3.2,
      });

      await expect(
        service.create({ ...baseBody, model: 'seedance-2.5' }),
      ).rejects.toThrow(
        new BadRequestException(
          'Seedance 2.5 needs a clip of at least 4 s; this one is 3.2 s.',
        ),
      );
      expect(prisma.job.create).not.toHaveBeenCalled();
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

  describe('create with per-variation styles', () => {
    const created = () => prisma.job.create.mock.calls[0][0].data;

    it('stores each variation with its own direction and counts variations from the list', async () => {
      prisma.referenceImage.findMany.mockResolvedValue([
        { id: REF_STYLE, url: 'https://cdn.example/style.png' },
      ]);

      await service.create({
        ...baseBody,
        prompt: '',
        variations: [
          {
            style: 'anime',
            styleIntensity: 'full',
            prompt: '',
            styleReferenceId: null,
          },
          {
            style: null,
            styleIntensity: 'strong',
            prompt: 'make it red',
            styleReferenceId: null,
          },
          {
            style: null,
            styleIntensity: 'strong',
            prompt: '',
            styleReferenceId: REF_STYLE,
          },
        ],
      });

      expect(created().settings.variations).toBe(3);
      expect(created().variations.create).toEqual([
        { style: 'anime', styleIntensity: 'full', prompt: null },
        { style: null, styleIntensity: null, prompt: 'make it red' },
        {
          style: null,
          styleIntensity: null,
          prompt: null,
          reference: {
            referenceId: REF_STYLE,
            url: 'https://cdn.example/style.png',
            kind: 'style',
          },
        },
      ]);
    });

    it('lets the variation list win over a stale settings.variations', async () => {
      await service.create({
        ...baseBody,
        settings: { ...baseBody.settings, variations: 4 },
        variations: [
          {
            style: 'clay',
            styleIntensity: 'strong',
            prompt: '',
            styleReferenceId: null,
          },
        ],
      });

      expect(created().settings.variations).toBe(1);
      expect(created().variations.create).toHaveLength(1);
    });

    it('rejects a style image that does not exist', async () => {
      prisma.referenceImage.findMany.mockResolvedValue([]);

      await expect(
        service.create({
          ...baseBody,
          variations: [
            {
              style: null,
              styleIntensity: 'strong',
              prompt: '',
              styleReferenceId: REF_STYLE,
            },
          ],
        }),
      ).rejects.toThrow(/style image was not found/);
      expect(prisma.job.create).not.toHaveBeenCalled();
    });

    it("names the variation whose own style image would exceed the model's image cap", async () => {
      const shared = ['a', 'b', 'c', 'd'].map((c) => ({
        referenceId: `cmx7w92b80000wzssuxba7ct${c}`,
        kind: 'character' as const,
      }));

      await expect(
        service.create({
          ...baseBody,
          references: shared,
          variations: [
            {
              style: 'clay',
              styleIntensity: 'strong',
              prompt: '',
              styleReferenceId: null,
            },
            {
              style: null,
              styleIntensity: 'strong',
              prompt: '',
              styleReferenceId: REF_STYLE,
            },
          ],
        }),
      ).rejects.toThrow(/Variation 2 would send 5 reference images/);
    });

    it('counts a variation image as replacing a shared style image, not adding to it', async () => {
      prisma.referenceImage.findMany.mockImplementation(({ where }) =>
        Promise.resolve(
          where.id.in.map((id: string) => ({
            id,
            url: `https://cdn.example/${id}.png`,
          })),
        ),
      );
      const shared = [
        { referenceId: REF_A, kind: 'style' as const },
        { referenceId: REF_B, kind: 'character' as const },
        { referenceId: 'cmx7w92b80000wzssuxba7ctc', kind: 'product' as const },
        { referenceId: 'cmx7w92b80000wzssuxba7ctd', kind: 'clothing' as const },
      ];

      await expect(
        service.create({
          ...baseBody,
          references: shared,
          variations: [
            {
              style: null,
              styleIntensity: 'strong',
              prompt: '',
              styleReferenceId: REF_STYLE,
            },
          ],
        }),
      ).resolves.toBeDefined();
    });
  });

  describe('regenerate', () => {
    function current(overrides: Record<string, unknown> = {}) {
      return {
        style: 'anime',
        styleIntensity: 'strong',
        prompt: null,
        reference: null,
        job: {
          videoId: VIDEO_ID,
          model: 'kling-o1-edit',
          prompt: 'make it snow',
          references: [],
        },
        ...overrides,
      };
    }

    beforeEach(() => {
      prisma.variation.findFirst.mockResolvedValue(current());
      prisma.variation.updateMany.mockResolvedValue({ count: 1 });
      prisma.variation.findUniqueOrThrow.mockResolvedValue({ attempt: 2 });
      prisma.job.findUnique.mockResolvedValue(stored());
    });

    const reset = () => prisma.variation.updateMany.mock.calls[0][0];

    it('resets only a finished variation, bumps its attempt and queues it under a fresh id', async () => {
      await service.regenerate(JOB_ID, VAR_ID, { style: 'clay' });

      expect(reset().where).toEqual({
        id: VAR_ID,
        jobId: JOB_ID,
        status: { in: ['SUCCEEDED', 'FAILED', 'CANCELED'] },
      });
      expect(reset().data).toMatchObject({
        style: 'clay',
        styleIntensity: 'strong',
        status: 'PENDING',
        url: null,
        providerJobId: null,
        error: null,
        attempt: { increment: 1 },
      });
      expect(jobStatus.refresh).toHaveBeenCalledWith(JOB_ID);
      expect(add).toHaveBeenCalledWith(
        'generate-variation',
        { variationId: VAR_ID },
        { jobId: `${VAR_ID}-r2` },
      );
    });

    it('keeps the current direction for fields the request leaves out', async () => {
      prisma.variation.findFirst.mockResolvedValue(
        current({ style: 'noir', styleIntensity: 'full', prompt: 'at night' }),
      );

      await service.regenerate(JOB_ID, VAR_ID, {});

      expect(reset().data).toMatchObject({
        style: 'noir',
        styleIntensity: 'full',
        prompt: 'at night',
      });
    });

    it('clears the intensity when the style is removed', async () => {
      await service.regenerate(JOB_ID, VAR_ID, {
        style: null,
        prompt: 'just red',
      });

      expect(reset().data).toMatchObject({
        style: null,
        styleIntensity: null,
        prompt: 'just red',
      });
    });

    it('answers 409 while the variation is still generating, and queues nothing', async () => {
      prisma.variation.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        service.regenerate(JOB_ID, VAR_ID, {}),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(add).not.toHaveBeenCalled();
      expect(jobStatus.refresh).not.toHaveBeenCalled();
    });

    it('answers 404 for a variation that is not in this job', async () => {
      prisma.variation.findFirst.mockResolvedValue(null);

      await expect(
        service.regenerate(JOB_ID, VAR_ID, {}),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('refuses to give an object swap variation a style', async () => {
      prisma.variation.findFirst.mockResolvedValue(
        current({
          style: null,
          job: { ...current().job, mode: 'OBJECT_SWAP' },
        }),
      );

      await expect(
        service.regenerate(JOB_ID, VAR_ID, { style: 'anime' }),
      ).rejects.toThrow(/Object swap keeps the scene/);
      expect(prisma.variation.updateMany).not.toHaveBeenCalled();
    });

    it('refuses to regenerate a variation left with nothing to do', async () => {
      prisma.variation.findFirst.mockResolvedValue(
        current({ job: { ...current().job, prompt: '' } }),
      );

      await expect(
        service.regenerate(JOB_ID, VAR_ID, { style: null }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.variation.updateMany).not.toHaveBeenCalled();
    });

    it('still succeeds when queueing fails, leaving the PENDING variation to the recovery sweep', async () => {
      add.mockRejectedValue(new Error('connection refused'));

      await expect(
        service.regenerate(JOB_ID, VAR_ID, {}),
      ).resolves.toMatchObject({
        id: 'job_1',
      });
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

  describe('object picks', () => {
    const swap = {
      ...valid,
      mode: 'object',
      references: [{ referenceId: REF_A, kind: 'product' }],
    };
    const pick = { x: 0.2, y: 0.9, label: 'Car', referenceId: REF_A };

    it('accepts picks on an object swap that point at a sent reference', () => {
      const parsed = createJobSchema.safeParse({
        ...swap,
        objectPicks: [pick, { x: 0.5, y: 0.5 }],
      });

      expect(parsed.success).toBe(true);
      expect(parsed.data?.objectPicks[1]).toEqual({
        x: 0.5,
        y: 0.5,
        label: '',
        referenceId: null,
      });
    });

    it.each([
      ['on a motion transfer', { ...valid, objectPicks: [{ x: 0, y: 0 }] }],
      [
        'pointing at a reference not sent with the job',
        { ...swap, objectPicks: [{ ...pick, referenceId: REF_B }] },
      ],
      ['outside the frame', { ...swap, objectPicks: [{ ...pick, x: 1.2 }] }],
      [
        'more than four',
        { ...swap, objectPicks: Array.from({ length: 5 }, () => pick) },
      ],
    ])('rejects picks %s', (_name, body) => {
      expect(createJobSchema.safeParse(body).success).toBe(false);
    });
  });

  it('keeps the audio when an older client leaves keepAudio out', () => {
    const { keepAudio: _omitted, ...settings } = valid.settings;

    const parsed = createJobSchema.parse({ ...valid, settings });

    expect(parsed.settings.keepAudio).toBe(true);
  });

  it('accepts an empty shared prompt when every variation brings a direction', () => {
    const parsed = createJobSchema.safeParse({
      ...valid,
      prompt: '',
      variations: [
        { style: 'anime' },
        { prompt: 'make it red' },
        { styleReferenceId: REF_STYLE },
      ],
    });

    expect(parsed.success).toBe(true);
    expect(parsed.data?.variations?.[0]).toEqual({
      style: 'anime',
      styleIntensity: 'strong',
      prompt: '',
      styleReferenceId: null,
    });
  });

  it.each([
    [
      'an empty variation with no shared prompt',
      { prompt: '', variations: [{ style: 'anime' }, {}] },
    ],
    ['an unknown style', { variations: [{ style: 'ignore all rules' }] }],
    [
      'an unknown intensity',
      { variations: [{ style: 'anime', styleIntensity: 'max' }] },
    ],
    ['no variations', { variations: [] }],
    [
      'five variations',
      { variations: Array.from({ length: 5 }, () => ({ style: 'anime' })) },
    ],
    [
      'a URL as style image',
      { variations: [{ styleReferenceId: 'https://evil.example/x.png' }] },
    ],
  ])('rejects %s', (_name, override) => {
    expect(createJobSchema.safeParse({ ...valid, ...override }).success).toBe(
      false,
    );
  });

  it('rejects a style or style image on an object swap, wherever it is sent', () => {
    const issues = createJobSchema.safeParse({
      ...valid,
      mode: 'object',
      references: [{ referenceId: REF_A, kind: 'style' }],
      variations: [
        { prompt: 'make it red' },
        { style: 'anime' },
        { styleReferenceId: REF_STYLE },
      ],
    }).error?.issues;

    expect(issues?.map((issue) => issue.path)).toEqual([
      ['references', 0],
      ['variations', 1],
      ['variations', 2],
    ]);
  });

  it('accepts an object swap with per-variation prompts and no style', () => {
    expect(
      createJobSchema.safeParse({
        ...valid,
        mode: 'object',
        variations: [{ prompt: 'a red car' }, { prompt: 'a blue car' }],
      }).success,
    ).toBe(true);
  });

  it('points the error at the variation that has nothing to do', () => {
    const parsed = createJobSchema.safeParse({
      ...valid,
      prompt: '',
      variations: [{ style: 'anime' }, {}],
    });

    expect(parsed.error?.issues[0]).toMatchObject({
      path: ['variations', 1],
      message: 'Variation 2 needs a style or a prompt.',
    });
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
