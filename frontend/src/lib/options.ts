import type { StudioMode } from '@/lib/types';

export const MODE_LABELS: Record<StudioMode, string> = {
  motion: 'Motion Transfer',
  object: 'Object Swap',
};

/**
 * Generation models offered in the picker.
 * Mirror of backend/src/providers/generation-models.ts — keep ids and limits in sync.
 * The first one is the default.
 */
export interface ModelOption {
  /** Backend model id, sent with the job. */
  id: string;
  label: string;
  /** Maker's logo, served from public/models. */
  logo: string;
  /** Source clip length the provider accepts. */
  minSourceSeconds: number;
  maxSourceSeconds: number;
  /** Provider-side cap on reference images per request. */
  maxReferenceImages: number;
  /**
   * Which controls the model actually accepts. When false, the UI hides that control
   * (resolution/aspect/duration then follow the source clip).
   */
  controls: { resolution: boolean; aspect: boolean; duration: boolean; seed: boolean };
}

export const MODELS: ModelOption[] = [
  {
    // The default. Seedance's video edit needs at least 4 s; processing caps clips at 10 s.
    id: 'seedance-2.5',
    label: 'Seedance 2.5',
    logo: '/models/seedance.svg',
    minSourceSeconds: 4,
    maxSourceSeconds: 10,
    maxReferenceImages: 4,
    controls: { resolution: true, aspect: true, duration: true, seed: true },
  },
  {
    id: 'kling-o1-edit',
    label: 'Kling O1 Edit',
    logo: '/models/kling.svg',
    minSourceSeconds: 3,
    maxSourceSeconds: 10,
    maxReferenceImages: 4,
    // No resolution/aspect/duration inputs: output matches the source clip.
    // No seed is sent to the provider either, so a fixed seed would reproduce nothing.
    controls: { resolution: false, aspect: false, duration: false, seed: false },
  },
  {
    // Runs on the mock until it has a provider; limits are placeholders until then.
    id: 'nano-banana',
    label: 'Nano Banana',
    logo: '/models/google.svg',
    minSourceSeconds: 3,
    maxSourceSeconds: 10,
    maxReferenceImages: 4,
    controls: { resolution: false, aspect: false, duration: false, seed: false },
  },
  {
    // Like Nano Banana: runs on the mock until it has a provider; limits are placeholders.
    id: 'kling-4.0-omni',
    label: 'Kling 4.0 Omni',
    logo: '/models/kling.svg',
    minSourceSeconds: 3,
    maxSourceSeconds: 10,
    maxReferenceImages: 4,
    controls: { resolution: false, aspect: false, duration: false, seed: false },
  },
  {
    id: 'wan-3.0',
    label: 'Wan 3.0',
    logo: '/models/wan.svg',
    minSourceSeconds: 3,
    maxSourceSeconds: 10,
    maxReferenceImages: 4,
    controls: { resolution: false, aspect: false, duration: false, seed: false },
  },
];

export const DEFAULT_MODEL_ID = MODELS[0].id;

export function getModel(id: string): ModelOption {
  return MODELS.find((model) => model.id === id) ?? MODELS[0];
}

/**
 * Upload limits the backend enforces (VIDEO_MIN_SECONDS / VIDEO_MAX_SECONDS, 400 outside).
 * Checked in the browser first to fail fast. Generation is further limited per model.
 */
export const UPLOAD_MIN_SECONDS = 4;
export const UPLOAD_MAX_SECONDS = 30;

/** Backend rejects uploads whose long side is more than 3× the short side. */
export const MAX_UPLOAD_ASPECT = 3;

/** Mirrors the backend's 400: "The aspect ratio 1600:400 is too wide…". */
export function uploadAspectIssue(width: number, height: number): string | null {
  if (!width || !height) return null;
  const long = Math.max(width, height);
  const short = Math.min(width, height);
  if (long / short <= MAX_UPLOAD_ASPECT) return null;
  return `The aspect ratio ${width}:${height} is too wide; the long side may be at most ${MAX_UPLOAD_ASPECT}× the short side.`;
}

/** Shortest window the backend accepts after a trim start. */
export const MIN_TRIM_WINDOW_SECONDS = 3;

/** "Clip is 2.1s — videos need to be 4–30 seconds." or null. */
export function uploadLengthIssue(seconds: number | null): string | null {
  if (seconds === null) return null;
  if (seconds >= UPLOAD_MIN_SECONDS && seconds <= UPLOAD_MAX_SECONDS) return null;
  const rounded = Math.round(seconds * 10) / 10;
  return `This clip is ${rounded}s — videos need to be ${UPLOAD_MIN_SECONDS}–${UPLOAD_MAX_SECONDS} seconds.`;
}

export const RESOLUTIONS = ['720p', '1080p'];

export const ASPECT_RATIOS = ['16:9', '9:16', '1:1'];

/** Kling O1 Edit takes 3–10 s sources, so nothing longer than 10 s is offered. */
export const DURATIONS = ['5s', '10s'];

export const VARIATION_COUNTS = [1, 2, 3, 4];

const MAX_SEED = 2_147_483_647;

export function randomSeed(): number {
  return Math.floor(Math.random() * MAX_SEED);
}

/** Tags offered on Characters-box images. The Image box is always 'style'. */
export const REFERENCE_KINDS = [
  { value: 'character', label: 'Character' },
  { value: 'product', label: 'Product' },
  { value: 'clothing', label: 'Clothing' },
] as const;

