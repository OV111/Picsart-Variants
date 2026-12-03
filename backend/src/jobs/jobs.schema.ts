import { z } from 'zod';
import {
  type GenerationModelId,
  isGenerationModelId,
} from '../providers/generation-models.js';

export const MAX_SEED = 2_147_483_647;

const referenceSchema = z.object({
  referenceId: z.cuid(),
  kind: z.enum(['style', 'character', 'product', 'clothing']),
});

const settingsSchema = z.object({
  resolution: z.enum(['720p', '1080p']),
  aspect: z.enum(['16:9', '9:16', '1:1']),
  duration: z.enum(['5s', '10s']),
  variations: z.number().int().min(1).max(4),
  seed: z.number().int().min(0).max(MAX_SEED).nullable(),
});

export const createJobSchema = z.object({
  videoId: z.cuid(),
  mode: z.enum(['motion', 'object']),
  model: z.custom<GenerationModelId>(
    (value) => typeof value === 'string' && isGenerationModelId(value),
    'Unknown model',
  ),
  prompt: z.string().trim().min(1).max(2_000),
  settings: settingsSchema,
  // The per-model cap is enforced in the service; this only bounds the payload.
  references: z.array(referenceSchema).max(10).default([]),
});

export const listJobsSchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  cursor: z.cuid().optional(),
});

export type CreateJobBody = z.infer<typeof createJobSchema>;
export type ListJobsQuery = z.infer<typeof listJobsSchema>;
export type JobSettings = z.infer<typeof settingsSchema>;
export type JobReferenceInput = z.infer<typeof referenceSchema>;
