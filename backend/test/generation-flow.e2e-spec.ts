import { execFile } from 'node:child_process';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

import {
  type INestApplication,
  StandardSchemaValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';

import 'dotenv/config';
import ffmpegPath from 'ffmpeg-static';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { DemoLibrary } from '../src/demo/demo-library.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { GENERATION_PROVIDER } from '../src/providers/generation-provider.js';
import { MockProvider } from '../src/providers/mock/mock.provider.js';
import { STORAGE_SERVICE } from '../src/storage/storage.service.js';
import { LocalStorage } from './local-storage.js';

// Read when AppModule is imported, so set before the dynamic import below.
process.env.GENERATION_PROVIDER = 'mock';
process.env.GENERATION_POLL_INTERVAL_MS = '1000';

const FLOW_TIMEOUT_MS = 120_000;

/** The main path a user takes: upload a clip, wait for it to be prepared, generate, poll. */
describe('Upload to finished variations (e2e)', () => {
  let app: INestApplication<App>;
  let directory: string;
  let clip: Buffer;
  let videoId: string | undefined;

  beforeAll(async () => {
    directory = await fs.mkdtemp(path.join(os.tmpdir(), 'variants-e2e-'));
    clip = await makeClip(path.join(directory, 'source.mp4'));

    const storage = new LocalStorage(directory);
    const { AppModule } = await import('../src/app.module.js');
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(STORAGE_SERVICE)
      .useValue(storage)
      // No demo clips and the shortest mock run (about 10 s), so the result is the source.
      .overrideProvider(GENERATION_PROVIDER)
      .useValue(
        new MockProvider(storage, DemoLibrary.empty(), Date.now, () => 0),
      )
      .compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new StandardSchemaValidationPipe());
    await app.init();
  }, FLOW_TIMEOUT_MS);

  afterAll(async () => {
    if (videoId) {
      // Cascades to the job and its variations.
      await app.get(PrismaService).video.delete({ where: { id: videoId } });
    }
    await app?.close();
    await fs.rm(directory, { recursive: true, force: true });
  });

  it(
    'produces a stored result for every variation',
    async () => {
      const server = app.getHttpServer();

      const upload = await request(server)
        .post('/videos')
        .attach('file', clip, {
          filename: 'e2e-clip.mp4',
          contentType: 'video/mp4',
        })
        .expect(202);
      videoId = upload.body.id as string;

      const video = await pollUntil(
        () => request(server).get(`/videos/${videoId}`).expect(200),
        (body) => body.status === 'READY' || body.status === 'FAILED',
      );
      expect(video).toMatchObject({ status: 'READY' });

      const created = await request(server)
        .post('/jobs')
        .send({
          videoId,
          mode: 'motion',
          model: 'seedance-2.5',
          prompt: 'Turn the scene into a snowy evening',
          settings: {
            resolution: '720p',
            aspect: '16:9',
            duration: '5s',
            variations: 2,
            seed: null,
          },
        })
        .expect(202);

      const job = await pollUntil(
        () => request(server).get(`/jobs/${created.body.id}`).expect(200),
        (body) => ['SUCCEEDED', 'FAILED', 'CANCELED'].includes(body.status),
      );

      expect(job).toMatchObject({
        status: 'SUCCEEDED',
        progress: 100,
        completedAt: expect.any(String),
      });
      expect(job.variations).toHaveLength(2);
      for (const variation of job.variations) {
        expect(variation.status).toBe('SUCCEEDED');
        // The result was copied into our storage, not left at the provider's URL.
        await expect(
          fs.stat(fileURLToPath(variation.url)),
        ).resolves.toBeTruthy();
      }
    },
    FLOW_TIMEOUT_MS,
  );
});

const run = promisify(execFile);

/** A 5 s 720p test pattern: inside every model's source length limits. */
async function makeClip(file: string): Promise<Buffer> {
  await run(ffmpegPath as unknown as string, [
    '-v',
    'error',
    '-f',
    'lavfi',
    '-i',
    'testsrc=size=1280x720:rate=30',
    '-t',
    '5',
    '-pix_fmt',
    'yuv420p',
    '-c:v',
    'libx264',
    file,
  ]);
  return fs.readFile(file);
}

async function pollUntil(
  fetch: () => Promise<{ body: Record<string, any> }>,
  done: (body: Record<string, any>) => boolean,
): Promise<Record<string, any>> {
  const deadline = Date.now() + FLOW_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const { body } = await fetch();
    if (done(body)) return body;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error('Timed out waiting for the background work to finish');
}
