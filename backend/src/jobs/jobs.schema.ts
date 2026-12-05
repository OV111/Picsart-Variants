import { z } from 'zod';

import { STYLE_IDS, STYLE_INTENSITIES } from '../generation/styles.js';
import {
  type GenerationModelId,
  isGenerationModelId,
} from '../providers/generation-models.js';

export const MAX_SEED = 2_147_483_647;
export const MAX_VARIATIONS = 4;
export const MAX_OBJECT_PICKS = 4;
const MAX_VARIATION_PROMPT_LENGTH = 500;

const referenceSchema = z.object({
  referenceId: z.cuid(),
  kind: z.enum(['style', 'character', 'product', 'clothing']),
});

const settingsSchema = z.object({
  resolution: z.enum(['720p', '1080p']),
  aspect: z.enum(['16:9', '9:16', '1:1']),
  duration: z.enum(['5s', '10s']),
  variations: z.number().int().min(1).max(MAX_VARIATIONS),
  seed: z.number().int().min(0).max(MAX_SEED).nullable(),
  // Older clients don't send it; keeping the clip's sound was the only behavior before.
  keepAudio: z.boolean().default(true),
});

interface VariationStyleFields {
  style: string | null;
  styleReferenceId: string | null;
}

export const OBJECT_SWAP_NO_STYLE =
  'Object swap keeps the scene as it is, so it takes no style.';

/** Object swap: a click on the first frame, and the reference image that takes its place. */
const objectPickSchema = z.object({
  // Fractions of the frame, 0–1, measured from the top left.
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  label: z.string().trim().max(60).default(''),
  // Must be one of the job's references; null when the prompt alone says what it becomes.
  referenceId: z.cuid().nullable().default(null),
});

/** One variation's own creative direction, on top of the job's shared prompt and references. */
export const variationConfigSchema = z.object({
  style: z.enum(STYLE_IDS).nullable().default(null),
  styleIntensity: z.enum(STYLE_INTENSITIES).default('strong'),
  prompt: z.string().trim().max(MAX_VARIATION_PROMPT_LENGTH).default(''),
  // The variation's own style image ("Custom Reference").
  styleReferenceId: z.cuid().nullable().default(null),
});

export const createJobSchema = z
  .object({
    videoId: z.cuid(),
    mode: z.enum(['motion', 'object']),
    model: z.custom<GenerationModelId>(
      (value) => typeof value === 'string' && isGenerationModelId(value),
      'Unknown model',
    ),
    // Shared by every variation. May be empty when each variation brings its own direction.
    prompt: z.string().trim().max(2_000).default(''),
    settings: settingsSchema,
    // The per-model cap is enforced in the service; this only bounds the payload.
    references: z.array(referenceSchema).max(10).default([]),
    objectPicks: z.array(objectPickSchema).max(MAX_OBJECT_PICKS).default([]),
    // Older clients send only settings.variations: that many variations, all alike.
    variations: z
      .array(variationConfigSchema)
      .min(1)
      .max(MAX_VARIATIONS)
      .optional(),
  })
  .superRefine((body, ctx) => {
    if (body.mode === 'object') {
      rejectStylesInObjectSwap(body, ctx);
    } else if (body.objectPicks.length > 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['objectPicks'],
        message: 'Only Object swap takes picked objects.',
      });
    }
    const sentReferenceIds = new Set(
      body.references.map((reference) => reference.referenceId),
    );
    body.objectPicks.forEach((pick, index) => {
      if (pick.referenceId && !sentReferenceIds.has(pick.referenceId)) {
        ctx.addIssue({
          code: 'custom',
          path: ['objectPicks', index, 'referenceId'],
          message:
            'A picked object can only point at a reference sent with the job.',
        });
      }
    });

    if (body.prompt) return;
    const configs = body.variations ?? [];
    if (configs.length === 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['prompt'],
        message: 'Describe the change you want.',
      });
      return;
    }
    configs.forEach((config, index) => {
      if (!config.style && !config.prompt && !config.styleReferenceId) {
        ctx.addIssue({
          code: 'custom',
          path: ['variations', index],
          message: `Variation ${index + 1} needs a style or a prompt.`,
        });
      }
    });
  });

/**
 * Object swap replaces one thing and keeps the rest of the scene exactly as it is, so a
 * restyle would contradict it. Rejected here rather than silently dropped.
 */
function rejectStylesInObjectSwap(
  body: { references: { kind: string }[]; variations?: VariationStyleFields[] },
  ctx: z.RefinementCtx,
): void {
  body.references.forEach((reference, index) => {
    if (reference.kind === 'style') {
      ctx.addIssue({
        code: 'custom',
        path: ['references', index],
        message: OBJECT_SWAP_NO_STYLE,
      });
    }
  });
  body.variations?.forEach((config, index) => {
    if (config.style || config.styleReferenceId) {
      ctx.addIssue({
        code: 'custom',
        path: ['variations', index],
        message: OBJECT_SWAP_NO_STYLE,
      });
    }
  });
}

/** Regenerate one variation, optionally with a new direction; omitted fields keep their value. */
export const regenerateVariationSchema = z.object({
  style: z.enum(STYLE_IDS).nullable().optional(),
  styleIntensity: z.enum(STYLE_INTENSITIES).optional(),
  prompt: z.string().trim().max(MAX_VARIATION_PROMPT_LENGTH).optional(),
  styleReferenceId: z.cuid().nullable().optional(),
});

export const listJobsSchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  cursor: z.cuid().optional(),
});

export type CreateJobBody = z.infer<typeof createJobSchema>;
export type VariationConfigInput = z.infer<typeof variationConfigSchema>;
export type RegenerateVariationBody = z.infer<typeof regenerateVariationSchema>;
export type ListJobsQuery = z.infer<typeof listJobsSchema>;
export type JobSettings = z.infer<typeof settingsSchema>;
export type JobReferenceInput = z.infer<typeof referenceSchema>;
export type ObjectPick = z.infer<typeof objectPickSchema>;
