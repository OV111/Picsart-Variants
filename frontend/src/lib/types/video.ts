/**
 * Backend processing lifecycle (Stage 3). POST /api/videos returns 202 with UPLOADED;
 * poll GET /api/videos/:id until READY or FAILED. Only READY videos can be generated from.
 */
export type VideoStatus = 'UPLOADED' | 'PROCESSING' | 'READY' | 'FAILED';

export interface Video {
  id: string;
  originalFilename: string;
  url: string;
  thumbnailUrl: string | null;
  /** Duration of the ORIGINAL upload (never the trimmed/processed asset). */
  durationSeconds: number | null;
  width: number | null;
  height: number | null;
  sizeBytes: number | null;
  mimeType: string | null;
  /** Missing on records from before Stage 3 — treated as READY. */
  status?: VideoStatus;
  processingError?: string | null;
  /** Normalized asset on READY videos: H.264 .mp4, short side 720, the first ≤10 s. */
  processedUrl?: string | null;
  processedDurationSeconds?: number | null;
  /** Start of the kept window in the original clip (seconds); window = start … start + processedDurationSeconds. */
  trimStartSeconds?: number | null;
  /** JPEG at ~1 s of the processed video. */
  posterUrl?: string | null;
  /** 8 evenly spaced JPEG frames of the processed video. */
  frameUrls?: string[];
  createdAt: string;
}

/** Best still image for a video: processed poster, else the upload thumbnail. */
export function videoPoster(video: Video): string | null {
  return video.posterUrl ?? video.thumbnailUrl;
}

/** What the model actually receives: the processed clip if ready, else the upload. */
export function videoPlaybackUrl(video: Video): string {
  return video.processedUrl ?? video.url;
}

/** Seconds that will be generated: the processed length if known, else the upload's. */
export function videoGenerationSeconds(video: Video): number | null {
  return video.processedDurationSeconds ?? video.durationSeconds;
}
