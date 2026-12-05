import { promises as fs } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { FfmpegService } from '../ffmpeg/ffmpeg.service.js';
import { VideoProbeService } from '../probe/video-probe.service.js';
import { withTempDir } from '../temp-dir.js';
import {
  FrameExtractorService,
  sampleTimestamps,
} from './frame-extractor.service.js';

describe('sampleTimestamps', () => {
  it('takes the centre of each equal slice', () => {
    expect(sampleTimestamps(10, 8)).toEqual([
      0.625, 1.875, 3.125, 4.375, 5.625, 6.875, 8.125, 9.375,
    ]);
  });

  it('never reaches the very start or end of the video', () => {
    const timestamps = sampleTimestamps(3, 8);

    expect(timestamps[0]).toBeGreaterThan(0);
    expect(timestamps.at(-1)).toBeLessThan(3);
  });
});

describe('FrameExtractorService', () => {
  it('writes a poster and 8 JPEG frames at the video resolution', async () => {
    const ffmpeg = new FfmpegService();
    const extractor = new FrameExtractorService(ffmpeg);
    const probe = new VideoProbeService();

    await withTempDir('variants-frames-test-', async (directory) => {
      const video = path.join(directory, 'video.mp4');
      await ffmpeg.run(
        [
          '-f',
          'lavfi',
          '-i',
          'testsrc=size=1280x720:rate=30:duration=4',
          '-pix_fmt',
          'yuv420p',
          '-c:v',
          'libx264',
          video,
        ],
        { timeoutMs: 60_000 },
      );

      const frames = await extractor.extract(video, 4, directory);

      expect(frames.samples).toHaveLength(8);
      for (const frame of [frames.poster, ...frames.samples]) {
        expect((await fs.stat(frame)).size).toBeGreaterThan(0);
      }
      expect(await probe.probeFile(frames.samples[7])).toMatchObject({
        width: 1280,
        height: 720,
        videoCodec: 'mjpeg',
      });
    });
  }, 60_000);
});
