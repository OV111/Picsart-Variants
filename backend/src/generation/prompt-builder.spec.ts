import { describe, expect, it } from 'vitest';
import { buildGenerationInput } from './prompt-builder.js';

const ref = (
  kind: 'style' | 'character' | 'product' | 'clothing',
  name: string,
) => ({
  referenceId: name,
  kind,
  url: `https://cdn/${name}.png`,
});

describe('buildGenerationInput', () => {
  it('returns the prompt untouched when there are no references', () => {
    expect(
      buildGenerationInput('MOTION_TRANSFER', '  make it snow  ', []),
    ).toEqual({
      prompt: 'make it snow',
      imageUrls: [],
    });
  });

  it('numbers each image by its position in the order it is sent', () => {
    const input = buildGenerationInput('MOTION_TRANSFER', 'make it snow', [
      ref('clothing', 'coat'),
      ref('product', 'mug'),
      ref('style', 'noir'),
      ref('character', 'anna'),
    ]);

    expect(input.imageUrls).toEqual([
      'https://cdn/noir.png',
      'https://cdn/anna.png',
      'https://cdn/mug.png',
      'https://cdn/coat.png',
    ]);
    expect(input.prompt).toBe(
      'make it snow Match the visual style of @Image1. @Image2 is a character to feature. ' +
        '@Image3 is a product to feature. Dress the subject in the clothing shown in @Image4.',
    );
  });

  it('keeps the user order within the same kind', () => {
    const input = buildGenerationInput('MOTION_TRANSFER', 'p', [
      ref('character', 'first'),
      ref('character', 'second'),
    ]);

    expect(input.imageUrls).toEqual([
      'https://cdn/first.png',
      'https://cdn/second.png',
    ]);
  });

  it('adds the keep-everything-else guard after the references for an object swap', () => {
    const input = buildGenerationInput('OBJECT_SWAP', 'swap the mug', [
      ref('product', 'bottle'),
    ]);

    expect(input.prompt).toBe(
      'swap the mug @Image1 is a product to feature. Replace only what is described. ' +
        'Keep every other element of the scene, the camera and the motion exactly as in the original video.',
    );
  });

  it('does not add the guard to a motion transfer', () => {
    expect(
      buildGenerationInput('MOTION_TRANSFER', 'make it snow', []).prompt,
    ).toBe('make it snow');
  });
});
