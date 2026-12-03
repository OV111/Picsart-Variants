import { z } from 'zod';

// Multipart text fields arrive as strings, hence the coercion.
export const uploadVideoSchema = z.object({
  trimStartSeconds: z.coerce.number().min(0).max(3_600).default(0),
});

export type UploadVideoBody = z.infer<typeof uploadVideoSchema>;
