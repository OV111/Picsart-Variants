import { useEffect, useRef, useState } from 'react';
import { CompareViewer } from '@/components/compare';
import { StudioPanel } from '@/components/composer';
import { ACTIVE_PILL_STYLE } from '@/components/composer/modes';
import { Compass, Grid } from '@/components/icons';
import { GenerationCard } from '@/components/results';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useCompareViewer } from '@/hooks/useCompareViewer';
import { useComposer } from '@/hooks/useComposer';
import { useOnboarding } from '@/hooks/useOnboarding';
import { ExploreTab } from './ExploreTab';
import { GettingStarted } from './GettingStarted';

type BoardTab = 'explore' | 'mine';

// The active tab's look comes from ACTIVE_PILL_STYLE, matching the mode switch.
const TRIGGER_CLASS = 'h-8 flex-none rounded-[10px] px-3';

/**
 * Studio panel on the left; on the right, Explore (examples to start from) and
 * My generations as separate tabs. On small screens the panel stacks on top and
 * the whole page scrolls as one column.
 */
export function CreatePage() {
  const composer = useComposer();
  const hasGenerations = composer.generations.length > 0;
  const viewer = useCompareViewer(composer.generations);
  const onboarding = useOnboarding();
  const { generationsLoaded, generations } = composer;
  const showGettingStarted = generationsLoaded && !onboarding.completed && !onboarding.dismissed;

  // Until the user picks a tab, returning users land on their work and new users on Explore.
  const [chosenTab, setChosenTab] = useState<BoardTab | null>(null);
  const activeTab = chosenTab ?? (hasGenerations ? 'mine' : 'explore');

  // A new run (Generate or "More like this") should be watched where it happens.
  const [seenCount, setSeenCount] = useState(generations.length);
  if (generations.length !== seenCount) {
    setSeenCount(generations.length);
    if (generationsLoaded && generations.length > seenCount) setChosenTab('mine');
  }

  // People who already have generations are not new: never show them the checklist.
  // Runs once, on the first load, so a new user's first generation doesn't end it early.
  const existingUserChecked = useRef(false);
  const { hasRecord, markCompleted } = onboarding;
  useEffect(() => {
    if (!generationsLoaded || existingUserChecked.current) return;
    existingUserChecked.current = true;
    if (generations.length > 0 && !hasRecord) markCompleted();
  }, [generationsLoaded, generations.length, hasRecord, markCompleted]);

  function openGeneration(...args: Parameters<typeof viewer.show>) {
    onboarding.markOpened();
    viewer.show(...args);
  }

  return (
    <div className="h-full overflow-y-auto lg:flex lg:overflow-hidden">
      <StudioPanel
        onReopenGettingStarted={showGettingStarted ? undefined : onboarding.reopen}
      />

      {/* Framed like the studio panel, so the board reads as one surface beside it. */}
      <div className="min-w-0 flex-1 border-white/[0.06] bg-[#151517] px-4 pt-6 pb-8 sm:px-6 lg:m-2 lg:overflow-y-auto lg:rounded-[22px] lg:border lg:px-8 lg:pt-8">
        <div className="mx-auto w-full max-w-6xl">
          {showGettingStarted && (
            <GettingStarted
              composer={composer}
              opened={onboarding.opened}
              onComplete={onboarding.markCompleted}
              onDismiss={onboarding.dismiss}
            />
          )}

          {generationsLoaded && (
            <Tabs value={activeTab} onValueChange={(value) => setChosenTab(value as BoardTab)} className="gap-6">
              {/* mb-3.5 puts the filter row below level with the studio's mode switch. */}
              <TabsList className="mb-3 h-9 gap-1 bg-transparent p-0">
                <TabsTrigger
                  value="explore"
                  className={TRIGGER_CLASS}
                  style={activeTab === 'explore' ? ACTIVE_PILL_STYLE : undefined}
                >
                  <Compass />
                  Explore
                </TabsTrigger>
                <TabsTrigger
                  value="mine"
                  className={TRIGGER_CLASS}
                  style={activeTab === 'mine' ? ACTIVE_PILL_STYLE : undefined}
                >
                  <Grid />
                  My generations
                  {hasGenerations && <span className="text-xs text-faint">{generations.length}</span>}
                </TabsTrigger>
              </TabsList>

              <TabsContent value="explore">
                <ExploreTab onUseFeatured={composer.recreate} />
              </TabsContent>

              <TabsContent value="mine">
                {hasGenerations ? (
                  <div className="space-y-4">
                    {generations.map((generation) => (
                      <GenerationCard
                        key={generation.id}
                        generation={generation}
                        onOpen={openGeneration}
                        onStop={composer.stopGeneration}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-col items-center rounded-card border border-dashed border-border py-16 text-center">
                    <Grid className="size-8 text-muted-foreground" />
                    <p className="mt-3 text-sm font-medium">Nothing generated yet</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Each run shows up here with its variations side by side.
                    </p>
                    <Button size="sm" className="mt-4" onClick={() => setChosenTab('explore')}>
                      <Compass />
                      Browse examples
                    </Button>
                  </div>
                )}
              </TabsContent>
            </Tabs>
          )}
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
