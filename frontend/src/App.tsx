import { Fragment } from 'react';
import {
  Check,
  CloudUpload,
  Film,
  Layers,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { JobProgress } from '@/components/studio/job-progress';
import { ResultsPanel } from '@/components/studio/results-panel';
import { TransformationPanel } from '@/components/studio/transformation-panel';
import { UploadPanel } from '@/components/studio/upload-panel';
import { VideoPreview } from '@/components/studio/video-preview';
import { useStudio, type StudioStep } from '@/hooks/use-studio';
import { cn } from '@/lib/utils';

const STEPS = [
  { key: 'upload', label: 'Upload' },
  { key: 'configure', label: 'Transform' },
  { key: 'results', label: 'Results' },
] as const;

const STEP_INDEX: Record<StudioStep, number> = {
  upload: 0,
  configure: 1,
  generating: 1,
  results: 2,
};

const HOW_IT_WORKS = [
  {
    icon: CloudUpload,
    title: 'Upload a clip',
    text: 'Drop existing footage. We keep the motion, camera and timing.',
  },
  {
    icon: Wand2,
    title: 'Describe the change',
    text: 'Swap a product, outfit, background or style in plain language.',
  },
  {
    icon: Layers,
    title: 'Pick your variations',
    text: 'Compare results against the original and export the winner.',
  },
];

function App() {
  const studio = useStudio();
  const activeStep = STEP_INDEX[studio.step];

  return (
    <div className="relative min-h-screen bg-background">
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(55%_45%_at_50%_0%,rgba(139,92,246,0.12),transparent_70%)]"
      />

      <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-violet-600 to-fuchsia-500 text-white shadow-lg shadow-fuchsia-500/25">
              <Film className="size-5" />
            </div>
            <div>
              <p className="text-sm leading-none font-semibold">
                Picsart Variants
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                One video. Multiple creative possibilities.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {studio.mock && (
              <Badge variant="secondary">
                <Sparkles />
                Demo mode
              </Badge>
            )}
            <Badge variant="outline" className="hidden sm:inline-flex">
              MVP
            </Badge>
          </div>
        </div>
      </header>

      <main className="relative mx-auto w-full max-w-7xl px-4 py-8 sm:px-6">
        <section className="mx-auto mb-8 max-w-3xl text-center">
          <Badge variant="outline" className="mb-4">
            AI video variations
          </Badge>
          <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
            Turn one clip into a campaign.
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base text-muted-foreground">
            Upload footage, describe the change, and generate multiple
            variations that preserve the original motion and timing.
          </p>
        </section>

        <div className="mb-8 flex items-center justify-center gap-2">
          {STEPS.map((step, index) => (
            <Fragment key={step.key}>
              <div
                className={cn(
                  'flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium',
                  index === activeStep
                    ? 'border-violet-500 bg-violet-500/5 text-violet-700'
                    : index < activeStep
                      ? 'border-emerald-500/30 bg-emerald-500/5 text-emerald-700'
                      : 'text-muted-foreground',
                )}
              >
                <span
                  className={cn(
                    'grid size-5 place-items-center rounded-full text-[10px]',
                    index === activeStep
                      ? 'bg-violet-600 text-white'
                      : index < activeStep
                        ? 'bg-emerald-500 text-white'
                        : 'bg-muted',
                  )}
                >
                  {index < activeStep ? (
                    <Check className="size-3" />
                  ) : (
                    index + 1
                  )}
                </span>
                {step.label}
              </div>
              {index < STEPS.length - 1 && (
                <div className="h-px w-6 bg-border" />
              )}
            </Fragment>
          ))}
        </div>

        {studio.error && (
          <Alert variant="destructive" className="mb-6">
            <AlertTitle>Something went wrong</AlertTitle>
            <AlertDescription className="flex items-start justify-between gap-3">
              <span>{studio.error}</span>
              <Button
                variant="ghost"
                size="xs"
                onClick={studio.clearError}
              >
                Dismiss
              </Button>
            </AlertDescription>
          </Alert>
        )}

        {studio.step === 'upload' && (
          <>
            <UploadPanel
              onUpload={studio.uploadFile}
              isUploading={studio.isUploading}
              uploadProgress={studio.uploadProgress}
              recentVideos={studio.recentVideos}
              isLoadingRecent={studio.isLoadingRecent}
              onSelectRecent={studio.selectRecentVideo}
            />

            <div className="mt-10 grid gap-4 sm:grid-cols-3">
              {HOW_IT_WORKS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="rounded-2xl border bg-card/60 p-5"
                  >
                    <div className="mb-3 grid size-9 place-items-center rounded-lg bg-violet-500/10 text-violet-600">
                      <Icon className="size-4.5" />
                    </div>
                    <h3 className="text-sm font-semibold">{item.title}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {item.text}
                    </p>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {(studio.step === 'configure' || studio.step === 'generating') &&
          studio.video && (
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
              <VideoPreview video={studio.video} onReplace={studio.reset} />
              {studio.step === 'configure' ? (
                <TransformationPanel
                  video={studio.video}
                  isGenerating={studio.isGenerating}
                  mock={studio.mock}
                  onGenerate={studio.generate}
                />
              ) : (
                <JobProgress job={studio.job} video={studio.video} />
              )}
            </div>
          )}

        {studio.step === 'results' && studio.job && studio.video && (
          <ResultsPanel
            job={studio.job}
            video={studio.video}
            onReset={studio.reset}
            onRegenerate={studio.retry}
          />
        )}
      </main>

      <footer className="relative mt-16 border-t py-6 text-center text-xs text-muted-foreground">
        Picsart Variants · One video. Multiple creative possibilities.
      </footer>
    </div>
  );
}

export default App;
