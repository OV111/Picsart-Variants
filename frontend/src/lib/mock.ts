import type { Generation, GenerationInput } from '@/lib/types';

const EFFECTS = ['e_grayscale', 'e_sepia', 'e_negate', 'e_vignette'];

export function createMockGeneration(input: GenerationInput): Generation {
  const id = `mock-${Date.now()}`;
  const variations = EFFECTS.slice(0, input.settings.variations).map(
    (effect, index) => ({
      id: `${id}-v${index + 1}`,
      status: 'processing' as const,
      url: withEffect(input.video.url, effect),
      thumbnailUrl: withEffect(
        input.video.thumbnailUrl ?? input.video.url,
        effect,
      ),
    }),
  );

  return {
    id,
    videoId: input.video.id,
    videoName: input.video.originalFilename,
    video: input.video,
    mode: input.mode,
    prompt: input.prompt,
    model: input.model,
    settings: input.settings,
    referenceCount: input.references.length,
    referenceKinds: input.references.map((reference) => reference.kind),
    status: 'processing',
    progress: 0,
    variations,
    createdAt: new Date().toISOString(),
  };
}

function withEffect(url: string, effect: string): string {
  const marker = '/video/upload/';
  const at = url.indexOf(marker);
  if (at === -1) return url;
  return `${url.slice(0, at + marker.length)}${effect}/${url.slice(at + marker.length)}`;
}