/** At most one style image (the Image box). It counts toward the model's reference cap. */
export const MAX_STYLE_IMAGES = 1;

export const MAX_REFERENCE_BYTES = 10 * 1024 * 1024;

export const REFERENCE_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

/** Mirrors POST /api/references: each side ≥ 300 px, aspect between 2:5 and 5:2. */
export const MIN_REFERENCE_SIDE = 300;
export const MIN_REFERENCE_ASPECT = 0.4;
export const MAX_REFERENCE_ASPECT = 2.5;

export function referenceImageIssue(size: { width: number; height: number } | null): string | null {
  if (!size) return 'not a readable image.';
  if (Math.min(size.width, size.height) < MIN_REFERENCE_SIDE) {
    return `each side must be at least ${MIN_REFERENCE_SIDE} px (this is ${size.width}×${size.height}).`;
  }
  const aspect = size.width / size.height;
  if (aspect < MIN_REFERENCE_ASPECT || aspect > MAX_REFERENCE_ASPECT) {
    return 'the aspect ratio must be between 2:5 and 5:2.';
  }
  return null;
}

/* ── Pricing ─────────────────────────────────────────────────────────────
 * fal bills per second of output, so credits scale with length, not runs:
 *   credits = seconds × resolution factor × variations   (rounded up)
 * The resolution factor is a placeholder until the real price table lands (Stage 8).
 */
export const CREDITS_PER_SECOND = 1;

export const RESOLUTION_FACTOR: Record<string, number> = {
  '720p': 1,
  '1080p': 1.5,
};

export interface CostEstimate {
  seconds: number;
  /** Resolution multiplier (1 when the model has no resolution control). */
  factor: number;
  /** Resolution label if it affects the price, else null. */
  resolution: string | null;
  variations: number;
  credits: number;
  /** True when no source is loaded yet and `seconds` is the model's maximum. */
  isUpperBound: boolean;
  /** e.g. "8s × 4 variations = 32 credits" or "up to 10s × 4 variations = up to 40 credits" */
  breakdown: string;
}

export function parseSeconds(duration: string): number {
  return Number.parseInt(duration, 10) || 0;
}

export function estimateCost(input: {
  model: ModelOption;
  /** Requested output length, e.g. "10s" — only used if the model has a duration control. */
  duration: string;
  resolution: string;
  variations: number;
  /** Real clip length if known: output can't be longer than the source. */
  sourceSeconds?: number | null;
}): CostEstimate {
  const { model } = input;
  const known = input.sourceSeconds && input.sourceSeconds > 0 ? Math.ceil(input.sourceSeconds) : null;

  let seconds: number;
  let isUpperBound = false;
  if (model.controls.duration) {
    const requested = parseSeconds(input.duration);
    seconds = known ? Math.min(requested, known) : requested;
  } else if (known) {
    // Output length always equals the source.
    seconds = Math.min(known, model.maxSourceSeconds);
  } else {
    seconds = model.maxSourceSeconds;
    isUpperBound = true;
  }

  const resolution = model.controls.resolution ? input.resolution : null;
  const factor = resolution ? (RESOLUTION_FACTOR[resolution] ?? 1) : 1;
  const credits = Math.ceil(seconds * CREDITS_PER_SECOND * factor * input.variations);

  const upTo = isUpperBound ? 'up to ' : '';
  const plural = input.variations === 1 ? 'variation' : 'variations';
  const resolutionText = resolution
    ? ` × ${resolution}${factor === 1 ? '' : ` (×${factor})`}`
    : '';

  return {
    seconds,
    factor,
    resolution,
    variations: input.variations,
    credits,
    isUpperBound,
    breakdown: `${upTo}${seconds}s${resolutionText} × ${input.variations} ${plural} = ${upTo}${credits} credits`,
  };
}

/** Settings worth showing for a run — skips controls the model ignores. */
export function settingsTags(
  modelId: string,
  settings: {
    resolution: string;
    aspect: string;
    duration: string;
    keepAudio: boolean;
  },
): string[] {
  const model = getModel(modelId);
  return [
    model.label,
    model.controls.resolution ? settings.resolution : null,
    model.controls.aspect ? settings.aspect : null,
    model.controls.duration ? settings.duration : null,
    settings.keepAudio ? null : 'Muted',
  ].filter((tag): tag is string => tag !== null);
}

/** Why the current source can't be sent to this model, or null if it can. */
export function sourceLengthIssue(
  model: ModelOption,
  sourceSeconds: number | null | undefined,
): string | null {
  if (!sourceSeconds) return null;
  const rounded = Math.round(sourceSeconds * 10) / 10;
  if (sourceSeconds < model.minSourceSeconds) {
    return `This clip is ${rounded}s — ${model.label} needs at least ${model.minSourceSeconds}s.`;
  }
  // Longer clips are not blocked: the backend keeps the first maxSourceSeconds (see sourceLengthNotice).
  return null;
}

/**
 * Non-blocking note for clips longer than the model takes. The backend's processing
 * keeps the first `maxSourceSeconds` (a user-picked window comes later).
 */
export function sourceLengthNotice(
  model: ModelOption,
  sourceSeconds: number | null | undefined,
): string | null {
  if (!sourceSeconds || sourceSeconds <= model.maxSourceSeconds) return null;
  const rounded = Math.round(sourceSeconds * 10) / 10;
  return `This clip is ${rounded}s — only the first ${model.maxSourceSeconds}s is used.`;
}
