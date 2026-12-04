import { Spinner } from '@/components/icons';
import { useComposer } from '@/hooks/useComposer';
import { getModel } from '@/lib/options';
import { cn } from 'cn';
import { FormatChips } from './FormatChips';
import { GenerateButton, type GeneratePhase } from './GenerateButton';
import { InspireButton } from './InspireButton';
import { ModelPicker } from './ModelPicker';
import { ModeSwitch } from './ModeSwitch';
import { ReferenceSlot } from './ReferenceSlot';
import { SettingsPanel } from './SettingsPanel';
import { SourceSlot } from './SourceSlot';
import { StyleSlot } from './StyleSlot';
import { TrimDialog } from './TrimDialog';
import { usePromptResize } from './usePromptResize';

const placeholders = {
  motion: 'Describe the new look — the original motion is kept…',
  object: 'Describe what to swap in, e.g. “replace the sneakers with red boots”…',
} as const;

interface ComposerProps {
  /** Collapsed to a one-line bar (the page is scrolled). */
  compact?: boolean;
  /** Called when the user reaches into the compact bar, so the page can expand it. */
  onExpand?: () => void;
}

/**
 * Prompt card "island". Full: tiles, resizable prompt, mode/model/settings, Generate.
 * Compact: a single line with the prompt and Generate. The textarea stays the same
 * element in both states so focus and caret survive the switch.
 */
export function Composer({ compact = false, onExpand }: ComposerProps) {
  const composer = useComposer();
  const resize = usePromptResize();
  const canGenerate = Boolean(
    composer.source &&
      composer.prompt.trim() &&
      !composer.isGenerating &&
      !composer.isSourcePreparing &&
      !composer.referencesUploading &&
      !composer.referenceIssue &&
      !composer.sourceIssue,
  );

  // Generate only appears once the user has started (typed, or added a video/image).
  const started = Boolean(
    composer.prompt.trim() ||
      composer.source ||
      composer.isUploading ||
      composer.pendingTrim ||
      composer.references.length > 0,
  );
  const phase: GeneratePhase =
    composer.isUploading || composer.referencesUploading
      ? 'uploading'
      : composer.isSourcePreparing
        ? 'preparing'
        : composer.isGenerating
          ? 'generating'
          : 'ready';

  const styleReference = composer.references.find((reference) => reference.kind === 'style') ?? null;
  const elementReferences = composer.references.filter((reference) => reference.kind !== 'style');
  const referenceRoom = composer.maxReferences - composer.references.length;

  const generateButton = started && (
    <GenerateButton
      phase={phase}
      uploadPercent={composer.isUploading ? composer.uploadProgress : null}
      disabled={!canGenerate}
      cost={composer.cost}
      costBreakdown={composer.estimate.breakdown}
      blockedReason={
        composer.isSourcePreparing
          ? 'Your video is still being prepared'
          : composer.referencesUploading
            ? 'Reference images are still uploading'
            : (composer.referenceIssue ?? composer.sourceIssue)
      }
      onClick={composer.generate}
    />
  );

  return (
    <div
      className="composer-frame"
      onFocusCapture={() => compact && onExpand?.()}
      onPointerDownCapture={() => compact && onExpand?.()}
    >
      {/* Invisible resize zone along the top border: hover shows the ↕ cursor, drag to resize. */}
      {!compact && (
        <div
          {...resize.handleProps}
          className="absolute inset-x-6 -top-1.5 z-20 h-3 cursor-resize-y touch-none rounded-full outline-none focus-visible:bg-lavender/60"
        />
      )}

      {/* The surface is its own stacking context (backdrop-filter), so the mode preview card
          can't outrank the frame's border ring or resize handle. Lift the whole surface while
          a mode tab is hovered or focused. */}
      <div
        className={cn(
          'composer-surface has-[[data-mode]:focus-visible]:relative has-[[data-mode]:focus-visible]:z-30 has-[[data-mode]:hover]:relative has-[[data-mode]:hover]:z-30',
          compact ? 'py-2 pr-2 pl-4' : 'p-4',
        )}
      >
        {!compact && (
          <>
            <div className="flex items-start gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <SourceSlot
                  source={composer.source}
                  isUploading={composer.isUploading}
                  uploadProgress={composer.uploadProgress}
                  onUpload={composer.uploadSource}
                  onRemove={composer.removeSource}
                />
                <StyleSlot
                  reference={styleReference}
                  canAdd={referenceRoom > 0}
                  onAdd={(file) => void composer.addReferences([file], 'style')}
                  onRemove={composer.removeReference}
                  onRetry={composer.retryReference}
                />
                <ReferenceSlot
                  references={elementReferences}
                  room={referenceRoom}
                  onAdd={(files) => void composer.addReferences(files)}
                  onRemove={composer.removeReference}
                  onKindChange={composer.setReferenceKind}
                  onRetry={composer.retryReference}
                />
                <FormatChips model={getModel(composer.model)} source={composer.source} />
              </div>

              <InspireButton
                hasPrompt={Boolean(composer.prompt.trim()) && !composer.isInspiring}
                loading={composer.isInspiring}
                disabled={composer.isGenerating}
                onInspire={composer.inspire}
              />
            </div>

            {composer.isSourcePreparing && (
              <p role="status" className="mt-3 flex items-center gap-2 text-xs font-normal text-muted-foreground">
                <Spinner className="size-3.5 animate-spin" />
                Preparing your video — Generate unlocks when it's ready.
              </p>
            )}

            {composer.sourceNotice && !composer.sourceIssue && (
              <p role="status" className="mt-3 text-xs font-normal text-muted-foreground">
                {composer.sourceNotice}
              </p>
            )}

            {composer.referenceIssue && (
              <p role="alert" className="mt-3 text-xs font-normal text-destructive">
                {composer.referenceIssue}
              </p>
            )}

            {composer.sourceIssue && (
              <p role="alert" className="mt-3 text-xs font-normal text-destructive">
                {composer.sourceIssue}
              </p>
            )}
          </>
        )}

        {/* Same wrapper in both states so the textarea never remounts. */}
        <div className={cn(compact ? 'flex items-center gap-2' : 'mt-3')}>
          <textarea
            ref={composer.promptRef}
            value={composer.prompt}
            onChange={(event) => composer.setPrompt(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && (event.metaKey || event.ctrlKey) && canGenerate) {
                event.preventDefault();
                composer.generate();
              }
            }}
            maxLength={500}
            aria-label="Prompt"
            placeholder={compact ? 'Describe a change…' : placeholders[composer.mode]}
            style={{ height: compact ? 24 : resize.height }}
            className={cn(
              'block w-full min-w-0 resize-none bg-transparent text-sm leading-6 font-normal outline-none placeholder:text-faint',
              compact && 'flex-1 overflow-hidden whitespace-nowrap',
              !resize.dragging && 'transition-[height] duration-200 ease-out',
            )}
          />
          {compact && generateButton}
        </div>

        {!compact && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <ModeSwitch value={composer.mode} onChange={composer.setMode} />
            <div className="ml-auto flex flex-wrap items-center gap-2">
              <ModelPicker model={composer.model} onChange={composer.setModel} />
              <SettingsPanel
                model={composer.model}
                settings={composer.settings}
                estimate={composer.estimate}
                onSettingsChange={composer.setSettings}
              />
              {generateButton}
            </div>
          </div>
        )}
      </div>

      <TrimDialog
        pending={composer.pendingTrim}
        windowSeconds={getModel(composer.model).maxSourceSeconds}
        onConfirm={composer.confirmTrim}
        onCancel={composer.cancelTrim}
      />
    </div>
  );
}
