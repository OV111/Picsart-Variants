import type { GenerationMode } from '@prisma/client';

import type {
  StoredJobReference,
  StoredVariationReference,
} from '../jobs/job-view.js';
import type { ObjectPick } from '../jobs/jobs.schema.js';
import {
  describeStyle,
  isStyleId,
  type StyleIntensity,
  STYLE_INTENSITIES,
} from './styles.js';

type ReferenceKind = StoredJobReference['kind'];

// The models address reference images by position (@Image1, @Image2, ...), so the order we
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

/** What makes one variation differ from its siblings. Every field is optional. */
export interface VariationDirection {
  style: string | null;
  styleIntensity: string | null;
  prompt: string | null;
  reference: StoredVariationReference | null;
}

export const NO_DIRECTION: VariationDirection = {
  style: null,
  styleIntensity: null,
  prompt: null,
  reference: null,
};

export interface GenerationInput {
  prompt: string;
  imageUrls: string[];
}

/**
 * One variation's request: the job's shared prompt and references, plus that variation's
 * own prompt, preset style and style image. A variation's own style image replaces a
 * job-level one, so each variation carries at most one style reference.
 */
export function buildGenerationInput(
  mode: GenerationMode,
  sharedPrompt: string,
  references: StoredJobReference[],
  direction: VariationDirection = NO_DIRECTION,
  objectPicks: ObjectPick[] = [],
): GenerationInput {
  const shared = direction.reference
    ? references.filter((reference) => reference.kind !== 'style')
    : references;
  const all: StoredJobReference[] = direction.reference
    ? [...shared, { ...direction.reference }]
    : shared;

  const ordered = [...all].sort(
    (a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind),
  );
  const findSlot = (referenceId: string | null) => {
    const index = ordered.findIndex((r) => r.referenceId === referenceId);
    return index === -1 ? null : `@Image${index + 1}`;
  };
  const picks = mode === 'OBJECT_SWAP' ? objectPicks : [];
  const picked = new Set(picks.map((pick) => pick.referenceId));
  // An image a pick already names needs no second, vaguer sentence.
  const instructions = ordered.flatMap((reference, index) =>
    picked.has(reference.referenceId)
      ? []
      : [INSTRUCTIONS[reference.kind](`@Image${index + 1}`)],
  );
  const swaps = picks.map((pick) =>
    describePick(pick, findSlot(pick.referenceId)),
  );

  // Stored values are re-checked: an id dropped from the catalog is skipped, not sent raw.
  const style =
    direction.style && isStyleId(direction.style)
      ? describeStyle(
          direction.style,
          toStyleIntensity(direction.styleIntensity),
        )
      : null;

  return {
    prompt: [
      sharedPrompt.trim(),
      direction.prompt?.trim(),
      style,
      ...swaps,
      ...instructions,
      ...(mode === 'OBJECT_SWAP' ? [OBJECT_SWAP_GUARD] : []),
    ]
      .filter(Boolean)
      .join(' '),
    imageUrls: ordered.map((reference) => reference.url),
  };
}

/**
 * The edit model takes no masks or points, so a click becomes words: what it is and where
 * it sits on the first frame, e.g. "Replace the car at the bottom left of the first frame
 * with @Image1."
 */
function describePick(pick: ObjectPick, slot: string | null): string {
  const label = pick.label.trim();
  const target = `the ${label || 'object'} at the ${describePosition(pick.x, pick.y)} of the first frame`;
  return slot
    ? `Replace ${target} with ${slot}.`
    : `Change ${target} as described.`;
}

function describePosition(x: number, y: number): string {
  const column = x < 1 / 3 ? 'left' : x > 2 / 3 ? 'right' : 'center';
  const row = y < 1 / 3 ? 'top' : y > 2 / 3 ? 'bottom' : null;
  if (!row) return column === 'center' ? 'center' : `${column} side`;
  return `${row} ${column}`;
}

function toStyleIntensity(value: string | null): StyleIntensity {
  return STYLE_INTENSITIES.find((intensity) => intensity === value) ?? 'strong';
}
