import { useState } from 'react';
import type { Generation } from '@/lib/types';

/**
 * Which variation is open in the before/after viewer.
 * Stores ids, not the object, so the viewer always reads the live generation.
 */
const useCompareViewer = (generations: Generation[]) => {
  const [open, setOpen] = useState<{ generationId: string; index: number } | null>(null);

  return {
    generation: open
      ? (generations.find((item) => item.id === open.generationId) ?? null)
      : null,
    index: open?.index ?? 0,
    show: (generation: Generation, index: number) =>
      setOpen({ generationId: generation.id, index }),
    close: () => setOpen(null),
  };
};

export default useCompareViewer;
