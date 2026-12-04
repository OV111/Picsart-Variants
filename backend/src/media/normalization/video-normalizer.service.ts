import { Injectable } from '@nestjs/common';
import { FfmpegService } from '../ffmpeg/ffmpeg.service.js';
import {
  findOutputProblem,
  normalizationArgs,
  planNormalization,
  UnprocessableVideoError,
} from './normalization.js';
import {
  type VideoMetadata,
  VideoProbeService,
} from '../probe/video-probe.service.js';

// A 10 s 720p transcode takes seconds; minutes means FFmpeg is stuck, not slow.
const NORMALIZE_TIMEOUT_MS = 5 * 60_000;

@Injectable()
export class VideoNormalizerService {
  constructor(
    private readonly ffmpeg: FfmpegService,
    private readonly probe: VideoProbeService,
  ) {}

  /**
   * Writes a model-ready copy of `input`, cut from `startSeconds`, to `output` and returns the
   * output's metadata.
   */
  async normalize(
    input: string,
    output: string,
    startSeconds = 0,
  ): Promise<VideoMetadata> {
    const plan = planNormalization(
      await this.probe.probeFile(input),
      startSeconds,
    );

    await this.ffmpeg.run(normalizationArgs(input, output, plan), {
      timeoutMs: NORMALIZE_TIMEOUT_MS,
    });

    // Verify the file instead of trusting the plan: this is what the model will receive.
    const result = await this.probe.probeFile(output);
    const problem = findOutputProblem(result);
    if (problem) {
      throw new UnprocessableVideoError(problem);
    }

    return result;
  }
}
