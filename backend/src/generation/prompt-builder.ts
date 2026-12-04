import type { GenerationMode } from '@prisma/client';
import type { StoredJobReference } from '../jobs/job-view.js';

type ReferenceKind = StoredJobReference['kind'];

// Kling addresses reference images by position (@Image1, @Image2, ...), so the order we
// send them in is the order the prompt refers to them. Style first keeps its slot stable.
const KIND_ORDER: ReferenceKind[] = [
  'style',
  'character',
  'product',
  'clothing',
];

const INSTRUCTIONS: Record<ReferenceKind, (slot: string) => string> = {
  style: (slot) => `Match the visual style of ${slot}.`,
  character: (slot) => `${slot} is a character to feature.`,
  product: (slot) => `${slot} is a product to feature.`,
  clothing: (slot) => `Dress the subject in the clothing shown in ${slot}.`,
};

// The edit model is prompt-only (no masks), so "change only this" has to be said in words.
const OBJECT_SWAP_GUARD =
  'Replace only what is described. Keep every other element of the scene, the camera and the motion exactly as in the original video.';

export interface GenerationInput {
  prompt: string;
  imageUrls: string[];
}

export function buildGenerationInput(
  mode: GenerationMode,
  prompt: string,
  references: StoredJobReference[],
): GenerationInput {
  const ordered = [...references].sort(
    (a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind),
  );
  const instructions = ordered.map((reference, index) =>
    INSTRUCTIONS[reference.kind](`@Image${index + 1}`),
  );

  return {
    prompt: [
      prompt.trim(),
      ...instructions,
      ...(mode === 'OBJECT_SWAP' ? [OBJECT_SWAP_GUARD] : []),
    ].join(' '),
    imageUrls: ordered.map((reference) => reference.url),
  };
}
