import { z } from 'zod';

// Multipart text fields arrive as strings, hence the coercion.
export const uploadVideoSchema = z.object({
  trimStartSeconds: z.coerce.number().min(0).max(3_600).default(0),
  // Omitted: keep as much as the model takes. Its range is checked with the other video rules.
  trimLengthSeconds: z.coerce
    .number()
    .positive()
    .max(3_600)
    .nullable()
    .default(null),
});

export type UploadVideoBody = z.infer<typeof uploadVideoSchema>;
