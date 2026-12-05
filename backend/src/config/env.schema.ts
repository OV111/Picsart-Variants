import { z } from 'zod';

const optionalSecret = z.string().default('');

export const envSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    FRONTEND_ORIGIN: z.url().default('http://localhost:5173'),
    DATABASE_URL: z.string().min(1),
    FAL_KEY: optionalSecret,
    // BytePlus ModelArk (Seedance). The model id may also be a ModelArk endpoint id ("ep-...").
    SEEDANCE_API_KEY: optionalSecret,
    SEEDANCE_BASE_URL: z
      .url()
      .default('https://ark.ap-southeast.bytepluses.com/api/v3'),
    SEEDANCE_MODEL_ID: z
      .string()
      .min(1)
      .default('dreamina-seedance-2-5-260628'),
    CLOUDINARY_CLOUD_NAME: optionalSecret,
    CLOUDINARY_API_KEY: optionalSecret,
    CLOUDINARY_API_SECRET: optionalSecret,
    CLOUDINARY_FOLDER: z.string().min(1).default('picsart-variants'),
    MAX_UPLOAD_MB: z.coerce.number().positive().default(100),
    ALLOWED_VIDEO_MIME: z
      .string()
      .min(1)
      .default('video/mp4,video/quicktime,video/webm'),
    VIDEO_MIN_SECONDS: z.coerce.number().positive().default(4),
    VIDEO_MAX_SECONDS: z.coerce.number().positive().default(30),
    // FFmpeg is CPU-bound; more than one job per instance mostly makes each job slower.
    VIDEO_PROCESSING_CONCURRENCY: z.coerce
      .number()
      .int()
      .min(1)
      .max(8)
      .default(1),
    // No default here: production must name its provider, see the refinement below.
    GENERATION_PROVIDER: z.enum(['seedance', 'fal', 'mock']).optional(),
    FAL_REQUEST_TIMEOUT_MS: z.coerce.number().int().min(1_000).default(15_000),
    SEEDANCE_REQUEST_TIMEOUT_MS: z.coerce
      .number()
      .int()
      .min(1_000)
      .default(15_000),
    // Workers mostly wait on the provider, so many can run at once; downloads are the only heavy part.
    GENERATION_CONCURRENCY: z.coerce.number().int().min(1).max(20).default(5),
    GENERATION_POLL_INTERVAL_MS: z.coerce
      .number()
      .int()
      .min(1_000)
      .default(5_000),
    // How long one variation may take before we give up and stop paying attention to it.
    GENERATION_TIMEOUT_MS: z.coerce
      .number()
      .int()
      .min(60_000)
      .default(15 * 60_000),
    // Prepared demo clips the mock provider returns; relative paths resolve from the backend folder.
    DEMO_DIR: z.string().min(1).default('../demo'),
  })
  .superRefine((env, ctx) => {
    // A production deploy that forgot the variable must not quietly serve mock videos;
    // a demo deploy says "mock" on purpose.
    if (env.NODE_ENV === 'production' && !env.GENERATION_PROVIDER) {
      ctx.addIssue({
        code: 'custom',
        path: ['GENERATION_PROVIDER'],
        message:
          'must be set in production ("seedance" or "fal", or "mock" for a demo)',
      });
    }
    if (env.VIDEO_MIN_SECONDS >= env.VIDEO_MAX_SECONDS) {
      ctx.addIssue({
        code: 'custom',
        path: ['VIDEO_MIN_SECONDS'],
        message: 'must be lower than VIDEO_MAX_SECONDS',
      });
    }
    if (env.GENERATION_PROVIDER === 'fal' && !env.FAL_KEY) {
      ctx.addIssue({
        code: 'custom',
        path: ['FAL_KEY'],
        message: 'is required when GENERATION_PROVIDER is "fal"',
      });
    }
    if (env.GENERATION_PROVIDER === 'seedance' && !env.SEEDANCE_API_KEY) {
      ctx.addIssue({
        code: 'custom',
        path: ['SEEDANCE_API_KEY'],
        message: 'is required when GENERATION_PROVIDER is "seedance"',
      });
    }
  })
  .transform((env) => ({
    ...env,
    GENERATION_PROVIDER: env.GENERATION_PROVIDER ?? 'mock',
  }));

export type Env = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): Env {
  const result = envSchema.safeParse(config);

  if (!result.success) {
    throw new Error(
      `Invalid environment configuration:\n${z.prettifyError(result.error)}`,
    );
  }

  return result.data;
}
