/** What a model accepts. The API validates against it and the UI shows only these controls. */
export interface GenerationModel {
  label: string;
  /** The GENERATION_PROVIDER that runs it for real (null: none yet); the mock runs every model. */
  provider: 'seedance' | 'fal' | null;
  /** fal.ai endpoint id, e.g. `owner/app/optional/path`; null when fal.ai does not serve the model. */
  endpointId: string | null;
  minSourceSeconds: number;
  maxSourceSeconds: number;
  maxReferenceImages: number;
  /**
   * Which settings the provider actually receives. When false the setting has no effect
   * (resolution, aspect and duration then follow the source clip), so the UI hides it.
   */
  controls: {
    resolution: boolean;
    aspect: boolean;
    duration: boolean;
    seed: boolean;
    audio: boolean;
  };
}

// Kling O1 Edit: source video must be .mp4/.mov, 3–10 s, 720–2160 px, 24–60 fps, ≤ 200 MB.
export const GENERATION_MODELS = {
  'kling-o1-edit': {
    label: 'Kling O1 Edit',
    provider: 'fal',
    endpointId: 'fal-ai/kling-video/o1/video-to-video/edit',
    minSourceSeconds: 3,
    maxSourceSeconds: 10,
    maxReferenceImages: 4,
    controls: {
      resolution: false,
      aspect: false,
      duration: false,
      seed: false,
      audio: true,
    },
  },
  // Seedance 2.5 on BytePlus ModelArk (SEEDANCE_MODEL_ID). Its video edit needs at least 4 s;
  // it accepts up to 30 s, but processing caps every clip at 10 s (TARGET_FORMAT).
  // Limits are from the ModelArk docs, unconfirmed by a real call: see docs/SETUP.md.
  'seedance-2.5': {
    label: 'Seedance 2.5',
    provider: 'seedance',
    endpointId: null,
    minSourceSeconds: 4,
    maxSourceSeconds: 10,
    maxReferenceImages: 4,
    controls: {
      resolution: true,
      aspect: true,
      duration: true,
      seed: true,
      audio: true,
    },
  },
  // Only the mock runs it until it has a provider; limits are placeholders until then.
  'nano-banana': {
    label: 'Nano Banana',
    provider: null,
    endpointId: null,
    minSourceSeconds: 3,
    maxSourceSeconds: 10,
    maxReferenceImages: 4,
    controls: {
      resolution: false,
      aspect: false,
      duration: false,
      seed: false,
      audio: true,
    },
  },
  // Like nano-banana: mock only until a provider is wired; limits are placeholders.
  'kling-4.0-omni': {
    label: 'Kling 4.0 Omni',
    provider: null,
    endpointId: null,
    minSourceSeconds: 3,
    maxSourceSeconds: 10,
    maxReferenceImages: 4,
    controls: {
      resolution: false,
      aspect: false,
      duration: false,
      seed: false,
      audio: true,
    },
  },
  'wan-3.0': {
    label: 'Wan 3.0',
    provider: null,
    endpointId: null,
    minSourceSeconds: 3,
    maxSourceSeconds: 10,
    maxReferenceImages: 4,
    controls: {
      resolution: false,
      aspect: false,
      duration: false,
      seed: false,
      audio: true,
    },
  },
} as const satisfies Record<string, GenerationModel>;

export type GenerationModelId = keyof typeof GENERATION_MODELS;

export function isGenerationModelId(model: string): model is GenerationModelId {
  return Object.hasOwn(GENERATION_MODELS, model);
}
