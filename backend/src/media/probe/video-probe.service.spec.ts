import { execFile } from 'node:child_process';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

import ffmpegPath from 'ffmpeg-static';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  UnreadableVideoError,
  VideoProbeService,
} from './video-probe.service.js';

const execFileAsync = promisify(execFile);
// ffmpeg-static ships ESM typings for a CommonJS module; at runtime the default import is the path.
const ffmpeg = ffmpegPath as unknown as string;

describe('VideoProbeService', () => {
  const probe = new VideoProbeService();
  let directory: string;

  async function render(name: string, args: string[]): Promise<Buffer> {
    const filePath = path.join(directory, name);
    await execFileAsync(ffmpeg, [
      '-y',
      '-loglevel',
      'error',
      ...args,
      filePath,
    ]);
    return fs.readFile(filePath);
  }

  beforeAll(async () => {
    directory = await fs.mkdtemp(
      path.join(os.tmpdir(), 'variants-probe-test-'),
    );
  });

  afterAll(async () => {
    if (directory) {
      await fs.rm(directory, { recursive: true, force: true });
    }
  });

  it('reads duration, resolution, fps, codec and size of a silent video', async () => {
    const video = await render('silent.mp4', [
      '-f',
      'lavfi',
      '-i',
      'testsrc=size=320x180:rate=15:duration=1',
      '-pix_fmt',
      'yuv420p',
      '-c:v',
      'libx264',
    ]);

    const metadata = await probe.probe(video, 'silent.mp4');

    expect(metadata).toMatchObject({
      hasVideoStream: true,
      width: 320,
      height: 180,
      fps: 15,
      videoCodec: 'h264',
      hasAudio: false,
      sizeBytes: video.length,
    });
    expect(metadata.durationSeconds).toBeGreaterThan(0.5);
  }, 30_000);

  it('detects audio and resolves fractional frame rates', async () => {
    const video = await render('audio.mp4', [
      '-f',
      'lavfi',
      '-i',
      'testsrc=size=320x180:rate=30000/1001:duration=1',
      '-f',
      'lavfi',
      '-i',
      'sine=duration=1',
      '-shortest',
      '-pix_fmt',
      'yuv420p',
      '-c:v',
      'libx264',
      '-c:a',
      'aac',
    ]);

    const metadata = await probe.probe(video, 'audio.mp4');

    expect(metadata.hasAudio).toBe(true);
    expect(metadata.fps).toBeCloseTo(29.97, 2);
  }, 30_000);

  it('reports display size for a video recorded rotated 90°', async () => {
    const source = path.join(directory, 'landscape.mp4');
    await render('landscape.mp4', [
      '-f',
      'lavfi',
      '-i',
      'testsrc=size=320x180:rate=15:duration=1',
      '-pix_fmt',
      'yuv420p',
      '-c:v',
      'libx264',
    ]);
    const video = await render('portrait.mp4', [
      '-display_rotation',
      '90',
      '-i',
      source,
      '-c',
      'copy',
    ]);

    const metadata = await probe.probe(video, 'portrait.mp4');

    expect(metadata).toMatchObject({ width: 180, height: 320 });
  }, 30_000);

  it('throws UnreadableVideoError for a file that is not a video', async () => {
    await expect(
      probe.probe(Buffer.from('definitely not a video'), 'fake.mp4'),
    ).rejects.toBeInstanceOf(UnreadableVideoError);
  });
});
