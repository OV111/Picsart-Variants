import type { CSSProperties } from 'react';
import { MotionTransfer, ObjectSwap } from '@/components/icons';

export const MODES = [
  {
    value: 'motion',
    label: 'Motion transfer',
    icon: MotionTransfer,
    hint: 'Keeps only the motion. Everything else is new.',
  },
  {
    value: 'object',
    label: 'Object swap',
    icon: ObjectSwap,
    hint: 'Changes only what you pick. Everything else stays the same.',
  },
] as const;

/**
 * The frosted pill behind the active mode; other segmented controls reuse it so they match.
 * Inline, so it wins over component-library active styles. The element needs a `border` class.
 */
export const ACTIVE_PILL_STYLE: CSSProperties = {
  background:
    'linear-gradient(148.9deg, rgba(255,255,255,0.025) 22.6%, rgba(255,255,255,0.045) 51.3%, rgba(255,255,255,0.01) 79.9%), rgba(35,38,42,0.55)',
  borderColor: 'rgba(255,255,255,0.06)',
  boxShadow: '0 2px 2px rgba(0,0,0,0.12), inset 0 2px 3px rgba(255,255,255,0.05)',
};

