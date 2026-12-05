import { promises as fs } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { withTempDir } from '../temp-dir.js';
import { FfmpegError, FfmpegService } from './ffmpeg.service.js';

describe('FfmpegService', () => {
  const ffmpeg = new FfmpegService();

  it('resolves when ffmpeg succeeds', async () => {
    await withTempDir('variants-ffmpeg-test-', async (directory) => {
      const output = path.join(directory, 'out.mp4');

      await ffmpeg.run(
        ['-f', 'lavfi', '-i', 'testsrc=duration=1', '-c:v', 'libx264', output],
        { timeoutMs: 30_000 },
      );

      expect((await fs.stat(output)).size).toBeGreaterThan(0);
    });
  }, 30_000);

  it("rejects with ffmpeg's own error output", async () => {
    await expect(
      ffmpeg.run(['-i', 'does-not-exist.mp4', 'out.mp4'], {
        timeoutMs: 30_000,
      }),
    ).rejects.toThrow(/exited with code \d+: .*does-not-exist\.mp4/s);
  });

  it('kills ffmpeg and rejects when it runs past the timeout', async () => {
    const started = Date.now();

    await expect(
      ffmpeg.run(['-re', '-f', 'lavfi', '-i', 'testsrc', '-f', 'null', '-'], {
        timeoutMs: 500,
      }),
    ).rejects.toBeInstanceOf(FfmpegError);
    expect(Date.now() - started).toBeLessThan(5_000);
  });
});

describe('withTempDir', () => {
  it('removes the directory even when the work throws', async () => {
    let created = '';

    await expect(
      withTempDir('variants-temp-test-', async (directory) => {
        created = directory;
        await fs.writeFile(path.join(directory, 'file.txt'), 'x');
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');

    await expect(fs.stat(created)).rejects.toMatchObject({ code: 'ENOENT' });
  });
});
