import type { SVGProps } from 'react';

/**
 * Sidebar toggle: a soft rounded panel with a left column divider.
 * Hand-drawn to match Phosphor "regular" (1.5px stroke on a 24px grid) with rounder corners.
 */
export function SidebarToggleIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      width="1em"
      height="1em"
      {...props}
    >
      <rect x="3" y="3.75" width="18" height="16.5" rx="4.5" />
      <path d="M9.25 3.75v16.5" />
      <path d="M5.75 8h1M5.75 11h1" opacity={0.7} />
    </svg>
  );
}
