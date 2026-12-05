import { describe, expect, it } from 'vitest';

import {
  inspectReferenceImage,
  MAX_REFERENCE_BYTES,
} from './reference-validation.js';

// Signature plus an IHDR chunk: all image-size needs to read type and dimensions.
function pngHeader(width: number, height: number): Buffer {
  const header = Buffer.alloc(33);
  Buffer.from('89504e470d0a1a0a', 'hex').copy(header, 0);
  header.writeUInt32BE(13, 8);
  header.write('IHDR', 12, 'ascii');
  header.writeUInt32BE(width, 16);
  header.writeUInt32BE(height, 20);
  header.writeUInt8(8, 24);
  header.writeUInt8(6, 25);
  return header;
}

function gifHeader(width: number, height: number): Buffer {
  const header = Buffer.alloc(13);
  header.write('GIF89a', 0, 'ascii');
  header.writeUInt16LE(width, 6);
  header.writeUInt16LE(height, 8);
  return header;
}

describe('inspectReferenceImage', () => {
  it('accepts a PNG within the limits and reports its real type', () => {
    expect(inspectReferenceImage(pngHeader(1024, 768))).toEqual({
      ok: true,
      image: { width: 1024, height: 768, mimeType: 'image/png' },
    });
  });

  it('rejects bytes that are not an image, whatever the client claimed', () => {
    const result = inspectReferenceImage(Buffer.from('#!/bin/sh\nrm -rf /'));

    expect(result).toEqual({
      ok: false,
      problem: 'The file is not a readable image.',
    });
  });

  it('rejects image formats the model does not accept', () => {
    const result = inspectReferenceImage(gifHeader(800, 800));

    expect(result).toMatchObject({ ok: false });
    expect(!result.ok && result.problem).toContain('PNG, JPEG or WebP');
  });

  it('rejects an image with a side under 300 px', () => {
    const result = inspectReferenceImage(pngHeader(299, 800));

    expect(!result.ok && result.problem).toContain('at least 300 px');
  });

  it.each([
    [2000, 700],
    [700, 2000],
  ])('rejects an extreme aspect ratio (%i×%i)', (width, height) => {
    const result = inspectReferenceImage(pngHeader(width, height));

    expect(!result.ok && result.problem).toContain('aspect ratio');
  });

  it('accepts the aspect-ratio bounds themselves', () => {
    expect(inspectReferenceImage(pngHeader(1000, 400)).ok).toBe(true);
    expect(inspectReferenceImage(pngHeader(400, 1000)).ok).toBe(true);
  });

  it('rejects files over 10 MB before parsing them', () => {
    const oversized = Buffer.concat([
      pngHeader(1024, 1024),
      Buffer.alloc(MAX_REFERENCE_BYTES),
    ]);

    expect(inspectReferenceImage(oversized)).toEqual({
      ok: false,
      problem: 'Reference images must be 10 MB or smaller.',
    });
  });
});
