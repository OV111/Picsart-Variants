import { useState, type UIEvent, type WheelEvent } from 'react';
import { CompareViewer } from '@/components/compare';
import { Composer } from '@/components/composer';
import { useCompareViewer } from '@/hooks/useCompareViewer';
import { useComposer } from '@/hooks/useComposer';
import { cn } from 'cn';
import { EmptyState } from './EmptyState';
import { GenerationGrid } from './GenerationGrid';

const COMPACT_AFTER_PX = 48;

export function CreatePage() {
  const composer = useComposer();
  const hasGenerations = composer.generations.length > 0;
  const viewer = useCompareViewer(composer.generations);
  // Collapse the composer to a narrow one-line bar once the user scrolls into the content.
  const [compact, setCompact] = useState(false);

  function handleScroll(event: UIEvent<HTMLDivElement>) {
    setCompact(event.currentTarget.scrollTop > COMPACT_AFTER_PX);
  }

  // At the very bottom no scroll event fires, so a downward wheel re-collapses it too.
  function handleWheel(event: WheelEvent<HTMLDivElement>) {
    if (event.deltaY > 0 && event.currentTarget.scrollTop > COMPACT_AFTER_PX) setCompact(true);
  }

  return (
    <div className="relative h-full">
      {/* Page scrolls under the floating composer; bottom padding keeps the last row reachable. */}
      <div
        onScroll={handleScroll}
        onWheel={handleWheel}
        className="h-full overflow-y-auto px-4 pt-8 pb-72 sm:px-6 lg:px-8"
      >
        <div className="mx-auto w-full max-w-6xl">
          {hasGenerations ? (
            <>
              <h1 className="mb-6 text-[22px] font-bold">Main</h1>
              <GenerationGrid
                generations={composer.generations}
                onOpen={viewer.show}
                onStop={composer.stopGeneration}
              />
            </>
          ) : (
            <EmptyState onUseTemplate={composer.applyTemplate} />
          )}
        </div>
      </div>

      {/* Island: anchored to the bottom, grows upward over the content without moving it. */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 px-4 pb-4 sm:px-6 lg:px-8">
        <div
          className={cn(
            'pointer-events-auto mx-auto w-full transition-[max-width] duration-300 ease-out',
            compact ? 'max-w-[560px]' : 'max-w-[960px]',
          )}
        >
          <Composer compact={compact} onExpand={() => setCompact(false)} />
        </div>
      </div>

      <CompareViewer
        generation={viewer.generation}
        initialIndex={viewer.index}
        onClose={viewer.close}
        onMoreLikeThis={composer.moreLikeThis}
      />
    </div>
  );
}
