import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { FfmpegService } from '../ffmpeg/ffmpeg.service.js';
import { VideoProbeService } from '../probe/video-probe.service.js';
import { withTempDir } from '../temp-dir.js';
import { VideoNormalizerService } from './video-normalizer.service.js';

// Runs the real ffmpeg/ffprobe binaries: this is the contract the generation model relies on.
describe('VideoNormalizerService', () => {
  const ffmpeg = new FfmpegService();
  const normalizer = new VideoNormalizerService(
    ffmpeg,
    new VideoProbeService(),
  );

  async function normalizeSource(sourceArgs: string[], startSeconds = 0) {
    return withTempDir('variants-normalize-test-', async (directory) => {
      const source = path.join(directory, 'source.mp4');
      const output = path.join(directory, 'out.mp4');
      await ffmpeg.run([...sourceArgs, source], { timeoutMs: 60_000 });
      return normalizer.normalize(source, output, startSeconds);
    });
  }

  it('trims to 10 s, upscales to 720p, normalizes fps and keeps audio', async () => {
    const result = await normalizeSource([
      '-f',
      'lavfi',
      '-i',
      'testsrc=size=320x180:rate=15:duration=12',
      '-f',
      'lavfi',
      '-i',
      'sine=duration=12',
      '-shortest',
      '-pix_fmt',
      'yuv420p',
      '-c:v',
      'libx264',
      '-c:a',
      'aac',
    ]);

    expect(result).toMatchObject({
      width: 1280,
      height: 720,
      fps: 30,
      videoCodec: 'h264',
      hasAudio: true,
    });
    expect(result.durationSeconds).toBeGreaterThan(9.9);
    expect(result.durationSeconds).toBeLessThanOrEqual(10.05);
  }, 120_000);

  it('produces an upright portrait video from a rotated, silent source', async () => {
    const result = await withTempDir('variants-rotate-test-', async (dir) => {
      const landscape = path.join(dir, 'landscape.mp4');
      const rotated = path.join(dir, 'rotated.mp4');
      await ffmpeg.run(
        [
          '-f',
          'lavfi',
          '-i',
          'testsrc=size=640x360:rate=25:duration=4',
          '-pix_fmt',
          'yuv420p',
          '-c:v',
          'libx264',
          landscape,
        ],
        { timeoutMs: 60_000 },
      );
      await ffmpeg.run(
        ['-display_rotation', '90', '-i', landscape, '-c', 'copy', rotated],
        { timeoutMs: 60_000 },
      );
      return normalizer.normalize(rotated, path.join(dir, 'out.mp4'));
    });

    expect(result).toMatchObject({
      width: 720,
      height: 1280,
      fps: 25,
      hasAudio: false,
    });
  }, 120_000);

  it('cuts the window from the requested start', async () => {
    const result = await normalizeSource(
      [
        '-f',
        'lavfi',
        '-i',
        'testsrc=size=640x360:rate=30:duration=12',
        '-pix_fmt',
        'yuv420p',
        '-c:v',
        'libx264',
      ],
      5,
    );

    expect(result.durationSeconds).toBeGreaterThan(6.9);
    expect(result.durationSeconds).toBeLessThan(7.1);
  }, 120_000);
});
