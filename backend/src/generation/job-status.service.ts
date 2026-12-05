import { Injectable } from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';
import { summarizeJob } from './job-summary.js';

@Injectable()
export class JobStatusService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Recomputes a job's status and progress from its variations. The row lock makes
   * concurrent finishers take turns: without it, a slower worker holding an older
   * snapshot could overwrite the final state with a stale one.
   */
  async refresh(jobId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Job" WHERE id = ${jobId} FOR UPDATE`;

      const job = await tx.job.findUnique({
        where: { id: jobId },
        select: {
          startedAt: true,
          variations: { select: { status: true, error: true } },
        },
      });
      if (!job) return;

      const summary = summarizeJob(job.variations);
      const isFinished =
        summary.status === 'SUCCEEDED' ||
        summary.status === 'FAILED' ||
        summary.status === 'CANCELED';

      await tx.job.update({
        where: { id: jobId },
        data: {
          ...summary,
          ...(summary.status !== 'QUEUED' &&
            !job.startedAt && {
              startedAt: new Date(),
            }),
          completedAt: isFinished ? new Date() : null,
        },
      });
    });
  }
}
