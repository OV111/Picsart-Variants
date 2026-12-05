import { useEffect } from 'react';
import { Check, Close } from '@/components/icons';
import { Button } from '@/components/ui/button';
import type { ComposerValue } from '@/hooks/useComposer';
import { cn } from 'cn';

interface GettingStartedProps {
  composer: ComposerValue;
  opened: boolean;
  onComplete: () => void;
  onDismiss: () => void;
}

/** Steps are derived from what the user has actually done, so they can't drift out of sync. */
export function GettingStarted({ composer, opened, onComplete, onDismiss }: GettingStartedProps) {
  const steps = [
    { label: 'Add a source video', done: composer.source !== null },
    {
      label: 'Describe the change',
      done: composer.prompt.trim() !== '',
      action: { label: 'Write prompt', run: () => composer.promptRef.current?.focus() },
    },
    { label: 'Generate', done: composer.generations.length > 0 },
    { label: 'Open a result to compare', done: opened },
  ];
  const doneCount = steps.filter((step) => step.done).length;
  const allDone = doneCount === steps.length;

  useEffect(() => {
    if (allDone) onComplete();
  }, [allDone, onComplete]);

  return (
    <section
      aria-label="Getting started"
      className="mb-10 rounded-[20px] border border-white/[0.08] bg-white/[0.02] p-4 sm:p-5"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[17px] font-bold">
          Getting started ({doneCount}/{steps.length})
        </h2>
        <Button variant="ghost" size="icon-sm" aria-label="Dismiss getting started" onClick={onDismiss}>
          <Close />
        </Button>
      </div>

      <ol className="mt-3 flex flex-col gap-2">
        {steps.map((step) => (
          <li key={step.label} className="flex items-center gap-3 text-sm">
            <span
              className={cn(
                'grid size-5 shrink-0 place-items-center rounded-full border',
                step.done
                  ? 'border-transparent bg-white text-black'
                  : 'border-white/20 text-transparent',
              )}
            >
              <Check className="size-3" aria-hidden />
              <span className="sr-only">{step.done ? 'done' : 'not done'}</span>
            </span>
            <span className={cn(step.done && 'text-muted-foreground line-through')}>
              {step.label}
            </span>
            {!step.done && step.action && (
              <Button variant="ghost" size="xs" className="ml-auto" onClick={step.action.run}>
                {step.action.label}
              </Button>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
