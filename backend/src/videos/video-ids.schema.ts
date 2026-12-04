import { z } from 'zod';

// Bounded so one request can't touch an unbounded number of rows.
export const MAX_VIDEO_IDS = 100;

export const videoIdsSchema = z.object({
  ids: z.array(z.cuid()).min(1).max(MAX_VIDEO_IDS),
});

export type VideoIdsBody = z.infer<typeof videoIdsSchema>;
