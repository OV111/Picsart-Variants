import { promises as fs } from 'node:fs';
import path from 'node:path';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { DemoLibrary } from '../../demo/demo-library.js';
import { withTempDir } from '../../media/temp-dir.js';
import type { StorageService } from '../../storage/storage.service.js';
import { MockProvider } from './mock.provider.js';

const request = {
  model: 'kling-o1-edit',
  prompt: 'make it snow',
  videoUrl: 'https://cdn.example/source.mp4',
  referenceImageUrls: [],
  keepAudio: true,
  mode: 'MOTION_TRANSFER' as const,
  output: {
    resolution: '720p' as const,
    aspect: '16:9' as const,
    durationSeconds: 5,
    seed: null,
  },
  sourceFilename: 'my-holiday.mp4',
};

async function writeDemo(directory: string, manifest: unknown) {
  await fs.mkdir(path.join(directory, 'videos'));
  for (const name of ['dancer.mp4', 'dancer-neon.mp4', 'dancer-anime.mp4']) {
    await fs.writeFile(path.join(directory, 'videos', name), 'video');
  }
  await fs.writeFile(
    path.join(directory, 'scenarios.json'),
    JSON.stringify(manifest),
  );
}

const dancer = {
  scenarios: [
    {
      id: 'motion-dancer',
      source: 'dancer.mp4',
      results: ['dancer-neon.mp4', 'dancer-anime.mp4'],
    },
  ],
};

describe('MockProvider', () => {
  const storage = { putVideoFile: vi.fn() };

  beforeEach(() => {
    vi.resetAllMocks();
    storage.putVideoFile.mockImplementation((_file: string, key: string) =>
      Promise.resolve({ publicId: key, url: `https://cdn/${key}.mp4` }),
    );
  });

  function provider(demo?: DemoLibrary, now?: () => number) {
    return new MockProvider(storage as unknown as StorageService, demo, now);
  }

  it('moves from queued to running to succeeded over time', async () => {
    let now = 0;
    const mock = provider(undefined, () => now);
    const requestId = await mock.submit(request);

    expect(await mock.getStatus(request.model, requestId)).toEqual({
      state: 'queued',
    });

    now = 5_000;
    expect(await mock.getStatus(request.model, requestId)).toEqual({
      state: 'running',
    });

    now = 60_000;
    const done = {
      state: 'succeeded',
      videoUrl: 'https://cdn.example/source.mp4',
    };
    expect(await mock.getStatus(request.model, requestId)).toEqual(done);
    // A repeated poll (e.g. after a worker crash) must give the same answer.
    expect(await mock.getStatus(request.model, requestId)).toEqual(done);
  });

  it('answers polls from a new instance, so a backend restart mid-demo loses nothing', async () => {
    const requestId = await provider(undefined, () => 0).submit(request);

    const afterRestart = provider(undefined, () => 60_000);

    expect(await afterRestart.getStatus(request.model, requestId)).toEqual({
      state: 'succeeded',
      videoUrl: 'https://cdn.example/source.mp4',
    });
  });

  it('gives each generation its own run time, so variations finish one by one', async () => {
    let now = 0;
    const fast = new MockProvider(
      storage as unknown as StorageService,
      undefined,
      () => now,
      () => 0,
    );
    const slow = new MockProvider(
      storage as unknown as StorageService,
      undefined,
      () => now,
      () => 0.99,
    );
    const fastId = await fast.submit(request);
    const slowId = await slow.submit(request);

    now = 12_000;
    expect((await fast.getStatus(request.model, fastId)).state).toBe(
      'succeeded',
    );
    expect((await fast.getStatus(request.model, slowId)).state).toBe('running');

    now = 20_000;
    expect((await fast.getStatus(request.model, slowId)).state).toBe(
      'succeeded',
    );
  });

  it('fails request ids it cannot read', async () => {
    const status = await provider().getStatus(request.model, 'mock-not-json');

    expect(status.state).toBe('failed');
  });

  it('returns the prepared results for a demo clip, one per variation in turn', async () => {
    await withTempDir('variants-demo-test-', async (directory) => {
      await writeDemo(directory, dancer);
      const mock = provider(DemoLibrary.load(directory), () => 0);
      const later = provider(undefined, () => 60_000);
      const demoRequest = { ...request, sourceFilename: 'Dancer.MP4' };

      const urls = [];
      for (let i = 0; i < 3; i++) {
        const status = await later.getStatus(
          request.model,
          await mock.submit(demoRequest),
        );
        urls.push(status.state === 'succeeded' ? status.videoUrl : null);
      }

      expect(urls).toEqual([
        'https://cdn/demo/motion-dancer/dancer-neon.mp4',
        'https://cdn/demo/motion-dancer/dancer-anime.mp4',
        'https://cdn/demo/motion-dancer/dancer-neon.mp4',
      ]);
      // Each prepared clip goes to storage once, however often it is returned.
      expect(storage.putVideoFile).toHaveBeenCalledTimes(2);
    });
  });

  it('uploads a demo clip again after a failed upload, so the retried submit can succeed', async () => {
    await withTempDir('variants-demo-test-', async (directory) => {
      await writeDemo(directory, {
        scenarios: [{ ...dancer.scenarios[0], results: ['dancer-neon.mp4'] }],
      });
      const mock = provider(DemoLibrary.load(directory));
      const demoRequest = { ...request, sourceFilename: 'dancer.mp4' };
      storage.putVideoFile.mockRejectedValueOnce(new Error('Cloudinary down'));

      await expect(mock.submit(demoRequest)).rejects.toThrow('Cloudinary down');
      await expect(mock.submit(demoRequest)).resolves.toMatch(/^mock-/);
      expect(storage.putVideoFile).toHaveBeenCalledTimes(2);
    });
  });
});
