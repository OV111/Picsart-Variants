export interface GenerationModel {
  /** fal.ai endpoint id, e.g. `owner/app/optional/path`. */
  endpointId: string;
  /** Provider-side cap on reference images per request. */
  maxReferenceImages: number;
}

// Kling O1 Edit: source video must be .mp4/.mov, 3–10 s, 720–2160 px, 24–60 fps, ≤ 200 MB.
export const GENERATION_MODELS = {
  'kling-o1-edit': {
    endpointId: 'fal-ai/kling-video/o1/video-to-video/edit',
    maxReferenceImages: 4,
  },
} as const satisfies Record<string, GenerationModel>;

export type GenerationModelId = keyof typeof GENERATION_MODELS;

export function isGenerationModelId(model: string): model is GenerationModelId {
  return Object.hasOwn(GENERATION_MODELS, model);
}
