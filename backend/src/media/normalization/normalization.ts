import type { VideoMetadata } from '../probe/video-probe.service.js';

/**
 * What every processed video must look like. Set by the first generation model,
 * Kling O1 Edit on fal.ai: 720–2160 px per side, 24–60 fps, 3–10.05 s, ≤200 MB, .mp4.
 */
export const TARGET_FORMAT = {
  shortSide: 720,
  maxLongSide: 2160,
  minFps: 24,
  maxFps: 60,
  fallbackFps: 30,
  // The window starts at the upload's trim start (0 unless the user picked one) and runs for
  // the trim length the user picked, or this long.
  maxSeconds: 10,
  minSeconds: 3,
  maxBytes: 200 * 1024 * 1024,
} as const;

/** A video that will never pass, however often it is retried. */
export class UnprocessableVideoError extends Error {}

export interface NormalizationPlan {
  startSeconds: number;
  width: number;
  height: number;
  fps: number;
  maxSeconds: number;
}

export function planNormalization(
  metadata: VideoMetadata,
  startSeconds = 0,
  lengthSeconds: number | null = null,
): NormalizationPlan {
  const { width, height, durationSeconds } = metadata;

  if (!width || !height) {
    throw new UnprocessableVideoError(
      'The video resolution could not be read.',
    );
  }

  const remaining = (durationSeconds ?? 0) - startSeconds;
  if (startSeconds < 0 || remaining < TARGET_FORMAT.minSeconds) {
    throw new UnprocessableVideoError(
      `Starting at ${startSeconds.toFixed(1)} s leaves ${Math.max(remaining, 0).toFixed(1)} s of video; at least ${TARGET_FORMAT.minSeconds} s is needed.`,
    );
  }
  if (
    lengthSeconds !== null &&
    (lengthSeconds < TARGET_FORMAT.minSeconds ||
      lengthSeconds > TARGET_FORMAT.maxSeconds)
  ) {
    throw new UnprocessableVideoError(
      `The picked part is ${lengthSeconds.toFixed(1)} s; it must be between ${TARGET_FORMAT.minSeconds} and ${TARGET_FORMAT.maxSeconds} s.`,
    );
  }

  // Scale so the short side is exactly 720: upscales small sources, which the model requires.
  const scale = TARGET_FORMAT.shortSide / Math.min(width, height);
  const plan = {
    startSeconds,
    width: roundToEven(width * scale),
    height: roundToEven(height * scale),
    fps: targetFps(metadata.fps),
    maxSeconds: lengthSeconds ?? TARGET_FORMAT.maxSeconds,
  };

  if (Math.max(plan.width, plan.height) > TARGET_FORMAT.maxLongSide) {
    throw new UnprocessableVideoError(
      `The aspect ratio ${width}:${height} is too wide; the long side may be at most 3× the short side.`,
    );
  }

  return plan;
}

export function normalizationArgs(
  input: string,
  output: string,
  plan: NormalizationPlan,
): string[] {
  return [
    // As an input option -ss seeks fast, and re-encoding keeps the cut frame-accurate.
    '-ss',
    String(plan.startSeconds),
    '-i',
    input,
    '-t',
    String(plan.maxSeconds),
    '-map',
    '0:v:0',
    // Trailing "?" keeps silent videos valid instead of failing on a missing stream.
    '-map',
    '0:a:0?',
    // FFmpeg applies the source rotation before filters, so the plan's display size is correct.
    '-vf',
    `fps=${plan.fps},scale=${plan.width}:${plan.height}:flags=lanczos,setsar=1`,
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-crf',
    '20',
    '-pix_fmt',
    'yuv420p',
    '-c:a',
    'aac',
    '-b:a',
    '128k',
    '-movflags',
    '+faststart',
    output,
  ];
}

/** Returns why a normalized file breaks the target format, or null when it complies. */
export function findOutputProblem(output: VideoMetadata): string | null {
  const duration = output.durationSeconds ?? 0;
  const shortSide = Math.min(output.width ?? 0, output.height ?? 0);

  if (duration < TARGET_FORMAT.minSeconds) {
    return `The processed video is ${duration.toFixed(1)} s; at least ${TARGET_FORMAT.minSeconds} s is required.`;
  }
  if (shortSide < TARGET_FORMAT.shortSide) {
    return `The processed video is ${output.width}×${output.height}; the short side must be at least ${TARGET_FORMAT.shortSide} px.`;
  }
  if ((output.sizeBytes ?? 0) > TARGET_FORMAT.maxBytes) {
    return `The processed video is larger than ${TARGET_FORMAT.maxBytes / (1024 * 1024)} MB.`;
  }
  return null;
}

// A rate inside the model's range is kept; anything else (or unknown) becomes 30 fps.
function targetFps(fps: number | null): number {
  if (fps && fps >= TARGET_FORMAT.minFps && fps <= TARGET_FORMAT.maxFps) {
    return Math.round(fps * 1000) / 1000;
  }
  return TARGET_FORMAT.fallbackFps;
}

// libx264 with yuv420p requires even dimensions.
function roundToEven(value: number): number {
  return Math.round(value / 2) * 2;
}
