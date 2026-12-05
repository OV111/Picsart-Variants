import type { VariationStatus } from '@prisma/client';
import 'dotenv/config';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { JobStatusService } from '../src/generation/job-status.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

// Runs against the real database: the guarantee under test is a Postgres row lock,
// which a mocked client cannot show.
describe('JobStatusService (database)', () => {
  const prisma = new PrismaService();
  const jobStatus = new JobStatusService(prisma);
  let videoId: string;

  beforeAll(async () => {
    await prisma.$connect();
    const video = await prisma.video.create({
      data: {
        originalFilename: 'job-status-e2e.mp4',
        cloudinaryPublicId: 'e2e/job-status',
        url: 'https://example.invalid/job-status.mp4',
      },
    });
    videoId = video.id;
  });

  afterAll(async () => {
    // Cascades to the jobs and variations created here.
    await prisma.video.delete({ where: { id: videoId } });
    await prisma.$disconnect();
  });

  async function createJob(statuses: VariationStatus[]) {
    return prisma.job.create({
      data: {
        videoId,
        mode: 'MOTION_TRANSFER',
        model: 'seedance-2.5',
        settings: {},
        prompt: 'e2e',
        variations: { create: statuses.map((status) => ({ status })) },
      },
      include: { variations: true },
    });
  }

  const readJob = (id: string) =>
    prisma.job.findUniqueOrThrow({ where: { id } });

  it('reads the variations only once it holds the job, so it never writes a stale status', async () => {
    const job = await createJob(['PROCESSING', 'PROCESSING']);

    // Another finisher holds the job row while it finishes the variations. A refresh that
    // read before taking the lock would see them still running and write that back last.
    let lockTaken!: () => void;
    const locked = new Promise<void>((resolve) => (lockTaken = resolve));
    let release!: () => void;
    const released = new Promise<void>((resolve) => (release = resolve));

    const otherFinisher = prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Job" WHERE id = ${job.id} FOR UPDATE`;
      lockTaken();
      await released;
      await tx.variation.updateMany({
        where: { jobId: job.id },
        data: { status: 'SUCCEEDED' },
      });
    });

    await locked;
    const refreshing = jobStatus.refresh(job.id);
    // Lets the refresh reach the database before the other transaction commits.
    await new Promise((resolve) => setTimeout(resolve, 300));
    release();
    await Promise.all([otherFinisher, refreshing]);

    expect(await readJob(job.id)).toMatchObject({
      status: 'SUCCEEDED',
      progress: 100,
      completedAt: expect.any(Date),
    });
  });

  it('stamps startedAt when work begins and keeps the first stamp', async () => {
    const job = await createJob(['PENDING', 'PENDING']);

    await jobStatus.refresh(job.id);
    expect(await readJob(job.id)).toMatchObject({
      status: 'QUEUED',
      startedAt: null,
    });

    await prisma.variation.update({
      where: { id: job.variations[0].id },
      data: { status: 'PROCESSING' },
    });
    await jobStatus.refresh(job.id);
    const { startedAt } = await readJob(job.id);
    expect(startedAt).toBeInstanceOf(Date);

    await prisma.variation.update({
      where: { id: job.variations[1].id },
      data: { status: 'PROCESSING' },
    });
    await jobStatus.refresh(job.id);
    expect((await readJob(job.id)).startedAt).toEqual(startedAt);
  });

  it('clears completedAt when a finished job has a variation running again', async () => {
    const job = await createJob(['SUCCEEDED', 'SUCCEEDED']);
    await jobStatus.refresh(job.id);
    expect((await readJob(job.id)).completedAt).toBeInstanceOf(Date);

    // What a regenerate does to one variation.
    await prisma.variation.update({
      where: { id: job.variations[0].id },
      data: { status: 'PENDING' },
    });
    await jobStatus.refresh(job.id);

    expect(await readJob(job.id)).toMatchObject({
      status: 'PROCESSING',
      completedAt: null,
    });
  });

  it('ignores a job that no longer exists', async () => {
    await expect(
      jobStatus.refresh('cl0000000000000000000000'),
    ).resolves.toBeUndefined();
  });
});
