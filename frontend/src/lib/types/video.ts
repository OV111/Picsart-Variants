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
  processedUrl?: string | null;
  processedDurationSeconds?: number | null;
  trimStartSeconds?: number | null;
  posterUrl?: string | null;
  frameUrls?: string[];
  createdAt: string;
}

export const videoPoster = (video: Video): string | null => {
  return video.posterUrl ?? video.thumbnailUrl;
};

export const videoPlaybackUrl = (video: Video): string => {
  return video.processedUrl ?? video.url;
};

export const videoGenerationSeconds = (video: Video): number | null => {
  return video.processedDurationSeconds ?? video.durationSeconds;
};
