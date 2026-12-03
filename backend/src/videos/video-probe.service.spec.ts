import { execFile } from 'node:child_process';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import ffmpegPath from 'ffmpeg-static';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { VideoProbeService } from './video-probe.service.js';

const execFileAsync = promisify(execFile);

describe('VideoProbeService', () => {
  let directory: string;
  let video: Buffer;

  beforeAll(async () => {
    directory = await fs.mkdtemp(
      path.join(os.tmpdir(), 'variants-probe-test-'),
    );
    const filePath = path.join(directory, 'sample.mp4');

    await execFileAsync(
      ffmpegPath as string,
      [
        '-y',
        '-f',
        'lavfi',
        '-i',
        'testsrc=size=320x180:rate=15:duration=1',
        '-pix_fmt',
        'yuv420p',
        '-c:v',
        'libx264',
        filePath,
      ],
      { maxBuffer: 16 * 1024 * 1024 },
    );

    video = await fs.readFile(filePath);
  }, 30_000);

  afterAll(async () => {
    if (directory) {
      await fs.rm(directory, { recursive: true, force: true });
    }
  });

  it('extracts duration, resolution and size from a video', async () => {
    const metadata = await new VideoProbeService().probe(video, 'sample.mp4');

    expect(metadata.width).toBe(320);
    expect(metadata.height).toBe(180);
    expect(metadata.durationSeconds).toBeGreaterThan(0.5);
    expect(metadata.sizeBytes).toBe(video.length);
  });
});
