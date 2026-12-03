import type { SVGProps } from 'react';

/* Custom mode icons (1.5px stroke, 24px grid) to match the Phosphor set. */

/** Motion transfer: two overlapping circles — one motion, two looks. */
export function MotionTransferIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} aria-hidden="true" width="1em" height="1em" {...props}>
      <path d="M15 19.25a7.25 7.25 0 1 0 0-14.5 7.25 7.25 0 0 0 0 14.5Z" />
      <path d="M9 19.25a7.25 7.25 0 1 0 0-14.5 7.25 7.25 0 0 0 0 14.5Z" />
    </svg>
  );
}

/** Object swap: one frame replacing another. */
export function ObjectSwapIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" width="1em" height="1em" {...props}>
      <path d="M12.25 8.75h2a1 1 0 0 1 1 1v2m-6.5-3h-5a1 1 0 0 0-1 1v10.5a1 1 0 0 0 1 1h10.5a1 1 0 0 0 1-1v-5m-6.5-11.5a1 1 0 0 1 1-1h10.5a1 1 0 0 1 1 1v10.5a1 1 0 0 1-1 1H9.75a1 1 0 0 1-1-1z" />
    </svg>
  );
}
