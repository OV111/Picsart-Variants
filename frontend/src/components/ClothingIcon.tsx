import { forwardRef, type ReactElement } from 'react';
import { IconBase, type Icon, type IconWeight } from '@phosphor-icons/react';

/**
 * Solid T-shirt. Phosphor's own TShirt "fill" leaves the sleeves hollow, which reads as a
 * dark notch on the small frosted bubbles. Built on IconBase so it is a drop-in Phosphor icon.
 * The round stroke in the fill colour softens the corners.
 */
const solid = (
  <path
    d="M96 32c4 18 16 28 32 28s28-10 32-28l72 32-20 56-20-8v104a8 8 0 0 1-8 8H76a8 8 0 0 1-8-8V112l-20 8-20-56Z"
    stroke="currentColor"
    strokeWidth={16}
    strokeLinejoin="round"
  />
);

const outline = (
  <path
    d="M96 32c4 18 16 28 32 28s28-10 32-28l72 32-20 56-20-8v104a8 8 0 0 1-8 8H76a8 8 0 0 1-8-8V112l-20 8-20-56Z"
    fill="none"
    stroke="currentColor"
    strokeWidth={16}
    strokeLinejoin="round"
  />
);

const weights = new Map<IconWeight, ReactElement>([
  ['fill', solid],
  ['duotone', solid],
  ['regular', outline],
  ['bold', outline],
  ['light', outline],
  ['thin', outline],
]);

const ClothingIcon: Icon = forwardRef((props, ref) => <IconBase ref={ref} {...props} weights={weights} />);
ClothingIcon.displayName = 'ClothingIcon';

export default ClothingIcon;
