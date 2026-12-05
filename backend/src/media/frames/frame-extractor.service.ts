import path from 'node:path';

import { Injectable } from '@nestjs/common';

import { FfmpegService } from '../ffmpeg/ffmpeg.service.js';

const SAMPLE_FRAME_COUNT = 8;
const POSTER_SECONDS = 1;
const FRAME_TIMEOUT_MS = 30_000;

export interface ExtractedFrames {
  poster: string;
  samples: string[];
}

/** Centre of each of `count` equal slices, so the first and last frames avoid fades at the edges. */
export function sampleTimestamps(
  durationSeconds: number,
  count: number,
): number[] {
  const slice = durationSeconds / count;
  return Array.from(
    { length: count },
    (_, index) => Math.round((index + 0.5) * slice * 1000) / 1000,
  );
}

@Injectable()
export class FrameExtractorService {
  constructor(private readonly ffmpeg: FfmpegService) {}

  /** Writes a poster and evenly spaced sample frames of `video` as JPEGs into `directory`. */
  async extract(
    video: string,
    durationSeconds: number,
    directory: string,
  ): Promise<ExtractedFrames> {
    const poster = path.join(directory, 'poster.jpg');
    await this.grabFrame(
      video,
      Math.min(POSTER_SECONDS, durationSeconds / 2),
      poster,
    );

    const timestamps = sampleTimestamps(durationSeconds, SAMPLE_FRAME_COUNT);
    const samples: string[] = [];
    for (const [index, seconds] of timestamps.entries()) {
      const frame = path.join(directory, `frame-${index}.jpg`);
      await this.grabFrame(video, seconds, frame);
      samples.push(frame);
    }

    return { poster, samples };
  }

  // -ss before -i seeks by keyframe index instead of decoding from the start.
  private grabFrame(
    video: string,
    seconds: number,
    output: string,
  ): Promise<void> {
    return this.ffmpeg.run(
      [
        '-ss',
        String(seconds),
        '-i',
        video,
        '-frames:v',
        '1',
        '-q:v',
        '3',
        output,
      ],
      { timeoutMs: FRAME_TIMEOUT_MS },
    );
  }
}
