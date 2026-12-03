export type TransformationType =
  | 'PRODUCT'
  | 'CLOTHING'
  | 'BACKGROUND'
  | 'LIGHTING'
  | 'STYLE'
  | 'OTHER';

export type JobStatus = 'QUEUED' | 'PROCESSING' | 'SUCCEEDED' | 'FAILED';

export type VariationStatus =
  | 'PENDING'
  | 'PROCESSING'
  | 'SUCCEEDED'
  | 'FAILED';

export interface Video {
  id: string;
  originalFilename: string;
  cloudinaryPublicId: string;
  url: string;
  thumbnailUrl: string | null;
  durationSeconds: number | null;
  width: number | null;
  height: number | null;
  sizeBytes: number | null;
  mimeType: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Variation {
  id: string;
  jobId: string;
  status: VariationStatus;
  url: string | null;
  thumbnailUrl: string | null;
  providerJobId: string | null;
  error: string | null;
  metadata: unknown;
  createdAt: string;
  updatedAt: string;
}

export interface Job {
  id: string;
  videoId: string;
  status: JobStatus;
  transformationType: TransformationType;
  prompt: string;
  referenceImageUrls: string[];
  error: string | null;
  createdAt: string;
  updatedAt: string;
  startedAt: string | null;
  completedAt: string | null;
  variations: Variation[];
  video?: Video;
}

export interface CreateJobInput {
  videoId: string;
  transformationType: TransformationType;
  prompt: string;
  variationCount?: number;
  referenceImageUrls?: string[];
}
