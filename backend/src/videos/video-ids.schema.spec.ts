import { describe, expect, it } from 'vitest';

import { MAX_VIDEO_IDS, videoIdsSchema } from './video-ids.schema.js';

const id = 'cmx90wnn40000t72ijrysprkf';

describe('videoIdsSchema', () => {
  it('accepts a list of video ids', () => {
    expect(videoIdsSchema.parse({ ids: [id] })).toEqual({ ids: [id] });
  });

  it.each([
    ['an empty list', []],
    ['a malformed id', ['not-an-id']],
    ['more ids than one request may touch', Array(MAX_VIDEO_IDS + 1).fill(id)],
  ])('rejects %s', (_name, ids) => {
    expect(videoIdsSchema.safeParse({ ids }).success).toBe(false);
  });
});
