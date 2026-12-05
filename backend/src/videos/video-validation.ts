import {
  planNormalization,
  UnprocessableVideoError,
} from '../media/normalization/normalization.js';
import type { VideoMetadata } from '../media/probe/video-probe.service.js';

export interface DurationLimits {
  minSeconds: number;
  maxSeconds: number;
}

/** Returns a message the user can act on, or null when the video can be processed. */
export function findVideoProblem(
  metadata: VideoMetadata,
  { minSeconds, maxSeconds }: DurationLimits,
  trimStartSeconds = 0,
  trimLengthSeconds: number | null = null,
): string | null {
  if (!metadata.hasVideoStream) {
    return 'The file has no video track.';
  }

  if (!metadata.width || !metadata.height) {
    return 'The video resolution could not be read.';
  }

  const duration = metadata.durationSeconds;

  if (duration === null) {
    return 'The video duration could not be read.';
  }

  if (duration < minSeconds || duration > maxSeconds) {
    return `The video is ${duration.toFixed(1)} s long; it must be between ${minSeconds} and ${maxSeconds} s.`;
  }

  // Same rules the worker applies (aspect ratio, trim window), checked before anything is stored.
  try {
    planNormalization(metadata, trimStartSeconds, trimLengthSeconds);
  } catch (error) {
    if (error instanceof UnprocessableVideoError) {
      return error.message;
    }
    throw error;
  }

  return null;
}
