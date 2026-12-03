import type { CreateJobInput, Job, Variation, Video } from './types';

const MOCK_EFFECTS = [
  'e_grayscale',
  'e_sepia',
  'e_negate',
  'e_vignette',
];

export function isMockGenerationEnabled(): boolean {
  const flag = import.meta.env.VITE_MOCK_GENERATION as string | undefined;

  if (flag === 'false') return false;
  if (flag === 'true') return true;
  return import.meta.env.DEV;
}

export function createMockJob(video: Video, input: CreateJobInput): Job {
  const now = new Date().toISOString();
  const count = Math.min(Math.max(input.variationCount ?? 4, 1), 6);
  const jobId = `mock_${Math.random().toString(36).slice(2, 10)}`;

  const variations: Variation[] = Array.from({ length: count }, (_, index) => ({
    id: `${jobId}_v${index}`,
    jobId,
    status: 'PENDING',
    url: null,
    thumbnailUrl: null,
    providerJobId: null,
    error: null,
    metadata: null,
    createdAt: now,
    updatedAt: now,
  }));

  return {
    id: jobId,
    videoId: video.id,
    status: 'PROCESSING',
    transformationType: input.transformationType,
    prompt: input.prompt,
    referenceImageUrls: input.referenceImageUrls ?? [],
    error: null,
    createdAt: now,
    updatedAt: now,
    startedAt: now,
    completedAt: null,
    variations,
    video,
  };
}

/**
 * Demo-only: derives a visually different Cloudinary URL from the source clip by
 * injecting a transformation segment. Falls back to the original URL.
 */
export function mockVariantUrl(sourceUrl: string, index: number): string {
  const marker = '/video/upload/';
  const at = sourceUrl.indexOf(marker);
  if (at === -1) return sourceUrl;

  const effect = MOCK_EFFECTS[index % MOCK_EFFECTS.length];
  return `${sourceUrl.slice(0, at + marker.length)}${effect}/${sourceUrl.slice(at + marker.length)}`;
}
