import type { ReactNode } from 'react';
import { cn } from 'cn';
import { ACTIVE_PILL_STYLE } from './modes';

/**
 * A round icon holder in the mode switch's frosted look. The pill is translucent, so an
 * opaque backing keeps overlapping bubbles (and badges) from showing through each other.
 */
const FrostedBubble = ({ className, children }: { className?: string; children: ReactNode }) => {
  return (
    <span className={cn('grid place-items-center rounded-full bg-[#151517] text-white', className)}>
      <span className="col-start-1 row-start-1 size-full rounded-full border" style={ACTIVE_PILL_STYLE} />
      <span className="col-start-1 row-start-1">{children}</span>
    </span>
  );
};

export default FrostedBubble;
