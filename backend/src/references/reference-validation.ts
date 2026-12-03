import { imageSize } from 'image-size';

export const MAX_REFERENCE_BYTES = 10 * 1024 * 1024;

// Kling O1's limits for reference images; anything outside them fails at generation time.
const MIN_SIDE_PX = 300;
const MIN_ASPECT = 0.4;
const MAX_ASPECT = 2.5;

const ALLOWED_TYPES = {
  png: 'image/png',
  jpg: 'image/jpeg',
  webp: 'image/webp',
} as const;

export interface ReferenceImageInfo {
  width: number;
  height: number;
  mimeType: string;
}

export type ReferenceInspection =
  { ok: true; image: ReferenceImageInfo } | { ok: false; problem: string };

/**
 * Reads the type and size from the file's own bytes; the client's Content-Type
 * is not trusted. Returns a message the user can act on when the image is unusable.
 */
export function inspectReferenceImage(buffer: Buffer): ReferenceInspection {
  if (buffer.length > MAX_REFERENCE_BYTES) {
    return { ok: false, problem: 'Reference images must be 10 MB or smaller.' };
  }

  let detected: ReturnType<typeof imageSize>;
  try {
    detected = imageSize(buffer);
  } catch {
    return { ok: false, problem: 'The file is not a readable image.' };
  }

  const mimeType =
    detected.type && detected.type in ALLOWED_TYPES
      ? ALLOWED_TYPES[detected.type as keyof typeof ALLOWED_TYPES]
      : null;
  if (!mimeType) {
    return {
      ok: false,
      problem: 'Reference images must be PNG, JPEG or WebP.',
    };
  }

  const { width, height } = detected;
  if (Math.min(width, height) < MIN_SIDE_PX) {
    return {
      ok: false,
      problem: `The image is ${width}×${height}; each side must be at least ${MIN_SIDE_PX} px.`,
    };
  }

  const aspect = width / height;
  if (aspect < MIN_ASPECT || aspect > MAX_ASPECT) {
    return {
      ok: false,
      problem:
        'The image is too narrow or too wide; keep the aspect ratio between 2:5 and 5:2.',
    };
  }

  return { ok: true, image: { width, height, mimeType } };
}
